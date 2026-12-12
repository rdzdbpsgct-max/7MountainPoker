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

/** Run axe-core in the page and return serious/critical WCAG 2.1 A/AA violations. */
async function seriousViolations(page: Page): Promise<AxeViolation[]> {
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
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
}

function describeViolations(v: AxeViolation[]): string {
  return v.map((x) => `${x.id} (${x.impact}): ${x.help} → ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
}

async function expectNoSeriousViolations(page: Page) {
  const v = await seriousViolations(page);
  expect(v, describeViolations(v)).toEqual([]);
}

test.describe('Accessibility (axe, WCAG 2.1 AA)', () => {
  // The app's CSP blocks injected scripts — allow axe only inside these tests.
  test.use({ bypassCSP: true, reducedMotion: 'reduce' });

  test('setup screen', async ({ page }) => {
    await goToSetup(page);
    await expectNoSeriousViolations(page);
  });

  test('game screen and settings dialog', async ({ page }) => {
    await startTournamentFast(page);
    await expectNoSeriousViolations(page);
    await page.locator('button[title="Einstellungen"]').first().click();
    await expect(page.getByRole('dialog').first()).toBeVisible();
    await expectNoSeriousViolations(page);
  });

  test('league mode with a new league', async ({ page }) => {
    await goToSetup(page);
    await page.locator('[data-tour="leagues"]').first().click();
    await page.locator('button:has-text("Neue Liga")').first().click();
    const modal = page.locator('.fixed.inset-0.z-50');
    await modal.locator('input').first().fill('A11y-Liga');
    await expectNoSeriousViolations(page);
    await modal.locator('button').last().click();
    await expect(page.locator('button:has-text("Schnellstart")').first()).toBeVisible({ timeout: 10000 });
    await expectNoSeriousViolations(page);
  });

  test('phone layout (390 px): no horizontal scroll, large controls', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await startTournamentFast(page);
    const box = await page.getByTestId('play-pause').boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expectNoSeriousViolations(page);
  });
});
