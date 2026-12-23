import { test, expect, type Page } from '@playwright/test';
import { goToSetup, startTournamentFast } from './helpers';

test.describe('Display Modes', () => {
  test.beforeEach(async ({ page }) => {
    await startTournamentFast(page);
  });

  test('clean view toggle via F key', async ({ page }) => {
    // In normal game mode, status text should be visible (uppercase tracking-widest)
    const statusText = page.locator('.uppercase.tracking-widest').first();
    await expect(statusText).toBeVisible({ timeout: 5000 });

    // Press F to toggle clean view — status should hide
    await page.keyboard.press('f');
    await page.waitForTimeout(500);

    // Timer should still be visible
    await expect(page.getByTestId('game-time')).toBeVisible();

    // Press F again to exit clean view
    await page.keyboard.press('f');
    await page.waitForTimeout(500);

    // Status text should be visible again
    await expect(statusText).toBeVisible({ timeout: 5000 });
  });

  test('TV display mode toggle via T key', async ({ page }) => {
    // Press T to enter TV display mode
    await page.keyboard.press('t');
    await page.waitForTimeout(1000);

    // Press Escape to exit TV mode
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);

    // Should be back to normal game view — timer visible
    await expect(page.getByTestId('game-time')).toBeVisible({ timeout: 5000 });
  });

});

test('dark/light theme switch persists', async ({ page }) => {
  await goToSetup(page);
  const html = page.locator('html');
  await expect(html).toHaveClass(/\bdark\b/);
  const light = page.getByRole('button', { name: 'Hell', exact: true });
  await light.click();
  await expect(light).toHaveAttribute('aria-pressed', 'true');
  await expect(html).not.toHaveClass(/\bdark\b/);
  await page.reload();
  await expect(light).toHaveAttribute('aria-pressed', 'true');
  await expect(html).not.toHaveClass(/\bdark\b/);
});

test('local TV and both sharing dialogs stay local until online pairing is requested', async ({ context, page, baseURL }) => {
  const sockets: string[] = [];
  const external: string[] = [];
  await context.routeWebSocket(/^wss?:\/\//, socket => {
    sockets.push(socket.url());
    // Simulate a signalling server without connecting to an external service.
    socket.send(JSON.stringify({ type: 'OPEN' }));
  });
  await context.route(/^https?:\/\//, route => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(baseURL!).origin) return route.continue();
    external.push(url.origin);
    return route.abort();
  });

  await startTournamentFast(page);
  const share = page.getByRole('button', { name: 'Teilen / Anzeigen' });
  await share.click();
  await expect(page.getByTestId('pairing-start')).toBeVisible();
  await expect(page.getByTestId('sharehub-audio-hint')).toBeVisible();
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Zweites Fenster öffnen' }).click();
  const tv = await popup;
  await expect(tv).toHaveURL(/#display$/);
  await page.getByRole('button', { name: 'Zweites Fenster schließen' }).click();
  await expect.poll(() => tv.isClosed()).toBe(true);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Fernsteuerung', exact: true }).click();
  await expect(page.getByTestId('pairing-start')).toBeVisible();
  expect(sockets).toEqual([]);
  expect(external).toEqual([]);

  await page.getByTestId('pairing-start').click();
  await expect(page.getByTestId('pairing-stop')).toBeVisible();
  await page.keyboard.press('Escape');
  await share.click();
  await page.getByTestId('pairing-stop').click();
  await expect(page.getByTestId('pairing-start')).toBeVisible();
  await expect(page.getByRole('button', { name: 'QR-Code' })).toHaveCount(0);
});


test('phone commands and the last KO require host approval in separate browser contexts', async ({ browser, baseURL }) => {
  const host = await browser.newContext({ baseURL, serviceWorkers: 'block' });
  const mobile = await browser.newContext({ baseURL, serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  try {
    const page = await host.newPage();
    const phone = await mobile.newPage();
    for (const [from, to] of [[page, phone], [phone, page]] as const) {
      await from.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== new URL(baseURL!).origin) return route.abort();
        if (url.pathname.includes('/vendor-peerjs-')) return route.fulfill({ path: 'e2e/peer-transport.js' });
        return route.continue();
      });
      await from.routeWebSocket(/^wss?:/, socket => socket.close());
      await from.exposeFunction('relay', (event: string, data: string) =>
        to.evaluate(([name, detail]) => {
          window.dispatchEvent(new CustomEvent('peer:' + name, { detail }));
        }, [event, data]));
    }
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        async writeText(link: string) { sessionStorage.setItem('test-invite', link); },
      } });
    });

    await startTournamentFast(page);
    const tone = page.getByRole('button', { name: 'Sound', exact: true });
    const voice = page.getByRole('button', { name: 'Sprachansagen', exact: true });
    await tone.click();
    await page.getByRole('button', { name: 'Teilen / Anzeigen' }).click();
    await page.getByTestId('pairing-start').click();
    await page.getByRole('button', { name: 'Link kopieren', exact: true }).last().click();
    const invite = await page.evaluate(() => sessionStorage.getItem('test-invite'));
    expect(invite).toContain('&role=admin');
    await phone.goto(invite!);
    const code = phone.locator('code');
    await expect(code).toBeVisible();
    await expect(page.getByRole('dialog').locator('code')).toHaveText(await code.innerText());
    const start = phone.getByRole('button', { name: 'Start', exact: true });
    await expect(start).toHaveCount(0);
    await page.getByRole('button', { name: 'Freigeben', exact: true }).click();
    await page.keyboard.press('Escape');

    await start.click();
    await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'true');
    await expect(phone.getByRole('status')).toHaveText('Läuft');
    await phone.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'false');
    await expect(phone.getByRole('status')).toHaveText('Pausiert');
    const sound = phone.getByRole('button', { name: /Sound/ });
    await sound.click();
    await expect(tone).toHaveAttribute('aria-pressed', 'false');
    await expect(voice).toHaveAttribute('aria-pressed', 'false');
    await sound.click();
    await expect(tone).toHaveAttribute('aria-pressed', 'true');
    await expect(voice).toHaveAttribute('aria-pressed', 'false');

    await phone.getByRole('button', { name: /8\/8 Spieler/ }).click();
    const out = phone.getByTitle('Aus', { exact: true });
    await out.first().dblclick();
    for (let count = 7; count >= 2; count--) {
      await expect(out).toHaveCount(count);
      await out.first().click();
    }
    await expect(page.getByRole('dialog', { name: 'Spieler 8 gewinnt?' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Raus', { exact: true })).toHaveCount(2);
    await page.getByRole('button', { name: 'Fernsteuerung', exact: true }).click();
    await page.getByRole('button', { name: 'Widerrufen', exact: true }).click();
    await expect(phone.getByRole('alert')).toContainText('Freigabe');
    await expect(start).toHaveCount(0);
  } finally {
    await mobile.close();
    await host.close();
  }
});

test('TV reconnects to the current level, running and paused, without desk data', async ({ page }) => {
  await startTournamentFast(page);
  await page.getByTestId('payments-toggle').click();
  const paid = page.locator('[data-testid^="pay-toggle-"]').first();
  await paid.click();
  await expect(paid).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('payments-toggle').click();
  await page.getByRole('button', { name: 'Turnierleitung', exact: true }).click();
  const desk = page.getByRole('dialog', { name: 'Turnierleitung' });
  await desk.getByText('Regeln', { exact: true }).click();
  await desk.getByLabel('Private Entscheidung der Turnierleitung').fill('PrivateRuling721');
  await desk.getByText('Entscheidung festhalten', { exact: true }).click();
  await expect(desk).toContainText('PrivateRuling721');
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const channel = new BroadcastChannel('poker-timer-sync');
    channel.onmessage = ({ data }) => {
      if (data.type === 'full-state') sessionStorage.setItem('test-tv', JSON.stringify(data.payload));
    };
  });

  async function open() {
    const popup = page.waitForEvent('popup', { timeout: 5000 });
    await page.getByRole('button', { name: 'TV-Fenster öffnen (T)' }).click();
    const tv = await popup;
    await expect(tv.getByTestId('display-root')).toBeVisible();
    return tv;
  }
  async function check(tv: Page, running: boolean) {
    await expect(tv.getByTestId('tv-level')).toHaveText(await page.getByTestId('level-label').textContent() ?? '');
    await expect(tv.getByTestId('tv-blinds')).toHaveText(await page.locator('.game-blinds').innerText());
    const clock = tv.getByTestId('tv-time');
    await expect(clock).toHaveAttribute('data-status', running ? 'running' : 'paused');
    const seconds = (value: string) => value.split(':').reduce((n, part) => n * 60 + Number(part), 0);
    await expect.poll(async () => Math.abs(seconds(await page.locator('.game-digits').innerText()) -
      seconds(await clock.innerText()))).toBeLessThanOrEqual(running ? 1 : 0);
    await expect(tv.getByTestId('display-root')).not.toContainText('PrivateRuling721');
    const message = await page.evaluate(() => sessionStorage.getItem('test-tv'));
    expect(message).toContain('tournamentName');
    expect(message).not.toMatch(/PrivateRuling721|paidAmount|desk"|ledgerId|entryPayments|highlights":|dealPayout/);
  }

  const first = await open();
  await first.setViewportSize({ width: 1280, height: 720 });
  await expect(first.getByRole('listitem').nth(7)).toBeInViewport({ ratio: 0.99 });
  for (const [id, min] of [['tv-time', 140], ['tv-blinds', 110]] as const) {
    const size = await first.getByTestId(id).evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThan(min);
  }
  await first.close();
  await page.getByTitle('Nächstes Level (N)').click();
  const running = await open();
  await check(running, true);
  const started = await running.getByTestId('tv-time').innerText();
  await expect(running.getByTestId('tv-time')).not.toHaveText(started);
  await page.getByTestId('play-pause').click();
  await check(running, false);
  await running.close();
  const paused = await open();
  await check(paused, false);
  await paused.reload();
  await check(paused, false);
});

test('TV reload restores just the remaining decision time and removes an expired clock', async ({ page }) => {
  await page.clock.install();
  await startTournamentFast(page);
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'TV-Fenster öffnen (T)' }).click();
  const tv = await popup;
  await expect(tv.getByTestId('display-root')).toBeVisible();
  const countdown = (p: Page) => p.getByRole('dialog', { name: 'Call the Clock' }).locator('.tabular-nums');
  await page.getByTitle('Uhr ansagen', { exact: true }).click();
  await expect(countdown(page)).toBeVisible();
  await expect(countdown(tv)).toBeVisible();
  await page.clock.fastForward(12_000);
  await expect.poll(async () => Number(await countdown(page).innerText())).toBeLessThanOrEqual(18);
  await tv.reload();
  await expect(countdown(tv)).toBeVisible();
  await expect.poll(async () => Math.abs(Number(await countdown(page).innerText()) -
    Number(await countdown(tv).innerText()))).toBeLessThanOrEqual(1);
  await page.clock.fastForward(19_000);
  await expect(countdown(page)).toHaveCount(0);
  await expect(countdown(tv)).toHaveCount(0);
  await tv.reload();
  await expect(tv.getByTestId('display-root')).toBeVisible();
  await expect(countdown(tv)).toHaveCount(0);
});

// The waiting screen can paint before the effect subscribes to the channel.
// Like the real host, send the initial state only after the TV requests it.
async function openStandaloneTV(page: Page, minRequests = 1) {
  await page.addInitScript(() => {
    const monitor = new BroadcastChannel('poker-timer-sync');
    monitor.onmessage = ({ data }) => {
      if (data.type === 'request-state') sessionStorage.setItem('requests', String(Number(sessionStorage.getItem('requests')) + 1));
    };
  });
  await page.goto('/#display');
  await expect(page.getByText('Warten auf Verbindung...')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Number(sessionStorage.getItem('requests')))).toBeGreaterThanOrEqual(minRequests);
}

test('TV requests the current state again when the first request was lost', async ({ page }) => {
  await openStandaloneTV(page, 2);
});

for (const width of [1280, 1920, 3840]) {
  test('TV fits large blinds, seating changes and breaks at ' + width, async ({ page, browserName }) => {
    const height = width * 9 / 16;
    await page.setViewportSize({ width, height });
    await openStandaloneTV(page);
    const screen = page.getByTestId('display-root');
    const blinds = screen.getByText('500.000.000 / 1.000.000.000', { exact: true });
    const timer = screen.getByTestId('tv-time');
    async function send(phase: 'seating' | 'highlights' | 'break' | 'players' | 'chips', layout = 'standard') {
      await page.evaluate(({ phase, layout }) => {
        const name = 'Maximilian Alexander von Beispielhausen'.repeat(3);
        const players = Array.from({ length: 24 }, (_, i) => ({
          id: String(i), name: (i + 1) + '. ' + name, status: 'active', rebuys: 0, addOn: false,
          placement: null, eliminatedBy: null, knockouts: 0,
        }));
        const channel = new BroadcastChannel('poker-timer-sync');
        const paused = phase === 'break';
        channel.postMessage({ contract: 'display-sync', version: 1, type: 'full-state', payload: {
          timerState: { remainingSeconds: paused ? 298 : 7, currentLevelIndex: paused ? 1 : 0,
            status: paused ? 'paused' : 'running', startedAt: null, remainingAtStart: null },
          levels: [
            { type: 'level', durationSeconds: 600, smallBlind: 500000000, bigBlind: 1000000000, ante: 1000000000 },
            { type: 'break', durationSeconds: 300, label: 'Chipwechsel ' + name },
            { type: 'level', durationSeconds: 600, smallBlind: 1000000000, bigBlind: 2000000000 },
          ],
          tournamentName: name, players, activePlayerCount: 24, totalPlayerCount: 24, buyIn: 10,
          averageStack: 5000000000, tournamentElapsed: 593, dealerIndex: 0, isBubble: true, isHandForHand: true,
          payout: { entries: [] }, rebuy: { enabled: false, rebuyCost: 0 }, addOn: {}, bounty: {},
          tables: ['Nord', 'West', 'Süd'].map((side, j) => ({ id: side, name: side + ' ' + name,
            status: 'active', dealerSeat: 1, maxSeats: 8, seats: Array.from({ length: 8 }, (_, i) => ({
              seatNumber: i + 1, playerId: String(8 * (paused && j < 2 ? 1 - j : j) + i),
            })),
          })),
          chipConfig: { enabled: true, colorUpEnabled: false, colorUpSchedule: [],
            denominations: [{ id: 'blue', label: 'ChipNord', color: '#0000ff', value: 500 }] },
          leagueName: name, displayLayout: layout, branding: { burnInShift: false },
          displayScreens: [{ id: phase === 'break' ? 'seating' : phase, enabled: true }],
          highlights: phase === 'highlights' ? ['wins', 'bestWins', 'mostKOs'].map(metric =>
            ({ metric, value: 17, others: 2, name })) : undefined,
        } });
        channel.close();
      }, { phase, layout });
    }
    async function capture(label: string) {
      if (process.env.TV_CAPTURE_DIR) await page.screenshot({
        path: process.env.TV_CAPTURE_DIR + '/' + browserName + '-' + width + '-' + label + '.png', animations: 'disabled',
      });
    }
    async function fits() {
      for (const element of [timer, blinds]) {
        const size = await element.evaluate(el => {
          const box = el.getBoundingClientRect();
          return { x: box.x, right: box.right, bottom: box.bottom, height: box.height,
            font: parseFloat(getComputedStyle(el).fontSize), overflow: el.scrollWidth - el.clientWidth };
        });
        expect.soft(size.x).toBeGreaterThanOrEqual(0);
        expect.soft(size.right).toBeLessThanOrEqual(width);
        expect.soft(size.bottom).toBeLessThanOrEqual(height);
        expect.soft(size.height).toBeLessThan(size.font * 1.2);
        expect.soft(size.overflow).toBeLessThanOrEqual(1);
      }
    }
    await send('seating');
    await expect(timer).toHaveText('00:07');
    await expect(screen.getByText(/^Nord /)).toBeVisible();
    await capture('seating');
    await expect(page.getByTestId('tv-page')).toHaveText('Seite 1 von 2');
    await expect(screen.getByText(/^16\. Maximilian/)).toBeInViewport({ ratio: 0.99 });
    await fits();
    await page.getByRole('button', { name: 'Nächste TV-Seite' }).click();
    await expect(screen.getByText(/^Süd /)).toBeVisible();
    await expect(screen.getByText(/^24\. Maximilian/)).toBeInViewport({ ratio: 0.99 });
    await send('players');
    await expect(screen.getByRole('listitem').first()).toContainText('1. Maximilian');
    await page.keyboard.press('ArrowRight');
    await expect(screen.getByRole('listitem').last()).toContainText('24. Maximilian');
    await send('highlights');
    await expect(page.getByTestId('season-highlights')).toBeVisible();
    await capture('highlights');
    await expect(page.getByTestId('season-highlights').locator('dd').last()).toBeInViewport({ ratio: 0.99 });
    await send('chips');
    await expect(screen.getByText('ChipNord', { exact: true })).toBeVisible();
    await send('break');
    await expect(timer).toHaveText('04:58');
    await expect(screen.getByText(/^Nord /).locator('../..')).toContainText('9. Maximilian');
    await capture('break');
    await expect.soft(screen).toContainText('Uhr pausiert');
    await expect(screen.getByText(/^Chipwechsel /, { exact: true })).toHaveCount(1);
    await expect.soft(screen).toContainText('1.000.000.000 / 2.000.000.000');
    for (const layout of ['compact', 'ultra-large', 'timer-only']) {
      await send('seating', layout);
      await expect(blinds).toBeVisible();
      if (layout !== 'timer-only') await expect(screen.getByText(/^16\. Maximilian/)).toBeInViewport({ ratio: 0.99 });
      await capture(layout);
      await fits();
    }

    // Rotate the same display. A visible clock alone does not guarantee that the last row fits.
    if (width === 1280) {
      await send('players');
      await expect(page.getByTestId('tv-page')).toHaveText('Seite 2 von 2');
      await page.keyboard.press('ArrowLeft');
      await expect(page.getByTestId('tv-page')).toHaveText('Seite 1 von 2');
      for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
        await page.setViewportSize(viewport);
        await send('players');
        const people = screen.getByRole('listitem');
        await expect(people).toHaveCount(6);
        await expect(people.last()).toContainText('6. Maximilian');
        await expect.soft(people.last()).toBeInViewport({ ratio: 0.99 });
        await expect(timer).toBeInViewport({ ratio: 0.99 });
        await expect(blinds).toBeInViewport({ ratio: 0.99 });
        await send('seating');
        await expect(page.getByTestId('tv-page')).toHaveText('Seite 1 von 3');
        await expect.soft(screen.getByText(/^8\. Maximilian/)).toBeInViewport({ ratio: 0.99 });
        await expect(page.getByRole('button', { name: 'Nächste TV-Seite' })).toBeInViewport({ ratio: 0.99 });
      }
    }
  });
}
