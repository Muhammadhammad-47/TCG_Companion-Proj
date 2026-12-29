import React, { useState } from 'react';
import { ACTION_CARDS } from '../data/cards';
import { CHARACTERS, ZOMBIE_PROFILE, getAssetUrl } from '../data/characters';
import { soundFX } from '../utils/audio';
import { ArrowLeft, Zap, Shield, Sparkles, Flame, Brain, Skull, Heart, Swords, Target, Play, X, Trash2, QrCode, ShoppingBag } from 'lucide-react';
import ElementIcon from './ElementIcon';
import { CardVerifyPanel } from './CardVerifyModal';
import { requiresCharacterCardPrompt } from '../data/cardRegistry';

export default function CardActionModal({
  activePlayer,
  allPlayers,
  onClose,
  onInitiateCombat,
  onApplyInstantEffect,
  onOpenKontrol,
  onOpenBlitz,
  onRequestScanQR,
  onRequestOpenStore,
  onOpenRetreat,
  onShowLevelRequirement,
  onDiscardCard,
  onOpenSecretAllianceInvite,
  onOpenXChange,
  initialSelectedInstanceId = null,
  playMode = 'digital',
  initialPanel = null
}) {
  const isPhysicalMode = playMode === 'physical';
  const [selectedInstanceId, setSelectedInstanceId] = useState(
    initialSelectedInstanceId || (isPhysicalMode ? null : (activePlayer.actionCardsHand?.[0]?.instanceId || null))
  );
  const [activePanel, setActivePanel] = useState(
    isPhysicalMode ? 'scan' : (initialPanel === 'scan' ? 'scan' : 'hand')
  );
  const [selectedMoveId, setSelectedMoveId] = useState(null);
  const [selectedWildOption, setSelectedWildOption] = useState(null);
  const [targetPlayerId, setTargetPlayerId] = useState(
    allPlayers.find(p => p.id !== activePlayer.id)?.id || ''
  );
  const [amplifyChoice, setAmplifyChoice] = useState('hp'); // 'hp' | 'ap' | 'dp'
  const [awaitingPhysicalPlacement, setAwaitingPhysicalPlacement] = useState(false);
  const [placementData, setPlacementData] = useState(null);
  const [verifiedPhysicalCard, setVerifiedPhysicalCard] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const isZombie = activePlayer.isZombie;
  const char = isZombie ? ZOMBIE_PROFILE : (CHARACTERS[activePlayer.characterId] || CHARACTERS.chynaman);
  const allCharMoves = isZombie ? ZOMBIE_PROFILE.moves : char.moves;
  const availableMoves = allCharMoves.filter(m => !m.id.includes('blitz') && !m.id.includes('kontrol'));

  const currentAction = (verifiedPhysicalCard && verifiedPhysicalCard.instanceId === selectedInstanceId)
    ? verifiedPhysicalCard
    : (activePlayer.actionCardsHand || []).find(c => c.instanceId === selectedInstanceId);
  const currentMove = availableMoves.find(m => m.id === selectedMoveId) || availableMoves[0];

  const isAttackAction = Boolean(
    currentAction?.category === 'Attack' ||
    currentAction?.type === 'ATTACK' ||
    currentAction?.id === 'atk_x1' ||
    currentAction?.id === 'atk_x2' ||
    (currentAction?.name || '').toUpperCase().includes('ATTACK') ||
    currentAction?.id === 'backstab' ||
    (currentAction?.name || '').toUpperCase().includes('BACK STAB')
  );
  const currentActionUpper = (currentAction?.name || '').toUpperCase();
  const isStandaloneElementalCard =
    currentActionUpper.includes('LIGHTNING') ||
    currentActionUpper.includes('FIRE FLAME') ||
    currentActionUpper.includes('FIRE INFERNO') ||
    currentActionUpper.includes('POISON') ||
    currentActionUpper.includes('BACK STAB') ||
    currentActionUpper.includes('VAMPIRE') ||
    currentActionUpper.includes('DRAIN');
  const isNonAttackUtilityCard = Boolean(
    currentAction && (
      ['HEAL', 'DEFENSE', 'SHIELD', 'VITALITY', 'STATUS', 'TACTICAL', 'OTHER', 'OTHERS'].includes(currentAction.type) ||
      ['HEAL', 'DEFENCE', 'DEFENSE', 'SHIELD', 'ANTIDOTE', 'FREEZE', 'SLEEPY', 'VITALITY', 'RETREAT', 'REVIVE', 'VISION', 'X-CHANGE', 'ABANDON', 'SOUL ALLIANCE', 'TIME MACHINE'].some((kw) => currentActionUpper.includes(kw))
    )
  );
  const isAttackPlay = (isAttackAction || (isZombie && !isNonAttackUtilityCard)) && !isStandaloneElementalCard;
  const totalETCost = isAttackPlay ? ((currentAction?.costET || 0) + (currentMove?.costET || 0)) : (currentAction?.costET || 0);

  const selectableTargets = allPlayers.filter(p => {
    const cardUpper = (currentAction?.name || currentAction?.id || '').toUpperCase();
    const isRevive = cardUpper.includes('REVIVE');
    if (isRevive) {
      return (activePlayer.hp <= 0 || activePlayer.isDefeated) ? (p.id === activePlayer.id) : (p.isDefeated || (p.hp <= 0));
    }
    const isHeal = currentAction?.type === 'HEAL' || cardUpper.includes('HEAL');
    const isAntidote = cardUpper.includes('ANTIDOTE');
    if (isHeal || isAntidote) {
      return !p.isDefeated;
    }
    if (p.isDefeated) return false;
    if (currentAction?.id === 'poison_card' || currentAction?.id === 'poison_x1' || currentAction?.id === 'poison_x2' || cardUpper.includes('POISON')) return true;
    return p.id !== activePlayer.id;
  });

  // Computed at component level so JSX (target list weakness badge) can safely reference it
  const isPoisonAction = Boolean(
    currentAction && (
      currentAction.id === 'poison_card' ||
      currentAction.id === 'poison_x1' ||
      currentAction.id === 'poison_x2' ||
      (currentAction.name || '').toUpperCase().includes('POISON')
    )
  );

  // Computed at component level so JSX onClick callbacks (e.g. Kontrol button) can safely reference it
  // Uses optional chaining so it is null-safe when no target is selected yet
  const targetPlayer = selectableTargets.find(p => p.id === targetPlayerId)
    || selectableTargets.find(p => p.id !== activePlayer.id)
    || selectableTargets[0]
    || null;

  const handleActionClick = (card, isFromPhysicalVerify = false) => {
    soundFX.playCard();
    setErrorMsg('');
    if (!isFromPhysicalVerify) {
      setVerifiedPhysicalCard(null);
    }
    setSelectedInstanceId(card.instanceId);

    const isRetreat = card.id === 'retreat' || card.id === 'retreat_card' || (card.name || '').toUpperCase().includes('RETREAT');
    if (isRetreat && activePlayer.retreatedThisTurn) {
      setErrorMsg('Already retreated this turn.');
      return;
    }
    if (isRetreat) {
      if (onOpenRetreat) {
        onOpenRetreat(activePlayer, card.instanceId);
        onClose();
      }
      return;
    }
  };

  const handleConfirmAction = () => {
    if (!currentAction) return;

    if (activePlayer.energyTokens < totalETCost) {
      setErrorMsg(`Need ${totalETCost} ET you have ${activePlayer.energyTokens} ET.`);
      return;
    }

    // RETREAT Action check
    const isRetreatAction = currentAction.id === 'retreat' || currentAction.id === 'retreat_card' || (currentAction.name || '').toUpperCase().includes('RETREAT');
    if (isRetreatAction) {
      if (activePlayer.retreatedThisTurn) {
        setErrorMsg('Already retreated this turn.');
        return;
      }
      if (onOpenRetreat) {
        onOpenRetreat(activePlayer, currentAction.instanceId);
        onClose();
      }
      return;
    }

    // Determine target player safely before action-specific checks
    // targetPlayer is a component-level const (safe for JSX) — no redeclaration needed here

    // BACK STAB gate: Only works in 3+ player matches
    if ((currentAction.id === 'backstab' || (currentAction.name || '').toUpperCase().includes('BACK STAB')) && allPlayers.length <= 2) {
      setErrorMsg('BACK STAB only available in 3+ player matches.');
      return;
    }

    // SOUL ALLIANCE gate: Only works in 3+ player matches
    if ((currentAction.id === 'soul_alliance' || (currentAction.name || '').toUpperCase().includes('SOUL ALLIANCE')) && allPlayers.length <= 2) {
      setErrorMsg('SOUL ALLIANCE only available in 3+ player matches.');
      return;
    }

    // REVIVE Card: Used when defeated (self-revive) OR by living player to revive a defeated Exile opponent
    const isReviveAction = Boolean(currentAction.name && currentAction.name.toUpperCase().includes('REVIVE'));
    if (isReviveAction) {
      const isSelfDefeated = (activePlayer.hp || 0) <= 0 || activePlayer.isDefeated;
      const isTargetDefeated = targetPlayer && ((targetPlayer.hp || 0) <= 0 || targetPlayer.isDefeated);
      if (!isSelfDefeated && !isTargetDefeated) {
        setErrorMsg('🔒 REVIVE card is used when you are defeated OR to revive a defeated Exile opponent!');
        return;
      }
      if (!isSelfDefeated && isTargetDefeated) {
        onApplyInstantEffect({
          type: 'revive_exile',
          sourcePlayerId: activePlayer.id,
          targetPlayerId: targetPlayer.id,
          costET: currentAction.costET || 0,
          cardName: currentAction.name,
          actionCardId: currentAction.id,
          playedInstanceId: currentAction.instanceId
        });
        return;
      }
    }

    // Allied players (NSA / Soul Alliance) cannot attack each other unless using BACK STAB
    const actionNameUpper = (currentAction?.name || '').toUpperCase();
    const isHostileAction = currentAction.category === 'Attack' ||
      currentAction.type === 'ATTACK' ||
      (isZombie && !isNonAttackUtilityCard) ||
      ['POISON', 'SLEEPY', 'FREEZE', 'KONTROL', 'DRAIN', 'VAMPIRE'].some(kw => actionNameUpper.includes(kw));
    const isTargetAlly = Boolean(
      targetPlayer && (
        (activePlayer?.allianceId && (activePlayer.allianceId === targetPlayer.allianceId || activePlayer.allianceId === targetPlayer.id)) ||
        (activePlayer?.relationshipType === 'ALLIANCE' && activePlayer?.relationshipPartnerId === targetPlayer.id)
      )
    );
    if (isTargetAlly && isHostileAction && currentAction.id !== 'backstab' && !actionNameUpper.includes('BACK STAB')) {
      setErrorMsg('🤝 Allied players cannot attack each other! Use an ABANDON or BACK STAB card (or Break Agreement) first.');
      return;
    }

    // Handle Attacks (never route Poison status cards to dice combat)
    if (!isPoisonAction && (currentAction.category === 'Attack' || currentAction.type === 'ATTACK' || (isZombie && !isNonAttackUtilityCard) || currentAction.id === 'backstab' || (currentAction.name || '').toUpperCase().includes('BACK STAB'))) {
      if (!targetPlayer) {
        setErrorMsg('Please pick a target opponent.');
        return;
      }

      if (!isStandaloneElementalCard && currentMove?.isWild && !selectedWildOption) {
        setErrorMsg('Please choose 1 technique for your Wild Card!');
        return;
      }

      const resolvedMove = isStandaloneElementalCard
        ? null
        : (currentMove?.isWild
            ? (allCharMoves.find(m => m.name === selectedWildOption) || currentMove)
            : currentMove);

      const combatPayload = {
        attacker: activePlayer,
        defender: targetPlayer,
        actionCard: currentAction,
        characterMove: resolvedMove,
        amplifyBonus: amplifyChoice === 'ap' ? 20 : 0,
        playerCount: allPlayers.length,
        isBackStab: currentAction.id === 'backstab' || (currentAction.name || '').toUpperCase().includes('BACK STAB')
      };

      // Per developer brief (Section 3.4 & 3.5): ONLY Attack X1 (A-005) and Attack X2 (A-006)
      // trigger the physical Character Card center-of-table prompt (no scan/QR claim required).
      if (requiresCharacterCardPrompt(currentAction)) {
        setPlacementData(combatPayload);
        setAwaitingPhysicalPlacement(true);
        return;
      }

      onInitiateCombat(combatPayload);
      return;
    }

    // Handle Poison (isPoisonAction is a component-level const — no redeclaration needed here)
    if (isPoisonAction) {
      if (!targetPlayer) {
        setErrorMsg('Please pick a target opponent.');
        return;
      }
      const isX2 = currentAction.id === 'poison_x2' || currentAction.name?.includes('X2');
      onApplyInstantEffect({
        type: 'poison',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: targetPlayer.id,
        costET: currentAction.costET || 0,
        amount: isX2 ? 2 : 1,
        cardName: currentAction.name,
        actionCardId: currentAction.id,
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle Freeze Cards (FREEZE X1 & FREEZE X2)
    const isFreezeCardAction = currentAction.id === 'freeze_x1' || currentAction.id === 'freeze_x2' || (currentAction.name || '').toUpperCase().includes('FREEZE');
    if (isFreezeCardAction) {
      if (!targetPlayer) {
        setErrorMsg('Please pick a target opponent to freeze.');
        return;
      }
      const isX2 = currentAction.id === 'freeze_x2' || (currentAction.name || '').toUpperCase().includes('X2');
      onApplyInstantEffect({
        type: 'freeze',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: targetPlayer.id,
        costET: currentAction.costET || 0,
        amount: isX2 ? 2 : 1,
        cardName: currentAction.name,
        actionCardId: currentAction.id,
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle Sleepy Cards (SLEEPY X1 & SLEEPY X2)
    const isSleepyCardAction = currentAction.id === 'sleepy_x1' || currentAction.id === 'sleepy_x2' || (currentAction.name || '').toUpperCase().includes('SLEEPY') || (currentAction.name || '').toUpperCase().includes('SLEEP');
    if (isSleepyCardAction) {
      if (!targetPlayer) {
        setErrorMsg('Please pick a target opponent.');
        return;
      }
      const isX2 = currentAction.id === 'sleepy_x2' || (currentAction.name || '').toUpperCase().includes('X2');
      onApplyInstantEffect({
        type: 'sleep',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: targetPlayer.id,
        costET: currentAction.costET || 0,
        amount: isX2 ? 2 : 1,
        cardName: currentAction.name,
        actionCardId: currentAction.id,
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle Antidote
    if (currentAction.id === 'antidote_card' || currentAction.id?.includes('antidote') || (currentAction.name || '').toUpperCase().includes('ANTIDOTE')) {
      const upperAntidoteName = (currentAction.name || '').toUpperCase();
      const antidoteAmount = upperAntidoteName.includes('FULL') ? 99 : (upperAntidoteName.includes('X2') ? 2 : 1);
      onApplyInstantEffect({
        type: 'antidote',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: targetPlayer ? targetPlayer.id : activePlayer.id,
        costET: currentAction.costET || 0,
        amount: antidoteAmount,
        cardName: currentAction.name,
        actionCardId: currentAction.id,
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle Revive Card
    const isReviveCard = (currentAction.name || '').toUpperCase().includes('REVIVE') || currentAction.id?.includes('revive');
    if (isReviveCard) {
      onApplyInstantEffect({
        type: 'revive',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: targetPlayer ? targetPlayer.id : activePlayer.id,
        costET: currentAction.costET || 0,
        amount: 50,
        cardName: currentAction.name,
        actionCardId: currentAction.id,
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle Heal (HEAL H10, H20, H30, H40) — Vitality cards are routed to the Vitality handler below
    const upperCardActionName = (currentAction.name || '').toUpperCase();
    const isVitalityCard = currentAction.type === 'VITALITY' || upperCardActionName.includes('VITALITY');
    const isHealCard = !isVitalityCard && (currentAction.type === 'HEAL' || upperCardActionName.includes('HEAL') || currentAction.id?.startsWith('heal'));
    if (isHealCard && !upperCardActionName.includes('REVIVE') && !upperCardActionName.includes('ANTIDOTE')) {
      const healAmount = currentAction.healAmount
        || (upperCardActionName.includes('H40') ? 40
          : upperCardActionName.includes('H30') ? 30
            : upperCardActionName.includes('H20') ? 20
              : upperCardActionName.includes('H10') ? 10
                : (currentAction.amount || 20));
      onApplyInstantEffect({
        type: 'heal',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: targetPlayer ? targetPlayer.id : activePlayer.id,
        costET: currentAction.costET || 0,
        amount: healAmount,
        cardName: currentAction.name,
        actionCardId: currentAction.id,
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle Shield & Defense (SHIELD BASIC +25, ADVANCE +100, SACRED +100, FIRE +50, DEFENCE D5/D10/D15/D20)
    const isShieldOrDefAction = currentAction.type === 'DEFENSE' || upperCardActionName.includes('SHIELD') || upperCardActionName.includes('DEFENCE') || currentAction.id?.startsWith('shield') || currentAction.id?.startsWith('defence');
    if (isShieldOrDefAction) {
      let shieldAmount = 25;
      if (currentAction.shieldAmount) {
        shieldAmount = currentAction.shieldAmount;
      } else if (currentAction.defenseBonus) {
        shieldAmount = currentAction.defenseBonus;
      } else if (upperCardActionName.includes('SACRED') || upperCardActionName.includes('ADVANCE') || upperCardActionName.includes('100')) {
        shieldAmount = 100;
      } else if (upperCardActionName.includes('FIRE') || upperCardActionName.includes('50')) {
        shieldAmount = 50;
      } else if (upperCardActionName.includes('D20')) {
        shieldAmount = 20;
      } else if (upperCardActionName.includes('D15')) {
        shieldAmount = 15;
      } else if (upperCardActionName.includes('D10')) {
        shieldAmount = 10;
      } else if (upperCardActionName.includes('D5')) {
        shieldAmount = 5;
      } else if (upperCardActionName.includes('25')) {
        shieldAmount = 25;
      }
      onApplyInstantEffect({
        type: 'shield',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: activePlayer.id, // Shield applies to self
        costET: currentAction.costET || 0,
        amount: shieldAmount,
        cardName: currentAction.name,
        actionCardId: currentAction.id,
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle Amplify
    if (currentAction.id === 'amplify_card') {
      onApplyInstantEffect({
        type: 'amplify',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: targetPlayer ? targetPlayer.id : activePlayer.id,
        costET: currentAction.costET || 0,
        amplifyChoice: amplifyChoice,
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle Vitality Cards (V10, V20, V30, V40)
    if (isVitalityCard) {
      const currentLevel = activePlayer.level || 1;
      const upperVitName = (currentAction.name || '').toUpperCase();
      let requiredLevel = currentAction.minLevel || 1;
      let nextSteps = [];

      if (upperVitName.includes('V20')) {
        requiredLevel = 2;
        nextSteps = ['Use VITALITY GAIN V10 to reach Level 2'];
      } else if (upperVitName.includes('V30')) {
        requiredLevel = 3;
        nextSteps = ['Use VITALITY GAIN V10 to reach Level 2', 'Use VITALITY GAIN V20 to reach Level 3'];
      } else if (upperVitName.includes('V40')) {
        requiredLevel = 4;
        nextSteps = ['Use VITALITY GAIN V10 to reach Level 2', 'Use VITALITY GAIN V20 to reach Level 3', 'Use VITALITY GAIN V30 to reach Level 4'];
      }

      if (currentLevel < requiredLevel) {
        setErrorMsg(`🔒 Note: ${currentAction.name} cannot be used until Level ${requiredLevel} (currently Level ${currentLevel}).`);
        if (onShowLevelRequirement) {
          onShowLevelRequirement(currentAction.name, currentLevel, requiredLevel, nextSteps);
        }
        return;
      }

      onApplyInstantEffect({
        type: 'vitality',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: activePlayer.id, // Apply to self
        costET: currentAction.costET || 0,
        cardId: currentAction.id,
        cardName: currentAction.name, // Pass card name so BattleArena knows V10/V20/V30/V40
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle KONTROL Card (Only available through digital purchase or QR Code system)
    if (currentAction.id === 'kontrol_card' || (currentAction.name || '').toUpperCase().includes('KONTROL')) {
      const isPurchasedOrScanned = Boolean(activePlayer.isUnlocked || activePlayer.purchased || (activePlayer.characterCardMoves?.length > 10));
      if (!isPurchasedOrScanned) {
        setErrorMsg('🔒 No Saigo Blitz and Kontrol is only available through digital purchase or through QR Code system!');
        return;
      }
      if (activePlayer.energyTokens < totalETCost) {
        setErrorMsg(`Need ${totalETCost} ET you have ${activePlayer.energyTokens} ET.`);
        return;
      }
      if (!targetPlayer) {
        setErrorMsg('Please pick a target opponent.');
        return;
      }
      // Call the KONTROL modal handler with target
      if (onOpenKontrol) {
        onOpenKontrol(activePlayer, targetPlayer, currentAction.instanceId);
        onClose();
      }
      return;
    }

    // Handle SOUL ALLIANCE Card
    if (currentAction.id === 'soul_alliance' || (currentAction.name || '').toUpperCase().includes('SOUL ALLIANCE')) {
      if (!targetPlayer) {
        setErrorMsg('Please pick a target to ally with.');
        return;
      }
      // FIX #4: Pass target player ID so modal knows who to send invite to
      if (onOpenSecretAllianceInvite) {
        onOpenSecretAllianceInvite(currentAction.instanceId, targetPlayer.id);
        onClose();
      }
      return;
    }

    // Handle ABANDON Card
    if (currentAction.id === 'abandon' || currentAction.name?.includes('ABANDON')) {
      onApplyInstantEffect({
        type: 'abandon',
        sourcePlayerId: activePlayer.id,
        targetPlayerId: activePlayer.alliedWith || activePlayer.id,
        costET: currentAction.costET || 0,
        cardName: currentAction.name,
        cardId: currentAction.id,
        playedInstanceId: currentAction.instanceId
      });
      return;
    }

    // Handle X-CHANGE FULL / X-CHANGE X1 Card
    const upperActionName = (currentAction.name || '').toUpperCase();
    if (currentAction.id === 'xchange_full' || upperActionName.includes('X-CHANGE') || upperActionName.includes('XCHANGE')) {
      if (!targetPlayer) {
        setErrorMsg('Please pick a target opponent to exchange cards with.');
        return;
      }
      if ((targetPlayer.actionCardsHand || []).length === 0) {
        setErrorMsg(`${targetPlayer.name} has no Action Cards to exchange.`);
        return;
      }
      const remainingAttackerCards = (activePlayer.actionCardsHand || []).filter(
        c => !(c?.instanceId && currentAction?.instanceId ? c.instanceId === currentAction.instanceId : c === currentAction)
      );
      if (remainingAttackerCards.length === 0) {
        setErrorMsg('You have no other Action Cards to exchange.');
        return;
      }
      if (onOpenXChange) {
        onOpenXChange(activePlayer, targetPlayer, currentAction);
        onClose();
      }
      return;
    }
  };

  const handlePhysicalPlacementConfirmed = () => {
    soundFX.playMenuSelect();
    if (placementData) {
      onInitiateCombat(placementData);
    }
  };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        backgroundColor: 'rgba(3, 7, 18, 0.88)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 999999,
        padding: '16px'
      }}
      onClick={onClose}
    >
      {/* Floating BACK button fixed to top-left of the screen overlay */}
      <button
        onClick={onClose}
        style={{
          position: 'absolute',
          top: '40px',
          left: '40px',
          background: 'linear-gradient(135deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.95) 100%)',
          border: '3px solid #ED1E24',
          borderRadius: '12px',
          padding: '16px 36px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          color: '#fff',
          cursor: 'pointer',
          zIndex: 10,
          boxShadow: '0 8px 28px rgba(0,0,0,0.9), 0 0 28px rgba(237, 30, 36, 0.6)',
          fontWeight: 'bold',
          fontFamily: 'Orbitron, sans-serif',
          fontSize: '1.2rem',
          letterSpacing: '3px',
          transition: 'all 0.2s ease'
        }}
      >
        <ArrowLeft size={28} />
        <span>BACK</span>
      </button>
      {/* Modal wrapper */}
      <div style={{ position: 'relative', width: '100%', maxWidth: '920px', display: 'flex', flexDirection: 'column' }}>

        {/* Main modal panel */}
        <div
          style={{
            background: 'linear-gradient(180deg, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.95) 100%)',
            border: '1.5px solid rgba(251, 200, 13, 0.5)',
            borderRadius: '16px',
            boxShadow: '0 20px 60px rgba(0,0,0,0.9), 0 0 35px rgba(251, 200, 13, 0.25)',
            width: '100%',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            color: '#ffffff'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '16px 20px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
              background: 'rgba(0, 0, 0, 0.3)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '50%', overflow: 'hidden', border: '1.5px solid var(--neon-gold)', background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img
                  src={getAssetUrl(char.image || 'characters/chynaman.png')}
                  alt={char.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', letterSpacing: '1px', color: 'var(--neon-gold)', fontWeight: 'bold' }}>
                  TACTICAL COMBAT PLAY
                </span>
                <h2 style={{ fontSize: '1.25rem', margin: '2px 0 0 0', fontFamily: 'Orbitron, sans-serif' }}>
                  {activePlayer.name} – PLAY ACTION CARD
                </h2>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {isPhysicalMode ? (
                <span
                  style={{
                    background: 'rgba(57, 255, 20, 0.14)',
                    border: '1.5px solid #39ff14',
                    color: '#86efac',
                    borderRadius: '10px',
                    padding: '6px 12px',
                    fontSize: '0.76rem',
                    fontWeight: '900',
                    letterSpacing: '0.5px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <QrCode size={14} /> PHYSICAL MODE
                </span>
              ) : (
                <button
                  onClick={() => {
                    soundFX?.playClick?.();
                    setActivePanel((prev) => (prev === 'scan' ? 'hand' : 'scan'));
                  }}
                  style={{
                    background: activePanel === 'scan'
                      ? 'rgba(0, 240, 255, 0.25)'
                      : 'linear-gradient(90deg, rgba(0, 240, 255, 0.28), rgba(251, 200, 13, 0.22))',
                    border: '1.5px solid #00f0ff',
                    color: '#fff',
                    borderRadius: '10px',
                    padding: '8px 14px',
                    fontSize: '0.8rem',
                    fontWeight: '900',
                    letterSpacing: '0.4px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 0 14px rgba(0, 240, 255, 0.35)'
                  }}
                  title="Switch between Digital Hand and inline physical card code / camera scan"
                >
                  <QrCode size={14} /> {activePanel === 'scan' ? 'BACK TO HAND' : 'SCAN / CODE'}
                </button>
              )}
              <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}><X size={24} /></button>
            </div>
          </div>

          {/* Body: Physical Placement OR Selection UI */}
          {awaitingPhysicalPlacement ? (
            <div style={{ padding: '60px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: '4rem', marginBottom: '20px', animation: 'pulse 1.5s infinite' }}>
                ⚔️
              </div>
              <h2 style={{ fontSize: '1.8rem', color: '#fff', margin: '0 0 16px', fontFamily: 'Orbitron, sans-serif' }}>
                PHYSICAL PLACEMENT REQUIRED
              </h2>
              <p style={{ fontSize: '1.1rem', color: 'rgba(255,255,255,0.8)', maxWidth: '420px', margin: '0 auto 40px', lineHeight: '1.5' }}>
                Place your physical Character Card in the center of the table, then confirm below. No Character Card scan or QR claim is required for this step.
              </p>
              <button
                onClick={handlePhysicalPlacementConfirmed}
                style={{
                  background: 'linear-gradient(90deg, #ED1E24, #ff9900)',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '16px 32px',
                  color: '#fff',
                  fontWeight: '900',
                  fontSize: '1.1rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  boxShadow: '0 0 20px rgba(237, 30, 36, 0.5)',
                  animation: 'pulse 2s infinite'
                }}
              >
                <Zap size={24} fill="#fff" /> CONFIRM PHYSICAL PLACEMENT
              </button>
              <button
                onClick={() => { setAwaitingPhysicalPlacement(false); setPlacementData(null); }}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(255,255,255,0.3)',
                  borderRadius: '8px',
                  padding: '10px 20px',
                  color: '#fff',
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  marginTop: '20px'
                }}
              >
                Cancel
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1.1fr 1fr',
                gap: '16px',
                padding: '16px 20px',
                overflowY: 'auto',
                flex: 1
              }}
            >
              {/* Left Column: Action Cards OR Inline Scan/Code */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--neon-gold)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>{isPhysicalMode ? '1. SCAN OR ENTER PHYSICAL ACTION CARD' : '1. CHOOSE ACTION CARD'}</span>
                  </div>
                  {!isPhysicalMode && (
                    <div style={{ display: 'inline-flex', gap: '4px', background: 'rgba(255,255,255,0.05)', padding: '3px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.12)' }}>
                      <button
                        type="button"
                        onClick={() => {
                          soundFX?.playClick?.();
                          setActivePanel('hand');
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '6px',
                          border: 'none',
                          background: activePanel === 'hand' ? 'rgba(251, 200, 13, 0.25)' : 'transparent',
                          color: activePanel === 'hand' ? '#FBC80D' : '#cbd5e1',
                          fontSize: '0.72rem',
                          fontWeight: '800',
                          cursor: 'pointer'
                        }}
                      >
                        DIGITAL HAND
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFX?.playClick?.();
                          setActivePanel('scan');
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '6px',
                          border: 'none',
                          background: activePanel === 'scan' ? 'rgba(0, 240, 255, 0.25)' : 'transparent',
                          color: activePanel === 'scan' ? '#00f0ff' : '#cbd5e1',
                          fontSize: '0.72rem',
                          fontWeight: '800',
                          cursor: 'pointer'
                        }}
                      >
                        SCAN / CODE
                      </button>
                    </div>
                  )}
                </div>

                {verifiedPhysicalCard && (
                  <div
                    onClick={() => handleActionClick(verifiedPhysicalCard, true)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: selectedInstanceId === verifiedPhysicalCard.instanceId ? '2px solid #39ff14' : '1px solid rgba(57, 255, 20, 0.45)',
                      background: 'rgba(57, 255, 20, 0.14)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.68rem', color: '#86efac', fontWeight: '900', letterSpacing: '0.6px' }}>
                        ✓ VERIFIED PHYSICAL CARD ({verifiedPhysicalCard.code})
                      </div>
                      <div style={{ fontSize: '0.92rem', color: '#fff', fontWeight: 'bold' }}>
                        {verifiedPhysicalCard.name}
                      </div>
                    </div>
                    <span style={{ fontSize: '0.74rem', color: '#FBC80D', fontWeight: 'bold' }}>
                      {verifiedPhysicalCard.costET || 0} ET
                    </span>
                  </div>
                )}

                {(isPhysicalMode || activePanel === 'scan') ? (
                  <div style={{
                    padding: '12px',
                    borderRadius: '12px',
                    border: '1px solid rgba(0, 240, 255, 0.35)',
                    background: 'rgba(6, 12, 28, 0.92)'
                  }}>
                    <CardVerifyPanel
                      active={isPhysicalMode || activePanel === 'scan'}
                      mode="action"
                      actionHand={isPhysicalMode ? [] : (activePlayer.actionCardsHand || [])}
                      allowNonHandStaging={true}
                      hideCancel={true}
                      compact={true}
                      onConfirmVerifiedCard={({ canonicalCard, matchedHandCard, isInHand }) => {
                        setErrorMsg(null);
                        if (!isPhysicalMode && isInHand && matchedHandCard) {
                          setVerifiedPhysicalCard(null);
                          handleActionClick(matchedHandCard);
                          return;
                        }
                        const runtimeDef = canonicalCard.cardId
                          ? ACTION_CARDS.find((c) => c.id === canonicalCard.cardId)
                          : null;
                        const playablePhysicalCard = {
                          ...(runtimeDef || {}),
                          instanceId: `phys_${canonicalCard.code}_${Date.now()}`,
                          id: runtimeDef?.id || canonicalCard.cardId || canonicalCard.code.toLowerCase().replace('-', '_'),
                          code: canonicalCard.code,
                          name: runtimeDef?.name || canonicalCard.canonicalName || canonicalCard.name,
                          type: runtimeDef?.type || canonicalCard.type || 'OTHER',
                          costET: runtimeDef?.costET ?? canonicalCard.costET ?? 0,
                          desc: runtimeDef?.desc || canonicalCard.desc || '',
                          element: runtimeDef?.element ?? canonicalCard.element ?? null,
                          isPhysicalVerified: true
                        };
                        setVerifiedPhysicalCard(playablePhysicalCard);
                        handleActionClick(playablePhysicalCard, true);
                      }}
                    />
                  </div>
                ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '12px',
                    maxHeight: '500px',
                    overflowY: 'auto',
                    overflowX: 'hidden',
                    paddingRight: '6px',
                    alignItems: 'stretch'
                  }}
                >
                  {(activePlayer.actionCardsHand || []).map(card => {
                    const isSelected = selectedInstanceId === card.instanceId;
                    const disabledForZombie = false; // Kontrol/Blitz are character abilities, not action cards
                    const isAttackCard = card.category === 'Attack' || card.type === 'ATTACK';
                    const isDefenseCard = card.category === 'Defense' || card.type === 'DEFENSE';
                    const isHealCard = card.category === 'Vitality' || card.type === 'VITALITY' || card.type === 'HEAL';
                    const accentColor = isSelected
                      ? '#FBC80D'
                      : isAttackCard
                        ? 'rgba(237, 30, 36, 0.55)'
                        : isDefenseCard
                          ? 'rgba(0, 240, 255, 0.5)'
                          : isHealCard
                            ? 'rgba(57, 255, 20, 0.5)'
                            : 'rgba(255, 255, 255, 0.2)';

                    return (
                      <div
                        key={card.instanceId}
                        onClick={() => !disabledForZombie && handleActionClick(card)}
                        style={{
                          background: isSelected
                            ? 'linear-gradient(180deg, rgba(251, 200, 13, 0.2) 0%, rgba(10, 14, 28, 0.96) 100%)'
                            : 'rgba(10, 14, 28, 0.92)',
                          border: `1.5px solid ${accentColor}`,
                          boxShadow: isSelected ? '0 0 18px rgba(251, 200, 13, 0.35)' : '0 4px 12px rgba(0, 0, 0, 0.45)',
                          borderRadius: '12px',
                          padding: '12px',
                          cursor: disabledForZombie ? 'not-allowed' : 'pointer',
                          opacity: disabledForZombie ? 0.4 : 1,
                          transition: 'border-color 0.18s ease, box-shadow 0.18s ease',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '8px',
                          minWidth: 0,
                          overflow: 'hidden'
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '1.25rem', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
                              {card.iconPath ? (
                                <img src={getAssetUrl(card.iconPath)} alt={card.name} style={{ width: '22px', height: '22px', objectFit: 'contain' }} />
                              ) : (
                                card.icon
                              )}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              {isAttackCard && (
                                <span style={{
                                  fontSize: '0.64rem',
                                  background: 'rgba(237, 30, 36, 0.2)',
                                  border: '1px solid #ED1E24',
                                  color: '#ff6b8f',
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                  fontWeight: 'bold'
                                }}>
                                  ⚔️ ATTACK
                                </span>
                              )}
                              {isDefenseCard && (
                                <span style={{
                                  fontSize: '0.64rem',
                                  background: 'rgba(0, 240, 255, 0.15)',
                                  border: '1px solid #00f0ff',
                                  color: '#00f0ff',
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                  fontWeight: 'bold'
                                }}>
                                  🛡️ DEFENSE
                                </span>
                              )}
                              {isHealCard && (
                                <span style={{
                                  fontSize: '0.64rem',
                                  background: 'rgba(57, 255, 20, 0.15)',
                                  border: '1px solid #39ff14',
                                  color: '#39ff14',
                                  padding: '1px 5px',
                                  borderRadius: '4px',
                                  fontWeight: 'bold'
                                }}>
                                  💚 HEAL
                                </span>
                              )}
                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  background: 'rgba(251, 200, 13, 0.15)',
                                  border: '1px solid #FBC80D',
                                  color: '#FBC80D',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  fontWeight: 'bold',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '2px'
                                }}
                              >
                                <Zap size={10} fill="#FBC80D" /> {card.costET} ET
                              </span>
                            </div>
                          </div>
                          <strong style={{ fontSize: '0.95rem', color: isSelected ? '#FBC80D' : '#ffffff', letterSpacing: '0.3px' }}>
                            {card.name}
                          </strong>
                          <p style={{
                            fontSize: '0.78rem',
                            color: '#cbd5e1',
                            margin: 0,
                            lineHeight: '1.4',
                            display: '-webkit-box',
                            WebkitLineClamp: 4,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                          }} title={card.desc}>
                            {card.desc}
                          </p>
                          {card.type === 'VITALITY' && (card.minLevel || 1) > (activePlayer.level || 1) && (
                            <div style={{
                              fontSize: '0.7rem',
                              fontWeight: 'bold',
                              color: '#FBC80D',
                              background: 'rgba(251, 200, 13, 0.12)',
                              border: '1px solid rgba(251, 200, 13, 0.45)',
                              borderRadius: '6px',
                              padding: '4px 7px'
                            }}>
                              🔒 Note: Can&apos;t use until Level {card.minLevel}
                            </div>
                          )}
                        </div>
                        {/* BUG 8 FIX: DISCARD button inside the card tile */}
                        {onDiscardCard && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              soundFX.playCard();
                              onDiscardCard(card);
                              onClose();
                            }}
                            style={{
                              marginTop: '4px',
                              background: 'rgba(237, 30, 36, 0.16)',
                              border: '1px solid rgba(237, 30, 36, 0.5)',
                              color: '#fca5a5',
                              borderRadius: '6px',
                              padding: '5px 8px',
                              fontSize: '0.74rem',
                              fontWeight: 'bold',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              width: '100%',
                              justifyContent: 'center'
                            }}
                            title="Discard this card and draw a new one (ends your turn)"
                          >
                            <Trash2 size={11} /> DISCARD
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                )}
              </div>

              {/* Right Column: Techniques & Target Selection */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

                {/* Amplify Choices */}
                {currentAction?.id === 'amplify_card' && (
                  <div style={{ background: 'rgba(255, 176, 46, 0.1)', border: '1px solid #ffb02e', borderRadius: '10px', padding: '12px' }}>
                    <div style={{ fontSize: '0.82rem', color: '#ffb02e', fontWeight: 'bold', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Sparkles size={14} /> CHOOSE AMPLIFY BONUS
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                      {[
                        { id: 'hp', label: '❤️ +20 HP', sub: 'Heal' },
                        { id: 'ap', label: '⚔️ +20 AP', sub: 'Attack' },
                        { id: 'dp', label: '🛡️ +10 DP', sub: 'Armor' }
                      ].map(amp => (
                        <button
                          key={amp.id}
                          onClick={() => setAmplifyChoice(amp.id)}
                          style={{
                            background: amplifyChoice === amp.id ? '#ffb02e' : 'rgba(255,255,255,0.06)',
                            color: amplifyChoice === amp.id ? '#000' : '#fff',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px',
                            cursor: 'pointer',
                            fontWeight: 'bold',
                            fontSize: '0.82rem',
                            textAlign: 'center'
                          }}
                        >
                          <div>{amp.label}</div>
                          <small style={{ fontSize: '0.68rem', opacity: 0.8 }}>{amp.sub}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Character Move Selection (For Attacks that pair with Character Techniques) */}
                {isAttackPlay && currentAction?.type !== 'VITALITY' && (
                  <div style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '10px', padding: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <div style={{ fontSize: '0.82rem', color: 'var(--neon-pink)', fontWeight: 'bold' }}>
                        2. PAIR PLAYER TECHNIQUE
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#FBC80D', fontWeight: 'bold' }}>
                        🎴 {(activePlayer.characterCardMoves || []).length} Moves Remaining
                      </div>
                    </div>

                    {((currentAction?.name || '').toUpperCase().includes('ATTACK X1') || (currentAction?.name || '').toUpperCase().includes('ATTACK X2') || currentAction?.id === 'atk_x1' || currentAction?.id === 'atk_x2') && (activePlayer.characterCardMoves || []).length === 0 ? (
                      <div style={{ padding: '12px', background: 'rgba(255, 68, 68, 0.15)', border: '1px solid #FF4444', borderRadius: '8px', color: '#ff6b81', fontSize: '0.8rem', textAlign: 'center' }}>
                        <div style={{ marginBottom: '6px', fontWeight: 'bold' }}>
                          ⚠️ All 10 Character Move Cards used!
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#cbd5e1', marginBottom: '8px', lineHeight: '1.4' }}>
                          Attack X1 and Attack X2 require Character Move Cards. Players must purchase more through the website or the TCG Card game.
                          You have the option to purchase only digital or physical cards (Physical cards allow the player to receive a physical card and the digital card through our QR Code system).
                        </div>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                          {onRequestScanQR && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onRequestScanQR();
                              }}
                              style={{
                                background: 'linear-gradient(90deg, #FBC80D, #ff9900)',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '6px 14px',
                                color: '#000',
                                fontWeight: 'bold',
                                fontSize: '0.78rem',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                boxShadow: '0 0 10px rgba(251, 200, 13, 0.4)'
                              }}
                            >
                              <QrCode size={14} /> SCAN PHYSICAL CARD (QR CODE)
                            </button>
                          )}
                          {onRequestOpenStore && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onRequestOpenStore();
                              }}
                              style={{
                                background: 'linear-gradient(90deg, #00f0ff, #0077ff)',
                                border: 'none',
                                borderRadius: '6px',
                                padding: '6px 14px',
                                color: '#000',
                                fontWeight: 'bold',
                                fontSize: '0.78rem',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                boxShadow: '0 0 10px rgba(0, 240, 255, 0.4)'
                              }}
                            >
                              <ShoppingBag size={14} /> PURCHASE DIGITAL / PHYSICAL CARDS
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
                        {availableMoves.map(move => {
                          const isMoveSelected = (selectedMoveId || availableMoves[0]?.id) === move.id;
                          const isMult = move.type === 'dice_mult';

                          return (
                            <div
                              key={move.id}
                              onClick={() => {
                                soundFX.playCard();
                                setSelectedMoveId(move.id);
                                if (move.isWild) {
                                  setSelectedWildOption(null);
                                }
                              }}
                              style={{
                                background: isMoveSelected ? 'rgba(237, 30, 36, 0.18)' : 'rgba(255, 255, 255, 0.03)',
                                border: isMoveSelected ? '1.5px solid #ED1E24' : '1px solid rgba(255, 255, 255, 0.08)',
                                borderRadius: '8px',
                                padding: '10px 12px',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <strong style={{ fontSize: '0.9rem', color: '#fff' }}>{move.name}</strong>
                                    {move.rarity && (
                                      <span style={{
                                        fontSize: '0.65rem',
                                        padding: '1px 6px',
                                        borderRadius: '4px',
                                        fontWeight: 'bold',
                                        background: move.rarity === 'Super Rare' ? 'rgba(251, 200, 13, 0.2)' : move.rarity === 'Rare' ? 'rgba(168, 85, 247, 0.2)' : move.rarity === 'Semi Common' ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255, 255, 255, 0.1)',
                                        color: move.rarity === 'Super Rare' ? '#FBC80D' : move.rarity === 'Rare' ? '#c084fc' : move.rarity === 'Semi Common' ? '#38bdf8' : '#cbd5e1',
                                        border: `1px solid ${move.rarity === 'Super Rare' ? 'rgba(251, 200, 13, 0.4)' : 'rgba(255,255,255,0.15)'}`
                                      }}>
                                        {move.rarity}
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.7)', marginTop: '2px' }}>
                                    {move.desc || `${move.baseAP || 25} AP technique`}
                                  </div>
                                </div>
                                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                  <span style={{ fontSize: '0.82rem', color: '#ED1E24', fontWeight: 'bold' }}>
                                    {isMult ? `🎲 × ${move.multiplier} AP` : move.isWild ? 'WILD' : `${move.baseAP} AP`}
                                  </span>
                                  <div style={{ fontSize: '0.7rem', color: '#FBC80D' }}>Cost: {move.costET || 0} ET</div>
                                </div>
                              </div>

                              {/* Wild Card: Allows players to choose only one Character Move from the list */}
                              {move.isWild && isMoveSelected && (
                                <div style={{ marginTop: '4px', padding: '8px', background: 'rgba(251, 200, 13, 0.08)', borderRadius: '6px', border: '1px solid rgba(251, 200, 13, 0.3)' }} onClick={e => e.stopPropagation()}>
                                  <div style={{ fontSize: '0.7rem', color: '#FBC80D', fontWeight: 'bold', marginBottom: '6px' }}>
                                    🃏 WILD CARD — CHOOSE 1 TECHNIQUE:
                                  </div>
                                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                    {(move.wildOptions || []).map(optName => {
                                      const isOptSelected = selectedWildOption === optName;
                                      return (
                                        <button
                                          key={optName}
                                          type="button"
                                          onClick={() => {
                                            soundFX.playCard();
                                            setSelectedWildOption(optName);
                                          }}
                                          style={{
                                            padding: '4px 8px',
                                            borderRadius: '6px',
                                            fontSize: '0.72rem',
                                            fontWeight: 'bold',
                                            border: isOptSelected ? '1.5px solid #FBC80D' : '1px solid rgba(255,255,255,0.2)',
                                            background: isOptSelected ? 'rgba(251, 200, 13, 0.25)' : 'rgba(0,0,0,0.5)',
                                            color: isOptSelected ? '#FBC80D' : '#fff',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          {isOptSelected ? '✓ ' : ''}{optName}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Target Selection */}
                {selectableTargets.length > 0 && currentAction?.type !== 'VITALITY' && !(currentAction?.type === 'DEFENSE' || (currentAction?.name || '').includes('SHIELD') || (currentAction?.name || '').includes('DEFENCE')) && (
                  <div style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '10px', padding: '12px' }}>
                    <div style={{ fontSize: '0.82rem', color: 'var(--neon-gold)', fontWeight: 'bold', marginBottom: '8px' }}>
                      3. SELECT TARGET {currentAction?.type === 'HEAL' || currentAction?.name?.includes('ANTIDOTE') ? 'PLAYER' : 'OPPONENT'}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '8px' }}>
                      {selectableTargets.map(target => {
                        const tChar = target.isZombie ? ZOMBIE_PROFILE : (CHARACTERS[target.characterId] || CHARACTERS.chynaman);
                        const isTargetSelected = targetPlayerId === target.id;

                        return (
                          <div
                            key={target.id}
                            onClick={() => {
                              soundFX.playCard();
                              setTargetPlayerId(target.id);
                            }}
                            style={{
                              background: isTargetSelected ? 'rgba(251, 200, 13, 0.18)' : 'rgba(255, 255, 255, 0.03)',
                              border: isTargetSelected ? '1.5px solid #FBC80D' : '1px solid rgba(255, 255, 255, 0.08)',
                              borderRadius: '8px',
                              padding: '8px 10px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px'
                            }}
                          >
                            <div style={{ width: '32px', height: '32px', borderRadius: '50%', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.5)' }}>
                              <img
                                src={getAssetUrl(tChar.image || 'characters/chynaman.png')}
                                alt={target.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            </div>
                            <div>
                              <strong style={{ fontSize: '0.82rem', color: '#fff', display: 'block' }}>{target.name}</strong>
                              <span style={{ fontSize: '0.72rem', color: 'var(--neon-gold)' }}>{target.hp} HP</span>
                              {isPoisonAction && ['chynaman', 'chyna', 'kiko', 'poochi', 'kat', 'katsumi', 'bee'].some(k => (target.characterId || target.name || '').toLowerCase().includes(k)) && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.68rem', color: '#ff4444', fontWeight: 'bold' }}>
                                  <ElementIcon element="Poison" size={13} /> -10 HP Weakness
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Special Character Abilities: Kontrol & Saigo No Blitz */}
                {!isZombie && (onOpenKontrol || onOpenBlitz) && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {onOpenKontrol && (
                      <button
                        type="button"
                        onClick={() => {
                          if ((activePlayer.kontrolUsesLeft ?? 2) <= 0) {
                            setErrorMsg('Kontrol limit reached (Max 2/match).');
                            return;
                          }
                          if ((activePlayer.kontrolCooldown || 0) > 0) {
                            setErrorMsg(`Kontrol on cooldown (${activePlayer.kontrolCooldown} turn(s) remaining).`);
                            return;
                          }
                          if ((activePlayer.energyTokens || 0) < 3) {
                            setErrorMsg(`Kontrol requires 3 ET (you have ${activePlayer.energyTokens || 0} ET).`);
                            return;
                          }
                          onOpenKontrol(activePlayer, targetPlayer?.id || null, null);
                          onClose();
                        }}
                        style={{
                          flex: 1,
                          minWidth: '140px',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          background: 'rgba(168, 85, 247, 0.16)',
                          border: '1px solid rgba(168, 85, 247, 0.5)',
                          color: '#e9d5ff',
                          fontSize: '0.78rem',
                          fontWeight: 'bold',
                          cursor: 'pointer'
                        }}
                      >
                        🧠 KONTROL (3 ET){(activePlayer.kontrolCooldown || 0) > 0 ? ` • CD ${activePlayer.kontrolCooldown}T` : ''}
                      </button>
                    )}
                    {onOpenBlitz && (
                      <button
                        type="button"
                        onClick={() => {
                          if ((activePlayer.blitzUsesLeft ?? 2) <= 0) {
                            setErrorMsg('Saigo No Blitz limit reached (Max 2/match).');
                            return;
                          }
                          if ((activePlayer.hp || 0) >= 50) {
                            setErrorMsg('Saigo No Blitz requires HP < 50.');
                            return;
                          }
                          if ((activePlayer.energyTokens || 0) < 5) {
                            setErrorMsg(`Saigo No Blitz requires 5 ET (you have ${activePlayer.energyTokens || 0} ET).`);
                            return;
                          }
                          onOpenBlitz(activePlayer, null);
                          onClose();
                        }}
                        style={{
                          flex: 1,
                          minWidth: '140px',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          background: 'rgba(239, 68, 68, 0.16)',
                          border: '1px solid rgba(239, 68, 68, 0.5)',
                          color: '#fecaca',
                          fontSize: '0.78rem',
                          fontWeight: 'bold',
                          cursor: 'pointer'
                        }}
                      >
                        ⚡ SAIGO NO BLITZ (5 ET)
                      </button>
                    )}
                  </div>
                )}

                {/* Error message */}
                {errorMsg && (
                  <div style={{ color: '#ED1E24', background: 'rgba(237, 30, 36, 0.1)', border: '1px solid #ED1E24', padding: '8px 12px', borderRadius: '8px', fontSize: '0.85rem', textAlign: 'center', fontWeight: 'bold' }}>
                    ⚠️ {errorMsg}
                  </div>
                )}

                {/* Action Cost & Execute CTA */}
                <div
                  style={{
                    marginTop: 'auto',
                    background: 'rgba(0, 0, 0, 0.4)',
                    border: '1px solid rgba(251, 200, 13, 0.3)',
                    borderRadius: '10px',
                    padding: '12px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Zap size={20} fill="#FBC80D" color="#FBC80D" />
                    <div>
                      <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.6)' }}>TOTAL ENERGY COST</div>
                      <strong style={{ fontSize: '1.1rem', color: '#FBC80D' }}>
                        {totalETCost} ET <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', fontWeight: 'normal' }}>({activePlayer.energyTokens} Available)</span>
                      </strong>
                    </div>
                  </div>

                  {(() => {
                    const noCardSelected = !currentAction;
                    const hasDefeatedExile = (allPlayers || []).some(p => p.id !== activePlayer?.id && (p.isDefeated || (p.hp || 0) <= 0));
                    const isReviveBlocked = (currentAction?.name || '').toUpperCase().includes('REVIVE') && (activePlayer?.hp || 0) > 0 && !activePlayer?.isDefeated && !hasDefeatedExile;
                    const isAttackAction = (currentAction?.name || '').toUpperCase().includes('ATTACK X1') || (currentAction?.name || '').toUpperCase().includes('ATTACK X2') || currentAction?.id === 'atk_x1' || currentAction?.id === 'atk_x2';
                    const hasCharMoves = (activePlayer.characterCardMoves || []).length > 0;
                    const isAttackActionBlocked = isAttackAction && !hasCharMoves;
                    const isActionBlocked = noCardSelected || isReviveBlocked || isAttackActionBlocked;

                    return (
                      <button
                        onClick={handleConfirmAction}
                        disabled={isActionBlocked}
                        style={{
                          background: isActionBlocked
                            ? 'rgba(255, 255, 255, 0.1)'
                            : 'linear-gradient(90deg, #FBC80D 0%, #FFD700 100%)',
                          color: isActionBlocked ? '#ff7777' : '#000',
                          border: isActionBlocked ? '2px solid rgba(255, 119, 119, 0.5)' : '2px solid #FBC80D',
                          borderRadius: '8px',
                          padding: '12px 24px',
                          fontWeight: 'bold',
                          fontSize: '0.95rem',
                          cursor: isActionBlocked ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          boxShadow: isActionBlocked ? 'none' : '0 0 20px rgba(251, 200, 13, 0.6)'
                        }}
                      >
                        {noCardSelected ? (
                          <span>SCAN OR SELECT A CARD FIRST</span>
                        ) : isReviveBlocked ? (
                          <span>🔒 REVIVE ONLY AT 0 HP</span>
                        ) : isAttackActionBlocked ? (
                          <span>🔒 NO CHARACTER MOVES</span>
                        ) : (
                          <>
                            <Play size={16} fill="#000" color="#000" />
                            <span style={{ color: '#000', fontWeight: '900' }}>CONFIRM &amp; GO</span>
                          </>
                        )}
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
