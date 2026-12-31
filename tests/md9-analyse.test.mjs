import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const app = read('src/js/app.js');
const css = read('src/style.css');
const html = read('src/index.html');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('import statistiques', app.includes("import { computeStatistics } from './stats.js?v=9.0.5';") && app.includes("highlightTerm: '',"));
check('surbrillance mots et phrases', app.includes('function highlightInDocument(term, wholeWord, kind)') && app.includes("CSS.highlights.set('md-repeat'") && app.includes("highlightInDocument(row.dataset.repeat, true, 'word')") && app.includes("highlightInDocument(row.dataset.phrase, false, 'phrase')"));
check('liste des phrases rendue', html.includes('id="phraseList"') && html.includes('id="analyseHighlight"') && app.includes("const phraseListEl = document.getElementById('phraseList');") && app.includes('data-phrase="') && app.includes('phrases: stats.longestSentences.slice(0, 5)'));
check('styles et nettoyage', css.includes('::highlight(md-repeat)') && css.includes('.phrase-row{') && app.includes('function clearAnalyseHighlight()') && app.includes('clearAnalyseHighlight();'));

if (failures > 0) {
  console.log('md9-analyse: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-analyse: OK (' + total + ' controles)');
