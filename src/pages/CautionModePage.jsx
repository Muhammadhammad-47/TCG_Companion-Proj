import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  AlertTriangle,
  ShieldCheck,
  ShoppingBag,
  RefreshCw,
  Zap,
  Heart,
  Radio,
  QrCode,
  Crown,
  Lock,
  History,
  Trophy,
  Shield,
  Swords,
  SkipForward,
  Dices
} from 'lucide-react';
import './CautionModePage.css';
import { CHARACTERS, getAssetUrl } from '../game/data/characters';
import ElementIcon from '../game/components/ElementIcon';
import { characterLicenseService } from '../services/characterLicenseService';
import { authService } from '../services/authService';
import {
  fetchSessionByCode,
  fetchSessionScores,
  subscribeToSessionScores
} from '../services/cautionSessionService';
import {
  fetchGameRoom,
  subscribeToGameRoom,
  joinGameRoomAsCaution,
  updateGameRoom
} from '../services/roomService';
import { advanceTurn, drawRandomCards, checkZombieStatus } from '../game/utils/gameEngine';
import CardActionModal from '../game/components/CardActionModal';
import DiceRollerModal from '../game/components/DiceRollerModal';
import { soundFX } from '../game/utils/audio';
import { StoreModal } from '../components/StoreModal';
import QRScannerModal from '../components/QRScannerModal';

export default function CautionModePage() {
  const navigate = useNavigate();

  // User details
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);

  // Purchase & Card Verification State
  const [isLoadingPurchases, setIsLoadingPurchases] = useState(true);
  const [ownedCards, setOwnedCards] = useState([]);
  const [selectedCharacterId, setSelectedCharacterId] = useState(null);

  // Modals for purchasing cards or redeeming physical QR codes
  const [isStoreOpen, setIsStoreOpen] = useState(false);
  const [isQRScannerOpen, setIsQRScannerOpen] = useState(false);

  // Digital Player Live Match / Score Calculator Room State (View-Only + Card History Sync)
  const [joinCode, setJoinCode] = useState('');
  const [connectedRoomCode, setConnectedRoomCode] = useState(null);
  const [roomGameState, setRoomGameState] = useState(null);
  const [linkedRoomPlayerId, setLinkedRoomPlayerId] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [sessionScores, setSessionScores] = useState([]);
  const [isJoined, setIsJoined] = useState(false);
  const [playerHP, setPlayerHP] = useState(100);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');
  const [showCardActionModal, setShowCardActionModal] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [isTurnModalMinimized, setIsTurnModalMinimized] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState(null);
  const [activeDiceCombatData, setActiveDiceCombatData] = useState(null);
  const [turnError, setTurnError] = useState(null);
  const lastLocalCautionActionAtRef = useRef(0);
  const registeredCautionRoomRef = useRef(null);

  // --------------------------------------------------------------------------
  // 1. INITIAL LOAD & SYSTEM PURCHASE VERIFICATION
  // --------------------------------------------------------------------------
  const checkAccountPurchases = async (user, profileParam = null) => {
    setIsLoadingPurchases(true);
    const uid = user?.id || 'guest';
    const prof = profileParam || userProfile;

    const isProOrPremium = Boolean(
      prof?.is_premium === true ||
      prof?.is_pro === true ||
      prof?.is_admin === true ||
      prof?.role === 'admin' ||
      prof?.role === 'superadmin'
    );

    if (isProOrPremium) {
      const allVerified = Object.values(CHARACTERS).map(char => ({
        ...char,
        license: {
          isUnlocked: true,
          unlockedVia: prof?.is_premium ? 'PRO Subscription' : 'VIP Admin Pass',
          canPlay: true
        }
      }));
      setOwnedCards(allVerified);
      setSelectedCharacterId(prev => prev || allVerified[0].id);
      setIsLoadingPurchases(false);
      return;
    }

    try {
      const licenses = await characterLicenseService.getAllCharacterLicenses(uid);
      const verified = [];
      for (const [charId, lic] of Object.entries(licenses)) {
        if (lic && lic.isUnlocked && CHARACTERS[charId]) {
          verified.push({
            ...CHARACTERS[charId],
            license: lic
          });
        }
      }

      setOwnedCards(verified);

      if (verified.length > 0) {
        setSelectedCharacterId(prev => prev || verified[0].id);
        setPlayerHP(verified[0].baseHP || 100);
      } else {
        setSelectedCharacterId(null);
      }
    } catch (err) {
      console.warn('Error checking account purchases:', err);
      const verified = [];
      for (const char of Object.values(CHARACTERS)) {
        const lic = characterLicenseService.getLicenseSync(uid, char.id);
        if (lic && lic.isUnlocked) {
          verified.push({ ...char, license: lic });
        }
      }
      setOwnedCards(verified);
      if (verified.length > 0) {
        setSelectedCharacterId(verified[0].id);
        setPlayerHP(verified[0].baseHP || 100);
      }
    } finally {
      setIsLoadingPurchases(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function loadUserAndVerify() {
      try {
        const u = await authService.getCurrentUser();
        let prof = null;
        if (isMounted) {
          setCurrentUser(u);
          if (u) {
            prof = await authService.getProfile(u.id);
            if (isMounted) setUserProfile(prof);
          }
          await checkAccountPurchases(u, prof);
        }
      } catch (err) {
        console.warn('Auth check error in CautionMode:', err);
        if (isMounted) setIsLoadingPurchases(false);
      }
    }
    loadUserAndVerify();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (selectedCharacterId && CHARACTERS[selectedCharacterId]) {
      setPlayerHP(CHARACTERS[selectedCharacterId].baseHP || 100);
    }
  }, [selectedCharacterId]);

  // --------------------------------------------------------------------------
  // 2. JOIN SCORE CALCULATOR VIA ROOM CODE (VIEW-ONLY + CARD HISTORY SYNC)
  // --------------------------------------------------------------------------
  const resolveMatchedPlayerId = (gState, charId) => {
    const rawList = gState?.players || [];
    if (rawList.length === 0) return null;
    const playersList = rawList.map((p, idx) => (
      p && typeof p === 'object'
        ? { ...p, _idx: idx }
        : {
            id: p,
            _idx: idx,
            characterId: gState?.characterStates?.[p]?.id || gState?.characterStates?.[p]?.characterId,
            name: gState?.playerNames?.[p] || gState?.characterStates?.[p]?.name || String(p)
          }
    ));
    const nonCaptainCaution = playersList.filter(p => !p.isCaptain && (p.isCautionMode || p.isRemote));
    const uName = (userProfile?.username || userProfile?.display_name || '').toLowerCase();
    if (uName) {
      const byCautionName = nonCaptainCaution.find(p => (p.name || '').toLowerCase() === uName);
      if (byCautionName) return byCautionName.id;
    }
    const byCautionChar = nonCaptainCaution.find(p => (p.characterId || p.id)?.toLowerCase() === (charId || '').toLowerCase());
    if (byCautionChar) return byCautionChar.id;
    if (uName) {
      const byName = playersList.find(p => !p.isCaptain && (p._idx !== 0 || p.isCautionMode) && (p.name || '').toLowerCase() === uName);
      if (byName) return byName.id;
    }
    return null;
  };

  const handleJoinSession = async () => {
    const cleanCode = (joinCode || '').toUpperCase().trim();
    if (!cleanCode || cleanCode.length < 4) {
      setSyncStatus('Please enter a valid Room Code shared by the Host / Captain.');
      return;
    }

    setIsSyncing(true);
    setSyncStatus('Connecting to Score Calculator room...');

    try {
      const selectedCharObj = CHARACTERS[selectedCharacterId] || ownedCards[0] || CHARACTERS.chynaman;
      const cautionPlayerPayload = {
        id: currentUser?.id ? `caution_${currentUser.id}` : `caution_${Date.now()}`,
        name: userProfile?.username || userProfile?.display_name || selectedCharObj?.name || 'Remote Duelist',
        characterId: selectedCharObj?.id || 'chynaman',
        startingHP: selectedCharObj?.baseHP || 100,
        maxHP: selectedCharObj?.maxHP || 200,
        actionCardsHand: drawRandomCards(10)
      };

      const joinRes = await joinGameRoomAsCaution(cleanCode, cautionPlayerPayload);
      if (joinRes && joinRes.gameState) {
        lastLocalCautionActionAtRef.current = joinRes.gameState?.lastCautionSyncAt || Date.now();
        setConnectedRoomCode(cleanCode);
        setRoomGameState(joinRes.gameState);
        setLinkedRoomPlayerId(joinRes.player?.id || resolveMatchedPlayerId(joinRes.gameState, selectedCharObj?.id) || cautionPlayerPayload.id);
        setActiveSession(null);
        setIsJoined(true);
        setSyncStatus(`Live Sync Active · Room #${cleanCode}`);
        soundFX?.playPowerUp?.();
        setIsSyncing(false);
        return;
      }

      if (joinRes?.error && (joinRes.error.includes('locked') || joinRes.error.includes('full'))) {
        setSyncStatus(joinRes.error);
        setIsSyncing(false);
        return;
      }

      const session = await fetchSessionByCode(cleanCode);
      if (session) {
        setActiveSession(session);
        setConnectedRoomCode(null);
        setRoomGameState(null);
        const scores = await fetchSessionScores(session.id);
        setSessionScores(scores);
        setIsJoined(true);
        setSyncStatus(`Connected to Session #${session.code} (View-Only)`);
        soundFX?.playPowerUp?.();
        setIsSyncing(false);
        return;
      }

      setSyncStatus(joinRes?.error || 'Room not found. Verify the Room Code with the Host / Captain.');
    } catch (err) {
      setSyncStatus(`Connection failed: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!isJoined || !connectedRoomCode) return;

    const applyRemoteState = (incomingState) => {
      if (!incomingState) return;
      const remoteVersionTs = Math.max(incomingState.lastCaptainSyncAt || 0, incomingState.lastCautionSyncAt || 0);
      if (remoteVersionTs > 0 && remoteVersionTs < lastLocalCautionActionAtRef.current) {
        return;
      }
      if (linkedRoomPlayerId && Array.isArray(incomingState.players)) {
        const hasSelf = incomingState.players.some(p => {
          const pId = p && typeof p === 'object' ? p.id : p;
          return String(pId) === String(linkedRoomPlayerId);
        });
        if (!hasSelf) return;
      }
      setRoomGameState(incomingState);
    };

    const unsub = subscribeToGameRoom(connectedRoomCode, (updatedState) => {
      applyRemoteState(updatedState);
      setSyncStatus(`Live Sync Active · Room #${connectedRoomCode}`);
    });

    const pollInterval = setInterval(async () => {
      try {
        const res = await fetchGameRoom(connectedRoomCode);
        if (res?.gameState) {
          applyRemoteState(res.gameState);
        }
      } catch (e) {}
    }, 2000);

    return () => {
      unsub?.();
      clearInterval(pollInterval);
    };
  }, [isJoined, connectedRoomCode, linkedRoomPlayerId]);

  useEffect(() => {
    if (!isJoined || !activeSession?.id) return;
    const unsub = subscribeToSessionScores(activeSession.id, async () => {
      const scores = await fetchSessionScores(activeSession.id);
      setSessionScores(scores);
    });
    return () => unsub?.();
  }, [isJoined, activeSession?.id]);

  useEffect(() => {
    if (roomGameState && selectedCharacterId) {
      setLinkedRoomPlayerId(prev => prev || resolveMatchedPlayerId(roomGameState, selectedCharacterId));
    }
  }, [selectedCharacterId, roomGameState]);

  const selectedChar = CHARACTERS[selectedCharacterId] || ownedCards[0] || null;

  // Normalize room players (handles both BattleArena object players and KontrolaArena string IDs)
  const rawPlayers = Array.isArray(roomGameState?.players) ? roomGameState.players : [];
  const roomPlayers = rawPlayers.map((p) => {
    if (p && typeof p === 'object') {
      const charDef = CHARACTERS[p.characterId] || {};
      return {
        ...p,
        hp: p.hp ?? p.startingHP ?? charDef.baseHP ?? 100,
        maxHP: p.maxHP ?? charDef.maxHP ?? 200,
        energyTokens: p.energyTokens ?? p.startingET ?? 5,
        shield: p.shield ?? 0,
        level: p.level ?? 1
      };
    }
    const cState = roomGameState?.characterStates?.[p] || {};
    return {
      id: p,
      name: roomGameState?.playerNames?.[p] || cState.name || String(p),
      characterId: cState.id || cState.characterId,
      hp: cState.hp ?? 100,
      energyTokens: cState.energyTokens ?? 5,
      shield: cState.shield ?? 0,
      level: cState.level ?? 1
    };
  });
  const matchedPlayer = roomPlayers.find(p => String(p.id) === String(linkedRoomPlayerId)) || null;
  const cautionOpponents = roomPlayers.filter(p => String(p.id) !== String(linkedRoomPlayerId) && !p.isDefeated && (p.hp ?? 100) > 0);
  const defaultCautionTarget = cautionOpponents.find(p => String(p.id) === String(selectedTargetId)) || cautionOpponents[0] || null;

  // Register this Caution Mode player in the shared room state so the Captain's screen locks during their turn
  useEffect(() => {
    if (!isJoined || !connectedRoomCode || !roomGameState || !linkedRoomPlayerId || !matchedPlayer) return;
    if (matchedPlayer.isCaptain) return;
    const regKey = `${connectedRoomCode}:${linkedRoomPlayerId}`;
    const existingIds = Array.isArray(roomGameState.cautionPlayerIds) ? roomGameState.cautionPlayerIds : [];
    const alreadyRegistered = Boolean(matchedPlayer.isCautionMode && existingIds.includes(String(linkedRoomPlayerId)));
    if (alreadyRegistered || registeredCautionRoomRef.current === regKey) return;

    registeredCautionRoomRef.current = regKey;
    const updatedPlayers = roomPlayers.map(p => (
      String(p.id) === String(linkedRoomPlayerId) ? { ...p, isCautionMode: true } : p
    ));
    const nextCautionIds = Array.from(new Set([...existingIds.map(String), String(linkedRoomPlayerId)]));
    commitRoomStateUpdate({
      ...roomGameState,
      players: updatedPlayers,
      cautionPlayerIds: nextCautionIds
    });
  }, [isJoined, connectedRoomCode, roomGameState, linkedRoomPlayerId, matchedPlayer]);
  const liveHP = matchedPlayer ? (matchedPlayer.hp ?? 0) : playerHP;
  const liveET = matchedPlayer ? (matchedPlayer.energyTokens ?? 0) : 5;
  const liveShield = matchedPlayer ? (matchedPlayer.shield ?? 0) : 0;
  const liveLevel = matchedPlayer ? (matchedPlayer.level ?? 1) : 1;
  const cardHistoryLogs = roomGameState?.logs || roomGameState?.history || [];

  const activeTurnIdxForCheck = typeof roomGameState?.activePlayerIndex === 'number'
    ? roomGameState.activePlayerIndex
    : -1;
  const currentTurnPlayerId = roomGameState?.turn
    || (activeTurnIdxForCheck >= 0 && roomPlayers[activeTurnIdxForCheck] ? roomPlayers[activeTurnIdxForCheck].id : null);
  const isMyTurn = Boolean(
    isJoined &&
    connectedRoomCode &&
    roomGameState &&
    roomGameState.status !== 'setup' &&
    currentTurnPlayerId != null &&
    linkedRoomPlayerId != null &&
    String(currentTurnPlayerId) === String(linkedRoomPlayerId) &&
    !matchedPlayer?.isDefeated &&
    !roomGameState?.winner
  );

  // Auto-open the Score Calculator Turn Modal whenever it becomes this Caution Mode player's turn
  useEffect(() => {
    if (isMyTurn) {
      setIsTurnModalMinimized(false);
    }
  }, [isMyTurn]);

  // Sync Caution Mode player's own turn action back to Score Calculator room
  const commitRoomStateUpdate = async (nextState) => {
    if (!connectedRoomCode || !nextState) return;
    const now = Date.now();
    lastLocalCautionActionAtRef.current = now;
    const isSetupPhase = nextState.status === 'setup';
    const stampedState = {
      ...nextState,
      status: isSetupPhase ? 'setup' : 'active',
      isLocked: isSetupPhase ? false : true,
      lastCautionSyncAt: now
    };
    setRoomGameState(stampedState);
    try {
      await updateGameRoom(connectedRoomCode, stampedState);
      setSyncStatus(`Turn synced · Room #${connectedRoomCode}`);
    } catch (err) {
      setTurnError('Failed to sync turn to Score Calculator.');
    }
  };

  const replaceHandCard = (hand = [], playedInstanceId) => {
    const idx = hand.findIndex(c => c && c.instanceId === playedInstanceId);
    const nextHand = [...hand];
    if (idx !== -1) {
      nextHand.splice(idx, 1);
      nextHand.push(...drawRandomCards(1));
    }
    return nextHand;
  };

  const handleCautionClaimET = async () => {
    if (!isMyTurn || !matchedPlayer || matchedPlayer.claimedTurnET) return;
    soundFX?.playPowerUp?.();
    const updatedPlayers = roomPlayers.map(p => (
      String(p.id) === String(matchedPlayer.id)
        ? { ...p, energyTokens: Math.min(10, (p.energyTokens || 0) + 1), claimedTurnET: true }
        : p
    ));
    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: 'Claimed +1 Turn Energy Token (Caution Mode)',
      type: 'energy',
      amount: '+1 ET'
    };
    await commitRoomStateUpdate({
      ...roomGameState,
      players: updatedPlayers,
      history: [newLog, ...(roomGameState?.history || [])]
    });
  };

  const handleCautionEndTurn = async () => {
    if (!isMyTurn || !roomGameState) return;
    soundFX?.playMenuHover?.();
    const nextState = advanceTurn(roomGameState);
    await commitRoomStateUpdate(nextState);
  };

  const handleCautionDiscardCard = async (cardToDiscard) => {
    if (!isMyTurn || !matchedPlayer || !cardToDiscard) return;
    soundFX?.playCard?.();
    setShowCardActionModal(false);
    const updatedPlayers = roomPlayers.map(p => (
      String(p.id) === String(matchedPlayer.id)
        ? { ...p, actionCardsHand: replaceHandCard(p.actionCardsHand, cardToDiscard.instanceId), turnActionCompleted: true }
        : p
    ));
    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: `Discarded ${cardToDiscard.name} & drew replacement (Caution Mode)`,
      type: 'discard',
      amount: ''
    };
    const nextState = advanceTurn({
      ...roomGameState,
      players: updatedPlayers,
      history: [newLog, ...(roomGameState?.history || [])]
    });
    await commitRoomStateUpdate(nextState);
  };

  const handleCautionApplyInstantEffect = async ({ type, sourcePlayerId, targetPlayerId, costET = 0, amount = 0, cardName = null, actionCardId = null, playedInstanceId }) => {
    if (!isMyTurn || !matchedPlayer) return;
    setShowCardActionModal(false);
    setTurnError(null);

    if ((matchedPlayer.energyTokens || 0) < costET) {
      setTurnError(`Need ${costET} ET, but you have ${matchedPlayer.energyTokens || 0} ET.`);
      return;
    }

    soundFX?.playCard?.();
    let logText = `Played ${cardName || type.toUpperCase()}`;
    let amtText = '';
    let grantExtraTurn = false;

    let updatedPlayers = roomPlayers.map(p => {
      if (String(p.id) === String(sourcePlayerId || matchedPlayer.id)) {
        const nextP = {
          ...p,
          energyTokens: Math.max(0, (p.energyTokens || 0) - costET),
          actionCardsHand: replaceHandCard(p.actionCardsHand, playedInstanceId),
          turnActionCompleted: true
        };
        if (type === 'heal' || type === 'vitality') {
          const maxCap = p.maxHp || p.startingHP || 100;
          const healed = Math.min(maxCap, (p.hp || 0) + (amount || 10));
          amtText = `+${healed - (p.hp || 0)} HP`;
          nextP.hp = healed;
          logText = `Used ${cardName || 'Heal'} (+${amount || 10} HP)`;
        } else if (type === 'shield') {
          const upperCardName = (cardName || '').toUpperCase();
          const lowerCardId = (actionCardId || '').toLowerCase();
          nextP.shield = (p.shield || 0) + (amount || 25);
          if (upperCardName.includes('SACRED') || lowerCardId.includes('sacred')) {
            nextP.sacredProtection = true;
            nextP.poisonCards = 0;
            nextP.poisonCount = 0;
            nextP.burnTurns = 0;
            nextP.burnCount = 0;
            nextP.isBurning = false;
            logText = `Activated SHIELD SACRED PROTECTION (+${amount || 100} Shield & cleared/negated poison/burns for 1 turn)`;
          } else if (upperCardName.includes('ADVANCE') || lowerCardId.includes('advance')) {
            nextP.hasAdvanceShield = true;
            logText = `Activated ${cardName || 'Shield Advance'} (+${amount || 100} Shield)`;
          } else if (upperCardName.includes('FIRE') || lowerCardId.includes('fire')) {
            nextP.hasFireShield = true;
            nextP.immuneFire = true;
            logText = `Activated ${cardName || 'Shield Fire'} (+${amount || 50} Shield, 0 Fire damage)`;
          } else {
            if (upperCardName.includes('BASIC') || lowerCardId.includes('basic') || (amount || 25) === 25) {
              nextP.hasBasicShield = true;
            }
            logText = `Activated ${cardName || 'Shield'} (+${amount || 25} Shield)`;
          }
          amtText = `+${amount || 25} Shield`;
        } else if (type === 'antidote') {
          const cured = Math.min(p.poisonCards || 0, amount || 1);
          nextP.poisonCards = Math.max(0, (p.poisonCards || 0) - (amount || 1));
          amtText = `-${cured} Poison`;
          logText = `Used ${cardName || 'Antidote'} (removed ${cured} Poison)`;
        } else if (type === 'time_machine') {
          nextP.extraTurns = (p.extraTurns || 0) + 1;
          grantExtraTurn = true;
          logText = 'Played TIME MACHINE (+1 Extra Turn)';
        }
        return checkZombieStatus(nextP);
      }
      return p;
    });

    if (targetPlayerId && String(targetPlayerId) !== String(matchedPlayer.id)) {
      updatedPlayers = updatedPlayers.map(p => {
        if (String(p.id) === String(targetPlayerId)) {
          const nextT = { ...p };
          if (type === 'poison') {
            const stacks = amount || 1;
            const dmg = stacks * 10;
            nextT.poisonCards = (nextT.poisonCards || 0) + stacks;
            nextT.hp = Math.max(0, (nextT.hp || 0) - dmg);
            amtText = `-${dmg} HP · +${stacks} Poison`;
            logText = `Inflicted ${cardName || 'Poison'} on ${p.name}`;
          } else if (type === 'sleepy') {
            nextT.sleepTurns = (nextT.sleepTurns || 0) + (amount || 1);
            logText = `Put ${p.name} to sleep (${amount || 1} turn)`;
          } else if (type === 'freeze') {
            nextT.isFrozen = true;
            nextT.freezeTurns = (nextT.freezeTurns || 0) + (amount || 1);
            logText = `Froze ${p.name} (${amount || 1} turn)`;
          }
          return checkZombieStatus(nextT);
        }
        return p;
      });
    }

    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: `${logText}${grantExtraTurn ? ' (Extra Turn!)' : ''}`,
      type: type || 'action',
      amount: amtText
    };

    await commitRoomStateUpdate({
      ...roomGameState,
      players: updatedPlayers,
      history: [newLog, ...(roomGameState?.history || [])]
    });
  };

  const handleCautionInitiateCombat = ({ attacker, defender, actionCard, characterMove, amplifyBonus = 0, isBackStab = false }) => {
    if (!isMyTurn || !matchedPlayer) return;
    setShowCardActionModal(false);
    setTurnError(null);
    const totalET = (actionCard?.costET || 0) + (characterMove?.costET || 0);
    if ((attacker?.energyTokens || 0) < totalET) {
      setTurnError(`Insufficient ET! Need ${totalET} ET, have ${attacker?.energyTokens || 0} ET.`);
      return;
    }
    setActiveDiceCombatData({
      attacker,
      defender,
      actionCard,
      characterMove,
      amplifyBonus,
      totalET,
      playerCount: roomPlayers.length,
      isBackStab
    });
  };

  const handleCautionCombatComplete = async ({ combatData, result }) => {
    setActiveDiceCombatData(null);
    if (!roomGameState || !matchedPlayer) return;

    const { attacker, defender, actionCard, characterMove, totalET } = combatData;
    const damage = result?.damageDealt || 0;

    const updatedPlayers = roomPlayers.map(p => {
      if (String(p.id) === String(attacker.id)) {
        const nextA = {
          ...p,
          energyTokens: Math.max(0, (p.energyTokens || 0) - (totalET || 0)),
          actionCardsHand: replaceHandCard(p.actionCardsHand, actionCard?.instanceId),
          turnActionCompleted: true
        };
        return checkZombieStatus(nextA);
      }
      if (defender && String(p.id) === String(defender.id)) {
        let nextHp = Math.max(0, (p.hp || 0) - damage);
        const nextD = {
          ...p,
          hp: nextHp,
          isDefeated: nextHp <= 0,
          poisonCards: (p.poisonCards || 0) + (result?.poisonStacks || 0),
          burnCount: (p.burnCount || 0) + (result?.isMiss ? 0 : (result?.burnStacks || 0))
        };
        return checkZombieStatus(nextD);
      }
      return p;
    });

    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: attacker.name,
      action: result?.isMiss
        ? `Attacked ${defender?.name || 'Opponent'} with ${characterMove?.name || actionCard?.name} — MISSED!`
        : `Attacked ${defender?.name || 'Opponent'} with ${characterMove?.name || actionCard?.name} for -${damage} HP`,
      type: result?.isMiss ? 'miss' : 'attack',
      amount: damage > 0 ? `-${damage} HP` : ''
    };

    await commitRoomStateUpdate({
      ...roomGameState,
      players: updatedPlayers,
      history: [newLog, ...(roomGameState?.history || [])]
    });
  };

  return (
    <div className="caution-container">
      <div className="caution-bg-glow-orange"></div>
      <div className="caution-bg-glow-cyan"></div>

      {/* COMPACT CYBER HUD HEADER */}
      <header className="caution-header">
        <button
          className="caution-back-btn"
          onClick={() => {
            soundFX?.playMenuSelect?.();
            navigate('/');
          }}
          title="Return to Main Hub"
        >
          <ArrowLeft size={16} />
          <span>EXIT TO HUB</span>
        </button>

        <div className="caution-title-group">
          <div className="caution-title">
            <AlertTriangle size={20} color="#FBC80D" />
            <span>CAUTION MODE · DIGITAL RECOVERY</span>
          </div>
          <div className="caution-subtitle">
            {isJoined
              ? `Connected to Score Calculator #${connectedRoomCode || activeSession?.code} · View-Only Live Sync`
              : 'Recover Forgotten Card & Connect to Score Calculator via Room Code'}
          </div>
        </div>

        {/* Right HUD Status / Disconnect */}
        {isJoined ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <span className="badge-digital" style={{ background: 'rgba(57, 255, 20, 0.12)', borderColor: '#39ff14', color: '#39ff14' }}>
              <Lock size={13} /> #{connectedRoomCode || activeSession?.code} · VIEW-ONLY
            </span>
            <button
              className="caution-secondary-btn"
              onClick={() => {
                setIsJoined(false);
                setConnectedRoomCode(null);
                setRoomGameState(null);
                setLinkedRoomPlayerId(null);
                setActiveSession(null);
                setSyncStatus('');
              }}
              style={{ padding: '6px 12px', fontSize: '0.78rem' }}
            >
              Disconnect
            </button>
          </div>
        ) : (
          <div style={{ width: '90px' }} />
        )}
      </header>

      {/* MAIN CONTENT */}
      <main className="caution-content-area">
        {isLoadingPurchases ? (
          <div className="caution-panel" style={{ textAlign: 'center', padding: '50px 20px' }}>
            <RefreshCw size={36} color="#FBC80D" style={{ animation: 'spin 1.5s linear infinite' }} />
            <h3 style={{ color: '#FBC80D', fontSize: '1.3rem', marginTop: '16px' }}>
              VERIFYING PURCHASE RECORDS...
            </h3>
            <p style={{ color: '#94a3b8', fontSize: '0.92rem' }}>
              Checking account for registered physical and digital cards.
            </p>
          </div>
        ) : ownedCards.length === 0 ? (
          /* NO VERIFIED CARD FOUND */
          <div className="caution-panel" style={{ textAlign: 'center', padding: '40px 20px', maxWidth: '720px', margin: '20px auto' }}>
            <div style={{ display: 'inline-flex', padding: '14px', borderRadius: '50%', background: 'rgba(237, 30, 36, 0.15)', marginBottom: '14px' }}>
              <AlertTriangle size={40} color="#ED1E24" />
            </div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '900', color: '#ED1E24', marginBottom: '8px' }}>
              NO VERIFIED CARD FOUND
            </h3>
            <p style={{ color: '#cbd5e1', maxWidth: '560px', margin: '0 auto 18px', fontSize: '0.95rem', lineHeight: '1.5' }}>
              Caution Mode recovers your physical card digitally if you forgot it. Scan your physical card QR code or purchase a digital license in the Store to enter.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="caution-cta-btn" onClick={() => setIsQRScannerOpen(true)}>
                <QrCode size={18} />
                <span>SCAN PHYSICAL CARD QR</span>
              </button>
              <button className="caution-secondary-btn" onClick={() => setIsStoreOpen(true)}>
                <ShoppingBag size={18} />
                <span>VISIT CARD STORE</span>
              </button>
              <button className="caution-secondary-btn" onClick={() => checkAccountPurchases(currentUser)}>
                <RefreshCw size={16} />
                <span>RE-CHECK</span>
              </button>
            </div>
          </div>
        ) : !isJoined ? (
          /* PRE-JOIN: FULL-WIDTH 2-COLUMN SETUP (CARD RECOVERY + ROOM CODE CONNECT) */
          <div className="caution-setup-grid">
            {/* Left: Verified Roster Picker */}
            <div className="caution-panel">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#39ff14', fontWeight: '800', fontSize: '0.92rem' }}>
                  <ShieldCheck size={18} />
                  <span>{ownedCards.length} VERIFIED CARD{ownedCards.length > 1 ? 'S' : ''} READY FOR RECOVERY</span>
                </div>
                {(userProfile?.is_premium || userProfile?.is_pro || userProfile?.is_admin || ownedCards.length === Object.keys(CHARACTERS).length) && (
                  <span className="badge-digital">
                    <Crown size={13} /> PRO / VIP ALL-ACCESS
                  </span>
                )}
              </div>

              <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: '8px' }}>
                Select the character card you forgot to bring:
              </div>

              <div className="caution-char-grid">
                {ownedCards.map(char => {
                  const isSelected = selectedCharacterId === char.id;
                  return (
                    <div
                      key={char.id}
                      className={`caution-char-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        soundFX?.playMenuSelect?.();
                        setSelectedCharacterId(char.id);
                      }}
                    >
                      <span className="caution-char-license-badge unlocked">VERIFIED</span>
                      <div
                        className="caution-char-avatar-wrap"
                        style={{
                          border: `2px solid ${isSelected ? '#FBC80D' : (char.themeColor || '#00f0ff')}`,
                          boxShadow: isSelected ? `0 0 12px ${char.themeColor || '#FBC80D'}` : 'none'
                        }}
                      >
                        <img src={getAssetUrl(char.image)} alt={char.name} className="caution-char-avatar-img" />
                      </div>
                      <div className="caution-char-name">{char.name}</div>
                      <div className="caution-char-element-badge" style={{ color: char.themeColor || '#FBC80D', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}>
                        <ElementIcon element={char.element} size={11} />
                        <span>{char.element || 'Fighter'}</span>
                      </div>
                      <div className="caution-char-hp-pill">{char.baseHP} HP</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Connect to Score Calculator + Selected Card Preview */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="caution-panel-cyan">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                  <Radio size={22} color="#00f0ff" />
                  <div>
                    <div style={{ fontWeight: '900', fontSize: '1.05rem', color: '#00f0ff' }}>
                      CONNECT TO SCORE CALCULATOR
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                      {syncStatus || 'Enter the 6-character Room Code shown in the Host / Captain Score Calculator.'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
                  <input
                    type="text"
                    placeholder="ROOM CODE"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleJoinSession(); }}
                    style={{
                      flex: 1,
                      background: 'rgba(0, 0, 0, 0.7)',
                      border: '1.5px solid rgba(0, 240, 255, 0.5)',
                      borderRadius: '10px',
                      color: '#FBC80D',
                      padding: '10px 14px',
                      fontSize: '1.1rem',
                      letterSpacing: '3px',
                      textAlign: 'center',
                      fontWeight: '900',
                      outline: 'none'
                    }}
                  />
                  <button
                    className="caution-cta-btn"
                    onClick={handleJoinSession}
                    disabled={isSyncing || !joinCode.trim()}
                    style={{ padding: '10px 24px' }}
                  >
                    {isSyncing ? 'SYNCING...' : 'CONNECT'}
                  </button>
                </div>
              </div>

              {selectedChar && (
                <div className="caution-card-preview" style={{ display: 'flex', alignItems: 'center', gap: '16px', textAlign: 'left' }}>
                  <img
                    src={getAssetUrl(selectedChar.image)}
                    alt={selectedChar.name}
                    style={{ width: '110px', height: '150px', objectFit: 'contain', borderRadius: '10px', flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="caution-card-name">{selectedChar.name}</div>
                    <div className="caution-card-title">{selectedChar.title}</div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      <span className="badge-digital" style={{ background: 'rgba(255,255,255,0.06)', borderColor: selectedChar.themeColor || '#FBC80D', color: '#fff' }}>
                        <ElementIcon element={selectedChar.element} size={13} />
                        {selectedChar.element}
                      </span>
                      {selectedChar.weakness && (
                        <span className="badge-digital" style={{ background: 'rgba(237, 30, 36, 0.14)', borderColor: 'rgba(237, 30, 36, 0.5)', color: '#fca5a5' }}>
                          <ElementIcon element={selectedChar.weakness} size={13} />
                          Weak: {typeof selectedChar.weakness === 'object' ? selectedChar.weakness.type : selectedChar.weakness}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                      Base: <strong style={{ color: '#39ff14' }}>{selectedChar.baseHP} HP</strong> · DP: -{selectedChar.defaultDP || 0} · Retreat: {selectedChar.retreatTarget || 3}+
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* CONNECTED: FULL-WIDTH 3-COLUMN ARENA DASHBOARD */
          <div className="caution-arena-grid">
            {/* LEFT COLUMN: RECOVERED DIGITAL CARD & QUICK SWITCH */}
            <div className="caution-card-preview">
              {ownedCards.length > 1 && (
                <div style={{ marginBottom: '10px', textAlign: 'left' }}>
                  <label style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: '800', display: 'block', marginBottom: '4px' }}>
                    RECOVERED CHARACTER
                  </label>
                  <select
                    value={selectedCharacterId || ''}
                    onChange={(e) => {
                      soundFX?.playMenuSelect?.();
                      setSelectedCharacterId(e.target.value);
                    }}
                    style={{
                      width: '100%',
                      background: 'rgba(0, 0, 0, 0.8)',
                      border: '1px solid rgba(251, 200, 13, 0.45)',
                      borderRadius: '8px',
                      color: '#FBC80D',
                      padding: '6px 10px',
                      fontSize: '0.85rem',
                      fontWeight: '800'
                    }}
                  >
                    {ownedCards.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.baseHP} HP)</option>
                    ))}
                  </select>
                </div>
              )}

              {selectedChar && (
                <>
                  <img src={getAssetUrl(selectedChar.image)} alt={selectedChar.name} className="caution-card-img" />
                  <div className="caution-card-name">{selectedChar.name}</div>
                  <div className="caution-card-title">{selectedChar.title}</div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', margin: '8px 0', flexWrap: 'wrap' }}>
                    <span className="badge-digital" style={{ background: 'rgba(255, 255, 255, 0.08)', borderColor: selectedChar.themeColor || '#FBC80D', color: '#fff' }}>
                      <ElementIcon element={selectedChar.element} size={13} />
                      {selectedChar.element}
                    </span>
                    {selectedChar.weakness && (
                      <span className="badge-digital" style={{ background: 'rgba(237, 30, 36, 0.15)', borderColor: 'rgba(237, 30, 36, 0.5)', color: '#fca5a5' }}>
                        <ElementIcon element={selectedChar.weakness} size={13} />
                        Weak: {typeof selectedChar.weakness === 'object' ? selectedChar.weakness.type : selectedChar.weakness}
                      </span>
                    )}
                  </div>

                  <span className="badge-digital" style={{ background: 'rgba(57, 255, 20, 0.12)', borderColor: '#39ff14', color: '#39ff14', marginTop: '4px' }}>
                    <ShieldCheck size={13} /> Recovered Digital Card
                  </span>
                </>
              )}
            </div>

            {/* CENTER COLUMN: VIEW-ONLY LIVE SCORE + COMBINED LEADERBOARD */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {roomPlayers.length > 0 && (
                <div className="caution-panel-cyan" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8rem', color: '#00f0ff', fontWeight: '800', letterSpacing: '0.5px' }}>
                    TRACKING PLAYER SLOT:
                  </span>
                  <select
                    value={linkedRoomPlayerId != null ? String(linkedRoomPlayerId) : ''}
                    onChange={(e) => {
                      const matched = roomPlayers.find(p => String(p.id) === e.target.value);
                      setLinkedRoomPlayerId(matched ? matched.id : e.target.value);
                    }}
                    style={{
                      background: 'rgba(0, 0, 0, 0.85)',
                      border: '1px solid #00f0ff',
                      borderRadius: '8px',
                      color: '#fff',
                      padding: '6px 12px',
                      fontSize: '0.85rem',
                      fontWeight: '700'
                    }}
                  >
                    {roomPlayers.map(p => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name} ({p.hp ?? 0} HP)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="caution-score-box">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: '#FBC80D' }}>
                  <Heart size={20} />
                  <span style={{ fontSize: '0.95rem', fontWeight: '900', letterSpacing: '1px' }}>
                    LIVE HIT POINTS (VIEW-ONLY)
                  </span>
                </div>

                <div className="caution-score-number" style={{ color: liveHP <= 25 ? '#ED1E24' : '#ffffff' }}>
                  {liveHP}
                </div>

                <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                  Level {liveLevel} · Base: {selectedChar?.baseHP || 100} HP · DP: -{selectedChar?.defaultDP || 0} · Retreat: {selectedChar?.retreatTarget || 3}+
                </div>

                <div style={{
                  marginTop: '10px',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  background: 'rgba(251, 200, 13, 0.1)',
                  border: '1px solid rgba(251, 200, 13, 0.35)',
                  color: '#FBC80D',
                  fontSize: '0.78rem',
                  fontWeight: '700',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  <Lock size={13} />
                  <span>View-Only · Calculated live by Host / Captain</span>
                </div>
              </div>

              {/* ET & Shield Row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="caution-panel-cyan" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Zap size={18} color="#00f0ff" />
                    <span style={{ fontWeight: '800', fontSize: '0.9rem', color: '#00f0ff' }}>Energy (ET)</span>
                  </div>
                  <span style={{ fontSize: '1.45rem', fontWeight: '900' }}>{liveET}</span>
                </div>

                <div className="caution-panel" style={{ padding: '12px 16px', borderColor: 'rgba(57, 255, 20, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Shield size={18} color="#39ff14" />
                    <span style={{ fontWeight: '800', fontSize: '0.9rem', color: '#39ff14' }}>Shield</span>
                  </div>
                  <span style={{ fontSize: '1.45rem', fontWeight: '900' }}>{liveShield}</span>
                </div>
              </div>

              {/* YOUR TURN CONTROLS — Minimized Re-Open Banner */}
              {isMyTurn && isTurnModalMinimized && (
                <div className="caution-panel" style={{
                  borderColor: '#39ff14',
                  background: 'linear-gradient(135deg, rgba(57, 255, 20, 0.16) 0%, rgba(6, 11, 24, 0.96) 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}>
                  <span style={{ color: '#39ff14', fontWeight: '900', fontSize: '0.92rem' }}>
                    ⚡ IT&apos;S YOUR TURN — Score Calculator Controls Ready
                  </span>
                  <button
                    className="caution-cta-btn"
                    onClick={() => setIsTurnModalMinimized(false)}
                    style={{ padding: '8px 16px' }}
                  >
                    <Swords size={15} />
                    <span>OPEN TURN SCREEN</span>
                  </button>
                </div>
              )}

              {/* Score Calculator Turn Modal for Caution Mode Player on their turn */}
              {isMyTurn && !isTurnModalMinimized && !activeDiceCombatData && !showCardActionModal && !showDiscardModal && (
                <div style={{
                  position: 'fixed',
                  inset: 0,
                  backgroundColor: 'rgba(4, 7, 20, 0.88)',
                  backdropFilter: 'blur(12px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 99980,
                  padding: '16px',
                  overflowY: 'auto'
                }}>
                  <div className="caution-panel" style={{
                    border: '2px solid #39ff14',
                    borderRadius: '20px',
                    maxWidth: '580px',
                    width: '100%',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    padding: '22px',
                    background: 'linear-gradient(145deg, #0b1938 0%, #060b18 75%)',
                    boxShadow: '0 0 45px rgba(57, 255, 20, 0.3), 0 25px 60px rgba(0, 0, 0, 0.9)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ color: '#39ff14', fontWeight: '900', fontSize: '1.05rem', letterSpacing: '0.8px' }}>
                        ⚡ YOUR TURN — SCORE CALCULATOR
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {matchedPlayer?.turnActionCompleted && (
                          <span style={{ fontSize: '0.78rem', color: '#FBC80D', fontWeight: '800' }}>
                            Action Done · Click End Turn ➔
                          </span>
                        )}
                        <button
                          onClick={() => setIsTurnModalMinimized(true)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '8px',
                            border: '1px solid rgba(255,255,255,0.25)',
                            background: 'rgba(255,255,255,0.08)',
                            color: '#fff',
                            fontSize: '0.74rem',
                            cursor: 'pointer'
                          }}
                        >
                          View Scoreboard
                        </button>
                      </div>
                    </div>

                    {/* Player Stat Strip */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, 1fr)',
                      gap: '8px',
                      background: 'rgba(0,0,0,0.35)',
                      padding: '10px',
                      borderRadius: '12px',
                      border: '1px solid rgba(255,255,255,0.12)',
                      textAlign: 'center'
                    }}>
                      <div>
                        <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.65)' }}>HP</div>
                        <div style={{ fontWeight: '900', color: '#ff4d6d', fontSize: '1.05rem' }}>{liveHP}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.65)' }}>ENERGY</div>
                        <div style={{ fontWeight: '900', color: '#FBC80D', fontSize: '1.05rem' }}>{liveET} ET</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.65)' }}>SHIELD</div>
                        <div style={{ fontWeight: '900', color: '#39ff14', fontSize: '1.05rem' }}>{liveShield}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.65)' }}>LEVEL</div>
                        <div style={{ fontWeight: '900', color: '#00f0ff', fontSize: '1.05rem' }}>Lv.{liveLevel}</div>
                      </div>
                    </div>

                    {turnError && (
                      <div style={{ color: '#ff7777', fontSize: '0.82rem', fontWeight: '700' }}>
                        ⚠️ {turnError}
                      </div>
                    )}

                    {/* Target Selector */}
                    {cautionOpponents.length > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.72)', fontWeight: 'bold' }}>TARGET:</span>
                        {cautionOpponents.map(opp => {
                          const isSel = defaultCautionTarget && String(defaultCautionTarget.id) === String(opp.id);
                          return (
                            <button
                              key={opp.id}
                              onClick={() => setSelectedTargetId(opp.id)}
                              style={{
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: isSel ? '1.5px solid #ff4d6d' : '1px solid rgba(255,255,255,0.2)',
                                background: isSel ? 'rgba(255, 77, 109, 0.22)' : 'rgba(0,0,0,0.35)',
                                color: isSel ? '#ff8fa3' : '#fff',
                                fontSize: '0.78rem',
                                fontWeight: 'bold',
                                cursor: 'pointer'
                              }}
                            >
                              🎯 {opp.name} ({opp.hp ?? 100} HP)
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Quick Character Moves */}
                    {selectedChar?.moves?.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {selectedChar.moves.slice(0, 2).map(move => (
                          <button
                            key={move.id}
                            disabled={Boolean(matchedPlayer?.turnActionCompleted) || !defaultCautionTarget}
                            onClick={() => handleCautionInitiateCombat({
                              attacker: matchedPlayer,
                              defender: defaultCautionTarget,
                              actionCard: { id: 'atk_basic', name: 'Attack', costET: 0 },
                              characterMove: move
                            })}
                            style={{
                              background: 'rgba(255, 255, 255, 0.09)',
                              border: '1px solid rgba(255, 255, 255, 0.22)',
                              borderRadius: '8px',
                              color: '#fff',
                              padding: '8px 12px',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              cursor: (matchedPlayer?.turnActionCompleted || !defaultCautionTarget) ? 'not-allowed' : 'pointer',
                              opacity: (matchedPlayer?.turnActionCompleted || !defaultCautionTarget) ? 0.45 : 1
                            }}
                          >
                            <span style={{ fontWeight: 'bold', fontSize: '0.84rem' }}>⚔️ {move.name}</span>
                            <span style={{ fontSize: '0.78rem', color: '#FBC80D', fontWeight: 'bold' }}>
                              {move.type === 'dice_mult' ? `🎲 × ${move.multiplier}` : `${move.baseAP} AP`} ({move.costET} ET)
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* 4-Button Combat Action Deck */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '8px' }}>
                      <button
                        className="caution-cta-btn"
                        disabled={Boolean(matchedPlayer?.turnActionCompleted)}
                        onClick={() => setShowCardActionModal(true)}
                      >
                        <Swords size={15} />
                        <span>PLAY ACTION CARD</span>
                      </button>

                      <button
                        className="caution-secondary-btn"
                        disabled={Boolean(matchedPlayer?.turnActionCompleted) || !defaultCautionTarget}
                        onClick={() => handleCautionInitiateCombat({
                          attacker: matchedPlayer,
                          defender: defaultCautionTarget,
                          actionCard: { id: 'atk_basic', name: 'Attack', costET: 0 },
                          characterMove: selectedChar?.moves?.[0] || { name: 'Basic Attack', baseAP: 25, type: 'flat' }
                        })}
                        style={{
                          borderColor: '#ff4d6d',
                          color: '#fff',
                          background: 'linear-gradient(90deg, rgba(255,0,85,0.45), rgba(255,85,0,0.45))',
                          opacity: (matchedPlayer?.turnActionCompleted || !defaultCautionTarget) ? 0.45 : 1
                        }}
                      >
                        <Dices size={15} />
                        <span>ROLL COMBAT DICE</span>
                      </button>

                      <button
                        className="caution-secondary-btn"
                        disabled={Boolean(matchedPlayer?.turnActionCompleted)}
                        onClick={() => setShowDiscardModal(true)}
                        style={{ opacity: matchedPlayer?.turnActionCompleted ? 0.45 : 1 }}
                      >
                        <span>🗑️ DISCARD CARD</span>
                      </button>

                      {!matchedPlayer?.claimedTurnET && (
                        <button
                          className="caution-secondary-btn"
                          onClick={handleCautionClaimET}
                          style={{ borderColor: '#FBC80D', color: '#FBC80D' }}
                        >
                          <Zap size={15} />
                          <span>CLAIM +1 ET</span>
                        </button>
                      )}
                    </div>

                    <button
                      className="caution-secondary-btn"
                      onClick={handleCautionEndTurn}
                      style={{
                        width: '100%',
                        padding: '12px',
                        borderColor: matchedPlayer?.turnActionCompleted ? '#39ff14' : 'rgba(255,255,255,0.28)',
                        background: matchedPlayer?.turnActionCompleted ? 'rgba(57, 255, 20, 0.2)' : 'rgba(255,255,255,0.06)',
                        color: matchedPlayer?.turnActionCompleted ? '#39ff14' : '#ffffff',
                        fontWeight: '900'
                      }}
                    >
                      <SkipForward size={16} />
                      <span>END TURN ({matchedPlayer?.name})</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Combined Live Scoreboard (Turn Order + Active Turn) */}
              {(() => {
                const activeTurnIdx = typeof roomGameState?.activePlayerIndex === 'number'
                  ? roomGameState.activePlayerIndex
                  : -1;
                const activeTurnId = roomGameState?.turn
                  || (activeTurnIdx >= 0 && roomPlayers[activeTurnIdx] ? roomPlayers[activeTurnIdx].id : null);
                const activeTurnPlayer = roomPlayers.find(p => String(p.id) === String(activeTurnId)) || roomPlayers[0] || null;
                const turnNum = roomGameState?.turnNumber;
                const roundNum = roomGameState?.roundNumber;
                const dirLabel = roomGameState?.direction === 'counter-clockwise' || roomGameState?.turnDirection === 'counter'
                  ? '↺ Counter-Clockwise'
                  : '↻ Clockwise';

                return (
                  <div className="caution-panel">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#FBC80D', fontWeight: '900', fontSize: '0.95rem' }}>
                        <Trophy size={17} />
                        <span>LIVE SCOREBOARD &amp; TURN ORDER</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {(roundNum || turnNum) && (
                          <span className="badge-digital" style={{ background: 'rgba(0, 240, 255, 0.1)', borderColor: 'rgba(0, 240, 255, 0.4)', color: '#00f0ff', fontSize: '0.72rem' }}>
                            {roundNum ? `Round ${roundNum}` : ''}{roundNum && turnNum ? ' · ' : ''}{turnNum ? `Turn ${turnNum}` : ''}
                          </span>
                        )}
                        <span style={{ fontSize: '0.74rem', color: '#94a3b8', fontWeight: '700' }}>
                          {dirLabel} · {roomPlayers.length || sessionScores.length} players
                        </span>
                      </div>
                    </div>

                    {activeTurnPlayer && (
                      <div style={{
                        marginBottom: '10px',
                        padding: '8px 12px',
                        borderRadius: '10px',
                        background: String(activeTurnPlayer.id) === String(linkedRoomPlayerId)
                          ? 'rgba(57, 255, 20, 0.15)'
                          : 'rgba(0, 240, 255, 0.12)',
                        border: String(activeTurnPlayer.id) === String(linkedRoomPlayerId)
                          ? '1.5px solid #39ff14'
                          : '1.5px solid rgba(0, 240, 255, 0.45)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px'
                      }}>
                        <span style={{
                          fontWeight: '900',
                          fontSize: '0.86rem',
                          color: String(activeTurnPlayer.id) === String(linkedRoomPlayerId) ? '#39ff14' : '#00f0ff'
                        }}>
                          ▶ CURRENT TURN: {activeTurnPlayer.name}
                          {String(activeTurnPlayer.id) === String(linkedRoomPlayerId) ? ' (YOUR TURN!)' : ''}
                        </span>
                        <span style={{ fontSize: '0.74rem', color: '#cbd5e1', fontWeight: '700' }}>
                          {activeTurnPlayer.hp ?? 0} HP
                        </span>
                      </div>
                    )}

                    {roomPlayers.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                        {roomPlayers.map((p, idx) => {
                          const isMe = String(p.id) === String(linkedRoomPlayerId);
                          const isTurn = activeTurnId != null && String(p.id) === String(activeTurnId);
                          return (
                            <div
                              key={p.id || idx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '8px 12px',
                                borderRadius: '10px',
                                background: isTurn
                                  ? 'rgba(57, 255, 20, 0.14)'
                                  : isMe
                                    ? 'rgba(251, 200, 13, 0.14)'
                                    : 'rgba(255, 255, 255, 0.04)',
                                border: isTurn
                                  ? '1.5px solid #39ff14'
                                  : isMe
                                    ? '1px solid #FBC80D'
                                    : '1px solid rgba(255, 255, 255, 0.08)',
                                opacity: p.isDefeated ? 0.5 : 1
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <span style={{ fontWeight: '900', color: isTurn ? '#39ff14' : '#FBC80D', minWidth: '24px' }}>
                                  {isTurn ? '▶' : `#${idx + 1}`}
                                </span>
                                <div>
                                  <div style={{ fontWeight: '800', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                    <span>{p.name}</span>
                                    {isTurn && (
                                      <span style={{
                                        background: '#39ff14',
                                        color: '#000',
                                        fontSize: '0.64rem',
                                        fontWeight: '900',
                                        padding: '1px 6px',
                                        borderRadius: '5px'
                                      }}>
                                        ACTIVE TURN
                                      </span>
                                    )}
                                    {isMe && <span style={{ color: '#FBC80D', fontSize: '0.76rem' }}>(YOU)</span>}
                                    {(p.isCautionMode || p.isRemote) && (
                                      <span style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '3px',
                                        background: 'rgba(0, 240, 255, 0.14)',
                                        border: '1px solid #00f0ff',
                                        color: '#00f0ff',
                                        fontSize: '0.62rem',
                                        fontWeight: '900',
                                        padding: '1px 5px',
                                        borderRadius: '5px'
                                      }}>
                                        <Radio size={10} /> CAUTION
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                                    Turn #{idx + 1} · Lvl {p.level || 1} · ⚡ {p.energyTokens || 0} ET · 🛡️ {p.shield || 0}
                                    {p.isDefeated ? ' · 💀 DEFEATED' : ''}
                                  </div>
                                </div>
                              </div>
                              <div style={{ fontWeight: '900', fontSize: '1.1rem', color: (p.hp || 0) <= 25 ? '#ED1E24' : '#39ff14' }}>
                                {p.hp ?? 0} HP
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : sessionScores.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {sessionScores.map((s, idx) => (
                          <div key={s.player_id || idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: '10px', background: 'rgba(255,255,255,0.04)' }}>
                            <span>#{idx + 1} {s.player_name}</span>
                            <strong style={{ color: '#39ff14' }}>{s.score} HP</strong>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.85rem', color: '#94a3b8', padding: '10px 0' }}>
                        Waiting for Host / Captain to update player scores...
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* RIGHT COLUMN: SYNCED CARD HISTORY */}
            <div className="caution-panel-cyan caution-col-history" style={{ display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 115px)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid rgba(0, 240, 255, 0.2)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#00f0ff', fontWeight: '900', fontSize: '0.98rem' }}>
                  <History size={18} />
                  <span>SYNCED CARD HISTORY</span>
                </div>
                <span className="badge-digital" style={{ background: 'rgba(0, 240, 255, 0.12)', borderColor: '#00f0ff', color: '#00f0ff' }}>
                  {cardHistoryLogs.length} events
                </span>
              </div>

              <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px', flex: 1 }}>
                {cardHistoryLogs.length > 0 ? (
                  cardHistoryLogs.slice(0, 40).map((entry, idx) => {
                    if (!entry) return null;
                    const isObj = typeof entry === 'object';
                    return (
                      <div
                        key={(isObj && entry.id) || idx}
                        style={{
                          padding: '9px 11px',
                          borderRadius: '10px',
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          fontSize: '0.84rem',
                          lineHeight: '1.35'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#FBC80D', fontWeight: '800', fontSize: '0.76rem' }}>
                          <span>{(isObj && entry.actor) || 'Match'} {isObj && entry.turn ? `· Turn ${entry.turn}` : ''}</span>
                          {isObj && entry.amount && <span style={{ color: '#00f0ff' }}>{entry.amount}</span>}
                        </div>
                        <div style={{ color: '#e2e8f0', marginTop: '3px' }}>
                          {isObj ? (entry.action || JSON.stringify(entry)) : String(entry)}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div style={{ fontSize: '0.86rem', color: '#94a3b8', padding: '24px 8px', textAlign: 'center' }}>
                    No card actions recorded yet. Card plays and combat logs from the Score Calculator will sync here automatically.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {showDiscardModal && matchedPlayer && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(4, 7, 20, 0.88)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          padding: '16px'
        }} onClick={() => setShowDiscardModal(false)}>
          <div style={{
            background: '#0d152b',
            border: '1.5px solid #00f0ff',
            borderRadius: '16px',
            maxWidth: '480px',
            width: '100%',
            padding: '20px',
            color: '#fff'
          }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 10px 0', color: '#FBC80D' }}>🗑️ Discard 1 Card &amp; Draw Replacement</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
              {(matchedPlayer.actionCardsHand || []).map((card, idx) => (
                <button
                  key={card?.instanceId || `${card?.id || idx}`}
                  onClick={() => {
                    setShowDiscardModal(false);
                    handleCautionDiscardCard(card);
                  }}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid rgba(255,255,255,0.2)',
                    background: 'rgba(255,255,255,0.06)',
                    color: '#fff',
                    textAlign: 'left',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                >
                  {card?.name || 'Action Card'}
                </button>
              ))}
              {(matchedPlayer.actionCardsHand || []).length === 0 && (
                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.85rem' }}>No cards in hand to discard.</div>
              )}
            </div>
            <button
              onClick={() => setShowDiscardModal(false)}
              style={{
                marginTop: '12px',
                width: '100%',
                padding: '10px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.25)',
                background: 'transparent',
                color: '#fff',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showCardActionModal && matchedPlayer && (
        <CardActionModal
          activePlayer={matchedPlayer}
          allPlayers={roomPlayers}
          onClose={() => setShowCardActionModal(false)}
          onInitiateCombat={handleCautionInitiateCombat}
          onApplyInstantEffect={handleCautionApplyInstantEffect}
          onDiscardCard={handleCautionDiscardCard}
        />
      )}

      {activeDiceCombatData && (
        <DiceRollerModal
          combatData={activeDiceCombatData}
          onCombatComplete={handleCautionCombatComplete}
          onClose={() => setActiveDiceCombatData(null)}
        />
      )}

      {isStoreOpen && (
        <StoreModal
          isOpen={true}
          onClose={() => setIsStoreOpen(false)}
          userProfile={userProfile}
          initialTab="characters"
          onPurchaseComplete={async () => {
            setIsStoreOpen(false);
            if (currentUser) await checkAccountPurchases(currentUser);
          }}
        />
      )}

      {isQRScannerOpen && (
        <QRScannerModal
          isOpen={true}
          onClose={() => setIsQRScannerOpen(false)}
          userId={currentUser?.id}
          onUnlockSuccess={async () => {
            setIsQRScannerOpen(false);
            if (currentUser) await checkAccountPurchases(currentUser);
          }}
        />
      )}
    </div>
  );
}
