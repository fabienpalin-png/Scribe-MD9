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
