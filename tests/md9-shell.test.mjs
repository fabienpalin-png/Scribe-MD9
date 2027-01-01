import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('src/index.html');
const css = read('src/style.css');
const app = read('src/js/app.js');

let failures = 0;
const check = (name, ok) => { if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('coquille maquette', html.includes('id="stage"') && html.includes('id="app"') && html.includes('id="topbar"') === false && html.includes('class="topbar"'));
check('feuille maquette unique', /style\.css\?v=9\.0\.\d+/.test(html) && !html.includes('app.css') && !html.includes('md9.css'));
check('jetons maquette', css.includes('--bg:#fcfcfb') && css.includes('--ink:#1e1e1c') && css.includes('--page-width:680px'));
check('editeur maquette', html.includes('id="docTitle"') && html.includes('id="docBody"') && html.includes('class="doc-title"'));
check('panneaux maquette', html.includes('id="sidebar"') && html.includes('id="rightPanel"') && html.includes('id="statusLeft"') && html.includes('id="statusWords"'));
check('menu et overlays maquette', html.includes('id="menuPopover"') && html.includes('id="paletteLayer"') && html.includes('id="settingsLayer"') && html.includes('id="libraryLayer"') && html.includes('id="linkLayer"') && html.includes('id="helpLayer"'));
check('repli colonne gauche maquette', css.includes('sidebar-hidden') && app.includes('function toggleSidebar()') && app.includes('function autoHideSidebarForPanel()') && app.includes('Ctrl 1') === false || app.includes('zone-liste'));
check('ajouts par clic droit', app.includes("case 'empty':") && app.includes("action: 'new-doc'") && app.includes("action: 'new-folder'") && app.includes("action: 'import'"));
check('aucun bouton d ajout de contenu', css.includes('.lib-drop { display: none !important; }') && css.includes('lib-new-folder'));
check('pont stockage reel', app.includes("import { storage, newId } from './storage.js?v=9.0.0';") && app.includes('function initRealApp(') && app.includes('function flushRealSave('));
check('pont relecture publique', app.includes('function openRealReviewLinkDialog(') && app.includes('function syncRealReviewComments(') && app.includes("action: 'review-link'"));
check('ancien lien de partage supprime', !app.includes('share.php') && !app.includes('Lien de partage de document'));
check('helpers deplacements', app.includes('function moveSubmenu(') && app.includes('function exportSubmenu(') && app.includes('function ctxItems('));

if (failures > 0) {
  console.log('md9-shell: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-shell: OK');
