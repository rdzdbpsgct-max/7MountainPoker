import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { goToSetup, startTournamentFast } from './helpers';

const require = createRequire(import.meta.url);
const AXE_PATH = require.resolve('axe-core/axe.min.js');

interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  nodes: { target: string[] }[];
}

/** Run axe-core in the page and return all WCAG 2.1 A/AA violations. */
async function accessibilityViolations(page: Page): Promise<AxeViolation[]> {
  // Let finite enter animations settle — half-faded text would fail the contrast rule.
  await page.evaluate(() => Promise.all(
    document.getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .map((a) => a.finished.catch(() => undefined)),
  ));
  await page.waitForTimeout(300);
  await page.addScriptTag({ path: AXE_PATH });
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: Document, opts: unknown) => Promise<{ violations: AxeViolation[] }> } }).axe;
    const result = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      resultTypes: ['violations'],
    });
    return result.violations;
  });
  return violations;
}

function describeViolations(v: AxeViolation[]): string {
  return v.map((x) => `${x.id} (${x.impact}): ${x.help} → ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
}

async function expectNoViolations(page: Page) {
  const v = await accessibilityViolations(page);
  expect(v, describeViolations(v)).toEqual([]);
}

test.describe('Accessibility (axe, WCAG 2.1 AA)', () => {
  // The app's CSP blocks injected scripts — allow axe only inside these tests.
  test.use({ bypassCSP: true, reducedMotion: 'reduce' });

  test('game night on a phone, including optional tools', async ({page}) => {
    await page.setViewportSize({width:360,height:800});
    await goToSetup(page);
    await page.getByTestId('night-open').click();
    await page.getByText('Mehr Funktionen',{exact:true}).click();
    await page.getByTestId('night-nav-cases').click();
    await expectNoViolations(page);
    await page.getByTestId('night-nav-plan').click();
    await expectNoViolations(page);
    await page.getByTestId('night-nav-play').click();
    await page.getByTestId('night-sample').click();
    await expectNoViolations(page);
    await page.getByTestId('night-start').click();
    await expect(page.getByTestId('night-game')).toBeVisible();
    await expectNoViolations(page);
  });

  test('setup screen', async ({ page }) => {
    await goToSetup(page);
    await expectNoViolations(page);
  });

  test('game screen and settings dialog', async ({ page }) => {
    await startTournamentFast(page);
    await expectNoViolations(page);
    await page.locator('button[title="Einstellungen"]').first().click();
    await expect(page.getByRole('dialog').first()).toBeVisible();
    await expectNoViolations(page);
  });

  test('league mode with a new league', async ({ page }) => {
    await goToSetup(page);
    await page.locator('[data-tour="leagues"]').first().click();
    await page.locator('button:has-text("Neue Liga")').first().click();
    const modal = page.locator('.fixed.inset-0.z-50');
    await modal.locator('input').first().fill('A11y-Liga');
    await expectNoViolations(page);
    await modal.locator('button').last().click();
    await expect(page.locator('button:has-text("Schnellstart")').first()).toBeVisible({ timeout: 10000 });
    await expectNoViolations(page);
  });

  test('phone layout (390 px): no horizontal scroll, large controls', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await startTournamentFast(page);
    const box = await page.getByTestId('play-pause').boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    await expect(page.getByTestId('play-pause')).toBeInViewport({ ratio: 1 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoViolations(page);
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`Mobile ${colorScheme}`, () => {
    test.use({ colorScheme, bypassCSP: true, reducedMotion: 'reduce' });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(theme => localStorage.setItem('poker-timer-theme', theme), colorScheme);
    });
    async function checkTheme(page: Page) {
      await expect.poll(() => page.locator('html').evaluate(el => el.classList.contains('dark'))).toBe(colorScheme === 'dark');
    }
    test('setup and review', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await goToSetup(page);
      await checkTheme(page);
      await expectNoViolations(page);
      await page.getByTestId('setup-tab-3').click();
      await expect(page.locator('#opening-ledger')).toBeVisible();
      await page.locator('#setup-audio button').first().click();
      await expect(page.getByTestId('sound-test')).toBeVisible();
      await expectNoViolations(page);
    });
    test('keyboard focus and landscape wizard', async ({ page }) => {
      await page.setViewportSize({ width: 844, height: 390 });
      await page.goto('/');
      const dialog = page.getByRole('dialog').first();
      await expect(dialog).toBeVisible();
      await checkTheme(page);
      await expect(dialog.locator(':focus')).toHaveCount(1);
      await page.keyboard.press('Shift+Tab');
      await expect(dialog.locator(':focus')).toHaveCount(1);
      await page.getByTestId('wizard-next').click();
      await expect(dialog.locator('[data-dialog-focus]')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });
    test('tablet, playing and finished', async ({ page }) => {
      await page.setViewportSize({ width: 820, height: 1180 });
      await startTournamentFast(page);
      await checkTheme(page);
      await expect(page.getByTestId('play-pause')).toBeInViewport({ ratio: 1 });
      await page.getByTestId('play-pause').click({ trial: true });
      await expectNoViolations(page);
      await page.setViewportSize({ width: 1400, height: 950 });
      const out = page.getByText('Raus', { exact: true });
      await expect(out).toHaveCount(8);
      expect((await out.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
      for (let i = 0; i < 7; i++) await out.first().click();
      await page.getByRole('button', { name: 'Turnier abschließen' }).click();
      await expect(page.locator('#finished-title')).toBeFocused();
      await expectNoViolations(page);
    });
  });
}
