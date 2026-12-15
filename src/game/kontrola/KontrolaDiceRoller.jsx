import React, { useState, useEffect, useRef } from 'react';
import { soundFX } from '../utils/audio';
import { Dices, Shield, Swords, Check, Zap, X, Sparkles, AlertCircle, Clock, Eye, RotateCcw } from 'lucide-react';
import { getCardGraphicUrl, getCharacterAttackGraphicUrl } from './kontrolaAssets';
import { KONTROLA_CHARACTERS, isValidDefenseCard, hasPoisonWeakness } from './KontrolaEngine';
import CardVFXWrapper from './vfx/CardVFXWrapper';

// Helper to draw authentic dice face texture matching ThreeDiceArena.jsx exactly
function drawDiceFaceToCanvas(canvas, value, theme) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = 256;
  canvas.width = size;
  canvas.height = size;

  const isRed = theme === 'red';

  // Base background radial gradient - rich, saturated jewel-tone to avoid center bloom blowout
  const bgGrad = ctx.createRadialGradient(128, 128, 15, 128, 128, 160);
  if (isRed) {
    bgGrad.addColorStop(0, '#e01840');
    bgGrad.addColorStop(0.5, '#b00024');
    bgGrad.addColorStop(1, '#500010');
  } else {
    bgGrad.addColorStop(0, '#ffe066');
    bgGrad.addColorStop(0.7, '#d4a017');
    bgGrad.addColorStop(1, '#805900');
  }

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Outer beveled border
  ctx.strokeStyle = isRed ? 'rgba(255, 120, 150, 0.6)' : 'rgba(255, 245, 180, 0.7)';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);

  // Inner subtle border
  ctx.strokeStyle = isRed ? 'rgba(0, 0, 0, 0.35)' : 'rgba(100, 70, 0, 0.3)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 220, 220);

  // If unrolled (e.g. 0 or null), draw an elegant blank dice face
  if (!value || value < 1) {
    return;
  }

  // Pip drawing helper with authentic drop shadow & gradient
  const drawPip = (x, y) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);

    const pipGrad = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, 22);
    if (isRed) {
      pipGrad.addColorStop(0, '#ffffff');
      pipGrad.addColorStop(0.7, '#f5f5f5');
      pipGrad.addColorStop(1, '#e0e0e0');
    } else {
      pipGrad.addColorStop(0, '#332005');
      pipGrad.addColorStop(0.8, '#1a1000');
      pipGrad.addColorStop(1, '#050300');
    }

    ctx.fillStyle = pipGrad;
    ctx.shadowColor = isRed ? 'rgba(0,0,0,0.9)' : 'rgba(255,255,255,0.4)';
    ctx.shadowBlur = isRed ? 8 : 6;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;
    ctx.fill();

    // High contrast crisp dark border for red dice so pips never wash out against bright red background
    if (isRed) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#220006';
      ctx.stroke();
    }
    ctx.restore();
  };

  const c = 128;
  const l = 68;
  const r = 188;
  const t = 68;
  const b = 188;

  switch (value) {
    case 1:
      drawPip(c, c);
      break;
    case 2:
      drawPip(l, t);
      drawPip(r, b);
      break;
    case 3:
      drawPip(l, t);
      drawPip(c, c);
      drawPip(r, b);
      break;
    case 4:
      drawPip(l, t);
      drawPip(r, t);
      drawPip(l, b);
      drawPip(r, b);
      break;
    case 5:
      drawPip(l, t);
      drawPip(r, t);
      drawPip(c, c);
      drawPip(l, b);
      drawPip(r, b);
      break;
    case 6:
      drawPip(l, t);
      drawPip(r, t);
      drawPip(l, c);
      drawPip(r, c);
      drawPip(l, b);
      drawPip(r, b);
      break;
    default:
      drawPip(c, c);
  }
}

// Authentic Canvas Pip Die Component matching Score Calculator
export function CanvasPipDie({ value = 1, theme = 'red', isRolling = false, size = 68 }) {
  const canvasRef = useRef(null);
  const [displayVal, setDisplayVal] = useState(value);
  const [justLanded, setJustLanded] = useState(false);
  const wasRollingRef = useRef(false);

  // During roll animation, rapidly cycle values
  useEffect(() => {
    let interval = null;
    if (isRolling) {
      wasRollingRef.current = true;
      interval = setInterval(() => {
        const rand = Math.floor(Math.random() * 6) + 1;
        setDisplayVal(rand);
      }, 60);
    } else {
      setDisplayVal(value);
      if (wasRollingRef.current) {
        wasRollingRef.current = false;
        setJustLanded(true);
        const timer = setTimeout(() => setJustLanded(false), 850);
        return () => clearTimeout(timer);
      }
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRolling, value]);

  useEffect(() => {
    drawDiceFaceToCanvas(canvasRef.current, displayVal, theme);
  }, [displayVal, theme]);

  const isRed = theme === 'red';

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        position: 'relative',
        display: 'inline-block',
        transform: isRolling ? 'rotate(8deg) scale(1.05)' : (justLanded ? 'scale(1.08)' : 'none'),
        transition: 'transform 0.18s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        filter: isRed
          ? 'drop-shadow(0 4px 8px rgba(0, 0, 0, 0.5))'
          : 'drop-shadow(0 6px 14px rgba(255, 224, 102, 0.35))'
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '14px',
          display: 'block',
          boxShadow: isRolling
            ? '0 0 25px #FBC80D'
            : isRed
              ? '0 0 12px rgba(0, 0, 0, 0.6)'
              : '0 0 14px rgba(255, 224, 102, 0.25)',
          animation: isRolling ? 'diceWobble 0.2s infinite ease-in-out' : 'none'
        }}
      />
      {/* Micro-VFX: Landing Shockwave / Starburst on 6 / Smoke puff on 1 */}
      {justLanded && displayVal === 6 && (
        <div className="dice-landing-starburst" />
      )}
      {justLanded && displayVal === 1 && (
        <div className="dice-landing-smoke" />
      )}
    </div>
  );
}

export default function KontrolaDiceRoller({
  combatData,
  onCombatComplete = () => { },
  onClose = () => { },
  precalculatedRolls,
  isAttacker = true,
  isDefender = false,
  isSpectator = false,
  isHost = false,
  isExternallyRolling = false,
  onTriggerRoll = null,
  onForceClose = null,
  playerHand = [],
  onExecuteRetreat = null
}) {
  const checkCardHasRetreat = (c) => {
    if (!c) return false;
    if (typeof c === 'string') return c.toUpperCase().includes('RETREAT');
    const name = String(c.name || '').toUpperCase();
    const id = String(c.id || '').toUpperCase();
    return name.includes('RETREAT') || id.includes('RETREAT');
  };

  const hasRetreatCard = (Array.isArray(playerHand) && playerHand.some(checkCardHasRetreat)) ||
    (isAttacker && Array.isArray(combatData?.attacker?.actionCardsHand) && combatData.attacker.actionCardsHand.some(checkCardHasRetreat)) ||
    (isDefender && Array.isArray(combatData?.defender?.actionCardsHand) && combatData.defender.actionCardsHand.some(checkCardHasRetreat));
  // SAFETY: Ensure combatData and all required properties exist before using them
  // This prevents "Cannot access X before initialization" errors during build minification
  if (!combatData) {
    console.error('[KontrolaDiceRoller] ERROR: combatData is null/undefined!');
    return null;
  }

  useEffect(() => {
    console.log('[KontrolaDiceRoller] Component mounted with combatData:', {
      hasAttacker: !!combatData?.attacker,
      hasDefender: !!combatData?.defender,
      attackerPlayerName: combatData?.attacker?.name || combatData?.attackerPlayerName,
      defenderPlayerName: combatData?.defender?.name || combatData?.defenderPlayerName,
      actionCard: typeof combatData?.actionCard === 'string' ? combatData.actionCard : combatData?.actionCard?.name,
      attackSelectionName: combatData?.attackSelectionName,
      isAttacker,
      isDefender,
      isSpectator,
      isHost,
      allPropsValid: !![combatData?.attacker, combatData?.defender, combatData?.actionCard].every(p => p)
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { attacker, defender, actionCard, attackSelectionName, attackerPlayerName, defenderPlayerName } = combatData || {};
  const resolvedCardName = typeof actionCard === 'string' ? actionCard : (actionCard?.name || '');

  // CRITICAL FIX: Ensure these NEVER become undefined to prevent minification variable errors
  const defChar = defender || {
    name: defenderPlayerName || 'Defender',
    hp: 100,
    energyTokens: 5
  };
  const atkChar = attacker || {
    name: attackerPlayerName || 'Attacker',
    hp: 100,
    energyTokens: 5
  };

  const [phase, setPhase] = useState('clash'); // 'clash' | 'clash_summary'
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [rerollKey, setRerollKey] = useState(0);

  // Independent roll completion states per client specification
  const [hasAttackerRolled, setHasAttackerRolled] = useState(
    Boolean(precalculatedRolls?.attackerRoll?.rolls)
  );
  const [hasDefenderRolled, setHasDefenderRolled] = useState(
    Boolean(precalculatedRolls?.defenderRoll?.rolls)
  );
  const [isAttackerRolling, setIsAttackerRolling] = useState(false);
  const [isDefenderRolling, setIsDefenderRolling] = useState(false);

  // Active dice values (null until rolled)
  const [clashAtkDice, setClashAtkDice] = useState(
    precalculatedRolls?.attackerRoll?.rolls || null
  );
  const [clashDefDice, setClashDefDice] = useState(
    precalculatedRolls?.defenderRoll?.rolls || null
  );

  // Interactive 2nd-stage multiplier die for character "PER" attacks
  const [hasRolledMultiplier, setHasRolledMultiplier] = useState(false);
  const [isRollingMultiplier, setIsRollingMultiplier] = useState(false);
  const [multiplierDie, setMultiplierDie] = useState(precalculatedRolls?.dRoll?.total || 1);

  // Fate Card states for doubles detection & Snake Eyes re-roll
  const [attackerFateCard, setAttackerFateCard] = useState(false);
  const [defenderFateCard, setDefenderFateCard] = useState(false);
  const [attackerDoubleOnes, setAttackerDoubleOnes] = useState(false);
  const [defenderDoubleOnes, setDefenderDoubleOnes] = useState(false);
  const [showRerollOption, setShowRerollOption] = useState(false);

  // Authoritative dice sources: local clash dice OR precalculated broadcast dice
  const activeAtkDice = clashAtkDice || precalculatedRolls?.attackerRoll?.rolls || null;
  const activeDefDice = clashDefDice || precalculatedRolls?.defenderRoll?.rolls || null;

  const isRolling = isAttackerRolling || isDefenderRolling || (isExternallyRolling && phase === 'clash');

  const atkPenalty = combatData?.attacker?.dicePenalty || atkChar?.dicePenalty || 0;
  const defPenalty = combatData?.defender?.dicePenalty || defChar?.dicePenalty || 0;
  const rawAtkSum = activeAtkDice ? (activeAtkDice[0] + activeAtkDice[1]) : 0;
  const rawDefSum = activeDefDice ? (activeDefDice[0] + activeDefDice[1]) : 0;
  const atkSum = Math.max(0, rawAtkSum - atkPenalty);
  const defSum = Math.max(0, rawDefSum - defPenalty);
  const isTie = hasAttackerRolled && hasDefenderRolled && atkSum === defSum;
  const atkWon = hasAttackerRolled && hasDefenderRolled && !isTie && atkSum > defSum;
  const defWon = hasAttackerRolled && hasDefenderRolled && !isTie && defSum > atkSum;

  // Robust attack info lookup with character template fallback
  const rawCharKey = atkChar?.characterId || atkChar?.id || combatData?.attackerId || combatData?.actorId || 'chynaman';
  const charKey = String(rawCharKey).toLowerCase();
  const charTemplate = KONTROLA_CHARACTERS[charKey] || Object.values(KONTROLA_CHARACTERS).find(c => c.name?.toLowerCase() === atkChar?.name?.toLowerCase());
  const attackNameUpper = (attackSelectionName || '').toUpperCase();
  const selectedAttackInfo = atkChar?.attacks?.[attackSelectionName]
    || charTemplate?.attacks?.[attackSelectionName]
    || Object.entries(atkChar?.attacks || {}).find(([k]) => k.toUpperCase() === attackNameUpper)?.[1]
    || Object.entries(charTemplate?.attacks || {}).find(([k]) => k.toUpperCase() === attackNameUpper)?.[1]
    || (atkChar?.characterCardMoves || []).find(m => (m.name || '').toUpperCase() === attackNameUpper);
  const resolvedCardUpper = (resolvedCardName || '').toUpperCase();
  const isStandaloneActionGraphic =
    resolvedCardUpper.includes('LIGHTNING') ||
    resolvedCardUpper.includes('LIGHTING') ||
    resolvedCardUpper.includes('FIRE FLAME') ||
    resolvedCardUpper.includes('FIRE INFERNO') ||
    resolvedCardUpper.includes('POISON') ||
    resolvedCardUpper.includes('BACK STAB') ||
    resolvedCardUpper.includes('VAMPIRE') ||
    resolvedCardUpper.includes('DRAIN');

  const hasMultiplierDie = Boolean(
    !isStandaloneActionGraphic && (
      (selectedAttackInfo && (
        selectedAttackInfo.dice > 0 ||
        selectedAttackInfo.type === 'dice_mult' ||
        Boolean(selectedAttackInfo.multiplier) ||
        attackNameUpper.includes(' PER ')
      )) ||
      attackNameUpper.includes(' PER ') ||
      attackNameUpper.includes('POPPERS')
    )
  );
  const perAp = Number(selectedAttackInfo?.ap || selectedAttackInfo?.multiplier || selectedAttackInfo?.baseAP || 4);
  const rawDefenseCard = combatData?.defenseCard || precalculatedRolls?.defenseCard || null;
  const activeDefenseCard = isValidDefenseCard(rawDefenseCard) ? rawDefenseCard : null;
  const defCardName = activeDefenseCard ? (typeof activeDefenseCard === 'string' ? activeDefenseCard : (activeDefenseCard.name || '')).toUpperCase() : '';

  const [isApplyingResult, setIsApplyingResult] = useState(false);

  // Real-time authoritative preview of combat math & score calculation
  const previewMath = (() => {
    try {
      if (!atkWon || !defChar) return null;
      let baseAP = 15;
      const cardNameUpper = (resolvedCardName || '').toUpperCase();
      const isPoisonCard = cardNameUpper.includes('POISON');
      const isAttackX2 = cardNameUpper.includes('ATTACK X2') || cardNameUpper.includes('ATK X2') || cardNameUpper.includes('X2');
      if (cardNameUpper.includes('LIGHTNING')) {
        baseAP = cardNameUpper.includes('X2') ? 20 : 10;
      } else if (cardNameUpper.includes('FIRE FLAME')) {
        baseAP = cardNameUpper.includes('X2') ? 20 : 10;
      } else if (isPoisonCard) {
        baseAP = cardNameUpper.includes('X2') ? 20 : 10;
      } else if (cardNameUpper.includes('BACK STAB')) {
        baseAP = 35;
      } else if (cardNameUpper.includes('VAMPIRE')) {
        baseAP = 10;
      } else if (hasMultiplierDie) {
        const mult = (isAttackX2 && !cardNameUpper.includes('LIGHTNING') && !cardNameUpper.includes('FIRE') && !isPoisonCard) ? perAp * 2 : perAp;
        baseAP = (multiplierDie || 1) * mult;
      } else if (selectedAttackInfo?.ap || selectedAttackInfo?.baseAP) {
        baseAP = Number(selectedAttackInfo.ap || selectedAttackInfo.baseAP);
        if (isAttackX2 && !cardNameUpper.includes('LIGHTNING') && !cardNameUpper.includes('FIRE') && !isPoisonCard) {
          baseAP *= 2;
        }
      } else if (isAttackX2) {
        baseAP = 30; // 15 * 2
      }

      // If defender played a DODGE card and lost clash, apply official +25% failed dodge penalty
      if (activeDefenseCard && defCardName.includes('DODGE')) {
        baseAP = Math.floor(baseAP * 1.25);
      }

      const defCharKey = (defChar?.id || defChar?.name || '').toLowerCase();
      const rawWeakness = typeof defChar?.weakness === 'string'
        ? defChar.weakness
        : (defChar?.weakness?.type || '');
      const defWeakness = String(rawWeakness || '').toLowerCase();
      const isZombieDef = Boolean(defChar?.isZombie || (defChar?.poisonCount >= 5) || (defChar?.poisonCards >= 5));
      const isPoisonWeakness = hasPoisonWeakness(defChar);
      const isFireWeakness = isZombieDef || defWeakness.includes('fire') || ['shroomy', 'queeny'].some(k => defCharKey.includes(k));
      const isLightningWeakness = isZombieDef || defWeakness.includes('lightning') || defWeakness.includes('lighting');
      const isMagicWeakness = !isZombieDef && (defWeakness.includes('magic') || ['chynaman', 'chyna', 'bee', 'poochi', 'pooch', 'queeny'].some(k => defCharKey.includes(k)));
      const attackElem = selectedAttackInfo?.element || (cardNameUpper.includes('FIRE') ? 'Fire' : (cardNameUpper.includes('LIGHTNING') || cardNameUpper.includes('LIGHTING')) ? 'Lightning' : isPoisonCard ? 'Poison' : 'Physical');
      const isMagicAndPoisonAtk = (attackElem && (attackElem.includes('&') || attackElem.toLowerCase().includes('and')) && attackElem.toLowerCase().includes('magic') && attackElem.toLowerCase().includes('poison')) ||
        attackNameUpper.includes('POPPERS') ||
        attackNameUpper.includes('BOMBA') ||
        attackNameUpper.includes('SNATCHER');
      const isInitialAttack = !cardNameUpper.includes('2ND HIT') && !cardNameUpper.includes('SECOND HIT');

      let weaknessBonus = 0;
      let weaknessTriggered = false;
      let weaknessLabel = '';
      if (!defChar?.flyerNoWeakness && isInitialAttack) {
        if (isMagicAndPoisonAtk && (isPoisonWeakness || isMagicWeakness)) {
          weaknessTriggered = true;
          weaknessBonus = 10;
          weaknessLabel = 'MAGIC & POISON WEAKNESS (+10 AP)';
          baseAP = 0; // Exactly -10 HP initial weakness hit
        } else if (isZombieDef && (attackElem.toLowerCase().includes('fire') || attackElem.toLowerCase().includes('lightning') || attackElem.toLowerCase().includes('lighting'))) {
          weaknessTriggered = true;
          weaknessBonus = 10;
          weaknessLabel = `ZOMBIE ${attackElem.toUpperCase()} WEAKNESS (+10 AP)`;
        } else if (attackElem.toLowerCase() === 'fire' && isFireWeakness) {
          weaknessTriggered = true;
          weaknessBonus = 10;
          weaknessLabel = 'FIRE WEAKNESS (+10 AP)';
        } else if ((attackElem.toLowerCase() === 'lightning' || attackElem.toLowerCase() === 'lighting') && isLightningWeakness) {
          weaknessTriggered = true;
          weaknessBonus = 10;
          weaknessLabel = 'LIGHTNING WEAKNESS (+10 AP)';
        } else if (attackElem.toLowerCase() === 'magic' && isMagicWeakness) {
          weaknessTriggered = true;
          weaknessBonus = 10;
          weaknessLabel = 'MAGIC WEAKNESS (+10 AP)';
        } else if ((attackElem.toLowerCase() === 'poison' || (atkChar?.poisonCount >= 5) || (atkChar?.isZombie)) && isPoisonWeakness) {
          weaknessTriggered = true;
          weaknessBonus = 10;
          weaknessLabel = (atkChar?.poisonCount >= 5 || atkChar?.isZombie) ? 'ZOMBIE POISON WEAKNESS (+10 AP)' : 'POISON WEAKNESS (+10 AP)';
        }
      }

      const totalOffensiveAP = baseAP + weaknessBonus;
      const defRolled6 = defSum === 6;
      const isPoisonOrMagicPoison = isPoisonCard || isMagicAndPoisonAtk;
      const isFireAttack = (attackElem && attackElem.toLowerCase().includes('fire')) || cardNameUpper.includes('FIRE') || attackNameUpper.includes('FIRE');
      const isBasicShieldActive = Boolean(defChar?.hasBasicShield || (activeDefenseCard && defCardName.includes('SHIELD') && (defCardName.includes('BASIC') || defCardName.includes('25'))));
      const innateDP = (defRolled6 && !activeDefenseCard && !isPoisonOrMagicPoison) ? 10 : 0;
      const minDamage = hasMultiplierDie ? (perAp || 4) : Math.min(totalOffensiveAP, 10);
      const damageAfterDP = Math.max(minDamage, totalOffensiveAP - innateDP);
      let pendingCardShield = 0;
      if (activeDefenseCard) {
        if (defCardName.includes('SHIELD')) {
          if (defCardName.includes('100HP') || defCardName.includes('ADVANCE') || defCardName.includes('SACRED')) pendingCardShield = 100;
          else if (defCardName.includes('50HP') || defCardName.includes('FIRE')) pendingCardShield = 50;
          else if (defCardName.includes('25') || defCardName.includes('BASIC')) pendingCardShield = 25;
          else if (defCardName.includes('20')) pendingCardShield = 20;
          else pendingCardShield = 25;
        } else if (defCardName.includes('FULL GUARD')) {
          pendingCardShield = 50;
        } else if (defCardName.includes('+DEFENCE') || defCardName.startsWith('+DEF') || defCardName.includes(' D20') || defCardName.includes(' D15') || defCardName.includes(' D10') || defCardName.includes(' D5')) {
          if (defCardName.includes('D5')) pendingCardShield = 5;
          else if (defCardName.includes('D10')) pendingCardShield = 10;
          else if (defCardName.includes('D15')) pendingCardShield = 15;
          else pendingCardShield = 20;
        }
      }
      const currentShield = (defChar?.shield || 0) + pendingCardShield;
      const shieldBypassed = isPoisonOrMagicPoison || (isBasicShieldActive && isFireAttack);
      const shieldAbsorbed = shieldBypassed ? 0 : Math.min(currentShield, damageAfterDP);
      const netHPDamage = Math.max(0, damageAfterDP - shieldAbsorbed);
      const newDefenderHP = Math.max(0, (defChar?.hp ?? 100) - netHPDamage);

      return {
        baseAP,
        weaknessTriggered,
        weaknessBonus,
        weaknessLabel,
        totalOffensiveAP,
        defRolled6Plus: defRolled6,
        innateDP,
        shieldAbsorbed,
        netHPDamage,
        newDefenderHP
      };
    } catch (err) {
      console.warn('[KontrolaDiceRoller] Error computing previewMath:', err);
      return null;
    }
  })();

  const handleFinishCombat = () => {
    if (isApplyingResult) return;
    setIsApplyingResult(true);

    const finalAtkRolls = activeAtkDice
      || precalculatedRolls?.attackerRoll?.rolls
      || combatData?.precalculatedRolls?.attackerRoll?.rolls
      || [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
    const finalAtkTotal = finalAtkRolls[0] + finalAtkRolls[1];

    const finalDefRolls = activeDefDice
      || precalculatedRolls?.defenderRoll?.rolls
      || combatData?.precalculatedRolls?.defenderRoll?.rolls
      || [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
    const finalDefTotal = finalDefRolls[0] + finalDefRolls[1];

    const finalMultDie = hasMultiplierDie ? (multiplierDie || (Math.floor(Math.random() * 6) + 1)) : undefined;
    const finalRolls = {
      attackerRoll: { rolls: finalAtkRolls, total: finalAtkTotal },
      defenderRoll: { rolls: finalDefRolls, total: finalDefTotal },
      dRoll: hasMultiplierDie ? { rolls: [finalMultDie], total: finalMultDie } : undefined,
      defenseCard: activeDefenseCard
    };
    if (typeof onCombatComplete === 'function') {
      onCombatComplete(finalRolls);
    }
  };

  function handleReRoll() {
    if (isAttackerRolling || isDefenderRolling) return;
    // Reset internal state for re-rolling on tie
    setIsApplyingResult(false);
    setPhase('clash');
    setRerollKey(k => k + 1);
    setHasAttackerRolled(false);
    setHasDefenderRolled(false);
    setClashAtkDice(null);
    setClashDefDice(null);
    setIsAttackerRolling(false);
    setIsDefenderRolling(false);
    setShowRerollOption(false);
    setAttackerFateCard(false);
    setDefenderFateCard(false);
    setAttackerDoubleOnes(false);
    setDefenderDoubleOnes(false);

    if (onTriggerRoll) {
      onTriggerRoll(null, true); // Signal reroll reset to parent
    }
  }

  function handleReRollSingle(role) {
    setIsApplyingResult(false);
    if (role === 'attacker') {
      setClashAtkDice(null);
      setHasAttackerRolled(false);
      setAttackerDoubleOnes(false);
      setAttackerFateCard(false);
      setShowRerollOption(false);
      setPhase('clash');
      if (onTriggerRoll) onTriggerRoll({ attackerRoll: null, attackerDouble: false }, true);
    } else {
      setClashDefDice(null);
      setHasDefenderRolled(false);
      setDefenderDoubleOnes(false);
      setDefenderFateCard(false);
      setShowRerollOption(false);
      setPhase('clash');
      if (onTriggerRoll) onTriggerRoll({ defenderRoll: null, defenderDouble: false }, true);
    }
  }

  // Client Rule (Line 9): Double 1s prompt Re-roll choice and do NOT grant Fate Card.
  // Other doubles (2-2, 3-3, etc.) grant Fate Card and do NOT prompt re-roll.
  function isSnakeEyes(dice1, dice2) {
    return dice1 === 1 && dice2 === 1;
  }
  function isFateCardDouble(dice1, dice2) {
    return dice1 === dice2;
  }
  function handleDoubleDetection(dice1, dice2) {
    return isFateCardDouble(dice1, dice2);
  }

  // ─── ATTACKER ROLLS ────────────────────────────────────────────────────────
  // Flow:
  //   1. Generate the result locally
  //   2. Immediately broadcast it to ALL players (including self via RPC echo)
  //   3. Start the animation on this client (everyone else starts on receipt)
  //   4. When animation ends, APPLY the broadcast value (authoritative) — not
  //      the locally-stored one — so every screen lands on the identical number.
  function handleRollAttacker() {
    if (isAttackerRolling || hasAttackerRolled) return;

    // 1. Generate result
    const atkRolls = [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];

    // 2. Broadcast immediately (before animation finishes)
    if (onTriggerRoll) {
      onTriggerRoll({
        attackerRoll: { rolls: atkRolls, total: atkRolls[0] + atkRolls[1] },
        attackerDouble: handleDoubleDetection(atkRolls[0], atkRolls[1])
      });
    }

    // 3. Start animation on this client (keep dice spinning, don't reveal yet)
    setIsAttackerRolling(true);
    if (soundFX?.playDiceRoll) soundFX.playDiceRoll();

    // 4. Animation ends → apply the authoritative value we already broadcast
    setTimeout(() => {
      setClashAtkDice(atkRolls);
      setIsAttackerRolling(false);
      setHasAttackerRolled(true);

      const isAtkSnake = isSnakeEyes(atkRolls[0], atkRolls[1]);
      setAttackerDoubleOnes(isAtkSnake);
      setAttackerFateCard(isFateCardDouble(atkRolls[0], atkRolls[1]));
      if (isAtkSnake) setShowRerollOption(true);
    }, 900);
  }

  // ─── DEFENDER ROLLS ────────────────────────────────────────────────────────
  // Same flow as attacker: generate → broadcast → animate → apply broadcast value.
  function handleRollDefender() {
    if (isDefenderRolling || hasDefenderRolled) return;

    // 1. Generate result
    const defRolls = [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];

    // 2. Broadcast immediately
    if (onTriggerRoll) {
      onTriggerRoll({
        defenderRoll: { rolls: defRolls, total: defRolls[0] + defRolls[1] },
        defenderDouble: handleDoubleDetection(defRolls[0], defRolls[1])
      });
    }

    // 3. Start animation
    setIsDefenderRolling(true);
    if (soundFX?.playDiceRoll) soundFX.playDiceRoll();

    // 4. Apply authoritative value when animation ends
    setTimeout(() => {
      setClashDefDice(defRolls);
      setIsDefenderRolling(false);
      setHasDefenderRolled(true);

      const isDefSnake = isSnakeEyes(defRolls[0], defRolls[1]);
      setDefenderDoubleOnes(isDefSnake);
      setDefenderFateCard(isFateCardDouble(defRolls[0], defRolls[1]));
      if (isDefSnake) setShowRerollOption(true);
    }, 900);
  }

  // Interactive 2nd-stage multiplier die for "PER" character moves
  function handleRollMultiplierDie() {
    if (isRollingMultiplier || hasRolledMultiplier) return;
    setIsRollingMultiplier(true);
    if (soundFX?.playDiceRoll) soundFX.playDiceRoll();
    const roll = Math.floor(Math.random() * 6) + 1;
    setTimeout(() => {
      setMultiplierDie(roll);
      setIsRollingMultiplier(false);
      setHasRolledMultiplier(true);
      if (onTriggerRoll) {
        onTriggerRoll({
          dRoll: { rolls: [roll], total: roll }
        });
      }
    }, 850);
  }

  // 15-Second safety auto-roll countdown to prevent combat stalling
  const autoRollRef = useRef({});

  // Keep refs up to date without triggering useEffect re-runs
  useEffect(() => {
    autoRollRef.current = {
      isAttacker, hasAttackerRolled, handleRollAttacker,
      isDefender, hasDefenderRolled, handleRollDefender,
      phase, hasRolledMultiplier, handleRollMultiplierDie, handleFinishCombat,
      isHost, isTie, handleReRoll, isApplyingResult
    };
  }, [isAttacker, hasAttackerRolled, handleRollAttacker, isDefender, hasDefenderRolled, handleRollDefender, phase, hasRolledMultiplier, handleRollMultiplierDie, handleFinishCombat, isHost, isTie, handleReRoll, isApplyingResult]);

  useEffect(() => {
    setSecondsRemaining(15);
    const timer = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          const refs = autoRollRef.current;

          if (refs.phase === 'clash') {
            if (!refs.hasAttackerRolled) {
              // Only attacker rolls; host only rolls as fallback if not the defender
              if (refs.isAttacker) refs.handleRollAttacker();
              else if (refs.isHost && !refs.isDefender) refs.handleRollAttacker();
            } else if (!refs.hasDefenderRolled) {
              // Only defender rolls; host only rolls as fallback if not the attacker
              if (refs.isDefender) refs.handleRollDefender();
              else if (refs.isHost && !refs.isAttacker) refs.handleRollDefender();
            }
          } else if (refs.phase === 'clash_summary') {
            const isAuthorizedFinisher = refs.isAttacker || (refs.isHost && !refs.isDefender);
            if (isAuthorizedFinisher && !refs.isApplyingResult) {
              if (refs.isTie) refs.handleReRoll();
              else if (refs.hasRolledMultiplier === false) refs.handleRollMultiplierDie();
              else if (typeof refs.handleFinishCombat === 'function') refs.handleFinishCombat();
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, rerollKey, hasAttackerRolled, hasDefenderRolled]);

  // Sync rolls when precalculatedRolls updates from peer broadcast
  // ─── RPC receive path ──────────────────────────────────────────────────────
  useEffect(() => {
    const hasNoDiceRolls = !precalculatedRolls ||
      (!precalculatedRolls.attackerRoll?.rolls && !precalculatedRolls.defenderRoll?.rolls);

    if (hasNoDiceRolls) {
      // Re-roll / tie reset broadcast received: wipe all client dice and return to clash phase
      setClashAtkDice(null);
      setClashDefDice(null);
      setHasAttackerRolled(false);
      setHasDefenderRolled(false);
      setIsAttackerRolling(false);
      setIsDefenderRolling(false);
      setShowRerollOption(false);
      setAttackerFateCard(false);
      setDefenderFateCard(false);
      setSecondsRemaining(15);
      setRerollKey(k => k + 1);
      setPhase('clash');
      return;
    }

    // Attacker roll arrived via broadcast (or cleared on single reroll)
    if (precalculatedRolls?.attackerRoll === null) {
      setClashAtkDice(null);
      setHasAttackerRolled(false);
      setIsAttackerRolling(false);
      setAttackerDoubleOnes(false);
      setAttackerFateCard(false);
    } else if (precalculatedRolls?.attackerRoll?.rolls) {
      const rolls = precalculatedRolls.attackerRoll.rolls;
      const isAtkSnake = isSnakeEyes(rolls[0], rolls[1]);
      const isAtkDouble = isFateCardDouble(rolls[0], rolls[1]);
      setAttackerDoubleOnes(isAtkSnake);
      setAttackerFateCard(isAtkDouble);
      if (isAtkSnake) {
        setShowRerollOption(true);
      }

      if (!isAttacker) {
        // Remote client (defender/spectator): start animation if not rolling, then apply value
        if (!hasAttackerRolled && !isAttackerRolling) {
          setIsAttackerRolling(true);
          if (soundFX?.playDiceRoll) soundFX.playDiceRoll();
          setTimeout(() => {
            setClashAtkDice(rolls);
            setIsAttackerRolling(false);
            setHasAttackerRolled(true);
          }, 900);
        } else {
          // Keep clashAtkDice in sync with authoritative broadcast
          setClashAtkDice(rolls);
          setIsAttackerRolling(false);
          setHasAttackerRolled(true);
        }
      } else {
        setClashAtkDice(rolls);
      }
    }

    // Defender roll arrived via broadcast (or cleared on single reroll)
    if (precalculatedRolls?.defenderRoll === null) {
      setClashDefDice(null);
      setHasDefenderRolled(false);
      setIsDefenderRolling(false);
      setDefenderDoubleOnes(false);
      setDefenderFateCard(false);
    } else if (precalculatedRolls?.defenderRoll?.rolls) {
      const rolls = precalculatedRolls.defenderRoll.rolls;
      const isDefSnake = isSnakeEyes(rolls[0], rolls[1]);
      const isDefDouble = isFateCardDouble(rolls[0], rolls[1]);
      setDefenderDoubleOnes(isDefSnake);
      setDefenderFateCard(isDefDouble);
      if (isDefSnake) {
        setShowRerollOption(true);
      }

      if (!isDefender) {
        // Remote client (attacker/spectator): start animation if not rolling, then apply value
        if (!hasDefenderRolled && !isDefenderRolling) {
          setIsDefenderRolling(true);
          if (soundFX?.playDiceRoll) soundFX.playDiceRoll();
          setTimeout(() => {
            setClashDefDice(rolls);
            setIsDefenderRolling(false);
            setHasDefenderRolled(true);
          }, 900);
        } else {
          setClashDefDice(rolls);
          setIsDefenderRolling(false);
          setHasDefenderRolled(true);
        }
      } else {
        setClashDefDice(rolls);
      }
    }

    if (precalculatedRolls?.dRoll?.total && !hasRolledMultiplier && !isRollingMultiplier) {
      setMultiplierDie(precalculatedRolls.dRoll.total);
      setHasRolledMultiplier(true);
    }
  }, [precalculatedRolls, hasAttackerRolled, isAttackerRolling, isAttacker, hasDefenderRolled, isDefenderRolling, isDefender, hasRolledMultiplier, isRollingMultiplier]);

  // Transition to summary once both players have completed their roll
  useEffect(() => {
    if (hasAttackerRolled && hasDefenderRolled && phase === 'clash') {
      const timer = setTimeout(() => {
        setPhase('clash_summary');
        try {
          const atkNameUpper = String(attackSelectionName || resolvedCardName || '').toUpperCase();
          const isWhip = atkNameUpper.includes('WHIP');
          const defCardStr = String(typeof activeDefenseCard === 'string' ? activeDefenseCard : (activeDefenseCard?.name || '')).toUpperCase();
          const isBoomerangReflect = defCardStr.includes('BOOMERANG') && (defSum >= 6 || defSum > atkSum);

          if (isBoomerangReflect) {
            soundFX.playHeeHee();
          } else if (isWhip) {
            soundFX.playWhip();
          } else if (atkSum > defSum) {
            soundFX.playDamage(30);
          } else {
            soundFX.playPunch('light');
          }
        } catch {
          // Audio errors never throw
        }
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [hasAttackerRolled, hasDefenderRolled, phase, attackSelectionName, resolvedCardName, activeDefenseCard, defSum, atkSum]);

  const cardImg = (attackSelectionName && !isStandaloneActionGraphic)
    ? getCharacterAttackGraphicUrl(attackSelectionName)
    : getCardGraphicUrl(resolvedCardName, atkChar?.id);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: 2000,
        background: 'radial-gradient(ellipse at 50% 30%, rgba(10, 24, 52, 0.98) 0%, rgba(2, 6, 18, 0.99) 100%)',
        backdropFilter: 'blur(20px)',
        padding: '24px 32px',
        boxSizing: 'border-box',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        fontFamily: 'Barlow Condensed, sans-serif',
        animation: 'fadeIn 0.3s ease'
      }}
    >
      <style>{`
        @keyframes diceWobble {
          0% { transform: rotate(-5deg) scale(1.02); }
          50% { transform: rotate(5deg) scale(1.08); }
          100% { transform: rotate(-5deg) scale(1.02); }
        }
        @keyframes pulseGlow {
          0%, 100% { opacity: 0.8; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.03); }
        }
      `}</style>

      {/* Top Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid rgba(251, 200, 13, 0.25)',
          paddingBottom: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, rgba(0,240,255,0.2), rgba(0,119,255,0.4))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(0,240,255,0.5)',
              color: 'var(--neon-cyan)'
            }}
          >
            <Dices size={24} />
          </div>
          <div>
            <h2
              style={{
                margin: 0,
                fontSize: '1.4rem',
                fontFamily: 'Bebas Neue, sans-serif',
                letterSpacing: '1.5px',
                color: '#fff',
                fontWeight: '900'
              }}
            >
              KONTROLA CLASH ARENA
            </h2>
            <div
              style={{
                fontSize: '0.8rem',
                color: 'var(--neon-cyan)',
                textTransform: 'uppercase',
                letterSpacing: '1.5px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <span>ATTACKER 2 RED PIP DICE</span>
              <span>�</span>
              <span>DEFENDER 2 GOLD PIP DICE</span>
            </div>
          </div>
        </div>

        {/* Right side: Countdown Timer & Close Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: secondsRemaining <= 10 ? 'rgba(255, 42, 85, 0.2)' : 'rgba(251, 200, 13, 0.1)',
              border: secondsRemaining <= 10 ? '1px solid rgba(255, 42, 85, 0.5)' : '1px solid rgba(251, 200, 13, 0.3)',
              borderRadius: '8px',
              padding: '6px 12px',
              color: secondsRemaining <= 10 ? 'var(--neon-crimson)' : 'var(--neon-cyan)',
              fontSize: '0.85rem',
              fontWeight: 'bold',
              fontFamily: 'Bebas Neue, sans-serif'
            }}
          >
            <Clock size={16} />
            <span>AUTO-RESOLVE: {secondsRemaining}s</span>
          </div>

          {onClose && (isAttacker || isHost) && (
            <button
              onClick={() => {
                if (hasAttackerRolled && hasDefenderRolled && !isTie) {
                  handleFinishCombat();
                } else if (onForceClose) {
                  onForceClose();
                } else {
                  onClose();
                }
              }}
              title="Close/Cancel Clash Screen"
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '8px',
                color: '#fff',
                cursor: 'pointer',
                padding: '8px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.85rem',
                transition: 'all 0.2s ease'
              }}
            >
              <X size={16} />
              <span>Cancel</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Attack Card Preview + Dice Faceoff */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '260px 1fr',
          gap: '28px',
          flex: 1,
          alignItems: 'center'
        }}
      >
        {/* Left: Combat Card Preview */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            background: 'rgba(0, 0, 0, 0.45)',
            borderRadius: '16px',
            padding: '16px',
            border: '1px solid rgba(251, 200, 13, 0.25)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)'
          }}
        >
          <div
            style={{
              fontSize: '0.85rem',
              color: 'var(--neon-cyan)',
              fontWeight: '900',
              marginBottom: '10px',
              textTransform: 'uppercase',
              letterSpacing: '1px',
              textAlign: 'center'
            }}
          >
            ⚔️ {attackSelectionName || resolvedCardName || 'ATTACK CLASH'}
          </div>
          <CardVFXWrapper
            cardName={resolvedCardName || attackSelectionName}
            isOvercharged={isAttackerRolling || isDefenderRolling}
            isFlashing={phase === 'resolved'}
            isClashing={isAttackerRolling || isDefenderRolling}
            enable3DTilt={true}
            showSigil={false}
            hasFlare={false}
            style={{
              width: '200px',
              height: '280px',
              borderRadius: '14px',
              overflow: 'hidden',
              boxShadow: '0 0 25px rgba(251, 200, 13, 0.25)',
              background: '#0a0f1d'
            }}
          >
            <img
              src={cardImg}
              alt={resolvedCardName || 'Combat Action'}
              style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
            />
          </CardVFXWrapper>
          <div
            style={{
              marginTop: '10px',
              fontSize: '0.75rem',
              color: 'rgba(255,255,255,0.6)',
              textAlign: 'center'
            }}
          >
            Initiated by <strong style={{ color: '#fff' }}>{atkChar?.name || 'Attacker'}</strong>
          </div>
        </div>

        {/* Right: Authentic Pip Dice Clash Arena */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Dice faceoff comparison */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              gap: '24px',
              alignItems: 'center'
            }}
          >
            {/* Attacker (Red Authentic Dice) */}
            <div
              style={{
                background: 'rgba(255, 42, 85, 0.08)',
                border: '1.5px solid rgba(255, 42, 85, 0.4)',
                borderRadius: '18px',
                padding: '22px',
                textAlign: 'center',
                boxShadow: '0 0 25px rgba(255, 42, 85, 0.15)'
              }}
            >
              <div
                style={{
                  fontSize: '1.1rem',
                  fontWeight: '900',
                  color: 'var(--neon-crimson)',
                  marginBottom: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  letterSpacing: '0.5px'
                }}
              >
                <Swords size={20} />
                <span>{atkChar?.name || 'Attacker'} (Attacker)</span>
              </div>
              {atkPenalty > 0 && (
                <div style={{ fontSize: '0.82rem', fontWeight: 'bold', color: 'var(--neon-cyan)', background: 'rgba(0, 240, 255, 0.12)', border: '1px solid rgba(0, 240, 255, 0.4)', borderRadius: '6px', padding: '3px 8px', marginBottom: '10px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span>❄️ FREEZE PENALTY: -{atkPenalty}</span>
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '18px',
                  marginBottom: '16px'
                }}
              >
                <CanvasPipDie value={activeAtkDice ? activeAtkDice[0] : 0} theme="red" isRolling={isAttackerRolling} size={76} />
                <CanvasPipDie value={activeAtkDice ? activeAtkDice[1] : 0} theme="red" isRolling={isAttackerRolling} size={76} />
              </div>

              <div
                style={{
                  fontSize: '1.6rem',
                  fontWeight: '900',
                  color: 'var(--neon-crimson)',
                  fontFamily: 'Bebas Neue, sans-serif',
                  letterSpacing: '1px'
                }}
              >
                TOTAL: {!hasAttackerRolled ? (isAttackerRolling ? '...' : '--') : (atkPenalty > 0 ? `${atkSum} (${rawAtkSum} - ${atkPenalty} ❄️)` : atkSum)}
              </div>
            </div>

            {/* VS Badge */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <div
                style={{
                  fontSize: '2.2rem',
                  fontWeight: '900',
                  color: 'rgba(255, 255, 255, 0.3)',
                  fontFamily: 'Bebas Neue, sans-serif'
                }}
              >
                VS
              </div>
              <div
                style={{
                  fontSize: '0.7rem',
                  color: 'rgba(255, 255, 255, 0.4)',
                  letterSpacing: '1px'
                }}
              >
                DICE CLASH
              </div>
            </div>

            {/* Defender (Gold Authentic Dice) */}
            <div
              style={{
                background: 'rgba(255, 224, 102, 0.08)',
                border: '1.5px solid rgba(255, 224, 102, 0.4)',
                borderRadius: '18px',
                padding: '22px',
                textAlign: 'center',
                boxShadow: '0 0 25px rgba(255, 224, 102, 0.15)'
              }}
            >
              <div
                style={{
                  fontSize: '1.1rem',
                  fontWeight: '900',
                  color: 'var(--neon-gold)',
                  marginBottom: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  letterSpacing: '0.5px'
                }}
              >
                <Shield size={20} />
                <span>{defChar?.name || 'Defender'} (Defender)</span>
              </div>
              {defPenalty > 0 && (
                <div style={{ fontSize: '0.82rem', fontWeight: 'bold', color: 'var(--neon-cyan)', background: 'rgba(0, 240, 255, 0.12)', border: '1px solid rgba(0, 240, 255, 0.4)', borderRadius: '6px', padding: '3px 8px', marginBottom: '10px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span>❄️ FREEZE PENALTY: -{defPenalty}</span>
                </div>
              )}
              {activeDefenseCard && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '12px' }}>
                  <CardVFXWrapper
                    cardName={typeof activeDefenseCard === 'string' ? activeDefenseCard : activeDefenseCard.name}
                    isOvercharged={isAttackerRolling || isDefenderRolling}
                    isFlashing={phase === 'resolved'}
                    isClashing={isAttackerRolling || isDefenderRolling}
                    enable3DTilt={true}
                    style={{
                      width: '110px',
                      height: '154px',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      boxShadow: '0 0 20px rgba(0, 240, 255, 0.4)',
                      marginBottom: '6px'
                    }}
                  >
                    <img
                      src={getCardGraphicUrl(typeof activeDefenseCard === 'string' ? activeDefenseCard : (activeDefenseCard?.name || ''))}
                      alt="Defense Card"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </CardVFXWrapper>
                  <div style={{ fontSize: '0.82rem', fontWeight: 'bold', color: 'var(--neon-cyan)', background: 'rgba(0, 240, 255, 0.12)', border: '1px solid rgba(0, 240, 255, 0.4)', borderRadius: '6px', padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Shield size={14} />
                    <span>DEFENSE: {typeof activeDefenseCard === 'string' ? activeDefenseCard : (activeDefenseCard?.name || '')}</span>
                  </div>
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: '18px',
                  marginBottom: '16px'
                }}
              >
                <CanvasPipDie value={activeDefDice ? activeDefDice[0] : 0} theme="gold" isRolling={isDefenderRolling} size={76} />
                <CanvasPipDie value={activeDefDice ? activeDefDice[1] : 0} theme="gold" isRolling={isDefenderRolling} size={76} />
              </div>

              <div
                style={{
                  fontSize: '1.6rem',
                  fontWeight: '900',
                  color: 'var(--neon-gold)',
                  fontFamily: 'Bebas Neue, sans-serif',
                  letterSpacing: '1px'
                }}
              >
                TOTAL: {!hasDefenderRolled ? (isDefenderRolling ? '...' : '--') : (defPenalty > 0 ? `${defSum} (${rawDefSum} - ${defPenalty} ❄️)` : defSum)}
              </div>
            </div>
          </div>

          {/* Action Resolution Status / Roll Trigger */}
          {phase === 'clash' && (
            <div style={{ textAlign: 'center', marginTop: '8px' }}>
              {/* Step 1: Attacker has not rolled */}
              {!hasAttackerRolled && (
                isAttacker ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', justifyContent: 'center' }}>
                    <button
                      onClick={handleRollAttacker}
                      disabled={isAttackerRolling}
                      style={{
                        background: 'linear-gradient(90deg, #ff2a55 0%, #ff6b8b 100%)',
                        border: 'none',
                        color: '#fff',
                        padding: '16px 44px',
                        borderRadius: '12px',
                        fontSize: '1.25rem',
                        fontWeight: '900',
                        cursor: isAttackerRolling ? 'wait' : 'pointer',
                        boxShadow: '0 0 30px rgba(255, 42, 85, 0.6)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '14px',
                        fontFamily: 'Bebas Neue, sans-serif',
                        letterSpacing: '1px',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <Dices size={26} />
                      <span>{isAttackerRolling ? 'ROLLING ATTACK DICE...' : '🎲 ROLL ATTACK DICE'}</span>
                    </button>
                    {hasRetreatCard && onExecuteRetreat && (
                      <button
                        onClick={() => onExecuteRetreat('attacker')}
                        disabled={isAttackerRolling}
                        style={{
                          background: 'linear-gradient(135deg, #00d2ff, #0066ff)',
                          color: '#fff',
                          border: 'none',
                          padding: '16px 36px',
                          borderRadius: '12px',
                          fontSize: '1.15rem',
                          fontWeight: '900',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '10px',
                          fontFamily: 'Bebas Neue, sans-serif',
                          letterSpacing: '1px',
                          boxShadow: '0 0 25px rgba(0, 210, 255, 0.55)'
                        }}
                        title="Forfeit attack completely"
                      >
                        <span>💨 PLAY RETREAT CARD (FORFEIT ATTACK)</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '14px 28px',
                        borderRadius: '12px',
                        background: 'rgba(255, 42, 85, 0.08)',
                        border: '1.5px solid rgba(255, 42, 85, 0.3)',
                        color: '#ff8899',
                        fontSize: '1.1rem',
                        fontFamily: 'Bebas Neue, sans-serif',
                        letterSpacing: '1px'
                      }}
                    >
                      <Swords size={22} />
                      <span>⚔️ WAITING FOR {(atkChar?.name || 'ATTACKER').toUpperCase()} TO ROLL ATTACK DICE...</span>
                    </div>
                    {isDefender && hasRetreatCard && onExecuteRetreat && (
                      <button
                        onClick={() => onExecuteRetreat('defender')}
                        style={{
                          background: 'linear-gradient(135deg, #00d2ff, #0066ff)',
                          color: '#fff',
                          border: 'none',
                          padding: '12px 28px',
                          borderRadius: '12px',
                          fontSize: '1.05rem',
                          fontWeight: '900',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          fontFamily: 'Bebas Neue, sans-serif',
                          letterSpacing: '1px',
                          boxShadow: '0 0 20px rgba(0, 210, 255, 0.45)'
                        }}
                        title="Disengage battle and safely escape (lose next turn)"
                      >
                        <span>💨 PLAY RETREAT CARD (ESCAPE BATTLE - LOSE 1 TURN)</span>
                      </button>
                    )}
                  </div>
                )
              )}

              {/* Step 2: Attacker has rolled — defender rolls their own dice or retreats */}
              {hasAttackerRolled && !hasDefenderRolled && (
                isDefender ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', justifyContent: 'center' }}>
                    <button
                      onClick={handleRollDefender}
                      disabled={isDefenderRolling}
                      style={{
                        background: 'linear-gradient(90deg, #FBC80D 0%, #ff9900 100%)',
                        border: 'none',
                        color: '#000',
                        padding: '16px 44px',
                        borderRadius: '12px',
                        fontSize: '1.25rem',
                        fontWeight: '900',
                        cursor: isDefenderRolling ? 'wait' : 'pointer',
                        boxShadow: '0 0 30px rgba(251, 200, 13, 0.6)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '14px',
                        fontFamily: 'Bebas Neue, sans-serif',
                        letterSpacing: '1px',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <Shield size={26} />
                      <span>{isDefenderRolling ? 'ROLLING DEFENSE DICE...' : '🎲 ROLL DEFENSE DICE'}</span>
                    </button>
                    {hasRetreatCard && onExecuteRetreat && (
                      <button
                        onClick={() => onExecuteRetreat('defender')}
                        disabled={isDefenderRolling}
                        style={{
                          background: 'linear-gradient(135deg, #00d2ff, #0066ff)',
                          color: '#fff',
                          border: 'none',
                          padding: '16px 36px',
                          borderRadius: '12px',
                          fontSize: '1.15rem',
                          fontWeight: '900',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '10px',
                          fontFamily: 'Bebas Neue, sans-serif',
                          letterSpacing: '1px',
                          boxShadow: '0 0 25px rgba(0, 210, 255, 0.55)'
                        }}
                        title="Disengage battle and safely escape (lose next turn)"
                      >
                        <span>💨 PLAY RETREAT CARD (ESCAPE BATTLE - LOSE 1 TURN)</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '14px 28px',
                        borderRadius: '12px',
                        background: 'rgba(251, 200, 13, 0.08)',
                        border: '1.5px solid rgba(251, 200, 13, 0.3)',
                        color: 'var(--neon-gold)',
                        fontSize: '1.1rem',
                        fontFamily: 'Bebas Neue, sans-serif',
                        letterSpacing: '1px'
                      }}
                    >
                      <Shield size={22} />
                      <span>⚡ Attacker rolled {atkSum}! Waiting for {defChar?.name || 'Defender'} to roll defense...</span>
                    </div>
                    {isAttacker && hasRetreatCard && onExecuteRetreat && (
                      <button
                        onClick={() => onExecuteRetreat('attacker')}
                        style={{
                          background: 'linear-gradient(135deg, #00d2ff, #0066ff)',
                          color: '#fff',
                          border: 'none',
                          padding: '12px 28px',
                          borderRadius: '12px',
                          fontSize: '1.05rem',
                          fontWeight: '900',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          fontFamily: 'Bebas Neue, sans-serif',
                          letterSpacing: '1px',
                          boxShadow: '0 0 20px rgba(0, 210, 255, 0.45)'
                        }}
                        title="Disengage attack without taking damage"
                      >
                        <span>💨 PLAY RETREAT CARD (DISENGAGE ATTACK)</span>
                      </button>
                    )}
                  </div>
                )
              )}
            </div>
          )}

          {phase === 'clash_summary' && (
            <div
              style={{
                background: isTie
                  ? 'rgba(251, 200, 13, 0.12)'
                  : atkWon
                    ? 'rgba(251, 200, 13, 0.12)'
                    : 'rgba(255, 42, 85, 0.12)',
                border: isTie
                  ? '2px solid var(--neon-gold)'
                  : atkWon
                    ? '2px solid var(--neon-cyan)'
                    : '2px solid #ff2a55',
                borderRadius: '16px',
                padding: '20px 28px',
                textAlign: 'center',
                boxShadow: isTie
                  ? '0 0 30px rgba(251, 200, 13, 0.25)'
                  : atkWon
                    ? '0 0 30px rgba(251, 200, 13, 0.25)'
                    : '0 0 30px rgba(255, 42, 85, 0.25)'
              }}
            >
              <h3
                style={{
                  margin: '0 0 8px 0',
                  fontSize: '1.6rem',
                  color: isTie ? 'var(--neon-gold)' : atkWon ? 'var(--neon-cyan)' : '#ff8899',
                  fontFamily: 'Bebas Neue, sans-serif',
                  fontWeight: '900',
                  letterSpacing: '1px'
                }}
              >
                {isTie ? '?? CLASH TIED! (STALEMATE)' : atkWon ? '?? ATTACK SUCCESSFUL!' : '??? DEFENDER RESISTED / BLOCKED!'}
              </h3>
              <p
                style={{
                  margin: '0 0 14px 0',
                  fontSize: '1rem',
                  color: '#fff',
                  opacity: 0.95
                }}
              >
                {isTie
                  ? `Both players rolled ${atkSum}! Stalemate reached. Re-roll the dice to determine who prevails!`
                  : atkWon
                    ? `Attacker roll (${atkSum}) beat Defender roll (${defSum}). Combat damage will be resolved!`
                    : `Defender roll (${defSum}) resisted Attacker roll (${atkSum}). Attack deflected!`
                }
              </p>

              {/* Rule of 6 Basic Defense Rule Banner (only exact roll of 6, without Defense card, non-Poison) */}
              {defSum === 6 && !activeDefenseCard && !(resolvedCardName || '').toUpperCase().includes('POISON') && (
                <div
                  style={{
                    margin: '0 auto 16px auto',
                    padding: '8px 18px',
                    borderRadius: '10px',
                    background: 'rgba(251, 200, 13, 0.15)',
                    border: '1px solid var(--neon-gold)',
                    color: 'var(--neon-gold)',
                    fontWeight: 'bold',
                    fontSize: '0.92rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <Shield size={16} />
                  <span>🛡️ BASIC DEFENSE ACTIVATED! Defender rolled {defSum} (no Defense card): Innate Base Defense (-10 AP) activated!</span>
                </div>
              )}

              {/* Active Defense Card Outcome Banner */}
              {activeDefenseCard && (
                <div style={{
                  margin: '0 auto 16px auto',
                  padding: '8px 18px',
                  borderRadius: '10px',
                  background: atkWon ? 'rgba(237, 30, 36, 0.15)' : 'rgba(0, 240, 255, 0.15)',
                  border: `1px solid ${atkWon ? 'rgba(237, 30, 36, 0.6)' : 'var(--neon-cyan)'}`,
                  color: atkWon ? '#ff6677' : 'var(--neon-cyan)',
                  fontWeight: 'bold',
                  fontSize: '0.92rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <Shield size={16} />
                  <span>
                    {atkWon ? (
                      defCardName.includes('COUNTER')
                        ? '⚔️ DEFENCE - COUNTER BROKEN: Attacker won clash! Counter failed, taking incoming damage.'
                        : defCardName.includes('BOOMERANG')
                          ? '🪃 BOOMERANG BROKEN: Attacker won clash! Defense failed, taking incoming damage.'
                          : defCardName.includes('DODGE')
                            ? '💨 DODGE FAILED: Attacker won clash! Evade failed, taking incoming damage.'
                            : `🛡️ DEFENSE CARD: ${typeof activeDefenseCard === 'string' ? activeDefenseCard : (activeDefenseCard?.name || '')} active.`
                    ) : (
                      defCardName.includes('COUNTER')
                        ? '⚔️ DEFENCE - COUNTER TRIGGERED: 0% Damage Taken & Reflects 25% Back to Attacker!'
                        : defCardName.includes('BOOMERANG')
                          ? '🪃 BOOMERANG SUCCESS: Reflects 100% Back on Defense Victory & Opponent Skips Turn!'
                          : defCardName.includes('DODGE')
                            ? '💨 DODGE SUCCESS: Evaded incoming damage!'
                            : `🛡️ DEFENSE CARD: ${typeof activeDefenseCard === 'string' ? activeDefenseCard : (activeDefenseCard?.name || '')} is active!`
                    )}
                  </span>
                </div>
              )}

              {/* Doubles Detected Banner */}
              {(attackerFateCard || defenderFateCard) && (
                <div
                  style={{
                    margin: '0 auto 16px auto',
                    padding: '12px 22px',
                    borderRadius: '10px',
                    background: 'rgba(251, 200, 13, 0.15)',
                    border: '1px solid rgba(251, 200, 13, 0.7)',
                    color: 'var(--neon-gold)',
                    fontWeight: 'bold',
                    fontSize: '0.95rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    animation: 'pulseGlow 0.6s ease-in-out infinite'
                  }}
                >
                  <Sparkles size={18} />
                  <span>
                    {attackerFateCard && !defenderFateCard && `${atkChar?.name || 'Attacker'} ROLLED DOUBLES! You may re-roll or accept your roll.`}
                    {defenderFateCard && !attackerFateCard && `${defChar?.name || 'Defender'} ROLLED DOUBLES! You may re-roll or accept your roll.`}
                    {defenderFateCard && attackerFateCard && `BOTH PLAYERS ROLLED DOUBLES! Eligible to re-roll or accept roll.`}
                  </span>
                </div>
              )}

              {/* Show Multiplier Die Section if Attacker Won and move has "PER" dice multiplier */}
              {atkWon && hasMultiplierDie && (
                <div
                  style={{
                    margin: '10px auto 20px auto',
                    padding: '14px 22px',
                    background: 'rgba(0,0,0,0.6)',
                    borderRadius: '14px',
                    border: '1.5px solid rgba(251, 200, 13, 0.5)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '12px'
                  }}
                >
                  <div style={{ fontSize: '0.95rem', color: 'var(--neon-cyan)', fontWeight: 'bold' }}>
                    ?? 2ND STAGE: ROLL 1 DIE FOR "{attackSelectionName}" (PER ATTACK)
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <CanvasPipDie value={multiplierDie} theme="red" isRolling={isRollingMultiplier} size={54} />
                    <div style={{ textAlign: 'left' }}>
                      {(() => {
                        const movePerAp = Number(selectedAttackInfo?.ap || selectedAttackInfo?.multiplier || selectedAttackInfo?.baseAP || 4);
                        const total = (multiplierDie || 1) * movePerAp;
                        return (
                          <div style={{ fontSize: '1rem', color: '#fff' }}>
                            Roll: <strong>{multiplierDie || 1}</strong> × {movePerAp} AP = <strong style={{ color: '#39ff14' }}>{total} Total AP</strong>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                  {isAttacker && !hasRolledMultiplier && (
                    <button
                      onClick={handleRollMultiplierDie}
                      disabled={isRollingMultiplier}
                      style={{
                        background: 'linear-gradient(90deg, #FBC80D, #0088ff)',
                        border: 'none',
                        color: '#000',
                        fontWeight: 'bold',
                        padding: '8px 22px',
                        borderRadius: '8px',
                        cursor: isRollingMultiplier ? 'wait' : 'pointer',
                        fontFamily: 'Bebas Neue, sans-serif',
                        fontSize: '0.95rem'
                      }}
                    >
                      {isRollingMultiplier ? 'Rolling 1 Die...' : '?? ROLL 1 MULTIPLIER DIE'}
                    </button>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div>
                {isTie ? (
                  isAttacker ? (
                    <button
                      onClick={handleReRoll}
                      style={{
                        background: 'linear-gradient(135deg, #FBC80D, #ff8800)',
                        color: '#000',
                        border: 'none',
                        padding: '14px 38px',
                        borderRadius: '12px',
                        fontSize: '1.15rem',
                        fontWeight: '900',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontFamily: 'Bebas Neue, sans-serif',
                        letterSpacing: '1px',
                        boxShadow: '0 0 25px rgba(251, 200, 13, 0.55)',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <RotateCcw size={22} />
                      <span>🔄 RE-ROLL CLASH</span>
                    </button>
                  ) : (
                    <div
                      style={{
                        color: '#FBC80D',
                        fontStyle: 'italic',
                        fontSize: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px'
                      }}
                    >
                      <RotateCcw size={18} />
                      <span>⏳ Stalemate! Waiting for Attacker to re-roll...</span>
                    </div>
                  )
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
                    {/* Re-Roll Options: Snake Eyes (Double 1s) or Fate Card Doubles (only shown to owning player) */}
                    {(((attackerDoubleOnes || attackerFateCard) && isAttacker) || ((defenderDoubleOnes || defenderFateCard) && isDefender)) && (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                        <div style={{ color: '#FBC80D', fontWeight: 'bold', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Sparkles size={18} />
                          <span>
                            {attackerDoubleOnes || defenderDoubleOnes
                              ? '🎲 SNAKE EYES (DOUBLE 1s) ROLLED! Re-roll available.'
                              : '🌟 DOUBLES ROLLED! Fate Card awarded (Re-roll or accept).'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center' }}>
                          {(attackerDoubleOnes || attackerFateCard) && isAttacker && (
                            <button
                              onClick={() => handleReRollSingle('attacker')}
                              style={{
                                background: 'linear-gradient(135deg, #FBC80D, #ff8800)',
                                color: '#000',
                                border: 'none',
                                padding: '12px 26px',
                                borderRadius: '12px',
                                fontSize: '1.05rem',
                                fontWeight: '900',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                fontFamily: 'Bebas Neue, sans-serif',
                                letterSpacing: '1px',
                                boxShadow: '0 0 20px rgba(251, 200, 13, 0.5)'
                              }}
                            >
                              <RotateCcw size={20} />
                              <span>🔄 RE-ROLL ATTACKER ({atkChar?.name || 'Attacker'})</span>
                            </button>
                          )}
                          {(defenderDoubleOnes || defenderFateCard) && isDefender && (
                            <button
                              onClick={() => handleReRollSingle('defender')}
                              style={{
                                background: 'linear-gradient(135deg, #FBC80D, #ff8800)',
                                color: '#000',
                                border: 'none',
                                padding: '12px 26px',
                                borderRadius: '12px',
                                fontSize: '1.05rem',
                                fontWeight: '900',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                fontFamily: 'Bebas Neue, sans-serif',
                                letterSpacing: '1px',
                                boxShadow: '0 0 20px rgba(251, 200, 13, 0.5)'
                              }}
                            >
                              <RotateCcw size={20} />
                              <span>🔄 RE-ROLL DEFENDER ({defChar?.name || 'Defender'})</span>
                            </button>
                          )}
                          {((attackerDoubleOnes && defenderDoubleOnes) || (attackerFateCard && defenderFateCard)) && isAttacker && (
                            <button
                              onClick={handleReRoll}
                              style={{
                                background: 'linear-gradient(135deg, #ff8800, #ff2a55)',
                                color: '#fff',
                                border: 'none',
                                padding: '12px 26px',
                                borderRadius: '12px',
                                fontSize: '1.05rem',
                                fontWeight: '900',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                fontFamily: 'Bebas Neue, sans-serif',
                                letterSpacing: '1px',
                                boxShadow: '0 0 20px rgba(255, 42, 85, 0.5)'
                              }}
                            >
                              <RotateCcw size={20} />
                              <span>🔄 RE-ROLL BOTH CLASH DICE</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {(atkWon && hasMultiplierDie && !hasRolledMultiplier) ? (
                      isAttacker ? (
                        <button
                          onClick={handleRollMultiplierDie}
                          disabled={isRollingMultiplier}
                          style={{
                            background: 'linear-gradient(135deg, #FBC80D, #ff8800)',
                            color: '#000',
                            border: 'none',
                            padding: '14px 38px',
                            borderRadius: '12px',
                            fontSize: '1.15rem',
                            fontWeight: '900',
                            cursor: isRollingMultiplier ? 'wait' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '10px',
                            fontFamily: 'Bebas Neue, sans-serif',
                            letterSpacing: '1px',
                            boxShadow: '0 0 25px rgba(251, 200, 13, 0.55)',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          <Sparkles size={22} />
                          <span>{isRollingMultiplier ? 'ROLLING MULTIPLIER DIE...' : 'ROLL 1 MULTIPLIER DIE'}</span>
                        </button>
                      ) : (
                        <div
                          style={{
                            color: '#FBC80D',
                            fontStyle: 'italic',
                            fontSize: '1rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px'
                          }}
                        >
                          <Clock size={18} />
                          <span>Attacker won clash! Waiting for attacker to roll multiplier die...</span>
                        </div>
                      )
                    ) : null}

                    {/* Authoritative Real-Time Combat Math & Score Calculation Breakdown */}
                    {previewMath && (
                      <div
                        style={{
                          width: '100%',
                          maxWidth: '560px',
                          background: 'rgba(0, 0, 0, 0.75)',
                          border: '1.5px solid rgba(251, 200, 13, 0.4)',
                          borderRadius: '12px',
                          padding: '14px 18px',
                          marginBottom: '8px',
                          textAlign: 'left'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                          <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--neon-gold)', textTransform: 'uppercase', letterSpacing: '1px' }}>
                            ⚡ Combat Math & Score Calculation
                          </span>
                          {previewMath.weaknessTriggered && (
                            <span style={{ fontSize: '0.72rem', fontWeight: 'bold', color: '#ff4d00', background: 'rgba(255, 77, 0, 0.2)', border: '1px solid #ff4d00', padding: '2px 8px', borderRadius: '6px' }}>
                              🎯 {previewMath.weaknessLabel}
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(85px, 1fr))', gap: '8px', marginBottom: '10px' }}>
                          <div style={{ background: 'rgba(255,255,255,0.05)', padding: '6px', borderRadius: '6px', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.6)' }}>BASE AP</div>
                            <strong style={{ fontSize: '0.95rem', color: '#ED1E24' }}>{previewMath.baseAP} AP</strong>
                          </div>

                          {previewMath.weaknessTriggered && (
                            <div style={{ background: 'rgba(255, 77, 0, 0.15)', border: '1px solid rgba(255, 77, 0, 0.4)', padding: '6px', borderRadius: '6px', textAlign: 'center' }}>
                              <div style={{ fontSize: '0.65rem', color: '#ff7733' }}>WEAKNESS</div>
                              <strong style={{ fontSize: '0.95rem', color: '#ff4d00' }}>+{previewMath.weaknessBonus} AP</strong>
                            </div>
                          )}

                          <div style={{ background: previewMath.innateDP > 0 ? 'rgba(251, 200, 13, 0.15)' : 'rgba(255,255,255,0.05)', border: previewMath.innateDP > 0 ? '1px solid var(--neon-gold)' : 'none', padding: '6px', borderRadius: '6px', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.65rem', color: previewMath.innateDP > 0 ? 'var(--neon-gold)' : 'rgba(255,255,255,0.6)' }}>🛡️ DP (ROLL = 6)</div>
                            <strong style={{ fontSize: '0.95rem', color: previewMath.innateDP > 0 ? 'var(--neon-gold)' : '#888' }}>
                              {previewMath.innateDP > 0 ? `-${previewMath.innateDP} AP` : '0 (Failed)'}
                            </strong>
                          </div>

                          {previewMath.shieldAbsorbed > 0 && (
                            <div style={{ background: 'rgba(0, 240, 255, 0.15)', border: '1px solid #00f0ff', padding: '6px', borderRadius: '6px', textAlign: 'center' }}>
                              <div style={{ fontSize: '0.65rem', color: '#00f0ff' }}>SHIELD BLOCKED</div>
                              <strong style={{ fontSize: '0.95rem', color: '#00f0ff' }}>-{previewMath.shieldAbsorbed} AP</strong>
                            </div>
                          )}

                          <div style={{ background: 'rgba(237, 30, 36, 0.25)', border: '1px solid #ED1E24', padding: '6px', borderRadius: '6px', textAlign: 'center' }}>
                            <div style={{ fontSize: '0.65rem', color: '#ED1E24' }}>NET HP DAMAGE</div>
                            <strong style={{ fontSize: '1.05rem', color: '#ff3344' }}>-{previewMath.netHPDamage} HP</strong>
                          </div>
                        </div>

                        {/* HP Transition Preview */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.04)', borderRadius: '8px', padding: '6px 12px', fontSize: '0.82rem' }}>
                          <span style={{ color: 'rgba(255,255,255,0.7)' }}>{defChar.name || 'Defender'} Health:</span>
                          <span style={{ fontWeight: 'bold' }}>
                            <span style={{ color: '#fff' }}>{defChar.hp} HP</span>
                            <span style={{ color: '#ED1E24', margin: '0 6px' }}>➔</span>
                            <span style={{ color: previewMath.newDefenderHP < 30 ? '#ED1E24' : '#39ff14' }}>
                              {previewMath.newDefenderHP} HP
                            </span>
                          </span>
                        </div>
                      </div>
                    )}

                    {isAttacker ? (
                      <button
                        onClick={handleFinishCombat}
                        disabled={isApplyingResult || (hasMultiplierDie && !hasRolledMultiplier)}
                        style={{
                          background: (isApplyingResult || (hasMultiplierDie && !hasRolledMultiplier)) ? 'rgba(57, 255, 20, 0.4)' : '#39ff14',
                          color: (hasMultiplierDie && !hasRolledMultiplier) ? '#fff' : '#000',
                          border: 'none',
                          padding: '14px 38px',
                          borderRadius: '12px',
                          fontSize: '1.15rem',
                          fontWeight: '900',
                          cursor: isApplyingResult ? 'wait' : (hasMultiplierDie && !hasRolledMultiplier) ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '10px',
                          fontFamily: 'Bebas Neue, sans-serif',
                          letterSpacing: '1px',
                          boxShadow: (hasMultiplierDie && !hasRolledMultiplier) ? 'none' : '0 0 25px rgba(57, 255, 20, 0.45)',
                          transition: 'all 0.2s ease',
                          opacity: (isApplyingResult || (hasMultiplierDie && !hasRolledMultiplier)) ? 0.6 : 1
                        }}
                      >
                        <Check size={22} />
                        <span>{isApplyingResult ? 'APPLYING RESULT...' : (hasMultiplierDie && !hasRolledMultiplier) ? 'ROLL MULTIPLIER DIE FIRST' : 'APPLY RESULT & CONTINUE'}</span>
                      </button>
                    ) : (
                      <div
                        style={{
                          color: '#39ff14',
                          fontStyle: 'italic',
                          fontSize: '1rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          padding: '10px 18px'
                        }}
                      >
                        <Clock size={18} />
                        <span>Waiting for {atkChar?.name || 'Attacker'} to apply result & continue...</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}



