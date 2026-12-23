import { expect, test } from '@playwright/test';
import { startTournamentFast } from './helpers';

test('a guest opts into the public clock, sees live updates and loses access when sharing stops', async ({ browser, baseURL }) => {
  const host = await browser.newContext({ baseURL, serviceWorkers: 'block' });
  const mobile = await browser.newContext({ baseURL, serviceWorkers: 'block', viewport: { width: 320, height: 568 } });
  try {
    const page = await host.newPage();
    const guest = await mobile.newPage();
    let joins = 0;
    for (const [from, to] of [[page, guest], [guest, page]] as const) {
      await from.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== new URL(baseURL!).origin) return route.abort();
        if (url.pathname.includes('/vendor-peerjs-') || url.pathname.endsWith('/peerjs.js')) return route.fulfill({ path: 'e2e/peer-transport.js' });
        return route.continue();
      });
      await from.routeWebSocket(/^wss?:/, socket => socket.close());
      await from.exposeFunction('relay', (event: string, data: string) => {
        if (event === 'connect') joins++;
        return to.evaluate(([name, detail]) => {
          window.dispatchEvent(new CustomEvent('peer:' + name, { detail }));
        }, [event, data]);
      });
    }
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        async writeText(link: string) { sessionStorage.setItem('test-watch', link); },
      } });
    });

    await startTournamentFast(page);
    const open = page.getByRole('button', { name: 'Teilen / Anzeigen' });
    await open.click();
    await page.getByTestId('pairing-start').click();
    const copy = page.getByRole('button', { name: 'Zuschauerlink kopieren' });
    await expect(copy).toHaveCount(0);
    await page.getByRole('button', { name: 'Zuschauerlink freigeben' }).click();
    await page.locator('summary', { hasText: 'QR-Code für Zuschauer' }).click();
    await expect(page.locator('details[open]', { hasText: 'QR-Code für Zuschauer' }).locator('svg')).toBeVisible();
    await copy.click();
    const invite = await page.evaluate(() => sessionStorage.getItem('test-watch'));
    expect(invite).toContain('#watch=');
    await guest.goto(invite!);
    await expect(guest.getByText(/PeerJS/)).toBeVisible();
    expect(new URL(guest.url()).hash).toBe('');
    expect(joins).toBe(0);
    await guest.getByRole('button', { name: 'Live zusehen' }).click();
    await expect(guest.getByRole('timer')).toHaveText(/^\d+:\d{2}$/);
    await expect(guest.getByText('Spieler 8 / 8')).toBeVisible();
    await expect(guest.getByRole('button')).toHaveText('Trennen');
    await expect(guest.locator('body')).not.toContainText(/Spieler 1|€|Preispool/);
    await expect(page.getByText(/1 von 8 Geräten verbunden/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Freigeben', exact: true })).toHaveCount(0);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await guest.setViewportSize({ width: 568, height: 320 });
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await page.keyboard.press('Escape');
    await page.getByTestId('play-pause').click();
    await expect(guest.getByText('Läuft')).toBeVisible();
    await open.click();
    await page.getByRole('button', { name: /Zuschauerlink abschalten/ }).click();
    await expect(copy).toHaveCount(0);
    await expect(guest.getByRole('alert')).toContainText('Zuschauerlink');
    await expect(guest.getByRole('timer')).toHaveCount(0);
    await expect(page.getByTestId('pairing-stop')).toBeVisible();
  } finally {
    await mobile.close();
    await host.close();
  }
});
