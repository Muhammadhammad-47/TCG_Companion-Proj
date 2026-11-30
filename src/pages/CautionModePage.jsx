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
  Plus,
  Minus
} from 'lucide-react';
import './CautionModePage.css';
import { CHARACTERS, getAssetUrl } from '../game/data/characters';
import ElementIcon from '../game/components/ElementIcon';
import { characterLicenseService } from '../services/characterLicenseService';
import { authService } from '../services/authService';
import { 
  fetchSessionByCode, 
  upsertPlayerScore 
} from '../services/cautionSessionService';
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

  // Digital Player Live Match / Session State
  const [joinCode, setJoinCode] = useState('');
  const [activeSession, setActiveSession] = useState(null);
  const [isJoined, setIsJoined] = useState(false);
  const [playerHP, setPlayerHP] = useState(100);
  const [playerET, setPlayerET] = useState(5);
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
  // 2. JOIN CAPTAIN'S LIVE SESSION
  // --------------------------------------------------------------------------
  const handleJoinSession = async () => {
    if (!joinCode || joinCode.trim().length < 4) {
      alert('Please enter a valid Session Code shared by Captain.');
      return;
    }

    setIsSyncing(true);
    setSyncStatus('Searching for live session...');

    try {
      const session = await fetchSessionByCode(joinCode.trim());
      if (!session) {
        setSyncStatus('Session not found. Verify code with Captain.');
        setIsSyncing(false);
        return;
      }

      setActiveSession(session);
      setIsJoined(true);
      setSyncStatus(`Connected to Captain's Session #${session.code}!`);
      soundFX?.playPowerUp?.();

      // Initial auto-sync of digital score to Captain's live scoreboard
      const char = CHARACTERS[selectedCharacterId] || ownedCards[0] || CHARACTERS.chynaman;
      await upsertPlayerScore({
        sessionId: session.id,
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
  // 3. DIGITAL PLAYER: AUTO-SYNC SCORE ON HP CHANGE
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
                      {isJoined ? `Connected to Captain's Session (Auto-Sync Active)` : "Join Captain's Session with Code"}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                      {syncStatus || 'Enter the code shared by Captain so your HP syncs automatically to their scoreboard.'}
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
                  <span className="badge-digital" style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
                    <Sparkles size={14} /> Session #{activeSession?.code} Linked
                  </span>
                )}
              </div>

              {/* Recovered Digital Card Display & Interactive Stats */}
              {selectedChar && (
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

                  {/* Right Column: HP & Controls */}
                  <div>
                    <div className="caution-score-box">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: '#ffaa33' }}>
                        <Heart size={22} />
                        <span style={{ fontSize: '1.1rem', fontWeight: '900', letterSpacing: '0.8px' }}>
                          CURRENT HIT POINTS (SCORE)
                        </span>
                      </div>

                      <div 
                        className="caution-score-number"
                        style={{ color: playerHP <= 25 ? '#ef4444' : '#ffffff' }}
                      >
                        {playerHP}
                      </div>

                      <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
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
                      borderRadius: '14px',
                      padding: '14px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Zap size={22} color="#38bdf8" />
                        <div>
                          <div style={{ fontWeight: '800', fontSize: '1rem', color: '#38bdf8' }}>Energy Tokens (ET)</div>
                          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Resource for character card moves</div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <button
                          className="caution-btn-round"
                          onClick={() => {
                            soundFX?.playClick?.();
                            setPlayerET((prev) => Math.max(0, prev - 1));
                          }}
                        >
                          <Minus size={16} />
                        </button>
                        <span style={{ fontSize: '1.5rem', fontWeight: '900', minWidth: '32px', textAlign: 'center' }}>
                          {playerET}
                        </span>
                        <button
                          className="caution-btn-round"
                          onClick={() => {
                            soundFX?.playClick?.();
                            setPlayerET((prev) => Math.min(10, prev + 1));
                          }}
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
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
