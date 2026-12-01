import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swords, Zap, Shield, Skull, Dices, Play, Radio } from 'lucide-react';
import { soundFX } from '../utils/audio';
import { APP_CONFIG } from '../../config';


const LOADING_STEPS = [
  { text: 'Loading Tactical Engine...', icon: <Zap size={16} color="var(--neon-cyan)" /> },
  { text: 'Calibrating Red & Gold Dice...', icon: <Dices size={16} color="var(--neon-crimson)" /> },
  { text: 'Syncing Action Deck & Cards...', icon: <Swords size={16} color="#FBC80D" /> },
  { text: 'Charging Stability Crystals...', icon: <Shield size={16} color="var(--neon-cyan)" /> },
  { text: 'Scanning Zombie Bio-Threats...', icon: <Skull size={16} color="#39ff14" /> },
  { text: 'Battlefield Ready!', icon: <Play size={16} color="#ffffff" /> }
];

export default function LoadingScreen({ onComplete }) {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [readyToEnter, setReadyToEnter] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setReadyToEnter(true);
          soundFX.playPowerUp();
          return 100;
        }
        const jump = Math.floor(Math.random() * 12) + 10;
        const next = Math.min(100, prev + jump);

        const nextStep = Math.min(
          LOADING_STEPS.length - 1,
          Math.floor((next / 100) * LOADING_STEPS.length)
        );
        setStepIndex(nextStep);

        return next;
      });
    }, 90);

    return () => clearInterval(interval);
  }, []);

  const handleStartGame = () => {
    soundFX.playGameStart();
    soundFX.startBGM();
    onComplete();
  };

  return (
    <div style={{ width: '100%', height: '100%' }}>
      
      <div className="webgl-screen loader-screen">
        {/* Background Neon Elements */}
        <div className="menu-bg-elements">
          <div className="neon-streak-red"></div>
          <div className="neon-streak-blue"></div>
          <div className="subtle-watermark-card left-wm"></div>
          <div className="subtle-watermark-card right-wm"></div>
        </div>

        <div className="loader-center-content">
          {/* Brand Banner */}
          <div className="loader-brand-card">
            <div className="brand-pill-badge">注意!</div>
            <h1 className="game-main-title">
              <span className="title-dance">Dance With</span>
              <span className="title-mii">Mii!</span>
            </h1>
            <span className="brand-tcg-text">TCG COMPANION</span>
            <p className="brand-slogan">Track. Play. Win Together.</p>
          </div>

          {/* Progress Section */}
          <div className="loader-progress-box">
            <div className="loader-status-row">
              <div className="step-info-group">
                {LOADING_STEPS[stepIndex].icon}
                <span className="step-text">{LOADING_STEPS[stepIndex].text}</span>
              </div>
              <span className="loader-percentage-text">{progress}%</span>
            </div>

            <div className="loader-track-bar">
              <div
                className="loader-fill-bar"
                style={{ width: `${progress}%` }}
              >
                <div className="loader-fill-glow"></div>
              </div>
            </div>

            {/* Segment Notches */}
            <div className="loader-notches-row">
              {[...Array(10)].map((_, i) => (
                <div
                  key={i}
                  className={`notch-item ${progress >= (i + 1) * 10 ? 'notch-active' : ''}`}
                />
              ))}
            </div>
          </div>

          {/* Action Area */}
          <div className="loader-action-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            {readyToEnter ? (
              <>
                <button
                  className="btn-enter-game-cta"
                  onClick={handleStartGame}
                  autoFocus
                >
                  <Play size={22} fill="currentColor" />
                  <span>ENTER ARENA</span>
                  <Play size={22} fill="currentColor" />
                </button>
                <button
                  onClick={() => {
                    soundFX.playMenuSelect();
                    navigate('/caution');
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    padding: '12px 28px',
                    borderRadius: '14px',
                    background: 'rgba(10, 18, 40, 0.88)',
                    border: '1.5px solid rgba(0, 240, 255, 0.55)',
                    color: '#00f0ff',
                    fontFamily: 'Bebas Neue, sans-serif',
                    fontSize: '1.25rem',
                    letterSpacing: '1.5px',
                    cursor: 'pointer',
                    boxShadow: '0 4px 18px rgba(0, 240, 255, 0.2)',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <Radio size={18} />
                  <span>CAUTION MODE · JOIN WITH ROOM CODE</span>
                </button>
              </>
            ) : (
              <div className="loader-pulsing-tag">
                <span className="pulse-dot"></span>
                <span>INITIALIZING WEBGL ARENA...</span>
              </div>
            )}
          </div>
        </div>

        <footer className="menu-footer">

          <span className="footer-version-tag">{APP_CONFIG.version}</span>
        </footer>
      </div>
      
    </div>
  );
}

