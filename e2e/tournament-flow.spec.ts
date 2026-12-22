import { test, expect } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

test.describe('Tournament Flow — Core Lifecycle', () => {
  test('Setup → Start → Play → Finish', async ({ page }) => {
    // Skip wizard, go to setup
    await goToSetup(page);

    // A fresh setup has no players: the header start must refuse (validated start path)
    const startBtn = page.locator('button:has-text("▶")').first();
    await expect(startBtn).toBeVisible({ timeout: 10000 });
    await startBtn.click();
    await expect(page.locator('.font-mono.font-bold.tabular-nums')).toHaveCount(0);

    // Quick start creates players and enters game mode
    await page.getByTestId('quick-start-toggle-turbo').click();
    await page.getByTestId('quick-start-go-turbo').click();

    // Verify game mode shows timer (font-mono.font-bold.tabular-nums)
    const timerDisplay = page.locator('.font-mono.font-bold.tabular-nums').first();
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
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
    const { readFile } = await import('node:fs/promises');
    const { stores } = JSON.parse(await readFile(await download.path(), 'utf8'));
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
      const timer = page.locator('.font-mono.font-bold.tabular-nums').first();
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

    const timerDisplay = page.locator('.font-mono.font-bold.tabular-nums').first();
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
