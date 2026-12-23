import { readFileSync, writeFileSync } from 'node:fs';
import { helpSections, faqEntries, shortcutEntries } from '../src/domain/helpContent.ts';
import { shortcutKeyLabel } from '../src/domain/shortcutKeyLabel.ts';
import { WHATS_NEW } from '../src/domain/whatsNew.ts';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const { version } = JSON.parse(read('package.json'));
const check = process.argv.includes('--check');
const files = { de: 'docs/handbuch.de.md', en: 'docs/manual.en.md' };

function manual(language) {
  const de = language === 'de';
  const lines = [
    '# 7Mountain Poker ' + version + (de ? ' · Handbuch' : ' · User guide'), '',
    de ? '[English](manual.en.md) · [Projekt](../README.md)' : '[Deutsch](handbuch.de.md) · [Project](../README.md)', '',
    de ? 'Öffne „Hilfe & Anleitung“ über das Fragezeichen in der Kopfzeile oder über „Weitere Funktionen“ (⋯). Anleitung und FAQ haben jeweils eine eigene Suche.'
      : 'Open Help & Guide using the question mark in the header or the More menu (⋯). The guide and FAQ each have their own search field.', '',
    ...helpSections.map(section => '- [' + section.title[language] + '](#' + section.id + ')'),
    '- [FAQ](#faq)', de ? '- [Tastenkürzel](#keys)' : '- [Keyboard shortcuts](#keys)', '',
  ];
  for (const section of helpSections) {
    lines.push('<a id="' + section.id + '"></a>', '', '## ' + section.icon + ' ' + section.title[language], '', section.description[language], '');
    for (const item of section.items) lines.push('### ' + item.title[language], '', item.body[language], '');
  }
  lines.push('## FAQ', '');
  for (const entry of faqEntries) lines.push('### ' + entry.question[language], '', entry.answer[language], '');
  lines.push('<a id="keys"></a>', '', de ? '## Tastenkürzel' : '## Keyboard shortcuts', '',
    de ? '| Taste | Aktion |' : '| Key | Action |', '| --- | --- |');
  for (const entry of shortcutEntries) lines.push('| ' + shortcutKeyLabel(entry.key, language) + ' | ' + entry.label[language] + ' |');
  return lines.join('\n') + '\n';
}

for (const [language, file] of Object.entries(files)) {
  const content = manual(language);
  if (!check) writeFileSync(new URL('../' + file, import.meta.url), content);
  else if (read(file) !== content) throw new Error(file + ' is out of sync. Run npm run docs:generate');
}
if (check) {
  if (WHATS_NEW[0]?.version !== version) throw new Error('Missing release in whatsNew.ts');
  for (const [file, marker] of Object.entries({
    'README.md': 'Version-', 'CLAUDE.md': '**Version**: ', 'CHANGELOG.md': '## ', 'docs/architecture.md': '## Stand ',
  })) {
    if (!read(file).includes(marker + version)) throw new Error(file + ' is missing ' + version);
  }
}
console.log(version, helpSections.length, 'sections,', faqEntries.length, 'FAQ,', shortcutEntries.length, 'shortcuts per language');
