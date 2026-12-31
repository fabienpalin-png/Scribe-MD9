# Plan 019c - Double-clic definition et synonymes au clic droit

Status: DONE

## Goal
1. Detecter le mot sous le curseur dans l'editeur et proposer au clic droit un menu mot avec Definition et sous-menu Synonymes.
2. Double-cliquer un mot ouvre le dictionnaire sur ce mot.
3. Un clic sur un synonyme remplace le mot dans le document.

## Context
- Projet MD9/v1. Plan 019b a ajoute `ensureSynonyms`, `renderDictionaryEntry` et `openDictionaryWord` dans `src/js/app.js` ; `src/js/lexique-tools.js` exporte `wordAtTextOffset` et `dictionarySynonyms`.
- `src/js/app.js` est un IIFE navigateur. Chaque etape fait UN seul remplacement exact.
- `tests/md9-lexique.test.mjs` doit passer a la fin (12 controles) avec les suites existantes.

## Files allowed
- modify: `src/js/app.js`

## Out of scope
- Les autres fichiers, les tests, le serveur.

## Steps

### [x] Step 1 - Outils mot sous le curseur et sous-menu Synonymes (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
function attachLongPress(el, handler, opts = {}) {
```

par :

```js
function wordInfoAtPoint(clientX, clientY) {
  let range = null;
  if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(clientX, clientY);
  else if (document.caretPositionFromPoint) { const pos = document.caretPositionFromPoint(clientX, clientY); if (pos && pos.offsetNode) { range = document.createRange(); range.setStart(pos.offsetNode, pos.offset); } }
  if (!range) return null;
  const node = range.startContainer;
  if (!node || node.nodeType !== 3 || !docBody.contains(node)) return null;
  if (node.parentElement && node.parentElement.closest('.doc-figure,.doc-attachment')) return null;
  const info = wordAtTextOffset(node.nodeValue || '', range.startOffset);
  if (!info) return null;
  const r = document.createRange();
  r.setStart(node, info.start);
  r.setEnd(node, info.end);
  return { word: info.word, range: r };
}
function synonymsSubmenu(word) {
  if (!synonymsData) { ensureSynonyms(); return [{ note: 'Chargement des synonymesâ€¦' }]; }
  const syns = dictionarySynonyms(synonymsData, word);
  if (!syns.length) return [{ note: 'Aucun synonyme connu' }];
  return syns.map(function (s) { return { label: s, action: 'replace-word', payload: { replacement: s } }; });
}
function attachLongPress(el, handler, opts = {}) {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function wordInfoAtPoint(') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function synonymsSubmenu(')) { 'wordplain=ok' }` -> expected: `wordplain=ok`

### [x] Step 2 - Menu contextuel wordPlain (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    case 'word':
      return [
```

par :

```js
    case 'wordPlain':
      return [
        { label: 'DÃ©finition', action: 'dictionary-word', payload: { word: payload.word || '' } },
        { label: 'Synonymes', key: 'syn', submenu: synonymsSubmenu(payload.word || '') },
        { sep: true },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'SuggÃ©rer une modification', action: 'suggest' },
        { label: 'Surligner Ã  revoir', action: 'review-flag' },
        { sep: true },
        { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
        { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
        { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' }
      ];
    case 'word':
      return [
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'wordPlain':") { 'ctxword=ok' }` -> expected: `ctxword=ok`

### [x] Step 3 - Menu contextuel de l'editeur asynchrone (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
docBody.addEventListener('contextmenu', (e) => {
```

par :

```js
docBody.addEventListener('contextmenu', async (e) => {
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "docBody.addEventListener('contextmenu', async (e) => {") { 'ctxasync=ok' }` -> expected: `ctxasync=ok`

### [x] Step 4 - Detection du mot au clic droit et double-clic definition (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  // MÃ©morise la sÃ©lection ou la position du curseur pour les commandes Â« Mettre en forme Â»
  state.savedRange = null;
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0);
    if (docBody.contains(r.commonAncestorContainer)) state.savedRange = r.cloneRange();
  }
  const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
  openContextMenu('selection', e.clientX, e.clientY, { text: hasSel ? sel.toString().trim() : '' });
});

docBody.addEventListener('click', (e) => {
```

par :

```js
  // MÃ©morise la sÃ©lection ou la position du curseur pour les commandes Â« Mettre en forme Â»
  state.savedRange = null;
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0);
    if (docBody.contains(r.commonAncestorContainer)) state.savedRange = r.cloneRange();
  }
  const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
  if (!hasSel) {
    const wi = wordInfoAtPoint(e.clientX, e.clientY);
    if (wi && wi.word) {
      state.savedRange = wi.range.cloneRange();
      await ensureSynonyms();
      if (state.size === 'small') { openSheet(sheetForContext('word', { word: wi.word })); return; }
      openContextMenu('wordPlain', e.clientX, e.clientY, { word: wi.word });
      return;
    }
  }
  openContextMenu('selection', e.clientX, e.clientY, { text: hasSel ? sel.toString().trim() : '' });
});

docBody.addEventListener('dblclick', (e) => {
  if (e.target.closest('.doc-figure,.doc-attachment,a')) return;
  const wi = wordInfoAtPoint(e.clientX, e.clientY);
  if (!wi || !wi.word) return;
  openDictionaryWord(wi.word);
});

docBody.addEventListener('click', (e) => {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "docBody.addEventListener('dblclick'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'openDictionaryWord(wi.word);') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "openContextMenu('wordPlain', e.clientX, e.clientY, { word: wi.word });")) { 'dblclick=ok' }` -> expected: `dblclick=ok`

### [x] Step 5 - Actions dictionnaire et remplacement par synonyme (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    case 'dictionary': closeContextMenu(); closeSheet(); showToast('Â« allumÃ©es Â» ajoutÃ© au dictionnaire'); break;
    case 'comment':
```

par :

```js
    case 'dictionary': closeContextMenu(); closeSheet(); showToast('Â« allumÃ©es Â» ajoutÃ© au dictionnaire'); break;
    case 'dictionary-word': closeContextMenu(); closeSheet(); openDictionaryWord(payload.word || ''); break;
    case 'replace-word': closeContextMenu(); closeSheet(); replaceCurrentWord(payload.replacement || ''); break;
    case 'comment':
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'dictionary-word':") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'replace-word':")) { 'dictact=ok' }` -> expected: `dictact=ok`

### [x] Step 6 - Fonction replaceCurrentWord (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
function runAction(action, payload = {}) {
```

par :

```js
function replaceCurrentWord(replacement) {
  const value = String(replacement || '').trim();
  if (!value) return;
  const range = state.savedRange;
  if (range && docBody.contains(range.commonAncestorContainer)) {
    try {
      range.deleteContents();
      const node = document.createTextNode(value);
      range.insertNode(node);
      if (node.parentNode && node.parentNode.normalize) node.parentNode.normalize();
      state.savedRange = null;
      persistDoc();
      updateStatus();
      showToast('Synonyme appliquÃ© : Â« ' + value + ' Â»');
      return;
    } catch (e) { /* repli */ }
  }
  showToast('SÃ©lectionnez dâ€™abord un mot');
}
function runAction(action, payload = {}) {
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function replaceCurrentWord(') { 'replace=ok' }` -> expected: `replace=ok`

### [x] Step 7 - Verification dictionnaire et non-regression

- File: (aucun fichier modifie)
- Change: Lancer le test du dictionnaire et les suites existantes.
- VERIFY: `node tests/md9-lexique.test.mjs` -> expected: `md9-lexique: OK (12 controles)`
- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (13 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Clic droit sur un mot : Definition, sous-menu Synonymes, Commenter/SuggÃ©rer/Surligner, remplacer par synonyme.
- [ ] Double-clic sur un mot ouvre le dictionnaire sur ce mot.
- [ ] `node tests/md9-lexique.test.mjs` -> `md9-lexique: OK (12 controles)` et suites existantes vertes.

## Blockers
(vide - l'executeur remplit cette section)
