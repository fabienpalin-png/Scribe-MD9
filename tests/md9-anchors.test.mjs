import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMarkdown, headingAnchors, uniqueAnchor } from '../src/js/markdown.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const app = read('src/js/app.js');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('ancres de titres generees', app.includes('function ensureHeadingAnchors(root)') && app.includes("h.id = 'ancre-' + slugName") && app.includes('h.dataset.anchor = slugName'));
check('ancres posees au rendu', app.includes('ensureHeadingAnchors(docBody);'));
check('aller au titre place le curseur', app.includes('function gotoHeading(name, anchor)') && app.includes('range.collapse(false)') && app.includes('docBody.focus({ preventScroll: true })') && app.includes("el.scrollIntoView({ block: 'start', behavior: 'smooth' })"));
check('lien interne ancre', app.includes("href.indexOf('#ancre-') === 0") && app.includes('gotoHeadingByAnchor(href.slice(7))'));

const dupBlocks = parseMarkdown('# Titre\n\n## Titre\n\n## Titre-2\n\n### Titre');
const dupAnchors = headingAnchors(dupBlocks).map((item) => item.anchor);
check('ancres titres identiques uniques', JSON.stringify(dupAnchors) === JSON.stringify(['titre', 'titre-2', 'titre-2-2', 'titre-3']));
const used = {};
check('uniqueAnchor gere les suffixes', uniqueAnchor('titre', used) === 'titre' && uniqueAnchor('titre', used) === 'titre-2' && uniqueAnchor('titre-2', used) === 'titre-2-2');
check('sommaire avec ancres', app.includes('function tocEntry(t)') && app.includes('data-anchor="${esc(e.anchor)}"') && app.includes('function tocFromHtml(html)') && app.includes('ensureHeadingAnchors(div);'));
check('sommaire transmet ancre', app.includes("gotoHeading(tocBtn.dataset.heading, tocBtn.dataset.anchor || '')") && app.includes("(h.dataset.anchor || '') === anchor") && app.includes("gotoHeading(payload.heading || '', payload.anchor || '')"));
check('selecteur ancres uniques', app.includes('value="${esc(a.anchor)}"') && app.includes('counts[text] = (counts[text] || 0) + 1'));
check('lien ancre conserve suffixe', app.includes("href = '#ancre-' + a;") && !app.includes("href = '#ancre-' + slugify(a)"));
check('ancres rafraichies edition', (app.match(/ensureHeadingAnchors\(docBody\);/g) || []).length >= 4);

if (failures > 0) {
  console.log('md9-anchors: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-anchors: OK (' + total + ' controles)');
