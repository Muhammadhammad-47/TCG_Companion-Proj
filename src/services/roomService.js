import { supabase } from './supabaseClient';

/**
 * Room Service — Manage game room persistence in Supabase
 * Handles room creation, state persistence, and player reconnection
 */

/**
 * Generate a random 6-character room code
 */
export function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Create a new game room in Supabase
 * @param {Object} gameState - Full game state object
 * @returns {Object} { roomCode, roomId } or { error }
 */
export async function createGameRoom(gameState) {
  if (!supabase) {
    return { error: 'Supabase not configured' };
  }

  try {
    const roomCode = generateRoomCode();
    const playerIds = gameState.players.map((p, idx) => ({ id: `player_${idx + 1}`, name: p.name }));
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(); // 2 hours from now

    const { data, error } = await supabase
      .from('active_game_rooms')
      .insert([
        {
          room_code: roomCode,
          game_state: gameState,
          players: playerIds,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          expires_at: expiresAt
        }
      ])
      .select();

    if (error) {
      console.error('Error creating game room:', error);
      return { error: error.message };
    }

    return { roomCode, roomId: data[0].id };
  } catch (err) {
    console.error('Exception creating game room:', err);
    return { error: err.message };
  }
}

/**
 * Update game state in an existing room (debounced, called every 5 seconds)
 * @param {string} roomCode - Room code
 * @param {Object} gameState - Updated game state
 * @returns {Object} { success } or { error }
 */
export async function updateGameRoom(roomCode, gameState) {
  if (!supabase) {
    return { error: 'Supabase not configured' };
  }

  try {
    const { error } = await supabase
      .from('active_game_rooms')
      .update({
        game_state: gameState,
        updated_at: new Date().toISOString()
      })
      .eq('room_code', roomCode);

    if (error) {
      console.error('Error updating game room:', error);
      return { error: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error('Exception updating game room:', err);
    return { error: err.message };
  }
}

/**
 * Fetch game state from a room by room code
 * @param {string} roomCode - 6-character room code
 * @returns {Object} { gameState } or { error }
 */
export async function fetchGameRoom(roomCode) {
  if (!supabase) {
    return { error: 'Supabase not configured' };
  }

  try {
    const { data, error } = await supabase
      .from('active_game_rooms')
      .select('id, game_state, players, created_at, updated_at, expires_at')
      .eq('room_code', roomCode)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return { error: 'Room not found or expired' };
      }
      console.error('Error fetching game room:', error);
      return { error: error.message };
    }

    // Check if room has expired
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      return { error: 'Room has expired' };
    }

    return { gameState: data.game_state, roomId: data.id, players: data.players };
  } catch (err) {
    console.error('Exception fetching game room:', err);
    return { error: err.message };
  }
}

/**
 * Subscribe to real-time updates for a Score Calculator room by room code
 * @param {string} roomCode - 6-character room code
 * @param {Function} onUpdate - Callback receiving updated game_state
 * @returns {Function} Unsubscribe cleanup function
 */
export function subscribeToGameRoom(roomCode, onUpdate) {
  const cleanCode = (roomCode || '').toUpperCase().trim();
  if (!supabase || !cleanCode) {
    return () => {};
  }

  try {
    const channel = supabase
      .channel(`caution_room_${cleanCode}_${Math.random().toString(36).slice(2, 7)}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'active_game_rooms',
          filter: `room_code=eq.${cleanCode}`
        },
        (payload) => {
          if (payload?.new?.game_state && typeof onUpdate === 'function') {
            onUpdate(payload.new.game_state);
          }
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (e) {}
    };
  } catch (err) {
    console.warn('subscribeToGameRoom error:', err);
    return () => {};
  }
}

/**
 * Join a Score Calculator room in Setup phase as a Caution Mode (remote) player.
 * Blocks joining if the room is locked (match already started) or maxPlayers is reached.
 * @param {string} roomCode
 * @param {Object} cautionPlayer - { id, name, characterId, startingHP }
 */
export async function joinGameRoomAsCaution(roomCode, cautionPlayer) {
  const cleanCode = (roomCode || '').toUpperCase().trim();
  if (!cleanCode) return { error: 'Missing room code' };
  if (!supabase) return { error: 'Supabase not configured' };

  try {
    const res = await fetchGameRoom(cleanCode);
    if (res.error || !res.gameState) {
      return { error: res.error || 'Room not found' };
    }

    const gState = res.gameState;
    const existingPlayers = Array.isArray(gState.players) ? gState.players : [];
    const maxPlayers = gState.maxPlayers || 7;
    const lowerName = (cautionPlayer.name || '').trim().toLowerCase();
    const lowerChar = (cautionPlayer.characterId || '').trim().toLowerCase();

    const matchedExisting = existingPlayers.find((p, idx) => {
      if (!p || typeof p !== 'object') return false;
      // Never replace/overwrite the Captain (Player 1 or any non-Caution player)
      if (p.isCaptain || (idx === 0 && !p.isCautionMode && !p.isRemote)) return false;
      if (!p.isCautionMode && !p.isRemote) return false;
      if (String(p.id) === String(cautionPlayer.id)) return true;
      if (lowerName && (p.name || '').trim().toLowerCase() === lowerName) return true;
      return false;
    });

    if (!matchedExisting && existingPlayers.length >= maxPlayers) {
      return { error: `Room is full — maximum ${maxPlayers} players reached.` };
    }

    if (lowerChar) {
      const takenByPlayer = existingPlayers.find(
        p => p && typeof p === 'object' &&
          (!matchedExisting || String(p.id) !== String(matchedExisting.id)) &&
          (p.characterId || '').trim().toLowerCase() === lowerChar
      );
      if (takenByPlayer) {
        return {
          error: `${(cautionPlayer.characterId || 'Character').toUpperCase()} is already chosen by ${takenByPlayer.name || 'another player'}. Please choose another character.`,
          takenCharacterId: lowerChar,
          takenCharacterIds: existingPlayers
            .filter(p => !matchedExisting || String(p.id) !== String(matchedExisting.id))
            .map(p => (p?.characterId || '').trim().toLowerCase())
            .filter(Boolean)
        };
      }
    }

    const rawId = cautionPlayer.id || `caution_${Date.now()}`;
    const idCollidesWithNonCaution = existingPlayers.some(
      p => p && typeof p === 'object' && !p.isCautionMode && !p.isRemote && String(p.id) === String(rawId)
    );
    const safeCautionId = matchedExisting
      ? matchedExisting.id
      : (idCollidesWithNonCaution ? `caution_${rawId}_${Date.now()}` : rawId);

    const chosenCharId = cautionPlayer.characterId || matchedExisting?.characterId || 'chynaman';
    const isSetupRoom = gState.status === 'setup';
    const playerEntry = {
      id: safeCautionId,
      name: matchedExisting ? matchedExisting.name : (cautionPlayer.name || 'Remote Player'),
      characterId: chosenCharId,
      startingHP: (matchedExisting && !isSetupRoom) ? (matchedExisting.startingHP || 100) : (cautionPlayer.startingHP || 100),
      hp: (matchedExisting && !isSetupRoom) ? (matchedExisting.hp ?? 100) : (cautionPlayer.startingHP || 100),
      maxHP: (matchedExisting && !isSetupRoom) ? (matchedExisting.maxHP || 200) : (cautionPlayer.maxHP || 200),
      startingET: matchedExisting ? (matchedExisting.startingET ?? 5) : 5,
      energyTokens: matchedExisting ? (matchedExisting.energyTokens ?? 5) : 5,
      startingCrystals: matchedExisting ? (matchedExisting.startingCrystals ?? 1) : 1,
      crystals: matchedExisting ? (matchedExisting.crystals ?? 1) : 1,
      shield: matchedExisting ? (matchedExisting.shield ?? 0) : 0,
      level: matchedExisting ? (matchedExisting.level ?? 1) : 1,
      poisonCards: matchedExisting ? (matchedExisting.poisonCards ?? 0) : 0,
      burnCount: matchedExisting ? (matchedExisting.burnCount ?? 0) : 0,
      actionCardsHand: matchedExisting?.actionCardsHand?.length
        ? matchedExisting.actionCardsHand
        : (Array.isArray(cautionPlayer.actionCardsHand) ? cautionPlayer.actionCardsHand : []),
      isCautionMode: true,
      isRemote: true,
      isDigital: true,
      ...(isSetupRoom ? { cautionActionCardUsed: false, turnActionCompleted: false } : {})
    };

    const updatedPlayers = matchedExisting
      ? existingPlayers.map(p => (String(p.id) === String(matchedExisting.id) ? { ...p, ...playerEntry } : p))
      : [...existingPlayers, playerEntry];
    const resolvedPlayer = updatedPlayers.find(p => String(p.id) === String(playerEntry.id)) || playerEntry;

    const prevCautionIds = Array.isArray(gState.cautionPlayerIds) ? gState.cautionPlayerIds.map(String) : [];
    const nextCautionIds = Array.from(new Set([...prevCautionIds, String(playerEntry.id)]));

    const updatedState = {
      ...gState,
      players: updatedPlayers,
      cautionPlayerIds: nextCautionIds,
      lastCautionSyncAt: Date.now()
    };

    const upd = await updateGameRoom(cleanCode, updatedState);
    if (upd.error) {
      return { error: upd.error };
    }

    return { gameState: updatedState, player: resolvedPlayer };
  } catch (err) {
    return { error: err.message };
  }
}

/**
 * Delete a game room when game ends
 * @param {string} roomCode - Room code
 * @returns {Object} { success } or { error }
 */
export async function deleteGameRoom(roomCode) {
  if (!supabase) {
    return { error: 'Supabase not configured' };
  }

  try {
    const { error } = await supabase
      .from('active_game_rooms')
      .delete()
      .eq('room_code', roomCode);

    if (error) {
      console.error('Error deleting game room:', error);
      return { error: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error('Exception deleting game room:', err);
    return { error: err.message };
  }
}

/**
 * Re-add a player to the active players list in a room
 * Called when a player reconnects
 * @param {string} roomCode - Room code
 * @param {string} playerId - Player ID to re-activate
 * @returns {Object} { success } or { error }
 */
export async function rejoinGameRoom(roomCode, playerId) {
  if (!supabase) {
    return { error: 'Supabase not configured' };
  }

  try {
    // Fetch current game state
    const { data, error: fetchError } = await supabase
      .from('active_game_rooms')
      .select('game_state')
      .eq('room_code', roomCode)
      .single();

    if (fetchError) {
      return { error: 'Failed to fetch room state' };
    }

    let gameState = data.game_state;

    // Find and re-add player to active state if they were defeated/disconnected
    const updatedPlayers = gameState.players.map(p => {
      if (p.id === playerId) {
        return { ...p, isDefeated: false }; // Re-activate player
      }
      return p;
    });

    gameState = { ...gameState, players: updatedPlayers };

    // Update room with restored state
    const { error: updateError } = await supabase
      .from('active_game_rooms')
      .update({
        game_state: gameState,
        updated_at: new Date().toISOString()
      })
      .eq('room_code', roomCode);

    if (updateError) {
      return { error: 'Failed to update room state' };
    }

    return { success: true, gameState };
  } catch (err) {
    console.error('Exception rejoining game room:', err);
    return { error: err.message };
  }
}
