<?php

function send_json($data, $status = 200)
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function send_error($message, $status = 400)
{
    send_json(['ok' => false, 'error' => $message], $status);
}

function request_json()
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function user_out($u)
{
    $username = (string) ($u['username'] ?? '');
    return [
        'id' => (int) ($u['id'] ?? 0),
        'username' => $username,
        'displayName' => (string) ($u['display_name'] ?? $username),
        'birthDate' => $u['birth_date'] ?? null,
        'avatar' => (string) ($u['avatar'] ?? '🌸'),
        'bio' => (string) ($u['bio'] ?? ''),
        'joinedAt' => (string) ($u['joined_at'] ?? ''),
    ];
}

function seed_default_habits($pdo, $userId)
{
    $defaults = ['Hydrate', 'Move', 'Read', 'Meditate', 'EatWell', 'Sleep', 'Journal', 'Sunshine'];
    $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    $sql = $driver === 'mysql'
        ? 'INSERT IGNORE INTO habits (user_id, name, streak, last_logged_date, created_at, updated_at) VALUES (:u, :n, 0, NULL, :c, :m)'
        : 'INSERT OR IGNORE INTO habits (user_id, name, streak, last_logged_date, created_at, updated_at) VALUES (:u, :n, 0, NULL, :c, :m)';
    $stmt = $pdo->prepare($sql);
    foreach ($defaults as $name) {
        $stmt->execute([':u' => $userId, ':n' => $name, ':c' => now_iso(), ':m' => now_iso()]);
    }
}

function require_user($pdo)
{
    $userId = (int) ($_SESSION['user_id'] ?? 0);

    if (!$userId) {
        $sid = trim((string) ($_SERVER['HTTP_X_SESSION_ID'] ?? ''));
        if ($sid !== '') {
            $s = $pdo->prepare('SELECT user_id FROM sessions WHERE id = :id LIMIT 1');
            $s->execute([':id' => $sid]);
            $session = $s->fetch();
            if ($session && !empty($session['user_id'])) {
                $userId = (int) $session['user_id'];
                $_SESSION['user_id'] = $userId;
                $touch = $pdo->prepare('UPDATE sessions SET last_seen_at = :last_seen_at WHERE id = :id');
                $touch->execute([':last_seen_at' => now_iso(), ':id' => $sid]);
            }
        }
    }

    if (!$userId) send_error('Unauthorized', 401);

    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $userId]);
    $user = $stmt->fetch();
    if (!$user) send_error('Unauthorized', 401);

    return $user;
}

function create_session($pdo, $userId)
{
    session_regenerate_id(true);
    $_SESSION['user_id'] = (int) $userId;

    $sessionId = bin2hex(random_bytes(24));
    $insert = $pdo->prepare('INSERT INTO sessions (id, user_id, created_at, last_seen_at) VALUES (:id, :user_id, :created_at, :last_seen_at)');
    $insert->execute([
        ':id' => $sessionId,
        ':user_id' => (int) $userId,
        ':created_at' => now_iso(),
        ':last_seen_at' => now_iso(),
    ]);

    return $sessionId;
}

function clear_session($pdo)
{
    $sid = trim((string) ($_SERVER['HTTP_X_SESSION_ID'] ?? ''));
    if ($sid !== '') {
        $del = $pdo->prepare('DELETE FROM sessions WHERE id = :id');
        $del->execute([':id' => $sid]);
    }

    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'] ?? '/', $params['domain'] ?? '', (bool) ($params['secure'] ?? false), (bool) ($params['httponly'] ?? true));
    }
    session_destroy();
}

function week_dates($days = 7)
{
    $list = [];
    for ($i = $days - 1; $i >= 0; $i--) $list[] = gmdate('Y-m-d', strtotime("-{$i} day"));
    return $list;
}
