# Plan 014 - Module de recherche MD9 (search.js)

Status: DONE

## Goal
Créer le module ES pur `src/js/search.js` (recherche non chevauchante, casse et mot entier, extrait HTML échappé avec `<mark>`) et sa suite de tests `tests/md9-search.test.mjs`.

## Context
- Projet : `MD9\v1` (ScribeMD 9.0.0), modules ES vanilla, tests Node (`node:assert`).
- `src/js/search.js` n'existe pas encore. Aucun autre fichier ne doit être modifié.
- Le module est pur (aucun accès DOM) pour être testable sous Node.

## Files allowed
- create: `src/js/search.js`
- create: `tests/md9-search.test.mjs`

## Out of scope
- Toute modification de `src/index.html`, `src/js/app.js`, `src/app.css` ou d'un autre fichier.
- Le branchement dans l'interface (fait séparément).

## Steps

### [x] Step 1 - Créer le module src/js/search.js

- File: `src/js/search.js` (create)
- Change: Créer un module ES exportant exactement les deux fonctions suivantes (code complet) :

```js
// ScribeMD 9 - recherche dans le texte (logique pure, testable sous Node).

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function isWordChar(ch) {
  return Boolean(ch) && /[\p{L}\p{N}_]/u.test(ch);
}

export function findSearchMatches(text, query, caseSensitive, wholeWord) {
  const source = String(text == null ? '' : text);
  const needle = String(query == null ? '' : query);
  if (!needle) return [];
  const hay = caseSensitive ? source : source.toLowerCase();
  const look = caseSensitive ? needle : needle.toLowerCase();
  const out = [];
  let from = 0;
  while (from <= hay.length - look.length) {
    const index = hay.indexOf(look, from);
    if (index === -1) break;
    const end = index + look.length;
    let ok = true;
    if (wholeWord) {
      if (isWordChar(source[index - 1]) || isWordChar(source[end])) ok = false;
    }
    if (ok) {
      out.push({ start: index, end: end });
      from = end;
    } else {
      from = index + 1;
    }
  }
  return out;
}

export function searchExcerptHtml(text, start, end) {
  const source = String(text == null ? '' : text);
  const s = Math.max(0, Math.min(source.length, Number(start) || 0));
  const e = Math.max(s, Math.min(source.length, Number(end) || 0));
  const radius = 40;
  const from = Math.max(0, s - radius);
  const to = Math.min(source.length, e + radius);
  return (from > 0 ? '…' : '') + escapeHtml(source.slice(from, s)) +
    '<mark>' + escapeHtml(source.slice(s, e)) + '</mark>' +
    escapeHtml(source.slice(e, to)) + (to < source.length ? '…' : '');
}
```

- VERIFY: `node -e "const fs=require('fs'); const src=fs.readFileSync('src/js/search.js','utf8'); console.log(src.includes('export function findSearchMatches')?'search=ok':'search=no');"` -> expected: `search=ok`

### [x] Step 2 - Créer la suite de tests tests/md9-search.test.mjs

- File: `tests/md9-search.test.mjs` (create)
- Change: Créer la suite de tests suivante (code complet) :

```js
import assert from 'node:assert/strict';
import { findSearchMatches, searchExcerptHtml } from '../src/js/search.js';

const simple = findSearchMatches('le loup et le loup', 'loup', false, false);
assert.deepEqual(simple, [{ start: 3, end: 7 }, { start: 15, end: 19 }]);

assert.equal(findSearchMatches('Le Loup', 'loup', true, false).length, 0);
assert.equal(findSearchMatches('Le Loup', 'loup', false, false).length, 1);
assert.equal(findSearchMatches('Le Loup', 'loup', false, false)[0].start, 3);

const words = findSearchMatches('loup loup-x xloup loup', 'loup', false, true);
assert.equal(words.length, 2);
assert.deepEqual(words, [{ start: 0, end: 4 }, { start: 18, end: 22 }]);

const accent = findSearchMatches('élevé élèves ÉLEVÉ', 'élevé', false, true);
assert.equal(accent.length, 2);

assert.deepEqual(findSearchMatches('abc', '', false, false), []);
assert.equal(findSearchMatches('aaa', 'aa', false, false).length, 1);

const html = searchExcerptHtml('le <loup> & co', 3, 9);
assert.ok(html.includes('<mark>&lt;loup&gt;</mark>'));
assert.ok(html.includes('&amp;'));

console.log('md9-search: OK');
```

- VERIFY: `node tests\md9-search.test.mjs` -> expected: `md9-search: OK`

## Definition of done
- [x] `src/js/search.js` exporte `findSearchMatches` et `searchExcerptHtml`.
- [x] `node tests\md9-search.test.mjs` affiche `md9-search: OK`.
- [x] Aucun autre fichier modifié.

## Blockers
(empty - the executor fills this section)
