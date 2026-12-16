// Run against a fresh standard build with npm run test:memory.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 4174, strictPort: true } });
let browser;
try {
  browser = await chromium.launch();
  const context = await browser.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  context.on('page', child => child.on('pageerror', err => errors.push(err.message)));
  page.on('pageerror', err => errors.push(err.message));
  const session = await context.newCDPSession(page);
  await page.addInitScript(() => {
    localStorage.setItem('poker-timer-wizard-completed', 'true');
    localStorage.setItem('poker-timer-tour-completed', 'true');
    localStorage.setItem('poker-timer-history', JSON.stringify([{
      id: 'demo', date: '2026-01-01', name: 'Demo', currency: 'EUR', buyIn: 5, prizePool: 10, playerCount: 2,
      players: ['A', 'B'].map((name, i) => ({ name, place: i + 1, rebuys: 0, knockouts: 0,
        bountyEarned: 0, addOn: false, netBalance: i ? -5 : 5, payout: i ? 0 : 10 })),
    }]));
    // Track native resources without retaining the windows or callbacks.
    const active = new Set();
    let channels = 0;
    const start = window.setInterval.bind(window);
    const stop = window.clearInterval.bind(window);
    window.setInterval = (...args) => {
      const id = start(...args);
      active.add(id);
      return id;
    };
    window.clearInterval = id => { active.delete(id); stop(id); };
    window.BroadcastChannel = class extends BroadcastChannel {
      closed = false;
      constructor(name) { super(name); channels++; }
      close() {
        if (!this.closed) channels--;
        this.closed = true;
        super.close();
      }
    };
    window.resources = () => ({ intervals: active.size, channels });
  });
  const id = key => page.getByTestId(key);
  await page.goto('http://127.0.0.1:4174/', { waitUntil: 'networkidle' });
  const results = [];
  async function measure(view, cycle) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await session.send('HeapProfiler.collectGarbage');
    const { usedSize } = await session.send('Runtime.getHeapUsage');
    const resources = await page.evaluate(() => window.resources());
    const row = { view, cycle, heapKiB: Math.round(usedSize / 1024), ...resources, windows: context.pages().length };
    results.push(row);
    console.log(JSON.stringify(row));
    assert.equal(row.windows, 1);
    const baseline = results.find(item => item.view === view);
    assert.equal(row.intervals, baseline.intervals);
    assert.equal(row.channels, baseline.channels);
  }
  async function repeat(view, action) {
    await action(); // Load the lazy module before collecting the baseline.
    await measure(view, 0);
    for (let i = 1; i <= 20; i++) {
      await action();
      if (i % 5 === 0) await measure(view, i);
    }
  }
  await repeat('stats', async () => {
    await id('header-more').click();
    await id('header-menu-stats').click();
    await id('stats-trends').click();
    await id('stats-chart').waitFor();
    await page.keyboard.press('Escape');
    await id('stats-chart').waitFor({ state: 'detached' });
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await id('quick-start-toggle-turbo').click();
  await id('quick-start-go-turbo').click();
  await page.getByRole('button', { name: 'Teilen / Anzeigen' }).click();
  await repeat('tv', async () => {
    const [tv] = await Promise.all([page.waitForEvent('popup'),
      page.getByRole('button', { name: 'Zweites Fenster öffnen' }).click()]);
    await tv.getByRole('region').first().waitFor();
    await Promise.all([tv.waitForEvent('close'), page.getByRole('button', { name: 'Zweites Fenster schließen' }).click()]);
    await page.getByRole('button', { name: 'Zweites Fenster öffnen' }).waitFor();
  });
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
