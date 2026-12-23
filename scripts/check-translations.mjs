import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { translations } from '../src/i18n/translations.ts';

const problems = [];
// Inspect both branches of a conditional without guessing computed translation keys.
function literalKeys(expression) {
  if (!expression) return [];
  if (ts.isAsExpression(expression) || ts.isParenthesizedExpression(expression)) return literalKeys(expression.expression);
  if (ts.isConditionalExpression(expression)) return [...literalKeys(expression.whenTrue), ...literalKeys(expression.whenFalse)];
  return ts.isStringLiteralLike(expression) ? [expression.text] : [];
}

function parameterNames(expression) {
  if (!expression || (ts.isIdentifier(expression) && expression.text === 'undefined')) return [];
  if (!ts.isObjectLiteralExpression(expression)) return null;
  const names = [];
  for (const prop of expression.properties) {
    if (!prop.name || ts.isComputedPropertyName(prop.name)) return null;
    names.push(prop.name.text);
  }
  return names;
}

const files = readdirSync('src', { recursive: true }).filter(file => /\.tsx?$/.test(file));
for (const file of files) {
  const tree = ts.createSourceFile(file, readFileSync('src/' + file, 'utf8'), ts.ScriptTarget.Latest, true);
  function visit(node) {
    const report = message => problems.push(file + ':' + (tree.getLineAndCharacterOfPosition(node.getStart()).line + 1) + ' ' + message);
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't') {
      const names = parameterNames(node.arguments[1]);
      for (const key of literalKeys(node.arguments[0])) {
        if (!Object.hasOwn(translations.de, key) || !Object.hasOwn(translations.en, key)) {
          report('Missing key ' + key);
        } else if (names) {
          const required = translations.de[key].matchAll(/\{([\w.]+)\}/g);
          for (const [, name] of required) {
            if (!names.includes(name)) report(key + ' requires {' + name + '}');
          }
        }
      }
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
console.log(files.length, 'source files checked,', Object.keys(translations.en).length, 'DE/EN keys');
