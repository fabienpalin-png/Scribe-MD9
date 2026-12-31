# Plan 021 - Analyse : surlignage des mots et des phrases au clic comme dans MD8

Status: DONE

## Goal
1. Dans l'onglet Analyse, cliquer un mot repete surligne toutes ses occurrences dans le document ; cliquer une phrase de la liste « Phrases les plus longues » surligne cette phrase.
2. Un second clic efface le surlignage ; le surlignage est efface a la fermeture du panneau.
3. Ajouter l'auto-check de l'analyse et garder toutes les suites vertes.

## Context
- Projet MD9/v1, ScribeMD 9. Interface : `src/js/app.js` (IIFE navigateur), `src/index.html`, `src/style.css`, module `src/js/stats.js` (exporte `computeStatistics` avec `longestSentences`, `topRepeatedWords`, `repeatedWords`).
- Plan 020 a ajoute `function rangesForTerm(root, term, wholeWord)` et `function docTextNodes(root)` dans app.js ; les reutiliser.
- Tests existants : `node tests/md9-shell.test.mjs`, `node tests/md9-sidebar.test.mjs`, `node tests/md9-touch.test.mjs`, `node tests/md9-anchors.test.mjs`, `node tests/md9-ui.test.mjs`, `node tests/md9-lexique.test.mjs`, `node tests/md9-review.test.mjs`, `npm test --silent`.

## Files allowed
- modify: `src/js/app.js`
- modify: `src/index.html`
- modify: `src/style.css`
- create: `tests/md9-analyse.test.mjs`

## Out of scope
- Les autres modules, les donnees, serveur, Tauri, version.

## Steps

### [x] Step 1 - Import de computeStatistics et etat du surlignage (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
import { normalizeComment, applyProposalToText, sortCommentsForReview } from './review-tools.js?v=9.0.5';
```

par :

```js
import { normalizeComment, applyProposalToText, sortCommentsForReview } from './review-tools.js?v=9.0.5';
import { computeStatistics } from './stats.js?v=9.0.5';
```

Puis remplacer exactement :

```js
  activeRepeat: 'loup',
```

par :

```js
  activeRepeat: 'loup',
  highlightTerm: '',
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "import { computeStatistics } from './stats.js?v=9.0.5';") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "highlightTerm: '',")) { 'import=ok' }` -> expected: `import=ok`

### [x] Step 2 - Liste des phrases les plus longues dans l'onglet Analyse (index.html)

- File: `src/index.html` (modify)
- Change: Remplacer exactement :

```html
            <button class="link-btn" id="repeatAll" type="button">Tout voir</button>
          </section>
```

par :

```html
            <button class="link-btn" id="repeatAll" type="button">Tout voir</button>
            <p class="panel-note" id="analyseHighlight"></p>
            <div class="section-label">Phrases les plus longues</div>
            <div class="phrase-list" id="phraseList"></div>
          </section>
```

- VERIFY: `if ((Select-String -Path .\src\index.html -SimpleMatch -Quiet -Pattern 'id="phraseList"') -and (Select-String -Path .\src\index.html -SimpleMatch -Quiet -Pattern 'id="analyseHighlight"')) { 'analyse-html=ok' }` -> expected: `analyse-html=ok`

### [x] Step 3 - Styles des phrases et du surlignage (style.css)

- File: `src/style.css` (modify)
- Change: Remplacer exactement :

```css
.repeat-row.selected{background:var(--active)}
```

par :

```css
.repeat-row.selected{background:var(--active)}
.phrase-list{display:flex;flex-direction:column;gap:2px;margin:0 -8px}
.phrase-row{display:flex;align-items:flex-start;gap:10px;width:100%;min-height:38px;padding:6px 14px;border:none;border-radius:8px;background:transparent;color:#2b2b27;font-size:13px;text-align:left;line-height:1.45}
.phrase-row:hover{background:var(--hover)}
.phrase-row.selected{background:var(--active)}
::highlight(md-repeat){background-color:#f2d79f;color:inherit}
:root[data-theme="dark"] .phrase-row{color:#d9d7d0}
:root[data-theme="dark"] ::highlight(md-repeat){background-color:#6b5324;color:#fff8e8}
```

- VERIFY: `if ((Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '::highlight(md-repeat)') -and (Select-String -Path .\src\style.css -SimpleMatch -Quiet -Pattern '.phrase-row{')) { 'analyse-css=ok' }` -> expected: `analyse-css=ok`

### [x] Step 4 - Statistiques reelles, surlignage et effacement (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
function realComputeStats() {
  const text = ((docBody && docBody.innerText) || '').replace(/\s+/g, ' ').trim();
  const words = text ? text.split(/\s+/).filter(Boolean) : [];
  const sentences = text ? (text.match(/[^.!?…]+[.!?…]+(?=\s|$)|[^.!?…]+$/g) || []) : [];
  const freq = {};
  words.forEach(function (w) {
    const k = w.toLowerCase().replace(/^[^a-zA-ZÀ-ÿ0-9']+|[^a-zA-ZÀ-ÿ0-9']+$/g, '');
    if (k.length < 4) return;
    freq[k] = (freq[k] || 0) + 1;
  });
  const repeats = Object.keys(freq).filter(function (k) { return freq[k] > 1; }).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 12);
  const unique = new Set(words.map(function (w) { return w.toLowerCase(); })).size;
  return { words: words.length, sentences: sentences.length, avg: sentences.length ? (words.length / sentences.length).toFixed(1).replace('.', ',') : '0', unique, diversity: words.length ? (unique / words.length * 100).toFixed(1).replace('.', ',') : '0', repeats, freq };
}
```

par :

```js
function clearAnalyseHighlight() {
  state.highlightTerm = '';
  if (window.CSS && CSS.highlights && typeof CSS.highlights.delete === 'function') {
    try { CSS.highlights.delete('md-repeat'); } catch (e) { /* ignore */ }
  }
}
function highlightInDocument(term, wholeWord, kind) {
  const value = String(term || '');
  if (!value) return;
  const status = document.getElementById('analyseHighlight');
  if (state.highlightTerm === value) {
    clearAnalyseHighlight();
    if (status) status.textContent = 'Surlignage effacé.';
    return;
  }
  clearAnalyseHighlight();
  const ranges = rangesForTerm(docBody, value, wholeWord);
  if (!ranges.length) { if (status) status.textContent = 'Aucune occurrence de « ' + value + ' » dans le document.'; return; }
  if (window.CSS && CSS.highlights && typeof Highlight !== 'undefined') {
    try { const hl = new Highlight(); ranges.forEach(function (r) { hl.add(r); }); CSS.highlights.set('md-repeat', hl); }
    catch (e) { try { const s = window.getSelection(); s.removeAllRanges(); s.addRange(ranges[0]); } catch (_) { /* ignore */ } }
  } else {
    try { const s = window.getSelection(); s.removeAllRanges(); s.addRange(ranges[0]); } catch (_) { /* ignore */ }
  }
  state.highlightTerm = value;
  if (status) status.textContent = ranges.length + ' occurrence' + (ranges.length > 1 ? 's' : '') + ' surlignée' + (ranges.length > 1 ? 's' : '') + ' pour « ' + value + ' » (' + (kind === 'phrase' ? 'phrase' : 'mot') + '). Cliquez à nouveau pour effacer.';
  try { ranges[0].startContainer.parentElement.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* ignore */ }
}
function realComputeStats() {
  const stats = computeStatistics(currentRealMarkdown(), { excludeStopwords: true });
  const repeats = stats.topRepeatedWords.slice(0, 12).map(function (e) { return e[0]; });
  const freq = {};
  stats.repeatedWords.forEach(function (e) { freq[e[0]] = e[1]; });
  return {
    words: stats.totalWords,
    sentences: stats.totalSentences,
    avg: String(stats.averageSentenceLength.toFixed(1)).replace('.', ','),
    unique: stats.uniqueWords,
    diversity: String(stats.lexicalDiversity.toFixed(1)).replace('.', ','),
    repeats: repeats,
    freq: freq,
    phrases: stats.longestSentences.slice(0, 5)
  };
}
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'function highlightInDocument(term, wholeWord, kind)') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "CSS.highlights.set('md-repeat'") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'phrases: stats.longestSentences.slice(0, 5)')) { 'analysefn=ok' }` -> expected: `analysefn=ok`

### [x] Step 5 - Clics repetitions et phrases (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
repeatList.addEventListener('click', (e) => {
  const row = e.target.closest('[data-repeat]');
  if (!row) return;
  state.activeRepeat = row.dataset.repeat;
  if (row.dataset.repeat === 'loup') {
    state.markLoup = state.docId === 'vieux-loup';
    renderDoc();
  } else {
    state.markLoup = false;
    renderDoc();
    showToast('Répétitions de « ' + row.dataset.repeat + ' » — ' + row.querySelector('.repeat-count').textContent + ' occurrences');
  }
  renderPanelContent();
});
```

par :

```js
repeatList.addEventListener('click', (e) => {
  const row = e.target.closest('[data-repeat]');
  if (!row) return;
  state.activeRepeat = row.dataset.repeat;
  highlightInDocument(row.dataset.repeat, true, 'word');
  renderPanelContent();
});
const phraseList = document.getElementById('phraseList');
if (phraseList) phraseList.addEventListener('click', (e) => {
  const row = e.target.closest('[data-phrase]');
  if (!row) return;
  highlightInDocument(row.dataset.phrase, false, 'phrase');
  renderPanelContent();
});
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "highlightInDocument(row.dataset.repeat, true, 'word')") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "highlightInDocument(row.dataset.phrase, false, 'phrase')")) { 'clicks=ok' }` -> expected: `clicks=ok`

### [x] Step 6 - Rendu des repetitions, des phrases et etat selectionne (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
  if (repeatList) {
    repeatList.innerHTML = st.repeats.length ? st.repeats.map(function (w) { return '<button class="repeat-row" type="button" data-repeat="' + esc(w) + '"><span>' + esc(w) + '</span><span class="repeat-count">' + st.freq[w] + '</span></button>'; }).join('') : '<div class="panel-note">Aucune répétition notable.</div>';
  }
```

par :

```js
  if (repeatList) {
    repeatList.innerHTML = st.repeats.length ? st.repeats.map(function (w) { return '<button class="repeat-row' + (state.highlightTerm === w ? ' selected' : '') + '" type="button" data-repeat="' + esc(w) + '"><span>' + esc(w) + '</span><span class="repeat-count">' + st.freq[w] + '</span></button>'; }).join('') : '<div class="panel-note">Aucune répétition notable.</div>';
  }
  const phraseListEl = document.getElementById('phraseList');
  if (phraseListEl) {
    phraseListEl.innerHTML = (st.phrases && st.phrases.length) ? st.phrases.map(function (p, i) {
      const shortText = p.text.length > 70 ? p.text.slice(0, 70) + '…' : p.text;
      return '<button class="phrase-row' + (state.highlightTerm === p.text ? ' selected' : '') + '" type="button" data-phrase="' + esc(p.text) + '"><span class="repeat-count">' + p.length + ' mots</span><span>' + (i + 1) + '. ' + esc(shortText) + '</span></button>';
    }).join('') : '<div class="panel-note">Aucune phrase.</div>';
  }
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "const phraseListEl = document.getElementById('phraseList');") -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern "class=\"phrase-row' + (state.highlightTerm === p.text ? ' selected' : '')")) { 'renderanalyse=ok' }` -> expected: `renderanalyse=ok`

### [x] Step 7 - Effacer le surlignage a la fermeture du panneau (app.js)

- File: `src/js/app.js` (modify)
- Change: Remplacer exactement :

```js
function closePanel() {
  clearSearchHighlights();
```

par :

```js
function closePanel() {
  clearSearchHighlights();
  clearAnalyseHighlight();
```

- VERIFY: `if ((Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern 'clearSearchHighlights();') -and (Select-String -Path .\src\js\app.js -SimpleMatch -Quiet -Pattern '  clearAnalyseHighlight();')) { 'closepanel=ok' }` -> expected: `closepanel=ok`

### [x] Step 8 - Auto-check de l'analyse (tests/md9-analyse.test.mjs)

- File: `tests/md9-analyse.test.mjs` (create)
- Change: Creer le fichier avec exactement ce contenu :

```js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const app = read('src/js/app.js');
const css = read('src/style.css');
const html = read('src/index.html');

let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

check('import statistiques', app.includes("import { computeStatistics } from './stats.js?v=9.0.5';") && app.includes("highlightTerm: '',"));
check('surbrillance mots et phrases', app.includes('function highlightInDocument(term, wholeWord, kind)') && app.includes("CSS.highlights.set('md-repeat'") && app.includes("highlightInDocument(row.dataset.repeat, true, 'word')") && app.includes("highlightInDocument(row.dataset.phrase, false, 'phrase')"));
check('liste des phrases rendue', html.includes('id="phraseList"') && html.includes('id="analyseHighlight"') && app.includes("const phraseListEl = document.getElementById('phraseList');") && app.includes('data-phrase="') && app.includes('phrases: stats.longestSentences.slice(0, 5)'));
check('styles et nettoyage', css.includes('::highlight(md-repeat)') && css.includes('.phrase-row{') && app.includes('function clearAnalyseHighlight()') && app.includes('clearAnalyseHighlight();'));

if (failures > 0) {
  console.log('md9-analyse: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-analyse: OK (' + total + ' controles)');
```

- VERIFY: `node tests/md9-analyse.test.mjs` -> expected: `md9-analyse: OK (4 controles)`

### [x] Step 9 - Non-regression finale

- File: (aucun fichier modifie)
- Change: Lancer toutes les suites.
- VERIFY: `node tests/md9-shell.test.mjs` -> expected: `md9-shell: OK`
- VERIFY: `node tests/md9-sidebar.test.mjs` -> expected: `md9-sidebar: OK (8 controles)`
- VERIFY: `node tests/md9-touch.test.mjs` -> expected: `md9-touch: OK (13 controles)`
- VERIFY: `node tests/md9-anchors.test.mjs` -> expected: `md9-anchors: OK (11 controles)`
- VERIFY: `node tests/md9-ui.test.mjs` -> expected: `md9-ui: OK (6 controles)`
- VERIFY: `node tests/md9-lexique.test.mjs` -> expected: `md9-lexique: OK (12 controles)`
- VERIFY: `node tests/md9-review.test.mjs` -> expected: `md9-review: OK (12 controles)`
- VERIFY: `npm test --silent` -> expected: `prototype: OK (226 controles)`

## Definition of done
- [ ] Analyse : clic sur un mot repete surligne toutes ses occurrences ; clic sur une phrase surligne la phrase ; second clic efface.
- [ ] Le surlignage est efface a la fermeture du panneau.
- [ ] `node tests/md9-analyse.test.mjs` -> `md9-analyse: OK (4 controles)` et toutes les suites vertes.

## Blockers
(vide - l'executeur remplit cette section)
