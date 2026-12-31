import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('src/index.html');
const app = read('src/js/app.js');
const css = read('src/style.css');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('hamburger retire', !html.includes('id="sidebarToggle"') && app.includes('if (sidebarToggle) sidebarToggle.addEventListener') && app.includes('if (sidebarToggle) sidebarToggle.title'));
check('menu parametre et affichage', app.includes("label: 'Param\u00e8tre'") && !app.includes("label: 'Compte'") && app.includes("label: 'Affichage'") && app.includes("action: 'theme-light'") && app.includes("action: 'theme-dark'"));
check('retractation automatique optionnelle', app.includes('autoRetract: true,') && app.includes('if (state.autoRetract === false)') && app.includes("action: 'toggle-auto-retract'") && app.includes('ui_auto_retract'));
check('colonnes identiques', app.includes('const PANEL_DEFAULT_WIDTH = 304;') && app.includes('const PANEL_MIN_WIDTH = 240;') && app.includes('const PANEL_CLOSE_WIDTH = 200;') && app.includes('const PANEL_MAX_WIDTH = 460;') && app.includes('Math.floor(base * 0.4)'));
check('colonne droite repliee a gauche', app.includes('(r.right - e.clientX) <= 12') && app.includes('if (!hadPanel) autoHideSidebarForPanel();'));
check('css colonne droite', css.includes('var(--panel-width,304px)') && css.includes('transition:opacity .18s ease,transform .18s ease') && css.includes('font-size:13px;white-space:nowrap') && css.includes('.panel-tabs{display:flex;align-items:center;gap:2px;flex:1;min-width:0;overflow-x:auto'));

if (failures > 0) {
  console.log('md9-ui: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-ui: OK (' + total + ' controles)');
