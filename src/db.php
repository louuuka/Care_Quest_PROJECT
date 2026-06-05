<?php

declare(strict_types=1);

function db(array $config): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        (string) ($config['db_host'] ?? 'localhost'),
        (int) ($config['db_port'] ?? 3306),
        (string) ($config['db_name'] ?? '')
    );
    $pdo = new PDO($dsn, (string) ($config['db_user'] ?? ''), (string) ($config['db_pass'] ?? ''));

    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    migrate($pdo);

    return $pdo;
}

function migrate(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS schema_migrations (key_name VARCHAR(64) PRIMARY KEY, applied_at VARCHAR(40) NOT NULL)');

    $check = $pdo->prepare('SELECT key_name FROM schema_migrations WHERE key_name = :key_name LIMIT 1');
    $check->execute([':key_name' => 'baseline_v1']);
    if ($check->fetch()) {
        return;
    }

    $sql = file_get_contents(__DIR__ . '/../schema.mysql.sql');
    if ($sql === false) {
        throw new RuntimeException('Unable to read schema file.');
    }

    $statements = array_filter(array_map('trim', explode(';', $sql)), static fn(string $s): bool => $s !== '');

    foreach ($statements as $statement) {
        try {
            $pdo->exec($statement);
        } catch (PDOException $e) {
            $msg = $e->getMessage();
            $duplicateIndex = strpos($msg, '1061') !== false || stripos($msg, 'Duplicate key name') !== false;
            if ($duplicateIndex) {
                continue;
            }
            throw $e;
        }
    }

    $done = $pdo->prepare('INSERT IGNORE INTO schema_migrations (key_name, applied_at) VALUES (:key_name, :applied_at)');
    $done->execute([':key_name' => 'baseline_v1', ':applied_at' => now_iso()]);
}

function now_iso(): string
{
    return gmdate('c');
}

function today_iso(): string
{
    return gmdate('Y-m-d');
}

function yesterday_iso(): string
{
    return gmdate('Y-m-d', strtotime('-1 day'));
}
