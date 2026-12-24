import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

async function exportStores(page: Page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
  return JSON.parse(await readFile(await download.path(), 'utf8')).stores;
}

test.describe('Tournament Flow — Core Lifecycle', () => {
  test('free rebuys and add-ons remain free after disabling and re-enabling both', async ({ page }) => {
    await goToSetup(page);
    await page.getByTestId('setup-tab-2').click();
    await page.locator('#setup-format > button').click();
    const rebuy = page.getByRole('button', { name: 'Rebuy aktivieren', exact: true });
    const addOn = page.getByRole('button', { name: 'Add-On aktivieren', exact: true });
    await rebuy.click();
    await addOn.click();
    const costs = page.getByRole('spinbutton', { name: 'Kosten', exact: true });
    await expect(costs).toHaveCount(2);
    for (const cost of await costs.all()) {
      await cost.fill('0');
      await cost.blur();
    }
    await page.getByRole('button', { name: 'Rebuy deaktivieren', exact: true }).click();
    await rebuy.click();
    await addOn.click();
    await expect(costs.nth(0)).toHaveValue('0');
    await expect(costs.nth(1)).toHaveValue('0');
  });

  test('free classic game keeps its own checkpoint across game night and saves one zero-cost result', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem('poker-timer-tour-completed', 'true'));
    await page.goto('/');
    const next = page.getByTestId('wizard-next');
    await next.click();
    await next.click();
    await page.locator('#wizard-buy-in').fill('0');
    await next.click();
    await next.click();
    await page.getByTestId('wizard-customize').click();
    const fee = page.getByRole('spinbutton', { name: 'Startgeld', exact: true });
    await expect(fee).toHaveValue('0');
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    await page.getByTestId('header-start').click();
    const out = page.getByText('Raus', { exact: true });
    await expect(out).toHaveCount(6);
    await page.getByTitle('Nächstes Level (N)').click();
    const timer = page.getByTestId('play-pause');
    await expect(timer).toHaveAttribute('aria-pressed', 'true');
    await timer.click();
    await out.first().click();
    await expect(out).toHaveCount(5);
    await page.reload();
    const saved = page.getByTestId('saved-timer');
    await expect(saved).toContainText('5 im Spiel');
    const before = await saved.innerText();
    await page.getByTestId('night-instant').click();
    await page.getByTestId('night-toggle').click();
    await page.getByRole('button', { name: 'Zur Einrichtung' }).click();
    await expect(saved).toHaveText(before);
    await page.getByTestId('header-resume').click();
    await expect(page.getByTestId('level-label')).toContainText('2');
    await expect(out).toHaveCount(5);
    for (let i = 0; i < 4; i++) await out.first().click();
    await page.getByRole('button', { name: 'Turnier abschließen' }).click();
    await expect(page.getByTestId('finished-tab-settle')).toBeVisible();
    await page.reload();
    await page.getByTestId('header-more').click();
    await page.getByTestId('header-menu-backup').click();
    const stores = await exportStores(page);
    expect(stores.checkpoint).toBeNull();
    expect(stores.history).toHaveLength(1);
    const [result] = stores.history;
    expect(result).toMatchObject({ buyIn: 0, prizePool: 0, playerCount: 6 });
    expect(result.players).toHaveLength(6);
    for (const player of result.players) expect(player).toMatchObject({ payout: 0, totalCost: 0, netBalance: 0 });
  });

  test('Setup → Start → Play → Finish', async ({ page }) => {
    // Skip wizard, go to setup
    await goToSetup(page);

    // A fresh setup has no players: the header start must refuse (validated start path)
    const startBtn = page.getByTestId('header-start');
    await expect(startBtn).toBeVisible({ timeout: 10000 });
    await startBtn.click();
    await expect(page.getByTestId('game-time')).toHaveCount(0);

    // Quick start creates players and enters game mode
    await page.getByTestId('quick-start-toggle-turbo').click();
    await page.getByTestId('quick-start-go-turbo').click();

    // Verify game mode shows timer
    const timerDisplay = page.getByTestId('game-time');
    await expect(timerDisplay).toBeVisible({ timeout: 15000 });

    // Verify controls work — play/pause button exists with aria-pressed
    const playPauseBtn = page.getByTestId('play-pause');
    await expect(playPauseBtn).toBeVisible({ timeout: 5000 });

    // Timer starts paused
    await expect(playPauseBtn).toHaveAttribute('aria-pressed', 'false');

    // Press space to play
    await page.keyboard.press('Space');
    await expect(playPauseBtn).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });

    // Press space to pause
    await page.keyboard.press('Space');
    await expect(playPauseBtn).toHaveAttribute('aria-pressed', 'false', { timeout: 5000 });
    const out = page.getByText('Raus', { exact: true });
    await expect(out).toHaveCount(8);
    for (let i = 0; i < 7; i++) await out.first().click();
    await page.getByRole('button', { name: 'Turnier abschließen' }).click();
    await expect(page.getByTestId('finished-tab-settle')).toBeVisible();
    await page.waitForTimeout(700);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.reload();
    await expect(page.getByTestId('header-backup')).toBeVisible();
    await page.reload();
    await page.getByTestId('header-backup').click();
    const stores = await exportStores(page);
    expect(stores.history).toHaveLength(1);
    expect(stores.history[0].events.filter((e: { type: string }) => e.type === 'player_eliminated')).toHaveLength(7);
    expect(stores.checkpoint).toBeNull();
  });

  for (const running of [true, false]) {
    test(`resume level 2 with payments, running ${running}`, async ({ page }) => {
      await startTournamentFast(page);
      await page.getByTestId('payments-toggle').click();
      const paid = page.locator('[data-testid^="pay-toggle-"]').first();
      await paid.click();
      await expect(paid).toHaveAttribute('aria-pressed', 'true');
      await page.getByTestId('payments-toggle').click();
      await page.getByTitle('Nächstes Level (N)').click();
      const toggle = page.getByTestId('play-pause');
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await page.waitForTimeout(1600);
      if (!running) await toggle.click();
      const timer = page.getByTestId('game-time');
      await page.waitForTimeout(700);
      const before = await timer.innerText();
      await page.reload();
      await page.getByRole('button', { name: running ? /Mit weitergelaufener Uhr fortsetzen/ : /^Turnier fortsetzen$/ }).click();
      await expect(toggle).toHaveAttribute('aria-pressed', String(running));
      if (!running) await expect(timer).toHaveText(before);
      await page.getByTestId('payments-toggle').click();
      await expect(page.locator('[data-testid^="pay-toggle-"][aria-pressed="true"]')).toHaveCount(1);
      await expect(page.locator('[data-testid^="pay-toggle-"][aria-pressed="false"]')).toHaveCount(7);
      await page.waitForTimeout(650);
      const snapshot = await page.evaluate(async () => {
        const { result } = await new Promise<IDBOpenDBRequest>(resolve => {
          const req = indexedDB.open('poker-timer-db');
          req.onsuccess = () => resolve(req);
        });
        const req = result.transaction('checkpoint').objectStore('checkpoint').get('current');
        return new Promise<{ timer: { currentLevelIndex: number }; events: { type: string }[] }>(resolve => {
          req.onsuccess = () => { result.close(); resolve(req.result); };
        });
      });
      expect(snapshot.timer.currentLevelIndex).toBe(1);
      expect(snapshot.events.filter(e => e.type === 'tournament_started')).toHaveLength(1);
    });
  }

  test('Timer runs and displays correctly', async ({ page }) => {
    await startTournamentFast(page);

    const timerDisplay = page.getByTestId('game-time');
    await expect(timerDisplay).toBeVisible({ timeout: 15000 });

    // Read initial timer value
    const initialText = await timerDisplay.textContent();
    expect(initialText).toBeTruthy();
    // Timer should show MM:SS format (e.g. "15:00" or "20:00")
    expect(initialText).toMatch(/\d{1,2}:\d{2}/);

    // Start the timer
    await page.keyboard.press('Space');

    // Wait 2.5 seconds for the timer to count down
    await page.waitForTimeout(2500);

    // Pause the timer
    await page.keyboard.press('Space');

    // Timer should have changed (counted down)
    const afterText = await timerDisplay.textContent();
    expect(afterText).toBeTruthy();
    expect(afterText).toMatch(/\d{1,2}:\d{2}/);

    // The timer value should have decreased (or at minimum, ticked)
    // Parse seconds from MM:SS
    const parseSeconds = (t: string) => {
      const match = t.match(/(\d{1,2}):(\d{2})/);
      if (!match) return 0;
      return parseInt(match[1]) * 60 + parseInt(match[2]);
    };

    const initialSeconds = parseSeconds(initialText!);
    const afterSeconds = parseSeconds(afterText!);
    expect(afterSeconds).toBeLessThan(initialSeconds);
  });
});
