import { expect, test, type Page } from '@playwright/test';
import { goToSetup } from './helpers';

test.use({ viewport: { width: 360, height: 800 }, timezoneId: 'UTC' });

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

async function startNight(page: Page, language: 'de' | 'en') {
  await page.addInitScript(lang => localStorage.setItem('poker-timer-language', lang), language);
  await goToSetup(page);
  await page.getByTestId('night-open').click();
  await expect(page.getByTestId('night-nav-play')).toHaveAttribute('aria-current', 'page');
}

async function fitsScreen(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

test('DE · instant clock runs directly from the wizard and allows corrections while paused', async ({ page }) => {
  await page.goto('/');
  const instant = page.getByRole('dialog').getByTestId('night-instant');
  await expect(instant).toHaveText('Sofort-Timer');
  await instant.click();
  const clock = page.getByTestId('night-clock');
  const toggle = page.getByTestId('night-toggle');
  await expect(toggle).toHaveText('Anhalten');
  const first = await clock.innerText();
  await expect(clock).not.toHaveText(first);
  await toggle.click();
  await expect(toggle).toHaveText('Los');
  const paused = await clock.innerText();
  await button(page, '+1′').click();
  await expect(clock).not.toHaveText(paused);
  await button(page, '−1′').click();
  await expect(clock).toHaveText(paused);
  await button(page, 'Weiter').click();
  await expect(page.getByText('Level 2', { exact: true })).toBeVisible();
  await button(page, 'Zurück').click();
  await expect(page.getByText('Level 1', { exact: true })).toBeVisible();
  await fitsScreen(page);
});

test('EN · preview a scheduled start, fit a meal break across midnight and retime only later levels', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2032-03-03T23:40:00Z'));
  await startNight(page, 'en');
  await page.getByTestId('night-nav-clock').click();
  await button(page, 'Schedule & blinds').click();
  await page.getByLabel('Automatic start at (optional)').fill('23:45');
  await page.getByLabel('Target finish time (optional)').fill('01:45');
  await page.getByLabel('Fixed break at (optional)').fill('00:30');
  await page.getByLabel('Break length in minutes').fill('15');
  await button(page, 'Preview').click();
  await expect(page.getByTestId('night-toggle')).toHaveText('Start');
  await expect(page.getByText(/Schedule ends .*01:45.*2:00:00/)).toBeVisible();
  await button(page, 'Apply schedule').click();
  const clock = page.getByTestId('night-clock');
  await expect(clock).toHaveText('05:00');
  await expect(page.getByTestId('night-toggle')).toHaveText('Cancel start');
  await page.clock.setFixedTime(new Date('2032-03-03T23:45:00Z'));
  await expect(page.getByTestId('night-toggle')).toHaveText('Pause');
  await expect(page.getByText('Break in 45:00')).toBeVisible();
  const current = await clock.innerText();
  await button(page, 'Schedule & blinds').click();
  await page.getByLabel('Target finish time (optional)').fill('02:00');
  await button(page, 'Preview').click();
  await button(page, 'Apply schedule').click();
  await expect(page.getByText('Target 02:00')).toBeVisible();
  await expect(clock).toHaveText(current);
  await page.clock.setFixedTime(new Date('2032-03-04T00:30:00Z'));
  await expect(clock).toHaveText('15:00');
  await fitsScreen(page);
});

test('DE · save a chip case, reserve two stacks and apply an exact alternative for eight players', async ({ page }) => {
  await startNight(page, 'de');
  await page.getByTestId('night-sample').click();
  await button(page, 'Chipkoffer prüfen').click();
  await page.getByLabel('Name des Koffers').fill('Freitagsrunde');
  await page.getByLabel('Bestand 1', { exact: true }).fill('125');
  await button(page, 'Koffer speichern').click();
  await expect(page.getByText('Koffer gespeichert', { exact: true })).toBeVisible();
  await button(page, 'Muster laden').click();
  await button(page, 'Freitagsrunde').click();
  await expect(page.getByLabel('Bestand 1', { exact: true })).toHaveValue('125');
  await page.getByLabel('Extra-Einstiege').fill('2');
  await page.getByLabel('Startstack').fill('10001');
  await expect(page.getByRole('alert')).toContainText('keine identischen Stacks');
  await button(page, 'Mit 10000 Chips rechnen').click();
  await expect(page.getByText('Je 10000 Chips für 8 Personen und 2 zusätzliche Einstiege.')).toBeVisible();
  await fitsScreen(page);
  await button(page, '10000 Startchips übernehmen').click();
  await expect(page.getByLabel('Startchips pro Person')).toHaveValue('10000');
});

test('EN · track the shot clock separately for two players and exhaust only one time bank', async ({ page }) => {
  await startNight(page, 'en');
  await page.getByTestId('night-nav-plan').click();
  await page.getByTestId('night-names').fill('Ada, Jo');
  await button(page, 'Add as attending').click();
  await button(page, 'Set up round').click();
  await button(page, 'Start round').click();
  await page.getByTestId('night-nav-clock').click();
  await page.getByText('Shot clock & time bank', { exact: true }).click();
  const player = page.getByLabel('Select player', { exact: true });
  await player.selectOption({ label: 'Ada' });
  await button(page, 'Start 30 seconds').click();
  await expect(player).toBeDisabled();
  for (const seconds of [60, 45, 30, 15]) {
    await button(page, '+15 s · ' + seconds + ' s left').click();
  }
  await expect(button(page, '+15 s · 0 s left')).toBeDisabled();
  await button(page, 'Cancel shot clock').click();
  await player.selectOption({ label: 'Jo' });
  await button(page, 'Start 30 seconds').click();
  await expect(button(page, '+15 s · 60 s left')).toBeEnabled();
  await expect(page.getByTestId('night-toggle')).toHaveText('Pause');
  await fitsScreen(page);
});
