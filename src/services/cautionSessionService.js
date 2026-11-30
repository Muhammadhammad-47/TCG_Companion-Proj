/**
 * cautionSessionService.js
 * Manages Caution Mode (Hybrid Play) sessions via Supabase Realtime.
 *
 * Captain creates a session → gets a 6-character code.
 * Digital player joins with that code → their score auto-syncs to the Captain's view.
 * Physical players → Captain enters scores manually in the same session.
 */

import { supabase, isSupabaseConfigured } from './supabaseClient';

const SESSION_TABLE = 'caution_sessions';
const SCORES_TABLE  = 'caution_scores';

// In-memory fallback if Supabase is offline or unconfigured
const memorySessions = new Map();
const memoryScores = new Map();

// ─── Session Code Generator ────────────────────────────────────────────────
export function generateSessionCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous O/0/I/1
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// ─── Captain: Create Session ───────────────────────────────────────────────
export async function createCautionSession({ captainId, captainName, sessionName }) {
  const code = generateSessionCode();

  if (!isSupabaseConfigured || !supabase) {
    const localSess = {
      id: `local_sess_${Date.now()}`,
      code,
      captain_id: captainId,
      captain_name: captainName,
      session_name: sessionName || `${captainName}'s Session`,
      status: 'active',
      created_at: new Date().toISOString()
    };
    memorySessions.set(code, localSess);
    memoryScores.set(localSess.id, []);
    return localSess;
  }

  const { data, error } = await supabase
    .from(SESSION_TABLE)
    .insert({
      code,
      captain_id:   captainId,
      captain_name: captainName,
      session_name: sessionName || `${captainName}'s Session`,
      status:       'active',
      created_at:   new Date().toISOString()
    })
    .select()
    .single();

  if (error) {
    // Graceful fallback to memory session
    console.warn('Caution table insert failed, falling back to local session:', error.message);
    const localSess = {
      id: `local_sess_${Date.now()}`,
      code,
      captain_id: captainId,
      captain_name: captainName,
      session_name: sessionName || `${captainName}'s Session`,
      status: 'active',
      created_at: new Date().toISOString()
    };
    memorySessions.set(code, localSess);
    memoryScores.set(localSess.id, []);
    return localSess;
  }
  return data;
}

// ─── Fetch Session by Code ─────────────────────────────────────────────────
export async function fetchSessionByCode(code) {
  const cleanCode = (code || '').toUpperCase().trim();
  if (!cleanCode) return null;

  if (memorySessions.has(cleanCode)) {
    return memorySessions.get(cleanCode);
  }

  if (!isSupabaseConfigured || !supabase) return null;

  try {
    const { data, error } = await supabase
      .from(SESSION_TABLE)
      .select('*')
      .eq('code', cleanCode)
      .eq('status', 'active')
      .maybeSingle();

    if (error) {
      console.warn('fetchSessionByCode error:', error.message);
      return memorySessions.get(cleanCode) || null;
    }
    return data;
  } catch (err) {
    return memorySessions.get(cleanCode) || null;
  }
}

// ─── Fetch All Scores for a Session ───────────────────────────────────────
export async function fetchSessionScores(sessionId) {
  if (!sessionId) return [];

  if (!isSupabaseConfigured || !supabase || sessionId.startsWith('local_')) {
    return memoryScores.get(sessionId) || [];
  }

  try {
    const { data, error } = await supabase
      .from(SCORES_TABLE)
      .select('*')
      .eq('session_id', sessionId)
      .order('score', { ascending: false });

    if (error) {
      console.warn('fetchSessionScores error:', error.message);
      return memoryScores.get(sessionId) || [];
    }
    return data || [];
  } catch (err) {
    return memoryScores.get(sessionId) || [];
  }
}

// ─── Upsert a Player's Score ──────────────────────────────────────────────
export async function upsertPlayerScore({ sessionId, playerId, playerName, characterId, score, isDigital }) {
  if (!sessionId || !playerId) return;

  const scoreEntry = {
    session_id:   sessionId,
    player_id:    playerId,
    player_name:  playerName,
    character_id: characterId || null,
    score:        score || 0,
    is_digital:   Boolean(isDigital),
    updated_at:   new Date().toISOString()
  };

  // Update in-memory state
  const curList = memoryScores.get(sessionId) || [];
  const idx = curList.findIndex(p => p.player_id === playerId);
  if (idx >= 0) curList[idx] = scoreEntry;
  else curList.push(scoreEntry);
  curList.sort((a, b) => (b.score || 0) - (a.score || 0));
  memoryScores.set(sessionId, curList);

  if (!isSupabaseConfigured || !supabase || sessionId.startsWith('local_')) {
    return;
  }

  try {
    const { error } = await supabase
      .from(SCORES_TABLE)
      .upsert(scoreEntry, { onConflict: 'session_id,player_id' });

    if (error) {
      console.warn('upsertPlayerScore error:', error.message);
    }
  } catch (err) {
    console.warn('upsertPlayerScore exception:', err);
  }
}

// ─── Captain: Add a Manual Physical Player ────────────────────────────────
export async function addPhysicalPlayer({ sessionId, playerName, score }) {
  const manualId = `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await upsertPlayerScore({
    sessionId,
    playerId:   manualId,
    playerName,
    score:      score || 0,
    isDigital:  false
  });
  return manualId;
}

// ─── Captain: Close Session ────────────────────────────────────────────────
export async function closeCautionSession(sessionId) {
  if (!sessionId) return;
  if (sessionId.startsWith('local_')) {
    for (const [code, sess] of memorySessions.entries()) {
      if (sess.id === sessionId) {
        memorySessions.delete(code);
        memoryScores.delete(sessionId);
        break;
      }
    }
    return;
  }
  if (!isSupabaseConfigured || !supabase) return;

  try {
    await supabase
      .from(SESSION_TABLE)
      .update({ status: 'closed', closed_at: new Date().toISOString() })
      .eq('id', sessionId);
  } catch (e) {
    console.warn('closeCautionSession error:', e);
  }
}

// ─── Realtime: Subscribe to Score Changes ─────────────────────────────────
export function subscribeToSessionScores(sessionId, onUpdate) {
  if (!sessionId || !isSupabaseConfigured || !supabase || sessionId.startsWith('local_')) {
    return () => {};
  }

  try {
    const channel = supabase
      .channel(`caution_scores_${sessionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: SCORES_TABLE, filter: `session_id=eq.${sessionId}` },
        () => onUpdate()
      )
      .subscribe();

    return () => { try { supabase.removeChannel(channel); } catch (e) {} };
  } catch (err) {
    console.warn('Realtime subscription error:', err);
    return () => {};
  }
}

// ─── Verify Purchase: check character_licenses table ──────────────────────
export async function verifyCardPurchase(userId, characterId) {
  if (!userId || !characterId) return { verified: false, reason: 'Missing user or character info' };

  if (!isSupabaseConfigured || !supabase) {
    return { verified: false, reason: 'Offline / guest mode. Verification unavailable.' };
  }

  try {
    const { data, error } = await supabase
      .from('character_licenses')
      .select('is_unlocked, unlocked_via, unlocked_at')
      .eq('user_id', userId)
      .eq('character_id', characterId.toLowerCase())
      .maybeSingle();

    if (error) return { verified: false, reason: 'Could not connect to purchase records.' };
    if (!data)  return { verified: false, reason: 'No purchase record found for this card.' };
    if (!data.is_unlocked) return { verified: false, reason: 'Card exists in account but is not yet unlocked.' };

    return {
      verified:    true,
      unlockedVia: data.unlocked_via || 'purchase',
      unlockedAt:  data.unlocked_at
    };
  } catch (err) {
    return { verified: false, reason: 'Verification failed. Please check your connection.' };
  }
}
