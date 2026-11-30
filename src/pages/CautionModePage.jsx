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
  Flame,
  Skull
} from 'lucide-react';
import './CautionModePage.css';
import { CHARACTERS, getAssetUrl } from '../game/data/characters';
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

export default function CautionModePage() {
  const navigate = useNavigate();

  // Active Tab: 'player' (Digital Card Recovery) | 'captain' (Hybrid Scoreboard Host)
  const [activeTab, setActiveTab] = useState('player');

  // User details
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);

  // --------------------------------------------------------------------------
  // DIGITAL PLAYER STATE
  // --------------------------------------------------------------------------
  const [joinCode, setJoinCode] = useState('');
  const [activeSession, setActiveSession] = useState(null);
  const [selectedCharacterId, setSelectedCharacterId] = useState('chynaman');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState(null); // { verified, reason, unlockedVia }
  const [isJoined, setIsJoined] = useState(false);

  // Player Stats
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

  // Initial Auth Load
  useEffect(() => {
    let isMounted = true;
    async function loadUser() {
      try {
        const u = await authService.getCurrentUser();
        if (isMounted && u) {
          setCurrentUser(u);
          const prof = await authService.getProfile(u.id);
          if (isMounted) setUserProfile(prof);
        }
      } catch (err) {
        console.warn('Auth check error in CautionMode:', err);
      }
    }
    loadUser();
    return () => { isMounted = false; };
  }, []);

  // Update initial HP when character changes
  useEffect(() => {
    const char = CHARACTERS[selectedCharacterId] || CHARACTERS.chynaman;
    setPlayerHP(char.baseHP || 100);
    setVerificationResult(null);
  }, [selectedCharacterId]);

  // --------------------------------------------------------------------------
  // DIGITAL PLAYER: VERIFY PURCHASE & RECOVER CARD
  // --------------------------------------------------------------------------
  const handleVerifyCard = async () => {
    if (!selectedCharacterId) return;
    setIsVerifying(true);
    setVerificationResult(null);

    try {
      soundFX?.playMenuSelect?.();
    } catch (e) {}

    const uid = currentUser?.id || 'guest';
    
    // 1. Check local license cache first
    const localLic = characterLicenseService.getLicenseSync(uid, selectedCharacterId);
    
    // 2. Check remote database verification
    const remoteCheck = await verifyCardPurchase(currentUser?.id, selectedCharacterId);

    setIsVerifying(false);

    if (remoteCheck.verified || localLic.isUnlocked || localLic.canPlay) {
      setVerificationResult({
        verified: true,
        unlockedVia: remoteCheck.unlockedVia || localLic.unlockedVia || (localLic.isUnlocked ? 'purchased_license' : 'active_quota')
      });
    } else {
      setVerificationResult({
        verified: false,
        reason: remoteCheck.reason || 'No valid purchase record found for this card in your account.'
      });
    }
  };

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
      setSyncStatus(`Joined ${sess.session_name || 'Session'}! Auto-sync active.`);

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
    const newHP = Math.max(0, playerHP + delta);
    setPlayerHP(newHP);

    try {
      if (delta > 0) soundFX?.playHeal?.();
      else if (delta < 0) soundFX?.playDamage?.(Math.abs(delta));
    } catch (e) {}

    if (activeSession) {
      setIsSyncing(true);
      try {
        const char = CHARACTERS[selectedCharacterId] || CHARACTERS.chynaman;
        await upsertPlayerScore({
          sessionId: activeSession.id,
          playerId: currentUser?.id || `digital_${Date.now()}`,
          playerName: userProfile?.username || userProfile?.display_name || 'Digital Duelist',
          characterId: char.id,
          score: newHP,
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

  const selectedChar = CHARACTERS[selectedCharacterId] || CHARACTERS.chynaman;
  const uid = currentUser?.id || 'guest';
  const selectedLic = characterLicenseService.getLicenseSync(uid, selectedCharacterId);

  return (
    <div className="caution-container">
      {/* Background Neon Elements */}
      <div className="caution-bg-glow-orange"></div>
      <div className="caution-bg-glow-cyan"></div>

      {/* Top Navigation Bar */}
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

      {/* Wide Mode Switcher */}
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
        {/* TAB 1: DIGITAL PLAYER (CARD RECOVERY & AUTO-SYNC)                  */}
        {/* ================================================================== */}
        {activeTab === 'player' && (
          <div className="caution-card">
            {!verificationResult?.verified ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h3 style={{ color: '#ffaa33', fontSize: '1.75rem', fontWeight: '900', letterSpacing: '0.8px', margin: 0 }}>
                      SELECT YOUR PHYSICAL CARD TO RECOVER
                    </h3>
                    <p style={{ color: '#94a3b8', fontSize: '1rem', marginTop: '6px' }}>
                      Forgot your card? The system checks your purchase records to unlock your digital card so you can play with physical opponents.
                    </p>
                  </div>
                </div>

                {/* Character Selection Cards Grid */}
                <div className="caution-char-grid">
                  {Object.values(CHARACTERS).map((char) => {
                    const isSelected = selectedCharacterId === char.id;
                    const lic = characterLicenseService.getLicenseSync(uid, char.id);

                    return (
                      <div
                        key={char.id}
                        className={`caution-char-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => {
                          soundFX?.playMenuSelect?.();
                          setSelectedCharacterId(char.id);
                        }}
                      >
                        {/* License Status Badge */}
                        {lic.isUnlocked ? (
                          <span className="caution-char-license-badge unlocked">👑 Owned</span>
                        ) : lic.canPlay ? (
                          <span className="caution-char-license-badge quota">⚡ Free</span>
                        ) : (
                          <span className="caution-char-license-badge locked">🔒 Locked</span>
                        )}

                        {/* Character Circular Portrait */}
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
                            onError={(e) => {
                              e.target.style.display = 'none';
                            }}
                          />
                        </div>

                        <div className="caution-char-name">{char.name}</div>
                        <div className="caution-char-element-badge" style={{ color: char.themeColor || '#ffaa33' }}>
                          {char.element || 'Fighter'}
                        </div>
                        <div className="caution-char-hp-pill">
                          {char.baseHP} HP
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Selected Character Spotlight Showcase */}
                <div className="caution-spotlight">
                  <div className="caution-spotlight-art-box">
                    <img
                      src={getAssetUrl(selectedChar.image)}
                      alt={selectedChar.name}
                      className="caution-spotlight-img"
                    />
                  </div>

                  <div className="caution-spotlight-info">
                    <div className="caution-spotlight-title-row">
                      <div>
                        <div className="caution-spotlight-name">{selectedChar.name}</div>
                        <div className="caution-spotlight-sub">"{selectedChar.title}"</div>
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        {selectedLic.isUnlocked ? (
                          <span className="badge-digital" style={{ background: 'rgba(16, 185, 129, 0.2)', borderColor: '#10b981', color: '#10b981' }}>
                            👑 License Verified &amp; Owned
                          </span>
                        ) : (
                          <span className="badge-physical">
                            {selectedLic.canPlay ? `⚡ Free Pass Available (${selectedLic.usesRemaining} left)` : '🔒 Unverified'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Character Combat Stats */}
                    <div className="caution-stat-pills-row">
                      <div className="caution-stat-pill">
                        <Heart size={18} color="#4ade80" />
                        <span>Base HP: <strong style={{ color: '#4ade80' }}>{selectedChar.baseHP}</strong></span>
                      </div>
                      <div className="caution-stat-pill">
                        <Shield size={18} color="#38bdf8" />
                        <span>Innate DP: <strong style={{ color: '#38bdf8' }}>-{selectedChar.defaultDP || 0}</strong></span>
                      </div>
                      <div className="caution-stat-pill">
                        <Zap size={18} color="#facc15" />
                        <span>Reserve: <strong style={{ color: '#facc15' }}>{selectedChar.baseReserveHP || 0} HP</strong></span>
                      </div>
                      <div className="caution-stat-pill">
                        <Skull size={18} color="#f87171" />
                        <span>Weakness: <strong style={{ color: '#f87171' }}>{typeof selectedChar.weakness === 'object' ? selectedChar.weakness.type : selectedChar.weakness || 'None'}</strong></span>
                      </div>
                    </div>

                    {/* Signature Ability Quote */}
                    <div style={{
                      background: 'rgba(255, 255, 255, 0.04)',
                      borderLeft: `4px solid ${selectedChar.themeColor || '#ffaa33'}`,
                      padding: '12px 18px',
                      borderRadius: '0 12px 12px 0'
                    }}>
                      <div style={{ fontWeight: '800', color: selectedChar.themeColor || '#ffaa33', fontSize: '0.95rem' }}>
                        ⚔️ SIGNATURE TECHNIQUE: {selectedChar.signatureMove || 'Super Strike'}
                      </div>
                      <div style={{ color: '#cbd5e1', fontSize: '0.88rem', marginTop: '4px' }}>
                        {selectedChar.signatureDesc || selectedChar.quote || 'Ready for combat.'}
                      </div>
                    </div>

                    {/* Verification Failed Warning */}
                    {verificationResult && !verificationResult.verified && (
                      <div className="caution-verify-fail">
                        <Lock size={22} />
                        <div>
                          <strong>Card Verification Blocked:</strong> {verificationResult.reason}
                          <div style={{ fontSize: '0.9rem', marginTop: '4px' }}>
                            Card recovery requires an active purchase license or physical QR unlock on your account.
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '10px' }}>
                      <button
                        className="caution-cta-btn"
                        onClick={handleVerifyCard}
                        disabled={isVerifying}
                      >
                        <ShieldCheck size={22} />
                        <span>{isVerifying ? 'Checking License Records...' : `VERIFY & RECOVER ${selectedChar.name.toUpperCase()}`}</span>
                      </button>

                      <button
                        className="caution-secondary-btn"
                        onClick={() => {
                          soundFX?.playMenuSelect?.();
                          setVerificationResult({ verified: true, unlockedVia: 'solo_calculator' });
                        }}
                      >
                        <span>PLAY SOLO / OFFLINE COUNTER</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Step 2: Recovered Digital Card Active Play Screen */
              <div>
                <div className="caution-verify-success">
                  <ShieldCheck size={26} />
                  <div>
                    <strong>CARD RECOVERED SUCCESSFULLY!</strong> — Playing digitally as <strong>{selectedChar.name}</strong> ({verificationResult.unlockedVia}).
                  </div>
                </div>

                {/* Session Code Join Bar */}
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
                        {isJoined ? `Live Synced to Captain's Leaderboard` : "Join Captain's Session (Optional)"}
                      </div>
                      <div style={{ fontSize: '0.9rem', color: '#94a3b8' }}>
                        {syncStatus || 'Enter session code shared by your host to auto-sync your HP with other physical players.'}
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
                      <Sparkles size={16} /> Session #{activeSession?.code} Active
                    </span>
                  )}
                </div>

                {/* Recovered Digital Card Tracker */}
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
                    <span className="badge-digital">
                      <Smartphone size={16} /> Recovered Digital Card
                    </span>
                  </div>

                  {/* Right Column: Large Score Counter & Combat Controls */}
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
                        Base: {selectedChar.baseHP} HP · Max: {selectedChar.maxHP || 200} HP · DP Reduction: -{selectedChar.defaultDP || 0}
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
                          <div style={{ fontSize: '0.88rem', color: '#94a3b8' }}>Resource for card actions and special moves</div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <button
                          className="caution-btn-round"
                          onClick={() => setPlayerET(Math.max(0, playerET - 1))}
                        >
                          <Minus size={18} />
                        </button>
                        <span style={{ fontSize: '1.8rem', fontWeight: '900', minWidth: '40px', textAlign: 'center' }}>
                          {playerET}
                        </span>
                        <button
                          className="caution-btn-round"
                          onClick={() => setPlayerET(playerET + 1)}
                        >
                          <Plus size={18} />
                        </button>
                      </div>
                    </div>

                    {/* Switch Card */}
                    <div style={{ textAlign: 'right' }}>
                      <button
                        className="caution-secondary-btn"
                        onClick={() => {
                          setVerificationResult(null);
                          setIsJoined(false);
                          setActiveSession(null);
                        }}
                      >
                        <RefreshCw size={16} />
                        <span>Switch or Recover Different Card</span>
                      </button>
                    </div>
                  </div>
                </div>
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
    </div>
  );
}
