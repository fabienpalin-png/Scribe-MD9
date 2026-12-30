import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const app = read('src/js/app.js');
const css = read('src/style.css');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('renommage double-clic', app.includes("sidebarList.addEventListener('dblclick', (e) => {") && app.includes("input.className = 'rename-input'") && app.includes("ev.key === 'Enter'") && app.includes("ev.key === 'Escape'") );
check('renommage inline css', css.includes('.rename-input{'));
check('glisser appui long 500 ms', app.includes('sidePressTimer = setTimeout(() => {') && app.includes('}, 500);'));
check('glisser etat fantome', app.includes("row.classList.add('drag-ghost')") && css.includes('.doc-row.drag-ghost{'));
check('cible de depot', app.includes("folder.classList.add('drop-target')") && css.includes('.folder-row.drop-target{'));
check('historique clic droit', app.includes("{ label: 'Historique', action: 'open-history-doc', payload: { docId } }"));
check('survol 12 px', app.includes('(e.clientX - r.left) <= 12') && !app.includes('(e.clientX - r.left) <= 42'));
check('transition 180 ms', css.includes('transition:opacity .18s ease,transform .18s ease'));

if (failures > 0) {
  console.log('md9-sidebar: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-sidebar: OK (' + total + ' controles)');
