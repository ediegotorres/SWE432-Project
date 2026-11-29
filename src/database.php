<?php
declare(strict_types=1);

function connectDatabase(): PDO
{
    $url = getenv('DATABASE_URL');
    $config = $url ? parse_url($url) : false;
    if (!$config || !isset($config['host'], $config['path'], $config['user'])) {
        throw new RuntimeException('Set DATABASE_URL to a PostgreSQL connection URL.');
    }
    parse_str($config['query'] ?? '', $options);
    $host = $config['host'];
    $port = $config['port'] ?? 5432;
    $database = rawurldecode(ltrim($config['path'], '/'));
    $sslMode = $options['sslmode'] ?? 'prefer';
    if (!in_array($sslMode, ['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'], true)) {
        throw new RuntimeException('Invalid PostgreSQL SSL mode.');
    }
    return new PDO(
        "pgsql:host=$host;port=$port;dbname=$database;sslmode=$sslMode",
        rawurldecode($config['user']),
        rawurldecode($config['pass'] ?? ''),
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]
    );
}
