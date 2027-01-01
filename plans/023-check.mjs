// Self-check for plan 023 (liens de partage relecture nominatifs par email)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
function assert(name, fn) {
  try { fn(); console.log('  ✓ ' + name); pass++; }
  catch (e) { console.log('  ✗ ' + name + ': ' + e.message); fail++; }
}
const appJs = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'app.js'), 'utf8');
const apiPhp = fs.readFileSync(path.join(__dirname, '..', 'server', 'md8_review_api.php'), 'utf8');
const reviewClientJs = fs.readFileSync(path.join(__dirname, '..', 'server', 'review-client.js'), 'utf8');

// 1. Stockage multi-liens par docId
assert('realReviewLinks returns object with arrays', () => {
  if (!appJs.includes('if (!all[docId]) all[docId] = [];')) throw new Error('missing array init');
  if (!appJs.includes('all[docId].push(entry);')) throw new Error('missing push');
});

// 2. Dialog avec email, révoquer, renouveler, et envoi email à la création
assert('dialog: email field + revoke + renew + send_email', () => {
  if (!appJs.includes('Lien de partage relecture')) throw new Error('missing title');
  if (!appJs.includes('rl-new-email')) throw new Error('missing email input');
  if (!appJs.includes('rl-revoke')) throw new Error('missing revoke');
  if (!appJs.includes('rl-renew')) throw new Error('missing renew');
  if (!appJs.includes('send_email: true')) throw new Error('missing send_email payload');
  if (!appJs.includes('email_message')) throw new Error('missing email_message');
});

// 3. Plus de lien autonome local ni de bouton copier
assert('no autonomous link and no copy button', () => {
  if (appJs.includes('realEncodeReviewLink')) throw new Error('autonomous link still present');
  if (appJs.includes('rl-copy')) throw new Error('copy button still present');
});

// 4. API serveur : create envoie l email, revoke/renew modifient closed_at
assert('API: send_email + revoke/renew actions', () => {
  if (!apiPhp.includes('send_email')) throw new Error('missing send_email');
  if (!apiPhp.includes('email_message')) throw new Error('missing email_message');
  if (!apiPhp.includes("action === 'revoke'")) throw new Error('missing revoke');
  if (!apiPhp.includes("action === 'renew'")) throw new Error('missing renew');
  if (!apiPhp.includes('md8_send_mail')) throw new Error('missing mail call');
});

// 5. review-client.js : pseudo dérivé de l email
assert('review-client.js has pseudo from email logic', () => {
  if (!reviewClientJs.includes('md8_review_pseudo_')) throw new Error('missing storage key');
  if (!reviewClientJs.includes('reviewer_email')) throw new Error('missing reviewer_email read');
  if (!reviewClientJs.includes('localStorage.setItem(storageKey, initialPseudo)')) throw new Error('missing save');
});
console.log('CHECK: ' + pass + '/' + (pass + fail));
process.exit(fail > 0 ? 1 : 0);
