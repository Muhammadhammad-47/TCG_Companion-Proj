import React from 'react';
import { Layers, Camera } from 'lucide-react';

export default function DeckModeToggle({
  mode = 'digital',
  onChange,
  variant = 'compact', // 'compact' | 'banner'
  disabled = false,
  note = null
}) {
  const isPhysical = mode === 'physical';

  const handleSelect = (nextMode) => {
    if (disabled || nextMode === mode) return;
    onChange?.(nextMode);
  };

  const segmented = (
    <div
      role="group"
      aria-label="Deck Mode"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        background: 'rgba(2, 6, 18, 0.85)',
        border: `1.5px solid ${isPhysical ? 'rgba(57, 255, 20, 0.5)' : 'rgba(0, 240, 255, 0.45)'}`,
        borderRadius: '10px',
        padding: '3px',
        gap: '3px',
        flexShrink: 0,
        boxShadow: isPhysical
          ? '0 0 12px rgba(57, 255, 20, 0.2)'
          : '0 0 12px rgba(0, 240, 255, 0.16)'
      }}
    >
      <button
        type="button"
        disabled={disabled}
        aria-pressed={!isPhysical}
        onClick={() => handleSelect('digital')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: variant === 'banner' ? '6px 12px' : '5px 10px',
          borderRadius: '7px',
          border: 'none',
          background: !isPhysical ? 'linear-gradient(90deg, rgba(0, 240, 255, 0.28), rgba(0, 136, 255, 0.3))' : 'transparent',
          color: !isPhysical ? '#e0f2fe' : '#94a3b8',
          fontSize: variant === 'banner' ? '0.78rem' : '0.73rem',
          fontWeight: !isPhysical ? '900' : '700',
          letterSpacing: '0.3px',
          cursor: disabled ? 'not-allowed' : 'pointer',
          whiteSpace: 'nowrap',
          boxShadow: !isPhysical ? 'inset 0 0 0 1px rgba(0, 240, 255, 0.65)' : 'none',
          transition: 'all 0.15s ease'
        }}
        title="Use the random digital 10-card hand on this device"
      >
        <Layers size={13} />
        <span>Digital Hand</span>
      </button>
      <button
        type="button"
        disabled={disabled}
        aria-pressed={isPhysical}
        onClick={() => handleSelect('physical')}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: variant === 'banner' ? '6px 12px' : '5px 10px',
          borderRadius: '7px',
          border: 'none',
          background: isPhysical ? 'linear-gradient(90deg, rgba(57, 255, 20, 0.28), rgba(0, 200, 83, 0.3))' : 'transparent',
          color: isPhysical ? '#dcfce7' : '#94a3b8',
          fontSize: variant === 'banner' ? '0.78rem' : '0.73rem',
          fontWeight: isPhysical ? '900' : '700',
          letterSpacing: '0.3px',
          cursor: disabled ? 'not-allowed' : 'pointer',
          whiteSpace: 'nowrap',
          boxShadow: isPhysical ? 'inset 0 0 0 1px rgba(57, 255, 20, 0.75)' : 'none',
          transition: 'all 0.15s ease'
        }}
        title="Hide the random digital hand and scan or enter real physical cards"
      >
        <Camera size={13} />
        <span>Physical Cards</span>
      </button>
    </div>
  );

  if (variant === 'banner') {
    return (
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          padding: '9px 12px',
          borderRadius: '12px',
          border: `1.5px solid ${isPhysical ? 'rgba(57, 255, 20, 0.55)' : 'rgba(0, 240, 255, 0.35)'}`,
          background: isPhysical
            ? 'linear-gradient(90deg, rgba(57, 255, 20, 0.12), rgba(6, 16, 28, 0.92))'
            : 'linear-gradient(90deg, rgba(0, 240, 255, 0.1), rgba(6, 16, 28, 0.92))',
          boxSizing: 'border-box'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: '1 1 200px' }}>
          <div style={{
            fontSize: '0.76rem',
            fontWeight: '900',
            letterSpacing: '0.6px',
            color: isPhysical ? '#86efac' : '#7dd3fc',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            {isPhysical ? <Camera size={14} /> : <Layers size={14} />}
            <span>{isPhysical ? 'PHYSICAL CARDS MODE ACTIVE' : 'DIGITAL HAND MODE ACTIVE'}</span>
          </div>
          <div style={{ fontSize: '0.72rem', color: '#cbd5e1', lineHeight: 1.3 }}>
            {note || (isPhysical
              ? 'Digital hand hidden on this device · Scan or enter printed card codes to play.'
              : 'Using your digital 10-card hand · Switch anytime to scan real physical cards.')}
          </div>
        </div>
        {segmented}
      </div>
    );
  }

  return segmented;
}
