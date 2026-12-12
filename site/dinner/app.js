(() => {
  'use strict';

  const CELL_H = 76;
  const LOCAL_ITEMS_KEY = 'neon_dinner_v1_items';
  const LOCAL_HISTORY_KEY = 'neon_dinner_v1_history';
  const LOCAL_PREFS_KEY = 'neon_dinner_v1_prefs';

  const BUDGET_LABELS = { low: '¥20以内', mid: '¥20–50', high: '¥50以上' };
  const MODE_LABELS = { takeout: '🛵 外卖', dinein: '🏪 堂食', cook: '🍳 自己做' };
  const CATEGORY_EMOJIS = {
    重口下饭: '🌶️',
    清淡健康: '🥗',
    面粉饺子: '🍜',
    烧烤夜宵: '🍢',
    火锅汤锅: '🍲',
    异国轻食: '🍔',
  };

  // 内置标准默认菜单池（游客模式离线兜底，与后端保持一致）
  const BUILTIN_DEFAULTS = [
    { name: '黄焖鸡米饭', emoji: '🍗', category: '重口下饭', budget: 'low', mode: 'takeout', weight: 2 },
    { name: '麻辣香锅', emoji: '🌶️', category: '重口下饭', budget: 'mid', mode: 'takeout', weight: 2 },
    { name: '隆江猪脚饭', emoji: '🍖', category: '重口下饭', budget: 'low', mode: 'takeout', weight: 2 },
    { name: '酸菜鱼米饭', emoji: '🐟', category: '重口下饭', budget: 'mid', mode: 'dinein', weight: 2 },
    { name: '小炒黄牛肉', emoji: '🥩', category: '重口下饭', budget: 'mid', mode: 'dinein', weight: 2 },
    { name: '烤肉拌饭', emoji: '🍱', category: '重口下饭', budget: 'low', mode: 'takeout', weight: 2 },
    { name: '水煮肉片', emoji: '🔥', category: '重口下饭', budget: 'mid', mode: 'dinein', weight: 2 },
    { name: '广式煲仔饭', emoji: '🍲', category: '重口下饭', budget: 'mid', mode: 'takeout', weight: 2 },
    { name: '番茄炒蛋盖饭', emoji: '🍅', category: '清淡健康', budget: 'low', mode: 'cook', weight: 2 },
    { name: '皮蛋瘦肉粥配点心', emoji: '🥣', category: '清淡健康', budget: 'low', mode: 'takeout', weight: 2 },
    { name: '白灼虾配时蔬', emoji: '🦐', category: '清淡健康', budget: 'mid', mode: 'cook', weight: 2 },
    { name: '鸡胸肉能量轻食碗', emoji: '🥗', category: '清淡健康', budget: 'mid', mode: 'takeout', weight: 2 },
    { name: '清蒸鲈鱼', emoji: '🐠', category: '清淡健康', budget: 'high', mode: 'dinein', weight: 2 },
    { name: '兰州牛肉拉面', emoji: '🍜', category: '面粉饺子', budget: 'low', mode: 'dinein', weight: 2 },
    { name: '柳州螺蛳粉', emoji: '🥢', category: '面粉饺子', budget: 'low', mode: 'takeout', weight: 2 },
    { name: '重庆小面', emoji: '🌶️', category: '面粉饺子', budget: 'low', mode: 'dinein', weight: 2 },
    { name: '手工鲜肉水饺', emoji: '🥟', category: '面粉饺子', budget: 'low', mode: 'cook', weight: 2 },
    { name: '广式鲜虾云吞面', emoji: '🍤', category: '面粉饺子', budget: 'low', mode: 'dinein', weight: 2 },
    { name: '新疆炒米粉', emoji: '🍝', category: '面粉饺子', budget: 'mid', mode: 'takeout', weight: 2 },
    { name: '油泼辣子扯面', emoji: '🍜', category: '面粉饺子', budget: 'low', mode: 'dinein', weight: 2 },
    { name: '炭火烤串夜宵', emoji: '🍢', category: '烧烤夜宵', budget: 'high', mode: 'dinein', weight: 2 },
    { name: '蒜蓉小龙虾', emoji: '🦞', category: '烧烤夜宵', budget: 'high', mode: 'dinein', weight: 2 },
    { name: '脆皮炸鸡配冰可乐', emoji: '🍗', category: '烧烤夜宵', budget: 'mid', mode: 'takeout', weight: 2 },
    { name: '铁板烤冷面配里脊', emoji: '🥞', category: '烧烤夜宵', budget: 'low', mode: 'takeout', weight: 2 },
    { name: '川渝牛油火锅', emoji: '🥘', category: '火锅汤锅', budget: 'high', mode: 'dinein', weight: 2 },
    { name: '潮汕鲜切牛肉火锅', emoji: '🥩', category: '火锅汤锅', budget: 'high', mode: 'dinein', weight: 2 },
    { name: '椰子鸡汤锅', emoji: '🥥', category: '火锅汤锅', budget: 'high', mode: 'dinein', weight: 2 },
    { name: '东北黏糊麻辣烫', emoji: '🍲', category: '火锅汤锅', budget: 'mid', mode: 'takeout', weight: 2 },
    { name: '日式豚骨拉面', emoji: '🍥', category: '异国轻食', budget: 'mid', mode: 'dinein', weight: 2 },
    { name: '韩式石锅拌饭', emoji: '🍛', category: '异国轻食', budget: 'mid', mode: 'dinein', weight: 2 },
    { name: '手工牛肉汉堡套餐', emoji: '🍔', category: '异国轻食', budget: 'mid', mode: 'takeout', weight: 2 },
    { name: '意式肉酱面配披萨', emoji: '🍕', category: '异国轻食', budget: 'high', mode: 'dinein', weight: 2 },
  ];

  const TAGLINES = [
    '就它了，热乎乎的一顿最治愈！',
    '命运的霓虹滚轮已经做出了选择！',
    '别犹豫了，干饭要紧！',
    '今晚的幸福感就靠这一顿啦！',
    '完美匹配你的筛选条件，开冲！',
  ];

  // ==================== 老虎机合成音效 ====================
  class SlotSound {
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

    tone(freq, dur, type = 'sine', vol = 0.06, delay = 0, freqEnd = null) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.015);
    }

    leverPull() {
      this.tone(240, 0.08, 'sawtooth', 0.05, 0, 120);
      this.tone(360, 0.06, 'triangle', 0.05, 0.07, 520);
    }

    tick(pitchBoost = 0) {
      this.tone(620 + pitchBoost * 45, 0.022, 'triangle', 0.032, 0, 420);
    }

    reelLock(index) {
      const freqs = [330, 440, 587.33];
      const f = freqs[index] || 440;
      this.tone(f, 0.09, 'triangle', 0.08, 0, f * 0.72);
      this.tone(f * 2, 0.07, 'sine', 0.045, 0.01);
    }

    jackpot() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, idx) => {
        this.tone(n, 0.16, 'triangle', 0.075, idx * 0.065);
      });
    }

    confirm() {
      this.tone(587.33, 0.09, 'sine', 0.07, 0);
      this.tone(880, 0.16, 'sine', 0.075, 0.07);
    }
  }

  const sound = new SlotSound();

  // ==================== DOM 引用 ====================
  const confettiCanvas = document.getElementById('confetti-canvas');
  const confettiCtx = confettiCanvas.getContext('2d');
  const slotCabinet = document.getElementById('slot-cabinet');
  const marqueeBulbs = document.getElementById('marquee-bulbs');
  const poolCountBadge = document.getElementById('pool-count-badge');

  const reelCols = [
    document.getElementById('reel-col-0'),
    document.getElementById('reel-col-1'),
    document.getElementById('reel-col-2'),
  ];
  const reelStrips = [
    document.getElementById('reel-strip-0'),
    document.getElementById('reel-strip-1'),
    document.getElementById('reel-strip-2'),
  ];

  const btnLever = document.getElementById('btn-lever');
  const btnSpin = document.getElementById('btn-spin');
  const spinBtnText = document.getElementById('spin-btn-text');
  const resultStatus = document.getElementById('result-status');
  const resultActions = document.getElementById('result-actions');
  const btnConfirmPick = document.getElementById('btn-confirm-pick');
  const btnReroll = document.getElementById('btn-reroll');

  const btnSound = document.getElementById('btn-sound');
  const soundIcon = document.getElementById('sound-icon');
  const chkExcludeRecent = document.getElementById('chk-exclude-recent');
  const btnResetFilters = document.getElementById('btn-reset-filters');
  const filterCategoryEl = document.getElementById('filter-category');
  const filterBudgetEl = document.getElementById('filter-budget');
  const filterModeEl = document.getElementById('filter-mode');

  const syncBadge = document.getElementById('sync-badge');
  const btnResetMenu = document.getElementById('btn-reset-menu');
  const addDishForm = document.getElementById('add-dish-form');
  const inputDishEmoji = document.getElementById('input-dish-emoji');
  const inputDishName = document.getElementById('input-dish-name');
  const selectDishCategory = document.getElementById('select-dish-category');
  const selectDishBudget = document.getElementById('select-dish-budget');
  const selectDishMode = document.getElementById('select-dish-mode');
  const selectDishWeight = document.getElementById('select-dish-weight');
  const menuListEl = document.getElementById('menu-list');

  const topDishesListEl = document.getElementById('top-dishes-list');
  const historyListEl = document.getElementById('history-list');
  const btnClearHistory = document.getElementById('btn-clear-history');

  // ==================== 状态 ====================
  const state = {
    loggedIn: false,
    items: [],
    history: [],
    top: [],
    filters: {
      category: 'all',
      budget: 'all',
      mode: 'all',
      excludeRecent: true,
    },
    spinning: false,
    currentResult: null,
    confirmedCurrent: false,
    lastResultName: null,
    soundEnabled: true,
    bulbPhase: 0,
    confetti: [],
  };

  // ==================== API & 本地存储辅助 ====================
  async function dinnerApi(action, method = 'GET', body = null) {
    const res = await fetch(`/api/dinner.php?action=${encodeURIComponent(action)}`, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '请求失败');
    }
    return data;
  }

  function loadLocalItems() {
    try {
      const raw = localStorage.getItem(LOCAL_ITEMS_KEY);
      const arr = raw ? JSON.parse(raw) : null;
      if (Array.isArray(arr) && arr.length > 0) return arr;
    } catch (_) {}
    const seeded = BUILTIN_DEFAULTS.map((d, idx) => Object.assign({ id: idx + 1, enabled: true }, d));
    saveLocalItems(seeded);
    return seeded;
  }

  function saveLocalItems(items) {
    try {
      localStorage.setItem(LOCAL_ITEMS_KEY, JSON.stringify(items));
    } catch (_) {}
  }

  function loadLocalHistory() {
    try {
      const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalHistory(hist) {
    try {
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(hist.slice(0, 30)));
    } catch (_) {}
  }

  function computeLocalTop(history) {
    const counts = new Map();
    for (const h of history) {
      const prev = counts.get(h.name) || { name: h.name, emoji: h.emoji || '🍽️', times: 0 };
      prev.times += 1;
      counts.set(h.name, prev);
    }
    return Array.from(counts.values())
      .sort((a, b) => b.times - a.times)
      .slice(0, 3);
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

  // ==================== 数据加载与过滤 ====================
  async function loadDinnerData() {
    try {
      const data = await dinnerApi('state', 'GET');
      if (data.logged_in) {
        state.loggedIn = true;
        state.items = data.items || [];
        state.history = data.history || [];
        state.top = data.top || [];
      } else {
        state.loggedIn = false;
        state.items = loadLocalItems();
        state.history = loadLocalHistory();
        state.top = computeLocalTop(state.history);
      }
    } catch (_) {
      state.loggedIn = false;
      state.items = loadLocalItems();
      state.history = loadLocalHistory();
      state.top = computeLocalTop(state.history);
    }

    syncBadge.textContent = state.loggedIn ? '☁ MySQL 云端同步' : '💾 本地暂存（登录可云端同步）';
    syncBadge.classList.toggle('cloud', state.loggedIn);

    renderAll();
    if (!state.spinning && !state.currentResult) {
      initIdleReels();
    }
  }

  function getRecentDishNames(limit = 3) {
    return new Set(state.history.slice(0, limit).map((h) => h.name));
  }

  function getFilteredPool(ignoreRecent = false) {
    const recent = state.filters.excludeRecent && !ignoreRecent ? getRecentDishNames(3) : new Set();
    return state.items.filter((item) => {
      if (!item.enabled) return false;
      if (state.filters.category !== 'all' && item.category !== state.filters.category) return false;
      if (state.filters.budget !== 'all' && item.budget !== state.filters.budget) return false;
      if (state.filters.mode !== 'all' && item.mode !== state.filters.mode) return false;
      if (recent.has(item.name)) return false;
      return true;
    });
  }

  function weightedPick(pool, avoidName = null) {
    let candidates = pool;
    if (avoidName && pool.length > 1) {
      const withoutPrev = pool.filter((i) => i.name !== avoidName);
      if (withoutPrev.length > 0) candidates = withoutPrev;
    }
    const totalW = candidates.reduce((acc, item) => acc + Math.max(1, Number(item.weight) || 1), 0);
    let r = Math.random() * totalW;
    for (const item of candidates) {
      r -= Math.max(1, Number(item.weight) || 1);
      if (r <= 0) return item;
    }
    return candidates[candidates.length - 1];
  }

  // ==================== 跑马灯与彩带粒子 ====================
  function initBulbs() {
    marqueeBulbs.innerHTML = '';
    for (let i = 0; i < 18; i++) {
      const span = document.createElement('span');
      span.className = `bulb${i % 2 === 1 ? ' pink' : ''}`;
      marqueeBulbs.appendChild(span);
    }
    setInterval(() => {
      state.bulbPhase = (state.bulbPhase + 1) % 3;
      const bulbs = marqueeBulbs.children;
      for (let i = 0; i < bulbs.length; i++) {
        const isOn = state.spinning
          ? (i + state.bulbPhase) % 2 === 0
          : (i + state.bulbPhase) % 3 === 0;
        bulbs[i].classList.toggle('on', isOn);
      }
    }, 240);
  }

  function resizeConfetti() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  resizeConfetti();
  window.addEventListener('resize', resizeConfetti);

  function launchConfetti() {
    const colors = ['#fbbf24', '#fb7185', '#38bdf8', '#34d399', '#c084fc', '#fb923c'];
    const cx = window.innerWidth / 2;
    const cy = Math.min(window.innerHeight * 0.42, 340);
    for (let i = 0; i < 64; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const spd = 220 + Math.random() * 440;
      state.confetti.push({
        x: cx + (Math.random() - 0.5) * 140,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 1.2 + Math.random() * 0.7,
      });
    }
  }

  let lastConfettiT = performance.now();
  function tickConfetti(now) {
    const dt = Math.min((now - lastConfettiT) / 1000, 0.05);
    lastConfettiT = now;
    if (state.confetti.length > 0) {
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      for (let i = state.confetti.length - 1; i >= 0; i--) {
        const p = state.confetti[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          state.confetti.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 680 * dt;
        p.rot += p.vrot * dt;

        confettiCtx.save();
        confettiCtx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
        confettiCtx.translate(p.x, p.y);
        confettiCtx.rotate(p.rot);
        confettiCtx.fillStyle = p.color;
        confettiCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        confettiCtx.restore();
      }
      if (state.confetti.length === 0) {
        confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      }
    }
    requestAnimationFrame(tickConfetti);
  }
  requestAnimationFrame(tickConfetti);

  // ==================== 霓虹三联老虎机核心动画 ====================
  function makeCellEl(emoji, text, sub = '') {
    const div = document.createElement('div');
    div.className = 'reel-cell';
    const e = document.createElement('span');
    e.className = 'cell-emoji';
    e.textContent = emoji;
    const textWrap = document.createElement('div');
    const t = document.createElement('span');
    t.className = 'cell-text';
    t.textContent = text;
    textWrap.appendChild(t);
    if (sub) {
      const s = document.createElement('span');
      s.className = 'cell-sub';
      s.textContent = sub;
      textWrap.appendChild(s);
    }
    div.appendChild(e);
    div.appendChild(textWrap);
    return div;
  }

  function isMobileReel() {
    return window.innerWidth <= 900;
  }

  function setStripItems(reelIdx, entries, centerIdx) {
    const strip = reelStrips[reelIdx];
    strip.innerHTML = '';
    for (const entry of entries) {
      strip.appendChild(makeCellEl(entry.emoji, entry.text, entry.sub || ''));
    }
    // 桌面端视口高 3 格，居中显示 centerIdx 需偏移 (centerIdx - 1) * CELL_H；移动端侧轮高 1 格
    const singleRow = isMobileReel() && reelIdx !== 1;
    const offsetCells = singleRow ? centerIdx : centerIdx - 1;
    strip.style.transition = 'none';
    strip.style.transform = `translateY(${-offsetCells * CELL_H}px)`;
  }

  function initIdleReels() {
    const pool = getFilteredPool();
    const sample = pool.length > 0 ? pool : state.items.slice(0, 6);
    const pick = sample[0] || BUILTIN_DEFAULTS[0];
    const cats = Object.keys(CATEGORY_EMOJIS).map((c) => ({ emoji: CATEGORY_EMOJIS[c], text: c }));
    const dishes = (sample.length >= 3 ? sample : BUILTIN_DEFAULTS).slice(0, 5).map((d) => ({
      emoji: d.emoji,
      text: d.name,
    }));
    const modes = [
      { emoji: '🛵', text: '外卖', sub: '¥20–50' },
      { emoji: '🏪', text: '堂食', sub: '¥20–50' },
      { emoji: '🍳', text: '自己做', sub: '¥20以内' },
    ];

    setStripItems(0, cats, 1);
    setStripItems(1, dishes, 1);
    setStripItems(2, modes, 1);
    reelCols.forEach((c) => c.classList.remove('locked'));
    void pick;
  }

  function animateReelStrip(reelIdx, entries, targetIdx, durationMs, tickCount) {
    return new Promise((resolve) => {
      const strip = reelStrips[reelIdx];
      strip.innerHTML = '';
      for (const entry of entries) {
        strip.appendChild(makeCellEl(entry.emoji, entry.text, entry.sub || ''));
      }

      const singleRow = isMobileReel() && reelIdx !== 1;
      const startY = 0;
      const endY = -((singleRow ? targetIdx : targetIdx - 1) * CELL_H);
      const startTime = performance.now();
      let lastStep = 0;

      // 三次缓出 + 轻微回弹模拟真实机械滚轮阻尼
      function easeOutBackSoft(t) {
        const c1 = 0.65;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      }

      function step(now) {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = easeOutBackSoft(t);
        const y = startY + (endY - startY) * eased;
        strip.style.transform = `translateY(${y}px)`;

        const curStep = Math.floor(Math.abs(y) / CELL_H);
        if (curStep > lastStep && curStep <= tickCount) {
          lastStep = curStep;
          if (reelIdx === 1) {
            sound.tick(curStep % 4);
          }
        }

        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          strip.style.transform = `translateY(${endY}px)`;
          reelCols[reelIdx].classList.add('locked');
          sound.reelLock(reelIdx);
          resolve();
        }
      }

      requestAnimationFrame(step);
    });
  }

  async function spinSlotMachine() {
    if (state.spinning) return;
    sound.unlock();

    let pool = getFilteredPool(false);
    let relaxedRecent = false;
    if (pool.length === 0 && state.filters.excludeRecent) {
      pool = getFilteredPool(true);
      relaxedRecent = pool.length > 0;
    }

    if (pool.length === 0) {
      resultStatus.innerHTML = '当前筛选条件下没有可用菜品，请放宽筛选条件或在下方添加菜品！';
      resultActions.classList.add('hidden');
      if (window.ArcadeAuth) window.ArcadeAuth.showToast('当前候选池为空，请调整筛选条件', 'error');
      return;
    }

    const winner = weightedPick(pool, state.lastResultName);
    state.lastResultName = winner.name;
    state.spinning = true;
    state.currentResult = null;
    state.confirmedCurrent = false;

    slotCabinet.classList.remove('jackpot');
    slotCabinet.classList.add('spinning');
    reelCols.forEach((c) => c.classList.remove('locked'));
    btnSpin.disabled = true;
    spinBtnText.textContent = '滚轮飞转中...';
    resultActions.classList.add('hidden');
    resultStatus.textContent = relaxedRecent
      ? '最近吃过的已自动放宽 · 正在抽取今晚美食...'
      : '霓虹滚轮高速运转中，好运即将锁定...';

    // 拉杆动画 + 音效
    btnLever.classList.add('pulled');
    sound.leverPull();
    setTimeout(() => btnLever.classList.remove('pulled'), 380);

    // 构造 3 个滚轮序列（最终准确停在 targetIdx）
    const catKeys = Object.keys(CATEGORY_EMOJIS);
    const buildCatStrip = (len) => {
      const arr = [];
      for (let i = 0; i < len; i++) {
        const c = catKeys[Math.floor(Math.random() * catKeys.length)];
        arr.push({ emoji: CATEGORY_EMOJIS[c], text: c });
      }
      arr.push({ emoji: CATEGORY_EMOJIS[winner.category] || '🍽️', text: winner.category });
      const nextC = catKeys[(catKeys.indexOf(winner.category) + 1) % catKeys.length];
      arr.push({ emoji: CATEGORY_EMOJIS[nextC], text: nextC });
      return { entries: arr, targetIdx: len };
    };

    const modeCombos = [
      { emoji: '🛵', text: '外卖', sub: '¥20以内' },
      { emoji: '🛵', text: '外卖', sub: '¥20–50' },
      { emoji: '🏪', text: '堂食', sub: '¥20–50' },
      { emoji: '🏪', text: '堂食', sub: '¥50以上' },
      { emoji: '🍳', text: '自己做', sub: '¥20以内' },
    ];
    const modeEmojiMap = { takeout: '🛵', dinein: '🏪', cook: '🍳' };
    const modeTextMap = { takeout: '外卖', dinein: '堂食', cook: '自己做' };

    const buildModeStrip = (len) => {
      const arr = [];
      for (let i = 0; i < len; i++) {
        arr.push(modeCombos[Math.floor(Math.random() * modeCombos.length)]);
      }
      arr.push({
        emoji: modeEmojiMap[winner.mode] || '🍽️',
        text: modeTextMap[winner.mode] || '堂食',
        sub: BUDGET_LABELS[winner.budget] || '¥20–50',
      });
      arr.push(modeCombos[0]);
      return { entries: arr, targetIdx: len };
    };

    const buildDishStrip = (len) => {
      const src = pool.length >= 4 ? pool : state.items.length >= 4 ? state.items : BUILTIN_DEFAULTS;
      const arr = [];
      for (let i = 0; i < len; i++) {
        const d = src[Math.floor(Math.random() * src.length)];
        arr.push({ emoji: d.emoji, text: d.name });
      }
      arr.push({ emoji: winner.emoji, text: winner.name });
      const tail = src.find((d) => d.name !== winner.name) || src[0];
      arr.push({ emoji: tail.emoji, text: tail.name });
      return { entries: arr, targetIdx: len };
    };

    const s0 = buildCatStrip(14);
    const s2 = buildModeStrip(20);
    const s1 = buildDishStrip(28);

    // 三轮依次减速锁定：风味(1.1s) -> 方式预算(1.55s) -> 核心菜品(2.25s)
    await Promise.all([
      animateReelStrip(0, s0.entries, s0.targetIdx, 1100, 14),
      animateReelStrip(2, s2.entries, s2.targetIdx, 1550, 20),
      animateReelStrip(1, s1.entries, s1.targetIdx, 2250, 28),
    ]);

    state.spinning = false;
    state.currentResult = winner;
    slotCabinet.classList.remove('spinning');
    slotCabinet.classList.add('jackpot');
    btnSpin.disabled = false;
    spinBtnText.textContent = '再抽一次！';

    sound.jackpot();
    launchConfetti();

    const tagline = TAGLINES[Math.floor(Math.random() * TAGLINES.length)];
    resultStatus.innerHTML = `🎉 今晚锁定：<strong>${escapeHtml(winner.emoji)} ${escapeHtml(winner.name)}</strong>（${escapeHtml(
      winner.category
    )} · ${escapeHtml(MODE_LABELS[winner.mode] || '')} · ${escapeHtml(
      BUDGET_LABELS[winner.budget] || ''
    )}）— ${tagline}`;

    btnConfirmPick.disabled = false;
    btnConfirmPick.textContent = '✅ 就吃这个！（记入历史）';
    resultActions.classList.remove('hidden');
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ==================== 菜单池与历史渲染 ====================
  function renderAll() {
    const matched = getFilteredPool(false);
    const matchedIds = new Set(matched.map((i) => i.id));
    poolCountBadge.textContent = `候选池：${matched.length} 道`;
    renderMenuList(matchedIds);
    renderHistory();
  }

  function renderMenuList(matchedIds) {
    menuListEl.innerHTML = '';
    if (state.items.length === 0) {
      menuListEl.innerHTML = '<div class="empty-inline">菜单池为空，请在上方添加菜品或点击「恢复默认」</div>';
      return;
    }

    state.items.forEach((item) => {
      const row = document.createElement('div');
      row.className = `dish-item${item.enabled ? '' : ' disabled'}${matchedIds.has(item.id) ? ' matched' : ''}`;

      const left = document.createElement('div');
      left.className = 'dish-left';
      const em = document.createElement('span');
      em.className = 'dish-emoji';
      em.textContent = item.emoji || '🍽️';

      const info = document.createElement('div');
      info.className = 'dish-info';
      const nm = document.createElement('div');
      nm.className = 'dish-name';
      nm.textContent = item.name;
      const tags = document.createElement('div');
      tags.className = 'dish-tags';
      tags.textContent = `${item.category} · ${BUDGET_LABELS[item.budget] || ''} · ${MODE_LABELS[item.mode] || ''}`;
      info.appendChild(nm);
      info.appendChild(tags);
      left.appendChild(em);
      left.appendChild(info);

      const ctrls = document.createElement('div');
      ctrls.className = 'dish-controls';

      const wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.className = 'weight-btn';
      wBtn.title = '点击切换权重（越高越容易抽中）';
      wBtn.textContent = `★${item.weight}`;
      wBtn.addEventListener('click', () => handleCycleWeight(item));

      const tBtn = document.createElement('button');
      tBtn.type = 'button';
      tBtn.className = `toggle-btn${item.enabled ? '' : ' off'}`;
      tBtn.textContent = item.enabled ? '参与' : '屏蔽';
      tBtn.addEventListener('click', () => handleToggleDish(item));

      const dBtn = document.createElement('button');
      dBtn.type = 'button';
      dBtn.className = 'del-btn';
      dBtn.textContent = '删';
      dBtn.title = '删除此菜品';
      dBtn.addEventListener('click', () => handleDeleteDish(item));

      ctrls.appendChild(wBtn);
      ctrls.appendChild(tBtn);
      ctrls.appendChild(dBtn);

      row.appendChild(left);
      row.appendChild(ctrls);
      menuListEl.appendChild(row);
    });
  }

  function formatTime(str) {
    if (!str) return '刚刚';
    const d = new Date(str.replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return str.slice(5, 16);
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${m}/${day} ${hh}:${mm}`;
  }

  function renderHistory() {
    topDishesListEl.innerHTML = '';
    if (!state.top || state.top.length === 0) {
      topDishesListEl.innerHTML = '<span class="empty-inline">确认晚餐后自动统计</span>';
    } else {
      const medals = ['🥇', '🥈', '🥉'];
      state.top.forEach((t, idx) => {
        const chip = document.createElement('span');
        chip.className = 'top-chip';
        chip.textContent = `${medals[idx] || ''} ${t.emoji} ${t.name} · ${t.times}次`;
        topDishesListEl.appendChild(chip);
      });
    }

    historyListEl.innerHTML = '';
    if (!state.history || state.history.length === 0) {
      historyListEl.innerHTML = '<li class="empty-tip">还没有选定过晚餐，快拉动老虎机吧！</li>';
      return;
    }

    state.history.forEach((h) => {
      const li = document.createElement('li');
      const left = document.createElement('div');
      left.className = 'hist-left';
      const em = document.createElement('span');
      em.textContent = h.emoji || '🍽️';
      em.style.fontSize = '1.2rem';

      const info = document.createElement('div');
      const nm = document.createElement('div');
      nm.className = 'hist-name';
      nm.textContent = h.name;
      const meta = document.createElement('div');
      meta.className = 'hist-meta';
      meta.textContent = `${h.category} · ${MODE_LABELS[h.mode] || ''} · ${BUDGET_LABELS[h.budget] || ''}`;
      info.appendChild(nm);
      info.appendChild(meta);
      left.appendChild(em);
      left.appendChild(info);

      const tm = document.createElement('span');
      tm.className = 'hist-time';
      tm.textContent = formatTime(h.created_at);

      li.appendChild(left);
      li.appendChild(tm);
      historyListEl.appendChild(li);
    });
  }

  // ==================== 数据修改动作（云端 / 本地双模式） ====================
  async function handleConfirmPick() {
    if (!state.currentResult || state.confirmedCurrent) return;
    const dish = state.currentResult;
    sound.unlock();
    sound.confirm();
    state.confirmedCurrent = true;
    btnConfirmPick.disabled = true;
    btnConfirmPick.textContent = '✓ 已记入今晚晚餐记录';

    if (state.loggedIn) {
      try {
        const res = await dinnerApi('pick', 'POST', {
          name: dish.name,
          emoji: dish.emoji,
          category: dish.category,
          budget: dish.budget,
          mode: dish.mode,
        });
        state.history = res.history || state.history;
        state.top = res.top || state.top;
        if (window.ArcadeAuth) window.ArcadeAuth.showToast(`已记录「${dish.name}」到 MySQL 云端！`, 'success');
      } catch (err) {
        if (window.ArcadeAuth) window.ArcadeAuth.showToast(err.message, 'error');
      }
    } else {
      const now = new Date();
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;
      state.history.unshift({
        id: Date.now(),
        name: dish.name,
        emoji: dish.emoji,
        category: dish.category,
        budget: dish.budget,
        mode: dish.mode,
        created_at: stamp,
      });
      saveLocalHistory(state.history);
      state.top = computeLocalTop(state.history);
      if (window.ArcadeAuth) window.ArcadeAuth.showToast(`已记入本地记录（登录后可跨设备同步）`, 'info');
    }

    renderAll();
  }

  async function handleAddDish(e) {
    e.preventDefault();
    const name = inputDishName.value.trim();
    const emoji = inputDishEmoji.value.trim() || '🍽️';
    const category = selectDishCategory.value;
    const budget = selectDishBudget.value;
    const mode = selectDishMode.value;
    const weight = Number(selectDishWeight.value) || 2;

    if (!name) return;

    if (state.loggedIn) {
      try {
        const res = await dinnerApi('add', 'POST', { name, emoji, category, budget, mode, weight });
        state.items = res.items || state.items;
        if (window.ArcadeAuth) window.ArcadeAuth.showToast(`已添加「${name}」到云端菜单`, 'success');
      } catch (err) {
        if (window.ArcadeAuth) window.ArcadeAuth.showToast(err.message, 'error');
        return;
      }
    } else {
      const nextId = state.items.reduce((m, i) => Math.max(m, i.id || 0), 0) + 1;
      state.items.push({ id: nextId, name, emoji, category, budget, mode, weight, enabled: true });
      saveLocalItems(state.items);
      if (window.ArcadeAuth) window.ArcadeAuth.showToast(`已添加「${name}」到本地菜单`, 'info');
    }

    inputDishName.value = '';
    renderAll();
  }

  async function handleToggleDish(item) {
    const nextEnabled = !item.enabled;
    if (state.loggedIn) {
      try {
        const res = await dinnerApi('toggle', 'POST', { id: item.id, enabled: nextEnabled });
        state.items = res.items || state.items;
      } catch (_) {}
    } else {
      item.enabled = nextEnabled;
      saveLocalItems(state.items);
    }
    renderAll();
  }

  async function handleCycleWeight(item) {
    const nextWeight = (Number(item.weight) % 5) + 1;
    if (state.loggedIn) {
      try {
        const res = await dinnerApi('weight', 'POST', { id: item.id, weight: nextWeight });
        state.items = res.items || state.items;
      } catch (_) {}
    } else {
      item.weight = nextWeight;
      saveLocalItems(state.items);
    }
    renderAll();
  }

  async function handleDeleteDish(item) {
    if (state.loggedIn) {
      try {
        const res = await dinnerApi('delete', 'POST', { id: item.id });
        state.items = res.items || state.items;
      } catch (_) {}
    } else {
      state.items = state.items.filter((i) => i.id !== item.id);
      saveLocalItems(state.items);
    }
    renderAll();
  }

  async function handleResetMenu() {
    if (state.loggedIn) {
      try {
        const res = await dinnerApi('reset', 'POST', {});
        state.items = res.items || state.items;
        if (window.ArcadeAuth) window.ArcadeAuth.showToast('已恢复默认 32 道晚餐菜单', 'success');
      } catch (_) {}
    } else {
      state.items = BUILTIN_DEFAULTS.map((d, idx) => Object.assign({ id: idx + 1, enabled: true }, d));
      saveLocalItems(state.items);
      if (window.ArcadeAuth) window.ArcadeAuth.showToast('已恢复默认 32 道晚餐菜单', 'info');
    }
    renderAll();
  }

  async function handleClearHistory() {
    if (state.loggedIn) {
      try {
        await dinnerApi('clear_history', 'POST', {});
        state.history = [];
        state.top = [];
      } catch (_) {}
    } else {
      state.history = [];
      state.top = [];
      saveLocalHistory([]);
    }
    renderAll();
  }

  // ==================== 事件绑定 ====================
  function bindChipFilter(container, filterKey) {
    container.querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.chip').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.filters[filterKey] = btn.dataset.val || 'all';
        renderAll();
      });
    });
  }

  bindChipFilter(filterCategoryEl, 'category');
  bindChipFilter(filterBudgetEl, 'budget');
  bindChipFilter(filterModeEl, 'mode');

  chkExcludeRecent.addEventListener('change', () => {
    state.filters.excludeRecent = chkExcludeRecent.checked;
    renderAll();
  });

  btnResetFilters.addEventListener('click', () => {
    state.filters = { category: 'all', budget: 'all', mode: 'all', excludeRecent: true };
    chkExcludeRecent.checked = true;
    [filterCategoryEl, filterBudgetEl, filterModeEl].forEach((c) => {
      c.querySelectorAll('.chip').forEach((b) => b.classList.toggle('active', b.dataset.val === 'all'));
    });
    renderAll();
  });

  btnSpin.addEventListener('click', (e) => {
    e.currentTarget.blur();
    spinSlotMachine();
  });
  btnLever.addEventListener('click', (e) => {
    e.currentTarget.blur();
    spinSlotMachine();
  });
  btnReroll.addEventListener('click', (e) => {
    e.currentTarget.blur();
    spinSlotMachine();
  });
  btnConfirmPick.addEventListener('click', (e) => {
    e.currentTarget.blur();
    handleConfirmPick();
  });

  addDishForm.addEventListener('submit', handleAddDish);
  btnResetMenu.addEventListener('click', handleResetMenu);
  btnClearHistory.addEventListener('click', handleClearHistory);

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
      if (!e.repeat) spinSlotMachine();
    } else if (e.code === 'KeyM') {
      state.soundEnabled = !state.soundEnabled;
      sound.enabled = state.soundEnabled;
      savePrefs();
      syncSoundUI();
    }
  });

  // ==================== 初始化 ====================
  loadPrefs();
  initBulbs();
  loadDinnerData();

  if (window.ArcadeAuth) {
    window.ArcadeAuth.init({
      slotSelector: '#auth-slot',
      onAuthChange: () => {
        loadDinnerData();
      },
    });
  }
})();
