import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('src/index.html');
const css = read('src/style.css');
const app = read('src/js/app.js');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('bouton nouveau dossier', html.includes('id="newFolderBtn"') && app.includes('newFolderBtn.addEventListener'));
check('bouton actions dossier', app.includes('data-folder-more=') && css.includes('.folder-more{') && css.includes('.folder-line{'));
check('appui long tactile', app.includes('opts.anyTouch') && app.includes('{ anyTouch: true }'));
check('feuille vide tactile', app.includes("sheetForContext('empty')"));
check('glisser souris seulement', app.includes("if (e.pointerType === 'touch' || e.pointerType === 'pen') return;"));
check('renommage persiste', app.includes('renameDoc(id, newName)') && app.includes('renameFolder(id, newName)') && app.includes('async function renameDoc(docId, newTitle)') && app.includes('async function renameFolder(folderId, newTitle)'));
check('css tactile', css.includes('-webkit-touch-callout:none') && css.includes('touch-action:manipulation') && css.includes('(pointer: coarse)'));

if (failures > 0) {
  console.log('md9-touch: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-touch: OK (' + total + ' controles)');
