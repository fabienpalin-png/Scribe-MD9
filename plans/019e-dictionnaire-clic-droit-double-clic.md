# Plan 019e - Mot sous le curseur, double-clic definition, synonymes

Status: DONE

## Goal
1. Detecter le mot sous le curseur au clic droit et ouvrir le menu wordPlain avec Definition et Synonymes.
2. Double-cliquer un mot ouvre le dictionnaire sur ce mot.
3. Ajouter les actions dictionary-word et replace-word et la fonction replaceCurrentWord.

## Context
- Projet MD9/v1. `src/js/app.js` a deja `wordPlain`, `wordInfoAtPoint`, `synonymsSubmenu`, le menu contextuel async, `renderDictionaryEntry` et `openDictionaryWord`. Le menu `selection` est intact.
- Chaque etape = UN seul remplacement exact. Tests : `node tests/md9-lexique.test.mjs` (12 controles), `node tests/md9-touch.test.mjs` (13 controles), `npm test --silent`.

## Files allowed
- modify: `src/js/app.js`

## Out of scope
- Les autres fichiers et tests.

## Steps

### [x] Step 1 - Mot sous le curseur au clic droit (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
  openContextMenu('selection', e.clientX, e.clientY, { text: hasSel ? sel.toString().trim() : '' });
});
```

par :

```js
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
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "openContextMenu('wordPlain', e.clientX, e.clientY, { word: wi.word });") { 'worddetect=ok' }` -> expected: `worddetect=ok`

### [x] Step 2 - Double-clic sur un mot ouvre le dictionnaire (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
docBody.addEventListener('click', (e) => {
  const fig = e.target.closest('.doc-figure');
```

par :

```js
docBody.addEventListener('dblclick', (e) => {
  if (e.target.closest('.doc-figure,.doc-attachment,a')) return;
  const wi = wordInfoAtPoint(e.clientX, e.clientY);
  if (!wi || !wi.word) return;
  openDictionaryWord(wi.word);
});

docBody.addEventListener('click', (e) => {
  const fig = e.target.closest('.doc-figure');
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "docBody.addEventListener('dblclick'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'openDictionaryWord(wi.word);')) { 'dblclick=ok' }` -> expected: `dblclick=ok`

### [x] Step 3 - Actions dictionary-word et replace-word (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    case 'comment':
      closeContextMenu(); closeSheet();
      promptRealComment(); break;
```

par :

```js
    case 'dictionary-word': closeContextMenu(); closeSheet(); openDictionaryWord(payload.word || ''); break;
    case 'replace-word': closeContextMenu(); closeSheet(); replaceCurrentWord(payload.replacement || ''); break;
    case 'comment':
      closeContextMenu(); closeSheet();
      promptRealComment(); break;
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'dictionary-word':") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'replace-word':")) { 'dictact=ok' }` -> expected: `dictact=ok`

### [x] Step 4 - Fonction replaceCurrentWord (app.js)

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
      showToast('Synonyme applique : ' + value);
      return;
    } catch (e) { /* repli */ }
  }
  showToast('Selectionnez d’abord un mot');
}
function runAction(action, payload = {}) {
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function replaceCurrentWord(') { 'replace=ok' }` -> expected: `replace=ok`

### [x] Step 5 - Verification dictionnaire

- File: (aucun fichier modifie)
- Change: Lancer les tests.
- VERIFY: `node tests/md9-lexique.test.mjs` -> expected: `md9-lexique: OK (12 controles)`
- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (13 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Clic droit mot -> wordPlain ; double-clic -> dictionnaire ; synonyme remplace le mot.
- [ ] `node tests/md9-lexique.test.mjs` -> `md9-lexique: OK (12 controles)` et suites existantes vertes.

## Blockers
(vide - l'executeur remplit cette section)
