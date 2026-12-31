# Plan 019b - Dictionnaire : chargement, rendu du panneau et styles

Status: DONE

## Goal
1. Charger paresseusement le lexique et les synonymes dans app.js.
2. Afficher l'onglet Dictionnaire complet (definition, etymologie, synonymes, famille, mots proches) et brancher la recherche et les puces.
3. Ajouter les styles du dictionnaire.

## Context
- Projet MD9/v1. `src/index.html` a deja l'onglet et la section `data-view="dictionnaire"` (`#dictQuery`, `#dictContent`). `src/js/lexique-tools.js` existe (fonctions pures) et `tests/md9-lexique.test.mjs` existe.
- `src/js/app.js` est un IIFE navigateur. Chaque etape fait UN seul remplacement exact.
- Tests existants verts : `node tests/md9-shell.test.mjs`, `node tests/md9-ui.test.mjs`, `npm test --silent`.

## Files allowed
- modify: `src/js/app.js`
- modify: `src/style.css`

## Out of scope
- `src/index.html`, `src/js/lexique-tools.js`, les tests, les autres modules.

## Steps

### [x] Step 1 - Importer les outils de dictionnaire (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
import { APP_VERSION, APP_BUILD } from './version.js?v=9.0.0';
```

par :

```js
import { APP_VERSION, APP_BUILD } from './version.js?v=9.0.0';
import { normalizeWord, cleanWordToken, wordAtTextOffset, findDictionaryEntry, dictionarySynonyms, nearbyDictionaryWords } from './lexique-tools.js?v=9.0.5';
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "from './lexique-tools.js?v=9.0.5'") { 'import=ok' }` -> expected: `import=ok`

### [x] Step 2 - Chargement paresseux du lexique et des synonymes (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
let realComments = [];
let realReviewEntryCache = null;
```

par :

```js
let realComments = [];
let lexiqueData = null, lexiquePromise = null, synonymsData = null, synonymsPromise = null;
function ensureLexique() {
  if (lexiqueData) return Promise.resolve(lexiqueData);
  if (!lexiquePromise) {
    lexiquePromise = import('./lexique.js?v=9.0.5').then(function (mod) {
      try { lexiqueData = JSON.parse(mod.LEXIQUE_TEXT || '{}'); } catch (e) { lexiqueData = {}; }
      return lexiqueData;
    }).catch(function () { lexiquePromise = null; lexiqueData = {}; return lexiqueData; });
  }
  return lexiquePromise;
}
function ensureSynonyms() {
  if (synonymsData) return Promise.resolve(synonymsData);
  if (!synonymsPromise) {
    synonymsPromise = import('./synonyms.js?v=9.0.5').then(function (mod) {
      try { synonymsData = JSON.parse(mod.SYNONYMS_TEXT || '{}'); } catch (e) { synonymsData = {}; }
      return synonymsData;
    }).catch(function () { synonymsPromise = null; synonymsData = {}; return synonymsData; });
  }
  return synonymsPromise;
}
function ensureDictionaryData() { return Promise.all([ensureLexique(), ensureSynonyms()]); }
let realReviewEntryCache = null;
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function ensureLexique()') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "import('./synonyms.js?v=9.0.5')") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function ensureDictionaryData()')) { 'load=ok' }` -> expected: `load=ok`

### [x] Step 3 - Ouvrir le dictionnaire depuis le panneau (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  renderDoc();
  applyChrome();
  renderPanelContent();
  setHashIfIdle();
}
```

par :

```js
  renderDoc();
  applyChrome();
  renderPanelContent();
  if (tab === 'dictionnaire') { ensureDictionaryData(); renderDictionaryEntry(state.dictWord || ''); }
  setHashIfIdle();
}
```

- VERIFY: `if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "if (tab === 'dictionnaire') { ensureDictionaryData(); renderDictionaryEntry(state.dictWord || ''); }") { 'panel=ok' }` -> expected: `panel=ok`

### [x] Step 4 - Fonctions de rendu du dictionnaire (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
/* ---------- Commentaires et lien public de relecture ---------- */
```

par :

```js
/* ---------- Dictionnaire (panneau droit) ---------- */
function renderDictionaryEntry(word) {
  const host = document.getElementById('dictContent');
  if (!host) return;
  const key = normalizeWord(cleanWordToken(word));
  if (!key) { host.innerHTML = '<p class="panel-note">Double-cliquez sur un mot du texte ou saisissez un mot pour afficher sa dÃ©finition complÃ¨te, son Ã©tymologie, ses synonymes, sa famille et des mots proches.</p>'; return; }
  if (!lexiqueData || !synonymsData) {
    host.innerHTML = '<p class="panel-note">Chargement du dictionnaireâ€¦</p>';
    ensureDictionaryData().then(function () { const input = document.getElementById('dictQuery'); if (normalizeWord(cleanWordToken((input && input.value) || word)) === key) renderDictionaryEntry(word); });
    return;
  }
  const found = findDictionaryEntry(lexiqueData, word);
  const displayWord = found ? found.key : cleanWordToken(word).toLocaleLowerCase('fr');
  const entry = found ? found.entry : null;
  const syns = dictionarySynonyms(synonymsData, displayWord);
  const chips = function (list) { return list.map(function (w) { return '<button type="button" class="dict-chip" data-dict-word="' + esc(w) + '">' + esc(w) + '</button>'; }).join(''); };
  const section = function (title, body) { return '<div class="dict-section"><div class="dict-section-title">' + title + '</div>' + body + '</div>'; };
  let html = '<div class="dict-word">' + esc(displayWord) + '</div>';
  if (entry) {
    html += section('DÃ©finition <span>(LittrÃ©)</span>', entry.d ? '<p class="dict-def">' + esc(entry.d) + '</p>' : '<p class="panel-note">Aucune dÃ©finition disponible.</p>');
    if (entry.e) html += section('Ã‰tymologie <span>(LittrÃ©)</span>', '<p class="dict-etymology">' + esc(entry.e) + '</p>');
    html += section('Synonymes', syns.length ? '<div class="dict-chips">' + chips(syns) + '</div>' : '<p class="panel-note">Aucun synonyme connu.</p>');
    if (Array.isArray(entry.f) && entry.f.length) html += section('Famille / dÃ©rivÃ©s', '<div class="dict-chips">' + chips(entry.f) + '</div>');
    if (Array.isArray(entry.p) && entry.p.length) html += section('Mots proches / paronymes', '<div class="dict-chips">' + chips(entry.p) + '</div>');
  } else {
    html += '<p class="panel-note">Aucune entrÃ©e pour Â« ' + esc(displayWord) + ' Â» dans le lexique local.</p>';
    if (syns.length) html += section('Synonymes', '<div class="dict-chips">' + chips(syns) + '</div>');
    const nearby = nearbyDictionaryWords(lexiqueData, key, 12);
    if (nearby.length) html += section('Mots proches dans le lexique', '<div class="dict-chips">' + chips(nearby) + '</div>');
  }
  host.innerHTML = html;
}
function openDictionaryWord(word) {
  const val = cleanWordToken(word || '');
  state.dictWord = val;
  const input = document.getElementById('dictQuery');
  if (input) input.value = val;
  if (state.panel !== 'dictionnaire') openPanel('dictionnaire');
  else { renderDictionaryEntry(val); applyChrome(); }
  if (val) ensureDictionaryData().then(function () { renderDictionaryEntry(val); });
}
/* ---------- Commentaires et lien public de relecture ---------- */
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function renderDictionaryEntry(word)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function openDictionaryWord(word)')) { 'dictfn=ok' }` -> expected: `dictfn=ok`

### [x] Step 5 - Brancher la recherche et les puces du dictionnaire (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  await loadRealComments();
  renderPanelContent();
```

par :

```js
  await loadRealComments();
  renderPanelContent();
  const dictInput = document.getElementById('dictQuery');
  if (dictInput) dictInput.addEventListener('input', function () { state.dictWord = dictInput.value; renderDictionaryEntry(dictInput.value); });
  const dictContent = document.getElementById('dictContent');
  if (dictContent) dictContent.addEventListener('click', function (e) {
    const chip = e.target.closest('[data-dict-word]');
    if (!chip) return;
    const w = chip.getAttribute('data-dict-word') || '';
    if (dictInput) dictInput.value = w;
    state.dictWord = w;
    renderDictionaryEntry(w);
  });
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "dictInput.addEventListener('input'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "data-dict-word")) { 'dictbind=ok' }` -> expected: `dictbind=ok`

### [x] Step 6 - Styles du dictionnaire (style.css)

- File: `src/style.css` (modify)
- Change: Remplacer exactement :

```css
.review-foot code{font-family:var(--mono);font-size:11.5px}
```

par :

```css
.review-foot code{font-family:var(--mono);font-size:11.5px}
/* Dictionnaire */
.dict-search-field{margin:4px 0 14px}
.dict-search-field input{width:100%;height:38px;border:1px solid var(--line-strong);border-radius:9px;background:var(--paper);padding:0 12px;font:inherit;font-size:14px;color:var(--ink);outline:none}
.dict-search-field input:focus{border-color:#c4c4bd}
.dict-word{font-size:22px;font-weight:600;letter-spacing:-.01em;margin:6px 0 12px}
.dict-section{margin:0 0 16px}
.dict-section-title{font-size:12.5px;color:var(--muted);margin-bottom:6px}
.dict-section-title span{font-size:11.5px;color:var(--faint)}
.dict-def,.dict-etymology{font-size:14px;line-height:1.65;color:var(--ink);margin:0}
.dict-etymology{color:var(--soft)}
.dict-chips{display:flex;flex-wrap:wrap;gap:6px}
.dict-chip{border:1px solid var(--line);border-radius:999px;background:var(--paper);color:var(--ink);font:inherit;font-size:12.5px;padding:4px 10px;cursor:pointer}
.dict-chip:hover{background:var(--hover)}
:root[data-theme="dark"] .dict-chip{background:#1a1a19;border-color:#3b3a36;color:var(--ink)}
:root[data-theme="dark"] .dict-search-field input{background:#1a1a19;border-color:#3b3a36;color:var(--ink)}
```

- VERIFY: `if ((Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '.dict-word{') -and (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern ':root[data-theme="dark"] .dict-chip{')) { 'dict-css=ok' }` -> expected: `dict-css=ok`

### [x] Step 7 - Non-regression intermediaire

- File: (aucun fichier modifie)
- Change: Lancer les suites existantes.
- VERIFY: `node --check src\js\app.js; if (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function openDictionaryWord(word)') { 'syntax=ok' }` -> expected: `syntax=ok`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`
- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (13 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Le panneau Dictionnaire charge le lexique et les synonymes, affiche la definition complete, et la recherche/puces fonctionnent.
- [ ] Les styles du dictionnaire sont ajoutes.
- [ ] `node --check src\js\app.js` OK et suites existantes vertes.

## Blockers
(vide - l'executeur remplit cette section)
