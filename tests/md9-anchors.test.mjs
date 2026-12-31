import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const app = read('src/js/app.js');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('ancres de titres generees', app.includes('function ensureHeadingAnchors(root)') && app.includes("h.id = 'ancre-' + slugName") && app.includes('h.dataset.anchor = slugName'));
check('ancres posees au rendu', app.includes('ensureHeadingAnchors(docBody);'));
check('aller au titre place le curseur', app.includes('function gotoHeading(name)') && app.includes('range.collapse(false)') && app.includes('docBody.focus({ preventScroll: true })') && app.includes("el.scrollIntoView({ block: 'start', behavior: 'smooth' })"));
check('lien interne ancre', app.includes("href.indexOf('#ancre-') === 0") && app.includes('gotoHeadingByAnchor(href.slice(7))'));

if (failures > 0) {
  console.log('md9-anchors: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-anchors: OK (' + total + ' controles)');
