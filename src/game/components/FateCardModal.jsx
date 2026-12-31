import React, { useState, useEffect, useRef } from 'react';
import { X, Sparkles, Target, Dices, AlertTriangle, Shield, Check, Flame, Skull } from 'lucide-react';
import { getFateCardImageUrl, FATE_CARDS } from '../data/fateCards';
import { soundFX } from '../utils/audio';
import { CardVerifyPanel } from './CardVerifyModal';

export default function FateCardModal({
  isOpen,
  onClose,
  fateCards = [],
  allPlayers = [],
  currentPlayerId,
  isMyTurn = true,
  isMandatory = false,
  mandatoryCard = null,
  doublesTriggered = false,
  justDrawnCard = null,
  onPlayFateCard,
  onDrawFateCard,
  playMode = 'digital',
  initialPanel = null,
  stagedPhysicalCard = null
}) {
  const isPhysicalMode = playMode === 'physical' && !isMandatory;
  const resolveInitialDoublesCard = () => {
    if (justDrawnCard) {
      return fateCards.find(c => c.instanceId === justDrawnCard.instanceId) || justDrawnCard;
    }
    return fateCards[fateCards.length - 1] || null;
  };
  const [selectedCard, setSelectedCard] = useState(
    isPhysicalMode ? null : (mandatoryCard || (doublesTriggered ? resolveInitialDoublesCard() : null) || fateCards[0] || null)
  );
  const [activePanel, setActivePanel] = useState(
    isPhysicalMode ? 'scan' : ((initialPanel === 'scan' && !isMandatory && !doublesTriggered) ? 'scan' : 'hand')
  );
  const [selectedTargetId, setSelectedTargetId] = useState(
    allPlayers.find(p => p.id !== currentPlayerId)?.id || ''
  );
  const [isResolving, setIsResolving] = useState(false);
  const [isRollingDice, setIsRollingDice] = useState(false);
  const [jackpotDice, setJackpotDice] = useState(null);
  const [rollResult, setRollResult] = useState(null);
  const [verifyNotice, setVerifyNotice] = useState('');
  const timersRef = useRef([]);

  const clearPendingTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearPendingTimers();
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearPendingTimers();
      setIsResolving(false);
      setIsRollingDice(false);
      return;
    }
    if (isMandatory) {
      setActivePanel('hand');
      if (mandatoryCard) setSelectedCard(mandatoryCard);
      return;
    }
    if (stagedPhysicalCard) {
      setActivePanel(stagedPhysicalCard.isPhysicalVerified ? 'scan' : 'hand');
      setSelectedCard(stagedPhysicalCard);
      return;
    }
    if (isPhysicalMode) {
      setActivePanel('scan');
      setSelectedCard((prev) => (prev?.isPhysicalVerified ? prev : null));
    } else if (doublesTriggered) {
      setActivePanel('hand');
      const drawnMatch = justDrawnCard
        ? (fateCards.find(c => c.instanceId === justDrawnCard.instanceId) || justDrawnCard)
        : (fateCards[fateCards.length - 1] || null);
      if (drawnMatch) setSelectedCard(drawnMatch);
    } else {
      setActivePanel(initialPanel === 'scan' ? 'scan' : 'hand');
    }
  }, [isOpen, playMode, initialPanel, isMandatory, isPhysicalMode, mandatoryCard, stagedPhysicalCard?.instanceId, doublesTriggered, justDrawnCard?.instanceId]);

  if (!isOpen) return null;

  const opponents = allPlayers.filter(p => p.id !== currentPlayerId);
  const currentCard = (isMandatory && mandatoryCard && fateCards.find(c => c.instanceId === mandatoryCard.instanceId || c.cardNumber === mandatoryCard.cardNumber))
    || (selectedCard && (selectedCard.isPhysicalVerified ? selectedCard : (isPhysicalMode ? null : (fateCards.find(c => c.instanceId === selectedCard.instanceId) || (doublesTriggered && justDrawnCard && selectedCard.instanceId === justDrawnCard.instanceId ? justDrawnCard : null)))))
    || (isPhysicalMode ? null : (doublesTriggered && justDrawnCard ? (fateCards.find(c => c.instanceId === justDrawnCard.instanceId) || justDrawnCard) : fateCards[fateCards.length - 1]))
    || null;
  const effectiveTargetId = (selectedTargetId && opponents.some(o => o.id === selectedTargetId))
    ? selectedTargetId
    : (opponents[0]?.id || '');

  const getRarityBadgeColor = (rarity) => {
    switch (rarity) {
      case 'Secret Rare': return { bg: 'rgba(255, 0, 128, 0.25)', border: '#ff0080', text: '#ff66c4' };
      case 'Ultra Rare': return { bg: 'rgba(155, 89, 182, 0.25)', border: '#a855f7', text: '#d8b4fe' };
      case 'Super Rare': return { bg: 'rgba(251, 200, 13, 0.25)', border: '#FBC80D', text: '#fde047' };
      case 'Rare': return { bg: 'rgba(59, 130, 246, 0.25)', border: '#3b82f6', text: '#93c5fd' };
      default: return { bg: 'rgba(16, 185, 129, 0.25)', border: '#10b981', text: '#6ee7b7' };
    }
  };

  const handleSelectCard = (card) => {
    if (isResolving || isRollingDice) return;
    soundFX?.playMenuHover?.();
    setSelectedCard(card);
    setRollResult(null);
    setJackpotDice(null);
  };

  const handleActivate = () => {
    if (!currentCard || !onPlayFateCard || isRollingDice || isResolving) return;
    soundFX?.playCard?.();

    let computedRollResult = null;
    // If card has dice roll effect (like Fate Roll or Jackpot), handle roll preview
    if (currentCard.cardNumber === 11) { // Fate Roll
      const roll = Math.floor(Math.random() * 6) + 1;
      let outcome = '';
      if (roll <= 2) outcome = 'Rolled ' + roll + ': Lose 20 HP!';
      else if (roll <= 4) outcome = 'Rolled ' + roll + ': Recover 20 HP!';
      else outcome = 'Rolled ' + roll + ': Received 1 Energy Token!';
      computedRollResult = { roll, outcome };
      setRollResult(computedRollResult);
    } else if (currentCard.cardNumber === 16) { // Jackpot: 3-Dice Roll
      setIsRollingDice(true);
      soundFX?.playDiceRoll?.();
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const d3 = Math.floor(Math.random() * 6) + 1;
      const match = d1 === d2 && d2 === d3;
      computedRollResult = {
        roll: `${d1}-${d2}-${d3}`,
        dice: [d1, d2, d3],
        outcome: match
          ? `Rolled [${d1}, ${d2}, ${d3}] — TRIPLE MATCH! JACKPOT! +3 Energy Tokens!`
          : `Rolled [${d1}, ${d2}, ${d3}] — No match. 0 Energy Tokens.`
      };
      const t1 = setTimeout(() => {
        setIsRollingDice(false);
        setJackpotDice([d1, d2, d3]);
        setRollResult(computedRollResult);
        setIsResolving(true);
        const t2 = setTimeout(() => {
          onPlayFateCard({
            card: currentCard,
            targetId: currentCard.targetRequired ? effectiveTargetId : null,
            rollData: computedRollResult
          });
          setIsResolving(false);
          setRollResult(null);
          setJackpotDice(null);
          setSelectedCard(null);
        }, 1200);
        timersRef.current.push(t2);
      }, 750);
      timersRef.current.push(t1);
      return;
    }

    setIsResolving(true);
    const t = setTimeout(() => {
      onPlayFateCard({
        card: currentCard,
        targetId: currentCard.targetRequired ? effectiveTargetId : null,
        rollData: computedRollResult
      });
      setIsResolving(false);
      setRollResult(null);
      setJackpotDice(null);
      setSelectedCard(null);
    }, 600);
    timersRef.current.push(t);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(4, 7, 20, 0.94)',
        backdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 999999,
        padding: '16px'
      }}
      onClick={isMandatory ? undefined : onClose}
    >
      <div
        style={{
          background: 'linear-gradient(135deg, #13092e 0%, #0a041c 60%, #04020a 100%)',
          border: '2px solid #a855f7',
          boxShadow: '0 25px 80px rgba(0,0,0,0.95), 0 0 40px rgba(168, 85, 247, 0.35)',
          borderRadius: '24px',
          width: '100%',
          maxWidth: '860px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          color: '#fff'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '18px 24px',
          borderBottom: '1px solid rgba(168, 85, 247, 0.25)',
          background: 'rgba(20, 10, 45, 0.6)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #8b5cf6, #d946ef)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 15px rgba(217, 70, 239, 0.5)'
            }}>
              <Sparkles size={22} color="#fff" />
            </div>
            <div>
              <h2 style={{
                margin: 0,
                fontSize: '1.35rem',
                fontFamily: 'Orbitron, sans-serif',
                letterSpacing: '1px',
                background: 'linear-gradient(90deg, #e9d5ff, #fbc80d)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent'
              }}>
                FATE CARDS (フェイトカード)
              </h2>
              <div style={{ fontSize: '0.8rem', color: isPhysicalMode ? '#86efac' : '#c084fc', marginTop: '2px' }}>
                {isPhysicalMode
                  ? 'Physical Fate Mode · Scan or enter printed card code'
                  : `Hand: ${fateCards.length} Card${fateCards.length === 1 ? '' : 's'} Held • Claimed via Combat Doubles`}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {!isMandatory && (
              isPhysicalMode ? (
                <span style={{
                  background: 'rgba(57, 255, 20, 0.14)',
                  border: '1px solid #39ff14',
                  color: '#86efac',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  fontSize: '0.75rem',
                  fontWeight: '900',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px'
                }}>
                  <Sparkles size={13} /> PHYSICAL MODE
                </span>
              ) : (
                <button
                  onClick={() => {
                    soundFX?.playClick?.();
                    setActivePanel((prev) => (prev === 'scan' ? 'hand' : 'scan'));
                  }}
                  style={{
                    background: activePanel === 'scan' ? 'rgba(0, 240, 255, 0.25)' : 'rgba(0, 240, 255, 0.14)',
                    border: '1px solid #00f0ff',
                    color: '#00f0ff',
                    padding: '6px 12px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Sparkles size={14} /> {activePanel === 'scan' ? 'Back to Hand' : 'Scan / Code'}
                </button>
              )
            )}
            {onDrawFateCard && !isPhysicalMode && (
              <button
                onClick={() => {
                  soundFX?.playDiceRoll?.();
                  onDrawFateCard();
                }}
                style={{
                  background: 'rgba(168, 85, 247, 0.15)',
                  border: '1px solid #c084fc',
                  color: '#e9d5ff',
                  padding: '6px 14px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '0.82rem',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Dices size={15} /> Draw from Fate Deck
              </button>
            )}
            {!isMandatory && (
              <button
                onClick={() => {
                  soundFX?.playClick?.();
                  onClose();
                }}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: 'none',
                  color: '#fff',
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={20} />
              </button>
            )}
          </div>
        </div>

        {doublesTriggered && (
          <div
            data-testid="fate-doubles-banner"
            style={{
              padding: '10px 18px',
              background: isPhysicalMode
                ? 'linear-gradient(90deg, rgba(57, 255, 20, 0.16), rgba(251, 200, 13, 0.14))'
                : 'linear-gradient(90deg, rgba(168, 85, 247, 0.24), rgba(251, 200, 13, 0.16))',
              borderBottom: isPhysicalMode
                ? '1px solid rgba(57, 255, 20, 0.5)'
                : '1px solid rgba(251, 200, 13, 0.55)',
              color: '#fef08a',
              fontSize: '0.84rem',
              fontWeight: '800',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Dices size={16} color="#FBC80D" />
            <span>
              {isPhysicalMode
                ? 'DOUBLES ROLLED! Draw a physical Fate Card from your deck, then scan or enter its code below.'
                : (currentCard && !currentCard.isPhysicalVerified
                    ? `DOUBLES ROLLED! You drew Fate Card #${currentCard.cardNumber} (${currentCard.title}) — play it now or close to keep it in hand.`
                    : 'DOUBLES ROLLED! You earned a Fate Card — play it now or close to keep it in hand.')}
            </span>
          </div>
        )}

        {verifyNotice && (
          <div style={{
            padding: '10px 18px',
            background: 'rgba(255, 153, 0, 0.14)',
            borderBottom: '1px solid rgba(255, 153, 0, 0.45)',
            color: '#fdba74',
            fontSize: '0.82rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>{verifyNotice}</span>
            <button onClick={() => setVerifyNotice('')} style={{ background: 'none', border: 'none', color: '#fdba74', cursor: 'pointer', fontWeight: 'bold' }}>×</button>
          </div>
        )}

        {/* Content Body: Left Cards List + Right Detailed Card Visualizer */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Left: Hand Grid OR Inline Scan/Code */}
          <div style={{
            width: isPhysicalMode || activePanel === 'scan' ? '48%' : '42%',
            minWidth: 0,
            boxSizing: 'border-box',
            borderRight: '1px solid rgba(168, 85, 247, 0.2)',
            padding: '16px',
            overflowY: 'auto',
            overflowX: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
              <div style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '1px' }}>
                {isPhysicalMode ? 'Scan / Enter Physical Fate Card:' : 'Your Fate Cards Collection:'}
              </div>
              {!isPhysicalMode && !isMandatory && (
                <div style={{ display: 'inline-flex', gap: '4px', background: 'rgba(255,255,255,0.05)', padding: '3px', borderRadius: '8px', border: '1px solid rgba(168,85,247,0.3)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX?.playClick?.();
                      setActivePanel('hand');
                    }}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: 'none',
                      background: activePanel === 'hand' ? 'rgba(168, 85, 247, 0.35)' : 'transparent',
                      color: activePanel === 'hand' ? '#e9d5ff' : '#cbd5e1',
                      fontSize: '0.7rem',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    FATE HAND
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX?.playClick?.();
                      setActivePanel('scan');
                    }}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: 'none',
                      background: activePanel === 'scan' ? 'rgba(0, 240, 255, 0.25)' : 'transparent',
                      color: activePanel === 'scan' ? '#00f0ff' : '#cbd5e1',
                      fontSize: '0.7rem',
                      fontWeight: '800',
                      cursor: 'pointer'
                    }}
                  >
                    SCAN / CODE
                  </button>
                </div>
              )}
            </div>

            {currentCard?.isPhysicalVerified && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: '10px',
                  border: '1.5px solid #39ff14',
                  background: 'rgba(57, 255, 20, 0.12)',
                  fontSize: '0.78rem',
                  color: '#86efac',
                  fontWeight: 'bold'
                }}
              >
                ✓ Staged physical card: {currentCard.code} — #{currentCard.cardNumber} {currentCard.title}
              </div>
            )}

            {(isPhysicalMode || activePanel === 'scan') && !isMandatory ? (
              <div style={{
                padding: '10px',
                borderRadius: '12px',
                border: '1px solid rgba(0, 240, 255, 0.35)',
                background: 'rgba(6, 12, 28, 0.92)'
              }}>
                <CardVerifyPanel
                  active={isOpen && (isPhysicalMode || activePanel === 'scan') && !isMandatory}
                  mode="fate"
                  fateHand={isPhysicalMode ? [] : (fateCards || [])}
                  allowNonHandStaging={true}
                  hideCancel={true}
                  compact={true}
                  onConfirmVerifiedCard={({ canonicalCard, matchedHandCard, isInHand }) => {
                    if (!isPhysicalMode && isInHand && matchedHandCard) {
                      setVerifyNotice('');
                      handleSelectCard(matchedHandCard);
                      return;
                    }
                    if (canonicalCard.fateCardNumber != null) {
                      const playableFate = {
                        instanceId: `phys_${canonicalCard.code}_${Date.now()}`,
                        id: canonicalCard.cardId || `fate_${canonicalCard.fateCardNumber}`,
                        cardNumber: canonicalCard.fateCardNumber,
                        code: canonicalCard.code,
                        title: canonicalCard.name,
                        rarity: canonicalCard.rarity || 'Common',
                        desc: canonicalCard.desc || '',
                        image: canonicalCard.image || null,
                        targetRequired: Boolean(canonicalCard.targetRequired),
                        isInstant: Boolean(canonicalCard.isInstant),
                        isPhysicalVerified: true
                      };
                      setVerifyNotice('');
                      handleSelectCard(playableFate);
                    } else {
                      setVerifyNotice(`Verified ${canonicalCard.code} (${canonicalCard.name}) — this Fate Card has no digital effect handler yet.`);
                    }
                  }}
                />
              </div>
            ) : (fateCards.length === 0 && !selectedCard) ? (
              <div style={{
                textAlign: 'center',
                padding: '40px 16px',
                color: 'rgba(255,255,255,0.4)',
                border: '1px dashed rgba(168, 85, 247, 0.3)',
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px'
              }}>
                <Dices size={36} color="#a855f7" style={{ opacity: 0.6 }} />
                <div style={{ fontSize: '0.95rem', color: '#e9d5ff' }}>No Fate Cards in hand</div>
                <div style={{ fontSize: '0.78rem', lineHeight: '1.4' }}>
                  Roll doubles during any combat clash to earn an official Fate Card!
                </div>
              </div>
            ) : (
              (fateCards.length > 0 ? fateCards : [selectedCard]).map((card, idx) => {
                const isSelected = currentCard?.instanceId === card.instanceId || (!currentCard && idx === 0);
                const badge = getRarityBadgeColor(card.rarity);
                return (
                  <div
                    key={card.instanceId || idx}
                    onClick={() => handleSelectCard(card)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 12px',
                      borderRadius: '12px',
                      background: isSelected ? 'rgba(168, 85, 247, 0.25)' : 'rgba(255, 255, 255, 0.04)',
                      border: isSelected ? '1.5px solid #d946ef' : '1px solid rgba(255,255,255,0.08)',
                      cursor: 'pointer',
                      transition: 'all 0.18s ease',
                      boxShadow: isSelected ? '0 0 16px rgba(217, 70, 239, 0.3)' : 'none'
                    }}
                  >
                    {/* Thumbnail */}
                    <img
                      src={getFateCardImageUrl(card)}
                      alt={card.title}
                      style={{
                        width: '46px',
                        height: '64px',
                        objectFit: 'cover',
                        borderRadius: '6px',
                        border: '1px solid #FBC80D'
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{
                          fontSize: '0.88rem',
                          fontWeight: 'bold',
                          color: isSelected ? '#fff' : '#e2e8f0',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}>
                          #{card.cardNumber} {card.title}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', marginTop: '4px', alignItems: 'center' }}>
                        <span style={{
                          fontSize: '0.68rem',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          background: badge.bg,
                          border: `1px solid ${badge.border}`,
                          color: badge.text,
                          fontWeight: '600'
                        }}>
                          {card.rarity}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right: Detailed Card Inspection and Play Action */}
          <div style={{
            width: isPhysicalMode || activePanel === 'scan' ? '52%' : '58%',
            minWidth: 0,
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'radial-gradient(circle at center, rgba(30, 15, 60, 0.5) 0%, transparent 70%)',
            overflowY: 'auto'
          }}>
            {currentCard ? (
              <>
                {/* Full Card Graphic Artwork Preview */}
                <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
                  <img
                    src={getFateCardImageUrl(currentCard)}
                    alt={currentCard.title}
                    style={{
                      maxHeight: '340px',
                      maxWidth: '240px',
                      width: 'auto',
                      height: 'auto',
                      borderRadius: '16px',
                      boxShadow: '0 15px 40px rgba(0,0,0,0.8), 0 0 30px rgba(168, 85, 247, 0.45)',
                      border: '2px solid #FBC80D',
                      transition: 'transform 0.3s ease'
                    }}
                  />
                  <div style={{
                    position: 'absolute',
                    top: '-10px',
                    right: '-10px',
                    background: 'linear-gradient(135deg, #FBC80D, #ff007f)',
                    color: '#000',
                    fontWeight: '900',
                    fontSize: '0.75rem',
                    padding: '3px 9px',
                    borderRadius: '12px',
                    boxShadow: '0 0 10px rgba(251, 200, 13, 0.8)'
                  }}>
                    #{currentCard.cardNumber}
                  </div>
                </div>

                {/* Card Title & Rules Box */}
                <div style={{ width: '100%', marginTop: '16px', textAlign: 'center' }}>
                  <div style={{
                    fontSize: '1.25rem',
                    fontWeight: 'bold',
                    color: '#FBC80D',
                    fontFamily: 'Orbitron, sans-serif'
                  }}>
                    {currentCard.title.toUpperCase()}
                  </div>

                  <div style={{
                    marginTop: '8px',
                    background: 'rgba(0, 0, 0, 0.45)',
                    border: '1px solid rgba(168, 85, 247, 0.3)',
                    borderRadius: '10px',
                    padding: '10px 14px',
                    fontSize: '0.85rem',
                    color: '#e2e8f0',
                    lineHeight: '1.4'
                  }}>
                    "{currentCard.desc}"
                  </div>

                  {/* Target Selector if required */}
                  {currentCard.targetRequired && opponents.length > 0 && (
                    <div style={{ marginTop: '12px', textAlign: 'left' }}>
                      <label style={{ fontSize: '0.75rem', color: '#c084fc', fontWeight: 'bold' }}>
                        SELECT OPPONENT TARGET:
                      </label>
                      <select
                        value={effectiveTargetId}
                        onChange={(e) => setSelectedTargetId(e.target.value)}
                        style={{
                          width: '100%',
                          marginTop: '4px',
                          background: 'rgba(20, 10, 45, 0.9)',
                          border: '1px solid #a855f7',
                          color: '#fff',
                          padding: '8px 12px',
                          borderRadius: '8px',
                          fontSize: '0.85rem',
                          outline: 'none'
                        }}
                      >
                        {opponents.map(opp => (
                          <option key={opp.id} value={opp.id}>
                            {opp.name || opp.characterId || opp.id} (HP: {opp.hp || 100})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* 3-Dice Roll Display for JACKPOT (#16) */}
                  {currentCard.cardNumber === 16 && (
                    <div style={{
                      marginTop: '12px',
                      padding: '12px',
                      borderRadius: '10px',
                      background: 'rgba(251, 200, 13, 0.1)',
                      border: '1px solid rgba(251, 200, 13, 0.45)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <div style={{ fontSize: '0.8rem', color: '#fde047', fontWeight: 'bold' }}>
                        🎲 JACKPOT 3-DICE ROLL (Match all 3 for +3 ET)
                      </div>
                      <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                        {(jackpotDice || ['?', '?', '?']).map((val, idx) => (
                          <div key={idx} style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '10px',
                            background: isRollingDice ? 'rgba(168, 85, 247, 0.35)' : 'rgba(0, 0, 0, 0.55)',
                            border: '2px solid #FBC80D',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.35rem',
                            fontWeight: '900',
                            color: '#fff'
                          }}>
                            {isRollingDice ? '🎲' : val}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Roll Result Display */}
                  {rollResult && (
                    <div style={{
                      marginTop: '10px',
                      background: 'rgba(251, 200, 13, 0.15)',
                      border: '1px solid #FBC80D',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      color: '#FBC80D',
                      fontWeight: 'bold',
                      fontSize: '0.9rem'
                    }}>
                      🎲 {rollResult.outcome}
                    </div>
                  )}
                </div>

                {/* Activate CTA */}
                {isMandatory && (
                  <div style={{
                    width: '100%',
                    marginTop: '12px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: 'rgba(251, 200, 13, 0.16)',
                    border: '1px solid #FBC80D',
                    color: '#fde047',
                    fontSize: '0.85rem',
                    fontWeight: 'bold',
                    textAlign: 'center'
                  }}>
                    ⚡ MANDATORY FATE CARD: You must apply this Fate Card immediately before continuing!
                  </div>
                )}
                <div style={{ width: '100%', marginTop: '16px' }}>
                  <button
                    disabled={isResolving || isRollingDice}
                    onClick={handleActivate}
                    style={{
                      width: '100%',
                      background: 'linear-gradient(90deg, #9333ea, #d946ef, #f59e0b)',
                      border: 'none',
                      color: '#fff',
                      fontWeight: 'bold',
                      fontSize: '1rem',
                      padding: '12px',
                      borderRadius: '12px',
                      cursor: (isResolving || isRollingDice) ? 'not-allowed' : 'pointer',
                      boxShadow: '0 0 25px rgba(217, 70, 239, 0.45)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      textTransform: 'uppercase',
                      letterSpacing: '1px'
                    }}
                  >
                    <Sparkles size={18} />
                    {isRollingDice
                      ? 'Rolling 3 Dice...'
                      : (isResolving
                          ? 'Resolving Fate...'
                          : (currentCard.cardNumber === 16 ? '🎲 Roll 3 Dice (JACKPOT)' : `Activate Fate Card #${currentCard.cardNumber}`))}
                  </button>
                </div>
              </>
            ) : (
              <div style={{ color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginTop: '40%' }}>
                {isPhysicalMode
                  ? 'Scan or enter a Fate Card code on the left to inspect its rules and activate it.'
                  : 'Select a card from the left list to inspect its graphic and rules.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
