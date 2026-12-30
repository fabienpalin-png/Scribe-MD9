# Plan 015 - Colonne gauche : 4 fonctionnalites avancees

Status: DONE

## Goal
1. Double-clic sur un document ou un dossier de la colonne gauche = renommage en ligne (Entree valide, Echap annule, clic hors champ annule).
2. Appui long 500 ms sur un document en bureau = glisser-deposer vers un dossier (surbrillance de la cible, depot = moveDoc).
3. Le clic droit sur un document propose deja "Historique" (open-history-doc) : verifie par test, aucune modification.
4. La poignee de reouverture au survol du bord gauche se declenche a 12 px et les transitions passent a 180 ms.

## Context
- ScribeMD 9.0.0 (MD9/v1). UI statique : `src/index.html`, `src/js/app.js` (IIFE navigateur, non importable sous Node), `src/style.css`.
- Tests existants : `npm test --silent` = `node tests/prototype.test.mjs` -> `prototype: OK (226 controles)`.
- Tests de coquille : `node tests/md9-shell.test.mjs` -> `md9-shell: OK` (verifie des extraits de app.js et style.css).
- Deja present dans HEAD : ctxItems('document') item `Historique` action `open-history-doc` (ligne ~2224) ; `workspace` pointermove `nearLeft` (ligne ~1200) ; `sidebar-resizer` (largeur, double-clic = largeur par defaut, repli si < seuil) ; `moveDoc(docId, targetFolder)`.
- La ligne d'ancrage `sidebarScrim.addEventListener('click', () => { state.drawerOpen = false; applyChrome(); });` est unique dans `src/js/app.js` (ligne 778).

## Files allowed
- modify: `src/js/app.js`
- modify: `src/style.css`
- create: `tests/md9-sidebar.test.mjs`

## Out of scope
- `src/index.html`, les autres fichiers `src/js/*.js`, `tests/*.test.mjs` existants, tout autre fichier.

## Steps

### [x] Step 1 - Renommage en ligne par double-clic (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement ce bloc :

```js
  const rect = sidebarList.getBoundingClientRect();
  return openContextMenu('empty', Math.max(e.clientX, rect.left + 24), Math.max(e.clientY, rect.top + 40), {});
});

sidebarScrim.addEventListener('click', () => { state.drawerOpen = false; applyChrome(); });
```

par ce bloc (le bloc existant est conserve, le nouveau code est insere avant `sidebarScrim`) :

```js
  const rect = sidebarList.getBoundingClientRect();
  return openContextMenu('empty', Math.max(e.clientX, rect.left + 24), Math.max(e.clientY, rect.top + 40), {});
});

/* Renommage en ligne par double-clic */
sidebarList.addEventListener('dblclick', (e) => {
  const src = e.target.closest('.doc-row, .folder-row');
  if (!src) return;
  const isDoc = src.classList.contains('doc-row');
  const id = isDoc ? src.dataset.doc : src.dataset.folder;
  if (!id) return;
  const row = sidebarList.querySelector(isDoc ? '.doc-row[data-doc="' + id + '"]' : '.folder-row[data-folder="' + id + '"]') || src;
  if (row.querySelector('.rename-input')) return;
  const label = row.querySelector('.doc-label') || row.querySelector('.folder-name');
  if (!label) return;
  e.preventDefault();
  e.stopPropagation();
  const oldName = label.textContent;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'rename-input';
  input.value = oldName;
  input.setAttribute('aria-label', 'Nouveau nom');
  label.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    const newName = input.value.trim();
    if (save && newName && newName !== oldName) {
      if (isDoc) { const d = state.docs[id]; if (d) d.title = newName; }
      else { const f = state.folders[id]; if (f) f.name = newName; }
      renderSidebar();
      if (isDoc && id === state.docId) { titleEl.textContent = newName; renderPanelContent(); updateStatus(); }
      showToast(isDoc ? 'Document renomme' : 'Dossier renomme');
    } else {
      input.replaceWith(label);
    }
  };
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
    else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
    else ev.stopPropagation();
  });
  input.addEventListener('blur', () => finish(false));
  input.addEventListener('click', (ev) => ev.stopPropagation());
  input.addEventListener('dblclick', (ev) => ev.stopPropagation());
});

sidebarScrim.addEventListener('click', () => { state.drawerOpen = false; applyChrome(); });
```

- VERIFY: `Select-String -Path src\js\app.js -Pattern "addEventListener\('dblclick', \(e\) => \{" | Select-Object -First 1 | ForEach-Object { 'rename=ok' }` -> expected: `rename=ok`

### [x] Step 2 - Styles du champ de renommage (style.css)

- File: `src/style.css` (modify)
- Change: Remplacer exactement cette ligne :

```css
.doc-row .doc-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
```

par ces deux lignes :

```css
.doc-row .doc-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
.rename-input{flex:1;min-width:0;width:100%;font:inherit;color:var(--ink);background:#fff;border:1px solid #c4c4bd;border-radius:6px;padding:1px 6px;outline:none;box-shadow:0 0 0 2px var(--highlight)}
```

- VERIFY: `Select-String -Path src\style.css -Pattern '^\.rename-input\{' | Select-Object -First 1 | ForEach-Object { 'rename-css=ok' }` -> expected: `rename-css=ok`

### [x] Step 3 - Appui long 500 ms et glisser-deposer bureau (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement cette ligne :

```js
sidebarScrim.addEventListener('click', () => { state.drawerOpen = false; applyChrome(); });
```

par ce bloc (le nouveau code est insere avant la ligne existante, qui est conservee) :

```js
/* Glisser-deposer par appui long (bureau) */
let sidePressTimer = null;
let sidePressRow = null;
let sidePressStart = { x: 0, y: 0 };
let sideDrag = null;

function cancelSidePress() {
  if (sidePressTimer) { clearTimeout(sidePressTimer); sidePressTimer = null; }
  sidePressRow = null;
}

function startSideDrag(row, x, y) {
  const rect = row.getBoundingClientRect();
  sideDrag = { id: row.dataset.doc, row: row, offsetX: x - rect.left, offsetY: y - rect.top };
  row.classList.add('drag-ghost');
  row.style.position = 'fixed';
  row.style.left = rect.left + 'px';
  row.style.top = rect.top + 'px';
  row.style.width = rect.width + 'px';
  row.style.zIndex = '1000';
  row.style.pointerEvents = 'none';
}

function moveSideDrag(e) {
  if (!sideDrag) return;
  sideDrag.row.style.left = (e.clientX - sideDrag.offsetX) + 'px';
  sideDrag.row.style.top = (e.clientY - sideDrag.offsetY) + 'px';
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const folder = under && under.closest ? under.closest('.folder-row') : null;
  sidebarList.querySelectorAll('.folder-row.drop-target').forEach((f) => f.classList.remove('drop-target'));
  if (folder) folder.classList.add('drop-target');
}

function endSideDrag(e, cancelled) {
  if (!sideDrag) return;
  const d = sideDrag;
  sideDrag = null;
  d.row.classList.remove('drag-ghost');
  d.row.style.position = '';
  d.row.style.left = '';
  d.row.style.top = '';
  d.row.style.width = '';
  d.row.style.zIndex = '';
  d.row.style.pointerEvents = '';
  sidebarList.querySelectorAll('.folder-row.drop-target').forEach((f) => f.classList.remove('drop-target'));
  if (cancelled) return;
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const folder = under && under.closest ? under.closest('.folder-row') : null;
  if (!folder) return;
  const target = folder.dataset.folder;
  const doc = state.docs[d.id];
  if (doc && doc.folder !== target) moveDoc(d.id, target);
}

sidebarList.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || state.size !== 'large' || sideDrag) return;
  if (e.target.closest('.rename-input')) return;
  const row = e.target.closest('.doc-row');
  if (!row) return;
  cancelSidePress();
  sidePressRow = row;
  sidePressStart = { x: e.clientX, y: e.clientY };
  sidePressTimer = setTimeout(() => {
    sidePressTimer = null;
    if (sidePressRow === row && !sideDrag) startSideDrag(row, sidePressStart.x, sidePressStart.y);
  }, 500);
});
sidebarList.addEventListener('pointermove', (e) => {
  if (sideDrag) { moveSideDrag(e); return; }
  if (sidePressTimer && sidePressRow) {
    if (Math.abs(e.clientX - sidePressStart.x) > 8 || Math.abs(e.clientY - sidePressStart.y) > 8) cancelSidePress();
  }
});
document.addEventListener('pointerup', (e) => {
  cancelSidePress();
  if (sideDrag) endSideDrag(e, false);
});
document.addEventListener('pointercancel', (e) => {
  cancelSidePress();
  if (sideDrag) endSideDrag(e, true);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sideDrag) { cancelSidePress(); endSideDrag(null, true); }
});

sidebarScrim.addEventListener('click', () => { state.drawerOpen = false; applyChrome(); });
```

- VERIFY: `Select-String -Path src\js\app.js -Pattern 'sidePressTimer = setTimeout\(' | Select-Object -First 1 | ForEach-Object { 'drag=ok' }` -> expected: `drag=ok`

### [x] Step 4 - Styles etat glisser et cible de depot (style.css)

- File: `src/style.css` (modify)
- Change: Remplacer exactement cette ligne :

```css
.doc-row.selected{background:var(--active);font-weight:500}
```

par ces trois lignes :

```css
.doc-row.selected{background:var(--active);font-weight:500}
.doc-row.drag-ghost{opacity:.72;cursor:grabbing;border-radius:8px;background:var(--active);box-shadow:0 6px 18px rgba(0,0,0,.18)}
.folder-row.drop-target{background:var(--active);outline:2px solid #c4c4bd;outline-offset:-2px}
```

- VERIFY: `Select-String -Path src\style.css -Pattern '^\.folder-row\.drop-target\{' | Select-Object -First 1 | ForEach-Object { 'drop-css=ok' }` -> expected: `drop-css=ok`

### [x] Step 5 - Poignee de reouverture : seuil 12 px (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    const nearLeft = (e.clientX - r.left) <= 42 && e.clientX >= r.left && inY;
```

par :

```js
    const nearLeft = (e.clientX - r.left) <= 12 && e.clientX >= r.left && inY;
```

- VERIFY: `Select-String -Path src\js\app.js -Pattern '<= 12 && e\.clientX >= r\.left && inY' | Select-Object -First 1 | ForEach-Object { 'hover=ok' }` -> expected: `hover=ok`

### [x] Step 6 - Transition de la poignee a 180 ms (style.css)

- File: `src/style.css` (modify)
- Change: Remplacer exactement :

```css
  opacity:0;transform:translate(-8px,-50%);pointer-events:none;transition:opacity .14s ease,transform .14s ease;
```

par :

```css
  opacity:0;transform:translate(-8px,-50%);pointer-events:none;transition:opacity .18s ease,transform .18s ease;
```

- VERIFY: `Select-String -Path src\style.css -Pattern 'transition:opacity \.18s ease,transform \.18s ease' | Select-Object -First 1 | ForEach-Object { 'trans-css=ok' }` -> expected: `trans-css=ok`

### [x] Step 7 - Test auto-verif de la colonne gauche

- File: `tests/md9-sidebar.test.mjs` (create)
- Change: Creer le fichier avec exactement ce contenu (auto-check : 8 assertions + 2 cas limites : seuil 12 et absence de marqueur) :

```js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const app = read('src/js/app.js');
const css = read('src/style.css');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('renommage double-clic', app.includes("sidebarList.addEventListener('dblclick', (e) => {") && app.includes("input.className = 'rename-input'") && app.includes("ev.key === 'Enter'") && app.includes("ev.key === 'Escape'"));
check('renommage inline css', css.includes('.rename-input{'));
check('glisser appui long 500 ms', app.includes('sidePressTimer = setTimeout(() => {') && app.includes('}, 500);'));
check('glisser etat fantome', app.includes("row.classList.add('drag-ghost')") && css.includes('.doc-row.drag-ghost{'));
check('cible de depot', app.includes("folder.classList.add('drop-target')") && css.includes('.folder-row.drop-target{'));
check('historique clic droit', app.includes("{ label: 'Historique', action: 'open-history-doc', payload: { docId } }"));
check('survol 12 px', app.includes('(e.clientX - r.left) <= 12') && !app.includes('(e.clientX - r.left) <= 42'));
check('transition 180 ms', css.includes('transition:opacity .18s ease,transform .18s ease'));

if (failures > 0) {
  console.log('md9-sidebar: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-sidebar: OK (' + total + ' controles)');
```

- VERIFY: `node tests/md9-sidebar.test.mjs | Select-String -Pattern '^md9-sidebar: OK \(8 controles\)' | ForEach-Object { 'md9-sidebar: OK (8 controles)' }` -> expected: `md9-sidebar: OK (8 controles)`

### [x] Step 8 - Non-regression de la suite existante

- File: (aucun fichier modifie)
- Change: Lancer la suite de tests existante et la verification de syntaxe.
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Double-clic sur document ou dossier : champ en ligne, Entree valide, Echap annule, clic hors champ annule.
- [ ] Appui long 500 ms sur un document en bureau = deplacer, dossier cible surligne, depot sur un dossier = moveDoc.
- [ ] Clic droit sur un document : entree Historique existante (open-history-doc), couverte par le test.
- [ ] Poignee de reouverture au survol du bord gauche a 12 px, transition 180 ms.
- [ ] `node tests/md9-sidebar.test.mjs` -> `md9-sidebar: OK (8 controles)`, `node tests/md9-shell.test.mjs` -> `md9-shell: OK`, `npm test --silent` -> `prototype: OK`.

## Blockers

(vide - l'executeur remplit cette section)
