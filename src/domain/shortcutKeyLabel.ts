import type { Language } from '../i18n/translations';

export function shortcutKeyLabel(key: string, language: Language): string {
  const de = language === 'de';
  switch (key) {
    case 'Space': return de ? 'Leertaste' : 'Space';
    case '⌘Z': return de ? 'Strg+Z / ⌘Z' : 'Ctrl+Z / ⌘Z';
    case '⌘⇧Z': return de ? 'Strg+Umschalt+Z / ⌘⇧Z' : 'Ctrl+Shift+Z / ⌘⇧Z';
    default: return key;
  }
}
