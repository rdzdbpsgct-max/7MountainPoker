import { test, expect, type Page } from '@playwright/test';
import { goToSetup } from './helpers';

async function club(page: Page, openLeague = true) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('poker-timer-leagues', JSON.stringify([{ id: 'club', name: 'Club', qualificationSpots: 2,
      createdAt: '2026-01-01', pointSystem: { entries: [{ place: 1, points: 10 }, { place: 2, points: 6 }] } }]));
    localStorage.setItem('poker-timer-gamedays', JSON.stringify([{ id: 'day', leagueId: 'club', date: '2026-01-02',
      totalPrizePool: 30, totalBuyIns: 30, cashBalance: 0, participants: ['Alpha','Beta','Gamma'].map((name,i) => ({
        name, place: i+1, points: 0, buyIn: 10, rebuys: 0, addOnCost: 0, payout: i ? 0 : 30, netBalance: i ? -10 : 20 })) }]));
  });
  await goToSetup(page);
  if (!openLeague) return;
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league').click();
}

test('standalone final at phone width', async ({ page }) => {
  await club(page);
  await page.locator('summary').filter({ hasText: 'Saisonfinale' }).click();
  await page.getByLabel('Bonus je Rang in Chips').fill('500');
  await page.getByLabel('Beitrag je Teilnahme').fill('0,35');
  await expect(page.getByText(/1,05 EUR/)).toBeVisible();
  await page.getByText('Finale im Setup vorbereiten').click();
  await page.getByTestId('setup-tab-1').click();
  await expect(page.getByText('Alpha · 20.500')).toBeVisible();
  await expect(page.getByText('Beta · 20.000')).toBeVisible();
});

test('favorite remains after restart', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await goToSetup(page);
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-templates').click();
  await page.getByPlaceholder('z.B. Freitagspoker-Standard').fill('ClubA');
  await page.getByRole('button',{ name: 'Speichern', exact: true }).click();
  const favorite = page.getByRole('button',{ name: 'Favorit ClubA' });
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed','true');
  await page.reload();
  const shortcut = page.getByText('★ ClubA', { exact: true });
  await expect(shortcut).toBeVisible();
  const name = page.getByLabel('Turnier-Name', { exact: true });
  await name.fill('Unchanged');
  await shortcut.click();
  await expect(page.getByRole('dialog')).toContainText('Mindestens 2 Spieler erforderlich');
  await expect(page.getByTestId('draft-start')).toHaveCount(0);
  await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
  await expect(name).toHaveValue('Unchanged');
  await shortcut.click();
  await page.getByRole('button', { name: 'Entwurf laden' }).click();
  await expect(name).not.toHaveValue('Unchanged');
});
test('mobile bar controls the same timer and reveals balances', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await goToSetup(page);
  await page.getByTestId('quick-start-toggle-turbo').click();
  await page.getByTestId('quick-start-go-turbo').click();
  const clock = page.getByTestId('mobile-clock');
  await clock.click();
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed','true');
  await clock.click();
  await page.getByTestId('open-reminder').click();
  const panel = page.getByTestId('payments-panel');
  await expect(panel).toBeVisible();
  const payments = panel.locator('[data-testid^="pay-toggle-"]');
  await expect(payments).toHaveCount(8);
  for (let i = 0; i < 8; i++) await payments.nth(i).click();
  await panel.getByRole('button', { name: 'Schließen' }).click();
  await expect(page.getByTestId('open-reminder')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('league shortcut previews a fresh draft and saves reusable settings', async ({ page }) => {
  await club(page, false);
  await page.getByTestId('next-game').click();
  await page.getByRole('button', { name: 'Entwurf laden' }).click();
  await expect(page.locator('#setup-league select')).toHaveValue('club');
  await page.getByText('Einstellungen für diese Liga speichern').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Speichern', exact: true }).click();
  await expect(page.getByText('Ligavorgaben gespeichert')).toBeVisible();
  await page.getByTestId('setup-tab-1').click();
  await expect(page.locator('input[list="registered-players"]')).toHaveCount(3);
  await expect(page.locator('input[list="registered-players"]').last()).toHaveValue('Gamma');
});
test('select regulars and add a guest on a tablet', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.addInitScript(() => localStorage.setItem('poker-timer-players', JSON.stringify(
    ['Older','Newer','older','Guest'].map((name,i) => ({ name, id: String(i), createdAt: '2026', lastPlayedAt: '2026-01-0' + (i+1) })))));
  await goToSetup(page);
  await page.getByTestId('setup-tab-1').click();
  const picker = page.locator('details').filter({ hasText: 'Stammgäste auswählen' });
  await picker.locator('summary').click();
  await expect(picker.getByRole('button').first()).toHaveText('Guest');
  await picker.getByRole('button',{ name: 'older', exact: true }).click();
  await picker.getByRole('button',{ name: 'Newer', exact: true }).click();
  await picker.getByText(/Spielerliste ersetzen/).click();
  const names = page.locator('input[list="registered-players"]');
  await expect(names).toHaveCount(2);
  await picker.locator('summary').click();
  await picker.getByRole('button',{ name: 'Guest', exact: true }).click();
  await picker.getByText(/Hinzufügen/).click();
  await expect(names).toHaveCount(3);
  await expect(names.last()).toHaveValue('Guest');
});
