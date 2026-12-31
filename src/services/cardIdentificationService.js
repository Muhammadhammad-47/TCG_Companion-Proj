// Shared Physical-to-Digital Card Identification Service — Chu Yi TCG
// Supports:
// 1. Short manual code entry (e.g., A028, a028, A-028 -> A-028; F001, f001, F-001 -> F-001)
// 2. Pluggable AI camera artwork recognition (default: Groq Vision qwen/qwen3.8-27b)
//
// IMPORTANT:
// - Both paths resolve through resolveCanonicalCard() and return the exact same canonical card record.
// - Unknown, invalid, or low-confidence/ambiguous results NEVER silently apply an unrelated card effect.
// - This service is strictly for gameplay card identification and NEVER calls characterLicenseService.redeemQRCode().

import { Groq } from 'groq-sdk';
import {
  ALL_CANONICAL_CARDS,
  resolveCanonicalCard,
  buildRecognitionCatalogText
} from '../game/data/cardRegistry';

const DEFAULT_GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';
const DEFAULT_MIN_CONFIDENCE = 0.7;

const normalizeOcrKey = (str = '') =>
  String(str || '')
    .toUpperCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[':]/g, '')
    .replace(/[-_/]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\+\s*/g, '+')
    .replace(/\s*\+/g, '+')
    .trim();

/**
 * Deterministic Fate Card matcher based on printed card effect text.
 * Essential because real Fate Card artwork displays the generic header "FATE CARDS / フェイトカード"
 * and often omits the registry title (e.g. FATE CARD 6 only prints "You have been robbed. Two energy tokens have been stolen").
 */
function matchFateByEffectText(normEffect = '') {
  if (!normEffect) return { code: null, candidates: [] };
  const e = normEffect.replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

  if (/TWO\s+POISON\s+CARD|\b2\s+POISON\s+CARD/.test(e)) return { code: 'F-006', candidates: [] };
  if (/ONE\s+POISON\s+CARD|\b1\s+POISON\s+CARD/.test(e)) return { code: 'F-029', candidates: [] };
  if (/(?:THREE|3)\s+ENERGY\s+TOKEN|\b3\s*ET\b/.test(e) && /ROBBED|STOLEN/.test(e)) return { code: 'F-007', candidates: [] };
  if (/(?:TWO|2)\s+ENERGY\s+TOKEN|\b2\s*ET\b/.test(e) && /ROBBED|STOLEN/.test(e)) return { code: 'F-030', candidates: [] };
  if (/NO\s+WEAKNESS/.test(e)) return { code: 'F-001', candidates: [] };
  if (/VITALITY\s+GAIN/.test(e)) return { code: 'F-002', candidates: [] };
  if (/STEAL\s+THEIR\s+POWER|CHOOSE\s+ANY\s+OPPONENT.*POWER|REVERT\s+TO\s+YOUR\s+LEVEL/.test(e)) return { code: 'F-003', candidates: [] };
  if (/TURN\s+(?:INTO|TO)\s+A\s+ZOMBIE/.test(e)) return { code: 'F-004', candidates: [] };
  if (/RESIST\s+OR\s+FALL\s+UNDER\s+A\s+KONTROL/.test(e)) return { code: 'F-005', candidates: [] };
  if (/INSTANT\s+DEATH|GAME\s+OVER\s+FOR\s+YOU|DIED\s+IN\s+THIS\s+ROUND/.test(e)) return { code: 'F-008', candidates: [] };
  if (/RETREAT\s+SPEED/.test(e)) return { code: 'F-009', candidates: [] };
  if (/ROLL\s+DOUBLES.*HEAL/.test(e)) return { code: 'F-011', candidates: [] };
  if (/(?:CAN\s*NOT|CAN'?T)\s+USE\s+KONTROL/.test(e)) return { code: 'F-012', candidates: [] };
  if (/(?:CAN\s*NOT|CAN'?T)\s+REPLENISH.*(?:2|TWO)\s+TURN/.test(e)) return { code: 'F-013', candidates: [] };
  if (/(?:CAN\s*NOT|CAN'?T)\s+LEVEL\s+UP/.test(e)) return { code: 'F-014', candidates: [] };
  if (/RANDOMLY\s+TAKE\s+(?:1|ONE)\s+ACTION\s+CARD|STEAL\s+YOUR\s+FATE/.test(e)) return { code: 'F-015', candidates: [] };
  if (/DISCARD\s+ALL\s+CHARACTER\s+CARD|DECK\s+WIPEOUT/.test(e)) return { code: 'F-016', candidates: [] };
  if (/SWAP\s+YOUR\s+CURRENT\s+HP|FATE\s+SWAP/.test(e)) return { code: 'F-017', candidates: [] };
  if (/PHONE\s+GOES\s+OFF/.test(e)) return { code: 'F-018', candidates: [] };
  if (/PULLS\s+YOU\s*-\s*20|ALL\s+OPPONENTS\s+RECEIVE\s*\+\s*20/.test(e)) return { code: 'F-019', candidates: [] };
  if (/0\s+DAMAGE.*(?:2|TWO)\s+TURN|LOSE\s+50%\s+OF\s+YOUR\s+HP/.test(e)) return { code: 'F-020', candidates: [] };
  if (/(?:CAN\s*NOT|CAN'?T)\s+USE\s+BLITZ/.test(e)) return { code: 'F-021', candidates: [] };
  if (/ROLL\s+(?:3|THREE)\s+DICE.*(?:3|THREE)\s+ENERGY/.test(e)) return { code: 'F-023', candidates: [] };
  if (/AUTOMATICALLY\s+WIN\s+THE\s+BATTLE|LUCKY\s+STRIKE/.test(e)) return { code: 'F-024', candidates: [] };
  if (/EVERY\s+ACTIVE\s+CHARACTER.*-\s*20/.test(e)) return { code: 'F-025', candidates: [] };
  if (/YOU\s+MUST\s+REROLL\s+YOUR\s+NEXT/.test(e)) return { code: 'F-026', candidates: [] };
  if (/ROLL\s+(?:1|ONE)\s+DIE.*(?:1-2|20\s*HP)/.test(e)) return { code: 'F-027', candidates: [] };
  if (/OPPONENT\s+MUST\s+REROLL/.test(e)) return { code: 'F-028', candidates: [] };
  if (/HALF\s+OF\s+.*ACTION/.test(e)) {
    if (/(?:CAN\s*NOT|CAN'?T)\s+REPLENISH/.test(e)) return { code: 'F-022', candidates: [] };
    return { code: 'F-010', candidates: [] };
  }
  return { code: null, candidates: [] };
}

/**
 * Deterministic text match for real physical/screen Action & Fate cards that have no corner sticker yet
 * (e.g. "FIRE FLAME" + "X1" or "-10 HP if failed" -> A-012; "ROBBED" + "2 energy tokens" -> F-030).
 * Only returns a card code when the text resolves unambiguously to ONE canonical card.
 */
function matchCardByOcrText(title = '', variant = '', effectText = '', mode = 'all') {
  const filterMode = String(mode || 'all').toLowerCase();
  const catalog = ALL_CANONICAL_CARDS.filter((c) => {
    if (filterMode === 'fate') return c.cardGroup === 'FATE';
    if (filterMode === 'action') return c.cardGroup === 'ACTION';
    return true;
  });

  const rawNormTitle = normalizeOcrKey(title);
  const normTitle = rawNormTitle.replace(/^FATE\s+CARDS?\s+/, '').trim();
  const normVariant = normalizeOcrKey(variant);
  const normEffect = String(effectText || '').toUpperCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
  const isGenericFateHeader = !normTitle || normTitle === 'FATE CARD' || normTitle === 'FATE CARDS';

  if (isGenericFateHeader) {
    if (filterMode !== 'action' && normEffect) {
      return matchFateByEffectText(normEffect);
    }
    return { code: null, candidates: [] };
  }

  // Run explicit title+variant matches first (e.g. "POISON X2", "HEAL H30", "ANTIDOTE FULL").
  const combinedKeys = [];
  if (normVariant && !normTitle.includes(normVariant)) {
    combinedKeys.push(normalizeOcrKey(`${normTitle} ${normVariant}`));
    combinedKeys.push(normalizeOcrKey(`${normTitle} ${normVariant} CARD`));
  }
  for (const key of [...new Set(combinedKeys.filter(Boolean))]) {
    const exactMatches = catalog.filter((c) => {
      const keys = [c.name, c.canonicalName, ...(c.aliases || [])].map(normalizeOcrKey);
      return keys.includes(key);
    });
    if (exactMatches.length === 1) {
      return { code: exactMatches[0].code, candidates: [] };
    }
    if (exactMatches.length > 1) {
      return { code: null, candidates: exactMatches.map((m) => m.code) };
    }
  }

  // Disambiguate cards that share identical artwork & base title (or collide with a Fate title like F-029 "POISON")
  // BEFORE running bare-title exact match. Explicit variant takes precedence over effect text;
  // higher tier is checked first so e.g. Poison X2 mentioning "-10 HP weakness penalty" never maps to X1.
  const baseTitle = normTitle.replace(/\s+FATE\s+CARD$/, '').replace(/\s+CARD$/, '').trim();
  const hasVarX1 = /\bX1\b/.test(normVariant);
  const hasVarX2 = /\bX2\b/.test(normVariant);
  const hasVarFull = /\bFULL\b/.test(normVariant);

  // Fate duplicate-title disambiguation: ROBBED (F-030 = 2 ET vs F-007 = 3 ET)
  if (baseTitle === 'ROBBED' && filterMode !== 'action') {
    if (/\b(?:3|THREE)\s+ENERGY\s+TOKEN/.test(normEffect) || /\b3\s*ET\b/.test(normVariant) || /\b3\s*ET\b/.test(normEffect)) {
      return { code: 'F-007', candidates: [] };
    }
    if (/\b(?:2|TWO)\s+ENERGY\s+TOKEN/.test(normEffect) || /\b2\s*ET\b/.test(normVariant) || /\b2\s*ET\b/.test(normEffect)) {
      return { code: 'F-030', candidates: [] };
    }
    return { code: null, candidates: ['F-007', 'F-030'] };
  }

  // Fate duplicate-title disambiguation: POISON (F-029 = 1 Poison card) vs POISONED (F-006 = 2 Poison cards)
  if ((baseTitle === 'POISON' || baseTitle === 'POISONED') && filterMode === 'fate') {
    if (/\b(?:TWO|2)\s+POISON\s+CARD/.test(normEffect) || baseTitle === 'POISONED') {
      return { code: 'F-006', candidates: [] };
    }
    if (/\b(?:ONE|1)\s+POISON\s+CARD/.test(normEffect)) {
      return { code: 'F-029', candidates: [] };
    }
    return { code: null, candidates: ['F-006', 'F-029'] };
  }

  // Explicit Fate Card 50/50 vs DECK WIPE vs DECK WIPEOUT
  if (filterMode !== 'action') {
    if (baseTitle === '50 50') return { code: 'F-010', candidates: [] };
    if (baseTitle === 'DECK WIPEOUT') return { code: 'F-016', candidates: [] };
    if (baseTitle === 'DECK WIPE') return { code: 'F-022', candidates: [] };
  }

  if (baseTitle === 'FIRE FLAME' && filterMode !== 'fate') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-033', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-012', candidates: [] };
    if (/-\s*20\s*HP/.test(normEffect)) return { code: 'A-033', candidates: [] };
    if (/-\s*10\s*HP/.test(normEffect)) return { code: 'A-012', candidates: [] };
    return { code: null, candidates: ['A-012', 'A-033'] };
  }
  if (baseTitle === 'POISON' && filterMode !== 'fate') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-018', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-017', candidates: [] };
    if (/-\s*20\s*HP/.test(normEffect)) return { code: 'A-018', candidates: [] };
    if (/-\s*10\s*HP/.test(normEffect)) return { code: 'A-017', candidates: [] };
    if (filterMode === 'all' && /RECEIVE\s+(?:TWO|2)\s+POISON\s+CARD/.test(normEffect)) return { code: 'F-006', candidates: [] };
    if (filterMode === 'all' && /RECEIVE\s+(?:ONE|1)\s+POISON\s+CARD/.test(normEffect)) return { code: 'F-029', candidates: [] };
    return { code: null, candidates: filterMode === 'action' ? ['A-017', 'A-018'] : ['A-017', 'A-018', 'F-029'] };
  }
  if (baseTitle === 'LIGHTNING' && filterMode !== 'fate') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-037', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-016', candidates: [] };
    if (/-\s*20\s*HP/.test(normEffect)) return { code: 'A-037', candidates: [] };
    if (/-\s*10\s*HP/.test(normEffect)) return { code: 'A-016', candidates: [] };
    return { code: null, candidates: ['A-016', 'A-037'] };
  }
  if (baseTitle === 'SLEEPY' && filterMode !== 'fate') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-042', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-021', candidates: [] };
    if (/\b2\s*TURN\b|\bTWO\s*TURN\b/.test(normEffect)) return { code: 'A-042', candidates: [] };
    if (/\b1\s*TURN\b|\bONE\s*TURN\b/.test(normEffect)) return { code: 'A-021', candidates: [] };
    return { code: null, candidates: ['A-021', 'A-042'] };
  }
  if (baseTitle === 'ANTIDOTE' && filterMode !== 'fate') {
    if (hasVarFull && !hasVarX1 && !hasVarX2) return { code: 'A-004', candidates: [] };
    if (hasVarX2 && !hasVarX1 && !hasVarFull) return { code: 'A-003', candidates: [] };
    if (hasVarX1 && !hasVarX2 && !hasVarFull) return { code: 'A-002', candidates: [] };
    if (/\bALL\s+POISON\b/.test(normEffect)) return { code: 'A-004', candidates: [] };
    if (/\b2\s+POISON\b/.test(normEffect)) return { code: 'A-003', candidates: [] };
    if (/\b1\s+POISON\b/.test(normEffect)) return { code: 'A-002', candidates: [] };
    return { code: null, candidates: ['A-002', 'A-003', 'A-004'] };
  }
  if (baseTitle === 'ATTACK' && filterMode !== 'fate') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-006', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-005', candidates: [] };
    if (/\bTWO\s+TURN\b|\b2\s+TURN\b/.test(normEffect)) return { code: 'A-006', candidates: [] };
    if (/\bONE\s+TURN\b|\b1\s+TURN\b/.test(normEffect)) return { code: 'A-005', candidates: [] };
    return { code: null, candidates: ['A-005', 'A-006'] };
  }

  for (const key of [...new Set([normTitle, baseTitle].filter(Boolean))]) {
    const exactMatches = catalog.filter((c) => {
      const keys = [c.name, c.canonicalName, ...(c.aliases || [])].map(normalizeOcrKey);
      return keys.includes(key);
    });
    if (exactMatches.length === 1) {
      return { code: exactMatches[0].code, candidates: [] };
    }
    if (exactMatches.length > 1) {
      return { code: null, candidates: exactMatches.map((m) => m.code) };
    }
  }

  // Final fallback for Fate cards whose title text differed slightly from the CSV name
  if (filterMode !== 'action' && normEffect) {
    const byEffect = matchFateByEffectText(normEffect);
    if (byEffect.code || byEffect.candidates.length > 0) return byEffect;
  }

  return { code: null, candidates: [] };
}

let customVisionRecognizer = null;

/**
 * Allow swapping in a custom vision recognizer (e.g., Supabase Edge Function or on-device model).
 * The recognizer receives (imageDataUrl, options) and must return:
 *   { code: string|null, confidence: number, reason?: string, candidates?: string[] }
 */
export function registerVisionRecognizer(fn) {
  customVisionRecognizer = typeof fn === 'function' ? fn : null;
}

/**
 * Check whether an AI vision recognizer is currently configured (custom or Groq API key).
 */
export function isVisionRecognitionConfigured() {
  if (customVisionRecognizer) return true;
  const apiKey = import.meta?.env?.VITE_GROQ_API_KEY;
  return Boolean(apiKey && apiKey !== 'undefined');
}

/**
 * Identify a physical card by manual short code (case-insensitive, dash optional).
 */
export function identifyByCode(rawInput) {
  const result = resolveCanonicalCard(rawInput);
  return {
    ...result,
    source: 'manual',
    confidence: result.status === 'ok' ? 1 : 0
  };
}

/**
 * Default Groq multimodal vision recognizer for physical card artwork / corner sticker code.
 */
async function recognizeWithGroqVision(imageDataUrl, { minConfidence = DEFAULT_MIN_CONFIDENCE, zoomCropDataUrl = null, mode = 'all' } = {}) {
  const apiKey = import.meta?.env?.VITE_GROQ_API_KEY;
  if (!apiKey || apiKey === 'undefined') {
    return {
      code: null,
      confidence: 0,
      error: 'AI camera recognition is not configured (missing VITE_GROQ_API_KEY). Please enter the short card code manually.'
    };
  }

  const model = import.meta?.env?.VITE_GROQ_VISION_MODEL || DEFAULT_GROQ_VISION_MODEL;
  const catalog = buildRecognitionCatalogText(mode);

  const groq = new Groq({
    apiKey,
    dangerouslyAllowBrowser: true
  });

  const prompt = [
    `Identify this Chu Yi TCG ${mode === 'fate' ? 'FATE' : mode === 'action' ? 'ACTION' : 'Action/Fate'} card. Most lack corner stickers. Many Fate cards only print "FATE CARDS" with no title—always copy the full text box sentence into effectText.`,
    'JSON only: {"printedCode":str|null,"title":str|null,"variant":str|null,"effectText":str|null,"code":str|null,"confidence":0..1,"candidates":[],"reason":str}.',
    'No clear card => code:null,title:null,effectText:null,confidence:0.',
    'CATALOG:',
    catalog
  ].join('\n');

  const userContent = [
    { type: 'text', text: zoomCropDataUrl ? `${prompt}\nImage 1=full frame, Image 2=center zoom.` : prompt },
    {
      type: 'image_url',
      image_url: { url: imageDataUrl }
    }
  ];
  if (zoomCropDataUrl && typeof zoomCropDataUrl === 'string' && zoomCropDataUrl.startsWith('data:image/')) {
    userContent.push({
      type: 'image_url',
      image_url: { url: zoomCropDataUrl }
    });
  }

  const requestPayload = {
    model,
    temperature: 0,
    max_tokens: 320,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'user',
        content: userContent
      }
    ]
  };
  if (String(model).toLowerCase().includes('qwen3')) {
    requestPayload.reasoning_format = 'hidden';
    requestPayload.reasoning_effort = 'none';
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let didTimeout = false;
  const timeoutId = setTimeout(() => {
    didTimeout = true;
    controller?.abort?.();
  }, 22000);

  let response;
  try {
    response = await groq.chat.completions.create(
      requestPayload,
      controller ? { signal: controller.signal } : undefined
    );
  } catch (reqErr) {
    if (didTimeout || reqErr?.name === 'AbortError') {
      return {
        code: null,
        confidence: 0,
        error: 'AI vision scan timed out. Please retry or enter the short card code manually.'
      };
    }
    const status = reqErr?.status || reqErr?.response?.status;
    const msg = reqErr?.error?.message || reqErr?.message || '';
    console.warn('[cardIdentificationService] Groq Vision API error:', status, msg);
    if (status === 429) {
      const msgStr = String(msg);
      const isDailyQuota = /tokens per day|\bTPD\b/i.test(msgStr);
      // Parse Groq retry durations like "20m9.6s", "1h2m3s", "15.2s", or "882.8ms"
      const tryAgainMatch = msgStr.match(/try again in\s*((?:\d+(?:\.\d+)?(?:h|ms|m|s)\s*)+)/i);
      let waitSec = isDailyQuota ? 1200 : 15;
      if (tryAgainMatch) {
        const dur = tryAgainMatch[1];
        const h = dur.match(/([\d.]+)\s*h/i);
        const m = dur.match(/([\d.]+)\s*m(?!s)/i);
        const s = dur.match(/([\d.]+)\s*s/i);
        const ms = dur.match(/([\d.]+)\s*ms/i);
        const total =
          (h ? Number(h[1]) * 3600 : 0) +
          (m ? Number(m[1]) * 60 : 0) +
          (s ? Number(s[1]) : 0) +
          (ms ? Number(ms[1]) / 1000 : 0);
        if (total > 0) waitSec = Math.max(2, Math.ceil(total));
      }
      const waitLabel = waitSec >= 60
        ? `${Math.ceil(waitSec / 60)} min`
        : `${waitSec}s`;
      return {
        code: null,
        confidence: 0,
        retryAfterSeconds: waitSec,
        isDailyQuota,
        error: isDailyQuota
          ? `Daily AI camera scan quota reached (~${waitLabel} reset). Please use Short Code Entry instead.`
          : `Scanner rate limit reached — please wait ${waitLabel} or enter the short card code manually.`
      };
    }
    return {
      code: null,
      confidence: 0,
      error: status
        ? `AI vision API error (${status}). Please retry or enter the short card code manually.`
        : 'AI vision request failed. Check internet/API key or enter the short card code manually.'
    };
  } finally {
    clearTimeout(timeoutId);
  }

  const rawContent = response?.choices?.[0]?.message?.content || '';
  const cleanContent = String(rawContent)
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let parsed;
  try {
    parsed = JSON.parse(cleanContent);
  } catch {
    return {
      code: null,
      confidence: 0,
      error: 'AI camera scan returned an unreadable response. Please retry or enter the short card code manually.'
    };
  }
  return {
    code: parsed?.code || parsed?.printedCode || null,
    printedCode: parsed?.printedCode || null,
    title: parsed?.title || null,
    variant: parsed?.variant || null,
    effectText: parsed?.effectText || null,
    confidence: Number.isFinite(parsed?.confidence) ? Math.min(1, Math.max(0, parsed.confidence)) : 0,
    candidates: Array.isArray(parsed?.candidates) ? parsed.candidates : [],
    reason: parsed?.reason || '',
    minConfidence
  };
}

/**
 * Identify a physical card from a captured camera frame (JPEG/PNG data URL).
 * Normalizes and validates the recognized code strictly through resolveCanonicalCard().
 */
export async function identifyByCameraFrame(imageDataUrl, options = {}) {
  const minConfidence = options.minConfidence ?? DEFAULT_MIN_CONFIDENCE;
  if (!imageDataUrl || typeof imageDataUrl !== 'string') {
    return {
      status: 'invalid',
      normalizedCode: null,
      card: null,
      source: 'camera',
      confidence: 0,
      error: 'No camera frame captured. Please try again or enter the short code manually.'
    };
  }

  try {
    const recognizer = customVisionRecognizer || recognizeWithGroqVision;
    const raw = await recognizer(imageDataUrl, { ...options, minConfidence });

    if (raw?.error) {
      return {
        status: 'error',
        normalizedCode: null,
        card: null,
        source: 'camera',
        confidence: 0,
        ...(raw.retryAfterSeconds ? { retryAfterSeconds: raw.retryAfterSeconds } : {}),
        ...(raw.isDailyQuota ? { isDailyQuota: true } : {}),
        error: raw.error
      };
    }

    const rawCandidates = Array.isArray(raw?.candidates) ? raw.candidates.filter(Boolean) : [];
    const candidates = [...new Set(
      rawCandidates
        .map((cand) => resolveCanonicalCard(String(cand)))
        .filter((res) => res.status === 'ok' && res.normalizedCode)
        .map((res) => res.normalizedCode)
    )];
    const confidence = Number.isFinite(raw?.confidence) ? Math.min(1, Math.max(0, raw.confidence)) : 0;
    const primaryResolved = raw?.code ? resolveCanonicalCard(String(raw.code)) : null;
    let primaryCode = primaryResolved?.status === 'ok' ? primaryResolved.normalizedCode : null;

    // Deterministic OCR text fallback when the model read printed card title/variant/effect clearly
    // (critical for physical/digital Action & Fate Cards without printed corner code stickers)
    let ocrMatchedCode = null;
    if (!primaryCode && (raw?.title || raw?.variant || raw?.effectText)) {
      const ocrMatch = matchCardByOcrText(raw.title, raw.variant, raw.effectText, options.mode || 'all');
      if (ocrMatch.code) {
        ocrMatchedCode = ocrMatch.code;
        primaryCode = ocrMatch.code;
      } else if (ocrMatch.candidates.length > 1) {
        const merged = [...new Set([...candidates, ...ocrMatch.candidates])];
        return {
          status: 'ambiguous',
          normalizedCode: null,
          card: null,
          source: 'camera',
          confidence,
          candidates: merged,
          error: `Saw "${raw.title || 'card'}", could not tell apart (${merged.join(', ')}). Hold the X1/X2 and effect text closer or enter the code manually.`
        };
      }
    }

    const conflictingCandidates = primaryCode
      ? [...new Set([primaryCode, ...candidates])]
      : candidates;
    const hasCandidateConflict = Boolean(primaryCode && conflictingCandidates.length > 1);
    const effectiveConfidence = ocrMatchedCode ? Math.max(confidence, minConfidence) : confidence;

    if ((!primaryCode || effectiveConfidence < minConfidence) || hasCandidateConflict) {
      if (conflictingCandidates.length > 1) {
        return {
          status: 'ambiguous',
          normalizedCode: null,
          card: null,
          source: 'camera',
          confidence,
          candidates: conflictingCandidates,
          error: `Ambiguous scan (${conflictingCandidates.join(', ')}). Please rescan closer or enter the short code manually.`
        };
      }
      return {
        status: 'unknown',
        normalizedCode: null,
        card: null,
        source: 'camera',
        confidence,
        error: raw?.reason
          ? `Could not confidently identify card: ${raw.reason}. Please retry or enter the short code manually.`
          : 'Could not confidently identify this card. Please rescan closer or enter the short code manually.'
      };
    }

    const resolved = resolveCanonicalCard(primaryCode);
    return {
      ...resolved,
      source: 'camera',
      confidence: effectiveConfidence,
      reason: raw?.reason || (ocrMatchedCode ? `Matched printed text: ${[raw.title, raw.variant].filter(Boolean).join(' ')}` : '')
    };
  } catch (err) {
    console.warn('[cardIdentificationService] Vision recognition failed:', err);
    return {
      status: 'error',
      normalizedCode: null,
      card: null,
      source: 'camera',
      confidence: 0,
      error: 'AI camera scan failed or is unavailable. Please enter the short card code manually.'
    };
  }
}

export const cardIdentificationService = {
  identifyByCode,
  identifyByCameraFrame,
  registerVisionRecognizer,
  isVisionRecognitionConfigured
};
