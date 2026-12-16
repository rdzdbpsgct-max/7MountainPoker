import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { translations } from '../src/i18n/translations.ts';

const problems = [];
const files = readdirSync('src', { recursive: true }).filter(file => /\.tsx?$/.test(file));
for (const file of files) {
  const tree = ts.createSourceFile(file, readFileSync('src/' + file, 'utf8'), ts.ScriptTarget.Latest, true);
  function visit(node) {
    const report = message => problems.push(file + ':' + (tree.getLineAndCharacterOfPosition(node.getStart()).line + 1) + ' ' + message);
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't') {
      let key = node.arguments[0];
      while (key && ts.isAsExpression(key)) key = key.expression;
      if (key && ts.isStringLiteralLike(key) && !Object.hasOwn(translations.en, key.text)) report('Missing key ' + key.text);
    }
    const attribute = ts.isJsxAttribute(node) && ['aria-label', 'title', 'alt', 'placeholder'].includes(node.name.getText());
    const text = ts.isJsxText(node) ? node.text : attribute && node.initializer && ts.isStringLiteral(node.initializer) ? node.initializer.text : '';
    if (/[äöüß]|\b(Spieler|Turnier|Startgeld|Speichern|Schließen|Weiter|Abbrechen|Zahlung|Tisch|Einstellungen|Anleitung|Anmeldung|Laden|Hilfe|Kasse|Platz|Summe)\b/i.test(text)) {
      report('Localize visible text ' + text.trim());
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
}
if (problems.length) throw new Error(problems.join('\n'));
console.log(files.length, 'source files checked,', Object.keys(translations.en).length, 'English keys');
