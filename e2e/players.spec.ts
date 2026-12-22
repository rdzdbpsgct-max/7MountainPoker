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

  test('double taps only eliminate one player and the last KO can be corrected before saving', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await startTournamentFast(page);
    const panel = page.locator('#game-players');
    const out = panel.getByText('Raus', { exact: true });
    await expect(out).toHaveCount(8);
    expect(await panel.evaluate(el => el.scrollHeight <= el.clientHeight)).toBe(true);
    const row = panel.locator('[data-roster-row]').first();
    const name = await row.getByText('Spieler 1', { exact: true }).boundingBox();
    const button = await out.first().boundingBox();
    expect(name!.y).toBeGreaterThanOrEqual(button!.y);
    expect(name!.y + name!.height).toBeLessThanOrEqual(button!.y + button!.height);

    await out.first().dblclick();
    await expect(out).toHaveCount(7);
    for (let i = 0; i < 4; i++) await out.first().click();
    await expect(out).toHaveCount(3);
    await out.first().dblclick();
    await expect(out).toHaveCount(2);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await out.first().click();
    const preview = page.getByRole('dialog', { name: 'Spieler 8 gewinnt?' });
    await expect(preview).toContainText('Spieler 7 belegt Platz 2');
    await preview.getByRole('button', { name: 'Ausscheiden zurücknehmen' }).click();
    await expect(out).toHaveCount(2);
    await expect(out.first()).toBeFocused();
    await out.last().click();
    await page.getByRole('dialog', { name: 'Spieler 7 gewinnt?' })
      .getByRole('button', { name: 'Turnier abschließen' }).click();
    await expect(page.getByTestId('result-back')).toBeEnabled();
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
