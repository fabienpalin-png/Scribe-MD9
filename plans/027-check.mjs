// Self-check for plan 027 - menu principal en une seule colonne
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const norm = (s) => s.replace(/\r\n/g, '\n');
const read = (rel) => norm(fs.readFileSync(path.join(root, rel), 'utf8'));
const appJs = read('src/js/app.js');
const css = read('src/style.css');
const html = read('src/index.html');
let pass = 0, fail = 0;
function assert(name, fn) {
  try { fn(); console.log('  OK ' + name); pass++; }
  catch (e) { console.log('  FAIL ' + name + ': ' + e.message); fail++; }
}
assert('A1 app.js: menu aplati', () => {
  if (!appJs.includes('return left.concat(right);')) throw new Error('missing flat return');
  if (appJs.includes('menu-col-left')) throw new Error('two-column markup still present');
  if (appJs.includes('menu-col-right')) throw new Error('two-column markup still present');
});
assert('A2 app.js: largeur menu 380', () => {
  if (!appJs.includes('menu.offsetWidth || 380')) throw new Error('missing 380 default width');
});
assert('A3 css: .main-menu une colonne', () => {
  const m = css.match(/\.main-menu\{[^}]*\}/);
  if (!m) throw new Error('missing .main-menu rule');
  if (m[0].includes('grid-template-columns:1fr 1fr')) throw new Error('main menu still 2 columns');
  if (!m[0].includes('display:block') || !m[0].includes('width:min(380px,84vw)')) throw new Error('main menu rule wrong');
});
assert('A4 css: fallback petit format intact', () => {
  if (!/data-size="small"[^{}]*\.main-menu[^{}]*\{[^{}]*grid-template-columns:\s*1fr/.test(css)) throw new Error('missing small 1-column rule');
});
assert('A5 html: bump cache 9.0.9', () => {
  if (!html.includes('style.css?v=9.0.9')) throw new Error('missing style.css bump');
  if (!html.includes('app.js?v=9.0.9')) throw new Error('missing app.js bump');
});
assert('A6 labels du menu conserves', () => {
  for (const s of ['Nouveau document', 'Exporter .md ou .docx', 'Analyse & Rechercher et remplacer', 'Mode machine à écrire', 'Connexion et synchronisation']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
console.log('CHECK-027: ' + pass + '/' + (pass + fail));
process.exit(fail > 0 ? 1 : 0);
