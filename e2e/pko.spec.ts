import { test, expect } from '@playwright/test';
import { goToSetup } from './helpers';

test('mobile PKO preserves the split across undo and reload and credits the winner only on confirmation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await goToSetup(page);
  await page.getByTestId('setup-tab-1').click();
  await page.getByTestId('player-paste-toggle').click();
  await page.getByTestId('player-paste-input').fill('Anna, Ben, Cem');
  await page.getByTestId('player-paste-apply').click();
  await page.getByTestId('setup-tab-2').click();
  await page.locator('#setup-format > button').click();
  await page.getByRole('button', { name: 'Bounty aktivieren', exact: true }).click();
  await page.getByRole('button', { name: 'Progressive KO', exact: true }).click();
  await expect(page.getByText(/Extra-Cent/)).toBeVisible();
  const amount = page.getByRole('spinbutton', { name: 'Bounty je Einstieg' });
  await amount.fill('5.01');
  await amount.blur();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.getByTestId('setup-tab-3').click();
  await expect(page.getByTestId('active-rules')).toContainText('Progressive KO · 5,01 €');
  await page.getByRole('button', { name: /Turnier starten/ }).click();

  const row = (name: string) => page.locator('[data-roster-row]').filter({ has: page.getByText(name, { exact: true }) });
  const knockout = async () => {
    await row('Cem').getByRole('button', { name: 'Raus', exact: true }).click();
    await row('Cem').getByRole('button', { name: 'Ben', exact: true }).click();
    await expect(row('Ben')).toContainText('Kopfgeld 7,51 € · Gesichert 2,51 €');
  };
  await knockout();
  await page.getByRole('button', { name: 'Rückgängig', exact: true }).click();
  await expect(row('Ben')).toContainText('Kopfgeld 5,01 €');
  await knockout();
  await page.reload();
  await page.getByRole('button', { name: 'Turnier fortsetzen', exact: true }).click();
  await expect(row('Ben')).toContainText('Kopfgeld 7,51 € · Gesichert 2,51 €');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await row('Ben').getByRole('button', { name: 'Raus', exact: true }).click();
  await page.getByRole('button', { name: 'Turnier abschließen' }).click();
  await expect(page.getByTestId('finished-tab-settle')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('12,52 €');
  await expect(page.getByRole('dialog')).toContainText('15,03 €');
});
