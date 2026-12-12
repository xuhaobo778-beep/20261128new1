<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

const ALLOWED_GAMES = ['tetris', 'plane'];

function fetch_global_leaderboard(string $game, ?int $currentUserId, int $limit = 10): array
{
    $stmt = db()->prepare(
        'SELECT b.user_id, u.username, u.nickname, b.best_score, b.metric_primary,
                b.metric_secondary, b.difficulty, b.games_played, b.updated_at
         FROM user_best_scores b
         INNER JOIN users u ON u.id = b.user_id
         WHERE b.game = ? AND b.best_score > 0
         ORDER BY b.best_score DESC, b.updated_at ASC
         LIMIT ' . (int)$limit
    );
    $stmt->execute([$game]);

    $rows = [];
    foreach ($stmt->fetchAll() as $row) {
        $rows[] = [
            'username' => (string)$row['username'],
            'nickname' => (string)$row['nickname'],
            'score' => (int)$row['best_score'],
            'metric_primary' => (int)$row['metric_primary'],
            'metric_secondary' => (int)$row['metric_secondary'],
            'difficulty' => (string)$row['difficulty'],
            'games_played' => (int)$row['games_played'],
            'updated_at' => (string)$row['updated_at'],
            'is_me' => $currentUserId !== null && (int)$row['user_id'] === $currentUserId,
        ];
    }
    return $rows;
}

function fetch_personal_scores(string $game, int $userId, int $limit = 5): array
{
    $stmt = db()->prepare(
        'SELECT score, metric_primary, metric_secondary, difficulty, created_at
         FROM game_scores
         WHERE user_id = ? AND game = ?
         ORDER BY score DESC, created_at DESC
         LIMIT ' . (int)$limit
    );
    $stmt->execute([$userId, $game]);

    $rows = [];
    foreach ($stmt->fetchAll() as $row) {
        $rows[] = [
            'score' => (int)$row['score'],
            'metric_primary' => (int)$row['metric_primary'],
            'metric_secondary' => (int)$row['metric_secondary'],
            'difficulty' => (string)$row['difficulty'],
            'created_at' => (string)$row['created_at'],
        ];
    }
    return $rows;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $user = current_user();
    $userId = $user ? $user['id'] : null;

    if ($method === 'GET') {
        $game = (string)($_GET['game'] ?? '');

        // 大厅汇总接口：一次返回两款游戏的榜首与当前用户最高分
        if ($game === 'all') {
            $champions = [];
            foreach (ALLOWED_GAMES as $g) {
                $top = fetch_global_leaderboard($g, $userId, 1);
                $champions[$g] = $top[0] ?? null;
            }
            json_ok([
                'user' => $user,
                'best' => $userId ? get_user_best_summary($userId) : ['tetris' => null, 'plane' => null],
                'champions' => $champions,
            ]);
        }

        if (!in_array($game, ALLOWED_GAMES, true)) {
            json_error('无效的游戏类型', 400);
        }

        $personal = $userId ? fetch_personal_scores($game, $userId, 5) : [];
        $summary = $userId ? (get_user_best_summary($userId)[$game] ?? null) : null;

        json_ok([
            'game' => $game,
            'global' => fetch_global_leaderboard($game, $userId, 10),
            'personal' => $personal,
            'best_score' => $summary ? $summary['best_score'] : 0,
            'games_played' => $summary ? $summary['games_played'] : 0,
        ]);
    }

    if ($method === 'POST') {
        if (!$user) {
            json_error('未登录，成绩仅保存在本地浏览器', 401);
        }

        $body = read_json_body();
        $game = (string)($body['game'] ?? '');
        if (!in_array($game, ALLOWED_GAMES, true)) {
            json_error('无效的游戏类型', 400);
        }

        $score = (int)($body['score'] ?? 0);
        $metricPrimary = max(0, min(100000, (int)($body['metric_primary'] ?? 0)));
        $metricSecondary = max(0, min(1000000, (int)($body['metric_secondary'] ?? 0)));
        $difficulty = trim((string)($body['difficulty'] ?? 'normal'));
        if (!preg_match('/^[a-zA-Z0-9_-]{1,16}$/', $difficulty)) {
            $difficulty = 'normal';
        }

        if ($score < 0 || $score > 50000000) {
            json_error('分数值超出有效范围', 400);
        }

        $pdo = db();
        $pdo->beginTransaction();

        // 1. 写入单局战绩明细
        if ($score > 0) {
            $ins = $pdo->prepare(
                'INSERT INTO game_scores (user_id, game, score, metric_primary, metric_secondary, difficulty)
                 VALUES (?, ?, ?, ?, ?, ?)'
            );
            $ins->execute([$userId, $game, $score, $metricPrimary, $metricSecondary, $difficulty]);
        }

        // 2. 查询旧最高分并原子更新汇总表
        $prevStmt = $pdo->prepare(
            'SELECT best_score FROM user_best_scores WHERE user_id = ? AND game = ? FOR UPDATE'
        );
        $prevStmt->execute([$userId, $game]);
        $prevRow = $prevStmt->fetch();
        $prevBest = $prevRow ? (int)$prevRow['best_score'] : 0;
        $isNewRecord = $score > $prevBest;

        if (!$prevRow) {
            $up = $pdo->prepare(
                'INSERT INTO user_best_scores
                 (user_id, game, best_score, metric_primary, metric_secondary, difficulty, games_played)
                 VALUES (?, ?, ?, ?, ?, ?, 1)'
            );
            $up->execute([$userId, $game, $score, $metricPrimary, $metricSecondary, $difficulty]);
        } elseif ($isNewRecord) {
            $up = $pdo->prepare(
                'UPDATE user_best_scores
                 SET best_score = ?, metric_primary = ?, metric_secondary = ?, difficulty = ?,
                     games_played = games_played + 1
                 WHERE user_id = ? AND game = ?'
            );
            $up->execute([$score, $metricPrimary, $metricSecondary, $difficulty, $userId, $game]);
        } else {
            $up = $pdo->prepare(
                'UPDATE user_best_scores SET games_played = games_played + 1 WHERE user_id = ? AND game = ?'
            );
            $up->execute([$userId, $game]);
        }

        $pdo->commit();

        $summary = get_user_best_summary($userId)[$game] ?? null;

        json_ok([
            'saved' => true,
            'is_new_record' => $isNewRecord,
            'best_score' => $summary ? $summary['best_score'] : $score,
            'games_played' => $summary ? $summary['games_played'] : 1,
            'global' => fetch_global_leaderboard($game, $userId, 10),
            'personal' => fetch_personal_scores($game, $userId, 5),
        ], 201);
    }

    json_error('不支持的请求方法', 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Arcade scores error: ' . $e->getMessage());
    json_error('保存或查询战绩失败，请稍后重试', 500);
}
