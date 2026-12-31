# Plan 020 - Relecture : propositions de modification, commentaire en premier, surlignage a revoir

Status: DONE

## Goal
1. Reprendre les propositions de modification dans les commentaires (champ Proposition, affichage, bouton Accepter la modification qui remplace le passage dans le document).
2. En mode relecture, le clic droit affiche « Commenter » en premier ; le menu contextuel propose Commenter, Suggérer une modification et Surligner à revoir.
3. « Surligner à revoir » ajoute un surlignage persistant listé dans Relecture et retire le surlignage ; les commentaires non resolus sont surlignes dans le texte.

## Context
- Projet MD9/v1, ScribeMD 9. Interface : `src/js/app.js` (IIFE navigateur), `src/style.css`, `src/index.html`.
- Plan 019 a ajoute `src/js/lexique-tools.js`, le dictionnaire et le menu `wordPlain` ; ne pas les casser.
- Tests existants : `node tests/md9-shell.test.mjs`, `node tests/md9-sidebar.test.mjs`, `node tests/md9-touch.test.mjs`, `node tests/md9-anchors.test.mjs`, `node tests/md9-ui.test.mjs`, `node tests/md9-lexique.test.mjs`, `npm test --silent`.

## Files allowed
- create: `src/js/review-tools.js`
- create: `tests/md9-review.test.mjs`
- modify: `src/js/app.js`
- modify: `src/style.css`
- modify: `src/index.html`

## Out of scope
- Les autres modules, les données, serveur, Tauri, version.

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
check('decomposition non NFD', normalizeComment({ quote: 'cœur', proposal: 'cœur' }).proposal === '' && normalizeComment({ quote: 'cœur', proposal: 'âme' }).proposal === 'âme');
const app = read('src/js/app.js');
const css = read('src/style.css');
const html = read('src/index.html');
check('proposition dans le modele et le rendu', app.includes("proposal: p && p !== q ? p : ''") && app.includes('Accepter la modification') && app.includes('function applyRealCommentProposal('));
check('commentaire en premier en relecture', app.includes("const reviewOn = state.panel === 'relecture';") && app.includes("if (reviewOn) return reviewItems.concat("));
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

### [x] Step 3 - Import, normalisation, chargement et sauvegarde des commentaires et surlignages (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
import { normalizeWord, cleanWordToken, wordAtTextOffset, findDictionaryEntry, dictionarySynonyms, nearbyDictionaryWords } from './lexique-tools.js?v=9.0.5';
```

par :

```js
import { normalizeWord, cleanWordToken, wordAtTextOffset, findDictionaryEntry, dictionarySynonyms, nearbyDictionaryWords } from './lexique-tools.js?v=9.0.5';
import { normalizeComment, applyProposalToText, sortCommentsForReview } from './review-tools.js?v=9.0.5';
```

Puis remplacer exactement :

```js
let realReviewEntryCache = null;
```

par :

```js
let realReviewEntryCache = null;
let realReviewFlags = [];
```

Puis remplacer exactement :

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

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "from './review-tools.js?v=9.0.5'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "doc_review_flags_'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function saveRealReviewFlags()')) { 'loadreview=ok' }` -> expected: `loadreview=ok`

### [x] Step 4 - Plages de texte, surlignage et application d'une proposition (app.js)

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

### [x] Step 5 - Commentaire avec proposition et composer modal (app.js)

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
  showToast('Commentaire ajouté');
}
async function promptRealComment() {
  let quote = '';
  try { const sel = window.getSelection(); if (sel && !sel.isCollapsed) quote = String(sel.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ }
  if (!quote && state.savedRange) { try { quote = String(state.savedRange.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ } }
  if (!quote) { showToast('Sélectionnez d’abord un passage'); openPanel('relecture'); return; }
  const message = await realPrompt('Commenter la sélection', '« ' + quote + ' »', '', 'Commenter');
  if (message === null) return;
  await addRealComment(quote, message);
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
  showToast(c.proposal ? 'Proposition de modification ajoutée' : 'Commentaire ajouté');
}
function promptRealComment(mode) {
  let quote = '';
  try { const sel = window.getSelection(); if (sel && !sel.isCollapsed) quote = String(sel.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ }
  if (!quote && state.savedRange) { try { quote = String(state.savedRange.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ } }
  if (!quote) { showToast('Sélectionnez d’abord un passage'); openPanel('relecture'); return; }
  closeAllTransient();
  const suggest = mode === 'suggest';
  const layer = document.createElement('div');
  layer.className = 'overlay warm-overlay real-modal-overlay';
  layer.innerHTML = '<div class="real-modal-card" role="dialog" aria-modal="true"><h2>' + (suggest ? 'Suggérer une modification' : 'Commenter la sélection') + '</h2>' +
    '<p class="real-modal-msg">« ' + esc(quote) + ' »</p>' +
    '<textarea class="real-modal-input" id="real-comment-msg" rows="3" placeholder="Votre commentaire…" aria-label="Commentaire"></textarea>' +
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
    if (!message) message = 'Modification proposée';
    layer.remove();
    addRealComment(quote, message, undefined, 'local', proposal !== quote ? proposal : '');
  };
  layer.querySelector('[data-real-cancel]').addEventListener('click', function () { finish(false); });
  layer.querySelector('[data-real-ok]').addEventListener('click', function () { finish(true); });
  layer.addEventListener('mousedown', function (e) { if (e.target === layer) finish(false); });
  setTimeout(function () { if (suggest) propEl.focus(); else msgEl.focus(); }, 20);
}
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function promptRealComment(mode)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'Proposition de modification (facultatif)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "proposal: p && p !== q ? p : ''")) { 'composer=ok' }` -> expected: `composer=ok`

### [x] Step 6 - Surlignage a revoir, surlignage des commentaires et application (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
function realComputeStats() {
```

par :

```js
function clearDocReviewHighlights() {
  if (!window.CSS || !CSS.highlights || typeof CSS.highlights.delete !== 'function') return;
  try { CSS.highlights.delete('md-comment'); CSS.highlights.delete('md-review-flag'); } catch (e) { /* ignore */ }
}
function applyDocReviewHighlights() {
  if (!window.CSS || !CSS.highlights || typeof Highlight === 'undefined') return;
  clearDocReviewHighlights();
  if (state.panel !== 'relecture' || state.view !== 'text' || state.historyMode || state.trashMode) return;
  const comments = new Highlight(); let cn = 0;
  realComments.filter(function (c) { return !c.resolved && c.quote; }).forEach(function (c) {
    rangesForTerm(docBody, c.quote, false).forEach(function (r) { comments.add(r); cn += 1; });
  });
  const flags = new Highlight(); let fn = 0;
  realReviewFlags.forEach(function (f) {
    rangesForTerm(docBody, f.quote, false).forEach(function (r) { flags.add(r); fn += 1; });
  });
  try { if (cn > 0) CSS.highlights.set('md-comment', comments); if (fn > 0) CSS.highlights.set('md-review-flag', flags); } catch (e) { /* ignore */ }
}
function addReviewFlagFromSelection() {
  let quote = '';
  try { const sel = window.getSelection(); if (sel && !sel.isCollapsed) quote = String(sel.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ }
  if (!quote && state.savedRange) { try { quote = String(state.savedRange.toString() || '').trim().slice(0, 300); } catch (e) { /* ignore */ } }
  if (!quote) { showToast('Sélectionnez d’abord un passage'); return; }
  if (!realReviewFlags.some(function (f) { return f.quote === quote; })) realReviewFlags.push({ id: newId('rf'), quote: quote, createdAt: Date.now() });
  saveRealReviewFlags().then(function () { if (state.panel !== 'relecture') openPanel('relecture'); else renderPanelContent(); applyDocReviewHighlights(); showToast('Passage surligné à revoir'); });
}
function removeReviewFlag(id) {
  realReviewFlags = realReviewFlags.filter(function (f) { return f.id !== id; });
  saveRealReviewFlags().then(function () { renderPanelContent(); applyDocReviewHighlights(); showToast('Surlignage retiré'); });
}
async function applyRealCommentProposal(id) {
  const c = realComments.find(function (x) { return x.id === id; });
  if (!c || !c.proposal) return;
  const range = findQuoteRange(docBody, c.quote);
  if (!range) { showToast('Passage introuvable dans le document'); return; }
  const result = applyProposalToText(String(range.toString()), c.quote, c.proposal);
  if (!result.applied) { showToast('Proposition identique au passage'); return; }
  try {
    range.deleteContents();
    range.insertNode(document.createTextNode(result.text));
    const parent = range.startContainer.nodeType === 3 ? range.startContainer.parentNode : range.startContainer;
    if (parent && parent.normalize) parent.normalize();
  } catch (e) { showToast('Application impossible'); return; }
  c.resolved = true;
  await saveRealComments();
  persistDoc();
  updateStatus();
  renderPanelContent();
  applyDocReviewHighlights();
  showToast('Modification appliquée');
}
function realComputeStats() {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function addReviewFlagFromSelection()') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function applyRealCommentProposal(id)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "CSS.highlights.set('md-review-flag'")) { 'flags=ok' }` -> expected: `flags=ok`

### [x] Step 7 - Cartes Relecture : propositions et surlignages (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  // Relecture réelle : commentaires + lien public
  if (reviewList) {
    const open = realComments.filter(function (c) { return !c.resolved; }).length;
    if (reviewHead) reviewHead.textContent = 'Relecture : ' + open + ' commentaire' + (open > 1 ? 's' : '') + ' en attente, ' + realComments.length + ' au total';
    if (!realComments.length) {
      reviewList.innerHTML = '<div class="review-card"><div class="review-meta">Aucun commentaire</div><p class="review-text">Sélectionnez un passage dans le document puis clic droit → « Commenter ». Le lien public de relecture s’obtient par clic droit sur le document dans la liste → « Lien de relecture public ».</p></div>';
    } else {
      reviewList.innerHTML = realComments.slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }).map(function (c) {
        const replies = Array.isArray(c.replies) ? c.replies : [];
        return '<article class="review-card' + (c.resolved ? ' resolved' : '') + '" data-comment="' + esc(c.id) + '">' +
          '<div class="review-meta">' + esc(c.author || 'Auteur du document') + (c.source === 'review' ? ' · relecteur' : '') + ' · ' + esc(fmtDate(c.createdAt)) + '</div>' +
          (c.quote ? '<blockquote class="review-quote">« ' + esc(c.quote) + ' »</blockquote>' : '') +
          '<p class="review-text">' + esc(c.message || '') + '</p>' +
          (replies.length ? '<div class="review-replies">' + replies.map(function (r) { return '<div class="review-reply-item"><strong>' + esc(r.author || 'Auteur') + '</strong> ' + esc(r.text || '') + '</div>'; }).join('') + '</div>' : '') +
          '<div class="review-actions">' +
            '<button type="button" class="text-link" data-real-comment-act="reply" data-id="' + esc(c.id) + '">Répondre</button>' +
            '<button type="button" class="text-link" data-real-comment-act="resolve" data-id="' + esc(c.id) + '">' + (c.resolved ? 'Rouvrir' : 'Résoudre') + '</button>' +
            '<button type="button" class="text-link" data-real-comment-act="delete" data-id="' + esc(c.id) + '">Supprimer</button>' +
          '</div>' +
          '<div class="review-reply" hidden><input type="text" placeholder="Répondre…" aria-label="Réponse au commentaire" data-reply-input="' + esc(c.id) + '"></div>' +
        '</article>';
      }).join('');
    }
    const foot = document.querySelector('.review-foot');
    if (foot) foot.innerHTML = 'Commentaires enregistrés dans l’application. Lien public de relecture : clic droit sur le document → « Lien de relecture public » (lecture seule, le relecteur ajoute des commentaires).';
  }
```

par :

```js
  // Relecture réelle : commentaires avec propositions + surlignages
  if (reviewList) {
    const sorted = sortCommentsForReview(realComments);
    const open = sorted.filter(function (c) { return !c.resolved; }).length;
    if (reviewHead) reviewHead.textContent = 'Relecture : ' + open + ' commentaire' + (open > 1 ? 's' : '') + ' en attente, ' + sorted.length + ' au total, ' + realReviewFlags.length + ' surlignage' + (realReviewFlags.length > 1 ? 's' : '');
    const flagsHtml = realReviewFlags.map(function (f) {
      return '<article class="review-card review-flag-card" data-flag-id="' + esc(f.id) + '">' +
        '<div class="review-meta">Surligné à revoir · ' + esc(fmtDate(f.createdAt)) + '</div>' +
        '<blockquote class="review-quote">« ' + esc(f.quote) + ' »</blockquote>' +
        '<div class="review-actions"><button type="button" class="text-link" data-flag-remove="' + esc(f.id) + '">Retirer le surlignage</button></div></article>';
    }).join('');
    const cardsHtml = sorted.length ? sorted.map(function (c) {
      const replies = Array.isArray(c.replies) ? c.replies : [];
      const hasProposal = c.proposal && c.proposal !== c.quote;
      return '<article class="review-card' + (c.resolved ? ' resolved' : '') + '" data-comment="' + esc(c.id) + '">' +
        '<div class="review-meta">' + esc(c.author || 'Auteur du document') + (c.source === 'review' ? ' · relecteur' : '') + ' · ' + esc(fmtDate(c.createdAt)) + '</div>' +
        (c.quote ? '<blockquote class="review-quote">« ' + esc(c.quote) + ' »</blockquote>' : '') +
        '<p class="review-text">' + esc(c.message || '') + '</p>' +
        (hasProposal ? '<div class="review-proposal"><div class="review-proposal-label">Proposition de modification</div><div class="review-proposal-text">' + esc(c.proposal) + '</div></div>' : '') +
        (replies.length ? '<div class="review-replies">' + replies.map(function (r) { return '<div class="review-reply-item"><strong>' + esc(r.author || 'Auteur') + '</strong> ' + esc(r.text || '') + '</div>'; }).join('') + '</div>' : '') +
        '<div class="review-actions">' +
          (hasProposal && !c.resolved ? '<button type="button" class="text-link" data-real-comment-act="apply" data-id="' + esc(c.id) + '">Accepter la modification</button>' : '') +
          '<button type="button" class="text-link" data-real-comment-act="reply" data-id="' + esc(c.id) + '">Répondre</button>' +
          '<button type="button" class="text-link" data-real-comment-act="resolve" data-id="' + esc(c.id) + '">' + (c.resolved ? 'Rouvrir' : 'Résoudre') + '</button>' +
          '<button type="button" class="text-link" data-real-comment-act="delete" data-id="' + esc(c.id) + '">Supprimer</button>' +
        '</div>' +
        '<div class="review-reply" hidden><input type="text" placeholder="Répondre…" aria-label="Réponse au commentaire" data-reply-input="' + esc(c.id) + '"></div>' +
      '</article>';
    }).join('') : '';
    reviewList.innerHTML = (flagsHtml + cardsHtml) || '<div class="review-card"><div class="review-meta">Aucun commentaire</div><p class="review-text">Sélectionnez un passage puis clic droit → « Commenter », « Suggérer une modification » ou « Surligner à revoir ».</p></div>';
    const foot = document.querySelector('.review-foot');
    if (foot) foot.innerHTML = 'Commentaires enregistrés dans l’application. Lien public de relecture : clic droit sur le document → « Lien de relecture public » (lecture seule, le relecteur ajoute des commentaires).';
    applyDocReviewHighlights();
  }
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'Accepter la modification') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'Retirer le surlignage') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'const sorted = sortCommentsForReview(realComments);')) { 'cards=ok' }` -> expected: `cards=ok`

### [x] Step 8 - Actions relecture, menu contextuel commentaire en premier (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    case 'comment':
      closeContextMenu(); closeSheet();
      promptRealComment(); break;
    case 'review-link': openRealReviewLinkDialog(payload.docId || state.docId); break;
    case 'suggest': promptRealComment(); break;
    case 'review-flag': closeContextMenu(); closeSheet(); showToast('Passage surligné à revoir'); break;
```

par :

```js
    case 'comment':
      closeContextMenu(); closeSheet();
      promptRealComment('comment'); break;
    case 'review-link': openRealReviewLinkDialog(payload.docId || state.docId); break;
    case 'suggest': closeContextMenu(); closeSheet(); promptRealComment('suggest'); break;
    case 'review-flag': closeContextMenu(); closeSheet(); addReviewFlagFromSelection(); break;
```

Puis remplacer exactement :

```js
    case 'selection':
      return [
        { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
        { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
        { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' },
        { label: 'Mettre en forme', key: 'format', submenu: formatSubmenu() },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'Suggérer une modification', action: 'suggest' },
        { label: 'Surligner à revoir', action: 'review-flag' }
      ];
```

par :

```js
    case 'selection': {
      const reviewOn = state.panel === 'relecture';
      const reviewItems = [
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'Suggérer une modification', action: 'suggest' },
        { label: 'Surligner à revoir', action: 'review-flag' }
      ];
      if (reviewOn) return reviewItems.concat([
        { sep: true },
        { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
        { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
        { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' }
      ]);
      return [
        { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
        { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
        { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' },
        { label: 'Mettre en forme', key: 'format', submenu: formatSubmenu() }
      ].concat(reviewItems);
    }
```

Puis remplacer exactement :

```js
    case 'word':
      return [
        { label: 'Corriger', shortcut: 'Entrée', action: 'correct' },
        { label: 'Ignorer', action: 'ignore-word' },
        { label: 'Ajouter au dictionnaire', action: 'dictionary' },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' }
      ];
```

par :

```js
    case 'word':
      return [
        { label: 'Corriger', shortcut: 'Entrée', action: 'correct' },
        { label: 'Ignorer', action: 'ignore-word' },
        { label: 'Ajouter au dictionnaire', action: 'dictionary' },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'Suggérer une modification', action: 'suggest' },
        { label: 'Surligner à revoir', action: 'review-flag' }
      ];
```

Puis remplacer exactement :

```js
    { label: 'Relecture', action: 'panel-relecture' },
```

par :

```js
    { label: 'Mode relecture', action: 'panel-relecture' },
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "const reviewOn = state.panel === 'relecture';") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "promptRealComment('suggest')") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "label: 'Mode relecture'")) { 'ctxreview=ok' }` -> expected: `ctxreview=ok`

### [x] Step 9 - Delegation clavier des actions relecture et surlignage au rendu (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
      if (act === 'resolve') { c.resolved = !c.resolved; saveRealComments().then(renderPanelContent); }
      else if (act === 'delete') { realComments = realComments.filter(function (x) { return x.id !== id; }); saveRealComments().then(renderPanelContent); }
      else if (act === 'reply') { const box = ca.closest('.review-card').querySelector('.review-reply'); if (box) { box.hidden = !box.hidden; if (!box.hidden) box.querySelector('input').focus(); } }
    }
  });
```

par :

```js
      if (act === 'resolve') { c.resolved = !c.resolved; saveRealComments().then(function () { renderPanelContent(); applyDocReviewHighlights(); }); }
      else if (act === 'delete') { realComments = realComments.filter(function (x) { return x.id !== id; }); saveRealComments().then(function () { renderPanelContent(); applyDocReviewHighlights(); }); }
      else if (act === 'apply') { applyRealCommentProposal(id); }
      else if (act === 'reply') { const box = ca.closest('.review-card').querySelector('.review-reply'); if (box) { box.hidden = !box.hidden; if (!box.hidden) box.querySelector('input').focus(); } }
    }
    const flagBtn = e.target.closest('[data-flag-remove]');
    if (flagBtn) removeReviewFlag(flagBtn.getAttribute('data-flag-remove'));
  });
```

Puis remplacer exactement :

```js
  docBody.innerHTML = d.html || '<p><br></p>';
  ensureHeadingAnchors(docBody);
  hydrateRealMedia(docBody);
```

par :

```js
  docBody.innerHTML = d.html || '<p><br></p>';
  ensureHeadingAnchors(docBody);
  hydrateRealMedia(docBody);
  if (state.panel === 'relecture') applyDocReviewHighlights();
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "else if (act === 'apply') { applyRealCommentProposal(id); }") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'const flagBtn = e.target.closest')) { 'deleg=ok' }` -> expected: `deleg=ok`

### [x] Step 10 - Styles des propositions, surlignages et zones de texte (style.css)

- File: `src/style.css` (modify)
- Change: Remplacer exactement :

```css
.review-quote { margin: 6px 0 8px; padding: 4px 0 4px 10px; border-left: 2px solid var(--line-strong); font-size: 12px; color: var(--muted); font-style: italic; }
```

par :

```css
.review-quote { margin: 6px 0 8px; padding: 4px 0 4px 10px; border-left: 2px solid var(--line-strong); font-size: 12px; color: var(--muted); font-style: italic; }
.review-proposal { margin: 8px 0; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--hover); }
.review-proposal-label { font-size: 11.5px; color: var(--muted); margin-bottom: 4px; }
.review-proposal-text { font-size: 13px; line-height: 1.5; color: var(--ink); white-space: pre-wrap; }
.review-flag-card { border-left: 3px solid #d6b77a; }
.real-modal-card textarea { resize: vertical; min-height: 74px; margin-top: 4px; font: inherit; }
::highlight(md-comment) { background-color: #f7e4b8; color: inherit; }
::highlight(md-review-flag) { background-color: #e8d7f5; color: inherit; }
:root[data-theme="dark"] .review-proposal { background: #22211e; border-color: #3b3a36; }
:root[data-theme="dark"] .review-flag-card { border-left-color: #9b8250; }
```

- VERIFY: `if ((Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '::highlight(md-comment)') -and (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '::highlight(md-review-flag)') -and (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '.review-proposal-label{')) { 'reviewcss=ok' }` -> expected: `reviewcss=ok`

### [x] Step 11 - Verification finale et non-regression

- File: (aucun fichier modifie)
- Change: Lancer les tests de relecture et les suites existantes.
- VERIFY: `node tests/md9-review.test.mjs` -> expected: `md9-review: OK (12 controles)`
- VERIFY: `node tests/md9-lexique.test.mjs` -> expected: `md9-lexique: OK (12 controles)`
- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Commentaires : proposition de modification saisie, affichee, acceptee (remplace le passage et resout le commentaire).
- [ ] En mode relecture, le clic droit affiche Commenter en premier ; Commenter, Suggérer une modification et Surligner à revoir sont presents.
- [ ] Surligner à revoir persiste et se liste/retire dans Relecture ; commentaires non resolus et surlignages sont surlignes dans le texte.
- [ ] `node tests/md9-review.test.mjs` -> `md9-review: OK (12 controles)` et suites existantes vertes.

## Blockers
(vide - l'executeur remplit cette section)
