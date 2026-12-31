# Plan 018 - Interface : hamburger retire, menu Parametre/Affichage, colonne droite identique a la gauche

Status: DONE

## Goal
1. Retirer les 3 barres horizontales (hamburger) a gauche du logo dans la barre du haut.
2. Renommer le groupe de menu Â« Compte Â» en Â« ParamÃ¨tre Â» et y ajouter un sous-menu Â« Affichage Â» (Mode clair, Mode sombre, RÃ©tractation automatique).
3. Rendre la gestion de la dimension de la colonne droite identique a celle de la gauche (304/240/200/460, max 40 %, poignee de reouverture a 12 px, transition 180 ms) et faire disparaitre la gauche quand la droite apparait (option RÃ©tractation automatique).

## Context
- Projet MD9/v1, ScribeMD 9. Interface : `src/index.html`, `src/style.css`, `src/js/app.js` (IIFE navigateur, non importable sous Node).
- Tests existants : `node tests/md9-shell.test.mjs`, `node tests/md9-sidebar.test.mjs`, `node tests/md9-touch.test.mjs`, `node tests/md9-anchors.test.mjs`, `npm test --silent` (prototype).
- Ne pas modifier les autres fichiers ni revenir sur les changements deja presents dans l'arbre de travail.

## Files allowed
- modify: `src/index.html`
- modify: `src/js/app.js`
- modify: `src/style.css`
- create: `tests/md9-ui.test.mjs`

## Out of scope
- Les autres modules JS, les tests existants, serveur, Tauri, version.

## Steps

### [x] Step 1 - Retirer le bouton hamburger de la barre du haut (index.html)

- File: `src/index.html` (modify)
- Change: Remplacer exactement :

```html
      <div class="topbar-left">
        <button class="icon-btn sidebar-toggle" id="sidebarToggle" type="button" aria-label="Afficher ou masquer la liste" title="Liste (Ctrl 1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
        <a class="brand" href="https://arts-vivants.fr/jeux/MD9/" target="_blank" rel="noopener" title="Ouvrir le mini-site ScribeMD 9" aria-label="ScribeMD 9 â€” ouvrir le mini-site">
```

par :

```html
      <div class="topbar-left">
        <a class="brand" href="https://arts-vivants.fr/jeux/MD9/" target="_blank" rel="noopener" title="Ouvrir le mini-site ScribeMD 9" aria-label="ScribeMD 9 â€” ouvrir le mini-site">
```

- VERIFY: `if (Select-String -Path .\src\index.html -SimpleMatch -Quiet -Pattern 'id="sidebarToggle"') { 'hamburger=present' } else { 'hamburger=removed' }` -> expected: `hamburger=removed`

### [x] Step 2 - Rendre le branchement du bouton liste tolerant a son absence (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  sidebarToggle.title = state.size === 'small' ? 'Ouvrir la liste' : (state.sidebarHidden ? 'Afficher la liste' : 'Masquer la liste');
```

par :

```js
  if (sidebarToggle) sidebarToggle.title = state.size === 'small' ? 'Ouvrir la liste' : (state.sidebarHidden ? 'Afficher la liste' : 'Masquer la liste');
```

Puis remplacer exactement :

```js
$('#sidebarToggle').addEventListener('click', (e) => { e.stopPropagation(); toggleSidebar(); });
```

par :

```js
if (sidebarToggle) sidebarToggle.addEventListener('click', (e) => { e.stopPropagation(); toggleSidebar(); });
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'if (sidebarToggle) sidebarToggle.addEventListener') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'if (sidebarToggle) sidebarToggle.title')) { 'toggle=ok' }` -> expected: `toggle=ok`

### [x] Step 3 - Etat et repli automatique optionnel (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  sidebarAutoHidden: false,
```

par :

```js
  sidebarAutoHidden: false,
  autoRetract: true,
```

Puis remplacer exactement :

```js
function autoHideSidebarForPanel() {
  if (state.size === 'small') { state.sidebarAutoHidden = false; return; }
  if (!state.sidebarHidden) {
```

par :

```js
function autoHideSidebarForPanel() {
  if (state.autoRetract === false) { state.sidebarAutoHidden = false; return; }
  if (state.size === 'small') { state.sidebarAutoHidden = false; return; }
  if (!state.sidebarHidden) {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'autoRetract: true,') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'if (state.autoRetract === false)')) { 'autoretr=ok' }` -> expected: `autoretr=ok`

### [x] Step 4 - Menu : Compte devient Parametre avec Affichage (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    { label: 'Compte', items: [
      { label: 'Connexion et synchronisation', action: 'sync' },
      { label: 'Mes appareils', action: 'devices' },
      { label: 'Aide', action: 'help' }
    ] }
```

par :

```js
    { label: 'ParamÃ¨tre', items: [
      { label: 'Affichage', key: 'display', submenu: [
        { label: 'Mode clair', action: 'theme-light', checked: state.theme !== 'dark' },
        { label: 'Mode sombre', action: 'theme-dark', checked: state.theme === 'dark' },
        { sep: true },
        { label: 'RÃ©tractation automatique', action: 'toggle-auto-retract', checked: state.autoRetract !== false }
      ] },
      { label: 'Connexion et synchronisation', action: 'sync' },
      { label: 'Mes appareils', action: 'devices' },
      { label: 'Aide', action: 'help' }
    ] }
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "label: 'ParamÃ¨tre'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "label: 'Affichage'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "action: 'theme-dark'")) { 'menu=ok' }` -> expected: `menu=ok`

### [x] Step 5 - Actions theme clair/sombre et retractation automatique (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    state.realTheme = await storage.getSetting('ui_theme', localStorage.getItem(THEME_KEY) || 'light');
    state.autosave = state.autosave !== false;
```

par :

```js
    state.realTheme = await storage.getSetting('ui_theme', localStorage.getItem(THEME_KEY) || 'light');
    state.autoRetract = (await storage.getSetting('ui_auto_retract', 'true')) !== 'false';
    state.autosave = state.autosave !== false;
```

Puis remplacer exactement :

```js
    case 'settings': openSettings('ecriture'); break;
    case 'sync': openSettings('synchronisation'); break;
```

par :

```js
    case 'settings': openSettings('ecriture'); break;
    case 'theme-light':
      state.realTheme = 'light';
      storage.setSetting('ui_theme', 'light').catch(function () {});
      applyTheme('light', { silent: true });
      showToast('Mode clair'); break;
    case 'theme-dark':
      state.realTheme = 'dark';
      storage.setSetting('ui_theme', 'dark').catch(function () {});
      applyTheme('dark', { silent: true });
      showToast('Mode sombre'); break;
    case 'toggle-auto-retract':
      state.autoRetract = state.autoRetract === false;
      storage.setSetting('ui_auto_retract', String(state.autoRetract)).catch(function () {});
      showToast(state.autoRetract ? 'RÃ©tractation automatique activÃ©e' : 'RÃ©tractation automatique dÃ©sactivÃ©e'); break;
    case 'sync': openSettings('synchronisation'); break;
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'theme-dark':") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'toggle-auto-retract':") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'ui_auto_retract')) { 'actions=ok' }` -> expected: `actions=ok`

### [x] Step 6 - Colonne droite : memes dimensions et memes seuils que la gauche (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
const PANEL_DEFAULT_WIDTH = 384;
const PANEL_MIN_WIDTH = 320;
const PANEL_CLOSE_WIDTH = 256; // en dessous : le panneau se replie
const PANEL_MAX_WIDTH = 640;
```

par :

```js
const PANEL_DEFAULT_WIDTH = 304;
const PANEL_MIN_WIDTH = 240;
const PANEL_CLOSE_WIDTH = 200; // en dessous : le panneau se replie
const PANEL_MAX_WIDTH = 460;
```

Puis remplacer exactement :

```js
  return Math.min(PANEL_MAX_WIDTH, Math.max(PANEL_MIN_WIDTH, Math.floor(base * 0.5)));
```

par :

```js
  return Math.min(PANEL_MAX_WIDTH, Math.max(PANEL_MIN_WIDTH, Math.floor(base * 0.4)));
```

Puis remplacer exactement :

```js
  const raw = clamp(d.startWidth - (e.clientX - d.startX), 160, maxPanelWidth());
```

par :

```js
  const raw = clamp(d.startWidth - (e.clientX - d.startX), 140, maxPanelWidth());
```

Puis remplacer exactement :

```js
    const nearRight = (r.right - e.clientX) <= 42 && e.clientX >= r.left && inY;
```

par :

```js
    const nearRight = (r.right - e.clientX) <= 12 && e.clientX >= r.left && inY;
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'const PANEL_DEFAULT_WIDTH = 304;') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'Math.floor(base * 0.4)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern '(r.right - e.clientX) <= 12')) { 'panelwidth=ok' }` -> expected: `panelwidth=ok`

### [x] Step 7 - Colonne droite : largeur par defaut, poignee 180 ms et onglets compacts (style.css)

- File: `src/style.css` (modify)
- Change: Remplacer exactement :

```css
  position:relative;flex:none;width:var(--panel-width,384px);min-height:0;display:flex;flex-direction:column;background:var(--bg);
```

par :

```css
  position:relative;flex:none;width:var(--panel-width,304px);min-height:0;display:flex;flex-direction:column;background:var(--bg);
```

Puis remplacer exactement :

```css
  transition:opacity .14s ease,transform .14s ease;
```

par :

```css
  transition:opacity .18s ease,transform .18s ease;
```

Puis remplacer exactement :

```css
.panel-head{flex:none;display:flex;align-items:center;gap:8px;padding:18px 14px 10px 22px}
.panel-tabs{display:flex;align-items:center;gap:4px;flex:1;min-width:0}
.panel-tab{
  height:36px;padding:0 14px;border:none;border-radius:8px;background:transparent;color:#474741;
  font-size:14px;white-space:nowrap;
}
```

par :

```css
.panel-head{flex:none;display:flex;align-items:center;gap:4px;padding:18px 10px 10px 14px}
.panel-tabs{display:flex;align-items:center;gap:2px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}
.panel-tab{
  height:34px;padding:0 8px;border:none;border-radius:8px;background:transparent;color:#474741;
  font-size:13px;white-space:nowrap;
}
```

- VERIFY: `if ((Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern 'var(--panel-width,304px)') -and (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern 'transition:opacity .18s ease,transform .18s ease') -and (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern 'font-size:13px;white-space:nowrap')) { 'panelcss=ok' }` -> expected: `panelcss=ok`

### [x] Step 8 - Restaurer le CSS du menu tactile et du survol de la poignee gauche (style.css)

- File: `src/style.css` (modify)
- Change: Remplacer exactement :

```css
.ctx-layer{position:absolute;inset:0;z-index:105}
.ctx-menu{position:absolute;z-index:106}
.ctx-menu .menu-item{min-height:40px}
```

par :

```css
.ctx-layer{position:absolute;inset:0;z-index:105}
.ctx-menu{position:absolute;z-index:106;max-height:calc(100% - 16px);overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.ctx-menu .menu-item{min-height:40px}
.ctx-menu.touch .menu-item{min-height:44px}
.ctx-menu.touch .menu-item-wrap>.submenu{position:static;left:auto;top:auto;min-width:0;margin:0 8px 6px 22px;padding:2px 0;border:none;border-left:2px solid var(--line);border-radius:0;background:transparent;box-shadow:none}
.ctx-menu.touch .menu-item-wrap:hover>.submenu,.ctx-menu.touch .menu-item-wrap:focus-within>.submenu{display:none}
.ctx-menu.touch .menu-item-wrap.open>.submenu{display:block}
```

Puis remplacer exactement :

```css
  .sidebar-reveal{opacity:1 !important;transform:translate(0,-50%) !important;pointer-events:auto !important}
}
```

par :

```css
  .sidebar-reveal{opacity:1 !important;transform:translate(0,-50%) !important;pointer-events:auto !important}
  .sidebar-reveal:hover{background:var(--hover)}
  .sidebar-reveal:active{background:var(--active)}
  .sidebar-reveal:focus{box-shadow:inset 0 0 0 2px var(--focus)}
  .sidebar-reveal:focus-visible{background:transparent}
}
```

- VERIFY: `if ((Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '.ctx-menu.touch .menu-item-wrap.open>.submenu{display:block}') -and (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '.sidebar-reveal:hover{background:var(--hover)}')) { 'touchcss=ok' }` -> expected: `touchcss=ok`

### [x] Step 9 - Test auto-verif interface (tests/md9-ui.test.mjs)

- File: `tests/md9-ui.test.mjs` (create)
- Change: Creer le fichier avec exactement ce contenu :

```js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const html = read('src/index.html');
const app = read('src/js/app.js');
const css = read('src/style.css');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('hamburger retire', !html.includes('id="sidebarToggle"') && app.includes('if (sidebarToggle) sidebarToggle.addEventListener') && app.includes('if (sidebarToggle) sidebarToggle.title'));
check('menu parametre et affichage', app.includes("label: 'ParamÃ¨tre'") && !app.includes("label: 'Compte'") && app.includes("label: 'Affichage'") && app.includes("action: 'theme-light'") && app.includes("action: 'theme-dark'"));
check('retractation automatique optionnelle', app.includes('autoRetract: true,') && app.includes('if (state.autoRetract === false)') && app.includes("action: 'toggle-auto-retract'") && app.includes('ui_auto_retract'));
check('colonnes identiques', app.includes('const PANEL_DEFAULT_WIDTH = 304;') && app.includes('const PANEL_MIN_WIDTH = 240;') && app.includes('const PANEL_CLOSE_WIDTH = 200;') && app.includes('const PANEL_MAX_WIDTH = 460;') && app.includes('Math.floor(base * 0.4)'));
check('colonne droite repliee a gauche', app.includes('(r.right - e.clientX) <= 12') && app.includes('if (!hadPanel) autoHideSidebarForPanel();'));
check('css colonne droite', css.includes('var(--panel-width,304px)') && css.includes('transition:opacity .18s ease,transform .18s ease') && css.includes('font-size:13px;white-space:nowrap') && css.includes('.panel-tabs{display:flex;align-items:center;gap:2px;flex:1;min-width:0;overflow-x:auto'));

if (failures > 0) {
  console.log('md9-ui: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-ui: OK (' + total + ' controles)');
```

- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`

### [x] Step 10 - Non-regression

- File: (aucun fichier modifie)
- Change: Lancer les suites existantes.
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-sidebar.test.mjs` -> expected: `md9-sidebar: OK (8 controles)`
- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (9 controles)`
- VERIFY: `node tests/md9-anchors.test.mjs` -> expected: `md9-anchors: OK (11 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Plus de bouton hamburger a cote du logo.
- [ ] Menu : groupe ParamÃ¨tre avec sous-menu Affichage (Mode clair, Mode sombre, RÃ©tractation automatique).
- [ ] Colonne droite : largeurs 304/240/200/460, max 40 %, poignee 12 px, transition 180 ms ; la gauche se replie a l'ouverture de la droite sauf si RÃ©tractation automatique est desactivee.
- [ ] Le CSS tactile du menu contextuel et le survol de la poignee gauche sont restaures.
- [ ] `node tests/md9-ui.test.mjs` -> `md9-ui: OK (6 controles)` et suites existantes vertes.

## Blockers
(vide - l'executeur remplit cette section)
