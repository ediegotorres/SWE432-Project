<?php
declare(strict_types=1);

function authenticate(PDO $db, array $body, bool $register): void
{
    $username = is_string($body['username'] ?? null) ? strtolower(trim($body['username'])) : '';
    $password = $body['password'] ?? null;
    if (!preg_match('/^[a-z0-9_]{3,30}$/D', $username) || !is_string($password)
        || strlen($password) < 8 || strlen($password) > 72 || str_contains($password, "\0")) {
        throw new ApiError(422, 'Use 3–30 letters, digits, or underscores for your username and an 8–72 byte password.');
    }

    if ($register) {
        $query = $db->prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)
            ON CONFLICT (username) DO NOTHING RETURNING id');
        $query->execute([$username, password_hash($password, PASSWORD_DEFAULT)]);
        $id = $query->fetchColumn();
        if (!$id) {
            throw new ApiError(409, 'That username is already taken.');
        }
    } else {
        $query = $db->prepare('SELECT id, password_hash FROM users WHERE username = ?');
        $query->execute([$username]);
        $user = $query->fetch(PDO::FETCH_ASSOC);
        if (!$user || !password_verify($password, $user['password_hash'])) {
            throw new ApiError(401, 'The username or password is incorrect.');
        }
        $id = $user['id'];
    }

    // Give the signed-in browser a fresh session ID and request token.
    session_regenerate_id(true);
    $_SESSION = ['userId' => (int) $id, 'username' => $username, 'csrf' => bin2hex(random_bytes(32))];
}
