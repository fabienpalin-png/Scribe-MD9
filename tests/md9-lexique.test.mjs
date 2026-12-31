import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeWord, cleanWordToken, wordAtTextOffset, findDictionaryEntry, dictionarySynonyms, nearbyDictionaryWords } from '../src/js/lexique-tools.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('normalize accents et casse', normalizeWord('  Garçon, ') === 'garcon' && normalizeWord('ÉCOLE') === 'ecole');
check('normalize ligatures non NFD', normalizeWord('CŒUR') === 'coeur' && normalizeWord('œuvre') === 'oeuvre' && normalizeWord('straße') === 'strasse');
check('clean token ponctuation', cleanWordToken('« loup! »') === 'loup' && cleanWordToken('...') === '');
const lex = { 'maison': { d: 'Bâtiment', e: 'mansionem', f: ['maisonnette'], p: ['raison'] }, 'cœur': { d: 'Organe', e: '', f: [], p: [] } };
const found = findDictionaryEntry(lex, 'Maison');
check('definition trouvee', !!found && found.key === 'maison' && found.entry.d === 'Bâtiment');
check('definition accent et absente', findDictionaryEntry(lex, 'COEUR').key === 'cœur' && findDictionaryEntry(lex, 'coeur').key === 'cœur' && findDictionaryEntry(lex, 'absent') === null && findDictionaryEntry(null, 'maison') === null);
const syn = { maison: 'baraque|cabane|taudis', 'cœur': 'centre|âme' };
check('synonymes limites', JSON.stringify(dictionarySynonyms(syn, 'Maison', 2)) === JSON.stringify(['baraque', 'cabane']) && dictionarySynonyms(syn, '').length === 0 && dictionarySynonyms(null, 'maison').length === 0);
const nearby = nearbyDictionaryWords({ 'chat': {}, 'château': {}, 'achat': {}, 'chien': {} }, 'chat', 5);
check('mots proches', nearby.includes('château') && nearby.includes('achat') && nearby.includes('chien') === false && nearbyDictionaryWords({}, 'chat').length === 0);
check('mot au curseur', JSON.stringify(wordAtTextOffset('Le loup dort', 4)) === JSON.stringify({ word: 'loup', start: 3, end: 7 }) && wordAtTextOffset('Le loup', 7).word === 'loup' && wordAtTextOffset('', 0) === null && wordAtTextOffset('...', 1) === null);
const html = read('src/index.html');
const app = read('src/js/app.js');
const css = read('src/style.css');
check('onglet dictionnaire remplace plan', html.includes('data-tab="dictionnaire"') && !html.includes('data-tab="plan"') && html.includes('id="dictQuery"') && html.includes('id="dictContent"'));
check('chargement et rendu dictionnaire', app.includes('function ensureLexique()') && app.includes('function ensureSynonyms()') && app.includes('function renderDictionaryEntry(') && app.includes('function openDictionaryWord('));
check('double-clic et synonymes clic droit', app.includes("docBody.addEventListener('dblclick'") && app.includes('openDictionaryWord(wi.word)') && app.includes("case 'wordPlain':") && app.includes("action: 'replace-word'") && app.includes('function replaceCurrentWord('));
check('styles dictionnaire', css.includes('.dict-word{') && css.includes('.dict-chip{') && css.includes('.dict-search-field{'));

if (failures > 0) {
  console.log('md9-lexique: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-lexique: OK (' + total + ' controles)');
