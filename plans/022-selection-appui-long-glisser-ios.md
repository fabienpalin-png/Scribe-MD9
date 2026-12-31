# Plan 022 - Selection de texte par appui long puis glissement (iOS)

Status: DONE

## Goal
Sur iOS/tactile, dans l'editeur (`docBody`), un appui long immobile ouvre toujours le menu contextuel complet (clic droit) ; un appui long suivi d'un glissement du doigt selectionne a la place : le mot sous le doigt est d'abord selectionne, puis la selection s'etend jusqu'au caractere sous le doigt, et au relachement le menu contextuel `selection` (Couper, Copier, Commenter, Surligner a revoir...) s'ouvre pres du doigt avec le passage selectionne. Avant 450 ms, un mouvement continue d'annuler (scroll normal). Les autres usages de `attachLongPress` (sidebar, historique, corbeille, bibliotheque, titre) gardent leur comportement actuel (menu ouvert des le minuteur).

## Context
- Projet MD9/v1. `src/js/app.js` est un module navigateur (imports en tete), non importable sous Node.
- Tests statiques : `tests/md9-touch.test.mjs` (16 controles actuellement). Suites de regression : `md9-sidebar`, `md9-shell`, `md9-anchors`, `npm test --silent` (prototype 226 controles).
- `attachLongPress(el, handler, opts)` est defini vers la ligne 3715 de `src/js/app.js`. Sans `opts.hold`, il doit continuer a appeler `handler(target, sx, sy)` des que le minuteur expire (comportement actuel).
- `wordInfoAtPoint(clientX, clientY)` (juste au-dessus) renvoie `{ word, range }` pour le mot sous le point dans `docBody`, ou `null`.
- `openContextMenu(kind, x, y, payload, opts)`, `state.savedRange`, `lastLongPressAt` et `ghostClick` existent deja. L'action `review-flag` utilise `state.savedRange` en repli.
- Le call site `attachLongPress(docBody, ...)` est le seul a recevoir `hold: true` ; ne pas toucher aux autres call sites ni au gestionnaire `contextmenu` de `docBody`.

## Files allowed
- modify: `src/js/app.js`
- modify: `tests/md9-touch.test.mjs`

## Out of scope
- `src/style.css`, `src/index.html`, serveur, version, serveur/Tauri, `sheetForContext`, barre d'actions mobile, autres call sites `attachLongPress`.

## Steps

### [x] Step 1 - attachLongPress : mode maintien avec glissement (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
function attachLongPress(el, handler, opts = {}) {
  let timer = null, sx = 0, sy = 0, target = null;
  const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } };
  el.addEventListener('pointerdown', (e) => {
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (e.button !== 0) return;
    if (state.size !== 'small' && !(opts.anyTouch && touch)) return;
    cancel();
    sx = e.clientX; sy = e.clientY; target = e.target;
    timer = setTimeout(() => {
      timer = null;
      lastLongPressAt = Date.now();
      ghostClick = true;
      handler(target, sx, sy);
    }, touch ? 450 : 800);
  });
  el.addEventListener('pointermove', (e) => {
    if (timer && (Math.abs(e.clientX - sx) > 12 || Math.abs(e.clientY - sy) > 12)) cancel();
  });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
}
```

with:

```js
function attachLongPress(el, handler, opts = {}) {
  let timer = null, sx = 0, sy = 0, target = null, lx = 0, ly = 0;
  let armed = false, dragging = false;
  const cancelTimer = () => { if (timer) { clearTimeout(timer); timer = null; } };
  const reset = () => { cancelTimer(); armed = false; dragging = false; };
  const fire = () => { lastLongPressAt = Date.now(); ghostClick = true; handler(target, sx, sy); };
  el.addEventListener('pointerdown', (e) => {
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (e.button !== 0) return;
    if (state.size !== 'small' && !(opts.anyTouch && touch)) return;
    reset();
    sx = e.clientX; sy = e.clientY; lx = sx; ly = sy; target = e.target;
    timer = setTimeout(() => {
      timer = null;
      if (!opts.hold) { fire(); return; }
      lastLongPressAt = Date.now();
      if (opts.onHold) opts.onHold(target, sx, sy);
      armed = true;
    }, touch ? 450 : 800);
  });
  el.addEventListener('pointermove', (e) => {
    lx = e.clientX; ly = e.clientY;
    if (timer) {
      if (Math.abs(e.clientX - sx) > 12 || Math.abs(e.clientY - sy) > 12) cancelTimer();
      return;
    }
    if (!armed) return;
    if (!dragging) {
      if (Math.abs(e.clientX - sx) <= 8 && Math.abs(e.clientY - sy) <= 8) return;
      if (opts.onHoldDrag && opts.onHoldDrag(sx, sy) === false) { armed = false; return; }
      dragging = true;
    }
    if (opts.onHoldMove) opts.onHoldMove(lx, ly);
  });
  el.addEventListener('pointerup', () => {
    cancelTimer();
    if (dragging) { dragging = false; armed = false; if (opts.onHoldEnd) opts.onHoldEnd(lx, ly); return; }
    if (armed) { armed = false; fire(); }
  });
  el.addEventListener('pointercancel', () => {
    cancelTimer();
    if (dragging) { dragging = false; armed = false; if (opts.onHoldEnd) opts.onHoldEnd(lx, ly); return; }
    if (armed) { armed = false; fire(); }
  });
}
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'opts.onHoldDrag') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'handler(target, sx, sy);') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'const fire = () =>')) { 'lp-hold=ok' }` -> expected: `lp-hold=ok`

### [x] Step 2 - Aides de selection dans l'editeur (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
// Appui long = clic droit : mÃªme menu complet, affichÃ© prÃ¨s du doigt
attachLongPress(docBody, (target, x, y) => {
```

with:

```js
let editorHoldSel = null;
let editorHoldDragging = false;
function touchCaretAt(x, y) {
  if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
  if (document.caretPositionFromPoint) {
    const p = document.caretPositionFromPoint(x, y);
    if (p && p.offsetNode) { const r = document.createRange(); r.setStart(p.offsetNode, p.offset); r.collapse(true); return r; }
  }
  return null;
}
function docBodyHoldStart(target, x, y) {
  editorHoldSel = null;
  editorHoldDragging = false;
  if (target.closest('.spell-mark,.doc-figure,.doc-attachment,a')) return;
  const wi = wordInfoAtPoint(x, y);
  if (!wi || !wi.word) return;
  const sel = window.getSelection();
  if (!sel) return;
  try { sel.setBaseAndExtent(wi.range.startContainer, wi.range.startOffset, wi.range.endContainer, wi.range.endOffset); } catch (e) { return; }
  state.savedRange = wi.range.cloneRange();
  editorHoldSel = wi.range.cloneRange();
}
function docBodyHoldDrag() {
  if (!editorHoldSel) return false;
  editorHoldDragging = true;
  return true;
}
function docBodyHoldMove(x, y) {
  if (!editorHoldSel) return;
  const cr = touchCaretAt(x, y);
  if (!cr) return;
  const node = cr.startContainer;
  const host = node && node.nodeType === 3 ? node.parentElement : node;
  if (!host || !docBody.contains(host)) return;
  const sel = window.getSelection();
  if (!sel) return;
  try {
    if (editorHoldSel.comparePoint(node, cr.startOffset) >= 0) {
      sel.setBaseAndExtent(editorHoldSel.startContainer, editorHoldSel.startOffset, node, cr.startOffset);
    } else {
      sel.setBaseAndExtent(editorHoldSel.endContainer, editorHoldSel.endOffset, node, cr.startOffset);
    }
  } catch (e) { /* ignore */ }
}
function docBodyHoldEnd(x, y) {
  editorHoldDragging = false;
  editorHoldSel = null;
  lastLongPressAt = Date.now();
  ghostClick = true;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return;
  const r = sel.getRangeAt(0);
  if (!docBody.contains(r.commonAncestorContainer)) return;
  state.savedRange = r.cloneRange();
  openContextMenu('selection', x, y, { text: sel.toString().trim() }, { touch: true });
}
docBody.addEventListener('touchmove', (e) => {
  if (editorHoldDragging && e.cancelable) e.preventDefault();
}, { passive: false });

// Appui long = clic droit : mÃªme menu complet, affichÃ© prÃ¨s du doigt
attachLongPress(docBody, (target, x, y) => {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function docBodyHoldStart(') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function docBodyHoldMove(') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function docBodyHoldEnd(') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "if (editorHoldDragging && e.cancelable) e.preventDefault();")) { 'sel-helpers=ok' }` -> expected: `sel-helpers=ok`

### [x] Step 3 - Brancher le maintien sur l'appui long de l'editeur (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
  openContextMenu('selection', x, y, { text: hasSel ? sel.toString().trim() : '' }, { touch: true });
}, { anyTouch: true });
```

with:

```js
  openContextMenu('selection', x, y, { text: hasSel ? sel.toString().trim() : '' }, { touch: true });
}, {
  anyTouch: true,
  hold: true,
  onHold: docBodyHoldStart,
  onHoldDrag: docBodyHoldDrag,
  onHoldMove: docBodyHoldMove,
  onHoldEnd: docBodyHoldEnd
});
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'onHold: docBodyHoldStart,') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'onHoldDrag: docBodyHoldDrag,') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'onHoldEnd: docBodyHoldEnd') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'hold: true,')) { 'sel-wired=ok' }` -> expected: `sel-wired=ok`

### [x] Step 4 - Controle statique du geste (tests/md9-touch.test.mjs)

- File: `tests/md9-touch.test.mjs` (modify)
- Change: Replace exactly:

```js
if (failures > 0) {
  console.log('md9-touch: ' + failures + ' FAILURE(S)');
```

with:

```js
check('appui long glisse = selection', app.includes('function docBodyHoldStart(') && app.includes('function docBodyHoldMove(') && app.includes('function docBodyHoldEnd(') && app.includes('onHoldDrag: docBodyHoldDrag') && app.includes('if (editorHoldDragging && e.cancelable) e.preventDefault();') && app.includes('sel.setBaseAndExtent('));

if (failures > 0) {
  console.log('md9-touch: ' + failures + ' FAILURE(S)');
```

- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (17 controles)`

### [x] Step 5 - Regression (aucun fichier modifie)

- File: (no file changed)
- Change: Run the existing suites from the project root.
- VERIFY: `node tests/md9-sidebar.test.mjs` -> expected: `md9-sidebar: OK (8 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-anchors.test.mjs` -> expected: `md9-anchors: OK (11 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- Appui long immobile sur un mot : le mot est selectionne et le menu complet `selection` s'ouvre au relachement (Surligner a revoir, Commenter, Copier...).
- Appui long puis glissement : la selection s'etend du mot sous le doigt jusqu'au doigt, le scroll est bloque pendant le glissement, et au relachement le menu `selection` s'ouvre avec le texte selectionne memorise dans `state.savedRange`.
- Mouvement avant 450 ms : comportement inchange (annulation, scroll).
- Les autres call sites `attachLongPress` gardent leur comportement (menu au minuteur, sans `hold`).
- `node tests/md9-touch.test.mjs` imprime `md9-touch: OK (17 controles)` et les suites existantes restent vertes.

## Blockers
(empty - the executor fills this section)
