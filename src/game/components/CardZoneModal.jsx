import React, { useState } from 'react';
import { X, Info, Sparkles } from 'lucide-react';
import { ACTION_CARDS } from '../data/cards';
import { getAssetUrl } from '../data/characters';
import { getFateCardImageUrl } from '../data/fateCards';

export default function CardZoneModal({ player, onClose }) {
  const [activeTab, setActiveTab] = useState('action'); // 'action' | 'fate'
  const hand = player?.actionCardsHand || [];
  const fateHand = player?.fateCardsHand || [];
  
  return (
    <div
      style={{
        position: 'absolute', inset: 0,
        backgroundColor: 'rgba(3, 7, 18, 0.92)',
        backdropFilter: 'blur(12px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 999999, padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'linear-gradient(180deg, #1e1b4b 0%, #0f172a 100%)',
          border: '1.5px solid #FBC80D',
          borderRadius: '16px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.9), 0 0 35px rgba(251, 200, 13, 0.3)',
          width: '100%', maxWidth: '560px', maxHeight: '82vh',
          padding: '20px', color: '#fff',
          display: 'flex', flexDirection: 'column'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid rgba(0,240,255,0.2)', paddingBottom: '12px' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', margin: 0, fontFamily: 'Orbitron, sans-serif', color: '#FBC80D' }}>YOUR CARDS HAND</h2>
            <div style={{ fontSize: '0.75rem', color: '#CBD5E1', marginTop: '4px' }}>Privately view your Action and Fate Cards in hand.</div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}><X size={20} /></button>
        </div>

        {/* Tab Switcher */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
          <button
            onClick={() => setActiveTab('action')}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '8px',
              border: activeTab === 'action' ? '1.5px solid #FBC80D' : '1px solid rgba(255,255,255,0.15)',
              background: activeTab === 'action' ? 'rgba(251, 200, 13, 0.2)' : 'rgba(255,255,255,0.05)',
              color: activeTab === 'action' ? '#FBC80D' : '#94a3b8',
              fontWeight: 'bold',
              fontSize: '0.82rem',
              cursor: 'pointer'
            }}
          >
            ACTION CARDS ({hand.length}/10)
          </button>
          <button
            onClick={() => setActiveTab('fate')}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '8px',
              border: activeTab === 'fate' ? '1.5px solid #c084fc' : '1px solid rgba(255,255,255,0.15)',
              background: activeTab === 'fate' ? 'rgba(192, 132, 252, 0.25)' : 'rgba(255,255,255,0.05)',
              color: activeTab === 'fate' ? '#e9d5ff' : '#94a3b8',
              fontWeight: 'bold',
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <Sparkles size={14} /> FATE CARDS ({fateHand.length})
          </button>
        </div>

        {activeTab === 'action' ? (
          <div style={{ overflowY: 'auto', display: 'grid', gap: '8px', paddingRight: '4px' }}>
            {hand.map((card, i) => {
              const def = ACTION_CARDS.find(c => c.id === card.id) || card;
              return (
                <div
                  key={card.instanceId || i}
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: `1px solid ${def.color || '#fff'}`,
                    borderRadius: '8px',
                    padding: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                  }}
                >
                  <div style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '32px' }}>
                    {def.iconPath ? (
                      <img src={getAssetUrl(def.iconPath)} alt={def.name} style={{ width: '28px', height: '28px', objectFit: 'contain' }} />
                    ) : (
                      def.icon
                    )}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: def.color || '#fff', fontSize: '0.95rem' }}>{def.name}</strong>
                      <span style={{ fontSize: '0.75rem', background: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '4px' }}>
                        ⚡ {def.costET || 0} ET
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', marginTop: '4px', lineHeight: '1.3' }}>
                      {def.desc}
                    </div>
                  </div>
                </div>
              );
            })}
            {hand.length === 0 && (
              <div style={{ textAlign: 'center', padding: '30px', color: 'rgba(255,255,255,0.4)' }}>
                No Action Cards in hand.
              </div>
            )}
          </div>
        ) : (
          <div style={{ overflowY: 'auto', display: 'grid', gap: '10px', paddingRight: '4px' }}>
            {fateHand.map((card, i) => (
              <div
                key={card.instanceId || i}
                style={{
                  background: 'rgba(168, 85, 247, 0.12)',
                  border: '1px solid #c084fc',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px'
                }}
              >
                <img
                  src={getFateCardImageUrl(card)}
                  alt={card.title}
                  style={{
                    width: '46px',
                    height: '66px',
                    objectFit: 'cover',
                    borderRadius: '6px',
                    border: '1px solid #FBC80D'
                  }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: '#FBC80D', fontSize: '0.95rem' }}>
                      #{card.cardNumber} {card.title}
                    </strong>
                    <span style={{
                      fontSize: '0.7rem',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      background: 'rgba(168, 85, 247, 0.3)',
                      color: '#d8b4fe',
                      fontWeight: 'bold'
                    }}>
                      {card.rarity}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#e2e8f0', marginTop: '4px', lineHeight: '1.3' }}>
                    "{card.desc}"
                  </div>
                </div>
              </div>
            ))}
            {fateHand.length === 0 && (
              <div style={{ textAlign: 'center', padding: '30px', color: 'rgba(255,255,255,0.4)' }}>
                No Fate Cards in hand. Roll doubles during combat to earn Fate Cards!
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}


