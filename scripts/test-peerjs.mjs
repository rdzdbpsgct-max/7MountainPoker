// Run after a standard build. Only server signalling is emulated. PeerJS, the
// application handshake and all data channels run in two Chromium processes.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { preview } from 'vite';

const port = 4188;
const origin = 'http://127.0.0.1:' + port;
const sockets = new Map();
const errors = [];
let nextId = 0;

async function localContext(browser) {
  const context = await browser.newContext({ locale: 'de-DE', serviceWorkers: 'block' });
  context.setDefaultTimeout(15_000);
  context.on('page', page => page.on('pageerror', err => errors.push(err.message)));
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    if (url.hostname === '0.peerjs.com' && url.pathname === '/peerjs/id') {
      return route.fulfill({ body: 'test-device-' + ++nextId, headers: { 'Access-Control-Allow-Origin': origin } });
    }
    return route.abort();
  });
  await context.routeWebSocket(/^wss?:/, socket => {
    const url = new URL(socket.url());
    const src = url.searchParams.get('id');
    if (!src || url.hostname !== '0.peerjs.com' || url.pathname !== '/peerjs') return socket.close();
    sockets.set(src, socket);
    socket.onClose(() => sockets.delete(src));
    socket.onMessage(raw => {
      const { type, dst, payload } = JSON.parse(raw);
      if (['OFFER', 'ANSWER', 'CANDIDATE'].includes(type)) {
        sockets.get(dst)?.send(JSON.stringify({ type, src, dst, payload }));
      }
    });
    socket.send(JSON.stringify({ type: 'OPEN' }));
  });
  await context.addInitScript(localOrigin => {
    if (location.origin !== localOrigin) return;
    // Limit discovery to local host candidates. No STUN or TURN service.
    window.testConnections = [];
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(config) {
        super({ ...config, iceServers: [] });
        window.testConnections.push(this);
      }
    };
    localStorage.setItem('poker-timer-wizard-completed', 'true');
    localStorage.setItem('poker-timer-tour-completed', 'true');
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(link) { window.testLink = link; },
    } });
  }, origin);
  return context;
}

async function activeChannels(page) {
  return page.evaluate(async () => {
    const connections = window.testConnections.filter(c => c.connectionState === 'connected');
    const stats = await Promise.all(connections.map(c => c.getStats()));
    return stats.filter(report => [...report.values()].some(entry =>
      entry.type === 'data-channel' && entry.state === 'open' && entry.bytesSent > 0 && entry.bytesReceived > 0,
    )).length;
  });
}

const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port, strictPort: true } });
let hostBrowser;
let mobileBrowser;
try {
  // Two headless processes need directly usable host candidates on systems
  // without multicast DNS. Candidates never leave the local Playwright router.
  const options = { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] };
  hostBrowser = await chromium.launch(options);
  mobileBrowser = await chromium.launch(options);
  const host = await localContext(hostBrowser);
  const mobile = await localContext(mobileBrowser);
  const page = await host.newPage();
  const guest = await mobile.newPage();
  const phone = await mobile.newPage();
  await page.goto(origin);
  await page.getByTestId('quick-start-toggle-turbo').click();
  await page.getByTestId('quick-start-go-turbo').click();
  await page.getByRole('button', { name: 'Teilen / Anzeigen' }).click();
  await page.getByTestId('pairing-start').click();
  await page.getByRole('button', { name: 'Zuschauerlink freigeben' }).click();
  await page.getByRole('button', { name: 'Zuschauerlink kopieren' }).click();
  await guest.goto(await page.evaluate(() => window.testLink));
  await guest.getByRole('button', { name: 'Live zusehen' }).click();
  await expect(guest.getByRole('timer')).toBeVisible({ timeout: 15_000 });
  await expect(guest.getByRole('button')).toHaveText('Trennen');

  await page.getByRole('button', { name: 'Link kopieren', exact: true }).last().click();
  await phone.goto(await page.evaluate(() => window.testLink));
  await expect(phone.locator('code')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('dialog').locator('code')).toHaveText(await phone.locator('code').innerText());
  const play = phone.getByRole('button', { name: 'Start', exact: true });
  await expect(play).toHaveCount(0);
  await page.getByRole('button', { name: 'Freigeben', exact: true }).click();
  await play.click();
  await expect(guest.getByText('Läuft')).toBeVisible();
  await expect.poll(() => activeChannels(page)).toBe(2);

  await page.getByRole('button', { name: /Zuschauerlink abschalten/ }).click();
  await expect(guest.getByRole('alert')).toContainText('Zuschauerlink', { timeout: 15_000 });
  await expect(guest.getByRole('timer')).toHaveCount(0);
  await phone.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByTestId('play-pause')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => activeChannels(page)).toBe(1);

  // A new game night uses independent, default-deny role grants.
  const night = await (await localContext(hostBrowser)).newPage();
  const tablet = await (await localContext(mobileBrowser)).newPage();
  await tablet.setViewportSize({ width: 390, height: 844 });
  const button = (p, name) => p.getByRole('button', { name, exact: true });
  await night.goto(origin);
  await night.getByTestId('night-open').click();
  await night.getByTestId('night-nav-plan').click();
  await night.getByLabel('Name des Abends').fill('Donnerstagsrunde');
  await button(night, 'Mehr Funktionen').click();
  await night.getByTestId('night-nav-portal').click();
  await button(night, 'Portal online öffnen').click();
  await button(night, 'Einladungslink kopieren').click();
  await tablet.goto(await night.evaluate(() => window.testLink));
  await expect(button(tablet, 'Mit Spielabend verbinden')).toBeVisible();
  await expect(tablet).toHaveURL(origin + '/');
  await expect.poll(() => activeChannels(night)).toBe(0);
  await button(tablet, 'Mit Spielabend verbinden').click();
  await expect(tablet.locator('code')).toBeVisible({ timeout: 15_000 });
  await expect(night.locator('code')).toHaveText(await tablet.locator('code').innerText());
  await expect(tablet.getByRole('timer')).toHaveCount(0);
  await button(night, 'Freigeben').click();
  await expect(tablet.getByRole('timer')).toBeVisible();
  await expect(tablet.getByText('Donnerstagsrunde')).toHaveCount(0);
  await night.getByLabel('Titel und Termin teilen').check();
  await expect(tablet.getByText('Donnerstagsrunde')).toBeVisible();
  await tablet.getByLabel('Spitzname').fill('Joker');
  await button(tablet, 'Zusage').click();
  await expect(tablet.getByRole('status')).toContainText('Wartet auf Bestätigung');
  await button(night, 'Übernehmen').click();
  await expect(tablet.getByRole('status')).toContainText('Übernommen');
  await night.getByTestId('night-nav-plan').click();
  const attendance = night.getByRole('combobox', { name: 'Rückmeldung für Joker' });
  await expect(attendance).toHaveValue('yes');
  await attendance.selectOption('here');
  await button(tablet, 'Zusage').click();
  await expect(tablet.getByRole('status')).toContainText('Wartet auf Bestätigung');
  await night.getByTestId('night-nav-portal').click();
  await button(night, 'Übernehmen').click();
  await expect(tablet.getByRole('status')).toContainText('Übernommen');
  await night.getByTestId('night-nav-plan').click();
  await expect(attendance).toHaveValue('here');
  await expect.poll(() => activeChannels(night)).toBe(1);
  await button(night, 'Mehr Funktionen').click();
  await night.getByTestId('night-nav-portal').click();
  await button(tablet, 'Nur Uhr').click();
  // Rotating the invitation blocks new joins but preserves individual grants.
  await button(night, 'Neuen Link erstellen').click();
  await tablet.evaluate(() => window.testConnections[0].close());
  await expect.poll(() => tablet.evaluate(() => window.testConnections.length), { timeout: 15_000 }).toBeGreaterThan(1);
  await expect(tablet.getByRole('timer')).toBeVisible({ timeout: 15_000 });
  await expect(button(tablet, 'Nur Uhr')).toHaveAttribute('aria-pressed', 'true');
  await expect(tablet.getByText('Joker')).toHaveCount(0);
  await button(tablet, 'Spielabend').click();
  await expect(tablet.getByRole('status')).toContainText('Übernommen');
  await button(night, 'Widerrufen').click();
  await expect(tablet.getByRole('timer')).toHaveCount(0, { timeout: 15_000 });
  await expect.poll(() => activeChannels(night)).toBe(0);

  const assistant = await (await localContext(mobileBrowser)).newPage();
  await button(night, 'Einladungslink kopieren').click();
  await assistant.goto(await night.evaluate(() => window.testLink));
  await button(assistant, 'Mit Spielabend verbinden').click();
  await expect(assistant.locator('code')).toBeVisible({ timeout: 15_000 });
  await expect(night.locator('code')).toHaveText(await assistant.locator('code').innerText());
  await night.getByRole('combobox', { name: /Rolle für/ }).selectOption('assistant');
  await button(night, 'Freigeben').click();
  await button(assistant, 'Start').click();
  await expect(button(night, 'Uhr pausieren')).toBeVisible();
  await expect(button(assistant, 'Zusage')).toHaveCount(0);
  await button(assistant, 'Pause').click();
  await expect(button(night, 'Uhr starten')).toBeVisible();
  // Two tables, one personal view and the assistant follow the same knockout round.
  await night.getByTestId('night-nav-plan').click();
  await night.getByLabel('Hausregeln').fill('PRIVATE_NOTE');
  await night.getByTestId('night-names').fill('Ass, Dame, Bube');
  await button(night, 'Als Zusagen eintragen').click();
  await night.getByTestId('night-nav-play').click();
  await night.getByTestId('night-format').selectOption('headsUp');
  await night.getByTestId('night-start').click();
  await expect(night.getByTestId('night-game')).toBeVisible();
  await button(night, 'Mehr Funktionen').click();
  await night.getByTestId('night-nav-display').click();
  await night.getByLabel('Hinweis auf dem TV').fill('TV_NOTICE');
  const opening = night.waitForEvent('popup');
  await button(night, 'TV-Fenster öffnen').click();
  const tv = await opening;
  await expect(tv.getByText('TV_NOTICE')).toBeVisible();
  await expect(tv.locator('body')).not.toContainText('PRIVATE_NOTE');
  await tv.getByLabel('Bildschirmprofil').selectOption('seatPlan');
  await expect(tv.getByText('2. Ass')).toBeVisible();
  await night.getByTestId('night-nav-portal').click();
  async function pair(role) {
    const device = await (await localContext(mobileBrowser)).newPage();
    await device.setViewportSize({ width: 390, height: 844 });
    await device.goto(await night.evaluate(() => window.testLink));
    await button(device, 'Mit Spielabend verbinden').click();
    await expect(device.locator('code')).toBeVisible({ timeout: 15_000 });
    const code = await device.locator('code').innerText();
    await night.getByRole('combobox', { name: 'Rolle für ' + code }).selectOption(role);
    await button(night, 'Freigeben').click();
    await expect(device.getByRole('timer')).toBeVisible();
    return device;
  }
  const firstTable = await pair('table:1');
  const secondTable = await pair('table:2');
  const member = await pair('member:Ass');
  await expect.poll(() => activeChannels(night)).toBe(4);
  await expect(member.getByText('Tisch 1 · Platz 2')).toBeVisible();
  await expect(member.locator('body')).not.toContainText('Joker');
  await expect(firstTable.locator('body')).not.toContainText('Joker');
  await expect(member.locator('body')).not.toContainText('TV_NOTICE');
  await expect(member.locator('body')).not.toContainText('PRIVATE_NOTE');
  await night.getByTestId('night-nav-play').click();
  await night.getByText(/Hand für Hand · Hand/).click();
  const release = button(night, 'Nächste Hand freigeben');
  const readyOne = firstTable.getByRole('button', { name: /Tisch 1 · Hand \d+ beendet/ });
  const readyTwo = secondTable.getByRole('button', { name: /Tisch 2 · Hand \d+ beendet/ });
  await expect(readyOne).toHaveText('Tisch 1 · Hand 1 beendet');
  await readyOne.click();
  await expect(firstTable.getByRole('button', { name: /Hand \d+ bestätigt/ })).toBeDisabled();
  await expect(release).toBeDisabled();
  await readyTwo.click();
  await release.click();
  await expect(release).toBeDisabled();
  await expect(readyTwo).toHaveText('Tisch 2 · Hand 2 beendet');
  await readyTwo.click();
  await expect(secondTable.getByRole('button', { name: /Hand \d+ bestätigt/ })).toBeDisabled();
  await button(night, 'Gewonnen · Joker').click();
  await expect(firstTable.getByText(/Die Handbestätigung/)).toBeVisible();
  await expect(member.getByText('Tisch 1 · Platz 2')).toHaveCount(0);
  await expect(tv.getByText('2. Ass')).toHaveCount(0);
  await tv.getByLabel('Bildschirmprofil').selectOption('');
  await expect(release).toBeDisabled();
  await readyTwo.click();
  await release.click();
  await button(night, 'Gewonnen · Dame').click();
  await expect(secondTable.getByText(/Die Handbestätigung/)).toBeVisible();
  await button(night, 'Gewonnen · Joker').click();
  await button(night, 'Ergebnis bestätigen und Runde beenden').click();
  await expect(night.getByText('Sieg des Abends')).toBeVisible();
  await expect(tv.getByRole('heading', { name: 'Siegerehrung' })).toBeVisible();
  await expect(member.getByText(/Platz 4 ·/)).toBeVisible();
  await expect(member.locator('body')).not.toContainText('Joker');
  await button(night, 'Mehr Funktionen').click();
  await night.getByTestId('night-nav-portal').click();
  const standings = night.getByLabel('Tageswertung mit Namen teilen');
  await standings.check();
  await button(member, 'Tageswertung').click();
  await expect(member.getByText('Joker')).toBeVisible();
  await standings.uncheck();
  await expect(member.getByRole('timer')).toBeVisible();
  await expect(member.locator('body')).not.toContainText('Ass');
  for (const device of [member, firstTable, secondTable]) {
    expect(await device.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
  await expect(member.locator('body')).not.toContainText('Joker');
  await button(night, 'Portal schließen und alle trennen').click();
  await expect(assistant.getByRole('timer')).toHaveCount(0, { timeout: 15_000 });
  await expect.poll(() => activeChannels(night)).toBe(0);
  await night.getByTestId('night-nav-display').click();
  await button(night, 'TV-Übertragung beenden').click();
  await expect(tv.getByText(/Warte auf die Turnierleitung/)).toBeVisible();
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ browser: hostBrowser.version(), processes: 2, dataChannels: 2, portalDevices: 4, portal: true, tables: 2, tv: true,
    signalling: 'local', iceServers: 0, passed: true }));
} finally {
  await Promise.all([mobileBrowser?.close(), hostBrowser?.close()]);
  await server.close();
}
