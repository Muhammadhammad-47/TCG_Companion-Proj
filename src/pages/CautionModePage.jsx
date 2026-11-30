import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  AlertTriangle, 
  Smartphone, 
  Users, 
  Copy, 
  Check, 
  Plus, 
  Minus, 
  ShieldCheck, 
  Lock, 
  ShoppingBag, 
  RefreshCw, 
  Trash2, 
  Zap, 
  Heart, 
  Radio,
  Shield, 
  Sparkles, 
  QrCode, 
  AlertCircle,
  Crown
} from 'lucide-react';
import './CautionModePage.css';
import { CHARACTERS, getAssetUrl } from '../game/data/characters';
import ElementIcon from '../game/components/ElementIcon';
import { characterLicenseService } from '../services/characterLicenseService';
import { authService } from '../services/authService';
import { 
  createCautionSession, 
  fetchSessionByCode, 
  fetchSessionScores, 
  upsertPlayerScore, 
  addPhysicalPlayer, 
  closeCautionSession, 
  subscribeToSessionScores,
  verifyCardPurchase
} from '../services/cautionSessionService';
import { soundFX } from '../game/utils/audio';
import { StoreModal } from '../components/StoreModal';
import QRScannerModal from '../components/QRScannerModal';

export default function CautionModePage() {
  const navigate = useNavigate();

  // Active Tab: 'player' (Digital Card Recovery) | 'captain' (Hybrid Scoreboard Host)
  const [activeTab, setActiveTab] = useState('player');

  // User details
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);

  // Purchase & Card Verification State
  const [isLoadingPurchases, setIsLoadingPurchases] = useState(true);
  const [ownedCards, setOwnedCards] = useState([]); // Array of char objects the user owns
  const [selectedCharacterId, setSelectedCharacterId] = useState(null);

  // Modals for purchasing cards or redeeming physical QR codes
  const [isStoreOpen, setIsStoreOpen] = useState(false);
  const [isQRScannerOpen, setIsQRScannerOpen] = useState(false);

  // --------------------------------------------------------------------------
  // DIGITAL PLAYER LIVE MATCH STATE
  // --------------------------------------------------------------------------
  const [joinCode, setJoinCode] = useState('');
  const [activeSession, setActiveSession] = useState(null);
  const [isJoined, setIsJoined] = useState(false);
  const [playerHP, setPlayerHP] = useState(100);
  const [playerET, setPlayerET] = useState(5);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');

  // --------------------------------------------------------------------------
  // CAPTAIN / HOST STATE
  // --------------------------------------------------------------------------
  const [captainSession, setCaptainSession] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [newPhysicalName, setNewPhysicalName] = useState('');
  const [newPhysicalScore, setNewPhysicalScore] = useState(100);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [hostError, setHostError] = useState(null);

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
      // Query all character licenses for this user
      const licenses = await characterLicenseService.getAllCharacterLicenses(uid);
      
      // Filter ONLY characters where isUnlocked === true (verified purchase or QR unlock)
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

      // If user owns cards, auto-select the first one
      if (verified.length > 0) {
        setSelectedCharacterId(prev => prev || verified[0].id);
        const char = verified[0];
        setPlayerHP(char.baseHP || 100);
      } else {
        setSelectedCharacterId(null);
      }
    } catch (err) {
      console.warn('Error checking account purchases:', err);
      // Fallback: check sync cache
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

  // Update initial HP when selected character changes
  useEffect(() => {
    if (selectedCharacterId && CHARACTERS[selectedCharacterId]) {
      setPlayerHP(CHARACTERS[selectedCharacterId].baseHP || 100);
    }
  }, [selectedCharacterId]);

  // --------------------------------------------------------------------------
  // DIGITAL PLAYER: JOIN SESSION WITH CODE
  // --------------------------------------------------------------------------
  const handleJoinSession = async () => {
    if (!joinCode.trim()) return;
    setIsSyncing(true);
    setSyncStatus('Connecting to Captain session...');

    try {
      const sess = await fetchSessionByCode(joinCode.trim());
      if (!sess) {
        setSyncStatus('Session not found or already closed.');
        setIsSyncing(false);
        return;
      }

      setActiveSession(sess);
      setIsJoined(true);
      setSyncStatus(`Joined ${sess.session_name || 'Session'}! Live score sync active.`);

      // Sync initial score
      const char = CHARACTERS[selectedCharacterId] || CHARACTERS.chynaman;
      await upsertPlayerScore({
        sessionId: sess.id,
        playerId: currentUser?.id || `digital_${Date.now()}`,
        playerName: userProfile?.username || userProfile?.display_name || 'Digital Duelist',
        characterId: char.id,
        score: playerHP,
        isDigital: true
      });
    } catch (err) {
      setSyncStatus(`Join failed: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // --------------------------------------------------------------------------
  // DIGITAL PLAYER: AUTO-SYNC SCORE ON HP CHANGE
  // --------------------------------------------------------------------------
  const updateHPAndSync = async (delta) => {
    let targetHP = playerHP;
    setPlayerHP((prev) => {
      targetHP = Math.max(0, prev + delta);
      return targetHP;
    });

    try {
      if (delta > 0) {
        soundFX?.playHeal?.();
      } else if (delta < 0) {
        soundFX?.playDamage?.(Math.abs(delta), targetHP === 0);
      }
    } catch (e) {}

    if (activeSession) {
      setIsSyncing(true);
      try {
        const char = CHARACTERS[selectedCharacterId] || ownedCards[0] || CHARACTERS.chynaman;
        await upsertPlayerScore({
          sessionId: activeSession.id,
          playerId: currentUser?.id || `digital_${Date.now()}`,
          playerName: userProfile?.username || userProfile?.display_name || 'Digital Duelist',
          characterId: char.id,
          score: targetHP,
          isDigital: true
        });
        setSyncStatus('Score synced with Captain!');
      } catch (err) {
        setSyncStatus('Score sync failed.');
      } finally {
        setIsSyncing(false);
      }
    }
  };

  // --------------------------------------------------------------------------
  // CAPTAIN: CREATE SESSION
  // --------------------------------------------------------------------------
  const handleCreateSession = async () => {
    setIsCreatingSession(true);
    setHostError(null);

    try {
      const captainName = userProfile?.username || userProfile?.display_name || 'Captain';
      const sess = await createCautionSession({
        captainId: currentUser?.id || `captain_${Date.now()}`,
        captainName: captainName,
        sessionName: `${captainName}'s Live Session`
      });

      setCaptainSession(sess);
      await refreshLeaderboard(sess.id);
    } catch (err) {
      setHostError(`Could not create session: ${err.message}.`);
    } finally {
      setIsCreatingSession(false);
    }
  };

  // --------------------------------------------------------------------------
  // CAPTAIN: REFRESH LEADERBOARD
  // --------------------------------------------------------------------------
  const refreshLeaderboard = async (sessionId) => {
    if (!sessionId) return;
    try {
      const scores = await fetchSessionScores(sessionId);
      setLeaderboard(scores);
    } catch (err) {
      console.warn('Leaderboard refresh error:', err);
    }
  };

  // Subscribe to realtime scores when captain session is active
  useEffect(() => {
    if (!captainSession?.id) return;

    refreshLeaderboard(captainSession.id);

    const unsubscribe = subscribeToSessionScores(captainSession.id, () => {
      refreshLeaderboard(captainSession.id);
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [captainSession?.id]);

  // Copy session code
  const handleCopyCode = () => {
    if (!captainSession?.code) return;
    navigator.clipboard.writeText(captainSession.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Add physical player
  const handleAddPhysical = async (e) => {
    e.preventDefault();
    if (!captainSession || !newPhysicalName.trim()) return;

    try {
      await addPhysicalPlayer({
        sessionId: captainSession.id,
        playerName: newPhysicalName.trim(),
        score: parseInt(newPhysicalScore, 10) || 100
      });
      setNewPhysicalName('');
      setNewPhysicalScore(100);
      refreshLeaderboard(captainSession.id);
    } catch (err) {
      alert(`Could not add physical player: ${err.message}`);
    }
  };

  // Update physical player score
  const handleAdjustPhysicalScore = async (playerRow, delta) => {
    if (!captainSession) return;
    const newScore = Math.max(0, (playerRow.score || 0) + delta);

    try {
      if (delta > 0) {
        soundFX?.playHeal?.();
      } else if (delta < 0) {
        soundFX?.playDamage?.(Math.abs(delta), newScore === 0);
      }
    } catch (e) {}

    try {
      await upsertPlayerScore({
        sessionId: captainSession.id,
        playerId: playerRow.player_id,
        playerName: playerRow.player_name,
        characterId: playerRow.character_id,
        score: newScore,
        isDigital: false
      });
      refreshLeaderboard(captainSession.id);
    } catch (err) {
      console.warn('Failed to update physical score:', err);
    }
  };

  // Close session
  const handleCloseSession = async () => {
    if (!captainSession) return;
    if (!window.confirm('End this live session? Leaderboard sync will stop.')) return;
    try {
      await closeCautionSession(captainSession.id);
      setCaptainSession(null);
      setLeaderboard([]);
    } catch (err) {
      alert(`Error ending session: ${err.message}`);
    }
  };

  const selectedChar = CHARACTERS[selectedCharacterId] || ownedCards[0] || null;

  return (
    <div className="caution-container">
      {/* Background Ambient Neon */}
      <div className="caution-bg-glow-orange"></div>
      <div className="caution-bg-glow-cyan"></div>

      {/* Header */}
      <div className="caution-header">
        <button className="caution-back-btn" onClick={() => navigate('/')}>
          <ArrowLeft size={20} />
          <span>EXIT TO HUB</span>
        </button>

        <div className="caution-title-group">
          <div className="caution-title">
            <AlertTriangle size={32} />
            <span>SINGLE PLAYER - CAUTION MODE</span>
          </div>
          <div className="caution-subtitle">
            Hybrid Play · Digital Card Recovery · Auto-Score Calculator Sync
          </div>
        </div>

        <div style={{ width: '140px' }}></div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="caution-tabs">
        <button
          className={`caution-tab-btn ${activeTab === 'player' ? 'active' : ''}`}
          onClick={() => {
            soundFX?.playMenuHover?.();
            setActiveTab('player');
          }}
        >
          <Smartphone size={22} />
          <span>Digital Card Recovery</span>
        </button>

        <button
          className={`caution-tab-btn ${activeTab === 'captain' ? 'active' : ''}`}
          onClick={() => {
            soundFX?.playMenuHover?.();
            setActiveTab('captain');
          }}
        >
          <Users size={22} />
          <span>Captain's Live Scoreboard</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="caution-content-area">
        {/* ================================================================== */}
        {/* TAB 1: DIGITAL PLAYER (RECOVER CARD & HYBRID GAMEPLAY)             */}
        {/* ================================================================== */}
        {activeTab === 'player' && (
          <div className="caution-card">
            {/* 1. Loading State */}
            {isLoadingPurchases ? (
              <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                <RefreshCw size={48} className="spin-icon" color="#ffaa33" style={{ animation: 'spin 1.5s linear infinite' }} />
                <h3 style={{ color: '#ffaa33', fontSize: '1.6rem', marginTop: '20px' }}>
                  VERIFYING PURCHASE RECORDS...
                </h3>
                <p style={{ color: '#94a3b8', fontSize: '1rem' }}>
                  Checking your account for registered physical and digital cards.
                </p>
              </div>
            ) : ownedCards.length === 0 ? (
              /* 2. NO PURCHASE FOUND -> HE CANNOT PLAY (Per GDD Spec) */
              <div style={{ textAlign: 'center', padding: '50px 30px' }}>
                <div style={{
                  width: '90px',
                  height: '90px',
                  borderRadius: '50%',
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '2px solid #ef4444',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 24px',
                  boxShadow: '0 0 30px rgba(239, 68, 68, 0.35)'
                }}>
                  <Lock size={44} color="#ef4444" />
                </div>

                <h3 style={{ color: '#f87171', fontSize: '2.2rem', fontWeight: '900', letterSpacing: '1px', marginBottom: '12px' }}>
                  CARD RECOVERY BLOCKED: NO PURCHASE RECORD FOUND
                </h3>

                <p style={{ color: '#cbd5e1', maxWidth: '680px', margin: '0 auto 16px', fontSize: '1.1rem', lineHeight: '1.6' }}>
                  Caution Mode allows players who own a card physically to recover it digitally if they forget it.
                </p>

                <div style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1.5px solid rgba(239, 68, 68, 0.4)',
                  borderRadius: '16px',
                  padding: '20px',
                  maxWidth: '680px',
                  margin: '0 auto 32px',
                  color: '#fecaca',
                  fontSize: '0.95rem'
                }}>
                  <strong>Purchase Verification Result:</strong> No unlocked physical or digital card licenses were found in this account. Per tournament rules, you cannot enter Caution Mode without a verified card.
                </div>

                <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    className="caution-cta-btn"
                    onClick={() => setIsStoreOpen(true)}
                  >
                    <ShoppingBag size={22} />
                    <span>VISIT CARD STORE TO UNLOCK CARDS</span>
                  </button>

                  <button
                    className="caution-secondary-btn"
                    onClick={() => setIsQRScannerOpen(true)}
                  >
                    <QrCode size={22} />
                    <span>SCAN PHYSICAL CARD QR CODE</span>
                  </button>

                  <button
                    className="caution-secondary-btn"
                    onClick={() => checkAccountPurchases(currentUser)}
                  >
                    <RefreshCw size={20} />
                    <span>RE-CHECK PURCHASES</span>
                  </button>
                </div>
              </div>
            ) : (
              /* 3. PURCHASE FOUND -> SHOW RECOVERED DIGITAL CARD & HYBRID GAMEPLAY */
              <div>
                <div className="caution-verify-success">
                  <ShieldCheck size={28} />
                  <div>
                    <strong>PURCHASE VERIFIED!</strong> You own <strong>{ownedCards.length} verified card{ownedCards.length > 1 ? 's' : ''}</strong> in your account. Your digital card is recovered and ready for hybrid play.
                  </div>
                </div>

                {/* VIP / PRO / Full Roster Unlocked Banner */}
                {(userProfile?.is_premium || userProfile?.is_pro || userProfile?.is_admin || ownedCards.length === Object.keys(CHARACTERS).length) && (
                  <div style={{
                    background: 'linear-gradient(135deg, rgba(251, 200, 13, 0.2) 0%, rgba(157, 78, 221, 0.2) 100%)',
                    border: '2px solid #FBC80D',
                    borderRadius: '18px',
                    padding: '18px 24px',
                    marginBottom: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '14px',
                    boxShadow: '0 0 24px rgba(251, 200, 13, 0.3)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <Crown size={34} color="#FBC80D" />
                      <div>
                        <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#FBC80D', letterSpacing: '0.8px' }}>
                          👑 PRO VIP ALL-ACCESS / FULL ROSTER UNLOCKED
                        </div>
                        <div style={{ fontSize: '0.92rem', color: '#f3f4f6', marginTop: '2px' }}>
                          {userProfile?.is_premium ? 'Active PRO Membership:' : 'Full Roster Owner:'} All 7 Character Cards are fully unlocked and available for instant Digital Recovery!
                        </div>
                      </div>
                    </div>
                    <span className="badge-digital" style={{ background: '#FBC80D', color: '#000', fontWeight: '900', padding: '8px 16px', fontSize: '0.9rem' }}>
                      ALL 7 CARDS READY
                    </span>
                  </div>
                )}

                {/* If user owns multiple cards, allow picking which one they forgot */}
                {ownedCards.length > 1 && (
                  <div style={{ marginBottom: '24px' }}>
                    <div style={{ fontSize: '1rem', color: '#ffaa33', fontWeight: '800', marginBottom: '12px' }}>
                      WHICH FORGOTTEN CARD DO YOU WANT TO RECOVER?
                    </div>
                    <div className="caution-char-grid" style={{ margin: '0 0 20px 0' }}>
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
                                border: `3px solid ${isSelected ? '#ffaa33' : (char.themeColor || '#00f0ff')}`,
                                boxShadow: isSelected ? `0 0 20px ${char.themeColor || '#ffaa33'}` : 'none'
                              }}
                            >
                              <img
                                src={getAssetUrl(char.image)}
                                alt={char.name}
                                className="caution-char-avatar-img"
                              />
                            </div>

                            <div className="caution-char-name">{char.name}</div>
                            <div className="caution-char-element-badge" style={{ color: char.themeColor || '#ffaa33', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                              <ElementIcon element={char.element} size={14} />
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
                  borderRadius: '18px',
                  padding: '20px 28px',
                  marginBottom: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <Radio size={26} color={isJoined ? '#22c55e' : '#ffaa33'} />
                    <div>
                      <div style={{ fontWeight: '800', fontSize: '1.15rem' }}>
                        {isJoined ? `Connected to Captain's Session (Auto-Sync Active)` : "Join Captain's Session with Code"}
                      </div>
                      <div style={{ fontSize: '0.9rem', color: '#94a3b8' }}>
                        {syncStatus || 'Enter the 6-character code shared by Captain so your HP syncs automatically to their scoreboard.'}
                      </div>
                    </div>
                  </div>

                  {!isJoined ? (
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <input
                        type="text"
                        placeholder="SESSION CODE"
                        maxLength={6}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        style={{
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: '1.5px solid rgba(255, 149, 0, 0.5)',
                          borderRadius: '10px',
                          color: '#ffaa33',
                          padding: '10px 16px',
                          fontFamily: 'monospace',
                          fontSize: '1.3rem',
                          letterSpacing: '3px',
                          width: '180px',
                          textAlign: 'center',
                          fontWeight: '800'
                        }}
                      />
                      <button
                        className="caution-cta-btn"
                        onClick={handleJoinSession}
                        disabled={isSyncing || !joinCode.trim()}
                        style={{ padding: '10px 24px', fontSize: '1rem' }}
                      >
                        JOIN
                      </button>
                    </div>
                  ) : (
                    <span className="badge-digital" style={{ padding: '8px 16px', fontSize: '0.95rem' }}>
                      <Sparkles size={16} /> Session #{activeSession?.code} Linked
                    </span>
                  )}
                </div>

                {/* Recovered Digital Card Display & Interactive Stats */}
                {selectedChar && (
                  <div className="caution-recovered-card">
                    {/* Left Column: Official Wild Card Art */}
                    <div className="caution-card-preview">
                      <img
                        src={getAssetUrl(selectedChar.image)}
                        alt={selectedChar.name}
                        className="caution-card-img"
                      />
                      <div className="caution-card-name">{selectedChar.name}</div>
                      <div className="caution-card-title">{selectedChar.title}</div>
                      
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', margin: '8px 0', flexWrap: 'wrap' }}>
                        <span className="badge-digital" style={{ background: 'rgba(255, 255, 255, 0.08)', borderColor: selectedChar.themeColor || '#ffaa33', color: '#fff', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px' }}>
                          <ElementIcon element={selectedChar.element} size={15} />
                          {selectedChar.element}
                        </span>
                        {selectedChar.weakness && (
                          <span className="badge-digital" style={{ background: 'rgba(239, 68, 68, 0.15)', borderColor: 'rgba(239, 68, 68, 0.5)', color: '#fca5a5', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 10px' }}>
                            <ElementIcon element={selectedChar.weakness} size={15} />
                            Weak: {typeof selectedChar.weakness === 'object' ? selectedChar.weakness.type : selectedChar.weakness}
                          </span>
                        )}
                      </div>

                      <span className="badge-digital" style={{ background: 'rgba(16, 185, 129, 0.2)', borderColor: '#10b981', color: '#10b981' }}>
                        👑 Recovered Digital Card
                      </span>
                    </div>

                    {/* Right Column: HP & Controls */}
                    <div>
                      <div style={{
                        background: 'rgba(0, 0, 0, 0.75)',
                        border: '2.5px solid rgba(255, 149, 0, 0.5)',
                        borderRadius: '24px',
                        padding: '36px',
                        textAlign: 'center',
                        marginBottom: '28px',
                        boxShadow: '0 12px 36px rgba(0, 0, 0, 0.8)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', color: '#ffaa33' }}>
                          <Heart size={28} />
                          <span style={{ fontSize: '1.3rem', fontWeight: '900', letterSpacing: '1px' }}>
                            CURRENT HIT POINTS (SCORE)
                          </span>
                        </div>

                        <div style={{ fontSize: '6rem', fontWeight: '900', color: playerHP <= 25 ? '#ef4444' : '#ffffff', margin: '8px 0', textShadow: '0 0 30px rgba(255,255,255,0.4)' }}>
                          {playerHP}
                        </div>

                        <div style={{ fontSize: '1rem', color: '#94a3b8' }}>
                          Base: {selectedChar.baseHP} HP · DP Reduction: -{selectedChar.defaultDP || 0} · Retreat: {selectedChar.retreatTarget || 3}+
                        </div>

                        {/* Quick Adjust Buttons */}
                        <div className="caution-adjust-grid">
                          <button className="caution-adjust-btn" onClick={() => updateHPAndSync(1)}>+1</button>
                          <button className="caution-adjust-btn" onClick={() => updateHPAndSync(5)}>+5</button>
                          <button className="caution-adjust-btn" onClick={() => updateHPAndSync(10)}>+10</button>
                          <button className="caution-adjust-btn" onClick={() => updateHPAndSync(25)}>+25</button>

                          <button className="caution-adjust-btn minus" onClick={() => updateHPAndSync(-1)}>-1</button>
                          <button className="caution-adjust-btn minus" onClick={() => updateHPAndSync(-5)}>-5</button>
                          <button className="caution-adjust-btn minus" onClick={() => updateHPAndSync(-10)}>-10</button>
                          <button className="caution-adjust-btn minus" onClick={() => updateHPAndSync(-25)}>-25</button>
                        </div>
                      </div>

                      {/* Secondary Tracker: Energy Tokens (ET) */}
                      <div style={{
                        background: 'rgba(0, 0, 0, 0.55)',
                        border: '1.5px solid rgba(255, 255, 255, 0.15)',
                        borderRadius: '18px',
                        padding: '20px 28px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '20px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <Zap size={28} color="#38bdf8" />
                          <div>
                            <div style={{ fontWeight: '800', fontSize: '1.15rem', color: '#38bdf8' }}>Energy Tokens (ET)</div>
                            <div style={{ fontSize: '0.88rem', color: '#94a3b8' }}>Resource for character card moves</div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <button
                            className="caution-btn-round"
                            onClick={() => {
                              soundFX?.playClick?.();
                              setPlayerET((prev) => Math.max(0, prev - 1));
                            }}
                          >
                            <Minus size={18} />
                          </button>
                          <span style={{ fontSize: '1.8rem', fontWeight: '900', minWidth: '40px', textAlign: 'center' }}>
                            {playerET}
                          </span>
                          <button
                            className="caution-btn-round"
                            onClick={() => {
                              soundFX?.playClick?.();
                              setPlayerET((prev) => Math.min(10, prev + 1));
                            }}
                          >
                            <Plus size={18} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 2: CAPTAIN / HOST LIVE SCOREBOARD                               */}
        {/* ================================================================== */}
        {activeTab === 'captain' && (
          <div className="caution-card">
            {!captainSession ? (
              <div style={{ textAlign: 'center', padding: '60px 30px' }}>
                <Users size={72} color="#ffaa33" style={{ marginBottom: '20px' }} />
                <h3 style={{ fontSize: '2.4rem', color: '#ffaa33', fontWeight: '900', marginBottom: '12px' }}>
                  CAPTAIN'S LIVE HYBRID CALCULATOR
                </h3>
                <p style={{ color: '#cbd5e1', maxWidth: '720px', margin: '0 auto 32px', fontSize: '1.1rem', lineHeight: '1.6' }}>
                  Create a match session to unify physical and digital duelists! Share your unique 6-digit session code with friends using Caution Mode. Their scores sync automatically from their phones, while you enter physical players' scores manually.
                </p>

                {hostError && (
                  <div className="caution-verify-fail" style={{ maxWidth: '650px', margin: '0 auto 24px' }}>
                    <AlertTriangle size={24} />
                    <span>{hostError}</span>
                  </div>
                )}

                <button
                  className="caution-cta-btn"
                  onClick={handleCreateSession}
                  disabled={isCreatingSession}
                  style={{ fontSize: '1.25rem', padding: '18px 40px' }}
                >
                  <Plus size={24} />
                  <span>{isCreatingSession ? 'Generating Session Code...' : 'CREATE LIVE MATCH SESSION'}</span>
                </button>
              </div>
            ) : (
              <div>
                {/* Session Code Header Banner */}
                <div className="caution-code-banner">
                  <div>
                    <div style={{ fontSize: '0.95rem', color: '#cbd5e1', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '700' }}>
                      SHARE THIS SESSION CODE WITH DIGITAL PLAYERS:
                    </div>
                    <div className="caution-code-val">{captainSession.code}</div>
                  </div>

                  <div style={{ display: 'flex', gap: '14px' }}>
                    <button className="caution-cta-btn" onClick={handleCopyCode} style={{ padding: '12px 24px', fontSize: '1rem' }}>
                      {copiedCode ? <Check size={20} /> : <Copy size={20} />}
                      <span>{copiedCode ? 'COPIED TO CLIPBOARD' : 'COPY CODE'}</span>
                    </button>

                    <button className="caution-secondary-btn" onClick={handleCloseSession} style={{ color: '#f87171', borderColor: 'rgba(248, 113, 113, 0.4)' }}>
                      <Trash2 size={18} />
                      <span>END SESSION</span>
                    </button>
                  </div>
                </div>

                {/* Add Physical Player Form */}
                <form
                  onSubmit={handleAddPhysical}
                  style={{
                    background: 'rgba(0, 0, 0, 0.5)',
                    border: '1.5px solid rgba(255, 149, 0, 0.3)',
                    borderRadius: '16px',
                    padding: '20px 24px',
                    marginBottom: '30px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ fontWeight: '800', color: '#ffaa33', fontSize: '1.1rem' }}>
                    ➕ Add Physical Player:
                  </div>

                  <input
                    type="text"
                    placeholder="Player / Deck Name"
                    value={newPhysicalName}
                    onChange={(e) => setNewPhysicalName(e.target.value)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.25)',
                      borderRadius: '10px',
                      color: '#ffffff',
                      padding: '10px 16px',
                      flex: '1',
                      minWidth: '200px',
                      fontSize: '1rem'
                    }}
                  />

                  <input
                    type="number"
                    placeholder="Initial HP"
                    value={newPhysicalScore}
                    onChange={(e) => setNewPhysicalScore(e.target.value)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.25)',
                      borderRadius: '10px',
                      color: '#ffffff',
                      padding: '10px 16px',
                      width: '120px',
                      fontSize: '1rem'
                    }}
                  />

                  <button
                    type="submit"
                    className="caution-cta-btn"
                    style={{ padding: '10px 22px', fontSize: '0.95rem' }}
                    disabled={!newPhysicalName.trim()}
                  >
                    <Plus size={18} />
                    <span>ADD TO TABLE</span>
                  </button>
                </form>

                {/* Combined Hybrid Leaderboard */}
                <h4 style={{ color: '#ffaa33', marginBottom: '12px', fontSize: '1.4rem', fontWeight: '900' }}>
                  LIVE HYBRID LEADERBOARD ({leaderboard.length} PLAYERS)
                </h4>

                <div className="caution-table-wrap">
                  <table className="caution-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Player</th>
                        <th>Play Mode</th>
                        <th>Character</th>
                        <th>Hit Points (Score)</th>
                        <th>Captain Controls</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8', fontSize: '1.05rem' }}>
                            Waiting for players to join... Share code <strong>{captainSession.code}</strong> with digital players or add physical players above!
                          </td>
                        </tr>
                      ) : (
                        leaderboard.map((row, idx) => (
                          <tr key={row.id || row.player_id}>
                            <td style={{ fontWeight: '900', color: idx === 0 ? '#ffaa33' : '#94a3b8', fontSize: '1.2rem' }}>
                              #{idx + 1}
                            </td>

                            <td style={{ fontWeight: '800', color: '#ffffff', fontSize: '1.1rem' }}>
                              {row.player_name}
                            </td>

                            <td>
                              {row.is_digital ? (
                                <span className="badge-digital">
                                  <Smartphone size={14} /> Digital (Auto)
                                </span>
                              ) : (
                                <span className="badge-physical">
                                  🃏 Physical (Manual)
                                </span>
                              )}
                            </td>

                            <td style={{ color: '#cbd5e1' }}>
                              {row.character_id ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <img
                                    src={getAssetUrl(CHARACTERS[row.character_id]?.image)}
                                    alt="char"
                                    style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover' }}
                                    onError={(e) => { e.target.style.display = 'none'; }}
                                  />
                                  <span>{CHARACTERS[row.character_id]?.name || row.character_id}</span>
                                </div>
                              ) : (
                                <span style={{ opacity: 0.5 }}>-</span>
                              )}
                            </td>

                            <td>
                              <span style={{ fontSize: '1.5rem', fontWeight: '900', color: row.score <= 0 ? '#ef4444' : '#ffffff' }}>
                                {row.score} HP
                              </span>
                            </td>

                            <td>
                              {row.is_digital ? (
                                <span style={{ fontSize: '0.85rem', color: '#64748b', fontStyle: 'italic' }}>
                                  Auto-synced from phone
                                </span>
                              ) : (
                                <div className="caution-score-ctrl">
                                  <button
                                    className="caution-btn-round"
                                    onClick={() => handleAdjustPhysicalScore(row, -10)}
                                    title="-10 HP"
                                  >
                                    -10
                                  </button>
                                  <button
                                    className="caution-btn-round"
                                    onClick={() => handleAdjustPhysicalScore(row, -1)}
                                    title="-1 HP"
                                  >
                                    -1
                                  </button>
                                  <button
                                    className="caution-btn-round"
                                    onClick={() => handleAdjustPhysicalScore(row, 1)}
                                    title="+1 HP"
                                  >
                                    +1
                                  </button>
                                  <button
                                    className="caution-btn-round"
                                    onClick={() => handleAdjustPhysicalScore(row, 10)}
                                    title="+10 HP"
                                  >
                                    +10
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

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
