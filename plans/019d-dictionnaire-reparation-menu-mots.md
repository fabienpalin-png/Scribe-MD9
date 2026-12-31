# Plan 019d - Reparation menu des mots, clic droit et synonymes

Status: DONE

## Goal
1. Restaurer les entrees word, wordReview et selection du menu contextuel apres un remplacement partiel.
2. Detecter le mot sous le curseur au clic droit et ouvrir wordPlain ; double-clic ouvre le dictionnaire.
3. Ajouter les actions dictionary-word et replace-word et la fonction replaceCurrentWord.

## Context
- Projet MD9/v1. `src/js/app.js` a deja `wordPlain`, `wordInfoAtPoint`, `synonymsSubmenu`, le menu contextuel async et `openDictionaryWord`.
- `case 'word'` contient actuellement par erreur le bloc de selection et wordReview a disparu : l'etape 1 repare ce bloc.
- Chaque etape = UN seul remplacement exact. Tests : `node tests/md9-lexique.test.mjs`, `node tests/md9-touch.test.mjs`, `npm test --silent`.

## Files allowed
- modify: `src/js/app.js`

## Out of scope
- Les autres fichiers et tests.

## Steps

### [x] Step 1 - Restaurer word, wordReview et selection (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    case 'word':
      return [
        { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
        { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
        { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' },
        { label: 'Mettre en forme', key: 'format', submenu: formatSubmenu() },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'SuggÃ©rer une modification', action: 'suggest' },
        { label: 'Surligner Ã  revoir', action: 'review-flag' }
      ];
    case 'libItem': {
```

par :

```js
    case 'word':
      return [
        { label: 'Corriger', shortcut: 'EntrÃ©e', action: 'correct' },
        { label: 'Ignorer', action: 'ignore-word' },
        { label: 'Ajouter au dictionnaire', action: 'dictionary' },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' }
      ];
    case 'wordReview':
      return [
        { header: 'Accord au pluriel' },
        { label: 'allumÃ©es', shortcut: 'EntrÃ©e', action: 'correct', strong: true },
        { label: 'Ignorer', action: 'ignore-word' },
        { label: 'Ajouter au dictionnaire', action: 'dictionary' },
        { sep: true },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'SuggÃ©rer une modification', action: 'suggest' },
        { label: 'Surligner Ã  revoir', action: 'review-flag' },
        { sep: true },
        { label: 'Couper, copier, coller', key: 'clip', submenu: [
          { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
          { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
          { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' }
        ] }
      ];
    case 'selection':
      return [
        { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
        { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
        { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' },
        { label: 'Mettre en forme', key: 'format', submenu: formatSubmenu() },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'SuggÃ©rer une modification', action: 'suggest' },
        { label: 'Surligner Ã  revoir', action: 'review-flag' }
      ];
    case 'libItem': {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'wordReview':") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'selection':")) { 'restore=ok' }` -> expected: `restore=ok`

### [x] Step 2 - Mot sous le curseur au clic droit (app.js)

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

### [x] Step 3 - Double-clic sur un mot ouvre le dictionnaire (app.js)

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

### [x] Step 4 - Actions dictionary-word et replace-word (app.js)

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

### [x] Step 5 - Fonction replaceCurrentWord (app.js)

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
  showToast('Selectionnez dâ€™abord un mot');
}
function runAction(action, payload = {}) {
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function replaceCurrentWord(') { 'replace=ok' }` -> expected: `replace=ok`

### [x] Step 6 - Verification finale dictionnaire

- File: (aucun fichier modifie)
- Change: Lancer les tests.
- VERIFY: `node tests/md9-lexique.test.mjs` -> expected: `md9-lexique: OK (12 controles)`
- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (13 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Menus word, wordReview, selection restaures ; clic droit mot -> wordPlain ; double-clic -> dictionnaire ; synonyme remplace le mot.
- [ ] `node tests/md9-lexique.test.mjs` -> `md9-lexique: OK (12 controles)` et suites existantes vertes.

## Blockers
(vide - l'executeur remplit cette section)
