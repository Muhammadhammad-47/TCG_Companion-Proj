import React, { useState, useEffect } from 'react';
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
  Shield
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
  joinGameRoomAsCaution
} from '../services/roomService';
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
    const playersList = rawList.map(p => (
      p && typeof p === 'object'
        ? p
        : {
            id: p,
            characterId: gState?.characterStates?.[p]?.id || gState?.characterStates?.[p]?.characterId,
            name: gState?.playerNames?.[p] || gState?.characterStates?.[p]?.name || String(p)
          }
    ));
    const byChar = playersList.find(p => (p.characterId || p.id)?.toLowerCase() === (charId || '').toLowerCase());
    if (byChar) return byChar.id;
    const uName = (userProfile?.username || userProfile?.display_name || '').toLowerCase();
    if (uName) {
      const byName = playersList.find(p => (p.name || '').toLowerCase() === uName);
      if (byName) return byName.id;
    }
    return playersList[0]?.id ?? null;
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
        id: currentUser?.id || `caution_${Date.now()}`,
        name: userProfile?.username || userProfile?.display_name || selectedCharObj?.name || 'Remote Duelist',
        characterId: selectedCharObj?.id || 'chynaman',
        startingHP: selectedCharObj?.baseHP || 100
      };

      const joinRes = await joinGameRoomAsCaution(cleanCode, cautionPlayerPayload);
      if (joinRes && joinRes.gameState) {
        setConnectedRoomCode(cleanCode);
        setRoomGameState(joinRes.gameState);
        setLinkedRoomPlayerId(cautionPlayerPayload.id);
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

    const unsub = subscribeToGameRoom(connectedRoomCode, (updatedState) => {
      setRoomGameState(updatedState);
      setSyncStatus(`Live Sync Active · Room #${connectedRoomCode}`);
    });

    const pollInterval = setInterval(async () => {
      try {
        const res = await fetchGameRoom(connectedRoomCode);
        if (res?.gameState) {
          setRoomGameState(res.gameState);
        }
      } catch (e) {}
    }, 2000);

    return () => {
      unsub?.();
      clearInterval(pollInterval);
    };
  }, [isJoined, connectedRoomCode]);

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
    if (p && typeof p === 'object') return p;
    const cState = roomGameState?.characterStates?.[p] || {};
    return {
      id: p,
      name: roomGameState?.playerNames?.[p] || cState.name || String(p),
      characterId: cState.id || cState.characterId,
      hp: cState.hp ?? 0,
      energyTokens: cState.energyTokens ?? 0,
      shield: cState.shield ?? 0,
      level: cState.level ?? 1
    };
  });
  const matchedPlayer = roomPlayers.find(p => String(p.id) === String(linkedRoomPlayerId)) || null;
  const liveHP = matchedPlayer ? (matchedPlayer.hp ?? 0) : playerHP;
  const liveET = matchedPlayer ? (matchedPlayer.energyTokens ?? 0) : 5;
  const liveShield = matchedPlayer ? (matchedPlayer.shield ?? 0) : 0;
  const liveLevel = matchedPlayer ? (matchedPlayer.level ?? 1) : 1;
  const cardHistoryLogs = roomGameState?.logs || roomGameState?.history || [];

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

              {/* Combined Live Scoreboard (Turn Order + Active Turn) */}
              {(() => {
                const activeTurnIdx = typeof roomGameState?.activePlayerIndex === 'number'
                  ? roomGameState.activePlayerIndex
                  : -1;
                const activeTurnId = roomGameState?.turn
                  || (activeTurnIdx >= 0 && roomPlayers[activeTurnIdx] ? roomPlayers[activeTurnIdx].id : null);
                const activeTurnPlayer = roomPlayers.find(p => String(p.id) === String(activeTurnId)) || null;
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
