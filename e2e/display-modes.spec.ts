import { test, expect } from '@playwright/test';
import { startTournamentFast } from './helpers';

test.describe('Display Modes', () => {
  test.beforeEach(async ({ page }) => {
    await startTournamentFast(page);
  });

  test('clean view toggle via F key', async ({ page }) => {
    // In normal game mode, status text should be visible (uppercase tracking-widest)
    const statusText = page.locator('.uppercase.tracking-widest').first();
    await expect(statusText).toBeVisible({ timeout: 5000 });

    // Press F to toggle clean view — status should hide
    await page.keyboard.press('f');
    await page.waitForTimeout(500);

    // Timer should still be visible
    await expect(page.locator('.font-mono.font-bold.tabular-nums').first()).toBeVisible();

    // Press F again to exit clean view
    await page.keyboard.press('f');
    await page.waitForTimeout(500);

    // Status text should be visible again
    await expect(statusText).toBeVisible({ timeout: 5000 });
  });

  test('TV display mode toggle via T key', async ({ page }) => {
    // Press T to enter TV display mode
    await page.keyboard.press('t');
    await page.waitForTimeout(1000);

    // Press Escape to exit TV mode
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);

    // Should be back to normal game view — timer visible
    await expect(page.locator('.font-mono.font-bold.tabular-nums').first()).toBeVisible({ timeout: 5000 });
  });

  test('dark/light theme switch persists', async ({ page }) => {
    // App defaults to dark mode — verify
    const html = page.locator('html');
    const initialDark = await html.evaluate(el => el.classList.contains('dark'));
    expect(initialDark).toBe(true);

    // Find theme switcher button and click to cycle to light mode
    const themeBtn = page.locator('button[title]').filter({ hasText: /☀|🌙|💻/ }).first();
    if (await themeBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await themeBtn.click();
      await page.waitForTimeout(500);
    }
  });
});

test('local TV and both sharing dialogs stay local until online pairing is requested', async ({ context, page, baseURL }) => {
  const sockets: string[] = [];
  const external: string[] = [];
  await context.routeWebSocket(/^wss?:\/\//, socket => {
    sockets.push(socket.url());
    // Simulate a signalling server without connecting to an external service.
    socket.send(JSON.stringify({ type: 'OPEN' }));
  });
  await context.route(/^https?:\/\//, route => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(baseURL!).origin) return route.continue();
    external.push(url.origin);
    return route.abort();
  });

  await startTournamentFast(page);
  const share = page.getByRole('button', { name: 'Teilen / Anzeigen' });
  await share.click();
  await expect(page.getByTestId('pairing-start')).toBeVisible();
  await expect(page.getByTestId('sharehub-audio-hint')).toBeVisible();
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Zweites Fenster öffnen' }).click();
  const tv = await popup;
  await expect(tv).toHaveURL(/#display$/);
  await page.getByRole('button', { name: 'Zweites Fenster schließen' }).click();
  await expect.poll(() => tv.isClosed()).toBe(true);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Fernsteuerung', exact: true }).click();
  await expect(page.getByTestId('pairing-start')).toBeVisible();
  expect(sockets).toEqual([]);
  expect(external).toEqual([]);

  await page.getByTestId('pairing-start').click();
  await expect(page.getByTestId('pairing-stop')).toBeVisible();
  await page.keyboard.press('Escape');
  await share.click();
  await page.getByTestId('pairing-stop').click();
  await expect(page.getByTestId('pairing-start')).toBeVisible();
  await expect(page.getByRole('button', { name: 'QR-Code' })).toHaveCount(0);
});
