# Plan 019 - Dictionnaire complet, double-clic definition, synonymes au clic droit

Status: DONE

## Goal
1. Remplacer l'onglet Plan (sommaire) du panneau droit par un onglet Dictionnaire complet (definition, etymologie, synonymes, famille, mots proches) avec recherche et re-rendu au clic.
2. Double-cliquer un mot du texte ouvre ce dictionnaire sur ce mot et affiche sa definition.
3. Le clic droit sur un mot propose ses synonymes ; un clic sur un synonyme remplace le mot dans le document.

## Context
- Projet MD9/v1, ScribeMD 9. Interface : `src/index.html`, `src/style.css`, `src/js/app.js` (IIFE navigateur), modules `src/js/lexique.js` et `src/js/synonyms.js` (exports `LEXIQUE_TEXT` et `SYNONYMS_TEXT`, gros JSON a charger dynamiquement).
- Tests existants : `node tests/md9-shell.test.mjs`, `node tests/md9-sidebar.test.mjs`, `node tests/md9-touch.test.mjs`, `node tests/md9-anchors.test.mjs`, `node tests/md9-ui.test.mjs`, `npm test --silent`.
- Ne pas modifier les autres fichiers ni revenir sur les changements deja presents.

## Files allowed
- create: `src/js/lexique-tools.js`
- create: `tests/md9-lexique.test.mjs`
- modify: `src/index.html`
- modify: `src/style.css`
- modify: `src/js/app.js`

## Out of scope
- Les grosses data `lexique.js` / `synonyms.js`, les autres tests, serveur, Tauri.

## Steps

### [x] Step 1 - Outils purs de dictionnaire (src/js/lexique-tools.js)

- File: `src/js/lexique-tools.js` (create)
- Change: Creer le fichier avec exactement ce contenu :

```js
// ScribeMD 9 - outils de dictionnaire (logique pure, testable sous Node).
const LIGATURES = { 'Å“': 'oe', 'Ã¦': 'ae', 'Ã¸': 'o', 'ÃŸ': 'ss', 'Ã°': 'd', 'Ã¾': 'th', 'Å‚': 'l', 'Ä‘': 'd', 'Ä±': 'i' };

export function normalizeWord(value) {
  return String(value == null ? '' : value).trim().toLocaleLowerCase('fr')
    .replace(/[â€™â€˜]/g, "'")
    .replace(/[Å“Ã¦Ã¸ÃŸÃ°Ã¾Å‚Ä‘Ä±]/g, (c) => LIGATURES[c] || c)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function cleanWordToken(value) {
  return String(value == null ? '' : value)
    .replace(/^[^A-Za-zÃ€-Ã–Ã˜-Ã¶Ã¸-Ã¿Å’Å“0-9']+|[^A-Za-zÃ€-Ã–Ã˜-Ã¶Ã¸-Ã¿Å’Å“0-9']+$/g, '');
}

export function wordAtTextOffset(text, offset) {
  const s = String(text == null ? '' : text);
  let i = Math.max(0, Math.min(s.length, Number(offset) || 0));
  const isWord = (ch) => /[A-Za-zÃ€-Ã–Ã˜-Ã¶Ã¸-Ã¿Å’Å“0-9'â€™-]/.test(ch || '');
  if (i >= s.length) i = s.length - 1;
  if (i < 0) return null;
  if (!isWord(s[i])) { if (i > 0 && isWord(s[i - 1])) i -= 1; else return null; }
  let start = i, end = i + 1;
  while (start > 0 && isWord(s[start - 1])) start -= 1;
  while (end < s.length && isWord(s[end])) end += 1;
  const raw = s.slice(start, end);
  const word = raw.replace(/^[â€™'â€™-]+|[â€™'â€™-]+$/g, '');
  if (!word) return null;
  const lead = raw.indexOf(word);
  return { word: word, start: start + lead, end: start + lead + word.length };
}

export function findDictionaryEntry(lexique, word) {
  const key = normalizeWord(cleanWordToken(word));
  if (!key || !lexique || typeof lexique !== 'object') return null;
  if (lexique[key]) return { key: key, entry: lexique[key] };
  for (const k of Object.keys(lexique)) {
    if (normalizeWord(k) === key) return { key: k, entry: lexique[k] };
  }
  return null;
}

export function dictionarySynonyms(synonyms, word, limit) {
  const key = normalizeWord(cleanWordToken(word));
  if (!key || !synonyms || typeof synonyms !== 'object') return [];
  let raw = synonyms[key];
  if (!raw) {
    for (const k of Object.keys(synonyms)) {
      if (normalizeWord(k) === key) { raw = synonyms[k]; break; }
    }
  }
  if (typeof raw !== 'string' || !raw.trim()) return [];
  return raw.split('|').map((s) => s.trim()).filter(Boolean).slice(0, limit || 12);
}

export function nearbyDictionaryWords(lexique, word, limit) {
  const q = normalizeWord(cleanWordToken(word));
  if (!q || !lexique || typeof lexique !== 'object') return [];
  const max = limit || 12;
  const keys = Object.keys(lexique).sort((a, b) => a.localeCompare(b, 'fr'));
  const starts = [], contains = [];
  for (const w of keys) {
    const n = normalizeWord(w);
    if (!n || n === q) continue;
    if (n.indexOf(q) === 0) starts.push(w);
    else if (q.length >= 3 && n.indexOf(q) !== -1) contains.push(w);
    if (starts.length >= max) break;
  }
  return starts.concat(contains).slice(0, max);
}
```

- VERIFY: `node --check src\js\lexique-tools.js; if (Select-String -Path .\src\js\lexique-tools.js -SimpleMatch -Quiet -Pattern 'function normalizeWord(value)') { 'tools=ok' }` -> expected: `tools=ok`

### [x] Step 2 - Auto-check du dictionnaire et des synonymes (tests/md9-lexique.test.mjs)

- File: `tests/md9-lexique.test.mjs` (create)
- Change: Creer le fichier avec exactement ce contenu :

```js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeWord, cleanWordToken, wordAtTextOffset, findDictionaryEntry, dictionarySynonyms, nearbyDictionaryWords } from '../src/js/lexique-tools.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('normalize accents et casse', normalizeWord('  GarÃ§on, ') === 'garcon' && normalizeWord('Ã‰COLE') === 'ecole');
check('normalize ligatures non NFD', normalizeWord('CÅ’UR') === 'coeur' && normalizeWord('Å“uvre') === 'oeuvre' && normalizeWord('straÃŸe') === 'strasse');
check('clean token ponctuation', cleanWordToken('Â« loup! Â»') === 'loup' && cleanWordToken('...') === '');
const lex = { 'maison': { d: 'BÃ¢timent', e: 'mansionem', f: ['maisonnette'], p: ['raison'] }, 'cÅ“ur': { d: 'Organe', e: '', f: [], p: [] } };
const found = findDictionaryEntry(lex, 'Maison');
check('definition trouvee', !!found && found.key === 'maison' && found.entry.d === 'BÃ¢timent');
check('definition accent et absente', findDictionaryEntry(lex, 'COEUR').key === 'cÅ“ur' && findDictionaryEntry(lex, 'coeur').key === 'cÅ“ur' && findDictionaryEntry(lex, 'absent') === null && findDictionaryEntry(null, 'maison') === null);
const syn = { maison: 'baraque|cabane|taudis', 'cÅ“ur': 'centre|Ã¢me' };
check('synonymes limites', JSON.stringify(dictionarySynonyms(syn, 'Maison', 2)) === JSON.stringify(['baraque', 'cabane']) && dictionarySynonyms(syn, '').length === 0 && dictionarySynonyms(null, 'maison').length === 0);
const nearby = nearbyDictionaryWords({ 'chat': {}, 'chÃ¢teau': {}, 'achat': {}, 'chien': {} }, 'chat', 5);
check('mots proches', nearby.includes('chÃ¢teau') && nearby.includes('achat') && nearby.includes('chien') === false && nearbyDictionaryWords({}, 'chat').length === 0);
check('mot au curseur', JSON.stringify(wordAtTextOffset('Le loup dort', 4)) === JSON.stringify({ word: 'loup', start: 3, end: 7 }) && wordAtTextOffset('Le loup', 7).word === 'loup' && wordAtTextOffset('', 0) === null && wordAtTextOffset('...', 1) === null);
const html = read('src/index.html');
const app = read('src/js/app.js');
const css = read('src/style.css');
check('onglet dictionnaire remplace plan', html.includes('data-tab="dictionnaire"') && !html.includes('data-tab="plan"') && html.includes('id="dictQuery"') && html.includes('id="dictContent"'));
check('chargement et rendu dictionnaire', app.includes('function ensureLexique()') && app.includes('function ensureSynonyms()') && app.includes('function renderDictionaryEntry(') && app.includes('function openDictionaryWord('));
check('double-clic et synonymes clic droit', app.includes("docBody.addEventListener('dblclick'") && app.includes("openDictionaryWord(wi.word)") && app.includes("case 'wordPlain':") && app.includes("action: 'replace-word'") && app.includes('function replaceCurrentWord('));
check('styles dictionnaire', css.includes('.dict-word{') && css.includes('.dict-chip{') && css.includes('.dict-search-field{'));

if (failures > 0) {
  console.log('md9-lexique: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-lexique: OK (' + total + ' controles)');
```

- VERIFY: `if (Select-String -Path .\tests\md9-lexique.test.mjs -SimpleMatch -Quiet -Pattern 'normalize ligatures') { 'test-written' }` -> expected: `test-written`

Note : le test complet est rejoue et doit passer a la derniere etape.

### [x] Step 3 - Onglet Dictionnaire a la place du sommaire (index.html)

- File: `src/index.html` (modify)
- Change: Remplacer exactement :

```html
            <button class="panel-tab" type="button" role="tab" data-tab="plan">Plan</button>
            <button class="panel-tab" type="button" role="tab" data-tab="analyse">Analyse</button>
```

par :

```html
            <button class="panel-tab" type="button" role="tab" data-tab="dictionnaire">Dictionnaire</button>
            <button class="panel-tab" type="button" role="tab" data-tab="analyse">Analyse</button>
```

Puis remplacer exactement :

```html
          <!-- Plan -->
          <section class="panel-view" data-view="plan" hidden>
            <div class="panel-kicker">Sommaire du document</div>
            <ol class="plan-list" id="planList">
              <li><button type="button" data-heading="La lisiÃ¨re"><span class="plan-dot"></span>La lisiÃ¨re</button></li>
              <li class="plan-sub"><button type="button" data-heading="La meute"><span class="plan-dot"></span>La meute</button></li>
              <li><button type="button" data-heading="Le retour"><span class="plan-dot"></span>Le retour</button></li>
            </ol>
            <p class="panel-note">Le sommaire suit les titres du document ouvert. Un clic mÃ¨ne au titre.</p>
          </section>
```

par :

```html
          <!-- Dictionnaire -->
          <section class="panel-view dict-view" data-view="dictionnaire" hidden>
            <div class="dict-search-field">
              <input id="dictQuery" type="search" placeholder="Chercher un motâ€¦" autocomplete="off" spellcheck="false" aria-label="Chercher un mot dans le dictionnaire">
            </div>
            <div class="dict-content" id="dictContent"><p class="panel-note">Double-cliquez sur un mot du texte ou saisissez un mot pour afficher sa dÃ©finition complÃ¨te.</p></div>
            <ol class="plan-list" id="planList" hidden></ol>
          </section>
```

- VERIFY: `if ((Select-String -Path .\src\index.html -SimpleMatch -Quiet -Pattern 'data-tab="dictionnaire"') -and -not (Select-String -Path .\src\index.html -SimpleMatch -Quiet -Pattern 'data-tab="plan"')) { 'dict-html=ok' }` -> expected: `dict-html=ok`

### [x] Step 4 - Styles du dictionnaire (style.css)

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

### [x] Step 5 - Import, etat et chargement paresseux du lexique (app.js)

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

Puis remplacer exactement :

```js
let realComments = [];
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
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function ensureDictionaryData()') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "import('./lexique.js?v=9.0.5')") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "from './lexique-tools.js?v=9.0.5'")) { 'load=ok' }` -> expected: `load=ok`

### [x] Step 6 - Rendu du dictionnaire et branchement de l'onglet (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  renderDoc();
  applyChrome();
  renderPanelContent();
  setHashIfIdle();
```

par :

```js
  renderDoc();
  applyChrome();
  renderPanelContent();
  if (tab === 'dictionnaire') { ensureDictionaryData(); renderDictionaryEntry(state.dictWord || ''); }
  setHashIfIdle();
```

Puis remplacer exactement :

```js
/* ---------- Commentaires et lien public de relecture ---------- */
```

par :

```js
/* ---------- Dictionnaire (panneau droit, double-clic, synonymes) ---------- */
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

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function renderDictionaryEntry(word)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function openDictionaryWord(word)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "if (tab === 'dictionnaire')")) { 'dictfn=ok' }` -> expected: `dictfn=ok`

### [x] Step 7 - Brancher la recherche et les puces du dictionnaire (app.js)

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

### [x] Step 8 - Mot sous le curseur et menu contextuel des synonymes (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    case 'word':
      return [
```

par :

```js
    case 'wordPlain':
      return [
        { label: 'DÃ©finition', action: 'dictionary-word', payload: { word: payload.word || '' } },
        { label: 'Synonymes', key: 'syn', submenu: synonymsSubmenu(payload.word || '') },
        { sep: true },
        { label: 'Commenter', shortcut: scLabel('comment'), action: 'comment' },
        { label: 'SuggÃ©rer une modification', action: 'suggest' },
        { label: 'Surligner Ã  revoir', action: 'review-flag' },
        { sep: true },
        { label: 'Couper', shortcut: 'Ctrl X', action: 'cut' },
        { label: 'Copier', shortcut: 'Ctrl C', action: 'copy' },
        { label: 'Coller', shortcut: 'Ctrl V', action: 'paste' }
      ];
    case 'word':
      return [
```

Puis remplacer exactement :

```js
function attachLongPress(el, handler, opts = {}) {
```

par :

```js
function wordInfoAtPoint(clientX, clientY) {
  let range = null;
  if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(clientX, clientY);
  else if (document.caretPositionFromPoint) { const pos = document.caretPositionFromPoint(clientX, clientY); if (pos && pos.offsetNode) { range = document.createRange(); range.setStart(pos.offsetNode, pos.offset); } }
  if (!range) return null;
  const node = range.startContainer;
  if (!node || node.nodeType !== 3 || !docBody.contains(node)) return null;
  if (node.parentElement && node.parentElement.closest('.doc-figure,.doc-attachment')) return null;
  const info = wordAtTextOffset(node.nodeValue || '', range.startOffset);
  if (!info) return null;
  const r = document.createRange();
  r.setStart(node, info.start);
  r.setEnd(node, info.end);
  return { word: info.word, range: r };
}
function synonymsSubmenu(word) {
  const syns = dictionarySynonyms(synonymsData, word);
  if (!syns.length) return [{ note: 'Aucun synonyme connu' }];
  return syns.map(function (s) { return { label: s, action: 'replace-word', payload: { replacement: s } }; });
}
function attachLongPress(el, handler, opts = {}) {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'wordPlain':") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function wordInfoAtPoint(') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function synonymsSubmenu(')) { 'wordplain=ok' }` -> expected: `wordplain=ok`

### [x] Step 9 - Double-clic definition et clic droit mot dans l'editeur (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
docBody.addEventListener('contextmenu', (e) => {
```

par :

```js
docBody.addEventListener('contextmenu', async (e) => {
```

Puis remplacer exactement :

```js
  // MÃ©morise la sÃ©lection ou la position du curseur pour les commandes Â« Mettre en forme Â»
  state.savedRange = null;
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0);
    if (docBody.contains(r.commonAncestorContainer)) state.savedRange = r.cloneRange();
  }
  const hasSel = sel && !sel.isCollapsed && sel.toString().trim().length > 0;
  openContextMenu('selection', e.clientX, e.clientY, { text: hasSel ? sel.toString().trim() : '' });
});

docBody.addEventListener('click', (e) => {
```

par :

```js
  // MÃ©morise la sÃ©lection ou la position du curseur pour les commandes Â« Mettre en forme Â»
  state.savedRange = null;
  const sel = window.getSelection();
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0);
    if (docBody.contains(r.commonAncestorContainer)) state.savedRange = r.cloneRange();
  }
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

docBody.addEventListener('dblclick', (e) => {
  if (e.target.closest('.doc-figure,.doc-attachment,a')) return;
  const wi = wordInfoAtPoint(e.clientX, e.clientY);
  if (!wi || !wi.word) return;
  openDictionaryWord(wi.word);
});

docBody.addEventListener('click', (e) => {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "docBody.addEventListener('dblclick'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'openDictionaryWord(wi.word);') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "openContextMenu('wordPlain', e.clientX, e.clientY, { word: wi.word });")) { 'dblclick=ok' }` -> expected: `dblclick=ok`

### [x] Step 10 - Actions dictionnaire et remplacement par synonyme (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
    case 'dictionary': closeContextMenu(); closeSheet(); showToast('Â« allumÃ©es Â» ajoutÃ© au dictionnaire'); break;
    case 'comment':
```

par :

```js
    case 'dictionary': closeContextMenu(); closeSheet(); showToast('Â« allumÃ©es Â» ajoutÃ© au dictionnaire'); break;
    case 'dictionary-word': closeContextMenu(); closeSheet(); openDictionaryWord(payload.word || ''); break;
    case 'replace-word': closeContextMenu(); closeSheet(); replaceCurrentWord(payload.replacement || ''); break;
    case 'comment':
```

Puis remplacer exactement :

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
      showToast('Synonyme appliquÃ© : Â« ' + value + ' Â»');
      return;
    } catch (e) { /* repli */ }
  }
  showToast('SÃ©lectionnez dâ€™abord un mot');
}
function runAction(action, payload = {}) {
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'dictionary-word':") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "case 'replace-word':") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function replaceCurrentWord(')) { 'dictact=ok' }` -> expected: `dictact=ok`

### [x] Step 11 - Verification finale et non-regression

- File: (aucun fichier modifie)
- Change: Lancer le test du dictionnaire et les suites existantes.
- VERIFY: `node tests/md9-lexique.test.mjs` -> expected: `md9-lexique: OK (12 controles)`
- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (13 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Onglet Dictionnaire remplace Plan, avec recherche, definition, etymologie, synonymes, famille, mots proches.
- [ ] Double-clic sur un mot ouvre le dictionnaire sur ce mot.
- [ ] Clic droit sur un mot : sous-menu Synonymes ; clic sur un synonyme remplace le mot.
- [ ] `node tests/md9-lexique.test.mjs` -> `md9-lexique: OK (12 controles)` et suites existantes vertes.

## Blockers
(vide - l'executeur remplit cette section)
