# Plan 020a - Relecture : outils, modele de commentaire, surlignages et composer

Status: DONE

## Goal
1. Ajouter les outils purs de relecture (normalisation commentaire, proposition, tri) et leur test.
2. Charger et sauvegarder les surlignages a revoir par document, normaliser les commentaires existants.
3. Ajouter les plages de texte, le composer de commentaire avec proposition de modification.

## Context
- Projet MD9/v1. `src/js/app.js` contient deja le dictionnaire (plan 019). L'import lexique-tools est actuellement colle a la ligne version : l'etape 3 separe proprement les imports.
- Plan 020b ajoutera le rendu des cartes, le menu commentaire en premier, les surlignages et les styles.
- Chaque etape = UN seul remplacement exact. Tests de base : `node tests/md9-lexique.test.mjs`, `node tests/md9-shell.test.mjs`, `npm test --silent`.

## Files allowed
- create: `src/js/review-tools.js`
- create: `tests/md9-review.test.mjs`
- modify: `src/js/app.js`

## Out of scope
- `src/style.css`, `src/index.html`, les autres tests.

## Steps

### [x] Step 1 - Outils purs de relecture (src/js/review-tools.js)

- File: `src/js/review-tools.js` (create)
- Change: Creer le fichier avec exactement ce contenu :

```js
// ScribeMD 9 - outils de relecture (logique pure, testable sous Node).
export function normalizeComment(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const quote = String(c.quote || '').trim();
  const proposal = String(c.proposal || '').trim();
  return Object.assign({}, c, {
    quote: quote,
    message: String(c.message || '').trim(),
    proposal: proposal && proposal !== quote ? proposal : '',
    resolved: Boolean(c.resolved),
    replies: Array.isArray(c.replies) ? c.replies : [],
    createdAt: Number(c.createdAt) || 0
  });
}

export function applyProposalToText(text, quote, proposal) {
  const src = String(text == null ? '' : text);
  const q = String(quote || '').trim();
  const p = String(proposal || '').trim();
  if (!q || !p || q === p) return { text: src, applied: false };
  const idx = src.indexOf(q);
  if (idx === -1) return { text: src, applied: false };
  return { text: src.slice(0, idx) + p + src.slice(idx + q.length), applied: true };
}

export function sortCommentsForReview(list) {
  return (Array.isArray(list) ? list.slice() : []).map(normalizeComment).sort(function (a, b) {
    if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
    return b.createdAt - a.createdAt;
  });
}
```

- VERIFY: `node --check src\js\review-tools.js; if (Select-String -Path .\src\js\review-tools.js -SimpleMatch -Quiet -Pattern 'function applyProposalToText') { 'tools=ok' }` -> expected: `tools=ok`

### [x] Step 2 - Auto-check relecture (tests/md9-review.test.mjs)

- File: `tests/md9-review.test.mjs` (create)
- Change: Creer le fichier avec exactement ce contenu :

```js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeComment, applyProposalToText, sortCommentsForReview } from '../src/js/review-tools.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

const legacy = normalizeComment({ id: 'c1', quote: ' loup ', message: ' ok ', createdAt: '42' });
check('commentaire ancien normalise', legacy.quote === 'loup' && legacy.message === 'ok' && Array.isArray(legacy.replies) && legacy.replies.length === 0 && legacy.proposal === '' && legacy.resolved === false && legacy.createdAt === 42);
check('proposition identique au passage ignoree', normalizeComment({ quote: 'loup', proposal: ' loup ' }).proposal === '' && normalizeComment({ quote: 'loup', proposal: 'renard' }).proposal === 'renard');
check('proposition appliquee', applyProposalToText('Le loup court', 'loup', 'renard').applied === true && applyProposalToText('Le loup court', 'loup', 'renard').text === 'Le renard court');
check('proposition absente ou vide', applyProposalToText('Le loup court', 'chat', 'renard').applied === false && applyProposalToText('', 'loup', 'renard').applied === false && applyProposalToText('loup', 'loup', 'loup').applied === false);
const sorted = sortCommentsForReview([{ id: 'a', resolved: true, createdAt: 10 }, { id: 'b', resolved: false, createdAt: 5 }, { id: 'c', resolved: false, createdAt: 20 }]);
check('non resolus en premier', sorted.map((c) => c.id).join(',') === 'c,b,a');
check('tri liste vide et limite', sortCommentsForReview([]).length === 0 && sortCommentsForReview(null).length === 0);
check('decomposition non NFD', normalizeComment({ quote: 'cÅ“ur', proposal: 'cÅ“ur' }).proposal === '' && normalizeComment({ quote: 'cÅ“ur', proposal: 'Ã¢me' }).proposal === 'Ã¢me');
const app = read('src/js/app.js');
const css = read('src/style.css');
const html = read('src/index.html');
check('proposition dans le modele et le rendu', app.includes("proposal: p && p !== q ? p : ''") && app.includes('Accepter la modification') && app.includes('function applyRealCommentProposal('));
check('commentaire en premier en relecture', app.includes("state.panel === 'relecture' && ['selection','word','wordPlain'].includes(kind)") && app.includes("it.action === 'comment'"));
check('surligner a revoir persistant', app.includes('doc_review_flags_') && app.includes('function addReviewFlagFromSelection(') && app.includes('function removeReviewFlag(') && app.includes("case 'review-flag':"));
check('surlignage et propositions css', css.includes('::highlight(md-comment)') && css.includes('::highlight(md-review-flag)') && css.includes('.review-proposal-label{') && app.includes('applyDocReviewHighlights();'));
check('mode relecture dans le menu', app.includes("label: 'Mode relecture'"));

if (failures > 0) {
  console.log('md9-review: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-review: OK (' + total + ' controles)');
```

- VERIFY: `if (Select-String -Path .\tests\md9-review.test.mjs -SimpleMatch -Quiet -Pattern 'non resolus en premier') { 'test-written' }` -> expected: `test-written`

### [x] Step 3 - Imports propres + import review-tools (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
import { APP_VERSION, APP_BUILD } from './version.js?v=9.0.0'; import { normalizeWord, cleanWordToken, wordAtTextOffset, findDictionaryEntry, dictionarySynonyms, nearbyDictionaryWords } from './lexique-tools.js?v=9.0.5';
```

par :

```js
import { APP_VERSION, APP_BUILD } from './version.js?v=9.0.0';
import { normalizeWord, cleanWordToken, wordAtTextOffset, findDictionaryEntry, dictionarySynonyms, nearbyDictionaryWords } from './lexique-tools.js?v=9.0.5';
import { normalizeComment, applyProposalToText, sortCommentsForReview } from './review-tools.js?v=9.0.5';
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "from './review-tools.js?v=9.0.5'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "from './lexique-tools.js?v=9.0.5';")) { 'imports=ok' }` -> expected: `imports=ok`

### [x] Step 4 - Etat des surlignages a revoir (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
let realReviewEntryCache = null;
```

par :

```js
let realReviewEntryCache = null;
let realReviewFlags = [];
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'let realReviewFlags = [];') { 'flagsstate=ok' }` -> expected: `flagsstate=ok`

### [x] Step 5 - Charger et sauvegarder commentaires normalises et surlignages (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
async function loadRealComments() {
  if (!state.docId) { realComments = []; return; }
  try {
    const raw = JSON.parse(await storage.getSetting('doc_comments_' + state.docId, '[]'));
    realComments = Array.isArray(raw) ? raw.filter(function (c) { return c && typeof c.message === 'string'; }) : [];
  } catch (e) { realComments = []; }
}
async function saveRealComments() {
  if (!state.docId) return;
  await storage.setSetting('doc_comments_' + state.docId, JSON.stringify(realComments));
}
```

par :

```js
async function loadRealComments() {
  if (!state.docId) { realComments = []; realReviewFlags = []; return; }
  try {
    const raw = JSON.parse(await storage.getSetting('doc_comments_' + state.docId, '[]'));
    realComments = Array.isArray(raw) ? raw.filter(function (c) { return c && typeof c.message === 'string'; }).map(normalizeComment) : [];
  } catch (e) { realComments = []; }
  realReviewFlags = [];
  try {
    const rawFlags = JSON.parse(await storage.getSetting('doc_review_flags_' + state.docId, '[]'));
    realReviewFlags = Array.isArray(rawFlags) ? rawFlags.filter(function (f) { return f && f.quote; }) : [];
  } catch (e) { realReviewFlags = []; }
}
async function saveRealComments() {
  if (!state.docId) return;
  await storage.setSetting('doc_comments_' + state.docId, JSON.stringify(realComments));
}
async function saveRealReviewFlags() {
  if (!state.docId) return;
  await storage.setSetting('doc_review_flags_' + state.docId, JSON.stringify(realReviewFlags));
}
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "doc_review_flags_'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function saveRealReviewFlags()')) { 'loadreview=ok' }` -> expected: `loadreview=ok`

### [x] Step 6 - Plages de texte dans l'editeur (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
async function addRealComment(quote, message, author, source) {
```

par :

```js
function docTextNodes(root) {
  const nodes = []; let full = '';
  if (!root) return { nodes: nodes, full: full };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.nodeValue || !n.nodeValue.length) continue;
    const pe = n.parentElement;
    if (pe && pe.closest && pe.closest('.doc-figure,.doc-attachment')) continue;
    nodes.push({ node: n, start: full.length });
    full += n.nodeValue;
  }
  return { nodes: nodes, full: full };
}
function rangeFromOffsets(nodes, start, end) {
  const locate = function (offset) {
    for (let i = 0; i < nodes.length; i++) {
      const info = nodes[i]; const len = info.node.nodeValue.length;
      if (offset >= info.start && offset <= info.start + len) return { node: info.node, offset: offset - info.start };
    }
    return null;
  };
  const a = locate(start), b = locate(end);
  if (!a || !b) return null;
  try { const r = document.createRange(); r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset); return r; } catch (e) { return null; }
}
function rangesForTerm(root, term, wholeWord) {
  const out = []; const needle = String(term || '');
  if (!root || !needle) return out;
  const data = docTextNodes(root); if (!data.full) return out;
  const rx = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let pattern;
  try { pattern = wholeWord ? new RegExp('(?<![\\p{L}\\p{N}])' + rx + '(?![\\p{L}\\p{N}])', 'giu') : new RegExp(rx, 'gi'); }
  catch (e) { pattern = new RegExp(rx, 'gi'); }
  let m;
  while ((m = pattern.exec(data.full))) {
    const r = rangeFromOffsets(data.nodes, m.index, m.index + m[0].length);
    if (r) out.push(r);
    if (m.index === pattern.lastIndex) pattern.lastIndex += 1;
  }
  return out;
}
function findQuoteRange(root, quote) {
  const q = String(quote || '').trim();
  if (!root || !q) return null;
  const data = docTextNodes(root); if (!data.full) return null;
  let idx = data.full.indexOf(q); let len = q.length;
  if (idx === -1) {
    const parts = q.split(/\s+/).map(function (p) { return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    const m = new RegExp(parts.join('\\s+')).exec(data.full);
    if (!m) return null;
    idx = m.index; len = m[0].length;
  }
  return rangeFromOffsets(data.nodes, idx, idx + len);
}
async function addRealComment(quote, message, author, source) {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function rangesForTerm(root, term, wholeWord)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function findQuoteRange(root, quote)')) { 'ranges=ok' }` -> expected: `ranges=ok`

### [x] Step 7 - Commentaire avec proposition (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
async function addRealComment(quote, message, author, source) {
  if (!state.docId) return;
  const c = { id: newId('c'), quote: String(quote || '').slice(0, 300), message: String(message || '').trim(), author: author || 'Auteur du document', resolved: false, createdAt: Date.now(), replies: [], source: source || 'local' };
  if (!c.message) return;
  realComments.push(c);
  await saveRealComments();
  renderPanelContent();
  if (state.panel !== 'relecture') openPanel('relecture');
  showToast('Commentaire ajoutÃ©');
}
```

par :

```js
async function addRealComment(quote, message, author, source, proposal) {
  if (!state.docId) return;
  const q = String(quote || '').slice(0, 300);
  const p = String(proposal || '').trim().slice(0, 2000);
  const c = { id: newId('c'), quote: q, message: String(message || '').trim(), proposal: p && p !== q ? p : '', author: author || 'Auteur du document', resolved: false, createdAt: Date.now(), replies: [], source: source || 'local' };
  if (!c.message) return;
  realComments.push(c);
  await saveRealComments();
  renderPanelContent();
  if (state.panel !== 'relecture') openPanel('relecture');
  showToast(c.proposal ? 'Proposition de modification ajoutÃ©e' : 'Commentaire ajoutÃ©');
}
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "proposal: p && p !== q ? p : ''") { 'addcomment=ok' }` -> expected: `addcomment=ok`

### [x] Step 8 - Composer Commenter / Suggerer avec proposition (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
async function promptRealComment() {
  let quote = '';
  try { const sel = window.getSelection(); if (sel && !sel.isCollapsed) quote = String(sel.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ }
  if (!quote && state.savedRange) { try { quote = String(state.savedRange.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ } }
  if (!quote) { showToast('SÃ©lectionnez dâ€™abord un passage'); openPanel('relecture'); return; }
  const message = await realPrompt('Commenter la sÃ©lection', 'Â« ' + quote + ' Â»', '', 'Commenter');
  if (message === null) return;
  await addRealComment(quote, message);
}
```

par :

```js
function promptRealComment(mode) {
  let quote = '';
  try { const sel = window.getSelection(); if (sel && !sel.isCollapsed) quote = String(sel.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ }
  if (!quote && state.savedRange) { try { quote = String(state.savedRange.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ } }
  if (!quote) { showToast('SÃ©lectionnez dâ€™abord un passage'); openPanel('relecture'); return; }
  closeAllTransient();
  const suggest = mode === 'suggest';
  const layer = document.createElement('div');
  layer.className = 'overlay warm-overlay real-modal-overlay';
  layer.innerHTML = '<div class="real-modal-card" role="dialog" aria-modal="true"><h2>' + (suggest ? 'SuggÃ©rer une modification' : 'Commenter la sÃ©lection') + '</h2>' +
    '<p class="real-modal-msg">Â« ' + esc(quote) + ' Â»</p>' +
    '<textarea class="real-modal-input" id="real-comment-msg" rows="3" placeholder="Votre commentaireâ€¦" aria-label="Commentaire"></textarea>' +
    '<p class="real-modal-msg" style="margin-top:10px">Proposition de modification (facultatif)</p>' +
    '<textarea class="real-modal-input" id="real-comment-proposal" rows="3" aria-label="Proposition de modification">' + esc(suggest ? '' : quote) + '</textarea>' +
    '<div class="real-modal-actions"><button type="button" class="btn-ghost" data-real-cancel>Annuler</button><button type="button" class="btn-primary" data-real-ok>' + (suggest ? 'Proposer' : 'Commenter') + '</button></div></div>';
  document.body.appendChild(layer);
  const msgEl = layer.querySelector('#real-comment-msg');
  const propEl = layer.querySelector('#real-comment-proposal');
  const finish = function (ok) {
    if (!ok) { layer.remove(); return; }
    let message = msgEl.value.trim();
    const proposal = propEl.value.trim();
    if (!message && (!proposal || proposal === quote)) { msgEl.focus(); return; }
    if (!message) message = 'Modification proposÃ©e';
    layer.remove();
    addRealComment(quote, message, undefined, 'local', proposal !== quote ? proposal : '');
  };
  layer.querySelector('[data-real-cancel]').addEventListener('click', function () { finish(false); });
  layer.querySelector('[data-real-ok]').addEventListener('click', function () { finish(true); });
  layer.addEventListener('mousedown', function (e) { if (e.target === layer) finish(false); });
  setTimeout(function () { if (suggest) propEl.focus(); else msgEl.focus(); }, 20);
}
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function promptRealComment(mode)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'Proposition de modification (facultatif)')) { 'composer=ok' }` -> expected: `composer=ok`

### [x] Step 9 - Non-regression intermediaire

- File: (aucun fichier modifie)
- Change: Verifier la syntaxe et les suites existantes.
- VERIFY: `node --check src\js\app.js; if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function promptRealComment(mode)') { 'syntax=ok' }` -> expected: `syntax=ok`
- VERIFY: `node tests/md9-lexique.test.mjs` -> expected: `md9-lexique: OK (12 controles)`
- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] review-tools.js et son test existent ; commentaires normalises avec proposition ; surlignages persistes ; composer modal avec proposition.
- [ ] `node --check src\js\app.js` OK et suites existantes vertes.

## Blockers
(vide - l'executeur remplit cette section)
