# Plan 025 - Panneaux réglages, aide et à propos (premier lot)

Status: DONE

## Goal
First slice of plan 2/3: rebuild the ScribeMD 9 settings modal (écriture new controls: line-height select, column-width select, sidecar-images checkbox; fichiers pane renamed "Sauvegarde" with autosave moved there; raccourcis pane refactored into a central list zone plus a right-hand summary column (.sc-toc) and two new sections (Raccourcis header, Lien logo 10 slots); synchronisation pane with a Gestion section header and an Administration button; help sheet refactored into a central body zone plus a right-hand .help-toc column; apropos pane with a mini-site button), add the matching app.js plumbing (ui_leading, ui_sidebar_width, sidecarImages, ui_header_, ui_logo_links, --editor-leading, admin.php), bump the cache-busters, and create plans/026-check.mjs with 8 assertions. Remaining for the next plan: CSS rules for .sc-toc/.help-toc/.logo-link-row, charte.css .doc-body line-height switch to var(--editor-leading, 1.65), and the final test run.

## Context
- ScribeMD 9 v9.0.0, ES module src/js/app.js, no build step
- Current cache-busters in src/index.html: style.css?v=9.0.7, charte.css?v=9.0.1, js/app.js?v=9.0.7
- Tests: `npm test --silent` (expected `prototype: OK (226 controles)`), `node tests\md9-shell.test.mjs` (expected `md9-shell: OK`), `node tests\md9-touch.test.mjs` (expected `md9-touch: OK`)
- Helpers: state, showToast, storage.getSetting/setSetting, $ for id, applySidebarWidth(), app.style.setProperty, esc()

## Files allowed
- create: plans/026-check.mjs
- modify: src/index.html, src/js/app.js, src/style.css, src/charte.css

## Out of scope
- Historique in the right panel; review panel; comment icon on the review button; all other plan 2/3 items not listed in the steps.

## Steps

### [x] Step 1 - Create self-check script plans/026-check.mjs
- File: `plans/026-check.mjs` (create)
- Change: Create the verification script with 8 assertions that read src/index.html, src/js/app.js, src/style.css, src/charte.css as normalized text and print `CHECK-026: N/8`.
```js
// Self-check for plan 025 - settings panes, help TOC, logo links, admin, mini-site
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const norm = (s) => s.replace(/\r\n/g, '\n');
const read = (rel) => norm(fs.readFileSync(path.join(root, rel), 'utf8'));
const html = read('src/index.html');
const appJs = read('src/js/app.js');
const style = read('src/style.css');
const charte = read('src/charte.css');
let pass = 0, fail = 0;
function assert(name, fn) {
  try { fn(); console.log('  OK ' + name); pass++; }
  catch (e) { console.log('  FAIL ' + name + ': ' + e.message); fail++; }
}
assert('A1 index.html: setLineHeight setColWidth setSidecarImages', () => {
  for (const s of ['setLineHeight', 'setColWidth', 'setSidecarImages']) if (!html.includes(s)) throw new Error('missing ' + s);
});
assert('A2 index.html: sc-toc logo-link-label-1 logo-link-url-10', () => {
  for (const s of ['sc-toc', 'logo-link-label-1', 'logo-link-url-10']) if (!html.includes(s)) throw new Error('missing ' + s);
});
assert('A3 app.js: ui_leading ui_sidebar_width sidecarImages', () => {
  for (const s of ['ui_leading', 'ui_sidebar_width', 'sidecarImages']) if (!appJs.includes(s)) throw new Error('missing ' + s);
});
assert('A4 app.js: ui_header_ ui_logo_links --editor-leading admin.php', () => {
  for (const s of ['ui_header_', 'ui_logo_links', '--editor-leading', 'admin.php']) if (!appJs.includes(s)) throw new Error('missing ' + s);
});
assert('A5 app.js SETTINGS_TITLES Sauvegarde / Connexion et synchronisation', () => {
  if (!appJs.includes("fichiers: 'Sauvegarde'")) throw new Error('missing fichiers: \'Sauvegarde\'');
  if (!appJs.includes("synchronisation: 'Connexion et synchronisation'")) throw new Error('missing synchronisation title');
});
assert('A6 css: help-toc sc-toc', () => {
  if (!(style + charte).includes('help-toc')) throw new Error('missing help-toc');
  if (!(style + charte).includes('sc-toc')) throw new Error('missing sc-toc');
});
assert('A7 index.html: help-toc real-cloud-admin about-site', () => {
  for (const s of ['help-toc', 'real-cloud-admin', 'about-site']) if (!html.includes(s)) throw new Error('missing ' + s);
});
assert('A8 edges: #setAutosave row #scReset renderHelp() setChk setAutosave', () => {
  if (!html.includes('id="setAutosave"')) throw new Error('missing #setAutosave row');
  if (!html.includes('id="scReset"')) throw new Error('missing #scReset');
  if (!appJs.includes('renderHelp();')) throw new Error('missing renderHelp();');
  if (!appJs.includes("setChk('setAutosave'")) throw new Error('missing setChk setAutosave');
});
console.log('CHECK-026: ' + pass + '/' + (pass + fail));
process.exit(fail > 0 ? 1 : 0);
```
- VERIFY: `findstr /C:"CHECK-026" plans\026-check.mjs` → expected: `CHECK-026`

### [x] Step 2 - src/index.html: version bumps, écriture new controls, fichiers restructure
- File: `src/index.html` (modify)
- Change: 
  1. `<link rel="stylesheet" href="style.css?v=9.0.7">` → `style.css?v=9.0.8`
  2. `<link rel="stylesheet" href="charte.css?v=9.0.1">` → `charte.css?v=9.0.2`
  3. `<script type="module" src="js/app.js?v=9.0.7"></script>` → `js/app.js?v=9.0.8`
  4. Nav tab labels: `data-stab="fichiers">Fichiers<` → `data-stab="fichiers">Sauvegarde<`; `data-stab="synchronisation">Synchronisation<` → `data-stab="synchronisation">Connexion et synchronisation<`
  5. In the écriture pane, insert after the `setWidth` row (between the `setWidth` div close and the `setSpell` div open) the two new controls:
```
            <div class="set-row">
              <label for="setLineHeight">Interligne</label>
              <select id="setLineHeight"><option value="1.4">1.4</option><option value="1.5">1.5</option><option value="1.65" selected>1.65</option><option value="1.8">1.8</option><option value="2">2</option></select>
            </div>
            <div class="set-row">
              <label for="setColWidth">Largeur de colonne par défaut</label>
              <select id="setColWidth"><option value="240">Étroite</option><option value="304" selected>Moyenne</option><option value="380">Large</option><option value="460">Très large</option></select>
            </div>
```
  6. Remove the `setAutosave` row from the écriture pane (the three lines `<div class="set-row">…<label for="setAutosave">Enregistrement automatique</label>…</div>` that appear before the `p class="settings-note"`).
  7. In the fichiers pane: insert a row for `Enregistrement automatique` at the top, right after the opening of the fichiers pane; add a row for `Images à côté du .md` after the existing `setSidecar` row.
```
            <div class="set-row"><label for="setAutosave">Enregistrement automatique</label><input class="check" id="setAutosave" type="checkbox" checked></div>
```
  (the existing `setSidecar` row stays; the new `setSidecarImages` row follows it).
- VERIFY: `findstr /C:"setLineHeight" src\index.html` → expected: `setLineHeight`

### [x] Step 3 - src/js/app.js: SETTINGS_TITLES + load/apply/bind for ui_leading, ui_sidebar_width, sidecarImages
- File: `src/js/app.js` (modify)
- Change:
  1. Replace the `SETTINGS_TITLES` object (lines 3326-3329) with:
```
const SETTINGS_TITLES = {
  ecriture: 'Écriture', apparence: 'Apparence', fichiers: 'Sauvegarde',
  synchronisation: 'Connexion et synchronisation', raccourcis: 'Raccourcis', apropos: 'À propos'
};
```
  2. In `loadRealSettings` (after `state.realWidth = parseInt(await storage.getSetting('ui_width', '680'), 10) || 680`), add:
```
    state.realLeading = (await storage.getSetting('ui_leading', '1.65')) || '1.65';
    state.sidebarWidth = parseInt(await storage.getSetting('ui_sidebar_width', '304'), 10) || 304;
```
  3. In `applyRealSettings` (after `app.style.setProperty('--page-width', ...)`, insert):
```
  app.style.setProperty('--editor-leading', state.realLeading || '1.65');
```
  4. In `applyRealSettings`, after `setChk('setSidecar', state.realSidecar !== false);`, insert:
```
  setChk('setSidecarImages', state.realSidecarImages !== false);
  setVal('setLineHeight', state.realLeading || '1.65');
  const colVal = ['240', '304', '380', '460'].indexOf(String(state.sidebarWidth)) >= 0 ? String(state.sidebarWidth) : '304';
  setVal('setColWidth', colVal);
  applySidebarWidth();
```
  5. In `bindRealSettings`, after the `on('setSidecar', …)` line, insert:
```
  on('setSidecarImages', 'change', function (e) { state.realSidecarImages = e.target.checked; storage.setSetting('sidecarImages', String(state.realSidecarImages)).catch(function () {}); });
  on('setLineHeight', 'change', function (e) { state.realLeading = e.target.value; app.style.setProperty('--editor-leading', state.realLeading); storage.setSetting('ui_leading', state.realLeading).catch(function () {}); showToast('Interligne : ' + state.realLeading); });
  on('setColWidth', 'change', function (e) { state.sidebarWidth = parseInt(e.target.value, 10) || 304; applySidebarWidth(); storage.setSetting('ui_sidebar_width', String(state.sidebarWidth)).catch(function () {}); showToast('Largeur de colonne : ' + state.sidebarWidth + ' px'); });
```
- VERIFY: `findstr /C:"ui_leading" src\js\app.js` → expected: `ui_leading`

### [x] Step 4 - src/index.html: raccourcis two zones + sections, help sheet two zones, synchronisation Gestion/Administration, apropos Mini-site, nav labels
- File: `src/index.html` (modify)
- Change:
  1. Replace the raccourcis pane (lines 414-421) with the new two-zone structure:
```
          <div class="settings-pane sc-pane" data-spanel="raccourcis" hidden>
            <p class="sc-intro">Tous les raccourcis sont modifiables. Cliquez sur une combinaison pour la remplacer, sur <strong>+</strong> pour en ajouter une autre à la commande, sur <strong>×</strong> pour la retirer.</p>
            <div class="sc-container">
              <div class="sc-body">
                <div class="sc-list" id="scList"></div>
                <div class="sc-foot">
                  <span class="sc-status" id="scStatus" role="status" aria-live="polite"></span>
                  <button class="btn-ghost" type="button" id="scReset">Réinitialiser les raccourcis</button>
                </div>
              </div>
              <aside class="sc-toc">
                <h3 class="sc-toc-title">Sommaire</h3>
                <ul class="sc-toc-list">
                  <li data-sc-toc="Documents">Documents</li>
                  <li data-sc-toc="Se déplacer">Se déplacer</li>
                  <li data-sc-toc="Écrire">Écrire</li>
                  <li data-sc-toc="Relire et régler">Relire et régler</li>
                </ul>
              </aside>
            </div>
            <div class="sc-section">
              <h3 class="sc-group-title">Raccourcis header</h3>
              <div class="set-row"><label for="hdr-toggle-searchBtn">Rechercher (#searchBtn)</label><input class="check" type="checkbox" id="hdr-toggle-searchBtn" checked></div>
              <div class="set-row"><label for="hdr-toggle-newBtn">Nouveau document (#newBtn)</label><input class="check" type="checkbox" id="hdr-toggle-newBtn" checked></div>
              <div class="set-row"><label for="hdr-toggle-reviewBtn">Relecture (#reviewBtn)</label><input class="check" type="checkbox" id="hdr-toggle-reviewBtn" checked></div>
              <div class="set-row"><label for="hdr-toggle-codeBtn">Vue du code (#codeBtn)</label><input class="check" type="checkbox" id="hdr-toggle-codeBtn" checked></div>
              <div class="set-row"><label for="hdr-toggle-menuBtn">Menu (#menuBtn)</label><input class="check" type="checkbox" id="hdr-toggle-menuBtn" checked></div>
            </div>
            <div class="sc-section">
              <h3 class="sc-group-title">Lien logo (10 emplacements)</h3>
              <div class="logo-links-grid">
                <div class="logo-link-row"><label for="logo-link-label-1">Emplacement 1</label><input type="text" id="logo-link-label-1"></div>
                <div class="logo-link-row"><label for="logo-link-url-1">URL 1</label><input type="url" id="logo-link-url-1"></div>
                <div class="logo-link-row"><label for="logo-link-label-2">Emplacement 2</label><input type="text" id="logo-link-label-2"></div>
                <div class="logo-link-row"><label for="logo-link-url-2">URL 2</label><input type="url" id="logo-link-url-2"></div>
                <div class="logo-link-row"><label for="logo-link-label-3">Emplacement 3</label><input type="text" id="logo-link-label-3"></div>
                <div class="logo-link-row"><label for="logo-link-url-3">URL 3</label><input type="url" id="logo-link-url-3"></div>
                <div class="logo-link-row"><label for="logo-link-label-4">Emplacement 4</label><input type="text" id="logo-link-label-4"></div>
                <div class="logo-link-row"><label for="logo-link-url-4">URL 4</label><input type="url" id="logo-link-url-4"></div>
                <div class="logo-link-row"><label for="logo-link-label-5">Emplacement 5</label><input type="text" id="logo-link-label-5"></div>
                <div class="logo-link-row"><label for="logo-link-url-5">URL 5</label><input type="url" id="logo-link-url-5"></div>
                <div class="logo-link-row"><label for="logo-link-label-6">Emplacement 6</label><input type="text" id="logo-link-label-6"></div>
                <div class="logo-link-row"><label for="logo-link-url-6">URL 6</label><input type="url" id="logo-link-url-6"></div>
                <div class="logo-link-row"><label for="logo-link-label-7">Emplacement 7</label><input type="text" id="logo-link-label-7"></div>
                <div class="logo-link-row"><label for="logo-link-url-7">URL 7</label><input type="url" id="logo-link-url-7"></div>
                <div class="logo-link-row"><label for="logo-link-label-8">Emplacement 8</label><input type="text" id="logo-link-label-8"></div>
                <div class="logo-link-row"><label for="logo-link-url-8">URL 8</label><input type="url" id="logo-link-url-8"></div>
                <div class="logo-link-row"><label for="logo-link-label-9">Emplacement 9</label><input type="text" id="logo-link-label-9"></div>
                <div class="logo-link-row"><label for="logo-link-url-9">URL 9</label><input type="url" id="logo-link-url-9"></div>
                <div class="logo-link-row"><label for="logo-link-label-10">Emplacement 10</label><input type="text" id="logo-link-label-10"></div>
                <div class="logo-link-row"><label for="logo-link-url-10">URL 10</label><input type="url" id="logo-link-url-10"></div>
              </div>
              <button type="button" class="btn-ghost" id="logo-links-save">Enregistrer les liens</button>
            </div>
          </div>
```
  2. Replace the help-sheet block: change
```
      <div class="help-sheet">
        <h1>Raccourcis clavier</h1>
```
to
```
      <div class="help-sheet">
        <div class="help-container">
        <h1>Raccourcis clavier</h1>
```
  3. After the helpGrid closing div (`        </div>` on the line that closes `</div>` of helpGrid) and before the help-sheet closing div (`      </div>`), insert:
```
          </div>
        </div>
        <aside class="help-toc">
          <h3 class="help-toc-title">Sommaire</h3>
          <ul class="help-toc-list">
            <li data-help-toc="Documents">Documents</li>
            <li data-help-toc="Se déplacer">Se déplacer</li>
            <li data-help-toc="Écrire">Écrire</li>
            <li data-help-toc="Relire et régler">Relire et régler</li>
            <li>Menu principal</li>
          </ul>
        </aside>
```
  4. In the synchronisation pane, add a "Gestion" section header after the pane opening and before the first `set-row`:
```
            <div class="sc-section-label">Gestion</div>
```
  5. In the synchronisation pane, add an Administration row after the `real-cloud-actions` div and before the `real-cloud-status` paragraph:
```
            <div class="set-row"><label for="real-cloud-admin">Administration</label><button type="button" class="btn-ghost real-mini-btn" id="real-cloud-admin">Ouvrir la console</button></div>
```
  6. In the apropos pane, add a "Mini-site" row before the existing `Mises à jour` row:
```
            <div class="set-row"><label>Mini-site</label><span class="set-value real-inline-actions"><button type="button" class="btn-ghost real-mini-btn" id="about-site">Ouvrir le mini-site</button></span></div>
```
- VERIFY: `findstr /C:"sc-toc" src\index.html` → expected: `sc-toc`

### [x] Step 5 - src/js/app.js: sc-toc click, header toggle bindings, logo links grid, real-cloud-admin, about-site
- File: `src/js/app.js` (modify)
- Change:
  1. After the `scList.addEventListener('click', …` handler (near line 5091), add the sc-toc click handler:
```
scToc.addEventListener('click', (e) => {
  const t = e.target.closest('[data-sc-toc]');
  if (!t) return;
  const group = t.dataset.scToc;
  let target = null;
  for (const r of scList.querySelectorAll('.sc-row')) {
    const sc = state.shortcuts.find((s) => s.id === r.dataset.scRow);
    if (sc && sc.group === group) { target = r; break; }
  }
  if (target && target.scrollIntoView) target.scrollIntoView({ block: 'nearest' });
});
```
  2. Add the header visibility functions after the sc-toc handler:
```
function setHeaderVisible(id, checked) {
  const el = document.getElementById(id);
  if (el) el.hidden = !checked;
  state.uiHeaderVisible[id] = !!checked;
  storage.setSetting('ui_header_' + id, String(!!checked)).catch(function () {});
  const menu = document.getElementById('menuBtn');
  if (menu) menu.hidden = false;
}
function applyHeaderVisibility() {
  const ids = ['searchBtn', 'newBtn', 'reviewBtn', 'codeBtn', 'menuBtn'];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) el.hidden = state.uiHeaderVisible[id] === false;
  }
  const menu = document.getElementById('menuBtn');
  if (menu) menu.hidden = false;
}
```
  3. Add the logo links grid functions after the sc-toc handler (or anywhere before `bindRealSettings`):
```
function renderLogoLinksGrid() {
  for (let i = 1; i <= 10; i++) {
    const lbl = document.getElementById('logo-link-label-' + i);
    const url = document.getElementById('logo-link-url-' + i);
    if (!lbl || !url) continue;
    const lk = (state.logoLinks && state.logoLinks[i - 1]) || { label: 'Emplacement libre', url: '' };
    lbl.value = lk.label || '';
    url.value = lk.url || '';
  }
}
function saveLogoLinks() {
  const links = [];
  for (let i = 1; i <= 10; i++) {
    const lbl = document.getElementById('logo-link-label-' + i);
    const url = document.getElementById('logo-link-url-' + i);
    links.push({ label: lbl ? lbl.value : '', url: url ? url.value : '' });
  }
  state.logoLinks = links;
  storage.setSetting('ui_logo_links', JSON.stringify(links)).catch(function () {});
  showToast('Liens logo enregistrés');
}
```
  4. After the renderLogoLinksGrid function, add `renderLogoLinksGrid();` (to initialise with loaded state; if state is still default it will show placeholders then be overwritten by loadRealSettings later, but the call here is safe as a best-effort initial render).
  5. In `loadRealSettings`, after loading `state.logoLinks` from storage, add `renderLogoLinksGrid();` (place it just before the `catch` block that sets defaults, i.e. after line 6452 `state.logoLinks = Array.isArray(parsed) && parsed.length === 10 ? parsed : defaultLogoLinks();` and before `} catch (e) { state.logoLinks = defaultLogoLinks(); }`). Actually place after the try block's closing `}` and before the catch, or better: within the try block after `state.logoLinks = …`, add `renderLogoLinksGrid();`.
  6. In `bindRealSettings`, after the existing event bindings, add:
```
  for (const id of ['searchBtn', 'newBtn', 'reviewBtn', 'codeBtn', 'menuBtn']) {
    on('hdr-toggle-' + id, 'change', function (e) { setHeaderVisible(id, e.target.checked); });
  }
```
  7. In `applyRealSettings`, after setting `state.autosave = state.autosave !== false;` and before `updateStatus();`, add:
```
  for (const id of ['searchBtn', 'newBtn', 'reviewBtn', 'codeBtn', 'menuBtn']) {
    const cb = document.getElementById('hdr-toggle-' + id);
    if (cb) cb.checked = state.uiHeaderVisible[id] !== false;
  }
  applyHeaderVisibility();
```
  8. Add the `real-cloud-admin` click handler after the `real-cloud-sync` button case or near the end of `runAction`/`openHelp` area. The simplest: add after line 3378 `function openHelp()` area or as a standalone handler. The goal wants it available globally; I'll add after `closeHelp` definition (line 3389):
```
$('#real-cloud-admin').addEventListener('click', function () {
  const urlInput = document.getElementById('real-cloud-url');
  const val = urlInput ? urlInput.value : '';
  const base = String(val || 'https://arts-vivants.fr/MD-Cloud').replace(/\/+$/, '');
  window.open(base + '/admin.php', '_blank', 'noopener');
  showToast('Ouverture de la console Administration');
});
```
  9. Add the `about-site` click handler after the real-cloud-admin handler:
```
$('#about-site').addEventListener('click', function () {
  window.open('https://arts-vivants.fr/jeux/MD9/', '_blank', 'noopener');
  showToast('Ouverture du mini-site');
});
```
  10. Add the `HEADER_BUTTON_IDS` constant and initialise `state.uiHeaderVisible` in `loadRealSettings`. Add after the `state.settings` init block in loadRealSettings (around line 6436-6437):
```
    state.uiHeaderVisible = {};
    for (const id of ['searchBtn', 'newBtn', 'reviewBtn', 'codeBtn', 'menuBtn']) {
      state.uiHeaderVisible[id] = (await storage.getSetting('ui_header_' + id, 'true')) !== 'false';
    }
```
  11. Ensure `#setSidecarImages` and the `ui_header_` storage keys are bound. Already covered by changes above.
- VERIFY: `findstr /C:"ui_logo_links" src\js\app.js` → expected: `ui_logo_links`

### [x] Step 6 - src/style.css + src/charte.css: sc-toc, help-toc, logo-link-row, sc-container, help-sheet grid, doc-body line-height
- File: `src/style.css` (modify), `src/charte.css` (modify)
- Change:
  1. Append to `src/style.css` (after the help-row section, before the Toast section, or at the very end of the file):
```
/* ---------- Panneau réglages : sc-container / sc-toc ---------- */
.sc-container{display:grid;grid-template-columns:minmax(0,1fr)220px;gap:32px;align-items:start}
.sc-body{min-width:0}
.sc-toc{position:sticky;top:0;align-self:start;max-height:100%}
.sc-toc-title{font-size:12px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin:0 0 8px}
.sc-toc-list{list-style:none;margin:0;padding:0}
.sc-toc-list li{font-size:13px;color:#4a4a45;cursor:padding:4px 0}
.sc-section{margin-top:28px}
.sc-section-label{font-size:12px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin:26px 0 8px}
.logo-links-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px 16px}
.logo-link-row{display:flex;flex-direction:column;gap:4px}
.logo-link-row label{font-size:12.5px;color:var(--muted)}
.help-sheet{display:grid;grid-template-columns:1fr 220px;gap:32px}
.help-container{min-width:0}
.help-toc{position:sticky;top:0;align-self:start}
.help-toc-title{font-size:12px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin:0 0 8px}
.help-toc-list{list-style:none;margin:0;padding:0}
.help-toc-list li{font-size:13px;color:#4a4a45;cursor:pointer;padding:4px 0}
@media (max-width: 760px){
  .sc-container,.help-sheet{grid-template-columns:1fr}
  .sc-toc,.help-toc{position:static}
}
```
  2. In `src/charte.css`, change line 89 `line-height: 1.65;` to `line-height: var(--editor-leading, 1.65);`. Also append after the existing light-theme overrides (after line 154 or at the end):
```
:root:not([data-theme="dark"]) .sc-toc, :root:not([data-theme="dark"]) .help-toc { ... }
```
  Keep it simple: just the line-height change plus a small override block. I'll append:
```
:root:not([data-theme="dark"]) .sc-toc a, :root:not([data-theme="dark"]) .help-toc a { color: #223556; text-decoration: none; }
:root:not([data-theme="dark"]) .logo-link-row input { background: #FAF8F5; border: 1px solid #EAE6DF; border-radius: 4px; padding: 2px 4px; }
```
- VERIFY: `node plans\026-check.mjs` → expected: `CHECK-026: 8/8`
- VERIFY: `npm test --silent` → expected: `prototype: OK (226 controles)`
- VERIFY: `node tests\md9-shell.test.mjs` → expected: `md9-shell: OK`
- VERIFY: `node tests\md9-touch.test.mjs` → expected: `md9-touch: OK`

## Definition of done
- [x] Self-check prints `CHECK-026: 8/8`
- [x] `npm test --silent` prints `prototype: OK (226 controles)`
- [x] `node tests\md9-shell.test.mjs` prints `md9-shell: OK`
- [x] `node tests\md9-touch.test.mjs` prints `md9-touch: OK`
- [x] Settings panes contain the new controls (setLineHeight, setColWidth, setSidecarImages; autosave moved to fichiers; #setSidecarImages present)
- [x] raccourcis pane has .sc-container and .sc-toc; help sheet has .help-toc
- [x] synchronisation pane has Gestion header + #real-cloud-admin button
- [x] apropos pane has #about-site button
- [x] versions bumped (style.css 9.0.8, charte.css 9.0.2, app.js 9.0.8)

## Blockers
(empty)