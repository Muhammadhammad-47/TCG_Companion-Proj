// Canonical Permanent Card Verification Registry — Chu Yi TCG
// Sources:
// - Action Cards: Kontrolla_Data/Docs/ACTION CARDS CODING - Sheet1.csv (A-001 to A-048)
// - Fate Cards: Kontrolla_Data/Docs/FATE CARD % - Sheet1.csv (F-001 to F-030)
// - Metadata: src/game/data/cards.js (preferred), src/game/kontrola/KontrolaEngine.js, src/game/data/fateCards.js
//
// IMPORTANT: Once assigned, permanent codes (A-XXX / F-XXX) must NEVER be renumbered when new cards are added.

import { ACTION_CARDS } from './cards';
import { ACTION_CARDS_PREMIUM } from '../kontrola/KontrolaEngine';
import { FATE_CARDS } from './fateCards';

// Explicit name normalization & aliases between CSV sheets and code definitions
const normalizeNameKey = (str = '') =>
  String(str || '')
    .toUpperCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[':]/g, '')
    .replace(/[-_/]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\+\s*/g, '+')
    .replace(/\s*\+/g, '+')
    .trim();

const ACTION_CODE_SEED = [
  // Basic Action Pack (A-001 to A-027, 100 total copies)
  { code: 'A-001', name: 'ABANDON', pack: 'BASIC', type: 'OTHER', quantity: 3, element: null, aliases: ['ABANDON'] },
  { code: 'A-002', name: 'ANTIDOTE X1', pack: 'BASIC', type: 'HEAL', quantity: 5, element: null, aliases: ['ANTIDOTE X1'] },
  { code: 'A-003', name: 'ANTIDOTE X2', pack: 'BASIC', type: 'HEAL', quantity: 2, element: null, aliases: ['ANTIDOTE X2'] },
  { code: 'A-004', name: 'ANTIDOTE FULL', pack: 'BASIC', type: 'HEAL', quantity: 2, element: null, aliases: ['ANTIDOTE FULL'] },
  { code: 'A-005', name: 'ATTACK X1', pack: 'BASIC', type: 'ATTACK', quantity: 10, element: null, aliases: ['ATTACK X1'], requiresPhysicalCharacterPrompt: true },
  { code: 'A-006', name: 'ATTACK X2', pack: 'BASIC', type: 'ATTACK', quantity: 2, element: null, aliases: ['ATTACK X2'], requiresPhysicalCharacterPrompt: true },
  { code: 'A-007', name: 'BACK STAB', pack: 'BASIC', type: 'OTHER', quantity: 4, element: null, aliases: ['BACK STAB'] },
  { code: 'A-008', name: 'BOOMERANG', pack: 'BASIC', type: 'DEFENSE', quantity: 1, element: null, aliases: ['BOOMERANG', 'BOOMERANG FULL'] },
  { code: 'A-009', name: 'DEFENCE BASIC', pack: 'BASIC', type: 'DEFENSE', quantity: 10, element: null, aliases: ['DEFENCE BASIC', 'DEFENCE - BASIC'] },
  { code: 'A-010', name: 'DEFENCE COUNTER', pack: 'BASIC', type: 'DEFENSE', quantity: 3, element: null, aliases: ['DEFENCE COUNTER', 'DEFENCE - COUNTER'] },
  { code: 'A-011', name: 'DODGE BASIC', pack: 'BASIC', type: 'DEFENSE', quantity: 3, element: null, aliases: ['DODGE BASIC', 'DODGE - BASIC'] },
  { code: 'A-012', name: 'FIRE FLAME X1', pack: 'BASIC', type: 'ATTACK', quantity: 6, element: 'FIRE', aliases: ['FIRE FLAME X1'] },
  { code: 'A-013', name: 'HEAL H10', pack: 'BASIC', type: 'HEAL', quantity: 5, element: null, aliases: ['HEAL H10'] },
  { code: 'A-014', name: 'HEAL H20', pack: 'BASIC', type: 'HEAL', quantity: 2, element: null, aliases: ['HEAL H20'] },
  { code: 'A-015', name: 'HEAL CLEAN + RESTORE', pack: 'BASIC', type: 'HEAL', quantity: 1, element: null, aliases: ['HEAL CLEAN + RESTORE', 'HEAL CLEANSE+RESTORE'] },
  { code: 'A-016', name: 'LIGHTNING X1', pack: 'BASIC', type: 'ATTACK', quantity: 5, element: 'LIGHTNING', aliases: ['LIGHTNING X1'] },
  { code: 'A-017', name: 'POISON X1', pack: 'BASIC', type: 'ATTACK', quantity: 6, element: 'POISON', aliases: ['POISON X1'] },
  { code: 'A-018', name: 'POISON X2', pack: 'BASIC', type: 'ATTACK', quantity: 2, element: 'POISON', aliases: ['POISON X2'] },
  { code: 'A-019', name: 'RETREAT BASIC', pack: 'BASIC', type: 'OTHER', quantity: 4, element: null, aliases: ['RETREAT BASIC', 'RETREAT'] },
  { code: 'A-020', name: 'REVIVE', pack: 'BASIC', type: 'OTHER', quantity: 1, element: null, aliases: ['REVIVE'] },
  { code: 'A-021', name: 'SLEEPY X1', pack: 'BASIC', type: 'OTHER', quantity: 3, element: null, aliases: ['SLEEPY X1'] },
  { code: 'A-022', name: 'SHIELD BASIC +25HP', pack: 'BASIC', type: 'DEFENSE', quantity: 5, element: null, aliases: ['SHIELD BASIC +25HP', 'SHIELD BASIC +25 HP'] },
  { code: 'A-023', name: 'SOUL ALLIANCE', pack: 'BASIC', type: 'OTHER', quantity: 5, element: null, aliases: ['SOUL ALLIANCE'] },
  { code: 'A-024', name: 'TIME MACHINE', pack: 'BASIC', type: 'OTHER', quantity: 2, element: null, aliases: ['TIME MACHINE'] },
  { code: 'A-025', name: 'VITALITY GAIN V10', pack: 'BASIC', type: 'HEAL', quantity: 4, element: null, aliases: ['VITALITY GAIN V10'] },
  { code: 'A-026', name: 'VISION X1', pack: 'BASIC', type: 'OTHER', quantity: 3, element: null, aliases: ['VISION X1'] },
  { code: 'A-027', name: 'X-CHANGE X1', pack: 'BASIC', type: 'OTHER', quantity: 1, element: null, aliases: ['X-CHANGE X1', 'X CHANGE X1'] },

  // Premium Action Pack (A-028 to A-048, 50 total copies)
  { code: 'A-028', name: 'DEFENCE D5', pack: 'PREMIUM', type: 'DEFENSE', quantity: 5, element: null, aliases: ['DEFENCE D5', '+DEFENCE D5'] },
  { code: 'A-029', name: 'DEFENCE D10', pack: 'PREMIUM', type: 'DEFENSE', quantity: 4, element: null, aliases: ['DEFENCE D10', '+DEFENCE D10'] },
  { code: 'A-030', name: 'DEFENCE D15', pack: 'PREMIUM', type: 'DEFENSE', quantity: 3, element: null, aliases: ['DEFENCE D15', '+DEFENCE D15'] },
  { code: 'A-031', name: 'DEFENCE D20', pack: 'PREMIUM', type: 'DEFENSE', quantity: 2, element: null, aliases: ['DEFENCE D20', '+DEFENCE D20'] },
  { code: 'A-032', name: 'DEFENCE FULL GUARD', pack: 'PREMIUM', type: 'DEFENSE', quantity: 2, element: null, aliases: ['DEFENCE FULL GUARD'] },
  { code: 'A-033', name: 'FIRE FLAME X2', pack: 'PREMIUM', type: 'ATTACK', quantity: 2, element: 'FIRE', aliases: ['FIRE FLAME X2'] },
  { code: 'A-034', name: 'FREEZE X2', pack: 'PREMIUM', type: 'OTHER', quantity: 4, element: null, aliases: ['FREEZE X2'] },
  { code: 'A-035', name: 'HEAL H30', pack: 'PREMIUM', type: 'HEAL', quantity: 2, element: null, aliases: ['HEAL H30'] },
  { code: 'A-036', name: 'HEAL H40', pack: 'PREMIUM', type: 'HEAL', quantity: 2, element: null, aliases: ['HEAL H40'] },
  { code: 'A-037', name: 'LIGHTNING X2', pack: 'PREMIUM', type: 'ATTACK', quantity: 2, element: 'LIGHTNING', aliases: ['LIGHTNING X2'] },
  { code: 'A-038', name: 'MISDIRECT BASIC', pack: 'PREMIUM', type: 'DEFENSE', quantity: 2, element: null, aliases: ['MISDIRECT BASIC', 'MISDIRECT'] },
  { code: 'A-039', name: 'SHIELD ADVANCE +100HP', pack: 'PREMIUM', type: 'DEFENSE', quantity: 1, element: null, aliases: ['SHIELD ADVANCE +100HP', 'SHIELD ADVANCE +100 HP'] },
  { code: 'A-040', name: 'SHIELD FIRE+50HP', pack: 'PREMIUM', type: 'DEFENSE', quantity: 3, element: null, aliases: ['SHIELD FIRE+50HP', 'SHIELD FIRE +50 HP', 'SHIELD FIRE + 50HP'] },
  { code: 'A-041', name: 'SHIELD SACRED PROTECTION', pack: 'PREMIUM', type: 'DEFENSE', quantity: 1, element: null, aliases: ['SHIELD SACRED PROTECTION'] },
  { code: 'A-042', name: 'SLEEPY X2', pack: 'PREMIUM', type: 'OTHER', quantity: 4, element: null, aliases: ['SLEEPY X2'] },
  { code: 'A-043', name: 'VAMPIRE LIFE STEAL', pack: 'PREMIUM', type: 'ATTACK', quantity: 1, element: null, aliases: ['VAMPIRE LIFE STEAL'] },
  { code: 'A-044', name: 'VISION FULL', pack: 'PREMIUM', type: 'OTHER', quantity: 1, element: null, aliases: ['VISION FULL'] },
  { code: 'A-045', name: 'VITALITY GAIN V20', pack: 'PREMIUM', type: 'HEAL', quantity: 2, element: null, aliases: ['VITALITY GAIN V20'] },
  { code: 'A-046', name: 'VITALITY GAIN V30', pack: 'PREMIUM', type: 'HEAL', quantity: 3, element: null, aliases: ['VITALITY GAIN V30'] },
  { code: 'A-047', name: 'VITALITY GAIN V40', pack: 'PREMIUM', type: 'HEAL', quantity: 2, element: null, aliases: ['VITALITY GAIN V40'] },
  { code: 'A-048', name: 'X-CHANGE FULL', pack: 'PREMIUM', type: 'OTHER', quantity: 2, element: null, aliases: ['X-CHANGE FULL', 'X CHANGE FULL'] }
];

// Fate Cards (F-001 to F-030) from FATE CARD % - Sheet1.csv, mapped by title/effect to fateCards.js cardNumber
const FATE_CODE_SEED = [
  { code: 'F-001', title: 'No Weakness', rarity: 'COMMON', quantity: 4, desc: 'No Weakness Shield', fateCardNumber: 8 },
  { code: 'F-002', title: 'Level Up', rarity: 'COMMON', quantity: 6, desc: 'Pick Out a Vitality Gain Card V10', fateCardNumber: 18 },
  { code: 'F-003', title: 'Power Steal', rarity: 'UNCOMMON', quantity: 3, desc: 'Choose any opponent & steal their Power', fateCardNumber: 29 },
  { code: 'F-004', title: 'Zombie', rarity: 'RARE', quantity: 2, desc: 'Affected opponent will turn into a Zombie', fateCardNumber: 24 },
  { code: 'F-005', title: 'Choose Your Fate:', rarity: 'COMMON', quantity: 5, desc: 'The dice decide. Roll to see if you resist or fall under a Kontrol attack', fateCardNumber: 32 },
  { code: 'F-006', title: 'Poisoned', rarity: 'SECRET RARE', quantity: 1, desc: 'Receive 2 Poison card.', fateCardNumber: 5 },
  { code: 'F-007', title: 'Robbed', rarity: 'SECRET RARE', quantity: 1, desc: '3 Energy Token has been stolen', fateCardNumber: 7 },
  { code: 'F-008', title: 'Instant Death', rarity: 'RARE', quantity: 2, desc: 'You died in this round', fateCardNumber: 25 },
  { code: 'F-009', title: 'Speed Up', rarity: 'UNCOMMON', quantity: 3, desc: 'Speed Up - Increase your Retreat speed by 1 point', fateCardNumber: 9 },
  { code: 'F-010', title: '50/50', rarity: 'RARE', quantity: 2, desc: 'Remove half of Action Cards for 3 turns', fateCardNumber: 19 },
  { code: 'F-011', title: "CAN'T HEAL", rarity: 'SECRET RARE', quantity: 1, desc: 'Must roll doubles to activate any healing card for 3 turns', fateCardNumber: 30 },
  { code: 'F-012', title: 'No Kontrol', rarity: 'SECRET RARE', quantity: 1, desc: 'Affected opponents can not use Kontrol Cards entire game', fateCardNumber: 21 },
  { code: 'F-013', title: "CAN'T REPLENISH", rarity: 'SECRET RARE', quantity: 1, desc: 'Can not replenish Action or Character Cards for 2 turns', fateCardNumber: 27 },
  { code: 'F-014', title: "CAN'T LEVEL UP", rarity: 'SECRET RARE', quantity: 1, desc: 'Affected can not level up until all four turns has been completed', fateCardNumber: 22 },
  { code: 'F-015', title: 'STEAL YOUR FATE:', rarity: 'SECRET RARE', quantity: 1, desc: "Randomly take 1 Action Card from your opponent's hand.", fateCardNumber: 17 },
  { code: 'F-016', title: 'DECK WIPEOUT', rarity: 'SECRET RARE', quantity: 1, desc: 'Affected opponents must discard all Character Cards in deck and can not replenish Action cards', fateCardNumber: 28 },
  { code: 'F-017', title: 'FATE SWAP', rarity: 'SECRET RARE', quantity: 1, desc: "Swap your current HP with your opponent's HP.", fateCardNumber: 10 },
  { code: 'F-018', title: 'PHONE', rarity: 'SECRET RARE', quantity: 1, desc: 'Every time phone goes off you lose -10 HP', fateCardNumber: 23 },
  { code: 'F-019', title: 'SUCKER', rarity: 'SECRET RARE', quantity: 1, desc: 'Card pulls you -20 HP while all opponents receive +20 HP', fateCardNumber: 26 },
  { code: 'F-020', title: 'IMMORTAL', rarity: 'SECRET RARE', quantity: 1, desc: 'Player receives 0 damage from all attacks for 2 turn. On your 3rd turn, if your defense fail, lose 50% of your HP', fateCardNumber: 31 },
  { code: 'F-021', title: 'NO BLITZ', rarity: 'SECRET RARE', quantity: 1, desc: 'Affected opponents can not use Blitz Cards for the entirety of the game', fateCardNumber: 20 },
  { code: 'F-022', title: 'DECK WIPE', rarity: 'SECRET RARE', quantity: 1, desc: 'Affected opponent must remove half of their Actions Card from hands and cannot replenish Action Cards for 3 turns.', fateCardNumber: 2 },
  { code: 'F-023', title: 'JACKPOT', rarity: 'SECRET RARE', quantity: 1, desc: 'Roll 3 dice. If all 3 match immediately gain 3 Energy Tokens', fateCardNumber: 16 },
  { code: 'F-024', title: 'LUCKY STRIKE', rarity: 'SECRET RARE', quantity: 1, desc: 'On your next attack you automatically win the battle. This excludes Super, Kontrol, and Blitz Attacks', fateCardNumber: 12 },
  { code: 'F-025', title: 'DISASTER', rarity: 'SECRET RARE', quantity: 1, desc: 'Every active character/player -20 HP including yourself', fateCardNumber: 15 },
  { code: 'F-026', title: 'YOUR LUCK', rarity: 'SECRET RARE', quantity: 1, desc: 'You must reroll your next attack or defense roll', fateCardNumber: 14 },
  { code: 'F-027', title: 'FATE ROLL', rarity: 'SECRET RARE', quantity: 1, desc: 'Roll 1 die. 1-2 lose 20 HP/ 3-4 Recover 20 HP/ 5-6 Receive 1 Energy Token', fateCardNumber: 11 },
  { code: 'F-028', title: 'BAD LUCK', rarity: 'SECRET RARE', quantity: 1, desc: 'Your opponent must reroll their next attack roll.', fateCardNumber: 13 },
  { code: 'F-029', title: 'POISON', rarity: 'SECRET RARE', quantity: 1, desc: 'Receive one Poison Card', fateCardNumber: 4 },
  { code: 'F-030', title: 'ROBBED', rarity: 'SECRET RARE', quantity: 1, desc: 'You have been robbed. 2 energy tokens have been stolen', fateCardNumber: 6 }
];

// Build lookup maps from cards.js (authoritative when present) and KontrolaEngine.js (fallback)
const cardsJsByName = new Map();
ACTION_CARDS.forEach((c) => {
  cardsJsByName.set(normalizeNameKey(c.name), c);
});

const kontrolaByName = new Map();
ACTION_CARDS_PREMIUM.forEach((c) => {
  const key = normalizeNameKey(c.name);
  if (!kontrolaByName.has(key)) kontrolaByName.set(key, c);
});

const fateByNumber = new Map();
FATE_CARDS.forEach((c) => {
  fateByNumber.set(c.cardNumber, c);
});

export const CANONICAL_ACTION_CODES = ACTION_CODE_SEED.map((entry) => {
  let matchedCardJs = null;
  let matchedKontrola = null;

  for (const alias of entry.aliases) {
    const key = normalizeNameKey(alias);
    if (!matchedCardJs && cardsJsByName.has(key)) matchedCardJs = cardsJsByName.get(key);
    if (!matchedKontrola && kontrolaByName.has(key)) matchedKontrola = kontrolaByName.get(key);
  }

  return {
    code: entry.code,
    manualCode: entry.code.replace('-', ''),
    cardGroup: 'ACTION',
    pack: entry.pack,
    name: entry.name,
    canonicalName: matchedCardJs?.name || matchedKontrola?.name || entry.name,
    type: entry.type,
    element: entry.element,
    quantity: entry.quantity,
    costET: matchedCardJs?.costET ?? matchedKontrola?.costET ?? 0,
    desc: matchedCardJs?.desc || matchedKontrola?.desc || '',
    cardId: matchedCardJs?.id || null,
    metadataSource: matchedCardJs ? 'cards.js' : (matchedKontrola ? 'KontrolaEngine.js' : 'csv'),
    aliases: entry.aliases,
    requiresPhysicalCharacterPrompt: Boolean(entry.requiresPhysicalCharacterPrompt),
    image: null
  };
});

export const CANONICAL_FATE_CODES = FATE_CODE_SEED.map((entry) => {
  const linked = entry.fateCardNumber != null ? fateByNumber.get(entry.fateCardNumber) : null;
  return {
    code: entry.code,
    manualCode: entry.code.replace('-', ''),
    cardGroup: 'FATE',
    pack: 'FATE',
    name: entry.title,
    canonicalName: linked?.title || entry.title,
    type: 'FATE',
    rarity: entry.rarity,
    element: null,
    quantity: entry.quantity,
    costET: 0,
    desc: entry.desc,
    cardId: linked?.id || null,
    fateCardNumber: entry.fateCardNumber,
    targetRequired: Boolean(linked?.targetRequired),
    isInstant: Boolean(linked?.isInstant),
    image: linked?.image || null,
    metadataSource: linked ? 'fateCards.js' : 'csv',
    aliases: [entry.title, linked?.title].filter(Boolean),
    requiresPhysicalCharacterPrompt: false
  };
});

export const ALL_CANONICAL_CARDS = [...CANONICAL_ACTION_CODES, ...CANONICAL_FATE_CODES];

const CARD_BY_CODE = new Map();
ALL_CANONICAL_CARDS.forEach((card) => {
  CARD_BY_CODE.set(card.code, card);
});

let canonicalHydrated = false;
/**
 * Hydrate/sync the canonical card registry from Supabase `public.canonical_cards`
 * while preserving local runtime links (cardId, fateCardNumber, aliases, image).
 */
export async function hydrateCanonicalCardsFromSupabase(supabaseClient) {
  if (canonicalHydrated || !supabaseClient) return false;
  try {
    const { data, error } = await supabaseClient
      .from('canonical_cards')
      .select('code, manual_code, card_group, pack, name, type, element, rarity, quantity, cost_et, description, requires_physical_character_prompt')
      .eq('is_active', true);
    if (error || !Array.isArray(data) || data.length === 0) return false;

    for (const row of data) {
      const code = normalizeCardCode(row.code);
      if (!code) continue;
      const existing = CARD_BY_CODE.get(code);
      if (existing) {
        existing.name = row.name || existing.name;
        existing.pack = row.pack || existing.pack;
        existing.type = row.type || existing.type;
        existing.element = row.element ?? existing.element;
        existing.rarity = row.rarity ?? existing.rarity;
        existing.quantity = row.quantity ?? existing.quantity;
        existing.costET = row.cost_et ?? existing.costET;
        existing.desc = row.description || existing.desc;
        existing.requiresPhysicalCharacterPrompt = Boolean(row.requires_physical_character_prompt);
        existing.metadataSource = 'supabase:canonical_cards';
      } else {
        CARD_BY_CODE.set(code, {
          code,
          manualCode: row.manual_code || code.replace('-', ''),
          cardGroup: row.card_group || (code.startsWith('F-') ? 'FATE' : 'ACTION'),
          pack: row.pack || (code.startsWith('F-') ? 'FATE' : 'BASIC'),
          name: row.name,
          canonicalName: row.name,
          type: row.type || 'OTHER',
          element: row.element || null,
          rarity: row.rarity || null,
          quantity: row.quantity ?? 1,
          costET: row.cost_et ?? 0,
          desc: row.description || '',
          cardId: null,
          fateCardNumber: null,
          targetRequired: false,
          isInstant: false,
          image: null,
          metadataSource: 'supabase:canonical_cards',
          aliases: [row.name].filter(Boolean),
          requiresPhysicalCharacterPrompt: Boolean(row.requires_physical_character_prompt)
        });
      }
    }
    canonicalHydrated = true;
    return true;
  } catch (err) {
    console.warn('[cardRegistry] Supabase canonical_cards hydration skipped:', err?.message || err);
    return false;
  }
}

/**
 * Normalize manual short-code input to canonical printed ID format.
 * Strict mode: case-sensitive uppercase and dash required ("A-028", "F-001").
 * Rejects lowercase ("a-028"), undashed ("A028"), and non-3-digit inputs ("A28", "A-000").
 */
export function normalizeCardCode(rawInput) {
  if (typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  const match = /^([AF])-(\d{3})$/.exec(trimmed);
  if (!match) return null;
  const [, prefix, digits] = match;
  if (Number(digits) <= 0) return null;
  return `${prefix}-${digits}`;
}

/**
 * Detect a raw 3-digit dashed uppercase card code token from free-form text (including invalid zero codes like A-000).
 */
export function detectRawCardCodeToken(text) {
  if (typeof text !== 'string') return null;
  const match = /\b([AF])-(\d{3})\b/.exec(text.trim());
  if (!match) return null;
  return `${match[1]}-${match[2]}`;
}

/**
 * Extract an exact canonical card code token from free-form text (used by the rules chatbot).
 * Matches strictly "A-028" / "F-001" (case-sensitive, dash required, 3 digits).
 */
export function extractCardCodeFromText(text) {
  const raw = detectRawCardCodeToken(text);
  return raw ? normalizeCardCode(raw) : null;
}

/**
 * Resolve a raw code string strictly to one canonical card record.
 * Never falls back silently to an unrelated card.
 */
export function resolveCanonicalCard(rawInput) {
  const normalizedCode = normalizeCardCode(rawInput);
  if (!normalizedCode) {
    return {
      status: 'invalid',
      normalizedCode: null,
      card: null,
      error: 'Invalid code format. Enter the exact uppercase dashed card code (case-sensitive; dash is required).'
    };
  }

  const card = CARD_BY_CODE.get(normalizedCode);
  if (!card) {
    return {
      status: 'unknown',
      normalizedCode,
      card: null,
      error: `Card code ${normalizedCode} is not assigned in the official Chu Yi TCG registry.`
    };
  }

  return {
    status: 'ok',
    normalizedCode,
    card,
    error: null
  };
}

/**
 * Strictly true ONLY for Attack X1 (A-005) and Attack X2 (A-006).
 * Other cards do NOT trigger a physical Character Card prompt by default.
 */
export function requiresCharacterCardPrompt(cardOrCode) {
  if (!cardOrCode) return false;

  if (typeof cardOrCode === 'string') {
    const res = resolveCanonicalCard(cardOrCode);
    if (res.status === 'ok') return Boolean(res.card.requiresPhysicalCharacterPrompt);
    const upper = normalizeNameKey(cardOrCode);
    return upper === 'ATTACK X1' || upper === 'ATTACK X2';
  }

  if (cardOrCode.code) {
    const res = resolveCanonicalCard(cardOrCode.code);
    if (res.status === 'ok') return Boolean(res.card.requiresPhysicalCharacterPrompt);
  }

  const id = String(cardOrCode.id || '').toLowerCase();
  if (id === 'atk_x1' || id === 'atk_x2') return true;

  const upperName = normalizeNameKey(cardOrCode.name || cardOrCode.canonicalName || '');
  return upperName === 'ATTACK X1' || upperName === 'ATTACK X2';
}

/**
 * Match a verified canonical card to an entry in a player's digital hand (actionCardsHand or fateCardsHand).
 * Returns the matching hand card object or null.
 */
export function findMatchingHandCard(hand = [], canonicalCard) {
  if (!Array.isArray(hand) || !canonicalCard) return null;

  if (canonicalCard.cardGroup === 'FATE') {
    // Pass 1: exact cardNumber match across entire hand (avoids duplicate-title collisions like F-007 vs F-030 "Robbed")
    if (canonicalCard.fateCardNumber != null) {
      const exactMatch = hand.find((c) => c && c.cardNumber === canonicalCard.fateCardNumber);
      if (exactMatch) return exactMatch;
    }
    // Pass 2: alias/title fallback (exclude entries with a different explicit cardNumber)
    const fateAliasKeys = new Set((canonicalCard.aliases || [canonicalCard.name]).map(normalizeNameKey));
    return hand.find((c) => {
      if (!c) return false;
      if (c.cardNumber != null && canonicalCard.fateCardNumber != null && c.cardNumber !== canonicalCard.fateCardNumber) {
        return false;
      }
      const key = normalizeNameKey(c.title || c.name || '');
      return fateAliasKeys.has(key);
    }) || null;
  }

  // Pass 1: exact cardId match across entire hand
  if (canonicalCard.cardId) {
    const exactMatch = hand.find((c) => c && c.id === canonicalCard.cardId);
    if (exactMatch) return exactMatch;
  }
  // Pass 2: name/alias fallback
  const aliasKeys = new Set([canonicalCard.name, canonicalCard.canonicalName, ...(canonicalCard.aliases || [])].map(normalizeNameKey));
  return hand.find((c) => {
    if (!c) return false;
    const key = normalizeNameKey(c.name || c.title || '');
    return aliasKeys.has(key);
  }) || null;
}

/**
 * Build compact lookup prompt listing for AI camera artwork recognition (kept terse for low token usage).
 * Supports filtering by group ('all' | 'action' | 'fate') and includes short distinguishing hints for Fate Cards.
 */
export function buildRecognitionCatalogText(group = 'all') {
  const mode = String(group || 'all').toLowerCase();
  const allCards = Array.from(CARD_BY_CODE.values());
  const includeAction = mode !== 'fate';
  const includeFate = mode !== 'action';
  const actionLines = includeAction
    ? allCards
        .filter((c) => c.cardGroup === 'ACTION')
        .map((c) => `${c.code} ${c.name} (${c.costET} ET${c.element ? ` ${c.element}` : ''})`)
    : [];
  const fateLines = includeFate
    ? allCards
        .filter((c) => c.cardGroup === 'FATE')
        .map((c) => {
          const hint = String(c.desc || '')
            .replace(/\s+/g, ' ')
            .replace(/Affected opponent[s]?/gi, 'Opp')
            .replace(/Energy Token[s]?/gi, 'ET')
            .replace(/Action Card[s]?/gi, 'AC')
            .replace(/Character Card[s]?/gi, 'CC')
            .trim()
            .slice(0, 34);
          return hint ? `${c.code} ${c.name}: ${hint}` : `${c.code} ${c.name}`;
        })
    : [];
  return [...actionLines, ...fateLines].join('\n');
}
