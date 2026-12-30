# Plan 016 - Tactile iOS/Android et gestion des dossiers accessible

Status: DONE

## Goal
Make folder management visible and reachable on touch screens, allow the long-press context sheet on touch at every screen size, keep the mouse drag-and-drop out of touch, make inline rename persist through the real storage functions, and add touch CSS.

## Context
- Project MD9/v1, ScribeMD 9.0.0. UI: `src/index.html`, `src/style.css`, `src/js/app.js` (browser IIFE, not importable under Node).
- Existing: `attachLongPress(el, handler)` only acts when `state.size === 'small'`; `sidebarList` long-press opens `sheetForContext` for document/folder/toc; desktop drag from plan 015 uses `sidebarList` pointerdown; async `renameDoc(docId)` and `renameFolder(folderId)` show `realPrompt` then persist with `storage.saveDoc` / `saveRealFolders`.
- Tests: `npm test --silent` (prototype), `node tests/md9-shell.test.mjs`, `node tests/md9-sidebar.test.mjs`.
- All code blocks below are exact find/replace content. Paths are relative to the project root.

## Files allowed
- modify: `src/index.html`
- modify: `src/js/app.js`
- modify: `src/style.css`
- create: `tests/md9-touch.test.mjs`

## Out of scope
- Server files, other JS modules, existing tests.

## Steps

### [x] Step 1 - Add "Nouveau dossier" button in sidebar footer (index.html)

- File: `src/index.html` (modify)
- Change: Replace exactly:

```html
          <div class="sidebar-foot">
            <button type="button" class="trash-link" id="trashLink" title="Ouvrir la corbeille">6 dans la corbeille</button>
          </div>
```

with:

```html
          <div class="sidebar-foot">
            <button type="button" class="trash-link" id="newFolderBtn" title="Nouveau dossier">+ Nouveau dossier</button>
            <button type="button" class="trash-link" id="trashLink" title="Ouvrir la corbeille">6 dans la corbeille</button>
          </div>
```

- VERIFY: `Select-String -Path src\index.html -Pattern 'id="newFolderBtn"' | Select-Object -First 1 | ForEach-Object { 'btn=ok' }` -> expected: `btn=ok`

### [x] Step 2 - Wire the new folder button (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
const trashLink = $('#trashLink');
```

with:

```js
const trashLink = $('#trashLink');
const newFolderBtn = $('#newFolderBtn');
```

Then replace exactly:

```js
$('#sidebarToggle').addEventListener('click', (e) => { e.stopPropagation(); toggleSidebar(); });
trashLink.addEventListener('click', (e) => { e.stopPropagation(); openTrash(); });
```

with:

```js
$('#sidebarToggle').addEventListener('click', (e) => { e.stopPropagation(); toggleSidebar(); });
trashLink.addEventListener('click', (e) => { e.stopPropagation(); openTrash(); });
if (newFolderBtn) newFolderBtn.addEventListener('click', (e) => { e.stopPropagation(); newFolder(); });
```

- VERIFY: `Select-String -Path src\js\app.js -Pattern 'newFolderBtn\.addEventListener' | Select-Object -First 1 | ForEach-Object { 'newfolder=ok' }` -> expected: `newfolder=ok`

### [x] Step 3 - Folder actions button in every folder row (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
    foldersHtml += `<button type="button" class="folder-row${open ? '' : ' closed'}" data-folder="${esc(fid)}"><span class="twisty">${TWISTY}</span><span class="folder-name">${esc(f.name)}</span><span class="count">${docs.length}</span></button>`;
```

with:

```js
    foldersHtml += `<div class="folder-line"><button type="button" class="folder-row${open ? '' : ' closed'}" data-folder="${esc(fid)}"><span class="twisty">${TWISTY}</span><span class="folder-name">${esc(f.name)}</span><span class="count">${docs.length}</span></button><button type="button" class="folder-more" data-folder-more="${esc(fid)}" aria-label="Actions du dossier" title="Actions du dossier">&#8943;</button></div>`;
```

Then replace exactly:

```js
sidebarList.addEventListener('click', (e) => {
  const docBtn = e.target.closest('[data-doc]');
```

with:

```js
sidebarList.addEventListener('click', (e) => {
  const moreBtn = e.target.closest('[data-folder-more]');
  if (moreBtn) {
    const fid = moreBtn.dataset.folderMore;
    const rect = moreBtn.getBoundingClientRect();
    openContextMenu('folder', rect.left, rect.bottom + 4, { folderId: fid });
    return;
  }
  const docBtn = e.target.closest('[data-doc]');
```

- VERIFY: `Select-String -Path src\js\app.js -Pattern 'data-folder-more=' | Select-Object -First 1 | ForEach-Object { 'foldermore=ok' }` -> expected: `foldermore=ok`

### [x] Step 4 - Styles for folder action line (style.css)

- File: `src/style.css` (modify)
- Change: Replace exactly:

```css
.folder-row .count{font-size:13px;color:#7f7f78;flex:none}
```

with:

```css
.folder-row .count{font-size:13px;color:#7f7f78;flex:none}
.folder-line{display:flex;align-items:center;gap:4px}
.folder-line .folder-row{flex:1;min-width:0}
.folder-more{width:32px;min-height:38px;flex:none;border:none;border-radius:8px;background:transparent;color:#74746d;font-size:18px;line-height:1;cursor:pointer}
.folder-more:hover{background:var(--hover);color:var(--ink)}
```

- VERIFY: `Select-String -Path src\style.css -Pattern '^\.folder-more\{' | Select-Object -First 1 | ForEach-Object { 'foldercss=ok' }` -> expected: `foldercss=ok`

### [x] Step 5 - Inline rename persists through real storage (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
    if (save && newName && newName !== oldName) {
      if (isDoc) { const d = state.docs[id]; if (d) d.title = newName; }
      else { const f = state.folders[id]; if (f) f.name = newName; }
      renderSidebar();
      if (isDoc && id === state.docId) { titleEl.textContent = newName; renderPanelContent(); updateStatus(); }
      showToast(isDoc ? 'Document renomme' : 'Dossier renomme');
    } else {
      input.replaceWith(label);
    }
```

with:

```js
    if (save && newName && newName !== oldName) {
      if (isDoc) renameDoc(id, newName);
      else renameFolder(id, newName);
    } else {
      input.replaceWith(label);
    }
```

Then replace exactly:

```js
async function renameDoc(docId) {
  const d = state.docs[docId];
  if (!d) return;
  const next = await realPrompt('Renommer le document', '', d.title || 'Sans titre', 'Renommer');
  if (next === null) return;
  const t = String(next).trim();
  if (!t) return;
```

with:

```js
async function renameDoc(docId, newTitle) {
  const d = state.docs[docId];
  if (!d) return;
  let t;
  if (newTitle !== undefined) {
    t = String(newTitle).trim();
  } else {
    const next = await realPrompt('Renommer le document', '', d.title || 'Sans titre', 'Renommer');
    if (next === null) return;
    t = String(next).trim();
  }
  if (!t) return;
```

Then replace exactly:

```js
async function renameFolder(folderId) {
  const oldPath = normPath(folderId);
  const f = state.folders[oldPath];
  if (!f) return;
  const answer = await realPrompt('Renommer le dossier', '', oldPath, 'Renommer');
  if (answer === null) return;
  const name = normPath(answer).replace(/\//g, ' ');
  if (!name) return;
```

with:

```js
async function renameFolder(folderId, newTitle) {
  const oldPath = normPath(folderId);
  const f = state.folders[oldPath];
  if (!f) return;
  let answer;
  if (newTitle !== undefined) {
    answer = newTitle;
  } else {
    answer = await realPrompt('Renommer le dossier', '', oldPath, 'Renommer');
    if (answer === null) return;
  }
  const name = normPath(answer).replace(/\//g, ' ');
  if (!name) return;
```

- VERIFY: `Select-String -Path src\js\app.js -Pattern 'async function renameDoc\(docId, newTitle\)' | Select-Object -First 1 | ForEach-Object { 'renamepersist=ok' }` -> expected: `renamepersist=ok`

### [x] Step 6 - Touch long-press on all sizes, mouse-only drag (app.js)

- File: `src/js/app.js` (modify)
- Change: Replace exactly:

```js
function attachLongPress(el, handler) {
  let timer = null, sx = 0, sy = 0, target = null;
  el.addEventListener('pointerdown', (e) => {
    if (state.size !== 'small' || e.button !== 0) return;
    sx = e.clientX; sy = e.clientY; target = e.target;
```

with:

```js
function attachLongPress(el, handler, opts = {}) {
  let timer = null, sx = 0, sy = 0, target = null;
  el.addEventListener('pointerdown', (e) => {
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (e.button !== 0) return;
    if (state.size !== 'small' && !(opts.anyTouch && touch)) return;
    sx = e.clientX; sy = e.clientY; target = e.target;
```

Then replace exactly:

```js
// Appui long (tactile / petit format) sur la liste
attachLongPress(sidebarList, (target) => {
  if (state.size !== 'small') return;
  const docBtn = target.closest('[data-doc]');
  const folderBtn = target.closest('[data-folder]');
  const tocBtn = target.closest('[data-heading]');
  if (docBtn) openSheet(sheetForContext('document', { docId: docBtn.dataset.doc }));
  else if (folderBtn) openSheet(sheetForContext('folder', { folderId: folderBtn.dataset.folder }));
  else if (tocBtn) openSheet(sheetForContext('toc', { heading: tocBtn.dataset.heading }));
});
```

with:

```js
// Appui long (tactile / petit format) sur la liste
attachLongPress(sidebarList, (target) => {
  const docBtn = target.closest('[data-doc]');
  const folderBtn = target.closest('[data-folder]');
  const tocBtn = target.closest('[data-heading]');
  if (docBtn) openSheet(sheetForContext('document', { docId: docBtn.dataset.doc }));
  else if (folderBtn) openSheet(sheetForContext('folder', { folderId: folderBtn.dataset.folder }));
  else if (tocBtn) openSheet(sheetForContext('toc', { heading: tocBtn.dataset.heading }));
  else openSheet(sheetForContext('empty'));
}, { anyTouch: true });
```

Then replace exactly:

```js
sidebarList.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || state.size !== 'large' || sideDrag) return;
```

with:

```js
sidebarList.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || e.pointerType === 'pen') return;
  if (e.button !== 0 || state.size !== 'large' || sideDrag) return;
```

- VERIFY: `Select-String -Path src\js\app.js -Pattern 'opts\.anyTouch' | Select-Object -First 1 | ForEach-Object { 'longpress=ok' }` -> expected: `longpress=ok`

### [x] Step 7 - Touch CSS: callout, selection, 44 px targets, visible reveal (style.css)

- File: `src/style.css` (modify)
- Change: Replace exactly:

```css
.folder-more:hover{background:var(--hover);color:var(--ink)}
```

with:

```css
.folder-more:hover{background:var(--hover);color:var(--ink)}
@media (hover: none), (pointer: coarse){
  .doc-row,.folder-row{min-height:44px;touch-action:manipulation;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  .trash-link,.folder-more{min-height:44px}
  .folder-more{width:44px}
  .sidebar-reveal{opacity:1 !important;transform:translate(0,-50%) !important;pointer-events:auto !important}
}
```

- VERIFY: `Select-String -Path src\style.css -Pattern 'webkit-touch-callout' | Select-Object -First 1 | ForEach-Object { 'touchcss=ok' }` -> expected: `touchcss=ok`

### [x] Step 8 - Self-check script for touch and folder management

- File: `tests/md9-touch.test.mjs` (create)
- Change: Create the file with exactly this content:

```js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('src/index.html');
const css = read('src/style.css');
const app = read('src/js/app.js');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('bouton nouveau dossier', html.includes('id="newFolderBtn"') && app.includes('newFolderBtn.addEventListener'));
check('bouton actions dossier', app.includes('data-folder-more=') && css.includes('.folder-more{') && css.includes('.folder-line{'));
check('appui long tactile', app.includes('opts.anyTouch') && app.includes('{ anyTouch: true }'));
check('feuille vide tactile', app.includes("sheetForContext('empty')"));
check('glisser souris seulement', app.includes("if (e.pointerType === 'touch' || e.pointerType === 'pen') return;"));
check('renommage persiste', app.includes('renameDoc(id, newName)') && app.includes('renameFolder(id, newName)') && app.includes('async function renameDoc(docId, newTitle)') && app.includes('async function renameFolder(folderId, newTitle)'));
check('css tactile', css.includes('-webkit-touch-callout:none') && css.includes('touch-action:manipulation') && css.includes('(pointer: coarse)'));

if (failures > 0) {
  console.log('md9-touch: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-touch: OK (' + total + ' controles)');
```

- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (7 controles)`

### [x] Step 9 - Regression tests

- File: (no file changed)
- Change: Run the existing test scripts.
- VERIFY: `node tests/md9-sidebar.test.mjs` -> expected: `md9-sidebar: OK (8 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `npm test --silent` -> expected: `prototype: OK`

## Definition of done
- [ ] Touch long-press opens the context sheet on every size; empty area opens the `empty` sheet (Nouveau dossier).
- [ ] Desktop long-press drag stays mouse-only.
- [ ] Visible "+ Nouveau dossier" button and per-folder action button opening the folder menu.
- [ ] Inline double-click rename persists via `renameDoc(id, newTitle)` / `renameFolder(id, newTitle)`.
- [ ] Touch CSS present (callout, selection, 44 px targets, visible reveal handle).
- [ ] `node tests/md9-touch.test.mjs` -> `md9-touch: OK (7 controles)`, existing tests green.

## Blockers
(empty - the executor fills this section)
