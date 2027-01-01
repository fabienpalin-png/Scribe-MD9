# Plan 024 - Menu principal reconstruit en deux colonnes

Status: DONE

## Goal
Rebuild ScribeMD 9 main menu into a two-column layout per CHARTE.md §6.5 with flying submenus (Import, Export, Appearance, Settings) and a logo dropdown menu (10 link slots), preserving existing runAction cases and passing all tests.

## Context
- ScribeMD 9 v9.0.0, ES module `src/js/app.js` (7187 lines), no build step
- Tests: `npm test --silent` (prototype 226 checks), `node tests/md9-shell.test.mjs`, `node tests/md9-touch.test.mjs`
- Current menu uses `mainMenuGroups()` returning flat array; needs `{left: [...], right: [...]}`
- `renderMainMenu()` builds `.menu.main-menu`; must wrap columns in `.menu-col-left`/`.menu-col-right`
- `positionMainMenu()` uses `submenuWidth = 176` → change to 240; add `positionLogoMenu()` for brand
- `runAction` needs 21 new cases; existing cases must remain
- State gains `logoLinks` (10 items), `realSidecarImages`, `logoMenuOpen`
- CHARTE §6.5: white bg, 2px gold top border, vertical separators 1px #EFECE6, 28px col padding, 26px italic headers

## Files allowed
- create: plans/025-check.mjs
- modify: src/js/app.js, src/index.html, src/style.css, src/charte.css, tests/md9-shell.test.mjs

## Out of scope
- Settings panes reorganization (plan 2/3)
- History in right panel (plan 3/3)
- Review panel, comment icon, mini-site logo/header background

## Steps

### [x] Step 1 - Create self-check script
- File: `plans/025-check.mjs` (create)
- Change: Create the verification script with 8 assertions. It reads source files, normalizes CRLF, and prints `CHECK-025: N/8`.
```js
// Self-check for plan 024 - menu principal 2 colonnes
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const norm = (s) => s.replace(/\r\n/g, '\n');
const read = (rel) => norm(fs.readFileSync(path.join(root, rel), 'utf8'));
const appJs = read('src/js/app.js');
const css = read('src/style.css');
const charte = read('src/charte.css');
const html = read('src/index.html');

let pass = 0, fail = 0;
function assert(name, fn) {
  try { fn(); console.log('  OK ' + name); pass++; }
  catch (e) { console.log('  FAIL ' + name + ': ' + e.message); fail++; }
}

assert('labels A', () => {
  for (const s of ['Analyse & Rechercher et remplacer', 'Dictionnaire & Correction orthographique', 'Exporter .md ou .docx', 'Commentaires à côté du .md', 'Images à côté du .md']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('labels B', () => {
  for (const s of ['Largeur de colonne par défaut', 'Mode machine à écrire', 'Lien de relecture', 'Lien logo (10 emplacements)', 'Connexion et synchronisation', 'Mini-site']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('actions A', () => {
  for (const s of ['panel-dictionnaire', 'toggle-sidecar-images', 'toggle-typewriter', 'toggle-autosave']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('actions B', () => {
  for (const s of ['conn-recevoir', 'link-mini-site', 'pref-theme']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('logo menu', () => {
  for (const s of ['logoLinks', 'ui_logo_links', 'logoMenu']) {
    if (!appJs.includes(s)) throw new Error('missing ' + s);
  }
});
assert('css columns', () => {
  const all = css + charte;
  if (!all.includes('menu-col')) throw new Error('missing menu-col');
  if (!all.includes('logo-menu')) throw new Error('missing logo-menu');
});
assert('html logoMenu + version', () => {
  if (!html.includes('id="logoMenu"')) throw new Error('missing #logoMenu');
  if (!html.includes('style.css?v=9.0.7')) throw new Error('missing style.css bump');
  if (!html.includes('app.js?v=9.0.7')) throw new Error('missing app.js bump');
});
assert('edge cases', () => {
  if (!appJs.includes('state.trash.length')) throw new Error('missing trash counter');
  if (!/data-size="small"[^{}]*\.main-menu[^{}]*\{[^{}]*grid-template-columns:\s*1fr/.test(css)) throw new Error('missing small 1-column rule');
});
console.log('CHECK-025: ' + pass + '/' + (pass + fail));
process.exit(fail > 0 ? 1 : 0);
```
- VERIFY: `node plans\025-check.mjs` → expected: `CHECK-025: 0/8`

### [x] Step 2 - Add logoMenu element and bump versions in index.html
- File: `src/index.html` (modify)
- Change: Add `<div id="logoMenu" class="menu-popover logo-menu-pop" hidden></div>` after `#menuPopover` (line 242). Bump `style.css?v=9.0.6` → `style.css?v=9.0.7` (line 8) and `js/app.js?v=9.0.6` → `js/app.js?v=9.0.7` (line 507).
```html
    <div id="menuPopover" class="menu-popover" hidden></div>
    <div id="logoMenu" class="menu-popover logo-menu-pop" hidden></div>
    <div id="ctxLayer" class="ctx-layer" hidden></div>
```
```html
<link rel="stylesheet" href="style.css?v=9.0.7">
```
```html
<script type="module" src="js/app.js?v=9.0.7"></script>
```
- VERIFY: `node plans\025-check.mjs` → expected: `CHECK-025: 1/8`

### [x] Step 3 - Rewrite mainMenuGroups() for two-column structure
- File: `src/js/app.js` (modify)
- Change: Replace the entire `mainMenuGroups()` function (lines 2759-2792) with the new version returning `{ left, right }` containing exact labels, submenus, checked states, and separators. Right column uses submenu-trigger items (`submenu` key) and action items.
```js
function mainMenuGroups() {
  const sidecar = !!state.realSidecar;
  const sidecarImages = state.realSidecarImages !== false;
  const left = [
    { label: 'Fichier', items: [
      { label: 'Nouveau document', shortcut: scLabel('new-doc'), action: 'new-doc' },
      { label: 'Nouveau dossier', action: 'new-folder' },
      { label: 'Enregistrer', shortcut: scLabel('save'), action: 'save' },
      { label: 'Importer', key: 'import', submenu: [
        { label: 'Importer un fichier…', action: 'import' }, { sep: true },
        { label: 'Commentaires à côté du .md', action: 'toggle-sidecar-comments', checked: sidecar },
        { label: 'Images à côté du .md', action: 'toggle-sidecar-images', checked: sidecarImages }
      ] },
      { label: 'Exporter .md ou .docx', key: 'export', submenu: [
        { label: 'Markdown (.md)', action: 'export-md' }, { label: 'Word (.docx)', action: 'export-docx' }, { sep: true },
        { label: 'Commentaires à côté du .md', action: 'toggle-sidecar-comments', checked: sidecar },
        { label: 'Images à côté du .md', action: 'toggle-sidecar-images', checked: sidecarImages }, { sep: true },
        { label: 'Exporter… (tous formats)', action: 'export' }
      ] },
      { label: 'Corbeille (' + state.trash.length + ')', action: 'trash' },
      { label: 'Historique', action: 'history' }
    ] },
    { sep: true },
    { label: 'Écrire', items: [
      { label: 'Analyse & Rechercher et remplacer', action: 'panel-analyse' },
      { label: 'Relecture', action: 'panel-relecture' },
      { label: 'Lien de relecture', action: 'review-link' },
      { label: 'Dictionnaire & Correction orthographique', action: 'panel-dictionnaire' }
    ] }
  ];
  const right = [
    { label: 'Apparence', key: 'appearance', submenu: [
      { header: 'Affichage' },
      { label: 'Interligne', action: 'pref-interligne' }, { label: 'Police', action: 'pref-police' },
      { label: 'Taille du texte', action: 'pref-taille' }, { label: 'Largeur de la page', action: 'pref-largeur' },
      { label: 'Largeur de colonne par défaut', action: 'pref-colonne' }, { sep: true },
      { header: 'Interface' },
      { label: 'Mode machine à écrire', action: 'toggle-typewriter', checked: !!state.typewriter },
      { label: 'Mode zen', action: 'zen', checked: !!state.zen },
      { label: 'Mode clair', action: 'theme-light', checked: state.theme !== 'dark' },
      { label: 'Mode sombre', action: 'theme-dark', checked: state.theme === 'dark' },
      { label: 'Thème… (choix à import)', action: 'pref-theme' }
    ] },
    { sep: true },
    { label: 'Paramètre', key: 'settings', submenu: [
      { header: 'Sauvegarde' },
      { label: 'Enregistrement automatique', action: 'toggle-autosave', checked: state.autosave !== false },
      { label: 'Dossier local — \\Documents\\ScribeMD 9', action: 'pref-fichiers' },
      { label: "Données de l'application — Exporter (JSON)", action: 'data-export' },
      { label: 'Restaurer un export', action: 'data-restore' }, { sep: true },
      { header: 'Paramètre' },
      { label: 'Raccourcis clavier', action: 'pref-raccourcis' },
      { label: 'Raccourcis header', action: 'pref-raccourcis-header' },
      { label: 'Lien logo (10 emplacements)', action: 'pref-logo-links' }, { sep: true },
      { header: 'Connexion et synchronisation' },
      { label: 'Gestion', action: 'pref-sync' }, { label: 'État', action: 'pref-sync' },
      { label: 'Serveur cloud', action: 'pref-sync' }, { label: 'E-mail', action: 'pref-sync' },
      { label: 'Lien reçu (ou code)', action: 'pref-sync' }, { label: 'Administration', action: 'pref-sync' },
      { label: 'Recevoir un lien', action: 'conn-recevoir' }, { label: 'Se connecter', action: 'conn-connect' },
      { label: 'Déconnecter', action: 'conn-disconnect' }, { label: 'Synchroniser', action: 'conn-sync' },
      { label: 'Mes appareils', action: 'conn-devices' }
    ] },
    { sep: true },
    { label: 'Aide', action: 'help' },
    { sep: true },
    { label: 'À propos', key: 'about', submenu: [
      { label: 'Mini-site', action: 'link-mini-site' }, { label: 'Mise à jour', action: 'pref-apropos' }
    ] }
  ];
  return { left: left, right: right };
}
```
- VERIFY: `node plans\025-check.mjs` → expected: `CHECK-025: 5/8`

### [x] Step 4 - Rewrite renderMainMenu() and positionMainMenu(); add positionLogoMenu()
- File: `src/js/app.js` (modify)
- Change: 
  1. Replace `renderMainMenu()` (lines 2795-2800) to build two `.menu-col` wrappers using a helper `colHtml()`.
  2. In `positionMainMenu()` (line 2813), change `submenuWidth = 176` → `240` and fallback width `326` → `680`.
  3. Add new `positionLogoMenu()` function after `positionMainMenu()`.
```js
function renderMainMenu() {
  const groups = mainMenuGroups();
  const colHtml = (list) => list.map((g) => {
    if (g.sep) return '<div class="menu-sep"></div>';
    if (g.submenu) return menuItemsHtml([g]);
    if (g.action && !g.items) return menuItemsHtml([g]);
    return '<div class="menu-group-label">' + esc(g.label) + '</div>' + menuItemsHtml(g.items || []);
  }).join('');
  menuPopover.innerHTML = '<div class="menu main-menu" role="menu" aria-label="Menu principal">' +
    '<div class="menu-col menu-col-left">' + colHtml(groups.left) + '</div>' +
    '<div class="menu-col menu-col-right">' + colHtml(groups.right) + '</div>' +
    '</div>';
}
```
```js
function positionMainMenu() {
  const pop = menuPopover;
  const menu = pop.querySelector('.main-menu');
  if (!menu) return;
  if (state.size === 'small') { pop.style.left = ''; pop.style.right = ''; pop.style.top = ''; pop.style.bottom = ''; menu.style.maxHeight = ''; return; }
  const appRect = app.getBoundingClientRect();
  const btnRect = menuBtn.getBoundingClientRect();
  const w = menu.offsetWidth || 680;
  const h = menu.offsetHeight || 520;
  const left = clamp(btnRect.right - appRect.left - w - 4, 8, appRect.width - w - 8);
  const top = clamp(btnRect.bottom - appRect.top + 6, 8, Math.max(8, appRect.height - h - 8));
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  menu.style.maxHeight = Math.max(140, Math.floor(appRect.height - top - 8)) + 'px';
  const submenuWidth = 240;
  const submenuRight = left + w + submenuWidth;
  pop.classList.toggle('submenu-below', submenuRight > appRect.right - 8);
}
```
```js
function positionLogoMenu() {
  const pop = logoMenu;
  const menu = pop.querySelector('.logo-menu');
  if (!menu) return;
  const appRect = app.getBoundingClientRect();
  const brandEl = document.querySelector('.brand');
  if (!brandEl) return;
  const brandRect = brandEl.getBoundingClientRect();
  const w = menu.offsetWidth || 260;
  const h = menu.offsetHeight || 400;
  const left = clamp(brandRect.left - appRect.left, 8, Math.max(8, appRect.width - w - 8));
  const top = clamp(brandRect.bottom - appRect.top + 6, 8, Math.max(8, appRect.height - h - 8));
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
  menu.style.maxHeight = Math.max(140, Math.floor(appRect.height - top - 8)) + 'px';
}
```
- VERIFY: `node plans\025-check.mjs` → expected: `CHECK-025: 5/8`

### [x] Step 5 - Add new runAction cases
- File: `src/js/app.js` (modify)
- Change: Insert the following block immediately after the line `case 'help': openHelp(); break;` (around line 3570) inside the `runAction` switch.
```js
    case 'panel-dictionnaire': openPanel('dictionnaire'); break;
    case 'toggle-sidecar-comments':
      state.realSidecar = !state.realSidecar;
      { const el = document.getElementById('setSidecar'); if (el) el.checked = state.realSidecar; }
      storage.setSetting('sidecarComments', String(state.realSidecar)).catch(function () {});
      showToast(state.realSidecar ? 'Commentaires à côté du .md activés' : 'Commentaires à côté du .md désactivés');
      break;
    case 'toggle-sidecar-images':
      state.realSidecarImages = state.realSidecarImages === false;
      { const el = document.getElementById('setSidecarImages'); if (el) el.checked = state.realSidecarImages; }
      storage.setSetting('sidecarImages', String(state.realSidecarImages)).catch(function () {});
      showToast(state.realSidecarImages ? 'Images à côté du .md activées' : 'Images à côté du .md désactivées');
      break;
    case 'toggle-typewriter':
      state.typewriter = !state.typewriter;
      applyChrome();
      { const el = document.getElementById('setTypewriter'); if (el) el.checked = state.typewriter; }
      storage.setSetting('ui_recenterCursor', String(state.typewriter)).catch(function () {});
      showToast(state.typewriter ? 'Mode machine à écrire activé' : 'Mode machine à écrire désactivé');
      break;
    case 'toggle-autosave':
      state.autosave = !state.autosave;
      { const el = document.getElementById('setAutosave'); if (el) el.checked = state.autosave; }
      storage.setSetting('ui_autosave', String(state.autosave)).catch(function () {});
      updateStatus();
      showToast(state.autosave ? 'Enregistrement automatique activé' : 'Enregistrement automatique désactivé');
      break;
    case 'pref-interligne': case 'pref-police': case 'pref-taille': case 'pref-largeur': case 'pref-colonne':
      openSettings('ecriture'); break;
    case 'pref-theme': openSettings('apparence'); break;
    case 'pref-fichiers': openSettings('fichiers'); break;
    case 'data-export': { const b = document.getElementById('real-export-all'); if (b) b.click(); break; }
    case 'data-restore': { const b = document.getElementById('real-import-all'); if (b) b.click(); break; }
    case 'pref-raccourcis': case 'pref-raccourcis-header': case 'pref-logo-links':
      openSettings('raccourcis'); break;
    case 'pref-sync': openSettings('synchronisation'); break;
    case 'conn-recevoir': { const b = document.getElementById('real-cloud-request'); if (b) b.click(); showToast('Recevoir un lien'); break; }
    case 'conn-connect': { const b = document.getElementById('real-cloud-connect'); if (b) b.click(); break; }
    case 'conn-disconnect': { const b = document.getElementById('real-cloud-disconnect'); if (b) b.click(); break; }
    case 'conn-sync': { const b = document.getElementById('real-cloud-sync'); if (b) b.click(); break; }
    case 'conn-devices': { const b = document.getElementById('real-cloud-devices'); if (b) b.click(); break; }
    case 'link-mini-site': window.open('https://arts-vivants.fr/jeux/MD9/', '_blank', 'noopener'); break;
    case 'pref-apropos': openSettings('apropos'); break;
```
- VERIFY: `node plans\025-check.mjs` → expected: `CHECK-025: 5/8`

### [x] Step 6 - Add logo menu state, rendering, and settings persistence
- File: `src/js/app.js` (modify)
- Change:
  1. Add `const logoMenu = $('#logoMenu');` after `const menuPopover = $('#menuPopover');` (line 63).
  2. Add to `state` object (after `mainMenuOpen: false,` line 438): `logoMenuOpen: false, logoLinks: [], realSidecarImages: true,`
  3. Add `defaultLogoLinks()`, `renderLogoMenu()`, `openLogoMenu()`, `closeLogoMenu()`, `toggleLogoMenu()`, `logoMenuClick()` functions after `closeMainMenu()`.
  4. In `loadRealSettings()` (after line 6288 reading sidecar), add loading `realSidecarImages` and `logoLinks` from storage.
```js
const logoMenu = $('#logoMenu');
```
```js
    // État
    const state = {
      // ... existing lines up to mainMenuOpen: false,
      mainMenuOpen: false,
      logoMenuOpen: false,
      logoLinks: [],
      realSidecarImages: true,
      ctx: null,
      // ... rest unchanged
    };
```
```js
function defaultLogoLinks() {
  const arr = [
    { label: 'Mini-site', url: 'https://arts-vivants.fr/jeux/MD9/' },
    { label: 'Code source (GitHub)', url: 'https://github.com/fabienpalin-png/Scribe-MD9' }
  ];
  for (let i = 2; i < 10; i++) arr.push({ label: 'Emplacement libre', url: '' });
  return arr;
}

function renderLogoMenu() {
  const links = Array.isArray(state.logoLinks) && state.logoLinks.length === 10 ? state.logoLinks : defaultLogoLinks();
  state.logoLinks = links;
  const html = links.map((lk, i) => {
    const hint = lk.url ? 'ouvrir' : 'libre';
    return '<button type="button" class="menu-item logo-link" data-logo-index="' + i + '"><span class="mi-text">' + esc(lk.label) + '</span><span class="mi-shortcut">' + hint + '</span></button>';
  }).join('');
  logoMenu.innerHTML = '<div class="menu logo-menu" role="menu" aria-label="Menu du logo">' + html + '</div>';
}

function openLogoMenu() {
  closeMainMenu(); closeContextMenu(); closeSlash(); closeSheet(); closePalette();
  state.logoMenuOpen = true;
  renderLogoMenu();
  logoMenu.hidden = false;
  positionLogoMenu();
}

function closeLogoMenu() {
  state.logoMenuOpen = false;
  logoMenu.hidden = true;
  logoMenu.innerHTML = '';
}

function toggleLogoMenu() {
  if (state.logoMenuOpen) closeLogoMenu(); else openLogoMenu();
}

function logoMenuClick(e) {
  const btn = e.target.closest('[data-logo-index]');
  if (!btn) return;
  e.preventDefault(); e.stopPropagation();
  const idx = parseInt(btn.dataset.logoIndex, 10) || 0;
  const lk = (state.logoLinks || [])[idx];
  if (lk && lk.url) {
    window.open(lk.url, '_blank', 'noopener');
  } else {
    showToast('Emplacement libre — à configurer dans Réglages > Raccourcis > Lien logo');
  }
  closeLogoMenu();
}

logoMenu.addEventListener('click', logoMenuClick);
```
```js
    state.realSidecarImages = (await storage.getSetting('sidecarImages', 'true')) !== 'false';
    try {
      const rawLogo = await storage.getSetting('ui_logo_links', '');
      const parsed = rawLogo ? JSON.parse(rawLogo) : null;
      state.logoLinks = Array.isArray(parsed) && parsed.length === 10 ? parsed : defaultLogoLinks();
    } catch (e) { state.logoLinks = defaultLogoLinks(); }
```
- VERIFY: `node plans\025-check.mjs` → expected: `CHECK-025: 6/8`

### [x] Step 7 - Add logo menu event hooks (brand click, Escape, outside click)
- File: `src/js/app.js` (modify)
- Change:
  1. After `menuBtn.addEventListener('click', ...)` (line 5459), add brand click handler.
  2. In `handleEscape()` (after line 5355), add logo menu check before mainMenuOpen check.
  3. In outside click handler (line 5438), add logo menu close condition.
  4. In `closeAllTransient()` (line 5350), add `closeLogoMenu();` call.
```js
document.querySelector('.brand').addEventListener('click', (e) => {
  if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); toggleLogoMenu(); }
});
```
```js
function handleEscape() {
  if (state.sheet) { closeSheet(); return; }
  if (state.ctx) { closeContextMenu(); return; }
  if (state.logoMenuOpen) { closeLogoMenu(); return; }
  if (state.mainMenuOpen) { closeMainMenu(); return; }
  // ... rest unchanged
}
```
```js
document.addEventListener('click', (e) => {
  if (!e.target.closest('#syncWrap')) syncWrap.classList.remove('tip-open');
  if (state.inspectorOpen && !e.target.closest('#figureInspector') && !e.target.closest('.doc-figure')) closeFigureInspector();
  if (state.mainMenuOpen && !e.target.closest('#menuPopover') && !e.target.closest('#menuBtn')) closeMainMenu();
  if (state.logoMenuOpen && !e.target.closest('#logoMenu') && !e.target.closest('.brand')) closeLogoMenu();
  // ... rest unchanged
}
```
```js
function closeAllTransient() {
  closeMainMenu(); closeContextMenu(); closeSlash(); closePalette(); closeSettings(); closeHelp(); closeSheet(); closeTrash(); closeLogoMenu();
}
```
- VERIFY: `node plans\025-check.mjs` → expected: `CHECK-025: 6/8`

### [x] Step 8 - Update CSS for two-column menu and logo menu
- File: `src/style.css` (modify)
- Change:
  1. Replace `.main-menu{...}` (line 484) to use grid 2 columns, add `.menu-col` padding, and `.main-menu .submenu` min-width 240px.
  2. After the small-screen menu block (lines 977-980), add small-screen 1-column override.
  3. Add `.logo-menu` styles at end of menu section.
```css
.main-menu{display:grid;grid-template-columns:1fr 1fr;width:min(680px,84vw);padding:10px 0 9px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scrollbar-color:#dddcd7 transparent}
.menu-col{padding:0 28px}
.menu-col-left{border-right:1px solid #EFECE6}
.main-menu .submenu{min-width:240px}
```
```css
.stage[data-size="small"] .menu-popover .main-menu{grid-template-columns:1fr}
```
```css
.logo-menu{width:260px;padding:8px 0}
.logo-menu .menu-item{min-height:36px;padding:0 18px}
```
- File: `src/charte.css` (modify)
- Change: Add column padding rule for light theme (after line 118).
```css
:root:not([data-theme="dark"]) .main-menu .menu-col { padding: 0 28px; }
:root:not([data-theme="dark"]) .menu-col-left { border-right: 1px solid #EFECE6; }
```
- VERIFY: `node plans\025-check.mjs` → expected: `CHECK-025: 8/8`

### [x] Step 9 - Final verification: self-check and test suite
- File: (none)
- Change: Run the self-check and the test suite to confirm all passes.
- VERIFY: `node plans\025-check.mjs` → expected: `CHECK-025: 8/8`
- VERIFY: `npm test --silent` → expected: `prototype: OK (226 controles)`
- VERIFY: `node tests\md9-shell.test.mjs` → expected: `md9-shell: OK`
- VERIFY: `node tests\md9-touch.test.mjs` → expected: `md9-touch: OK`

## Definition of done
- [ ] Self-check prints `CHECK-025: 8/8`
- [ ] `npm test --silent` prints `prototype: OK (226 controles)`
- [ ] `node tests\md9-shell.test.mjs` prints `md9-shell: OK`
- [ ] `node tests\md9-touch.test.mjs` prints `md9-touch: OK`
- [ ] Menu opens with two columns, vertical separator, correct labels and submenus
- [ ] Logo click opens 10-slot dropdown with defaults
- [ ] All new runAction cases execute without error
- [ ] Small-screen mode collapses to single column

## Blockers
(empty)