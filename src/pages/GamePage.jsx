import React, { useState, useEffect, useRef } from 'react';
import { Trophy, Settings, RotateCcw, X } from 'lucide-react';
import LoadingScreen from '../game/components/LoadingScreen';
import MainMenu from '../game/components/MainMenu';
import GameSetup from '../game/components/GameSetup';
import BattleArena from '../game/components/BattleArena';
import ReconnectModal from '../game/components/ReconnectModal';
import { Chat } from '../App';
import { createInitialGameState } from '../game/utils/gameEngine';
import { CHARACTERS } from '../game/data/characters';
import { soundFX } from '../game/utils/audio';
import { useNavigate } from 'react-router-dom';
import { ScaleWrapper } from '../components/ScaleWrapper';
import { authService } from '../services/authService.js';
import { characterLicenseService, FREE_USAGE_LIMIT } from '../services/characterLicenseService.js';
import CharacterUnlockModal from '../components/CharacterUnlockModal.jsx';
import { updateGameRoom } from '../services/roomService.js';

export default function GamePage() {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('menu');
  const [rulesReturnTab, setRulesReturnTab] = useState('menu');
  const [gameState, setGameState] = useState(null);
  const [historyStack, setHistoryStack] = useState([]);
  const [tvMode, setTvMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showNewMatchModal, setShowNewMatchModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [showReconnectModal, setShowReconnectModal] = useState(false); // Only show for multiplayer modes
  const [lockedCharacterForModal, setLockedCharacterForModal] = useState(null);
  const [activeRoomCode, setActiveRoomCode] = useState(null);
  const hasLoggedWinnerRef = useRef(false);

  React.useEffect(() => {
    // Load authenticated user for DB writes
    authService.getCurrentUser().then((user) => {
      if (user) setCurrentUser(user);
    });
  }, []);

  // Log local game winner to DB whenever winner is set
  React.useEffect(() => {
    if (!gameState?.winner || hasLoggedWinnerRef.current) return;
    hasLoggedWinnerRef.current = true;
    const winner = gameState.winner;
    const players = gameState.players || [];

    const doLog = async () => {
      try {
        await authService.logMatchResult({
          roomCode: activeRoomCode || gameState?.roomCode || ('LOCAL_' + Date.now().toString(36).toUpperCase()),
          winnerId: currentUser?.id || null,
          winnerName: winner.name || 'Player',
          playerIds: [],
          playerNames: players.map(p => p.name || 'Player'),
          gameMode: activeRoomCode ? 'score_calculator' : 'local',
          crystalsAwarded: 1
        });
        authService.pruneOldMatchRecords(25);
        if (currentUser?.id) {
          const isWinner = players[0]?.id === winner.id || players[0]?.name === winner.name;
          await authService.savePlayerMatchResult(currentUser.id, {
            won: isWinner,
            crystalsDelta: isWinner ? 2 : 0,
            goldDelta: isWinner ? 100 : 40,
            appSource: 'companion_hub'
          });
        }
      } catch (e) {
        console.warn('GamePage: Failed to log local match to DB:', e);
      }
    };
    doLog();
  }, [gameState?.winner, currentUser]);

  React.useEffect(() => {
    const handleFsChange = () => {
      const isFs = !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      );
      setIsFullscreen(isFs);
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    document.addEventListener('mozfullscreenchange', handleFsChange);
    document.addEventListener('MSFullscreenChange', handleFsChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
      document.removeEventListener('mozfullscreenchange', handleFsChange);
      document.removeEventListener('MSFullscreenChange', handleFsChange);
    };
  }, []);

  React.useLayoutEffect(() => {
    try {
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    } catch (e) {}
  }, [activeTab]);

  // Orientation managed by activeTab useEffect

  const handleToggleFullscreen = () => {
    soundFX.playMenuHover();
    if (!document.fullscreenElement && !document.webkitFullscreenElement && !document.mozFullscreenElement && !document.msFullscreenElement) {
      const docEl = document.documentElement;
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen().catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      } else if (docEl.mozRequestFullScreen) {
        docEl.mozRequestFullScreen();
      } else if (docEl.msRequestFullscreen) {
        docEl.msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
    }
  };

  const handleStartGame = ({ players, direction, turnTimerDuration = 60, roomCode = null, fateCardsEnabled = true, cardPlayMode = null }) => {
    // Record match usage for each participating character (players can play characters unlimited times)
    players.forEach(p => {
      characterLicenseService.recordMatchUse(currentUser?.id, p.characterId);
    });

    hasLoggedWinnerRef.current = false;
    const initialState = createInitialGameState(players);
    initialState.players = (initialState.players || []).map((p, idx) => ({
      ...p,
      isCaptain: idx === 0 && !p.isCautionMode && !p.isRemote ? true : Boolean(p.isCaptain)
    }));
    initialState.cautionPlayerIds = initialState.players
      .filter(p => p && (p.isCautionMode || p.isRemote))
      .map(p => String(p.id));
    initialState.turn = initialState.players[initialState.activePlayerIndex || 0]?.id || initialState.players[0]?.id;
    initialState.direction = direction;
    initialState.turnDuration = turnTimerDuration;
    initialState.fateCardsEnabled = fateCardsEnabled !== false;
    if (cardPlayMode === 'physical' || cardPlayMode === 'digital') {
      initialState.cardPlayMode = cardPlayMode;
    }
    initialState.status = 'active';
    initialState.isLocked = true;
    initialState.lastCaptainSyncAt = Date.now();
    initialState.maxPlayers = Object.keys(CHARACTERS).length;
    setActiveRoomCode(roomCode);
    if (roomCode) {
      updateGameRoom(roomCode, initialState).catch(() => {});
    }
    setGameState(initialState);
    setHistoryStack([]);
    setActiveTab('arena');
  };

  // Quick 1v1 Duel Mode — name from DB profile, localStorage only as last resort
  const handleStartQuickDuel = () => {
    hasLoggedWinnerRef.current = false;
    const playerName = currentUser
      ? (currentUser.user_metadata?.username || currentUser.email?.split('@')[0] || 'Player 1')
      : (() => { try { return localStorage.getItem('tcg_warrior_username') || 'Player 1'; } catch { return 'Player 1'; } })();

    // Check if player has any playable character available
    if (!characterLicenseService.hasAnyPlayableCharacterSync(currentUser?.id)) {
      soundFX.playMenuHover();
      setLockedCharacterForModal('chynaman');
      return;
    }

    // Prefer chynaman if playable, else fallback to first available character
    let p1Char = 'chynaman';
    const chynaLic = characterLicenseService.getLicenseSync(currentUser?.id, 'chynaman');
    if (!chynaLic.canPlay) {
      p1Char = characterLicenseService.getFirstPlayableCharacter(currentUser?.id) || 'chynaman';
    }

    const duelPlayers = [
      { name: playerName, characterId: p1Char, startingHP: CHARACTERS[p1Char]?.baseHP || 100, startingET: 5, startingCrystals: 2 },
      { name: 'Player 2', characterId: 'bee', startingHP: CHARACTERS['bee']?.baseHP || 100, startingET: 5, startingCrystals: 2 }
    ];
    handleStartGame({ players: duelPlayers, direction: 'clockwise', turnTimerDuration: 60 });
  };

  const handleOpenNewMatchDialog = () => {
    setShowNewMatchModal(true);
  };

  const handleConfirmReturnToSetup = () => {
    setGameState(null);
    setHistoryStack([]);
    setShowNewMatchModal(false);
    setActiveTab('setup');
  };

  const handleQuickRestartSamePlayers = () => {
    if (!gameState) return;
    const rematchPlayers = gameState.players.map((p) => ({
      name: p.name,
      characterId: p.characterId,
      startingHP: CHARACTERS[p.characterId]?.baseHP || 100,
      startingET: 5,
      startingCrystals: gameState.players.length === 2 ? 2 : 1
    }));
    setShowNewMatchModal(false);
    handleStartGame({
      players: rematchPlayers,
      direction: gameState.direction || 'clockwise',
      fateCardsEnabled: gameState.fateCardsEnabled !== false,
      cardPlayMode: gameState.cardPlayMode || null
    });
  };

  const handleDeclareWinner = () => {
    if (!gameState || !gameState.players.length) return;
    // Find player with highest crystals, then highest HP
    const sorted = [...gameState.players].sort((a, b) => (b.crystals - a.crystals) || (b.hp - a.hp));
    const winner = sorted[0];
    setShowNewMatchModal(false);
    setGameState({ ...gameState, winner });
  };

  const handleRematch = () => {
    if (!gameState) return;
    const rematchPlayers = gameState.players.map((p) => ({
      name: p.name,
      characterId: p.characterId,
      startingHP: CHARACTERS[p.characterId]?.baseHP || 100,
      startingET: 5,
      startingCrystals: gameState.players.length === 2 ? 2 : 1
    }));
    handleStartGame({
      players: rematchPlayers,
      direction: gameState.direction || 'clockwise',
      fateCardsEnabled: gameState.fateCardsEnabled !== false,
      cardPlayMode: gameState.cardPlayMode || null
    });
  };

  const handleOpenRules = () => {
    soundFX.playCard();
    setRulesReturnTab(activeTab);
    setActiveTab('rules');
  };

  const handleGoToMenu = () => {
    setGameState(null);
    setShowNewMatchModal(false);
    setActiveTab('menu');
  };

  const handleReconnectRoom = (roomData) => {
    // Load the fetched game state and set active tab to arena
    setGameState(roomData.gameState);
    setHistoryStack([]);
    setShowReconnectModal(false);
    setActiveTab('arena');
  };

  // 1. Initial Arcade Game Loading Screen
  if (isLoading) {
    return (
      <div className={`app-shell ${tvMode ? 'tv-mode-active' : ''} ${isFullscreen ? 'fullscreen-mode-active' : ''}`}>
        <ScaleWrapper targetWidth={1920} targetHeight={1080}>
          <main className="main-content-viewport" style={{ position: 'absolute', inset: 0 }}>
            <LoadingScreen onComplete={() => setIsLoading(false)} />
          </main>
        </ScaleWrapper>
      </div>
    );
  }

  return (
    <div className={`app-shell ${tvMode ? 'tv-mode-active' : ''} ${isFullscreen ? 'fullscreen-mode-active' : ''}`}>
      <div className="rotate-device-overlay">
        <div className="rotate-content">
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="rotate-icon"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.59-9.21l5.6 5.6"/></svg>
          <h2>Please Rotate Your Device</h2>
          <p>This game is best experienced in landscape mode.</p>
        </div>
      </div>
      <div className="webgl-canvas-frame landscape-mode">
      <ScaleWrapper targetWidth={1920} targetHeight={1080}>
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <button 
        onClick={() => { soundFX.stopBGM(); navigate('/'); }} 
        style={{
          position: 'absolute',
          top: '14px',
          right: '18px',
          zIndex: 9999,
          width: '32px',
          height: '32px',
          borderRadius: '50%',
          background: 'var(--button-bg-dark)',
          border: '1px solid var(--button-border-cyan)',
          color: 'var(--text-main)',
          fontSize: '1.2rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 2px 10px rgba(0,0,0,0.5)',
          transition: 'all 0.2s ease'
        }}
        title="Exit to Hub"
      >
        ×
      </button>
      <main className="main-content-viewport" style={{ position: 'absolute', inset: 0 }}>
        {/* Reconnect Modal (shown only for multiplayer modes) */}
        {showReconnectModal && (activeTab === 'arena' || activeTab === 'battle') && (
          <ReconnectModal
            onRoomFound={handleReconnectRoom}
            onClose={() => setShowReconnectModal(false)}
          />
        )}

        {/* Main Menu Screen (Page 7) */}
        {activeTab === 'menu' && (
          <MainMenu
            onStartCustomGame={() => {
              if (!characterLicenseService.hasAnyPlayableCharacterSync(currentUser?.id)) {
                soundFX.playMenuHover();
                setLockedCharacterForModal('chynaman');
                return;
              }
              setActiveTab('setup');
            }}
            onStartQuickDuel={handleStartQuickDuel}
            onOpenRules={handleOpenRules}
            tvMode={tvMode}
            setTvMode={setTvMode}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            isMuted={isMuted}
            onToggleMute={() => {
              const muted = soundFX.toggleMute();
              setIsMuted(muted);
            }}
          />
        )}

        {/* Game Setup Screen (Page 8 Top) */}
        {activeTab === 'setup' && (
          <GameSetup
            onStartGame={handleStartGame}
            onBack={() => setActiveTab('menu')}
          />
        )}

        {/* Live Match Battle Arena (Page 8 Bottom) */}
        {activeTab === 'arena' && gameState && (
          <BattleArena
            gameState={gameState}
            setGameState={setGameState}
            initialRoomCode={activeRoomCode}
            historyStack={historyStack}
            setHistoryStack={setHistoryStack}
            tvMode={tvMode}
            setTvMode={setTvMode}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            isMuted={isMuted}
            setIsMuted={setIsMuted}
            onRematch={handleRematch}
            onOpenNewMatch={handleOpenNewMatchDialog}
            onOpenRules={handleOpenRules}
            onGoToMenu={handleGoToMenu}
            onGoToMainHub={() => { soundFX.stopBGM(); navigate('/'); }}
          />
        )}

        {/* Rules Chatbot Overlay */}
        {activeTab === 'rules' && (
          <div style={{ position: 'fixed', top: '5%', left: '5%', width: '90%', height: '90%', zIndex: 999999, borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--neon-cyan)', background: 'var(--bg-deep)', boxShadow: '0 0 30px rgba(0,240,255,0.2)' }}>
            <Chat onBack={() => setActiveTab(rulesReturnTab || 'menu')} isOverlay={true} />
          </div>
        )}
      </main>

      {/* End Match / Reset Confirmation Modal */}
      {showNewMatchModal && (
        <div className="pdf-modal-backdrop">
          <div className="pdf-dialog-card">
            <div className="pdf-dialog-header">
              <div className="header-title-box">
                <h2>MATCH</h2>
              </div>
              <button className="btn-close" onClick={() => setShowNewMatchModal(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="pdf-dialog-body">
              <div className="dialog-options-list icon-card-grid">
                <button className="dialog-opt-card primary" onClick={handleDeclareWinner}>
                  <Trophy size={26} />
                  <strong>WINNER</strong>
                </button>

                <button className="dialog-opt-card" onClick={handleQuickRestartSamePlayers}>
                  <RotateCcw size={26} />
                  <strong>REMATCH</strong>
                </button>

                <button className="dialog-opt-card" onClick={handleConfirmReturnToSetup}>
                  <Settings size={26} />
                  <strong>SETUP</strong>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Character Unlock Modal (Store buy, QR scan, Admin grant) */}
      <CharacterUnlockModal
        isOpen={Boolean(lockedCharacterForModal)}
        onClose={() => setLockedCharacterForModal(null)}
        characterId={lockedCharacterForModal}
        userId={currentUser?.id}
        userProfile={currentUser}
        onUnlockSuccess={() => {
          setLockedCharacterForModal(null);
        }}
      />
    </div>
      </ScaleWrapper>
    </div>
    </div>
  );
}

