import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';
import { goToSetup } from './helpers';

async function setup(page: Page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', 'true');
    const history = [4, 3, 2, 1].map(n => ({
      id: 'r' + n, name: 'Round ' + n, date: '2026-01-03T1' + n + ':00:00Z',
      currency: n === 4 ? 'USD' : 'EUR', buyIn: 5, prizePool: 10, playerCount: 2,
      players: (n === 4 ? ['Dave', 'Eve'] : ['Ada', n === 2 ? 'Bo' : 'Cy']).map((name, i) => ({
        name, place: i + 1, rebuys: 0, knockouts: 0, bountyEarned: 0, addOn: false,
        netBalance: i ? -5 : 5, payout: i ? 0 : 10,
      })),
    }));
    localStorage.setItem('poker-timer-history', JSON.stringify(history));
    localStorage.setItem('poker-timer-series', JSON.stringify([{ id: 'cup', name: 'Cup', createdAt: '2026-01-03T11:00:00Z',
      pointSystem: { entries: [] }, tournamentIds: ['r1', 'r4'] }]));
  });
  await goToSetup(page);
}

test('phone statistics separate currencies and align players by round on the same day', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  const id = (key: string) => page.getByTestId(key);
  await id('header-more').click();
  await id('header-menu-stats').click();
  const dialog = page.getByRole('dialog');
  const currency = id('stats-currency');
  await expect(currency).toHaveValue('USD');
  await expect(dialog.getByRole('table')).toContainText('Dave');
  await expect(dialog.getByRole('table')).not.toContainText('Ada');
  await currency.selectOption('EUR');
  await expect(dialog.getByRole('table')).toContainText('Ada');
  await expect(dialog.getByRole('table')).not.toContainText('Dave');
  const first = dialog.getByRole('columnheader').first();
  await first.getByRole('button').press('Enter');
  await expect(first).toHaveAttribute('aria-sort', /ascending|descending/);
  await id('stats-trends').click();
  const points = (name: string) => id('stats-chart').locator('g[data-player="' + name + '"] circle');
  await expect(points('Ada')).toHaveCount(3);
  await expect(points('Bo')).toHaveCount(1);
  // Wait for the responsive SVG, then compare both points in the same frame.
  const chart = id('stats-chart');
  await expect.poll(() => chart.evaluate(el => {
    const svg = el as SVGSVGElement;
    return Math.abs(svg.viewBox.baseVal.width - svg.getBoundingClientRect().width);
  })).toBeLessThanOrEqual(1);
  expect(await chart.evaluate(el => el.getBoundingClientRect().width <= el.parentElement!.clientWidth + 1)).toBe(true);
  const [ada, bo] = await chart.evaluate(el => [
    el.querySelectorAll('g[data-player="Ada"] circle')[1]!.getAttribute('cx'),
    el.querySelector('g[data-player="Bo"] circle')!.getAttribute('cx'),
  ]);
  expect(ada).toBeTruthy();
  expect(bo).toBe(ada);
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await id('stats-profiles').click();
  await expect(currency).toHaveCount(0);
  await expect(dialog.getByRole('option', { name: 'Dave' }).first()).toBeAttached();
  await page.keyboard.press('Escape');
  await id('header-more').click();
  await id('header-menu-history').click();
  await id('history-stats-tab').click();
  await currency.selectOption('EUR');
  await expect(id('history-stats')).toContainText('+15,00 €');
  await expect(id('history-stats')).not.toContainText('Dave');
  await currency.selectOption('USD');
  await expect(id('history-stats')).toContainText('Dave');
  await expect(id('history-stats')).not.toContainText('Ada');
});

test('older backup needs consent and preserves matching series links after reload', async ({ page }) => {
  await setup(page);
  const id = (key: string) => page.getByTestId(key);
  async function exportData() {
    await id('header-backup').click();
    const [file] = await Promise.all([page.waitForEvent('download'), id('backup-export').click()]);
    return JSON.parse(await readFile(await file.path(), 'utf8'));
  }
  const old = await exportData();
  delete old.stores.series;
  old.stores.history = old.stores.history.filter((r: { id: string }) => r.id !== 'r4');
  const file = { name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) };
  await id('backup-import-input').setInputFiles(file);
  const modal = page.getByRole('alertdialog');
  await expect(id('allow-unlink')).not.toBeChecked();
  await modal.getByRole('checkbox').last().uncheck();
  await expect(id('backup-restore-confirm')).toBeDisabled();
  await id('allow-unlink').check();
  await expect(id('backup-restore-confirm')).toBeEnabled();
  await Promise.all([page.waitForEvent('load'), id('backup-restore-confirm').click()]);
  const current = await exportData();
  expect(current.stores.series).toMatchObject([{ name: 'Cup', tournamentIds: ['r1'] }]);
  expect(current.stores.history).toHaveLength(3);
  await expect(id('export-code')).toBeVisible();
});

test('series standings sort with the keyboard in a narrow dialog', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await setup(page);
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-series').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Cup', { exact: true }).click();
  const wins = dialog.getByRole('columnheader', { name: /Siege/ });
  await expect(wins).toBeVisible();
  const toggle = wins.getByRole('button');
  await expect(toggle).toBeVisible();
  await toggle.press('Enter');
  await expect(wins).toHaveAttribute('aria-sort', 'descending');
  await toggle.press('Space');
  await expect(wins).toHaveAttribute('aria-sort', 'ascending');
  const box = await toggle.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
});
