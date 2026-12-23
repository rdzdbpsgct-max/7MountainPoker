import { test, expect } from '@playwright/test';
import { goToSetup } from './helpers';

test('phone player links survive a reload, refresh statistics and league standings, and can be undone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', 'true');
    const history = ['Ace', 'Alex'].map((winner, i) => ({
      id: 'r' + i, name: 'Round ' + i, leagueId: 'club', date: '2026-03-0' + (i + 1),
      buyIn: 5, prizePool: 10, playerCount: 2,
      players: [winner, 'Bo'].map((name, j) => ({
        name, place: j + 1, rebuys: 0, knockouts: 0, bountyEarned: 0, addOn: false,
        netBalance: j ? -5 : 5, payout: j ? 0 : 10,
      })),
    }));
    localStorage.setItem('poker-timer-history', JSON.stringify(history));
    localStorage.setItem('poker-timer-leagues', JSON.stringify([{ id: 'club', name: 'Club',
      createdAt: '2026-03-01', pointSystem: { entries: [{ place: 1, points: 10 }] } }]));
    localStorage.setItem('poker-timer-gamedays', JSON.stringify(history.map(r => ({
      id: 'gd' + r.id, tournamentResultId: r.id, leagueId: r.leagueId, date: r.date,
      totalPrizePool: 10, totalBuyIns: 10, cashBalance: 0,
      participants: r.players.map(p => ({ ...p, points: p.place === 1 ? 10 : 0, buyIn: 5, addOnCost: 0 })),
    }))));
  });
  await goToSetup(page);
  const menu = async (item: string) => {
    await page.getByTestId('header-more').click();
    await page.getByTestId('header-menu-' + item).click();
  };
  const dialog = page.getByRole('dialog');
  const table = dialog.getByRole('table');
  const manage = dialog.getByText('Spieler umbenennen oder zusammenführen');
  await menu('stats');
  await manage.click();
  const source = dialog.getByLabel('Bisheriger Name');
  const target = dialog.getByLabel(/Neuen Namen eingeben/);
  const preview = dialog.getByRole('button', { name: 'Änderung prüfen' });
  await source.selectOption({ label: 'Ace' });
  await target.fill('Bo');
  await preview.click();
  await expect(dialog.getByText(/Die Namen kommen gemeinsam/)).toBeVisible();
  await target.fill('Alex');
  await preview.click();
  await expect(table).toContainText('Ace');
  await dialog.getByRole('button', { name: 'Profile zusammenführen' }).click();
  await expect(dialog.getByText('Zuordnungen gespeichert.')).toBeVisible();
  await expect(table).not.toContainText('Ace');
  await expect(table.getByRole('row').filter({ hasText: 'Alex' }).getByRole('cell').nth(1)).toHaveText('2');
  expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.reload();
  await menu('league');
  await expect(page.getByRole('button', { name: 'Alex', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ace', exact: true })).toHaveCount(0);
  await menu('stats');
  await manage.click();
  await dialog.getByRole('searchbox').fill('Ace');
  await expect(source.locator('option')).toHaveText(['Spieler auswählen', 'Alex']);
  await dialog.getByRole('button', { name: 'Zuordnung lösen Ace' }).click();
  await expect(table).toContainText('Ace');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Ace', exact: true })).toBeVisible();
});
