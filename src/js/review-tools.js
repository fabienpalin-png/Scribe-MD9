// ScribeMD 9 - outils de relecture (logique pure, testable sous Node).
export function normalizeComment(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const quote = String(c.quote || '').trim();
  const proposal = String(c.proposal || '').trim();
  return Object.assign({}, c, {
    quote: quote,
    message: String(c.message || '').trim(),
    proposal: proposal && proposal !== quote ? proposal : '',
    resolved: Boolean(c.resolved),
    replies: Array.isArray(c.replies) ? c.replies : [],
    createdAt: Number(c.createdAt) || 0
  });
}

export function applyProposalToText(text, quote, proposal) {
  const src = String(text == null ? '' : text);
  const q = String(quote || '').trim();
  const p = String(proposal || '').trim();
  if (!q || !p || q === p) return { text: src, applied: false };
  const idx = src.indexOf(q);
  if (idx === -1) return { text: src, applied: false };
  return { text: src.slice(0, idx) + p + src.slice(idx + q.length), applied: true };
}

export function sortCommentsForReview(list) {
  return (Array.isArray(list) ? list.slice() : []).map(normalizeComment).sort(function (a, b) {
    if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
    return b.createdAt - a.createdAt;
  });
}
