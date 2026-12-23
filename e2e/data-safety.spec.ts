import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { test, expect } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

test.describe('Data safety', () => {
  test('backup dialog opens from the header and offers export + restore', async ({ page }) => {
    await goToSetup(page);

    await page.getByTestId('header-backup').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('backup-export')).toBeVisible();
    await expect(page.getByTestId('backup-import-input')).toBeAttached();

    const before = await page.getByTestId('last-backup').innerText();
    // Export requests a JSON download without claiming the file is saved.
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('backup-export').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.json$/);
    await expect(page.getByTestId('backup-download-status')).toContainText(download.suggestedFilename());
    await expect(page.getByTestId('last-backup')).toHaveText(before);
    await page.getByTestId('backup-confirm-saved').click();
    await expect(page.getByTestId('last-backup')).not.toHaveText(before);
  });

  test('a blocked backup download never auto-restores or records a backup', async ({ page }) => {
    await goToSetup(page);
    const backup = await exportData(page);
    const before = await page.getByTestId('last-backup').innerText();
    await page.getByTestId('backup-import-input').setInputFiles({
      name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
    });
    const request = page.getByTestId('backup-restore-download');
    const confirm = page.getByTestId('backup-restore-confirm');
    await expect(request).toBeVisible();
    await expect(confirm).toHaveCount(0);
    // Browsers can silently ignore a download request.
    await page.evaluate(() => { HTMLAnchorElement.prototype.click = () => {}; });
    await request.click();
    await expect(page.getByTestId('backup-download-status')).toBeVisible();
    await expect(confirm).toBeVisible();
    await expect(page.getByTestId('last-backup')).toHaveText(before);

    // A thrown error during retry must also invalidate the previous request.
    await page.evaluate(() => { HTMLAnchorElement.prototype.click = () => { throw new Error('Blocked'); }; });
    await request.click();
    await expect(confirm).toHaveCount(0);
    await expect(page.getByTestId('last-backup')).toHaveText(before);
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });
});

async function exportData(page: Page) {
  await page.getByTestId('header-backup').click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
  return JSON.parse(await readFile(await file.path(), 'utf8'));
}

for (const size of [1, 15, 220]) {
  for (const preExport of [false, true]) {
    test(`restore ${size} results after two reloads, pre-export ${preExport}`, async ({ page }) => {
      await goToSetup(page);
      const backup = await exportData(page);
      const date = '2026-01-01T00:00:00.000Z';
      const history = Array.from({ length: size }, (_, i) => ({
        id: 'test-' + i, name: 'Test', date, buyIn: 5, prizePool: 40, playerCount: 8, leagueId: 'league',
        players: Array.from({ length: 8 }, (_, j) => ({
          name: 'P' + j, place: j + 1, payout: j ? 0 : 40, paidAmount: j ? 0 : 5,
          netBalance: j ? -5 : 35, rebuys: 0, knockouts: 0, addOn: false, bountyEarned: 0,
        })),
      })).sort((a,b) => a.id.localeCompare(b.id));
      backup.stores.history = history;
      backup.stores.leagues = [{ id: 'league', name: 'Test', createdAt: date, pointSystem: { entries: [] } }];
      backup.stores.gameDays = history.map(r => ({
        id: r.id, date, leagueId: 'league', tournamentResultId: r.id, participants: [], totalBuyIns: 40, totalPrizePool: 40, cashBalance: 0,
      }));
      await page.getByTestId('backup-import-input').setInputFiles({
        name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
      });
      if (preExport) {
        const [file] = await Promise.all([
          page.waitForEvent('download'), page.getByTestId('backup-restore-download').click(),
        ]);
        const previous = JSON.parse(await readFile(await file.path(), 'utf8'));
        expect(previous.stores.history).toEqual([]);
        await expect(page.getByTestId('backup-download-status')).toContainText(file.suggestedFilename());
      } else {
        await page.getByRole('alertdialog').getByRole('checkbox').uncheck();
      }
      await Promise.all([page.waitForEvent('load'), page.getByTestId('backup-restore-confirm').click()]);
      await expect(page.getByTestId('header-backup')).toBeVisible();
      await page.reload();
      const after = await exportData(page);
      expect(after.stores.history).toEqual(history);
      expect(after.stores.gameDays).toEqual(backup.stores.gameDays);
    });
  }
}

test('opening a template keeps the saved draft until the user applies it', async ({ page }) => {
  await goToSetup(page);
  const input = page.locator('#setup-basics input[type="text"]');
  await input.fill('My local draft');
  await expect.poll(() => page.evaluate(() => new Promise<string | undefined>((resolve, reject) => {
    const open = indexedDB.open('poker-timer-db');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const read = db.transaction('config').objectStore('config').get('current');
      read.onerror = () => reject(read.error);
      read.onsuccess = () => resolve(read.result?.name);
      db.close();
    };
  }))).toBe('My local draft');
  const payload = { name: 'Shared', players: [], levels: [
    { type: 'level', durationSeconds: 300, smallBlind: 5, bigBlind: 10 },
    { type: 'break', durationSeconds: 60 },
    { type: 'level', durationSeconds: 300, smallBlind: 10, bigBlind: 20 },
  ] };
  const encoded = Buffer.from(JSON.stringify({ fmt: '7mpx', kind: 'template', v: 1, payload })).toString('base64url');
  const open = async () => {
    await page.goto('about:blank');
    await page.goto('/#7mpx=' + encoded);
    await expect(page.getByTestId('shared-preview')).toContainText('Blindlevel (2) · Pausen (1)');
    await expect(input).toHaveValue('My local draft');
  };
  await open();
  const copy = page.getByRole('button', { name: 'Als Kopie speichern' });
  // Abort one real write. The preview must survive and allow another attempt.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      const request = put.apply(this, args);
      if (this.name === 'templates') {
        IDBObjectStore.prototype.put = put;
        this.transaction.abort();
      }
      return request;
    };
  });
  await copy.click();
  await expect(page.getByRole('alert').filter({ hasText: 'Speichern fehlgeschlagen' })).toBeVisible();
  await expect(copy).toBeEnabled();
  await expect(input).toHaveValue('My local draft');
  await copy.click();
  await expect(page.getByTestId('shared-preview')).toBeHidden();
  await page.reload();
  await expect(input).toHaveValue('My local draft');
  const data = await exportData(page);
  expect(data.stores.templates).toMatchObject([{ config: { name: 'Shared' } }]);
  await open();
  await page.getByText('Entwurf ersetzen').click();
  await expect(input).toHaveValue('Shared');
});

test('restore rehearsal verifies a separate database without marking or replacing the live backup', async ({ page }) => {
  await goToSetup(page);
  const backup = await exportData(page);
  const before = await page.getByTestId('last-backup').innerText();
  await page.getByText('Lokalen Betrieb prüfen').click();
  await expect(page.getByText('Lokaler TV-Kanal · Bereit')).toBeVisible();
  await expect(page.getByText('Speicher · Bereit', { exact: true })).toBeVisible();
  await page.getByText('Wiederherstellung testen', { exact: true }).click();
  const upload = (json: string) => page.getByTestId('trial-input').setInputFiles({
    name: 'trial.json', mimeType: 'application/json', buffer: Buffer.from(json),
  });
  await upload(JSON.stringify(backup));
  await expect(page.getByTestId('trial-status')).toContainText('erfolgreich');
  await upload('{');
  await expect(page.getByTestId('trial-status')).toContainText('fehlgeschlagen');
  await expect(page.getByTestId('last-backup')).toHaveText(before);
  await expect(page.getByTestId('backup-restore-confirm')).toHaveCount(0);
});

test('48-player rehearsal restores six tables and blocks the next hand until all confirm', async ({ page }) => {
  await startTournamentFast(page);
  await expect(page.getByText(/Lokal gespeichert/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Turnier fortsetzen', exact: true })).toBeVisible();
  const backup = await exportData(page);
  const c = backup.stores.checkpoint.config;
  c.players = Array.from({ length: 48 }, (_, i) => ({ ...c.players[0], id: 'p' + i, name: 'Guest ' + (i + 1) }));
  c.multiTable = { enabled: true, seatsPerTable: 8, autoBalanceOnElimination: false };
  c.tables = Array.from({ length: 6 }, (_, i) => ({
    id: 'table' + i, name: 'Table ' + (i + 1), status: 'active', maxSeats: 8, dealerSeat: 1,
    seats: Array.from({ length: 8 }, (_, j) => ({ seatNumber: j + 1, playerId: 'p' + (i * 8 + j) })),
  }));
  c.desk.hand = { round: 7, ready: ['table0','table1','table2','table3','table4'] };
  await page.getByTestId('backup-import-input').setInputFiles({
    name: 'large.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  });
  await page.getByRole('alertdialog').getByRole('checkbox').uncheck();
  await Promise.all([page.waitForEvent('load'), page.getByTestId('backup-restore-confirm').click()]);
  await page.getByRole('button', { name: 'Turnier fortsetzen', exact: true }).click();
  const panel = page.locator('#game-players');
  const search = panel.getByPlaceholder('Spieler suchen…');
  await expect(search).toBeVisible();
  const filter = panel.getByLabel('Spielerliste filtern');
  await filter.selectOption({ label: 'Table 6' });
  await expect(panel.getByText('Raus', { exact: true })).toHaveCount(8);
  await filter.selectOption('');
  const start = Date.now();
  await search.fill('Guest 48');
  await expect(panel.getByText('Raus', { exact: true })).toHaveCount(1);
  test.info().annotations.push({ type: 'search-48-ms', description: String(Date.now() - start) });
  await page.setViewportSize({ width: 390, height: 844 });
  const play = page.getByTestId('play-pause');
  const mobileClock = page.getByTestId('mobile-clock');
  await expect(mobileClock).toBeVisible();
  await expect(mobileClock).toBeDisabled();
  await expect(play).toBeDisabled();
  await page.getByRole('button', { name: 'Table 6 · Hand beendet' }).click();
  await expect(play).toBeEnabled();
  await expect(mobileClock).toBeEnabled();
  await mobileClock.click();
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await play.click();
  await expect(play).toBeDisabled();
  await expect(mobileClock).toBeDisabled();
  await expect(page.getByText('Hand Nr. 8')).toBeVisible();
});
