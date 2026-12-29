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

  const attemptKeys = [];
  if (normVariant && !normTitle.includes(normVariant)) {
    attemptKeys.push(normalizeOcrKey(`${normTitle} ${normVariant}`));
    attemptKeys.push(normalizeOcrKey(`${normTitle} ${normVariant} CARD`));
  }
  attemptKeys.push(normTitle);
  attemptKeys.push(normTitle.replace(/\s+CARD$/, '').trim());

  const uniqueKeys = [...new Set(attemptKeys.filter(Boolean))];
  for (const key of uniqueKeys) {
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

  // Disambiguate cards that share identical artwork & base title using printed effect-box numbers
  const baseTitle = normTitle.replace(/\s+CARD$/, '').trim();
  if (baseTitle === 'FIRE FLAME') {
    if (/\bX1\b/.test(normVariant) || /-\s*10\s*HP/.test(normEffect)) return { code: 'A-012', candidates: [] };
    if (/\bX2\b/.test(normVariant) || /-\s*20\s*HP/.test(normEffect)) return { code: 'A-033', candidates: [] };
    return { code: null, candidates: ['A-012', 'A-033'] };
  }
  if (baseTitle === 'POISON') {
    if (/\bX1\b/.test(normVariant) || /-\s*10\s*HP/.test(normEffect)) return { code: 'A-017', candidates: [] };
    if (/\bX2\b/.test(normVariant) || /-\s*20\s*HP/.test(normEffect)) return { code: 'A-018', candidates: [] };
    return { code: null, candidates: ['A-017', 'A-018'] };
  }
  if (baseTitle === 'LIGHTNING') {
    if (/\bX1\b/.test(normVariant) || /-\s*10\s*HP/.test(normEffect)) return { code: 'A-016', candidates: [] };
    if (/\bX2\b/.test(normVariant) || /-\s*20\s*HP/.test(normEffect)) return { code: 'A-037', candidates: [] };
    return { code: null, candidates: ['A-016', 'A-037'] };
  }
  if (baseTitle === 'SLEEPY') {
    if (/\bX1\b/.test(normVariant) || /\b1\s*TURN\b/.test(normEffect)) return { code: 'A-021', candidates: [] };
    if (/\bX2\b/.test(normVariant) || /\b2\s*TURN\b/.test(normEffect)) return { code: 'A-042', candidates: [] };
    return { code: null, candidates: ['A-021', 'A-042'] };
  }
  if (baseTitle === 'ANTIDOTE') {
    if (/\bFULL\b/.test(normVariant) || /\bALL\s+POISON\b/.test(normEffect)) return { code: 'A-004', candidates: [] };
    if (/\bX2\b/.test(normVariant) || /\b2\s+POISON\b/.test(normEffect)) return { code: 'A-003', candidates: [] };
    if (/\bX1\b/.test(normVariant) || /\b1\s+POISON\b/.test(normEffect)) return { code: 'A-002', candidates: [] };
    return { code: null, candidates: ['A-002', 'A-003', 'A-004'] };
  }
  if (baseTitle === 'ATTACK') {
    if (/\bX1\b/.test(normVariant) || /\bONE\s+TURN\b|\b1\s+TURN\b/.test(normEffect)) return { code: 'A-005', candidates: [] };
    if (/\bX2\b/.test(normVariant) || /\bTWO\s+TURN\b|\b2\s+TURN\b/.test(normEffect)) return { code: 'A-006', candidates: [] };
    return { code: null, candidates: ['A-005', 'A-006'] };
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
async function recognizeWithGroqVision(imageDataUrl, { minConfidence = DEFAULT_MIN_CONFIDENCE } = {}) {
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
    'You are identifying a Chu Yi TCG Action or Fate card from a live camera frame.',
    'IMPORTANT: Most physical and digital Action Cards do NOT have a corner sticker code printed on them yet — read the BIG printed title, variant badge (like X1, X2, FULL, H10-H40, D5-D20, V10-V40), and the effect text carefully.',
    'WARNING: Some pairs like FIRE FLAME X1 vs X2 share identical artwork and gold borders! Always read the exact variant (X1 vs X2) AND the exact HP/turn numbers in the effect box (e.g. "-10 HP" = X1, "-20 HP" = X2).',
    'The card may be held physically OR shown on another mobile/tablet/computer screen.',
    'Return ONLY a strict JSON object with keys:',
    '- "printedCode": exact printed sticker code (like "A-012" or "F-001") if visible, otherwise null.',
    '- "title": exact bold card title visible on the card (e.g. "FIRE FLAME"), or null if no card.',
    '- "variant": exact multiplier/tier/variant text visible below or beside the title (e.g. "X1", "X2", "H30", "D5", "FULL", "V10"), or null.',
    '- "effectText": short verbatim snippet of the effect box text (especially HP/turn/poison numbers), or null.',
    '- "code": exact canonical code from the catalog below (e.g. "A-012" or "F-001"), or null if unreadable/no card visible.',
    '- "confidence": number from 0 to 1.',
    '- "candidates": array of up to 3 possible codes if genuinely ambiguous, otherwise [].',
    '- "reason": short explanation of what text/visual matched.',
    'If no card is clearly visible, set "code": null, "title": null, and "confidence": 0.',
    '',
    'OFFICIAL CATALOG:',
    catalog
  ].join('\n');

  const requestPayload = {
    model,
    temperature: 0,
    max_tokens: 900,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: { url: imageDataUrl }
          }
        ]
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
