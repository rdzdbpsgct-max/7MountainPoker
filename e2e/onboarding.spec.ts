import { expect, test, type Page } from '@playwright/test';
import { goToSetup } from './helpers';

async function offerInstall(page: Page, result: 'accepted' | 'dismissed' | 'error') {
  await page.evaluate(outcome => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        if (outcome === 'error') throw new DOMException('Prompt unavailable');
      },
      userChoice: Promise.resolve({ outcome }),
    });
    window.dispatchEvent(event);
  }, result);
}

for (const language of ['de', 'en'] as const) {
  const de = language === 'de';
  test(`wizard, guided tour and manual installation in ${language}`, async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', error => errors.push(error));
    await page.setViewportSize(de ? { width: 320, height: 568 } : { width: 1280, height: 720 });
    await page.goto('/');
    const dialog = page.getByRole('dialog');
    await expect(page.locator('#wizard-step-title')).toHaveText('Willkommen!');
    if (!de) await dialog.getByRole('button', { name: /^EN/ }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    const titles = de
      ? ['Willkommen!', 'Wie viele Spieler?', 'Startgeld & Startchips', 'Turnier-Geschwindigkeit', 'Zusammenfassung']
      : ['Welcome!', 'How many players?', 'Buy-In & Starting Chips', 'Tournament Speed', 'Summary'];
    for (const [step, title] of titles.entries()) {
      await expect(page.locator('#wizard-step-title')).toHaveText(title);
      if (step < titles.length - 1) await page.getByTestId('wizard-next').click();
    }
    await expect(dialog).toContainText(de ? '20.000' : '20,000');
    await page.getByTestId('wizard-customize').click();

    await expect(dialog).toContainText('Turbo');
    for (const [step, text] of (de
      ? ['Deep Stack', 'Ton', 'Vorlagen', 'Ligen', 'Datensicherung']
      : ['Deep Stack', 'sound', 'Templates', 'Leagues', 'Data backup']).entries()) {
      await expect(dialog).toContainText(`${step + 1}/5`);
      await expect(dialog).toContainText(text);
      await expect(dialog).toBeInViewport({ ratio: 1 });
      await dialog.getByRole('button').last().click();
    }
    await expect(dialog).toHaveCount(0);

    await offerInstall(page, de ? 'dismissed' : 'error');
    await page.getByTestId('header-more').click();
    await page.getByTestId('header-menu-install').click();
    const install = dialog.getByRole('button', { name: de ? 'Jetzt installieren' : 'Install Now' });
    await install.click();
    await expect(install).toHaveCount(0);
    await expect(dialog.getByRole('listitem')).toHaveCount(5);
    await expect(dialog).toContainText(de ? 'Seite als App installieren' : 'Install page as app');
    for (const [platform, choice] of [
      ['iPhone', de ? 'Als Web-App öffnen' : 'Open as Web App'],
      ['Android', de ? 'Installieren und Verknüpfung erstellen' : 'Install and create shortcut'],
    ] as const) {
      await dialog.getByRole('button', { name: platform }).click();
      await expect(dialog).toContainText(choice);
    }
    await expect(dialog.getByRole('listitem')).toHaveCount(15);
    await offerInstall(page, 'accepted');
    await install.click();
    await expect(dialog).toContainText(de ? 'App ist bereits installiert' : 'App is already installed');
    await expect(dialog.getByRole('listitem')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('guided tour skips hidden targets', async ({ page }) => {
  await goToSetup(page);
  await page.addStyleTag({ content: '[data-tour="presets"] { display: none }' });
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-tour').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('1/4');
  await expect(dialog).toContainText('Vier Bereiche');
});
