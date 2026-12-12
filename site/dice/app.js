(() => {
  'use strict';

  const LOCAL_TOPICS_KEY = 'neon_dice_v1_topics';
  const LOCAL_HISTORY_KEY = 'neon_dice_v1_history';
  const LOCAL_PREFS_KEY = 'neon_dice_v1_prefs';

  const DICE_GLYPHS = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  // 3×3 网格点数布局（1~9 格位）
  const PIP_LAYOUTS = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9],
  };

  // 内置 38 条聚会话题（游客兜底，与后端一致）
  const BUILTIN_TOPICS = [
    { content: '最近让你最开心的一件小事是什么？', category: '破冰热聊', spicy: false },
    { content: '如果立刻给你三天带薪假期，你最想去哪儿做什么？', category: '破冰热聊', spicy: false },
    { content: '手机相册里最近保存的一张搞笑或风景照是什么？分享一下背后故事！', category: '破冰热聊', spicy: false },
    { content: '你心目中“百吃不腻”的一道菜或一家小店是什么？', category: '破冰热聊', spicy: false },
    { content: '最近单曲循环最多的一首歌是什么？', category: '破冰热聊', spicy: false },
    { content: '你买过性价比最高、提升幸福感最强的一件小东西是什么？', category: '破冰热聊', spicy: false },
    { content: '周末宅家时，你最理想的一天时间安排是怎样的？', category: '破冰热聊', spicy: false },
    { content: '有没有一部电影、剧集或动漫，是你愿意安利给在场所有人的？', category: '破冰热聊', spicy: false },
    { content: '用三个词形容坐在你左手边的人给你的第一印象 vs 现在印象！', category: '好友默契', spicy: false },
    { content: '在场谁最容易迟到，谁又是最靠谱的“行程规划师”？', category: '好友默契', spicy: false },
    { content: '说一件你做过最社死、但现在回想起来会笑出声的糗事。', category: '好友默契', spicy: true },
    { content: '你觉得在场谁最适合当旅行搭子？为什么？', category: '好友默契', spicy: false },
    { content: '如果全员一起开一家小店，你觉得各自应该负责什么岗位？', category: '好友默契', spicy: false },
    { content: '你手机里给某位好朋友起过最离谱的备注是什么？', category: '好友默契', spicy: true },
    { content: '回忆一次大家一起出去玩时最难忘的瞬间。', category: '好友默契', spicy: false },
    { content: '真心话王炸：你曾经因为什么离谱理由鸽过朋友的约？', category: '好友默契', spicy: true },
    { content: '如果能拥有一项“很鸡肋但很好玩”的超能力，你会选什么？', category: '脑洞问答', spicy: false },
    { content: '如果明天醒来全世界只剩你一个人 24 小时，你第一件事去干嘛？', category: '脑洞问答', spicy: false },
    { content: '你可以穿越回 5 年前给自己发一条 15 字以内的短信，你会写什么？', category: '脑洞问答', spicy: true },
    { content: '如果动物会说话，你觉得哪种动物嘴最毒？', category: '脑洞问答', spicy: false },
    { content: '如果给你一笔只能用来吃喝玩乐的 10 万块，要求 48 小时花完，怎么安排？', category: '脑洞问答', spicy: false },
    { content: '如果以后只能保留手机里的 3 个 App，你会留下哪三个？', category: '脑洞问答', spicy: false },
    { content: '高能假设：如果可以瞬间掌握一门顶级技能，但要放弃熬夜，你换吗？', category: '脑洞问答', spicy: true },
    { content: '你最受不了别人发微信时的哪种说话方式？（比如只发“在吗”）', category: '生活吐槽', spicy: false },
    { content: '你花过最冤枉的一笔智商税是什么？快给大家避避坑！', category: '生活吐槽', spicy: false },
    { content: '分享一个你坚持立过很多次、但每次都光速倒下的 Flag。', category: '生活吐槽', spicy: false },
    { content: '工作或学习中，哪一瞬间让你最想大喊“今天先到这吧”？', category: '生活吐槽', spicy: false },
    { content: '点外卖时你踩过最离谱的一次雷是什么？', category: '生活吐槽', spicy: false },
    { content: '熬夜的时候你通常都在干什么？说实话！', category: '生活吐槽', spicy: true },
    { content: '你手机屏幕使用时间排第一的软件是什么？敢报一下日均时长吗？', category: '生活吐槽', spicy: true },
    { content: '用方言或播音腔深情朗读桌上一件物品的配料表或说明书 10 秒！', category: '趣味挑战', spicy: false },
    { content: '不许说“你、我、他”，向大家介绍你今天吃了什么，坚持 20 秒！', category: '趣味挑战', spicy: false },
    { content: '清唱两句你最拿手的歌，或者让右边的人点一首你来哼调大家猜！', category: '趣味挑战', spicy: false },
    { content: '用三个夸张的彩虹屁夸夸坐在你对面的人，不能冷场！', category: '趣味挑战', spicy: false },
    { content: '打开表情包列表，给最近聊天的群发一个你平时最常用的表情包。', category: '趣味挑战', spicy: true },
    { content: '王炸挑战：接下来 2 轮内，每次说话结尾都要加上“喵~”或“报告老板”！', category: '趣味挑战', spicy: true },
    { content: '用 15 秒即兴编一个包含“宇宙、烤串、拖鞋”三个词的离谱小故事！', category: '趣味挑战', spicy: false },
    { content: '现场做一个你认为最帅/最搞怪的拍照 Pose 保持 5 秒！', category: '趣味挑战', spicy: false },
  ];

  // ==================== Web Audio 骰盅音效引擎 ====================
  class DiceSound {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    unlock() {
      if (!this.enabled) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    click(delay = 0, pitch = 1400, vol = 0.06) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.32, now + 0.032);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    }

    shakeRattle() {
      if (!this.enabled || !this.ctx) return;
      // 模拟多颗骰子在盅内高频翻滚撞击声
      for (let i = 0; i < 16; i++) {
        const d = i * 0.048 + Math.random() * 0.025;
        const p = 950 + Math.random() * 1400;
        const v = 0.045 + Math.random() * 0.055;
        this.click(d, p, v);
      }
    }

    cupLift() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    cupClose() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    fanfare() {
      if (!this.enabled || !this.ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const now = this.ctx.currentTime + idx * 0.06;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      });
    }
  }

  const sound = new DiceSound();

  // ==================== DOM 引用 ====================
  const btnMotion = document.getElementById('btn-motion');
  const motionText = document.getElementById('motion-text');
  const btnSound = document.getElementById('btn-sound');
  const soundIcon = document.getElementById('sound-icon');

  const modeSwitch = document.getElementById('mode-switch');
  const diceCountPills = document.getElementById('dice-count-pills');
  const shakeStatus = document.getElementById('shake-status');

  const cupStateBadge = document.getElementById('cup-state-badge');
  const comboBadge = document.getElementById('combo-badge');
  const diceArena = document.getElementById('dice-arena');
  const diceGrid = document.getElementById('dice-grid');
  const diceCup = document.getElementById('dice-cup');
  const cupHint = document.getElementById('cup-hint');
  const rollSummary = document.getElementById('roll-summary');

  const btnShake = document.getElementById('btn-shake');
  const shakeBtnText = document.getElementById('shake-btn-text');
  const btnPeek = document.getElementById('btn-peek');
  const btnToggleCup = document.getElementById('btn-toggle-cup');
  const toggleCupText = document.getElementById('toggle-cup-text');

  const topicCardShell = document.getElementById('topic-card-shell');
  const activeTopicCat = document.getElementById('active-topic-cat');
  const activeTopicSpicy = document.getElementById('active-topic-spicy');
  const activeTopicText = document.getElementById('active-topic-text');
  const btnDrawTopic = document.getElementById('btn-draw-topic');

  const topicPoolCount = document.getElementById('topic-pool-count');
  const topicCategoryChips = document.getElementById('topic-category-chips');
  const syncBadge = document.getElementById('sync-badge');
  const btnResetTopics = document.getElementById('btn-reset-topics');
  const addTopicForm = document.getElementById('add-topic-form');
  const inputTopicText = document.getElementById('input-topic-text');
  const selectTopicCat = document.getElementById('select-topic-cat');
  const chkTopicSpicy = document.getElementById('chk-topic-spicy');
  const topicsListEl = document.getElementById('topics-list');

  const rollHistoryList = document.getElementById('roll-history-list');
  const btnClearHistory = document.getElementById('btn-clear-history');

  // ==================== 状态 ====================
  const state = {
    mode: 'classic', // 'classic' | 'topic'
    diceCount: 5,
    values: [],
    hasRolled: false,
    cupState: 'closed', // 'closed' | 'shaking' | 'peeking' | 'open'
    loggedIn: false,
    topics: [],
    filterCat: 'all',
    lastTopicId: null,
    history: [],
    soundEnabled: true,
    motionEnabled: false,
    lastShakeTs: 0,
  };

  // ==================== API & 本地存储 ====================
  async function diceApi(action, method = 'GET', body = null) {
    const res = await fetch(`/api/dice.php?action=${encodeURIComponent(action)}`, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || '请求失败');
    return data;
  }

  function loadLocalTopics() {
    try {
      const raw = localStorage.getItem(LOCAL_TOPICS_KEY);
      const arr = raw ? JSON.parse(raw) : null;
      if (Array.isArray(arr) && arr.length > 0) return arr;
    } catch (_) {}
    const seeded = BUILTIN_TOPICS.map((t, idx) => Object.assign({ id: idx + 1, enabled: true }, t));
    saveLocalTopics(seeded);
    return seeded;
  }

  function saveLocalTopics(list) {
    try {
      localStorage.setItem(LOCAL_TOPICS_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(list) {
    try {
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(list.slice(0, 15)));
    } catch (_) {}
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(LOCAL_PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.soundEnabled === 'boolean') state.soundEnabled = p.soundEnabled;
      }
    } catch (_) {}
    sound.enabled = state.soundEnabled;
    syncSoundUI();
  }

  function savePrefs() {
    try {
      localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify({ soundEnabled: state.soundEnabled }));
    } catch (_) {}
  }

  function syncSoundUI() {
    soundIcon.textContent = state.soundEnabled ? '🔊' : '🔇';
    btnSound.classList.toggle('active', state.soundEnabled);
  }

  async function loadTopicsData() {
    try {
      const data = await diceApi('state', 'GET');
      if (data.logged_in) {
        state.loggedIn = true;
        state.topics = data.topics || [];
      } else {
        state.loggedIn = false;
        state.topics = loadLocalTopics();
      }
    } catch (_) {
      state.loggedIn = false;
      state.topics = loadLocalTopics();
    }

    syncBadge.textContent = state.loggedIn ? '☁ MySQL 云端话题库' : '💾 本地暂存（登录可云端同步）';
    syncBadge.classList.toggle('cloud', state.loggedIn);
    renderTopicsManager();
  }

  // ==================== 骰子渲染与牌型分析 ====================
  function createDieElement(val, animate = false) {
    const die = document.createElement('div');
    die.className = `die${animate ? ' pop' : ''}`;
    const rot = Math.round((Math.random() - 0.5) * 28);
    die.style.setProperty('--rot', `${rot}deg`);
    die.style.transform = `rotate(${rot}deg)`;

    const activeCells = new Set(PIP_LAYOUTS[val] || [5]);
    for (let pos = 1; pos <= 9; pos++) {
      const slot = document.createElement('span');
      if (activeCells.has(pos)) {
        slot.className = `pip${val === 1 || val === 4 ? ' red' : ''}${val === 1 ? ' big' : ''}`;
      }
      die.appendChild(slot);
    }
    return die;
  }

  function renderDice(animate = false) {
    diceGrid.innerHTML = '';
    const list = state.values.length ? state.values : Array(state.diceCount).fill(6);
    list.forEach((v) => {
      diceGrid.appendChild(createDieElement(v, animate));
    });
  }

  function analyzeHand(values) {
    const n = values.length;
    if (n === 0) return { label: '', isSpecial: false, isBaozi: false, total: 0, counts: {} };
    const total = values.reduce((a, b) => a + b, 0);
    const counts = {};
    values.forEach((v) => {
      counts[v] = (counts[v] || 0) + 1;
    });
    const freqs = Object.values(counts).sort((a, b) => b - a);
    const unique = Object.keys(counts)
      .map(Number)
      .sort((a, b) => a - b);

    if (n >= 2 && freqs[0] === n) {
      return {
        label: n === 2 ? `🔥 双豹子 (${values[0]})` : `🔥 ${n}连豹子 (${values[0]})！`,
        isSpecial: true,
        isBaozi: true,
        total,
        counts,
      };
    }
    if (n >= 5 && unique.length === n && unique[unique.length - 1] - unique[0] === n - 1) {
      return { label: '🎯 超级大顺子！', isSpecial: true, isBaozi: false, total, counts };
    }
    if (freqs[0] >= 4) {
      return { label: '⚡ 四条铁支！', isSpecial: true, isBaozi: false, total, counts };
    }
    if (freqs[0] === 3 && freqs[1] === 2) {
      return { label: '💎 满堂红葫芦！', isSpecial: true, isBaozi: false, total, counts };
    }
    if (freqs[0] === 3) {
      return { label: '✨ 三条！', isSpecial: false, isBaozi: false, total, counts };
    }
    return { label: '', isSpecial: false, isBaozi: false, total, counts };
  }

  function renderRollSummary(reveal) {
    if (!reveal || !state.hasRolled) {
      comboBadge.classList.add('hidden');
      rollSummary.innerHTML = state.hasRolled
        ? '<span class="summary-placeholder">🔒 点数已隐藏 · 可「按住偷看」或「上滑/点击开盅」</span>'
        : '<span class="summary-placeholder">摇完后可「按住偷看」或「上滑/点击开盅」</span>';
      return;
    }

    const analysis = analyzeHand(state.values);
    if (analysis.label) {
      comboBadge.textContent = analysis.label;
      comboBadge.classList.remove('hidden');
    } else {
      comboBadge.classList.add('hidden');
    }

    rollSummary.innerHTML = '';
    const totalPill = document.createElement('span');
    totalPill.className = 'sum-pill total';
    totalPill.textContent = `总点数 ${analysis.total}`;
    rollSummary.appendChild(totalPill);

    Object.keys(analysis.counts)
      .map(Number)
      .sort((a, b) => b - a)
      .forEach((face) => {
        const pill = document.createElement('span');
        pill.className = 'sum-pill';
        pill.textContent = `${analysis.counts[face]}个${DICE_GLYPHS[face]}${face}`;
        rollSummary.appendChild(pill);
      });
  }

  // ==================== 骰盅核心动作 ====================
  function applyCupClass() {
    diceCup.style.transition = '';
    diceCup.style.transform = '';
    diceCup.classList.remove('closed', 'shaking', 'peeking', 'open');
    diceCup.classList.add(state.cupState);

    if (state.cupState === 'shaking') {
      cupStateBadge.textContent = '📳 正在摇晃骰盅...';
      cupHint.textContent = '噼里啪啦翻滚中...';
    } else if (state.cupState === 'peeking') {
      cupStateBadge.textContent = '👁 正在偷看（松手即盖严）';
    } else if (state.cupState === 'open') {
      cupStateBadge.textContent = '🙌 已开盅亮牌';
    } else {
      cupStateBadge.textContent = state.hasRolled ? '🔒 已摇好 · 扣盅待开' : '准备摇盅';
      cupHint.textContent = state.hasRolled ? '上滑或点击揭开骰盅' : '摇一摇或点下方开始';
    }

    const canInteract = state.hasRolled && state.cupState !== 'shaking';
    btnPeek.disabled = !canInteract || state.cupState === 'open';
    btnToggleCup.disabled = !canInteract;
    toggleCupText.textContent = state.cupState === 'open' ? '🔒 盖回骰盅' : '🙌 开盅亮牌';
  }

  function vibrate(pattern) {
    if (navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch (_) {}
    }
  }

  function triggerShake() {
    if (state.cupState === 'shaking') return;
    sound.unlock();
    state.cupState = 'shaking';
    state.hasRolled = false;
    btnShake.disabled = true;
    shakeBtnText.textContent = '摇晃中...';
    applyCupClass();
    renderRollSummary(false);

    sound.shakeRattle();
    vibrate([60, 45, 70, 45, 90, 40, 60]);

    // 生成新点数（保持隐藏在扣住的骰盅下）
    const nextVals = [];
    for (let i = 0; i < state.diceCount; i++) {
      nextVals.push(Math.floor(Math.random() * 6) + 1);
    }
    state.values = nextVals;
    renderDice(false);

    setTimeout(() => {
      state.hasRolled = true;
      state.cupState = 'closed';
      btnShake.disabled = false;
      shakeBtnText.textContent = '再摇一次';
      applyCupClass();
      renderRollSummary(false);
      sound.cupClose();
      vibrate(35);
    }, 860);
  }

  function openCup() {
    if (!state.hasRolled || state.cupState === 'shaking' || state.cupState === 'open') return;
    sound.unlock();
    state.cupState = 'open';
    renderDice(true);
    applyCupClass();
    renderRollSummary(true);
    sound.cupLift();
    vibrate(40);

    const analysis = analyzeHand(state.values);
    let drawnTopic = null;

    if (state.mode === 'topic') {
      drawnTopic = drawRandomTopic(analysis.isBaozi);
    } else if (analysis.isSpecial) {
      sound.fanfare();
    }

    pushRollHistory(state.values, analysis, drawnTopic);
  }

  function closeCup() {
    if (state.cupState === 'shaking' || state.cupState === 'closed') return;
    sound.unlock();
    state.cupState = 'closed';
    applyCupClass();
    renderRollSummary(false);
    sound.cupClose();
  }

  function startPeek() {
    if (!state.hasRolled || state.cupState !== 'closed') return;
    sound.unlock();
    state.cupState = 'peeking';
    applyCupClass();
    sound.cupLift();
  }

  function endPeek() {
    if (state.cupState !== 'peeking') return;
    state.cupState = 'closed';
    applyCupClass();
    sound.cupClose();
  }

  // ==================== 聚会话题抽取与管理 ====================
  function getEligibleTopics(preferSpicy = false) {
    const enabled = state.topics.filter(
      (t) => t.enabled && (state.filterCat === 'all' || t.category === state.filterCat)
    );
    if (preferSpicy) {
      const spicyPool = enabled.filter((t) => t.spicy);
      if (spicyPool.length > 0) return spicyPool;
    }
    return enabled;
  }

  function drawRandomTopic(preferSpicy = false) {
    let pool = getEligibleTopics(preferSpicy);
    if (pool.length === 0) {
      activeTopicCat.textContent = '提示';
      activeTopicSpicy.classList.add('hidden');
      activeTopicText.className = 'topic-placeholder';
      activeTopicText.textContent = '当前分类下没有启用中的话题，请切换「全部」或在下方添加自定义话题！';
      return null;
    }

    if (pool.length > 1 && state.lastTopicId !== null) {
      const withoutLast = pool.filter((t) => t.id !== state.lastTopicId);
      if (withoutLast.length > 0) pool = withoutLast;
    }

    const picked = pool[Math.floor(Math.random() * pool.length)];
    state.lastTopicId = picked.id;

    activeTopicCat.textContent = picked.category;
    const isSpicyReveal = Boolean(picked.spicy || preferSpicy);
    activeTopicSpicy.classList.toggle('hidden', !isSpicyReveal);
    activeTopicSpicy.textContent = preferSpicy ? '🔥 豹子王炸' : '🔥 高能话题';
    activeTopicText.className = '';
    activeTopicText.textContent = picked.content;

    topicCardShell.classList.remove('reveal', 'spicy-glow');
    void topicCardShell.offsetWidth;
    topicCardShell.classList.add('reveal');
    if (isSpicyReveal) {
      topicCardShell.classList.add('spicy-glow');
      sound.fanfare();
    }

    return picked;
  }

  function renderTopicsManager() {
    const eligible = getEligibleTopics(false);
    topicPoolCount.textContent = `可用：${eligible.length} 题`;

    topicsListEl.innerHTML = '';
    const filtered = state.topics.filter(
      (t) => state.filterCat === 'all' || t.category === state.filterCat
    );

    if (filtered.length === 0) {
      topicsListEl.innerHTML = '<div class="empty-tip" style="color:#64748b;font-size:0.8rem;text-align:center;padding:14px;">该分类下暂无话题，可在上方添加</div>';
      return;
    }

    filtered.forEach((t) => {
      const row = document.createElement('div');
      row.className = `topic-row${t.enabled ? '' : ' disabled'}`;

      const left = document.createElement('div');
      left.className = 'topic-row-left';
      const txt = document.createElement('div');
      txt.className = 'topic-row-text';
      txt.textContent = t.content;
      const meta = document.createElement('div');
      meta.className = 'topic-row-meta';
      meta.textContent = `${t.category}${t.spicy ? ' · 🔥 王炸高能' : ''}`;
      left.appendChild(txt);
      left.appendChild(meta);

      const ctrls = document.createElement('div');
      ctrls.className = 'topic-row-ctrls';

      const togBtn = document.createElement('button');
      togBtn.type = 'button';
      togBtn.className = `toggle-btn${t.enabled ? '' : ' off'}`;
      togBtn.textContent = t.enabled ? '启用' : '屏蔽';
      togBtn.addEventListener('click', () => handleToggleTopic(t));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'del-btn';
      delBtn.textContent = '删';
      delBtn.addEventListener('click', () => handleDeleteTopic(t));

      ctrls.appendChild(togBtn);
      ctrls.appendChild(delBtn);
      row.appendChild(left);
      row.appendChild(ctrls);
      topicsListEl.appendChild(row);
    });
  }

  async function handleAddTopic(e) {
    e.preventDefault();
    const content = inputTopicText.value.trim();
    const category = selectTopicCat.value;
    const spicy = chkTopicSpicy.checked;
    if (content.length < 2) return;

    if (state.loggedIn) {
      try {
        const res = await diceApi('add', 'POST', { content, category, spicy });
        state.topics = res.topics || state.topics;
        if (window.ArcadeAuth) window.ArcadeAuth.showToast('已添加话题到 MySQL 云端库！', 'success');
      } catch (err) {
        if (window.ArcadeAuth) window.ArcadeAuth.showToast(err.message, 'error');
        return;
      }
    } else {
      const nextId = state.topics.reduce((m, i) => Math.max(m, i.id || 0), 0) + 1;
      state.topics.unshift({ id: nextId, content, category, spicy, enabled: true });
      saveLocalTopics(state.topics);
      if (window.ArcadeAuth) window.ArcadeAuth.showToast('已添加到本地话题库', 'info');
    }

    inputTopicText.value = '';
    chkTopicSpicy.checked = false;
    renderTopicsManager();
  }

  async function handleToggleTopic(topic) {
    const next = !topic.enabled;
    if (state.loggedIn) {
      try {
        const res = await diceApi('toggle', 'POST', { id: topic.id, enabled: next });
        state.topics = res.topics || state.topics;
      } catch (_) {}
    } else {
      topic.enabled = next;
      saveLocalTopics(state.topics);
    }
    renderTopicsManager();
  }

  async function handleDeleteTopic(topic) {
    if (state.loggedIn) {
      try {
        const res = await diceApi('delete', 'POST', { id: topic.id });
        state.topics = res.topics || state.topics;
      } catch (_) {}
    } else {
      state.topics = state.topics.filter((t) => t.id !== topic.id);
      saveLocalTopics(state.topics);
    }
    renderTopicsManager();
  }

  async function handleResetTopics() {
    if (state.loggedIn) {
      try {
        const res = await diceApi('reset', 'POST', {});
        state.topics = res.topics || state.topics;
        if (window.ArcadeAuth) window.ArcadeAuth.showToast('已恢复默认 38 条聚会话题', 'success');
      } catch (_) {}
    } else {
      state.topics = BUILTIN_TOPICS.map((t, idx) => Object.assign({ id: idx + 1, enabled: true }, t));
      saveLocalTopics(state.topics);
      if (window.ArcadeAuth) window.ArcadeAuth.showToast('已恢复默认 38 条聚会话题', 'info');
    }
    renderTopicsManager();
  }

  // ==================== 开盅历史记录 ====================
  function pushRollHistory(values, analysis, topic) {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
      now.getSeconds()
    ).padStart(2, '0')}`;
    state.history.unshift({
      dice: values.slice(),
      total: analysis.total,
      combo: analysis.label || '',
      topic: topic ? `[${topic.category}] ${topic.content}` : '',
      time: timeStr,
    });
    state.history = state.history.slice(0, 12);
    saveHistory(state.history);
    renderRollHistory();
  }

  function renderRollHistory() {
    rollHistoryList.innerHTML = '';
    if (state.history.length === 0) {
      rollHistoryList.innerHTML = '<li class="empty-tip">还没有开盅记录，摇一摇手机试试看！</li>';
      return;
    }

    state.history.forEach((h) => {
      const li = document.createElement('li');
      const top = document.createElement('div');
      top.className = 'hist-top';
      const diceSpan = document.createElement('span');
      diceSpan.className = 'hist-dice';
      diceSpan.textContent = `${h.dice.map((v) => DICE_GLYPHS[v]).join(' ')} (${h.total}点)${h.combo ? ' · ' + h.combo : ''}`;
      const timeSpan = document.createElement('span');
      timeSpan.className = 'hist-time';
      timeSpan.textContent = h.time;
      top.appendChild(diceSpan);
      top.appendChild(timeSpan);
      li.appendChild(top);

      if (h.topic) {
        const tp = document.createElement('div');
        tp.className = 'hist-topic';
        tp.textContent = h.topic;
        li.appendChild(tp);
      }
      rollHistoryList.appendChild(li);
    });
  }

  // ==================== 手机摇一摇传感器 ====================
  let lastAcc = { x: null, y: null, z: null };

  function handleDeviceMotion(e) {
    const acc = e.accelerationIncludingGravity || e.acceleration;
    if (!acc || acc.x === null) return;
    if (lastAcc.x === null) {
      lastAcc = { x: acc.x, y: acc.y, z: acc.z };
      return;
    }
    const delta = Math.abs(acc.x - lastAcc.x) + Math.abs(acc.y - lastAcc.y) + Math.abs(acc.z - lastAcc.z);
    lastAcc = { x: acc.x, y: acc.y, z: acc.z };

    const now = Date.now();
    if (delta > 20 && now - state.lastShakeTs > 1100) {
      state.lastShakeTs = now;
      if (state.cupState !== 'shaking') {
        triggerShake();
      }
    }
  }

  async function enableShakeSensor(fromUserTap = false) {
    if (typeof window.DeviceMotionEvent === 'undefined') {
      motionText.textContent = '仅支持点按';
      if (fromUserTap && window.ArcadeAuth) {
        window.ArcadeAuth.showToast('当前设备无加速度传感器，可直接点按或按空格摇盅', 'info');
      }
      return;
    }

    try {
      if (typeof window.DeviceMotionEvent.requestPermission === 'function') {
        if (!fromUserTap) {
          motionText.textContent = '点此授权摇一摇';
          return;
        }
        const perm = await window.DeviceMotionEvent.requestPermission();
        if (perm !== 'granted') {
          if (window.ArcadeAuth) window.ArcadeAuth.showToast('未获得传感器权限（iOS 需 HTTPS 或授权动作与方向）', 'error');
          return;
        }
      }
      if (!state.motionEnabled) {
        window.addEventListener('devicemotion', handleDeviceMotion, true);
        state.motionEnabled = true;
      }
      btnMotion.classList.add('ready');
      motionText.textContent = '摇一摇已开启';
      shakeStatus.innerHTML = '📱 <strong>手机摇一摇已就绪！</strong> 晃动手机即可摇骰，上滑骰盅开盖';
      if (fromUserTap && window.ArcadeAuth) {
        window.ArcadeAuth.showToast('手机摇一摇已启用，快晃晃手机吧！', 'success');
      }
    } catch (_) {
      if (fromUserTap && window.ArcadeAuth) {
        window.ArcadeAuth.showToast('当前环境暂不支持自动传感器（iOS 需开启 HTTPS），可直接点按摇盅', 'info');
      }
    }
  }

  // ==================== 骰盅手势（上滑开盅 / 轻拉偷看 / 点击开盅） ====================
  let dragStartY = 0;
  let draggingCup = false;
  let currentLift = 0;

  diceCup.addEventListener('pointerdown', (e) => {
    if (state.cupState === 'shaking' || state.cupState === 'open') return;
    sound.unlock();
    if (!state.hasRolled) {
      triggerShake();
      return;
    }
    diceCup.setPointerCapture(e.pointerId);
    draggingCup = true;
    dragStartY = e.clientY;
    currentLift = 0;
    diceCup.style.transition = 'none';
  });

  diceCup.addEventListener('pointermove', (e) => {
    if (!draggingCup) return;
    const dy = dragStartY - e.clientY; // 向上拖为正值
    currentLift = Math.max(0, Math.min(220, dy));
    const tilt = -Math.min(10, currentLift * 0.06);
    diceCup.style.transform = `translateY(${-10 - currentLift}px) rotate(${tilt}deg)`;
    if (currentLift > 24) {
      cupStateBadge.textContent = currentLift >= 95 ? '🙌 松手立即开盅！' : '👁 偷看中（继续上滑开盅）';
    }
  });

  function finishCupDrag() {
    if (!draggingCup) return;
    draggingCup = false;
    diceCup.style.transition = '';
    diceCup.style.transform = '';
    if (currentLift >= 95 || currentLift < 8) {
      // 上滑超过阈值 或 轻点骰盅 -> 开盅亮牌
      openCup();
    } else {
      // 轻拉偷看后松手 -> 自动盖严
      state.cupState = 'closed';
      applyCupClass();
      sound.cupClose();
    }
    currentLift = 0;
  }

  diceCup.addEventListener('pointerup', finishCupDrag);
  diceCup.addEventListener('pointercancel', finishCupDrag);

  // ==================== 事件绑定 ====================
  modeSwitch.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const nextMode = tab.dataset.mode || 'classic';
      if (state.mode === nextMode) return;
      state.mode = nextMode;
      modeSwitch.querySelectorAll('.mode-tab').forEach((t) => t.classList.toggle('active', t === tab));

      // 切换模式时给出顺手默认骰子数（经典大话骰 5 颗，话题骰盅 2 颗）
      const suggested = nextMode === 'classic' ? 5 : 2;
      setDiceCount(suggested);
      if (state.cupState !== 'shaking') {
        state.hasRolled = false;
        state.cupState = 'closed';
        applyCupClass();
        renderRollSummary(false);
      }
    });
  });

  function setDiceCount(n) {
    state.diceCount = Math.max(1, Math.min(6, n));
    diceCountPills.querySelectorAll('.count-pill').forEach((p) => {
      p.classList.toggle('active', Number(p.dataset.count) === state.diceCount);
    });
    state.values = Array(state.diceCount).fill(6);
    renderDice(false);
  }

  diceCountPills.querySelectorAll('.count-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      if (state.cupState === 'shaking') return;
      setDiceCount(Number(pill.dataset.count) || 5);
      state.hasRolled = false;
      state.cupState = 'closed';
      applyCupClass();
      renderRollSummary(false);
    });
  });

  btnShake.addEventListener('click', (e) => {
    e.currentTarget.blur();
    triggerShake();
  });

  btnPeek.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    startPeek();
  });
  btnPeek.addEventListener('pointerup', endPeek);
  btnPeek.addEventListener('pointerleave', endPeek);
  btnPeek.addEventListener('pointercancel', endPeek);

  btnToggleCup.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (state.cupState === 'open') closeCup();
    else openCup();
  });

  btnDrawTopic.addEventListener('click', (e) => {
    e.currentTarget.blur();
    sound.unlock();
    drawRandomTopic(false);
  });

  topicCategoryChips.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      topicCategoryChips.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.filterCat = chip.dataset.cat || 'all';
      renderTopicsManager();
    });
  });

  addTopicForm.addEventListener('submit', handleAddTopic);
  btnResetTopics.addEventListener('click', handleResetTopics);
  btnClearHistory.addEventListener('click', () => {
    state.history = [];
    saveHistory([]);
    renderRollHistory();
  });

  btnMotion.addEventListener('click', (e) => {
    e.currentTarget.blur();
    enableShakeSensor(true);
  });

  btnSound.addEventListener('click', (e) => {
    e.currentTarget.blur();
    state.soundEnabled = !state.soundEnabled;
    sound.enabled = state.soundEnabled;
    if (state.soundEnabled) sound.unlock();
    savePrefs();
    syncSoundUI();
  });

  window.addEventListener('keydown', (e) => {
    if (window.ArcadeAuth && window.ArcadeAuth.isTypingInInput()) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) {
        if (state.hasRolled && state.cupState === 'closed') openCup();
        else triggerShake();
      }
    } else if (e.code === 'KeyM') {
      state.soundEnabled = !state.soundEnabled;
      sound.enabled = state.soundEnabled;
      savePrefs();
      syncSoundUI();
    }
  });

  // ==================== 初始化 ====================
  loadPrefs();
  state.history = loadHistory();
  setDiceCount(5);
  applyCupClass();
  renderRollSummary(false);
  renderRollHistory();
  loadTopicsData();
  enableShakeSensor(false);

  if (window.ArcadeAuth) {
    window.ArcadeAuth.init({
      slotSelector: '#auth-slot',
      onAuthChange: () => {
        loadTopicsData();
      },
    });
  }
})();
