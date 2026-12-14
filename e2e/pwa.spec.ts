import { test, expect } from '@playwright/test';
import { skipWizard } from './helpers';

test.describe('PWA Basics', () => {
  test('App loads and shows setup page', async ({ page }) => {
    await skipWizard(page);
    await page.goto('/');

    // Page should load without errors
    await expect(page).toHaveTitle(/Poker|7Mountain/i, { timeout: 15000 });

    // Setup page elements should be visible
    // The start button with ▶ prefix
    const startBtn = page.locator('button:has-text("▶")').first();
    await expect(startBtn).toBeVisible({ timeout: 15000 });

    // At least one collapsible section should be visible (setup uses CollapsibleSection cards)
    const sections = page.locator('button[aria-expanded]');
    const sectionCount = await sections.count();
    expect(sectionCount).toBeGreaterThan(0);

    // Player name inputs should be visible (default players)
    const playerInputs = page.locator('input[type="text"]');
    const inputCount = await playerInputs.count();
    expect(inputCount).toBeGreaterThanOrEqual(1);
  });

  test('a complete tournament can run and finish offline after initial load', async ({ page, context }) => {
    await skipWizard(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
    await expect(page.getByTestId('quick-start-toggle-turbo')).toBeVisible();

    await page.getByTestId('quick-start-toggle-turbo').click();
    await page.getByTestId('quick-start-go-turbo').click();
    const play = page.getByTestId('play-pause');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await play.click();
    const out = page.getByText('Raus', { exact: true });
    await expect(out).toHaveCount(8);
    for (let i = 0; i < 7; i++) await out.first().click();
    await expect(page.getByTestId('result-back')).toBeEnabled();
    await page.getByTestId('result-back').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByTestId('header-more').click();
    await page.getByTestId('header-menu-history').click();
    await expect(page.getByRole('dialog')).toContainText('Spieler 8');
    await context.setOffline(false);
  });

  test('Service worker registers', async ({ page }) => {
    await skipWizard(page);
    await page.goto('/');

    const registered = await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active);
    expect(registered).toBe(true);
  });

  test('Voice files of the active language are cached for offline use, not precached', async ({ page }) => {
    test.setTimeout(90000);
    await skipWizard(page);
    await page.goto('/');
    await page.getByTestId('header-backup').click();
    await page.getByTestId('offline-voice').click();
    const expected = await page.evaluate(async () => {
      const res = await fetch(`${document.baseURI.replace(/\/$/, '')}/audio-index.json`);
      return ((await res.json()) as { de: string[] }).de.length;
    });
    expect(expected).toBeGreaterThan(200);
    await expect.poll(
      async () => page.evaluate(async () => (await (await caches.open('audio-cache')).keys()).length),
      { timeout: 60000, intervals: [2000] },
    ).toBe(expected);
    const info = await page.evaluate(async () => {
      const urls = (await (await caches.open('audio-cache')).keys()).map((r) => new URL(r.url).pathname);
      let precachedMp3 = 0;
      for (const name of await caches.keys()) {
        if (name === 'audio-cache') continue;
        precachedMp3 += (await (await caches.open(name)).keys()).filter((r) => r.url.endsWith('.mp3')).length;
      }
      return { en: urls.filter((u) => u.includes('/audio/en/')).length, precachedMp3 };
    });
    expect(info).toEqual({ en: 0, precachedMp3: 0 });
  });
});
