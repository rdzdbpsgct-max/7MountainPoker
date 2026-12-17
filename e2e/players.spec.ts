import { test, expect } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

test.describe('Player Management', () => {
  test('player count adjustable in setup via NumberStepper', async ({ page }) => {
    await goToSetup(page);

    await page.getByTestId('setup-tab-1').click();
    const count = page.locator('#setup-player-count input').first();
    await expect(count).toBeVisible();
    await count.fill('5');
    await count.press('Enter');
    await expect(count).toHaveValue('5');
    await page.locator('#setup-player-count button').filter({ hasText: '+' }).first().click();
    await expect(count).toHaveValue('6');
  });

  test('eliminate player in game mode', async ({ page }) => {
    await startTournamentFast(page);

    const eliminate = page.getByText('Raus', { exact: true });
    await expect(eliminate).toHaveCount(8);
    await eliminate.first().click();
    await expect(eliminate).toHaveCount(7);
  });
});

test('two quick taps on a payment keep the entry paid until an explicit reversal', async ({ page }) => {
  await startTournamentFast(page);
  await page.getByTestId('payments-toggle').click();
  const first = page.locator('[data-testid^="pay-toggle-"]').first();
  await first.click();
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('confirm-clear-entry').click();
  await expect(first).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Turnierleitung', exact: true }).click();
  await expect(page.getByText('Beleg drucken')).toHaveCount(2);
  await expect(page.getByText(/#2 ↩ #1/)).toBeVisible();
});
