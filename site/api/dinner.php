<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

const ALLOWED_CATEGORIES = ['重口下饭', '清淡健康', '面粉饺子', '烧烤夜宵', '火锅汤锅', '异国轻食'];
const ALLOWED_BUDGETS = ['low', 'mid', 'high']; // low: <=20, mid: 20-50, high: 50+
const ALLOWED_MODES = ['takeout', 'dinein', 'cook'];

function default_dinner_items(): array
{
    return [
        ['name' => '黄焖鸡米饭', 'emoji' => '🍗', 'category' => '重口下饭', 'budget' => 'low', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '麻辣香锅', 'emoji' => '🌶️', 'category' => '重口下饭', 'budget' => 'mid', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '隆江猪脚饭', 'emoji' => '🍖', 'category' => '重口下饭', 'budget' => 'low', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '酸菜鱼米饭', 'emoji' => '🐟', 'category' => '重口下饭', 'budget' => 'mid', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '小炒黄牛肉', 'emoji' => '🥩', 'category' => '重口下饭', 'budget' => 'mid', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '烤肉拌饭', 'emoji' => '🍱', 'category' => '重口下饭', 'budget' => 'low', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '水煮肉片', 'emoji' => '🔥', 'category' => '重口下饭', 'budget' => 'mid', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '广式煲仔饭', 'emoji' => '🍲', 'category' => '重口下饭', 'budget' => 'mid', 'mode' => 'takeout', 'weight' => 2],

        ['name' => '番茄炒蛋盖饭', 'emoji' => '🍅', 'category' => '清淡健康', 'budget' => 'low', 'mode' => 'cook', 'weight' => 2],
        ['name' => '皮蛋瘦肉粥配点心', 'emoji' => '🥣', 'category' => '清淡健康', 'budget' => 'low', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '白灼虾配时蔬', 'emoji' => '🦐', 'category' => '清淡健康', 'budget' => 'mid', 'mode' => 'cook', 'weight' => 2],
        ['name' => '鸡胸肉能量轻食碗', 'emoji' => '🥗', 'category' => '清淡健康', 'budget' => 'mid', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '清蒸鲈鱼', 'emoji' => '🐠', 'category' => '清淡健康', 'budget' => 'high', 'mode' => 'dinein', 'weight' => 2],

        ['name' => '兰州牛肉拉面', 'emoji' => '🍜', 'category' => '面粉饺子', 'budget' => 'low', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '柳州螺蛳粉', 'emoji' => '🥢', 'category' => '面粉饺子', 'budget' => 'low', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '重庆小面', 'emoji' => '🌶️', 'category' => '面粉饺子', 'budget' => 'low', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '手工鲜肉水饺', 'emoji' => '🥟', 'category' => '面粉饺子', 'budget' => 'low', 'mode' => 'cook', 'weight' => 2],
        ['name' => '广式鲜虾云吞面', 'emoji' => '🍤', 'category' => '面粉饺子', 'budget' => 'low', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '新疆炒米粉', 'emoji' => '🍝', 'category' => '面粉饺子', 'budget' => 'mid', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '油泼辣子扯面', 'emoji' => '🍜', 'category' => '面粉饺子', 'budget' => 'low', 'mode' => 'dinein', 'weight' => 2],

        ['name' => '炭火烤串夜宵', 'emoji' => '🍢', 'category' => '烧烤夜宵', 'budget' => 'high', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '蒜蓉小龙虾', 'emoji' => '🦞', 'category' => '烧烤夜宵', 'budget' => 'high', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '脆皮炸鸡配冰可乐', 'emoji' => '🍗', 'category' => '烧烤夜宵', 'budget' => 'mid', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '铁板烤冷面配里脊', 'emoji' => '🥞', 'category' => '烧烤夜宵', 'budget' => 'low', 'mode' => 'takeout', 'weight' => 2],

        ['name' => '川渝牛油火锅', 'emoji' => '🥘', 'category' => '火锅汤锅', 'budget' => 'high', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '潮汕鲜切牛肉火锅', 'emoji' => '🥩', 'category' => '火锅汤锅', 'budget' => 'high', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '椰子鸡汤锅', 'emoji' => '🥥', 'category' => '火锅汤锅', 'budget' => 'high', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '东北黏糊麻辣烫', 'emoji' => '🍲', 'category' => '火锅汤锅', 'budget' => 'mid', 'mode' => 'takeout', 'weight' => 2],

        ['name' => '日式豚骨拉面', 'emoji' => '🍥', 'category' => '异国轻食', 'budget' => 'mid', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '韩式石锅拌饭', 'emoji' => '🍛', 'category' => '异国轻食', 'budget' => 'mid', 'mode' => 'dinein', 'weight' => 2],
        ['name' => '手工牛肉汉堡套餐', 'emoji' => '🍔', 'category' => '异国轻食', 'budget' => 'mid', 'mode' => 'takeout', 'weight' => 2],
        ['name' => '意式肉酱面配披萨', 'emoji' => '🍕', 'category' => '异国轻食', 'budget' => 'high', 'mode' => 'dinein', 'weight' => 2],
    ];
}

function seed_user_dinner_items(int $userId): void
{
    $pdo = db();
    $stmt = $pdo->prepare(
        'INSERT INTO dinner_items (user_id, name, emoji, category, budget, mode, weight, enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
    );
    foreach (default_dinner_items() as $item) {
        $stmt->execute([
            $userId,
            $item['name'],
            $item['emoji'],
            $item['category'],
            $item['budget'],
            $item['mode'],
            $item['weight'],
        ]);
    }
}

function fetch_user_items(int $userId, bool $autoSeed = true): array
{
    $pdo = db();
    $stmt = $pdo->prepare(
        'SELECT id, name, emoji, category, budget, mode, weight, enabled
         FROM dinner_items
         WHERE user_id = ?
         ORDER BY id ASC'
    );
    $stmt->execute([$userId]);
    $rows = $stmt->fetchAll();

    if ($autoSeed && count($rows) === 0) {
        $pdo->beginTransaction();
        seed_user_dinner_items($userId);
        $pdo->commit();
        $stmt->execute([$userId]);
        $rows = $stmt->fetchAll();
    }

    return array_map(static function (array $r): array {
        return [
            'id' => (int)$r['id'],
            'name' => (string)$r['name'],
            'emoji' => (string)$r['emoji'],
            'category' => (string)$r['category'],
            'budget' => (string)$r['budget'],
            'mode' => (string)$r['mode'],
            'weight' => (int)$r['weight'],
            'enabled' => ((int)$r['enabled']) === 1,
        ];
    }, $rows);
}

function fetch_user_history(int $userId, int $limit = 20): array
{
    $stmt = db()->prepare(
        'SELECT id, dish_name, emoji, category, budget, mode, created_at
         FROM dinner_history
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT ' . (int)$limit
    );
    $stmt->execute([$userId]);
    return array_map(static function (array $r): array {
        return [
            'id' => (int)$r['id'],
            'name' => (string)$r['dish_name'],
            'emoji' => (string)$r['emoji'],
            'category' => (string)$r['category'],
            'budget' => (string)$r['budget'],
            'mode' => (string)$r['mode'],
            'created_at' => (string)$r['created_at'],
        ];
    }, $stmt->fetchAll());
}

function fetch_user_top_dishes(int $userId): array
{
    $stmt = db()->prepare(
        'SELECT dish_name, MAX(emoji) AS emoji, COUNT(*) AS times
         FROM dinner_history
         WHERE user_id = ?
         GROUP BY dish_name
         ORDER BY times DESC, MAX(id) DESC
         LIMIT 3'
    );
    $stmt->execute([$userId]);
    return array_map(static function (array $r): array {
        return [
            'name' => (string)$r['dish_name'],
            'emoji' => (string)$r['emoji'],
            'times' => (int)$r['times'],
        ];
    }, $stmt->fetchAll());
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = (string)($_GET['action'] ?? 'state');

try {
    $user = current_user();
    $userId = $user ? $user['id'] : null;

    if ($method === 'GET') {
        if ($action === 'summary') {
            if (!$userId) {
                json_ok([
                    'logged_in' => false,
                    'item_count' => count(default_dinner_items()),
                    'latest' => null,
                ]);
            }
            $items = fetch_user_items($userId, true);
            $enabledCount = count(array_filter($items, static fn($i) => $i['enabled']));
            $hist = fetch_user_history($userId, 1);
            json_ok([
                'logged_in' => true,
                'item_count' => $enabledCount,
                'latest' => $hist[0] ?? null,
            ]);
        }

        if (!$userId) {
            json_ok([
                'logged_in' => false,
                'defaults' => default_dinner_items(),
                'items' => [],
                'history' => [],
                'top' => [],
            ]);
        }

        $items = fetch_user_items($userId, true);
        $history = fetch_user_history($userId, 20);
        $top = fetch_user_top_dishes($userId);

        json_ok([
            'logged_in' => true,
            'items' => $items,
            'history' => $history,
            'top' => $top,
        ]);
    }

    if ($method !== 'POST') {
        json_error('不支持的请求方法', 405);
    }

    if (!$userId) {
        json_error('请先登录后同步到云端', 401);
    }

    $body = read_json_body();

    if ($action === 'add') {
        $name = trim((string)($body['name'] ?? ''));
        $emoji = trim((string)($body['emoji'] ?? '🍽️'));
        $category = trim((string)($body['category'] ?? '重口下饭'));
        $budget = trim((string)($body['budget'] ?? 'mid'));
        $mode = trim((string)($body['mode'] ?? 'takeout'));
        $weight = max(1, min(5, (int)($body['weight'] ?? 2)));

        if ($name === '' || !preg_match('/^.{1,30}$/u', $name)) {
            json_error('菜品名称需为 1~30 个字符', 400);
        }
        if ($emoji === '' || !preg_match('/^.{1,4}$/u', $emoji)) {
            $emoji = '🍽️';
        }
        if (!in_array($category, ALLOWED_CATEGORIES, true)) {
            $category = '重口下饭';
        }
        if (!in_array($budget, ALLOWED_BUDGETS, true)) {
            $budget = 'mid';
        }
        if (!in_array($mode, ALLOWED_MODES, true)) {
            $mode = 'takeout';
        }

        // 确保已有基础菜单再新增，避免覆盖
        fetch_user_items($userId, true);

        $countStmt = db()->prepare('SELECT COUNT(*) FROM dinner_items WHERE user_id = ?');
        $countStmt->execute([$userId]);
        if ((int)$countStmt->fetchColumn() >= 150) {
            json_error('菜单池最多保留 150 道菜品', 400);
        }

        $stmt = db()->prepare(
            'INSERT INTO dinner_items (user_id, name, emoji, category, budget, mode, weight, enabled)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
        );
        $stmt->execute([$userId, $name, $emoji, $category, $budget, $mode, $weight]);

        json_ok([
            'id' => (int)db()->lastInsertId(),
            'items' => fetch_user_items($userId, false),
        ], 201);
    }

    if ($action === 'toggle') {
        $id = (int)($body['id'] ?? 0);
        $enabled = !empty($body['enabled']) ? 1 : 0;
        if ($id <= 0) {
            json_error('无效的菜品 ID', 400);
        }
        $stmt = db()->prepare('UPDATE dinner_items SET enabled = ? WHERE id = ? AND user_id = ?');
        $stmt->execute([$enabled, $id, $userId]);
        json_ok(['items' => fetch_user_items($userId, false)]);
    }

    if ($action === 'weight') {
        $id = (int)($body['id'] ?? 0);
        $weight = max(1, min(5, (int)($body['weight'] ?? 2)));
        if ($id <= 0) {
            json_error('无效的菜品 ID', 400);
        }
        $stmt = db()->prepare('UPDATE dinner_items SET weight = ? WHERE id = ? AND user_id = ?');
        $stmt->execute([$weight, $id, $userId]);
        json_ok(['items' => fetch_user_items($userId, false)]);
    }

    if ($action === 'delete') {
        $id = (int)($body['id'] ?? 0);
        if ($id <= 0) {
            json_error('无效的菜品 ID', 400);
        }
        $stmt = db()->prepare('DELETE FROM dinner_items WHERE id = ? AND user_id = ?');
        $stmt->execute([$id, $userId]);
        json_ok(['items' => fetch_user_items($userId, false)]);
    }

    if ($action === 'reset') {
        $pdo = db();
        $pdo->beginTransaction();
        $del = $pdo->prepare('DELETE FROM dinner_items WHERE user_id = ?');
        $del->execute([$userId]);
        seed_user_dinner_items($userId);
        $pdo->commit();
        json_ok(['items' => fetch_user_items($userId, false)]);
    }

    if ($action === 'pick') {
        $name = trim((string)($body['name'] ?? ''));
        $emoji = trim((string)($body['emoji'] ?? '🍽️'));
        $category = trim((string)($body['category'] ?? '重口下饭'));
        $budget = trim((string)($body['budget'] ?? 'mid'));
        $mode = trim((string)($body['mode'] ?? 'takeout'));

        if ($name === '' || !preg_match('/^.{1,30}$/u', $name)) {
            json_error('菜品名称无效', 400);
        }
        if ($emoji === '' || !preg_match('/^.{1,4}$/u', $emoji)) {
            $emoji = '🍽️';
        }
        if (!in_array($category, ALLOWED_CATEGORIES, true)) {
            $category = '重口下饭';
        }
        if (!in_array($budget, ALLOWED_BUDGETS, true)) {
            $budget = 'mid';
        }
        if (!in_array($mode, ALLOWED_MODES, true)) {
            $mode = 'takeout';
        }

        $stmt = db()->prepare(
            'INSERT INTO dinner_history (user_id, dish_name, emoji, category, budget, mode)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$userId, $name, $emoji, $category, $budget, $mode]);

        json_ok([
            'saved' => true,
            'history' => fetch_user_history($userId, 20),
            'top' => fetch_user_top_dishes($userId),
        ], 201);
    }

    if ($action === 'clear_history') {
        $stmt = db()->prepare('DELETE FROM dinner_history WHERE user_id = ?');
        $stmt->execute([$userId]);
        json_ok(['history' => [], 'top' => []]);
    }

    json_error('未知的操作类型', 400);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Dinner API error: ' . $e->getMessage());
    json_error('晚餐接口处理失败，请稍后重试', 500);
}
