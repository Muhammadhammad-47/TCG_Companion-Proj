import React, { useState, useEffect, useRef } from 'react';
import {
  X, Camera, CameraOff, Keyboard, CheckCircle2, AlertTriangle,
  Sparkles, ShieldAlert, ScanLine, Loader2
} from 'lucide-react';
import { cardIdentificationService, isVisionRecognitionConfigured } from '../../services/cardIdentificationService';
import { findMatchingHandCard } from '../data/cardRegistry';
import { soundFX } from '../utils/audio';

const VISION_COOLDOWN_KEY = 'cv_groq_cooldown_until';
const readCooldownUntil = () => {
  try {
    const val = Number(sessionStorage.getItem(VISION_COOLDOWN_KEY) || 0);
    return Number.isFinite(val) && val > Date.now() ? val : 0;
  } catch {
    return 0;
  }
};
const writeCooldownUntil = (seconds) => {
  try {
    if (seconds > 0) {
      sessionStorage.setItem(VISION_COOLDOWN_KEY, String(Date.now() + seconds * 1000));
    }
  } catch {}
};

export function CardVerifyPanel({
  active = true,
  mode = 'all', // 'all' | 'action' | 'fate'
  actionHand = [],
  fateHand = [],
  onConfirmVerifiedCard, // ({ canonicalCard, matchedHandCard, isInHand, source }) => void
  onCancel = null,
  allowNonHandStaging = false,
  confirmLabelOverride = null,
  hideCancel = false,
  compact = false
}) {
  const [activeTab, setActiveTab] = useState('manual'); // 'manual' | 'camera'
  const [manualCode, setManualCode] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [autoScan, setAutoScan] = useState(true);
  const [result, setResult] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanStatusText, setScanStatusText] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const mountedRef = useRef(true);
  const cameraReqRef = useRef(0);
  const scanReqRef = useRef(0);
  const autoScanFnRef = useRef(null);
  const isScanningRef = useRef(false);
  isScanningRef.current = isScanning;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const stopCamera = () => {
    cameraReqRef.current += 1;
    scanReqRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (mountedRef.current) {
      setCameraActive(false);
    }
  };

  const startCamera = async () => {
    const reqId = ++cameraReqRef.current;
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not supported on this device/browser. Please use Short Code Entry.');
      setCameraActive(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      });
      if (!mountedRef.current || reqId !== cameraReqRef.current || activeTabRef.current !== 'camera') {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      // Best-effort continuous autofocus on cameras that expose focusMode
      try {
        const [videoTrack] = stream.getVideoTracks();
        const caps = videoTrack?.getCapabilities?.();
        if (caps?.focusMode?.includes?.('continuous')) {
          videoTrack.applyConstraints?.({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }
      } catch {}
      streamRef.current = stream;
      setCameraActive(true);
    } catch (err) {
      if (!mountedRef.current || reqId !== cameraReqRef.current) return;
      console.warn('[CardVerifyModal] Camera start failed:', err);
      setCameraError('Camera permission denied or camera unavailable. Please enter the short card code manually.');
      setCameraActive(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cameraReqRef.current += 1;
      scanReqRef.current += 1;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      Promise.resolve(videoRef.current.play?.()).catch((err) => {
        console.warn('[CardVerifyModal] Video play failed:', err);
        if (mountedRef.current) {
          setCameraError('Could not start live video preview. Tap Capture again or enter the short code manually.');
        }
      });
    }
  }, [cameraActive]);

  useEffect(() => {
    if (!active) {
      stopCamera();
      setResult(null);
      setManualCode('');
      setIsScanning(false);
      setCameraError('');
      setScanStatusText('');
      return;
    }
    setResult(null);
    setIsScanning(false);
    setScanStatusText('');
    if (activeTab === 'camera') {
      const cooldownUntil = readCooldownUntil();
      if (cooldownUntil > Date.now()) {
        const remainSec = Math.ceil((cooldownUntil - Date.now()) / 1000);
        const waitLabel = remainSec >= 60 ? `${Math.ceil(remainSec / 60)} min` : `${remainSec}s`;
        setResult({
          status: 'error',
          normalizedCode: null,
          card: null,
          error: `AI scanner cooling down (${waitLabel} left). Please use Short Code Entry.`
        });
      }
      startCamera();
    } else {
      stopCamera();
      setCameraError('');
    }
    return () => stopCamera();
  }, [active, activeTab]);

  // Budget-friendly chained auto-scan: pauses on verified card or API error (never hammers 429 limits)
  useEffect(() => {
    if (!active || activeTab !== 'camera' || !cameraActive || !autoScan || result?.status === 'ok' || result?.status === 'error') {
      return;
    }
    let cancelled = false;
    let timerId = null;
    const scheduleNext = (delayMs) => {
      if (cancelled) return;
      timerId = setTimeout(async () => {
        if (cancelled) return;
        const cooldownUntil = readCooldownUntil();
        if (cooldownUntil > Date.now()) {
          const remainSec = Math.ceil((cooldownUntil - Date.now()) / 1000);
          const waitLabel = remainSec >= 60 ? `${Math.ceil(remainSec / 60)} min` : `${remainSec}s`;
          setResult({
            status: 'error',
            normalizedCode: null,
            card: null,
            error: `AI scanner cooling down (${waitLabel} left). Please use Short Code Entry.`
          });
          return;
        }
        const video = videoRef.current;
        if (video && video.readyState >= 2 && (video.videoWidth || 0) > 0 && !isScanningRef.current) {
          await autoScanFnRef.current?.(true);
          if (!cancelled) scheduleNext(4500);
        } else {
          scheduleNext(500);
        }
      }, delayMs);
    };
    scheduleNext(700);
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [active, activeTab, cameraActive, autoScan, result?.status]);

  if (!active) return null;

  const evaluateResult = (rawResult) => {
    if (!rawResult || rawResult.status !== 'ok' || !rawResult.card) {
      setResult(rawResult);
      return false;
    }

    const card = rawResult.card;
    if (mode === 'action' && card.cardGroup !== 'ACTION') {
      setResult({
        ...rawResult,
        status: 'wrong_group',
        error: `${card.code} (${card.name}) is a Fate Card, not an Action Card. Use the Fate Card workflow instead.`
      });
      return false;
    }
    if (mode === 'fate' && card.cardGroup !== 'FATE') {
      setResult({
        ...rawResult,
        status: 'wrong_group',
        error: `${card.code} (${card.name}) is an Action Card, not a Fate Card. Use the Action Card workflow instead.`
      });
      return false;
    }

    const relevantHand = card.cardGroup === 'FATE' ? fateHand : actionHand;
    const matchedHandCard = findMatchingHandCard(relevantHand, card);
    setResult({
      ...rawResult,
      matchedHandCard,
      isInHand: Boolean(matchedHandCard)
    });
    return true;
  };

  const handleManualLookup = (e) => {
    e?.preventDefault?.();
    if (!manualCode.trim()) return;
    soundFX?.playClick?.();
    const identified = cardIdentificationService.identifyByCode(manualCode.trim());
    if (evaluateResult(identified)) {
      soundFX?.playCard?.();
    }
  };

  const handleCaptureAndScan = async (isAutoTrigger = false) => {
    if (!videoRef.current || isScanning) return;
    const video = videoRef.current;
    if (video.readyState < 2) {
      if (!isAutoTrigger) {
        setCameraError('Camera is still warming up. Please try again in a moment.');
      }
      return;
    }

    const scanId = ++scanReqRef.current;
    setIsScanning(true);
    setCameraError('');
    if (!isAutoTrigger) {
      setResult(null);
    }

    try {
      // Fast path: if a QR/barcode is visible on the card and encodes an exact canonical A-/F- code
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39'] });
          const barcodes = await detector.detect(video);
          for (const bc of barcodes) {
            const rawVal = String(bc?.rawValue || '').trim();
            if (/^[AF]-\d{3}$/.test(rawVal)) {
              const direct = cardIdentificationService.identifyByCode(rawVal);
              if (direct.status === 'ok') {
                if (!mountedRef.current || scanId !== scanReqRef.current || activeTabRef.current !== 'camera') return;
                if (evaluateResult(direct)) soundFX?.playCard?.();
                return;
              }
            }
          }
        } catch {}
      }

      // Only gate the Groq Vision API call (local BarcodeDetector QR uses 0 tokens)
      const cooldownUntil = readCooldownUntil();
      if (cooldownUntil > Date.now()) {
        if (!mountedRef.current || scanId !== scanReqRef.current || activeTabRef.current !== 'camera') return;
        const remainSec = Math.ceil((cooldownUntil - Date.now()) / 1000);
        const waitLabel = remainSec >= 60 ? `${Math.ceil(remainSec / 60)} min` : `${remainSec}s`;
        setResult({
          status: 'error',
          normalizedCode: null,
          card: null,
          error: `AI scanner cooling down (${waitLabel} left). Please use Short Code Entry.`
        });
        return;
      }

      const srcW = video.videoWidth || 640;
      const srcH = video.videoHeight || 480;
      const canvas = canvasRef.current || document.createElement('canvas');
      canvasRef.current = canvas;
      // Keep frame compact (~640px auto / ~800px single manual frame) to reduce Groq ITPM/TPD token usage
      const maxDim = isAutoTrigger ? 640 : 800;
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      canvas.width = Math.max(1, Math.round(srcW * scale));
      canvas.height = Math.max(1, Math.round(srcH * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        if (!isAutoTrigger && mountedRef.current && scanId === scanReqRef.current) {
          setResult({
            status: 'error',
            normalizedCode: null,
            card: null,
            error: 'Could not initialize image capture context. Please enter the short card code manually.'
          });
        }
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', isAutoTrigger ? 0.72 : 0.8);

      if (isAutoTrigger && mountedRef.current && scanId === scanReqRef.current) {
        setScanStatusText('Scanning card frame…');
      }
      const identified = await cardIdentificationService.identifyByCameraFrame(dataUrl, {
        mode
      });
      if (identified?.status === 'error' && identified?.retryAfterSeconds) {
        writeCooldownUntil(identified.retryAfterSeconds);
      }
      if (!mountedRef.current || scanId !== scanReqRef.current || activeTabRef.current !== 'camera') {
        return;
      }
      // During background auto-scan, show concise status for unknown frames instead of failing silently
      if (isAutoTrigger && identified.status === 'unknown') {
        setScanStatusText(identified.error || 'No card clearly recognized yet — hold flat, avoid glare, and center the card.');
        return;
      }
      setScanStatusText('');
      if (evaluateResult(identified)) {
        soundFX?.playCard?.();
      }
    } catch (err) {
      if (!mountedRef.current || scanId !== scanReqRef.current || isAutoTrigger) return;
      console.warn('[CardVerifyModal] Capture error:', err);
      setResult({
        status: 'error',
        normalizedCode: null,
        card: null,
        error: 'Failed to capture camera frame. Please enter the short card code manually.'
      });
    } finally {
      if (mountedRef.current && scanId === scanReqRef.current) {
        setIsScanning(false);
      }
    }
  };

  autoScanFnRef.current = handleCaptureAndScan;

  const handleConfirm = () => {
    if (!result || result.status !== 'ok' || !result.card) return;
    soundFX?.playMenuSelect?.();
    stopCamera();
    if (onConfirmVerifiedCard) {
      onConfirmVerifiedCard({
        canonicalCard: result.card,
        matchedHandCard: result.matchedHandCard || null,
        isInHand: Boolean(result.isInHand),
        source: result.source || activeTab
      });
    }
    onCancel?.();
  };

  const verifiedCard = result?.status === 'ok' ? result.card : null;
  const packColor = verifiedCard?.pack === 'PREMIUM'
    ? '#FBC80D'
    : verifiedCard?.pack === 'FATE'
      ? '#c084fc'
      : '#00f0ff';
  const visionReady = isVisionRecognitionConfigured();

  const nonHandActionText = allowNonHandStaging
    ? 'USE VERIFIED CARD'
    : 'ACKNOWLEDGE CARD';
  const confirmButtonLabel = confirmLabelOverride
    ? confirmLabelOverride(result)
    : (verifiedCard ? (result?.isInHand ? 'SELECT VERIFIED CARD' : nonHandActionText) : 'VERIFY CARD FIRST');

  return (
    <div style={{ color: '#fff', width: '100%' }}>
      {/* Mode Tabs */}
      <style>{'@keyframes cvVerifySpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }'}</style>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: compact ? '10px' : '14px' }}>
          <button
            onClick={() => {
              setResult(null);
              setActiveTab('manual');
            }}
            style={{
              padding: '10px',
              borderRadius: '10px',
              border: activeTab === 'manual' ? '1.5px solid #00f0ff' : '1px solid rgba(255,255,255,0.15)',
              background: activeTab === 'manual' ? 'rgba(0,240,255,0.14)' : 'rgba(255,255,255,0.04)',
              color: activeTab === 'manual' ? '#00f0ff' : '#cbd5e1',
              fontWeight: 'bold',
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <Keyboard size={16} /> SHORT CODE
          </button>
          <button
            onClick={() => {
              setResult(null);
              setActiveTab('camera');
            }}
            style={{
              padding: '10px',
              borderRadius: '10px',
              border: activeTab === 'camera' ? '1.5px solid #FBC80D' : '1px solid rgba(255,255,255,0.15)',
              background: activeTab === 'camera' ? 'rgba(251,200,13,0.14)' : 'rgba(255,255,255,0.04)',
              color: activeTab === 'camera' ? '#FBC80D' : '#cbd5e1',
              fontWeight: 'bold',
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <Camera size={16} /> AI CAMERA SCAN
          </button>
        </div>

        {/* Tab 1: Manual Short Code Entry */}
        {activeTab === 'manual' && (
          <form onSubmit={handleManualLookup} style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'rgba(255,255,255,0.72)', marginBottom: '6px' }}>
              Enter exact printed card code (case-sensitive, dash required)
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'stretch' }}>
              <input
                type="text"
                value={manualCode}
                onChange={(e) => {
                  setManualCode(e.target.value);
                  if (result) setResult(null);
                }}
                placeholder="Enter card code..."
                autoFocus
                style={{
                  flex: '1 1 130px',
                  minWidth: 0,
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1.5px solid rgba(0,240,255,0.45)',
                  background: 'rgba(0,0,0,0.45)',
                  color: '#fff',
                  fontSize: '0.98rem',
                  fontWeight: 'bold',
                  letterSpacing: '1.2px',
                  fontFamily: 'Orbitron, sans-serif'
                }}
              />
              <button
                type="submit"
                disabled={!manualCode.trim()}
                style={{
                  padding: '10px 16px',
                  flexShrink: 0,
                  borderRadius: '10px',
                  border: 'none',
                  background: manualCode.trim() ? 'linear-gradient(90deg, #00f0ff, #0088ff)' : '#334155',
                  color: manualCode.trim() ? '#000' : '#94a3b8',
                  fontWeight: '900',
                  fontSize: '0.84rem',
                  cursor: manualCode.trim() ? 'pointer' : 'not-allowed'
                }}
              >
                VERIFY
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: AI Camera Artwork Scan */}
        {activeTab === 'camera' && (
          <div style={{ marginBottom: '14px' }}>
            {!visionReady && (
              <div style={{
                marginBottom: '10px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(251,200,13,0.45)',
                background: 'rgba(251,200,13,0.1)',
                color: '#fde047',
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <AlertTriangle size={16} />
                <span>AI camera recognition requires <code>VITE_GROQ_API_KEY</code>. Use Short Code Entry if unavailable.</span>
              </div>
            )}

            <div style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '4 / 3',
              background: '#000',
              borderRadius: '12px',
              overflow: 'hidden',
              border: '1.5px solid rgba(251,200,13,0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '10px'
            }}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: cameraActive ? 'block' : 'none'
                }}
              />
              {cameraActive ? (
                <div style={{
                  position: 'absolute',
                  inset: '14% 21%',
                  border: '2px dashed rgba(0, 240, 255, 0.8)',
                  borderRadius: '12px',
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  paddingBottom: '6px'
                }}>
                  <span style={{
                    fontSize: '0.66rem',
                    fontWeight: '800',
                    color: '#e0f2fe',
                    background: 'rgba(0, 0, 0, 0.6)',
                    padding: '2px 7px',
                    borderRadius: '999px',
                    letterSpacing: '0.3px'
                  }}>
                    Center card here · auto-zooms for distance
                  </span>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '16px', color: '#94a3b8', fontSize: '0.84rem' }}>
                  <CameraOff size={32} style={{ marginBottom: '8px' }} />
                  <div>{cameraError || 'Starting camera preview...'}</div>
                </div>
              )}
            </div>

            {cameraActive && cameraError && (
              <div style={{
                marginBottom: '10px',
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(255,153,0,0.14)',
                border: '1px solid rgba(255,153,0,0.45)',
                color: '#fdba74',
                fontSize: '0.78rem'
              }}>
                {cameraError}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => handleCaptureAndScan(false)}
                disabled={!cameraActive || isScanning}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '10px',
                  border: 'none',
                  background: (!cameraActive || isScanning) ? '#334155' : 'linear-gradient(90deg, #FBC80D, #ff9900)',
                  color: (!cameraActive || isScanning) ? '#94a3b8' : '#000',
                  fontWeight: '900',
                  fontSize: '0.9rem',
                  cursor: (!cameraActive || isScanning) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                {isScanning ? <Loader2 size={18} style={{ animation: 'cvVerifySpin 1s linear infinite' }} /> : <ScanLine size={18} />}
                <span>{isScanning ? 'IDENTIFYING CARD...' : 'CAPTURE & IDENTIFY'}</span>
              </button>
              <button
                type="button"
                onClick={() => setAutoScan((prev) => !prev)}
                style={{
                  padding: '12px 12px',
                  borderRadius: '10px',
                  border: autoScan ? '1.5px solid #39ff14' : '1px solid rgba(255,255,255,0.2)',
                  background: autoScan ? 'rgba(57,255,20,0.14)' : 'rgba(255,255,255,0.05)',
                  color: autoScan ? '#39ff14' : '#94a3b8',
                  fontWeight: '800',
                  fontSize: '0.74rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
                title="Automatically scan card artwork or code like a QR scanner"
              >
                {autoScan ? 'AUTO-SCAN: ON' : 'AUTO-SCAN: OFF'}
              </button>
            </div>
            {cameraActive && scanStatusText && !result && (
              <div style={{
                marginTop: '8px',
                padding: '7px 10px',
                borderRadius: '8px',
                background: 'rgba(0, 240, 255, 0.08)',
                border: '1px solid rgba(0, 240, 255, 0.28)',
                color: '#bae6fd',
                fontSize: '0.74rem',
                lineHeight: 1.35
              }}>
                {scanStatusText}
              </div>
            )}
          </div>
        )}

        {/* Result: Error / Unknown / Ambiguous */}
        {result && result.status !== 'ok' && (
          <div style={{
            padding: '12px 14px',
            borderRadius: '12px',
            border: '1.5px solid #ff3b6b',
            background: 'rgba(255, 59, 107, 0.12)',
            color: '#ff9bb3',
            fontSize: '0.86rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            marginBottom: '12px'
          }}>
            <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <div style={{ fontWeight: 'bold', color: '#fff', marginBottom: '2px' }}>
                {result.status === 'ambiguous'
                  ? 'Ambiguous Card Scan'
                  : result.status === 'wrong_group'
                    ? 'Wrong Card Type'
                    : result.status === 'invalid'
                      ? 'Invalid Code Format'
                      : result.status === 'error'
                        ? 'Scan Unavailable'
                        : 'Card Not Recognized'}
              </div>
              <div>{result.error}</div>
            </div>
          </div>
        )}

        {/* Result: Verified Canonical Card */}
        {verifiedCard && (
          <div style={{
            padding: '14px',
            borderRadius: '12px',
            border: `1.5px solid ${packColor}`,
            background: 'rgba(15, 23, 42, 0.85)',
            marginBottom: '12px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '3px 9px',
                borderRadius: '6px',
                background: 'rgba(255,255,255,0.08)',
                border: `1px solid ${packColor}`,
                color: packColor,
                fontSize: '0.74rem',
                fontWeight: '900',
                fontFamily: 'Orbitron, sans-serif'
              }}>
                <Sparkles size={12} /> {verifiedCard.code} · {verifiedCard.pack}
              </span>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                {verifiedCard.cardGroup === 'ACTION' ? `${verifiedCard.costET} ET` : (verifiedCard.rarity || 'FATE')}
                {verifiedCard.element ? ` · ${verifiedCard.element}` : ''}
              </span>
            </div>

            <div style={{ fontSize: '1.12rem', fontWeight: '900', color: '#fff', marginBottom: '6px' }}>
              {verifiedCard.name}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'rgba(255,255,255,0.82)', lineHeight: 1.45, marginBottom: '10px' }}>
              {verifiedCard.desc}
            </div>

            {verifiedCard.requiresPhysicalCharacterPrompt && (
              <div style={{
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(251,200,13,0.12)',
                border: '1px solid rgba(251,200,13,0.45)',
                color: '#fde047',
                fontSize: '0.78rem',
                marginBottom: '8px'
              }}>
                ⚔️ <strong>Physical Character Card Required:</strong> After confirming, place your physical Character Card in the center of the table (no scan/QR claim needed).
              </div>
            )}

            {!result.isInHand && (
              <div style={{
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(255,153,0,0.12)',
                border: '1px solid rgba(255,153,0,0.5)',
                color: '#fdba74',
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '6px'
              }}>
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>
                  {allowNonHandStaging ? (
                    <>This card ({verifiedCard.code}) is not in your random digital hand. Click <strong>USE VERIFIED CARD</strong> below to stage it and choose your target/move before confirming.</>
                  ) : (
                    <>This card ({verifiedCard.code}) is not currently in your digital hand. You can review its official definition above, and it will not silently substitute or play another card.</>
                  )}
                </span>
              </div>
            )}

            {result.isInHand && (
              <div style={{
                padding: '6px 10px',
                borderRadius: '8px',
                background: 'rgba(57,255,20,0.12)',
                border: '1px solid rgba(57,255,20,0.45)',
                color: '#86efac',
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <CheckCircle2 size={15} />
                <span>Matched card in your digital hand! Ready to select.</span>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={handleConfirm}
            disabled={!verifiedCard}
            style={{
              flex: 1,
              padding: '12px',
              borderRadius: '10px',
              border: 'none',
              background: verifiedCard ? 'linear-gradient(90deg, #39ff14, #00c853)' : '#334155',
              color: verifiedCard ? '#000' : '#94a3b8',
              fontWeight: '900',
              fontSize: '0.9rem',
              cursor: verifiedCard ? 'pointer' : 'not-allowed'
            }}
          >
            {confirmButtonLabel}
          </button>
          {!hideCancel && onCancel && (
            <button
              onClick={() => {
                stopCamera();
                onCancel();
              }}
              style={{
                padding: '12px 16px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'transparent',
                color: '#fff',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
            >
              Cancel
            </button>
          )}
        </div>

        <div style={{ marginTop: '10px', fontSize: '0.72rem', color: '#64748b', textAlign: 'center' }}>
          Gameplay verification only — separate from Character Card QR ownership claims.
        </div>
      </div>
  );
}

export default function CardVerifyModal({
  isOpen,
  onClose,
  mode = 'all', // 'all' | 'action' | 'fate'
  actionHand = [],
  fateHand = [],
  onConfirmVerifiedCard, // ({ canonicalCard, matchedHandCard, isInHand, source }) => void
  allowNonHandStaging = false
}) {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 6, 18, 0.9)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000000,
        padding: '16px'
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClose?.();
      }}
    >
      <div
        style={{
          background: 'linear-gradient(160deg, #0b1630 0%, #050a18 100%)',
          border: '1.5px solid #00f0ff',
          borderRadius: '18px',
          boxShadow: '0 24px 70px rgba(0, 0, 0, 0.92), 0 0 36px rgba(0, 240, 255, 0.25)',
          width: '100%',
          maxWidth: '500px',
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: '20px',
          color: '#fff'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '12px' }}>
          <div>
            <div style={{ fontSize: '0.7rem', color: '#00f0ff', letterSpacing: '1.2px', fontWeight: 'bold' }}>
              PHYSICAL-TO-DIGITAL VERIFICATION
            </div>
            <h2 style={{ margin: '2px 0 0 0', fontSize: '1.2rem', fontFamily: 'Orbitron, sans-serif' }}>
              {mode === 'fate' ? 'VERIFY FATE CARD' : mode === 'action' ? 'VERIFY ACTION CARD' : 'VERIFY PHYSICAL CARD'}
            </h2>
          </div>
          <button
            onClick={() => onClose?.()}
            style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: '4px' }}
          >
            <X size={22} />
          </button>
        </div>

        <CardVerifyPanel
          active={isOpen}
          mode={mode}
          actionHand={actionHand}
          fateHand={fateHand}
          onConfirmVerifiedCard={onConfirmVerifiedCard}
          onCancel={onClose}
          allowNonHandStaging={allowNonHandStaging}
        />
      </div>
    </div>
  );
}
