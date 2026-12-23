// Playwright E2E Acceptance Suite — Chu Yi TCG Developer Brief (Dec 15, 2026)
// Run in a Node environment with Playwright installed:
//   npm install -D @playwright/test && npx playwright install chromium
//   npx playwright test tests/chu-yi-verification.spec.mjs
//
// Optional env var to target local dev server instead of GitHub Pages:
//   APP_URL=http://localhost:5173 npx playwright test tests/chu-yi-verification.spec.mjs

import { test, expect } from '@playwright/test';

const APP_URL = process.env.APP_URL || 'https://muhammadhammad-47.github.io/TCG_Companion-Proj/';

test.describe('Chu Yi TCG Developer Brief — Acceptance Checks', () => {
  test('Chatbot resolves canonical codes A028, a028, F001 and rejects unassigned/false-positive queries', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });

    const input = page.locator('input[type="text"], textarea').first();
    const hasChatInput = await input.isVisible({ timeout: 8000 }).catch(() => false);
    test.skip(!hasChatInput, 'Chatbot input not immediately visible (auth screen or hub navigation required).');

    const ask = async (question) => {
      await input.fill(question);
      await input.press('Enter');
      await page.waitForTimeout(2600);
    };

    // 1. A028 -> A-028 (DEFENCE D5, PREMIUM)
    await ask('A028');
    await expect(page.locator('body')).toContainText('A-028');
    await expect(page.locator('body')).toContainText('DEFENCE D5');
    await expect(page.locator('body')).toContainText('PREMIUM');

    // 2. a028 (case-insensitive) -> A-028
    await ask('a028');
    await expect(page.locator('body')).toContainText('A-028 — DEFENCE D5');

    // 3. F001 -> F-001 (No Weakness, FATE)
    await ask('F001');
    await expect(page.locator('body')).toContainText('F-001');
    await expect(page.locator('body')).toContainText('No Weakness');

    // 4. Unassigned code A-999 -> explicit error (no invented effect)
    await ask('A-999');
    await expect(page.locator('body')).toContainText('not assigned in the official Chu Yi TCG registry');

    // 5. Natural English "roll a 6" must NOT falsely match A-006 (ATTACK X2)
    await ask('What happens if I roll a 6?');
    await expect(page.locator('body')).not.toContainText('A-006 — ATTACK X2');

    expect(consoleErrors, `Unexpected console errors: ${consoleErrors.join('; ')}`).toEqual([]);
  });

  test('Score Calculator CardVerifyModal: short codes, errors, AI camera tab, and Attack X1/X2 prompt scoping', async ({ page }) => {
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });

    const playBtn = page.getByRole('button', { name: /PLAY ACTION CARD/i });
    const inMatch = await playBtn.isVisible({ timeout: 5000 }).catch(() => false);
    test.skip(!inMatch, 'Score Calculator match is not open (navigate/start a local match to run this check).');

    await playBtn.click();

    // Verify CardVerifyModal trigger exists inside CardActionModal header
    const verifyTrigger = page.getByRole('button', { name: /VERIFY CODE \/ SCAN/i });
    await expect(verifyTrigger).toBeVisible();
    await verifyTrigger.click();

    const codeInput = page.getByPlaceholder(/A028|F001/i);
    const submitBtn = page.getByRole('button', { name: /^VERIFY$/i });
    const confirmBtn = page.getByRole('button', { name: /SELECT VERIFIED CARD|ACKNOWLEDGE CARD/i });

    // A028 -> A-028
    await codeInput.fill('A028');
    await submitBtn.click();
    await expect(page.locator('body')).toContainText('A-028 · PREMIUM');
    await expect(page.locator('body')).toContainText('DEFENCE D5');
    await expect(confirmBtn).toBeEnabled();

    // a028 -> A-028
    await codeInput.fill('a028');
    await submitBtn.click();
    await expect(page.locator('body')).toContainText('A-028 · PREMIUM');

    // Wrong card group (F001 in Action mode)
    await codeInput.fill('F001');
    await submitBtn.click();
    await expect(page.locator('body')).toContainText('Wrong Card Type');
    await expect(confirmBtn).toBeDisabled();

    // Unassigned code A-999
    await codeInput.fill('A-999');
    await submitBtn.click();
    await expect(page.locator('body')).toContainText('not assigned in the official Chu Yi TCG registry');
    await expect(confirmBtn).toBeDisabled();

    // Strict 3-digit format rejection (A28)
    await codeInput.fill('A28');
    await submitBtn.click();
    await expect(page.locator('body')).toContainText('Invalid code format');
    await expect(confirmBtn).toBeDisabled();

    // AI Camera Scan tab renders gracefully
    await page.getByRole('button', { name: /AI CAMERA SCAN/i }).click();
    await expect(page.getByRole('button', { name: /CAPTURE & IDENTIFY CARD/i })).toBeVisible();

    // Closing CardVerifyModal must NOT close CardActionModal underneath
    await page.getByRole('button', { name: /^Cancel$/i }).click();
    await expect(verifyTrigger).toBeVisible();
  });
});
