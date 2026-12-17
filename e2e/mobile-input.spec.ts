import { test, expect, type Locator, type Page } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

// Intersection alone misses controls covered by sticky bars.
async function reachable(field: Locator) {
  await expect.poll(() => field.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    if (rect.top >= -1 && rect.bottom <= innerHeight + 1 && el.contains(hit)) return 'reachable';
    return { top: rect.top, bottom: rect.bottom, height: innerHeight, coveredBy: hit?.className };
  })).toBe('reachable');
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
  const addSeason = dialog.getByRole('button', { name: /Neue Saison/ });
  await addSeason.click();
  const season = 'WestküstenTurnierMitSehrLangemSaisonnamen';
  const seasonField = dialog.getByPlaceholder(/Saison/);
  await seasonField.fill(season);
  await seasonField.press('Enter');
  await expect(addSeason).toBeFocused();
  await targets(dialog);
  await fits(dialog);
  const radio = dialog.getByRole('radio', { name: new RegExp(season) });
  await expect(radio).toBeChecked();
  await dialog.getByRole('button', { name: 'Keine Saison' }).click();
  await expect(radio).not.toBeChecked();
  await dialog.getByText(season, { exact: true }).click();
  await expect(radio).toBeChecked();
  await addSeason.click();
  await seasonField.fill('Neuer Entwurf');
  await seasonField.press('Escape');
  await expect(addSeason).toBeFocused();
  await expect(radio).toBeChecked();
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
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByTestId('header-backup').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(more).toBeVisible();
  await expect(page.getByTestId('header-backup')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await page.setViewportSize({ width: 320, height: 568 });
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
  await expect(dialog.getByRole('button').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(scroll).toBeFocused();
  await scroll.press('ArrowRight');
  await expect.poll(() => scroll.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  await fits(dialog);
});

test('level durations, handles and apply actions fit a narrow setup', async ({ page }) => {
  await goToSetup(page);
  await page.getByTestId('setup-tab-2').click();
  const blinds = page.getByRole('button', { name: /Blind-Struktur/ }).first();
  if (await blinds.getAttribute('aria-expanded') === 'false') await blinds.click();
  await page.getByRole('button', { name: /Level-Tabelle/ }).click();
  const duration = page.getByRole('spinbutton', { name: 'Alle Levels', exact: true });
  await duration.fill('17');
  const apply = page.getByRole('button', { name: 'Übernehmen', exact: true });
  await expect(apply).toHaveCount(2);
  for (const action of await apply.all()) {
    const bounds = await action.boundingBox();
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
    await action.focus();
    await reachable(action);
  }
  await apply.first().click();
  const level = page.locator('[data-level-row]').first();
  await expect(level.getByRole('spinbutton').first()).toHaveValue('17');
  const grip = level.locator('.touch-none');
  const box = await grip.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await fits(page.locator('main'));
});

test('both side pot modes fit the phone and return to player actions', async ({ page }) => {
  await startTournamentFast(page);
  const menu = page.getByRole('button', { name: 'Weitere Aktionen', exact: true });
  await menu.click();
  await page.getByRole('button', { name: 'Side-Pot-Rechner', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const name = dialog.getByText('Spieler 1', { exact: true }).first();
  await expect(name).toBeVisible();
  expect(await name.evaluate(el => el.clientWidth >= el.scrollWidth)).toBe(true);
  await fits(dialog);
  await targets(dialog);
  await dialog.getByRole('button', { name: 'Erweitert', exact: true }).click();
  await fits(dialog);
  await targets(dialog);
  const invested = dialog.getByRole('spinbutton').first();
  await invested.fill('1500');
  await turn(page, 568, 210, invested, '1500');
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await reachable(menu);
});

test('a shared league opens before update notes and the first setup wizard', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('poker-timer-last-version', '7.16.2'));
  const payload = { name: 'Liga', standings: [
    { name: 'Alpha', rank: 1, points: 15, wins: 1, tournaments: 3, netBalance: 5 },
  ] };
  const encoded = Buffer.from(JSON.stringify({ fmt: '7mpx', kind: 'league', v: 1, payload })).toString('base64url');
  await page.goto('/#7mpx=' + encoded);
  const title = page.locator('#shared-league-title');
  await expect(title).toBeVisible();
  const dialog = page.locator('[aria-modal="true"]');
  await expect(dialog).toHaveCount(1);
  const name = dialog.getByText('Alpha', { exact: true });
  await expect(name).toBeVisible();
  expect(await name.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await fits(dialog);
  await page.keyboard.press('Escape');
  await expect(page.locator('#whats-new-title')).toBeFocused();
  await expect(dialog).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#wizard-step-title')).toBeFocused();
  await expect(dialog).toHaveCount(1);
});
