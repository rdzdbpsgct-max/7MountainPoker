// Run after a standard build. Use --real for the separate three-hour wall-clock run.
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const real = process.argv.includes('--real');
const port = real ? 4186 : 4185;
const server = await preview({ configFile: false, preview: { host: '127.0.0.1', port, strictPort: true } });
let browser;
try {
  browser = await chromium.launch();
  const context = await browser.newContext({ locale: 'de-DE' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  if (!real) await page.clock.install({ time: new Date() });
  await page.addInitScript(() => {
    localStorage.setItem('poker-timer-wizard-completed', 'true');
    localStorage.setItem('poker-timer-tour-completed', 'true');
  });
  await page.goto('http://127.0.0.1:' + port + '/', { waitUntil: 'networkidle' });
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated');
  const id = key => page.getByTestId(key);
  await id('quick-start-toggle-deepstack').click();
  await id('quick-start-go-deepstack').click();
  const clock = page.locator('.game-digits');
  assert.equal(await clock.innerText(), '20:00');
  const toggle = id('play-pause');
  await context.setOffline(true);
  let navigations = 0;
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++; });
  const t0 = performance.now();
  const start = await page.evaluate(() => Date.now());
  await toggle.click();
  const mode = real ? 'real' : 'accelerated';
  console.log(JSON.stringify({ mode, start: new Date(start), browser: browser.version(),
    version: await page.evaluate(() => localStorage.getItem('poker-timer-last-version')) }));

  // Independent reference schedule: four 20-minute levels, ten-minute break, repeat.
  const samples = [];
  for (let minute = 0; minute <= 180; minute += 5) {
    const target = minute * 60_000 + 3000;
    if (real) {
      await sleep(Math.max(0, target - (performance.now() - t0)));
    } else {
      await page.clock.fastForward(minute === 0 ? 3000 : 300_000);
      await page.clock.runFor(300);
    }
    const label = await id('level-label').textContent();
    const [minutes, seconds] = (await clock.innerText()).split(':').map(Number);
    const elapsed = (real ? performance.now() - t0 : await page.evaluate(() => Date.now()) - start) / 1000;
    const cycle = Math.floor(elapsed / 5400);
    const within = elapsed % 5400;
    const onBreak = within >= 4800;
    const level = cycle * 4 + Math.floor(within / 1200) + 1;
    const expected = Math.floor(onBreak ? 5400 - within : 1200 - within % 1200);
    const actual = minutes * 60 + seconds;
    const row = { minute, elapsed, label, actual, expected, difference: actual - expected };
    console.log(JSON.stringify(row));
    samples.push(row);
    if (Math.abs(actual - expected) > 1 || !Number.isFinite(actual)
      || !(onBreak ? /Pause/i.test(label) : label.match(/\d+/)?.[0] === String(level))
      || await toggle.getAttribute('aria-pressed') !== 'true') errors.push(row);
  }
  assert.equal(navigations, 0);
  assert.ok(samples.at(-1).elapsed >= 10800);
  await toggle.click();
  await sleep(900);
  const paused = await clock.innerText();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Turnier fortsetzen', exact: true }).click();
  assert.equal(await clock.innerText(), paused);
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  assert.match(await id('level-label').textContent(), /\b9\b/);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ mode, samples: samples.length, end: new Date(), paused,
    maxDifference: Math.max(...samples.map(s => Math.abs(s.difference))), passed: true }));
} finally {
  await browser?.close();
  await server.close();
}
