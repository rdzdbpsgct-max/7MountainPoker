import { test, expect, type Page } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

test.use({ viewport: { width: 390, height: 844 } });

const names = Array.from({ length: 8 }, (_, i) => 'Seat' + (i + 1));

async function roster(page: Page) {
  await goToSetup(page);
  await page.getByTestId('setup-tab-1').click();
  await page.getByTestId('player-paste-toggle').click();
  await page.getByTestId('player-paste-input').fill(names.join(','));
  await page.getByTestId('player-paste-apply').click();
  await expect(page.locator('input[list="registered-players"]')).toHaveCount(8);
}

async function ready(page: Page) {
  const clock = page.getByTestId('play-pause');
  await expect(clock).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(8);
  await clock.click();
  await expect(clock).toHaveAttribute('aria-pressed', 'true');
  await clock.click();
  await expect(clock).toHaveAttribute('aria-pressed', 'false');
}

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test('first visit starts eight placeholders from the welcome screen', async ({ page }) => {
  await page.goto('/');
  const start = page.getByTestId('wizard-quick-eight');
  await expect(start).toBeInViewport({ ratio: 1 });
  await start.click();
  await ready(page);
});

test('one favorite preview then start, preserving custom blinds and legacy payouts', async ({ page }) => {
  await roster(page);
  await page.getByTestId('setup-tab-2').click();
  await page.getByRole('button', { name: /Level-Tabelle/ }).click();
  const level = page.locator('[data-level-row]').first().getByRole('spinbutton').first();
  await level.fill('17');
  await level.blur();
  await page.locator('#setup-payout > button').click();
  const amounts = page.getByTestId('payout-entry').getByRole('spinbutton');
  const first = Number(await amounts.nth(0).inputValue());
  const second = Number(await amounts.nth(1).inputValue());
  await amounts.nth(0).fill(String(first + 3));
  await amounts.nth(1).fill(String(second - 3));
  await amounts.nth(1).blur();
  await page.getByTestId('setup-tab-0').click();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-templates').click();
  await page.getByPlaceholder('z.B. Freitagspoker-Standard').fill('Club');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  const star = page.getByRole('button', { name: 'Favorit Club' });
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  // Simulate a saved version that predates the manual split flag.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>(resolve => {
      const open = indexedDB.open('poker-timer-db');
      open.onsuccess = () => resolve(open.result);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('templates', 'readwrite');
        const cursor = tx.objectStore('templates').openCursor();
        cursor.onsuccess = () => {
          const row = cursor.result!;
          const template = row.value;
          delete template.config.payout.manualSplit;
          delete template.config.addOn;
          delete template.config.bounty;
          row.update(template);
        };
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  });
  await page.reload();
  await page.getByText('★ Club', { exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Seat8');
  await expect(page.getByRole('dialog')).toContainText(String(first + 3) + '%');
  await fits(page);
  await page.getByTestId('draft-start').click();
  await expect(page.locator('.font-mono.font-bold.tabular-nums').first()).toHaveText('17:00');
  await ready(page);
});

test('an unfinished favorite keeps the unnamed seat and blocks direct start', async ({ page }) => {
  await roster(page);
  const fields = page.locator('input[list="registered-players"]');
  await fields.nth(3).fill('  ');
  await page.getByTestId('setup-tab-0').click();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-templates').click();
  await page.getByPlaceholder('z.B. Freitagspoker-Standard').fill('Draft');
  await page.getByRole('button', { name: 'Speichern', exact: true }).click();
  const star = page.getByRole('button', { name: 'Favorit Draft' });
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await page.getByText('★ Draft', { exact: true }).click();
  const preview = page.getByRole('dialog');
  await expect(preview).toContainText('Bitte ergänze alle Spielernamen.');
  await expect(preview).toContainText('8 Spieler');
  await expect(page.getByTestId('draft-start')).toHaveCount(0);
  await preview.getByRole('button', { name: 'Entwurf laden' }).click();
  await page.getByTestId('setup-tab-3').click();
  await page.getByRole('button', { name: /Bitte ergänze alle Spielernamen/ }).click();
  await expect(fields).toHaveCount(8);
  await expect(fields.nth(3)).toBeFocused();
  await expect(fields.nth(3)).toHaveValue('');
  await expect(fields.nth(4)).toHaveValue('Seat5');
  await fields.nth(3).fill('Seat4');
  await page.getByTestId('setup-tab-3').click();
  await page.getByRole('button', { name: /Turnier starten/ }).click();
  await ready(page);
});

async function leagueSetup(page: Page) {
  await page.addInitScript(list => {
    localStorage.setItem('poker-timer-leagues', JSON.stringify([{ id: 'club', name: 'Club', createdAt: '2026-01-01',
      pointSystem: { entries: [{ place: 1, points: 10 }] } }]));
    localStorage.setItem('poker-timer-gamedays', JSON.stringify([{ id: 'day', leagueId: 'club', date: '2026-01-02',
      totalPrizePool: 80, totalBuyIns: 80, cashBalance: 0, participants: list.map((name, i) => ({
        name, place: i + 1, points: 0, buyIn: 10, rebuys: 0, addOnCost: 0, payout: i ? 0 : 80, netBalance: i ? -10 : 70 })) }]));
  }, names);
  await goToSetup(page);
}

test('a league preview discloses fallback settings and starts the last roster', async ({ page }) => {
  await leagueSetup(page);
  await page.getByTestId('next-game').click();
  await expect(page.getByRole('dialog')).toContainText('Standardwerte');
  await expect(page.getByRole('dialog')).toContainText('Seat8');
  await page.getByTestId('draft-start').click();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league-live').click();
  await expect(page.getByRole('dialog').getByRole('table')).toContainText('Seat8');
  await page.keyboard.press('Escape');
  await ready(page);
});

test('a horizontal touch gesture inside the preview keeps both the dialog and its setup tab', async ({ page }) => {
  await leagueSetup(page);
  await page.getByTestId('next-game').click();
  const dialog = page.getByRole('dialog');
  const label = dialog.getByRole('heading', { name: 'Club' });
  await label.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 240, clientY: 400 });
  await label.dispatchEvent('pointerup', { pointerType: 'touch', clientX: 80, clientY: 402 });
  await expect(page.getByTestId('setup-tab-0')).toHaveAttribute('aria-selected', 'true');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('next-game')).toBeFocused();
});

test('review opens the duplicate name and the wrong payout, including on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await roster(page);
  const duplicate = page.locator('input[list="registered-players"]').last();
  await duplicate.fill(' seat1 ');
  await expect(duplicate).toHaveAttribute('aria-invalid', 'true');
  await expect(duplicate).toHaveAccessibleDescription(/mehrfach/);
  const review = page.getByTestId('setup-tab-3');
  await review.click();
  await page.getByRole('button', { name: /mehrfach vergeben/ }).click();
  await expect(duplicate).toBeFocused();
  await duplicate.fill('Seat8');
  await expect(duplicate).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByTestId('setup-tab-2').click();
  await page.locator('#setup-payout > button').click();
  const amount = page.getByTestId('payout-entry').first().getByRole('spinbutton');
  const saved = await amount.inputValue();
  await amount.fill(String(Number(saved) - 7));
  await amount.blur();
  await expect(amount).toHaveAccessibleDescription(/93%/);
  await review.click();
  await page.getByRole('button', { name: /93%/ }).click();
  await expect(amount).toBeFocused();
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await fits(page);
  await amount.fill(saved);
  await amount.blur();
  await expect(amount).not.toHaveAttribute('aria-invalid', 'true');
  await review.click();
  await expect(page.getByRole('button', { name: /Turnier starten/ })).toBeEnabled();
});

test('aborting replacement keeps the exact paused timer and the saved players', async ({ page }) => {
  await startTournamentFast(page);
  const timer = page.locator('.font-mono.font-bold.tabular-nums').first();
  await page.getByTitle('Nächstes Level (N)').click();
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'true');
  await expect(timer).not.toHaveText('06:00');
  await page.getByTestId('play-pause').click();
  const before = await timer.innerText();
  await page.getByText('Raus', { exact: true }).first().click();
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(7);
  await page.reload();
  const resume = page.getByTestId('header-resume');
  await expect(resume).toBeVisible();
  await page.getByTestId('header-more').click();
  await expect(page.getByTestId('header-menu-tour')).toBeVisible();
  await expect(page.getByTestId('header-menu-wizard')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('saved-timer')).toHaveText('Abschnitt 2 · ' + before + ' übrig · 7 im Spiel');
  await page.getByTestId('quick-start-toggle-standard').click();
  await page.getByTestId('quick-start-go-standard').click();
  await expect(page.getByRole('dialog')).toContainText('Spielstand ersetzen');
  await page.keyboard.press('Escape');
  await page.reload();
  await resume.click();
  await expect(page.getByTestId('level-label')).toContainText('2');
  await expect(timer).toHaveText(before);
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(7);
});

test('cancelling the next league game preserves the existing non-league checkpoint', async ({ page }) => {
  await leagueSetup(page);
  await page.getByTestId('quick-start-toggle-turbo').click();
  await page.getByTestId('quick-start-go-turbo').click();
  await ready(page);
  await page.reload();
  const saved = page.getByTestId('saved-timer');
  await expect(saved).toContainText('8 im Spiel');
  const before = await saved.innerText();
  await page.getByTestId('next-game').click();
  await page.getByTestId('draft-start').click();
  await expect(page.getByRole('dialog')).toContainText('Spielstand ersetzen');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(saved).toHaveText(before);
  await page.getByTestId('header-resume').click();
  await expect(page.getByRole('complementary', { name: 'Spieler' })).toContainText('Spieler 8');
  await expect(page.getByRole('complementary', { name: 'Spieler' })).not.toContainText('Seat8');
  await ready(page);
});

test('English view retains the quick headcount and shows active rules on review', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('poker-timer-language', 'en'));
  await roster(page);
  await page.getByTestId('setup-tab-0').click();
  await page.getByTestId('quick-start-toggle-turbo').click();
  const count = page.getByRole('spinbutton', { name: 'Players', exact: true });
  await count.fill('9');
  await count.blur();
  await page.getByTestId('setup-tab-1').click();
  await page.getByTestId('setup-tab-0').click();
  await expect(count).toHaveValue('9');
  await page.getByRole('button', { name: /Deep Stack/ }).first().click();
  await page.getByRole('dialog').getByRole('button').last().click();
  await page.getByTestId('setup-tab-3').click();
  await expect(page.getByTestId('active-rules')).toContainText(/Ante/i);
  await expect(page.getByTestId('active-rules')).toContainText(/Rebuy/i);
  await page.getByRole('button', { name: /Edit payouts and rules/ }).click();
  await expect(page.locator('#setup-payout-count')).toBeFocused();
  await fits(page);
});

test('inspecting the payout without editing keeps the automatic split', async ({ page }) => {
  await roster(page);
  const count = page.locator('#setup-player-count input');
  await count.fill('4');
  await count.blur();
  const review = page.getByTestId('setup-tab-3');
  const edit = page.getByRole('button', { name: /Auszahlung und Regeln bearbeiten/ });
  await review.click();
  await edit.click();
  const places = page.locator('#setup-payout-count');
  await expect(places).toBeFocused();
  await expect(places).toHaveValue('2');
  await page.locator('#setup-payout-value-0').focus();
  await page.locator('#setup-payout-value-0').blur();
  await page.getByTestId('setup-tab-1').click();
  await count.fill('5');
  await count.blur();
  await review.click();
  await edit.click();
  await expect(places).toHaveValue('3');
  await expect(page.locator('#setup-payout-value-0')).toHaveValue('50');
});

test('first checkpoint already uses the new blind duration when starting Turbo', async ({ page }) => {
  await goToSetup(page);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      if (this.name === 'checkpoint' && !sessionStorage.getItem('first-snapshot')) {
        const { timer, config } = args[0];
        sessionStorage.setItem('first-snapshot', JSON.stringify([timer.remainingSeconds, config.levels[0].durationSeconds]));
      }
      return put.apply(this, args);
    };
  });
  await page.getByTestId('quick-start-toggle-turbo').click();
  await page.getByTestId('quick-start-go-turbo').click();
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'false');
  await page.waitForFunction(() => sessionStorage.getItem('first-snapshot'));
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('first-snapshot')!))).toEqual([360, 360]);
});

test('template manager and favorite preview agree on legacy rules and payout order', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('poker-timer-templates', JSON.stringify([{
      name: 'Legacy', id: 'legacy', favorite: true, createdAt: '2026-01-03',
      config: { name: 'Old game', buyIn: 10, startingChips: 10000,
        levels: [{ id: 'one', type: 'level', durationSeconds: 780, smallBlind: 25, bigBlind: 50 }],
        players: [{ id: 'a', name: 'Tri' }, { id: 'b', name: 'Bo' }, { id: 'c', name: 'Xi' }],
        payout: { mode: 'percent', entries: [{ place: 2, value: 35 }, { place: 1, value: 65 }] },
      },
    }]));
  });
  await goToSetup(page);
  await page.getByText('★ Legacy', { exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect.soft(dialog).toContainText('65% / 35%', { timeout: 2000 });
  await page.keyboard.press('Escape');
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-templates').click();
  await dialog.getByRole('button', { name: 'Laden', exact: true }).click();
  await expect(page.getByLabel('Turnier-Name', { exact: true })).toHaveValue('Old game');
  await page.getByTestId('setup-tab-3').click();
  await expect(page.getByText(/65% \/ 35%/)).toBeVisible();
  await page.getByRole('button', { name: /Turnier starten/ }).click();
  await expect(page.locator('.font-mono.font-bold.tabular-nums').first()).toHaveText('13:00');
});
