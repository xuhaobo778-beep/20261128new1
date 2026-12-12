<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

const DICE_ALLOWED_CATEGORIES = ['破冰热聊', '好友默契', '脑洞问答', '生活吐槽', '趣味挑战'];

function default_dice_topics(): array
{
    return [
        // 破冰热聊
        ['content' => '最近让你最开心的一件小事是什么？', 'category' => '破冰热聊', 'spicy' => 0],
        ['content' => '如果立刻给你三天带薪假期，你最想去哪儿做什么？', 'category' => '破冰热聊', 'spicy' => 0],
        ['content' => '手机相册里最近保存的一张搞笑或风景照是什么？分享一下背后故事！', 'category' => '破冰热聊', 'spicy' => 0],
        ['content' => '你心目中“百吃不腻”的一道菜或一家小店是什么？', 'category' => '破冰热聊', 'spicy' => 0],
        ['content' => '最近单曲循环最多的一首歌是什么？', 'category' => '破冰热聊', 'spicy' => 0],
        ['content' => '你买过性价比最高、提升幸福感最强的一件小东西是什么？', 'category' => '破冰热聊', 'spicy' => 0],
        ['content' => '周末宅家时，你最理想的一天时间安排是怎样的？', 'category' => '破冰热聊', 'spicy' => 0],
        ['content' => '有没有一部电影、剧集或动漫，是你愿意安利给在场所有人的？', 'category' => '破冰热聊', 'spicy' => 0],

        // 好友默契
        ['content' => '用三个词形容坐在你左手边的人给你的第一印象 vs 现在印象！', 'category' => '好友默契', 'spicy' => 0],
        ['content' => '在场谁最容易迟到，谁又是最靠谱的“行程规划师”？', 'category' => '好友默契', 'spicy' => 0],
        ['content' => '说一件你做过最社死、但现在回想起来会笑出声的糗事。', 'category' => '好友默契', 'spicy' => 1],
        ['content' => '你觉得在场谁最适合当旅行搭子？为什么？', 'category' => '好友默契', 'spicy' => 0],
        ['content' => '如果全员一起开一家小店，你觉得各自应该负责什么岗位？', 'category' => '好友默契', 'spicy' => 0],
        ['content' => '你手机里给某位好朋友起过最离谱的备注是什么？', 'category' => '好友默契', 'spicy' => 1],
        ['content' => '回忆一次大家一起出去玩时最难忘的瞬间。', 'category' => '好友默契', 'spicy' => 0],
        ['content' => '真心话王炸：你曾经因为什么离谱理由鸽过朋友的约？', 'category' => '好友默契', 'spicy' => 1],

        // 脑洞问答
        ['content' => '如果能拥有一项“很鸡肋但很好玩”的超能力，你会选什么？', 'category' => '脑洞问答', 'spicy' => 0],
        ['content' => '如果明天醒来全世界只剩你一个人 24 小时，你第一件事去干嘛？', 'category' => '脑洞问答', 'spicy' => 0],
        ['content' => '你可以穿越回 5 年前给自己发一条 15 字以内的短信，你会写什么？', 'category' => '脑洞问答', 'spicy' => 1],
        ['content' => '如果动物会说话，你觉得哪种动物嘴最毒？', 'category' => '脑洞问答', 'spicy' => 0],
        ['content' => '如果给你一笔只能用来吃喝玩乐的 10 万块，要求 48 小时花完，怎么安排？', 'category' => '脑洞问答', 'spicy' => 0],
        ['content' => '如果以后只能保留手机里的 3 个 App，你会留下哪三个？', 'category' => '脑洞问答', 'spicy' => 0],
        ['content' => '高能假设：如果可以瞬间掌握一门顶级技能，但要放弃熬夜，你换吗？', 'category' => '脑洞问答', 'spicy' => 1],

        // 生活吐槽
        ['content' => '你最受不了别人发微信时的哪种说话方式？（比如只发“在吗”）', 'category' => '生活吐槽', 'spicy' => 0],
        ['content' => '你花过最冤枉的一笔智商税是什么？快给大家避避坑！', 'category' => '生活吐槽', 'spicy' => 0],
        ['content' => '分享一个你坚持立过很多次、但每次都光速倒下的 Flag。', 'category' => '生活吐槽', 'spicy' => 0],
        ['content' => '工作或学习中，哪一瞬间让你最想大喊“今天先到这吧”？', 'category' => '生活吐槽', 'spicy' => 0],
        ['content' => '点外卖时你踩过最离谱的一次雷是什么？', 'category' => '生活吐槽', 'spicy' => 0],
        ['content' => '熬夜的时候你通常都在干什么？说实话！', 'category' => '生活吐槽', 'spicy' => 1],
        ['content' => '你手机屏幕使用时间排第一的软件是什么？敢报一下日均时长吗？', 'category' => '生活吐槽', 'spicy' => 1],

        // 趣味挑战
        ['content' => '用方言或播音腔深情朗读桌上一件物品的配料表或说明书 10 秒！', 'category' => '趣味挑战', 'spicy' => 0],
        ['content' => '不许说“你、我、他”，向大家介绍你今天吃了什么，坚持 20 秒！', 'category' => '趣味挑战', 'spicy' => 0],
        ['content' => '清唱两句你最拿手的歌，或者让右边的人点一首你来哼调大家猜！', 'category' => '趣味挑战', 'spicy' => 0],
        ['content' => '用三个夸张的彩虹屁夸夸坐在你对面的人，不能冷场！', 'category' => '趣味挑战', 'spicy' => 0],
        ['content' => '打开表情包列表，给最近聊天的群发一个你平时最常用的表情包。', 'category' => '趣味挑战', 'spicy' => 1],
        ['content' => '王炸挑战：接下来 2 轮内，每次说话结尾都要加上“喵~”或“报告老板”！', 'category' => '趣味挑战', 'spicy' => 1],
        ['content' => '用 15 秒即兴编一个包含“宇宙、烤串、拖鞋”三个词的离谱小故事！', 'category' => '趣味挑战', 'spicy' => 0],
        ['content' => '现场做一个你认为最帅/最搞怪的拍照 Pose 保持 5 秒！', 'category' => '趣味挑战', 'spicy' => 0],
    ];
}

function seed_user_dice_topics(int $userId): void
{
    $stmt = db()->prepare(
        'INSERT INTO dice_topics (user_id, content, category, spicy, enabled) VALUES (?, ?, ?, ?, 1)'
    );
    foreach (default_dice_topics() as $t) {
        $stmt->execute([$userId, $t['content'], $t['category'], $t['spicy']]);
    }
}

function fetch_user_dice_topics(int $userId, bool $autoSeed = true): array
{
    $pdo = db();
    $stmt = $pdo->prepare(
        'SELECT id, content, category, spicy, enabled FROM dice_topics WHERE user_id = ? ORDER BY id ASC'
    );
    $stmt->execute([$userId]);
    $rows = $stmt->fetchAll();

    if ($autoSeed && count($rows) === 0) {
        $pdo->beginTransaction();
        seed_user_dice_topics($userId);
        $pdo->commit();
        $stmt->execute([$userId]);
        $rows = $stmt->fetchAll();
    }

    return array_map(static function (array $r): array {
        return [
            'id' => (int)$r['id'],
            'content' => (string)$r['content'],
            'category' => (string)$r['category'],
            'spicy' => ((int)$r['spicy']) === 1,
            'enabled' => ((int)$r['enabled']) === 1,
        ];
    }, $rows);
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
                    'topic_count' => count(default_dice_topics()),
                ]);
            }
            $topics = fetch_user_dice_topics($userId, true);
            $enabledCount = count(array_filter($topics, static fn($t) => $t['enabled']));
            json_ok([
                'logged_in' => true,
                'topic_count' => $enabledCount,
            ]);
        }

        if (!$userId) {
            json_ok([
                'logged_in' => false,
                'defaults' => default_dice_topics(),
                'topics' => [],
            ]);
        }

        json_ok([
            'logged_in' => true,
            'topics' => fetch_user_dice_topics($userId, true),
        ]);
    }

    if ($method !== 'POST') {
        json_error('不支持的请求方法', 405);
    }

    if (!$userId) {
        json_error('请先登录后同步自定义话题到云端', 401);
    }

    $body = read_json_body();

    if ($action === 'add') {
        $content = trim((string)($body['content'] ?? ''));
        $category = trim((string)($body['category'] ?? '破冰热聊'));
        $spicy = !empty($body['spicy']) ? 1 : 0;

        if ($content === '' || !preg_match('/^.{2,160}$/u', $content)) {
            json_error('话题内容需为 2~160 个字符', 400);
        }
        if (!in_array($category, DICE_ALLOWED_CATEGORIES, true)) {
            $category = '破冰热聊';
        }

        fetch_user_dice_topics($userId, true);

        $cntStmt = db()->prepare('SELECT COUNT(*) FROM dice_topics WHERE user_id = ?');
        $cntStmt->execute([$userId]);
        if ((int)$cntStmt->fetchColumn() >= 200) {
            json_error('话题库最多保留 200 条话题', 400);
        }

        $stmt = db()->prepare(
            'INSERT INTO dice_topics (user_id, content, category, spicy, enabled) VALUES (?, ?, ?, ?, 1)'
        );
        $stmt->execute([$userId, $content, $category, $spicy]);

        json_ok([
            'id' => (int)db()->lastInsertId(),
            'topics' => fetch_user_dice_topics($userId, false),
        ], 201);
    }

    if ($action === 'toggle') {
        $id = (int)($body['id'] ?? 0);
        $enabled = !empty($body['enabled']) ? 1 : 0;
        if ($id <= 0) {
            json_error('无效的话题 ID', 400);
        }
        $stmt = db()->prepare('UPDATE dice_topics SET enabled = ? WHERE id = ? AND user_id = ?');
        $stmt->execute([$enabled, $id, $userId]);
        json_ok(['topics' => fetch_user_dice_topics($userId, false)]);
    }

    if ($action === 'delete') {
        $id = (int)($body['id'] ?? 0);
        if ($id <= 0) {
            json_error('无效的话题 ID', 400);
        }
        $stmt = db()->prepare('DELETE FROM dice_topics WHERE id = ? AND user_id = ?');
        $stmt->execute([$id, $userId]);
        json_ok(['topics' => fetch_user_dice_topics($userId, false)]);
    }

    if ($action === 'reset') {
        $pdo = db();
        $pdo->beginTransaction();
        $del = $pdo->prepare('DELETE FROM dice_topics WHERE user_id = ?');
        $del->execute([$userId]);
        seed_user_dice_topics($userId);
        $pdo->commit();
        json_ok(['topics' => fetch_user_dice_topics($userId, false)]);
    }

    json_error('未知的操作类型', 400);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Dice API error: ' . $e->getMessage());
    json_error('骰盅话题接口处理失败，请稍后重试', 500);
}
