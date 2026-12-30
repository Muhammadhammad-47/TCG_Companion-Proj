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
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\+\s*/g, '+')
    .replace(/\s*\+/g, '+')
    .trim();

/**
 * Deterministic text match for real physical/screen Action & Fate cards that have no corner sticker yet
 * (e.g. "FIRE FLAME" + "X1" or "-10 HP if failed" -> A-012).
 * Only returns a card code when the text resolves unambiguously to ONE canonical card.
 */
function matchCardByOcrText(title = '', variant = '', effectText = '') {
  const normTitle = normalizeOcrKey(title);
  const normVariant = normalizeOcrKey(variant);
  const normEffect = String(effectText || '').toUpperCase().replace(/\s+/g, ' ').trim();
  if (!normTitle) return { code: null, candidates: [] };

  // Run explicit title+variant matches first (e.g. "POISON X2", "HEAL H30", "ANTIDOTE FULL").
  const combinedKeys = [];
  if (normVariant && !normTitle.includes(normVariant)) {
    combinedKeys.push(normalizeOcrKey(`${normTitle} ${normVariant}`));
    combinedKeys.push(normalizeOcrKey(`${normTitle} ${normVariant} CARD`));
  }
  for (const key of [...new Set(combinedKeys.filter(Boolean))]) {
    const exactMatches = ALL_CANONICAL_CARDS.filter((c) => {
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
  const baseTitle = normTitle.replace(/\s+CARD$/, '').trim();
  const hasVarX1 = /\bX1\b/.test(normVariant);
  const hasVarX2 = /\bX2\b/.test(normVariant);
  const hasVarFull = /\bFULL\b/.test(normVariant);
  if (baseTitle === 'FIRE FLAME') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-033', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-012', candidates: [] };
    if (/-\s*20\s*HP/.test(normEffect)) return { code: 'A-033', candidates: [] };
    if (/-\s*10\s*HP/.test(normEffect)) return { code: 'A-012', candidates: [] };
    return { code: null, candidates: ['A-012', 'A-033'] };
  }
  if (baseTitle === 'POISON') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-018', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-017', candidates: [] };
    if (/-\s*20\s*HP/.test(normEffect)) return { code: 'A-018', candidates: [] };
    if (/-\s*10\s*HP/.test(normEffect)) return { code: 'A-017', candidates: [] };
    if (/RECEIVE\s+(?:ONE|1)\s+POISON\s+CARD/.test(normEffect)) return { code: 'F-029', candidates: [] };
    return { code: null, candidates: ['A-017', 'A-018', 'F-029'] };
  }
  if (baseTitle === 'LIGHTNING') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-037', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-016', candidates: [] };
    if (/-\s*20\s*HP/.test(normEffect)) return { code: 'A-037', candidates: [] };
    if (/-\s*10\s*HP/.test(normEffect)) return { code: 'A-016', candidates: [] };
    return { code: null, candidates: ['A-016', 'A-037'] };
  }
  if (baseTitle === 'SLEEPY') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-042', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-021', candidates: [] };
    if (/\b2\s*TURN\b|\bTWO\s*TURN\b/.test(normEffect)) return { code: 'A-042', candidates: [] };
    if (/\b1\s*TURN\b|\bONE\s*TURN\b/.test(normEffect)) return { code: 'A-021', candidates: [] };
    return { code: null, candidates: ['A-021', 'A-042'] };
  }
  if (baseTitle === 'ANTIDOTE') {
    if (hasVarFull && !hasVarX1 && !hasVarX2) return { code: 'A-004', candidates: [] };
    if (hasVarX2 && !hasVarX1 && !hasVarFull) return { code: 'A-003', candidates: [] };
    if (hasVarX1 && !hasVarX2 && !hasVarFull) return { code: 'A-002', candidates: [] };
    if (/\bALL\s+POISON\b/.test(normEffect)) return { code: 'A-004', candidates: [] };
    if (/\b2\s+POISON\b/.test(normEffect)) return { code: 'A-003', candidates: [] };
    if (/\b1\s+POISON\b/.test(normEffect)) return { code: 'A-002', candidates: [] };
    return { code: null, candidates: ['A-002', 'A-003', 'A-004'] };
  }
  if (baseTitle === 'ATTACK') {
    if (hasVarX2 && !hasVarX1) return { code: 'A-006', candidates: [] };
    if (hasVarX1 && !hasVarX2) return { code: 'A-005', candidates: [] };
    if (/\bTWO\s+TURN\b|\b2\s+TURN\b/.test(normEffect)) return { code: 'A-006', candidates: [] };
    if (/\bONE\s+TURN\b|\b1\s+TURN\b/.test(normEffect)) return { code: 'A-005', candidates: [] };
    return { code: null, candidates: ['A-005', 'A-006'] };
  }

  for (const key of [...new Set([normTitle, baseTitle].filter(Boolean))]) {
    const exactMatches = ALL_CANONICAL_CARDS.filter((c) => {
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
async function recognizeWithGroqVision(imageDataUrl, { minConfidence = DEFAULT_MIN_CONFIDENCE, zoomCropDataUrl = null } = {}) {
  const apiKey = import.meta?.env?.VITE_GROQ_API_KEY;
  if (!apiKey || apiKey === 'undefined') {
    return {
      code: null,
      confidence: 0,
      error: 'AI camera recognition is not configured (missing VITE_GROQ_API_KEY). Please enter the short card code manually.'
    };
  }

  const model = import.meta?.env?.VITE_GROQ_VISION_MODEL || DEFAULT_GROQ_VISION_MODEL;
  const catalog = buildRecognitionCatalogText();

  const groq = new Groq({
    apiKey,
    dangerouslyAllowBrowser: true
  });

  const prompt = [
    'Identify this Chu Yi TCG card (physical or on a screen). Most Action cards have NO corner code sticker yet; read the title, variant (X1/X2/FULL/H10-H40/D5-D20/V10-V40), and effect numbers (e.g. FIRE FLAME -10 HP=X1, -20 HP=X2).',
    'Return ONLY JSON: {"printedCode":str|null,"title":str|null,"variant":str|null,"effectText":str|null,"code":str|null,"confidence":0..1,"candidates":[],"reason":str}.',
    'If no card is clear, set code:null,title:null,confidence:0.',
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
  }, 15000);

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
      const waitMatch = String(msg).match(/try again in\s*([\d.]+)\s*(ms|s)/i);
      const waitSec = waitMatch
        ? Math.max(2, Math.ceil(Number(waitMatch[1]) / (waitMatch[2].toLowerCase() === 'ms' ? 1000 : 1)))
        : 12;
      return {
        code: null,
        confidence: 0,
        retryAfterSeconds: waitSec,
        error: `Scanner rate limit reached — please wait ${waitSec}s or enter the short card code manually.`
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
    // (critical for physical/digital Action Cards without printed corner code stickers, e.g. FIRE FLAME X1 vs X2)
    let ocrMatchedCode = null;
    if (!primaryCode && (raw?.title || raw?.variant || raw?.effectText)) {
      const ocrMatch = matchCardByOcrText(raw.title, raw.variant, raw.effectText);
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
