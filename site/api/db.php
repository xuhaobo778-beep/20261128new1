<?php
declare(strict_types=1);

if (realpath(__FILE__) === realpath($_SERVER['SCRIPT_FILENAME'] ?? '')) {
    http_response_code(403);
    exit('Forbidden');
}

function api_config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $path = __DIR__ . '/config.php';
        if (!is_file($path)) {
            json_error('服务器尚未配置数据库文件', 500);
        }
        $cfg = require $path;
    }
    return $cfg;
}

function api_headers(): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('X-Content-Type-Options: nosniff');
}

function json_ok(array $data = [], int $status = 200): never
{
    api_headers();
    http_response_code($status);
    echo json_encode(array_merge(['ok' => true], $data), JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(string $message, int $status = 400): never
{
    api_headers();
    http_response_code($status);
    echo json_encode(['ok' => false, 'error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        json_error('请求格式错误（需要合法 JSON）', 400);
    }
    return $decoded;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $cfg = api_config();
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $cfg['db_host'],
            (int)$cfg['db_port'],
            $cfg['db_name']
        );
        try {
            $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        } catch (Throwable $e) {
            error_log('Arcade DB connection failed: ' . $e->getMessage());
            json_error('数据库连接失败，请稍后重试', 500);
        }
    }
    return $pdo;
}

function is_https_request(): bool
{
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        return true;
    }
    return (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

function set_session_cookie(string $token, int $expiresAt): void
{
    $cfg = api_config();
    setcookie($cfg['cookie_name'], $token, [
        'expires' => $expiresAt,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => is_https_request(),
    ]);
}

function clear_session_cookie(): void
{
    $cfg = api_config();
    setcookie($cfg['cookie_name'], '', [
        'expires' => time() - 3600,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => is_https_request(),
    ]);
}

function create_user_session(int $userId): void
{
    $cfg = api_config();
    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $rawToken);
    $expiresTs = time() + (int)$cfg['session_ttl'];
    $expiresSql = date('Y-m-d H:i:s', $expiresTs);

    $pdo = db();
    $stmt = $pdo->prepare(
        'INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)'
    );
    $stmt->execute([$userId, $tokenHash, $expiresSql]);

    // 偶尔清理过期会话
    if (random_int(1, 20) === 1) {
        $pdo->exec('DELETE FROM user_sessions WHERE expires_at < NOW()');
    }

    set_session_cookie($rawToken, $expiresTs);
}

function destroy_current_session(): void
{
    $cfg = api_config();
    $token = $_COOKIE[$cfg['cookie_name']] ?? '';
    if (is_string($token) && preg_match('/^[a-f0-9]{64}$/', $token)) {
        $tokenHash = hash('sha256', $token);
        $stmt = db()->prepare('DELETE FROM user_sessions WHERE token_hash = ?');
        $stmt->execute([$tokenHash]);
    }
    clear_session_cookie();
}

function current_user(): ?array
{
    static $loaded = false;
    static $cached = null;
    if ($loaded) {
        return $cached;
    }
    $loaded = true;

    $cfg = api_config();
    $token = $_COOKIE[$cfg['cookie_name']] ?? '';
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) {
        return null;
    }

    $tokenHash = hash('sha256', $token);
    $stmt = db()->prepare(
        'SELECT u.id, u.username, u.nickname, u.created_at, u.last_login_at
         FROM user_sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > NOW()
         LIMIT 1'
    );
    $stmt->execute([$tokenHash]);
    $row = $stmt->fetch();
    if (!$row) {
        return null;
    }

    $cached = [
        'id' => (int)$row['id'],
        'username' => (string)$row['username'],
        'nickname' => (string)$row['nickname'],
        'created_at' => (string)$row['created_at'],
    ];
    return $cached;
}

function get_user_best_summary(int $userId): array
{
    $stmt = db()->prepare(
        'SELECT game, best_score, metric_primary, metric_secondary, difficulty, games_played, updated_at
         FROM user_best_scores
         WHERE user_id = ?'
    );
    $stmt->execute([$userId]);
    $result = [
        'tetris' => null,
        'plane' => null,
    ];
    foreach ($stmt->fetchAll() as $row) {
        $g = (string)$row['game'];
        if (array_key_exists($g, $result)) {
            $result[$g] = [
                'best_score' => (int)$row['best_score'],
                'metric_primary' => (int)$row['metric_primary'],
                'metric_secondary' => (int)$row['metric_secondary'],
                'difficulty' => (string)$row['difficulty'],
                'games_played' => (int)$row['games_played'],
                'updated_at' => (string)$row['updated_at'],
            ];
        }
    }
    return $result;
}
