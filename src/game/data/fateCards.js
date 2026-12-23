// Official Fate Cards Database
// Sourced from:
// 1. Physical Card Artwork: public/Kontrolla_Data/Graphics/FATE CARDS/ (Cards 1-31)
// 2. Official Deck Blueprint & Rarity: Kontrolla_Data/Docs/FATE CARD % - Sheet1.csv (50 Physical Cards Deck)
// 3. Game Rules: public/Knowledge Base/AI_Breakdowns.txt (Section 6: Fate Cards)

import { getAssetUrl } from './characters';

export const FATE_CARDS = [
  {
    id: 'fate_1',
    cardNumber: 1,
    title: 'Vitality Extraction',
    rarity: 'Common',
    deckCopies: 0, // Legacy duplicate of #18 (Level Up / F-002); kept for backward compatibility
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 1.png',
    desc: 'Pick out a Vitality Gain Card V10 from the Action Card.',
    effectType: 'HEAL_DRAW',
    isInstant: false,
    summary: 'Search and draw a Vitality Gain Card V10 from Action Card deck.'
  },
  {
    id: 'fate_2',
    cardNumber: 2,
    title: '50/50 Hand Halve',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 2.png',
    desc: 'Affected opponent must remove half of their Actions Card from hands and cannot replenish Action Cards for three turns.',
    effectType: 'DEBUFF_LOCK',
    isInstant: false,
    targetRequired: true,
    summary: 'Opponent discards half their hand and cannot draw Action Cards for 3 turns.'
  },
  {
    id: 'fate_3',
    cardNumber: 3,
    title: 'Blitz Seal',
    rarity: 'Secret Rare',
    deckCopies: 0, // Legacy duplicate of #20 (NO BLITZ / F-021); kept for backward compatibility
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 3.png',
    desc: 'Affected opponent cannot use Blitz Card for the entirety of the game.',
    effectType: 'RESTRICTION',
    isInstant: false,
    targetRequired: true,
    summary: 'Target opponent is permanently banned from using Blitz Cards.'
  },
  {
    id: 'fate_4',
    cardNumber: 4,
    title: 'POISON',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 4.png',
    desc: 'You have been poisoned. Receive one Poison Card.',
    effectType: 'STATUS',
    isInstant: true,
    summary: 'Inflicts Poison X1 on target (-10 HP per turn until cured).'
  },
  {
    id: 'fate_5',
    cardNumber: 5,
    title: 'Poisoned',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 5.png',
    desc: 'You have been poisoned. Receive two Poison Card.',
    effectType: 'STATUS',
    isInstant: true,
    summary: 'Inflicts Poison X2 on target (-20 HP per turn until cured).'
  },
  {
    id: 'fate_6',
    cardNumber: 6,
    title: 'ROBBED',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 6.png',
    desc: 'You have been robbed. Two energy tokens have been stolen.',
    effectType: 'THEFT',
    isInstant: true,
    summary: 'Target loses 2 Energy Tokens, stolen by the player.'
  },
  {
    id: 'fate_7',
    cardNumber: 7,
    title: 'Robbed',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 7.png',
    desc: 'You have been robbed. Three energy tokens have been stolen.',
    effectType: 'THEFT',
    isInstant: true,
    summary: 'Target loses 3 Energy Tokens, stolen by the player.'
  },
  {
    id: 'fate_8',
    cardNumber: 8,
    title: 'No Weakness',
    rarity: 'Common',
    deckCopies: 4,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 8.png',
    desc: 'No Weakness Shield.',
    effectType: 'BUFF',
    isInstant: false,
    summary: 'Grants total immunity to elemental weakness bonus damage.'
  },
  {
    id: 'fate_9',
    cardNumber: 9,
    title: 'Speed Up',
    rarity: 'Uncommon',
    deckCopies: 3,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 9.png',
    desc: 'Speed Up - Increase your Retreat speed by 1 point.',
    effectType: 'BUFF',
    isInstant: false,
    summary: 'Permanently increases your Retreat Speed stat by +1 point.'
  },
  {
    id: 'fate_10',
    cardNumber: 10,
    title: 'FATE SWAP',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 10.png',
    desc: 'FATE SWAP: Swap your current HP with your opponent\'s HP.',
    effectType: 'CHAOS',
    isInstant: false,
    targetRequired: true,
    summary: 'Immediately swaps your current HP value with an opponent\'s HP!'
  },
  {
    id: 'fate_11',
    cardNumber: 11,
    title: 'FATE ROLL',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 11.png',
    desc: 'FATE ROLL: Roll 1 die. 1-2 lose 20 HP/ 3-4 Recover 20 HP/ 5-6 Receive one Energy Token.',
    effectType: 'CHAOS',
    isInstant: false,
    summary: 'Roll 1d6: 1-2: -20 HP | 3-4: +20 HP | 5-6: +1 Energy Token.'
  },
  {
    id: 'fate_12',
    cardNumber: 12,
    title: 'LUCKY STRIKE',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 12.png',
    desc: 'LUCKY STRIKE: On your next attack you automatically win the battle. This excludes Super, Kontrol, and Blitz Attacks.',
    effectType: 'BUFF',
    isInstant: false,
    summary: 'Next standard attack automatically succeeds without combat dice check.'
  },
  {
    id: 'fate_13',
    cardNumber: 13,
    title: 'Bad Luck',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 13.png',
    desc: 'BAD LUCK: Your opponent must reroll their next attack roll (This card must be presented right after the Attacker has rolled).',
    effectType: 'REACTION',
    isInstant: false,
    targetRequired: true,
    summary: 'Forces attacking opponent to immediately discard and reroll their attack dice.'
  },
  {
    id: 'fate_14',
    cardNumber: 14,
    title: 'Your Luck',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 14.png',
    desc: 'YOUR LUCK: You must reroll your next attack or defense roll.',
    effectType: 'CHAOS',
    isInstant: false,
    summary: 'Mandatory re-roll on your next attack or defense roll.'
  },
  {
    id: 'fate_15',
    cardNumber: 15,
    title: 'Disaster',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 15.png',
    desc: 'DISASTER: Every active character/player -20 HP, including yourself.',
    effectType: 'CHAOS_GLOBAL',
    isInstant: false,
    summary: 'Global catastrophe: All active players and yourself suffer -20 HP.'
  },
  {
    id: 'fate_16',
    cardNumber: 16,
    title: 'Jackpot',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 16.png',
    desc: 'JACKPOT: Roll 3 dice. If all three match, immediately gain 3 Energy Tokens.',
    effectType: 'GAMBLE',
    isInstant: false,
    summary: 'Roll 3 dice. If all 3 match (triples), immediately receive +3 Energy Tokens.'
  },
  {
    id: 'fate_17',
    cardNumber: 17,
    title: 'STEAL YOUR FATE:',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 17.png',
    desc: 'STEAL YOUR FATE: Randomly take 1 Action Card from your opponent\'s hand.',
    effectType: 'THEFT',
    isInstant: false,
    targetRequired: true,
    summary: 'Randomly steals 1 Action Card from target opponent\'s hand.'
  },
  {
    id: 'fate_18',
    cardNumber: 18,
    title: 'Level Up',
    rarity: 'Common',
    deckCopies: 6,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 18.png',
    desc: 'LEVEL UP: Pick out a Vitality Gain Card V10 from the Action Card.',
    effectType: 'HEAL_DRAW',
    isInstant: false,
    summary: 'Search Action Card deck and draw a Vitality Gain Card V10.'
  },
  {
    id: 'fate_19',
    cardNumber: 19,
    title: '50/50',
    rarity: 'Rare',
    deckCopies: 2,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 19.png',
    desc: '50/50: Affected opponent must remove half of their Actions Card from hands and can not replenish Action Cards for three turns.',
    effectType: 'DEBUFF_LOCK',
    isInstant: false,
    targetRequired: true,
    summary: 'Opponent discards half their hand and cannot replenish cards for 3 turns.'
  },
  {
    id: 'fate_20',
    cardNumber: 20,
    title: 'NO BLITZ',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 20.png',
    desc: 'Affected opponents can not use Blitz Cards for the entirety of the game.',
    effectType: 'RESTRICTION',
    isInstant: false,
    targetRequired: true,
    summary: 'Target opponent permanently cannot use Blitz Cards for the match.'
  },
  {
    id: 'fate_21',
    cardNumber: 21,
    title: 'No Kontrol',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 21.png',
    desc: 'Affected opponents can not use Kontrol Cards for the entirety of the game.',
    effectType: 'RESTRICTION',
    isInstant: false,
    targetRequired: true,
    summary: 'Target opponent permanently cannot use Kontrol Cards for the match.'
  },
  {
    id: 'fate_22',
    cardNumber: 22,
    title: "CAN'T LEVEL UP",
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 22.png',
    desc: 'Affected opponent can not level up until all four turns has been completed.',
    effectType: 'DEBUFF_LOCK',
    isInstant: false,
    targetRequired: true,
    summary: 'Locks target opponent\'s level; cannot level up for 4 turns.'
  },
  {
    id: 'fate_23',
    cardNumber: 23,
    title: 'PHONE',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 23.png',
    desc: 'Every time phone goes off you lose -10 HP.',
    effectType: 'PENALTY',
    isInstant: false,
    targetRequired: true,
    summary: 'IRL distraction rule: Target loses -10 HP every time their phone alerts.'
  },
  {
    id: 'fate_24',
    cardNumber: 24,
    title: 'Zombie',
    rarity: 'Rare',
    deckCopies: 2,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 24.png',
    desc: 'Affected opponent will turn to a Zombie and will not be able to return to normal mode the entire game.',
    effectType: 'CURSE',
    isInstant: false,
    targetRequired: true,
    summary: 'Permanently converts target opponent into an Undead Zombie!'
  },
  {
    id: 'fate_25',
    cardNumber: 25,
    title: 'Instant Death',
    rarity: 'Rare',
    deckCopies: 2,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 25.png',
    desc: 'INSTANT DEATH: "You fucked up dumb ass" Game over for you! For Adult Use only',
    effectType: 'FATAL',
    isInstant: true,
    summary: 'Adult card: Receiver instantly dies. Can only return if they have a Revive Card or are gifted a Revive Card.'
  },
  {
    id: 'fate_26',
    cardNumber: 26,
    title: 'SUCKER',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 26.png',
    desc: 'Card pulls you -20 HP while all opponents receive +20 HP.',
    effectType: 'CHAOS_GLOBAL',
    isInstant: false,
    summary: 'Sacrifices -20 of your HP and grants +20 HP to every opponent.'
  },
  {
    id: 'fate_27',
    cardNumber: 27,
    title: "CAN'T REPLENISH",
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 27.png',
    desc: 'Affected opponent can not replenish all Action & Character Cards for 2 turns.',
    effectType: 'DEBUFF_LOCK',
    isInstant: false,
    targetRequired: true,
    summary: 'Completely blocks target opponent from drawing cards for 2 turns.'
  },
  {
    id: 'fate_28',
    cardNumber: 28,
    title: 'DECK WIPEOUT',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 28.png',
    desc: 'Affected opponents discard all Character Cards in deck and cannot relish Action cards. Must use cards in hand. Discard all Action/ Character Cards in Deck (except cards in hand).',
    effectType: 'DEBUFF_WIPEOUT',
    isInstant: false,
    targetRequired: true,
    summary: 'Discards target\'s remaining deck; opponent must survive only with cards in hand.'
  },
  {
    id: 'fate_29',
    cardNumber: 29,
    title: 'Power Steal',
    rarity: 'Uncommon',
    deckCopies: 3,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 29.png',
    desc: 'Choose any opponent and steal their power (HP/Level). The affected opponent will revert to your level for 3 turns.',
    effectType: 'THEFT',
    isInstant: false,
    targetRequired: true,
    summary: 'Steals target opponent\'s level and power for 3 turns.'
  },
  {
    id: 'fate_30',
    cardNumber: 30,
    title: "CAN'T HEAL",
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 30.png',
    desc: 'In order to activate any healing card. Must roll doubles. Effected for 3 turns.',
    effectType: 'RESTRICTION',
    isInstant: false,
    targetRequired: true,
    summary: 'Healing cards require rolling doubles to activate for the next 3 turns.'
  },
  {
    id: 'fate_31',
    cardNumber: 31,
    title: 'IMMORTAL',
    rarity: 'Secret Rare',
    deckCopies: 1,
    image: 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 31.png',
    desc: 'IMMORTAL: Player receives 0 damage from all attacks for 2 turns. On your 3rd turn, if your defense fails, lose 50% of your HP.',
    effectType: 'INVULNERABILITY',
    isInstant: false,
    summary: 'Total damage immunity for 2 turns; 50% HP risk on turn 3 if defense fails.'
  },
  {
    id: 'fate_32',
    cardNumber: 32,
    title: 'Choose Your Fate:',
    rarity: 'Common',
    deckCopies: 0, // Pending artwork & Kontrol-resist dice handler before enabling in live Fate deck (Brief §8)
    image: null,
    desc: 'The dice decide. Roll to see if you resist or fall under a Kontrol attack.',
    effectType: 'KONTROL_RESIST',
    isInstant: false,
    summary: 'Roll dice to determine whether you resist or fall under a Kontrol attack.'
  }
];

// Helper to get asset URL for Fate Card image
export function getFateCardImageUrl(cardOrImage) {
  const path = typeof cardOrImage === 'string' ? cardOrImage : cardOrImage?.image;
  return getAssetUrl(path || 'Kontrolla_Data/Graphics/FATE CARDS/FATE CARD 1.png');
}

// Generate the active Fate Deck (44 implemented copies + 5 pending F-005 copies when #32 is enabled)
export function generateFateDeck() {
  const deck = [];
  FATE_CARDS.forEach(card => {
    const copies = card.deckCopies ?? 1;
    for (let i = 0; i < copies; i++) {
      deck.push({
        ...card,
        instanceId: `fate_${card.cardNumber}_${i}_${Math.random().toString(36).substr(2, 9)}`
      });
    }
  });

  // Fisher-Yates Shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  return deck;
}
