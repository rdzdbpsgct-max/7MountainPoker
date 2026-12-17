import { test, expect, type Locator, type Page } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

// Intersection alone misses controls covered by sticky bars.
async function reachable(field: Locator) {
  await expect.poll(() => field.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return rect.top >= -1 && rect.bottom <= innerHeight + 1 && el.contains(hit);
  })).toBe(true);
}

async function fits(view: Locator) {
  await expect.poll(() => view.evaluate(el => {
    const wide = [el, ...el.querySelectorAll<HTMLElement>('*')].filter(node =>
      node.clientWidth && node.scrollWidth > node.clientWidth + 2 &&
      !node.matches('input, textarea, .sr-only, .overflow-x-auto, .truncate') &&
      ['hidden', 'auto', 'scroll'].includes(getComputedStyle(node).overflowX));
    return wide.map(node => node.className);
  })).toEqual([]);
  expect(await view.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
}

async function targets(view: Locator) {
  await expect.poll(() => view.locator('button, input, textarea, select, summary').evaluateAll(nodes =>
    nodes.filter(el => {
      if (!el.getClientRects().length || el.matches('.sr-only')) return false;
      const area = el.matches('[type="checkbox"], [type="radio"]') ? el.closest('label') ?? el : el;
      return area.getBoundingClientRect().width < 44 || area.getBoundingClientRect().height < 44;
    }).map(el => el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 40) ?? el.tagName))).toEqual([]);
}

async function turn(page: Page, width: number, height: number, field: Locator, text: string) {
  await page.setViewportSize({ width, height });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(text);
  await reachable(field);
}

test.use({ reducedMotion: 'reduce', viewport: { width: 320, height: 568 } });

test('edited name survives rotation, short windows, split view and laptop reflow', async ({ page }) => {
  await goToSetup(page);
  await page.getByTestId('setup-tab-1').click();
  await page.getByTestId('player-paste-toggle').click();
  await page.getByTestId('player-paste-input').fill('Seat1,Seat2,Seat3');
  await page.getByTestId('player-paste-apply').click();
  const field = page.locator('input[list="registered-players"]').last();
  const text = 'WestküstenTurnierMitSehrLangemNamen123456';
  await field.fill(text);
  for (const [width, height] of [[568, 180], [320, 568], [568, 320], [360, 800], [800, 360],
    [390, 844], [844, 390], [768, 1024], [1024, 768], [375, 1024], [1280, 720], [1366, 768], [640, 360]]) {
    await turn(page, width, height, field, text);
    await fits(page.locator('main'));
  }
  await field.press('End');
  await field.press('Backspace');
  await expect(field).toHaveValue(text.slice(0, -1));
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.keyboard.press('Control+3');
  const structure = page.getByTestId('setup-tab-2');
  await expect(structure).toBeFocused();
  await reachable(structure);
});

test('English payment stays editable above a short keyboard and returns to the opener', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('poker-timer-language', 'en');
    localStorage.setItem('poker-timer-theme', 'light');
  });
  await startTournamentFast(page);
  const clock = page.getByTestId('play-pause');
  const director = page.getByRole('button', { name: 'Tournament director', exact: true });
  await director.click();
  const dialog = page.getByRole('dialog');
  const amount = dialog.getByLabel('Amount');
  await amount.fill('1.50');
  await turn(page, 568, 180, amount, '1.50');
  for (const key of ['n', 'r', 'Space']) await page.keyboard.press(key);
  await expect(clock).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('level-label')).toContainText('Level 1');
  await amount.fill('1.50');
  await turn(page, 390, 260, amount, '1.50');
  await page.keyboard.press('Tab');
  const book = dialog.getByRole('button', { name: 'Record payment' });
  await expect(book).toBeFocused();
  await reachable(book);
  await book.press('Enter');
  await expect(dialog.getByText(/Expected cash/)).toContainText('1.50');
  await page.keyboard.press('Escape');
  await expect(director).toBeFocused();
  await reachable(director);
});

test('all league controls fit, including point removal and long league names', async ({ page }) => {
  await goToSetup(page);
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league').click();
  await page.getByRole('button', { name: /Neue Liga/ }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input').first().fill('TestligaMitSehrLangemNamenOhneLeerzeichen');
  await fits(dialog);
  await targets(dialog);
  await dialog.locator('button').last().click();
  await expect(page.getByRole('button', { name: /±/ })).toBeVisible();
  const settings = page.getByRole('button', { name: 'Liga-Einstellungen' });
  await expect(settings).toBeVisible();
  await fits(page.locator('main'));
  await targets(page.locator('main'));
  await settings.click();
  await expect(dialog).toBeVisible();
  await fits(dialog);
  await targets(dialog);
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  const manual = page.getByRole('button', { name: 'Manuell eintragen' });
  await manual.click();
  const name = dialog.getByLabel('Spieler-Name', { exact: true });
  await name.fill('WestküstenTurnierMitSehrLangemNamen123456');
  await name.press('Enter');
  await expect(dialog.getByRole('table')).toBeVisible();
  await fits(dialog);
  await targets(dialog);
  await page.keyboard.press('Escape');
  await expect(manual).toBeFocused();
  const correction = page.getByRole('button', { name: /±/ });
  await correction.click();
  await page.setViewportSize({ width: 568, height: 230 });
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(correction).toBeFocused();
});

test('landscape settings leave room to reach the volume control', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await startTournamentFast(page);
  await page.getByTitle('Einstellungen', { exact: true }).first().click();
  const settings = page.getByRole('dialog');
  const volume = settings.getByRole('slider').first();
  await volume.focus();
  await reachable(volume);
  await targets(settings);
});

test('small sheets and the tour keep close actions on screen and trap keyboard focus', async ({ page }) => {
  await goToSetup(page);
  const more = page.getByTestId('header-more');
  for (const key of ['series', 'templates', 'install', 'help', 'backup', 'tour']) {
    await more.click();
    await page.getByTestId('header-menu-' + key).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await fits(dialog);
    await targets(dialog);
    if (key === 'tour' || key === 'series') await reachable(dialog.getByRole('button').last());
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(more).toBeFocused();
  }
});

test('release notes fit a short window and can be dismissed with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.addInitScript(() => localStorage.setItem('poker-timer-last-version', '7.10.0'));
  await goToSetup(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

// A software keyboard may resize only the visual viewport, leaving innerHeight unchanged.
test('a keyboard overlay keeps the focused field and sheet inside the visible area', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await goToSetup(page);
  await page.getByTestId('setup-tab-1').click();
  await page.getByTestId('player-paste-toggle').click();
  const names = page.getByTestId('player-paste-input');
  await names.fill('Seat1,Seat2,Seat3');
  const keyboard = async (height: number) => page.evaluate(h => {
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', { configurable: true, value: h });
    viewport.dispatchEvent(new Event('resize'));
  }, height);
  await keyboard(240);
  await expect.poll(() => names.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
  await expect.poll(() => names.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(240);
  await expect(names).toBeFocused();
  await keyboard(844);
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-help').click();
  const dialog = page.getByRole('dialog');
  const query = dialog.locator('input').first();
  await query.fill('Liga');
  await keyboard(220);
  await expect.poll(() => dialog.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(220);
  await expect(query).toBeFocused();
  await reachable(query);
  await expect(query).toHaveValue('Liga');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('header-more')).toBeFocused();
});

test('the live standings scroll independently while the page fits', async ({ page }) => {
  await goToSetup(page);
  await page.getByTestId('setup-tab-1').click();
  await page.getByTestId('player-paste-toggle').click();
  await page.getByTestId('player-paste-input').fill('Seat1,Seat2,Seat3');
  await page.getByTestId('player-paste-apply').click();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league').click();
  await page.getByRole('button', { name: /Neue Liga/ }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input').first().fill('Testliga');
  await dialog.locator('button').last().click();
  await page.getByRole('button', { name: /Schnellstart/ }).first().click();
  await expect(page.getByTestId('play-pause')).toBeVisible();
  await page.getByTestId('header-more').click();
  await page.getByTestId('header-menu-league-live').click();
  const table = dialog.getByRole('table');
  await expect(table).toBeVisible();
  const badge = dialog.locator('h2 span').first();
  await expect.poll(() => badge.evaluate(el => el.clientHeight / parseFloat(getComputedStyle(el).lineHeight))).toBeLessThan(2);
  const scroll = table.locator('..');
  await scroll.focus();
  await expect(scroll).toBeFocused();
  await scroll.press('ArrowRight');
  await expect.poll(() => scroll.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  await fits(dialog);
});
