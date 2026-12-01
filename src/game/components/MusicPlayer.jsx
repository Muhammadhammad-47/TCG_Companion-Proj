import React, { useState, useEffect, useRef } from 'react';
import { musicService } from '../../services/musicService';
import { Music, Play, Pause, SkipForward, Volume2, VolumeX, ChevronDown } from 'lucide-react';

export default function MusicPlayer() {
  const [musicTracks, setMusicTracks] = useState([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMusicPlayerOpen, setIsMusicPlayerOpen] = useState(false);
  const [volume, setVolume] = useState(() => {
    try {
      const saved = localStorage.getItem('musicVolume');
      return saved ? parseFloat(saved) : 0.5;
    } catch {
      return 0.5;
    }
  });
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef(null);

  const clampMusicPos = (x, y, isOpen) => {
    const width = isOpen ? 340 : 130;
    const height = isOpen ? 380 : 54;
    const maxX = Math.max(10, (typeof window !== 'undefined' ? window.innerWidth : 1200) - width - 15);
    const maxY = Math.max(10, (typeof window !== 'undefined' ? window.innerHeight : 800) - height - 15);
    return {
      x: Math.min(Math.max(15, x), maxX),
      y: Math.min(Math.max(15, y), maxY)
    };
  };

  // Default top-left below header so it never overlaps the bottom END TURN button
  const [musicPlayerPos, setMusicPlayerPos] = useState(() => ({ x: 24, y: 76 }));
  const [isDraggingMusic, setIsDraggingMusic] = useState(false);
  const musicDragRef = useRef({ startX: 0, startY: 0, origX: 0, origY: 0, hasMoved: false });

  useEffect(() => {
    let mounted = true;
    musicService.getApprovedMusic().then(tracks => {
      if (mounted && tracks && tracks.length > 0) {
        setMusicTracks(tracks);
      }
    }).catch(err => console.warn('Failed to load music tracks:', err));
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('musicVolume', String(volume));
    } catch {}
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    if (!audioRef.current || musicTracks.length === 0) return;
    if (isPlaying) {
      audioRef.current.play().catch(() => {});
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying, currentTrackIndex, musicTracks.length]);

  useEffect(() => {
    const handleResize = () => {
      setMusicPlayerPos(curr => clampMusicPos(curr.x, curr.y, isMusicPlayerOpen));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isMusicPlayerOpen]);

  const handleToggleMusicOpen = () => {
    setIsMusicPlayerOpen(prev => {
      const next = !prev;
      setMusicPlayerPos(curr => clampMusicPos(curr.x, curr.y, next));
      return next;
    });
  };

  const handleDragPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('.no-drag')) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = musicPlayerPos.x;
    const origY = musicPlayerPos.y;
    musicDragRef.current = { startX, startY, origX, origY, hasMoved: false };

    const onPointerMove = (moveEvt) => {
      const dx = moveEvt.clientX - startX;
      const dy = moveEvt.clientY - startY;
      if (Math.hypot(dx, dy) > 4) {
        musicDragRef.current.hasMoved = true;
        setIsDraggingMusic(true);
        setMusicPlayerPos(clampMusicPos(origX + dx, origY + dy, isMusicPlayerOpen));
      }
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      setTimeout(() => {
        setIsDraggingMusic(false);
      }, 50);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  if (musicTracks.length === 0) return null;

  return (
    <div
      onPointerDown={!isMusicPlayerOpen ? handleDragPointerDown : undefined}
      onClick={!isMusicPlayerOpen ? () => {
        if (!musicDragRef.current.hasMoved) {
          handleToggleMusicOpen();
        }
      } : undefined}
      style={{
        position: 'fixed',
        left: `${musicPlayerPos.x}px`,
        top: `${musicPlayerPos.y}px`,
        background: 'var(--bg-card)',
        border: '2px solid rgba(251, 200, 13, 0.6)',
        borderRadius: '16px',
        padding: isMusicPlayerOpen ? '16px' : '10px 16px',
        minWidth: isMusicPlayerOpen ? '320px' : 'auto',
        maxWidth: '350px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.85)',
        zIndex: 99999,
        backdropFilter: 'blur(12px)',
        transition: isDraggingMusic ? 'none' : 'box-shadow 0.2s ease',
        fontFamily: 'Bebas Neue, sans-serif',
        cursor: !isMusicPlayerOpen ? (isDraggingMusic ? 'grabbing' : 'grab') : 'default',
        userSelect: 'none',
        touchAction: 'none'
      }}
      title={!isMusicPlayerOpen ? 'Click to open playlist • Drag to move' : undefined}
    >
      {!isMusicPlayerOpen ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#FBC80D' }}>
          <Music size={22} />
          <span style={{ fontWeight: 'bold', fontSize: '1.05rem', letterSpacing: '0.5px' }}>
            PLAYLIST
          </span>
          {isPlaying && (
            <span style={{
              display: 'inline-block',
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: '#39ff14',
              boxShadow: '0 0 6px #39ff14'
            }} />
          )}
        </div>
      ) : (
        <>
          <div
            onPointerDown={handleDragPointerDown}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px',
              cursor: isDraggingMusic ? 'grabbing' : 'grab',
              paddingBottom: '6px',
              borderBottom: '1px solid rgba(255,255,255,0.1)'
            }}
            title="Drag header to move"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#FBC80D' }}>
              <Music size={20} />
              <span style={{ fontWeight: 'bold', fontSize: '1.05rem', letterSpacing: '0.5px' }}>
                MUSIC PLAYLIST
              </span>
              <span style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.4)', letterSpacing: '0.5px' }}>
                (DRAG)
              </span>
            </div>
            <button
              className="no-drag"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleMusicOpen();
              }}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(251,200,13,0.3)',
                borderRadius: '6px',
                color: '#FBC80D',
                cursor: 'pointer',
                padding: '4px 6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title="Minimize to pill"
            >
              <ChevronDown size={18} />
            </button>
          </div>

          <div style={{ marginBottom: '12px', paddingBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ color: '#fff', fontWeight: 'bold', fontSize: '0.95rem', marginBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {musicTracks[currentTrackIndex]?.title || 'No Track'}
            </div>
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem' }}>
              by {musicTracks[currentTrackIndex]?.username || 'Unknown'}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginBottom: '12px' }}>
            <button
              className="no-drag"
              onClick={() => {
                const newIndex = currentTrackIndex > 0 ? currentTrackIndex - 1 : musicTracks.length - 1;
                setCurrentTrackIndex(newIndex);
                setIsPlaying(true);
              }}
              style={{ background: 'rgba(251,200,13,0.2)', border: '1px solid rgba(251,200,13,0.4)', color: '#FBC80D', padding: '8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              title="Previous"
            >
              <SkipForward size={18} style={{ transform: 'rotate(180deg)' }} />
            </button>

            <button
              className="no-drag"
              onClick={() => setIsPlaying(!isPlaying)}
              style={{ background: 'linear-gradient(135deg, #FBC80D, #FFD700)', border: 'none', color: '#000', padding: '12px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 16px rgba(251,200,13,0.4)' }}
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={24} /> : <Play size={24} />}
            </button>

            <button
              className="no-drag"
              onClick={() => {
                const newIndex = currentTrackIndex < musicTracks.length - 1 ? currentTrackIndex + 1 : 0;
                setCurrentTrackIndex(newIndex);
                setIsPlaying(true);
              }}
              style={{ background: 'rgba(251,200,13,0.2)', border: '1px solid rgba(251,200,13,0.4)', color: '#FBC80D', padding: '8px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              title="Next"
            >
              <SkipForward size={18} />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <button
              className="no-drag"
              onClick={() => setIsMuted(!isMuted)}
              style={{ background: 'none', border: 'none', color: isMuted ? '#ff6b8f' : '#FBC80D', cursor: 'pointer', padding: '4px' }}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
            <input
              className="no-drag"
              type="range"
              min="0"
              max="100"
              value={volume * 100}
              onChange={(e) => setVolume(parseFloat(e.target.value) / 100)}
              style={{ flex: 1, accentColor: '#FBC80D' }}
              title="Volume"
            />
            <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem', minWidth: '35px' }}>
              {Math.round(volume * 100)}%
            </span>
          </div>

          <div style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)', marginBottom: '6px', fontWeight: 'bold', letterSpacing: '0.5px' }}>
            PLAYLIST ({musicTracks.length})
          </div>
          <div className="no-drag" style={{ maxHeight: '150px', overflowY: 'auto', background: 'rgba(0,0,0,0.3)', borderRadius: '8px', padding: '6px' }}>
            {musicTracks.map((track, idx) => (
              <button
                key={track.id || idx}
                className="no-drag"
                onClick={() => {
                  setCurrentTrackIndex(idx);
                  setIsPlaying(true);
                }}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  background: idx === currentTrackIndex ? 'rgba(251,200,13,0.2)' : 'transparent',
                  border: idx === currentTrackIndex ? '1px solid rgba(251,200,13,0.4)' : '1px solid transparent',
                  color: idx === currentTrackIndex ? '#FBC80D' : 'rgba(255,255,255,0.7)',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  marginBottom: '4px',
                  fontSize: '0.8rem',
                  fontFamily: 'Bebas Neue, sans-serif',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{ fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {idx === currentTrackIndex ? '▶ ' : ''}{track.title}
                </div>
                <div style={{ fontSize: '0.7rem', opacity: 0.7, marginTop: '2px' }}>
                  by {track.username || 'Unknown'}
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      <audio
        ref={audioRef}
        src={musicTracks[currentTrackIndex]?.music_url}
        autoPlay={isPlaying}
        loop={false}
        onEnded={() => {
          const nextIndex = currentTrackIndex < musicTracks.length - 1 ? currentTrackIndex + 1 : 0;
          setCurrentTrackIndex(nextIndex);
          setIsPlaying(true);
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />
    </div>
  );
}
