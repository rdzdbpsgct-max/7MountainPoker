import { act, renderHook } from '@testing-library/react';
import { LanguageProvider, t, useTranslation } from '../src/i18n';
import { LANGUAGE_KEY, setCurrentLanguage, storedLanguage } from '../src/i18n/translations';
import { shortcutKeyLabel } from '../src/domain/shortcutKeyLabel';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.removeItem(LANGUAGE_KEY);
  setCurrentLanguage('de');
});

it('keeps entered names literal in both context and standalone translations', () => {
  localStorage.setItem(LANGUAGE_KEY, 'en');
  const { result } = renderHook(useTranslation, { wrapper: LanguageProvider });
  for (const language of ['en', 'de'] as const) {
    expect(result.current.language).toBe(language);
    expect(document.documentElement.lang).toBe(language);
    const params = { name: '{amount} $&', amount: '3.50' };
    const text = result.current.t('desk.clearEntry', params);
    expect(text).toContain(params.name);
    expect(text).toContain(params.amount);
    expect(text).toBe(t('desk.clearEntry', params));
    expect(t('desk.clearEntry', { amount: 0 })).toContain('{name}');
    if (language === 'en') act(() => result.current.setLanguage('de'));
  }
  expect(storedLanguage()).toBe('de');
});

it('keeps the selected language usable even if browser storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Access denied'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Access denied'); });
  const { result } = renderHook(useTranslation, { wrapper: LanguageProvider });
  expect(result.current.language).toBe('de');
  act(() => result.current.setLanguage('en'));
  expect(t('help.title')).toBe('Help & Guide');
  expect(document.documentElement.lang).toBe('en');
});

it('labels keyboard shortcuts for both desktop platforms and languages', () => {
  expect(shortcutKeyLabel('Space', 'de')).toBe('Leertaste');
  expect(shortcutKeyLabel('Space', 'en')).toBe('Space');
  expect(shortcutKeyLabel('⌘Z', 'de')).toBe('Strg+Z / ⌘Z');
  expect(shortcutKeyLabel('⌘⇧Z', 'en')).toBe('Ctrl+Shift+Z / ⌘⇧Z');
  expect(shortcutKeyLabel('N', 'en')).toBe('N');
});
