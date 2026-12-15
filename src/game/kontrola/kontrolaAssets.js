// TCG Companion � Official Kontrola Asset Resolver
// Resolves authentic high-res cards from public/Kontrolla_Data/Graphics

export const getBaseUrl = () => {
  const base = import.meta.env?.BASE_URL || '/';
  return base.endsWith('/') ? base : `${base}/`;
};

// Map of Action Card names to file paths relative to Kontrolla_Data/Graphics
const ACTION_CARD_IMAGE_MAP = {
  // BASIC ACTION CARDS
  'ABANDON': 'ACTION CARDS/BASIC/ABANDON CARD.png',
  'ANTIDOTE FULL': 'ACTION CARDS/BASIC/ANTIDOTE FULL CARD.png',
  'ANTIDOTE X1': 'ACTION CARDS/BASIC/ANTIDOTE X1 CARD.png',
  'ANTIDOTE X2': 'ACTION CARDS/BASIC/ANTIDOTE X2 CARD.png',
  'ATTACK X1': 'ACTION CARDS/BASIC/ATTACK X1 CARD.png',
  'ATTACK X2': 'ACTION CARDS/BASIC/ATTACK X2 CARD.png',
  'BOOMERANG FULL': 'ACTION CARDS/BASIC/BOOMERANG CARD.png',
  'DEFENCE - BASIC': 'ACTION CARDS/BASIC/DEFENCE BASIC CARD.png',
  'DEFENCE - COUNTER': 'ACTION CARDS/BASIC/DEFENCE COUNTER CARD.png',
  'DODGE - BASIC': 'ACTION CARDS/BASIC/DODGE BASIC CARD.png',
  'FIRE FLAME X1': 'ACTION CARDS/BASIC/FIRE FLAME X1 CARD.png',
  'FREEZE X1': 'ACTION CARDS/BASIC/FREEZE X1 CARD.png',
  'HEAL H10': 'ACTION CARDS/BASIC/HEAL H10 CARD.png',
  'HEAL H20': 'ACTION CARDS/BASIC/HEAL H20 CARD.png',
  'HEAL CLEANSE+RESTORE': 'ACTION CARDS/PREMIUM/HEAL CLEANSE + RESTORE CARD.png',
  'HEAL CLEAN + RESTORE': 'ACTION CARDS/PREMIUM/HEAL CLEANSE + RESTORE CARD.png',
  'HEAL CLEANSE + RESTORE': 'ACTION CARDS/PREMIUM/HEAL CLEANSE + RESTORE CARD.png',
  'LIGHTNING X1': 'ACTION CARDS/BASIC/LIGHTNING X1 CARD.png',
  'LIGHTNING X2': 'ACTION CARDS/BASIC/LIGHTNING X2 CARD.png',
  'MISDIRECT': 'ACTION CARDS/BASIC/MISDIRECT BASIC CARDS.png',
  'POISON X1': 'ACTION CARDS/BASIC/POISON X1 CARD.png',
  'POISON X2': 'ACTION CARDS/BASIC/POISON X2 CARD.png',
  'RETREAT': 'ACTION CARDS/BASIC/RETREAT BASIC CARD.png',
  'REVIVE': 'ACTION CARDS/BASIC/REVIVE CARD.png',
  'SHIELD BASIC': 'ACTION CARDS/BASIC/SHIELD BASIC +25HP CARD.png',
  'SHIELD BASIC +20': 'ACTION CARDS/BASIC/SHIELD BASIC +25HP CARD.png',
  'SHIELD BASIC +25': 'ACTION CARDS/BASIC/SHIELD BASIC +25HP CARD.png',
  'SHIELD BASIC +25 HP': 'ACTION CARDS/BASIC/SHIELD BASIC +25HP CARD.png',
  'SHIELD BASIC + 25HP': 'ACTION CARDS/BASIC/SHIELD BASIC +25HP CARD.png',
  'SLEEPY X1': 'ACTION CARDS/BASIC/SLEEPY X1 CARD.png',
  'SOUL ALLIANCE': 'ACTION CARDS/BASIC/SOUL ALLIANCE CARD.png',
  'STABILITY CRYSTAL': 'ACTION CARDS/BASIC/STABILITY CRYSTAL CARD.png',
  'TIME MACHINE': 'ACTION CARDS/BASIC/TIME MACHINE CARD.png',
  'VISION X1': 'ACTION CARDS/BASIC/VISION X1 CARD.png',
  'VITALITY GAIN V10': 'ACTION CARDS/BASIC/VITALITY GAIN V10 CARD.png',
  'VITALITY V10': 'ACTION CARDS/BASIC/VITALITY GAIN V10 CARD.png',
  'VITALITY GAIN 10': 'ACTION CARDS/BASIC/VITALITY GAIN V10 CARD.png',
  'VITALITY GAIN V20': 'ACTION CARDS/BASIC/VITALITY GAIN V20 CARD.png',
  'VITALITY V20': 'ACTION CARDS/BASIC/VITALITY GAIN V20 CARD.png',
  'X-CHANGE X1': 'ACTION CARDS/BASIC/XCHANGE X1 CARD.png',
  'ZOMBIE MODE': 'ACTION CARDS/BASIC/ZOMBIE MODE CARD.png',

  // PREMIUM ACTION CARDS
  '+DEFENCE D5': 'ACTION CARDS/PREMIUM/+DEFENCE D5 CARD.png',
  '+DEFENCE D10': 'ACTION CARDS/PREMIUM/+DEFENCE D10 CARD.png',
  '+DEFENCE D15': 'ACTION CARDS/PREMIUM/+DEFENCE D15 CARD.png',
  '+DEFENCE D20': 'ACTION CARDS/PREMIUM/+DEFENCE D20 CARD.png',
  'BACK STAB': 'ACTION CARDS/PREMIUM/BACK STAB CARD.png',
  'DEFENCE FULL GUARD': 'ACTION CARDS/PREMIUM/DEFENCE FULL GUARD CARD.png',
  'DODGE - COUNTER': 'ACTION CARDS/PREMIUM/DODGE COUNTER CARD.png',
  'DRAIN': 'ACTION CARDS/PREMIUM/DRAIN BASIC CARD.png',
  'FIRE FLAME INFERNO LOCK': 'ACTION CARDS/PREMIUM/FIRE FLAME INFERNO LOCK.png',
  'FIRE FLAME X2': 'ACTION CARDS/PREMIUM/FIRE FLAME X2 CARD.png',
  'FREEZE X2': 'ACTION CARDS/PREMIUM/FREEZE X2 CARD.png',
  'HEAL H30': 'ACTION CARDS/PREMIUM/HEAL H30 CARD.png',
  'HEAL H40': 'ACTION CARDS/PREMIUM/HEAL H40 CARD.png',
  'SHIELD ADVANCE +100HP': 'ACTION CARDS/PREMIUM/SHIELD ADVANCE +100HP CARD.png',
  'SHIELD ADVANCE +100 HP': 'ACTION CARDS/PREMIUM/SHIELD ADVANCE +100HP CARD.png',
  'SHIELD FIRE + 50HP': 'ACTION CARDS/PREMIUM/SHIELD FIRE +50HP.png',
  'SHIELD FIRE +50HP': 'ACTION CARDS/PREMIUM/SHIELD FIRE +50HP.png',
  'SHIELD FIRE +50 HP': 'ACTION CARDS/PREMIUM/SHIELD FIRE +50HP.png',
  'SHIELD FIRE + 50 HP': 'ACTION CARDS/PREMIUM/SHIELD FIRE +50HP.png',
  'SHIELD SACRED PROTECTION': 'ACTION CARDS/PREMIUM/SHIELD SACRED PROTECTION CARD.png',
  'SLEEPY X2': 'ACTION CARDS/PREMIUM/SLEEPY X2 CARD.png',
  'VAMPIRE LIFE STEAL': 'ACTION CARDS/PREMIUM/VAMPIRE LIFE STEAL CARD.png',
  'VISION FULL': 'ACTION CARDS/PREMIUM/VISION FULL CARD.png',
  'VITALITY GAIN V30': 'ACTION CARDS/PREMIUM/VITALITY GAIN V30 CARD.png',
  'VITALITY V30': 'ACTION CARDS/PREMIUM/VITALITY GAIN V30 CARD.png',
  'VITALITY V40': 'ACTION CARDS/PREMIUM/VITALITY V40 CARD.png',
  'VITALITY GAIN V40': 'ACTION CARDS/PREMIUM/VITALITY V40 CARD.png',
  'VITALITY GAIN 40': 'ACTION CARDS/PREMIUM/VITALITY V40 CARD.png',
  'X-CHANGE FULL': 'ACTION CARDS/PREMIUM/XCHANGE FULL CARD.png'
};

// FLYER CARDS
const FLYER_CARD_MAP = {
  'ANIME EXPRESS TV': 'FLYER CARDS/TCG FLYER CARD V1.png'
};

// BLITZ CARDS by character key
const BLITZ_CARD_MAP = {
  'bee': 'BLITZ CARDS/BEE BLITZ GOLD.png',
  'chyna': 'BLITZ CARDS/CHYNA BLITZ GOLD.png',
  'katsumi': 'BLITZ CARDS/KAT BLITZ GOLD.png',
  'kiko': 'BLITZ CARDS/KIKO BLITZ GOLD.png',
  'poochi': 'BLITZ CARDS/POOCHI BLITZ GOLD.png',
  'queeny': 'BLITZ CARDS/QUEENY BLITZ GOLD.png',
  'shroomy': 'BLITZ CARDS/SHROOMY BLITZ GOLD.png'
};

// KONTROL CARDS by character key
const KONTROL_CARD_MAP = {
  'bee': 'KONTROL CARDS/BEE KONTROL GOLD.png',
  'chyna': 'KONTROL CARDS/CHYNA KONTROL GOLD.png',
  'katsumi': 'KONTROL CARDS/KAT KONTROL GOLD.png',
  'kiko': 'KONTROL CARDS/KIKO KONTROL GOLD.png',
  'poochi': 'KONTROL CARDS/POOCHI KONTROL GOLD.png',
  'queeny': 'KONTROL CARDS/QUEENY KONTROL GOLD.png',
  'shroomy': 'KONTROL CARDS/SHROOMY KONTROL GOLD.png'
};

// REGULAR CHARACTER ATTACK CARDS
const REGULAR_ATTACK_CARD_MAP = {
  // Chynaman
  'FIRE OF FURY PER PUNCH': 'REGULAR CARDS/CHYNA FOF GOLD.png',
  'FIRE OF FURY': 'REGULAR CARDS/CHYNA FOF GOLD.png',
  'FOF': 'REGULAR CARDS/CHYNA FOF GOLD.png',
  'FIRE TIGER SOUL PUNCH': 'REGULAR CARDS/CHYNA FTSP GOLD.png',
  'FTSP': 'REGULAR CARDS/CHYNA FTSP GOLD.png',
  'GOLDEN MIC LIGHTING': 'REGULAR CARDS/CHYNA GML GOLD.png',
  'GOLDEN MIC LIGHTNING': 'REGULAR CARDS/CHYNA GML GOLD.png',
  'GOLD MIC LIGHTNING': 'REGULAR CARDS/CHYNA GML GOLD.png',
  'GOLD MIC LIGHTING': 'REGULAR CARDS/CHYNA GML GOLD.png',
  'GML': 'REGULAR CARDS/CHYNA GML GOLD.png',

  // Bee
  'STING SLAP PER SLAP': 'REGULAR CARDS/BEE SPPS.png',
  'STING SLAP PER STING': 'REGULAR CARDS/BEE SPPS.png',
  'STING SLAP': 'REGULAR CARDS/BEE SPPS.png',
  'BEE SPPS': 'REGULAR CARDS/BEE SPPS.png',
  'SSPS': 'REGULAR CARDS/BEE SPPS.png',
  'PAPARAZZI STUN': 'REGULAR CARDS/BEE PAP STUN.png',
  'PARARAZZI STUN': 'REGULAR CARDS/BEE PAP STUN.png',
  'PAP STUN': 'REGULAR CARDS/BEE PAP STUN.png',
  'PAPS': 'REGULAR CARDS/BEE PAP STUN.png',
  'BEE DRONE BOMB': 'REGULAR CARDS/BEE BDB.png',
  'BDB': 'REGULAR CARDS/BEE BDB.png',

  // Kiko
  'TAIL WHIP PER WHIP': 'REGULAR CARDS/KIKO TWPW GOLD.png',
  'TWPW': 'REGULAR CARDS/KIKO TWPW GOLD.png',
  'MULTIPLICITY': 'REGULAR CARDS/KIKO MULTI GOLD.png',
  'MULTI': 'REGULAR CARDS/KIKO MULTI GOLD.png',
  'SOUL BLAST 3000': 'REGULAR CARDS/KIKO SB3000.png',
  'SOUL BLAST 300': 'REGULAR CARDS/KIKO SB3000.png',
  'SB3000': 'REGULAR CARDS/KIKO SB3000.png',
  'SB300': 'REGULAR CARDS/KIKO SB3000.png',

  // Katsumi
  'SAVAGE PAW PER STRIKE': 'REGULAR CARDS/KAT SPPS GOLD.png',
  'SAVAGE PAWS PER STRIKE': 'REGULAR CARDS/KAT SPPS GOLD.png',
  'SAVAGE PAW': 'REGULAR CARDS/KAT SPPS GOLD.png',
  'KAT SPPS': 'REGULAR CARDS/KAT SPPS GOLD.png',
  'SHADOW PURR': 'REGULAR CARDS/KAT SHADOW PURR.png',
  'SP': 'REGULAR CARDS/KAT SHADOW PURR.png',
  'CLAW OF FATE': 'REGULAR CARDS/KAT COF.png',
  'COF': 'REGULAR CARDS/KAT COF.png',

  // Poochi
  'GLITTER SPARKS PER SPARK': 'REGULAR CARDS/POOCHI GSPS.png',
  'GSPS': 'REGULAR CARDS/POOCHI GSPS.png',
  'LASSO OF TRUTH': 'REGULAR CARDS/POOCHI LOT.png',
  'LOT': 'REGULAR CARDS/POOCHI LOT.png',
  'GLITTER BURST': 'REGULAR CARDS/POOCHI GB.png',
  'GB': 'REGULAR CARDS/POOCHI GB.png',

  // Queeny
  'HAIR WHIP PER WHIP': 'REGULAR CARDS/QUEENY HWPW.png',
  'HWPW': 'REGULAR CARDS/QUEENY HWPW.png',
  'SIREN BLAST': 'REGULAR CARDS/QUEENY SB.png',
  'SB': 'REGULAR CARDS/QUEENY SB.png',
  'RAINBOW FAN BLAST': 'REGULAR CARDS/QUEENY RFB.png',
  'RFB': 'REGULAR CARDS/QUEENY RFB.png',

  // Shroomy
  'POPPERS PER POP': 'REGULAR CARDS/SHROOMY PPP.png',
  'PPP': 'REGULAR CARDS/SHROOMY PPP.png',
  'MS BOMBA': 'REGULAR CARDS/SHROOMY MS B.png',
  'MS B': 'REGULAR CARDS/SHROOMY MS B.png',
  'SOUL SNATCHER': 'REGULAR CARDS/SHROOMY SOUL SNATCHER.png',
  'SS': 'REGULAR CARDS/SHROOMY SOUL SNATCHER.png'
};

// WILD CARDS
const WILD_CARD_MAP = {
  'chyna': 'WILD CARDS/CHYNA WILD CARD REG.png',
  'bee': 'WILD CARDS/BEE WILD CARD GOLD.png',
  'katsumi': 'WILD CARDS/KAT WILD CARD GOLD.png',
  'kiko': 'WILD CARDS/KIKO WILD CARD GOLD.png',
  'poochi': 'WILD CARDS/POOCHI WILD CARD GOLD.png',
  'queeny': 'WILD CARDS/QUEENY WILD CARD GOLD.png',
  'shroomy': 'WILD CARDS/SHROOMY WILD CARD GOLD.png',
  'sue': 'WILD CARDS/SUE ELLEN_S WILD CARD GOLD.png'
};

export const getCardGraphicUrl = (cardName, characterId = null) => {
  if (!cardName) return '';
  const rawName = typeof cardName === 'object' && cardName !== null ? (cardName.name || cardName.id || '') : cardName;
  if (!rawName || typeof rawName !== 'string') return '';
  const cleanName = rawName.trim().toUpperCase();

  // Check if it's Blitz
  if (cleanName.includes('BLITZ') || cleanName.includes('SAIGO')) {
    const rawCharId = typeof characterId === 'object' && characterId !== null ? (characterId.id || characterId.characterId || '') : characterId;
    const blitzPath = BLITZ_CARD_MAP[rawCharId?.toLowerCase()] || BLITZ_CARD_MAP.chyna;
    return `${getBaseUrl()}Kontrolla_Data/Graphics/${blitzPath}`;
  }

  // Check if it's Kontrol
  if (cleanName.includes('KONTROL')) {
    const rawCharId = typeof characterId === 'object' && characterId !== null ? (characterId.id || characterId.characterId || '') : characterId;
    const kontrolPath = KONTROL_CARD_MAP[rawCharId?.toLowerCase()] || KONTROL_CARD_MAP.chyna;
    return `${getBaseUrl()}Kontrolla_Data/Graphics/${kontrolPath}`;
  }

  // Check if it's FLYER card
  if (cleanName.includes('ANIME EXPRESS') || cleanName.includes('FLYER')) {
    const flyerPath = FLYER_CARD_MAP['ANIME EXPRESS TV'];
    return `${getBaseUrl()}Kontrolla_Data/Graphics/${flyerPath}`;
  }

  // Check direct Action Card Map (also normalize underscores/extra spaces so IDs like 'lightning_x1' resolve properly)
  if (ACTION_CARD_IMAGE_MAP[cleanName]) {
    return `${getBaseUrl()}Kontrolla_Data/Graphics/${ACTION_CARD_IMAGE_MAP[cleanName]}`;
  }
  const normalizedName = cleanName.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  if (ACTION_CARD_IMAGE_MAP[normalizedName]) {
    return `${getBaseUrl()}Kontrolla_Data/Graphics/${ACTION_CARD_IMAGE_MAP[normalizedName]}`;
  }
  if (normalizedName.includes('LIGHTNING') || normalizedName.includes('LIGHTING')) {
    const lPath = normalizedName.includes('X2') ? ACTION_CARD_IMAGE_MAP['LIGHTNING X2'] : ACTION_CARD_IMAGE_MAP['LIGHTNING X1'];
    return `${getBaseUrl()}Kontrolla_Data/Graphics/${lPath}`;
  }

  // Check if it's a character combat move
  const rawCharId = typeof characterId === 'object' && characterId !== null ? (characterId.id || characterId.characterId || '') : characterId;
  const charKey = (rawCharId || '').toLowerCase();
  if (cleanName === 'SPPS') {
    if (charKey.includes('kat')) {
      return `${getBaseUrl()}Kontrolla_Data/Graphics/REGULAR CARDS/KAT SPPS GOLD.png`;
    }
    return `${getBaseUrl()}Kontrolla_Data/Graphics/REGULAR CARDS/BEE SPPS.png`;
  }
  if (cleanName === 'SB' && charKey.includes('kiko')) {
    return `${getBaseUrl()}Kontrolla_Data/Graphics/REGULAR CARDS/KIKO SB3000.png`;
  }
  if (cleanName === 'SS' && !charKey.includes('shroomy') && charKey.includes('bee')) {
    return `${getBaseUrl()}Kontrolla_Data/Graphics/REGULAR CARDS/BEE SPPS.png`;
  }

  if (REGULAR_ATTACK_CARD_MAP[cleanName]) {
    return `${getBaseUrl()}Kontrolla_Data/Graphics/${REGULAR_ATTACK_CARD_MAP[cleanName]}`;
  }

  // Fallback to basic attack card
  return `${getBaseUrl()}Kontrolla_Data/Graphics/ACTION CARDS/BASIC/ATTACK X1 CARD.png`;
};

export const getCharacterAttackGraphicUrl = (attackName) => {
  if (!attackName) return '';
  const rawName = typeof attackName === 'object' && attackName !== null ? (attackName.name || attackName.id || '') : attackName;
  if (!rawName || typeof rawName !== 'string') return '';
  const cleanName = rawName.trim().toUpperCase();
  const rel = REGULAR_ATTACK_CARD_MAP[cleanName];
  if (rel) {
    return `${getBaseUrl()}Kontrolla_Data/Graphics/${rel}`;
  }
  return `${getBaseUrl()}Kontrolla_Data/Graphics/ACTION CARDS/BASIC/ATTACK X1 CARD.png`;
};

export const getWildCardGraphicUrl = (characterId) => {
  const rawId = typeof characterId === 'object' && characterId !== null ? (characterId.id || characterId.characterId || '') : characterId;
  const rel = WILD_CARD_MAP[rawId?.toLowerCase()] || WILD_CARD_MAP.chyna;
  return `${getBaseUrl()}Kontrolla_Data/Graphics/${rel}`;
};
