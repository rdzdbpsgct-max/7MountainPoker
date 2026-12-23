import { expect, test } from '@playwright/test';
import { faqEntries, helpSections, shortcutEntries } from '../src/domain/helpContent';
import { shortcutKeyLabel } from '../src/domain/shortcutKeyLabel';
import { goToSetup, startTournamentFast } from './helpers';

for (const language of ['de', 'en'] as const) {
  const de = language === 'de';
  test('all guide steps, FAQs and shortcuts in ' + language, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(lang => localStorage.setItem('poker-timer-language', lang), language);
    await goToSetup(page);
    const more = page.getByTestId('header-more');
    await more.click();
    await page.getByTestId('header-menu-help').click();
    const dialog = page.getByRole('dialog', { name: de ? 'Hilfe & Anleitung' : 'Help & Guide' });
    const search = dialog.getByRole('searchbox', { name: de ? 'Anleitung durchsuchen' : 'Search the guide' });
    const entries = dialog.locator('button[aria-expanded]');
    await search.fill('  ' + helpSections[0]!.title[language].toUpperCase() + '  ');
    await expect(entries.first()).toContainText(helpSections[0]!.title[language]);
    await search.fill('zzzz123');
    await expect(dialog.getByRole('status')).toContainText('zzzz123');
    await search.clear();
    await expect(entries).toHaveCount(helpSections.length);
    for (const [index, section] of helpSections.entries()) {
      const button = entries.nth(index);
      await expect(button).toContainText(section.title[language]);
      await expect(button).toContainText(section.description[language]);
      await button.click();
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await expect(dialog.getByRole('heading', { level: 3 })).toHaveText(section.items.map(i => i.title[language]));
      await expect(dialog.locator('p')).toHaveText(section.items.map(i => i.body[language]));
    }
    await dialog.getByRole('button', { name: 'FAQ', exact: true }).click();
    await expect(dialog.getByRole('searchbox')).toHaveAccessibleName(de ? 'Häufige Fragen durchsuchen' : 'Search frequently asked questions');
    await expect(entries).toHaveCount(faqEntries.length);
    for (const [index, faq] of faqEntries.entries()) {
      const button = entries.nth(index);
      await expect(button).toContainText(faq.question[language]);
      await button.click();
      await expect(dialog.locator('p')).toHaveText(faq.answer[language]);
    }
    const keys = dialog.getByRole('button', { name: de ? 'Tastenkürzel' : 'Shortcuts', exact: true });
    await keys.click();
    await expect(keys).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.locator('kbd')).toHaveText(shortcutEntries.map(entry => shortcutKeyLabel(entry.key, language)));
    await expect(dialog.locator('td:last-child')).toHaveText(shortcutEntries.map(entry => entry.label[language]));
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 568, height: 320 });
    await dialog.getByRole('button', { name: de ? 'Schließen' : 'Close' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(more).toBeFocused();
  });
}

for (const language of ['de', 'en'] as const) {
  const de = language === 'de';
  test('TV instructions match the platform in ' + language, async ({ page }) => {
    await page.addInitScript(lang => localStorage.setItem('poker-timer-language', lang), language);
    await page.setViewportSize({ width: 320, height: 568 });
    await startTournamentFast(page);
    const dialog = page.getByRole('dialog');
    for (const [platform, userAgent, titles] of [
      ['iPhone', 'iPhone', ['AirPlay', 'HDMI']],
      ['Linux', 'Android', ['Google Cast', 'HDMI']],
      ['MacIntel', 'Macintosh', ['AirPlay', 'Google Cast', 'HDMI']],
      ['Win32', 'Windows', ['Google Cast', 'HDMI']],
    ] as const) {
      await page.evaluate(([platform, userAgent]) => {
        Object.defineProperty(navigator, 'platform', { value: platform, configurable: true });
        Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true });
      }, [platform, userAgent]);
      await page.getByRole('button', { name: de ? 'Teilen / Anzeigen' : 'Share / Display' }).click();
      const guides = dialog.locator('details');
      await expect(guides.locator('summary')).toContainText([...titles]);
      await expect(guides).toHaveCount(titles.length);
      await expect(dialog).toContainText(de ? 'Kopplungscodes' : 'pairing codes');
      for (const [i, title] of titles.entries()) {
        const guide = guides.nth(i);
        if (i > 0) await guide.locator('summary').click();
        const steps = guide.locator('li');
        await expect(steps).toHaveCount(3);
        await expect(steps.last()).toBeVisible();
        if (title === 'HDMI') {
          await expect(guide).toContainText(platform === 'iPhone' || userAgent === 'Android' ? /[Aa]dapter/ : /[Dd]esktop/);
        } else {
          await expect(steps.first()).toContainText(de ? 'WLAN' : 'Wi-Fi');
        }
      }
      expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
    }
  });
}
