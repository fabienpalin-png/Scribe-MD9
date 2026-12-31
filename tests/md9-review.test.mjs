import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeComment, applyProposalToText, sortCommentsForReview } from '../src/js/review-tools.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
let failures = 0;
let total = 0;
const check = (name, ok) => { total += 1; if (!ok) { failures += 1; console.log('FAIL ' + name); } };

const legacy = normalizeComment({ id: 'c1', quote: ' loup ', message: ' ok ', createdAt: '42' });
check('commentaire ancien normalise', legacy.quote === 'loup' && legacy.message === 'ok' && Array.isArray(legacy.replies) && legacy.replies.length === 0 && legacy.proposal === '' && legacy.resolved === false && legacy.createdAt === 42);
check('proposition identique au passage ignoree', normalizeComment({ quote: 'loup', proposal: ' loup ' }).proposal === '' && normalizeComment({ quote: 'loup', proposal: 'renard' }).proposal === 'renard');
check('proposition appliquee', applyProposalToText('Le loup court', 'loup', 'renard').applied === true && applyProposalToText('Le loup court', 'loup', 'renard').text === 'Le renard court');
check('proposition absente ou vide', applyProposalToText('Le loup court', 'chat', 'renard').applied === false && applyProposalToText('', 'loup', 'renard').applied === false && applyProposalToText('loup', 'loup', 'loup').applied === false);
const sorted = sortCommentsForReview([{ id: 'a', resolved: true, createdAt: 10 }, { id: 'b', resolved: false, createdAt: 5 }, { id: 'c', resolved: false, createdAt: 20 }]);
check('non resolus en premier', sorted.map((c) => c.id).join(',') === 'c,b,a');
check('tri liste vide et limite', sortCommentsForReview([]).length === 0 && sortCommentsForReview(null).length === 0);
check('decomposition non NFD', normalizeComment({ quote: 'cœur', proposal: 'cœur' }).proposal === '' && normalizeComment({ quote: 'cœur', proposal: 'âme' }).proposal === 'âme');
const app = read('src/js/app.js');
const css = read('src/style.css');
const html = read('src/index.html');
check('proposition dans le modele et le rendu', app.includes("proposal: p && p !== q ? p : ''") && app.includes('Accepter la modification') && app.includes('function applyRealCommentProposal('));
check('commentaire en premier en relecture', app.includes("state.panel === 'relecture' && ['selection','word','wordPlain'].includes(kind)") && app.includes("it.action === 'comment'"));
check('surligner a revoir persistant', app.includes('doc_review_flags_') && app.includes('function addReviewFlagFromSelection(') && app.includes('function removeReviewFlag(') && app.includes("case 'review-flag':"));
check('surlignage et propositions css', css.includes('::highlight(md-comment)') && css.includes('::highlight(md-review-flag)') && css.includes('.review-proposal-label{') && app.includes('applyDocReviewHighlights();'));
check('mode relecture dans le menu', app.includes("label: 'Mode relecture'"));

if (failures > 0) {
  console.log('md9-review: ' + failures + ' FAILURE(S)');
  process.exit(1);
}
console.log('md9-review: OK (' + total + ' controles)');
