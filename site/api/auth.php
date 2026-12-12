<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = (string)($_GET['action'] ?? 'me');

try {
    if ($action === 'me' && $method === 'GET') {
        $user = current_user();
        $best = $user ? get_user_best_summary($user['id']) : ['tetris' => null, 'plane' => null];
        json_ok([
            'user' => $user,
            'best' => $best,
        ]);
    }

    if ($method !== 'POST') {
        json_error('不支持的请求方法', 405);
    }

    $body = read_json_body();

    if ($action === 'register') {
        $username = trim((string)($body['username'] ?? ''));
        $nickname = trim((string)($body['nickname'] ?? ''));
        $password = (string)($body['password'] ?? '');

        if (!preg_match('/^[a-zA-Z0-9_]{3,20}$/', $username)) {
            json_error('用户名需为 3~20 位字母、数字或下划线', 400);
        }
        if ($nickname === '') {
            $nickname = $username;
        }
        if (!preg_match('/^.{1,20}$/u', $nickname)) {
            json_error('昵称长度需在 1~20 个字符以内', 400);
        }
        if (strlen($password) < 6 || strlen($password) > 64) {
            json_error('密码长度需为 6~64 位', 400);
        }

        $pdo = db();
        $check = $pdo->prepare('SELECT id FROM users WHERE username = ? LIMIT 1');
        $check->execute([$username]);
        if ($check->fetch()) {
            json_error('该用户名已被注册，请换一个或直接登录', 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare(
            'INSERT INTO users (username, nickname, password_hash, last_login_at) VALUES (?, ?, ?, NOW())'
        );
        $stmt->execute([$username, $nickname, $hash]);
        $userId = (int)$pdo->lastInsertId();

        create_user_session($userId);

        json_ok([
            'user' => [
                'id' => $userId,
                'username' => $username,
                'nickname' => $nickname,
            ],
            'best' => ['tetris' => null, 'plane' => null],
        ], 201);
    }

    if ($action === 'login') {
        $username = trim((string)($body['username'] ?? ''));
        $password = (string)($body['password'] ?? '');

        if ($username === '' || $password === '') {
            json_error('请输入用户名和密码', 400);
        }

        $pdo = db();
        $stmt = $pdo->prepare(
            'SELECT id, username, nickname, password_hash FROM users WHERE username = ? LIMIT 1'
        );
        $stmt->execute([$username]);
        $row = $stmt->fetch();

        if (!$row || !password_verify($password, (string)$row['password_hash'])) {
            json_error('用户名或密码错误', 401);
        }

        $userId = (int)$row['id'];
        $upd = $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?');
        $upd->execute([$userId]);

        create_user_session($userId);

        json_ok([
            'user' => [
                'id' => $userId,
                'username' => (string)$row['username'],
                'nickname' => (string)$row['nickname'],
            ],
            'best' => get_user_best_summary($userId),
        ]);
    }

    if ($action === 'logout') {
        destroy_current_session();
        json_ok(['logged_out' => true]);
    }

    if ($action === 'nickname') {
        $user = current_user();
        if (!$user) {
            json_error('请先登录', 401);
        }
        $nickname = trim((string)($body['nickname'] ?? ''));
        if (!preg_match('/^.{1,20}$/u', $nickname)) {
            json_error('昵称长度需在 1~20 个字符以内', 400);
        }
        $stmt = db()->prepare('UPDATE users SET nickname = ? WHERE id = ?');
        $stmt->execute([$nickname, $user['id']]);
        $user['nickname'] = $nickname;
        json_ok(['user' => $user]);
    }

    json_error('未知的操作类型', 400);
} catch (Throwable $e) {
    error_log('Arcade auth error: ' . $e->getMessage());
    json_error('服务器处理请求时出错，请稍后重试', 500);
}
