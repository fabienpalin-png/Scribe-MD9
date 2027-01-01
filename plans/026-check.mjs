// Self-check for plan 025 - settings panes, help TOC, logo links, admin, mini-site
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const norm = (s) => s.replace(/\r\n/g, '\n');
const read = (rel) => norm(fs.readFileSync(path.join(root, rel), 'utf8'));
const html = read('src/index.html');
const appJs = read('src/js/app.js');
const style = read('src/style.css');
const charte = read('src/charte.css');
let pass = 0, fail = 0;
function assert(name, fn) {
  try { fn(); console.log('  OK ' + name); pass++; }
  catch (e) { console.log('  FAIL ' + name + ': ' + e.message); fail++; }
}
assert('A1 index.html: setLineHeight setColWidth setSidecarImages', () => {
  for (const s of ['setLineHeight', 'setColWidth', 'setSidecarImages']) if (!html.includes(s)) throw new Error('missing ' + s);
});
assert('A2 index.html: sc-toc logo-link-label-1 logo-link-url-10', () => {
  for (const s of ['sc-toc', 'logo-link-label-1', 'logo-link-url-10']) if (!html.includes(s)) throw new Error('missing ' + s);
});
assert('A3 app.js: ui_leading ui_sidebar_width sidecarImages', () => {
  for (const s of ['ui_leading', 'ui_sidebar_width', 'sidecarImages']) if (!appJs.includes(s)) throw new Error('missing ' + s);
});
assert('A4 app.js: ui_header_ ui_logo_links --editor-leading admin.php', () => {
  for (const s of ['ui_header_', 'ui_logo_links', '--editor-leading', 'admin.php']) if (!appJs.includes(s)) throw new Error('missing ' + s);
});
assert('A5 app.js SETTINGS_TITLES Sauvegarde / Connexion et synchronisation', () => {
  if (!appJs.includes("fichiers: 'Sauvegarde'")) throw new Error('missing fichiers: \'Sauvegarde\'');
  if (!appJs.includes("synchronisation: 'Connexion et synchronisation'")) throw new Error('missing synchronisation title');
});
assert('A6 css: help-toc sc-toc', () => {
  if (!(style + charte).includes('help-toc')) throw new Error('missing help-toc');
  if (!(style + charte).includes('sc-toc')) throw new Error('missing sc-toc');
});
assert('A7 index.html: help-toc real-cloud-admin about-site', () => {
  for (const s of ['help-toc', 'real-cloud-admin', 'about-site']) if (!html.includes(s)) throw new Error('missing ' + s);
});
assert('A8 edges: #setAutosave row #scReset renderHelp() setChk setAutosave', () => {
  if (!html.includes('id="setAutosave"')) throw new Error('missing #setAutosave row');
  if (!html.includes('id="scReset"')) throw new Error('missing #scReset');
  if (!appJs.includes('renderHelp();')) throw new Error('missing renderHelp();');
  if (!appJs.includes("setChk('setAutosave'")) throw new Error('missing setChk setAutosave');
});
console.log('CHECK-026: ' + pass + '/' + (pass + fail));
process.exit(fail > 0 ? 1 : 0);
