import { expect, test } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [820, 1180], [1024, 768], [1280, 720], [1440, 900]] as const) {
  test(`setup and game at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await goToSetup(page);
    const quick = page.getByTestId('quick-start-toggle-turbo');
    await expect(quick).toBeInViewport({ ratio: 1 });
    await quick.click();
    await expect(page.getByTestId('quick-start-go-turbo')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.getByTestId('quick-start-go-turbo').click();
    const play = page.getByTestId('play-pause');
    await expect(play).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('level-label')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.font-mono.font-bold.tabular-nums').first()).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    const box = await play.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'false');
  });
}

test('only one main window writes, local TV works and a fresh window can take over', async ({ context, page }) => {
  await goToSetup(page);
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByTestId('another-window')).toBeVisible();
  await expect(second.getByTestId('header-backup')).toHaveCount(0);
  const tv = await context.newPage();
  await tv.goto('/#display');
  await expect(tv.locator('#root')).not.toBeEmpty();
  await expect(tv.getByTestId('another-window')).toHaveCount(0);
  await page.close();
  await second.getByRole('button', { name: 'Erneut versuchen' }).click();
  await expect(second.getByTestId('header-backup')).toBeVisible();
});

test('failed result save keeps the game recoverable until retry succeeds', async ({ page }) => {
  await goToSetup(page);
  await page.getByTestId('quick-start-toggle-turbo').click();
  await page.getByTestId('quick-start-go-turbo').click();
  const out = page.getByText('Raus', { exact: true });
  await expect(out).toHaveCount(8);
  for (let i = 0; i < 6; i++) await out.first().click();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      const request = put.apply(this, args);
      if (this.name === 'history') {
        IDBObjectStore.prototype.put = put;
        this.transaction.abort();
      }
      return request;
    };
  });
  await out.first().click();
  await page.getByRole('button', { name: 'Turnier abschließen' }).click();
  const retry = page.getByRole('button', { name: 'Erneut versuchen' });
  await expect(retry).toBeVisible();
  await expect(page.getByTestId('result-back')).toBeDisabled();
  await retry.click();
  await expect(page.getByTestId('result-back')).toBeEnabled();
  await page.getByTestId('result-back').click();
  await expect(page.getByTestId('header-backup')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('header-backup')).toBeVisible();
  await expect(page.getByText('Turnier fortsetzen', { exact: true })).toHaveCount(0);
});

test('mobile menu, list preview and navigation work without a mouse', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await goToSetup(page);
  const more = page.getByTestId('header-more');
  await more.press('Enter');
  await expect(page.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('menuitem').last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await more.click();
  await page.getByTestId('header-menu-backup').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByTestId('setup-tab-1').click();
  await page.getByTestId('field-limit').selectOption('20');
  await page.getByTestId('player-paste-toggle').click();
  const paste = page.getByTestId('player-paste-input');
  await paste.fill(Array.from({ length: 21 }, (_, i) => 'P' + i).join(', '));
  await expect(page.getByTestId('player-paste-apply')).toBeDisabled();
  await paste.fill('Anna, Bob, ANNA, Cem, Dee');
  await expect(page.getByText(/Mehrfach genannt/)).toContainText('Anna');
  await page.getByTestId('player-paste-apply').click();
  await page.getByTestId('setup-tab-3').click();
  await expect(page.locator('#opening-ledger')).toContainText('Kasse zum Start');
  await expect(page.locator('#opening-ledger').locator('..')).toContainText('40,00 €');
  await page.getByRole('button', { name: /Spiel starten/ }).click();
  const nav = page.getByRole('navigation', { name: 'Turnierbereiche' });
  await nav.getByText('Spieler').click();
  await expect(page.locator('#game-players')).toBeFocused();
  await expect(page.getByText('Anna', { exact: true }).first()).toBeInViewport();
  await nav.getByText('Turnierinfos').click();
  await expect(page.locator('#game-info')).toBeFocused();
  await nav.getByRole('button', { name: /Zurück zur Uhr/ }).click();
  await expect(page.getByTestId('play-pause')).toBeFocused();
  await expect(page.getByTestId('play-pause')).toBeInViewport({ ratio: 1 });
});

test('manual time corrections respect the paused state and timer bounds', async ({ page }) => {
  await startTournamentFast(page);
  await page.getByRole('button', { name: 'Zeit anpassen' }).click();
  const slider = page.getByRole('slider');
  await slider.press('PageUp');
  await expect(slider).toHaveAttribute('aria-valuetext', '05:00');
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', '06:00');
  await slider.click();
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('play-pause').click();
  await slider.click();
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'true');
});

test('cancelling quick start preserves the existing recovery point', async ({ page }) => {
  await startTournamentFast(page);
  await page.getByText('Raus', { exact: true }).first().click();
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(7);
  await expect.poll(() => page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>(resolve => {
      const open = indexedDB.open('poker-timer-db');
      open.onsuccess = () => resolve(open.result);
    });
    try {
      return await new Promise<number>(resolve => {
        const req = db.transaction('checkpoint').objectStore('checkpoint').getAll();
        req.onsuccess = () => resolve(req.result[0]?.config?.players.filter((p: { status: string }) => p.status === 'active').length ?? 0);
      });
    } finally { db.close(); }
  })).toBe(7);
  await page.reload();
  await page.getByTestId('quick-start-toggle-turbo').click();
  await page.getByTestId('quick-start-go-turbo').click();
  await expect(page.getByText('Gespeicherten Spielstand ersetzen?')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Turnier fortsetzen', exact: true }).click();
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(7);
});
