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
  Sparkles, 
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
  subscribeToGameRoom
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

    // Check PRO / Premium / VIP status:
    // If user has PRO subscription or is admin, all 7 characters are unlocked!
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
        const char = verified[0];
        setPlayerHP(char.baseHP || 100);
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

  // When selected character changes, update default HP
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
      // 1. Primary: Connect to Score Calculator Room (active_game_rooms)
      const roomRes = await fetchGameRoom(cleanCode);
      if (roomRes && roomRes.gameState) {
        setConnectedRoomCode(cleanCode);
        setRoomGameState(roomRes.gameState);
        setLinkedRoomPlayerId(resolveMatchedPlayerId(roomRes.gameState, selectedCharacterId));
        setActiveSession(null);
        setIsJoined(true);
        setSyncStatus(`Connected to Score Calculator Room #${cleanCode} (View-Only Live Sync)`);
        soundFX?.playPowerUp?.();
        setIsSyncing(false);
        return;
      }

      // 2. Fallback: Legacy Caution Session
      const session = await fetchSessionByCode(cleanCode);
      if (session) {
        setActiveSession(session);
        setConnectedRoomCode(null);
        setRoomGameState(null);
        const scores = await fetchSessionScores(session.id);
        setSessionScores(scores);
        setIsJoined(true);
        setSyncStatus(`Connected to Captain's Session #${session.code} (View-Only)`);
        soundFX?.playPowerUp?.();
        setIsSyncing(false);
        return;
      }

      setSyncStatus(roomRes?.error || 'Room not found. Verify the Room Code with the Host / Captain.');
    } catch (err) {
      setSyncStatus(`Connection failed: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Realtime subscription + 4s polling fallback while connected to Score Calculator room
  useEffect(() => {
    if (!isJoined || !connectedRoomCode) return;

    const unsub = subscribeToGameRoom(connectedRoomCode, (updatedState) => {
      setRoomGameState(updatedState);
      setSyncStatus(`Synced live with Room #${connectedRoomCode}`);
    });

    const pollInterval = setInterval(async () => {
      try {
        const res = await fetchGameRoom(connectedRoomCode);
        if (res?.gameState) {
          setRoomGameState(res.gameState);
        }
      } catch (e) {}
    }, 4000);

    return () => {
      unsub?.();
      clearInterval(pollInterval);
    };
  }, [isJoined, connectedRoomCode]);

  // Realtime subscription for legacy Caution Session fallback
  useEffect(() => {
    if (!isJoined || !activeSession?.id) return;
    const unsub = subscribeToSessionScores(activeSession.id, async () => {
      const scores = await fetchSessionScores(activeSession.id);
      setSessionScores(scores);
    });
    return () => unsub?.();
  }, [isJoined, activeSession?.id]);

  // Re-match player slot when recovered character changes
  useEffect(() => {
    if (roomGameState && selectedCharacterId) {
      setLinkedRoomPlayerId(prev => prev || resolveMatchedPlayerId(roomGameState, selectedCharacterId));
    }
  }, [selectedCharacterId, roomGameState]);

  const selectedChar = CHARACTERS[selectedCharacterId] || ownedCards[0] || null;

  return (
    <div className="caution-container">
      {/* Background Ambient Neon */}
      <div className="caution-bg-glow-orange"></div>
      <div className="caution-bg-glow-cyan"></div>

      {/* STICKY ACCESSIBLE HEADER */}
      <header className="caution-header">
        <button 
          className="caution-back-btn" 
          onClick={() => {
            soundFX?.playMenuSelect?.();
            navigate('/');
          }}
          title="Return to Main Hub"
        >
          <ArrowLeft size={18} />
          <span>EXIT TO HUB</span>
        </button>

        <div className="caution-title-group">
          <div className="caution-title">
            <AlertTriangle size={24} color="#ffaa33" />
            <span>SINGLE PLAYER - CAUTION MODE</span>
          </div>
          <div className="caution-subtitle">
            Digital Card Recovery · Hybrid Match Session Sync
          </div>
        </div>

        {/* Balance spacer */}
        <div style={{ width: '90px' }} className="caution-header-spacer"></div>
      </header>

      {/* Main Content Area */}
      <main className="caution-content-area">
        <div className="caution-card">
          {/* 1. Loading State */}
          {isLoadingPurchases ? (
            <div style={{ textAlign: 'center', padding: '40px 20px' }}>
              <RefreshCw size={36} color="#ffaa33" style={{ animation: 'spin 1.5s linear infinite' }} />
              <h3 style={{ color: '#ffaa33', fontSize: '1.3rem', marginTop: '16px' }}>
                VERIFYING PURCHASE RECORDS...
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
                Checking account for registered physical and digital cards.
              </p>
            </div>
          ) : ownedCards.length === 0 ? (
            /* 2. NO PURCHASE FOUND -> CANNOT PLAY WITHOUT VERIFIED CARD */
            <div style={{ textAlign: 'center', padding: '30px 16px' }}>
              <div style={{ display: 'inline-flex', padding: '14px', borderRadius: '50%', background: 'rgba(239, 68, 68, 0.15)', marginBottom: '16px' }}>
                <AlertTriangle size={40} color="#ef4444" />
              </div>
              <h3 style={{ fontSize: '1.4rem', fontWeight: '900', color: '#ef4444', marginBottom: '8px' }}>
                NO VERIFIED CARD FOUND
              </h3>
              <p style={{ color: '#cbd5e1', maxWidth: '600px', margin: '0 auto 16px', fontSize: '0.95rem', lineHeight: '1.5' }}>
                Caution Mode allows players who own a card physically to recover it digitally if they forget it. To enter, you must verify your physical card QR code or own a digital card license.
              </p>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  className="caution-cta-btn"
                  onClick={() => setIsQRScannerOpen(true)}
                >
                  <QrCode size={20} />
                  <span>SCAN PHYSICAL CARD QR CODE</span>
                </button>

                <button
                  className="caution-secondary-btn"
                  onClick={() => setIsStoreOpen(true)}
                >
                  <ShoppingBag size={20} />
                  <span>VISIT CARD STORE</span>
                </button>

                <button
                  className="caution-secondary-btn"
                  onClick={() => checkAccountPurchases(currentUser)}
                >
                  <RefreshCw size={18} />
                  <span>RE-CHECK</span>
                </button>
              </div>
            </div>
          ) : (
            /* 3. PURCHASE FOUND -> SHOW RECOVERED DIGITAL CARD & HYBRID GAMEPLAY */
            <div>
              <div className="caution-verify-success">
                <ShieldCheck size={24} color="#10b981" />
                <div>
                  <strong>PURCHASE VERIFIED!</strong> You own <strong>{ownedCards.length} verified card{ownedCards.length > 1 ? 's' : ''}</strong>. Your digital card is recovered and ready for hybrid play.
                </div>
              </div>

              {/* VIP / PRO Banner */}
              {(userProfile?.is_premium || userProfile?.is_pro || userProfile?.is_admin || ownedCards.length === Object.keys(CHARACTERS).length) && (
                <div style={{
                  background: 'linear-gradient(135deg, rgba(251, 200, 13, 0.15) 0%, rgba(157, 78, 221, 0.15) 100%)',
                  border: '1.5px solid #FBC80D',
                  borderRadius: '14px',
                  padding: '12px 18px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Crown size={24} color="#FBC80D" />
                    <div>
                      <div style={{ fontSize: '1rem', fontWeight: '900', color: '#FBC80D' }}>
                        👑 VIP ALL-ACCESS / FULL ROSTER UNLOCKED
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
                        All Character Cards are verified and available for Digital Recovery.
                      </div>
                    </div>
                  </div>
                  <span className="badge-digital" style={{ background: '#FBC80D', color: '#000', fontWeight: '900' }}>
                    ALL CARDS READY
                  </span>
                </div>
              )}

              {/* Multiple Cards: Pick Which Card Was Forgotten */}
              {ownedCards.length > 1 && (
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ fontSize: '0.88rem', color: '#ffaa33', fontWeight: '800', marginBottom: '8px' }}>
                    WHICH FORGOTTEN CARD DO YOU WANT TO RECOVER?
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
                          <span className="caution-char-license-badge unlocked">👑 Verified</span>

                          <div
                            className="caution-char-avatar-wrap"
                            style={{
                              border: `2px solid ${isSelected ? '#ffaa33' : (char.themeColor || '#00f0ff')}`,
                              boxShadow: isSelected ? `0 0 12px ${char.themeColor || '#ffaa33'}` : 'none'
                            }}
                          >
                            <img
                              src={getAssetUrl(char.image)}
                              alt={char.name}
                              className="caution-char-avatar-img"
                            />
                          </div>

                          <div className="caution-char-name">{char.name}</div>
                          <div className="caution-char-element-badge" style={{ color: char.themeColor || '#ffaa33', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}>
                            <ElementIcon element={char.element} size={12} />
                            <span>{char.element || 'Fighter'}</span>
                          </div>
                          <div className="caution-char-hp-pill">
                            {char.baseHP} HP
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Session Code Join Bar (To connect with Captain) */}
              <div style={{
                background: 'rgba(0, 0, 0, 0.65)',
                border: '1.5px solid rgba(255, 149, 0, 0.35)',
                borderRadius: '14px',
                padding: '14px 18px',
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Radio size={22} color={isJoined ? '#22c55e' : '#ffaa33'} />
                  <div>
                    <div style={{ fontWeight: '800', fontSize: '1rem' }}>
                      {isJoined
                        ? `Connected to Score Calculator #${connectedRoomCode || activeSession?.code} (View-Only)`
                        : 'Connect to Score Calculator via Room Code'}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                      {syncStatus || 'Enter the Room Code shown in the Host / Captain Score Calculator to view live scores and sync card history.'}
                    </div>
                  </div>
                </div>

                {!isJoined ? (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      placeholder="ROOM CODE"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      style={{
                        background: 'rgba(255, 255, 255, 0.08)',
                        border: '1.5px solid rgba(255, 149, 0, 0.5)',
                        borderRadius: '8px',
                        color: '#ffaa33',
                        padding: '8px 12px',
                        fontSize: '0.95rem',
                        letterSpacing: '2px',
                        width: '140px',
                        textAlign: 'center',
                        fontWeight: '800'
                      }}
                    />
                    <button
                      className="caution-cta-btn"
                      onClick={handleJoinSession}
                      disabled={isSyncing || !joinCode.trim()}
                      style={{ padding: '8px 18px', fontSize: '0.9rem' }}
                    >
                      JOIN
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="badge-digital" style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
                      <Lock size={14} /> Room #{connectedRoomCode || activeSession?.code} · View-Only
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
                      style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </div>

              {/* Recovered Digital Card Display & View-Only Live Score + Synced Card History */}
              {selectedChar && (() => {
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
                const cardHistoryLogs = roomGameState?.logs || [];

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div className="caution-recovered-card">
                      {/* Left Column: Wild Card Art & Badges */}
                      <div className="caution-card-preview">
                        <img
                          src={getAssetUrl(selectedChar.image)}
                          alt={selectedChar.name}
                          className="caution-card-img"
                        />
                        <div className="caution-card-name">{selectedChar.name}</div>
                        <div className="caution-card-title">{selectedChar.title}</div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', margin: '6px 0', flexWrap: 'wrap' }}>
                          <span className="badge-digital" style={{ background: 'rgba(255, 255, 255, 0.08)', borderColor: selectedChar.themeColor || '#ffaa33', color: '#fff', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px' }}>
                            <ElementIcon element={selectedChar.element} size={13} />
                            {selectedChar.element}
                          </span>
                          {selectedChar.weakness && (
                            <span className="badge-digital" style={{ background: 'rgba(239, 68, 68, 0.15)', borderColor: 'rgba(239, 68, 68, 0.5)', color: '#fca5a5', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px' }}>
                              <ElementIcon element={selectedChar.weakness} size={13} />
                              Weak: {typeof selectedChar.weakness === 'object' ? selectedChar.weakness.type : selectedChar.weakness}
                            </span>
                          )}
                        </div>

                        <span className="badge-digital" style={{ background: 'rgba(16, 185, 129, 0.2)', borderColor: '#10b981', color: '#10b981' }}>
                          👑 Recovered Digital Card
                        </span>
                      </div>

                      {/* Right Column: View-Only Live Score & Synced Status */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {/* Player Slot Selector when connected to Score Calculator */}
                        {isJoined && roomPlayers.length > 0 && (
                          <div style={{
                            background: 'rgba(0, 0, 0, 0.55)',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                            borderRadius: '12px',
                            padding: '10px 14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            flexWrap: 'wrap'
                          }}>
                            <span style={{ fontSize: '0.8rem', color: '#38bdf8', fontWeight: '800' }}>
                              TRACKING PLAYER SLOT:
                            </span>
                            <select
                              value={linkedRoomPlayerId != null ? String(linkedRoomPlayerId) : ''}
                              onChange={(e) => {
                                const matched = roomPlayers.find(p => String(p.id) === e.target.value);
                                setLinkedRoomPlayerId(matched ? matched.id : e.target.value);
                              }}
                              style={{
                                background: 'rgba(15, 23, 42, 0.95)',
                                border: '1px solid #38bdf8',
                                borderRadius: '8px',
                                color: '#fff',
                                padding: '6px 10px',
                                fontSize: '0.85rem',
                                fontWeight: '700'
                              }}
                            >
                              {roomPlayers.map(p => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.hp} HP)
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="caution-score-box">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: '#ffaa33' }}>
                            <Heart size={22} />
                            <span style={{ fontSize: '1.05rem', fontWeight: '900', letterSpacing: '0.8px' }}>
                              LIVE HIT POINTS (VIEW-ONLY)
                            </span>
                          </div>

                          <div
                            className="caution-score-number"
                            style={{ color: liveHP <= 25 ? '#ef4444' : '#ffffff' }}
                          >
                            {liveHP}
                          </div>

                          <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                            Level {liveLevel} · Base: {selectedChar.baseHP} HP · DP: -{selectedChar.defaultDP || 0} · Retreat: {selectedChar.retreatTarget || 3}+
                          </div>

                          <div style={{
                            marginTop: '12px',
                            padding: '8px 12px',
                            borderRadius: '10px',
                            background: 'rgba(255, 170, 51, 0.1)',
                            border: '1px solid rgba(255, 170, 51, 0.35)',
                            color: '#ffaa33',
                            fontSize: '0.82rem',
                            fontWeight: '700',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}>
                            <Lock size={14} />
                            <span>
                              {isJoined
                                ? 'View-Only · Score is calculated live by Host / Captain'
                                : 'Connect via Room Code above to view live Host / Captain score'}
                            </span>
                          </div>
                        </div>

                        {/* Secondary Read-Only Metrics: ET & Shield */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                          gap: '10px'
                        }}>
                          <div style={{
                            background: 'rgba(0, 0, 0, 0.55)',
                            border: '1.5px solid rgba(56, 189, 248, 0.25)',
                            borderRadius: '14px',
                            padding: '12px 16px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Zap size={20} color="#38bdf8" />
                              <span style={{ fontWeight: '800', fontSize: '0.9rem', color: '#38bdf8' }}>Energy (ET)</span>
                            </div>
                            <span style={{ fontSize: '1.4rem', fontWeight: '900' }}>{liveET}</span>
                          </div>

                          <div style={{
                            background: 'rgba(0, 0, 0, 0.55)',
                            border: '1.5px solid rgba(16, 185, 129, 0.25)',
                            borderRadius: '14px',
                            padding: '12px 16px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Shield size={20} color="#10b981" />
                              <span style={{ fontWeight: '800', fontSize: '0.9rem', color: '#10b981' }}>Shield</span>
                            </div>
                            <span style={{ fontSize: '1.4rem', fontWeight: '900' }}>{liveShield}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Combined Leaderboard & Synced Card History (Visible when connected) */}
                    {isJoined && (
                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                        gap: '14px'
                      }}>
                        {/* Combined Leaderboard */}
                        <div style={{
                          background: 'rgba(0, 0, 0, 0.55)',
                          border: '1.5px solid rgba(251, 200, 13, 0.3)',
                          borderRadius: '14px',
                          padding: '14px 16px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#FBC80D', fontWeight: '900', fontSize: '0.95rem', marginBottom: '10px' }}>
                            <Trophy size={18} />
                            <span>LIVE SCOREBOARD (VIEW-ONLY)</span>
                          </div>

                          {roomPlayers.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {[...roomPlayers].sort((a, b) => (b.hp || 0) - (a.hp || 0)).map((p, idx) => {
                                const isMe = p.id === linkedRoomPlayerId;
                                return (
                                  <div
                                    key={p.id || idx}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      padding: '8px 10px',
                                      borderRadius: '10px',
                                      background: isMe ? 'rgba(255, 170, 51, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                                      border: isMe ? '1px solid #ffaa33' : '1px solid rgba(255, 255, 255, 0.08)'
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <span style={{ fontWeight: '900', color: '#FBC80D', minWidth: '20px' }}>#{idx + 1}</span>
                                      <div>
                                        <div style={{ fontWeight: '800', fontSize: '0.88rem' }}>
                                          {p.name} {isMe ? '(YOU · DIGITAL)' : ''}
                                        </div>
                                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                                          Lvl {p.level || 1} · ⚡ {p.energyTokens || 0} ET · 🛡️ {p.shield || 0}
                                        </div>
                                      </div>
                                    </div>
                                    <div style={{ fontWeight: '900', fontSize: '1.05rem', color: (p.hp || 0) <= 25 ? '#ef4444' : '#10b981' }}>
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
                                  <strong style={{ color: '#10b981' }}>{s.score} HP</strong>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.85rem', color: '#94a3b8', padding: '12px 0' }}>
                              Waiting for Host / Captain to update player scores...
                            </div>
                          )}
                        </div>

                        {/* Synced Card History */}
                        <div style={{
                          background: 'rgba(0, 0, 0, 0.55)',
                          border: '1.5px solid rgba(56, 189, 248, 0.3)',
                          borderRadius: '14px',
                          padding: '14px 16px',
                          display: 'flex',
                          flexDirection: 'column'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#38bdf8', fontWeight: '900', fontSize: '0.95rem' }}>
                              <History size={18} />
                              <span>SYNCED CARD HISTORY</span>
                            </div>
                            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                              {cardHistoryLogs.length} events
                            </span>
                          </div>

                          <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', paddingRight: '4px' }}>
                            {cardHistoryLogs.length > 0 ? (
                              cardHistoryLogs.slice(0, 30).map((entry, idx) => {
                                if (!entry) return null;
                                const isObj = typeof entry === 'object';
                                return (
                                  <div
                                    key={(isObj && entry.id) || idx}
                                    style={{
                                      padding: '7px 10px',
                                      borderRadius: '8px',
                                      background: 'rgba(255, 255, 255, 0.04)',
                                      border: '1px solid rgba(255, 255, 255, 0.07)',
                                      fontSize: '0.8rem',
                                      lineHeight: '1.35'
                                    }}
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#ffaa33', fontWeight: '800', fontSize: '0.74rem' }}>
                                      <span>{(isObj && entry.actor) || 'Match'} {isObj && entry.turn ? `· Turn ${entry.turn}` : ''}</span>
                                      {isObj && entry.amount && <span>{entry.amount}</span>}
                                    </div>
                                    <div style={{ color: '#e2e8f0', marginTop: '2px' }}>
                                      {isObj ? (entry.action || JSON.stringify(entry)) : String(entry)}
                                    </div>
                                  </div>
                                );
                              })
                            ) : (
                              <div style={{ fontSize: '0.85rem', color: '#94a3b8', padding: '12px 0' }}>
                                No card actions recorded yet. Card plays and combat logs from the Score Calculator will sync here automatically.
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </main>

      {/* Store Modal Integration for Purchasing Character Licenses */}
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

      {/* QR Scanner Modal for Linking Physical Cards */}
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
