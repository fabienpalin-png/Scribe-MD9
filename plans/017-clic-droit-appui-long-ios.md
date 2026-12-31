# Plan 017 - Clic droit iOS par appui long, menu pres du doigt et commandes completes

Status: DONE

## Goal
On iOS/touch, a long press acts as a right click: it opens the real floating context menu (`ctx-menu`) at the press position with ALL the desktop context commands (`ctxItems`), not the reduced bottom sheet. Long press works on touch at every screen size (iPhone and iPad) in the sidebar, the editor, history, trash and the library. Submenus expand inline inside the touch menu so every command is reachable on a phone. A ghost click and the native iOS context menu are suppressed after a long press.

## Context
- Project MD9/v1, browser IIFE `src/js/app.js` (not importable in Node), styles `src/style.css`, static tests `tests/md9-touch.test.mjs`.
- Run tests from the project root: `node tests/md9-touch.test.mjs`, `node tests/md9-sidebar.test.mjs`, `node tests/md9-shell.test.mjs`, `npm test --silent`.
- Workspace already contains uncommitted changes in `src/js/app.js`, `src/js/markdown.js`, `tests/md9-anchors.test.mjs`, `tests/md9-touch.test.mjs`: DO NOT revert them, only apply the exact replacements below.
- `openContextMenu(kind, x, y, payload, opts)` currently redirects to `openSheet(sheetForContext(...))` when `state.size === 'small' && !opts.floating`. We remove that redirect so every call site gets the full floating menu.
- `attachLongPress(el, handler, opts)` currently calls `handler(target)` without coordinates, cancels on any pointer move, and ignores touch outside `state.size === 'small'` unless `opts.anyTouch && touch`.
- Keep `sheetForContext`, `openSheet`, the mobile action bar and the `mobile`/`mobile-selection` scenarios untouched.

## Files allowed
- modify: `src/js/app.js`
- modify: `src/style.css`
- modify: `tests/md9-touch.test.mjs`

## Out of scope
- `src/js/markdown.js`, server, Tauri, version numbers, the `sheetForContext` function and the mobile action bar.

## Steps

### [x] Step 1 - Touch styles for the floating context menu and no iOS callout (style.css)

- File: `src/style.css` (modify)
- Change: Replace exactly:

```css
.ctx-layer{position:absolute;inset:0;z-index:105}
.ctx-menu{position:absolute;z-index:106}
.ctx-menu .menu-item{min-height:40px}
```

with:

```css
.ctx-layer{position:absolute;inset:0;z-index:105}
.ctx-menu{position:absolute;z-index:106;max-height:calc(100% - 16px);overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.ctx-menu .menu-item{min-height:40px}
.ctx-menu.touch .menu-item{min-height:44px}
.ctx-menu.touch .menu-item-wrap>.submenu{position:static;left:auto;top:auto;min-width:0;margin:0 8px 6px 22px;padding:2px 0;border:none;border-left:2px solid var(--line);border-radius:0;background:transparent;box-shadow:none}
.ctx-menu.touch .menu-item-wrap:hover>.submenu,.ctx-menu.touch .menu-item-wrap:focus-within>.submenu{display:none}
.ctx-menu.touch .menu-item-wrap.open>.submenu{display:block}
```

Then replace exactly (the whole media query block, 7 lines; do not add or remove any other rule):

```css
@media (hover: none), (pointer: coarse){
  .doc-row,.folder-row{min-height:44px;touch-action:manipulation;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  .trash-link,.folder-more{min-height:44px}
  .folder-more{width:44px}
  .sidebar-foot{flex-wrap:wrap;justify-content:space-between}
  .sidebar-reveal{opacity:1 !important;transform:translate(0,-50%) !important;pointer-events:auto !important}
}
```

with:

```css
@media (hover: none), (pointer: coarse){
  .doc-row,.folder-row{min-height:44px;touch-action:manipulation;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  .trash-link,.folder-more{min-height:44px}
  .folder-more{width:44px}
  .sidebar-foot{flex-wrap:wrap;justify-content:space-between}
  .sidebar-reveal{opacity:1 !important;transform:translate(0,-50%) !important;pointer-events:auto !important}
  .doc-title,.doc-body,.doc-body *,.history-item,.lib-card-item,.lib-nav button{-webkit-touch-callout:none}
}
```

- VERIFY: `if ((Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '.ctx-menu.touch .menu-item-wrap.open>.submenu{display:block}') -and (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '.doc-body *')) { 'css-ctx=ok' }` -> expected: `css-ctx=ok`

### [x] Step 2 - attachLongPress: coordinates, movement threshold, ghost click and native menu guards (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
function attachLongPress(el, handler, opts = {}) {
  let timer = null, sx = 0, sy = 0, target = null;
  el.addEventListener('pointerdown', (e) => {
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (e.button !== 0) return;
    if (state.size !== 'small' && !(opts.anyTouch && touch)) return;
    sx = e.clientX; sy = e.clientY; target = e.target;
    timer = setTimeout(() => {
      timer = null;
      handler(target);
    }, 800);
  });
  el.addEventListener('pointermove', () => clearTimeout(timer));
  el.addEventListener('pointerup', () => clearTimeout(timer));
}
```

with:

```js
let lastLongPressAt = 0;
let ghostClick = false;
document.addEventListener('pointerdown', () => { ghostClick = false; }, true);
document.addEventListener('click', (e) => {
  if (!ghostClick) return;
  ghostClick = false;
  e.preventDefault();
  e.stopPropagation();
}, true);
document.addEventListener('contextmenu', (e) => {
  if (Date.now() - lastLongPressAt < 1200) { e.preventDefault(); e.stopPropagation(); }
}, true);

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

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'handler(target, sx, sy);') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'let ghostClick = false;')) { 'lp=ok' }` -> expected: `lp=ok`

### [x] Step 3 - openContextMenu always shows the full floating menu near the press (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
function openContextMenu(kind, x, y, payload = {}, opts = {}) {
  closeMainMenu(); closeSlash(); closeSheet();
  if (state.size === 'small' && !opts.floating) {
    openSheet(sheetForContext(kind, payload));
    return;
  }
  const items = ctxItems(kind, payload);
  if (!items.length) return;
  state.ctx = { kind, payload };
  ctxLayer.hidden = false;
  ctxLayer.innerHTML = `<div class="menu ctx-menu" role="menu" style="left:0;top:0">${menuItemsHtml(items)}</div>`;
```

with:

```js
function openContextMenu(kind, x, y, payload = {}, opts = {}) {
  closeMainMenu(); closeSlash(); closeSheet();
  const items = ctxItems(kind, payload);
  if (!items.length) return;
  state.ctx = { kind, payload };
  const touch = !!opts.touch || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  ctxLayer.hidden = false;
  ctxLayer.innerHTML = `<div class="menu ctx-menu${touch ? ' touch' : ''}" role="menu" style="left:0;top:0">${menuItemsHtml(items)}</div>`;
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'const touch = !!opts.touch ||') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'class="menu ctx-menu${touch')) { 'ctx=ok' }` -> expected: `ctx=ok`

### [x] Step 4 - Sidebar long press opens the full context menu at the press point (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
// Appui long (tactile / petit format) sur la liste
attachLongPress(sidebarList, (target) => {
  const docBtn = target.closest('[data-doc]');
  const folderBtn = target.closest('[data-folder]');
  const tocBtn = target.closest('[data-heading]');
  if (docBtn) openSheet(sheetForContext('document', { docId: docBtn.dataset.doc }));
  else if (folderBtn) openSheet(sheetForContext('folder', { folderId: folderBtn.dataset.folder }));
  else if (tocBtn) openSheet(sheetForContext('toc', { heading: tocBtn.dataset.heading, anchor: tocBtn.dataset.anchor || '' }));
  else openSheet(sheetForContext('empty'));
}, { anyTouch: true });
```

with:

```js
// Appui long (tactile) sur la liste : mÃªme menu que le clic droit, prÃ¨s du doigt
attachLongPress(sidebarList, (target, x, y) => {
  const docBtn = target.closest('[data-doc]');
  const folderBtn = target.closest('[data-folder]');
  const tocBtn = target.closest('[data-heading]');
  if (docBtn) openContextMenu('document', x, y, { docId: docBtn.dataset.doc }, { touch: true });
  else if (folderBtn) openContextMenu('folder', x, y, { folderId: folderBtn.dataset.folder }, { touch: true });
  else if (tocBtn) openContextMenu('toc', x, y, { heading: tocBtn.dataset.heading, anchor: tocBtn.dataset.anchor || '' }, { touch: true });
  else openContextMenu('empty', x, y, {}, { touch: true });
}, { anyTouch: true });
```

- VERIFY: `Select-String -Path .\src\js\app.js -SimpleMatch -Pattern "openContextMenu('empty', x, y, {}, { touch: true })" | ForEach-Object { 'sidebar=ok' }` -> expected: `sidebar=ok`

### [x] Step 5 - Editor: long press = full right-click menu on touch at every size (app.js)

- File: `src/js/app.js` (modify)
- Change: First replace exactly:

```js
  const sm = e.target.closest('.spell-mark');
  if (sm) {
    state.savedRange = null;
    if (state.size === 'small') { openSheet(sheetForContext('word', { word: sm.dataset.word || sm.textContent })); return; }
    const review = state.scenario === 'relecture' || state.reviewMarks;
```

with:

```js
  const sm = e.target.closest('.spell-mark');
  if (sm) {
    state.savedRange = null;
    const review = state.scenario === 'relecture' || state.reviewMarks;
```

Then replace exactly:

```js
  if (state.size === 'small') {
    if (sel && !sel.isCollapsed) openSheet(sheetForContext('selection'));
    else openSheet(sheetForContext('textLong'));
    return;
  }
  const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
```

with:

```js
  const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
```

Then replace exactly:

```js
attachLongPress(docBody, (target) => {
  if (state.size !== 'small') return;
  const sm = target.closest('.spell-mark');
  if (sm) { openSheet(sheetForContext('word', { word: sm.dataset.word || sm.textContent })); return; }
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed && sel.toString().trim()) openSheet(sheetForContext('selection'));
  else openSheet(sheetForContext('textLong'));
});

attachLongPress(titleEl, () => { if (state.size === 'small') openSheet(sheetForContext('selection')); });
```

with:

```js
// Appui long = clic droit : mÃªme menu complet, affichÃ© prÃ¨s du doigt
attachLongPress(docBody, (target, x, y) => {
  const sm = target.closest('.spell-mark');
  if (sm) {
    state.savedRange = null;
    const word = sm.dataset.word || sm.textContent;
    const review = state.scenario === 'relecture' || state.reviewMarks;
    if (review) {
      const rect = sm.getBoundingClientRect();
      openContextMenu('wordReview', rect.left - 40, rect.bottom + 22, { word }, { touch: true });
    } else openContextMenu('word', x, y, { word }, { touch: true });
    return;
  }
  const fig = target.closest('.doc-figure');
  if (fig) { selectFigure(fig, true); return; }
  const att = target.closest('.doc-attachment');
  if (att) {
    const nm = att.querySelector('.att-info strong');
    showToast('Fichier : ' + (nm ? nm.textContent : ''));
    return;
  }
  state.savedRange = null;
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0);
    if (docBody.contains(r.commonAncestorContainer)) state.savedRange = r.cloneRange();
  }
  const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
  openContextMenu('selection', x, y, { text: hasSel ? sel.toString().trim() : '' }, { touch: true });
}, { anyTouch: true });

attachLongPress(titleEl, (target, x, y) => openContextMenu('selection', x, y, { text: titleEl.textContent || '' }, { touch: true }), { anyTouch: true });
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "openContextMenu('selection', x, y, { text: hasSel ? sel.toString().trim() : '' }, { touch: true });") -and -not (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "openSheet(sheetForContext('selection'))")) { 'editor=ok' }` -> expected: `editor=ok`

### [x] Step 6 - History: long press on list and center, full menu near the press (app.js)

- File: `src/js/app.js` (modify)
- Change: First replace exactly:

```js
function openHistoryVersionMenu(versionId, x, y) {
  if (!versionId) return;
  state.historySelected = versionId;
  renderHistorySidebar();
  openContextMenu('history-version', x, y, { versionId });
}
```

with:

```js
function openHistoryVersionMenu(versionId, x, y, touch) {
  if (!versionId) return;
  state.historySelected = versionId;
  renderHistorySidebar();
  openContextMenu('history-version', x, y, { versionId }, { touch });
}
```

Then replace exactly:

```js
attachLongPress(historyContent, (target, x, y) => {
  if (state.size !== 'small') return;
  const item = target.closest('[data-history]');
  if (item) openHistoryVersionMenu(item.dataset.history, x, y);
});
```

with:

```js
attachLongPress(historyContent, (target, x, y) => {
  const item = target.closest('[data-history]');
  if (item) openHistoryVersionMenu(item.dataset.history, x, y, true);
}, { anyTouch: true });
attachLongPress(historyCenter, (target, x, y) => {
  if (state.historyMode && state.historySelected) openHistoryVersionMenu(state.historySelected, x, y, true);
}, { anyTouch: true });
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'openHistoryVersionMenu(item.dataset.history, x, y, true);') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'attachLongPress(historyCenter,')) { 'history=ok' }` -> expected: `history=ok`

### [x] Step 7 - Trash: long press on list and center, full menu near the press (app.js)

- File: `src/js/app.js` (modify)
- Change: First replace exactly:

```js
function openTrashItemMenu(trashId, x, y) {
  if (!trashId) return;
  state.trashSelected = trashId;
  renderTrashView();
  openContextMenu('trash-item', x, y, { trashId });
}
```

with:

```js
function openTrashItemMenu(trashId, x, y, touch) {
  if (!trashId) return;
  state.trashSelected = trashId;
  renderTrashView();
  openContextMenu('trash-item', x, y, { trashId }, { touch });
}
```

Then replace exactly:

```js
attachLongPress(trashSidebarContent, (target, x, y) => {
  if (state.size !== 'small') return;
  const item = target.closest('[data-trash-id]');
  if (item) openTrashItemMenu(item.dataset.trashId, x, y);
});
```

with:

```js
attachLongPress(trashSidebarContent, (target, x, y) => {
  const item = target.closest('[data-trash-id]');
  if (item) openTrashItemMenu(item.dataset.trashId, x, y, true);
}, { anyTouch: true });
attachLongPress(trashCenter, (target, x, y) => {
  if (state.trashMode && state.trashSelected) openTrashItemMenu(state.trashSelected, x, y, true);
}, { anyTouch: true });
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'openTrashItemMenu(item.dataset.trashId, x, y, true);') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'attachLongPress(trashCenter,')) { 'trash=ok' }` -> expected: `trash=ok`

### [x] Step 8 - Library: long press on folders and media opens the full floating menu (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
libSearch.addEventListener('input', () => { state.library.query = libSearch.value || ''; renderLibrary(); });
```

with:

```js
attachLongPress(libNav, (target, x, y) => {
  const f = target.closest('[data-lib-folder]');
  if (!f) return;
  const fid = f.dataset.libFolder;
  if (fid === 'all') return;
  openContextMenu('libFolder', x, y, { folderId: fid === 'none' ? null : fid }, { floating: true, touch: true });
}, { anyTouch: true });
attachLongPress(libGrid, (target, x, y) => {
  const card = target.closest('[data-lib-id]');
  if (card) {
    state.library.selectedId = card.dataset.libId;
    renderLibrary();
    openContextMenu('libItem', x, y, { itemId: card.dataset.libId }, { floating: true, touch: true });
  } else {
    openContextMenu('libEmpty', x, y, {}, { floating: true, touch: true });
  }
}, { anyTouch: true });

libSearch.addEventListener('input', () => { state.library.query = libSearch.value || ''; renderLibrary(); });
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'attachLongPress(libNav, (target, x, y) => {') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "openContextMenu('libItem', x, y, { itemId: card.dataset.libId }")) { 'lib=ok' }` -> expected: `lib=ok`

### [x] Step 9 - Update touch self-check tests (tests/md9-touch.test.mjs)

- File: `tests/md9-touch.test.mjs` (modify)
- Change: Replace exactly:

```js
check('bouton nouveau dossier', html.includes('id="newFolderBtn"') && app.includes('newFolderBtn.addEventListener'));
check('bouton actions dossier', app.includes('data-folder-more=') && css.includes('.folder-more{') && css.includes('.folder-line{'));
check('appui long tactile', app.includes('opts.anyTouch') && app.includes('{ anyTouch: true }'));
check('feuille vide tactile', app.includes("sheetForContext('empty')"));
check('glisser souris seulement', app.includes("if (e.pointerType === 'touch' || e.pointerType === 'pen') return;"));
check('renommage persiste', app.includes('renameDoc(id, newName)') && app.includes('renameFolder(id, newName)') && app.includes('async function renameDoc(docId, newTitle)') && app.includes('async function renameFolder(folderId, newTitle)'));
check('css tactile', css.includes('-webkit-touch-callout:none') && css.includes('touch-action:manipulation') && css.includes('(pointer: coarse)'));
check('menu slash sur tout bloc iOS', app.includes('function slashBlockAtSelection()') && app.includes("'p,div,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th,figcaption,dd,dt'") && app.includes("c.tagName === 'BR'") && app.includes('slashBlockAtSelection()'));
```

with:

```js
check('bouton nouveau dossier', html.includes('id="newFolderBtn"') && app.includes('newFolderBtn.addEventListener'));
check('bouton actions dossier', app.includes('data-folder-more=') && css.includes('.folder-more{') && css.includes('.folder-line{'));
check('appui long tactile', app.includes('opts.anyTouch') && app.includes('{ anyTouch: true }'));
check('menu contextuel pres du doigt', app.includes("openContextMenu('empty', x, y, {}, { touch: true })") && app.includes('handler(target, sx, sy);') && app.includes('Math.abs(e.clientX - sx) > 12'));
check('toutes les commandes du clic droit', app.includes('const items = ctxItems(kind, payload);') && !app.includes("if (state.size === 'small' && !opts.floating)") && !app.includes("openSheet(sheetForContext('selection'))"));
check('menu tactile et sous-menus en ligne', app.includes("ctx-menu${touch ? ' touch' : ''}") && css.includes('.ctx-menu.touch .menu-item-wrap.open>.submenu{display:block}') && css.includes('.ctx-menu{position:absolute;z-index:106;max-height:calc(100% - 16px)'));
check('appui long toutes zones', app.includes('openHistoryVersionMenu(item.dataset.history, x, y, true)') && app.includes('openTrashItemMenu(item.dataset.trashId, x, y, true)') && app.includes("openContextMenu('libItem', x, y, { itemId: card.dataset.libId }") && app.includes("openContextMenu('word', x, y, { word }, { touch: true })"));
check('pas de clic fantome ni menu natif', app.includes('let ghostClick = false;') && app.includes('if (Date.now() - lastLongPressAt < 1200)') && css.includes('.doc-body *') && css.includes('-webkit-touch-callout:none'));
check('glisser souris seulement', app.includes("if (e.pointerType === 'touch' || e.pointerType === 'pen') return;"));
check('renommage persiste', app.includes('renameDoc(id, newName)') && app.includes('renameFolder(id, newName)') && app.includes('async function renameDoc(docId, newTitle)') && app.includes('async function renameFolder(folderId, newTitle)'));
check('css tactile', css.includes('-webkit-touch-callout:none') && css.includes('touch-action:manipulation') && css.includes('(pointer: coarse)'));
check('menu slash sur tout bloc iOS', app.includes('function slashBlockAtSelection()') && app.includes("'p,div,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th,figcaption,dd,dt'") && app.includes("c.tagName === 'BR'") && app.includes('slashBlockAtSelection()'));
```

- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (13 controles)`

### [x] Step 10 - Regression tests (no file changed)

- File: (no file changed)
- Change: Run the existing suites from the project root.
- VERIFY: `node tests/md9-sidebar.test.mjs` -> expected: `md9-sidebar: OK (8 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-anchors.test.mjs` -> expected: `md9-anchors: OK (11 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- Long press on touch opens the floating context menu at the press point with all `ctxItems` commands, at every screen size.
- Touch submenus expand inline and are reachable on a phone; the menu scrolls if taller than the screen.
- Long press is wired in sidebar, editor, title, history (list and center), trash (list and center) and library (folders and media).
- Ghost click and native context menu are suppressed after a long press.
- `node tests/md9-touch.test.mjs` prints `md9-touch: OK (13 controles)` and existing suites stay green.

## Blockers
(empty - the executor fills this section)
