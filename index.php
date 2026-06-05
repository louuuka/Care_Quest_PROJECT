<?php

declare(strict_types=1);

$baseDir = is_dir(__DIR__ . '/../src') ? dirname(__DIR__) : __DIR__;

$config = require $baseDir . '/src/config.php';
require $baseDir . '/src/db.php';
require $baseDir . '/src/helpers.php';
require $baseDir . '/src/routes.php';

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || ((string) ($_SERVER['SERVER_PORT'] ?? '') === '443')
    || (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https');

session_set_cookie_params([
    'lifetime' => 60 * 60 * 24 * 7,
    'path' => '/',
    'secure' => $isHttps,
    'httponly' => true,
    'samesite' => (string) ($config['session_samesite'] ?? 'Lax'),
]);
session_start();

$requestOrigin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
$allowedOrigins = is_array($config['allowed_origins'] ?? null) ? $config['allowed_origins'] : [];
$allowOrigin = (string) ($config['allowed_origin'] ?? '*');
$githubPagesOrigin = preg_match('#^https://[a-z0-9.-]+\.github\.io$#i', $requestOrigin) === 1;
if ($requestOrigin !== '' && ($githubPagesOrigin || in_array($requestOrigin, $allowedOrigins, true))) {
    $allowOrigin = $requestOrigin;
}
if ($allowOrigin !== '*') header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Origin: ' . $allowOrigin);
header('Vary: Origin');
header('Access-Control-Allow-Headers: Content-Type, X-Session-Id');
header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$path = parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH) ?: '/';

if ($path === '/health') {
    if ((string) ($_GET['db'] ?? '') === '1') {
        try {
            db($config);
            send_json(['ok' => true, 'service' => 'carequest-php', 'db' => 'ok']);
        } catch (Throwable $e) {
            send_json([
                'ok' => false,
                'service' => 'carequest-php',
                'db' => 'error',
                'error' => 'Database connection failed',
            ], 500);
        }
    }
    send_json(['ok' => true, 'service' => 'carequest-php']);
}

try {
    try {
        $pdo = db($config);
    } catch (Throwable $e) {
        send_json([
            'ok' => false,
            'error' => 'Database connection failed',
        ], 500);
    }

    handle_public_routes($pdo, $method, $path);
    handle_private_routes($pdo, $method, $path, require_user($pdo));

    send_error('Route not found.', 404);
} catch (Throwable $e) {
    send_json([
        'ok' => false,
        'error' => 'Internal server error',
    ], 500);
}
