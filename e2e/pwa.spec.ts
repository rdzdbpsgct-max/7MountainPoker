import { test, expect } from '@playwright/test';
import { skipWizard, startTournamentFast } from './helpers';

test.describe('PWA Basics', () => {
  test('App loads and shows setup page', async ({ page }) => {
    await skipWizard(page);
    await page.goto('/');

    // Page should load without errors
    await expect(page).toHaveTitle(/Poker|7Mountain/i, { timeout: 15000 });

    // Setup page elements should be visible
    const startBtn = page.getByTestId('header-start');
    await expect(startBtn).toBeVisible({ timeout: 15000 });

    // At least one collapsible section should be visible (setup uses CollapsibleSection cards)
    const sections = page.locator('button[aria-expanded]');
    const sectionCount = await sections.count();
    expect(sectionCount).toBeGreaterThan(0);

    // Player name inputs should be visible (default players)
    const playerInputs = page.locator('input[type="text"]');
    const inputCount = await playerInputs.count();
    expect(inputCount).toBeGreaterThanOrEqual(1);
  });

  test('a complete tournament can run and finish offline after initial load', async ({ page, context }) => {
    await skipWizard(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
    await expect(page.getByTestId('quick-start-toggle-turbo')).toBeVisible();

    await page.getByTestId('quick-start-toggle-turbo').click();
    await page.getByTestId('quick-start-go-turbo').click();
    const play = page.getByTestId('play-pause');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await play.click();
    const out = page.getByText('Raus', { exact: true });
    await expect(out).toHaveCount(8);
    for (let i = 0; i < 7; i++) await out.first().click();
    await page.getByRole('button', { name: 'Turnier abschließen' }).click();
    await expect(page.getByTestId('result-back')).toBeEnabled();
    const [pdf] = await Promise.all([page.waitForEvent('download'),
      page.getByRole('button', { name: 'PDF herunterladen', exact: true }).click()]);
    expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
    expect(await pdf.failure()).toBeNull();
    await page.getByTestId('result-back').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByTestId('header-more').click();
    await page.getByTestId('header-menu-history').click();
    await expect(page.getByRole('dialog')).toContainText('Spieler 8');
    await context.setOffline(false);
  });

  test('offline TV works without downloading PeerJS and pairing returns when online', async ({ context, page }) => {
    await context.routeWebSocket(/^wss?:/, socket => socket.send(JSON.stringify({ type: 'OPEN' })));
    await startTournamentFast(page);
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    const files = await page.evaluate(async () => {
      const index = await caches.match(new URL('offline-index.json', location.href), { ignoreSearch: true });
      const names = await caches.keys();
      const precache = await caches.open(names.find(n => n.includes('precache'))!);
      return { list: (await index!.json()).files as string[], urls: (await precache.keys()).map(r => r.url) };
    });
    expect(files.list.length).toBeGreaterThan(0);
    expect([...files.list, ...files.urls].some(url => url.includes('vendor-peerjs-'))).toBe(false);
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Teilen / Anzeigen' }).click();
    await expect(page.getByTestId('pairing-start')).toBeDisabled();
    const popup = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Zweites Fenster öffnen' }).click();
    const tv = await popup;
    await expect(tv).toHaveURL(/#display$/);
    await expect(tv.locator('body')).toContainText(/\d+:\d{2}/);
    await page.getByRole('button', { name: 'Zweites Fenster schließen' }).click();
    await context.setOffline(false);
    await expect(page.getByTestId('pairing-start')).toBeEnabled();
    await page.getByTestId('pairing-start').click();
    await expect(page.getByTestId('pairing-stop')).toBeVisible();
    await page.getByTestId('pairing-stop').click();
  });

  test('Service worker registers', async ({ page }) => {
    await skipWizard(page);
    await page.goto('/');

    const registered = await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active);
    expect(registered).toBe(true);
  });

  test('Voice files of the active language are cached for offline use, not precached', async ({ page }) => {
    test.setTimeout(90000);
    await skipWizard(page);
    await page.goto('/');
    await page.getByTestId('header-backup').click();
    await page.getByTestId('offline-voice').click();
    const expected = await page.evaluate(async () => {
      const res = await fetch(`${document.baseURI.replace(/\/$/, '')}/audio-index.json`);
      return ((await res.json()) as { de: string[] }).de.length;
    });
    expect(expected).toBeGreaterThan(200);
    await expect.poll(
      async () => page.evaluate(async () => (await (await caches.open('audio-cache')).keys()).length),
      { timeout: 60000, intervals: [2000] },
    ).toBe(expected);
    const info = await page.evaluate(async () => {
      const urls = (await (await caches.open('audio-cache')).keys()).map((r) => new URL(r.url).pathname);
      let precachedMp3 = 0;
      for (const name of await caches.keys()) {
        if (name === 'audio-cache') continue;
        precachedMp3 += (await (await caches.open(name)).keys()).filter((r) => r.url.endsWith('.mp3')).length;
      }
      return { en: urls.filter((u) => u.includes('/audio/en/')).length, precachedMp3 };
    });
    expect(info).toEqual({ en: 0, precachedMp3: 0 });

    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.context().setOffline(true);
    await page.reload();
    await page.evaluate(() => {
      const fetch = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const response = await fetch(input, init);
        if (String(input).includes('/audio/de/') && response.ok && response.headers.get('content-type')?.startsWith('audio/')) {
          sessionStorage.setItem('test-cached-voice', 'yes');
        }
        return response;
      };
    });
    await page.getByTestId('quick-start-toggle-turbo').click();
    await page.getByTestId('quick-start-go-turbo').click();
    await page.getByTitle('Nächstes Level (N)').click();
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('test-cached-voice'))).toBe('yes');
    await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'true');
  });
});


test('a missing MP3 cannot stop the clock or a level change', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (String(input).includes('/audio/') && String(input).endsWith('.mp3')) {
        sessionStorage.setItem('test-missing-audio', 'yes');
        return Promise.resolve(new Response(null, { status: 404 }));
      }
      return fetch(input, init);
    };
  });
  await page.route('**/*.mp3', route => route.abort());
  await startTournamentFast(page);
  await page.getByTitle('Nächstes Level (N)').click();
  await expect(page.getByTestId('level-label')).toHaveText(/2/);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('test-missing-audio'))).toBe('yes');
  const clock = page.locator('.game-digits');
  await expect(clock).not.toHaveText(await clock.innerText());
  await page.getByTestId('play-pause').click();
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('defer an update through play and resume twice offline without automatic reloads', async ({ page, context }) => {
  await startTournamentFast(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  const toggle = page.getByTestId('play-pause');
  await toggle.click();
  const clock = page.locator('.game-digits');
  await expect(clock).not.toHaveText('06:00');
  await toggle.click();
  const paused = await clock.innerText();
  const out = page.getByText('Raus', { exact: true });
  await out.first().click();
  for (let i = 0; i < 2; i++) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Turnier fortsetzen', exact: true }).press('Enter');
    await expect(clock).toHaveText(paused);
    await expect(out).toHaveCount(7);
  }
  let reloads = 0;
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) reloads++; });
  await toggle.click();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('sw-update-available')));
  await expect(clock).not.toHaveText(paused);
  const update = page.getByRole('button', { name: 'Jetzt aktualisieren' });
  await expect(update).toHaveCount(0);
  await toggle.click();
  await expect(update).toHaveCount(0);
  for (let i = 0; i < 6; i++) await out.first().click();
  await page.getByRole('button', { name: 'Turnier abschließen' }).click();
  await expect(page.getByTestId('result-back')).toBeEnabled();
  await page.getByTestId('result-back').click();
  await expect(update).toBeVisible();
  await page.getByRole('button', { name: 'Später', exact: true }).click();
  await expect(update).toHaveCount(0);
  expect(reloads).toBe(0);
});


test('refresh on explicit update activation only while the prompt remains visible', async ({page})=>{
  await skipWizard(page);
  await page.goto('/');
  await page.getByTestId('night-open').waitFor();
  await page.waitForFunction(()=>navigator.serviceWorker.controller !== null);
  const request = async () => {
    await page.evaluate(()=>{
      Object.defineProperty(navigator.serviceWorker,'getRegistration',{configurable:true,value:async()=>({
        waiting:{postMessage:(message:{type:string})=>sessionStorage.setItem('test-update',message.type)},
      })});
      window.dispatchEvent(new CustomEvent('sw-update-available'));
    });
    await page.getByRole('button',{name:'Jetzt aktualisieren'}).click();
    await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('test-update'))).toBe('SKIP_WAITING');
  };
  const activate = () => page.evaluate(()=>{navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));});
  await request();
  await Promise.all([page.waitForEvent('load'),activate()]);
  await page.getByTestId('night-open').waitFor();
  await page.evaluate(()=>sessionStorage.removeItem('test-update'));
  await request();
  await page.getByTestId('night-instant').click();
  await expect(page.getByTestId('night-toggle')).toHaveAttribute('aria-pressed','true');
  let navigations=0;
  page.on('framenavigated',frame=>{if(frame===page.mainFrame()) navigations++;});
  const time=page.getByTestId('night-clock');
  const previous=await time.innerText();
  await activate();
  await expect(time).not.toHaveText(previous);
  expect(navigations).toBe(0);
});
