import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

for (const [width, height] of [[320,568], [844,390], [1280,720]] as const) {
  test('private ledger and registration at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await goToSetup(page);
    await page.getByTestId('quick-start-toggle-turbo').click();
    await page.getByTestId('quick-start-go-turbo').click();
    const director = page.getByRole('button', { name: 'Turnierleitung', exact: true });
    await director.click();
    const dialog = page.getByRole('dialog', { name: 'Turnierleitung' });
    await expect(dialog).toBeVisible();
    for (const amount of ['0,60','0.40']) {
      await dialog.getByLabel('Betrag').fill(amount);
      await dialog.getByRole('button', { name: 'Buchen', exact: true }).click();
    }
    await dialog.getByText('Storno', { exact: true }).first().click();
    await dialog.getByText(/Gegenbuchung bestätigen/).click();
    await expect(dialog.getByText(/Bargeld laut Journal/)).toContainText('0,60');
    await dialog.getByRole('button', { name: 'Anmeldung' }).click();
    await dialog.getByLabel(/Namen einfügen/).fill('Nina\nNina\nFinn');
    await dialog.getByText('Anmelden (2)').click();
    await expect(dialog.getByText('Nina', { exact: true })).toBeVisible();
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await dialog.getByRole('button', { name: 'Schließen' }).click();
    await page.reload();
    await page.getByText('Turnier fortsetzen', { exact: true }).click();
    await director.click();
    await expect(dialog.getByText(/Bargeld laut Journal/)).toContainText('0,60');
    await dialog.getByRole('button', { name: 'Anmeldung' }).click();
    await expect(dialog.getByText('Finn', { exact: true })).toBeVisible();
  });
}

test('split a 21-person list, admit the waiting player and record one payment', async ({ page }) => {
  await goToSetup(page);
  await page.getByTestId('setup-tab-1').click();
  await page.getByTestId('field-limit').selectOption('20');
  await page.getByTestId('player-paste-toggle').click();
  await page.getByTestId('player-paste-input').fill(Array.from({ length: 21 }, (_, i) => 'P' + (i + 1)).join(', '));
  await page.getByTestId('split-queue').click();
  await page.getByTestId('setup-tab-3').click();
  await page.getByRole('button', { name: /Spiel starten/ }).click();
  const director = page.getByRole('button', { name: 'Turnierleitung', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Turnierleitung' });
  await director.click();
  await dialog.getByText('Anmeldung', { exact: true }).click();
  await expect(dialog.getByText('Platz prüfen')).toBeDisabled();
  await dialog.getByText('Schließen').click();
  await page.getByText('Raus', { exact: true }).first().click();
  await director.click();
  await dialog.getByText('Anmeldung', { exact: true }).click();
  await dialog.getByText('Platz prüfen').click();
  await dialog.getByLabel('Einsatz jetzt bar buchen').check();
  await dialog.getByText(/Platz und Stack bestätigen/).click();
  await expect(dialog.getByText('P21 · Gesetzt')).toBeVisible();
  await dialog.getByText('Kasse', { exact: true }).click();
  await expect(dialog.getByText('Beleg drucken')).toHaveCount(1);
});

test('aborted checkpoint withholds the receipt and allows retry or a recovery file', async ({ page }) => {
  await startTournamentFast(page);
  await page.getByRole('button', { name: 'Turnierleitung', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Turnierleitung' });
  await expect(dialog.getByText(/Lokal gespeichert/)).toBeVisible();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      const request = put.apply(this, args);
      if (this.name === 'checkpoint' && args[0]?.config?.desk?.rows?.length) {
        IDBObjectStore.prototype.put = put;
        this.transaction.abort();
      }
      return request;
    };
  });
  await dialog.getByLabel('Betrag').fill('1');
  await dialog.getByRole('button', { name: 'Buchen', exact: true }).click();
  const retry = dialog.getByText(/Speicherfehler · Erneut/);
  await expect(retry).toBeVisible();
  await expect(dialog.getByText('Beleg drucken')).toHaveCount(0);
  const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByText('Spielstand als Datei retten').click()]);
  const recovery = JSON.parse(await readFile(await file.path(), 'utf8'));
  expect(recovery.stores.checkpoint.config.desk.rows).toHaveLength(1);
  await retry.click();
  await expect(dialog.getByText('Beleg drucken')).toHaveCount(1);
});

test('payout and reversal survive switching away from settlement', async ({ page }) => {
  await startTournamentFast(page);
  await page.getByTestId('payments-toggle').click();
  const payments = page.locator('[data-testid^="pay-toggle-"]');
  for (const button of await payments.all()) await button.click();
  await page.getByTestId('payments-toggle').click();
  const out = page.getByText('Raus', { exact: true });
  for (let i = 0; i < 7; i++) await out.first().click();
  await expect(page.getByTestId('result-back')).toBeEnabled();
  const open = async () => {
    await page.getByTestId('finished-tab-settle').click();
    await page.getByText('Kasse · Auszahlung', { exact: true }).click();
  };
  await open();
  const payout = page.getByRole('button', { name: /Auszahlung bestätigen/ });
  await expect(payout.first()).toBeVisible();
  const originalCount = await payout.count();
  await payout.first().click();
  await expect(payout).toHaveCount(originalCount - 1);
  await page.getByTestId('finished-tab-standings').click();
  await open();
  await expect(payout).toHaveCount(originalCount - 1);
  await page.getByText('Storno', { exact: true }).click();
  await page.getByText(/Gegenbuchung bestätigen/).click();
  await expect(payout).toHaveCount(originalCount);
});

for (const count of [48, 96]) {
  test('start a full field of ' + count + ', search, navigate with keys and resume', async ({ page }) => {
    await page.setViewportSize(count === 48 ? { width: 1280, height: 720 } : { width: 390, height: 844 });
    await goToSetup(page);
    await page.getByTestId('setup-tab-1').click();
    await expect(page.getByTestId('field-limit')).toHaveValue('48');
    await page.getByTestId('player-paste-toggle').click();
    await page.getByTestId('player-paste-input').fill(Array.from({ length: count }, (_, i) => 'Guest ' + (i + 1)).join('\n'));
    if (count === 96) {
      await expect(page.getByTestId('player-paste-apply')).toBeDisabled();
      await page.getByTestId('field-limit').selectOption('96');
    }
    await page.getByTestId('player-paste-apply').click();
    await page.getByTestId('setup-tab-3').click();
    const before = Date.now();
    await page.getByRole('button', { name: /Spiel starten/ }).click();
    const seating = page.getByRole('dialog');
    await expect(seating.getByText('Guest ' + count, { exact: true })).toBeVisible();
    test.info().annotations.push({ type: 'start-' + count + '-ms', description: String(Date.now() - before) });
    await seating.getByRole('searchbox').fill('Guest ' + count);
    await expect(seating.getByText(/^Guest /)).toHaveCount(1);
    await seating.getByRole('button', { name: 'Turnier starten' }).click();
    const panel = page.locator('#game-players');
    const search = panel.getByPlaceholder('Spieler suchen…');
    await expect(panel.locator('[data-roster-row]')).toHaveCount(count);
    await expect(panel.getByLabel('Spielerliste filtern').locator('option')).toHaveCount(count / 8 + 4);
    const start = Date.now();
    await search.fill('Guest ' + count);
    await expect(panel.locator('[data-roster-row]')).toHaveCount(1);
    test.info().annotations.push({ type: 'search-' + count + '-ms', description: String(Date.now() - start) });
    await search.press('ArrowDown');
    await expect(panel.locator('[data-roster-row]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(search).toBeFocused();
    await expect(panel.locator('[data-roster-row]')).toHaveCount(count);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.reload();
    await page.getByRole('button', { name: 'Turnier fortsetzen', exact: true }).click();
    await expect(panel.locator('[data-roster-row]')).toHaveCount(count);
  });
}
