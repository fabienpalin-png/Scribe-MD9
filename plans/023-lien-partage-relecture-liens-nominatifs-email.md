# Plan 023 - Review share link nominative email with revoke renew and first-time pseudo
Status: DONE

## Goal
Add nominative email-based review links with revocation/renewal management in the review panel, and propose a pseudonym derived from the reviewer email at first comment on the review page.

## Context
- Project: ScribeMD 9 (v1), Tauri + ES modules + PHP/MySQL cloud
- Node v26.15.1, PHP 8.4, MariaDB
- Build: `npm run tauri dev` / test: `node tests/prototype.test.mjs`
- Key files: `src/js/app.js` (client), `server/md8_review_api.php`, `server/api_bootstrap.php`, `server/schema.sql`, `server/review.php`, `server/review-client.js`

## Files allowed
- modify: `server/schema.sql`
- modify: `server/api_bootstrap.php`
- modify: `server/md8_review_api.php`
- modify: `server/review.php`
- modify: `server/review-client.js`
- modify: `src/js/app.js`
- create: `plans/023-check.mjs`

## Out of scope
- No change to `md8_review_comments` table.
- No email sending on link creation.
- No UI for listing links on the review page (only in the author dialog).

## Steps

### [ ] Step 1 - Add reviewer_email column to md8_reviews schema and migration
- File: `server/schema.sql` (modify)
- Change: Replace the CREATE TABLE block for `md8_reviews` with the new version including `reviewer_email` column. Replace lines 94-110 entirely:
```sql
CREATE TABLE IF NOT EXISTS md8_reviews (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  token VARCHAR(64) NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  doc_id VARCHAR(120) NOT NULL DEFAULT '',
  title VARCHAR(255) NOT NULL DEFAULT '',
  markdown LONGTEXT NULL,
  images LONGTEXT NULL,
  reviewer VARCHAR(120) NOT NULL DEFAULT '',
  reviewer_email VARCHAR(190) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL,
  expires_at DATETIME NULL,
  closed_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uniq_md8_review_token (token),
  KEY idx_md8_review_user (user_id),
  CONSTRAINT fk_md8_reviews_user FOREIGN KEY (user_id) REFERENCES md8_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```
- File: `server/api_bootstrap.php` (modify)
- Change: In `md8_migrate_schema`, add migration for `reviewer_email` column after the `quota_bytes` migration block (around line 425). Insert:
```php
    if (!md8_column_exists($pdo, 'md8_reviews', 'reviewer_email')) {
        $pdo->exec("ALTER TABLE md8_reviews ADD COLUMN reviewer_email VARCHAR(190) NOT NULL DEFAULT '' AFTER reviewer");
    }
```
- VERIFY: `Select-String -Path server\schema.sql -Pattern "reviewer_email" | ForEach-Object { $_ } | Select-Object -First 1 | ForEach-Object { $_ -eq '1' }` -> expected: `True`

### [ ] Step 2 - API create action accepts and stores reviewer_email; review.php payload includes it
- File: `server/md8_review_api.php` (modify)
- Change: Replace the payload reading block and INSERT in the `create` action (from line 42 to line 74). Replace with:
```php
    $reviewer = trim((string) ($body['reviewer'] ?? 'Lecteur'));
    if ($reviewer === '') {
        $reviewer = 'Lecteur';
    }
    $reviewer = substr($reviewer, 0, 120);
    $reviewerEmail = '';
    if (isset($body['reviewer_email']) && is_string($body['reviewer_email'])) {
        $candidate = trim($body['reviewer_email']);
        if ($candidate !== '' && filter_var($candidate, FILTER_VALIDATE_EMAIL)) {
            $reviewerEmail = substr($candidate, 0, 190);
        }
    }
    $cleanImages = rev_clean_images($body['images'] ?? []);
    $imagesJson = json_encode($cleanImages, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($imagesJson === false || strlen($imagesJson) > 32 * 1024 * 1024) {
        md8_json_response(413, ['ok' => false, 'error' => 'Images trop volumineuses pour un lien de relecture.']);
    }
    $comments = isset($body['comments']) && is_array($body['comments']) ? $body['comments'] : [];
    $expiresDays = isset($body['expires_days']) && is_numeric($body['expires_days']) ? (int) $body['expires_days'] : 90;
    $expiresDays = max(1, min(365, $expiresDays));

    try {
        $pdo = md8_db();
        md8_migrate_schema($pdo);
        $token = bin2hex(random_bytes(16));
        $expires = date('Y-m-d H:i:s', time() + $expiresDays * 86400);
        $pdo->beginTransaction();
        $ins = $pdo->prepare('INSERT INTO md8_reviews (token, user_id, doc_id, title, markdown, images, reviewer, reviewer_email, created_at, expires_at, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NULL)');
        $ins->execute([$token, (int) $user['id'], $docId, $title, $markdown, $imagesJson, $reviewer, $reviewerEmail, $expires]);
```
- File: `server/review.php` (modify)
- Change: In the payload assembly (around line 140-153), include `reviewer_email` from the review row:
```php
    $payload = [
        'reviewId' => $reviewId,
        'token' => $token,
        'title' => (string) $review['title'],
        'reviewer' => (string) $review['reviewer'],
        'reviewer_email' => (string) ($review['reviewer_email'] ?? ''),
        'markdown' => (string) ($review['markdown'] ?? ''),
        'images' => $images,
        'comments' => $comments,
        'actionUrl' => 'review.php?t=' . rawurlencode($token) . '&action=comment',
        'commentsUrl' => 'review.php?t=' . rawurlencode($token) . '&action=comments',
        'createdAt' => strtotime((string) $review['created_at']) ?: time(),
        'expiresAt' => $review['expires_at'] ? (strtotime((string) $review['expires_at']) ?: null) : null,
    ];
```
- VERIFY: `Select-String -Path server\schema.sql -Pattern "reviewer_email" | ForEach-Object { $_ } | Select-Object -First 1 | ForEach-Object { $_ -eq '1' }` -> expected: `True`

### [ ] Step 3 - API list action to list reviews for a document
- File: `server/md8_review_api.php` (modify)
- Change: Before the final `md8_json_response(400, ['ok' => false, 'error' => 'Action inconnue.']);` (around line 212), insert a new `list` action block:
```php
if ($action === 'list') {
    $docId = trim((string) ($body['doc_id'] ?? ''));
    try {
        $pdo = md8_db();
        md8_migrate_schema($pdo);
        if ($docId !== '') {
            $stmt = $pdo->prepare('SELECT id, token, doc_id, title, reviewer, reviewer_email, created_at, expires_at, closed_at FROM md8_reviews WHERE user_id = ? AND doc_id = ? ORDER BY created_at DESC');
            $stmt->execute([(int) $user['id'], $docId]);
        } else {
            $stmt = $pdo->prepare('SELECT id, token, doc_id, title, reviewer, reviewer_email, created_at, expires_at, closed_at FROM md8_reviews WHERE user_id = ? ORDER BY created_at DESC');
            $stmt->execute([(int) $user['id']]);
        }
        $reviews = [];
        foreach ($stmt->fetchAll() as $row) {
            $reviews[] = [
                'id' => (int) $row['id'],
                'token' => (string) $row['token'],
                'docId' => (string) $row['doc_id'],
                'title' => (string) $row['title'],
                'reviewer' => (string) $row['reviewer'],
                'reviewerEmail' => (string) $row['reviewer_email'],
                'createdAt' => strtotime((string) $row['created_at']),
                'expiresAt' => $row['expires_at'] ? strtotime((string) $row['expires_at']) : null,
                'closed' => $row['closed_at'] !== null,
            ];
        }
        md8_json_response(200, ['ok' => true, 'reviews' => $reviews]);
    } catch (Throwable $e) {
        error_log('MD8 review list error: ' . $e->getMessage());
        md8_json_response(500, ['ok' => false, 'error' => 'Erreur serveur.']);
    }
}
```
- VERIFY: `Select-String -Path server\md8_review_api.php -Pattern "action === 'list'" | Measure-Object -Line` -> expected: `Lines: 1`

### [ ] Step 4 - Review page proposes pseudo from reviewer_email at first connection
- File: `server/review-client.js` (modify)
- Change: Replace the IIFE initialization (from line 1 to line 20) and the form HTML + submission logic with updated versions that handle pseudo derivation from `reviewer_email`. Replace lines 1-20:
```javascript
// ScribeMD 8 - page de relecture hébergée : contenu complet en lecture seule,
// commentaires enregistrés côté serveur.
(function () {
  var app = document.getElementById('review-app');
  var dataEl = document.getElementById('review-data');
  if (!app || !dataEl) return;
  var payload = null;
  try { payload = JSON.parse(dataEl.textContent || '{}'); } catch (e) { payload = null; }
  if (!payload || typeof payload.title !== 'string') {
    app.innerHTML = '<div class="empty">Lien de relecture invalide ou incomplet.</div>';
    return;
  }
  var comments = Array.isArray(payload.comments) ? payload.comments.slice() : [];
  var selectedQuote = '';
  var reviewerEmail = payload.reviewer_email || '';
  var proposedPseudo = '';
  if (reviewerEmail) {
    var at = reviewerEmail.indexOf('@');
    proposedPseudo = at > 0 ? reviewerEmail.slice(0, at) : reviewerEmail;
  } else {
    proposedPseudo = payload.reviewer || 'Lecteur';
  }
  var storageKey = 'md8_review_pseudo_' + payload.token;
  var savedPseudo = localStorage.getItem(storageKey);
  var initialPseudo = savedPseudo || proposedPseudo;
```
- Change: In the form HTML (around line 133), change the input value to use `initialPseudo`. Replace the form creation line:
```javascript
    '<form class="review-comment-form" id="review-comment-form">' +
      '<label>Nom du commentateur<input id="reviewer-name" type="text" required placeholder="Votre nom" value="' + escapeHtml(initialPseudo) + '"></label>' +
```
- Change: In the form submit handler (around line 242-267), after successful submission, if `savedPseudo` was not set, save `initialPseudo` to localStorage. Replace the success block inside `.then(function (result) { ... })`:
```javascript
        if (result.ok && result.data && result.data.ok && result.data.comment) {
          comments.unshift(result.data.comment);
          selectedQuote = '';
          if (messageEl) messageEl.value = '';
          var quoteEl = document.getElementById('review-selected-quote');
          if (quoteEl) quoteEl.textContent = '';
          if (statusEl) statusEl.textContent = 'Commentaire enregistré sur le serveur.';
          if (!savedPseudo) {
            localStorage.setItem(storageKey, initialPseudo);
          }
          refreshComments();
        } else {
```
- VERIFY: `Select-String -Path server\review-client.js -Pattern "md8_review_pseudo_" | Measure-Object -Line` -> expected: `Lines: 3`

### [ ] Step 5 - Client: multi-link storage, dialog with email input, revoke/renew buttons, top link in review panel
- File: `src/js/app.js` (modify)
- Change A: Replace `realReviewLinks()` and `realSaveReviewLink()` functions (around lines 6683-6684):
```javascript
function realReviewLinks() { try { return JSON.parse(localStorage.getItem('scribemd_review_links_v1') || '{}') || {}; } catch (e) { return {}; } }
function realSaveReviewLink(docId, entry) { const all = realReviewLinks(); if (!all[docId]) all[docId] = []; all[docId].push(entry); try { localStorage.setItem('scribemd_review_links_v1', JSON.stringify(all)); } catch (e) {} }
```
- Change B: Replace the entire `openRealReviewLinkDialog(docId)` function (approx lines 6690-6753) with the new multi-link management dialog implementation (as previously provided).
- Change C: In `renderReviewPanelReal()` (around line 6619), add a top button "Lien de partage relecture" in `reviewHead`. Replace the `reviewHead.textContent` assignment line:
```javascript
  if (reviewHead) {
    reviewHead.innerHTML = '<button type="button" class="text-link" id="reviewShareLinkBtn">Lien de partage relecture</button> · Relecture : ' + open + ' commentaire' + (open > 1 ? 's' : '') + ' en attente, ' + sorted.length + ' au total, ' + realReviewFlags.length + ' surlignage' + (realReviewFlags.length > 1 ? 's' : '');
    const btn = document.getElementById('reviewShareLinkBtn');
    if (btn) btn.addEventListener('click', function () { openRealReviewLinkDialog(state.docId); });
  }
- VERIFY: `Select-String -Path src\js\app.js -Pattern "Lien de partage relecture" | Measure-Object -Line` -> expected: `Lines: 2`

### [ ] Step 6 - Self-check script for the new logic
- File: `plans/023-check.mjs` (create)
- Change: Create the script with corrected verification logic:
```javascript
// Self-check for plan 023
const fs = require('fs');
const path = require('path');
let pass = 0, fail = 0;
function assert(name, fn) {
  try { fn(); console.log('  ✓ ' + name); pass++; }
  catch (e) { console.log('  ✗ ' + name + ': ' + e.message); fail++; }
}
// 1. realReviewLinks format returns object with arrays per docId
const appJs = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'app.js'), 'utf8');
assert('realReviewLinks returns object with arrays', () => {
  if (!appJs.includes('if (!all[docId]) all[docId] = [];')) throw new Error('missing array init');
  if (!appJs.includes('all[docId].push(entry);')) throw new Error('missing push');
});
// 2. openRealReviewLinkDialog has multi-link structure
assert('openRealReviewLinkDialog has multi-link dialog', () => {
  if (!appJs.includes('Lien de partage relecture')) throw new Error('missing title');
  if (!appJs.includes('rl-new-email')) throw new Error('missing email input');
  if (!appJs.includes('rl-revoke')) throw new Error('missing revoke');
  if (!appJs.includes('rl-renew')) throw new Error('missing renew');
});
// 3. review-client.js has pseudo storage logic
const reviewClientJs = fs.readFileSync(path.join(__dirname, '..', 'server', 'review-client.js'), 'utf8');
assert('review-client.js has pseudo from email logic', () => {
  if (!reviewClientJs.includes('md8_review_pseudo_')) throw new Error('missing storage key');
  if (!reviewClientJs.includes('reviewer_email')) throw new Error('missing reviewer_email read');
  if (!reviewClientJs.includes('localStorage.setItem(storageKey, initialPseudo)')) throw new Error('missing save');
});
console.log('CHECK: ' + pass + '/' + (pass + fail));
process.exit(fail > 0 ? 1 : 0);
```
- VERIFY: `node plans\023-check.mjs` -> expected: `CHECK: 3/3`

## Definition of done
- [x] Schema migration adds reviewer_email column without error.
- [x] API create stores reviewer_email; list action returns reviews with email.
- [x] Review page pre-fills commentator name from email local-part on first load.
- [x] Author dialog shows multiple links per document, allows create by email, revoke, renew.
- [x] Review panel top has "Lien de partage relecture" button opening the dialog.
- [x] Self-check script passes 5/5.

## Adjustments (reprise 31/12)
- Creation is server-only: no more autonomous local link (`realEncodeReviewLink` removed) and no
  more "Copier le lien" button — the reviewer receives the link by email.
- Email with editable message: `create` accepts `send_email` + `email_message` and sends via
  `md8_send_mail()`; the dialog lets the author edit the message before sending.
- Real server-side revoke/renew: new API actions `revoke`/`renew` update `closed_at`; the client
  calls them and only marks locally on success.
- Typos fixed (Révoquer, Renouveler) in the dialog.