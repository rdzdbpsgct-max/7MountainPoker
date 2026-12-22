import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

// A competing transaction holds the store until the test releases it.
async function holdWrites(page: Page, store: 'history' | 'checkpoint') {
  return page.evaluateHandle(async store => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('poker-timer-db');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(store, 'readwrite');
    const lock = { held: true };
    const keepAlive = () => {
      if (lock.held) tx.objectStore(store).count().onsuccess = keepAlive;
    };
    tx.oncomplete = () => db.close();
    keepAlive();
    return lock;
  }, store);
}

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
  const admit = dialog.getByText(/Platz und Stack bestätigen/);
  await expect(admit).toContainText(/P21.*Einzeltisch.*10,00 €.*Bar/);
  const lock = await holdWrites(page, 'checkpoint');
  await admit.evaluate((el: HTMLButtonElement) => { el.click(); el.click(); });
  await expect(dialog.getByText('Wird lokal gespeichert …')).toBeVisible();
  await lock.evaluate(state => { state.held = false; });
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
  await page.getByRole('button', { name: 'Turnier abschließen' }).click();
  await expect(page.getByTestId('result-back')).toBeEnabled();
  const open = async () => {
    await page.getByTestId('finished-tab-settle').click();
    await page.getByText('Kasse · Auszahlung', { exact: true }).click();
  };
  await open();
  const payout = page.getByRole('button', { name: /Auszahlung bestätigen/ });
  await expect(payout.first()).toBeVisible();
  const originalCount = await payout.count();
  const lock = await holdWrites(page, 'history');
  await payout.first().evaluate((el: HTMLButtonElement) => { el.click(); el.click(); });
  await page.getByTestId('finished-tab-standings').click();
  await open();
  await expect(payout).toHaveCount(originalCount);
  await expect(payout.first()).toBeDisabled();
  await expect(page.getByText('Beleg drucken')).toHaveCount(8);
  await lock.evaluate(state => { state.held = false; });
  await expect(payout).toHaveCount(originalCount - 1);
  await expect(page.getByText('Beleg drucken')).toHaveCount(9);
  await page.getByTestId('finished-tab-standings').click();
  await open();
  await expect(payout).toHaveCount(originalCount - 1);
  await page.getByText('Storno', { exact: true }).click();
  await page.getByText(/Gegenbuchung bestätigen/).click();
  await expect(payout).toHaveCount(originalCount);
  await expect(payout.first()).toContainText(/Platz 1.*Spieler.*€.*Bar/);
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
  await payout.first().click();
  await expect(page.getByTestId('settlement-panel').getByRole('alert')).toContainText('Speicherfehler');
  await expect(page.getByText('Beleg drucken')).toHaveCount(10);
  await expect(payout).toHaveCount(originalCount);
  await payout.first().click();
  await expect(page.getByText('Beleg drucken')).toHaveCount(11);
  await page.reload();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-history').click();
  await page.getByRole('button', { name: /Sieger.*8 Spieler/ }).click();
  await page.getByTestId('history-settle').click();
  await page.getByText('Kasse · Auszahlung', { exact: true }).click();
  await expect(payout).toHaveCount(originalCount - 1);
  await expect(page.getByText('Beleg drucken')).toHaveCount(11);
  await expect(page.getByText('Storno', { exact: true })).toHaveCount(1);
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
    await search.fill('Guest ' + count);
    await panel.getByTestId('open-reminder').click();
    await expect(panel.locator('[data-testid^="pay-toggle-"]')).toHaveCount(1);
    await panel.getByTestId('payments-panel').getByLabel('Schließen').click();
    await expect(search).toHaveValue('Guest ' + count);
    await search.fill('');
    await panel.getByLabel('Spielerliste filtern').selectOption('open');
    await panel.getByTestId('payments-toggle').click();
    const first = panel.locator('[data-testid^="pay-toggle-"]').first();
    const original = await first.getAttribute('data-testid');
    await first.click();
    await expect(first).toHaveAttribute('data-testid', original!);
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.reload();
    await page.getByRole('button', { name: 'Turnier fortsetzen', exact: true }).click();
    await expect(panel.locator('[data-roster-row]')).toHaveCount(count);
  });
}

test('restore a 6 + 4 split with only the second payment reversed and verify the receipt', async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('poker-timer-tour-completed', 'true'));
  await page.goto('/');
  await page.getByTestId('wizard-quick-eight').click();
  const director = page.getByRole('button', { name: 'Turnierleitung', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Turnierleitung' });
  await director.click();
  const record = dialog.getByRole('button', { name: 'Buchen', exact: true });
  await dialog.getByLabel('Betrag').fill('6');
  await record.click();
  await dialog.getByLabel('Zahlungsart').selectOption('digital');
  await dialog.getByLabel('Betrag').fill('4');
  await record.click();
  await expect(dialog.getByText('Storno', { exact: true })).toHaveCount(2);
  await dialog.getByText('Storno', { exact: true }).first().click();
  const confirm = dialog.getByText(/Gegenbuchung bestätigen/);
  await expect(confirm).toContainText(/#2.*Spieler 1.*-4,00 €.*Unbar/);
  await confirm.click();
  const balance = /Bezahlt 6,00 € · Offen 4,00 €/;
  await expect(dialog.getByText(balance)).toBeVisible();
  await expect(dialog.getByText('Beleg drucken')).toHaveCount(3);
  const receipt = await page.evaluateHandle(() => {
    const doc = document.implementation.createHTMLDocument();
    const paper = { text: '' };
    window.open = () => ({ document: doc, focus() {}, print() { paper.text = doc.body.innerText; } } as Window);
    return paper;
  });
  await dialog.getByText('Beleg drucken').first().click();
  const printed = await receipt.evaluate(paper => paper.text);
  await page.reload();
  await page.getByText('Turnier fortsetzen', { exact: true }).click();
  await director.click();
  await expect(dialog.getByText(balance)).toBeVisible();
  await dialog.getByText('Schließen').click();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-backup').click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
  const code = await page.getByTestId('export-code').innerText();
  const buffer = await readFile(await file.path());
  const rows = JSON.parse(buffer.toString()).stores.checkpoint.config.desk.rows;
  expect(rows.map((r: { amount: number }) => r.amount)).toEqual([600, 400, -400]);
  expect(rows[2].original).toBe(rows[1].id);
  expect(printed).toContain('#3 ↩ #2');
  expect(printed).toContain('-4,00 € · Unbar');
  expect(printed).toContain(rows[1].id);
  const target = await browser.newContext({ baseURL });
  try {
    const other = await target.newPage();
    await other.addInitScript(() => localStorage.setItem('poker-timer-language', 'en'));
    await goToSetup(other);
    await other.getByTestId('header-backup').click();
    await other.getByTestId('backup-import-input').setInputFiles({ name: file.suggestedFilename(), mimeType: 'application/json', buffer });
    await other.getByRole('alertdialog').getByRole('checkbox').uncheck();
    await other.getByTestId('check-code').fill(code);
    await Promise.all([other.waitForEvent('load'), other.getByTestId('backup-restore-confirm').click()]);
    await other.getByRole('button', { name: 'Resume tournament', exact: true }).click();
    await other.getByRole('button', { name: 'Tournament director', exact: true }).click();
    await expect(other.getByText('Paid 6.00 € · Due 4.00 €')).toBeVisible();
    await expect(other.getByText(/#3 ↩ #2/)).toBeVisible();
  } finally { await target.close(); }
});

test('director restores queries and scroll without carrying an amount to a different player', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await startTournamentFast(page);
  const open = page.getByRole('button', { name: 'Turnierleitung', exact: true });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Turnierleitung' });
  const close = dialog.getByRole('button', { name: 'Schließen' });
  await expect(close).toBeVisible();
  expect(await close.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  })).toBe(1);
  const clock = dialog.getByTestId('director-clock');
  await clock.click();
  await expect(clock).toHaveAttribute('aria-pressed', 'true');
  await clock.click();
  await expect(clock).toHaveAttribute('aria-pressed', 'false');
  const search = dialog.getByRole('searchbox');
  const amount = dialog.getByLabel('Betrag');
  await amount.fill('2');
  await search.fill('Absent');
  await expect(amount).toHaveValue('');
  await amount.fill('1');
  await expect(dialog.getByText('Buchen', { exact: true })).toBeDisabled();
  await search.fill('Spieler 8');
  await expect(amount).toHaveValue('');
  await expect(dialog.getByLabel('Einstieg').locator('option')).toHaveCount(1);
  await dialog.getByText('Anmeldung', { exact: true }).click();
  await search.fill('Spieler');
  const scroll = dialog.getByTestId('desk-content');
  const pos = await scroll.evaluate(el => { el.scrollTop = 177; return el.scrollTop; });
  expect(pos).toBeGreaterThan(0);
  await dialog.getByText('Kasse', { exact: true }).click();
  await expect(search).toHaveValue('Spieler 8');
  await dialog.getByText('Anmeldung', { exact: true }).click();
  await expect(search).toHaveValue('Spieler');
  await expect(scroll).toHaveJSProperty('scrollTop', pos);
  await dialog.getByText('Schließen').click();
  await open.click();
  await expect(search).toHaveValue('Spieler');
  await expect(scroll).toHaveJSProperty('scrollTop', pos);
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

async function resumeWithLateRegistration(page: Page) {
  await startTournamentFast(page);
  await page.getByText('Raus', { exact: true }).first().click();
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(7);
  await page.reload();
  await page.getByTestId('header-resume').waitFor();
  // Prepare an existing game with re-entry and late registration enabled.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('poker-timer-db');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('checkpoint', 'readwrite');
        const store = tx.objectStore('checkpoint');
        const request = store.get('current');
        request.onsuccess = () => {
          const saved = request.result;
          saved.config.lateRegistration = { enabled: true, levelLimit: 5 };
          Object.assign(saved.config.rebuy, { enabled: true, reEntryEnabled: true, maxReEntries: 1 });
          store.put(saved, 'current');
        };
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  });
  await page.reload();
  await page.getByTestId('header-resume').click();
}

test('adding a waiting name cannot replay a conflicting player into the saved game', async ({ page }) => {
  await resumeWithLateRegistration(page);
  const out = page.getByText('Raus', { exact: true });
  const panel = page.locator('#game-players');
  await panel.getByRole('button', { name: '+ Spieler', exact: true }).click();
  await panel.getByLabel('Name für die Nachmeldung').fill('Rita');
  await panel.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(out).toHaveCount(8);
  await page.getByRole('button', { name: 'Rückgängig', exact: true }).click();
  await expect(out).toHaveCount(7);
  const redo = page.getByRole('button', { name: 'Wiederherstellen', exact: true });
  await expect(redo).toBeEnabled();
  const director = page.getByRole('button', { name: 'Turnierleitung', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Turnierleitung' });
  for (const name of ['Other', 'RITA']) {
    await director.click();
    await dialog.getByText('Anmeldung', { exact: true }).click();
    await dialog.getByLabel(/Namen einfügen/).fill(name);
    await dialog.getByText('Anmelden (1)').click();
    await expect(dialog.getByText(name, { exact: true })).toBeVisible();
    await expect(dialog.getByText(/Lokal gespeichert/)).toBeVisible();
    await dialog.getByText('Schließen').click();
    if (name === 'Other') await expect(redo).toBeEnabled();
  }
  await expect(redo).toBeDisabled();
  await page.reload();
  await page.getByTestId('header-resume').click();
  await expect(out).toHaveCount(7);
  await director.click();
  await dialog.getByText('Anmeldung', { exact: true }).click();
  await expect(dialog.getByText('RITA', { exact: true })).toBeVisible();
});

test('restore the parent scroll position when the director reopens in landscape', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await startTournamentFast(page);
  const open = page.getByRole('button', { name: 'Turnierleitung', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Turnierleitung' });
  await open.click();
  await dialog.getByText('Anmeldung', { exact: true }).click();
  const top = await dialog.evaluate(el => { el.scrollTop = 90; return el.scrollTop; });
  expect(top).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await open.click();
  await expect(dialog).toHaveJSProperty('scrollTop', top);
});

test('one re-entry and one event after two quick confirmations while the database is busy', async ({ page }) => {
  await resumeWithLateRegistration(page);
  await page.getByText('Wiedereinstieg', { exact: true }).click();
  const confirm = page.getByRole('button', { name: /Wiedereinstieg bestätigen.*Einstieg 2.*Einzeltisch/ });
  await expect(confirm).toBeVisible();
  const lock = await holdWrites(page, 'checkpoint');
  await confirm.evaluate((el: HTMLButtonElement) => { el.click(); el.click(); });
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(8);
  await expect(page.getByText('Wird lokal gespeichert …')).toBeVisible();
  await lock.evaluate(state => { state.held = false; });
  await expect(page.getByText(/Lokal gespeichert/)).toBeVisible();
  await page.reload();
  await page.getByTestId('header-backup').click();
  const [backup] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
  const { config, events } = JSON.parse(await readFile(await backup.path(), 'utf8')).stores.checkpoint;
  expect(config.players).toHaveLength(9);
  expect(config.players.filter((p: { originalPlayerId?: string }) => p.originalPlayerId)).toHaveLength(1);
  expect(events.filter((e: { type: string }) => e.type === 're_entry')).toHaveLength(1);
});

test('deal on a narrow phone reserves third place and rejects a one-cent excess', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => localStorage.setItem('poker-timer-tour-completed', 'true'));
  await page.goto('/');
  await page.getByTestId('wizard-quick-eight').click();
  const panel = page.locator('#game-players');
  for (let i = 0; i < 6; i++) await panel.getByText('Raus', { exact: true }).first().click();
  await panel.getByRole('button', { name: 'Weitere Aktionen', exact: true }).click();
  await panel.getByRole('button', { name: 'Deal', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Deal / Chop' });
  await expect(dialog.getByText(/reserviert.*16,00 €/)).toBeVisible();
  const totals = dialog.getByText('64,00 €', { exact: true });
  await expect(totals).toHaveCount(2);
  await expect(totals.first()).toBeVisible();
  await expect(totals.last()).toBeVisible();
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const input = dialog.getByRole('spinbutton').first();
  const confirm = dialog.getByRole('button', { name: 'Deal bestätigen' });
  await input.fill('32.01');
  await input.blur();
  await expect(confirm).toBeDisabled();
  await input.fill('32.00');
  await input.blur();
  await confirm.click();
  await expect(page.getByTestId('result-back')).toBeEnabled();
  await page.reload();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-backup').click();
  const [backup] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
  const result = JSON.parse(await readFile(await backup.path(), 'utf8')).stores.history[0];
  expect(result.players.map((p: { payout: number }) => p.payout)).toEqual([32, 32, 16, 0, 0, 0, 0, 0]);
});
