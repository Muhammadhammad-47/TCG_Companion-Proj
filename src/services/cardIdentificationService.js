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
  resolveCanonicalCard,
  buildRecognitionCatalogText
} from '../game/data/cardRegistry';

const DEFAULT_GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';
const DEFAULT_MIN_CONFIDENCE = 0.7;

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
    'The card may be a physical card (with or without a corner code sticker) OR a digital card image shown on another mobile/tablet screen.',
    'Match BOTH any printed/sticker code (exact uppercase dashed format like A-028 or F-001) AND the card title, artwork, pack style, ET cost, or element against the catalog below.',
    'Return ONLY a strict JSON object with keys:',
    '- "code": exact canonical code from the catalog below (e.g. "A-028" or "F-001"), or null if unreadable/uncertain/no card visible.',
    '- "confidence": number from 0 to 1.',
    '- "candidates": array of up to 3 possible codes if ambiguous, otherwise [].',
    '- "reason": short explanation.',
    'Never guess an unrelated card. If no card is clearly visible or you are unsure, set "code": null and "confidence": 0.',
    '',
    'OFFICIAL CATALOG:',
    catalog
  ].join('\n');

  const requestPayload = {
    model,
    temperature: 0,
    max_tokens: 600,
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
    throw reqErr;
  } finally {
    clearTimeout(timeoutId);
  }

  const content = response?.choices?.[0]?.message?.content || '';
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    return {
      code: null,
      confidence: 0,
      error: 'AI camera scan returned an unreadable response. Please retry or enter the short card code manually.'
    };
  }
  return {
    code: parsed?.code || null,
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
    const primaryCode = primaryResolved?.status === 'ok' ? primaryResolved.normalizedCode : null;
    const conflictingCandidates = primaryCode
      ? [...new Set([primaryCode, ...candidates])]
      : candidates;
    const hasCandidateConflict = Boolean(primaryCode && conflictingCandidates.length > 1);

    if ((!raw?.code || confidence < minConfidence) || hasCandidateConflict) {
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

    const resolved = resolveCanonicalCard(raw.code);
    return {
      ...resolved,
      source: 'camera',
      confidence,
      reason: raw?.reason || ''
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
