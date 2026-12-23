import { expect, test, type Locator } from '@playwright/test';
import { goToSetup } from './helpers';

async function expectLogo(root: Locator) {
  const logo = root.locator('img[src$="brand-mark.svg"]');
  await expect(logo).toBeVisible();
  await expect.poll(() => logo.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const wordmark = logo.locator('..');
  await expect(wordmark).toHaveText('7Mountain Poker');
  await expect(wordmark).toHaveCSS('font-family', /Bricolage Grotesque/);
  await expect(wordmark).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(wordmark.locator('b')).toHaveCSS('color', 'rgb(50, 218, 160)');
}

test('welcome and game use the same local artwork and type on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await expectLogo(page.getByRole('dialog'));
  await page.getByTestId('wizard-quick-eight').click();
  await expectLogo(page.locator('header h1'));
  const clock = page.getByTestId('game-time');
  await expect(clock).toHaveCSS('font-family', /JetBrains Mono/);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts).filter(face => face.status === 'loaded').map(face => face.family.replace(/["']/g, ''));
  });
  expect(fonts).toEqual(expect.arrayContaining(['Bricolage Grotesque', 'Instrument Sans', 'JetBrains Mono']));
  await expect(page.getByTestId('play-pause')).toBeInViewport({ ratio: 1 });
  for (const width of [320, 360, 390, 420]) {
    await page.setViewportSize({ width, height: 640 });
    await expect(page.locator('header').getByText(/^\d{2}:\d{2}/)).toBeInViewport({ ratio: 1 });
    await expectLogo(page.locator('header h1'));
    expect(await page.locator('header').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
});

test('Wordmark fits at navigation breakpoints and keeps a separate user accent', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('poker-timer-language', 'en');
    localStorage.setItem('poker-timer-accent', 'purple');
  });
  await goToSetup(page);
  const title = page.locator('header h1');
  await expectLogo(title);
  const start = page.getByTestId('header-start');
  await expect(start).toHaveAccessibleName('Start Game');
  await expect(start).toHaveCSS('background-color', 'rgb(167, 139, 250)');
  for (const language of ['Deutsch', 'English']) {
    await page.getByTitle(language, { exact: true }).click();
    await expect(start).toHaveAccessibleName(language === 'Deutsch' ? 'Spiel starten' : 'Start Game');
    for (const width of [320, 350, 360, 374, 375, 390, 768, 1088, 1089, 1095, 1280]) {
      await page.setViewportSize({ width, height: 720 });
      const compact = await page.evaluate(() => matchMedia('(max-width: 68rem)').matches);
      await expect(page.getByTitle('English', { exact: true })).toBeVisible({ visible: !compact });
      await expect.poll(() => title.evaluate(el => el.scrollWidth - el.clientWidth), {
        message: `Wordmark overflow at ${width}px (${language})`,
      }).toBeLessThanOrEqual(1);
      await expect(start).toBeInViewport({ ratio: 1 });
    }
  }
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f4f7fb');
  await expect(start).toHaveCSS('background-color', 'rgb(167, 139, 250)');
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expectLogo(title);
});

test('preset controls stay connected with their own player count across rotation', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await goToSetup(page);
  await page.getByTestId('quick-start-toggle-standard').click();
  const go = page.getByTestId('quick-start-go-standard');
  await expect(go).toBeInViewport({ ratio: 1 });
  const count = page.locator('[data-tour="presets"]').getByRole('spinbutton');
  await count.fill('5');
  await count.blur();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(count).toHaveValue('5');
  await expect(go).toBeInViewport({ ratio: 1 });
  await go.click();
  await expect(page.getByTestId('game-time')).toHaveText('12:00');
  await expect(page.getByText('Raus', { exact: true })).toHaveCount(5);
});
