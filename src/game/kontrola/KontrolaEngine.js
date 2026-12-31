// TCG Companion — Kontrola Rule Engine
// Validated against Kontrolla_Data/Docs (Rules & Regulations, AI Breakdowns, Action Cards CSV, Nov 18 2026 HP/Reserve Matrix)
import { CHARACTER_LEVEL_MATRIX, getCharacterLevelData } from '../data/characters';

export const KONTROLA_CHARACTERS = {
  chynaman: {
    id: 'chynaman',
    name: 'Chynaman',
    title: 'The Blazing Duelist',
    hp: 100,
    maxHp: 100,
    baseReserveHP: 0,
    reserveUnlocked: false,
    mind: 4,
    element: 'Fire',
    weakness: 'Magic & Poison',
    weaknessBonus: 10,
    innateDP: 10,
    retreatSpeed: 3,
    themeColor: '#ED1E24',
    image: 'Kontrolla_Data/Graphics/WILD CARDS/CHYNA WILD CARD REG.png',
    attacks: {
      'FIRE OF FURY PER PUNCH': { ap: 5, dice: 1, element: 'Fire', costET: 1, rarity: 'Common', desc: 'Common Move. Roll 1 Die × 5 AP Fire damage.' },
      'FIRE OF FURY': { ap: 5, dice: 1, element: 'Fire', costET: 1, rarity: 'Common', desc: 'Common Move. Roll 1 Die × 5 AP Fire damage.' },
      'FOF': { ap: 5, dice: 1, element: 'Fire', costET: 1, rarity: 'Common', desc: 'Common Move (FOF). Roll 1 Die × 5 AP Fire damage.' },
      'FIRE TIGER SOUL PUNCH': { ap: 25, dice: 0, element: 'Fire', costET: 1, rarity: 'Semi Common', desc: 'Semi Common Move. Direct blazing strike dealing 25 AP.' },
      'FTSP': { ap: 25, dice: 0, element: 'Fire', costET: 1, rarity: 'Semi Common', desc: 'Semi Common Move (FTSP). Direct blazing strike dealing 25 AP.' },
      'GOLDEN MIC LIGHTING': { ap: 40, dice: 0, element: 'Lightning', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Super Lightning strike dealing 40 AP.' },
      'GOLDEN MIC LIGHTNING': { ap: 40, dice: 0, element: 'Lightning', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Super Lightning strike dealing 40 AP.' },
      'GOLD MIC LIGHTNING': { ap: 40, dice: 0, element: 'Lightning', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Super Lightning strike dealing 40 AP.' },
      'GML': { ap: 40, dice: 0, element: 'Lightning', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move (GML). Super Lightning strike dealing 40 AP.' },
      'WILD CARD': {
        isWild: true,
        rarity: 'Super Rare',
        costET: 1,
        wildOptions: ['FIRE OF FURY PER PUNCH', 'FIRE TIGER SOUL PUNCH', 'GOLD MIC LIGHTNING'],
        desc: 'Super Rare Wild Card. Allows choosing only one move from: Fire of Fury per Punch, Fire Tiger Soul Punch, or Gold Mic Lightning.'
      },
      'KONTROL': { ap: 0, dice: 1, element: 'Psychic', isKontrol: true, requiresPurchaseOrQR: true, desc: 'Roll 1d6 > target Mind Strength. Only available through digital purchase or QR Code system (Max 2/match, 5-turn cooldown).' },
      'SAIGO NO BLITZ': { ap: 200, dice: 0, element: 'Energy', isBlitz: true, requiresPurchaseOrQR: true, desc: 'Requires HP < 50. Sacrifice 50% HP to deal 200 AP AoE. Only available through digital purchase or QR Code system (Max 2/match).' }
    }
  },
  bee: {
    id: 'bee',
    name: 'Zabina "Bee" Solé',
    title: 'Queen of the Hive',
    hp: 70,
    maxHp: 70,
    baseReserveHP: 30,
    reserveUnlocked: true,
    mind: 5,
    element: 'Lightning',
    weakness: 'Magic & Poison',
    weaknessBonus: 10,
    innateDP: 10,
    retreatSpeed: 3,
    themeColor: '#FBC80D',
    image: 'Kontrolla_Data/Graphics/WILD CARDS/BEE WILD CARD GOLD.png',
    attacks: {
      'STING SLAP PER SLAP': { ap: 3, dice: 1, element: 'Punch', costET: 1, rarity: 'Common', desc: 'Common Move. Roll 1 Die × 3 AP Sting damage.' },
      'STING SLAP PER STING': { ap: 3, dice: 1, element: 'Punch', costET: 1, rarity: 'Common', desc: 'Common Move. Roll 1 Die × 3 AP Sting damage.' },
      'SSPS': { ap: 3, dice: 1, element: 'Punch', costET: 1, rarity: 'Common', desc: 'Common Move (SSPS). Roll 1 Die × 3 AP Sting damage.' },
      'BEE SPPS': { ap: 3, dice: 1, element: 'Punch', costET: 1, rarity: 'Common', desc: 'Common Move (BEE SPPS). Roll 1 Die × 3 AP Sting damage.' },
      'PAPARAZZI STUN': { ap: 25, dice: 0, element: 'Punch', costET: 1, loseTurn: true, appliesFreeze: true, rarity: 'Semi Common', desc: 'Semi Common Move. 25 AP strike. If and only if the attack is successful, defendant is frozen (You are frozen - loses 1 turn).' },
      'PARARAZZI STUN': { ap: 25, dice: 0, element: 'Punch', costET: 1, loseTurn: true, appliesFreeze: true, rarity: 'Semi Common', desc: 'Semi Common Move. 25 AP strike. If and only if the attack is successful, defendant is frozen (You are frozen - loses 1 turn).' },
      'PAP STUN': { ap: 25, dice: 0, element: 'Punch', costET: 1, loseTurn: true, appliesFreeze: true, rarity: 'Semi Common', desc: 'Semi Common Move (PAP STUN). 25 AP strike. If and only if the attack is successful, defendant is frozen (You are frozen - loses 1 turn).' },
      'PAPS': { ap: 25, dice: 0, element: 'Punch', costET: 1, loseTurn: true, appliesFreeze: true, rarity: 'Semi Common', desc: 'Semi Common Move (PAPS). 25 AP strike. If and only if the attack is successful, defendant is frozen (You are frozen - loses 1 turn).' },
      'BEE DRONE BOMB': { ap: 40, dice: 0, element: 'Punch', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Super Drone Bomb dealing 40 AP.' },
      'BDB': { ap: 40, dice: 0, element: 'Punch', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move (BDB). Super Drone Bomb dealing 40 AP.' },
      'WILD CARD': {
        isWild: true,
        rarity: 'Super Rare',
        costET: 1,
        wildOptions: ['STING SLAP PER SLAP', 'PAPARAZZI STUN', 'BEE DRONE BOMB'],
        desc: 'Super Rare Wild Card. Allows choosing only one move from: Sting Slap per slap, Paparazzi Stun, or Bee Drone Bomb.'
      },
      'KONTROL': { ap: 0, dice: 1, element: 'Psychic', isKontrol: true, requiresPurchaseOrQR: true, desc: 'Roll 1d6 > target Mind Strength. Only available through digital purchase or QR Code system (Max 2/match, 5-turn cooldown).' },
      'SAIGO NO BLITZ': { ap: 200, dice: 0, element: 'Energy', isBlitz: true, requiresPurchaseOrQR: true, desc: 'Requires HP < 50. Sacrifice 50% HP to deal 200 AP AoE. Only available through digital purchase or QR Code system (Max 2/match).' }
    }
  },
  kiko: {
    id: 'kiko',
    name: 'Kiko the Monkey',
    title: 'The Agile Prankster',
    hp: 100,
    maxHp: 100,
    baseReserveHP: 0,
    reserveUnlocked: false,
    mind: 3,
    element: 'Sonic',
    weakness: 'Poison',
    weaknessBonus: 10,
    innateDP: 10,
    retreatSpeed: 1,
    themeColor: '#FBC80D',
    image: 'Kontrolla_Data/Graphics/WILD CARDS/KIKO WILD CARD GOLD.png',
    attacks: {
      'TAIL WHIP PER WHIP': { ap: 4, dice: 1, element: 'Punch', costET: 1, rarity: 'Common', desc: 'Common Move. Roll 1 Die × 4 AP Tail strikes.' },
      'TWPW': { ap: 4, dice: 1, element: 'Punch', costET: 1, rarity: 'Common', desc: 'Common Move (TWPW). Roll 1 Die × 4 AP Tail strikes.' },
      'MULTIPLICITY': { ap: 30, dice: 0, element: 'Magic', costET: 1, rarity: 'Semi Common', desc: 'Semi Common Move. Sonic and magic clones strike dealing 30 AP.' },
      'MULTI': { ap: 30, dice: 0, element: 'Magic', costET: 1, rarity: 'Semi Common', desc: 'Semi Common Move (MULTI). Sonic and magic clones strike dealing 30 AP.' },
      'SOUL BLAST 3000': { ap: 40, dice: 0, element: 'Magic', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Super Magic Soul Blast dealing 40 AP.' },
      'SOUL BLAST 300': { ap: 40, dice: 0, element: 'Magic', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Super Magic Soul Blast dealing 40 AP.' },
      'SB3000': { ap: 40, dice: 0, element: 'Magic', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move (SB3000). Super Magic Soul Blast dealing 40 AP.' },
      'SB300': { ap: 40, dice: 0, element: 'Magic', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move (SB300). Super Magic Soul Blast dealing 40 AP.' },
      'WILD CARD': {
        isWild: true,
        rarity: 'Super Rare',
        costET: 1,
        wildOptions: ['TAIL WHIP PER WHIP', 'MULTIPLICITY', 'SOUL BLAST 300'],
        desc: 'Super Rare Wild Card. Allows choosing only one move from: Tail Whip per whip, Multiplicity, or Soul Blast 300.'
      },
      'KONTROL': { ap: 0, dice: 1, element: 'Psychic', isKontrol: true, requiresPurchaseOrQR: true, desc: 'Roll 1d6 > target Mind Strength. Only available through digital purchase or QR Code system (Max 2/match, 5-turn cooldown).' },
      'SAIGO NO BLITZ': { ap: 200, dice: 0, element: 'Energy', isBlitz: true, requiresPurchaseOrQR: true, desc: 'Requires HP < 50. Sacrifice 50% HP to deal 200 AP AoE. Only available through digital purchase or QR Code system (Max 2/match).' }
    }
  },
  katsumi: {
    id: 'katsumi',
    name: 'Katsumi',
    title: 'The Shadow Stalker',
    hp: 100,
    maxHp: 100,
    baseReserveHP: 0,
    reserveUnlocked: false,
    mind: 3,
    element: 'Shadow',
    weakness: 'Poison',
    weaknessBonus: 10,
    innateDP: 10,
    retreatSpeed: 1,
    themeColor: '#FBC80D',
    image: 'Kontrolla_Data/Graphics/WILD CARDS/KAT WILD CARD GOLD.png',
    attacks: {
      'SAVAGE PAW PER STRIKE': { ap: 5, dice: 1, element: 'Punch', costET: 1, rarity: 'Common', desc: 'Common Move. Roll 1 Die × 5 AP Paw strikes.' },
      'SAVAGE PAWS PER STRIKE': { ap: 5, dice: 1, element: 'Punch', costET: 1, rarity: 'Common', desc: 'Common Move. Roll 1 Die × 5 AP Paw strikes.' },
      'KAT SPPS': { ap: 5, dice: 1, element: 'Punch', costET: 1, rarity: 'Common', desc: 'Common Move (KAT SPPS). Roll 1 Die × 5 AP Paw strikes.' },
      'SHADOW PURR': { ap: 30, dice: 0, element: 'Punch', costET: 1, healsAttacker: 20, appliesSleep: true, rarity: 'Semi Common', desc: 'Semi Common Move. Stealth punch strike dealing 30 AP. Restores +20 HP to attacker. If and only if the attack is successful, inflicts Sleep X1 on defendant (You are Asleep - loses 1 turn).' },
      'SP': { ap: 30, dice: 0, element: 'Punch', costET: 1, healsAttacker: 20, appliesSleep: true, rarity: 'Semi Common', desc: 'Semi Common Move (SP). Stealth punch strike dealing 30 AP. Restores +20 HP to attacker. If and only if the attack is successful, inflicts Sleep X1 on defendant (You are Asleep - loses 1 turn).' },
      'CLAW OF FATE': { ap: 45, dice: 0, element: 'Punch', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Critical fatal slash dealing 45 AP.' },
      'COF': { ap: 45, dice: 0, element: 'Punch', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move (COF). Critical fatal slash dealing 45 AP.' },
      'WILD CARD': {
        isWild: true,
        rarity: 'Super Rare',
        costET: 1,
        wildOptions: ['SAVAGE PAW PER STRIKE', 'SHADOW PURR', 'CLAW OF FATE'],
        desc: 'Super Rare Wild Card. Allows choosing only one move from: Savage Paw per Strike, Shadow Purr, or Claw of Fate.'
      },
      'KONTROL': { ap: 0, dice: 1, element: 'Psychic', isKontrol: true, requiresPurchaseOrQR: true, desc: 'Roll 1d6 > target Mind Strength. Only available through digital purchase or QR Code system (Max 2/match, 5-turn cooldown).' },
      'SAIGO NO BLITZ': { ap: 200, dice: 0, element: 'Energy', isBlitz: true, requiresPurchaseOrQR: true, desc: 'Requires HP < 50. Sacrifice 50% HP to deal 200 AP AoE. Only available through digital purchase or QR Code system (Max 2/match).' }
    }
  },
  poochi: {
    id: 'poochi',
    name: 'Poochi',
    title: 'The Celestial Canine',
    hp: 70,
    maxHp: 70,
    baseReserveHP: 30,
    reserveUnlocked: true,
    mind: 2,
    element: 'Magic',
    weakness: 'Magic & Poison',
    weaknessBonus: 10,
    innateDP: 10,
    retreatSpeed: 1,
    themeColor: '#ff66cc',
    image: 'Kontrolla_Data/Graphics/WILD CARDS/POOCHI WILD CARD GOLD.png',
    attacks: {
      'GLITTER SPARKS PER SPARK': { ap: 4, dice: 1, element: 'Magic', costET: 1, rarity: 'Common', desc: 'Common Move. Roll 1 Die × 4 AP Glitter sparks.' },
      'GSPS': { ap: 4, dice: 1, element: 'Magic', costET: 1, rarity: 'Common', desc: 'Common Move (GSPS). Roll 1 Die × 4 AP Glitter sparks.' },
      'LASSO OF TRUTH': { ap: 25, dice: 0, element: 'Magic', costET: 1, revealCards: true, rarity: 'Semi Common', desc: 'Semi Common Move. 25 AP strike. If and only if the attack is successful, inflicts Vision X1 on defendant (reveals Action Cards).' },
      'LOT': { ap: 25, dice: 0, element: 'Magic', costET: 1, revealCards: true, rarity: 'Semi Common', desc: 'Semi Common Move (LOT). 25 AP strike. If and only if the attack is successful, inflicts Vision X1 on defendant (reveals Action Cards).' },
      'GLITTER BURST': { ap: 35, dice: 0, element: 'Magic', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Magical glitter explosion dealing 35 AP.' },
      'GB': { ap: 35, dice: 0, element: 'Magic', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move (GB). Magical glitter explosion dealing 35 AP.' },
      'WILD CARD': {
        isWild: true,
        rarity: 'Super Rare',
        costET: 1,
        wildOptions: ['GLITTER SPARKS PER SPARK', 'LASSO OF TRUTH', 'GLITTER BURST'],
        desc: 'Super Rare Wild Card. Allows choosing only one move from: Glitter Sparks per spark, Lasso of Truth, or Glitter Burst.'
      },
      'KONTROL': { ap: 0, dice: 1, element: 'Psychic', isKontrol: true, requiresPurchaseOrQR: true, desc: 'Roll 1d6 > target Mind Strength. Only available through digital purchase or QR Code system (Max 2/match, 5-turn cooldown).' },
      'SAIGO NO BLITZ': { ap: 200, dice: 0, element: 'Energy', isBlitz: true, requiresPurchaseOrQR: true, desc: 'Requires HP < 50. Sacrifice 50% HP to deal 200 AP AoE. Only available through digital purchase or QR Code system (Max 2/match).' }
    }
  },
  queeny: {
    id: 'queeny',
    name: 'Queeny',
    title: 'The Siren Empress',
    hp: 100,
    maxHp: 100,
    baseReserveHP: 0,
    reserveUnlocked: false,
    mind: 2,
    element: 'Psychic',
    weakness: 'Magic & Fire',
    weaknessBonus: 10,
    innateDP: 10,
    retreatSpeed: 4,
    themeColor: '#FBC80D',
    image: 'Kontrolla_Data/Graphics/WILD CARDS/QUEENY WILD CARD GOLD.png',
    attacks: {
      'HAIR WHIP PER WHIP': { ap: 4, dice: 1, element: 'Magic', costET: 1, rarity: 'Common', desc: 'Common Move. Roll 1 Die × 4 AP Hair whip strikes.' },
      'HWPW': { ap: 4, dice: 1, element: 'Magic', costET: 1, rarity: 'Common', desc: 'Common Move (HWPW). Roll 1 Die × 4 AP Hair whip strikes.' },
      'SIREN BLAST': { ap: 30, dice: 0, element: 'Magic', costET: 1, rarity: 'Semi Common', desc: 'Semi Common Move. Hypnotic magical siren wave dealing 30 AP.' },
      'SB': { ap: 30, dice: 0, element: 'Magic', costET: 1, rarity: 'Semi Common', desc: 'Semi Common Move (SB). Hypnotic magical siren wave dealing 30 AP.' },
      'RAINBOW FAN BLAST': { ap: 40, dice: 0, element: 'Magic', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Prism magical fan storm dealing 40 AP.' },
      'RFB': { ap: 40, dice: 0, element: 'Magic', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move (RFB). Prism magical fan storm dealing 40 AP.' },
      'WILD CARD': {
        isWild: true,
        rarity: 'Super Rare',
        costET: 1,
        wildOptions: ['HAIR WHIP PER WHIP', 'SIREN BLAST', 'RAINBOW FAN BLAST'],
        desc: 'Super Rare Wild Card. Allows choosing only one move from: Hair Whip per whip, Siren Blast, or Rainbow Fan Blast.'
      },
      'KONTROL': { ap: 0, dice: 1, element: 'Psychic', isKontrol: true, requiresPurchaseOrQR: true, desc: 'Roll 1d6 > target Mind Strength (+2 bonus). Only available through digital purchase or QR Code system (Max 2/match, 5-turn cooldown).' },
      'SAIGO NO BLITZ': { ap: 200, dice: 0, element: 'Energy', isBlitz: true, requiresPurchaseOrQR: true, desc: 'Requires HP < 50. Sacrifice 50% HP to deal 200 AP AoE. Only available through digital purchase or QR Code system (Max 2/match).' }
    }
  },
  shroomy: {
    id: 'shroomy',
    name: 'Shroomy',
    title: 'The Spore Alchemist',
    hp: 65,
    maxHp: 65,
    baseReserveHP: 35,
    reserveUnlocked: true,
    mind: 2,
    element: 'Nature',
    weakness: 'Fire',
    weaknessBonus: 10,
    innateDP: 10,
    retreatSpeed: 1,
    themeColor: '#39ff14',
    image: 'Kontrolla_Data/Graphics/WILD CARDS/SHROOMY WILD CARD GOLD.png',
    attacks: {
      'POPPERS PER POP': { ap: 4, dice: 1, multiplier: 4, element: 'Magic & Poison', costET: 1, rarity: 'Common', desc: 'Common Move. Magic & Poison attack. Roll 1 Die × 4 AP spore bursts. Triggers -10 HP weakness against characters with Poison or Magic weakness.' },
      'PPP': { ap: 4, dice: 1, multiplier: 4, element: 'Magic & Poison', costET: 1, rarity: 'Common', desc: 'Common Move (PPP). Magic & Poison attack. Roll 1 Die × 4 AP spore bursts.' },
      'MS BOMBA': { ap: 40, dice: 0, element: 'Magic & Poison', costET: 2, rarity: 'Semi Common', desc: 'Semi Common Move. Massive explosive Magic & Poison fungal burst dealing 40 AP. Triggers -10 HP weakness against characters with Poison or Magic weakness.' },
      'MS B': { ap: 40, dice: 0, element: 'Magic & Poison', costET: 2, rarity: 'Semi Common', desc: 'Semi Common Move (MS B). Massive explosive Magic & Poison fungal burst dealing 40 AP.' },
      'SOUL SNATCHER': { ap: 50, dice: 0, element: 'Magic & Poison', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move. Super Magic & Poison Soul Snatcher dealing 50 AP. Triggers -10 HP weakness against characters with Poison or Magic weakness.' },
      'SS': { ap: 50, dice: 0, element: 'Magic & Poison', costET: 2, isSuper: true, rarity: 'Rare', desc: 'Rare Move (SS). Super Magic & Poison Soul Snatcher dealing 50 AP.' },
      'WILD CARD': {
        isWild: true,
        rarity: 'Super Rare',
        costET: 1,
        wildOptions: ['POPPERS PER POP', 'MS BOMBA', 'SOUL SNATCHER'],
        desc: 'Super Rare Wild Card. Allows choosing only one move from: Poppers per pop, MS Bomba, or Soul Snatcher.'
      },
      'KONTROL': { ap: 0, dice: 1, element: 'Psychic', isKontrol: true, requiresPurchaseOrQR: true, desc: 'Roll 1d6 > target Mind Strength. Only available through digital purchase or QR Code system (Max 2/match, 5-turn cooldown).' },
      'SAIGO NO BLITZ': { ap: 200, dice: 0, element: 'Energy', isBlitz: true, requiresPurchaseOrQR: true, desc: 'Requires HP < 50. Sacrifice 50% HP to deal 200 AP AoE. Only available through digital purchase or QR Code system (Max 2/match).' }
    }
  }
};

// Canonical Character HP Progression Table by Level (Nov 18, 2026 notes)
export const LEVEL_HP_TABLE = {
  chynaman: { 1: 100, 2: 150, 3: 200, 4: 300 },
  kiko: { 1: 100, 2: 150, 3: 200, 4: 300 },
  katsumi: { 1: 100, 2: 150, 3: 200, 4: 300 },
  kat: { 1: 100, 2: 150, 3: 200, 4: 300 },
  queeny: { 1: 100, 2: 150, 3: 200, 4: 300 },
  shroomy: { 1: 65, 2: 110, 3: 130, 4: 195 },
  poochi: { 1: 70, 2: 120, 3: 140, 4: 210 },
  bee: { 1: 70, 2: 120, 3: 140, 4: 250 }
};

export const getCanonicalLevelCap = (charId, level = 1) => {
  const key = (charId || 'chynaman').toLowerCase();
  const caps = LEVEL_HP_TABLE[key] || LEVEL_HP_TABLE.chynaman;
  const lvl = Math.max(1, Math.min(4, Number(level) || 1));
  return caps[lvl] || caps[1];
};

// Canonical Character Reserve Energy Recovery Matrix by Level (Nov 18, 2026 notes)
export const RESERVE_HP_TABLE = {
  chynaman: {
    1: { baseReserveHP: 0, threshold: 0, reserveUnlocked: false },
    2: { baseReserveHP: 50, threshold: 25, reserveUnlocked: true },
    3: { baseReserveHP: 75, threshold: 35, reserveUnlocked: true },
    4: { baseReserveHP: 100, threshold: 50, reserveUnlocked: true }
  },
  kiko: {
    1: { baseReserveHP: 0, threshold: 0, reserveUnlocked: false },
    2: { baseReserveHP: 50, threshold: 25, reserveUnlocked: true },
    3: { baseReserveHP: 75, threshold: 35, reserveUnlocked: true },
    4: { baseReserveHP: 100, threshold: 50, reserveUnlocked: true }
  },
  katsumi: {
    1: { baseReserveHP: 0, threshold: 0, reserveUnlocked: false },
    2: { baseReserveHP: 50, threshold: 25, reserveUnlocked: true },
    3: { baseReserveHP: 75, threshold: 35, reserveUnlocked: true },
    4: { baseReserveHP: 100, threshold: 50, reserveUnlocked: true }
  },
  kat: {
    1: { baseReserveHP: 0, threshold: 0, reserveUnlocked: false },
    2: { baseReserveHP: 50, threshold: 25, reserveUnlocked: true },
    3: { baseReserveHP: 75, threshold: 35, reserveUnlocked: true },
    4: { baseReserveHP: 100, threshold: 50, reserveUnlocked: true }
  },
  queeny: {
    1: { baseReserveHP: 0, threshold: 0, reserveUnlocked: false },
    2: { baseReserveHP: 50, threshold: 25, reserveUnlocked: true },
    3: { baseReserveHP: 75, threshold: 35, reserveUnlocked: true },
    4: { baseReserveHP: 100, threshold: 50, reserveUnlocked: true }
  },
  shroomy: {
    1: { baseReserveHP: 35, threshold: 20, reserveUnlocked: true },
    2: { baseReserveHP: 90, threshold: 25, reserveUnlocked: true },
    3: { baseReserveHP: 70, threshold: 35, reserveUnlocked: true },
    4: { baseReserveHP: 105, threshold: 50, reserveUnlocked: true }
  },
  poochi: {
    1: { baseReserveHP: 30, threshold: 20, reserveUnlocked: true },
    2: { baseReserveHP: 80, threshold: 25, reserveUnlocked: true },
    3: { baseReserveHP: 60, threshold: 35, reserveUnlocked: true },
    4: { baseReserveHP: 90, threshold: 50, reserveUnlocked: true }
  },
  bee: {
    1: { baseReserveHP: 30, threshold: 20, reserveUnlocked: true },
    2: { baseReserveHP: 80, threshold: 25, reserveUnlocked: true },
    3: { baseReserveHP: 60, threshold: 35, reserveUnlocked: true },
    4: { baseReserveHP: 100, threshold: 50, reserveUnlocked: true }
  }
};

/**
 * Execute Character Reserve Energy Recovery
 * Rulebook Specifications (Nov 18, 2026):
 * - Cost: Exactly 2 Energy Tokens (ET)
 * - Timing: Any time during active turn
 * - Character must have reserveUnlocked === true
 * - Reserve HP must be > 0
 * - Current HP must be < maxHp
 * - Activation Threshold: Can only be activated after taking required HP damage:
 *   Level 1: after -20 HP | Level 2: after -25 HP | Level 3: after -35 HP | Level 4: after -50 HP
 * - Recovery cannot exceed missing HP or remaining Reserve HP
 * @param {Object} charState - Current character state { hp, maxHp, energyTokens, reserveHp, reserveUnlocked, ... }
 * @param {number} [requestedAmount] - Optional custom amount to heal (defaults to missing HP)
 * @returns {{ success: boolean, healAmount: number, costET: number, error?: string }}
 */
export const executeReserveRecovery = (charState, requestedAmount = null) => {
  if (!charState) return { success: false, healAmount: 0, costET: 0, error: 'Character state is missing.' };
  if (!charState.reserveUnlocked) {
    return { success: false, healAmount: 0, costET: 0, error: 'Reserve Energy is dormant. Unlock via Level 2+ or Add-On Card.' };
  }
  if ((charState.reserveHp || 0) <= 0) {
    return { success: false, healAmount: 0, costET: 0, error: 'Reserve Energy pool is depleted (0 HP remaining).' };
  }
  if ((charState.energyTokens || 0) < 2) {
    return { success: false, healAmount: 0, costET: 0, error: 'Insufficient Energy Tokens. Reserve Recovery requires 2 ET.' };
  }

  // Check Activation Threshold from official Nov 18, 2026 notes
  const currentLvl = Math.max(1, Math.min(4, Number(charState.level) || 1));
  const charKey = (charState.characterId || charState.id || 'chynaman').toLowerCase();
  const levelEntry = CHARACTER_LEVEL_MATRIX[charKey]?.[currentLvl] || CHARACTER_LEVEL_MATRIX.chynaman[currentLvl];
  const requiredThreshold = charState.reserveThreshold !== undefined ? charState.reserveThreshold : (levelEntry?.threshold || 0);

  const missingHp = (charState.maxHp || 100) - (charState.hp || 0);
  if (missingHp <= 0) {
    return { success: false, healAmount: 0, costET: 0, error: 'Character is already at full HP.' };
  }

  if (requiredThreshold > 0 && missingHp < requiredThreshold) {
    return {
      success: false,
      healAmount: 0,
      costET: 0,
      error: `Reserve Energy can only be activated after losing -${requiredThreshold} HP! (Current damage taken: ${missingHp} HP)`
    };
  }

  const maxPossible = Math.min(charState.reserveHp, missingHp);
  const healAmount = (requestedAmount && requestedAmount > 0)
    ? Math.min(requestedAmount, maxPossible)
    : maxPossible;

  if (healAmount <= 0) {
    return { success: false, healAmount: 0, costET: 0, error: 'No HP to recover.' };
  }

  return {
    success: true,
    healAmount,
    costET: 2
  };
};

/**
 * Gift 10 free Character Card Moves to a player at game start.
 * Official Rules (Nov 2026 Update):
 * - Players are allowed to play characters as many times as they wish (unlimited character match plays).
 * - Character Card Moves are restricted to 10 cards per match.
 * - At the beginning of the game, players are given 10 free Character Card Moves.
 * - Strictly drawn ONLY from Common and Semi-Common moves.
 * - Powerful cards like No Saigo Blitz and Kontrol, Wild Cards, and the character's most powerful move (Rare/Super) are STRICTLY RESTRICTED/EXCLUDED.
 * - After the 10 moves are used, players must have their own Character Cards purchased or scanned via QR Code.
 * @param {string} charKey - Character identifier (e.g., 'chynaman', 'bee', 'kiko', etc.)
 * @param {number} [totalCount=10] - Number of moves to gift (default: 10)
 * @returns {Array<{ id: string, name: string, ap: number, dice: number, element: string, desc: string, costET: number, rarity: string }>}
 */
export const generateGiftedCharacterMoves = (charKey, totalCount = 10) => {
  const key = (charKey || 'chynaman').toLowerCase();
  const template = KONTROLA_CHARACTERS[key] || KONTROLA_CHARACTERS.chynaman;
  const attacksObj = template?.attacks || {};

  const candidateMoves = [];

  Object.entries(attacksObj).forEach(([atkName, atkData]) => {
    const upper = atkName.toUpperCase();
    const isBlitz = upper.includes('BLITZ') || Boolean(atkData.isBlitz);
    const isKontrol = upper.includes('KONTROL') || Boolean(atkData.isKontrol);
    const isPurchaseOrQR = Boolean(atkData.requiresPurchaseOrQR);

    // Strictly restrict: No Saigo Blitz and Kontrol is only available through digital purchase or through QRCode system
    if (isBlitz || isKontrol || isPurchaseOrQR) {
      return;
    }

    // Includes Common, Semi-Common, Rare, and Super Rare WILD CARD moves
    candidateMoves.push({
      name: atkName,
      ...atkData,
      costET: atkData.costET || (atkData.isSuper ? 2 : 1)
    });
  });

  const pool = candidateMoves.length > 0
    ? candidateMoves
    : [{ name: 'Basic Strike', ap: 10, dice: 1, element: 'Physical', desc: 'Standard attack', rarity: 'Common', costET: 1 }];

  const gifted = [];

  // Guarantee at least 1 of each candidate move (including Common, Semi-Common, Rare, and WILD CARD)
  candidateMoves.forEach((move, idx) => {
    if (gifted.length < totalCount) {
      gifted.push({
        ...move,
        id: `ccm_${Math.random().toString(36).substring(2, 9)}_${idx}`
      });
    }
  });

  // Fill remaining slots up to totalCount
  while (gifted.length < totalCount && pool.length > 0) {
    const picked = pool[Math.floor(Math.random() * pool.length)];
    gifted.push({
      ...picked,
      id: `ccm_${Math.random().toString(36).substring(2, 9)}_${gifted.length}`
    });
  }

  return gifted;
};

/**
 * Generate full Character Card Moves deck for an owned/purchased/scanned character.
 * Includes all standard moves, Wild Cards, and the character's most powerful move.
 * @param {string} charKey - Character identifier
 * @param {number} [totalCount=15] - Deck size
 */
export const generatePurchasedCharacterMoves = (charKey, totalCount = 15) => {
  const key = (charKey || 'chynaman').toLowerCase();
  const template = KONTROLA_CHARACTERS[key] || KONTROLA_CHARACTERS.chynaman;
  const attacksObj = template?.attacks || {};

  const allAvailable = [];
  Object.entries(attacksObj).forEach(([atkName, atkData]) => {
    const upper = atkName.toUpperCase();
    // Blitz and Kontrol remain special cards requiring hand card activation
    if (upper.includes('BLITZ') || atkData.isBlitz || upper.includes('KONTROL') || atkData.isKontrol) {
      return;
    }
    allAvailable.push({
      name: atkName,
      ...atkData,
      costET: atkData.isSuper ? 2 : 1
    });
  });

  const fullDeck = [];
  // Ensure at least 1 of each available attack (including wild and most powerful moves)
  allAvailable.forEach((atk, idx) => {
    fullDeck.push({
      ...atk,
      id: `ccm_own_${Math.random().toString(36).substring(2, 9)}_${idx}`
    });
  });

  // Pad to requested count
  while (fullDeck.length < totalCount && allAvailable.length > 0) {
    const picked = allAvailable[Math.floor(Math.random() * allAvailable.length)];
    fullDeck.push({
      ...picked,
      id: `ccm_own_${Math.random().toString(36).substring(2, 9)}_${fullDeck.length}`
    });
  }

  return fullDeck;
};

// 100-Card Basic Blueprint from Action Cards % - Sheet1.csv
export const ACTION_CARDS_BASIC = [
  { name: 'ATTACK X1', type: 'ATTACK', count: 21, costET: 1, desc: 'Standard combat attack. An Attack X1 is only functional if the player has Character Card Moves. Strictly allows only 1 turn regardless of whether the attack is successful or not.' },
  { name: 'POISON X1', type: 'STATUS', count: 17, costET: 0, desc: 'Initial damage: -10 HP from Poison X1 (-20 HP against characters with Poison weakness: CHYNAMAN aka CHYNA, KIKO, Kat, Bee, Pooch with -10 HP one-time weakness penalty). Ongoing damage: -10 HP per turn until treated with an Antidote Card. Additional -10 HP weakness penalty activates again if another player attacks with another Poison Card.' },
  { name: 'DEFENCE - BASIC', type: 'DEFENSE', count: 7, costET: 0, desc: 'Reduces incoming damage by 25%.' },
  { name: 'ANTIDOTE X1', type: 'HEAL', count: 7, costET: 0, desc: 'Removes 1 Poison card.' },
  { name: 'HEAL H10', type: 'HEAL', count: 6, costET: 0, desc: 'Restores +10 HP.' },
  { name: 'LIGHTNING X1', type: 'ATTACK', count: 6, costET: 1, desc: 'On successful attack, defendant receives -10 HP and attacker receives another turn. If not successful, nothing happens.' },
  { name: 'RETREAT', type: 'TACTICAL', count: 6, costET: 0, desc: 'Disengage or forfeit combat. Only appears if held in Action Deck. Attacker can retreat before/after roll (before Defender rolls). Defender can retreat before rolling.' },
  { name: 'SHIELD BASIC +25 HP', type: 'DEFENSE', count: 6, costET: 0, desc: 'Grants +25 Shield barrier points. Does NOT prevent damage from Poison or Fire attacks (Poison Cards, Fire Flame, Chynaman Fire attacks, Shroomy Poison attacks, etc.).' },
  { name: 'SOUL ALLIANCE', type: 'OTHERS', count: 6, costET: 0, desc: 'Forge an alliance with another player.' },
  { name: 'VITALITY GAIN V10', type: 'HEAL', count: 6, costET: 0, desc: '+10 HP or prepare to Level Up.' },
  { name: 'HEAL H30', type: 'HEAL', count: 6, costET: 0, desc: 'Restores +30 HP.' },
  { name: 'HEAL H40', type: 'HEAL', count: 6, costET: 0, desc: 'Restores +40 HP.' },
  { name: 'ANTIDOTE X2', type: 'HEAL', count: 6, costET: 0, desc: 'Removes 2 Poison cards.' },
  { name: 'ATTACK X2', type: 'ATTACK', count: 6, costET: 2, desc: 'Double character attack. Attack X2 only allows the player to have two turns regardless if the attack is successful or not. However, if the player uses their Retreat Card, they will not receive two attacks. The whole Attack X2 is forfeited and the turn goes to the next player.' },
  { name: 'BOOMERANG FULL', type: 'DEFENSE', count: 6, costET: 0, desc: 'Defender reactive card: On successful defense or 6+ roll, reflects 100% attack damage back to attacker.' },
  { name: 'HEAL H20', type: 'HEAL', count: 6, costET: 0, desc: 'Restores +20 HP.' },
  { name: 'LIGHTNING X2', type: 'ATTACK', count: 6, costET: 2, desc: 'On successful attack, defendant receives -20 HP and attacker receives 2 extra turns. Cleanses 1 Poison from Zombie. If not successful, nothing happens.' },
  { name: 'MISDIRECT', type: 'ATTACK', count: 6, costET: 1, desc: 'Redirect an opponent attack.' },
  { name: 'POISON X2', type: 'STATUS', count: 6, costET: 0, desc: 'Initial damage: -20 HP from Poison X2 (-30 HP against characters with Poison weakness: CHYNAMAN aka CHYNA, KIKO, Kat, Bee, Pooch with -10 HP one-time weakness penalty). Ongoing damage: -20 HP per turn until treated with an Antidote Card. Additional -10 HP weakness penalty activates again if another player attacks with another Poison Card.' },
  { name: 'REVIVE', type: 'HEAL', count: 6, costET: 0, desc: 'Used only when defeated. Note asks to quit or continue. If continue, card is discarded, replacement Action card re-appears, and character returns with 50% original HP.' },
  { name: 'SLEEPY X1', type: 'OTHERS', count: 6, costET: 0, desc: 'Target falls asleep and skips 1 turn (You are Asleep).' },
  { name: 'VISION X1', type: 'OTHERS', count: 6, costET: 0, desc: 'Target reveals Action Cards for 15s.' },
  { name: 'FREEZE X1', type: 'STATUS', count: 6, costET: 0, desc: 'Target loses 1 turn and receives -2 dice penalty (You are frozen).' },
  { name: 'VITALITY GAIN V20', type: 'HEAL', count: 6, costET: 0, minLevel: 2, desc: '+20 HP or level up to Level 2 (Requires Level 2).' },
  { name: 'X-CHANGE X1', type: 'OTHERS', count: 6, costET: 0, desc: 'Exchange 1 Action Card with an opponent.' },
  { name: 'DEFENCE - COUNTER', type: 'DEFENSE', count: 1, costET: 0, desc: '0% damage taken, reflect 25% back.' },
  { name: 'FIRE FLAME X1', type: 'ATTACK', count: 1, costET: 1, desc: 'On successful attack, deals -10 HP and burns opponent (-10 HP each turn until doubles are rolled) (1 ET).' },
  { name: 'HEAL CLEANSE+RESTORE', type: 'HEAL', count: 1, costET: 0, desc: 'Cleanses all poison and restores +20 HP.' },
  { name: 'TIME MACHINE', type: 'OTHERS', count: 1, costET: 0, desc: 'Receive another turn immediately.' },
  { name: 'ABANDON', type: 'OTHERS', count: 1, costET: 0, desc: 'Abandon your ally in combat.' },
  { name: 'DODGE - BASIC', type: 'DEFENSE', count: 1, costET: 0, desc: 'Evade all incoming attack damage.' }
];

// 157-Card Premium Blueprint from Action Cards % - Sheet1.csv
// NOTE: KONTROL (count: 2) and SAIGO NO BLITZ (count: 2) are CHARACTER ABILITIES, not in standard action card decks
// They are activated through character card moves, not as action cards
// These cards are listed in the CSV but should not be shuffled into the deck
export const ACTION_CARDS_PREMIUM = [
  ...ACTION_CARDS_BASIC,
  { name: 'ANTIDOTE FULL', type: 'HEAL', count: 2, costET: 0, desc: 'Cures all poison cards.' },
  { name: 'DEFENCE FULL GUARD', type: 'DEFENSE', count: 4, costET: 0, desc: 'Roll doubles to evade an attack. If Blitz Card is active 50% of the damage will be dealt.' },
  { name: 'DODGE - COUNTER', type: 'DEFENSE', count: 3, costET: 0, desc: 'Dodge and immediately counter-attack.' },
  { name: 'FIRE FLAME X2', type: 'ATTACK', count: 3, costET: 1, desc: 'On successful attack, deals -20 HP and burns opponent (-20 HP each turn until doubles are rolled) (1 ET).' },
  { name: 'FREEZE X2', type: 'STATUS', count: 4, costET: 0, desc: 'Target loses 2 turns and receives -4 on dice roll (You are frozen).' },
  { name: 'VISION FULL', type: 'OTHERS', count: 3, costET: 0, desc: 'All players reveal Action Cards for 30s.' },
  { name: 'BACK STAB', type: 'ATTACK', count: 4, costET: 1, desc: 'Surprise rear assault.' },
  { name: 'SHIELD FIRE + 50HP', type: 'DEFENSE', count: 2, costET: 0, desc: 'Protects your character HP from damage until it is destroyed. 0 damage from all fire attacks. Not immune to poison card.' },
  { name: 'SHIELD SACRED PROTECTION', type: 'DEFENSE', count: 2, costET: 0, desc: 'Negates all status effects of poison, burns, curses, etc for 1 turn.' },
  { name: 'SHIELD ADVANCE +100HP', type: 'DEFENSE', count: 1, costET: 0, desc: '+100 Advanced Shield barrier.' },
  { name: 'SLEEPY X2', type: 'OTHERS', count: 3, costET: 0, desc: 'Target sleeps for 2 turns (You are Asleep).' },
  { name: 'VAMPIRE LIFE STEAL', type: 'ATTACK', count: 1, costET: 1, desc: 'On successful attack, steals 1 ET and 10 HP from an opponent of your choice for 3 turns.' },
  { name: 'DRAIN', type: 'ATTACK', count: 2, costET: 1, desc: 'Steals all opponent Energy Tokens.' },
  { name: 'VITALITY GAIN V30', type: 'HEAL', count: 2, costET: 0, desc: '+30 HP vitality surge.' },
  { name: 'VITALITY GAIN V40', type: 'HEAL', count: 2, costET: 0, minLevel: 3, desc: '+40 HP vitality surge or level up to Level 4 (Requires Level 3+).' },
  { name: 'HEAL H40', type: 'HEAL', count: 2, costET: 0, desc: 'Restores +40 HP.' },
  { name: '+DEFENCE D5', type: 'DEFENSE', count: 4, costET: 0, desc: '+5 Defense points.' },
  { name: '+DEFENCE D10', type: 'DEFENSE', count: 4, costET: 0, desc: '+10 Defense points.' },
  { name: '+DEFENCE D15', type: 'DEFENSE', count: 4, costET: 0, desc: '+15 Defense points.' },
  { name: '+DEFENCE D20', type: 'DEFENSE', count: 4, costET: 0, desc: '+20 Defense points.' },
  { name: 'X-CHANGE FULL', type: 'OTHERS', count: 2, costET: 0, desc: 'Exchange cards with all opponents.' },
  { name: 'FIRE INFERNO LOCK', type: 'ATTACK', count: 1, costET: 1, desc: 'Burns with spreading flames (-20 HP, spreads to neighbors, must roll doubles to extinguish, -5 HP/turn).' },
];

export const KONTROLA_ACTION_CARDS = ACTION_CARDS_PREMIUM;

export function shuffle(array) {
  let currentIndex = array.length, randomIndex;
  const arr = [...array];
  while (currentIndex !== 0) {
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;
    [arr[currentIndex], arr[randomIndex]] = [arr[randomIndex], arr[currentIndex]];
  }
  return arr;
}

// Trading system for Soul Alliance
export const tradeWithAlly = (traderState, recipientState, tradeData) => {
  if (!traderState.allianceId || traderState.allianceId !== recipientState.id) {
    return { success: false, log: 'No Soul Alliance exists between these players.' };
  }

  if (!tradeData) {
    return { success: false, log: 'Invalid trade data.' };
  }

  let log = '';
  const updatedTrader = { ...traderState };
  const updatedRecipient = { ...recipientState };

  // Trade REVIVE card
  if (tradeData.type === 'REVIVE') {
    // Check if trader has REVIVE card in hand
    const reviveIndex = updatedTrader.actionCardsHand?.findIndex(c => c.name.includes('REVIVE'));
    if (reviveIndex === -1 || reviveIndex === undefined) {
      return { success: false, log: `${updatedTrader.name} does not have a REVIVE card to trade.` };
    }

    // Transfer REVIVE card from trader to recipient
    updatedTrader.actionCardsHand = [...(updatedTrader.actionCardsHand || [])];
    const reviveCard = updatedTrader.actionCardsHand[reviveIndex];
    updatedTrader.actionCardsHand.splice(reviveIndex, 1);
    updatedRecipient.actionCardsHand = [...(updatedRecipient.actionCardsHand || [])];
    updatedRecipient.actionCardsHand.push(reviveCard);

    log = `🤝 REVIVE TRADE: ${updatedTrader.name} traded REVIVE card to ${updatedRecipient.name}!`;
    return { success: true, log, updatedTrader, updatedRecipient };
  }

  // Trade Energy Tokens
  if (tradeData.type === 'ENERGY_TOKENS' && typeof tradeData.amount === 'number') {
    const amount = Math.max(0, tradeData.amount);

    if (updatedTrader.energyTokens < amount) {
      return { success: false, log: `${updatedTrader.name} does not have ${amount} Energy Tokens to trade.` };
    }

    // Transfer Energy Tokens
    updatedTrader.energyTokens -= amount;
    updatedRecipient.energyTokens = (updatedRecipient.energyTokens || 0) + amount;

    log = `⚡ ENERGY TOKEN TRADE: ${updatedTrader.name} traded ${amount} Energy Token${amount !== 1 ? 's' : ''} to ${updatedRecipient.name}!`;
    return { success: true, log, updatedTrader, updatedRecipient };
  }

  return { success: false, log: 'Invalid trade type.' };
};

// Validates whether an action card is an actual defense card (guards against null, 'SKIP', 'none', empty objects)
export const isValidDefenseCard = (card) => {
  if (!card) return false;
  if (typeof card === 'string') {
    const s = card.trim().toUpperCase();
    if (!s || s === 'NONE' || s === 'SKIP' || s === 'NULL' || s === 'UNDEFINED' || s === '[OBJECT OBJECT]') return false;
    return ['SHIELD', 'DEFENCE', 'DEFENSE', 'BOOMERANG', 'DODGE', '+DEF', 'ANIME EXPRESS', 'FLYER', 'MISDIRECT'].some(kw => s.includes(kw));
  }
  if (typeof card === 'object') {
    const name = (card.name || card.id || card.title || '').trim().toUpperCase();
    if (!name || name === 'NONE' || name === 'SKIP' || name === 'NULL' || name === 'UNDEFINED') return false;
    if (card.type && (card.type.toUpperCase() === 'DEFENSE' || card.type.toUpperCase() === 'DEFENCE')) return true;
    return ['SHIELD', 'DEFENCE', 'DEFENSE', 'BOOMERANG', 'DODGE', '+DEF', 'ANIME EXPRESS', 'FLYER', 'MISDIRECT'].some(kw => name.includes(kw));
  }
  return false;
};

// Validates whether a character or state has Poison weakness
// Official GDD: All Characters with Poison Weakness suffer -10 HP on first initial Poison attack
// Characters with Poison Weakness: CHYNAMAN aka CHYNA, KIKO, Kat (Katsumi), Bee, Pooch (Poochi)
export const hasPoisonWeakness = (charOrState) => {
  if (!charOrState) return false;
  const isZombie = Boolean(charOrState.isZombie || (charOrState.poisonCount >= 5) || (charOrState.poisonCards >= 5));
  if (isZombie || charOrState.flyerNoWeakness) return false;

  const rawWeakness = typeof charOrState.weakness === 'string'
    ? charOrState.weakness
    : (charOrState.weakness?.type || '');
  const defWeakness = String(rawWeakness || '').toLowerCase();
  if (defWeakness.includes('poison')) return true;

  const charKey = String(charOrState.characterId || charOrState.id || charOrState.name || '').toLowerCase();
  return ['chynaman', 'chyna', 'kiko', 'pooch', 'poochi', 'kat', 'katsumi', 'bee'].some(k => charKey.includes(k));
};

export const generateDeck = (isPremium = false, playerCount = 2) => {
  const baseBlueprint = isPremium ? ACTION_CARDS_PREMIUM : ACTION_CARDS_BASIC;
  // Per official rules: SOUL ALLIANCE is only available in 3+ player matches.
  // ABANDON can only be used when in a Soul Alliance, so both are excluded in 2-player games.
  const isTwoPlayer = Number(playerCount) <= 2;
  const blueprint = isTwoPlayer
    ? baseBlueprint.filter(card => card.name !== 'SOUL ALLIANCE' && card.name !== 'ABANDON')
    : baseBlueprint;

  let deck = [];
  blueprint.forEach(card => {
    const count = card.count || 1;
    for (let i = 0; i < count; i++) {
      deck.push({
        ...card,
        id: `${card.name.replace(/\s+/g, '_')}_${Math.random().toString(36).substring(2, 9)}`
      });
    }
  });
  return shuffle(deck);
};

export const dealInitialHands = (deck, playerIds) => {
  const hands = {};
  const currentDeck = [...deck];
  playerIds.forEach(id => {
    hands[id] = currentDeck.splice(0, 10);
  });
  return { updatedDeck: currentDeck, hands };
};

export const rollDice = (count = 1) => {
  let total = 0;
  let rolls = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(Math.random() * 6) + 1;
    rolls.push(r);
    total += r;
  }
  return { total, rolls };
};

// Authoritative turn resolution
export const resolveTurn = (actionCard, attackerChar, attackerState, defenderState, attackSelectionName = null, precalculatedRolls = null, gameState = null) => {
  if (!actionCard) {
    return { log: 'Combat error: no action card provided.', newAttackerState: attackerState, newDefenderState: defenderState };
  }

  // Helper function to calculate shield damage absorption
  const calculateShieldDamage = (incomingDamage, shieldHP) => {
    // Shield reduces damage by its remaining HP, then breaks if depleted
    const damageToShield = Math.min(incomingDamage, shieldHP);
    const remainingDamage = Math.max(0, incomingDamage - damageToShield);
    const shieldHPAfter = Math.max(0, shieldHP - damageToShield);
    const shieldBroken = shieldHPAfter === 0;

    return {
      damageToShield,
      remainingDamage,
      shieldHPAfter,
      shieldBroken
    };
  };

  const cardName = (typeof actionCard === 'string' ? actionCard : (actionCard?.name || '')).toUpperCase();
  const cardType = (typeof actionCard === 'object' && actionCard?.type) ? actionCard.type : (
    ['ATTACK', 'LIGHTNING', 'FIRE', 'BACK STAB'].some(kw => cardName.includes(kw)) ? 'ATTACK' : 'OTHERS'
  );
  const selectedUpper = (attackSelectionName || '').toUpperCase();
  let log = `${attackerState.name} played ${typeof actionCard === 'string' ? actionCard : (actionCard?.name || 'Action Card')}.`;
  let damage = 0;
  let heal = 0;
  let shieldGain = 0;
  let aoeDamage = 0;
  let aoeSplitDamage = false;
  let stealActionCard = false;
  let revealTargetHand = false;
  let isSuccessfulAttack = false;
  let boomerangReflected = false;
  let wasRedirected = false;
  let wasFullDodged = false;

  let newAttackerState = { ...attackerState };
  let newDefenderState = defenderState ? { ...defenderState } : null;

  const rawDefWeakness = typeof newDefenderState?.weakness === 'string'
    ? newDefenderState.weakness
    : (newDefenderState?.weakness?.type || '');
  const defWeakness = String(rawDefWeakness || '').toLowerCase();

  // Dice Rolls
  const attackerRoll = precalculatedRolls?.attackerRoll || rollDice(2);
  const defenderRoll = precalculatedRolls?.defenderRoll || rollDice(2);
  const kRoll = precalculatedRolls?.kRoll || rollDice(1);
  const dRoll = precalculatedRolls?.dRoll || rollDice(1);

  // Process Defender's Played Card (if any) during Preparation Window
  const hasValidDefCard = isValidDefenseCard(precalculatedRolls?.defenseCard);
  const defCard = hasValidDefCard ? precalculatedRolls.defenseCard : null;
  let wasImmuneFire = false;
  if (newDefenderState) {
    if (!defCard) {
      // Defender selected NO defense card (or skipped defense)
      // Strictly clear any residual reactive defense flags on defender so traps/counters never trigger falsely
      newDefenderState.hasCounter = false;
      newDefenderState.hasBoomerang = false;
      newDefenderState.hasDodge = false;
      newDefenderState.hasDefendBasic = false;
      if ((newDefenderState.shield || 0) <= 0) {
        newDefenderState.hasBasicShield = false;
        newDefenderState.hasAdvanceShield = false;
        newDefenderState.hasFireShield = false;
        newDefenderState.immuneFire = false;
      } else if (!newDefenderState.hasFireShield) {
        newDefenderState.immuneFire = false;
      }
      newDefenderState.hasMisdirect = false;
      newDefenderState.dodgeCardName = null;
      newDefenderState.flyerNoWeakness = false;
    } else {
      const dName = (typeof defCard === 'string' ? defCard : (defCard?.name || '')).toUpperCase();
      log += ` [Defender played ${typeof defCard === 'string' ? defCard : (defCard?.name || 'Defense Card')}]`;
      // 1. SHIELD CARDS (Shield Basic +25HP, Shield Advance +100HP, Shield Sacred Protection, Shield Fire +50HP)
      if (dName.includes('SHIELD')) {
        let gain = 25;
        if (dName.includes('SACRED')) {
          gain = 100;
          newDefenderState.sacredProtection = true;
          newDefenderState.poisonCount = 0;
          newDefenderState.poisonCards = 0;
          newDefenderState.burnCount = 0;
          newDefenderState.burnTurns = 0;
          newDefenderState.isBurning = false;
          log += ` ✨ Sacred Protection active: removes/negates poison, burns & status effects for 1 turn!`;
        } else if (dName.includes('100HP') || dName.includes('ADVANCE')) {
          gain = 100;
          newDefenderState.hasAdvanceShield = true;
        } else if (dName.includes('50HP') || dName.includes('FIRE')) {
          gain = 50;
          newDefenderState.hasFireShield = true;
          newDefenderState.immuneFire = true;
        } else if (dName.includes('25') || dName.includes('BASIC')) {
          gain = 25;
          newDefenderState.hasBasicShield = true;
        }
        else if (dName.includes('20')) gain = 20;

        newDefenderState.shield = (newDefenderState.shield || 0) + gain;
        log += ` 🛡️ Shield active! +${gain} barrier points.`;
      } else if (dName.includes('BOOMERANG')) {
        newDefenderState.hasBoomerang = true;
        log += ` 🪃 Boomerang Trap set! (Will reflect 100% on clash defense win).`;
      } else if (dName.includes('DEFENCE') && dName.includes('COUNTER')) {
        newDefenderState.hasCounter = true;
        log += ` ⚔️ DEFENCE - COUNTER active! (0% damage taken, reflect 25% back to attacker).`;
      } else if (dName.includes('DODGE')) {
        newDefenderState.hasDodge = true;
        newDefenderState.dodgeCardName = typeof defCard === 'string' ? defCard : (defCard?.name || 'DODGE - BASIC');
        log += ` 💨 ${newDefenderState.dodgeCardName} prepared!`;
      } else if (dName.includes('FULL GUARD')) {
        newDefenderState.hasDodge = true;
        newDefenderState.dodgeCardName = 'DEFENCE FULL GUARD';
        newDefenderState.shield = (newDefenderState.shield || 0) + 50;
        log += ` 🛡️ DEFENCE FULL GUARD active! Roll doubles to evade attack (50% dmg vs Blitz).`;
      } else if (dName.includes('+DEFENCE') || dName.startsWith('+DEF') || dName.includes(' D20') || dName.includes(' D15') || dName.includes(' D10') || dName.includes(' D5')) {
        let bonus = 20;
        if (dName.includes('D5')) bonus = 5;
        else if (dName.includes('D10')) bonus = 10;
        else if (dName.includes('D15')) bonus = 15;
        else if (dName.includes('D20')) bonus = 20;

        newDefenderState.shield = (newDefenderState.shield || 0) + bonus;
        log += ` 🛡️ +DEFENCE active! +${bonus} shield barrier.`;
      } else if (dName.includes('DEFENCE') && dName.includes('BASIC')) {
        newDefenderState.hasDefendBasic = true;
        log += ` 🛡️ DEFENCE BASIC active! Incoming damage will be reduced by 25%.`;
      } else if (dName.includes('ANIME EXPRESS') || dName.includes('FLYER')) {
        // ANIME EXPRESS TV: No Weakness Shield for one turn
        newDefenderState.flyerNoWeakness = true;
        log += ` 📺 ANIME EXPRESS TV played! ${newDefenderState.name} is immune to weaknesses for this turn!`;
      }
    }
  }

  const defenderChar = defenderState ? (KONTROLA_CHARACTERS[defenderState.id] || KONTROLA_CHARACTERS[defenderState.characterId] || defenderState) : null;
  const isAttackerZombie = Boolean(newAttackerState.isZombie || attackerChar?.isZombie || attackerState?.isZombie || (newAttackerState.poisonCount >= 5) || (newAttackerState.poisonCards >= 5) || (attackerState?.poisonCards >= 5));
  const isDefenderZombie = Boolean(newDefenderState?.isZombie || defenderChar?.isZombie || defenderState?.isZombie || (newDefenderState?.poisonCount >= 5) || (newDefenderState?.poisonCards >= 5) || (defenderState?.poisonCards >= 5));

  // Initialize Zombie weakness to Lightning and Fire if character is in Zombie state
  if (isDefenderZombie && newDefenderState) {
    newDefenderState.isZombie = true;
    if (newDefenderState.weakness !== 'Lightning and Fire') {
      if (!newDefenderState.preZombieWeakness) newDefenderState.preZombieWeakness = newDefenderState.weakness;
      newDefenderState.weakness = 'Lightning and Fire';
    }
  }
  if (isAttackerZombie && newAttackerState) {
    newAttackerState.isZombie = true;
    if (newAttackerState.weakness !== 'Lightning and Fire') {
      if (!newAttackerState.preZombieWeakness) newAttackerState.preZombieWeakness = newAttackerState.weakness;
      newAttackerState.weakness = 'Lightning and Fire';
    }
  }

  const selectedMoveUpper = (attackSelectionName || '').toUpperCase();
  const isKontrolMove = cardName.includes('KONTROL') || selectedMoveUpper.includes('KONTROL');
  const isBlitzMove = cardName.includes('BLITZ') || selectedMoveUpper.includes('BLITZ');

  // 1. KONTROL ABILITY / CARD
  if (isKontrolMove && newDefenderState) {
    // Fate #21: No Kontrol permanently bans Kontrol Cards for the match
    if (newAttackerState.noKontrol) {
      log += ` 🚫 NO KONTROL Fate Card active! ${newAttackerState.name} is permanently banned from using Kontrol Cards.`;
      return { newAttackerState, newDefenderState, log, cardBlocked: true };
    }

    // Check cooldown BEFORE deducting ET
    if (newAttackerState.kontrolCooldown > 0) {
      log += ` ⏸️ KONTROL on cooldown! ${newAttackerState.kontrolCooldown} more turn(s) before available.`;
      return { newAttackerState, newDefenderState, log, cardBlocked: true };
    }

    // Check usage limit BEFORE deducting ET
    if (newAttackerState.kontrolUsesLeft <= 0) {
      log += ` ⏸️ KONTROL limit reached for this match (Max 2/match)!`;
      return { newAttackerState, newDefenderState, log, cardBlocked: true };
    }

    // Check ET cost (3 ET required per Rules line 39)
    if ((newAttackerState.energyTokens || 0) < 3) {
      log += ` ⚠️ KONTROL requires 3 Energy Tokens! You have ${newAttackerState.energyTokens || 0} ET. Cannot activate.`;
      return { newAttackerState, newDefenderState, log, cardBlocked: true };
    }

    // Deduct 3 ET only after all preconditions pass
    newAttackerState.energyTokens = Math.max(0, (newAttackerState.energyTokens || 0) - 3);

    if (isDefenderZombie) {
      log += ` ⏸️ Kontrol fails! Zombies are mindless and cannot be controlled.`;
      newAttackerState.kontrolUsesLeft = Math.max(0, newAttackerState.kontrolUsesLeft - 1);
      newAttackerState.kontrolCooldown = 5;
      return { newAttackerState, newDefenderState, log };
    } else {
      // Official Rule: Controller rolls 1d6 and must roll HIGHER than opponent's Mind Strength
      // If tie, re-roll (best of 3)
      // Queeny has +2 bonus to rolls, Magical creatures have +1 to their Mind Strength defense

      let controllerRoll = kRoll.total;
      let targetMindStrength = newDefenderState.mind || 3;

      // Apply Queeny +2 psychic bonus if attacker is Queeny
      if (newAttackerState.characterId === 'queeny') {
        controllerRoll += 2;
        log += ` 🧠 Queeny's +2 Psychic Bonus applied!`;
      }

      // Apply +1 Mind defense for magical creatures
      if (['kiko', 'poochi', 'shroomy'].includes(newDefenderState.characterId)) {
        targetMindStrength += 1;
        log += ` 🧠 Magical creature +1 Mind defense applied!`;
      }

      let rollCount = 1;
      let success = false;
      let finalRoll = controllerRoll;

      log += ` 🎲 Kontrol Roll ${rollCount}: Controller rolled ${controllerRoll} vs Mind Strength ${targetMindStrength}.`;

      // Handle ties with re-rolls (best of 3)
      while (rollCount < 3 && controllerRoll === targetMindStrength) {
        log += ` 🎲 TIE detected! Re-rolling...`;
        rollCount++;
        const newKRoll = rollDice(1);
        controllerRoll = newKRoll.total;
        if (newAttackerState.characterId === 'queeny') controllerRoll += 2;
        finalRoll = controllerRoll;
        log += ` 🎲 Kontrol Roll ${rollCount}: Controller rolled ${controllerRoll} vs Mind Strength ${targetMindStrength}.`;
      }

      // Check if controller won (rolled higher than Mind Strength)
      if (finalRoll > targetMindStrength) {
        log += ` ✅ Kontrol SUCCESS! ${controllerRoll} > ${targetMindStrength}! ${newDefenderState.name} is mind-controlled!`;
        success = true;
      } else {
        log += ` ❌ Kontrol FAILED! ${controllerRoll} ≤ ${targetMindStrength}. ${newDefenderState.name} resisted mind control!`;
        success = false;
      }

      // Decrement usage counter and set cooldown (always, even on failure)
      newAttackerState.kontrolUsesLeft = Math.max(0, newAttackerState.kontrolUsesLeft - 1);
      newAttackerState.kontrolCooldown = 5; // 5-turn cooldown per official rules

      // KONTROL Options: Choose to force alternate target OR steal 1 action card (only if successful)
      if (success) {
        const playerCount = gameState?.players?.length || 2;
        // In 2-player matches, only Option B (Steal Card) is valid since there are no other players to attack
        const choice = playerCount > 2 ? (Math.random() > 0.5 ? 'A' : 'B') : 'B';
        if (choice === 'A') {
          // Option A: Opponent must attack another player next turn
          newDefenderState.kontrolForceAlternateTarget = true;
          log += ` 🧠 KONTROL OPTION A: ${newDefenderState.name} MUST attack another player next turn!`;
        } else {
          // Option B: Steal 1 random Action Card from opponent
          stealActionCard = true;
          log += ` 🧠 KONTROL OPTION B: Steal Action Card activated!`;
        }
      }
    }

    // Return early since Kontrol doesn't deal damage
    return { newAttackerState, newDefenderState, log, stealActionCard };
  }
  // 2. SAIGO NO BLITZ (200 AP)
  else if (isBlitzMove) {
    // Official Rule: Requires HP <= 50 AND 5 Energy Tokens
    // Fate #20: NO BLITZ permanently bans Blitz Cards for the match
    if (newAttackerState.noBlitz) {
      log += ` 🚫 NO BLITZ Fate Card active! ${newAttackerState.name} is permanently banned from using Blitz Cards.`;
      return { newAttackerState, newDefenderState, log, cardBlocked: true };
    }

    // Check cooldown
    if (newAttackerState.blitzCooldown > 0) {
      log += ` ⚡ BLITZ on cooldown! ${newAttackerState.blitzCooldown} more turn(s) before available.`;
      return { newAttackerState, newDefenderState, log };
    }

    // Check usage limit (Max 2 per match)
    if (newAttackerState.blitzUsesLeft <= 0) {
      log += ` ⚡ BLITZ limit reached for this match (Max 2/match)!`;
      return { newAttackerState, newDefenderState, log };
    }

    // Check HP requirement (must be <= 50 per Nov 4 feedback Line 17)
    if (newAttackerState.hp > 50) {
      log += ` ⚡ BLITZ requires HP ≤ 50! Current HP: ${newAttackerState.hp}. Cannot activate.`;
      return { newAttackerState, newDefenderState, log };
    }

    // Check ET requirement (requires 5 ET)
    if (newAttackerState.energyTokens < 5) {
      log += ` ⚡ BLITZ requires 5 Energy Tokens! You have ${newAttackerState.energyTokens} ET. Cannot activate.`;
      return { newAttackerState, newDefenderState, log };
    }

    // Deduct 5 ET cost
    newAttackerState.energyTokens = Math.max(0, (newAttackerState.energyTokens || 0) - 5);

    // Sacrifice 50% of current HP
    const selfSacrifice = Math.floor(newAttackerState.hp * 0.5);
    newAttackerState.hp = Math.max(1, newAttackerState.hp - selfSacrifice);

    // Blitz deals 200 AP damage
    const blitzDamage = 200;

    // Decrement usage counter (limited to 2 uses per match)
    newAttackerState.blitzUsesLeft = Math.max(0, newAttackerState.blitzUsesLeft - 1);
    // No cooldown per official rules, but limited to 2 uses total per match

    if (newDefenderState) {
      if ((newDefenderState.immortalTurns || 0) > 0) {
        log += ` ⚡ SAIGO NO BLITZ unleashed! ${newAttackerState.name} sacrificed ${selfSacrifice} HP, but 🛡️✨ IMMORTAL protected ${newDefenderState.name} (0 damage)!`;
      } else {
        // One vs. One: Single target takes full 200 AP
        newDefenderState.hp = Math.max(0, newDefenderState.hp - blitzDamage);
        log += ` ⚡ SAIGO NO BLITZ unleashed! ${newAttackerState.name} sacrificed ${selfSacrifice} HP and dealt 200 AP to ${newDefenderState.name}!`;
      }
    } else {
      // One vs. All: 200 AP is split equally among all defending players
      log += ` ⚡ SAIGO NO BLITZ unleashed! ${newAttackerState.name} sacrificed ${selfSacrifice} HP and released 200 AP Area-of-Effect blast!`;
      aoeDamage = 200; // Send to UI with splitting flag
      aoeSplitDamage = true; // Flag to indicate damage should be split equally
    }
  }
  // 3. ATTACK CARDS (With Character Combat Moves or Standalone Elemental Spells)
  else if (cardType === 'ATTACK') {
    if (cardName === 'BOOMERANG FULL') {
      newAttackerState.hasBoomerang = true;
      log += ` Boomerang Trap set! Next successful attack against you will be reflected 100%.`;
      return { newAttackerState, newDefenderState, log };
    } else if (cardName.includes('MISDIRECT')) {
      // MISDIRECT: 2d6 vs 2d6 Clash
      // On win: grants attack redirection capability
      // On failure: attacking player takes -20 HP penalty
      const misAttackerRoll = attackerRoll?.total || 0;
      const misDefenderRoll = defenderRoll?.total || 0;
      const misdirectWin = misAttackerRoll > misDefenderRoll;
      if (misdirectWin) {
        newAttackerState.canRedirectAttack = true;
        log += ` 🪞 MISDIRECT SUCCESS! (${misAttackerRoll} vs ${misDefenderRoll}). ${newAttackerState.name} can redirect opponent's pending attack!`;
        return { newAttackerState, newDefenderState, log, triggerRedirectModal: true };
      } else {
        newAttackerState.hp = Math.max(0, newAttackerState.hp - 20);
        log += ` 🪞 MISDIRECT FAILED! (${misAttackerRoll} vs ${misDefenderRoll}). ${newAttackerState.name} suffered -20 HP failure backlash!`;
        return { newAttackerState, newDefenderState, log, misdirectFailed: true };
      }
    }

    let baseAP = 15;
    let attackElement = isAttackerZombie ? 'Poison' : 'Physical';
    let resolvedAttackMeta = null;

    if (cardName.includes('LIGHTNING')) {
      baseAP = cardName.includes('X2') ? 20 : 10;
      attackElement = 'Lightning';
      log += ` [${cardName}: Elemental Lightning strike dealing ${baseAP} AP]`;
    } else if (cardName.includes('POISON')) {
      const isX2 = cardName.includes('X2');
      baseAP = isX2 ? 20 : 10;
      attackElement = 'Poison';
      log += ` [${cardName}: Elemental Poison strike dealing ${baseAP} AP]`;
    } else if (cardName.includes('BACK STAB')) {
      baseAP = 35;
      attackElement = 'Shadow';
      const isBetrayal = (newAttackerState.allianceId && newAttackerState.allianceId === newDefenderState?.id) ||
                         (newAttackerState.relationshipPartnerId && newAttackerState.relationshipPartnerId === newDefenderState?.id);
      if (isBetrayal) {
        const oldRelType = newAttackerState.relationshipType || 'ALLIANCE';
        newAttackerState.allianceId = null;
        newAttackerState.canTradeWithAlliance = false;
        newAttackerState.relationshipType = 'INDEPENDENT';
        newAttackerState.relationshipPartnerId = null;
        newAttackerState.relationshipRole = null;
        if (newDefenderState) {
          newDefenderState.allianceId = null;
          newDefenderState.canTradeWithAlliance = false;
          newDefenderState.relationshipType = 'INDEPENDENT';
          newDefenderState.relationshipPartnerId = null;
          newDefenderState.relationshipRole = null;
        }
        log += ` 🗡️ BACK STAB BETRAYAL! ${newAttackerState.name} terminated their ${oldRelType} with ${newDefenderState?.name || 'their partner'} and launched an ambush! (Evaded -40 HP penalty with BACK STAB)`;
      } else {
        log += ` 🗡️ [BACK STAB: Shadow ambush dealing ${baseAP} AP]`;
      }
    } else if (
      (newAttackerState.allianceId && newDefenderState && newAttackerState.allianceId === newDefenderState.id) ||
      (newAttackerState.relationshipPartnerId && newDefenderState && newAttackerState.relationshipPartnerId === newDefenderState.id && ['ALLIANCE', 'SERVANT', 'MERCENARY'].includes(newAttackerState.relationshipType))
    ) {
      // Breaking alliance/servitude by attacking ally/master without a BACK STAB or ABANDON card
      const playerHand = newAttackerState.actionCardsHand || gameState?.hands?.[newAttackerState.id] || [];
      const hasProperCard = playerHand.some(c => {
        const cName = (typeof c === 'string' ? c : (c?.name || c?.id || '')).toUpperCase();
        return cName.includes('BACK STAB') || cName.includes('BACKSTAB') || cName.includes('ABANDON');
      });

      const oldRelType = newAttackerState.relationshipType || 'ALLIANCE';
      newAttackerState.allianceId = null;
      newAttackerState.canTradeWithAlliance = false;
      newAttackerState.relationshipType = 'INDEPENDENT';
      newAttackerState.relationshipPartnerId = null;
      newAttackerState.relationshipRole = null;
      if (newDefenderState) {
        newDefenderState.allianceId = null;
        newDefenderState.canTradeWithAlliance = false;
        newDefenderState.relationshipType = 'INDEPENDENT';
        newDefenderState.relationshipPartnerId = null;
        newDefenderState.relationshipRole = null;
      }

      if (!hasProperCard) {
        newAttackerState.hp = Math.max(0, newAttackerState.hp - 40);
        log += ` 💔 ${oldRelType} BROKEN! ${newAttackerState.name} attacked their ${oldRelType} partner without an ABANDON or BACK STAB card and suffered a -40 HP penalty! (HP: ${newAttackerState.hp})`;
        if (newAttackerState.hp <= 0) {
          newAttackerState.isDefeated = true;
          log += ` 💀 ${newAttackerState.name} succumbed to the betrayal penalty and was eliminated!`;
        }
      } else {
        log += ` 🗡️ ${newAttackerState.name} broke their ${oldRelType} with an authorized Action Card in hand, evading the -40 HP penalty!`;
      }
    } else if (cardName.includes('FIRE FLAME')) {
      const isX2 = cardName.includes('X2');
      baseAP = isX2 ? 20 : 10;
      attackElement = 'Fire';

      const rolledDoubles = !!(attackerRoll?.rolls && attackerRoll.rolls.length >= 2 && attackerRoll.rolls[0] === attackerRoll.rolls[1]);
      if (rolledDoubles) {
        log += ` [${cardName}: Rolled doubles! Critical Elemental Fire strike dealing ${baseAP} AP]`;
      } else {
        log += ` [${cardName}: Elemental Fire strike dealing ${baseAP} AP]`;
      }
    } else if (isAttackerZombie) {
      baseAP = 15; // Zombie Venom Strike (15 AP base)
      attackElement = 'Poison';
    } else if (attackSelectionName) {
      const charKey = (attackerChar?.characterId || attackerChar?.id || attackerState?.characterId || attackerState?.id || 'chynaman').toLowerCase();
      const template = KONTROLA_CHARACTERS[charKey]
        || Object.values(KONTROLA_CHARACTERS).find(c => c.name?.toLowerCase() === attackerChar?.name?.toLowerCase())
        || KONTROLA_CHARACTERS[charKey.replace('player_', '')]
        || KONTROLA_CHARACTERS.chynaman;
      const atk = attackerChar?.attacks?.[attackSelectionName]
        || template?.attacks?.[attackSelectionName]
        || Object.entries(attackerChar?.attacks || {}).find(([k]) => k.toUpperCase() === selectedUpper)?.[1]
        || Object.entries(template?.attacks || {}).find(([k]) => k.toUpperCase() === selectedUpper)?.[1]
        || (attackerChar?.characterCardMoves || []).find(m => (m.name || '').toUpperCase() === selectedUpper)
        || Object.values(KONTROLA_CHARACTERS).flatMap(c => Object.entries(c.attacks || {})).find(([k]) => k.toUpperCase() === selectedUpper)?.[1];
      if (atk) {
        resolvedAttackMeta = atk;
        attackElement = atk.element || 'Physical';
        const isDiceMult = atk.dice > 0 || atk.type === 'dice_mult' || selectedUpper.includes(' PER ') || Boolean(atk.multiplier);
        if (isDiceMult) {
          let multiplier = Number(atk.ap || atk.multiplier || atk.baseAP || 5);
          if (cardName.includes('ATTACK X2') || cardName.includes('ATK X2')) {
            multiplier *= 2;
          }
          const multVal = typeof dRoll === 'number' ? dRoll : (dRoll?.total != null ? Number(dRoll.total) : (dRoll?.rolls?.[0] != null ? Number(dRoll.rolls[0]) : null));
          const multRoll = (multVal && multVal > 0) ? multVal : (Number(attackerRoll?.rolls?.[0]) || (Math.floor(Math.random() * 6) + 1));
          baseAP = multRoll * multiplier;
          log += ` [${attackSelectionName}: ${multRoll} × ${multiplier} AP = ${baseAP} AP]`;
        } else {
          baseAP = Number(atk.ap || atk.baseAP || 25);
          if (cardName.includes('ATTACK X2') || cardName.includes('ATK X2')) {
            baseAP *= 2;
          }
        }
      }
    }

    // Identify Magic & Poison elemental attacks (Shroomy's Poppers Per Pop, MS Bomba, Soul Snatcher, etc.)
    const isMagicAndPoisonAtk = Boolean(
      (attackElement && (attackElement.includes('&') || attackElement.toLowerCase().includes('and')) && attackElement.toLowerCase().includes('magic') && attackElement.toLowerCase().includes('poison')) ||
      (attackSelectionName || '').toUpperCase().includes('POPPERS') ||
      (attackSelectionName || '').toUpperCase().includes('BOMBA') ||
      (attackSelectionName || '').toUpperCase().includes('SNATCHER')
    );

    // Clash Contest: Attacker 2 dice vs Defender 2 dice
    // Apply any dice penalties (e.g., from FREEZE cards)
    let adjustedAttackerRoll = attackerRoll?.total || 0;
    let adjustedDefenderRoll = defenderRoll?.total || 0;

    if (newDefenderState?.dicePenalty) {
      adjustedDefenderRoll = Math.max(0, adjustedDefenderRoll - newDefenderState.dicePenalty);
      log += ` ❄️ FREEZE penalty: -${newDefenderState.dicePenalty} to defender roll! (${defenderRoll?.total || 0} - ${newDefenderState.dicePenalty} = ${adjustedDefenderRoll})`;
      newDefenderState.dicePenalty = 0; // Penalty consumed for this clash
    }

    if (newAttackerState?.dicePenalty) {
      adjustedAttackerRoll = Math.max(0, adjustedAttackerRoll - newAttackerState.dicePenalty);
      log += ` ❄️ FREEZE penalty: -${newAttackerState.dicePenalty} to attacker roll! (${attackerRoll?.total || 0} - ${newAttackerState.dicePenalty} = ${adjustedAttackerRoll})`;
      newAttackerState.dicePenalty = 0; // Penalty consumed for this clash
    }

    const isSuperMove = cardName.includes('SUPER') || selectedUpper.includes('SUPER') || Boolean(resolvedAttackMeta?.isSuper);
    const luckyStrikeTriggered = Boolean(newAttackerState?.luckyStrike) && !isSuperMove;
    if (luckyStrikeTriggered) {
      newAttackerState.luckyStrike = false;
      log += ` 🍀 LUCKY STRIKE activated! ${newAttackerState.name} automatically wins the clash!`;
    }

    const isClashTie = !luckyStrikeTriggered && adjustedAttackerRoll === adjustedDefenderRoll;
    const atkWin = luckyStrikeTriggered || (!isClashTie && adjustedAttackerRoll > adjustedDefenderRoll);
    isSuccessfulAttack = atkWin;
    if (!luckyStrikeTriggered) {
      log += ` Clash: Attacker ${adjustedAttackerRoll} vs Defender ${adjustedDefenderRoll}.`;
    }

    if (isClashTie) {
      // Per the official rules: a tie means both must re-roll — the DiceRoller handles this UI-side.
      // We signal the tie back so the host does NOT resolve and the dice screen stays open for a re-roll.
      log += ` ⚔️ CLASH TIED (${adjustedAttackerRoll} vs ${adjustedDefenderRoll})! Both players must re-roll!`;
      return {
        newAttackerState: attackerState,
        newDefenderState: defenderState,
        log,
        isTie: true  // signal to the host engine to not finalize — re-roll required
      };
    } else if (atkWin) {
      // DODGE BASIC: If defender has DODGE BASIC and attacker wins clash, attacker damage +25%
      // (attacker won the clash, so defender failed to evade)
      if (newDefenderState?.hasDodge && newDefenderState.dodgeCardName?.includes('BASIC')) {
        log += ` 💨 DODGE BASIC failed! ${newDefenderState.name} couldn't evade. Attacker's damage +25%!`;
        baseAP = Math.floor(baseAP * 1.25);
        newDefenderState.hasDodge = false; // Consume the dodge
      }

      let finalDamage = baseAP;
      const isDrainCard = cardName === 'DRAIN';
      const isVampireCard = cardName === 'VAMPIRE LIFE STEAL';
      const isBackStabCard = cardName === 'BACK STAB';

      if (isDrainCard) {
        finalDamage = 0; // Handled directly after Dodge/Misdirect checks
      } else if (isBackStabCard) {
        // BACK STAB: Only available in 3+ player mode with Soul Alliance active
        // Per official rules: "Back Stab is only used when Soul Alliance is available 3+ players"
        const playerCount = gameState?.players?.length || 2;
        if (playerCount <= 2) {
          log += ` ⚔️ BACK STAB cannot be used! This card is only available in 3+ player matches (currently ${playerCount} players).`;
          return { newAttackerState, newDefenderState, log, cardBlocked: true };
        }
        finalDamage = Math.max(35, baseAP || 25);
      } else if (isVampireCard) {
        finalDamage = 0; // Handled directly after Dodge/Misdirect checks
      } else if (cardName === 'FIRE INFERNO LOCK') {
        // FIRE INFERNO LOCK: -20 HP (burn applied after Fire Immunity / Dodge / Misdirect checks)
        if (newDefenderState) {
          finalDamage = 20;
        }
      }

      // SHIELD FIRE +50 HP: Win or lose, 0 damage on ANY Fire attacks (and no burn) while shield is active
      const isFireAttackForImmunity = (attackElement && attackElement.toLowerCase().includes('fire')) || cardName.includes('FIRE') || selectedUpper.includes('FIRE');
      const hasActiveFireShield = Boolean(newDefenderState?.immuneFire || (newDefenderState?.hasFireShield && (newDefenderState?.shield || 0) > 0));
      if (newDefenderState && hasActiveFireShield && isFireAttackForImmunity) {
        if (finalDamage > 0) {
          log += ` 🔥🚫 SHIELD FIRE +50 HP IMMUNITY! ${newDefenderState.name} takes 0 damage on any Fire attack!`;
        }
        finalDamage = 0;
        wasImmuneFire = true;
        if (!newDefenderState.hasFireShield || (newDefenderState.shield || 0) <= 0) {
          newDefenderState.immuneFire = false;
        }
      }

      // TRAP CONSUMPTION (Only triggers if defender actually played an active valid defense card)
      if (newDefenderState && (finalDamage > 0 || isDrainCard || isVampireCard) && defCard) {
        if (newDefenderState.hasMisdirect) {
          // MISDIRECT: Try to redirect attack to random other player or fail with -20 HP penalty
          const redirectSuccess = Math.random() > 0.4; // 60% chance to redirect

          if (redirectSuccess) {
            log += ` 🔀 MISDIRECT TRIGGERED! Attack redirected!`;
            // Attack is negated for original defender
            finalDamage = 0;
            wasRedirected = true;
          } else {
            log += ` 🪞 MISDIRECT FAILED! Defender failed redirection and takes full attack damage.`;
          }
          newDefenderState.hasMisdirect = false;
        } else if (newDefenderState.hasDodge) {
          // Check which DODGE card was used
          const dodgeCardName = (newDefenderState.dodgeCardName || 'DODGE - BASIC').toUpperCase();

          if (dodgeCardName.includes('FULL GUARD') || dodgeCardName.includes('DODGE / FULL')) {
            // DODGE FULL GUARD: Requires doubles to evade completely
            const rolledDoubles = defenderRoll?.rolls && defenderRoll.rolls.length >= 2 && defenderRoll.rolls[0] === defenderRoll.rolls[1];
            const isBlitzActive = newAttackerState.isBlitzActive || isBlitzMove || false;

            if (rolledDoubles) {
              log += ` 💨 DODGE FULL GUARD SUCCESS! Rolled doubles, evaded all damage!`;
              finalDamage = 0;
              wasFullDodged = true;
            } else if (isBlitzActive) {
              log += ` 💨 DODGE FULL GUARD partially successful vs Blitz (50% damage reduction)!`;
              finalDamage = Math.floor(finalDamage * 0.5);
            } else {
              log += ` ❌ DODGE FULL GUARD failed (no doubles), taking full damage!`;
            }
          } else if (dodgeCardName.includes('COUNTER')) {
            // DODGE - COUNTER: If lost clash, player receives total attack damage plus 25% penalty
            const penalty = Math.floor(finalDamage * 0.25);
            finalDamage += penalty;
            log += ` ❌ DODGE - COUNTER failed clash! Received total damage + 25% (+${penalty} AP penalty)!`;
          } else {
            // DODGE - BASIC: If failed, opponent's attack increases by 25%
            const penalty = Math.floor(finalDamage * 0.25);
            finalDamage += penalty;
            log += ` ❌ DODGE - BASIC failed clash! Attack increased by 25% (+${penalty} AP penalty)!`;
          }
          newDefenderState.hasDodge = false;
        } else if (newDefenderState.hasBoomerang) {
          // Attacker won the clash: defender's defense failed, Boomerang trap breaks
          log += ` 🪃 BOOMERANG FAILED! ${newDefenderState.name} lost the clash. Defense failed, taking incoming damage.`;
          newDefenderState.hasBoomerang = false;
        } else if (newDefenderState.hasCounter) {
          // Attacker won the clash: DEFENCE - COUNTER defense failed, takes full damage
          log += ` ⚔️ DEFENCE - COUNTER FAILED! ${newDefenderState.name} lost the clash. Defense failed, taking incoming damage.`;
          newDefenderState.hasCounter = false;
        } else if (newDefenderState.hasDefendBasic) {
          const absorb = Math.floor(finalDamage * 0.25);
          log += ` 🛡️ DEFENSIVE GUARD TRIGGERED! Damage reduced by 25% (${absorb} AP).`;
          finalDamage = Math.max(0, finalDamage - absorb);
          newDefenderState.hasDefendBasic = false;
        }
      }

      // Weakness Bonus (+10 AP) - only applies if attack was not negated/reflected by defense
      // Official Rule: When Zombie has a successful attack, an additional weakness penalty of -10 HP is placed on characters with weakness of Poison
      // Official Rule: When character becomes a Zombie, they gain Lightning and Fire weakness (-10 HP on first initial attack every time a successful Lightning or Fire attack is used)
      // Official Rule: Shroomy "Poppers per Pop" is a Magic and Poison attack; triggers -10 HP initial weakness if defender has Poison OR Magic weakness.
      if (newDefenderState && !newDefenderState.flyerNoWeakness) {
        const defCharKey = (newDefenderState.characterId || newDefenderState.id || newDefenderState.name || '').toLowerCase();
        const isZombieDef = Boolean(isDefenderZombie || newDefenderState.isZombie || (newDefenderState.poisonCount >= 5) || (newDefenderState.poisonCards >= 5));
        const isInitialAttack = !cardName.includes('2ND HIT') && !cardName.includes('SECOND HIT');

        const isFireAtk = (attackElement && attackElement.toLowerCase().includes('fire')) || cardName.includes('FIRE');
        const isLightningAtk = (attackElement && (attackElement.toLowerCase().includes('lightning') || attackElement.toLowerCase().includes('lighting'))) || cardName.includes('LIGHTNING') || cardName.includes('LIGHTING');
        const isPoisonAtk = (attackElement && attackElement.toLowerCase().includes('poison')) || cardName.includes('POISON');
        const isMagicAtk = (attackElement && attackElement.toLowerCase().includes('magic')) || cardName.includes('MAGIC');

        const hasPoisonWeak = hasPoisonWeakness(newDefenderState);
        const hasFireWeakness = isZombieDef || defWeakness.includes('fire') || ['shroomy', 'queeny'].some(k => defCharKey.includes(k));
        const hasLightningWeakness = isZombieDef || defWeakness.includes('lightning') || defWeakness.includes('lighting');
        const hasMagicWeakness = !isZombieDef && (defWeakness.includes('magic') || ['chynaman', 'chyna', 'bee', 'poochi', 'pooch', 'queeny'].some(k => defCharKey.includes(k)));

        let weaknessBonus = 0;
        let weaknessReason = '';

        if (isMagicAndPoisonAtk && (hasPoisonWeak || hasMagicWeakness) && isInitialAttack) {
          weaknessBonus = 10;
          weaknessReason = ` 🍄☠️✨ [MAGIC & POISON WEAKNESS] ${newDefenderState.name} is vulnerable to ${hasPoisonWeak ? 'Poison' : 'Magic'}! Suffer -10 HP initial weakness penalty!`;
          finalDamage = 0; // Exactly -10 HP initial hit total
        } else if (isZombieDef && (isFireAtk || isLightningAtk) && isInitialAttack) {
          weaknessBonus = 10;
          weaknessReason = ` 🧟⚡🔥 [ZOMBIE ${isFireAtk ? 'FIRE' : 'LIGHTNING'} WEAKNESS] ${newDefenderState.name} is in Zombie Mode and vulnerable to ${isFireAtk ? 'Fire' : 'Lightning'}! Suffered an additional -10 HP weakness penalty on the initial attack!`;
        } else if (isAttackerZombie && hasPoisonWeak && isInitialAttack) {
          weaknessBonus = 10;
          weaknessReason = ` ☠️ [ZOMBIE POISON WEAKNESS] ${newDefenderState.name} has Poison weakness! Suffer -10 HP additional weakness penalty from Zombie attack!`;
        } else if (isFireAtk && hasFireWeakness && isInitialAttack) {
          weaknessBonus = 10;
          weaknessReason = ` 🔥 [FIRE WEAKNESS] ${newDefenderState.name} has Fire weakness! Additional -10 HP weakness penalty applied!`;
        } else if (isLightningAtk && hasLightningWeakness && isInitialAttack) {
          weaknessBonus = 10;
          weaknessReason = ` ⚡ [LIGHTNING WEAKNESS] ${newDefenderState.name} has Lightning weakness! Additional -10 HP weakness penalty applied!`;
        } else if (isPoisonAtk && hasPoisonWeak && isInitialAttack) {
          weaknessBonus = 10;
          weaknessReason = ` ☠️ [POISON WEAKNESS] ${newDefenderState.name} has Poison weakness! Additional -10 HP weakness penalty applied!`;
        } else if (isMagicAtk && hasMagicWeakness && isInitialAttack) {
          weaknessBonus = 10;
          weaknessReason = ` ✨ [MAGIC WEAKNESS] ${newDefenderState.name} has Magic weakness! Additional -10 HP weakness penalty applied!`;
        } else if (attackElement && defWeakness && defWeakness.includes(attackElement.toLowerCase()) && isInitialAttack) {
          weaknessBonus = 10;
          weaknessReason = ` 🎯 [WEAKNESS TRIGGER] ${newDefenderState.name} has ${attackElement} weakness! +10 AP bonus applied!`;
        }

        if (weaknessBonus > 0 && (finalDamage > 0 || isMagicAndPoisonAtk || (isAttackerZombie && hasPoisonWeak))) {
          finalDamage += weaknessBonus;
          log += weaknessReason;
        }
      }

      // 1. Innate Basic Defense (Priority over Shield): Activates when defender rolls a total of 6 on two dice during clash phase without a defense card
      // Per official rules: "Individual Defense w/o Defense Card 10 HP less on the AP.
      // This is only activated when the player rolls a total of six from two dices, even if the player loses the battle"
      const defenderRolled6 = (defenderRoll?.total || 0) === 6;
      let innateAbsorb = 0;
      const isPoisonAttackCard = cardName.includes('POISON') || (attackElement && attackElement.toLowerCase().includes('poison')) || isAttackerZombie || isMagicAndPoisonAtk;
      if (defenderRolled6 && !defCard && finalDamage > 0 && !isPoisonAttackCard) {
        const isDiceMult = selectedUpper.includes(' PER ') || Boolean(attackerChar?.attacks?.[attackSelectionName]?.dice) || Boolean(attackerChar?.attacks?.[attackSelectionName]?.multiplier);
        const minDamage = isDiceMult ? Math.min(finalDamage, 3) : Math.min(finalDamage, 10);
        innateAbsorb = Math.max(0, Math.min(10, finalDamage - minDamage));
        finalDamage = Math.max(minDamage, finalDamage - innateAbsorb);
        log += ` 🛡️ Innate Basic Defense: Defender rolled total of 6 (${defenderRoll?.total || 6}), reducing incoming attack power by ${innateAbsorb} AP!`;
      }

      // 2. Shield Absorption: Absorbs penetrating damage before HP is reduced
      // Official Rules:
      // - "SHIELD BASIC + 25HP - Prevents all damage except poison and fire"
      // - "A successful Fire Flame attack will beat any shield defense card unless it's Shield Advance +100 HP / Shield Sacred Protection / Shield Fire +50 HP"
      let shieldAbsorbed = 0;
      const isFireAttack = (attackElement && attackElement.toLowerCase().includes('fire')) || cardName.includes('FIRE') || selectedUpper.includes('FIRE');
      const isFireFlameAttack = cardName.includes('FIRE FLAME') || cardName.includes('FIRE INFERNO') || selectedUpper.includes('FIRE FLAME') || selectedUpper.includes('FIRE INFERNO');
      const isPoisonAttack = isPoisonAttackCard;
      const hasExemptFireFlameShield = Boolean(newDefenderState?.hasAdvanceShield || newDefenderState?.sacredProtection || newDefenderState?.hasFireShield || newDefenderState?.immuneFire);
      if (newDefenderState?.shield > 0 && finalDamage > 0 && !isBackStabCard) {
        if (newDefenderState.hasBasicShield && (isFireAttack || isPoisonAttack)) {
          log += ` 🛡️🚫 SHIELD BASIC cannot block ${isFireAttack ? 'Fire' : 'Poison'} damage! ${isFireAttack ? 'Fire' : 'Poison'} bypasses basic shield!`;
        } else if (isPoisonAttack) {
          log += ` 🛡️🚫 Poison damage bypasses shield!`;
        } else if (isFireFlameAttack && !hasExemptFireFlameShield) {
          log += ` 🔥🛡️🚫 FIRE FLAME beats ${newDefenderState.name}'s shield! Only Shield Advance +100 HP, Shield Sacred Protection, or Shield Fire +50 HP can block Fire Flame!`;
        } else {
          shieldAbsorbed = Math.min(newDefenderState.shield, finalDamage);
          newDefenderState.shield -= shieldAbsorbed;
          if (newDefenderState.shield <= 0) {
            newDefenderState.hasBasicShield = false;
            newDefenderState.hasAdvanceShield = false;
            newDefenderState.hasFireShield = false;
            newDefenderState.immuneFire = false;
          }
          finalDamage -= shieldAbsorbed;
          log += ` 🛡️ Shield absorbed ${shieldAbsorbed} damage.`;
        }
      }

      // An attack that was fully redirected or evaded via DODGE FULL GUARD is NOT a successful hit
      const attackEvaded = wasRedirected || wasFullDodged || boomerangReflected;
      isSuccessfulAttack = atkWin && !attackEvaded;

      if (!attackEvaded && newDefenderState) {
        if (isDrainCard) {
          const stolen = newDefenderState.energyTokens || 0;
          newDefenderState.energyTokens = 0;
          newAttackerState.energyTokens = (newAttackerState.energyTokens || 0) + stolen;
          log += ` ⚡ DRAIN successful! Stole all ${stolen} Energy Tokens from ${newDefenderState.name}!`;
        } else if (isBackStabCard) {
          newDefenderState.shield = 0; // Bypass shield
          newDefenderState.hasBasicShield = false;
          newDefenderState.hasAdvanceShield = false;
          newDefenderState.hasFireShield = false;
          newDefenderState.immuneFire = false;
          newDefenderState.hasDefendBasic = false; // Bypass basic defense
          log += ` ⚔️ BACK STAB hit! Bypassed all defenses for ${finalDamage} AP damage!`;
        } else if (isVampireCard) {
          const isTargetImmortal = (newDefenderState.immortalTurns || 0) > 0;
          const stolenHp = isTargetImmortal ? 0 : Math.min(10, newDefenderState.hp);
          const stolenEt = Math.min(1, newDefenderState.energyTokens || 0);
          newDefenderState.hp = Math.max(0, newDefenderState.hp - stolenHp);
          newDefenderState.energyTokens = Math.max(0, (newDefenderState.energyTokens || 0) - stolenEt);
          newAttackerState.hp = Math.min(newAttackerState.maxHp || 100, newAttackerState.hp + stolenHp);
          newAttackerState.energyTokens = (newAttackerState.energyTokens || 0) + stolenEt;
          log += isTargetImmortal
            ? ` 🧛 VAMPIRE LIFE STEAL hit, but 🛡️✨ IMMORTAL blocked HP damage (0 HP stolen, ${stolenEt} ET stolen).`
            : ` 🧛 VAMPIRE LIFE STEAL hit! Stole ${stolenHp} HP and ${stolenEt} ET (1/3 turns).`;

          if (newDefenderState.sacredProtection) {
            log += ` ✨ SHIELD SACRED PROTECTION negated Vampire curse!`;
          } else {
            newDefenderState.vampireStealStack = (newDefenderState.vampireStealStack || 0) + 1;
            newDefenderState.vampireStealTurnsLeft = 2;
            newDefenderState.vampireAttackerId = newAttackerState.playerId || newAttackerState.id || attackerChar?.id || null;
            newDefenderState.vampireStealActivated = true;
            log += ` 🧛 VAMPIRE curse active for 2 more turns (3 turns total: -10 HP & -1 ET/turn)!`;
          }
        }
      }

      // Fate #31 IMMORTAL: 0 damage from all attacks for 2 turns
      if (newDefenderState && (newDefenderState.immortalTurns || 0) > 0 && !attackEvaded) {
        finalDamage = 0;
        log += ` 🛡️✨ IMMORTAL active! ${newDefenderState.name} takes 0 damage (${newDefenderState.immortalTurns} turn(s) remaining).`;
      }

      // Apply damage to defender
      if (newDefenderState) {
        finalDamage = isNaN(finalDamage) ? 0 : Math.max(0, finalDamage);
        const currentHP = Number(newDefenderState.hp) || 0;
        newDefenderState.hp = Math.max(0, currentHP - finalDamage);
        if (!attackEvaded) {
          log += ` Attack lands! ${newDefenderState.name} takes ${finalDamage} damage (Base: ${baseAP} AP` +
            (defWeakness && attackElement && defWeakness.includes(attackElement.toLowerCase()) ? ` + Weakness` : '') + `).`;
        }

        // Fate #31 IMMORTAL turn-3 penalty: if defense fails on the 3rd turn, lose 50% of current HP
        if (!attackEvaded && newDefenderState.immortalPenaltyDue) {
          const immortalLoss = Math.floor((newDefenderState.hp || 0) * 0.5);
          newDefenderState.hp = Math.max(0, (newDefenderState.hp || 0) - immortalLoss);
          newDefenderState.immortalPenaltyDue = false;
          log += ` ⚖️ IMMORTAL Turn-3 Penalty! Defense failed — ${newDefenderState.name} lost 50% HP (-${immortalLoss} HP, HP: ${newDefenderState.hp})!`;
        }

        // If Zombie is hit by Fire or Lightning -> removes 1 poison card (only on un-evaded, non-immune hit)
        let zombiePoisonCleansed = false;
        const isZombieTarget = Boolean(isDefenderZombie || newDefenderState.isZombie || (newDefenderState.poisonCount >= 5) || (newDefenderState.poisonCards >= 5));
        const isFireOrLightningAtk = ['Fire', 'Lightning'].includes(attackElement) || cardName.includes('FIRE') || cardName.includes('LIGHTNING');

        if (isZombieTarget && isFireOrLightningAtk && !attackEvaded && !(attackElement === 'Fire' && wasImmuneFire) && !(cardName.includes('FIRE') && wasImmuneFire)) {
          newDefenderState.poisonCount = Math.max(0, (newDefenderState.poisonCount || 0) - 1);
          zombiePoisonCleansed = true;
          log += ` 🔥⚡ Fire/Lightning cleansed 1 Poison card from Zombie! (Poison remaining: ${newDefenderState.poisonCount})`;
          if (newDefenderState.poisonCount < 5 && !newDefenderState.isPermanentZombie) {
            newDefenderState.hp = newDefenderState.preZombieHp || 100;
            newDefenderState.isZombie = false;
            if (newDefenderState.preZombieWeakness) {
              newDefenderState.weakness = newDefenderState.preZombieWeakness;
            }
            log += ` 🌟 ${newDefenderState.name} was cleansed of Zombie curse and restored to human form!`;
          }
        }

        // If Attacker was Zombie Venom Strike -> Defender gains 1 Poison Card (only on un-evaded hit)
        if (isAttackerZombie && !isDefenderZombie && !attackEvaded) {
          if (newDefenderState.sacredProtection) {
            log += ` ✨ SHIELD SACRED PROTECTION negated Venom Strike poison!`;
          } else {
            newDefenderState.poisonCount = (newDefenderState.poisonCount || 0) + 1;
            newDefenderState.justPoisoned = true;
            log += ` Venom Strike infected ${newDefenderState.name} with 1 Poison card!`;
          }
        }

        // If attack was POISON X1 or POISON X2 -> Defender gains poison stacks & marked justPoisoned (only on un-evaded hit)
        if (cardName.includes('POISON') && !attackEvaded) {
          if (newDefenderState.sacredProtection) {
            log += ` ✨ SHIELD SACRED PROTECTION negated Poison status!`;
          } else {
            const isX2 = cardName.includes('X2');
            const stacks = isX2 ? 2 : 1;
            newDefenderState.poisonCount = (newDefenderState.poisonCount || 0) + stacks;
            newDefenderState.justPoisoned = true;
            log += ` ☠️ Poison strike infected ${newDefenderState.name} with ${stacks} Poison card(s)! Ongoing damage starts on their next turn.`;
          }
        }

        // Apply Burn Status if Fire Flame X1/X2 or Fire Inferno Lock (only if hit landed & not immune to Fire)
        // FIRE FLAME X1: Burns opponent (-10 HP each turn until doubles are rolled)
        // FIRE FLAME X2: Burns opponent (-20 HP each turn until doubles are rolled)
        if (cardName === 'FIRE INFERNO LOCK' && !attackEvaded && !wasImmuneFire) {
          if (newDefenderState.sacredProtection) {
            log += ` 🔥🔥 FIRE INFERNO LOCK dealt 20 AP (✨ SHIELD SACRED PROTECTION negated burn status!).`;
          } else {
            newDefenderState.burnCount = (newDefenderState.burnCount || 0) + 1;
            log += ` 🔥🔥 FIRE INFERNO LOCK! Deal 20 AP and applied burn status! Must roll doubles each turn to extinguish.`;
          }
        }
        if ((cardName === 'FIRE FLAME X1' || cardName === 'FIRE FLAME X2') && !attackEvaded && !wasImmuneFire && !newDefenderState.sacredProtection) {
          const burnTier = cardName === 'FIRE FLAME X2' ? 2 : 1;
          newDefenderState.burnCount = Math.max(newDefenderState.burnCount || 0, burnTier);
          log += ` 🔥 Applied Fire Flame Burn (-${burnTier * 10} HP each turn until doubles are rolled) to ${newDefenderState.name}!`;
        } else if ((cardName === 'FIRE FLAME X1' || cardName === 'FIRE FLAME X2') && !attackEvaded && newDefenderState.sacredProtection) {
          log += ` ✨ SHIELD SACRED PROTECTION negated Fire Flame burn!`;
        }

        // Lightning effect: Client feedback Nov 14 (Official LIGHTNING Functionality):
        // LIGHTNING X1: On successful attack, defendant receives -10 HP and attacker receives another turn.
        // LIGHTNING X2: On successful attack, defendant receives -20 HP and attacker receives 2 extra turns.
        // If attack is not successful (missed, redirected, or fully dodged), nothing happens and game continues (no extra turn).
        if (cardName.includes('LIGHTNING')) {
          if (attackEvaded) {
            log += ` ⚡ Lightning attack was blocked/redirected. No extra turn awarded.`;
          } else {
            const extraTurnsAwarded = cardName.includes('X2') ? 2 : 1;
            newAttackerState.extraTurns = (newAttackerState.extraTurns || 0) + extraTurnsAwarded;
            log += ` ⚡ Lightning strike successful! ${newDefenderState.name} took -${baseAP} HP and ${newAttackerState.name} receives ${extraTurnsAwarded === 1 ? 'another turn' : '2 extra turns'}!`;

            // LIGHTNING removes 1 poison card ONLY if defender is in Zombie Mode (5+ poison cards) per client feedback Line 90
            if (!zombiePoisonCleansed && (newDefenderState.poisonCount >= 5 || newDefenderState.isZombie)) {
              newDefenderState.poisonCount = Math.max(0, newDefenderState.poisonCount - 1);
              log += ` ⚡ Lightning cleansed 1 Poison card from Zombie!`;
              if (newDefenderState.poisonCount < 5 && !newDefenderState.isPermanentZombie) {
                newDefenderState.hp = newDefenderState.preZombieHp || 100;
                newDefenderState.isZombie = false;
                if (newDefenderState.preZombieWeakness) {
                  newDefenderState.weakness = newDefenderState.preZombieWeakness;
                }
                log += ` 🌟 ${newDefenderState.name} was cleansed of Zombie curse and restored to human form!`;
              }
            }
          }
        }

        // Poochi's Lasso of Truth: Target reveals Action Cards (Vision X1 if and only if attack is successful)
        const currentAttackerChar = attackerChar || KONTROLA_CHARACTERS[newAttackerState.characterId] || {};
        const chosenMove = currentAttackerChar?.attacks?.[attackSelectionName];
        const isLassoOfTruth = Boolean(chosenMove?.revealCards) || (attackSelectionName || '').toUpperCase().includes('LASSO OF TRUTH');
        if (isLassoOfTruth && !attackEvaded) {
          revealTargetHand = true;
          log += ` 👁️ VISION X1 (LASSO OF TRUTH): ${newDefenderState.name} must reveal all Action Cards!`;
        }
      }
    } else {
      // DEFENCE - COUNTER: If defender played DEFENCE - COUNTER and won clash
      if (defCard && newDefenderState?.hasCounter) {
        const isAtkImmortal = (newAttackerState.immortalTurns || 0) > 0;
        const reflectDmg = isAtkImmortal ? 0 : Math.floor(baseAP * 0.25);
        newAttackerState.hp = Math.max(0, newAttackerState.hp - reflectDmg);
        log += isAtkImmortal
          ? ` ⚔️ DEFENCE - COUNTER TRIGGERED! 0% damage taken, 🛡️✨ IMMORTAL blocked ${Math.floor(baseAP * 0.25)} AP reflect damage on ${newAttackerState.name}!`
          : ` ⚔️ DEFENCE - COUNTER TRIGGERED! 0% damage taken, reflected ${reflectDmg} AP back to ${newAttackerState.name}!`;
        newDefenderState.hasCounter = false;
      }
      // BOOMERANG: Defender won clash / successful defense -> reflects 100% attack damage back and attacker loses next turn
      if (defCard && newDefenderState?.hasBoomerang) {
        const isAtkImmortal = (newAttackerState.immortalTurns || 0) > 0;
        const boomerangDmg = isAtkImmortal ? 0 : baseAP;
        log += isAtkImmortal
          ? ` 🪃 BOOMERANG SUCCESS! ${newDefenderState.name} defended successfully; 🛡️✨ IMMORTAL blocked reflected damage on ${newAttackerState.name}! ${newAttackerState.name} loses their next turn!`
          : ` 🪃 BOOMERANG SUCCESS! ${newDefenderState.name} defended successfully and reflected 100% of the attack (${baseAP} AP) back to ${newAttackerState.name}! ${newAttackerState.name} loses their next turn!`;
        newAttackerState.hp = Math.max(0, newAttackerState.hp - boomerangDmg);
        newAttackerState.sleepTurns = (newAttackerState.sleepTurns || 0) + 1;
        newDefenderState.hasBoomerang = false;
        boomerangReflected = true;
      }
      // DODGE CARDS: Defender won clash -> evades all damage
      if (defCard && newDefenderState?.hasDodge) {
        const dodgeCardName = (newDefenderState.dodgeCardName || 'DODGE').toUpperCase();
        if (dodgeCardName.includes('COUNTER')) {
          log += ` 💨 DODGE - COUNTER SUCCESS! ${newDefenderState.name} avoided all damage and counter-attacks immediately!`;
        } else {
          log += ` 💨 ${newDefenderState.dodgeCardName || 'DODGE'} SUCCESS! ${newDefenderState.name} evaded all damage!`;
        }
        newDefenderState.hasDodge = false;
      } else if (!newDefenderState?.hasCounter && !boomerangReflected) {
        if (cardName.includes('LIGHTNING')) {
          log += ` ⚡ Lightning attack was not successful. Nothing happens and game continues (no extra turn awarded). 0 damage taken.`;
        } else if (cardName.includes('FIRE FLAME')) {
          log += ` 🔥 Fire Flame attack was not successful. Opponent is not burned. 0 damage taken.`;
        } else if (cardName.includes('VAMPIRE')) {
          log += ` 🧛 Vampire Life Steal attack was not successful. 0 HP and 0 ET stolen.`;
        } else {
          log += ` Defender blocked or dodged the attack! 0 damage taken.`;
        }
      }
      if (newDefenderState?.immortalPenaltyDue) {
        newDefenderState.immortalPenaltyDue = false;
        log += ` 🛡️✨ IMMORTAL Turn-3 Defense succeeded! ${newDefenderState.name} avoided the 50% HP penalty!`;
      }
    }

    // Always consume defender reactive battle cards after clash concludes so traps never leak into future turns
    if (newDefenderState) {
      newDefenderState.hasBoomerang = false;
      newDefenderState.hasCounter = false;
      newDefenderState.hasDefendBasic = false;
      newDefenderState.hasDodge = false;
      newDefenderState.hasMisdirect = false;
      if (!newDefenderState.hasFireShield || (newDefenderState.shield || 0) <= 0) {
        newDefenderState.immuneFire = false;
      }
      if ((newDefenderState.shield || 0) <= 0) {
        newDefenderState.hasBasicShield = false;
        newDefenderState.hasAdvanceShield = false;
        newDefenderState.hasFireShield = false;
      }
      if (defCard && (typeof defCard === 'string' ? defCard : (defCard?.name || '')).toUpperCase().includes('SACRED')) {
        newDefenderState.sacredProtection = false;
      }
      newDefenderState.dodgeCardName = null;
      newDefenderState.flyerNoWeakness = false;
    }

    // Extinguish Burn on Doubles (Official Rule: Player continues to burn until doubles are rolled)
    if (newAttackerState.burnCount > 0 && attackerRoll?.rolls && attackerRoll.rolls.length >= 2 && attackerRoll.rolls[0] === attackerRoll.rolls[1]) {
      newAttackerState.burnCount = 0;
      log += ` 💧 ${newAttackerState.name} rolled doubles (${attackerRoll.rolls[0]} & ${attackerRoll.rolls[1]}) and EXTINGUISHED their Burn!`;
    }
    if (newDefenderState?.burnCount > 0 && defenderRoll?.rolls && defenderRoll.rolls.length >= 2 && defenderRoll.rolls[0] === defenderRoll.rolls[1]) {
      newDefenderState.burnCount = 0;
      log += ` 💧 ${newDefenderState.name} rolled doubles (${defenderRoll.rolls[0]} & ${defenderRoll.rolls[1]}) and EXTINGUISHED their Burn!`;
    }

    // Kat's Shadow Purr: Heals attacker + puts defender to sleep (Sleep X1, if and only if attack is successful)
    const isShadowPurr = attackSelectionName && (attackSelectionName.toUpperCase().replace(/\s+/g, '').includes('SHADOWPURR') || attackSelectionName.trim().toUpperCase() === 'SP');
    if (isShadowPurr && isSuccessfulAttack && newDefenderState) {
      newAttackerState.hp = Math.min(newAttackerState.maxHp || 100, newAttackerState.hp + 20);
      if (newDefenderState.sacredProtection) {
        log += ` 😻 SHADOW PURR! ${newAttackerState.name} restored +20 HP (✨ SHIELD SACRED PROTECTION negated Sleep!).`;
      } else {
        newDefenderState.sleepTurns = (newDefenderState.sleepTurns || 0) + 1;
        log += ` 😻 SHADOW PURR! ${newAttackerState.name} restored +20 HP and ${newDefenderState.name}: You are Asleep (suffers Sleep X1, loses 1 turn)!`;
      }
    }

    // Bee's Pararazzi Stun: Defender is frozen (loses 1 turn, if and only if attack is successful)
    const isPararazziStun = attackSelectionName && (
      attackSelectionName.toUpperCase().includes('PARARAZZI') ||
      attackSelectionName.toUpperCase().includes('PAPARAZZI') ||
      attackSelectionName.toUpperCase().includes('PAP STUN') ||
      attackSelectionName.trim().toUpperCase() === 'PAPS'
    );
    if (isPararazziStun && isSuccessfulAttack && newDefenderState && !isShadowPurr) {
      if (newDefenderState.sacredProtection) {
        log += ` 📸 PAPARAZZI STUN! ✨ SHIELD SACRED PROTECTION negated Freeze/Stun!`;
      } else {
        newDefenderState.isFrozen = true;
        newDefenderState.freezeTurns = (newDefenderState.freezeTurns || 0) + 1;
        log += ` 📸 PAPARAZZI STUN! ${newDefenderState.name}: You are frozen (loses their next turn)!`;
      }
    }
  }
  // 4. POISON CARDS (Official Rules: Initial damage: -10 HP from Poison X1 or -20 HP from Poison X2. Additional weakness penalty: -10 HP one-time on characters with Poison weakness: CHYNAMAN, Kiko, Poochi, Kat, Bee. Ongoing damage: -10 HP/turn on Poison X1 and -20 HP/turn on Poison X2 until treated with an Antidote Card. Additional -10 HP weakness penalty activates again if another player attacks with another Poison Card.)
  else if (cardName.includes('POISON')) {
    const isX2 = cardName.includes('X2');
    const stacks = isX2 ? 2 : 1;
    const initialDamage = isX2 ? 20 : 10;
    const ongoingTurnDmg = isX2 ? 20 : 10;
    if (newDefenderState) {
      if (newDefenderState.sacredProtection) {
        log += ` ✨ SHIELD SACRED PROTECTION negated ${cardName} on ${newDefenderState.name}! (0 Poison stacks, status negated).`;
      } else {
        const hasPoisonWeak = hasPoisonWeakness(newDefenderState);
        newDefenderState.poisonCount = (newDefenderState.poisonCount || 0) + stacks;
        newDefenderState.justPoisoned = true; // Mark target as just infected so ongoing damage begins on subsequent turn
        const weaknessPenalty = hasPoisonWeak ? 10 : 0;
        const totalInitialDamage = initialDamage + weaknessPenalty;
        newDefenderState.hp = Math.max(0, newDefenderState.hp - totalInitialDamage);
        // If target reached 5+ Poison stacks, they transform into a Zombie (40 HP) rather than being defeated
        if (newDefenderState.hp <= 0 && newDefenderState.poisonCount < 5) {
          newDefenderState.isDefeated = true;
        }
        log += ` ☠️ ${cardName} hit ${newDefenderState.name}! Initial damage: -${initialDamage} HP` +
          (weaknessPenalty > 0 ? ` ☠️ [POISON WEAKNESS] ${newDefenderState.name} has Poison weakness! Suffer -${weaknessPenalty} HP additional weakness penalty (Total initial: -${totalInitialDamage} HP)! (Additional -10 HP weakness penalty activates again if another player attacks with another Poison Card)` : '') +
          `, +${stacks} Poison stack(s) applied (Ongoing damage: -${ongoingTurnDmg} HP per turn until treated with an Antidote Card).`;
      }
    } else {
      newAttackerState.poisonCount = (newAttackerState.poisonCount || 0) + stacks;
      log += ` Attached ${stacks} Poison card(s) to self.`;
    }
  }
  // 5. ANTIDOTE & CLEANSE
  else if (cardName.includes('ANTIDOTE') || cardName.includes('CLEANSE')) {
    const removeCount = cardName.includes('FULL') || cardName.includes('CLEANSE') ? 99 : (cardName.includes('X2') ? 2 : 1);
    const beforeCount = newAttackerState.poisonCount || 0;
    newAttackerState.poisonCount = Math.max(0, beforeCount - removeCount);
    log += ` Antidote cleansed ${Math.min(beforeCount, removeCount)} Poison card(s).`;
    if (beforeCount >= 5 && newAttackerState.poisonCount < 5 && !newAttackerState.isPermanentZombie) {
      log += ` Cured from Zombie Mode! Returning to normal player state.`;
      newAttackerState.hp = newAttackerState.preZombieHp || 100;
      newAttackerState.isZombie = false;
      if (newAttackerState.preZombieWeakness) {
        newAttackerState.weakness = newAttackerState.preZombieWeakness;
      }
    }
    if (cardName.includes('CLEANSE')) {
      newAttackerState.hp = Math.min(newAttackerState.maxHp || 100, newAttackerState.hp + 20);
    }
  }
  // 6. HEAL CARDS (Strictly capped at current level max HP - cannot overheal or level up)
  else if (cardName.includes('HEAL')) {
    if ((newAttackerState.cantHealTurns || 0) > 0) {
      const rolledDoubles = Boolean(attackerRoll?.rolls && attackerRoll.rolls.length >= 2 && attackerRoll.rolls[0] === attackerRoll.rolls[1]);
      if (!rolledDoubles) {
        log += ` 🚫 CAN'T HEAL active (${newAttackerState.cantHealTurns} turn(s) left)! Must roll doubles to activate healing cards.`;
        return { newAttackerState, newDefenderState, log, cardBlocked: true };
      }
      log += ` 🎲 Rolled doubles! Overcame CAN'T HEAL restriction!`;
    }
    let healAmount = 10;
    if (cardName.includes('H20')) healAmount = 20;
    else if (cardName.includes('H30')) healAmount = 30;
    else if (cardName.includes('H40')) healAmount = 40;

    const charKey = (newAttackerState.characterId || newAttackerState.id || '').toLowerCase();
    const currentLvl = newAttackerState.level || 1;
    const lvlCap = getCanonicalLevelCap(charKey, currentLvl);
    const maxAllowed = newAttackerState.poisonCount >= 5 ? 40 : lvlCap;

    if (newAttackerState.hp >= maxAllowed) {
      log += ` HP already at maximum capacity for Level ${currentLvl} (${maxAllowed} HP). Heal card used but cannot overheal or level up.`;
    } else {
      newAttackerState.hp = Math.min(maxAllowed, newAttackerState.hp + healAmount);
      log += ` Restored +${healAmount} HP. (Current HP: ${newAttackerState.hp}/${maxAllowed})`;
    }
  }
  // 6b. VITALITY GAIN CARDS (Expands vitality and raises HP toward level up thresholds)
  // Rules line 79: Level UP: Players may not use their level 2 cards until they raise their health point to 150.
  // Once a player has leveled up to 2+ He or she may use their level 1 attacks. Their HP will not go down unless they are attacked.
  else if (cardName.includes('VITALITY')) {
    if (newAttackerState.poisonCount >= 5) {
      log += ` Zombies cannot gain Vitality! The card has no effect on undead forms.`;
    } else {
      const charKey = (newAttackerState.characterId || newAttackerState.id || '').toLowerCase();
      const currentLevel = newAttackerState.level || 1;
      let vitAmount = 10;
      let requiredLevel = 1;

      if (cardName.includes('V10')) {
        vitAmount = 10;
        // Vitality V10 is playable at Level 1 & 2 to build toward 150 HP threshold
      } else if (cardName.includes('V20')) {
        vitAmount = 20;
        requiredLevel = 2;
        // Vitality V20 can ONLY be used at level 2 (Feedback line 15 & AI Breakdowns line 347)
        if (currentLevel < requiredLevel) {
          log += ` ⚠️ Only available in level 2! VITALITY GAIN V20 requires reaching 150 HP (Level 2). Use Vitality V10 to level up first.`;
          return { newAttackerState, newDefenderState, log };
        }
      } else if (cardName.includes('V30')) {
        vitAmount = 20;
        requiredLevel = 3;
        // Vitality V30 can ONLY be used at level 3 (Feedback line 6 & AI Breakdowns line 351)
        if (currentLevel < requiredLevel) {
          log += ` ⚠️ Only available in level 3! VITALITY GAIN V30 requires Level 3.`;
          return { newAttackerState, newDefenderState, log };
        }
      } else if (cardName.includes('V40')) {
        vitAmount = 20;
        requiredLevel = 4;
        // Vitality V40 can ONLY be used at level 4 (AI Breakdowns line 355)
        if (currentLevel < requiredLevel) {
          log += ` ⚠️ Only available in level 4! VITALITY GAIN V40 requires Level 4.`;
          return { newAttackerState, newDefenderState, log };
        }
      }

      // Apply vitality HP gain
      newAttackerState.hp += vitAmount;

      // Check for level progression per official Nov 18, 2026 Level Matrix:
      const l2Threshold = charKey === 'shroomy' ? 110 : (charKey === 'bee' || charKey === 'poochi' ? 120 : 150);
      const l3Threshold = charKey === 'shroomy' ? 130 : (charKey === 'bee' || charKey === 'poochi' ? 140 : 200);
      const l4Threshold = charKey === 'shroomy' ? 195 : (charKey === 'poochi' ? 210 : (charKey === 'bee' ? 250 : 300));

      const oldLevel = newAttackerState.level || 1;
      let newLevel = oldLevel;
      if ((newAttackerState.cantLevelUpTurns || 0) > 0) {
        log += ` 🚫 CAN'T LEVEL UP active (${newAttackerState.cantLevelUpTurns} turn(s) left)! Level stays locked at Level ${oldLevel}.`;
      } else if (newAttackerState.hp >= l4Threshold) {
        newLevel = 4;
      } else if (newAttackerState.hp >= l3Threshold) {
        newLevel = 3;
      } else if (newAttackerState.hp >= l2Threshold) {
        newLevel = 2;
      }

      newAttackerState.level = newLevel;

      // Update maxHp, reserveHp, reserveThreshold, and reserveUnlocked from the matrix
      const matrixData = getCharacterLevelData(charKey, newLevel);
      if ((newAttackerState.cantLevelUpTurns || 0) <= 0) {
        newAttackerState.maxHp = matrixData.hp;
      }

      if (newLevel !== oldLevel) {
        newAttackerState.maxReserveHp = matrixData.reserveHp;
        newAttackerState.reserveHp = Math.max(newAttackerState.reserveHp || 0, matrixData.reserveHp);
        newAttackerState.reserveThreshold = matrixData.threshold;
        newAttackerState.reserveUnlocked = matrixData.reserveUnlocked;
        log += ` 🌟 LEVEL UP! ${newAttackerState.name} reached Level ${newLevel}! Max HP: ${matrixData.hp}, Reserve Energy: +${matrixData.reserveHp} HP (unlocked after -${matrixData.threshold} HP damage).`;
      }

      log += ` ✨ Vitality expanded! Restored +${vitAmount} HP. ${newAttackerState.name} is Level ${newAttackerState.level || 1}! (Current HP: ${newAttackerState.hp}/${newAttackerState.maxHp})`;
    }
  }
  // 6c. REVIVE CARD (Bring defeated player back into game)
  else if (cardName.includes('REVIVE')) {
    // Check if attacker is defeated
    if (newAttackerState.hp <= 0 || newAttackerState.isDefeated) {
      const charKey = (newAttackerState.characterId || newAttackerState.id || '').toLowerCase();
      const currentLevel = newAttackerState.level || 1;
      const lvlCap = getCanonicalLevelCap(charKey, currentLevel);
      const baseCap = KONTROLA_CHARACTERS[charKey]?.hp || lvlCap;
      const reviveHP = Math.max(1, Math.floor(baseCap * 0.5));
      newAttackerState.hp = reviveHP;
      newAttackerState.maxHp = lvlCap;
      newAttackerState.isDefeated = false;
      newAttackerState.poisonCount = 0;
      newAttackerState.burnCount = 0;
      newAttackerState.sleepTurns = 0;
      newAttackerState.justPoisoned = false;
      newAttackerState.isZombie = false;
      if (newAttackerState.preZombieWeakness) {
        newAttackerState.weakness = newAttackerState.preZombieWeakness;
      }
      log += ` 🌟 ${newAttackerState.name} was REVIVED! Restored to ${reviveHP} HP (50% of original HP).`;
    } else {
      log += ` REVIVE card failed! ${newAttackerState.name} is not defeated. Card wasted.`;
    }
  }
  // 7. SHIELD CARDS
  else if (cardName.includes('SHIELD')) {
    let sValue = 25;
    if (cardName.includes('SACRED')) {
      sValue = 100;
      newAttackerState.sacredProtection = true;
      newAttackerState.poisonCount = 0;
      newAttackerState.poisonCards = 0;
      newAttackerState.burnCount = 0;
      newAttackerState.burnTurns = 0;
      newAttackerState.isBurning = false;
    } else if (cardName.includes('100HP') || cardName.includes('ADVANCE')) {
      sValue = 100;
      newAttackerState.hasAdvanceShield = true;
    } else if (cardName.includes('50HP') || cardName.includes('FIRE')) {
      sValue = 50;
      newAttackerState.hasFireShield = true;
      newAttackerState.immuneFire = true;
    } else if (cardName.includes('25') || cardName.includes('BASIC')) {
      sValue = 25;
      newAttackerState.hasBasicShield = true;
    }

    newAttackerState.shield = (newAttackerState.shield || 0) + sValue;
    log += ` Deployed +${sValue} Shield barrier.`;
  }
  // 8. DEFENSE CARDS
  else if (cardType === 'DEFENSE') {
    if (cardName.includes('D20') || cardName.includes('D15') || cardName.includes('D10') || cardName.includes('D5')) {
      let bonus = 20;
      if (cardName.includes('D5')) bonus = 5;
      else if (cardName.includes('D10')) bonus = 10;
      else if (cardName.includes('D15')) bonus = 15;
      newAttackerState.shield = (newAttackerState.shield || 0) + bonus;
      log += ` Fortified defense (+${bonus} temporary barrier).`;
    } else if (cardName.includes('100HP') || cardName.includes('ADVANCE') || cardName.includes('SACRED')) {
      newAttackerState.shield = (newAttackerState.shield || 0) + 100;
      if (cardName.includes('SACRED')) {
        newAttackerState.sacredProtection = true;
        newAttackerState.poisonCount = 0;
        newAttackerState.poisonCards = 0;
        newAttackerState.burnCount = 0;
        newAttackerState.burnTurns = 0;
        newAttackerState.isBurning = false;
        log += ` ✨ SHIELD SACRED PROTECTION Activated (+100 barrier & removes/negates poison, burns & status effects for 1 turn).`;
      } else {
        newAttackerState.hasAdvanceShield = true;
        log += ` Advanced Shield Barrier Activated (+100 temporary barrier).`;
      }
    } else if (cardName.includes('50HP') || cardName.includes('FIRE') || cardName.includes('FULL GUARD')) {
      newAttackerState.shield = (newAttackerState.shield || 0) + 50;
      if (cardName.includes('FIRE')) {
        newAttackerState.hasFireShield = true;
        newAttackerState.immuneFire = true;
      }
      log += ` Defense Barrier Activated (+50 temporary barrier).`;
    } else if (cardName.includes('25') || (cardName.includes('BASIC') && cardName.includes('SHIELD'))) {
      newAttackerState.shield = (newAttackerState.shield || 0) + 25;
      newAttackerState.hasBasicShield = true;
      log += ` Basic Shield Activated (+25 temporary barrier).`;
    } else if (cardName.includes('DODGE')) {
      newAttackerState.hasDodge = true;
      newAttackerState.dodgeCardName = cardName;
      log += ` Preparing to Evade! Next incoming attack will trigger dodge check.`;
    } else if (cardName.includes('COUNTER')) {
      newAttackerState.hasCounter = true;
      log += ` Counter Stance! Next incoming attack will be negated and reflected by 25%.`;
    } else if (cardName.includes('BOOMERANG')) {
      newAttackerState.hasBoomerang = true;
      log += ` Boomerang Guard activated! Next incoming attack will be reflected 100% on successful defense.`;
    } else if (cardName.includes('BASIC')) {
      newAttackerState.hasDefendBasic = true;
      log += ` Defensive Guard. Next incoming damage reduced by 25%.`;
    } else {
      newAttackerState.shield = (newAttackerState.shield || 0) + 15;
      log += ` Fortified defense (+15 temporary barrier).`;
    }
  }
  // 9. SLEEPY & FREEZE CARDS
  else if (cardName.includes('SLEEPY') || cardName.includes('FREEZE')) {
    const isFreeze = cardName.includes('FREEZE');
    const sleepRounds = cardName.includes('X2') ? 2 : 1;
    const dicePenalty = isFreeze ? (cardName.includes('X2') ? 4 : 2) : 0;

    if (newDefenderState) {
      if (newDefenderState.sacredProtection) {
        log += ` ✨ SHIELD SACRED PROTECTION negated ${cardName} on ${newDefenderState.name}!`;
      } else if (isFreeze) {
        newDefenderState.isFrozen = true;
        newDefenderState.freezeTurns = (newDefenderState.freezeTurns || 0) + sleepRounds;
        newDefenderState.dicePenalty = (newDefenderState.dicePenalty || 0) + dicePenalty;
        log += ` ❄️ ${cardName}! ${newDefenderState.name}: You are frozen (loses ${sleepRounds} turn(s) and receives -${dicePenalty} on dice roll)!`;
      } else {
        newDefenderState.sleepTurns = (newDefenderState.sleepTurns || 0) + sleepRounds;
        log += ` 💤 ${cardName}! ${newDefenderState.name}: You are Asleep (falls asleep and loses ${sleepRounds} turn(s))!`;
      }
    }
  }
  // 10. VISION CARDS
  else if (cardName.includes('VISION')) {
    if (cardName === 'VISION FULL') {
      log += ` 👁️ VISION FULL activated! All players reveal their Action Cards for 30 seconds.`;
    } else if (newDefenderState) {
      log += ` 👁️ Vision activated! Revealing ${newDefenderState.name}'s Action Cards for 15 seconds.`;
    }
  }
  // 10b. DRAIN CARD (Direct effect, steals all opponent ET)
  else if (cardName === 'DRAIN') {
    if (newDefenderState) {
      const stolen = newDefenderState.energyTokens || 0;
      newDefenderState.energyTokens = 0;
      newAttackerState.energyTokens = (newAttackerState.energyTokens || 0) + stolen;
      log += ` ⚡ DRAIN successful! Stole all ${stolen} Energy Tokens from ${newDefenderState.name}!`;
    } else {
      log += ` ⚡ DRAIN played without target.`;
    }
  }
  // 10c. VAMPIRE LIFE STEAL (Steals 1 ET and 10 HP for 3 turns)
  else if (cardName === 'VAMPIRE LIFE STEAL') {
    if (newDefenderState) {
      if (newDefenderState.sacredProtection) {
        log += ` ✨ SHIELD SACRED PROTECTION negated VAMPIRE LIFE STEAL curse on ${newDefenderState.name}!`;
      } else {
        const stolenHp = Math.min(10, newDefenderState.hp);
        const stolenEt = Math.min(1, newDefenderState.energyTokens || 0);
        newDefenderState.hp = Math.max(0, newDefenderState.hp - stolenHp);
        newDefenderState.energyTokens = Math.max(0, (newDefenderState.energyTokens || 0) - stolenEt);
        newAttackerState.hp = Math.min(newAttackerState.maxHp || 100, (newAttackerState.hp || 0) + stolenHp);
        newAttackerState.energyTokens = (newAttackerState.energyTokens || 0) + stolenEt;

        newDefenderState.vampireStealStack = (newDefenderState.vampireStealStack || 0) + 1;
        newDefenderState.vampireStealTurnsLeft = 2;
        newDefenderState.vampireAttackerId = newAttackerState.playerId || newAttackerState.id || attackerChar?.id || null;
        newDefenderState.vampireStealActivated = true;
        log += ` 🧛 VAMPIRE LIFE STEAL activated! Stole ${stolenHp} HP and ${stolenEt} ET (1/3 turns). Curse active for 2 more turns (-10 HP, -1 ET/turn)!`;
      }
    } else {
      log += ` 🧛 VAMPIRE LIFE STEAL played without target.`;
    }
  }
  // 11. TIME MACHINE
  else if (cardName === 'TIME MACHINE') {
    log += ` ⏳ TIME MACHINE activated! ${newAttackerState.name} gains an extra turn.`;
  }
  // 11b. RETREAT CARD
  else if (cardName === 'RETREAT') {
    // Per official rules: Available for attacker after they have rolled their dice, and available for defender after the attacker rolls their dice
    // Requires character's Retreat Speed stat - must roll >= that value on 1d6

    // Get attacker's character to check retreat points (RP)
    // Per official rules (lines 67-73): Higher RP makes retreat easier (RP 5 -> 1+, RP 2 -> 4+). Formula: roll >= max(1, 6 - RP)
    const attackerCharData = attackerChar || KONTROLA_CHARACTERS[newAttackerState.characterId || 'chynaman'];
    const charRP = attackerCharData?.retreatSpeed || attackerCharData?.rp || 1;
    const targetRollReq = attackerCharData?.retreatTarget ?? Math.max(1, Number(charRP) || 1);

    // Roll 1 die
    const retreatRoll = rollDice(1);
    const retreatSuccess = retreatRoll.total >= targetRollReq;

    if (retreatSuccess) {
      log += ` 💨 RETREAT SUCCESS! ${newAttackerState.name} rolled ${retreatRoll.total} (needed ${targetRollReq}+ with RP ${charRP}) and escaped combat without taking damage!`;
      newAttackerState.retreatedThisTurn = true;
      return { newAttackerState, newDefenderState, log, retreatSuccess: true };
    } else {
      log += ` 💨 RETREAT FAILED! ${newAttackerState.name} rolled ${retreatRoll.total} (needed ${targetRollReq}+ with RP ${charRP}). Combat continues!`;
      return { newAttackerState, newDefenderState, log, retreatSuccess: false };
    }
  }
  // 12. X-CHANGE
  else if (cardName === 'X-CHANGE X1' || cardName.includes('X-CHANGE')) {
    // X-CHANGE X1: Exchange 1 card with 1 opponent (30 second limit)
    // X-CHANGE FULL: Exchange cards with all opponents
    const isFullExchange = cardName.includes('FULL');
    log += ` 🔄 X-CHANGE activated! ${newAttackerState.name} can select cards to exchange with ${isFullExchange ? 'all opponents' : 'an opponent'}.`;

    // Signal UI to show X-CHANGE modal
    return {
      newAttackerState,
      newDefenderState,
      log,
      triggerXChangeModal: true,
      xChangeType: isFullExchange ? 'FULL' : 'X1',
      xChangeInitiator: newAttackerState.id
    };
  }
  // 13. SOUL ALLIANCE & ABANDON
  else if (cardName === 'SOUL ALLIANCE') {
    // Per official rules: "SOUL ALLIANCE: This card should not be available in two player mode, but available 3+ players."
    const playerCount = gameState?.players?.length || 2;
    if (playerCount <= 2) {
      log += ` 🤝 SOUL ALLIANCE cannot be used! This card is only available in 3+ player matches (currently ${playerCount} players).`;
      return { newAttackerState, newDefenderState, log, cardBlocked: true };
    }

    if (newDefenderState) {
      newAttackerState.allianceId = newDefenderState.id;
      newDefenderState.allianceId = newAttackerState.id;
      newAttackerState.canTradeWithAlliance = true;  // Enable trading with ally
      newDefenderState.canTradeWithAlliance = true;  // Enable trading with ally
      log += ` 🤝 Soul Alliance formed between ${newAttackerState.name} and ${newDefenderState.name}! Energy Tokens and REVIVE cards can now be traded.`;
    }
  } else if (cardName === 'ABANDON') {
    // Official Rule (Nov 21 Spec): Using an Abandon Card allows you to break your alliance/servitude without receiving a -40 HP penalty.
    const partnerId = newAttackerState.allianceId || newAttackerState.relationshipPartnerId;
    const oldRelType = newAttackerState.relationshipType || 'ALLIANCE';
    newAttackerState.allianceId = null;
    newAttackerState.canTradeWithAlliance = false;
    newAttackerState.relationshipType = 'INDEPENDENT';
    newAttackerState.relationshipPartnerId = null;
    newAttackerState.relationshipRole = null;

    if (newDefenderState && (newDefenderState.id === partnerId || newDefenderState.allianceId === newAttackerState.id || newDefenderState.relationshipPartnerId === newAttackerState.id)) {
      newDefenderState.allianceId = null;
      newDefenderState.canTradeWithAlliance = false;
      newDefenderState.relationshipType = 'INDEPENDENT';
      newDefenderState.relationshipPartnerId = null;
      newDefenderState.relationshipRole = null;
    }
    if (partnerId && gameState?.characterStates?.[partnerId]) {
      gameState.characterStates[partnerId].allianceId = null;
      gameState.characterStates[partnerId].canTradeWithAlliance = false;
      gameState.characterStates[partnerId].relationshipType = 'INDEPENDENT';
      gameState.characterStates[partnerId].relationshipPartnerId = null;
      gameState.characterStates[partnerId].relationshipRole = null;
    }

    log += ` 🕊️ ABANDON CARD PLAYED! ${newAttackerState.name} dissolved their ${oldRelType} peacefully! (Clean breakup, NO -40 HP penalty).`;
  }

  // Zombie State Transition Check
  if (newDefenderState && (newDefenderState.poisonCount >= 5 || newDefenderState.poisonCards >= 5) && !newDefenderState.isZombie) {
    newDefenderState.preZombieHp = newDefenderState.hp;
    newDefenderState.hp = 40;
    newDefenderState.isZombie = true;
    newDefenderState.isDefeated = false;
    newDefenderState.isExile = false;
    newDefenderState.canBeRevivedAsExile = false;
    newDefenderState.preZombieWeakness = newDefenderState.weakness;
    newDefenderState.weakness = 'Lightning and Fire';
    log += ` ⚠️ ${newDefenderState.name} reached 5 Poison cards and TRANSFORMED INTO A ZOMBIE (40 HP)! Gained Lightning and Fire weakness (-10 HP on initial attacks)!`;
  }
  if (newAttackerState && (newAttackerState.poisonCount >= 5 || newAttackerState.poisonCards >= 5) && !newAttackerState.isZombie) {
    newAttackerState.preZombieHp = newAttackerState.hp;
    newAttackerState.hp = 40;
    newAttackerState.isZombie = true;
    newAttackerState.isDefeated = false;
    newAttackerState.isExile = false;
    newAttackerState.canBeRevivedAsExile = false;
    newAttackerState.preZombieWeakness = newAttackerState.weakness;
    newAttackerState.weakness = 'Lightning and Fire';
    log += ` ⚠️ ${newAttackerState.name} reached 5 Poison cards and TRANSFORMED INTO A ZOMBIE (40 HP)! Gained Lightning and Fire weakness (-10 HP on initial attacks)!`;
  }

  // Stability Crystals: Transfer on defeat (Spoils of War & Empire Era World Sovereign mechanics)
  if (newDefenderState && newDefenderState.hp <= 0 && !newDefenderState.isDefeated) {
    newDefenderState.isDefeated = true;
    newDefenderState.isExile = true; // Player enters the Exile pool
    newDefenderState.canBeRevivedAsExile = true;

    if (newDefenderState.crystals >= 3 || newDefenderState.isSovereign) {
      // Official Rule: Player who stabilized world through 3 crystals defeated in battle -> properties transfer as Spoils of War!
      const spoils = newDefenderState.crystals || 3;
      newAttackerState.crystals = (newAttackerState.crystals || 0) + spoils;
      newDefenderState.crystals = 0;
      newDefenderState.isSovereign = false;
      newAttackerState.isSovereign = true;

      const wasSlaveRebellion = (newAttackerState.relationshipRole === 'SLAVE' && newAttackerState.relationshipPartnerId === newDefenderState.id);
      if (wasSlaveRebellion) {
        log += ` 👑⚔️ SLAVE REBELLION VICTORY & SPOILS OF WAR! Exile ${newAttackerState.name} defeated their Master ${newDefenderState.name} and claimed the Throne and all ${spoils} Stability Crystals!`;
        newAttackerState.relationshipType = 'INDEPENDENT';
        newAttackerState.relationshipRole = null;
        newAttackerState.relationshipPartnerId = null;
      } else {
        log += ` 👑 SPOILS OF WAR! ${newAttackerState.name} defeated Sovereign ${newDefenderState.name} and claimed all ${spoils} Stability Crystals and the Throne of the World!`;
      }
    } else if (newDefenderState.crystals > 0) {
      newAttackerState.crystals = (newAttackerState.crystals || 0) + 1;
      newDefenderState.crystals = Math.max(0, newDefenderState.crystals - 1);
      log += ` 🔷 ${newAttackerState.name} claimed 1 Stability Crystal from defeated ${newDefenderState.name}!`;
    }
  }

  // Final cleanup of transient battle defense flags so they never leak into future clashes or turns
  if (newDefenderState) {
    newDefenderState.hasBoomerang = false;
    newDefenderState.hasCounter = false;
    newDefenderState.hasDefendBasic = false;
    newDefenderState.hasDodge = false;
    newDefenderState.hasMisdirect = false;
    newDefenderState.dodgeCardName = null;
    newDefenderState.flyerNoWeakness = false;
  }

  return {
    newAttackerState,
    newDefenderState,
    log,
    extraTurnGranted: cardName === 'TIME MACHINE' || (cardName.includes('LIGHTNING') && isSuccessfulAttack && !boomerangReflected && ((newAttackerState?.hp || 0) > 0)),
    extraTurnsGranted: (cardName.includes('LIGHTNING') && isSuccessfulAttack && !boomerangReflected && ((newAttackerState?.hp || 0) > 0)) ? (cardName.includes('X2') ? 2 : 1) : (cardName === 'TIME MACHINE' ? 1 : 0),
    triggerAttackX2SecondHit: cardName.includes('ATTACK X2') && !cardName.includes('2ND HIT') && !boomerangReflected && !newAttackerState?.retreatedThisTurn && ((newAttackerState?.hp || 0) > 0),
    triggerXChange: false, // Handled in Arena UI now
    stealActionCard: Boolean(stealActionCard),
    revealTargetHand: Boolean(revealTargetHand),
    aoeDamage,
    aoeSplitDamage: aoeSplitDamage || false // Flag for 1vAll damage splitting
  };
};

/**
 * Creates or updates diplomatic relationship between Revive Provider and Exile
 * @param {Object} providerState Character state of provider
 * @param {Object} exileState Character state of exile
 * @param {'INDEPENDENT' | 'ALLIANCE' | 'SERVANT' | 'MERCENARY'} relType
 * @param {Object} options { task, reward, bounty }
 */
export const createExileRelationship = (providerState, exileState, relType = 'INDEPENDENT', options = {}) => {
  const provider = { ...providerState };
  const exile = {
    ...exileState,
    isExile: true,
    isDefeated: false
  };

  if (relType === 'INDEPENDENT') {
    return {
      provider: {
        ...provider,
        allianceId: provider.allianceId === exile.id ? null : provider.allianceId
      },
      exile: {
        ...exile,
        relationshipType: 'INDEPENDENT',
        relationshipPartnerId: null,
        relationshipRole: null,
        allianceId: null
      }
    };
  }

  if (relType === 'ALLIANCE') {
    return {
      provider: {
        ...provider,
        allianceId: exile.id,
        relationshipType: 'ALLIANCE',
        relationshipPartnerId: exile.id,
        relationshipRole: 'ALLY',
        canTradeWithAlliance: true
      },
      exile: {
        ...exile,
        allianceId: provider.id,
        relationshipType: 'ALLIANCE',
        relationshipPartnerId: provider.id,
        relationshipRole: 'ALLY',
        canTradeWithAlliance: true
      }
    };
  }

  if (relType === 'SERVANT') {
    return {
      provider: {
        ...provider,
        allianceId: exile.id,
        relationshipType: 'SERVANT',
        relationshipPartnerId: exile.id,
        relationshipRole: 'MASTER',
        isMaster: true,
        isServant: false,
        servantId: exile.id,
        canTradeWithAlliance: true
      },
      exile: {
        ...exile,
        allianceId: provider.id,
        relationshipType: 'SERVANT',
        relationshipPartnerId: provider.id,
        relationshipRole: 'SLAVE',
        isServant: true,
        isMaster: false,
        masterId: provider.id,
        canTradeWithAlliance: true,
        activeTask: options.task || 'Defend or attack targets commanded by Master',
        taskReward: options.reward || '+1 Energy Token on turn start'
      }
    };
  }

  if (relType === 'MERCENARY') {
    return {
      provider: {
        ...provider,
        allianceId: exile.id,
        relationshipType: 'MERCENARY',
        relationshipPartnerId: exile.id,
        relationshipRole: 'EMPLOYER',
        canTradeWithAlliance: true,
        contractTurns: 3,
        mercenaryTurnsRemaining: 3,
        escrowBounty: options.bounty || { et: 2 }
      },
      exile: {
        ...exile,
        allianceId: provider.id,
        relationshipType: 'MERCENARY',
        relationshipPartnerId: provider.id,
        relationshipRole: 'MERCENARY',
        canTradeWithAlliance: true,
        contractTurns: 3,
        mercenaryTurnsRemaining: 3,
        contractTask: options.task || 'Contract active: 3 turns',
        escrowBounty: options.bounty || { et: 2 }
      }
    };
  }

  return { provider, exile };
};

