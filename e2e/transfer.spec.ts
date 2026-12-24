import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

async function downloadFile(page: Page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
  const code = await page.getByTestId('export-code').innerText();
  expect(code).toMatch(/^[A-F0-9]{12}$/);
  return { code, file: { name: file.suggestedFilename(), mimeType: 'application/json', buffer: await readFile(await file.path()) } };
}

test('move a paused game from a phone to a clean English browser and resume', async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startTournamentFast(page);
  const play = page.getByTestId('play-pause');
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await play.click();
  await expect(play).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-backup').click();
  await expect(page.getByTestId('backup-import-input')).toHaveCount(0);
  await page.getByTestId('move-guide').locator('summary').click();
  await expect(page.getByTestId('move-guide')).toContainText('Neues Gerät');
  const { code, file } = await downloadFile(page);
  expect(JSON.parse(file.buffer.toString()).stores.checkpoint.timer.wasRunning).toBe(false);
  await expect(page.getByTestId('saved-scope')).toHaveCount(0);
  await page.getByTestId('backup-confirm-saved').click();
  await expect(page.getByTestId('saved-scope')).toContainText(code);
  await page.reload();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-backup').click();
  await expect(page.getByTestId('saved-scope')).toContainText('Mit Spielstand');
  const target = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  try {
    const other = await target.newPage();
    await other.addInitScript(() => localStorage.setItem('poker-timer-language', 'en'));
    await goToSetup(other);
    await other.getByTestId('header-more').click();
    await other.getByTestId('header-menu-backup').click();
    await other.getByTestId('backup-import-input').setInputFiles(file);
    await expect(other.getByTestId('import-code')).toHaveText(code);
    await expect(other.getByTestId('last-trial')).toBeVisible();
    const modal = other.getByRole('alertdialog');
    await expect(modal).toContainText('File tested successfully');
    await expect(modal.getByRole('row', { name: 'Game snapshot No Yes' })).toBeVisible();
    expect(await modal.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await modal.getByRole('checkbox').uncheck();
    const confirm = other.getByTestId('backup-restore-confirm');
    await other.getByTestId('check-code').fill('bad');
    await expect(confirm).toBeDisabled();
    await expect(modal.getByRole('alert')).toContainText('differ');
    await other.getByTestId('check-code').fill(code.toLowerCase());
    await expect(confirm).toBeEnabled();
    await Promise.all([other.waitForEvent('load'), confirm.click()]);
    await other.getByTestId('header-more').click();
    await other.getByTestId('header-menu-backup').click();
    await expect(other.getByTestId('last-restore')).toContainText(code);
    await expect(other.getByTestId('saved-scope')).toHaveCount(0);
    await other.keyboard.press('Escape');
    await other.getByRole('button', { name: 'Resume tournament', exact: true }).click();
    await expect(other.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'false');
  } finally { await target.close(); }
});

test('reject a failed rehearsal and leave the live stores and confirmed receipt intact', async ({ page }) => {
  await goToSetup(page);
  await page.getByTestId('header-backup').click();
  const { code, file } = await downloadFile(page);
  await page.getByTestId('backup-confirm-saved').click();
  // Keep the patched factory alive until the asynchronous file read has finished.
  const fault = await page.evaluateHandle(() => {
    const state = { factory: indexedDB, attempts: 0 };
    const original = state.factory.open.bind(state.factory);
    state.factory.open = (name, version) => {
      if (name.startsWith('poker-timer-trial-')) {
        state.attempts++;
        throw new Error('test failure');
      }
      return original(name, version);
    };
    return state;
  });
  await page.getByTestId('backup-import-input').setInputFiles(file);
  await expect.poll(() => fault.evaluate(state => state.attempts)).toBe(1);
  await fault.dispose();
  await expect(page.getByRole('alert')).toContainText('Probe fehlgeschlagen');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByTestId('last-trial')).toHaveCount(0);
  await expect(page.getByTestId('last-restore')).toHaveCount(0);
  await expect(page.getByTestId('saved-scope')).toContainText(code);
});

test('offline readiness checks the actual app files and current language without a network', async ({ page, context }) => {
  test.setTimeout(90000);
  await goToSetup(page);
  // Wait for clients.claim() as well as activation before the first reload.
  await page.waitForFunction(async () => {
    const { active } = await navigator.serviceWorker.ready;
    return active?.state === 'activated' && active === navigator.serviceWorker.controller;
  });
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  await page.getByTestId('header-backup').click();
  const check = page.getByTestId('offline-check');
  const state = page.getByTestId('offline-state');
  await check.click();
  const report = page.getByRole('status').filter({ has: state });
  await expect(state, await report.innerText()).toHaveText('Turnier offline bereit');
  await page.getByTestId('offline-voice').click();
  await expect(state).toHaveText('Vollständig offline bereit', { timeout: 60000 });
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByTestId('header-backup').click();
  await check.click();
  await expect(state).toHaveText('Vollständig offline bereit');
  await page.evaluate(async () => {
    const audio = await caches.open('audio-cache');
    await audio.delete((await audio.keys())[0]!);
  });
  await check.click();
  await expect(state).toHaveText('Turnier offline bereit');
  await page.evaluate(async () => {
    const precache = await caches.open((await caches.keys()).find(k => k.includes('precache'))!);
    const css = (await precache.keys()).find(key => new URL(key.url).pathname.endsWith('.css'))!;
    await precache.delete(css);
  });
  await check.click();
  await expect(state).toHaveText('Offline-Start nicht bestätigt');
  await context.setOffline(false);
});

test('an incomplete backup cannot replace an existing paused checkpoint', async ({ page }) => {
  await startTournamentFast(page);
  await page.getByTestId('play-pause').click();
  await page.getByTestId('play-pause').click();
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(page.getByText('Turnier fortsetzen', { exact: true })).toBeVisible();
  await page.getByTestId('header-backup').click();
  const original = JSON.parse((await downloadFile(page)).file.buffer.toString());
  const partial = { ...original, stores: { ...original.stores, checkpoint: null } };
  delete partial.stores.history;
  await page.getByTestId('backup-import-input').setInputFiles({
    name: 'incomplete.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(partial)),
  });
  await expect(page.getByText('Ungültige Backup-Datei.')).toBeVisible();
  await expect(page.getByTestId('backup-restore-confirm')).toHaveCount(0);
  await page.reload();
  await page.getByTestId('header-backup').click();
  const after = JSON.parse((await downloadFile(page)).file.buffer.toString());
  expect(after.stores.checkpoint).toEqual(original.stores.checkpoint);
  expect(after.stores.history).toEqual(original.stores.history);
});

test('blocked IndexedDB preserves the paused game through fallback storage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
  });
  await startTournamentFast(page);
  await expect(page.getByText(/Eingeschränkter Speicher/).first()).toBeVisible();
  await page.getByText('Raus', { exact: true }).first().click();
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(7);
  await page.reload();
  await page.getByText('Turnier fortsetzen', { exact: true }).click();
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(7);
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'false');
});
