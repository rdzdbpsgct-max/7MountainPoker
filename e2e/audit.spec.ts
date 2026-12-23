import { test, expect } from '@playwright/test';
import { goToSetup, startTournamentFast, skipWizard } from './helpers';

test('changes upcoming blinds without resetting the timer, payments or player undo', async ({ page }) => {
  await startTournamentFast(page);
  const play = page.getByTestId('play-pause');
  await page.getByTestId('payments-toggle').click();
  const paid = page.locator('[data-testid^="pay-toggle-"]').last();
  await paid.click();
  await expect(paid).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('payments-toggle').click();
  const out = page.getByText('Raus', { exact: true });
  await out.first().click();
  await expect(out).toHaveCount(7);
  await play.click();
  const settings = page.getByTitle('Einstellungen', { exact: true });
  await settings.click();
  await page.getByText('Kommende Blinds ändern').click();
  const dialog = page.getByRole('dialog');
  const sb = dialog.getByLabel('Small Blind (SB)');
  const bb = dialog.getByLabel('Big Blind (BB)');
  const save = dialog.getByRole('button', { name: 'Blinds übernehmen' });
  await sb.fill('1');
  await bb.fill('1');
  await save.click();
  await expect(dialog.getByRole('alert')).toContainText('kleiner');
  await bb.fill('100');
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('level-label')).toContainText('Level 1');
  await expect(page.locator('.game-next')).toContainText('1 / 100');
  await page.getByRole('button', { name: 'Rückgängig', exact: true }).click();
  await expect(out).toHaveCount(8);
  await page.getByTestId('payments-toggle').click();
  await expect(paid).toHaveAttribute('aria-pressed', 'true');
  await play.click();
  await page.reload();
  await page.getByRole('button', { name: 'Turnier fortsetzen', exact: true }).click();
  await expect(page.locator('.game-next')).toContainText('1 / 100');
  await page.keyboard.press('n');
  await expect(page.getByTestId('level-label')).toContainText('Level 2');
  await expect(play).toHaveAttribute('aria-pressed', 'false');
});

test('restart lists bookings and the balance before deleting them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startTournamentFast(page);
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Turnierleitung', exact: true }).click();
  for (const value of ['0.25', '0.50']) {
    await dialog.getByLabel('Betrag').fill(value);
    await dialog.getByRole('button', { name: 'Buchen', exact: true }).click();
  }
  await dialog.getByRole('button', { name: 'Schließen' }).click();
  await page.getByTitle('Einstellungen', { exact: true }).click();
  await dialog.getByRole('button', { name: /Turnier neu starten/ }).click();
  await expect(dialog).toContainText('2 Buchungen');
  await expect(dialog).toContainText(/0[,.]75/);
  await dialog.getByRole('button', { name: 'Abbrechen' }).click();
  await page.getByRole('button', { name: 'Turnierleitung', exact: true }).click();
  await expect(dialog.getByText(/Bargeld laut Journal/)).toContainText('0,75');
});

test('setup explains data flows and the audio selection has an accessible state', async ({ page }) => {
  await goToSetup(page);
  const tone = page.getByRole('button', { name: 'Sound', exact: true });
  const voice = page.getByRole('button', { name: 'Sprachansagen', exact: true });
  await tone.click();
  await expect(tone).toHaveAttribute('aria-pressed', 'true');
  await expect(voice).toHaveAttribute('aria-pressed', 'false');
  await voice.click();
  await expect(voice).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('setup-tab-3').click();
  await page.locator('summary').filter({ hasText: 'Datenschutz' }).click();
  for (const term of ['keine Nutzungsstatistiken', 'GitHub Pages', 'PeerJS', 'WebRTC']) {
    await expect(page.getByText(term).first()).toBeVisible();
  }
});

test('an embedded window cannot start a second director or pair a phone', async ({ page }) => {
  await page.route('**/frame-test', route => route.fulfill({ contentType: 'text/html', body: '<iframe src="/"></iframe>' }));
  await page.goto('/frame-test');
  const app = page.frameLocator('iframe');
  await expect(app.getByRole('alert')).toContainText('eigenen Tab');
  await expect(app.locator('button')).toHaveCount(0);
});

test('the early embedded warning respects the saved language', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('poker-timer-language', 'en'));
  await page.route('**/frame-test', route => route.fulfill({ contentType: 'text/html', body: '<iframe src="/"></iframe>' }));
  await page.goto('/frame-test');
  const app = page.frameLocator('iframe');
  await expect(app.getByRole('alert')).toHaveText('Open 7Mountain Poker in its own tab.');
  await expect(app.locator('html')).toHaveAttribute('lang', 'en');
});

test('offline index matches precached bundles and includes PDF export', async ({ page }) => {
  await goToSetup(page);
  const { files, paths, manifest } = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const cache = await caches.open((await caches.keys()).find(n => n.includes('precache'))!);
    const files: string[] = (await (await fetch('offline-index.json')).json()).files;
    const manifest = await (await fetch('manifest.webmanifest')).json();
    return { files, manifest, paths: (await cache.keys()).map(key => new URL(key.url).pathname.slice(location.pathname.length)) };
  });
  expect(paths).toEqual(expect.arrayContaining([
    'index.html', 'audio-index.json', 'offline-index.json', 'manifest.webmanifest',
    'favicon.ico', 'favicon.svg', 'icon.png', 'apple-touch-icon.png',
    'pwa-192x192.png', 'pwa-512x512.png', 'pwa-512x512-maskable.png',
    'brand-mark.svg', 'table-night.webp', 'fonts/bricolage-grotesque.woff2',
    'fonts/instrument-sans.woff2', 'fonts/jetbrains-mono.woff2',
  ]));
  expect(manifest.theme_color).toBe('#080e18');
  expect(manifest.background_color).toBe(manifest.theme_color);
  expect(manifest.icons).toContainEqual({
    src: 'pwa-512x512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable',
  });
  expect(new Set(paths).size).toBe(paths.length);
  const cached = paths.filter(path => path.startsWith('assets/') && /\.(js|css)$/.test(path));
  expect(cached.sort()).toEqual(files.sort());
  expect(cached.some(f => f.includes('jspdf.es'))).toBe(true);
  expect(cached.some(f => /html2canvas|purify[.]es/.test(f))).toBe(false);
});

test('invalid shared chips and blinds never reach preview or replace the draft', async ({ page }) => {
  await skipWizard(page);
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  for (const badChips of [true, false]) {
    const payload = {
      name: 'Import', chips: badChips ? { denominations: null } : undefined,
      levels: [{ type: 'level', smallBlind: badChips ? 10 : {}, bigBlind: 20, durationSeconds: 100 }],
    };
    const encoded = Buffer.from(JSON.stringify({ fmt: '7mpx', v: 1, kind: 'template', payload })).toString('base64url');
    await page.goto('/?case=' + (badChips ? 'chips' : 'blind') + '#7mpx=' + encoded);
    await expect(page.getByRole('alert')).toContainText('Dein Entwurf bleibt erhalten');
    await expect(page.getByTestId('shared-preview')).toHaveCount(0);
    await page.getByTestId('setup-tab-2').click();
    await expect(page.locator('#setup-chips')).toBeVisible();
  }
  expect(errors).toEqual([]);
});
