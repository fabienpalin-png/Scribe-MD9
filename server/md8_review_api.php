<?php
declare(strict_types=1);
require __DIR__ . '/api_bootstrap.php';

md8_handle_preflight();
md8_require_method('POST');

function rev_api_base_url(): string
{
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    $scheme = $https ? 'https' : 'http';
    $host = (string) ($_SERVER['HTTP_HOST'] ?? 'localhost');
    $dir = rtrim(str_replace('\\', '/', dirname((string) ($_SERVER['SCRIPT_NAME'] ?? '/'))), '/');
    return $scheme . '://' . $host . $dir;
}

function rev_clean_images(mixed $images): array
{
    if (!is_array($images)) {
        return [];
    }
    $clean = [];
    foreach ($images as $id => $dataUrl) {
        if (is_string($id) && preg_match('/^[A-Za-z0-9_-]{1,80}$/', $id) && is_string($dataUrl) && preg_match('#^data:image/[a-z0-9.+-]+;base64,#i', $dataUrl)) {
            $clean[$id] = $dataUrl;
        }
    }
    return $clean;
}

try {
    $user = md8_require_auth();
} catch (Throwable $e) {
    error_log('MD8 review auth error: ' . $e->getMessage());
    md8_json_response(500, ['ok' => false, 'error' => 'Erreur serveur.']);
}

$body = md8_read_json_body();
$action = (string) ($_GET['action'] ?? $body['action'] ?? '');

if ($action === 'create') {
    $title = trim((string) ($body['title'] ?? 'Sans titre'));
    if ($title === '') {
        $title = 'Sans titre';
    }
    $title = substr($title, 0, 255);
    $docId = substr(trim((string) ($body['docId'] ?? '')), 0, 120);
    $markdown = (string) ($body['markdown'] ?? '');
    if (strlen($markdown) > 2 * 1024 * 1024) {
        md8_json_response(413, ['ok' => false, 'error' => 'Document trop volumineux pour un lien de relecture.']);
    }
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
        $reviewId = (int) $pdo->lastInsertId();
        $insComment = $pdo->prepare('INSERT INTO md8_review_comments (review_id, author, quote, message, proposal, resolved, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())');
        foreach (array_slice($comments, 0, 200) as $comment) {
            if (!is_array($comment)) {
                continue;
            }
            $message = trim((string) ($comment['message'] ?? ''));
            if ($message === '') {
                continue;
            }
            $insComment->execute([
                $reviewId,
                substr(trim((string) ($comment['author'] ?? 'Auteur du document')) ?: 'Auteur du document', 0, 120),
                substr((string) ($comment['quote'] ?? ''), 0, 2000),
                substr($message, 0, 5000),
                isset($comment['proposal']) ? substr((string) $comment['proposal'], 0, 5000) : null,
                !empty($comment['resolved']) ? 1 : 0,
            ]);
        }
        $pdo->commit();
        $reviewUrl = rev_api_base_url() . '/review.php?t=' . $token;
        $emailSent = false;
        $emailError = '';
        if ($reviewerEmail !== '' && !empty($body['send_email'])) {
            $subject = 'Relecture : ' . $title;
            $mailText = trim((string) ($body['email_message'] ?? ''));
            if ($mailText === '') {
                $mailText = 'Bonjour, un lien de relecture vous a été envoyé pour le document « ' . $title . ' ».';
            }
            $mailText .= "\n\n" . $reviewUrl . "\n\nCe lien est valable jusqu'au " . date('d/m/Y', strtotime($expires)) . '.';
            [$okMail, $mailMsg] = md8_send_mail($reviewerEmail, $subject, $mailText);
            $emailSent = $okMail;
            $emailError = $mailMsg;
        }
        md8_audit($pdo, (string) $user['email'], 'review.create', 'review:' . $reviewId, $title . ' pour ' . $reviewer . ($reviewerEmail !== '' ? ' <' . $reviewerEmail . '>' : ''));
        md8_json_response(200, [
            'ok' => true,
            'token' => $token,
            'url' => $reviewUrl,
            'expires_at' => $expires,
            'email_sent' => $emailSent,
            'email_error' => $emailError,
        ]);
    } catch (Throwable $e) {
        if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('MD8 review create error: ' . $e->getMessage());
        md8_json_response(500, ['ok' => false, 'error' => 'Erreur serveur.']);
    }
}

$token = trim((string) ($body['token'] ?? ($_GET['token'] ?? '')));
if ($token === '' || !preg_match('/^[a-f0-9]{16,64}$/i', $token)) {
    md8_json_response(400, ['ok' => false, 'error' => 'Jeton de relecture invalide.']);
}

try {
    $pdo = md8_db();
    md8_migrate_schema($pdo);
    $stmt = $pdo->prepare('SELECT * FROM md8_reviews WHERE token = ? AND user_id = ? LIMIT 1');
    $stmt->execute([$token, (int) $user['id']]);
    $review = $stmt->fetch();
} catch (Throwable $e) {
    error_log('MD8 review lookup error: ' . $e->getMessage());
    md8_json_response(500, ['ok' => false, 'error' => 'Erreur serveur.']);
}

if (!$review) {
    md8_json_response(404, ['ok' => false, 'error' => 'Lien de relecture introuvable.']);
}
$reviewId = (int) $review['id'];

if ($action === 'update') {
    $title = trim((string) ($body['title'] ?? ($review['title'] ?? 'Sans titre')));
    if ($title === '') {
        $title = 'Sans titre';
    }
    $title = substr($title, 0, 255);
    $markdown = (string) ($body['markdown'] ?? '');
    if (strlen($markdown) > 2 * 1024 * 1024) {
        md8_json_response(413, ['ok' => false, 'error' => 'Document trop volumineux pour un lien de relecture.']);
    }
    $imagesJson = json_encode(rev_clean_images($body['images'] ?? []), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($imagesJson === false || strlen($imagesJson) > 32 * 1024 * 1024) {
        md8_json_response(413, ['ok' => false, 'error' => 'Images trop volumineuses pour un lien de relecture.']);
    }
    $reviewer = trim((string) ($body['reviewer'] ?? ($review['reviewer'] ?? 'Lecteur')));
    if ($reviewer === '') {
        $reviewer = 'Lecteur';
    }
    $expires = date('Y-m-d H:i:s', time() + 90 * 86400);
    try {
        $upd = $pdo->prepare('UPDATE md8_reviews SET title = ?, markdown = ?, images = ?, reviewer = ?, expires_at = ? WHERE id = ? AND user_id = ?');
        $upd->execute([$title, $markdown, $imagesJson, substr($reviewer, 0, 120), $expires, $reviewId, (int) $user['id']]);
        md8_audit($pdo, (string) $user['email'], 'review.update', 'review:' . $reviewId, $title);
        md8_json_response(200, [
            'ok' => true,
            'token' => $token,
            'url' => rev_api_base_url() . '/review.php?t=' . $token,
            'expires_at' => $expires,
        ]);
    } catch (Throwable $e) {
        error_log('MD8 review update error: ' . $e->getMessage());
        md8_json_response(500, ['ok' => false, 'error' => 'Mise à jour impossible.']);
    }
}

if ($action === 'close' || $action === 'reopen') {
    try {
        if ($action === 'close') {
            $upd = $pdo->prepare('UPDATE md8_reviews SET closed_at = NOW() WHERE id = ? AND user_id = ?');
            $upd->execute([$reviewId, (int) $user['id']]);
        } else {
            $expires = date('Y-m-d H:i:s', time() + 90 * 86400);
            $upd = $pdo->prepare('UPDATE md8_reviews SET closed_at = NULL, expires_at = ? WHERE id = ? AND user_id = ?');
            $upd->execute([$expires, $reviewId, (int) $user['id']]);
        }
        md8_audit($pdo, (string) $user['email'], 'review.' . $action, 'review:' . $reviewId, (string) $review['title']);
        md8_json_response(200, ['ok' => true, 'closed' => $action === 'close']);
    } catch (Throwable $e) {
        error_log('MD8 review close error: ' . $e->getMessage());
        md8_json_response(500, ['ok' => false, 'error' => 'Opération impossible.']);
    }
}

if ($action === 'comments') {
    try {
        $stmt = $pdo->prepare('SELECT id, author, quote, message, proposal, resolved, created_at FROM md8_review_comments WHERE review_id = ? ORDER BY created_at ASC, id ASC');
        $stmt->execute([$reviewId]);
        $comments = [];
        foreach ($stmt->fetchAll() as $row) {
            $comments[] = [
                'id' => (int) $row['id'],
                'author' => (string) ($row['author'] ?? ''),
                'quote' => (string) ($row['quote'] ?? ''),
                'message' => (string) ($row['message'] ?? ''),
                'proposal' => (string) ($row['proposal'] ?? ''),
                'resolved' => (bool) $row['resolved'],
                'createdAt' => strtotime((string) $row['created_at']) ?: time(),
            ];
        }
        md8_json_response(200, [
            'ok' => true,
            'comments' => $comments,
            'closed' => $review['closed_at'] !== null,
            'expires_at' => $review['expires_at'],
        ]);
    } catch (Throwable $e) {
        error_log('MD8 review comments error: ' . $e->getMessage());
        md8_json_response(500, ['ok' => false, 'error' => 'Lecture des commentaires impossible.']);
    }
}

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

if ($action === 'revoke') {
    try {
        $stmt = $pdo->prepare('UPDATE md8_reviews SET closed_at = NOW() WHERE token = ? AND user_id = ? AND closed_at IS NULL');
        $stmt->execute([$token, (int) $user['id']]);
        md8_audit($pdo, (string) $user['email'], 'review.revoke', 'review:' . $token, '');
        md8_json_response(200, ['ok' => true, 'closed' => true]);
    } catch (Throwable $e) {
        error_log('MD8 review revoke error: ' . $e->getMessage());
        md8_json_response(500, ['ok' => false, 'error' => 'Erreur serveur.']);
    }
}

if ($action === 'renew') {
    try {
        $stmt = $pdo->prepare('UPDATE md8_reviews SET closed_at = NULL WHERE token = ? AND user_id = ?');
        $stmt->execute([$token, (int) $user['id']]);
        md8_audit($pdo, (string) $user['email'], 'review.renew', 'review:' . $token, '');
        md8_json_response(200, ['ok' => true, 'closed' => false]);
    } catch (Throwable $e) {
        error_log('MD8 review renew error: ' . $e->getMessage());
        md8_json_response(500, ['ok' => false, 'error' => 'Erreur serveur.']);
    }
}

md8_json_response(400, ['ok' => false, 'error' => 'Action inconnue.']);
