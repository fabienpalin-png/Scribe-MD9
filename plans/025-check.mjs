// Self-check for plan 024 - menu principal 2 colonnes
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const norm = (s) => s.replace(/\r\n/g, '\n');
const read = (rel) => norm(fs.readFileSync(path.join(root, rel), 'utf8'));
const appJs = read('src/js/app.js');
const css = read('src/style.css');
const charte = read('src/charte.css');
const html = read('src/index.html');

let pass = 0, fail = 0;
function assert(name, fn) {
  try { fn(); console.log('  OK ' + name); pass++; }
  catch (e) { console.log('  FAIL ' + name + ': ' + e.message); fail++; }
}

assert('labels A', () => {
  for (const s of ['Analyse & Rechercher et remplacer', 'Dictionnaire & Correction orthographique', 'Exporter .md ou .docx', 'Commentaires à côté du .md', 'Images à côté du .md']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('labels B', () => {
  for (const s of ['Largeur de colonne par défaut', 'Mode machine à écrire', 'Lien de relecture', 'Lien logo (10 emplacements)', 'Connexion et synchronisation', 'Mini-site']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('actions A', () => {
  for (const s of ['panel-dictionnaire', 'toggle-sidecar-images', 'toggle-typewriter', 'toggle-autosave']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('actions B', () => {
  for (const s of ['conn-recevoir', 'link-mini-site', 'pref-theme']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('logo menu', () => {
  for (const s of ['logoLinks', 'ui_logo_links', 'logoMenu']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('css columns', () => {
  const all = css + charte;
  if (!all.includes('menu-col')) throw new Error('missing menu-col');
  if (!all.includes('logo-menu')) throw new Error('missing logo-menu');
});
assert('html logoMenu + version', () => {
  if (!html.includes('id="logoMenu"')) throw new Error('missing #logoMenu');
  if (!html.includes('style.css?v=9.0.7')) throw new Error('missing style.css bump');
  if (!html.includes('app.js?v=9.0.7')) throw new Error('missing app.js bump');
});
assert('edge cases', () => {
  if (!appJs.includes('state.trash.length')) throw new Error('missing trash counter');
  if (!/data-size="small"[^{}]*\.main-menu[^{}]*\{[^{}]*grid-template-columns:\s*1fr/.test(css)) throw new Error('missing small 1-column rule');
});
console.log('CHECK-025: ' + pass + '/' + (pass + fail));
process.exit(fail > 0 ? 1 : 0);
