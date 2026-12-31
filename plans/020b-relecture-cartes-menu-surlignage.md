# Plan 020b - Relecture : cartes, commentaire en premier, surlignages et styles

Status: DONE

## Goal
1. Afficher les cartes Relecture avec propositions (Accepter la modification), surlignages a revoir et surlignage des commentaires non resolus.
2. En mode relecture, placer Commenter en premier dans le menu contextuel ; actions commenter/suggerer/surligner operationnelles.
3. Ajouter les styles des propositions et des surlignages.

## Context
- Projet MD9/v1. Plan 020a a ajoute `review-tools.js`, `realReviewFlags`, `docTextNodes`, `rangeFromOffsets`, `rangesForTerm`, `findQuoteRange`, `addRealComment(..., proposal)` et `promptRealComment(mode)`.
- Chaque etape = UN seul remplacement exact, avec des ancres sans accents quand c'est possible.
- Test final : `node tests/md9-review.test.mjs` (12 controles) + suites existantes.

## Files allowed
- modify: `src/js/app.js`
- modify: `src/style.css`

## Out of scope
- `src/index.html`, les tests, les autres modules.

## Steps

### [x] Step 1 - Surlignage des commentaires et surlignages a revoir (app.js)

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
function realComputeStats() {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function addReviewFlagFromSelection()') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "CSS.highlights.set('md-review-flag'")) { 'flags=ok' }` -> expected: `flags=ok`

### [x] Step 2 - Appliquer une proposition de modification (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
function realComputeStats() {
```

par :

```js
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

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function applyRealCommentProposal(id)') { 'apply=ok' }` -> expected: `apply=ok`

### [x] Step 3 - Cartes Relecture reelles (propositions et surlignages) (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
}
async function addRealComment(quote, message, author, source, proposal) {
```

par :

```js
  if (reviewList) renderReviewPanelReal();
}
function renderReviewPanelReal() {
  if (!reviewList) return;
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
async function addRealComment(quote, message, author, source, proposal) {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function renderReviewPanelReal()') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'Accepter la modification') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'if (reviewList) renderReviewPanelReal();')) { 'cards=ok' }` -> expected: `cards=ok`

### [x] Step 4 - Commenter en premier dans le menu contextuel en mode relecture (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  const items = ctxItems(kind, payload);
  if (!items.length) return;
```

par :

```js
  const items = ctxItems(kind, payload);
  if (!items.length) return;
  if (state.panel === 'relecture' && ['selection','word','wordPlain'].includes(kind)) {
    const commentItems = items.filter(function (it) { return it && it.action === 'comment'; });
    const otherItems = items.filter(function (it) { return !it || it.action !== 'comment'; });
    items.length = 0;
    commentItems.forEach(function (it) { items.push(it); });
    otherItems.forEach(function (it) { items.push(it); });
  }
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "state.panel === 'relecture' && ['selection','word','wordPlain'].includes(kind)") { 'ctxreview=ok' }` -> expected: `ctxreview=ok`

### [x] Step 5 - Action Commenter avec mode (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    case 'comment':
      closeContextMenu(); closeSheet();
      promptRealComment(); break;
```

par :

```js
    case 'comment':
      closeContextMenu(); closeSheet();
      promptRealComment('comment'); break;
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "promptRealComment('comment')") { 'comment=ok' }` -> expected: `comment=ok`

### [x] Step 6 - Action Suggerer une modification (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    case 'suggest': promptRealComment(); break;
```

par :

```js
    case 'suggest': closeContextMenu(); closeSheet(); promptRealComment('suggest'); break;
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "promptRealComment('suggest')") { 'suggest=ok' }` -> expected: `suggest=ok`

### [x] Step 7 - Action Surligner a revoir branchee (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
function runAction(action, payload = {}) {
  switch (action) {
```

par :

```js
function runAction(action, payload = {}) {
  if (action === 'review-flag') { closeContextMenu(); closeSheet(); addReviewFlagFromSelection(); return; }
  switch (action) {
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "if (action === 'review-flag') { closeContextMenu(); closeSheet(); addReviewFlagFromSelection(); return; }") { 'reviewflag=ok' }` -> expected: `reviewflag=ok`

### [x] Step 8 - Libelle Mode relecture dans le menu (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    { label: 'Relecture', action: 'panel-relecture' },
```

par :

```js
    { label: 'Mode relecture', action: 'panel-relecture' },
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "label: 'Mode relecture'") { 'label=ok' }` -> expected: `label=ok`

### [x] Step 9 - Delegation appliquer et retirer le surlignage (app.js)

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

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "else if (act === 'apply') { applyRealCommentProposal(id); }") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'const flagBtn = e.target.closest')) { 'deleg=ok' }` -> expected: `deleg=ok`

### [x] Step 10 - Surlignage au rendu du document (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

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

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "if (state.panel === 'relecture') applyDocReviewHighlights();") { 'rendoc=ok' }` -> expected: `rendoc=ok`

### [x] Step 11 - Styles propositions et surlignages (style.css)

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

- VERIFY: `if ((Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '::highlight(md-comment)') -and (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '.review-proposal-label{')) { 'reviewcss=ok' }` -> expected: `reviewcss=ok`

### [x] Step 12 - Verification relecture et non-regression

- File: (aucun fichier modifie)
- Change: Lancer les tests.
- VERIFY: `node tests/md9-review.test.mjs` -> expected: `md9-review: OK (12 controles)`
- VERIFY: `node tests/md9-lexique.test.mjs` -> expected: `md9-lexique: OK (12 controles)`
- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Cartes Relecture : proposition + Accepter la modification, surlignages a revoir retirables, surlignage des commentaires.
- [ ] En mode relecture Commenter est en premier dans le menu contextuel ; Commenter/Suggerer/Surligner branches.
- [ ] `node tests/md9-review.test.mjs` -> `md9-review: OK (12 controles)` et suites existantes vertes.

## Blockers
(vide - l'executeur remplit cette section)
