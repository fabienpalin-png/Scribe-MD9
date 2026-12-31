// ScribeMD 9 - outils de dictionnaire (logique pure, testable sous Node).
const LIGATURES = { 'œ': 'oe', 'æ': 'ae', 'ø': 'o', 'ß': 'ss', 'ð': 'd', 'þ': 'th', 'ł': 'l', 'đ': 'd', 'ı': 'i' };

export function normalizeWord(value) {
  return String(value == null ? '' : value).trim().toLocaleLowerCase('fr')
    .replace(/[’‘]/g, "'")
    .replace(/[œæøßðþłđı]/g, (c) => LIGATURES[c])
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

export function cleanWordToken(value) {
  return String(value == null ? '' : value)
    .replace(/^[^A-Za-zÀ-ÖØ-öø-ÿŒœ0-9']+|[^A-Za-zÀ-ÖØ-öø-ÿŒœ0-9']+$/g, '');
}

export function wordAtTextOffset(text, offset) {
  const s = String(text == null ? '' : text);
  let i = Math.max(0, Math.min(s.length, Number(offset) || 0));
  const isWord = (ch) => /[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9'‑’]/.test(ch || '');
  if (i >= s.length) i = s.length - 1;
  if (i < 0) return null;
  if (!isWord(s[i])) { if (i > 0 && isWord(s[i - 1])) i -= 1; else return null; }
  let start = i, end = i + 1;
  while (start > 0 && isWord(s[start - 1])) start -= 1;
  while (end < s.length && isWord(s[end])) end += 1;
  const raw = s.slice(start, end);
  const word = raw.replace(/^[’'‑]+|[’'‑]+$/g, '');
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
