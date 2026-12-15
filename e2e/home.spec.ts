import { test, expect, type Page } from '@playwright/test';
import { goToSetup } from './helpers';

async function club(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('poker-timer-leagues', JSON.stringify([{ id: 'club', name: 'Club', qualificationSpots: 2,
      createdAt: '2026-01-01', pointSystem: { entries: [{ place: 1, points: 10 }, { place: 2, points: 6 }] } }]));
    localStorage.setItem('poker-timer-gamedays', JSON.stringify([{ id: 'day', leagueId: 'club', date: '2026-01-02',
      totalPrizePool: 30, totalBuyIns: 30, cashBalance: 0, participants: ['Alpha','Beta','Gamma'].map((name,i) => ({
        name, place: i+1, points: 0, buyIn: 10, rebuys: 0, addOnCost: 0, payout: i ? 0 : 30, netBalance: i ? -10 : 20 })) }]));
  });
  await goToSetup(page);
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league').click();
}

test('standalone final at phone width', async ({ page }) => {
  await club(page);
  await page.locator('summary').filter({ hasText: 'Saisonfinale' }).click();
  await page.getByLabel('Bonus je Rang in Chips').fill('500');
  await page.getByLabel('Beitrag je Teilnahme').fill('0,35');
  await expect(page.getByText(/1.05 EUR/)).toBeVisible();
  await page.getByText('Finale im Setup vorbereiten').click();
  await page.getByTestId('setup-tab-1').click();
  await expect(page.getByText('Alpha · 20500')).toBeVisible();
  await expect(page.getByText('Beta · 20000')).toBeVisible();
});
