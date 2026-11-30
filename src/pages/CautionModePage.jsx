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
  Radio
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
  const [playerET, setPlayerET] = useState(0);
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

    if (remoteCheck.verified || localLic.isUnlocked) {
      setVerificationResult({
        verified: true,
        unlockedVia: remoteCheck.unlockedVia || localLic.unlockedVia || 'purchased_license'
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
      setHostError(`Could not create session: ${err.message}. (Ensure caution_sessions table exists)`);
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

  return (
    <div className="caution-container">
      {/* Header */}
      <div className="caution-header">
        <button className="caution-back-btn" onClick={() => navigate('/')}>
          <ArrowLeft size={18} />
          <span>Exit to Hub</span>
        </button>

        <div className="caution-title-group">
          <div className="caution-title">
            <AlertTriangle size={28} />
            <span>SINGLE PLAYER - CAUTION MODE</span>
          </div>
          <div className="caution-subtitle">
            Hybrid Play · Digital Card Recovery · Auto-Score Calculator Sync
          </div>
        </div>

        <div style={{ width: '120px' }}></div>
      </div>

      {/* Tabs */}
      <div className="caution-tabs">
        <button
          className={`caution-tab-btn ${activeTab === 'player' ? 'active' : ''}`}
          onClick={() => setActiveTab('player')}
        >
          <Smartphone size={18} />
          <span>Digital Card Recovery</span>
        </button>

        <button
          className={`caution-tab-btn ${activeTab === 'captain' ? 'active' : ''}`}
          onClick={() => setActiveTab('captain')}
        >
          <Users size={18} />
          <span>Captain's Live Calculator</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="caution-content-area">
        {/* ================================================================== */}
        {/* TAB 1: DIGITAL PLAYER (CARD RECOVERY + SCORE SYNC)                 */}
        {/* ================================================================== */}
        {activeTab === 'player' && (
          <div className="caution-card">
            {/* Step 1: Card Selection & Verification */}
            {!verificationResult?.verified ? (
              <div>
                <h3 style={{ color: '#ffaa33', marginBottom: '8px', fontSize: '1.4rem' }}>
                  Step 1: Select Your Physical Card to Recover
                </h3>
                <p style={{ color: '#94a3b8', marginBottom: '20px', fontSize: '0.95rem' }}>
                  If you forgot your physical card, the system will verify your purchase history to allow you to play digitally with your friends.
                </p>

                {/* Character Picker Grid */}
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', 
                  gap: '12px',
                  marginBottom: '24px' 
                }}>
                  {Object.values(CHARACTERS).map((char) => {
                    const isSelected = selectedCharacterId === char.id;
                    return (
                      <div
                        key={char.id}
                        onClick={() => setSelectedCharacterId(char.id)}
                        style={{
                          background: isSelected ? 'rgba(255, 149, 0, 0.25)' : 'rgba(0, 0, 0, 0.5)',
                          border: isSelected ? '2px solid #ffaa33' : '1px solid rgba(255, 255, 255, 0.1)',
                          borderRadius: '14px',
                          padding: '12px 8px',
                          textAlign: 'center',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ fontSize: '2rem', marginBottom: '4px' }}>{char.avatar || '🃏'}</div>
                        <div style={{ fontWeight: '700', fontSize: '0.9rem', color: isSelected ? '#ffaa33' : '#e2e8f0' }}>
                          {char.name}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                          Base HP: {char.baseHP}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Verification Notice */}
                {verificationResult && !verificationResult.verified && (
                  <div className="caution-verify-fail">
                    <Lock size={20} />
                    <div>
                      <strong>Card Recovery Blocked:</strong> {verificationResult.reason}
                      <div style={{ marginTop: '6px', fontSize: '0.85rem' }}>
                        Need to unlock this card? Visit the in-game Store to obtain a license.
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <button
                    className="caution-cta-btn"
                    onClick={handleVerifyCard}
                    disabled={isVerifying}
                  >
                    <ShieldCheck size={20} />
                    <span>{isVerifying ? 'Verifying Purchase Record...' : `Verify & Recover ${selectedChar.name}`}</span>
                  </button>

                  <button
                    className="caution-secondary-btn"
                    onClick={() => {
                      // Demo bypass / offline fallback for testing
                      setVerificationResult({ verified: true, unlockedVia: 'manual_override' });
                    }}
                  >
                    <span>Play Solo / Offline Counter</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Step 2: Recovered Digital Card & Live Controls */
              <div>
                <div className="caution-verify-success">
                  <ShieldCheck size={22} />
                  <div>
                    <strong>Card Verified & Recovered!</strong> ({selectedChar.name} · Unlocked via {verificationResult.unlockedVia})
                  </div>
                </div>

                {/* Session Code Join Bar */}
                <div style={{
                  background: 'rgba(0, 0, 0, 0.5)',
                  border: '1px solid rgba(255, 149, 0, 0.3)',
                  borderRadius: '14px',
                  padding: '16px 20px',
                  marginBottom: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Radio size={20} color={isJoined ? '#22c55e' : '#ffaa33'} />
                    <div>
                      <div style={{ fontWeight: '700', fontSize: '0.95rem' }}>
                        {isJoined ? `Connected to Captain's Session` : 'Join Captain\'s Live Scoreboard'}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                        {syncStatus || 'Enter code to auto-sync your HP with Captain\'s calculator'}
                      </div>
                    </div>
                  </div>

                  {!isJoined ? (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="SESSION CODE"
                        maxLength={6}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        style={{
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: '1px solid rgba(255, 149, 0, 0.4)',
                          borderRadius: '8px',
                          color: '#ffaa33',
                          padding: '8px 12px',
                          fontFamily: 'monospace',
                          fontSize: '1.1rem',
                          letterSpacing: '2px',
                          width: '140px',
                          textAlign: 'center'
                        }}
                      />
                      <button
                        className="caution-cta-btn"
                        onClick={handleJoinSession}
                        disabled={isSyncing || !joinCode.trim()}
                        style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                      >
                        Join
                      </button>
                    </div>
                  ) : (
                    <span className="badge-digital">
                      Live Synced (Session #{activeSession?.code})
                    </span>
                  )}
                </div>

                {/* Recovered Card Interactive Panel */}
                <div className="caution-recovered-card">
                  {/* Left Column: Visual Card Preview */}
                  <div className="caution-card-preview">
                    {selectedChar.image ? (
                      <img
                        src={getAssetUrl(selectedChar.image)}
                        alt={selectedChar.name}
                        className="caution-card-img"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div style={{ fontSize: '5rem', margin: '20px 0' }}>{selectedChar.avatar || '🃏'}</div>
                    )}
                    <div className="caution-card-name">{selectedChar.name}</div>
                    <div className="caution-card-title">{selectedChar.title}</div>
                    <span className="badge-digital">
                      <Smartphone size={14} /> Recovered Digital Card
                    </span>
                  </div>

                  {/* Right Column: HP & Controls */}
                  <div>
                    {/* Score / HP Display */}
                    <div style={{
                      background: 'rgba(0, 0, 0, 0.6)',
                      border: '2px solid rgba(255, 149, 0, 0.4)',
                      borderRadius: '16px',
                      padding: '24px',
                      textAlign: 'center',
                      marginBottom: '20px'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: '#ffaa33' }}>
                        <Heart size={24} />
                        <span style={{ fontSize: '1.1rem', fontWeight: '700' }}>CURRENT HIT POINTS (SCORE)</span>
                      </div>

                      <div style={{ fontSize: '4.5rem', fontWeight: '900', color: '#ffffff', margin: '8px 0' }}>
                        {playerHP}
                      </div>

                      <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                        Base HP: {selectedChar.baseHP} · Max: {selectedChar.maxHP || 200} · DP: -{selectedChar.defaultDP || 0}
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
                      background: 'rgba(0, 0, 0, 0.4)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '14px',
                      padding: '16px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Zap size={22} color="#38bdf8" />
                        <div>
                          <div style={{ fontWeight: '700', fontSize: '0.95rem', color: '#38bdf8' }}>Energy Tokens (ET)</div>
                          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Used for attack actions & moves</div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <button
                          className="caution-btn-round"
                          onClick={() => setPlayerET(Math.max(0, playerET - 1))}
                        >
                          <Minus size={16} />
                        </button>
                        <span style={{ fontSize: '1.4rem', fontWeight: '800', minWidth: '32px', textAlign: 'center' }}>
                          {playerET}
                        </span>
                        <button
                          className="caution-btn-round"
                          onClick={() => setPlayerET(playerET + 1)}
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Reset Card Button */}
                    <div style={{ marginTop: '16px', textAlign: 'right' }}>
                      <button
                        className="caution-secondary-btn"
                        onClick={() => {
                          setVerificationResult(null);
                          setIsJoined(false);
                          setActiveSession(null);
                        }}
                      >
                        <RefreshCw size={14} />
                        <span>Switch Card</span>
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
              <div style={{ textAlign: 'center', padding: '40px 20px' }}>
                <Users size={56} color="#ffaa33" style={{ marginBottom: '16px' }} />
                <h3 style={{ fontSize: '1.8rem', color: '#ffaa33', marginBottom: '8px' }}>
                  Captain's Live Score Calculator
                </h3>
                <p style={{ color: '#94a3b8', maxWidth: '580px', margin: '0 auto 24px', lineHeight: '1.5' }}>
                  Create a live session to combine physical and digital players. Share your 6-digit code with players using Caution Mode. Their scores will update automatically, while you manage physical players manually!
                </p>

                {hostError && (
                  <div className="caution-verify-fail" style={{ maxWidth: '580px', margin: '0 auto 20px' }}>
                    <AlertTriangle size={20} />
                    <span>{hostError}</span>
                  </div>
                )}

                <button
                  className="caution-cta-btn"
                  onClick={handleCreateSession}
                  disabled={isCreatingSession}
                >
                  <Plus size={20} />
                  <span>{isCreatingSession ? 'Generating Session...' : 'Create Live Match Session'}</span>
                </button>
              </div>
            ) : (
              <div>
                {/* Session Code Header Banner */}
                <div className="caution-code-banner">
                  <div>
                    <div style={{ fontSize: '0.85rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>
                      Share this Code with Digital Players:
                    </div>
                    <div className="caution-code-val">{captainSession.code}</div>
                  </div>

                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button className="caution-cta-btn" onClick={handleCopyCode} style={{ padding: '10px 18px', fontSize: '0.9rem' }}>
                      {copiedCode ? <Check size={18} /> : <Copy size={18} />}
                      <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
                    </button>

                    <button className="caution-secondary-btn" onClick={handleCloseSession} style={{ color: '#f87171' }}>
                      <Trash2 size={16} />
                      <span>End Session</span>
                    </button>
                  </div>
                </div>

                {/* Add Physical Player Form */}
                <form
                  onSubmit={handleAddPhysical}
                  style={{
                    background: 'rgba(0, 0, 0, 0.4)',
                    border: '1px solid rgba(255, 149, 0, 0.25)',
                    borderRadius: '14px',
                    padding: '16px 20px',
                    marginBottom: '24px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ fontWeight: '700', color: '#ffaa33', fontSize: '0.95rem' }}>
                    Add Physical Player:
                  </div>

                  <input
                    type="text"
                    placeholder="Player / Deck Name"
                    value={newPhysicalName}
                    onChange={(e) => setNewPhysicalName(e.target.value)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      borderRadius: '8px',
                      color: '#ffffff',
                      padding: '8px 12px',
                      flex: '1',
                      minWidth: '160px'
                    }}
                  />

                  <input
                    type="number"
                    placeholder="Initial HP"
                    value={newPhysicalScore}
                    onChange={(e) => setNewPhysicalScore(e.target.value)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                      borderRadius: '8px',
                      color: '#ffffff',
                      padding: '8px 12px',
                      width: '100px'
                    }}
                  />

                  <button
                    type="submit"
                    className="caution-cta-btn"
                    style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                    disabled={!newPhysicalName.trim()}
                  >
                    <Plus size={16} />
                    <span>Add to Table</span>
                  </button>
                </form>

                {/* Combined Hybrid Leaderboard */}
                <h4 style={{ color: '#ffaa33', marginBottom: '8px', fontSize: '1.2rem' }}>
                  Live Hybrid Leaderboard ({leaderboard.length} Players)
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
                          <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                            Waiting for players to join... Share code <strong>{captainSession.code}</strong> with digital players or add physical players above!
                          </td>
                        </tr>
                      ) : (
                        leaderboard.map((row, idx) => (
                          <tr key={row.id || row.player_id}>
                            <td style={{ fontWeight: '800', color: idx === 0 ? '#ffaa33' : '#94a3b8' }}>
                              #{idx + 1}
                            </td>

                            <td style={{ fontWeight: '700', color: '#ffffff' }}>
                              {row.player_name}
                            </td>

                            <td>
                              {row.is_digital ? (
                                <span className="badge-digital">
                                  <Smartphone size={13} /> Digital (Auto)
                                </span>
                              ) : (
                                <span className="badge-physical">
                                  🃏 Physical (Manual)
                                </span>
                              )}
                            </td>

                            <td style={{ color: '#cbd5e1' }}>
                              {row.character_id ? (
                                <span>{CHARACTERS[row.character_id]?.name || row.character_id}</span>
                              ) : (
                                <span style={{ opacity: 0.5 }}>-</span>
                              )}
                            </td>

                            <td>
                              <span style={{ fontSize: '1.3rem', fontWeight: '900', color: row.score <= 0 ? '#ef4444' : '#ffffff' }}>
                                {row.score} HP
                              </span>
                            </td>

                            <td>
                              {row.is_digital ? (
                                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                  Auto-synced from phone
                                </span>
                              ) : (
                                <div className="caution-score-ctrl">
                                  <button
                                    className="caution-btn-round"
                                    onClick={() => handleAdjustPhysicalScore(row, -10)}
                                  >
                                    -10
                                  </button>
                                  <button
                                    className="caution-btn-round"
                                    onClick={() => handleAdjustPhysicalScore(row, -1)}
                                  >
                                    -1
                                  </button>
                                  <button
                                    className="caution-btn-round"
                                    onClick={() => handleAdjustPhysicalScore(row, 1)}
                                  >
                                    +1
                                  </button>
                                  <button
                                    className="caution-btn-round"
                                    onClick={() => handleAdjustPhysicalScore(row, 10)}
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
