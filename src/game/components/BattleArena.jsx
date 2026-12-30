import React, { useState, useEffect, useRef } from 'react';
import { CHARACTERS, ZOMBIE_PROFILE, getAssetUrl, CHARACTER_LEVEL_MATRIX, getCharacterLevelData } from '../data/characters';
import { ACTION_CARDS, GAME_LIMITS } from '../data/cards';
import { generateFateDeck } from '../data/fateCards';
import { resolveDiceCombat, advanceTurn, checkZombieStatus, drawRandomCards, resolveFateCardEffect } from '../utils/gameEngine';
import { tradeWithAlly, generatePurchasedCharacterMoves, createExileRelationship } from '../kontrola/KontrolaEngine';
import { soundFX } from '../utils/audio';
import { usePlayDeckMode } from '../utils/playDeckMode';
import DeckModeToggle from './DeckModeToggle';
import { createGameRoom, updateGameRoom, fetchGameRoom, subscribeToGameRoom } from '../../services/roomService';
import { matchConsoleLogService } from '../../services/matchConsoleLogService';
import WinnerModal from './WinnerModal';
import AdModal from '../../components/AdModal';
import DiceRollerModal from './DiceRollerModal';
import { CanvasPipDie } from '../kontrola/KontrolaDiceRoller';
import CardActionModal from './CardActionModal';
import KontrolModal from './KontrolModal';
import BlitzModal from './BlitzModal';
import RetreatModal from './RetreatModal';
import TauntModal from './TauntModal';
import CharacterCardModal from './CharacterCardModal';
import ReserveEnergyModal from './ReserveEnergyModal';
import QRScannerModal from '../../components/QRScannerModal';
import { StoreModal } from '../../components/StoreModal';
import CardZoneModal from './CardZoneModal';
import ZombieBanner from './ZombieBanner';
import LocalMatchChatModal from './LocalMatchChatModal';
import ReviveModal from './ReviveModal';
import ReviveOfferModal from './ReviveOfferModal';
import ElementIcon from './ElementIcon';
import RelationshipSelectModal from './RelationshipSelectModal';
import EmpireMandateBanner from './EmpireMandateBanner';
import MasterCommandModal from './MasterCommandModal';
import XChangeModal from './XChangeModal';
import SoulAllianceTradeModal from './SoulAllianceTradeModal';
import SecretAllianceInviteModal from './SecretAllianceInviteModal';
import AllianceChatModal from './AllianceChatModal';
import AllianceStatusBadge from './AllianceStatusBadge';
import LevelDisplay from './LevelDisplay';
import LevelRequirementModal from './LevelRequirementModal';
import MusicPlayer from './MusicPlayer';
import CrystalSplitModal from './CrystalSplitModal';
import FateCardModal from './FateCardModal';
import { Chat } from '../../App';

import {
  Swords, Undo2, Menu, Shield, Skull, Zap, Gem,
  Clock, Play, Heart, Trophy, Crown, Dices,
  MessageSquare, Eye, Layers, ScrollText, FlaskConical,
  Maximize2, Minimize2, Sparkles, ChevronRight, Activity,
  X, Send, CheckCircle2, Flame, RefreshCw, AlertTriangle, HelpCircle, Trash2, Upload, ShoppingBag, Lock, ArrowLeft, Camera
} from 'lucide-react';

export default function BattleArena({
  gameState,
  setGameState,
  historyStack,
  setHistoryStack,
  tvMode,
  setTvMode,
  isFullscreen,
  onToggleFullscreen,
  isMuted,
  setIsMuted,
  onRematch,
  onOpenNewMatch,
  onOpenRules,
  onGoToMenu,
  onGoToMainHub,
  initialRoomCode = null
}) {
  // Modals state
  const [playDeckMode, setPlayDeckMode] = usePlayDeckMode();
  const [actionModalInitialPanel, setActionModalInitialPanel] = useState(null);
  const [fateModalInitialPanel, setFateModalInitialPanel] = useState(null);
  const [fateModalDoublesTriggered, setFateModalDoublesTriggered] = useState(false);
  const [fateModalDoublesCard, setFateModalDoublesCard] = useState(null);
  const [activePendingFateId, setActivePendingFateId] = useState(null);
  const handledPendingFateIdsRef = useRef(new Set());
  const [showCardActionModal, setShowCardActionModal] = useState(false);
  const [showCardZoneModal, setShowCardZoneModal] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [showFullHistoryModal, setShowFullHistoryModal] = useState(false);
  const [showInGameMenu, setShowInGameMenu] = useState(false);
  const [showRulesChatOverlay, setShowRulesChatOverlay] = useState(false);
  const [showLocalChat, setShowLocalChat] = useState(false);
  const [showTauntModal, setShowTauntModal] = useState(false);
  const [showCharacterCardModal, setShowCharacterCardModal] = useState(false);

  // NEW: Crystal Split Modal State
  const [showCrystalSplitModal, setShowCrystalSplitModal] = useState(false);
  const [crystalSplitData, setCrystalSplitData] = useState(null);

  // NEW: Action Card Modal States
  const [showReviveModal, setShowReviveModal] = useState(false);
  const [reviveModalData, setReviveModalData] = useState({ playerName: '', reviveHP: 50, maxHP: 100, playerId: null });

  const [showXChangeModal, setShowXChangeModal] = useState(false);
  const [xChangeModalData, setXChangeModalData] = useState({
    xChangeType: 'X1',
    attackerHand: [],
    defenderHand: [],
    defenderName: '',
    initiatorId: null
  });

  const [showTradeModal, setShowTradeModal] = useState(false);
  const [tradeModalData, setTradeModalData] = useState({
    playerName: '',
    allyName: '',
    playerHand: [],
    playerEnergyTokens: 0
  });

  // NEW: Level Requirement Modal State
  const [showLevelReqModal, setShowLevelReqModal] = useState(false);
  const [levelReqModalData, setLevelReqModalData] = useState({
    cardName: '',
    currentLevel: 1,
    requiredLevel: 2,
    nextSteps: []
  });

  // Burn Extinguish State (Official FIRE FLAME X1 & X2 rule)
  const [hasAttemptedExtinguishThisTurn, setHasAttemptedExtinguishThisTurn] = useState(false);
  const [isExtinguishRolling, setIsExtinguishRolling] = useState(false);
  const [extinguishDice, setExtinguishDice] = useState(null);
  const [extinguishResult, setExtinguishResult] = useState(null);

  // Ad System State (Game End Placeholder Ad)
  const [showEndGameAd, setShowEndGameAd] = useState(false);
  const hasTriggeredEndGameAdRef = useRef(false);

  useEffect(() => {
    if (gameState?.winner && !hasTriggeredEndGameAdRef.current) {
      hasTriggeredEndGameAdRef.current = true;
      const timer = setTimeout(() => {
        setShowEndGameAd(true);
      }, 1500);
      return () => clearTimeout(timer);
    } else if (!gameState?.winner) {
      hasTriggeredEndGameAdRef.current = false;
    }
  }, [gameState?.winner]);

  // Reset Burn Extinguish attempt on turn change
  useEffect(() => {
    setHasAttemptedExtinguishThisTurn(false);
    setExtinguishDice(null);
    setExtinguishResult(null);
    setIsExtinguishRolling(false);
  }, [gameState?.activePlayerIndex, gameState?.turnNumber]);

  // NEW: Secret Alliance Modals State
  const [showSecretAllianceInviteModal, setShowSecretAllianceInviteModal] = useState(false);
  const [showAllianceChatModal, setShowAllianceChatModal] = useState(false);
  const [pendingAllianceInvite, setPendingAllianceInvite] = useState(null); // { from, to, createdAt }
  const [activeAlliance, setActiveAlliance] = useState(null); // { player1, player2, type, terms, chat: [], confirmations: {} }
  const [allianceChatHistory, setAllianceChatHistory] = useState([]);
  const [selectedAllianceTerms, setSelectedAllianceTerms] = useState([]);
  const [allianceConfirmations, setAllianceConfirmations] = useState({ player1: false, player2: false });
  const [allianceSoulAllianceCardInstanceId, setAllianceSoulAllianceCardInstanceId] = useState(null);

  const [activeTauntBubble, setActiveTauntBubble] = useState(null);
  const [systemError, setSystemError] = useState(null);
  const [isStoreOpen, setIsStoreOpen] = useState(false);
  const [roomCode, setRoomCode] = useState(initialRoomCode); // Room code for persistence
  const [roomPersistenceError, setRoomPersistenceError] = useState(null);
  const lastCautionSyncAtRef = useRef(0);
  const skipNextRoomPushRef = useRef(false);
  const inviteTimeoutRef = useRef(null); // FIX #1: Track alliance invite timeout
  const [preselectedAllianceTargetId, setPreselectedAllianceTargetId] = useState(null); // FIX #4: Track target from SOUL ALLIANCE card
  const [localChatMessages, setLocalChatMessages] = useState([
    {
      id: 'init_1',
      senderId: 'player_1',
      senderName: 'Chynaman',
      characterId: 'chynaman',
      text: '⚔️ Duel commenced! First to 3 Stability Crystals wins!',
      time: '12:00 PM'
    }
  ]);
  const [activeDiceCombatData, setActiveDiceCombatData] = useState(null);
  const [activeKontrolData, setActiveKontrolData] = useState(null);
  const [activeBlitzData, setActiveBlitzData] = useState(null);
  const [activeRetreatData, setActiveRetreatData] = useState(null);
  const [isReserveModalOpen, setIsReserveModalOpen] = useState(false);
  const [isFateCardModalOpen, setIsFateCardModalOpen] = useState(false);
  const [fateModalPlayerId, setFateModalPlayerId] = useState(null);
  const [isReserveQRScannerOpen, setIsReserveQRScannerOpen] = useState(false);
  const [isCharCardsQRScannerOpen, setIsCharCardsQRScannerOpen] = useState(false);

  const [selectedEffectInfo, setSelectedEffectInfo] = useState(null);
  const [cardCategoryFilter, setCardCategoryFilter] = useState('ALL');
  const [floatingDamage, setFloatingDamage] = useState(null); // { targetId, text, type }
  const [turnAnnouncement, setTurnAnnouncement] = useState(null);
  const [isShaking, setIsShaking] = useState(false);

  // Mechanics of Exiles & The Empire Era States (Nov 21, 2026)
  const [reviveOfferData, setReviveOfferData] = useState(null);
  const [relationshipModalData, setRelationshipModalData] = useState(null);
  const [isMasterCommandOpen, setIsMasterCommandOpen] = useState(false);

  const players = gameState?.players || [];
  const activeIdx = gameState?.activePlayerIndex || 0;
  const activePlayer = players[activeIdx] || players[0] || { name: 'Player 1', characterId: 'chynaman', hp: 100, energyTokens: 5, crystals: 1, poisonCards: 0 };
  const isCautionPlayersTurn = Boolean(
    !activePlayer?.isCaptain &&
    (
      activePlayer?.isCautionMode ||
      activePlayer?.isRemote ||
      (gameState?.cautionPlayerIds || []).includes(String(activePlayer?.id))
    )
  );
  const fateCardsEnabled = gameState?.fateCardsEnabled !== false;

  const isPlayerRemoteCaution = (p) => Boolean(
    p && !p.isCaptain && (
      p.isCautionMode ||
      p.isRemote ||
      (gameState?.cautionPlayerIds || []).includes(String(p.id))
    )
  );

  // Open FateCardModal for local/Captain players whenever pendingFateCards arrives (local or remote Caution doubles)
  useEffect(() => {
    if (!fateCardsEnabled || isFateCardModalOpen) return;
    const pendingList = gameState?.pendingFateCards;
    if (!Array.isArray(pendingList) || pendingList.length === 0) return;
    const now = Date.now();
    const match = pendingList.find((entry) => {
      if (!entry || !entry.id || handledPendingFateIdsRef.current.has(entry.id)) return false;
      if (entry.createdAt && (now - entry.createdAt) > 600000) return false;
      const target = (gameState?.players || []).find(p => String(p.id) === String(entry.playerId));
      if (!target || isPlayerRemoteCaution(target)) return false;
      if (entry.cardInstanceId) {
        const stillInHand = (target.fateCardsHand || []).some(c => c.instanceId === entry.cardInstanceId);
        if (!stillInHand && playDeckMode !== 'physical') return false;
      }
      return true;
    });
    if (!match) return;
    const target = (gameState?.players || []).find(p => String(p.id) === String(match.playerId));
    if (!target) return;
    handledPendingFateIdsRef.current.add(match.id);
    const hand = target.fateCardsHand || [];
    const matchedCard = (match.cardInstanceId && hand.find(c => c.instanceId === match.cardInstanceId))
      || (match.cardNumber != null ? [...hand].reverse().find(c => c.cardNumber === match.cardNumber) : null)
      || hand[hand.length - 1]
      || null;
    console.log('[ScoreCalc][Fate Card] Opening FateCardModal for doubles roll:', target.name, match);
    setActivePendingFateId(match.id);
    setFateModalPlayerId(target.id);
    setFateModalDoublesCard(matchedCard);
    setFateModalDoublesTriggered(true);
    setFateModalInitialPanel(null);
    setIsFateCardModalOpen(true);
  }, [gameState?.pendingFateCards, gameState?.players, gameState?.cautionPlayerIds, fateCardsEnabled, isFateCardModalOpen, playDeckMode]);

  // Auto-close Captain action modals if turn transitions to a Caution Mode player
  useEffect(() => {
    if (isCautionPlayersTurn) {
      setShowCardActionModal(false);
      setShowCardZoneModal(false);
      setShowDiscardModal(false);
      setShowCharacterCardModal(false);
      setIsReserveModalOpen(false);
    }
  }, [isCautionPlayersTurn]);
  const isZombie = activePlayer?.isZombie;
  const activeChar = isZombie ? ZOMBIE_PROFILE : (CHARACTERS[activePlayer?.characterId] || CHARACTERS.chynaman);
  const turnNum = gameState?.turnNumber || 1;
  const roundNum = gameState?.roundNumber || 1;
  const turnDurationSec = gameState?.turnDuration || 60;
  const [turnSecondsLeft, setTurnSecondsLeft] = useState(turnDurationSec);
  const hasPausedTurnModal = Boolean(
    activeDiceCombatData ||
    gameState?.pendingCombat ||
    activeKontrolData ||
    activeBlitzData ||
    activeRetreatData ||
    showXChangeModal ||
    showReviveModal ||
    isReserveModalOpen ||
    isFateCardModalOpen
  );

  // Synchronized Turn Timer (pauses during active dice combat, modals, or match end)
  useEffect(() => {
    setTurnSecondsLeft(turnDurationSec);
  }, [activeIdx, turnNum, turnDurationSec]);

  useEffect(() => {
    if (!gameState || gameState.winner || hasPausedTurnModal) return;
    const interval = setInterval(() => {
      setTurnSecondsLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeIdx, turnNum, Boolean(gameState?.winner), hasPausedTurnModal]);

  // Auto-advance turn when timer reaches 0 on Captain/local turn
  useEffect(() => {
    if (turnSecondsLeft !== 0 || isCautionPlayersTurn || !gameState || gameState.winner || hasPausedTurnModal) return;
    setShowCardActionModal(false);
    setShowCardZoneModal(false);
    setShowDiscardModal(false);
    setIsReserveModalOpen(false);
    const nextState = advanceTurn(gameState);
    setGameState({
      ...nextState,
      turnStartedAt: Date.now()
    });
  }, [turnSecondsLeft, isCautionPlayersTurn, gameState, hasPausedTurnModal]);
  const matchLogs = gameState?.history || [];

  // Default target is the next available non-defeated player
  const nonDefeatedOpponents = players.filter((p, i) => i !== activeIdx && !p.isDefeated);
  const defaultTarget = nonDefeatedOpponents[0] || players[(activeIdx + 1) % Math.max(1, players.length)] || activePlayer;
  const targetChar = defaultTarget?.isZombie ? ZOMBIE_PROFILE : (CHARACTERS[defaultTarget?.characterId] || CHARACTERS.bee);

  const [lastSnapshotTime, setLastSnapshotTime] = useState(null);
  const [warnIdleCleanup, setWarnIdleCleanup] = useState(false);

  // EFFECT: Monitor for defeated players and show REVIVE modal (Nov 8 Notes: Pop up asking whether player wishes to quit or continue)
  useEffect(() => {
    if (!gameState?.players) return;

    // Check if any player has fallen (hp <= 0 or isDefeated), holds a REVIVE card, and hasn't yet handled revive
    const victim = gameState.players.find(p =>
      (p.hp <= 0 || p.isDefeated) &&
      !p.reviveHandled &&
      (p.actionCardsHand || []).some(c => (c?.name || c?.title || c?.id || '').toUpperCase().includes('REVIVE'))
    );

    if (victim && !showReviveModal) {
      if (gameState.winner) {
        setGameState(prev => ({ ...prev, winner: null }));
      }
      const char = CHARACTERS[victim.characterId] || CHARACTERS.chynaman;
      const baseOriginalHP = char.baseHP || victim.maxHp || 100;
      const reviveHP = Math.max(1, Math.floor(baseOriginalHP * 0.5));
      setReviveModalData({
        playerName: victim.name,
        reviveHP: reviveHP,
        maxHP: baseOriginalHP,
        playerId: victim.id
      });
      setShowReviveModal(true);
    }
  }, [gameState?.players, showReviveModal]);

  // EFFECT: Create game room on first load if not already created in GameSetup
  useEffect(() => {
    if (!roomCode && !initialRoomCode && gameState?.players && gameState.players.length > 0) {
      const initRoom = async () => {
        const result = await createGameRoom({
          ...gameState,
          status: 'active',
          isLocked: true,
          maxPlayers: Object.keys(CHARACTERS).length
        });
        if (result.roomCode) {
          setRoomCode(result.roomCode);
          // Show room code to players (optional: can display in UI)
          console.log('Game room created with code:', result.roomCode);
        } else if (result.error) {
          setRoomPersistenceError('Room creation failed: ' + result.error);
        }
      };
      initRoom();
    }
  }, []); // Only run once on mount

  // EFFECT: Register Score Calculator Captain logging so Score Calculator matches save to Match History & Console Logs
  useEffect(() => {
    if (!roomCode) return;
    const captain = players[0] || activePlayer;
    matchConsoleLogService.setMatchContext({
      roomCode,
      playerId: captain?.id || 'captain',
      playerName: captain?.name || 'Captain',
      role: 'CAPTAIN'
    });
    return () => {
      matchConsoleLogService.clearMatchContext();
    };
  }, [roomCode]);

  // EFFECT: Immediately persist game state to room (150ms debounce) for real-time Caution Mode & room sync
  useEffect(() => {
    if (!roomCode || !gameState) return;
    if (skipNextRoomPushRef.current) {
      skipNextRoomPushRef.current = false;
      return;
    }

    const debounceTimer = setTimeout(async () => {
      const activeTurnPlayer = gameState.players?.[gameState.activePlayerIndex || 0];
      const result = await updateGameRoom(roomCode, {
        ...gameState,
        turn: activeTurnPlayer?.id || gameState.turn,
        status: 'active',
        isLocked: true,
        lastCaptainSyncAt: Date.now()
      });
      if (result.error) {
        console.warn('Failed to persist game state:', result.error);
      }
    }, 150);

    return () => clearTimeout(debounceTimer);
  }, [roomCode, gameState]);

  // EFFECT: Two-way sync — listen for remote Caution Mode player turn updates
  useEffect(() => {
    if (!roomCode) return;

    const applyRemoteCautionState = (remoteState) => {
      if (!remoteState) return;
      setGameState((prev) => {
        const prevPlayers = prev?.players || [];
        const newCautionPlayers = Array.isArray(remoteState.players)
          ? remoteState.players.filter(rp => (
              rp && (rp.isCautionMode || rp.isRemote) && !prevPlayers.some(lp =>
                String(lp.id) === String(rp.id) ||
                ((lp.isCautionMode || lp.isRemote) && lp.name && rp.name && lp.name.trim().toLowerCase() === rp.name.trim().toLowerCase())
              )
            ))
          : [];
        const remoteHasNewCaution = newCautionPlayers.length > 0;

        // Never overwrite an active BattleArena match with a pre-game 'setup' snapshot
        if (remoteState.status === 'setup' && prev?.status === 'active') {
          if (!remoteHasNewCaution) return prev;
          const hydratedAdditions = newCautionPlayers.map(rp => {
            const cDef = CHARACTERS[rp.characterId] || CHARACTERS.chynaman;
            return {
              ...rp,
              hp: rp.hp ?? rp.startingHP ?? cDef.baseHP ?? 100,
              maxHP: rp.maxHP ?? cDef.maxHP ?? 200,
              energyTokens: rp.energyTokens ?? 5,
              crystals: rp.crystals ?? 1,
              shield: rp.shield ?? 0,
              maxShield: rp.maxShield ?? rp.shield ?? 0,
              level: rp.level ?? 1,
              poisonCards: rp.poisonCards ?? 0,
              burnCount: rp.burnCount ?? 0,
              actionCardsHand: Array.isArray(rp.actionCardsHand) && rp.actionCardsHand.length > 0 ? rp.actionCardsHand : drawRandomCards(10),
              isCautionMode: true,
              isRemote: true
            };
          });
          const nextCautionIds = Array.from(new Set([
            ...(prev.cautionPlayerIds || []).map(String),
            ...hydratedAdditions.map(p => String(p.id))
          ]));
          lastCautionSyncAtRef.current = Math.max(lastCautionSyncAtRef.current, remoteState.lastCautionSyncAt || Date.now());
          skipNextRoomPushRef.current = true;
          return {
            ...prev,
            players: [...prevPlayers, ...hydratedAdditions],
            cautionPlayerIds: nextCautionIds
          };
        }

        if (!remoteState.lastCautionSyncAt && !remoteHasNewCaution) return prev;
        if ((remoteState.lastCautionSyncAt || 0) > lastCautionSyncAtRef.current || remoteHasNewCaution) {
          lastCautionSyncAtRef.current = Math.max(lastCautionSyncAtRef.current, remoteState.lastCautionSyncAt || Date.now());
          skipNextRoomPushRef.current = true;
          return remoteState;
        }
        return prev;
      });
    };

    const unsub = subscribeToGameRoom(roomCode, applyRemoteCautionState);
    fetchGameRoom(roomCode).then(res => {
      if (res?.gameState) applyRemoteCautionState(res.gameState);
    }).catch(() => {});
    const poll = setInterval(async () => {
      try {
        const res = await fetchGameRoom(roomCode);
        if (res?.gameState) applyRemoteCautionState(res.gameState);
      } catch (e) {}
    }, 2000);

    return () => {
      unsub?.();
      clearInterval(poll);
    };
  }, [roomCode, setGameState]);

  useEffect(() => {
    if (!lastSnapshotTime || historyStack.length === 0) return;

    const interval = setInterval(() => {
      const idleTime = Date.now() - lastSnapshotTime;

      // Warn at 9 minutes (540000 ms)
      if (idleTime >= 540000 && !warnIdleCleanup) {
        setWarnIdleCleanup(true);
      }

      // Clear at 10 minutes (600000 ms)
      if (idleTime >= 600000) {
        setHistoryStack([]);
        setLastSnapshotTime(null);
        setWarnIdleCleanup(false);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [lastSnapshotTime, historyStack, warnIdleCleanup]);

  const pushStateSnapshot = () => {
    setHistoryStack(prev => [...prev, JSON.parse(JSON.stringify(gameState))]);
    setLastSnapshotTime(Date.now());
    setWarnIdleCleanup(false);
  };

  const handleUndo = () => {
    if (!historyStack.length) return;
    soundFX.playMenuHover();
    const previous = historyStack[historyStack.length - 1];
    setHistoryStack(historyStack.slice(0, -1));
    setGameState(previous);
    setLastSnapshotTime(null);
  };

  // Claim +1 ET at turn start
  const handleClaimTurnET = () => {
    if (activePlayer.claimedTurnET) {
      setSystemError('You have already claimed your +1 Energy Token for this turn!');
      return;
    }
    pushStateSnapshot();
    soundFX.playEnergy();

    const updatedPlayers = players.map((p, idx) => {
      if (idx === activeIdx) {
        return {
          ...p,
          energyTokens: (p.energyTokens || 0) + 1,
          claimedTurnET: true
        };
      }
      return p;
    });

    const newLog = {
      turn: turnNum,
      actor: activePlayer.name,
      action: 'Claimed +1 Energy Token (ET)',
      type: 'energy',
      amount: '+1 ET'
    };

    setGameState({
      ...gameState,
      players: updatedPlayers,
      history: [newLog, ...(gameState.history || [])]
    });
  };

  // REVIVE MODAL: Handle continue with revive (Nov 8 Notes: Discard REVIVE card, re-appear Action card, restore 50% HP)
  const handleReviveAccept = () => {
    if (!reviveModalData.playerId) return;

    pushStateSnapshot();
    const updatedPlayers = (gameState.players || []).map(p => {
      if (p.id === reviveModalData.playerId) {
        // Discard the REVIVE card only if present in digital hand, and replace it
        const prevHand = p.actionCardsHand || [];
        let newHand = prevHand.filter(c => !(c?.name || c?.title || c?.id || '').toUpperCase().includes('REVIVE'));
        if (newHand.length < prevHand.length) {
          newHand.push(...drawRandomCards(1));
        }

        return {
          ...p,
          isDefeated: false,
          hp: reviveModalData.reviveHP,
          poisonCards: 0,
          poisonCount: 0,
          burnCount: 0,
          sleepTurns: 0,
          isZombie: false,
          actionCardsHand: newHand,
          reviveHandled: true
        };
      }
      return p;
    });

    setGameState({
      ...gameState,
      players: updatedPlayers,
      winner: null,
      phase: 'playing',
      lastActionLog: `✨ ${reviveModalData.playerName} used REVIVE! Restored to ${reviveModalData.reviveHP} HP (50%). REVIVE was discarded and a replacement Action card re-appeared!`
    });
    setShowReviveModal(false);
    if (soundFX && soundFX.playHeal) soundFX.playHeal();

    const log = `${reviveModalData.playerName} used REVIVE and re-entered the game!`;
    setLocalChatMessages(prev => [...prev, {
      id: `revive_${Date.now()}`,
      senderId: 'system',
      senderName: 'System',
      text: `✨ ${log}`,
      time: new Date().toLocaleTimeString()
    }]);
  };

  // REVIVE MODAL: Handle quit / reject revive
  const handleReviveReject = () => {
    if (!reviveModalData.playerId) {
      setShowReviveModal(false);
      return;
    }
    pushStateSnapshot();
    const updatedPlayers = (gameState.players || []).map(p => {
      if (p.id === reviveModalData.playerId) {
        return {
          ...p,
          isDefeated: true,
          hp: 0,
          reviveHandled: true
        };
      }
      return p;
    });

    const remainingLiving = updatedPlayers.filter(p => !p.isDefeated && (p.hp || 0) > 0);
    const gameOverWinner = remainingLiving.length === 1 ? remainingLiving[0] : null;

    setGameState({
      ...gameState,
      players: updatedPlayers,
      winner: gameOverWinner || gameState.winner,
      phase: gameOverWinner ? 'game_over' : gameState.phase,
      lastActionLog: `💀 ${reviveModalData.playerName} chose to quit and was eliminated!`
    });
    setShowReviveModal(false);
    setLocalChatMessages(prev => [...prev, {
      id: `revive_reject_${Date.now()}`,
      senderId: 'system',
      senderName: 'System',
      text: `💔 ${reviveModalData.playerName} declined REVIVE and was eliminated.`,
      time: new Date().toLocaleTimeString()
    }]);
  };

  // X-CHANGE MODAL: Handle card exchange
  const handleXChangeConfirm = (exchangeData) => {
    if (!exchangeData.attackerCard || !exchangeData.defenderCard) return;

    const currentPlayers = gameState.players || [];
    const attacker = currentPlayers.find(p => p.id === xChangeModalData.initiatorId) || currentPlayers[activeIdx];
    const defender = (xChangeModalData.defenderId && currentPlayers.find(p => p.id === xChangeModalData.defenderId))
      || currentPlayers.find(p => p.id !== attacker.id && (p.actionCardsHand?.length > 0));

    if (attacker && defender) {
      const playedId = xChangeModalData.playedInstanceId;
      const isSameCard = (a, b) => (a?.instanceId && b?.instanceId) ? a.instanceId === b.instanceId : a === b;
      const updatedPlayers = currentPlayers.map(p => {
        if (p.id === attacker.id) {
          const prevHand = p.actionCardsHand || [];
          const removedPlayedCard = Boolean(playedId && prevHand.some(c => c.instanceId === playedId));
          let newHand = prevHand.filter(c => !isSameCard(c, exchangeData.attackerCard) && (!playedId || c.instanceId !== playedId));
          if (removedPlayedCard) newHand.push(...drawRandomCards(1));
          newHand.push(exchangeData.defenderCard);
          return { ...p, actionCardsHand: newHand, turnActionCompleted: true };
        }
        if (p.id === defender.id) {
          const newHand = (p.actionCardsHand || []).filter(c => !isSameCard(c, exchangeData.defenderCard));
          newHand.push(exchangeData.attackerCard);
          return { ...p, actionCardsHand: newHand };
        }
        return p;
      });

      const xChangeLog = {
        turn: gameState.turnNumber || 1,
        actor: attacker.name,
        action: `Used X-CHANGE FULL with ${defender.name}: traded "${exchangeData.attackerCard.name}" for "${exchangeData.defenderCard.name}"`,
        type: 'xchange',
        amount: '🔄'
      };
      const nextState = advanceTurn({
        ...gameState,
        players: updatedPlayers,
        history: [xChangeLog, ...(gameState.history || [])]
      });
      setGameState({ ...nextState, turnStartedAt: Date.now() });

      setLocalChatMessages(prev => [...prev, {
        id: `xchange_${Date.now()}`,
        senderId: 'system',
        senderName: 'System',
        text: `🔄 X-CHANGE: ${attacker.name} traded "${exchangeData.attackerCard.name}" for "${exchangeData.defenderCard.name}"`,
        time: new Date().toLocaleTimeString()
      }]);
    }

    setShowXChangeModal(false);
  };

  // X-CHANGE MODAL: Handle cancel
  const handleXChangeCancel = () => {
    setShowXChangeModal(false);
  };

  // SOUL ALLIANCE TRADE: Handle trade confirmation
  const handleTradeConfirm = (tradeData) => {
    const traderPlayerId = Object.keys(gameState.characterStates).find(id =>
      gameState.characterStates[id].name === tradeModalData.playerName
    );
    const allyPlayerId = Object.keys(gameState.characterStates).find(id =>
      gameState.characterStates[id].name === tradeModalData.allyName
    );

    if (!traderPlayerId || !allyPlayerId) return;

    const traderState = gameState.characterStates[traderPlayerId];
    const allyState = gameState.characterStates[allyPlayerId];

    const result = tradeWithAlly(traderState, allyState, tradeData);

    if (result.success) {
      const updatedStates = { ...gameState.characterStates };
      updatedStates[traderPlayerId] = result.updatedTrader;
      updatedStates[allyPlayerId] = result.updatedRecipient;

      setGameState({ ...gameState, characterStates: updatedStates });

      setLocalChatMessages(prev => [...prev, {
        id: `trade_${Date.now()}`,
        senderId: 'system',
        senderName: 'System',
        text: `🤝 ${result.log}`,
        time: new Date().toLocaleTimeString()
      }]);
    }

    setShowTradeModal(false);
  };

  // SOUL ALLIANCE TRADE: Handle cancel
  const handleTradeCancel = () => {
    setShowTradeModal(false);
  };

  // ===== SECRET ALLIANCE HANDLERS =====

  // Open secret alliance invite modal
  const handleOpenSecretAllianceInvite = (cardInstanceId, targetPlayerId) => {
    setAllianceSoulAllianceCardInstanceId(cardInstanceId);
    setPreselectedAllianceTargetId(targetPlayerId || null); // FIX #4: Store target if provided
    setShowSecretAllianceInviteModal(true);
  };

  // Send secret alliance invite
  const handleSendAllianceInvite = (inviteData) => {
    soundFX.playMenuSelect();

    // Create pending invite that only recipient can see
    setPendingAllianceInvite({
      fromPlayerId: inviteData.fromPlayerId,
      fromPlayerName: inviteData.fromPlayerName,
      toPlayerId: inviteData.toPlayerId,
      toPlayerName: inviteData.toPlayerName,
      createdAt: Date.now(),
      expiresAt: Date.now() + (30 * 1000) // 30 second timeout
    });

    // Hide the invite modal
    setShowSecretAllianceInviteModal(false);

    // FIX #1: Auto-decline after 30 seconds if no response (cleared on accept)
    inviteTimeoutRef.current = setTimeout(() => {
      setPendingAllianceInvite(null);
    }, 30000);
  };

  // Recipient accepts the alliance invite
  const handleAcceptAllianceInvite = () => {
    if (!pendingAllianceInvite) return;

    soundFX.playMenuSelect();

    // FIX #1: Clear the timeout so it doesn't fire after acceptance
    if (inviteTimeoutRef.current) {
      clearTimeout(inviteTimeoutRef.current);
      inviteTimeoutRef.current = null;
    }

    // Initialize alliance with both players
    setActiveAlliance({
      player1Id: pendingAllianceInvite.fromPlayerId,
      player1Name: pendingAllianceInvite.fromPlayerName,
      player2Id: pendingAllianceInvite.toPlayerId,
      player2Name: pendingAllianceInvite.toPlayerName,
      type: null, // Will be set when terms are confirmed
      terms: [],
      customTerms: '',
      chat: [],
      confirmations: { [pendingAllianceInvite.fromPlayerId]: false, [pendingAllianceInvite.toPlayerId]: false },
      createdTurn: turnNum,
      expiresAtTurn: turnNum + 1
    });

    // Open alliance chat modal
    setShowAllianceChatModal(true);
    setAllianceChatHistory([]);
    setSelectedAllianceTerms([]);
    setAllianceConfirmations({ player1: false, player2: false });

    // Clear pending invite
    setPendingAllianceInvite(null);
  };

  // Recipient declines the alliance invite
  const handleDeclineAllianceInvite = () => {
    soundFX.playCard();
    setPendingAllianceInvite(null);
  };

  // Send message in alliance chat
  const handleSendAllianceChatMessage = (text) => {
    if (!activeAlliance || !text.trim()) return;

    const newMessage = {
      senderId: activePlayer.id,
      senderName: activePlayer.name,
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setAllianceChatHistory(prev => [...prev, newMessage]);
  };

  // Toggle alliance term selection
  const handleSelectAllianceTerm = (termType) => {
    setSelectedAllianceTerms(prev => {
      if (prev.includes(termType)) {
        return prev.filter(t => t !== termType);
      } else {
        return [...prev, termType];
      }
    });
  };

  // Remove a selected term
  const handleRemoveAllianceTerm = (termType) => {
    setSelectedAllianceTerms(prev => prev.filter(t => t !== termType));
  };

  // Confirm alliance agreement
  const handleConfirmAllianceAgreement = () => {
    if (!activeAlliance || selectedAllianceTerms.length === 0) return;

    soundFX.playMenuSelect();

    // Toggle confirmation for current player
    const playerKey = activePlayer.id === activeAlliance.player1Id ? 'player1' : 'player2';
    const newConfirmations = { ...allianceConfirmations };
    newConfirmations[playerKey] = !newConfirmations[playerKey];
    setAllianceConfirmations(newConfirmations);

    // If both players confirmed, establish the alliance
    if (newConfirmations.player1 && newConfirmations.player2) {
      // Determine alliance type from selected terms
      let allianceType = 'MIXED';
      if (selectedAllianceTerms.length === 1) {
        allianceType = selectedAllianceTerms[0];
      }

      // Update game state with established alliance
      const establishedAlliance = {
        ...activeAlliance,
        type: allianceType,
        terms: selectedAllianceTerms,
        status: 'active'
      };

      // Register in gameState.alliances (for future reference)
      const updatedGameState = { ...gameState };
      if (!updatedGameState.alliances) {
        updatedGameState.alliances = [];
      }
      updatedGameState.alliances.push(establishedAlliance);

      // Mark both players as allied
      const player1Idx = players.findIndex(p => p.id === establishedAlliance.player1Id);
      const player2Idx = players.findIndex(p => p.id === establishedAlliance.player2Id);

      if (player1Idx >= 0) {
        updatedGameState.players[player1Idx].allianceId = establishedAlliance.id || `alliance_${Date.now()}`;
        updatedGameState.players[player1Idx].alliedWith = establishedAlliance.player2Id;
      }
      if (player2Idx >= 0) {
        updatedGameState.players[player2Idx].allianceId = establishedAlliance.id || `alliance_${Date.now()}`;
        updatedGameState.players[player2Idx].alliedWith = establishedAlliance.player1Id;
      }

      setGameState(updatedGameState);

      // Add system message to game chat
      setLocalChatMessages(prev => [...prev, {
        id: `alliance_${Date.now()}`,
        senderId: 'system',
        senderName: 'System',
        text: `🤝 ${establishedAlliance.player1Name} and ${establishedAlliance.player2Name} have formed a secret alliance!`,
        time: new Date().toLocaleTimeString()
      }]);

      // Close the alliance chat after a brief delay
      setTimeout(() => {
        setShowAllianceChatModal(false);
        setActiveAlliance(null);
      }, 1500);
    }
  };

  // Cancel alliance formation
  const handleCancelAllianceFormation = () => {
    setPendingAllianceInvite(null);
    setShowSecretAllianceInviteModal(false);
    setShowAllianceChatModal(false);
    setActiveAlliance(null);
    setAllianceChatHistory([]);
    setSelectedAllianceTerms([]);
    setAllianceConfirmations({ player1: false, player2: false });
  };

  // LEVEL REQUIREMENT: Show modal when card requires higher level
  const showLevelRequirementError = (cardName, currentLevel, requiredLevel, steps) => {
    setLevelReqModalData({
      cardName,
      currentLevel,
      requiredLevel,
      nextSteps: steps
    });
    setShowLevelReqModal(true);
  };

  // Initiate Combat Clash -> Opens DiceRollerModal
  const handleInitiateCombat = ({ attacker, defender, actionCard, characterMove, amplifyBonus = 0, playerCount = 2, isBackStab = false }) => {
    if (isCautionPlayersTurn) return;
    setShowCardActionModal(false);
    setShowCardZoneModal(false);

    // FIX #3: Secondary BACK STAB gate (defense-in-depth)
    if (isBackStab && players.length <= 2) {
      setSystemError('BACK STAB only available in 3+ player matches.');
      return;
    }

    // Verify ET cost
    const totalET = (actionCard?.costET || 0) + (characterMove?.costET || 0);
    if (attacker.energyTokens < totalET) {
      setSystemError(`Insufficient Energy Tokens! Need ${totalET} ET, but you have ${attacker.energyTokens} ET.`);
      return;
    }

    // Character Card Moves Gate: Attack X1 and Attack X2 require character moves
    const isAttackAction = (actionCard?.name || '').toUpperCase().includes('ATTACK X1') ||
                           (actionCard?.name || '').toUpperCase().includes('ATTACK X2') ||
                           actionCard?.id === 'atk_x1' ||
                           actionCard?.id === 'atk_x2';
    if (isAttackAction && (attacker.characterCardMoves || []).length === 0) {
      setSystemError('⚠️ No Character Move Cards remaining! Please scan your physical Character Card QR Code or purchase digital cards to replenish moves.');
      return;
    }

    const isRemoteDefender = Boolean(
      roomCode && defender && (
        defender.isCautionMode ||
        defender.isRemote ||
        (gameState?.cautionPlayerIds || []).includes(String(defender.id))
      )
    );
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
      playerCount: players.length,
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
    if (isRemoteDefender) {
      setGameState(prev => (prev ? { ...prev, pendingCombat: combatPayload } : prev));
    }
  };

  // Complete Combat Clash resolution from DiceRollerModal
  const handleCompleteCombatResolution = ({ combatData, result }) => {
    pushStateSnapshot();
    setActiveDiceCombatData(null);

    const { attacker, defender, actionCard, characterMove, totalET } = combatData;
    const damage = result.damageDealt;
    const isTargetZombie = defender.isZombie;

    let targetPoisonChange = 0;
    let targetBurnChange = result.isMiss ? 0 : (result.burnStacks || 0);
    let stolenET = 0;
    let stolenHP = 0;

    if (result.isDrain && !result.isMiss) {
      stolenET = defender.energyTokens || 0;
    } else if (result.isVampire && !result.isMiss) {
      stolenET = Math.min(1, defender.energyTokens || 0);
      stolenHP = Math.min(10, defender.hp);
    }

    if (result.zombiePoisonCured && isTargetZombie) {
      targetPoisonChange = -1; // Fire/Lightning burns off 1 poison card from zombie
    } else if (result.poisonStacks > 0) {
      targetPoisonChange = result.poisonStacks;
    } else if (result.appliesPoison) {
      targetPoisonChange = 1; // Venom strike applies +1 poison card
    }

    // Trigger visual feedback
    const targetAttackerId = attacker?.id != null ? String(attacker.id) : (activePlayer?.id != null ? String(activePlayer.id) : null);
    const targetDefenderId = defender?.id != null ? String(defender.id) : (defaultTarget?.id != null ? String(defaultTarget.id) : null);

    if (damage > 0) {
      const damageText = result.weaknessTriggered ? `🎯 WEAKNESS! -${damage} HP` : `-${damage} HP`;
      setFloatingDamage({ targetId: targetDefenderId, text: damageText, type: 'damage' });
      setIsShaking(true);
      setTimeout(() => {
        setFloatingDamage(null);
        setIsShaking(false);
      }, 1400);
    } else if (result.isMiss) {
      setFloatingDamage({ targetId: targetDefenderId, text: '🛡️ DEFLECTED (0 HP)', type: 'miss' });
      setTimeout(() => {
        setFloatingDamage(null);
      }, 1400);
    }

    if (result.extraTurnsGranted > 0) {
      setTurnAnnouncement({
        turn: turnNum,
        player: attacker.name,
        isExtraTurn: true,
        reason: `⚡ Lightning strike! ${attacker.name} awarded ${result.extraTurnsGranted === 1 ? '1 extra turn' : '2 extra turns'}!`
      });
      setTimeout(() => setTurnAnnouncement(null), 2500);
    }

    // Pre-draw Fate Cards for doubles (when Fate Cards are enabled for this match)
    const drawnAtkFate = (fateCardsEnabled && result?.atkDoubles) ? generateFateDeck()[0] : null;
    const drawnDefFate = (fateCardsEnabled && result?.defDoubles) ? generateFateDeck()[0] : null;
    let resolvedAtkPlayerId = attacker?.id ?? null;
    let resolvedDefPlayerId = defender?.id ?? null;

    // Update player stats
    const updatedPlayers = players.map((p, idx) => {
      const pIdStr = p.id != null ? String(p.id) : `player_${idx + 1}`;
      const isAttackerMatch = targetAttackerId
        ? (pIdStr === targetAttackerId || String(p.id) === String(attacker?.id) || (p.characterId && p.characterId === attacker?.characterId && idx === activeIdx) || idx === activeIdx)
        : (idx === activeIdx);
      const isDefenderMatch = !isAttackerMatch && (
        (targetDefenderId && (pIdStr === targetDefenderId || String(p.id) === String(defender?.id) || (p.characterId && p.characterId === defender?.characterId) || (p.name && p.name === defender?.name))) ||
        (players.length === 2) ||
        (!targetDefenderId && idx !== activeIdx)
      );

      if (isAttackerMatch) {
        let newHand = p.actionCardsHand ? [...p.actionCardsHand] : [];
        if (actionCard?.instanceId) {
          const prevLen = newHand.length;
          newHand = newHand.filter(c => c.instanceId !== actionCard.instanceId);
          if (newHand.length < prevLen) {
            newHand.push(...drawRandomCards(1));
          }
        } else if (actionCard?.id || actionCard?.name) {
          const cardIdx = newHand.findIndex(c => (c.instanceId && c.instanceId === actionCard.instanceId) || (c.id && c.id === actionCard.id) || (c.name && c.name === actionCard.name));
          if (cardIdx !== -1) {
            newHand.splice(cardIdx, 1);
            newHand.push(...drawRandomCards(1));
          }
        }

        let extraTurns = p.extraTurns || 0;
        const isAttackX1 = (actionCard?.name || '').toUpperCase().includes('ATTACK X1') || actionCard?.id === 'atk_x1';
        const isAttackX2 = (actionCard?.name || '').toUpperCase().includes('ATTACK X2') || actionCard?.id === 'atk_x2';
        if (isAttackX1) {
          // Attack X1 strictly allows ONLY one turn regardless of whether the attack is successful or not
          extraTurns = 0;
        } else if (isAttackX2) {
          // Attack X2 only allows the player to have two turns regardless if the attack is successful or not.
          // However, if the player uses their Retreat Card, they will not receive two attacks. The whole Attack X2 is forfeited and the turn goes to the next player.
          if (p.retreatedThisTurn) {
            extraTurns = 0;
          } else if (p.extraTurns > 0) {
            extraTurns = 0; // Already on second attack turn, ends after 2 turns
          } else {
            extraTurns = 1; // Exactly two turns allowed regardless if successful or not
          }
        } else if (result.extraTurnsGranted > 0) {
          extraTurns += result.extraTurnsGranted;
        }

        // Consume 1 Character Card Move only if attack actually used a character move (not standalone Fire Flame / Lightning / Poison / Back Stab)
        let updatedCharMoves = p.characterCardMoves ? [...p.characterCardMoves] : [];
        if (characterMove && updatedCharMoves.length > 0) {
          const moveIdx = updatedCharMoves.findIndex(m => m.id === characterMove?.id || m.name === characterMove?.name);
          if (moveIdx !== -1) {
            updatedCharMoves.splice(moveIdx, 1);
          } else {
            updatedCharMoves.shift();
          }
        }

        let attackerHP = Math.min(p.maxHp || 100, p.hp + stolenHP + (result.isMiss ? 0 : (result.healsAttacker || 0)));
        let attackerAllianceId = p.allianceId;
        let attackerAlliedWith = p.alliedWith;

        // If player breaks alliance/servitude with defender without having a BACK STAB or ABANDON card, suffer -40 HP
        let attackerRelType = p.relationshipType;
        let attackerPartnerId = p.relationshipPartnerId;
        let attackerRole = p.relationshipRole;
        if ((p.alliedWith && p.alliedWith === defender.id) || (p.relationshipPartnerId && p.relationshipPartnerId === defender.id)) {
          const hasBackStab = (actionCard?.name || '').toUpperCase().includes('BACK STAB') || (actionCard?.id === 'backstab');
          const hasProperCard = hasBackStab || (p.actionCardsHand || []).some(c => (c.name || c.id || '').toUpperCase().includes('ABANDON') || (c.name || c.id || '').toUpperCase().includes('BACK STAB'));
          attackerAllianceId = null;
          attackerAlliedWith = null;
          attackerRelType = 'INDEPENDENT';
          attackerPartnerId = null;
          attackerRole = null;
          if (!hasProperCard) {
            attackerHP = Math.max(0, attackerHP - 40);
          }
        }

        resolvedAtkPlayerId = p.id;
        return {
          ...p,
          hp: attackerHP,
          isDefeated: attackerHP === 0 ? true : p.isDefeated,
          allianceId: attackerAllianceId,
          alliedWith: attackerAlliedWith,
          relationshipType: attackerRelType,
          relationshipPartnerId: attackerPartnerId,
          relationshipRole: attackerRole,
          energyTokens: Math.max(0, (p.energyTokens || 0) - (totalET || 0)) + stolenET,
          extraTurns,
          characterCardMoves: updatedCharMoves,
          fateCardsHand: drawnAtkFate ? [...(p.fateCardsHand || []), drawnAtkFate] : (p.fateCardsHand || []),
          turnActionCompleted: true,
          actionCardsHand: newHand,
          stats: {
            ...p.stats,
            damageDealt: (p.stats?.damageDealt || 0) + damage,
            cardsPlayed: (p.stats?.cardsPlayed || 0) + 1,
            zombiesInfected: (p.stats?.zombiesInfected || 0) + (result.appliesPoison ? 1 : 0)
          }
        };
      }
      if (isDefenderMatch) {
        const nextRawHP = Math.max(0, p.hp - damage);
        let nextPoison = Math.max(0, (p.poisonCards || 0) + targetPoisonChange);
        let nextBurn = targetBurnChange > 0 ? Math.max(p.burnCount || 0, targetBurnChange) : (p.burnCount || 0);
        const hasSleep = result.sleepTurns > 0;
        const newSleepTurns = hasSleep ? result.sleepTurns : (p.sleepTurns || 0);

        let defAllianceId = p.allianceId;
        let defAlliedWith = p.alliedWith;
        let defRelType = p.relationshipType;
        let defPartnerId = p.relationshipPartnerId;
        let defRole = p.relationshipRole;
        if ((p.alliedWith && p.alliedWith === attacker.id) || (p.relationshipPartnerId && p.relationshipPartnerId === attacker.id)) {
          defAllianceId = null;
          defAlliedWith = null;
          defRelType = 'INDEPENDENT';
          defPartnerId = null;
          defRole = null;
        }

        resolvedDefPlayerId = p.id;
        let nextPlayerObj = {
          ...p,
          hp: Math.max(0, nextRawHP - stolenHP),
          allianceId: defAllianceId,
          alliedWith: defAlliedWith,
          relationshipType: defRelType,
          relationshipPartnerId: defPartnerId,
          relationshipRole: defRole,
          energyTokens: Math.max(0, (p.energyTokens || 0) - stolenET),
          shield: result.newShield,
          ...(result.newShield <= 0 ? {
            maxShield: 0,
            hasBasicShield: false,
            hasAdvanceShield: false,
            hasFireShield: false,
            immuneFire: false,
          } : {}),
          ...(p.sacredProtection && !result.isTie ? { sacredProtection: false } : {}),
          poisonCards: nextPoison,
          poisonCount: nextPoison,
          justPoisoned: targetPoisonChange > 0 ? true : p.justPoisoned,
          burnCount: nextBurn,
          fateCardsHand: drawnDefFate ? [...(p.fateCardsHand || []), drawnDefFate] : (p.fateCardsHand || []),
          allianceId: defAllianceId,
          alliedWith: defAlliedWith,
          isStunned: hasSleep ? false : (result.appliesStun ? true : p.isStunned),
          sleepTurns: result.isFrozen ? 0 : newSleepTurns,
          isFrozen: result.isFrozen ? true : (hasSleep ? false : p.isFrozen),
          freezeTurns: result.isFrozen ? (result.sleepTurns || 1) : (hasSleep ? 0 : (p.freezeTurns || 0)),
          revealCards: result.revealCards ? true : p.revealCards,
          stats: {
            ...p.stats,
            damageTaken: (p.stats?.damageTaken || 0) + damage
          }
        };

        // Check Zombie lifecycle (5 poison trigger or revival at 0 HP)
        return checkZombieStatus(nextPlayerObj);
      }
      return p;
    });

    // Check defeated and stability crystal steal
    let crystalWinner = null;
    let didTransferCrystal = false;

    const defenderDefeated = updatedPlayers.find((p, idx) => {
      const pIdStr = p.id != null ? String(p.id) : `player_${idx + 1}`;
      const isDef = (targetDefenderId && (pIdStr === targetDefenderId || String(p.id) === String(defender?.id) || (p.characterId && p.characterId === defender?.characterId) || (p.name && p.name === defender?.name))) || (updatedPlayers.length === 2 && idx !== activeIdx) || (!targetDefenderId && idx !== activeIdx);
      return isDef && p.hp === 0 && !p.isZombie;
    });

    // Check if we should show crystal split modal
    // Show modal when: 2+ players in game AND opponent defeated AND crystal available
    const otherPlayers = updatedPlayers.filter((p, idx) => {
      const pIdStr = p.id != null ? String(p.id) : `player_${idx + 1}`;
      return (targetAttackerId ? pIdStr !== targetAttackerId : idx !== activeIdx) && !p.isDefeated;
    });
    const defenderStillDefeated = updatedPlayers.find((p, idx) => {
      const pIdStr = p.id != null ? String(p.id) : `player_${idx + 1}`;
      const isDef = (targetDefenderId && (pIdStr === targetDefenderId || String(p.id) === String(defender?.id) || (p.characterId && p.characterId === defender?.characterId) || (p.name && p.name === defender?.name))) || (updatedPlayers.length === 2 && idx !== activeIdx) || (!targetDefenderId && idx !== activeIdx);
      return isDef && p.hp === 0;
    });
    const defenderDefeatedHoldsRevive = defenderDefeated && (defenderDefeated.actionCardsHand || []).some(c =>
      (c?.name || c?.title || c?.id || '').toUpperCase().includes('REVIVE')
    ) && !defenderDefeated.reviveHandled;

    const shouldShowCrystalSplitModal =
      defenderDefeated &&
      !defenderDefeatedHoldsRevive &&
      defender.crystals > 0 &&
      otherPlayers.length > 0;

    // FIX #2: Validate defender is still defeated before showing crystal split modal
    if (shouldShowCrystalSplitModal && updatedPlayers.length >= 3 && defenderStillDefeated) {
      // Store combat data and show modal - defer crystal transfer
      setCrystalSplitData({
        attacker,
        defender,
        updatedPlayers,
        combatLog: {
          characterMove,
          damage
        }
      });
      setShowCrystalSplitModal(true);
      return;
    }

    // Normal crystal transfer (Spoils of War if defender stabilized world with 3 crystals)
    const finalPlayers = updatedPlayers.map((p, idx) => {
      if (defenderDefeated) {
        const isSovereignDefeat = (defender.crystals >= 3 || defender.isSovereign);
        const spoils = isSovereignDefeat ? (defender.crystals || 3) : 1;
        const pIdStr = p.id != null ? String(p.id) : `player_${idx + 1}`;
        const isDef = (targetDefenderId && (pIdStr === targetDefenderId || String(p.id) === String(defender?.id) || (p.characterId && p.characterId === defender?.characterId) || (p.name && p.name === defender?.name))) || (updatedPlayers.length === 2 && idx !== activeIdx) || (!targetDefenderId && idx !== activeIdx);
        const isAtk = (targetAttackerId && (pIdStr === targetAttackerId || String(p.id) === String(attacker?.id))) || idx === activeIdx;

        if (isDef) {
          return {
            ...p,
            hp: 0,
            isDefeated: true,
            crystals: Math.max(0, p.crystals - spoils),
            isSovereign: false,
            isExile: true,
            canBeRevivedAsExile: true,
            reviveHandled: false
          };
        }
        if (isAtk) {
          const newCrystals = p.crystals + spoils;
          didTransferCrystal = true;
          if (newCrystals >= 3) {
            crystalWinner = p;
          }
          return {
            ...p,
            crystals: newCrystals,
            isSovereign: newCrystals >= 3
          };
        }
      }
      return p;
    });

    const anyDefeatedHoldsRevive = finalPlayers.some(p =>
      (p.hp <= 0 || p.isDefeated) &&
      !p.reviveHandled &&
      (p.actionCardsHand || []).some(c => (c?.name || c?.title || c?.id || '').toUpperCase().includes('REVIVE'))
    );

    if (crystalWinner && !anyDefeatedHoldsRevive) {
      setGameState({
        ...gameState,
        players: finalPlayers,
        pendingCombat: null,
        phase: 'game_over',
        winner: crystalWinner
      });
      soundFX.playVictory(); // Assuming victory sound exists, or just use general sound
      return;
    }

    const newLogs = [];
    const isZombieAttacker = attacker.isZombie || (attacker.poisonCards >= 5) || (attacker.poisonCount >= 5);
    newLogs.push({
      turn: turnNum,
      actor: attacker.name,
      action: isZombieAttacker ? `Used Zombie Venom Strike on ${defender.name}` : `Used ${characterMove?.name || actionCard?.name || 'Attack'} on ${defender.name}`,
      type: 'attack',
      amount: `-${damage} HP`
    });

    // Log healing if the move heals the attacker
    if (result.healsAttacker > 0) {
      newLogs.push({
        turn: turnNum,
        actor: attacker.name,
        action: `${characterMove?.name} healed ${attacker.name}!`,
        type: 'heal',
        amount: `+${result.healsAttacker} HP`
      });
    }

    // Log stun / sleep / freeze if applied
    if (result.sleepTurns > 0 || result.appliesStun || result.isFrozen) {
      const moveNameUpper = (characterMove?.name || '').toUpperCase().trim();
      const cardNameUpper = (actionCard?.name || '').toUpperCase().trim();
      const isKatPurr = moveNameUpper.includes('SHADOW PURR') || moveNameUpper === 'SP';
      const isBeeStun = moveNameUpper.includes('PARARAZZI') || moveNameUpper.includes('PAPARAZZI') || moveNameUpper.includes('PAP STUN') || moveNameUpper === 'PAPS';
      const isFreezeCard = result.isFrozen || cardNameUpper.includes('FREEZE');

      const actionDesc = (isFreezeCard || isBeeStun)
        ? (isBeeStun
            ? `📸 PAPARAZZI STUN: Successful attack! ${defender.name}: You are frozen (loses 1 turn)!`
            : `❄️ ${cardNameUpper || 'FREEZE'}: Successful attack! ${defender.name}: You are frozen (loses ${result.sleepTurns || 1} turn(s))!`)
        : isKatPurr
        ? `😻 SHADOW PURR: Successful attack! ${defender.name}: You are Asleep (suffers Sleep X1, loses 1 turn)!`
        : `💤 ${cardNameUpper || 'SLEEPY'}: Successful attack! ${defender.name}: You are Asleep (loses ${result.sleepTurns || 1} turn(s))!`;

      newLogs.push({
        turn: turnNum,
        actor: attacker.name,
        action: actionDesc,
        type: (isFreezeCard || isBeeStun) ? 'freeze' : 'stun',
        amount: `Loses ${result.sleepTurns || 1} turn(s)`
      });
    }

    // Log Vision X1 (Lasso of Truth) if applied
    if (result.revealCards) {
      newLogs.push({
        turn: turnNum,
        actor: attacker.name,
        action: `👁️ VISION X1: Lasso of Truth was successful! ${defender.name} must reveal their Action Cards!`,
        type: 'reveal',
        amount: 'Cards Revealed'
      });
    }

    // Log extra turns granted (Lightning X1/X2, Time Machine)
    if (result.extraTurnsGranted > 0) {
      newLogs.push({
        turn: turnNum,
        actor: attacker.name,
        action: `⚡ Lightning strike successful! ${defender.name} took -${damage} HP and ${attacker.name} receives ${result.extraTurnsGranted === 1 ? 'another turn' : '2 extra turns'}!`,
        type: 'extra_turn',
        amount: `+${result.extraTurnsGranted} Turn(s)`
      });
    } else if (result.isMiss && (actionCard?.name?.includes('LIGHTNING') || characterMove?.element === 'Lightning')) {
      newLogs.push({
        turn: turnNum,
        actor: attacker.name,
        action: `⚡ Lightning attack was not successful. Nothing happens and game continues (no extra turn awarded).`,
        type: 'attack',
        amount: '0 HP'
      });
    }

    // Log Fire Flame burn applied or failed
    if (targetBurnChange > 0 && !result.isMiss) {
      newLogs.push({
        turn: turnNum,
        actor: attacker.name,
        action: `🔥 Applied Fire Flame Burn to ${defender.name}! (-${targetBurnChange * 10} HP each turn until doubles are rolled)`,
        type: 'burn',
        amount: `-${targetBurnChange * 10} HP/turn`
      });
    } else if (result.isMiss && (actionCard?.name?.includes('FIRE FLAME') || characterMove?.element === 'Fire')) {
      newLogs.push({
        turn: turnNum,
        actor: attacker.name,
        action: `🔥 Fire Flame attack was not successful. ${defender.name} is not burned.`,
        type: 'attack',
        amount: '0 HP'
      });
    }

    // Log Elemental Weakness penalty trigger (e.g. Zombie Poison attack, Poison on Poison-weak targets, or Fire/Lightning on Zombies)
    if (result.weaknessTriggered && !result.isMiss) {
      const isZombieAtk = attacker.isZombie || (attacker.poisonCards >= 5) || (attacker.poisonCount >= 5);
      const isZombieDef = defender.isZombie || (defender.poisonCards >= 5) || (defender.poisonCount >= 5);
      let actionText;

      if (isZombieDef && (result.moveElement === 'Fire' || result.moveElement === 'Lightning')) {
        actionText = `🧟⚡🔥 [ZOMBIE ${result.moveElement.toUpperCase()} WEAKNESS] ${defender.name} is in Zombie Mode and vulnerable to ${result.moveElement}! Suffered an additional -${result.weaknessBonus} HP weakness penalty on the initial attack!`;
      } else if (isZombieAtk) {
        actionText = `☠️ [ZOMBIE POISON WEAKNESS] ${attacker.name}'s Venom Strike triggered ${defender.name}'s Poison weakness! Suffer -${result.weaknessBonus} HP additional weakness penalty!`;
      } else {
        actionText = `🎯 [WEAKNESS TRIGGER] ${defender.name} has ${result.moveElement} weakness! Suffer -${result.weaknessBonus} HP additional weakness penalty!`;
      }

      newLogs.push({
        turn: turnNum,
        actor: attacker.name,
        action: actionText,
        type: 'weakness',
        amount: `-${result.weaknessBonus} HP`
      });
    }

    // Check if alliance was broken in combat
    if ((attacker.alliedWith && attacker.alliedWith === defender.id) || (attacker.relationshipPartnerId && attacker.relationshipPartnerId === defender.id)) {
      const hasProperCard = (actionCard?.name || '').toUpperCase().includes('BACK STAB') || (actionCard?.id === 'backstab') || (attacker.actionCardsHand || []).some(c => (c.name || c.id || '').toUpperCase().includes('BACK STAB') || (c.name || c.id || '').toUpperCase().includes('ABANDON'));
      if (!hasProperCard) {
        newLogs.push({
          turn: turnNum,
          actor: attacker.name,
          action: `💔 ${attacker.name} broke their alliance with ${defender.name} without an ABANDON or BACK STAB card and suffered -40 HP penalty!`,
          type: 'damage',
          amount: `-40 HP`
        });
      } else {
        newLogs.push({
          turn: turnNum,
          actor: attacker.name,
          action: `🗡️ ${attacker.name} broke their alliance with ${defender.name} with proper card, evading the -40 HP penalty!`,
          type: 'attack',
          amount: `Betrayal`
        });
      }
    }

    if (didTransferCrystal) {
      newLogs.push({
        turn: turnNum,
        actor: attacker.name,
        action: `Defeated ${defender.name} and claimed 1 Stability Crystal!`,
        type: 'crystal_steal',
        amount: '+1 Crystal'
      });
    }

    const newPendingFateCards = [];
    const trigNow = Date.now();
    if (fateCardsEnabled && result?.atkDoubles && resolvedAtkPlayerId != null) {
      newPendingFateCards.push({
        id: `fate_trig_${trigNow}_atk_${resolvedAtkPlayerId}`,
        playerId: resolvedAtkPlayerId,
        cardInstanceId: drawnAtkFate?.instanceId || null,
        cardNumber: drawnAtkFate?.cardNumber || null,
        createdAt: trigNow,
        source: 'doubles'
      });
    }
    if (fateCardsEnabled && result?.defDoubles && resolvedDefPlayerId != null) {
      newPendingFateCards.push({
        id: `fate_trig_${trigNow}_def_${resolvedDefPlayerId}`,
        playerId: resolvedDefPlayerId,
        cardInstanceId: drawnDefFate?.instanceId || null,
        cardNumber: drawnDefFate?.cardNumber || null,
        createdAt: trigNow,
        source: 'doubles'
      });
    }

    setGameState(prev => {
      const existingPending = (prev?.pendingFateCards || []).filter(e => e && (!e.createdAt || (trigNow - e.createdAt) < 600000));
      const baseNext = {
        ...(prev || gameState),
        players: finalPlayers,
        pendingCombat: null,
        pendingFateCards: newPendingFateCards.length > 0 ? [...existingPending, ...newPendingFateCards] : existingPending,
        history: [...newLogs, ...(prev?.history || gameState.history || [])],
        lastActionLog: newLogs[0]
      };
      if (anyDefeatedHoldsRevive || (shouldShowCrystalSplitModal && finalPlayers.length >= 3 && defenderStillDefeated)) {
        return baseNext;
      }
      const nextState = advanceTurn(baseNext);
      return { ...nextState, turnStartedAt: Date.now() };
    });

    console.log('[ScoreCalc] Combat completed:', {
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
      console.log('[ScoreCalc][Fate Card] Queued doubles Fate Card trigger(s):', newPendingFateCards);
    }
  };

  // Instant card effect (Heal, Shield, Antidote, Poison, Amplify, VITALITY)
  const handleApplyInstantEffect = ({ type, sourcePlayerId, targetPlayerId, costET = 0, amount = 0, amplifyChoice = null, cardName = null, playedInstanceId, actionCardId = null }) => {
    if (isCautionPlayersTurn) return;
    pushStateSnapshot();
    setShowCardActionModal(false);
    setShowCardZoneModal(false);

    const sourcePlayer = players.find(p => p.id === sourcePlayerId);
    if (sourcePlayer.energyTokens < costET) {
      setSystemError(`Need ${costET} ET to play this card.`);
      return;
    }

    soundFX.playCard();

    let logText = '';
    let logAmount = '';

    const updatedPlayers = players.map(p => {
      let updated = { ...p };

      // Deduct ET and consume card from source
      if (p.id === sourcePlayerId) {
        updated.energyTokens = Math.max(0, updated.energyTokens - costET);
        updated.turnActionCompleted = true;
        if (playedInstanceId) {
          const prevHand = updated.actionCardsHand || [];
          const filteredHand = prevHand.filter(c => c.instanceId !== playedInstanceId);
          updated.actionCardsHand = filteredHand;
          if (filteredHand.length < prevHand.length) {
            updated.actionCardsHand.push(...drawRandomCards(1));
          }
        }
      }

      // Apply effect to target
      if (p.id === targetPlayerId) {
        if (type === 'heal') {
          const maxAllowed = updated.maxHp || updated.maxHP || 100;
          updated.hp = Math.min(maxAllowed, updated.hp + (amount || 20));
          soundFX.playHeal();
          logText = `Used Heal on ${updated.name}`;
          logAmount = `+${amount || 20} HP`;
        } else if (type === 'revive') {
          const maxAllowed = updated.maxHp || updated.maxHP || 100;
          const reviveHP = Math.max(1, Math.floor(maxAllowed * 0.5));
          updated.hp = reviveHP;
          updated.isDefeated = false;
          updated.reviveHandled = true;
          soundFX.playHeal();
          logText = `Used REVIVE on ${updated.name}! Restored to ${reviveHP} HP (50%)`;
          logAmount = `+${reviveHP} HP (Revived)`;
        } else if (type === 'shield') {
          const upperCardName = (cardName || '').toUpperCase();
          const lowerCardId = (actionCardId || '').toLowerCase();
          const prevShield = updated.shield || 0;
          const addedShield = amount || 25;
          updated.shield = prevShield + addedShield;
          updated.maxShield = prevShield <= 0 ? updated.shield : Math.max(updated.maxShield || 0, updated.shield);
          if (upperCardName.includes('SACRED') || lowerCardId.includes('sacred')) {
            updated.sacredProtection = true;
            updated.poisonCards = 0;
            updated.poisonCount = 0;
            updated.burnTurns = 0;
            updated.burnCount = 0;
            updated.isBurning = false;
            logText = `Activated SHIELD SACRED PROTECTION (+${amount || 100} Shield & cleared/negated poison/burns for 1 turn) on ${updated.name}`;
          } else if (upperCardName.includes('ADVANCE') || lowerCardId.includes('advance')) {
            updated.hasAdvanceShield = true;
            logText = `Deployed +${amount || 100} Shield Advance barrier on ${updated.name}`;
          } else if (upperCardName.includes('FIRE') || lowerCardId.includes('fire')) {
            updated.hasFireShield = true;
            updated.immuneFire = true;
            logText = `Deployed +${amount || 50} Shield Fire barrier (0 Fire damage, win or lose) on ${updated.name}`;
          } else {
            if (upperCardName.includes('BASIC') || lowerCardId.includes('basic') || (amount || 25) === 25) {
              updated.hasBasicShield = true;
            }
            logText = `Deployed +${amount || 25} Shield barrier on ${updated.name}`;
          }
          soundFX.playEnergy();
          logAmount = `+${amount || 25} Shield`;
        } else if (type === 'antidote') {
          const removeCount = cardName?.includes('FULL') ? 99 : (cardName?.includes('X2') ? 2 : 1);
          const prevPoison = updated.poisonCards || 0;
          updated.poisonCards = Math.max(0, prevPoison - removeCount);
          updated.poisonCount = updated.poisonCards;
          const curedCount = prevPoison - updated.poisonCards;
          soundFX.playHeal();
          logText = `Used Antidote: -${curedCount} Poison card(s)`;
          logAmount = `-${curedCount} ☠️`;
        } else if (type === 'poison') {
          const isX2 = cardName?.includes('X2') || actionCardId === 'poison_x2' || amount === 2;
          const stacks = isX2 ? 2 : 1;
          const initialDmg = isX2 ? 20 : 10;
          const ongoingTurnDmg = isX2 ? 20 : 10;

          // Check Poison Weakness on defender (CHYNAMAN, Kiko, Poochi, Kat, Bee)
          const defChar = CHARACTERS[updated.characterId] || {};
          const rawWeakness = typeof defChar.weakness === 'string'
            ? defChar.weakness
            : (defChar.weakness?.type || (typeof updated.weakness === 'string' ? updated.weakness : (updated.weakness?.type || '')));
          const defWeakness = String(rawWeakness || '').toLowerCase();
          const defCharKey = (updated.characterId || updated.id || updated.name || '').toLowerCase();
          const hasPoisonWeakness = defWeakness.includes('poison') || ['chynaman', 'chyna', 'kiko', 'pooch', 'poochi', 'kat', 'katsumi', 'bee'].some(k => defCharKey.includes(k));
          const weaknessPenalty = hasPoisonWeakness ? 10 : 0;
          const totalInitialDmg = initialDmg + weaknessPenalty;

          updated.poisonCards = (updated.poisonCards || 0) + stacks;
          updated.poisonCount = updated.poisonCards;
          updated.justPoisoned = true; // Protect against immediate double-dip on turn start
          updated.hp = Math.max(0, updated.hp - totalInitialDmg);
          if (updated.hp === 0 && updated.poisonCards < GAME_LIMITS.ZOMBIE_POISON_TRIGGER) {
            updated.isDefeated = true;
            updated.reviveHandled = false;
          }
          soundFX.playDamage();
          logText = `Infected ${updated.name} with ${cardName || (isX2 ? 'POISON X2' : 'POISON X1')} (Initial damage: -${initialDmg} HP, Ongoing: -${ongoingTurnDmg} HP/turn until Antidote)`;
          if (weaknessPenalty > 0) {
            logText += ` 🎯 [POISON WEAKNESS] ${updated.name} has Poison weakness! Suffer -${weaknessPenalty} HP additional weakness penalty (Total initial: -${totalInitialDmg} HP)! (Additional -10 HP weakness penalty activates again if another player attacks with another Poison Card)`;
          }
          logAmount = `-${totalInitialDmg} HP, +${stacks} ☠️`;
        } else if (type === 'freeze') {
          const isX2 = cardName?.includes('X2') || amount === 2;
          const turns = isX2 ? 2 : 1;
          const dicePen = isX2 ? 4 : 2;
          updated.isFrozen = true;
          updated.freezeTurns = (updated.freezeTurns || 0) + turns;
          updated.dicePenalty = (updated.dicePenalty || 0) + dicePen;
          try { soundFX.playIceShatter?.(); } catch {}
          logText = `❄️ ${cardName || (isX2 ? 'FREEZE X2' : 'FREEZE X1')}! ${updated.name}: You are frozen (loses ${turns} turn(s) and receives -${dicePen} dice penalty)!`;
          logAmount = `Frozen ${turns}t, -${dicePen} dice`;
        } else if (type === 'sleep') {
          const isX2 = cardName?.includes('X2') || amount === 2;
          const turns = isX2 ? 2 : 1;
          updated.sleepTurns = (updated.sleepTurns || 0) + turns;
          try { soundFX.playZombie?.(); } catch {}
          logText = `💤 ${cardName || (isX2 ? 'SLEEPY X2' : 'SLEEPY X1')}! ${updated.name}: You are Asleep (falls asleep and loses ${turns} turn(s))!`;
          logAmount = `Asleep ${turns}t`;
        } else if (type === 'amplify') {
          if (amplifyChoice === 'hp') {
            const maxAllowed = updated.maxHp || updated.maxHP || 100;
            updated.hp = Math.min(maxAllowed, updated.hp + 20);
            logText = `Amplify Surge: +20 HP`;
            logAmount = `+20 HP`;
          } else if (amplifyChoice === 'ap') {
            updated.buffAP = (updated.buffAP || 0) + 20;
            logText = `Amplify Surge: +20 AP attack boost`;
            logAmount = `+20 AP`;
          } else if (amplifyChoice === 'dp') {
            updated.buffDP = (updated.buffDP || 0) + 10;
            logText = `Amplify Surge: +10 DP defense armor`;
            logAmount = `+10 DP`;
          }
        } else if (type === 'vitality') {
          // VITALITY GAIN cards - increase max HP and apply level up per Nov 18, 2026 Level Matrix
          const vitAmount = cardName?.includes('V10') ? 10 :
            cardName?.includes('V20') ? 20 :
              cardName?.includes('V30') ? 30 :
                cardName?.includes('V40') ? 40 : 10;

          const charKey = (updated.characterId || updated.id || 'chynaman').toLowerCase();
          const l2Threshold = charKey === 'shroomy' ? 110 : (charKey === 'bee' || charKey === 'poochi' ? 120 : 150);
          const l3Threshold = charKey === 'shroomy' ? 130 : (charKey === 'bee' || charKey === 'poochi' ? 140 : 200);
          const l4Threshold = charKey === 'shroomy' ? 195 : (charKey === 'poochi' ? 210 : (charKey === 'bee' ? 250 : 300));

          const oldLvl = updated.level || 1;
          const nextHP = updated.hp + vitAmount;
          let newLvl = oldLvl;
          if (nextHP >= l4Threshold) newLvl = 4;
          else if (nextHP >= l3Threshold) newLvl = 3;
          else if (nextHP >= l2Threshold) newLvl = 2;

          const lvlData = getCharacterLevelData(charKey, newLvl);
          const resolvedMaxHp = Math.max(updated.maxHp || 0, lvlData.hp, nextHP);
          updated.level = newLvl;
          updated.maxHP = resolvedMaxHp;
          updated.maxHp = resolvedMaxHp;
          updated.hp = nextHP;

          if (newLvl !== oldLvl) {
            updated.maxReserveHp = lvlData.reserveHp;
            updated.reserveHp = Math.max(updated.reserveHp || 0, lvlData.reserveHp);
            updated.reserveThreshold = lvlData.threshold;
            updated.reserveUnlocked = lvlData.reserveUnlocked;
          }

          soundFX.playHeal();
          logText = `${updated.name} used ${cardName}!`;
          logAmount = `+${vitAmount} Max HP, Lv.${updated.level}`;
        } else if (type === 'revive_exile') {
          // Trigger the Revive Offer modal on the exile
          setReviveOfferData({
            providerId: sourcePlayerId,
            providerName: sourcePlayer.name,
            exileId: targetPlayerId
          });
          soundFX.playHeal();
          logText = `Offered REVIVE card to ${updated.name} as an Exile!`;
          logAmount = `Exile Offer`;
        } else if (type === 'abandon') {
          updated.allianceId = null;
          updated.alliedWith = null;
          updated.relationshipType = 'INDEPENDENT';
          updated.relationshipPartnerId = null;
          updated.relationshipRole = null;

          soundFX.playCard();
          logText = `🕊️ ${updated.name} played ABANDON CARD! Dissolved alliance peacefully with NO -40 HP penalty!`;
          logAmount = `Alliance Broken`;
        }
      }

      // If abandon card was played, also clear ally's alliance state
      if (type === 'abandon' && (p.id === sourcePlayer.alliedWith || p.alliedWith === sourcePlayerId || p.relationshipPartnerId === sourcePlayerId)) {
        updated.allianceId = null;
        updated.alliedWith = null;
        updated.relationshipType = 'INDEPENDENT';
        updated.relationshipPartnerId = null;
        updated.relationshipRole = null;
      }

      return checkZombieStatus(updated);
    });

    const newLog = {
      turn: turnNum,
      actor: sourcePlayer.name,
      action: logText,
      type,
      amount: logAmount
    };

    const nextState = advanceTurn({
      ...gameState,
      players: updatedPlayers,
      history: [newLog, ...(gameState.history || [])],
      lastActionLog: newLog
    });
    setGameState({ ...nextState, turnStartedAt: Date.now() });
  };

  // Complete Kontrol Action
  const handleCompleteKontrol = ({ attackerId, targetId, success, chosenOption, stolenCardId, forcedTargetId }) => {
    const playedInstanceId = activeKontrolData?.playedInstanceId;
    setActiveKontrolData(null);
    pushStateSnapshot();

    const attacker = players.find(p => p.id === attackerId);
    const target = players.find(p => p.id === targetId);

    let stolenCard = null;
    let forceAttackVictim = null;

    if (success && chosenOption === 'steal_card' && stolenCardId) {
      const targetHand = target.actionCardsHand || [];
      stolenCard = targetHand.find(c => c.instanceId === stolenCardId);
    }
    if (success && chosenOption === 'force_attack' && forcedTargetId) {
      forceAttackVictim = players.find(p => p.id === forcedTargetId);
    }

    const updatedPlayers = players.map(p => {
      let updated = { ...p };

      // Attacker costs & rewards
      if (p.id === attackerId) {
        let newHand = updated.actionCardsHand || [];
        if (playedInstanceId) {
          const prevLen = newHand.length;
          newHand = newHand.filter(c => c.instanceId !== playedInstanceId);
          if (newHand.length < prevLen) {
            newHand.push(...drawRandomCards(1));
          }
        }
        if (stolenCard) {
          newHand.push({ ...stolenCard, instanceId: `stolen_${Date.now()}_${Math.random()}` });
        }

        updated.energyTokens = Math.max(0, updated.energyTokens - 3);
        updated.turnActionCompleted = true;
        updated.actionCardsHand = newHand;
        updated.kontrolUsesLeft = Math.max(0, (updated.kontrolUsesLeft ?? 2) - 1);
        updated.kontrolCooldown = 5; // 5-turn cooldown after Kontrol use
      }

      // Target penalties
      if (p.id === targetId) {
        if (stolenCard) {
          let newHand = (updated.actionCardsHand || []).filter(c => c.instanceId !== stolenCard.instanceId);
          newHand.push(...drawRandomCards(1)); // Replenish their hand
          updated.actionCardsHand = newHand;
        }
        if (forceAttackVictim && forceAttackVictim.id === targetId) {
          // Hit themselves
          updated.hp = Math.max(0, updated.hp - 25);
          updated = checkZombieStatus(updated);
        }
      }

      // Other victim (if multiplayer)
      if (forceAttackVictim && p.id === forceAttackVictim.id && forceAttackVictim.id !== targetId) {
        updated.hp = Math.max(0, updated.hp - 25);
        updated = checkZombieStatus(updated);
      }

      return updated;
    });

    let actionText = `${target.name} resisted Mind Kontrol!`;
    if (success) {
      if (chosenOption === 'steal_card') {
        actionText = `Successfully Kontrolled ${target.name} (Stole 1 Action Card: ${stolenCard?.name || 'None'})`;
      } else {
        actionText = `Successfully Kontrolled ${target.name} (Forced them to attack ${forceAttackVictim.name} for 25 AP)`;
      }
    }

    const newLog = {
      turn: turnNum,
      actor: attacker.name,
      action: actionText,
      type: 'kontrol',
      amount: success ? 'SUCCESS' : 'FAILED'
    };

    const nextState = advanceTurn({
      ...gameState,
      players: updatedPlayers,
      history: [newLog, ...(gameState.history || [])]
    });
    setGameState({ ...nextState, turnStartedAt: Date.now() });
  };

  // Complete Saigo No Blitz Action
  const handleCompleteBlitz = ({ attackerId, mode, targetId, damage = 200, splitDamage = 50 }) => {
    const playedInstanceId = activeBlitzData?.playedInstanceId;
    setActiveBlitzData(null);
    pushStateSnapshot();

    const attacker = players.find(p => p.id === attackerId);
    const hpSacrifice = Math.floor(attacker.hp * 0.5);

    const updatedPlayers = players.map(p => {
      if (p.id === attackerId) {
        let newHand = p.actionCardsHand || [];
        if (playedInstanceId) {
          const prevLen = newHand.length;
          newHand = newHand.filter(c => c.instanceId !== playedInstanceId);
          if (newHand.length < prevLen) {
            newHand.push(...drawRandomCards(1));
          }
        }
        return {
          ...p,
          hp: Math.max(1, p.hp - hpSacrifice),
          energyTokens: Math.max(0, p.energyTokens - 5),
          turnActionCompleted: true,
          actionCardsHand: newHand,
          blitzUsesLeft: Math.max(0, (p.blitzUsesLeft ?? 2) - 1),
          blitzCooldown: 5 // 5-turn cooldown after Blitz use
        };
      }
      if (mode === 'one_vs_one' && p.id === targetId) {
        const nextHP = Math.max(0, p.hp - damage);
        return checkZombieStatus({ ...p, hp: nextHP });
      }
      if (mode === 'one_vs_all' && p.id !== attackerId && !p.isDefeated) {
        const nextHP = Math.max(0, p.hp - splitDamage);
        return checkZombieStatus({ ...p, hp: nextHP });
      }
      return p;
    });

    const newLog = {
      turn: turnNum,
      actor: attacker.name,
      action: `Unleashed Saigo No Blitz (${mode === 'one_vs_one' ? '1v1 200 AP' : `1-vs-All ${splitDamage} AP each`})`,
      type: 'blitz',
      amount: '-200 AP'
    };

    // BUG 4 FIX: Check for defeated opponents and transfer stability crystals (same as combat resolution)
    let crystalWinner = null;
    let didTransferCrystal = false;

    const targetsDefeated = updatedPlayers.filter(p =>
      p.id !== attackerId && p.hp === 0 && !p.isZombie
    );

    const finalPlayers = updatedPlayers.map(p => {
      const wasDefeated = targetsDefeated.find(d => d.id === p.id);
      if (wasDefeated) {
        return { ...p, crystals: Math.max(0, p.crystals - 1) };
      }
      if (p.id === attackerId && targetsDefeated.length > 0) {
        const newCrystals = p.crystals + targetsDefeated.length;
        didTransferCrystal = true;
        if (newCrystals >= 3) crystalWinner = { ...p, crystals: newCrystals };
        return { ...p, crystals: newCrystals };
      }
      return p;
    });

    const anyDefeatedHoldsRevive = finalPlayers.some(p =>
      (p.hp <= 0 || p.isDefeated) &&
      !p.reviveHandled &&
      (p.actionCardsHand || []).some(c => (c?.name || c?.title || c?.id || '').toUpperCase().includes('REVIVE'))
    );

    if (crystalWinner && !anyDefeatedHoldsRevive) {
      setGameState({
        ...gameState,
        players: finalPlayers,
        phase: 'game_over',
        winner: crystalWinner,
        history: [newLog, ...(gameState.history || [])]
      });
      return;
    }

    const nextBlitzState = advanceTurn({
      ...gameState,
      players: finalPlayers,
      history: [newLog, ...(gameState.history || [])]
    });
    setGameState(anyDefeatedHoldsRevive
      ? { ...gameState, players: finalPlayers, history: [newLog, ...(gameState.history || [])] }
      : { ...nextBlitzState, turnStartedAt: Date.now() });
  };

  // Complete Retreat Action
  const handleCompleteRetreat = ({ playerId, success }) => {
    const playedInstanceId = activeRetreatData?.playedInstanceId;
    const pendingCombatData = activeRetreatData?.pendingCombatData;
    setActiveRetreatData(null);
    pushStateSnapshot();

    const player = players.find(p => p.id === playerId);
    const updatedPlayers = players.map(p => {
      if (p.id === playerId) {
        let newHand = p.actionCardsHand || [];
        if (playedInstanceId) {
          const prevLen = newHand.length;
          newHand = newHand.filter(c => c.instanceId !== playedInstanceId);
          if (newHand.length < prevLen) {
            newHand.push(...drawRandomCards(1));
          }
        } else {
          // If retreated directly from combat modal, consume 1 RETREAT card from hand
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
          actionCardsHand: newHand
        };
      }
      return p;
    });

    const newLog = {
      turn: turnNum,
      actor: player?.name || 'Player',
      action: success ? `Successfully retreated from battle! Any Attack X2 is forfeited and turn ended.` : `Retreat attempt failed! Must stay and fight.`,
      type: 'retreat',
      amount: success ? 'ESCAPED' : 'FAILED'
    };

    const intermediateState = {
      ...gameState,
      players: updatedPlayers,
      ...(success ? { pendingCombat: null } : {}),
      history: [newLog, ...(gameState.history || [])]
    };

    if (success) {
      const nextState = advanceTurn(intermediateState);
      setGameState(nextState);
      const nextActivePlayer = nextState.players[nextState.activePlayerIndex];
      setTurnAnnouncement({
        turn: nextState.turnNumber,
        player: nextActivePlayer.name,
        isExtraTurn: false,
        reason: `${player.name} retreated! Any Attack X2 is forfeited and turn passed to ${nextActivePlayer.name}.`
      });
      setTimeout(() => setTurnAnnouncement(null), 2500);
    } else {
      setGameState(intermediateState);
      if (pendingCombatData) {
        const freshAtk = updatedPlayers.find(p => p.id === pendingCombatData.attacker?.id) || pendingCombatData.attacker;
        const freshDef = updatedPlayers.find(p => p.id === pendingCombatData.defender?.id) || pendingCombatData.defender;
        setActiveDiceCombatData({ ...pendingCombatData, attacker: freshAtk, defender: freshDef });
      }
    }
  };

  // Disengage from combat inside DiceRollerModal -> requires 1-die Retreat Roll
  const handleExecuteRetreatFromCombat = (role = 'attacker') => {
    if (!activeDiceCombatData) return;
    const { attacker, defender } = activeDiceCombatData;
    const retreatingPlayer = role === 'attacker' ? attacker : defender;
    const combatSnapshot = activeDiceCombatData;
    setActiveDiceCombatData(null);
    setActiveRetreatData({
      attacker: retreatingPlayer,
      pendingCombatData: combatSnapshot
    });
  };

  const handleDrawFateCard = (playerId = activePlayer.id) => {
    if (!fateCardsEnabled) return;
    pushStateSnapshot();
    const drawn = generateFateDeck()[0];
    if (!drawn) return;
    const updatedPlayers = players.map(p => (
      p.id === playerId ? { ...p, fateCardsHand: [...(p.fateCardsHand || []), drawn] } : p
    ));
    const targetP = players.find(p => p.id === playerId);
    const newLog = {
      turn: turnNum,
      actor: targetP?.name || activePlayer.name,
      action: `Drew Fate Card #${drawn.cardNumber} (${drawn.title})`,
      type: 'fate',
      amount: '+1 Fate'
    };
    soundFX.playCard();
    setGameState(prev => ({
      ...prev,
      players: updatedPlayers,
      history: [newLog, ...(prev?.history || gameState.history || [])]
    }));
  };

  const handlePlayFateCard = ({ card, targetId, rollData }) => {
    pushStateSnapshot();
    const fateActor = players.find(p => String(p.id) === String(fateModalPlayerId)) || activePlayer;
    const { players: nextPlayers, effectLog } = resolveFateCardEffect(players, fateActor.id, { card, targetId, rollData });
    console.log('[ScoreCalc][Fate Card] Played Fate Card:', { actor: fateActor.name, card: card?.title, cardNumber: card?.cardNumber, targetId, effectLog });
    const newLog = {
      turn: turnNum,
      actor: fateActor.name,
      action: effectLog,
      type: 'fate',
      amount: `#${card.cardNumber}`
    };
    soundFX.playEnergy();
    const playedPendingId = activePendingFateId;
    setIsFateCardModalOpen(false);
    setFateModalPlayerId(null);
    setFateModalInitialPanel(null);
    setFateModalDoublesTriggered(false);
    setFateModalDoublesCard(null);
    setActivePendingFateId(null);
    setGameState(prev => ({
      ...prev,
      players: nextPlayers,
      pendingFateCards: playedPendingId
        ? (prev?.pendingFateCards || []).filter(e => e && e.id !== playedPendingId)
        : (prev?.pendingFateCards || []),
      history: [newLog, ...(prev?.history || gameState.history || [])],
      lastActionLog: newLog
    }));
  };

  // Recover chosen amount from Reserve Energy pool (costs 2 ET)
  const handleRecoverReserveAmount = (chosenAmount) => {
    if ((activePlayer.energyTokens || 0) < 2) {
      alert("Reserve Energy Recovery requires 2 Energy Tokens (ET).");
      return;
    }
    pushStateSnapshot();
    const missingHp = (activePlayer.maxHp || 100) - activePlayer.hp;
    const maxHeal = Math.min(activePlayer.reserveHp, missingHp);
    const healAmount = Math.min(chosenAmount, maxHeal);
    const updated = players.map(p => {
      if (p.id === activePlayer.id) {
        return {
          ...p,
          hp: p.hp + healAmount,
          reserveHp: p.reserveHp - healAmount,
          energyTokens: p.energyTokens - 2,
          reserveActivations: (p.reserveActivations || 0) + 1
        };
      }
      return p;
    });
    setGameState({
      ...gameState,
      players: updated,
      lastActionLog: `💚 ${activePlayer.name} activated Reserve Energy! Restored +${healAmount} HP (spent 2 ET). Remaining Reserve: ${activePlayer.reserveHp - healAmount} HP.`
    });
    setFloatingDamage({ targetId: activePlayer.id, text: `+${healAmount} HP (Reserve)`, type: 'heal' });
    setTimeout(() => setFloatingDamage(null), 1500);
    setTurnAnnouncement({
      turn: gameState.turnNumber,
      player: activePlayer.name,
      isExtraTurn: false,
      reason: `💚 Reserve Energy Recovery: Restored +${healAmount} HP (spent 2 ET)`
    });
    setTimeout(() => setTurnAnnouncement(null), 2500);
    if (soundFX && soundFX.playReserveEnergy) soundFX.playReserveEnergy();
    else if (soundFX && soundFX.playHeal) soundFX.playHeal();
  };

  // Release / Unlock Reserve Energy via QR scan or voucher code
  const handleReleaseReserveForPlayer = (playerId, reserveHp = 30) => {
    pushStateSnapshot();
    const targetP = players.find(p => p.id === playerId);
    const updated = players.map(p => {
      if (p.id === playerId) {
        return {
          ...p,
          reserveUnlocked: true,
          reserveHp: (p.reserveHp && p.reserveHp > 0) ? p.reserveHp : reserveHp,
          maxReserveHp: (p.maxReserveHp && p.maxReserveHp > 0) ? p.maxReserveHp : reserveHp
        };
      }
      return p;
    });
    setGameState({
      ...gameState,
      players: updated,
      history: [{
        turn: turnNum,
        actor: targetP?.name || 'Player',
        action: `Scanned QR Code and RELEASED Energy Reserve (${reserveHp} HP unlocked)!`,
        type: 'heal',
        amount: `+${reserveHp} Reserve`
      }, ...(gameState.history || [])]
    });
  };

  // Replenish Character Card Moves via physical card QR scan
  const handleReplenishMovesForPlayer = (playerId, characterId) => {
    soundFX.playCard();
    const targetKey = (characterId || 'chynaman').toLowerCase();
    const fullDeck = generatePurchasedCharacterMoves(targetKey, 15);
    const targetP = players.find(p => p.id === playerId);
    setGameState(prev => {
      const updatedPlayers = (prev.players || []).map(p => {
        if (p.id === playerId) {
          return {
            ...p,
            characterCardMoves: [...(p.characterCardMoves || []), ...fullDeck]
          };
        }
        return p;
      });
      return {
        ...prev,
        players: updatedPlayers,
        history: [{
          turn: turnNum,
          actor: targetP?.name || 'Player',
          action: `Scanned physical Character Card QR Code! Unlocked Character Card Moves deck (+${fullDeck.length} moves).`,
          type: 'card'
        }, ...(prev.history || [])]
      };
    });
    setTurnAnnouncement({
      title: '🎴 CHARACTER CARDS UNLOCKED!',
      subtitle: `Scanned physical Character Card QR Code (+${fullDeck.length} moves unlocked)`
    });
  };

  // Handle uploading user's own Avatar character in match
  const handleInGameUploadAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSystemError('Please select a valid image file (PNG, JPG, WEBP, GIF, SVG).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setSystemError('Image file size must be under 8MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const dim = 256;
        canvas.width = dim;
        canvas.height = dim;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, dim, dim);
        const dataUrl = canvas.toDataURL('image/png', 0.92);

        soundFX.playCard();
        setGameState(prev => ({
          ...prev,
          players: (prev.players || []).map(p =>
            p.id === activePlayer.id ? { ...p, customAvatar: dataUrl } : p
          )
        }));

        try {
          localStorage.setItem('tcg_custom_avatar_character', dataUrl);
          const customKey = `tcg_custom_avatars_${activePlayer.id || 'guest'}`;
          const currentList = JSON.parse(localStorage.getItem(customKey) || '[]');
          const updatedList = [dataUrl, ...currentList.filter(u => u !== dataUrl)].slice(0, 12);
          localStorage.setItem(customKey, JSON.stringify(updatedList));
          localStorage.setItem(`tcg_active_avatar_${activePlayer.id || 'guest'}`, dataUrl);
          window.dispatchEvent(new CustomEvent('tcg_avatar_updated', { detail: { avatar: dataUrl } }));
        } catch (err) {
          console.warn('LocalStorage save failed for custom avatar:', err);
        }

        setTurnAnnouncement({
          title: '🎨 AVATAR UPDATED!',
          subtitle: `${activePlayer.name} uploaded a custom avatar character!`
        });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Complete Crystal Split Negotiation
  const handleCrystalSplitComplete = (result) => {
    setShowCrystalSplitModal(false);
    setCrystalSplitData(null);
    pushStateSnapshot();

    const { winner, loser, offer, method } = result;

    // Update game state with crystal and item transfers
    const basePlayersList = crystalSplitData?.updatedPlayers || players;
    const updatedPlayers = basePlayersList.map(p => {
      if (p.id === winner.id) {
        // Winner gets the crystal
        let updatedCards = p.actionCardsHand || [];

        // FIX #7: Safely access offer (may be null if fight outcome)
        // If negotiation was accepted, add offered items
        if (result.accepted && offer) {
          // Add offered cards from loser
          if (offer.actionCards && offer.actionCards.length > 0) {
            updatedCards = [...updatedCards, ...offer.actionCards.map(card => ({
              ...card,
              instanceId: `transferred_${Date.now()}_${Math.random()}`
            }))];
          }
        }

        // Check if winner already has 3 crystals (would win game)
        const newCrystals = p.crystals + 1;
        const isGameWinner = newCrystals >= 3 && !p.isZombie;

        return {
          ...p,
          crystals: newCrystals,
          energyTokens: (p.energyTokens || 0) + (offer?.energyTokens || 0),
          actionCardsHand: updatedCards,
          stats: {
            ...p.stats,
            crystalsWon: (p.stats?.crystalsWon || 0) + 1
          }
        };
      }

      if (p.id === loser.id) {
        // Loser loses the crystal
        let updatedCards = p.actionCardsHand || [];

        // If negotiation was accepted, remove offered items
        if (result.accepted && offer) {
          if (offer.actionCards && offer.actionCards.length > 0) {
            const cardIdsToRemove = new Set(offer.actionCards.map(c => c.instanceId));
            updatedCards = updatedCards.filter(c => !cardIdsToRemove.has(c.instanceId));
          }
        }

        return {
          ...p,
          crystals: Math.max(0, p.crystals - 1),
          energyTokens: Math.max(0, (p.energyTokens || 0) - (offer?.energyTokens || 0)),
          actionCardsHand: updatedCards
        };
      }

      return p;
    });

    // Check if anyone won the game
    let gameWinner = null;
    for (const p of updatedPlayers) {
      if (p.crystals >= 3 && !p.isZombie) {
        gameWinner = p;
        break;
      }
    }

    const anyDefeatedHoldsRevive = updatedPlayers.some(p =>
      (p.hp <= 0 || p.isDefeated) &&
      !p.reviveHandled &&
      (p.actionCardsHand || []).some(c => (c?.name || c?.title || c?.id || '').toUpperCase().includes('REVIVE'))
    );

    if (gameWinner && !anyDefeatedHoldsRevive) {
      setGameState({
        ...gameState,
        players: updatedPlayers,
        phase: 'game_over',
        winner: gameWinner
      });
      soundFX.playVictory?.();
      return;
    }

    // Log the crystal split result
    const methodText = result.accepted ? 'Negotiation' : 'Dice Roll';
    const newLog = {
      turn: turnNum,
      actor: winner.name,
      action: `Won Stability Crystal via ${methodText} (defeated ${loser.name})`,
      type: 'crystal_split',
      amount: '+1 Crystal'
    };

    setGameState({
      ...gameState,
      players: updatedPlayers,
      history: [newLog, ...(gameState.history || [])]
    });
  };

  // Discard Action Card
  const handleDiscardActionCard = (cardToDiscard) => {
    soundFX.playCard();
    pushStateSnapshot();

    const player = players.find(p => p.id === activePlayer.id);
    if (!player || !cardToDiscard) return;

    const updatedPlayers = players.map(p => {
      if (p.id === activePlayer.id) {
        const prevHand = p.actionCardsHand || [];
        let newHand = prevHand.filter(c => c.instanceId !== cardToDiscard.instanceId);
        // Draw a replacement card only if a card was actually removed from the digital hand
        if (newHand.length < prevHand.length) {
          newHand.push(...drawRandomCards(1));
        }

        return {
          ...p,
          actionCardsHand: newHand,
          turnActionCompleted: true // Action is done, turn can end
        };
      }
      return p;
    });

    const newLog = {
      turn: turnNum,
      actor: player.name,
      action: `Discarded ${cardToDiscard.name} and drew a new card.`,
      type: 'discard',
      amount: cardToDiscard.name
    };

    setGameState({
      ...gameState,
      players: updatedPlayers,
      history: [newLog, ...(gameState.history || [])]
    });
  };

  // Roll to extinguish Burn (Official FIRE FLAME X1 & X2 rule: Must roll doubles to extinguish)
  const handleRollExtinguishFire = () => {
    if (isExtinguishRolling || hasAttemptedExtinguishThisTurn || !activePlayer) return;
    setIsExtinguishRolling(true);
    soundFX.playDiceRoll?.();

    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    setExtinguishDice([d1, d2]);

    setTimeout(() => {
      const isDoubles = (d1 === d2);
      const burnDmg = (activePlayer.burnCount || 1) * 10;
      setIsExtinguishRolling(false);
      setExtinguishResult({ success: isDoubles, d1, d2, damage: isDoubles ? 0 : burnDmg });

      const drawnFate = (isDoubles && fateCardsEnabled) ? generateFateDeck()[0] : null;
      const updatedPlayers = players.map(p => {
        if (p.id === activePlayer.id) {
          if (isDoubles) {
            return {
              ...p,
              burnCount: 0,
              fateCardsHand: drawnFate ? [...(p.fateCardsHand || []), drawnFate] : (p.fateCardsHand || [])
            };
          } else {
            const newHp = Math.max(0, p.hp - burnDmg);
            return { ...p, hp: newHp, isDefeated: newHp <= 0, reviveHandled: newHp <= 0 ? false : p.reviveHandled };
          }
        }
        return p;
      });

      const newLog = {
        turn: turnNum,
        actor: activePlayer.name,
        action: isDoubles
          ? `💧 Rolled doubles [${d1}, ${d2}] and EXTINGUISHED the fire! 0 damage taken.${drawnFate ? ` 🌟 Claimed Fate Card #${drawnFate.cardNumber} (${drawnFate.title})!` : ''}`
          : `🔥 Rolled [${d1}, ${d2}] (need doubles) - Extinguish failed! Took -${burnDmg} HP burn damage. Burn continues!`,
        type: isDoubles ? 'heal' : 'burn',
        amount: isDoubles ? '0 HP' : `-${burnDmg} HP`
      };

      const trigNow = Date.now();
      const extinguishPending = (isDoubles && fateCardsEnabled && activePlayer?.id != null)
        ? [{
            id: `fate_trig_${trigNow}_ext_${activePlayer.id}`,
            playerId: activePlayer.id,
            cardInstanceId: drawnFate?.instanceId || null,
            cardNumber: drawnFate?.cardNumber || null,
            createdAt: trigNow,
            source: 'doubles'
          }]
        : [];

      setGameState(prev => ({
        ...(prev || gameState),
        players: updatedPlayers,
        pendingFateCards: extinguishPending.length > 0
          ? [...((prev?.pendingFateCards || []).filter(e => e && (!e.createdAt || (trigNow - e.createdAt) < 600000))), ...extinguishPending]
          : (prev?.pendingFateCards || []),
        history: [newLog, ...(prev?.history || gameState.history || [])]
      }));

      setTimeout(() => {
        setHasAttemptedExtinguishThisTurn(true);
        setExtinguishResult(null);
      }, 1800);
    }, 800);
  };

  const handleSkipExtinguishFire = () => {
    if (!activePlayer) return;
    const burnDmg = (activePlayer.burnCount || 1) * 10;
    const updatedPlayers = players.map(p => {
      if (p.id === activePlayer.id) {
        const newHp = Math.max(0, p.hp - burnDmg);
        return { ...p, hp: newHp, isDefeated: newHp <= 0 };
      }
      return p;
    });

    const newLog = {
      turn: turnNum,
      actor: activePlayer.name,
      action: `🔥 Skipped extinguish roll, took -${burnDmg} HP burn damage and continues burning!`,
      type: 'burn',
      amount: `-${burnDmg} HP`
    };

    setGameState({
      ...gameState,
      players: updatedPlayers,
      history: [newLog, ...(gameState.history || [])]
    });

    setHasAttemptedExtinguishThisTurn(true);
  };

  // End Turn
  const handleEndTurn = () => {
    if (isCautionPlayersTurn) return;
    soundFX.playMenuHover();
    pushStateSnapshot();

    setHasAttemptedExtinguishThisTurn(false);
    setExtinguishDice(null);
    setExtinguishResult(null);
    setIsExtinguishRolling(false);

    const nextState = advanceTurn(gameState);
    setGameState({
      ...nextState,
      turnStartedAt: Date.now()
    });

    const nextActivePlayer = nextState.players[nextState.activePlayerIndex];
    const isExtraTurn = Boolean(nextState.turnLogs?.[0]?.includes('Extra turn') || nextActivePlayer.extraTurns > 0);
    setTurnAnnouncement({
      turn: nextState.turnNumber,
      player: nextActivePlayer.name,
      isExtraTurn,
      reason: nextState.turnLogs?.[0] || null
    });
    setTimeout(() => setTurnAnnouncement(null), 2500);
  };

  const handleTaunt = () => {
    soundFX.playMenuHover();
    setShowTauntModal(true);
  };

  const handleSendTaunt = (msg) => {
    pushStateSnapshot();
    setShowTauntModal(false);

    const newLog = {
      turn: turnNum,
      actor: activePlayer.name,
      action: `TAUNTED: "${msg}"`,
      type: 'chat',
      amount: ''
    };

    setGameState({
      ...gameState,
      history: [newLog, ...(gameState.history || [])]
    });

    setActiveTauntBubble({ playerId: activePlayer.id, message: msg });
    setTimeout(() => {
      setActiveTauntBubble(null);
    }, 3500);
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div className={`webgl-screen arena-screen ${isShaking ? 'shake-animation damage-flash-overlay' : ''}`}>

        {/* Turn Announcement Overlay */}
        {turnAnnouncement && (
          <div className="turn-announcement-overlay">
            <h1 className="turn-announce-title">
              {turnAnnouncement.isExtraTurn ? '⚡ EXTRA TURN' : `TURN ${turnAnnouncement.turn}`}
            </h1>
            <h2 className="turn-announce-player">{turnAnnouncement.player}'s Turn</h2>
            {turnAnnouncement.reason && (
              <p style={{ color: '#FBC80D', fontSize: '1.25rem', fontFamily: 'Orbitron, sans-serif', marginTop: '14px', background: 'rgba(0,0,0,0.65)', padding: '8px 22px', borderRadius: '10px', border: '1.5px solid rgba(251,200,13,0.5)', maxWidth: '80%' }}>
                {turnAnnouncement.reason}
              </p>
            )}
          </div>
        )}

        {/* Idle Cleanup Warning */}
        {warnIdleCleanup && (
          <div style={{
            position: 'fixed', bottom: '80px', left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(251,200,13,0.95)', color: '#000', padding: '8px 20px',
            borderRadius: '8px', fontWeight: 'bold', zIndex: 9999
          }}>
            ⚠️ Undo history will clear in 1 minute due to inactivity.
          </div>
        )}

        {/* Zombie Transformation Alert */}
        {gameState.zombieTransformationAlert && (
          <div className="arena-modal-backdrop" onClick={() => setGameState({ ...gameState, zombieTransformationAlert: null })}>
            <div className="arena-modal-card" style={{ border: '2px solid #39ff14', background: 'rgba(10, 25, 10, 0.95)', textAlign: 'center', padding: '24px' }}>
              <div style={{ fontSize: '3rem', margin: '0 auto 10px' }}>🧟‍♂️☣️</div>
              <h2 style={{ color: '#39ff14', fontFamily: 'Orbitron, sans-serif', margin: '0 0 10px' }}>ZOMBIE INFECTION ALERT!</h2>
              <p style={{ fontSize: '1.1rem', color: '#fff', margin: '0 0 16px' }}>
                <strong>{gameState.zombieTransformationAlert.player}</strong> accumulated 5 Poison Cards and has transformed into an <strong>UNDEAD ZOMBIE</strong>!
              </p>
              <div style={{ background: 'rgba(57, 255, 20, 0.1)', border: '1px solid rgba(57, 255, 20, 0.3)', borderRadius: '8px', padding: '12px', textAlign: 'left', fontSize: '0.85rem', color: '#e0ffe0', marginBottom: '20px' }}>
                <div>• HP becomes <strong>40 HP</strong> with <strong>+10 HP auto-regeneration</strong> each round.</div>
                <div>• Character moves replaced with <strong>Venom Strike</strong> (+1 Poison on hit).</div>
                <div>• Immune to Kontrol and revives if reduced to 0 HP!</div>
                <div>• Fire & Lightning attacks strip 1 poison card on hit.</div>
              </div>
              <button
                className="btn-confirm-dice"
                style={{ background: '#39ff14', color: '#000', fontWeight: 'bold' }}
                onClick={() => setGameState({ ...gameState, zombieTransformationAlert: null })}
              >
                ENTER THE HORDE
              </button>
            </div>
          </div>
        )}

        {/* Empire Era Mandate Banner */}
        {activePlayer?.relationshipType && activePlayer.relationshipType !== 'INDEPENDENT' && (
          <div style={{ position: 'relative', zIndex: 100, marginBottom: '8px', padding: '0 12px' }}>
            <EmpireMandateBanner
              relationshipType={activePlayer.relationshipType}
              partnerName={activePlayer.relationshipPartnerName || (players.find(p => p.id === activePlayer.relationshipPartnerId)?.name) || 'Partner'}
              partnerId={activePlayer.relationshipPartnerId}
              isMaster={activePlayer.isMaster}
              isServant={activePlayer.isServant}
              mercenaryTurnsRemaining={activePlayer.mercenaryTurnsRemaining}
              mandate={activePlayer.masterMandate}
              onOpenMasterCommands={() => setIsMasterCommandOpen(true)}
              onBreakAgreement={() => {
                const nextHp = Math.max(0, (activePlayer.hp || 0) - 40);
                const isDef = nextHp <= 0;
                setGameState(prev => {
                  const updatedPlayers = prev.players.map(p => {
                    if (p.id === activePlayer.id) {
                      return {
                        ...p,
                        hp: nextHp,
                        isDefeated: isDef,
                        relationshipType: 'INDEPENDENT',
                        relationshipPartnerId: null,
                        allianceId: null,
                        alliancePartnerId: null,
                        isMaster: false,
                        isServant: false,
                        masterMandate: null
                      };
                    }
                    if (p.id === activePlayer.relationshipPartnerId) {
                      return {
                        ...p,
                        relationshipType: 'INDEPENDENT',
                        relationshipPartnerId: null,
                        allianceId: null,
                        alliancePartnerId: null,
                        isMaster: false,
                        isServant: false,
                        masterMandate: null
                      };
                    }
                    return p;
                  });
                  return {
                    ...prev,
                    players: updatedPlayers,
                    history: [`💔 [ALLIANCE BROKEN] ${activePlayer.name} broke alliance without ABANDON or BACK STAB! Suffered -40 HP penalty!`, ...(prev.history || [])]
                  };
                });
              }}
            />
          </div>
        )}

        {/* Large 10..1 Turn Countdown Number (non-blocking) */}
        {turnSecondsLeft >= 1 && turnSecondsLeft <= 10 && !gameState?.winner && !hasPausedTurnModal && (
          <div style={{
            position: 'fixed',
            top: '18%',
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
              color: turnSecondsLeft <= 5 ? '#ff3b5c' : '#FBC80D',
              textShadow: turnSecondsLeft <= 5
                ? '0 0 35px rgba(255, 59, 92, 0.9), 0 6px 20px rgba(0,0,0,0.95)'
                : '0 0 35px rgba(251, 200, 13, 0.85), 0 6px 20px rgba(0,0,0,0.95)',
              animation: 'pulse 0.8s ease-in-out infinite'
            }}>
              {turnSecondsLeft}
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

        {/* Top HUD Bar */}
        <header className="arena-top-hud">
          <div className="hud-title-group">
            {(onGoToMainHub || onGoToMenu) && (
              <button
                className="btn-hud-undo"
                onClick={() => {
                  soundFX.playMenuSelect();
                  if (onGoToMainHub) onGoToMainHub();
                  else if (onGoToMenu) onGoToMenu();
                }}
                style={{
                  borderColor: 'rgba(251, 200, 13, 0.6)',
                  color: '#FBC80D',
                  background: 'rgba(251, 200, 13, 0.1)',
                  marginRight: '8px'
                }}
                title="Return to Main Hub"
              >
                <ArrowLeft size={15} />
                <span>MAIN HUB</span>
              </button>
            )}
            <span className="hud-sparkle">✦</span>
            <div className="hud-brand-title">
              <strong>ATTENTION TCG</strong>
              <span className="hud-format-tag">Live Companion Arena</span>
            </div>
          </div>

          <div className="hud-turn-badge" style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Clock size={16} color="var(--neon-cyan)" />
              <span className="hud-turn-text">TURN {turnNum} · ROUND {roundNum}</span>
            </div>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '3px 10px',
              borderRadius: '999px',
              background: turnSecondsLeft <= 10 ? 'rgba(237, 30, 36, 0.22)' : 'rgba(0, 240, 255, 0.12)',
              border: `1.5px solid ${turnSecondsLeft <= 5 ? '#ff3b5c' : turnSecondsLeft <= 10 ? '#FBC80D' : '#00f0ff'}`,
              color: turnSecondsLeft <= 5 ? '#ff6b81' : turnSecondsLeft <= 10 ? '#FBC80D' : '#00f0ff',
              fontWeight: '900',
              fontSize: turnSecondsLeft <= 10 ? '1rem' : '0.84rem',
              transition: 'all 0.2s ease'
            }}>
              <span>⏱️ {turnSecondsLeft}s</span>
            </div>

          </div>

          <div className="hud-actions-group">
            {roomCode && (
              <button
                className="btn-hud-undo"
                onClick={() => {
                  try {
                    navigator.clipboard?.writeText(roomCode);
                  } catch (e) {}
                }}
                style={{
                  borderColor: 'rgba(255, 170, 51, 0.7)',
                  color: '#ffaa33',
                  background: 'rgba(255, 149, 0, 0.12)',
                  fontWeight: '800',
                  letterSpacing: '1px'
                }}
                title="Score Calculator Room Code — Share with Caution Mode players to sync live score & card history (Click to copy)"
              >
                <span>ROOM: {roomCode}</span>
              </button>
            )}

            <label
              className="btn-hud-undo"
              style={{
                borderColor: 'var(--neon-cyan, #00f0ff)',
                color: 'var(--neon-cyan, #00f0ff)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
              title="Upload your own avatar character image from your device"
            >
              <Upload size={15} />
              <span>AVATAR</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleInGameUploadAvatar}
                style={{ display: 'none' }}
              />
            </label>

            <button
              className="btn-hud-undo"
              onClick={() => setIsStoreOpen(true)}
              style={{ borderColor: 'var(--neon-gold, #FBC80D)', color: 'var(--neon-gold, #FBC80D)' }}
              title="TCG Store - Purchase Digital & Physical Character Cards"
            >
              <ShoppingBag size={15} />
              <span>STORE</span>
            </button>

            <button
              className="btn-hud-undo"
              onClick={() => setShowRulesChatOverlay(true)}
              style={{ borderColor: 'var(--neon-gold, #FBC80D)', color: 'var(--neon-gold, #FBC80D)' }}
              title="Open Rules AI Assistant"
            >
              <HelpCircle size={16} />
              <span>RULES BOT</span>
            </button>

            <button
              className="btn-hud-undo"
              onClick={handleUndo}
              disabled={!historyStack.length || isCautionPlayersTurn}
              title="Undo last action"
            >
              <Undo2 size={16} />
              <span>UNDO</span>
            </button>

            <button
              className="btn-hud-undo"
              onClick={() => {
                if (!fateCardsEnabled) return;
                setFateModalDoublesTriggered(false);
                setFateModalDoublesCard(null);
                setActivePendingFateId(null);
                setFateModalInitialPanel(playDeckMode === 'physical' ? 'scan' : 'hand');
                setIsFateCardModalOpen(true);
              }}
              disabled={isCautionPlayersTurn || !fateCardsEnabled}
              style={{
                borderColor: fateCardsEnabled ? '#a855f7' : 'rgba(148, 163, 184, 0.45)',
                color: fateCardsEnabled ? '#d8b4fe' : '#cbd5e1',
                opacity: (isCautionPlayersTurn || !fateCardsEnabled) ? 0.6 : 1,
                whiteSpace: 'nowrap'
              }}
              title={fateCardsEnabled ? 'Open Chance / Fate Cards' : 'Fate Cards are turned OFF for this match'}
            >
              <Sparkles size={15} />
              <span>{!fateCardsEnabled ? 'FATE: OFF' : (playDeckMode === 'physical' ? 'FATE SCAN' : `FATE (${activePlayer?.fateCardsHand?.length || 0})`)}</span>
            </button>

            <button
              className="btn-hud-menu"
              onClick={() => setShowInGameMenu(true)}
              title="Game Menu"
            >
              <Menu size={18} />
            </button>
          </div>
        </header>

        {/* 3-Column Arena Stage Layout */}
        <div className="arena-stage-grid">
          {/* Left Column: Scoreboard & Player Standings */}
          <aside className="arena-col-left" style={{ pointerEvents: isCautionPlayersTurn ? 'none' : 'auto', opacity: isCautionPlayersTurn ? 0.65 : 1 }}>
            <div className="arena-panel scoreboard-panel">
              <div className="panel-title-bar">
                <span className="panel-kicker">PLAYERS SCOREBOARD</span>
              </div>

              <div className="arena-players-list">
                {players.map((p, idx) => {
                  const c = p.isZombie ? ZOMBIE_PROFILE : (CHARACTERS[p.characterId] || CHARACTERS.chynaman);
                  const isActive = idx === activeIdx;
                  const isLvl2 = p.hp >= GAME_LIMITS.LEVEL_2_HP;

                  return (
                    <div
                      key={p.id}
                      className={`arena-score-row ${isActive ? 'active-score-row' : ''} ${p.isDefeated ? 'player-defeated' : ''}`}
                    >
                      <div className={`arena-num-pill pill-${idx + 1}`}>
                        {idx + 1}
                      </div>

                      <div className={`arena-score-avatar ${p.shield > 0 ? 'fx-shield-status' : ''} ${p.burnCount > 0 ? 'fx-burning-status' : ''} ${p.poisonCards > 0 ? 'fx-poison-status' : ''} ${p.isStunned ? 'fx-lightning-status' : ''} ${p.isFrozen ? 'fx-frozen-status' : ''}`} style={{ borderColor: c.themeColor, overflow: 'visible', width: '38px', height: '38px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.5)', position: 'relative' }}>
                        <img
                          src={p.customAvatar || getAssetUrl(c.image || 'characters/chynaman.png')}
                          alt={c.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                        />
                        {/* Level Badge - Top Right Corner */}
                        <div style={{
                          position: 'absolute',
                          top: '-6px',
                          right: '-6px',
                          background: 'linear-gradient(135deg, #FBC80D 0%, #FF7700 100%)',
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.65rem',
                          fontWeight: 'bold',
                          color: '#000',
                          border: '2px solid rgba(0,0,0,0.8)',
                          boxShadow: '0 0 10px rgba(255, 215, 0, 0.7)',
                          zIndex: 10
                        }}>
                          {p.level || 1}
                        </div>
                      </div>

                      <div className="arena-score-meta" style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0, flexWrap: 'wrap' }}>
                          {isActive && (
                            <span style={{
                              fontSize: '0.58rem',
                              fontWeight: '900',
                              padding: '1px 6px',
                              borderRadius: '999px',
                              background: 'rgba(57, 255, 20, 0.2)',
                              border: '1px solid #39ff14',
                              color: '#39ff14',
                              whiteSpace: 'nowrap',
                              flexShrink: 0
                            }}>
                              ▶ TURN
                            </span>
                          )}
                          <strong className="arena-player-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block', maxWidth: '115px' }}>{p.name}</strong>
                          {(p.isCautionMode || p.isRemote || (gameState?.cautionPlayerIds || []).includes(String(p.id))) && (
                            <span
                              title="Caution Mode Player (Plays on their own screen)"
                              style={{
                                fontSize: '0.6rem',
                                fontWeight: '900',
                                padding: '1px 5px',
                                borderRadius: '999px',
                                background: 'rgba(0, 240, 255, 0.16)',
                                border: '1px solid #00f0ff',
                                color: '#00f0ff',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                              }}
                            >
                              📡 CAUTION
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: '6px', fontSize: '0.7rem', color: 'rgba(255,255,255,0.7)', flexWrap: 'wrap' }}>
                          <span>⚡ {p.energyTokens} ET</span>
                          <span style={{ color: (p.shield || 0) > 0 ? '#00f0ff' : 'rgba(255,255,255,0.6)', fontWeight: (p.shield || 0) > 0 ? 'bold' : 'normal' }} title="Active Shield Barrier">
                            🛡️ {(p.shield || 0) > 0 ? `${p.shield}/${p.maxShield || p.shield}` : '0'}
                          </span>
                          <span>💎 {p.crystals}/3</span>
                          {p.reserveUnlocked && (
                            <span style={{ color: '#10b981' }} title={`Reserve Energy: ${p.reserveHp || 0}/${p.maxReserveHp || 0} HP`}>
                              🔋 {p.reserveHp || 0}
                            </span>
                          )}
                          {p.poisonCards > 0 && <span style={{ color: '#39ff14', display: 'inline-flex', alignItems: 'center', gap: '3px' }}><ElementIcon element="Poison" size={13} /> {p.poisonCards}</span>}
                          {typeof p.burnCount === 'number' && p.burnCount > 0 && <span style={{ color: '#ff4d00', display: 'inline-flex', alignItems: 'center', gap: '3px' }}><ElementIcon element="Fire" size={13} /> {p.burnCount}</span>}
                          {p.revealCards && <span style={{ color: '#00f0ff' }} title="Vision X1: Action Cards Revealed!">👁️ Revealed</span>}
                        </div>
                      </div>

                      <div className="arena-score-val-block">
                        <span className="arena-lp-number" style={{ color: p.hp < 30 ? '#ED1E24' : '#FBC80D' }}>
                          {p.hp}
                        </span>
                        <span className="arena-lp-tag">HP</span>
                      </div>

                      {isActive && (
                        <div className="arena-active-crown">
                          <Crown size={14} color="var(--neon-crimson)" fill="var(--neon-crimson)" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {playDeckMode !== 'physical' && (
                <button className="btn-view-card-zone" onClick={() => setShowCardZoneModal(true)}>
                  <Layers size={16} />
                  <span>10 ACTION CARDS ZONE</span>
                </button>
              )}
            </div>

            {/* Active Status Effects Panel */}
            <div className="arena-panel active-effects-panel">
              <div className="panel-title-bar">
                <span className="panel-kicker">{activePlayer.name}'s ACTIVE STATUS</span>
              </div>

              <div className="effects-icons-row">
                {activePlayer.poisonCards > 0 && (
                  <div
                    className="effect-chip effect-poison"
                    style={{ cursor: 'default' }}
                  >
                    <Skull size={15} color="#39ff14" />
                    <span className="effect-name">Poison Smoke</span>
                    <span className="effect-count">{activePlayer.poisonCards}</span>
                  </div>
                )}
                {typeof activePlayer.burnCount === 'number' && activePlayer.burnCount > 0 && (
                  <div
                    className="effect-chip effect-burn"
                    style={{ cursor: 'default' }}
                  >
                    <span style={{ fontSize: '15px' }}>🔥</span>
                    <span className="effect-name" style={{ color: '#ff4d00' }}>Burning Fire</span>
                    <span className="effect-count" style={{ color: '#ff4d00' }}>{activePlayer.burnCount}</span>
                  </div>
                )}
                {(activePlayer.isStunned || activePlayer.sleepTurns > 0) && (
                  <div
                    className="effect-chip effect-lightning"
                    style={{ cursor: 'default' }}
                  >
                    <Zap size={15} color="#ffe600" />
                    <span className="effect-name" style={{ color: '#ffe600' }}>Lightning Stun</span>
                    <span className="effect-count" style={{ color: '#ffe600' }}>{activePlayer.sleepTurns || 1}t</span>
                  </div>
                )}
                {activePlayer.revealCards && (
                  <div
                    className="effect-chip effect-vision"
                    style={{ cursor: 'default', borderColor: 'rgba(0, 240, 255, 0.4)', background: 'rgba(0, 240, 255, 0.1)' }}
                  >
                    <Eye size={15} color="#00f0ff" />
                    <span className="effect-name" style={{ color: '#00f0ff' }}>Vision X1</span>
                    <span className="effect-count" style={{ color: '#00f0ff' }}>Revealed</span>
                  </div>
                )}
                {activePlayer.isFrozen && (
                  <div
                    className="effect-chip effect-freeze"
                    style={{ cursor: 'default' }}
                  >
                    <span style={{ fontSize: '15px' }}>❄️</span>
                    <span className="effect-name" style={{ color: '#a5f3fc' }}>You are frozen</span>
                    <span className="effect-count" style={{ color: '#a5f3fc' }}>1t</span>
                  </div>
                )}
                <button
                  className="effect-chip effect-shield"
                  onClick={() => setSelectedEffectInfo({ name: 'Shield Barrier', desc: 'Absorbs incoming attack damage before your HP is reduced.', count: `+${activePlayer.shield || 0}` })}
                >
                  <Shield size={15} color="#FBC80D" />
                  <span className="effect-name">Shield</span>
                  <span className="effect-count">{(activePlayer.shield || 0) > 0 ? `${activePlayer.shield}/${activePlayer.maxShield || activePlayer.shield}` : '0'}</span>
                </button>

                <button
                  className="effect-chip effect-atk"
                  onClick={() => setSelectedEffectInfo({ name: 'Energy Tokens', desc: 'Fuel used for attacks and action cards. Claim +1 ET at the start of your turn.', count: `${activePlayer.energyTokens}` })}
                >
                  <Zap size={15} color="#FBC80D" />
                  <span className="effect-name">ET Fuel</span>
                  <span className="effect-count">{activePlayer.energyTokens}</span>
                </button>

                {activePlayer.hp >= GAME_LIMITS.LEVEL_2_HP && (
                  <button
                    className="effect-chip"
                    style={{ borderColor: '#FBC80D', background: 'rgba(251, 200, 13, 0.15)' }}
                    onClick={() => setSelectedEffectInfo({ name: 'Level 2 Unlocked', desc: 'Having 150+ HP empowers your character with Level 2 advanced attack cards!', count: 'LVL 2' })}
                  >
                    <Sparkles size={15} color="#FBC80D" />
                    <span className="effect-name">Level Up</span>
                    <span className="effect-count">LV 2</span>
                  </button>
                )}
              </div>
            </div>
          </aside>

          {/* Center Column: Combat Orbit & Full-Art Hero Card */}
          <main className="arena-col-center" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', height: '100%', pointerEvents: isCautionPlayersTurn ? 'none' : 'auto', opacity: isCautionPlayersTurn ? 0.5 : 1 }}>
            <div className="combat-orbit-stage" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: '100%', paddingBottom: '4px' }}>
              {/* Perfect Round Turn Orbit Circle (Grand, Responsive & Balanced) */}
              <div
                className="arena-orbit-ring"
                style={{
                  position: 'relative',
                  width: '320px',
                  height: '320px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '4px 0 2px 0'
                }}
              >
                {/* True Circular Orbit Rings SVG */}
                <svg viewBox="0 0 320 320" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 0, pointerEvents: 'none' }}>
                  <circle cx="160" cy="160" r="125" fill="rgba(251, 200, 13, 0.02)" stroke="rgba(251, 200, 13, 0.35)" strokeWidth="1.5" strokeDasharray="5 4" />
                  <circle cx="160" cy="160" r="55" fill="none" stroke="rgba(251, 200, 13, 0.12)" strokeWidth="1" />
                </svg>

                {/* Seated Players around the Perfect Circle */}
                {players.map((p, i) => {
                  const isActive = i === activeIdx;
                  let x = 0;
                  let y = 0;

                  if (!isActive) {
                    let relativeIdx = i;
                    if (i > activeIdx) relativeIdx--;
                    const totalOthers = Math.max(1, players.length - 1);
                    const angleDeg = (360 / totalOthers) * relativeIdx - 90;
                    const radius = 125;
                    x = Math.cos(angleDeg * (Math.PI / 180)) * radius;
                    y = Math.sin(angleDeg * (Math.PI / 180)) * radius;
                  }

                  const realChar = CHARACTERS[p.characterId] || CHARACTERS.chynaman;

                  return (
                    <div
                      key={p.id}
                      className={`orbit-fighter-node ${isActive ? 'fighter-active' : ''}`}
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) ${isActive ? 'scale(1.4)' : 'scale(0.95)'}`,
                        transition: 'all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)',
                        zIndex: isActive ? 10 : 5
                      }}
                    >
                      {/* Player Seat Number */}
                      <div
                        className={`fighter-pill pill-${i + 1}`}
                        style={{
                          position: 'absolute',
                          top: '-10px',
                          left: '50%',
                          transform: 'translateX(-50%)',
                          fontSize: '0.68rem',
                          padding: '1px 7px',
                          borderRadius: '10px',
                          zIndex: 3
                        }}
                      >
                        {i + 1}
                      </div>

                      {/* Taunt Speech Bubble */}
                      {activeTauntBubble && activeTauntBubble.playerId === p.id && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: '100%',
                            marginBottom: '10px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            background: '#fff',
                            color: '#000',
                            padding: '6px 12px',
                            borderRadius: '12px',
                            fontWeight: 'bold',
                            fontSize: isActive ? '0.75rem' : '0.65rem',
                            whiteSpace: 'nowrap',
                            pointerEvents: 'none',
                            zIndex: 20,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                            animation: 'bounce 0.5s ease infinite alternate'
                          }}
                        >
                          <div style={{
                            position: 'absolute', bottom: '-4px', left: '50%', transform: 'translateX(-50%) rotate(45deg)',
                            width: '8px', height: '8px', background: '#fff'
                          }} />
                          {activeTauntBubble.message}
                        </div>
                      )}

                      {/* Circular Avatar Frame */}
                      <div
                        className={`fighter-avatar-frame ${p.isZombie ? 'ring-green' : 'ring-blue'}`}
                        style={{
                          borderColor: p.isZombie ? '#39ff14' : (isActive ? '#FBC80D' : realChar.themeColor),
                          boxShadow: isActive ? '0 0 18px #FBC80D, 0 0 28px rgba(0,240,255,0.45)' : (p.isZombie ? '0 0 14px #39ff14' : 'none'),
                          overflow: 'hidden',
                          width: '58px',
                          height: '58px',
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'rgba(2, 6, 20, 0.92)',
                          borderWidth: isActive ? '2.5px' : '1.5px'
                        }}
                      >
                        <img
                          src={p.customAvatar || getAssetUrl(realChar.image || 'characters/chynaman.png')}
                          alt={p.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </div>

                      {/* Compact, Clean, High-Contrast Stat Strip */}
                      <div
                        style={{
                          position: 'absolute',
                          bottom: '-14px',
                          left: '50%',
                          transform: 'translateX(-50%)',
                          backgroundColor: '#071226',
                          border: isActive ? '1px solid #FBC80D' : '1px solid rgba(255, 255, 255, 0.22)',
                          borderRadius: '8px',
                          padding: '2px 7px',
                          fontSize: '0.68rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          whiteSpace: 'nowrap',
                          boxShadow: '0 3px 10px rgba(0,0,0,0.9)',
                          zIndex: 3
                        }}
                      >
                        <span style={{ color: '#FBC80D', fontWeight: 'bold' }}>⚡{p.energyTokens}</span>
                        <span style={{ color: '#FBC80D', fontWeight: 'bold' }}>💎{p.crystals}</span>
                        {p.poisonCards > 0 && (
                          <span style={{ color: '#39ff14', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '2px' }}><ElementIcon element="Poison" size={12} />{p.poisonCards}</span>
                        )}
                        {p.burnCount > 0 && (
                          <span style={{ color: '#ff4d00', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '2px' }}><ElementIcon element="Fire" size={12} />{p.burnCount}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Massive Full-Art Combat Hero Card anchored gracefully */}
              <div
                className="hero-combat-card"
                style={{
                  position: 'relative',
                  width: '350px',
                  height: '445px',
                  marginTop: 'auto',
                  borderRadius: '24px',
                  overflow: 'hidden',
                  isolation: 'isolate',
                  WebkitMaskImage: '-webkit-radial-gradient(white, black)',
                  border: isZombie ? '2.5px solid #39ff14' : `2.5px solid ${activeChar.themeColor || 'var(--neon-cyan)'}`,
                  boxShadow: isZombie ? '0 0 35px rgba(57, 255, 20, 0.45)' : '0 20px 50px rgba(0,0,0,0.9), 0 0 35px rgba(251, 200, 13, 0.35)',
                  background: isZombie ? 'linear-gradient(180deg, #091a04 0%, #030a01 100%)' : 'linear-gradient(180deg, #0f2248 0%, #050b18 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                {/* Full-Card Background Artwork (Perfectly masked to rounded container) */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    borderRadius: '22px',
                    background: activeChar.bgGradient || 'none'
                  }}
                >
                  <img
                    src={getAssetUrl((CHARACTERS[activePlayer?.characterId] || CHARACTERS.chynaman).image || 'characters/chynaman.png')}
                    alt={activeChar?.name || 'Player'}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: 'center 15%',
                      borderRadius: '22px',
                      filter: isZombie ? 'hue-rotate(90deg) saturate(1.4) drop-shadow(0 0 20px rgba(57,255,20,0.8))' : 'drop-shadow(0 0 20px rgba(0,0,0,0.8))'
                    }}
                  />

                  {/* Dark gradient scrim at the bottom for legibility */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: '22px',
                      background: 'linear-gradient(180deg, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0.08) 40%, rgba(3,7,18,0.92) 74%, rgba(3,7,18,1) 100%)'
                    }}
                  />

                  {floatingDamage && (
                    <div className={`floating-combat-popup ${floatingDamage.type}`} style={{ zIndex: 10 }}>
                      {floatingDamage.text}
                    </div>
                  )}
                </div>

                {/* Top Card Header */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 16px',
                    background: 'rgba(0, 0, 0, 0.65)',
                    backdropFilter: 'blur(6px)',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
                    borderTopLeftRadius: '22px',
                    borderTopRightRadius: '22px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div className="hero-card-num-pill" style={{ background: '#FBC80D', color: '#000', fontWeight: 'bold', width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem' }}>
                      {activeIdx + 1}
                    </div>
                    <strong style={{ fontSize: '1.02rem', color: '#fff', letterSpacing: '0.5px' }}>
                      {activePlayer.name} {isZombie && '(ZOMBIE)'}
                    </strong>
                  </div>
                  <div style={{ fontSize: '1.3rem', color: 'var(--neon-gold)' }}>
                    {isZombie ? '☣️' : '❖'}
                  </div>
                </div>

                {/* Bottom Overlay: Stats & Quick Moves */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 2,
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    borderBottomLeftRadius: '22px',
                    borderBottomRightRadius: '22px'
                  }}
                >
                  {/* Stats Row (HP & Defense Power) */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div
                      style={{
                        background: 'rgba(237, 30, 36, 0.25)',
                        border: '1px solid rgba(237, 30, 36, 0.6)',
                        borderRadius: '8px',
                        padding: '6px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backdropFilter: 'blur(4px)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Heart size={15} color="var(--neon-pink)" fill="var(--neon-pink)" />
                        <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.85)' }}>HP</span>
                      </div>
                      <strong style={{ fontSize: '0.95rem', color: '#fff' }}>{activePlayer.hp} / {activePlayer.maxHP || activeChar.maxHP || 200}</strong>
                    </div>

                    {/* Level Display */}
                    <div
                      style={{
                        background: 'rgba(251, 200, 13, 0.15)',
                        border: '1px solid rgba(251, 200, 13, 0.4)',
                        borderRadius: '8px',
                        padding: '6px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.85)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 'bold' }}>Level</span>
                      <strong style={{ fontSize: '0.95rem', color: '#fbc80d' }}>Lv.{activePlayer.level || 1}</strong>
                    </div>

                    <div
                      style={{
                        background: 'rgba(251, 200, 13, 0.2)',
                        border: '1px solid rgba(251, 200, 13, 0.5)',
                        borderRadius: '8px',
                        padding: '6px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backdropFilter: 'blur(4px)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Shield size={15} color="var(--neon-cyan)" />
                        <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.85)' }}>DP</span>
                      </div>
                      <strong style={{ fontSize: '0.95rem', color: '#fff' }}>-{activeChar.defaultDP || 0} AP</strong>
                    </div>
                  </div>

                  {/* Interactive Moves List / Quick Attack */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {activeChar.moves?.slice(0, 2).map(move => (
                      <button
                        key={move.id}
                        disabled={activePlayer.turnActionCompleted || isCautionPlayersTurn}
                        onClick={() => handleInitiateCombat({
                          attacker: activePlayer,
                          defender: defaultTarget,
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
                          cursor: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 'not-allowed' : 'pointer',
                          opacity: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 0.45 : 1,
                          backdropFilter: 'blur(4px)',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <span style={{ fontWeight: 'bold', fontSize: '0.86rem' }}>⚔️ {move.name}</span>
                        <span style={{ fontSize: '0.8rem', color: '#FBC80D', fontWeight: 'bold' }}>
                          {move.type === 'dice_mult' ? `🎲 × ${move.multiplier}` : `${move.baseAP} AP`} ({move.costET} ET)
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => setShowCharacterCardModal(true)}
                    style={{
                      marginTop: '12px',
                      width: '100%',
                      padding: '8px',
                      background: 'linear-gradient(90deg, #FBC80D, #FFD700)',
                      color: '#000',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    <Eye size={16} /> VIEW CHARACTER CARD
                  </button>
                </div>
              </div>

              {/* Single-Row Unified Combat Action Deck */}
              {isCautionPlayersTurn && (
                <div style={{
                  width: '100%',
                  maxWidth: '680px',
                  marginTop: '12px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: 'rgba(0, 240, 255, 0.12)',
                  border: '1.5px solid #00f0ff',
                  color: '#00f0ff',
                  fontSize: '0.84rem',
                  fontWeight: '900',
                  textAlign: 'center',
                  letterSpacing: '0.5px'
                }}>
                  📡 REMOTE CAUTION TURN: Waiting for {activePlayer.name} to play their own turn...
                </div>
              )}

              <div style={{ width: '100%', maxWidth: '760px', marginTop: '14px' }}>
                <DeckModeToggle
                  mode={playDeckMode}
                  variant="banner"
                  onChange={(nextMode) => {
                    soundFX?.playClick?.();
                    setPlayDeckMode(nextMode);
                  }}
                />
              </div>

              <div
                className="hand-cards-deck"
                style={{
                  margin: '10px 0 6px 0',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: '8px',
                  width: '100%',
                  maxWidth: '760px'
                }}
              >
                {playDeckMode === 'physical' ? (
                  <button
                    className="btn-play-card-cta"
                    disabled={activePlayer.turnActionCompleted || isCautionPlayersTurn}
                    onClick={() => {
                      soundFX?.playClick?.();
                      setActionModalInitialPanel('scan');
                      setShowCardActionModal(true);
                    }}
                    style={{
                      opacity: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 0.4 : 1,
                      cursor: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 'not-allowed' : 'pointer',
                      padding: '12px 14px',
                      fontSize: '0.84rem',
                      background: 'linear-gradient(90deg, #39ff14, #00f0ff)',
                      color: '#03121a',
                      fontWeight: '900',
                      borderRadius: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '7px',
                      lineHeight: 1.2,
                      textAlign: 'center'
                    }}
                    title="Open directly to inline code entry / camera scan (1-popup flow)"
                  >
                    <Camera size={16} style={{ flexShrink: 0 }} />
                    <span>SCAN / ENTER PHYSICAL CARD</span>
                  </button>
                ) : (
                  <>
                    <button
                      className="btn-play-card-cta"
                      disabled={activePlayer.turnActionCompleted || isCautionPlayersTurn}
                      onClick={() => {
                        setActionModalInitialPanel('hand');
                        setShowCardActionModal(true);
                      }}
                      style={{
                        opacity: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 0.4 : 1,
                        cursor: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 'not-allowed' : 'pointer',
                        padding: '12px 12px',
                        fontSize: '0.82rem',
                        background: 'linear-gradient(90deg, #FBC80D, #0077ff)',
                        color: '#000',
                        fontWeight: 'bold',
                        borderRadius: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        lineHeight: 1.2,
                        textAlign: 'center'
                      }}
                    >
                      <Swords size={16} style={{ flexShrink: 0 }} />
                      <span>PLAY ACTION CARD</span>
                    </button>

                    <button
                      className="btn-play-card-cta"
                      disabled={activePlayer.turnActionCompleted || isCautionPlayersTurn}
                      onClick={() => {
                        soundFX?.playClick?.();
                        setActionModalInitialPanel('scan');
                        setShowCardActionModal(true);
                      }}
                      style={{
                        opacity: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 0.4 : 1,
                        cursor: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 'not-allowed' : 'pointer',
                        padding: '12px 12px',
                        fontSize: '0.82rem',
                        background: 'linear-gradient(90deg, #00f0ff, #00c853)',
                        color: '#03121a',
                        fontWeight: '900',
                        borderRadius: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        lineHeight: 1.2,
                        textAlign: 'center'
                      }}
                      title="Open directly to inline code entry / camera scan (1-popup flow)"
                    >
                      <Camera size={16} style={{ flexShrink: 0 }} />
                      <span>SCAN CARD</span>
                    </button>

                    <button
                      className="btn-play-card-cta"
                      disabled={activePlayer.turnActionCompleted || isCautionPlayersTurn}
                      onClick={() => setShowDiscardModal(true)}
                      style={{
                        opacity: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 0.4 : 1,
                        cursor: (activePlayer.turnActionCompleted || isCautionPlayersTurn) ? 'not-allowed' : 'pointer',
                        padding: '12px 12px',
                        fontSize: '0.82rem',
                        background: 'linear-gradient(90deg, #999999, #666666)',
                        color: '#fff',
                        fontWeight: 'bold',
                        borderRadius: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        lineHeight: 1.2,
                        textAlign: 'center'
                      }}
                    >
                      <Trash2 size={16} style={{ flexShrink: 0 }} />
                      <span>DISCARD CARD</span>
                    </button>
                  </>
                )}

                {!activePlayer.claimedTurnET && !isCautionPlayersTurn && (
                  <button
                    className="btn-play-card-cta"
                    onClick={handleClaimTurnET}
                    style={{ padding: '12px 10px', fontSize: '0.82rem', background: 'linear-gradient(90deg, #FBC80D, #ffaa00)', color: '#000', fontWeight: 'bold', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', lineHeight: 1.2, textAlign: 'center' }}
                  >
                    <Zap size={16} />
                    <span>CLAIM +1 ET</span>
                  </button>
                )}

                {/* Reserve Energy Recovery Button & Section */}
                <button
                  className="btn-play-card-cta"
                  disabled={isCautionPlayersTurn}
                  onClick={() => setIsReserveModalOpen(true)}
                  style={{
                    padding: '12px 10px',
                    fontSize: '0.82rem',
                    background: activePlayer.reserveUnlocked
                      ? 'linear-gradient(90deg, #10b981, #059669)'
                      : 'rgba(255, 255, 255, 0.08)',
                    border: activePlayer.reserveUnlocked ? 'none' : '1px solid rgba(255, 255, 255, 0.25)',
                    color: activePlayer.reserveUnlocked ? '#fff' : '#ccc',
                    fontWeight: 'bold',
                    borderRadius: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    lineHeight: 1.2,
                    textAlign: 'center',
                    boxShadow: activePlayer.reserveUnlocked ? '0 0 10px rgba(16, 185, 129, 0.4)' : 'none'
                  }}
                  title={activePlayer.reserveUnlocked ? `Recover Reserve Energy (${activePlayer.reserveHp || 0} HP available, Cost: 2 ET)` : "Reserve Energy Locked. Scan QR Code to release reserve."}
                >
                  {activePlayer.reserveUnlocked ? (
                    <>
                      <Sparkles size={16} fill="#fff" />
                      <span>RECOVER RESERVE ({activePlayer.reserveHp || 0} HP · 2 ET)</span>
                    </>
                  ) : (
                    <>
                      <Lock size={16} color="#f87171" />
                      <span>RESERVE LOCKED (SCAN QR)</span>
                    </>
                  )}
                </button>



                <button
                  className="btn-play-card-cta"
                  onClick={() => {
                    handleApplyInstantEffect({
                      type: 'poison',
                      sourcePlayerId: activePlayer.id,
                      targetPlayerId: defaultTarget?.id || players.find(p => p.id !== activePlayer?.id)?.id,
                      costET: 0,
                      amount: 1
                    });
                  }}
                  style={{ padding: '12px 8px', fontSize: '0.82rem', background: 'rgba(57, 255, 20, 0.15)', border: '1px solid #39ff14', color: '#39ff14', fontWeight: 'bold', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', whiteSpace: 'nowrap' }}
                  title="Add 1 Poison card to target opponent"
                >
                  <Skull size={14} /> +1 POISON
                </button>
              </div>
            </div>
          </main>

          {/* Right Column: Live Match Log & Real-time Action Preview */}
          <aside className="arena-col-right">
            <div className="arena-panel match-history-panel">
              <div className="panel-title-bar">
                <span className="panel-kicker">REAL-TIME MATCH LOGS</span>
              </div>

              <div className="history-entries-list">
                {matchLogs.slice(0, 2).map((log, i) => (
                  <div key={i} className="history-entry-item">
                    <div className="history-actor-avatar">
                      <span className="hist-avatar-dot"></span>
                    </div>
                    <div className="history-entry-content">
                      <span className="hist-turn-label">Turn {log.turn} • {log.actor}</span>
                      <strong className="hist-action-text">{log.action}</strong>
                    </div>
                    {log.amount && (
                      <span className={`hist-amount-tag ${log.amount.startsWith('+') ? 'tag-plus' : 'tag-minus'}`}>
                        {log.amount}
                      </span>
                    )}
                  </div>
                ))}
                {matchLogs.length === 0 && (
                  <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.4)', padding: '12px' }}>
                    Match has begun. Take your action!
                  </div>
                )}
              </div>

              <button className="btn-view-full-history" onClick={() => setShowFullHistoryModal(true)}>
                <ScrollText size={15} />
                <span>SHOW ALL LOGS ({matchLogs.length})</span>
              </button>
            </div>

            {/* Quick GDD Rules Guide Card */}
            <div className="arena-panel turn-action-panel">
              <div className="panel-title-bar">
                <span className="panel-kicker">GDD RULES QUICK REFERENCE</span>
              </div>

              <div className="turn-action-content" style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.8)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div>• <strong>2-Dice Defense</strong>: Defender rolls ≥ 6 on 2 Gold dice to trigger DP armor.</div>
                <div>• <strong>Zombie Mode</strong>: 5+ Poison cards transforms you into an Undead with 40 HP & auto-regen.</div>
                <div>• <strong>Victory</strong>: First player to capture 3 Stability Crystals wins the universe!</div>
              </div>
            </div>
          </aside>
        </div>

        {/* Bottom Arena Controls Bar */}
        <footer className="arena-bottom-controls">
          <div className="bottom-left-buttons">
            <button
              className="btn-arena-chat"
              onClick={() => setShowLocalChat(true)}
              style={{
                background: 'rgba(251, 200, 13, 0.12)',
                border: '1.5px solid #FBC80D',
                color: '#FBC80D',
                boxShadow: '0 0 12px rgba(251, 200, 13, 0.25)',
                fontWeight: 'bold',
                padding: '8px 14px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer'
              }}
            >
              <MessageSquare size={16} />
              <span>💬 Match Chat (Local)</span>
            </button>

            <button
              className="btn-arena-chat"
              onClick={handleTaunt}
              style={{
                background: 'rgba(255, 153, 0, 0.12)',
                border: '1.5px solid #ff9900',
                color: '#ff9900',
                boxShadow: '0 0 12px rgba(255, 153, 0, 0.25)',
                fontWeight: 'bold',
                padding: '8px 14px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer'
              }}
            >
              <span style={{ fontSize: '16px' }}>🗣️</span>
              <span>TAUNT</span>
            </button>
          </div>

          <div className="bottom-right-actions">
            {activePlayer.turnActionCompleted && (
              <div style={{ color: '#39ff14', fontSize: '0.9rem', fontWeight: 'bold', marginRight: '15px', animation: 'pulse 1s infinite' }}>
                Action Completed! Please End Turn ➔
              </div>
            )}
            <button
              className={`btn-end-turn-cta ${activePlayer.turnActionCompleted && !isCautionPlayersTurn ? 'flashing-end-turn-cta' : ''}`}
              disabled={isCautionPlayersTurn}
              style={{
                boxShadow: activePlayer.turnActionCompleted && !isCautionPlayersTurn ? '0 0 20px #39ff14' : 'none',
                border: activePlayer.turnActionCompleted && !isCautionPlayersTurn ? '2px solid #39ff14' : 'none',
                opacity: isCautionPlayersTurn ? 0.45 : 1,
                cursor: isCautionPlayersTurn ? 'not-allowed' : 'pointer'
              }}
              onClick={handleEndTurn}
            >
              <span>{isCautionPlayersTurn ? `WAITING FOR ${activePlayer.name} (CAUTION)` : `END TURN (${activePlayer.name})`}</span>
            </button>
          </div>
        </footer>

        {/* Local Match Chat Modal */}
        {showLocalChat && (
          <LocalMatchChatModal
            players={players}
            activePlayerIndex={activeIdx}
            chatMessages={localChatMessages}
            onSendMessage={(newMsg) => setLocalChatMessages(prev => [...prev, newMsg])}
            onClose={() => setShowLocalChat(false)}
          />
        )}

        {/* Action Selection Modal */}
        {showCardActionModal && (
          <CardActionModal
            activePlayer={activePlayer}
            allPlayers={players}
            playMode={playDeckMode}
            initialPanel={actionModalInitialPanel}
            onClose={() => {
              setShowCardActionModal(false);
              setActionModalInitialPanel(null);
            }}
            onInitiateCombat={handleInitiateCombat}
            onApplyInstantEffect={handleApplyInstantEffect}
            onOpenKontrol={(atk, targetId, playedInstanceId) => setActiveKontrolData({ attacker: atk, initialTargetId: targetId, playedInstanceId })}
            onOpenBlitz={(atk, playedInstanceId) => setActiveBlitzData({ attacker: atk, playedInstanceId })}
            onOpenRetreat={(atk, playedInstanceId) => setActiveRetreatData({ attacker: atk, playedInstanceId })}
            onShowLevelRequirement={showLevelRequirementError}
            onDiscardCard={(card) => { handleDiscardActionCard(card); setShowCardActionModal(false); }}
            onOpenSecretAllianceInvite={handleOpenSecretAllianceInvite}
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
              setShowXChangeModal(true);
            }}
            onRequestScanQR={() => setIsCharCardsQRScannerOpen(true)}
            onRequestOpenStore={() => setIsStoreOpen(true)}
          />
        )}

        {/* 10 Action Cards Deck Modal */}
        {showCardZoneModal && (
          <div className="arena-modal-backdrop" onClick={() => setShowCardZoneModal(false)}>
            <div className="arena-modal-card card-zone-full-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header-row">
                <div className="modal-title-wrap">
                  <Layers size={20} color="var(--neon-cyan)" />
                  <h3>OFFICIAL ACTION CARDS ZONE (10 CARDS)</h3>
                </div>
                <button className="btn-close-modal" onClick={() => setShowCardZoneModal(false)}>
                  <X size={18} />
                </button>
              </div>

              <div className="modal-cards-grid-10">
                {(activePlayer.actionCardsHand || []).map(card => (
                  <div
                    key={card.instanceId}
                    className="playable-card-item"
                    style={{ borderColor: card.color || 'var(--neon-cyan)' }}
                    onClick={() => {
                      setShowCardZoneModal(false);
                      setShowCardActionModal(true);
                    }}
                  >
                    <div className="p-card-top-bar">
                      <span className="p-card-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
                        {card.iconPath ? (
                          <img src={getAssetUrl(card.iconPath)} alt={card.name} style={{ width: '22px', height: '22px', objectFit: 'contain' }} />
                        ) : (
                          card.icon
                        )}
                      </span>
                      <span className="p-card-cat-badge">{card.category}</span>
                      <span className="p-card-cost-pill">{card.costET} ET</span>
                    </div>
                    <strong className="p-card-name">{card.name}</strong>
                    <p className="p-card-description">{card.desc}</p>
                    <button className="btn-play-card-cta">
                      <span>SELECT TO PLAY</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Interactive Dice Roller Modal */}
        {(() => {
          const synced = gameState?.pendingCombat || null;
          const isCautionAttackOnLocal = Boolean(
            synced && !activeDiceCombatData && synced.defender && !synced.defender.isCautionMode && !synced.defender.isRemote &&
            !(gameState?.cautionPlayerIds || []).includes(String(synced.defender.id))
          );
          const combatToRender = activeDiceCombatData || (isCautionAttackOnLocal ? synced : null);
          if (!combatToRender) return null;
          const def = combatToRender.defender;
          const isRemoteDef = Boolean(
            roomCode && def && (def.isCautionMode || def.isRemote || (gameState?.cautionPlayerIds || []).includes(String(def.id)))
          );
          const role = isCautionAttackOnLocal ? 'defender' : (isRemoteDef ? 'attacker' : 'both');
          return (
            <DiceRollerModal
              combatData={combatToRender}
              localRole={role}
              syncedCombat={synced && (!combatToRender.combatId || synced.combatId === combatToRender.combatId) ? synced : null}
              onSyncCombatState={(patch) => {
                setGameState(prev => (prev ? {
                  ...prev,
                  pendingCombat: prev.pendingCombat ? { ...prev.pendingCombat, ...patch } : null
                } : prev));
              }}
              onCombatComplete={handleCompleteCombatResolution}
              onClose={() => {
                setActiveDiceCombatData(null);
                setGameState(prev => (prev?.pendingCombat ? { ...prev, pendingCombat: null } : prev));
              }}
              onExecuteRetreat={handleExecuteRetreatFromCombat}
            />
          );
        })()}

        {/* Kontrol Modal */}
        {activeKontrolData && (
          <KontrolModal
            attacker={activeKontrolData.attacker}
            allPlayers={players}
            initialTargetId={activeKontrolData.initialTargetId}
            onClose={() => setActiveKontrolData(null)}
            onCompleteKontrol={handleCompleteKontrol}
          />
        )}

        {/* Blitz Modal */}
        {activeBlitzData && (
          <BlitzModal
            attacker={activeBlitzData.attacker}
            allPlayers={players}
            onClose={() => setActiveBlitzData(null)}
            onCompleteBlitz={handleCompleteBlitz}
          />
        )}

        {/* Retreat Modal */}
        {activeRetreatData && (
          <RetreatModal
            player={activeRetreatData.attacker}
            onClose={() => {
              const pending = activeRetreatData?.pendingCombatData;
              setActiveRetreatData(null);
              if (pending) setActiveDiceCombatData(pending);
            }}
            onCompleteRetreat={handleCompleteRetreat}
          />
        )}

        {/* Crystal Split Modal */}
        {showCrystalSplitModal && crystalSplitData && (
          <CrystalSplitModal
            isOpen={showCrystalSplitModal}
            attackers={[crystalSplitData.attacker, ...players.filter(p => p.id !== crystalSplitData.attacker.id && !p.isDefeated)]}
            defeated={crystalSplitData.defender}
            onSplitComplete={handleCrystalSplitComplete}
            onClose={() => {
              setShowCrystalSplitModal(false);
              setCrystalSplitData(null);
            }}
          />
        )}

        {/* Reserve Energy Recovery Modal */}
        <ReserveEnergyModal
          isOpen={isReserveModalOpen}
          onClose={() => setIsReserveModalOpen(false)}
          character={activePlayer}
          isMyTurn={true}
          onConfirmRecovery={(amount) => handleRecoverReserveAmount(amount)}
          onReleaseReserve={(hp) => handleReleaseReserveForPlayer(activePlayer.id, hp || 30)}
          onOpenQRScanner={() => {
            setIsReserveModalOpen(false);
            setIsReserveQRScannerOpen(true);
          }}
        />

        {/* Fate / Chance Card Modal */}
        {(() => {
          const fateTargetPlayer = players.find(p => String(p.id) === String(fateModalPlayerId)) || activePlayer;
          return (
            <FateCardModal
              isOpen={isFateCardModalOpen}
              playMode={playDeckMode}
              initialPanel={fateModalInitialPanel}
              doublesTriggered={fateModalDoublesTriggered}
              justDrawnCard={fateModalDoublesCard}
              onClose={() => {
                const closingPendingId = activePendingFateId;
                setIsFateCardModalOpen(false);
                setFateModalPlayerId(null);
                setFateModalInitialPanel(null);
                setFateModalDoublesTriggered(false);
                setFateModalDoublesCard(null);
                setActivePendingFateId(null);
                if (closingPendingId) {
                  setGameState(prev => (prev ? {
                    ...prev,
                    pendingFateCards: (prev.pendingFateCards || []).filter(e => e && e.id !== closingPendingId)
                  } : prev));
                }
              }}
              fateCards={fateTargetPlayer?.fateCardsHand || []}
              allPlayers={players}
              currentPlayerId={fateTargetPlayer?.id}
              isMyTurn={Boolean(fateModalPlayerId) || !isCautionPlayersTurn}
              onPlayFateCard={handlePlayFateCard}
              onDrawFateCard={fateCardsEnabled ? () => handleDrawFateCard(fateTargetPlayer?.id) : null}
            />
          );
        })()}

        {/* Reserve Energy Release QR Code Scanner */}
        <QRScannerModal
          isOpen={isReserveQRScannerOpen}
          onClose={() => setIsReserveQRScannerOpen(false)}
          onScanSuccess={(redeemResult) => {
            setIsReserveQRScannerOpen(false);
            handleReleaseReserveForPlayer(activePlayer.id, redeemResult?.reserveHp || 30);
          }}
        />

        {/* Character Cards QR Code Scanner */}
        <QRScannerModal
          isOpen={isCharCardsQRScannerOpen}
          onClose={() => setIsCharCardsQRScannerOpen(false)}
          onScanSuccess={(redeemResult) => {
            setIsCharCardsQRScannerOpen(false);
            const targetChar = redeemResult?.characterId || activePlayer.characterId;
            handleReplenishMovesForPlayer(activePlayer.id, targetChar);
          }}
        />

        {/* In-Game TCG Store Modal */}
        <StoreModal
          isOpen={isStoreOpen}
          onClose={() => setIsStoreOpen(false)}
          userProfile={gameState?.currentUser || null}
          onPurchaseComplete={() => {
            handleReplenishMovesForPlayer(activePlayer.id, activePlayer.characterId);
          }}
          initialTab="characters"
        />

        {/* Rules Chatbot In-Game Overlay */}
        {showRulesChatOverlay && (
          <div className="arena-modal-backdrop" onClick={() => setShowRulesChatOverlay(false)}>
            <div
              className="arena-modal-card"
              onClick={(e) => e.stopPropagation()}
              style={{ width: '92%', maxWidth: '900px', height: '85vh', padding: '0', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
              <Chat onBack={() => setShowRulesChatOverlay(false)} isOverlay={true} />
            </div>
          </div>
        )}

        {/* Full History Modal */}
        {showFullHistoryModal && (
          <div className="arena-modal-backdrop" onClick={() => setShowFullHistoryModal(false)}>
            <div className="arena-modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header-row">
                <div className="modal-title-wrap">
                  <ScrollText size={20} color="var(--neon-cyan)" />
                  <h3>COMPLETE MATCH LOG</h3>
                </div>
                <button className="btn-close-modal" onClick={() => setShowFullHistoryModal(false)}>
                  <X size={18} />
                </button>
              </div>

              <div className="full-history-list">
                {matchLogs.map((log, i) => (
                  <div key={i} className="full-history-item">
                    <span className="f-turn">Turn {log.turn}</span>
                    <strong className="f-actor">{log.actor}</strong>
                    <span className="f-action">{log.action}</span>
                    {log.amount && <span className="f-amount">{log.amount}</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Player Modals & Overlays */}
        {showCharacterCardModal && (
          <CharacterCardModal
            characterId={activePlayer.characterId}
            onClose={() => setShowCharacterCardModal(false)}
          />
        )}
        {showCardZoneModal && (
          <CardZoneModal
            player={activePlayer}
            onClose={() => setShowCardZoneModal(false)}
          />
        )}

        {/* Discard Modal */}
        {showDiscardModal && (
          <div className="arena-modal-backdrop" onClick={() => setShowDiscardModal(false)}>
            <div className="arena-modal-card card-zone-full-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header-row">
                <div className="modal-title-wrap">
                  <Trash2 size={20} color="var(--neon-gold)" />
                  <h3>DISCARD ACTION CARD</h3>
                </div>
                <button className="btn-close-modal" onClick={() => setShowDiscardModal(false)}>
                  <X size={18} />
                </button>
              </div>

              <div style={{ padding: '16px', color: 'rgba(255,255,255,0.8)', fontSize: '0.9rem', textAlign: 'center', marginBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <p>Select a card to discard. You will draw a new card to replace it, and your turn will end.</p>
              </div>

              <div className="modal-cards-grid-10">
                {(activePlayer.actionCardsHand || []).map(card => (
                  <div
                    key={card.instanceId}
                    className="modal-card-item"
                    style={{ borderColor: card.color || 'var(--neon-cyan)', cursor: 'pointer', transition: 'all 0.2s ease' }}
                    onClick={() => {
                      handleDiscardActionCard(card);
                      setShowDiscardModal(false);
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.08)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    <div className="card-icon" style={{ fontSize: '2rem', marginBottom: '8px', display: 'flex', justifyContent: 'center' }}>
                      {card.iconPath ? (
                        <img src={getAssetUrl(card.iconPath)} alt={card.name} style={{ width: '36px', height: '36px', objectFit: 'contain' }} />
                      ) : (
                        card.icon
                      )}
                    </div>
                    <div className="card-name" style={{ fontWeight: 'bold', marginBottom: '4px', fontSize: '0.9rem' }}>
                      {card.name}
                    </div>
                    <div className="card-cost" style={{ fontSize: '0.75rem', color: 'var(--neon-gold)' }}>
                      {card.costET || 0} ET
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.6)', marginTop: '6px', fontStyle: 'italic' }}>
                      Click to Discard
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ padding: '12px', textAlign: 'center', borderTop: '1px solid rgba(255,255,255,0.1)', marginTop: '16px' }}>
                <button
                  onClick={() => setShowDiscardModal(false)}
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(255,255,255,0.3)',
                    color: '#fff',
                    padding: '8px 16px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    fontWeight: 'bold'
                  }}
                >
                  CANCEL
                </button>
              </div>
            </div>
          </div>
        )}

        {showTauntModal && (
          <TauntModal
            activePlayerName={activePlayer.name}
            onClose={() => setShowTauntModal(false)}
            onTaunt={handleSendTaunt}
          />
        )}

        {/* In-Game Menu Modal */}
        {showInGameMenu && (
          <div className="arena-modal-backdrop" onClick={() => setShowInGameMenu(false)}>
            <div className="arena-modal-card in-game-menu-box" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header-row">
                <h3>MATCH MENU</h3>
                <button className="btn-close-modal" onClick={() => setShowInGameMenu(false)}>
                  <X size={18} />
                </button>
              </div>

              <div className="in-game-menu-options">
                <button
                  className="menu-opt-btn primary"
                  onClick={() => {
                    setShowInGameMenu(false);
                    setGameState({ ...gameState, winner: activePlayer });
                  }}
                >
                  <Trophy size={20} />
                  <span>DECLARE VICTORY</span>
                </button>

                <button
                  className="menu-opt-btn"
                  onClick={() => {
                    setShowInGameMenu(false);
                    setShowRulesChatOverlay(true);
                  }}
                >
                  <ScrollText size={20} />
                  <span>CHECK RULES ASSISTANT</span>
                </button>

                <button className="menu-opt-btn" onClick={onRematch}>
                  <Undo2 size={20} />
                  <span>RESTART MATCH</span>
                </button>

                <button className="menu-opt-btn" onClick={onGoToMenu}>
                  <X size={20} />
                  <span>QUIT TO MAIN MENU</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Effect details popup */}
        {selectedEffectInfo && (
          <div className="arena-modal-backdrop" onClick={() => setSelectedEffectInfo(null)}>
            <div className="arena-modal-card effect-details-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header-row">
                <h3>{selectedEffectInfo.name} ({selectedEffectInfo.count})</h3>
                <button className="btn-close-modal" onClick={() => setSelectedEffectInfo(null)}>
                  <X size={18} />
                </button>
              </div>
              <p className="effect-detail-desc">{selectedEffectInfo.desc}</p>
            </div>
          </div>
        )}

        {/* System Error Modal */}
        {systemError && (
          <div className="arena-modal-backdrop" style={{ zIndex: 9999 }} onClick={() => setSystemError(null)}>
            <div className="arena-modal-card" style={{ maxWidth: '400px', textAlign: 'center', border: '1px solid #ED1E24', boxShadow: '0 0 20px rgba(237, 30, 36, 0.4)' }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ color: '#ED1E24', marginTop: 0 }}>ACTION FAILED</h3>
              <p style={{ color: '#fff', fontSize: '0.95rem', margin: '15px 0' }}>{systemError}</p>
              <button
                className="btn-play-card-cta"
                onClick={() => setSystemError(null)}
                style={{ width: '100%', padding: '12px', marginTop: '10px', background: 'linear-gradient(90deg, #ED1E24, #ff0055)' }}
              >
                ACKNOWLEDGE
              </button>
            </div>
          </div>
        )}

        {/* Winner Screen Modal */}
        {gameState?.winner && !showReviveModal && (
          <WinnerModal
            winner={gameState.winner}
            players={players}
            turnNumber={turnNum}
            gameStats={gameState.winner.stats || {}}
            onRematch={onRematch}
            onHome={onGoToMenu}
            onContinue={() => setGameState({ ...gameState, winner: null })}
          />
        )}

        {/* End-Game Ad System Modal */}
        <AdModal
          isOpen={showEndGameAd}
          userId={activePlayer?.id}
          onClose={() => setShowEndGameAd(false)}
        />

        {/* BURN EXTINGUISH PROMPT MODAL (Official FIRE FLAME X1 & X2 rule) */}
        {activePlayer && activePlayer.burnCount > 0 && !activePlayer.isDefeated && !hasAttemptedExtinguishThisTurn && !gameState?.winner && (
          <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 11000,
            background: 'rgba(25, 5, 0, 0.92)',
            backdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}>
            <div style={{
              background: 'linear-gradient(135deg, rgba(50, 15, 5, 0.98) 0%, rgba(25, 5, 0, 0.99) 100%)',
              border: '2px solid #ff4d00',
              borderRadius: '16px',
              padding: '32px 36px',
              maxWidth: '460px',
              width: '100%',
              textAlign: 'center',
              boxShadow: '0 0 50px rgba(255, 77, 0, 0.55)',
              fontFamily: 'Barlow Condensed, sans-serif'
            }}>
              <div style={{ marginBottom: '8px', display: 'flex', justifyContent: 'center' }}>
                <ElementIcon element="Fire" size={54} />
              </div>
              <h2 style={{
                color: '#ff7700',
                fontSize: '2.2rem',
                fontFamily: 'Bebas Neue, sans-serif',
                letterSpacing: '1.5px',
                margin: '0 0 8px 0',
                textShadow: '0 0 20px rgba(255, 77, 0, 0.8)'
              }}>
                EXTINGUISH FIRE FLAME
              </h2>
              <div style={{
                background: 'rgba(255, 77, 0, 0.14)',
                border: '1px solid rgba(255, 77, 0, 0.45)',
                borderRadius: '10px',
                padding: '14px 18px',
                margin: '0 0 16px 0',
                color: '#fff',
                fontSize: '1.15rem',
                fontWeight: '600',
                fontStyle: 'italic',
                lineHeight: '1.4'
              }}>
                “To extinguish the fire flame damages, a player must roll double digits on the dice.”
              </div>
              <p style={{
                color: 'rgba(255, 255, 255, 0.85)',
                fontSize: '1rem',
                margin: '0 0 20px 0',
                lineHeight: '1.4'
              }}>
                <strong>{activePlayer.name}</strong> is burning from Fire Flame (-{(activePlayer.burnCount || 1) * 10} HP/turn)!
                <br />
                Choose <strong>Continue</strong> to roll the dice, or <strong>Ignore</strong> to skip.
                <br />
                <span style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)' }}>This note will continue to pop up until the flame is extinguished.</span>
              </p>

              {(isExtinguishRolling || extinguishDice) && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '18px',
                  margin: '16px 0'
                }}>
                  <CanvasPipDie value={extinguishDice?.[0] || 1} theme="red" isRolling={isExtinguishRolling} size={68} />
                  <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '1.8rem', fontWeight: '900' }}>+</span>
                  <CanvasPipDie value={extinguishDice?.[1] || 1} theme="red" isRolling={isExtinguishRolling} size={68} />
                </div>
              )}

              {extinguishResult && (
                <div style={{
                  padding: '12px 18px',
                  borderRadius: '10px',
                  margin: '16px 0',
                  fontSize: '1.1rem',
                  fontWeight: '900',
                  letterSpacing: '1px',
                  background: extinguishResult.success ? 'rgba(0, 255, 128, 0.15)' : 'rgba(255, 77, 0, 0.15)',
                  border: extinguishResult.success ? '1px solid #00ff80' : '1px solid #ff4d00',
                  color: extinguishResult.success ? '#00ff80' : '#ff4d00'
                }}>
                  {extinguishResult.success
                    ? '💧 DOUBLES! FLAME EXTINGUISHED! (0 HP DAMAGE)'
                    : `🔥 NO DOUBLES! SUFFERED -${extinguishResult.damage} HP BURN DAMAGE!`}
                </div>
              )}

              {!extinguishResult && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <button
                    onClick={handleRollExtinguishFire}
                    disabled={isExtinguishRolling}
                    style={{
                      width: '100%',
                      background: isExtinguishRolling ? '#666' : 'linear-gradient(90deg, #ff4d00 0%, #ff8800 100%)',
                      border: 'none',
                      color: '#fff',
                      padding: '14px 20px',
                      borderRadius: '12px',
                      fontSize: '1.2rem',
                      fontWeight: '900',
                      fontFamily: 'Bebas Neue, sans-serif',
                      letterSpacing: '1px',
                      cursor: isExtinguishRolling ? 'wait' : 'pointer',
                      boxShadow: '0 0 20px rgba(255, 77, 0, 0.6)'
                    }}
                  >
                    {isExtinguishRolling ? '🎲 ROLLING DICE...' : 'CONTINUE (ROLL DICE)'}
                  </button>
                  <button
                    onClick={handleSkipExtinguishFire}
                    disabled={isExtinguishRolling}
                    style={{
                      width: '100%',
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      color: 'rgba(255, 255, 255, 0.7)',
                      padding: '10px 16px',
                      borderRadius: '10px',
                      fontSize: '0.95rem',
                      fontWeight: '700',
                      cursor: isExtinguishRolling ? 'not-allowed' : 'pointer'
                    }}
                  >
                    IGNORE (TAKE -{(activePlayer.burnCount || 1) * 10} HP & CONTINUE BURNING)
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* REVIVE Modal */}
        <ReviveModal
          isOpen={showReviveModal}
          playerName={reviveModalData.playerName}
          reviveHP={reviveModalData.reviveHP}
          maxHP={reviveModalData.maxHP}
          onAccept={handleReviveAccept}
          onReject={handleReviveReject}
        />

        {/* X-CHANGE Modal */}
        <XChangeModal
          isOpen={showXChangeModal}
          xChangeType={xChangeModalData.xChangeType}
          attackerHand={xChangeModalData.attackerHand}
          defenderHand={xChangeModalData.defenderHand}
          defenderName={xChangeModalData.defenderName}
          onConfirm={handleXChangeConfirm}
          onCancel={handleXChangeCancel}
        />

        {/* Soul Alliance Trade Modal */}
        <SoulAllianceTradeModal
          isOpen={showTradeModal}
          playerName={tradeModalData.playerName}
          allyName={tradeModalData.allyName}
          playerHand={tradeModalData.playerHand}
          playerEnergyTokens={tradeModalData.playerEnergyTokens}
          onTrade={handleTradeConfirm}
          onCancel={handleTradeCancel}
        />

        {/* Mechanics of Exiles & The Empire Era Modals (Nov 21, 2026) */}
        <ReviveOfferModal
          isOpen={Boolean(reviveOfferData)}
          providerName={reviveOfferData?.providerName}
          exileName={activePlayer?.name}
          onAccept={() => {
            if (!reviveOfferData) return;
            setGameState(prev => {
              const updatedPlayers = prev.players.map(p => {
                if (p.id === activePlayer.id) {
                  return { ...p, hp: Math.max(50, Math.floor((p.maxHp || 100) * 0.5)), isDefeated: false, isExile: true };
                }
                return p;
              });
              return {
                ...prev,
                players: updatedPlayers,
                history: [`✨ [EXILE REVIVED] ${reviveOfferData.providerName} revived ${activePlayer.name} as an Exile!`, ...(prev.history || [])]
              };
            });
            setReviveOfferData(null);
            setRelationshipModalData({
              providerId: reviveOfferData.providerId,
              exileId: activePlayer.id,
              isProvider: false,
              providerName: reviveOfferData.providerName,
              exileName: activePlayer.name
            });
          }}
          onDecline={() => setReviveOfferData(null)}
        />

        <RelationshipSelectModal
          isOpen={Boolean(relationshipModalData)}
          partnerName={relationshipModalData?.isProvider ? relationshipModalData?.exileName : relationshipModalData?.providerName}
          partnerRole={relationshipModalData?.isProvider ? 'Exile' : 'Reviver'}
          isProvider={Boolean(relationshipModalData?.isProvider)}
          onSelectRelationship={(relType, options = {}) => {
            if (!relationshipModalData) return;
            const { providerId, exileId } = relationshipModalData;
            setGameState(prev => {
              const pChar = prev.players.find(p => p.id === providerId);
              const eChar = prev.players.find(p => p.id === exileId);
              if (!pChar || !eChar) return prev;
              const { updatedProvider, updatedExile } = createExileRelationship(pChar, eChar, relType, options);
              const updatedPlayers = prev.players.map(p => {
                if (p.id === providerId) return updatedProvider;
                if (p.id === exileId) return updatedExile;
                return p;
              });
              return {
                ...prev,
                players: updatedPlayers,
                history: [`👑 [EMPIRE ERA] Status established: ${pChar.name} & ${eChar.name} are now ${relType}!`, ...(prev.history || [])]
              };
            });
            setRelationshipModalData(null);
          }}
          onCancel={() => setRelationshipModalData(null)}
        />

        <MasterCommandModal
          isOpen={isMasterCommandOpen}
          servantName={players.find(p => p.id === activePlayer?.servantId || p.id === activePlayer?.relationshipPartnerId)?.name || 'Servant'}
          opponents={nonDefeatedOpponents.map(p => ({ id: p.id, name: p.name, hp: p.hp }))}
          onIssueCommand={(cmdData) => {
            setGameState(prev => {
              const updatedPlayers = prev.players.map(p => {
                if (p.id === activePlayer.servantId || p.id === activePlayer.relationshipPartnerId) {
                  return { ...p, masterMandate: { ...cmdData, issuedTurn: prev.turnNumber || 1 } };
                }
                return p;
              });
              return {
                ...prev,
                players: updatedPlayers,
                history: [`📜 [MASTER MANDATE] ${activePlayer.name} ordered servant to ${cmdData.commandType}!`, ...(prev.history || [])]
              };
            });
            setIsMasterCommandOpen(false);
          }}
          onClose={() => setIsMasterCommandOpen(false)}
        />

        {/* Level Requirement Modal */}
        <LevelRequirementModal
          isOpen={showLevelReqModal}
          cardName={levelReqModalData.cardName}
          currentLevel={levelReqModalData.currentLevel}
          requiredLevel={levelReqModalData.requiredLevel}
          nextSteps={levelReqModalData.nextSteps}
          onClose={() => setShowLevelReqModal(false)}
        />

        {/* Secret Alliance Invite Modal - Only shown to potential ally, not to sender */}
        {pendingAllianceInvite && activePlayer.id === pendingAllianceInvite.toPlayerId && (
          <div className="alliance-notification-overlay">
            <div className="alliance-notification-box">
              <div className="notification-content">
                <span className="notification-icon">🤝</span>
                <p className="notification-text">
                  <strong>{pendingAllianceInvite.fromPlayerName}</strong> sent you a secret alliance invite!
                </p>
              </div>
              <div className="notification-buttons">
                <button
                  className="notification-btn decline"
                  onClick={handleDeclineAllianceInvite}
                >
                  Decline
                </button>
                <button
                  className="notification-btn accept"
                  onClick={handleAcceptAllianceInvite}
                >
                  Accept
                </button>
              </div>

              <style jsx>{`
                .alliance-notification-overlay {
                  position: fixed;
                  top: 20px;
                  right: 20px;
                  z-index: 10000;
                  animation: slideIn 0.3s ease-out;
                }

                @keyframes slideIn {
                  from {
                    transform: translateX(400px);
                    opacity: 0;
                  }
                  to {
                    transform: translateX(0);
                    opacity: 1;
                  }
                }

                .alliance-notification-box {
                  background: linear-gradient(135deg, rgba(157, 78, 221, 0.95) 0%, rgba(157, 78, 221, 0.85) 100%);
                  border: 2px solid #9d4edd;
                  border-radius: 10px;
                  padding: 16px;
                  box-shadow: 0 0 30px rgba(157, 78, 221, 0.6);
                  min-width: 300px;
                  max-width: 350px;
                }

                .notification-content {
                  display: flex;
                  align-items: center;
                  gap: 12px;
                  margin-bottom: 12px;
                  padding-bottom: 12px;
                  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
                }

                .notification-icon {
                  font-size: 28px;
                }

                .notification-text {
                  margin: 0;
                  color: #fff;
                  font-size: 14px;
                  font-weight: 500;
                }

                .notification-text strong {
                  color: #39ff14;
                }

                .notification-buttons {
                  display: flex;
                  gap: 8px;
                }

                .notification-btn {
                  flex: 1;
                  padding: 10px;
                  border: none;
                  border-radius: 6px;
                  font-weight: bold;
                  cursor: pointer;
                  transition: all 0.3s ease;
                  font-size: 13px;
                  text-transform: uppercase;
                  letter-spacing: 0.5px;
                }

                .notification-btn.decline {
                  background: rgba(255, 255, 255, 0.1);
                  color: rgba(255, 255, 255, 0.8);
                  border: 1px solid rgba(255, 255, 255, 0.3);
                }

                .notification-btn.decline:hover {
                  background: rgba(255, 255, 255, 0.2);
                }

                .notification-btn.accept {
                  background: #39ff14;
                  color: #000;
                  border: 1px solid #39ff14;
                }

                .notification-btn.accept:hover {
                  box-shadow: 0 0 15px rgba(57, 255, 20, 0.6);
                }
              `}</style>
            </div>
          </div>
        )}

        {/* Secret Alliance Invite Modal */}
        {showSecretAllianceInviteModal && (
          <SecretAllianceInviteModal
            isOpen={showSecretAllianceInviteModal}
            activePlayer={activePlayer}
            allPlayers={players}
            onSendInvite={handleSendAllianceInvite}
            onCancel={() => {
              setShowSecretAllianceInviteModal(false);
              setPreselectedAllianceTargetId(null); // FIX #4: Clear preselection on cancel
            }}
            existingAlliance={
              activePlayer.allianceId
                ? {
                  id: activePlayer.allianceId,
                  allyName: players.find(p => p.id === activePlayer.alliedWith)?.name,
                  turnsRemaining: 1
                }
                : null
            }
            preselectedTargetId={preselectedAllianceTargetId}
          />
        )}

        {/* Alliance Chat Modal */}
        {showAllianceChatModal && activeAlliance && (
          <AllianceChatModal
            isOpen={showAllianceChatModal}
            player1={{ id: activeAlliance.player1Id, name: activeAlliance.player1Name }}
            player2={{ id: activeAlliance.player2Id, name: activeAlliance.player2Name }}
            currentPlayerId={activePlayer.id}
            chatHistory={allianceChatHistory}
            selectedTerms={selectedAllianceTerms}
            confirmationStatus={allianceConfirmations}
            onSendMessage={handleSendAllianceChatMessage}
            onSelectTerm={handleSelectAllianceTerm}
            onRemoveTerm={handleRemoveAllianceTerm}
            onConfirmAgreement={handleConfirmAllianceAgreement}
            onCancel={handleCancelAllianceFormation}
          />
        )}
      </div>
      {/* Floating Draggable Music Player (Outside frame for 1:1 viewport tracking & no End Turn overlap) */}
      <MusicPlayer />
    </div>
  );
}



