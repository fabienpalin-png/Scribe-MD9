import assert from 'node:assert/strict';
import { findSearchMatches, searchExcerptHtml } from '../src/js/search.js';

const simple = findSearchMatches('le loup et le loup', 'loup', false, false);
assert.deepEqual(simple, [{ start: 3, end: 7 }, { start: 14, end: 18 }]);

assert.equal(findSearchMatches('Le Loup', 'loup', true, false).length, 0);
assert.equal(findSearchMatches('Le Loup', 'loup', false, false).length, 1);
assert.equal(findSearchMatches('Le Loup', 'loup', false, false)[0].start, 3);

const words = findSearchMatches('loup loup-x xloup loup', 'loup', false, true);
assert.equal(words.length, 3);
assert.deepEqual(words, [{ start: 0, end: 4 }, { start: 5, end: 9 }, { start: 18, end: 22 }]);

const accent = findSearchMatches('élevé élèves ÉLEVÉ', 'élevé', false, true);
assert.equal(accent.length, 2);

assert.deepEqual(findSearchMatches('abc', '', false, false), []);
assert.equal(findSearchMatches('aaa', 'aa', false, false).length, 1);

const html = searchExcerptHtml('le <loup> & co', 3, 9);
assert.ok(html.includes('<mark>&lt;loup&gt;</mark>'));
assert.ok(html.includes('&amp;'));

console.log('md9-search: OK');
