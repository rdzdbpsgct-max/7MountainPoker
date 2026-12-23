import { expect, test, type Locator } from '@playwright/test';
import { translations } from '../src/i18n/translations';
import { goToSetup, startTournamentFast } from './helpers';

async function pressAndCheck(button: Locator) {
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
}

async function checkWidth(container: Locator) {
  expect(await container.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
}

for (const language of ['de', 'en'] as const) {
  const t = translations[language];
  test.describe(`Settings in ${language}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(lang => localStorage.setItem('poker-timer-language', lang), language);
    });

    test('setup restores theme, output, alerts and independent audio mappings on a phone', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await goToSetup(page);
      const preferences = page.getByTestId('header-more');
      const theme = page.getByRole('button', { name: t['theme.light'], exact: true });
      const tone = page.getByRole('button', { name: t['settings.sound'], exact: true });
      await preferences.click();
      for (const key of ['theme.system', 'theme.dark', 'theme.light', 'settings.sound', 'settings.voice', 'settings.sound'] as const) {
        await pressAndCheck(page.getByRole('button', { name: t[key], exact: true }));
      }
      await page.keyboard.press('Escape');
      const setup = page.locator('#setup-audio');
      const openAudio = async () => {
        await page.getByTestId('setup-tab-3').click();
        await setup.getByRole('button', { name: t['settings.sectionAudio'] }).click();
      };
      await openAudio();
      const sound = setup.getByRole('switch', { name: 'Sound', exact: true });
      const volume = setup.getByRole('slider');
      const countdown = setup.getByRole('switch', { name: t['settings.countdown'] });
      await sound.click();
      await expect(volume).toHaveCount(0);
      await sound.click();
      await volume.press('Home');
      await setup.getByTestId('sound-test').click();
      await expect(setup.getByRole('status')).toContainText(t['settings.soundUnavailable']);
      await volume.press('ArrowRight');
      await countdown.click();
      const alerts = setup.getByRole('button', { name: t['alerts.title'] });
      await alerts.click();
      await setup.getByRole('button', { name: t['alerts.add'] }).click();
      const trigger = setup.getByRole('combobox', { name: t['settings.alertTrigger'] });
      const text = setup.getByRole('textbox', { name: t['alerts.text'] });
      await text.fill('Blinds {bigBlind}');
      await expect(setup.getByText('{players}', { exact: false })).toBeVisible();
      for (const option of ['break_start', 'player_count', 'level_start', 'time_remaining']) {
        await trigger.selectOption(option);
        await checkWidth(setup);
      }
      await setup.getByRole('combobox', { name: t['alerts.sound'] }).selectOption('chime');
      const custom = setup.getByRole('button', { name: t['customAudio.title'] });
      await custom.click();
      const dialog = page.getByRole('dialog', { name: t['customAudio.title'] });
      const upload = dialog.locator('input[type=file]');
      await upload.setInputFiles({ name: 'invalid.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not audio') });
      await expect(dialog.getByRole('alert')).toHaveText(t['customAudio.errorUnsupported']);
      await upload.setInputFiles(['public/audio/de/fixed/10-remaining.mp3', 'public/audio/de/fixed/4-remaining.mp3']);
      await expect(dialog.getByRole('group')).toHaveCount(31);
      await expect(dialog).not.toContainText('customAudio.announce.');
      const row = dialog.getByRole('group', { name: 'Shuffle Up and Deal' });
      const lang = row.getByRole('combobox', { name: t['customAudio.language'] });
      const file = row.getByRole('combobox', { name: t['customAudio.file'] });
      await lang.selectOption('de');
      await file.selectOption({ label: '10-remaining.mp3' });
      await expect(file.locator('option:checked')).toHaveText('10-remaining.mp3');
      await lang.selectOption('en');
      await expect(file).toHaveValue('');
      await file.selectOption({ label: '4-remaining.mp3' });
      await expect(file.locator('option:checked')).toHaveText('4-remaining.mp3');
      await lang.selectOption('all');
      await file.selectOption({ label: '4-remaining.mp3' });
      await expect(file.locator('option:checked')).toHaveText('4-remaining.mp3');
      await row.getByRole('button', { name: t['settings.clearMapping'] }).click();
      await expect(file).toHaveValue('');
      await checkWidth(row);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await page.reload();
      await preferences.click();
      await expect(theme).toHaveAttribute('aria-pressed', 'true');
      await expect(tone).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Escape');
      await openAudio();
      await expect(volume).toHaveValue('5');
      await expect(countdown).not.toBeChecked();
      await alerts.click();
      await expect(trigger).toHaveValue('time_remaining');
      await expect(text).toHaveValue('Blinds {bigBlind}');
      await custom.click();
      for (const [locale, name] of [['de', '10-remaining.mp3'], ['en', '4-remaining.mp3'], ['all', t['customAudio.noFile']]] as const) {
        await lang.selectOption(locale);
        await expect(file.locator('option:checked')).toHaveText(name);
      }
      await lang.selectOption('en');
      await file.selectOption('');
      await lang.selectOption('de');
      await expect(file.locator('option:checked')).toHaveText('10-remaining.mp3');
    });

    test('game restores audio, timer, appearance, TV, branding and shortcut preferences', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await startTournamentFast(page);
      const settings = page.getByRole('dialog', { name: t['settings.modalTitle'] });
      const open = page.getByTitle(t['settings.modalTitle'], { exact: true });
      await open.click();
      const volume = settings.getByRole('slider');
      await volume.press('ArrowLeft');
      const toggle = (name: string) => settings.getByRole('switch', { name, exact: true });
      const categories = ['settings.audioVoice', 'settings.audioEffects', 'settings.audioCountdown', 'settings.audioAlerts',
        'settings.autoAdvance', 'settings.largeDisplay', 'settings.keyboardShortcutsEnabled'] as const;
      for (const key of categories) {
        await toggle(t[key]).click();
        await expect(toggle(t[key])).not.toBeChecked();
      }
      const clock = settings.getByRole('spinbutton', { name: t['settings.callTheClock'] });
      await clock.fill('310');
      await clock.press('Enter');
      await expect(clock).toHaveValue('300');
      const button = (name: string) => settings.getByRole('button', { name, exact: true });
      for (const key of ['accent.emerald', 'accent.red', 'accent.amber', 'accent.purple', 'accent.cyan', 'accent.blue',
        'bgNone', 'bgFeltGreen', 'bgFeltBlue', 'bgFeltRed', 'bgCasino', 'bgDarkWood', 'bgAbstract', 'bgMidnight', 'bgSunset'] as const) {
        await pressAndCheck(button(t[`settings.${key}`]));
      }
      const tv = button(t['settings.sectionTVDisplay']);
      await tv.click();
      const layout = (name: string) => settings.getByRole('button').filter({ has: page.getByText(name, { exact: true }) });
      for (const key of ['standard', 'timerOnly', 'ultraLarge', 'compact'] as const) {
        await pressAndCheck(layout(t[`display.layout.${key}`]));
      }
      for (const screen of ['stats', 'payout', 'schedule', 'chips', 'seating', 'league'] as const) {
        await toggle(t[`display.screen.${screen}`]).click();
      }
      await expect(toggle(t['display.screen.players'])).toBeDisabled();
      await expect(settings.getByText(t['settings.lastScreen'])).toBeVisible();
      await toggle(t['display.screen.highlights']).click();
      await toggle(t['display.screen.players']).click();
      await toggle(t['display.screen.stats']).click();
      const interval = settings.getByRole('spinbutton', { name: t['display.rotationInterval'] });
      await interval.fill('2');
      await interval.press('Enter');
      await expect(interval).toHaveValue('5');
      const club = settings.getByTestId('branding-club');
      const sponsor = settings.getByTestId('branding-sponsor');
      const burnIn = settings.getByTestId('branding-burnin');
      await club.fill('Seven');
      await sponsor.fill('Friday');
      await burnIn.uncheck();
      await expect(settings.locator('kbd')).toHaveCount(9);
      await expect(settings.locator('kbd').first()).toHaveText(language === 'de' ? 'Leertaste' : 'Space');
      await page.keyboard.press('Escape');
      await expect(settings).toHaveCount(0);
      await page.getByTitle(t['controls.callTheClock'], { exact: true }).click();
      const decision = page.getByRole('dialog', { name: t['callTheClock.title'] });
      await expect(decision).toBeVisible();
      await expect(decision.locator('kbd')).toHaveCount(0);
      await page.keyboard.press('c');
      await expect(decision).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(decision).toHaveCount(0);
      await page.reload();
      await page.getByTestId('header-resume').click();
      await page.setViewportSize({ width: 320, height: 680 });
      await open.click();
      await expect(volume).toHaveValue('95');
      await expect(clock).toHaveValue('300');
      for (const key of categories) await expect(toggle(t[key])).not.toBeChecked();
      await expect(button(t['settings.accent.blue'])).toHaveAttribute('aria-pressed', 'true');
      await expect(button(t['settings.bgSunset'])).toHaveAttribute('aria-pressed', 'true');
      await tv.click();
      await expect(layout(t['display.layout.compact'])).toHaveAttribute('aria-pressed', 'true');
      await expect(interval).toHaveValue('5');
      await expect(toggle(t['display.screen.players'])).not.toBeChecked();
      await expect(toggle(t['display.screen.highlights'])).toBeChecked();
      await expect(club).toHaveValue('Seven');
      await expect(sponsor).toHaveValue('Friday');
      await expect(burnIn).not.toBeChecked();
      await checkWidth(settings.locator('.dialog-card'));
      await button(t['settings.installApp']).click();
      await expect(settings).toHaveCount(0);
      await expect(page.getByRole('dialog')).toHaveCount(1);
    });
  });
}
