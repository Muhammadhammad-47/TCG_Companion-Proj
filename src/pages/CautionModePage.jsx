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
  Dices,
  Clock,
  Camera
} from 'lucide-react';
import './CautionModePage.css';
import { CHARACTERS, getAssetUrl, getCharacterLevelData } from '../game/data/characters';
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
import { matchConsoleLogService } from '../services/matchConsoleLogService';
import { advanceTurn, drawRandomCards, checkZombieStatus, resolveFateCardEffect } from '../game/utils/gameEngine';
import { generateFateDeck, getFateCardImageUrl } from '../game/data/fateCards';
import { getCardGraphicUrl } from '../game/kontrola/kontrolaAssets';
import FateCardModal from '../game/components/FateCardModal';
import CardZoneModal from '../game/components/CardZoneModal';
import CardActionModal from '../game/components/CardActionModal';
import CardVerifyModal from '../game/components/CardVerifyModal';
import DiceRollerModal from '../game/components/DiceRollerModal';
import KontrolModal from '../game/components/KontrolModal';
import BlitzModal from '../game/components/BlitzModal';
import ReserveEnergyModal from '../game/components/ReserveEnergyModal';
import XChangeModal from '../game/components/XChangeModal';
import RetreatModal from '../game/components/RetreatModal';
import { soundFX } from '../game/utils/audio';
import { usePlayDeckMode } from '../game/utils/playDeckMode';
import DeckModeToggle from '../game/components/DeckModeToggle';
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
  const [takenRoomCharacters, setTakenRoomCharacters] = useState([]);
  const [showCardActionModal, setShowCardActionModal] = useState(false);
  const [showPreviewVerifyModal, setShowPreviewVerifyModal] = useState(false);
  const [actionModalInitialPanel, setActionModalInitialPanel] = useState(null);
  const [playDeckMode, setPlayDeckMode] = usePlayDeckMode();
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [showReserveModal, setShowReserveModal] = useState(false);
  const [isTurnModalMinimized, setIsTurnModalMinimized] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState(null);
  const [activeDiceCombatData, setActiveDiceCombatData] = useState(null);
  const [activeKontrolData, setActiveKontrolData] = useState(null);
  const [activeBlitzData, setActiveBlitzData] = useState(null);
  const [xChangeModalData, setXChangeModalData] = useState(null);
  const [activeRetreatData, setActiveRetreatData] = useState(null);
  const [isFateCardModalOpen, setIsFateCardModalOpen] = useState(false);
  const [fateCardJustDrawn, setFateCardJustDrawn] = useState(false);
  const [fateModalDoublesTriggered, setFateModalDoublesTriggered] = useState(false);
  const [fateModalDoublesCard, setFateModalDoublesCard] = useState(null);
  const [activePendingFateId, setActivePendingFateId] = useState(null);
  const handledPendingFateIdsRef = useRef(new Set());
  const [showCardZoneModal, setShowCardZoneModal] = useState(false);
  const [preselectedActionCardId, setPreselectedActionCardId] = useState(null);
  const [cautionBurnResolvedTurnKey, setCautionBurnResolvedTurnKey] = useState(null);
  const [cautionExtinguishResult, setCautionExtinguishResult] = useState(null);
  const [turnError, setTurnError] = useState(null);
  const cautionTurnDuration = roomGameState?.turnDuration || 60;
  const [cautionSecondsLeft, setCautionSecondsLeft] = useState(cautionTurnDuration);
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
        if (lic && (lic.isUnlocked || lic.canPlay) && CHARACTERS[charId]) {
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
        if (lic && (lic.isUnlocked || lic.canPlay)) {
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

  // Pre-check taken characters when a valid room code is typed before joining
  useEffect(() => {
    if (isJoined) return;
    const cleanCode = (joinCode || '').toUpperCase().trim();
    if (cleanCode.length < 4) {
      setTakenRoomCharacters([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetchGameRoom(cleanCode);
        if (cancelled) return;
        const players = Array.isArray(res?.gameState?.players) ? res.gameState.players : [];
        const myCautionId = currentUser?.id ? `caution_${currentUser.id}` : null;
        const myUsername = (userProfile?.username || userProfile?.display_name || '').trim().toLowerCase();
        const takenIds = players
          .filter(p => {
            if (!p || typeof p !== 'object') return false;
            const isOwnSlot = (p.isCautionMode || p.isRemote) && !p.isCaptain && (
              (myCautionId && String(p.id) === String(myCautionId)) ||
              (myUsername && (p.name || '').trim().toLowerCase() === myUsername)
            );
            return !isOwnSlot;
          })
          .map(p => String(p.characterId || '').toLowerCase())
          .filter(Boolean);
        setTakenRoomCharacters(takenIds);
        if (takenIds.length > 0 && selectedCharacterId && takenIds.includes(String(selectedCharacterId).toLowerCase())) {
          const nextFree = ownedCards.find(c => !takenIds.includes(String(c.id).toLowerCase()));
          if (nextFree) {
            setSelectedCharacterId(nextFree.id);
          } else {
            setSelectedCharacterId(null);
            setSyncStatus('That character is already chosen in this room. Please choose another character.');
          }
        }
      } catch {
        // Ignore transient lookup errors while typing room code
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [joinCode, isJoined, ownedCards, selectedCharacterId]);

  const handleJoinSession = async () => {
    const cleanCode = (joinCode || '').toUpperCase().trim();
    if (!cleanCode || cleanCode.length < 4) {
      setSyncStatus('Please enter a valid Room Code shared by the Host / Captain.');
      return;
    }

    const selectedCharObj = CHARACTERS[selectedCharacterId] || ownedCards[0] || CHARACTERS.chynaman;
    if (!selectedCharacterId || takenRoomCharacters.includes(String(selectedCharObj?.id || '').toLowerCase())) {
      setSyncStatus(`${selectedCharObj?.name || 'That character'} is already chosen in this room. Please choose another character.`);
      return;
    }

    setIsSyncing(true);
    setSyncStatus('Connecting to Score Calculator room...');

    try {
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
        if (joinRes.player?.characterId) {
          setSelectedCharacterId(joinRes.player.characterId);
        }
        setActiveSession(null);
        setIsJoined(true);
        setSyncStatus(`Live Sync Active · Room #${cleanCode}`);
        soundFX?.playPowerUp?.();
        setIsSyncing(false);
        return;
      }

      if (joinRes?.takenCharacterIds) {
        setTakenRoomCharacters(joinRes.takenCharacterIds);
        const nextFree = ownedCards.find(c => !joinRes.takenCharacterIds.includes(String(c.id).toLowerCase()));
        if (nextFree) setSelectedCharacterId(nextFree.id);
      }

      if (joinRes?.error && (joinRes.error.includes('locked') || joinRes.error.includes('full') || joinRes.error.includes('already chosen'))) {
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
      const lvl = p.level ?? 1;
      const lvlData = getCharacterLevelData(p.characterId, lvl);
      const resolvedMaxHp = p.maxHp ?? p.startingHP ?? lvlData.hp ?? p.maxHP ?? charDef.baseHP ?? 100;
      return {
        ...p,
        hp: p.hp ?? p.startingHP ?? lvlData.hp ?? charDef.baseHP ?? 100,
        maxHp: resolvedMaxHp,
        maxHP: resolvedMaxHp,
        energyTokens: p.energyTokens ?? p.startingET ?? 5,
        shield: p.shield ?? 0,
        maxShield: p.maxShield ?? p.shield ?? 0,
        level: lvl,
        reserveHp: p.reserveHp ?? lvlData.reserveHp ?? 0,
        maxReserveHp: p.maxReserveHp ?? lvlData.reserveHp ?? 0,
        reserveThreshold: p.reserveThreshold ?? lvlData.threshold ?? 0,
        reserveUnlocked: p.reserveUnlocked ?? lvlData.reserveUnlocked ?? false
      };
    }
    const cState = roomGameState?.characterStates?.[p] || {};
    const charId = cState.id || cState.characterId;
    const lvl = cState.level ?? 1;
    const lvlData = getCharacterLevelData(charId, lvl);
    const resolvedMaxHp = cState.maxHp ?? cState.maxHP ?? lvlData.hp ?? 100;
    return {
      id: p,
      name: roomGameState?.playerNames?.[p] || cState.name || String(p),
      characterId: charId,
      hp: cState.hp ?? lvlData.hp ?? 100,
      maxHp: resolvedMaxHp,
      maxHP: resolvedMaxHp,
      energyTokens: cState.energyTokens ?? 5,
      shield: cState.shield ?? 0,
      maxShield: cState.maxShield ?? cState.shield ?? 0,
      level: lvl,
      reserveHp: cState.reserveHp ?? lvlData.reserveHp ?? 0,
      maxReserveHp: cState.maxReserveHp ?? lvlData.reserveHp ?? 0,
      reserveThreshold: cState.reserveThreshold ?? lvlData.threshold ?? 0,
      reserveUnlocked: cState.reserveUnlocked ?? lvlData.reserveUnlocked ?? false
    };
  });
  const matchedPlayer = roomPlayers.find(p => String(p.id) === String(linkedRoomPlayerId)) || null;
  const cautionOpponents = roomPlayers.filter(p => String(p.id) !== String(linkedRoomPlayerId) && !p.isDefeated && (p.hp ?? 100) > 0);
  const defaultCautionTarget = cautionOpponents.find(p => String(p.id) === String(selectedTargetId)) || cautionOpponents[0] || null;

  // Register Caution Mode player logging so Caution Mode matches appear in Match History & Console Logs
  useEffect(() => {
    if (!isJoined || !connectedRoomCode || !linkedRoomPlayerId) return;
    matchConsoleLogService.setMatchContext({
      roomCode: connectedRoomCode,
      playerId: String(linkedRoomPlayerId),
      playerName: matchedPlayer?.name || userProfile?.username || 'Caution Player',
      role: 'CAUTION'
    });
    return () => {
      matchConsoleLogService.clearMatchContext();
    };
  }, [isJoined, connectedRoomCode, linkedRoomPlayerId]);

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
  const liveMaxShield = matchedPlayer ? (matchedPlayer.maxShield ?? matchedPlayer.shield ?? 0) : 0;
  const liveShieldDisplay = liveShield > 0 ? `${liveShield}/${liveMaxShield || liveShield}` : '0';
  const liveLevel = matchedPlayer ? (matchedPlayer.level ?? 1) : 1;
  const hasUsedSessionActionCard = Boolean(matchedPlayer?.cautionActionCardUsed);
  const cardHistoryLogs = roomGameState?.logs || roomGameState?.history || [];

  const activeTurnIdxForCheck = typeof roomGameState?.activePlayerIndex === 'number'
    ? roomGameState.activePlayerIndex
    : -1;
  const currentTurnPlayerId = (activeTurnIdxForCheck >= 0 && roomPlayers[activeTurnIdxForCheck])
    ? roomPlayers[activeTurnIdxForCheck].id
    : (roomGameState?.turn || null);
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

  const cautionTurnKey = `${currentTurnPlayerId || ''}:${roomGameState?.turnNumber || 1}`;
  const isCautionBurnPromptOpen = Boolean(
    isMyTurn &&
    (matchedPlayer?.burnCount || 0) > 0 &&
    cautionBurnResolvedTurnKey !== cautionTurnKey
  );

  const remotePendingCombat = roomGameState?.pendingCombat || null;
  const isCautionDefenderInPending = Boolean(
    isJoined &&
    remotePendingCombat &&
    linkedRoomPlayerId != null &&
    String(remotePendingCombat.defenderId) === String(linkedRoomPlayerId)
  );
  const isCautionAttackerInPending = Boolean(
    isJoined &&
    remotePendingCombat &&
    linkedRoomPlayerId != null &&
    String(remotePendingCombat.attackerId) === String(linkedRoomPlayerId)
  );
  const fateCardsEnabled = roomGameState?.fateCardsEnabled !== false;

  // Open FateCardModal on this Caution device when pendingFateCards targets this player
  useEffect(() => {
    if (!isJoined || !linkedRoomPlayerId || !fateCardsEnabled || isFateCardModalOpen) return;
    const pendingList = roomGameState?.pendingFateCards;
    if (!Array.isArray(pendingList) || pendingList.length === 0) return;
    const now = Date.now();
    const match = pendingList.find((entry) => {
      if (!entry || !entry.id || handledPendingFateIdsRef.current.has(entry.id)) return false;
      if (String(entry.playerId) !== String(linkedRoomPlayerId)) return false;
      if (entry.createdAt && (now - entry.createdAt) > 600000) return false;
      if (entry.cardInstanceId && playDeckMode !== 'physical') {
        const self = (roomGameState?.players || []).find(p => p && String(p.id) === String(linkedRoomPlayerId));
        if (self && !(self.fateCardsHand || []).some(c => c.instanceId === entry.cardInstanceId)) {
          return false;
        }
      }
      return true;
    });
    if (!match) return;
    const self = (roomGameState?.players || []).find(p => p && String(p.id) === String(linkedRoomPlayerId));
    const hand = self?.fateCardsHand || [];
    const matchedCard = (match.cardInstanceId && hand.find(c => c.instanceId === match.cardInstanceId))
      || (match.cardNumber != null ? [...hand].reverse().find(c => c.cardNumber === match.cardNumber) : null)
      || hand[hand.length - 1]
      || null;
    handledPendingFateIdsRef.current.add(match.id);
    console.log('[Caution][Fate Card] Opening FateCardModal from pendingFateCards:', match);
    setActivePendingFateId(match.id);
    setFateModalDoublesCard(matchedCard);
    setFateModalDoublesTriggered(true);
    setFateCardJustDrawn(true);
    setIsFateCardModalOpen(true);
  }, [isJoined, linkedRoomPlayerId, roomGameState?.pendingFateCards, roomGameState?.players, fateCardsEnabled, isFateCardModalOpen, playDeckMode]);

  const hasCautionPausedModal = Boolean(
    activeDiceCombatData ||
    isCautionDefenderInPending ||
    isCautionAttackerInPending ||
    activeKontrolData ||
    activeBlitzData ||
    activeRetreatData ||
    xChangeModalData ||
    showReserveModal ||
    showPreviewVerifyModal ||
    isFateCardModalOpen ||
    isCautionBurnPromptOpen
  );

  // Turn Timer synced to turn transitions (with large 10..1 countdown)
  useEffect(() => {
    setCautionSecondsLeft(cautionTurnDuration);
  }, [currentTurnPlayerId, roomGameState?.turnNumber, cautionTurnDuration]);

  useEffect(() => {
    if (!isJoined || !roomGameState || roomGameState.status === 'setup' || roomGameState.winner || hasCautionPausedModal) return;
    const interval = setInterval(() => {
      setCautionSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [isJoined, roomGameState?.status, Boolean(roomGameState?.winner), hasCautionPausedModal, currentTurnPlayerId, roomGameState?.turnNumber]);

  // Auto-end turn when timer hits 0 on Caution Mode player's own turn
  useEffect(() => {
    if (cautionSecondsLeft !== 0 || !isMyTurn || hasCautionPausedModal || roomGameState?.winner) return;
    setShowCardActionModal(false);
    setShowDiscardModal(false);
    handleCautionEndTurn();
  }, [cautionSecondsLeft, isMyTurn, hasCautionPausedModal, roomGameState?.winner]);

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

  const handleCautionRollExtinguishFire = async () => {
    if (!isMyTurn || !matchedPlayer || !roomGameState) return;
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const isDoubles = d1 === d2;
    const burnDmg = (matchedPlayer.burnCount || 1) * 10;
    const drawnExtFate = (isDoubles && fateCardsEnabled) ? generateFateDeck()[0] : null;
    setCautionExtinguishResult({ success: isDoubles, d1, d2, damage: isDoubles ? 0 : burnDmg });
    soundFX?.playDiceRoll?.();

    const updatedPlayers = roomPlayers.map(p => {
      if (String(p.id) !== String(matchedPlayer.id)) return p;
      const nextHp = isDoubles ? (p.hp || 0) : Math.max(0, (p.hp || 0) - burnDmg);
      return checkZombieStatus({
        ...p,
        hp: nextHp,
        burnCount: isDoubles ? 0 : (p.burnCount || 0),
        fateCardsHand: drawnExtFate ? [...(p.fateCardsHand || []), drawnExtFate] : (p.fateCardsHand || []),
        isDefeated: nextHp <= 0
      });
    });

    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: isDoubles
        ? `💧 Rolled doubles [${d1}, ${d2}] and EXTINGUISHED the Fire Flame! (0 HP)${drawnExtFate ? ` 🌟 Claimed Fate Card #${drawnExtFate.cardNumber} (${drawnExtFate.title})!` : ''} (Caution Mode)`
        : `🔥 Rolled [${d1}, ${d2}] (no doubles) — suffered -${burnDmg} HP Fire Flame Burn! (Caution Mode)`,
      type: isDoubles ? 'heal' : 'burn',
      amount: isDoubles ? '0 HP' : `-${burnDmg} HP`
    };

    if (isDoubles) soundFX?.playEnergy?.();
    else soundFX?.playDamage?.();

    const trigNow = Date.now();
    const extPending = (isDoubles && fateCardsEnabled)
      ? [{
          id: `fate_trig_${trigNow}_ext_${matchedPlayer.id}`,
          playerId: matchedPlayer.id,
          cardInstanceId: drawnExtFate?.instanceId || null,
          cardNumber: drawnExtFate?.cardNumber || null,
          createdAt: trigNow,
          source: 'doubles'
        }]
      : [];

    await commitRoomStateUpdate({
      ...roomGameState,
      players: updatedPlayers,
      pendingCombat: null,
      pendingFateCards: extPending.length > 0
        ? [...((roomGameState?.pendingFateCards || []).filter(e => e && (!e.createdAt || (trigNow - e.createdAt) < 600000))), ...extPending]
        : (roomGameState?.pendingFateCards || []),
      history: [newLog, ...(roomGameState?.history || [])]
    });

    setTimeout(() => {
      setCautionExtinguishResult(null);
      setCautionBurnResolvedTurnKey(cautionTurnKey);
    }, 1500);
  };

  const handleCautionSkipExtinguishFire = async () => {
    if (!isMyTurn || !matchedPlayer || !roomGameState) return;
    const burnDmg = (matchedPlayer.burnCount || 1) * 10;
    const updatedPlayers = roomPlayers.map(p => {
      if (String(p.id) !== String(matchedPlayer.id)) return p;
      const nextHp = Math.max(0, (p.hp || 0) - burnDmg);
      return checkZombieStatus({
        ...p,
        hp: nextHp,
        isDefeated: nextHp <= 0
      });
    });
    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: `🔥 Skipped extinguish roll — suffered -${burnDmg} HP Fire Flame Burn (Caution Mode)`,
      type: 'burn',
      amount: `-${burnDmg} HP`
    };
    soundFX?.playDamage?.();
    setCautionBurnResolvedTurnKey(cautionTurnKey);
    await commitRoomStateUpdate({
      ...roomGameState,
      players: updatedPlayers,
      pendingCombat: null,
      history: [newLog, ...(roomGameState?.history || [])]
    });
  };

  const handleCautionDrawFateCard = async () => {
    if (!matchedPlayer || !roomGameState || !fateCardsEnabled) return;
    const drawn = generateFateDeck()[0];
    if (!drawn) return;
    const updatedPlayers = roomPlayers.map(p => (
      String(p.id) === String(matchedPlayer.id)
        ? { ...p, fateCardsHand: [...(p.fateCardsHand || []), drawn] }
        : p
    ));
    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: `Drew Fate Card #${drawn.cardNumber} (${drawn.title}) (Caution Mode)`,
      type: 'fate',
      amount: '+1 Fate'
    };
    soundFX?.playCard?.();
    await commitRoomStateUpdate({
      ...roomGameState,
      players: updatedPlayers,
      pendingCombat: null,
      history: [newLog, ...(roomGameState?.history || [])]
    });
  };

  const handleCautionPlayFateCard = async ({ card, targetId, rollData }) => {
    if (!matchedPlayer || !roomGameState) return;
    const { players: nextPlayers, effectLog } = resolveFateCardEffect(roomPlayers, matchedPlayer.id, { card, targetId, rollData });
    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: `${effectLog} (Caution Mode)`,
      type: 'fate',
      amount: `#${card.cardNumber}`
    };
    soundFX?.playEnergy?.();
    const playedPendingId = activePendingFateId;
    setIsFateCardModalOpen(false);
    setFateCardJustDrawn(false);
    setFateModalDoublesTriggered(false);
    setFateModalDoublesCard(null);
    setActivePendingFateId(null);
    await commitRoomStateUpdate({
      ...roomGameState,
      players: nextPlayers,
      pendingCombat: null,
      pendingFateCards: playedPendingId
        ? (roomGameState?.pendingFateCards || []).filter(e => e && e.id !== playedPendingId)
        : (roomGameState?.pendingFateCards || []),
      history: [newLog, ...(roomGameState?.history || [])]
    });
  };

  const handleCautionClaimET = async () => {
    if (!isMyTurn || !matchedPlayer || matchedPlayer.claimedTurnET) return;
    soundFX?.playPowerUp?.();
    const updatedPlayers = roomPlayers.map(p => (
      String(p.id) === String(matchedPlayer.id)
        ? { ...p, energyTokens: (p.energyTokens || 0) + 1, claimedTurnET: true }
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
      pendingCombat: null,
      history: [newLog, ...(roomGameState?.history || [])]
    });
  };

  const handleCautionRecoverReserve = async (chosenAmount) => {
    if (!isMyTurn || !matchedPlayer || !matchedPlayer.reserveUnlocked) return;
    if ((matchedPlayer.energyTokens || 0) < 2) {
      setTurnError('Reserve Energy Recovery requires 2 Energy Tokens (ET).');
      return;
    }
    const maxHp = matchedPlayer.maxHp || matchedPlayer.maxHP || 100;
    const missingHp = Math.max(0, maxHp - (matchedPlayer.hp || 0));
    const lvlData = getCharacterLevelData(matchedPlayer.characterId, matchedPlayer.level ?? 1);
    const threshold = matchedPlayer.reserveThreshold ?? lvlData.threshold ?? 0;
    if (threshold > 0 && missingHp < threshold) {
      setTurnError(`Reserve Energy activates after taking at least -${threshold} HP damage.`);
      return;
    }
    const maxHeal = Math.min(matchedPlayer.reserveHp || 0, missingHp);
    const healAmount = Math.min(maxHeal, Math.max(1, Number(chosenAmount) || 0));
    if (healAmount <= 0) return;

    const updatedPlayers = roomPlayers.map(p => (
      String(p.id) === String(matchedPlayer.id)
        ? {
            ...p,
            hp: (p.hp || 0) + healAmount,
            reserveHp: Math.max(0, (p.reserveHp || 0) - healAmount),
            energyTokens: Math.max(0, (p.energyTokens || 0) - 2),
            reserveActivations: (p.reserveActivations || 0) + 1
          }
        : p
    ));
    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: `Activated Energy Reserve Recovery (+${healAmount} HP, spent 2 ET) (Caution Mode)`,
      type: 'heal',
      amount: `+${healAmount} HP`
    };
    if (soundFX?.playReserveEnergy) soundFX.playReserveEnergy();
    else soundFX?.playHeal?.();
    await commitRoomStateUpdate({
      ...roomGameState,
      players: updatedPlayers,
      pendingCombat: null,
      history: [newLog, ...(roomGameState?.history || [])]
    });
  };

  const handleCautionReleaseReserve = async (reserveHp = 30) => {
    if (!matchedPlayer) return;
    const updatedPlayers = roomPlayers.map(p => (
      String(p.id) === String(matchedPlayer.id)
        ? {
            ...p,
            reserveUnlocked: true,
            reserveHp: (p.reserveHp && p.reserveHp > 0) ? p.reserveHp : reserveHp,
            maxReserveHp: (p.maxReserveHp && p.maxReserveHp > 0) ? p.maxReserveHp : reserveHp
          }
        : p
    ));
    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: `Released Energy Reserve (+${reserveHp} Reserve HP) (Caution Mode)`,
      type: 'energy',
      amount: `+${reserveHp} Reserve`
    };
    soundFX?.playLevelUp?.();
    await commitRoomStateUpdate({
      ...roomGameState,
      players: updatedPlayers,
      pendingCombat: null,
      history: [newLog, ...(roomGameState?.history || [])]
    });
  };

  const handleCautionEndTurn = async () => {
    if (!isMyTurn || !roomGameState) return;
    soundFX?.playMenuHover?.();
    const safeIdx = (typeof roomGameState.activePlayerIndex === 'number' && roomPlayers[roomGameState.activePlayerIndex])
      ? roomGameState.activePlayerIndex
      : Math.max(0, roomPlayers.findIndex(p => String(p.id) === String(linkedRoomPlayerId)));
    const nextState = advanceTurn({
      ...roomGameState,
      activePlayerIndex: safeIdx
    });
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
    if (playedInstanceId && matchedPlayer.cautionActionCardUsed) {
      setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
      return;
    }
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
          ...(playedInstanceId ? { cautionActionCardUsed: true } : {}),
          turnActionCompleted: true
        };
        if (type === 'heal') {
          const maxCap = p.maxHp || p.startingHP || 100;
          const healed = Math.min(maxCap, (p.hp || 0) + (amount || 10));
          amtText = `+${healed - (p.hp || 0)} HP`;
          nextP.hp = healed;
          logText = `Used ${cardName || 'Heal'} (+${amount || 10} HP)`;
        } else if (type === 'vitality') {
          const vitAmount = cardName?.includes('V10') ? 10 :
            cardName?.includes('V20') ? 20 :
              cardName?.includes('V30') ? 30 :
                cardName?.includes('V40') ? 40 : (amount || 10);
          const charKey = (p.characterId || p.id || 'chynaman').toLowerCase();
          const l2Threshold = charKey === 'shroomy' ? 110 : (charKey === 'bee' || charKey === 'poochi' ? 120 : 150);
          const l3Threshold = charKey === 'shroomy' ? 130 : (charKey === 'bee' || charKey === 'poochi' ? 140 : 200);
          const l4Threshold = charKey === 'shroomy' ? 195 : (charKey === 'poochi' ? 210 : (charKey === 'bee' ? 250 : 300));

          const oldLvl = p.level || 1;
          const nextHP = (p.hp || 0) + vitAmount;
          let newLvl = oldLvl;
          if (nextHP >= l4Threshold) newLvl = 4;
          else if (nextHP >= l3Threshold) newLvl = 3;
          else if (nextHP >= l2Threshold) newLvl = 2;

          const lvlData = getCharacterLevelData(charKey, newLvl);
          const resolvedMaxHp = Math.max(p.maxHp || 0, lvlData.hp, nextHP);
          nextP.level = newLvl;
          nextP.maxHP = resolvedMaxHp;
          nextP.maxHp = resolvedMaxHp;
          nextP.hp = nextHP;
          if (newLvl !== oldLvl) {
            nextP.maxReserveHp = lvlData.reserveHp;
            nextP.reserveHp = Math.max(p.reserveHp || 0, lvlData.reserveHp);
            nextP.reserveThreshold = lvlData.threshold;
            nextP.reserveUnlocked = lvlData.reserveUnlocked;
          }
          amtText = `+${vitAmount} Max HP, Lv.${nextP.level}`;
          logText = `Used ${cardName || 'Vitality'} (Caution Mode)`;
        } else if (type === 'shield') {
          const upperCardName = (cardName || '').toUpperCase();
          const lowerCardId = (actionCardId || '').toLowerCase();
          const prevShield = p.shield || 0;
          const addedShield = amount || 25;
          nextP.shield = prevShield + addedShield;
          nextP.maxShield = prevShield <= 0 ? nextP.shield : Math.max(p.maxShield || 0, nextP.shield);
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
          const upperAntidoteName = (cardName || '').toUpperCase();
          const removeCount = upperAntidoteName.includes('FULL') ? 99 : (upperAntidoteName.includes('X2') ? 2 : (amount || 1));
          const cured = Math.min(p.poisonCards || 0, removeCount);
          nextP.poisonCards = Math.max(0, (p.poisonCards || 0) - removeCount);
          nextP.poisonCount = nextP.poisonCards;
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
            nextT.poisonCount = nextT.poisonCards;
            nextT.hp = Math.max(0, (nextT.hp || 0) - dmg);
            amtText = `-${dmg} HP · +${stacks} Poison`;
            logText = `Inflicted ${cardName || 'Poison'} on ${p.name}`;
          } else if (type === 'sleep' || type === 'sleepy') {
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

    const safeIdx = (typeof roomGameState.activePlayerIndex === 'number' && roomPlayers[roomGameState.activePlayerIndex])
      ? roomGameState.activePlayerIndex
      : Math.max(0, roomPlayers.findIndex(p => String(p.id) === String(linkedRoomPlayerId)));
    const nextState = advanceTurn({
      ...roomGameState,
      activePlayerIndex: safeIdx,
      players: updatedPlayers,
      pendingCombat: null,
      history: [newLog, ...(roomGameState?.history || [])]
    });
    await commitRoomStateUpdate(nextState);
  };

  const handleCautionInitiateCombat = async ({ attacker, defender, actionCard, characterMove, amplifyBonus = 0, isBackStab = false }) => {
    if (!isMyTurn || !matchedPlayer) return;
    if (actionCard?.instanceId && matchedPlayer.cautionActionCardUsed) {
      setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
      return;
    }
    setShowCardActionModal(false);
    setTurnError(null);
    const totalET = (actionCard?.costET || 0) + (characterMove?.costET || 0);
    if ((attacker?.energyTokens || 0) < totalET) {
      setTurnError(`Insufficient ET! Need ${totalET} ET, have ${attacker?.energyTokens || 0} ET.`);
      return;
    }
    const combatPayload = {
      combatId: `combat_${Date.now()}`,
      attackerId: attacker.id,
      defenderId: defender?.id,
      attacker,
      defender,
      actionCard,
      characterMove,
      amplifyBonus,
      totalET,
      playerCount: roomPlayers.length,
      isBackStab,
      phase: 'clash',
      hasAttackerRolled: false,
      hasDefenderRolled: false,
      clashAtkDice: [3, 4],
      clashDefDice: [3, 3],
      multDie: 3,
      doublesAlert: false,
      result: null,
      updatedAt: Date.now()
    };
    setActiveDiceCombatData(combatPayload);
    await commitRoomStateUpdate({
      ...roomGameState,
      pendingCombat: combatPayload
    });
  };

  const handleCautionSyncCombatState = async (patch) => {
    if (!roomGameState?.pendingCombat) return;
    await commitRoomStateUpdate({
      ...roomGameState,
      pendingCombat: {
        ...roomGameState.pendingCombat,
        ...patch
      }
    });
  };

  const handleCautionCombatComplete = async ({ combatData, result }) => {
    setActiveDiceCombatData(null);
    if (!roomGameState || !matchedPlayer) return;

    const { attacker, defender, actionCard, characterMove, totalET } = combatData;
    const damage = result?.damageDealt || 0;
    const drawnAtkFate = (fateCardsEnabled && result?.atkDoubles) ? generateFateDeck()[0] : null;
    const drawnDefFate = (fateCardsEnabled && result?.defDoubles) ? generateFateDeck()[0] : null;

    const updatedPlayers = roomPlayers.map(p => {
      if (String(p.id) === String(attacker.id)) {
        let extraTurns = p.extraTurns || 0;
        const isAttackX1 = (actionCard?.name || '').toUpperCase().includes('ATTACK X1') || actionCard?.id === 'atk_x1';
        const isAttackX2 = (actionCard?.name || '').toUpperCase().includes('ATTACK X2') || actionCard?.id === 'atk_x2';
        if (isAttackX1) {
          extraTurns = 0;
        } else if (isAttackX2) {
          extraTurns = p.retreatedThisTurn ? 0 : (p.extraTurns > 0 ? 0 : 1);
        } else if ((result?.extraTurnsGranted || 0) > 0) {
          extraTurns += result.extraTurnsGranted;
        }

        let updatedCharMoves = p.characterCardMoves ? [...p.characterCardMoves] : [];
        if (characterMove && updatedCharMoves.length > 0) {
          const moveIdx = updatedCharMoves.findIndex(m => m.id === characterMove?.id || m.name === characterMove?.name);
          if (moveIdx !== -1) updatedCharMoves.splice(moveIdx, 1);
          else updatedCharMoves.shift();
        }

        const nextA = {
          ...p,
          energyTokens: Math.max(0, (p.energyTokens || 0) - (totalET || 0)),
          actionCardsHand: replaceHandCard(p.actionCardsHand, actionCard?.instanceId),
          ...(actionCard?.instanceId ? { cautionActionCardUsed: true } : {}),
          characterCardMoves: updatedCharMoves,
          fateCardsHand: drawnAtkFate ? [...(p.fateCardsHand || []), drawnAtkFate] : (p.fateCardsHand || []),
          extraTurns,
          turnActionCompleted: true
        };
        return checkZombieStatus(nextA);
      }
      if (defender && String(p.id) === String(defender.id)) {
        let nextHp = Math.max(0, (p.hp || 0) - damage);
        const nextShield = result?.newShield !== undefined ? result.newShield : (p.shield || 0);
        const nextD = {
          ...p,
          hp: nextHp,
          shield: nextShield,
          ...(nextShield <= 0 ? {
            maxShield: 0,
            hasBasicShield: false,
            hasAdvanceShield: false,
            hasFireShield: false,
            immuneFire: false,
            sacredProtection: false
          } : {}),
          isDefeated: nextHp <= 0,
          poisonCards: (p.poisonCards || 0) + (result?.isMiss ? 0 : (result?.poisonStacks || 0)),
          poisonCount: (p.poisonCards || 0) + (result?.isMiss ? 0 : (result?.poisonStacks || 0)),
          burnCount: (p.burnCount || 0) + (result?.isMiss ? 0 : (result?.burnStacks || 0)),
          fateCardsHand: drawnDefFate ? [...(p.fateCardsHand || []), drawnDefFate] : (p.fateCardsHand || [])
        };
        return checkZombieStatus(nextD);
      }
      return p;
    });

    const trigNow = Date.now();
    const newPendingFateCards = [];
    if (fateCardsEnabled && result?.atkDoubles && attacker?.id != null) {
      newPendingFateCards.push({
        id: `fate_trig_${trigNow}_atk_${attacker.id}`,
        playerId: attacker.id,
        cardInstanceId: drawnAtkFate?.instanceId || null,
        cardNumber: drawnAtkFate?.cardNumber || null,
        createdAt: trigNow,
        source: 'doubles'
      });
    }
    if (fateCardsEnabled && result?.defDoubles && defender?.id != null) {
      newPendingFateCards.push({
        id: `fate_trig_${trigNow}_def_${defender.id}`,
        playerId: defender.id,
        cardInstanceId: drawnDefFate?.instanceId || null,
        cardNumber: drawnDefFate?.cardNumber || null,
        createdAt: trigNow,
        source: 'doubles'
      });
    }

    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: attacker.name,
      action: result?.isMiss
        ? `Attacked ${defender?.name || 'Opponent'} with ${characterMove?.name || actionCard?.name} — MISSED!`
        : `Attacked ${defender?.name || 'Opponent'} with ${characterMove?.name || actionCard?.name} for -${damage} HP`,
      type: result?.isMiss ? 'miss' : 'attack',
      amount: damage > 0 ? `-${damage} HP` : ''
    };

    const existingPending = (roomGameState?.pendingFateCards || []).filter(e => e && (!e.createdAt || (trigNow - e.createdAt) < 600000));
    const nextState = advanceTurn({
      ...roomGameState,
      activePlayerIndex: (typeof roomGameState.activePlayerIndex === 'number' && roomPlayers[roomGameState.activePlayerIndex])
        ? roomGameState.activePlayerIndex
        : Math.max(0, roomPlayers.findIndex(p => String(p.id) === String(matchedPlayer.id))),
      players: updatedPlayers,
      pendingCombat: null,
      pendingFateCards: newPendingFateCards.length > 0 ? [...existingPending, ...newPendingFateCards] : existingPending,
      history: [newLog, ...(roomGameState?.history || [])]
    });
    await commitRoomStateUpdate(nextState);

    console.log('[Caution] Combat completed:', {
      attacker: attacker?.name,
      defender: defender?.name,
      card: actionCard?.name || characterMove?.name,
      damage,
      atkDoubles: Boolean(result?.atkDoubles),
      defDoubles: Boolean(result?.defDoubles),
      isMiss: Boolean(result?.isMiss),
      fateCardsEnabled
    });

    if (newPendingFateCards.length > 0) {
      console.log('[Caution][Fate Card] Queued doubles Fate Card trigger(s):', newPendingFateCards);
    }
  };

  const handleCautionCompleteKontrol = async ({ attackerId, targetId, success, chosenOption, stolenCardId, forcedTargetId }) => {
    setActiveKontrolData(null);
    if (!roomGameState || !matchedPlayer) return;

    const attacker = roomPlayers.find(p => String(p.id) === String(attackerId));
    const target = roomPlayers.find(p => String(p.id) === String(targetId));
    let stolenCard = null;
    let forceAttackVictim = null;

    if (success && chosenOption === 'steal_card' && stolenCardId && target) {
      stolenCard = (target.actionCardsHand || []).find(c => c.instanceId === stolenCardId) || null;
    }
    if (success && chosenOption === 'force_attack' && forcedTargetId) {
      forceAttackVictim = roomPlayers.find(p => String(p.id) === String(forcedTargetId)) || null;
    }

    const updatedPlayers = roomPlayers.map(p => {
      let updated = { ...p };
      if (String(p.id) === String(attackerId)) {
        const newHand = [...(updated.actionCardsHand || [])];
        if (stolenCard) {
          newHand.push({ ...stolenCard, instanceId: `stolen_${Date.now()}_${Math.random()}` });
        }
        updated.energyTokens = Math.max(0, (updated.energyTokens || 0) - 3);
        updated.turnActionCompleted = true;
        updated.actionCardsHand = newHand;
        updated.kontrolUsesLeft = Math.max(0, (updated.kontrolUsesLeft ?? 2) - 1);
        updated.kontrolCooldown = 5;
      }
      if (String(p.id) === String(targetId)) {
        if (stolenCard) {
          const newHand = (updated.actionCardsHand || []).filter(c => c.instanceId !== stolenCard.instanceId);
          newHand.push(...drawRandomCards(1));
          updated.actionCardsHand = newHand;
        }
        if (forceAttackVictim && String(forceAttackVictim.id) === String(targetId)) {
          updated.hp = Math.max(0, (updated.hp || 0) - 25);
          updated = checkZombieStatus(updated);
        }
      }
      if (forceAttackVictim && String(p.id) === String(forceAttackVictim.id) && String(forceAttackVictim.id) !== String(targetId)) {
        updated.hp = Math.max(0, (updated.hp || 0) - 25);
        updated = checkZombieStatus(updated);
      }
      return updated;
    });

    let actionText = `${target?.name || 'Opponent'} resisted Mind Kontrol!`;
    if (success) {
      if (chosenOption === 'steal_card') {
        actionText = `Successfully Kontrolled ${target?.name || 'Opponent'} (Stole 1 Action Card: ${stolenCard?.name || 'None'})`;
      } else {
        actionText = `Successfully Kontrolled ${target?.name || 'Opponent'} (Forced attack on ${forceAttackVictim?.name || 'Target'} for 25 AP)`;
      }
    }

    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: attacker?.name || matchedPlayer.name,
      action: actionText,
      type: 'kontrol',
      amount: success ? 'SUCCESS' : 'FAILED'
    };

    const nextKontrolState = advanceTurn({
      ...roomGameState,
      activePlayerIndex: (typeof roomGameState.activePlayerIndex === 'number' && roomPlayers[roomGameState.activePlayerIndex])
        ? roomGameState.activePlayerIndex
        : Math.max(0, roomPlayers.findIndex(p => String(p.id) === String(matchedPlayer.id))),
      players: updatedPlayers,
      pendingCombat: null,
      history: [newLog, ...(roomGameState?.history || [])]
    });
    await commitRoomStateUpdate(nextKontrolState);
  };

  const handleCautionCompleteBlitz = async ({ attackerId, mode, targetId, damage = 200, splitDamage = 50 }) => {
    setActiveBlitzData(null);
    if (!roomGameState || !matchedPlayer) return;

    const attacker = roomPlayers.find(p => String(p.id) === String(attackerId));
    const hpSacrifice = Math.floor((attacker?.hp || 0) * 0.5);

    const updatedPlayers = roomPlayers.map(p => {
      if (String(p.id) === String(attackerId)) {
        return {
          ...p,
          hp: Math.max(1, (p.hp || 0) - hpSacrifice),
          energyTokens: Math.max(0, (p.energyTokens || 0) - 5),
          turnActionCompleted: true,
          blitzUsesLeft: Math.max(0, (p.blitzUsesLeft ?? 2) - 1),
          blitzCooldown: 5
        };
      }
      if (mode === 'one_vs_one' && String(p.id) === String(targetId)) {
        const nextHP = Math.max(0, (p.hp || 0) - damage);
        return checkZombieStatus({ ...p, hp: nextHP });
      }
      if (mode === 'one_vs_all' && String(p.id) !== String(attackerId) && !p.isDefeated) {
        const nextHP = Math.max(0, (p.hp || 0) - splitDamage);
        return checkZombieStatus({ ...p, hp: nextHP });
      }
      return p;
    });

    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: attacker?.name || matchedPlayer.name,
      action: `Unleashed Saigo No Blitz (${mode === 'one_vs_one' ? '1v1 200 AP' : `1-vs-All ${splitDamage} AP each`})`,
      type: 'blitz',
      amount: '-200 AP'
    };

    const nextBlitzState = advanceTurn({
      ...roomGameState,
      activePlayerIndex: (typeof roomGameState.activePlayerIndex === 'number' && roomPlayers[roomGameState.activePlayerIndex])
        ? roomGameState.activePlayerIndex
        : Math.max(0, roomPlayers.findIndex(p => String(p.id) === String(matchedPlayer.id))),
      players: updatedPlayers,
      pendingCombat: null,
      history: [newLog, ...(roomGameState?.history || [])]
    });
    await commitRoomStateUpdate(nextBlitzState);
  };

  const handleCautionConfirmXChange = async (exchangeData) => {
    if (!xChangeModalData || !roomGameState || !matchedPlayer) return;
    if (!exchangeData?.attackerCard || !exchangeData?.defenderCard) return;

    const playedId = xChangeModalData.playedInstanceId;
    const defender = roomPlayers.find(p => String(p.id) === String(xChangeModalData.defenderId));
    if (!defender) {
      setXChangeModalData(null);
      return;
    }

    const isSameCard = (a, b) => (a?.instanceId && b?.instanceId) ? a.instanceId === b.instanceId : a === b;
    const updatedPlayers = roomPlayers.map(p => {
      if (String(p.id) === String(matchedPlayer.id)) {
        const prevHand = p.actionCardsHand || [];
        const removedPlayedCard = Boolean(playedId && prevHand.some(c => c.instanceId === playedId));
        let newHand = prevHand.filter(
          c => !isSameCard(c, exchangeData.attackerCard) && (!playedId || c.instanceId !== playedId)
        );
        if (removedPlayedCard) newHand.push(...drawRandomCards(1));
        newHand.push(exchangeData.defenderCard);
        return {
          ...p,
          actionCardsHand: newHand,
          ...(playedId ? { cautionActionCardUsed: true } : {}),
          turnActionCompleted: true
        };
      }
      if (String(p.id) === String(defender.id)) {
        const newHand = (p.actionCardsHand || []).filter(c => !isSameCard(c, exchangeData.defenderCard));
        newHand.push(exchangeData.attackerCard);
        return { ...p, actionCardsHand: newHand };
      }
      return p;
    });

    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: matchedPlayer.name,
      action: `Used X-CHANGE FULL with ${defender.name}: traded "${exchangeData.attackerCard.name}" for "${exchangeData.defenderCard.name}" (Caution Mode)`,
      type: 'xchange',
      amount: '🔄'
    };

    setXChangeModalData(null);
    const nextState = advanceTurn({
      ...roomGameState,
      activePlayerIndex: (typeof roomGameState.activePlayerIndex === 'number' && roomPlayers[roomGameState.activePlayerIndex])
        ? roomGameState.activePlayerIndex
        : Math.max(0, roomPlayers.findIndex(p => String(p.id) === String(matchedPlayer.id))),
      players: updatedPlayers,
      pendingCombat: null,
      history: [newLog, ...(roomGameState?.history || [])]
    });
    await commitRoomStateUpdate(nextState);
  };

  const handleCautionCompleteRetreat = async ({ playerId, success }) => {
    const playedInstanceId = activeRetreatData?.playedInstanceId;
    const pendingCombatData = activeRetreatData?.pendingCombatData;
    setActiveRetreatData(null);
    if (!roomGameState || !matchedPlayer) return;

    const retreatingPlayer = roomPlayers.find(p => String(p.id) === String(playerId)) || matchedPlayer;
    const updatedPlayers = roomPlayers.map(p => {
      if (String(p.id) === String(playerId)) {
        let newHand = p.actionCardsHand || [];
        if (playedInstanceId) {
          const prevLen = newHand.length;
          newHand = newHand.filter(c => c.instanceId !== playedInstanceId);
          if (newHand.length < prevLen) {
            newHand.push(...drawRandomCards(1));
          }
        } else {
          const retreatCardIdx = newHand.findIndex(c => (c.name || c.id || '').toUpperCase().includes('RETREAT'));
          if (retreatCardIdx !== -1) {
            newHand = newHand.filter((_, idx) => idx !== retreatCardIdx);
            newHand.push(...drawRandomCards(1));
          }
        }
        return {
          ...p,
          retreatedThisTurn: success,
          extraTurns: 0,
          actionCardsHand: newHand,
          ...(playedInstanceId ? { cautionActionCardUsed: true } : {}),
          ...(success && !pendingCombatData ? { turnActionCompleted: true } : {})
        };
      }
      return p;
    });

    const newLog = {
      turn: roomGameState?.turnNumber || 1,
      actor: retreatingPlayer.name,
      action: success
        ? `${retreatingPlayer.name} rolled Retreat and ESCAPED combat! (Caution Mode)`
        : `${retreatingPlayer.name} failed Retreat roll! Must stay and fight. (Caution Mode)`,
      type: 'retreat',
      amount: success ? 'ESCAPED' : 'FAILED'
    };

    const nextBaseState = {
      ...roomGameState,
      players: updatedPlayers,
      ...(success ? { pendingCombat: null } : {}),
      history: [newLog, ...(roomGameState?.history || [])]
    };

    if (success) {
      const nextState = advanceTurn(nextBaseState);
      await commitRoomStateUpdate(nextState);
    } else {
      await commitRoomStateUpdate(nextBaseState);
      if (pendingCombatData) {
        const freshAtk = updatedPlayers.find(p => String(p.id) === String(pendingCombatData.attacker?.id)) || pendingCombatData.attacker;
        const freshDef = updatedPlayers.find(p => String(p.id) === String(pendingCombatData.defender?.id)) || pendingCombatData.defender;
        setActiveDiceCombatData({ ...pendingCombatData, attacker: freshAtk, defender: freshDef });
      }
    }
  };

  const handleCautionExecuteRetreatFromCombat = (role = 'attacker') => {
    const combatSnapshot = activeDiceCombatData || remotePendingCombat;
    if (!combatSnapshot) return;
    const { attacker, defender } = combatSnapshot;
    const retreatingPlayer = role === 'attacker' ? attacker : defender;
    setActiveDiceCombatData(null);
    setActiveRetreatData({
      attacker: retreatingPlayer,
      pendingCombatData: combatSnapshot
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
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
                setShowPreviewVerifyModal(false);
                setIsFateCardModalOpen(false);
                setFateCardJustDrawn(false);
                setFateModalDoublesTriggered(false);
                setFateModalDoublesCard(null);
                setActivePendingFateId(null);
                handledPendingFateIdsRef.current.clear();
                setTurnError(null);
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
                  const isTakenInRoom = takenRoomCharacters.includes(String(char.id).toLowerCase());
                  return (
                    <div
                      key={char.id}
                      className={`caution-char-card ${isSelected ? 'selected' : ''}`}
                      style={{
                        opacity: isTakenInRoom ? 0.45 : 1,
                        cursor: isTakenInRoom ? 'not-allowed' : 'pointer'
                      }}
                      onClick={() => {
                        if (isTakenInRoom) {
                          setSyncStatus(`${char.name} is already chosen in this room. Please choose another character.`);
                          return;
                        }
                        soundFX?.playMenuSelect?.();
                        setSelectedCharacterId(char.id);
                      }}
                    >
                      <span
                        className={`caution-char-license-badge ${isTakenInRoom ? '' : 'unlocked'}`}
                        style={isTakenInRoom ? { background: 'rgba(237, 30, 36, 0.25)', color: '#ff6b81', borderColor: '#ED1E24' } : undefined}
                      >
                        {isTakenInRoom ? '🔒 TAKEN' : 'VERIFIED'}
                      </span>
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

                <div style={{ marginTop: '12px' }}>
                  <DeckModeToggle
                    mode={playDeckMode}
                    variant="banner"
                    onChange={(nextMode) => {
                      soundFX?.playMenuSelect?.();
                      setPlayDeckMode(nextMode);
                    }}
                    note="Choose how you play Action & Fate Cards on this device. Switch anytime."
                  />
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
                    onChange={async (e) => {
                      const nextId = e.target.value;
                      const isTakenByOther = roomPlayers.some(
                        p => String(p.id) !== String(linkedRoomPlayerId) && String(p.characterId || '').toLowerCase() === String(nextId).toLowerCase()
                      );
                      if (isTakenByOther) return;
                      soundFX?.playMenuSelect?.();
                      setSelectedCharacterId(nextId);

                      if (isJoined && connectedRoomCode && roomGameState && matchedPlayer) {
                        const nextCharDef = CHARACTERS[nextId] || {};
                        const lvl = matchedPlayer.level || 1;
                        const lvlData = getCharacterLevelData(nextId, lvl);
                        const isSetup = roomGameState.status === 'setup';
                        const nextPlayers = roomPlayers.map(p => {
                          if (String(p.id) !== String(matchedPlayer.id)) return p;
                          return {
                            ...p,
                            characterId: nextId,
                            startingHP: nextCharDef.baseHP || lvlData.hp || 100,
                            hp: isSetup ? (nextCharDef.baseHP || lvlData.hp || 100) : Math.min(lvlData.hp, p.hp || lvlData.hp),
                            maxHp: lvlData.hp,
                            maxHP: lvlData.hp,
                            reserveHp: lvlData.reserveHp,
                            maxReserveHp: lvlData.reserveHp,
                            reserveThreshold: lvlData.threshold,
                            reserveUnlocked: lvlData.reserveUnlocked
                          };
                        });
                        await commitRoomStateUpdate({
                          ...roomGameState,
                          players: nextPlayers
                        });
                      }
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
                    {ownedCards.map(c => {
                      const isTakenByOther = roomPlayers.some(
                        p => String(p.id) !== String(linkedRoomPlayerId) && String(p.characterId || '').toLowerCase() === String(c.id).toLowerCase()
                      );
                      return (
                        <option key={c.id} value={c.id} disabled={isTakenByOther}>
                          {c.name} ({c.baseHP} HP){isTakenByOther ? ' — TAKEN' : ''}
                        </option>
                      );
                    })}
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
                  <span style={{ fontSize: '1.45rem', fontWeight: '900' }}>{liveShieldDisplay}</span>
                </div>
              </div>

              {/* Persistent Deck Mode Banner + Action & Fate Cards Bar */}
              {matchedPlayer && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <DeckModeToggle
                    mode={playDeckMode}
                    variant="banner"
                    note={hasUsedSessionActionCard
                      ? '1 Action Card already used in this session (kept after rejoining). You can still claim +1 ET, defend, and use Fate Cards.'
                      : null}
                    onChange={(nextMode) => {
                      soundFX?.playClick?.();
                      setPlayDeckMode(nextMode);
                    }}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                    {playDeckMode === 'physical' ? (
                      <button
                        className="caution-cta-btn"
                        onClick={() => {
                          soundFX?.playClick?.();
                          if (hasUsedSessionActionCard) {
                            setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
                            return;
                          }
                          if (!isMyTurn || matchedPlayer.turnActionCompleted) {
                            setTurnError(
                              roomGameState?.status === 'setup'
                                ? 'Match has not started yet — you can scan & check cards now, then play them once your turn begins.'
                                : 'It is not your turn yet — you can scan & check cards now, then play them on your turn.'
                            );
                            setShowPreviewVerifyModal(true);
                            return;
                          }
                          setTurnError(null);
                          setActionModalInitialPanel('scan');
                          setShowCardActionModal(true);
                        }}
                        disabled={hasUsedSessionActionCard}
                        style={{
                          background: hasUsedSessionActionCard
                            ? 'rgba(255,255,255,0.08)'
                            : 'linear-gradient(90deg, #39ff14 0%, #00f0ff 100%)',
                          color: hasUsedSessionActionCard ? '#94a3b8' : '#03121a',
                          padding: '12px 16px',
                          fontSize: '0.92rem',
                          fontWeight: '900',
                          letterSpacing: '0.4px',
                          justifyContent: 'center',
                          cursor: hasUsedSessionActionCard ? 'not-allowed' : 'pointer'
                        }}
                        title="Open directly to inline code entry / camera scan (1-popup flow)"
                      >
                        <Camera size={17} />
                        <span>{hasUsedSessionActionCard ? '1 ACTION CARD USED' : 'SCAN / ENTER CARD'}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          className="caution-cta-btn"
                          onClick={() => {
                            soundFX?.playMenuSelect?.();
                            if (hasUsedSessionActionCard) {
                              setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
                              setShowCardZoneModal(true);
                              return;
                            }
                            if (isMyTurn && !matchedPlayer.turnActionCompleted) {
                              setActionModalInitialPanel('hand');
                              setShowCardActionModal(true);
                            } else {
                              setShowCardZoneModal(true);
                            }
                          }}
                          style={{
                            background: 'linear-gradient(90deg, #FBC80D 0%, #00f0ff 100%)',
                            color: '#03060f',
                            padding: '12px 16px',
                            fontSize: '0.9rem',
                            fontWeight: '900',
                            letterSpacing: '0.4px',
                            boxShadow: '0 0 20px rgba(0, 240, 255, 0.35), 0 4px 14px rgba(251, 200, 13, 0.35)',
                            justifyContent: 'center'
                          }}
                        >
                          <Swords size={17} />
                          <span>USE ACTION CARD ({matchedPlayer.actionCardsHand?.length || 0})</span>
                        </button>
                        <button
                          className="caution-cta-btn"
                          onClick={() => {
                            soundFX?.playClick?.();
                            if (hasUsedSessionActionCard) {
                              setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
                              return;
                            }
                            if (!isMyTurn || matchedPlayer.turnActionCompleted) {
                              setTurnError(
                                roomGameState?.status === 'setup'
                                  ? 'Match has not started yet — you can scan & check cards now, then play them once your turn begins.'
                                  : 'It is not your turn yet — you can scan & check cards now, then play them on your turn.'
                              );
                              setShowPreviewVerifyModal(true);
                              return;
                            }
                            setTurnError(null);
                            setActionModalInitialPanel('scan');
                            setShowCardActionModal(true);
                          }}
                          disabled={hasUsedSessionActionCard}
                          style={{
                            background: hasUsedSessionActionCard
                              ? 'rgba(255,255,255,0.08)'
                              : 'linear-gradient(90deg, #00f0ff 0%, #00c853 100%)',
                            color: hasUsedSessionActionCard ? '#94a3b8' : '#03121a',
                            padding: '12px 14px',
                            fontSize: '0.88rem',
                            fontWeight: '900',
                            letterSpacing: '0.4px',
                            justifyContent: 'center',
                            cursor: hasUsedSessionActionCard ? 'not-allowed' : 'pointer'
                          }}
                          title="Open directly to inline code entry / camera scan (1-popup flow)"
                        >
                          <Camera size={16} />
                          <span>SCAN CARD</span>
                        </button>
                      </>
                    )}
                    <button
                      className="caution-secondary-btn"
                      disabled={!fateCardsEnabled}
                      onClick={() => {
                        if (!fateCardsEnabled) return;
                        setFateModalDoublesTriggered(false);
                        setFateModalDoublesCard(null);
                        setActivePendingFateId(null);
                        setIsFateCardModalOpen(true);
                      }}
                      style={{
                        borderColor: fateCardsEnabled ? '#c084fc' : 'rgba(148, 163, 184, 0.35)',
                        background: fateCardsEnabled ? 'rgba(168, 85, 247, 0.16)' : 'rgba(15, 23, 42, 0.6)',
                        color: fateCardsEnabled ? '#e9d5ff' : '#94a3b8',
                        padding: '12px 16px',
                        fontSize: '0.9rem',
                        fontWeight: '800',
                        justifyContent: 'center',
                        opacity: fateCardsEnabled ? 1 : 0.55,
                        cursor: fateCardsEnabled ? 'pointer' : 'not-allowed'
                      }}
                      title={fateCardsEnabled ? 'Open Fate Cards' : 'Fate Cards are turned OFF for this match'}
                    >
                      <span>{!fateCardsEnabled ? '✨ FATE: OFF' : (playDeckMode === 'physical' ? '✨ FATE SCAN' : `✨ FATE CARDS (${matchedPlayer.fateCardsHand?.length || 0})`)}</span>
                    </button>
                  </div>
                  {turnError && (
                    <div style={{
                      padding: '8px 12px',
                      borderRadius: '10px',
                      background: 'rgba(251, 200, 13, 0.12)',
                      border: '1px solid rgba(251, 200, 13, 0.55)',
                      color: '#fde047',
                      fontSize: '0.8rem',
                      fontWeight: '700',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px'
                    }}>
                      <span>ℹ️ {turnError}</span>
                      <button
                        type="button"
                        onClick={() => setTurnError(null)}
                        style={{ background: 'none', border: 'none', color: '#fde047', fontWeight: '900', cursor: 'pointer', fontSize: '0.95rem', lineHeight: 1 }}
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              )}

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
              {isMyTurn && !isTurnModalMinimized && !hasCautionPausedModal && !showCardActionModal && !showDiscardModal && (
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
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 10px',
                          borderRadius: '999px',
                          background: cautionSecondsLeft <= 10 ? 'rgba(237, 30, 36, 0.22)' : 'rgba(0, 240, 255, 0.14)',
                          border: `1.5px solid ${cautionSecondsLeft <= 5 ? '#ff3b5c' : cautionSecondsLeft <= 10 ? '#FBC80D' : '#00f0ff'}`,
                          color: cautionSecondsLeft <= 5 ? '#ff6b81' : cautionSecondsLeft <= 10 ? '#FBC80D' : '#00f0ff',
                          fontWeight: '900',
                          fontSize: cautionSecondsLeft <= 10 ? '0.96rem' : '0.8rem'
                        }}>
                          <Clock size={13} /> {cautionSecondsLeft}s
                        </span>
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
                        <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.65)' }}>🛡️ SHIELD</div>
                        <div style={{ fontWeight: '900', color: '#39ff14', fontSize: '1.05rem' }}>🛡️ {liveShieldDisplay}</div>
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

                    <DeckModeToggle
                      mode={playDeckMode}
                      variant="banner"
                      onChange={(nextMode) => {
                        soundFX?.playClick?.();
                        setPlayDeckMode(nextMode);
                      }}
                    />

                    {/* Combat Action Deck (Select card first -> DiceRollerModal opens on attack) */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
                      {playDeckMode === 'physical' ? (
                        <button
                          className="caution-cta-btn"
                          disabled={Boolean(matchedPlayer?.turnActionCompleted) || hasUsedSessionActionCard}
                          onClick={() => {
                            soundFX?.playClick?.();
                            if (hasUsedSessionActionCard) {
                              setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
                              return;
                            }
                            setActionModalInitialPanel('scan');
                            setShowCardActionModal(true);
                          }}
                          style={{
                            background: (matchedPlayer?.turnActionCompleted || hasUsedSessionActionCard)
                              ? 'rgba(255,255,255,0.08)'
                              : 'linear-gradient(90deg, #39ff14 0%, #00f0ff 100%)',
                            color: (matchedPlayer?.turnActionCompleted || hasUsedSessionActionCard) ? '#94a3b8' : '#03121a',
                            fontWeight: '900',
                            opacity: (matchedPlayer?.turnActionCompleted || hasUsedSessionActionCard) ? 0.45 : 1
                          }}
                          title="Open directly to inline code entry / camera scan (1-popup flow)"
                        >
                          <Camera size={15} />
                          <span>{hasUsedSessionActionCard ? '🚫 1 ACTION CARD USED' : 'SCAN / ENTER CARD'}</span>
                        </button>
                      ) : (
                        <>
                          <button
                            className="caution-cta-btn"
                            disabled={Boolean(matchedPlayer?.turnActionCompleted) || hasUsedSessionActionCard}
                            onClick={() => {
                              if (hasUsedSessionActionCard) {
                                setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
                                return;
                              }
                              setActionModalInitialPanel('hand');
                              setShowCardActionModal(true);
                            }}
                            style={{ opacity: (matchedPlayer?.turnActionCompleted || hasUsedSessionActionCard) ? 0.45 : 1 }}
                          >
                            <Swords size={15} />
                            <span>{hasUsedSessionActionCard ? '🚫 1 ACTION CARD USED' : 'PLAY ACTION CARD'}</span>
                          </button>

                          <button
                            className="caution-cta-btn"
                            disabled={Boolean(matchedPlayer?.turnActionCompleted) || hasUsedSessionActionCard}
                            onClick={() => {
                              soundFX?.playClick?.();
                              if (hasUsedSessionActionCard) {
                                setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
                                return;
                              }
                              setActionModalInitialPanel('scan');
                              setShowCardActionModal(true);
                            }}
                            style={{
                              background: (matchedPlayer?.turnActionCompleted || hasUsedSessionActionCard)
                                ? 'rgba(255,255,255,0.08)'
                                : 'linear-gradient(90deg, #00f0ff 0%, #00c853 100%)',
                              color: (matchedPlayer?.turnActionCompleted || hasUsedSessionActionCard) ? '#94a3b8' : '#03121a',
                              fontWeight: '900',
                              opacity: (matchedPlayer?.turnActionCompleted || hasUsedSessionActionCard) ? 0.45 : 1
                            }}
                            title="Open directly to inline code entry / camera scan (1-popup flow)"
                          >
                            <Camera size={15} />
                            <span>SCAN CARD</span>
                          </button>

                          <button
                            className="caution-secondary-btn"
                            disabled={Boolean(matchedPlayer?.turnActionCompleted)}
                            onClick={() => setShowDiscardModal(true)}
                            style={{ opacity: matchedPlayer?.turnActionCompleted ? 0.45 : 1 }}
                          >
                            <span>🗑️ DISCARD CARD</span>
                          </button>
                        </>
                      )}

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

                      <button
                        className="caution-secondary-btn"
                        onClick={() => setShowReserveModal(true)}
                        style={{
                          borderColor: matchedPlayer?.reserveUnlocked ? '#10b981' : 'rgba(255,255,255,0.28)',
                          color: matchedPlayer?.reserveUnlocked ? '#10b981' : '#e5e7eb'
                        }}
                        title={matchedPlayer?.reserveUnlocked ? `Reserve HP: ${matchedPlayer?.reserveHp || 0}` : 'Energy Reserve Locked (Scan QR to Release)'}
                      >
                        <span>
                          {matchedPlayer?.reserveUnlocked
                            ? `🔋 RESERVE (${matchedPlayer?.reserveHp || 0} HP)`
                            : '🔒 RESERVE ENERGY'}
                        </span>
                      </button>

                      <button
                        className="caution-secondary-btn"
                        disabled={!fateCardsEnabled}
                        onClick={() => {
                          if (!fateCardsEnabled) return;
                          setFateModalDoublesTriggered(false);
                          setFateModalDoublesCard(null);
                          setActivePendingFateId(null);
                          setIsFateCardModalOpen(true);
                        }}
                        style={{
                          borderColor: fateCardsEnabled ? '#a855f7' : 'rgba(148, 163, 184, 0.35)',
                          color: fateCardsEnabled ? '#d8b4fe' : '#94a3b8',
                          opacity: fateCardsEnabled ? 1 : 0.55,
                          cursor: fateCardsEnabled ? 'pointer' : 'not-allowed'
                        }}
                        title={fateCardsEnabled ? 'Open Fate Cards' : 'Fate Cards are turned OFF for this match'}
                      >
                        <span>{!fateCardsEnabled ? '✨ FATE: OFF' : (playDeckMode === 'physical' ? '✨ FATE SCAN' : `✨ FATE (${matchedPlayer?.fateCardsHand?.length || 0})`)}</span>
                      </button>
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
                const activeTurnId = (activeTurnIdx >= 0 && roomPlayers[activeTurnIdx])
                  ? roomPlayers[activeTurnIdx].id
                  : (roomGameState?.turn || null);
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
                          {roomGameState?.status !== 'setup' ? `⏱️ ${cautionSecondsLeft}s · ` : ''}{activeTurnPlayer.hp ?? 0} HP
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
                                    Turn #{idx + 1} · Lvl {p.level || 1} · ⚡ {p.energyTokens || 0} ET · 🛡️ {(p.shield || 0) > 0 ? `${p.shield}/${p.maxShield || p.shield}` : '0'}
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

        {/* Always-visible Bottom Action & Fate Card Row (Digital Hand mode only — Physical Mode uses the single Scan bar above) */}
        {isJoined && matchedPlayer && playDeckMode !== 'physical' && (
          <div
            className="caution-panel"
            style={{
              marginTop: '14px',
              padding: '12px 14px',
              borderColor: isMyTurn ? '#39ff14' : 'rgba(0, 240, 255, 0.35)',
              background: 'rgba(6, 11, 24, 0.94)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: '900', color: isMyTurn ? '#39ff14' : '#00f0ff', letterSpacing: '0.6px' }}>
                {playDeckMode === 'physical'
                  ? '📷 PHYSICAL CARDS MODE · DIGITAL HAND HIDDEN'
                  : (fateCardsEnabled
                      ? `🃏 YOUR ACTION & FATE CARDS (${matchedPlayer.actionCardsHand?.length || 0} Action · ${matchedPlayer.fateCardsHand?.length || 0} Fate)`
                      : `🃏 YOUR ACTION CARDS (${matchedPlayer.actionCardsHand?.length || 0} Action · Fate: OFF)`)}
              </span>
              <span style={{ fontSize: '0.75rem', color: hasUsedSessionActionCard ? '#ff8fa3' : '#94a3b8', fontWeight: hasUsedSessionActionCard ? '800' : 'normal' }}>
                {hasUsedSessionActionCard
                  ? '🚫 Session limit reached (1 Action Card used) · View-only'
                  : (playDeckMode === 'physical'
                      ? 'Scan or enter your physical card code (1 Action Card/session)'
                      : (isMyTurn ? 'Tap any card to play it immediately (1/session)' : 'View your hand anytime · 1 Action Card per session'))}
              </span>
            </div>

            {playDeckMode === 'physical' ? (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => {
                    soundFX?.playClick?.();
                    if (hasUsedSessionActionCard) {
                      setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
                      return;
                    }
                    if (!isMyTurn || matchedPlayer.turnActionCompleted) {
                      setTurnError(
                        roomGameState?.status === 'setup'
                          ? 'Match has not started yet — you can scan & check cards now, then play them once your turn begins.'
                          : 'It is not your turn yet — you can scan & check cards now, then play them on your turn.'
                      );
                      setShowPreviewVerifyModal(true);
                      return;
                    }
                    setTurnError(null);
                    setActionModalInitialPanel('scan');
                    setShowCardActionModal(true);
                  }}
                  disabled={hasUsedSessionActionCard}
                  style={{
                    flex: '1 1 220px',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    border: 'none',
                    background: hasUsedSessionActionCard
                      ? 'rgba(255,255,255,0.08)'
                      : 'linear-gradient(90deg, #00f0ff, #00c853)',
                    color: hasUsedSessionActionCard ? '#94a3b8' : '#03121a',
                    fontWeight: '900',
                    fontSize: '0.88rem',
                    cursor: hasUsedSessionActionCard ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                  }}
                >
                  <Camera size={16} /> SCAN / ENTER ACTION CARD
                </button>
                <button
                  disabled={!fateCardsEnabled}
                  onClick={() => {
                    if (!fateCardsEnabled) return;
                    soundFX?.playMenuSelect?.();
                    setFateModalDoublesTriggered(false);
                    setFateModalDoublesCard(null);
                    setActivePendingFateId(null);
                    setIsFateCardModalOpen(true);
                  }}
                  style={{
                    flex: '1 1 220px',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    border: '1.5px solid #c084fc',
                    background: 'rgba(168, 85, 247, 0.16)',
                    color: '#e9d5ff',
                    fontWeight: '900',
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px'
                  }}
                >
                  <span>✨ SCAN / ENTER FATE CARD</span>
                </button>
              </div>
            ) : (
            <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '6px' }}>
              {(matchedPlayer.actionCardsHand || []).map((card, idx) => {
                const cardImgUrl = getCardGraphicUrl(card.name);
                return (
                  <button
                    key={card.instanceId || idx}
                    onClick={() => {
                      if (hasUsedSessionActionCard) {
                        setTurnError('Caution Mode limit: You can only play 1 Action Card per session.');
                        setShowCardZoneModal(true);
                        return;
                      }
                      if (!isMyTurn || matchedPlayer.turnActionCompleted) {
                        setShowCardZoneModal(true);
                        return;
                      }
                      soundFX?.playCard?.();
                      setPreselectedActionCardId(card.instanceId || null);
                      setShowCardActionModal(true);
                    }}
                    style={{
                      flex: '0 0 112px',
                      background: 'rgba(12, 20, 42, 0.96)',
                      border: `1.5px solid ${card.color || 'rgba(0, 240, 255, 0.45)'}`,
                      borderRadius: '10px',
                      padding: '6px',
                      color: '#fff',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '4px',
                      textAlign: 'center'
                    }}
                    title={card.desc || card.name}
                  >
                    {cardImgUrl ? (
                      <img
                        src={cardImgUrl}
                        alt={card.name}
                        style={{ width: '100%', height: '82px', objectFit: 'contain', borderRadius: '6px' }}
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                    ) : (
                      <div style={{ fontSize: '1.8rem', height: '82px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {card.icon || '🃏'}
                      </div>
                    )}
                    <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#fff', lineHeight: 1.2 }}>
                      {card.name}
                    </div>
                    <div style={{ fontSize: '0.66rem', fontWeight: 'bold', color: '#FBC80D' }}>
                      {card.costET || 0} ET
                    </div>
                  </button>
                );
              })}

              {fateCardsEnabled && (matchedPlayer.fateCardsHand || []).map((fCard, idx) => (
                <button
                  key={fCard.instanceId || `fate_${idx}`}
                  onClick={() => {
                    soundFX?.playMenuSelect?.();
                    setFateModalDoublesTriggered(false);
                    setFateModalDoublesCard(null);
                    setActivePendingFateId(null);
                    setIsFateCardModalOpen(true);
                  }}
                  style={{
                    flex: '0 0 112px',
                    background: 'rgba(42, 16, 68, 0.92)',
                    border: '1.5px solid #a855f7',
                    borderRadius: '10px',
                    padding: '6px',
                    color: '#fff',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    textAlign: 'center'
                  }}
                  title={fCard.desc || fCard.title}
                >
                  <img
                    src={getFateCardImageUrl(fCard)}
                    alt={fCard.title}
                    style={{ width: '100%', height: '82px', objectFit: 'contain', borderRadius: '6px' }}
                    onError={(e) => { e.target.style.display = 'none'; }}
                  />
                  <div style={{ fontSize: '0.7rem', fontWeight: '800', color: '#d8b4fe', lineHeight: 1.2 }}>
                    #{fCard.cardNumber} {fCard.title}
                  </div>
                  <div style={{ fontSize: '0.64rem', fontWeight: 'bold', color: '#FBC80D' }}>
                    ✨ FATE
                  </div>
                </button>
              ))}
            </div>
            )}
          </div>
        )}
      </main>

      {/* Large 10..1 Turn Countdown Number in Caution Mode (non-blocking) */}
      {isJoined && roomGameState?.status !== 'setup' && !roomGameState?.winner && !hasCautionPausedModal && cautionSecondsLeft >= 1 && cautionSecondsLeft <= 10 && (
        <div style={{
          position: 'fixed',
          top: '14%',
          left: '50%',
          transform: 'translateX(-50%)',
          pointerEvents: 'none',
          zIndex: 99995,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px'
        }}>
          <div style={{
            fontSize: '7rem',
            lineHeight: 1,
            fontWeight: '900',
            fontFamily: 'Bebas Neue, Orbitron, sans-serif',
            color: cautionSecondsLeft <= 5 ? '#ff3b5c' : '#FBC80D',
            textShadow: cautionSecondsLeft <= 5
              ? '0 0 35px rgba(255, 59, 92, 0.9), 0 6px 20px rgba(0,0,0,0.95)'
              : '0 0 35px rgba(251, 200, 13, 0.85), 0 6px 20px rgba(0,0,0,0.95)',
            animation: 'pulse 0.8s ease-in-out infinite'
          }}>
            {cautionSecondsLeft}
          </div>
          <div style={{
            fontSize: '0.78rem',
            fontWeight: '900',
            letterSpacing: '2px',
            color: '#fff',
            background: 'rgba(0,0,0,0.65)',
            padding: '3px 10px',
            borderRadius: '999px',
            border: '1px solid rgba(255,255,255,0.25)'
          }}>
            TURN TIMER
          </div>
        </div>
      )}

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
          playMode={playDeckMode}
          initialPanel={actionModalInitialPanel}
          initialSelectedInstanceId={preselectedActionCardId}
          onClose={() => {
            setShowCardActionModal(false);
            setActionModalInitialPanel(null);
            setPreselectedActionCardId(null);
          }}
          onInitiateCombat={handleCautionInitiateCombat}
          onApplyInstantEffect={handleCautionApplyInstantEffect}
          onDiscardCard={handleCautionDiscardCard}
          onOpenKontrol={(atk, targetId) => setActiveKontrolData({ attacker: atk, initialTargetId: targetId })}
          onOpenBlitz={(atk) => setActiveBlitzData({ attacker: atk })}
          onOpenRetreat={(atk, playedInstanceId) => setActiveRetreatData({ attacker: atk, playedInstanceId })}
          onRequestScanQR={() => setIsQRScannerOpen(true)}
          onOpenXChange={(initiator, target, actionCard) => {
            setXChangeModalData({
              xChangeType: (actionCard?.name || '').toUpperCase().includes('FULL') ? 'FULL' : 'X1',
              initiatorId: initiator.id,
              defenderId: target.id,
              attackerHand: (initiator.actionCardsHand || []).filter(c => c.instanceId !== actionCard?.instanceId),
              defenderHand: target.actionCardsHand || [],
              defenderName: target.name,
              playedInstanceId: actionCard?.instanceId
            });
          }}
        />
      )}

      {activeKontrolData && (
        <KontrolModal
          attacker={activeKontrolData.attacker}
          allPlayers={roomPlayers}
          initialTargetId={activeKontrolData.initialTargetId}
          onClose={() => setActiveKontrolData(null)}
          onCompleteKontrol={handleCautionCompleteKontrol}
        />
      )}

      {activeBlitzData && (
        <BlitzModal
          attacker={activeBlitzData.attacker}
          allPlayers={roomPlayers}
          onClose={() => setActiveBlitzData(null)}
          onCompleteBlitz={handleCautionCompleteBlitz}
        />
      )}

      {isCautionBurnPromptOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(4, 7, 20, 0.9)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99990,
          padding: '16px'
        }}>
          <div className="caution-panel" style={{
            maxWidth: '460px',
            width: '100%',
            border: '2px solid #ff4d00',
            borderRadius: '18px',
            padding: '22px',
            background: 'linear-gradient(145deg, #2a0d06 0%, #0a0b14 80%)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}>
            <div style={{ fontSize: '1.3rem', fontWeight: '900', color: '#ff6b35' }}>
              🔥 FIRE FLAME BURN ACTIVE!
            </div>
            <div style={{ fontSize: '0.9rem', color: '#e2e8f0' }}>
              Roll <strong>doubles</strong> on 2 dice to extinguish the flame, or suffer{' '}
              <strong style={{ color: '#ff4d4d' }}>-{(matchedPlayer?.burnCount || 1) * 10} HP</strong>.
            </div>
            {cautionExtinguishResult ? (
              <div style={{
                padding: '12px',
                borderRadius: '10px',
                fontWeight: '900',
                background: cautionExtinguishResult.success ? 'rgba(57,255,20,0.15)' : 'rgba(255,77,0,0.2)',
                border: `1px solid ${cautionExtinguishResult.success ? '#39ff14' : '#ff4d00'}`,
                color: cautionExtinguishResult.success ? '#39ff14' : '#ff884d'
              }}>
                🎲 Rolled [{cautionExtinguishResult.d1}, {cautionExtinguishResult.d2}] —{' '}
                {cautionExtinguishResult.success
                  ? '💧 DOUBLES! FLAME EXTINGUISHED!'
                  : `🔥 NO DOUBLES! -${cautionExtinguishResult.damage} HP BURN DAMAGE`}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  onClick={handleCautionRollExtinguishFire}
                  className="caution-cta-btn"
                  style={{ width: '100%', justifyContent: 'center', background: 'linear-gradient(90deg, #ff4d00, #ff8800)' }}
                >
                  🎲 ROLL 2 DICE TO EXTINGUISH
                </button>
                <button
                  onClick={handleCautionSkipExtinguishFire}
                  className="caution-secondary-btn"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  IGNORE (TAKE -{(matchedPlayer?.burnCount || 1) * 10} HP &amp; KEEP BURNING)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {(activeDiceCombatData || (isCautionDefenderInPending && !activeRetreatData)) && (
        <DiceRollerModal
          combatData={activeDiceCombatData || remotePendingCombat}
          localRole={isCautionDefenderInPending && !activeDiceCombatData ? 'defender' : (remotePendingCombat ? 'attacker' : 'both')}
          syncedCombat={remotePendingCombat}
          onSyncCombatState={handleCautionSyncCombatState}
          onCombatComplete={handleCautionCombatComplete}
          onClose={async () => {
            setActiveDiceCombatData(null);
            if (roomGameState?.pendingCombat) {
              await commitRoomStateUpdate({ ...roomGameState, pendingCombat: null });
            }
          }}
          onExecuteRetreat={handleCautionExecuteRetreatFromCombat}
        />
      )}

      {activeRetreatData && (
        <RetreatModal
          player={activeRetreatData.attacker}
          onClose={() => {
            const pending = activeRetreatData?.pendingCombatData;
            setActiveRetreatData(null);
            if (pending) setActiveDiceCombatData(pending);
          }}
          onCompleteRetreat={handleCautionCompleteRetreat}
        />
      )}

      {xChangeModalData && (
        <XChangeModal
          isOpen={Boolean(xChangeModalData)}
          xChangeType={xChangeModalData.xChangeType || 'FULL'}
          attackerHand={xChangeModalData.attackerHand || []}
          defenderHand={xChangeModalData.defenderHand || []}
          defenderName={xChangeModalData.defenderName || 'Opponent'}
          onConfirm={handleCautionConfirmXChange}
          onCancel={() => setXChangeModalData(null)}
        />
      )}

      {showReserveModal && matchedPlayer && (
        <ReserveEnergyModal
          isOpen={showReserveModal}
          onClose={() => setShowReserveModal(false)}
          character={matchedPlayer}
          isMyTurn={isMyTurn}
          onConfirmRecovery={handleCautionRecoverReserve}
          onReleaseReserve={handleCautionReleaseReserve}
          onOpenQRScanner={() => setIsQRScannerOpen(true)}
        />
      )}

      {showCardZoneModal && matchedPlayer && (
        <CardZoneModal
          player={matchedPlayer}
          onClose={() => setShowCardZoneModal(false)}
        />
      )}

      <CardVerifyModal
        isOpen={showPreviewVerifyModal}
        onClose={() => setShowPreviewVerifyModal(false)}
        mode="action"
        actionHand={playDeckMode === 'physical' ? [] : (matchedPlayer?.actionCardsHand || [])}
        allowNonHandStaging={false}
        onConfirmVerifiedCard={({ canonicalCard }) => {
          setTurnError(
            roomGameState?.status === 'setup'
              ? `Verified ${canonicalCard.code} (${canonicalCard.name}) — match has not started yet. Play it once your turn begins.`
              : `Verified ${canonicalCard.code} (${canonicalCard.name}) — wait for your turn to play it.`
          );
        }}
      />

      {isFateCardModalOpen && matchedPlayer && (
        <FateCardModal
          isOpen={isFateCardModalOpen}
          playMode={playDeckMode}
          initialPanel={playDeckMode === 'physical' ? 'scan' : 'hand'}
          doublesTriggered={fateModalDoublesTriggered}
          justDrawnCard={fateModalDoublesCard}
          onClose={() => {
            const closingPendingId = activePendingFateId;
            setIsFateCardModalOpen(false);
            setFateCardJustDrawn(false);
            setFateModalDoublesTriggered(false);
            setFateModalDoublesCard(null);
            setActivePendingFateId(null);
            if (closingPendingId && roomGameState) {
              commitRoomStateUpdate({
                ...roomGameState,
                pendingFateCards: (roomGameState.pendingFateCards || []).filter(e => e && e.id !== closingPendingId)
              });
            }
          }}
          fateCards={matchedPlayer?.fateCardsHand || []}
          allPlayers={roomPlayers}
          currentPlayerId={matchedPlayer?.id}
          isMyTurn={isMyTurn || fateCardJustDrawn}
          onPlayFateCard={(...args) => {
            setFateCardJustDrawn(false);
            return handleCautionPlayFateCard(...args);
          }}
          onDrawFateCard={fateCardsEnabled ? handleCautionDrawFateCard : null}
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
