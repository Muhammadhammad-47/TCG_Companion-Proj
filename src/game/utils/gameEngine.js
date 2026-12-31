// TCG Card Game — Official Game Logic & State Management Engine
import { CHARACTERS, ZOMBIE_PROFILE, CHARACTER_LEVEL_MATRIX, getCharacterLevelData } from '../data/characters.js';
import { GAME_LIMITS, ACTION_CARDS } from '../data/cards.js';
import { KONTROLA_CHARACTERS, generateGiftedCharacterMoves, generatePurchasedCharacterMoves } from '../kontrola/KontrolaEngine.js';

export function drawRandomCards(count) {
  const eligibleCards = ACTION_CARDS.filter(
    c => c && c.id !== 'kontrol_card' && !(c.name || '').toUpperCase().includes('KONTROL')
  );
  const pool = eligibleCards.length > 0 ? eligibleCards : ACTION_CARDS;
  const drawn = [];
  for (let i = 0; i < count; i++) {
    // Generate a unique ID for each card instance so React keys don't clash
    const baseCard = pool[Math.floor(Math.random() * pool.length)];
    drawn.push({ ...baseCard, instanceId: `card_${Date.now()}_${Math.random().toString(36).substr(2, 9)}` });
  }
  return drawn;
}

export function createInitialGameState(playerConfigs) {
  const players = playerConfigs.map((cfg, idx) => {
    const characterId = cfg.characterId || 'chynaman';
    const charData = KONTROLA_CHARACTERS[characterId];
    const lvl1Data = getCharacterLevelData(characterId, 1);
    const characterHP = lvl1Data.hp;
    
    return {
      id: (cfg.isCautionMode || cfg.isRemote) && cfg.id ? cfg.id : `player_${idx + 1}`,
      name: cfg.name || `Player ${idx + 1}`,
      isCautionMode: Boolean(cfg.isCautionMode),
      isRemote: Boolean(cfg.isRemote),
      isCaptain: Boolean(cfg.isCaptain),
      characterId: characterId,
      customAvatar: cfg.customAvatar || null,
      level: 1, // Character level starts at 1
      reserveHp: lvl1Data.reserveHp,
      maxReserveHp: lvl1Data.reserveHp,
      reserveUnlocked: lvl1Data.reserveUnlocked,
      reserveThreshold: lvl1Data.threshold,
      reserveActivations: 0,
      characterCardMoves: cfg.isUnlocked ? generatePurchasedCharacterMoves(characterId, 15) : generateGiftedCharacterMoves(characterId, 10),
      hp: cfg.startingHP || characterHP,
      maxHp: Math.max(characterHP, cfg.startingHP || characterHP),
      preZombieHP: cfg.startingHP || characterHP,
      energyTokens: cfg.startingET || GAME_LIMITS.STARTING_ET,
      crystals: cfg.startingCrystals || (playerConfigs.length === 2 ? 2 : 1),
      poisonCards: 0,
      poisonCount: 0,
      burnCount: 0,
      dicePenalty: 0,
      sleepTurns: 0,
      isZombie: false,
      isDefeated: false,
      retreatedThisTurn: false,
      shield: 0,
      maxShield: 0,
      buffAP: 0,
      buffDP: 0,
      isStunned: false,
      kontrolUsesLeft: 2,
      blitzUsesLeft: 2,
      kontrolCooldown: 0,
      blitzCooldown: 0,
      vampireStealStack: 0,
      vampireStealTurnsLeft: 0,
      retreatSpeed: charData?.retreatSpeed || 1,
      claimedTurnET: false,
      turnActionCompleted: false,
      actionCardsHand: (Array.isArray(cfg.actionCardsHand) && cfg.actionCardsHand.length > 0) ? cfg.actionCardsHand : drawRandomCards(10),
      burnExtinguishRoll: false, // Flag for per-turn burn extinguish check
      flyerNoWeakness: false, // Flag for ANIME EXPRESS TV (FLYER card) - no weakness for one turn
      stats: {
        damageDealt: 0,
        damageTaken: 0,
        cardsPlayed: 0,
        zombiesInfected: 0,
        diceRolls: 0
      }
    };
  });

  return {
    matchId: 'match_' + Date.now(),
    players,
    activePlayerIndex: 0,
    turnNumber: 1,
    roundNumber: 1,
    direction: 'clockwise', // 'clockwise' | 'counter-clockwise'
    phase: 'action', // 'action' | 'combat' | 'zombie_alert' | 'game_over'
    winner: null,
    history: [],
    lastActionLog: null,
    zombieTransformationAlert: null // { player: string, poisonCount: number }
  };
}

/**
 * Check and transition a player into or out of Zombie Mode based on poison card count
 * GDD Rules:
 * - 5+ Poison cards: Triggers Zombie Mode (HP becomes 40, gains Venom Strike, disabled normal cards)
 * - <5 Poison cards: Cures Zombie Mode and restores HP to preZombieHP
 * - If Zombie drops to 0 HP: Revives at 10 HP (5 poison), 20 HP (6-7 poison), or 40 HP (8+ poison)
 */
export function checkZombieStatus(player) {
  const p = { ...player };

  // Zombie Transformation (5+ Poison cards)
  if (!p.isZombie && p.poisonCards >= GAME_LIMITS.ZOMBIE_POISON_TRIGGER) {
    p.isZombie = true;
    p.isDefeated = false; // Reaching 5 Poison cards transforms into Zombie instead of defeat
    p.preZombieHP = Math.max(1, p.hp); // Save HP before turning
    p.hp = ZOMBIE_PROFILE.baseHP; // 40 HP
    p.preZombieWeakness = p.weakness; // Save original weakness
    p.weakness = { type: 'Lightning and Fire', bonusAP: 10 }; // Zombie weakness
  }

  // Zombie Cure (<5 Poison cards)
  if (p.isZombie && p.poisonCards < GAME_LIMITS.ZOMBIE_POISON_TRIGGER) {
    p.isZombie = false;
    p.hp = Math.min(p.maxHp || p.maxHP || 100, Math.max(10, p.preZombieHP)); // Revert to pre-zombie HP, use character's true max
    if (p.preZombieWeakness) {
      p.weakness = p.preZombieWeakness;
    }
  }

  // Zombie Revival Rule: If Zombie HP is depleted to 0, they immediately revive
  if (p.isZombie && p.hp <= 0 && !p.isDefeated) {
    if (p.poisonCards >= 8) {
      p.hp = 40;
    } else if (p.poisonCards >= 6) {
      p.hp = 20;
    } else {
      p.hp = 10; // Exactly 5 poison cards
    }
  }

  // Regular player defeat check (non-zombie at 0 HP)
  if (!p.isZombie && p.hp <= 0) {
    p.hp = 0;
    p.isDefeated = true;
  }

  return p;
}

/**
 * Resolve Dice Combat between Attacker and Defender strictly following GDD
 * 
 * Rules:
 * 1. Attacker rolls 2 Red dice (or 1 Die for multiplier moves like Fire of Fury)
 * 2. Defender rolls 2 Gold dice
 * 3. Base AP calculation:
 *    - Flat move: baseAP
 *    - Dice multiplier move: attackerDice[0] * multiplier
 * 4. Weakness check:
 *    - If move element matches defender weakness, adds +10 to +15 bonus AP
 * 5. 6+ Defense check:
 *    - If Defender rolls Gold dice sum >= 6, innate DP (-10 or -15 AP) reduces incoming damage
 *    - If Defender rolls < 6, DP does not trigger (0 reduction)
 * 6. Shield Absorption:
 *    - Absorbs incoming damage first before HP takes a hit
 * 7. Elemental Zombie Cleanse:
 *    - If defender is a Zombie and hit by Fire or Lightning, 1 Poison card is removed!
 * 8. +DEFENCE Card System:
 *    - If defender uses +DEFENCE card during clash:
 *      - Priority 1: If defender WINS clash, apply defenseBonus to reduce attacker damage
 *      - Priority 2: If defender LOSES clash BUT rolls 6+, apply character's defaultDP
 *      - If neither: card has no effect that round
 * 9. BACK STAB Bypass:
 *    - BACK STAB bypasses shield and basic defense, deals fixed 25 AP
 *    - Only works in 3+ player matches
 */
export function resolveDiceCombat({
  attacker,
  defender,
  actionCard = null,
  characterMove = null,
  attackerRoll = [3, 4], // 2 Red dice (or 1 Die for multiplier)
  clashWon = true, // Passed from Phase 1
  clashDefSum = 6, // Defender's sum from Phase 1 (for 6+ check)
  amplifyBonus = 0,
  isSingleDieMultiplier = false,
  playerCount = 2, // For BACK STAB and SOUL ALLIANCE gating
  defenseCard = null, // +DEFENCE card used by defender
  isBackStab = false // Whether this attack is BACK STAB
}) {
  const atkChar = attacker.isZombie ? ZOMBIE_PROFILE : (CHARACTERS[attacker.characterId] || CHARACTERS.chynaman);
  const defChar = defender.isZombie ? ZOMBIE_PROFILE : (CHARACTERS[defender.characterId] || CHARACTERS.chynaman);

  // BACK STAB Gate: Only works in 3+ player matches
  if (isBackStab && playerCount <= 2) {
    return {
      rawAP: 0,
      weaknessTriggered: false,
      weaknessBonus: 0,
      defenseActivated: false,
      innateDP: 0,
      damageDealt: 0,
      absorbedByShield: 0,
      zombiePoisonCured: false,
      appliesPoison: false,
      poisonStacks: 0,
      appliesStun: false,
      burnStacks: 0,
      revealCards: false,
      isMiss: true,
      isBackStabBlocked: true // Flag for blocked BACK STAB
    };
  }

  // 0. Clash Check
  if (!clashWon) {
    return {
      rawAP: 0,
      weaknessTriggered: false,
      weaknessBonus: 0,
      defenseActivated: false,
      innateDP: 0,
      damageDealt: 0,
      absorbedByShield: 0,
      zombiePoisonCured: false,
      appliesPoison: false,
      poisonStacks: 0,
      appliesStun: false,
      burnStacks: 0,
      revealCards: false,
      isMiss: true
    };
  }

  const isAttackerZombie = Boolean(attacker.isZombie || (attacker.poisonCards >= 5) || (attacker.poisonCount >= 5));
  const isDefenderZombie = Boolean(defender.isZombie || (defender.poisonCards >= 5) || (defender.poisonCount >= 5));

  // 0.5. Zombie vs Zombie (No Effect)
  if (isAttackerZombie && isDefenderZombie) {
    return {
      rawAP: 0,
      weaknessTriggered: false,
      weaknessBonus: 0,
      defenseActivated: false,
      innateDP: 0,
      damageDealt: 0,
      absorbedByShield: 0,
      zombiePoisonCured: false,
      appliesPoison: false,
      poisonStacks: 0,
      appliesStun: false,
      burnStacks: 0,
      revealCards: false,
      isMiss: false // It's not a miss, it just has no effect
    };
  }

  // 1. Calculate Base AP
  let rawAP = 0;
  let multiplierRoll = attackerRoll[0];

  if (isAttackerZombie) {
    // Official Zombie Mode rule: Mindless zombies can only use Venom Strike (15 AP base)
    rawAP = 15;
  } else if (characterMove) {
    const isDiceMult = characterMove.type === 'dice_mult' || characterMove.dice > 0 || (characterMove.name || '').toUpperCase().includes(' PER ') || Boolean(characterMove.multiplier);
    if (isDiceMult) {
      // Base multiplier from character move (e.g., "Fire of Fury" = 5)
      let charMultiplier = characterMove.multiplier || characterMove.ap || characterMove.baseAP || 5;
      
      // ATTACK X2 doubles the multiplier (ATTACK X1 = ×10 AP, ATTACK X2 = ×20 AP)
      // Check if actionCard is ATTACK X2 to apply the doubling bonus
      const isAttackX2Card = (actionCard?.name || '').toUpperCase().includes('ATTACK X2') || actionCard?.id === 'atk_x2';
      if (isAttackX2Card) {
        charMultiplier = charMultiplier * 2;
      }
      
      const mRoll = (multiplierRoll && multiplierRoll > 0) ? multiplierRoll : (attackerRoll?.[0] || 1);
      rawAP = mRoll * charMultiplier;
    } else {
      rawAP = characterMove.baseAP || characterMove.ap || 25;
    }
  } else if (actionCard) {
    if (actionCard.id === 'lightning_x2' || actionCard.name === 'LIGHTNING X2' || actionCard.id === 'fire_flame_x2' || actionCard.name === 'FIRE FLAME X2' || actionCard.id === 'poison_x2' || actionCard.name === 'POISON X2') rawAP = 20;
    else if (actionCard.id === 'lightning_x1' || actionCard.name === 'LIGHTNING X1' || actionCard.id === 'fire_flame_x1' || actionCard.name === 'FIRE FLAME X1' || actionCard.id === 'poison_x1' || actionCard.name === 'POISON X1') rawAP = 10;
    else if (actionCard.id === 'atk_x2') rawAP = 40;
    else if (actionCard.id === 'atk_x1') rawAP = 25;
    else rawAP = 20;
  } else if (isBackStab || actionCard?.id === 'backstab' || actionCard?.name === 'BACK STAB') {
    rawAP = 35;
  } else {
    rawAP = 25;
  }

  // Alliance Breach Check (Nov 21 Spec: Attacking ally without BACK STAB or ABANDON inflicts -40 HP penalty)
  const isAllied = (attacker.allianceId && attacker.allianceId === defender.id) ||
                   (attacker.relationshipPartnerId && attacker.relationshipPartnerId === defender.id);
  let alliancePenaltyDmg = 0;
  let allianceBroken = false;
  if (isAllied) {
    const isBackStabAtk = Boolean(isBackStab || actionCard?.id === 'backstab' || (actionCard?.name || '').includes('BACK STAB'));
    allianceBroken = true;
    if (!isBackStabAtk) {
      alliancePenaltyDmg = 40;
    }
  }

  rawAP += amplifyBonus + (attacker.buffAP || 0);

  // 2. Check Elemental Weakness
  let weaknessTriggered = false;
  let weaknessBonus = 0;
  const moveElement = isAttackerZombie ? 'Poison' : (characterMove?.element || (
    actionCard?.id?.includes('lightning') || actionCard?.name?.includes('LIGHTNING') ? 'Lightning' :
    actionCard?.id?.includes('fire') || actionCard?.name?.includes('FIRE FLAME') ? 'Fire' :
    (actionCard?.id === 'poison_x1' || actionCard?.id === 'poison_x2' || actionCard?.name?.includes('POISON') ? 'Poison' : 'Physical')
  ));

  // Check if defender has FLYER card immunity (ANIME EXPRESS TV)
  const hasflyerImmunity = defender?.flyerNoWeakness || false;

  const defCharKey = (defender.characterId || defender.id || defender.name || '').toLowerCase();
  const rawWeakness = typeof defChar.weakness === 'string'
    ? defChar.weakness
    : (defChar.weakness?.type || (typeof defender.weakness === 'string' ? defender.weakness : (defender.weakness?.type || '')));
  const defWeakness = String(rawWeakness || '').toLowerCase();
  const hasPoisonWeakness = defWeakness.includes('poison') || ['chynaman', 'chyna', 'kiko', 'pooch', 'poochi', 'kat', 'katsumi', 'bee'].some(k => defCharKey.includes(k));
  const hasFireWeakness = defWeakness.includes('fire') || ['shroomy', 'queeny'].some(k => defCharKey.includes(k));
  const hasMagicWeakness = defWeakness.includes('magic') || ['chynaman', 'chyna', 'bee', 'pooch', 'poochi', 'queeny'].some(k => defCharKey.includes(k));
  const isPoppersPerPop = (characterMove?.name || '').toUpperCase().includes('POPPERS') || (moveElement && (moveElement.toLowerCase().includes('magic') && moveElement.toLowerCase().includes('poison')));

  if (!hasflyerImmunity) {
    if (isPoppersPerPop && (hasPoisonWeakness || hasMagicWeakness)) {
      // Official Rule: Shroomy "Poppers per pop" is Magic and Poison; triggers -10 HP initial weakness on targets with Poison or Magic weakness.
      // Quick Note: They will only be hit with one initial damage of -10 HP.
      weaknessTriggered = true;
      weaknessBonus = 10;
      rawAP = 0; // Exactly -10 HP initial hit
    } else if (isDefenderZombie && (moveElement === 'Fire' || moveElement === 'Lightning')) {
      // Official Rule: Lightning and Fire weakness when character becomes a Zombie (-10 HP on first initial attack)
      weaknessTriggered = true;
      weaknessBonus = 10;
    } else if ((isAttackerZombie || moveElement === 'Poison') && hasPoisonWeakness && !isDefenderZombie) {
      weaknessTriggered = true;
      weaknessBonus = 10;
    } else if (moveElement === 'Fire' && hasFireWeakness) {
      weaknessTriggered = true;
      weaknessBonus = 10;
    } else if (defChar.weakness && moveElement) {
      const wType = typeof defChar.weakness === 'string' ? defChar.weakness.toLowerCase() : (defChar.weakness?.type || '').toLowerCase();
      const mElem = String(moveElement).toLowerCase();

      if (wType.includes(mElem) || (mElem === 'fire' && wType.includes('fire')) || (mElem === 'lightning' && wType.includes('lightning')) || (mElem === 'poison' && wType.includes('poison'))) {
        weaknessTriggered = true;
        weaknessBonus = defChar.weakness?.bonusAP || 10;
      }
    }
  } else if (hasflyerImmunity && defChar.weakness && moveElement) {
    // Log that weakness was blocked by FLYER card
    const wType = typeof defChar.weakness === 'string' ? defChar.weakness.toLowerCase() : (defChar.weakness?.type || '').toLowerCase();
    const mElem = String(moveElement).toLowerCase();
    if (wType.includes(mElem) || (mElem === 'fire' && wType.includes('fire')) || (mElem === 'lightning' && wType.includes('lightning')) || (mElem === 'poison' && wType.includes('poison'))) {
      // Would be weakness, but FLYER immunity blocks it
    }
  }

  const totalOffensiveAP = Math.max(0, rawAP + weaknessBonus);

  // 3. Defender Total of 6 Defense Rule (2 Gold Dice sum === 6 from Clash)
  // Per official GDD: "Individual Defense w/o Defense Card 10 HP less on the AP. This is only activated when the player rolls a total of six from two dices, even if the player loses the battle"
  // Per AI Breakdowns: "+DEFENCE D5/D10/D15/D20: Win or Lose +5/+10/+15/+20 to DP"
  let defenseActivated = !defenseCard && clashDefSum === 6;
  const isPoisonAttackCard = (moveElement && moveElement.toLowerCase().includes('poison')) || (actionCard?.name || '').includes('POISON') || (actionCard?.id || '').includes('poison') || isAttackerZombie || isPoppersPerPop;
  let innateDP = (defenseActivated && !isPoisonAttackCard) ? (defChar.defaultDP || 0) + (defender.buffDP || 0) : 0;
  // +DEFENCE D5/D10/D15/D20 applies Win or Lose (independent of innate roll-6 DP)
  let defenseCardBonus = defenseCard ? (defenseCard.defenseBonus || 0) : 0;

  // 4. BACK STAB bypasses shield and defense; successful attacks deal damage
  let netDamageBeforeShield = totalOffensiveAP - innateDP - defenseCardBonus;
  
  const isStandaloneElemental = Boolean(
    !characterMove && actionCard && (
      (actionCard.name || '').toUpperCase().includes('FIRE FLAME') ||
      (actionCard.id || '').toLowerCase().includes('fire_flame') ||
      (actionCard.name || '').toUpperCase().includes('LIGHTNING') ||
      (actionCard.id || '').toLowerCase().includes('lightning')
    )
  );

  if (isBackStab) {
    // BACK STAB: Fixed 25 AP, bypasses all defenses
    netDamageBeforeShield = 25;
  } else if (isStandaloneElemental && clashWon && !defenseCard) {
    // Standalone Fire Flame X1/X2 (-10/-20 HP) & Lightning X1/X2 (-10/-20 HP) deal their exact card damage (+ weakness/amplify)
    netDamageBeforeShield = totalOffensiveAP;
  } else if (clashWon && totalOffensiveAP > 0 && !defenseCard) {
    // A successful attack (winning the clash) without a defender defense card must always inflict negative damage:
    // Innate DP cannot reduce a successful clash win to 0 damage
    const isDiceMult = characterMove?.type === 'dice_mult' || characterMove?.dice > 0 || (characterMove?.name || '').toUpperCase().includes(' PER ') || Boolean(characterMove?.multiplier);
    const minDamage = isDiceMult ? (characterMove?.multiplier || 4) : Math.min(totalOffensiveAP, 10);
    netDamageBeforeShield = Math.max(minDamage, totalOffensiveAP - innateDP);
  }

  const damageAfterDP = Math.max(0, netDamageBeforeShield);

  // 5. Shield absorption
  // Official Mechanics of Shield Card:
  // On a successful attack, the AP will be applied to the Shield first, then the remaining AP will be applied onto the character's HP.
  let currentShield = defender.shield || 0;
  let netHPDamage = damageAfterDP;
  let absorbedByShield = 0;

  // BACK STAB and Poison bypass shield; successful Fire Flame beats any shield except Advance +100, Sacred Protection, or Fire +50
  const isFire = (moveElement && moveElement.toLowerCase().includes('fire')) || (actionCard?.name || '').toUpperCase().includes('FIRE') || (characterMove?.name || '').toUpperCase().includes('FIRE');
  const isFireFlame = (actionCard?.name || '').toUpperCase().includes('FIRE FLAME') || (actionCard?.id || '').toLowerCase().includes('fire_flame') || (actionCard?.name || '').toUpperCase().includes('FIRE INFERNO');
  const hasActiveFireShield = currentShield > 0 && Boolean(defender.hasFireShield || defender.immuneFire);
  const hasExemptFireFlameShield = Boolean(defender.hasAdvanceShield || defender.sacredProtection || hasActiveFireShield);
  const isPoison = isPoisonAttackCard;
  if (isFire && hasActiveFireShield) {
    // Official Rule: Shield Fire +50 HP -> Win or lose, 0 damage on any Fire attacks (until destroyed)
    netHPDamage = 0;
    absorbedByShield = 0;
  } else if (isBackStab || isPoison) {
    absorbedByShield = 0;
  } else if (currentShield > 0) {
    // Official Rules:
    // - "SHIELD BASIC + 25HP - Prevents all damage except poison and fire"
    // - "A successful Fire Flame attack will beat any shield defense card unless it's Shield Advance +100 HP / Shield Sacred Protection / Shield Fire +50 HP"
    if (defender.hasBasicShield && (isFire || isPoison)) {
      absorbedByShield = 0;
    } else if (isFireFlame && clashWon && !hasExemptFireFlameShield) {
      absorbedByShield = 0;
    } else if (currentShield >= netHPDamage) {
      absorbedByShield = netHPDamage;
      currentShield -= netHPDamage;
      netHPDamage = 0;
    } else {
      absorbedByShield = currentShield;
      netHPDamage -= currentShield;
      currentShield = 0;
    }
  }

  const isDrain = actionCard?.name === 'DRAIN';
  const isVampire = actionCard?.name === 'VAMPIRE LIFE STEAL';
  if (isDrain || isVampire) {
    netHPDamage = 0; // Handled directly in BattleArena stat resolution
  }

  // 6. Zombie Fire / Lightning Weakness: Removes 1 Poison card on successful hit (unless immune to Fire)
  let zombiePoisonCured = false;
  if (clashWon && defender.isZombie && (moveElement === 'Fire' || moveElement === 'Lightning') && !(moveElement === 'Fire' && hasActiveFireShield)) {
    zombiePoisonCured = true;
  }

  // 7. Check special effects (status effects only apply on successful hit)
  const isPoisonX2 = actionCard?.id === 'poison_x2' || actionCard?.name === 'POISON X2';
  const isPoisonX1 = actionCard?.id === 'poison_x1' || actionCard?.name === 'POISON X1' || actionCard?.name?.includes('POISON');
  const appliesPoison = clashWon && !defender.sacredProtection && (characterMove?.appliesPoison || isPoisonX1 || isPoisonX2 || isAttackerZombie);
  const poisonStacks = !appliesPoison ? 0 : (isPoisonX2 ? 2 : 1);
  const appliesStun = clashWon && (characterMove?.appliesStun || characterMove?.stun || actionCard?.name?.includes('FREEZE') || false);
  const healsAttacker = clashWon ? (characterMove?.healsAttacker || 0) : 0;
  
  let burnStacks = 0;
  if (clashWon && !(hasActiveFireShield || defender.sacredProtection)) {
    if (actionCard?.name === 'FIRE FLAME X2' || actionCard?.id === 'fire_flame_x2') {
      burnStacks = 2;
    } else if (actionCard?.name === 'FIRE FLAME X1' || actionCard?.id === 'fire_flame_x1' || actionCard?.name?.includes('FIRE FLAME')) {
      burnStacks = 1;
    }
  }

  // Vision X1: Target reveals Action Cards (if and only if attack is successful)
  const isLassoOfTruth = Boolean(characterMove?.revealCards) || (characterMove?.name || '').toUpperCase().includes('LASSO OF TRUTH');
  const revealCards = clashWon && isLassoOfTruth;

  // Official LIGHTNING, SLEEP & STUN Functionality (activated if and only if attack is successful):
  // LIGHTNING X1: On successful attack, defendant receives -10 HP and attacker receives another turn (1 extra turn).
  // LIGHTNING X2: On successful attack, defendant receives -20 HP and attacker receives 2 extra turns.
  // Kat's Shadow Purr: On successful attack, defendant receives Sleep X1 (You are Asleep - loses 1 turn) and attacker heals +20 HP.
  // Bee's Pararazzi Stun: On successful attack, defendant receives Freeze / loses 1 turn (You are frozen).
  // If attack is not successful, none of these status effects activate.
  let extraTurnsGranted = 0;
  let sleepTurns = 0;
  let isFrozenEffect = false;

  if (clashWon) {
    const cardName = (actionCard?.name || '').toUpperCase();
    const moveName = (characterMove?.name || '').toUpperCase();

    if (cardName.includes('LIGHTNING X2')) {
      extraTurnsGranted = 2;
    } else if (cardName.includes('LIGHTNING X1')) {
      extraTurnsGranted = 1;
    } else if (actionCard?.name === 'TIME MACHINE') {
      extraTurnsGranted = 1;
    } else if (cardName.includes('FREEZE X2')) {
      sleepTurns = 2;
      isFrozenEffect = true;
    } else if (cardName.includes('FREEZE X1') || cardName.includes('FREEZE')) {
      sleepTurns = 1;
      isFrozenEffect = true;
    } else if (cardName.includes('SLEEPY X2')) {
      sleepTurns = 2;
      isFrozenEffect = false;
    } else if (cardName.includes('SLEEPY X1')) {
      sleepTurns = 1;
      isFrozenEffect = false;
    }

    // Kat's Shadow Purr (Semi Common): Sleep X1 on defendant if successful (You are Asleep)
    if (moveName.includes('SHADOW PURR') || characterMove?.appliesSleep) {
      sleepTurns = 1;
      isFrozenEffect = false;
    }
    // Bee's Pararazzi Stun (Semi Common): Freeze / loses 1 turn on defendant if successful (You are frozen)
    else if (moveName.includes('PARARAZZI') || moveName.includes('PAPARAZZI') || characterMove?.loseTurn || characterMove?.appliesFreeze) {
      sleepTurns = 1;
      isFrozenEffect = true;
    }
  }

  const extraTurnGranted = extraTurnsGranted > 0;

  // When sleepTurns handles skip duration, disable appliesStun to prevent double-skip via isStunned
  const effectiveAppliesStun = sleepTurns > 0 ? false : appliesStun;

  return {
    isTie: false,
    isFrozen: isFrozenEffect,
    attackerDice: attackerRoll,
    defenderDice: [],
    attackerDiceSum: attackerRoll.reduce((a, b) => a + b, 0),
    defenderDiceSum: clashDefSum,
    rawAP,
    weaknessTriggered,
    weaknessBonus,
    totalOffensiveAP,
    defenseActivated,
    innateDP,
    defenseCardBonus,
    damageAfterDP,
    absorbedByShield,
    damageDealt: netHPDamage,
    newShield: currentShield,
    appliesPoison,
    poisonStacks,
    appliesStun: effectiveAppliesStun,
    healsAttacker,
    burnStacks,
    revealCards,
    extraTurnGranted,
    extraTurnsGranted,
    sleepTurns,
    isDrain,
    isVampire,
    zombiePoisonCured,
    moveElement,
    isAttackSuccessful: totalOffensiveAP > 0,
    isMiss: !clashWon,
    isBackStab,
    allianceBroken,
    alliancePenaltyDmg
  };
}

/**
 * Advance turn logic with poison tick, zombie regen, and stun handling
 */
export function advanceTurn(state) {
  const currentActive = state.players[state.activePlayerIndex];
  if (currentActive && currentActive.extraTurns > 0 && !currentActive.isDefeated) {
    const nextIndex = state.activePlayerIndex;
    const newTurnNumber = state.turnNumber + 1;

    const updatedPlayers = state.players.map((p, idx) => {
      let updated = { ...p };
      if (idx === nextIndex) {
        updated.extraTurns -= 1;
        updated.claimedTurnET = false;
        updated.turnActionCompleted = false;
        updated.retreatedThisTurn = false;
        updated.flyerNoWeakness = false;
        updated.buffAP = 0;
        updated.buffDP = 0;
      }
      return updated;
    });

    return {
      ...state,
      players: updatedPlayers,
      activePlayerIndex: nextIndex,
      turn: updatedPlayers[nextIndex]?.id || state.turn,
      turnNumber: newTurnNumber,
      turnLogs: [`⚡ Extra turn activated for ${currentActive.name}! (${currentActive.extraTurns - 1} extra turn(s) remaining)`]
    };
  }

  const playerCount = state.players.length;
  const step = state.direction === 'clockwise' ? 1 : -1;
  let nextIndex = state.activePlayerIndex;

  const stunnedSkips = [];
  for (let hops = 0; hops < playerCount * 2; hops++) {
    nextIndex = (nextIndex + step + playerCount) % playerCount;
    const candidate = state.players[nextIndex];
    if (candidate.isDefeated) continue;

    // Stunned or sleep-turned player forfeits their turn; status is consumed
    if ((candidate.isStunned || candidate.isFrozen || (candidate.freezeTurns && candidate.freezeTurns > 0) || (candidate.sleepTurns && candidate.sleepTurns > 0)) && !stunnedSkips.includes(nextIndex)) {
      stunnedSkips.push(nextIndex);
      continue;
    }
    break;
  }

  const isNewRound = nextIndex === 0;
  const newTurnNumber = state.turnNumber + 1;
  const newRoundNumber = isNewRound ? state.roundNumber + 1 : state.roundNumber;

  let transformationAlert = null;

  const updatedPlayers = state.players.map((p, idx) => {
    let updated = { ...p };

    // Reset turn flags for next active player
    if (idx === nextIndex) {
      updated.claimedTurnET = false;
      updated.turnActionCompleted = false;
      updated.retreatedThisTurn = false;
      updated.flyerNoWeakness = false; // Reset FLYER card immunity at turn end
      updated.revealCards = false; // Reset Vision X1 hand reveal at turn start
      updated.buffAP = 0;
      updated.buffDP = 0;

      // Decrement cooldowns at start of turn
      if (updated.kontrolCooldown > 0) {
        updated.kontrolCooldown -= 1;
      }
      if (updated.blitzCooldown > 0) {
        updated.blitzCooldown -= 1;
      }

      // Decrement vampire steal duration
      if (updated.vampireStealTurnsLeft > 0) {
        updated.vampireStealTurnsLeft -= 1;
      }

      // Zombie Auto +10 HP regen at start of turn
      if (updated.isZombie && updated.hp > 0) {
        updated.hp = Math.min(updated.maxHp || updated.maxHP || 100, updated.hp + ZOMBIE_PROFILE.turnRegen);
      }

      // Poison damage at start of turn (-10 HP per poison card/stack until treated with an Antidote Card)
      if (!updated.isZombie && updated.poisonCards > 0) {
        if (updated.justPoisoned) {
          updated.justPoisoned = false; // Initial hit already applied; ongoing damage begins on subsequent turn
        } else {
          const poisonDmg = updated.poisonCards * 10;
          updated.hp = Math.max(0, updated.hp - poisonDmg);
          updated.stats.damageTaken += poisonDmg;
          updated.turnLogs = updated.turnLogs || [];
          updated.turnLogs.unshift(`☠️ ${updated.name} suffered -${poisonDmg} Poison ongoing damage (${updated.poisonCards} Poison card(s))! Ongoing damage continues until treated with an Antidote Card. HP: ${updated.hp}`);
          if (updated.hp <= 0) {
            updated.isDefeated = true;
            updated.turnLogs.unshift(`💀 ${updated.name} succumbed to Poison damage and was eliminated!`);
          }
        }
      }
      // Note: Active player's Fire Flame Burn is resolved interactively via the pre-turn Extinguish Modal
    }

    if (stunnedSkips.includes(idx)) {
      updated.isStunned = false;
      const isFrozenCandidate = Boolean(updated.isFrozen || (updated.freezeTurns && updated.freezeTurns > 0));
      if (isFrozenCandidate) {
        if (updated.freezeTurns && updated.freezeTurns > 0) updated.freezeTurns -= 1;
        if (!updated.freezeTurns || updated.freezeTurns <= 0) updated.isFrozen = false;
        updated.sleepTurns = 0;
        updated.turnLogs = updated.turnLogs || [];
        updated.turnLogs.unshift(`❄️ ${updated.name}: You are frozen and skip your turn!`);
      } else if (updated.sleepTurns && updated.sleepTurns > 0) {
        updated.sleepTurns -= 1;
        updated.turnLogs = updated.turnLogs || [];
        updated.turnLogs.unshift(`💤 ${updated.name}: You are Asleep and skip your turn!`);
      }
      // Sleeping / stunned players suffer poison ongoing damage tick during skipped turn
      if (!updated.isZombie && updated.poisonCards > 0) {
        if (updated.justPoisoned) {
          updated.justPoisoned = false;
        } else {
          const poisonDmg = updated.poisonCards * 10;
          updated.hp = Math.max(0, updated.hp - poisonDmg);
          updated.stats.damageTaken += poisonDmg;
          updated.turnLogs = updated.turnLogs || [];
          updated.turnLogs.unshift(`☠️ ${updated.name} suffered -${poisonDmg} Poison ongoing damage while asleep/stunned! HP: ${updated.hp}`);
          if (updated.hp <= 0) {
            updated.isDefeated = true;
            updated.turnLogs.unshift(`💀 ${updated.name} succumbed to Poison damage while asleep/stunned and was eliminated!`);
          }
        }
      }
      // Sleeping / stunned players suffer burn tick during skipped turn
      if (!updated.isZombie && updated.burnCount > 0) {
        const burnDmg = updated.burnCount * 10;
        updated.hp = Math.max(0, updated.hp - burnDmg);
        updated.stats.damageTaken += burnDmg;
        updated.turnLogs = updated.turnLogs || [];
        updated.turnLogs.unshift(`🔥 ${updated.name} suffered -${burnDmg} Burn damage while asleep/stunned! HP: ${updated.hp}`);
      }
    }

    const beforeZombie = updated.isZombie;
    updated = checkZombieStatus(updated);

    if (!beforeZombie && updated.isZombie) {
      transformationAlert = {
        player: updated.name,
        poisonCount: updated.poisonCards
      };
    }

    return updated;
  });

  // Check victory condition (3 Stability Crystals or last alive)
  const alivePlayers = updatedPlayers.filter(p => !p.isDefeated && !p.isZombie);
  let winner = null;

  for (const p of updatedPlayers) {
    if (p.crystals >= GAME_LIMITS.WINNING_CRYSTALS && !p.isZombie) {
      winner = p;
      break;
    }
  }

  if (!winner && alivePlayers.length === 1 && updatedPlayers.length > 1) {
    winner = alivePlayers[0];
  }

  return {
    ...state,
    players: updatedPlayers,
    activePlayerIndex: nextIndex,
    turn: updatedPlayers[nextIndex]?.id || state.turn,
    turnNumber: newTurnNumber,
    roundNumber: newRoundNumber,
    winner: winner || state.winner,
    phase: winner ? 'game_over' : state.phase,
    zombieTransformationAlert: transformationAlert
  };
}

/**
 * Resolve a played Fate (Chance) Card on the players array (Score Calculator & Caution Mode).
 */
export function resolveFateCardEffect(players = [], actorId, { card, targetId = null, rollData = null }) {
  if (!card || !Array.isArray(players)) return { players, effectLog: '' };

  const nextPlayers = players.map(p => ({
    ...p,
    actionCardsHand: Array.isArray(p.actionCardsHand) ? [...p.actionCardsHand] : [],
    fateCardsHand: Array.isArray(p.fateCardsHand) ? [...p.fateCardsHand] : []
  }));

  const actorIdx = nextPlayers.findIndex(p => String(p.id) === String(actorId));
  if (actorIdx === -1) return { players, effectLog: '' };
  const actor = nextPlayers[actorIdx];

  const cardIdx = actor.fateCardsHand.findIndex((c) => {
    if (card?.isPhysicalVerified) {
      return Boolean(c.instanceId && card.instanceId && c.instanceId === card.instanceId);
    }
    return (c.instanceId && card.instanceId && c.instanceId === card.instanceId) || c.cardNumber === card.cardNumber;
  });
  if (cardIdx !== -1) {
    actor.fateCardsHand.splice(cardIdx, 1);
  }

  const resolvedTargetId = card.targetRequired ? targetId : null;
  const targetIdx = resolvedTargetId ? nextPlayers.findIndex(p => String(p.id) === String(resolvedTargetId)) : -1;
  const target = targetIdx !== -1 ? nextPlayers[targetIdx] : null;

  let effectLog = `✨ [FATE CARD] ${actor.name} played #${card.cardNumber} (${card.title})!`;

  switch (card.cardNumber) {
    case 1:
    case 18: {
      const cap = actor.maxHp || actor.maxHP || 100;
      actor.hp = Math.min(cap, (actor.hp || 0) + 10);
      effectLog += ` Restored +10 HP (HP: ${actor.hp})!`;
      break;
    }
    case 2:
    case 19: {
      if (target && target.actionCardsHand.length > 0) {
        const half = Math.ceil(target.actionCardsHand.length / 2);
        target.actionCardsHand = target.actionCardsHand.slice(half);
        effectLog += ` ${target.name} discarded half their Action hand!`;
      }
      break;
    }
    case 3: {
      const drawn = drawRandomCards(1);
      actor.actionCardsHand.push(...drawn);
      effectLog += ` Drew 1 Action Card (${drawn[0]?.name || 'Card'})!`;
      break;
    }
    case 4: {
      const poisonedIdx = target ? targetIdx : actorIdx;
      const poisoned = nextPlayers[poisonedIdx];
      if (poisoned) {
        poisoned.poisonCards = (poisoned.poisonCards || 0) + 1;
        poisoned.poisonCount = (poisoned.poisonCount || 0) + 1;
        poisoned.hp = Math.max(0, (poisoned.hp || 0) - 10);
        nextPlayers[poisonedIdx] = checkZombieStatus(poisoned);
        effectLog += ` ${poisoned.name} took -10 HP & +1 Poison!`;
      }
      break;
    }
    case 5: {
      const poisonedIdx = target ? targetIdx : actorIdx;
      const poisoned = nextPlayers[poisonedIdx];
      if (poisoned) {
        poisoned.poisonCards = (poisoned.poisonCards || 0) + 2;
        poisoned.poisonCount = (poisoned.poisonCount || 0) + 2;
        poisoned.hp = Math.max(0, (poisoned.hp || 0) - 20);
        nextPlayers[poisonedIdx] = checkZombieStatus(poisoned);
        effectLog += ` ${poisoned.name} took -20 HP & +2 Poison!`;
      }
      break;
    }
    case 6: {
      if (target) {
        const stolen = Math.min(target.energyTokens || 0, 2);
        target.energyTokens = Math.max(0, (target.energyTokens || 0) - stolen);
        actor.energyTokens = (actor.energyTokens || 0) + stolen;
        effectLog += ` Stole ${stolen} ET from ${target.name}!`;
      } else {
        const lost = Math.min(actor.energyTokens || 0, 2);
        actor.energyTokens = Math.max(0, (actor.energyTokens || 0) - lost);
        effectLog += ` ${actor.name} lost ${lost} ET!`;
      }
      break;
    }
    case 7: {
      if (target) {
        const stolen = Math.min(target.energyTokens || 0, 3);
        target.energyTokens = Math.max(0, (target.energyTokens || 0) - stolen);
        actor.energyTokens = (actor.energyTokens || 0) + stolen;
        effectLog += ` Stole ${stolen} ET from ${target.name}!`;
      } else {
        const lost = Math.min(actor.energyTokens || 0, 3);
        actor.energyTokens = Math.max(0, (actor.energyTokens || 0) - lost);
        effectLog += ` ${actor.name} lost ${lost} ET!`;
      }
      break;
    }
    case 8: {
      actor.flyerNoWeakness = true;
      effectLog += ` ${actor.name} gained Elemental Weakness Immunity!`;
      break;
    }
    case 9: {
      actor.retreatSpeed = (actor.retreatSpeed || 1) + 1;
      actor.retreatTargetBonus = (actor.retreatTargetBonus || 0) + 1;
      effectLog += ` ${actor.name} Retreat roll requirement eased by 1!`;
      break;
    }
    case 10: {
      if (target) {
        const tempHp = actor.hp;
        actor.hp = target.hp;
        target.hp = tempHp;
        effectLog += ` Swapped HP with ${target.name}! (${actor.name}: ${actor.hp} HP, ${target.name}: ${target.hp} HP)`;
      }
      break;
    }
    case 11: {
      const r = rollData?.roll;
      if (r) {
        if (r <= 2) {
          actor.hp = Math.max(1, (actor.hp || 0) - 20);
          effectLog += ` Fate Roll [${r}]: Lost -20 HP!`;
        } else if (r <= 4) {
          const cap = actor.maxHp || actor.maxHP || 100;
          actor.hp = Math.min(cap, (actor.hp || 0) + 20);
          effectLog += ` Fate Roll [${r}]: Recovered +20 HP!`;
        } else {
          actor.energyTokens = (actor.energyTokens || 0) + 1;
          effectLog += ` Fate Roll [${r}]: Gained +1 ET!`;
        }
      }
      break;
    }
    case 12: {
      actor.luckyStrike = true;
      effectLog += ` 🍀 LUCKY STRIKE primed! Next standard attack auto-wins (excludes Super, Kontrol, and Blitz).`;
      break;
    }
    case 13: {
      if (target) {
        target.mustRerollAttack = true;
        effectLog += ` 🎲 BAD LUCK applied to ${target.name}! Must reroll next attack roll.`;
      }
      break;
    }
    case 14: {
      actor.mustRerollNext = true;
      effectLog += ` 🎲 YOUR LUCK applied to ${actor.name}! Must reroll next attack or defense roll.`;
      break;
    }
    case 20: {
      if (target) {
        target.noBlitz = true;
        effectLog += ` 🚫 NO BLITZ! ${target.name} cannot use Blitz Cards for the rest of the match.`;
      }
      break;
    }
    case 21: {
      if (target) {
        target.noKontrol = true;
        effectLog += ` 🚫 NO KONTROL! ${target.name} cannot use Kontrol Cards for the rest of the match.`;
      }
      break;
    }
    case 22: {
      if (target) {
        target.cantLevelUpTurns = 4;
        effectLog += ` 🚫 CAN'T LEVEL UP! ${target.name} cannot level up for 4 turns.`;
      }
      break;
    }
    case 23: {
      if (target) {
        target.phonePenaltyActive = true;
        effectLog += ` 📱 PHONE rule active on ${target.name}! Lose -10 HP every time their phone alerts.`;
      }
      break;
    }
    case 24: {
      if (target) {
        target.isZombie = true;
        target.isPermanentZombie = true;
        target.hp = 40;
        effectLog += ` 🧟 ${target.name} turned into a permanent Zombie (40 HP)!`;
      }
      break;
    }
    case 25: {
      actor.hp = 0;
      actor.isDefeated = true;
      effectLog += ` 💀 INSTANT DEATH! ${actor.name} was knocked out immediately!`;
      break;
    }
    case 26: {
      actor.hp = Math.max(1, (actor.hp || 0) - 20);
      nextPlayers.forEach((p, idx) => {
        if (idx !== actorIdx && (p.hp || 0) > 0 && !p.isDefeated) {
          nextPlayers[idx] = { ...p, hp: (p.hp || 0) + 20 };
        }
      });
      effectLog += ` ${actor.name} sacrificed -20 HP; all opponents received +20 HP!`;
      break;
    }
    case 27: {
      if (target) {
        target.cantReplenishTurns = Math.max(target.cantReplenishTurns || 0, 2);
        effectLog += ` 🚫 CAN'T REPLENISH! ${target.name} cannot replenish cards for 2 turns.`;
      }
      break;
    }
    case 28: {
      if (target) {
        target.characterCardMoves = [];
        target.cantReplenishTurns = Math.max(target.cantReplenishTurns || 0, 999);
        effectLog += ` 💥 DECK WIPEOUT! ${target.name}'s deck was wiped and cannot replenish cards.`;
      }
      break;
    }
    case 29: {
      if (target) {
        const actorPrevLevel = actor.level || 1;
        const actorPrevMaxHp = actor.maxHp || actor.maxHP || 100;
        const targetPrevLevel = target.level || 1;
        const targetPrevMaxHp = target.maxHp || target.maxHP || 100;
        if (target.powerStealPrevLevel == null) {
          target.powerStealPrevLevel = targetPrevLevel;
          target.powerStealPrevMaxHp = targetPrevMaxHp;
        }
        target.powerStealTurns = 3;
        actor.level = Math.max(actorPrevLevel, targetPrevLevel);
        actor.maxHp = Math.max(actorPrevMaxHp, targetPrevMaxHp);
        target.level = Math.min(targetPrevLevel, actorPrevLevel);
        target.maxHp = Math.min(targetPrevMaxHp, actorPrevMaxHp);
        target.hp = Math.min(target.hp || 0, target.maxHp);
        effectLog += ` ⚡ POWER STEAL! ${actor.name} stole ${target.name}'s power for 3 turns!`;
      }
      break;
    }
    case 30: {
      if (target) {
        target.cantHealTurns = 3;
        effectLog += ` 🚫 CAN'T HEAL! ${target.name} must roll doubles to heal for 3 turns.`;
      }
      break;
    }
    case 31: {
      actor.immortalTurns = 2;
      actor.immortalPenaltyDue = false;
      effectLog += ` 🛡️✨ IMMORTAL! ${actor.name} takes 0 damage for 2 turns (turn 3 failed defense costs 50% HP).`;
      break;
    }
    case 15: {
      nextPlayers.forEach((p, idx) => {
        if ((p.hp || 0) > 0 && !p.isDefeated) {
          nextPlayers[idx] = { ...p, hp: Math.max(1, p.hp - 20) };
        }
      });
      effectLog += ` Global Disaster: Every active character suffered -20 HP!`;
      break;
    }
    case 16: {
      if (rollData?.outcome?.includes('JACKPOT')) {
        actor.energyTokens = (actor.energyTokens || 0) + 3;
        effectLog += ` 🎲 3-Dice Roll [${rollData?.roll || 'match'}]: TRIPLE MATCH! +3 ET awarded!`;
      } else {
        effectLog += ` 🎲 3-Dice Roll [${rollData?.roll || 'complete'}]: No triple match (0 ET).`;
      }
      break;
    }
    case 17: {
      if (target && target.actionCardsHand.length > 0) {
        const randIdx = Math.floor(Math.random() * target.actionCardsHand.length);
        const [stolenCard] = target.actionCardsHand.splice(randIdx, 1);
        actor.actionCardsHand.push(stolenCard);
        effectLog += ` Stole "${stolenCard?.name || 'Action Card'}" from ${target.name}!`;
      }
      break;
    }
    default:
      break;
  }

  return { players: nextPlayers, effectLog };
}
