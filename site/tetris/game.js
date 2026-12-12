(() => {
  'use strict';

  // ==================== 常量与配置 ====================
  const COLS = 10;
  const VISIBLE_ROWS = 20;
  const BUFFER_ROWS = 2;
  const TOTAL_ROWS = VISIBLE_ROWS + BUFFER_ROWS;
  const CELL = 32;

  const LOCK_DELAY_MS = 500;
  const MAX_LOCK_RESETS = 15;
  const CLEAR_ANIM_MS = 180;
  const DAS_MS = 145;
  const ARR_MS = 38;
  const SOFT_DROP_MS = 36;

  const STORAGE_SCORES_KEY = 'neon_tetris_v1_scores';
  const STORAGE_PREFS_KEY = 'neon_tetris_v1_prefs';

  // 配色方案（高对比霓虹质感）
  const COLORS = {
    I: { main: '#22d3ee', light: '#a5f3fc', dark: '#0891b2', glow: 'rgba(34, 211, 238, 0.55)' },
    O: { main: '#facc15', light: '#fef08a', dark: '#ca8a04', glow: 'rgba(250, 204, 21, 0.55)' },
    T: { main: '#c084fc', light: '#e9d5ff', dark: '#9333ea', glow: 'rgba(192, 132, 252, 0.55)' },
    S: { main: '#34d399', light: '#a7f3d0', dark: '#059669', glow: 'rgba(52, 211, 153, 0.55)' },
    Z: { main: '#fb7185', light: '#fecdd3', dark: '#e11d48', glow: 'rgba(251, 113, 133, 0.55)' },
    J: { main: '#60a5fa', light: '#bfdbfe', dark: '#2563eb', glow: 'rgba(96, 165, 250, 0.55)' },
    L: { main: '#fb923c', light: '#fed7aa', dark: '#ea580c', glow: 'rgba(251, 146, 60, 0.55)' },
  };

  // 标准 SRS 四态方块坐标 [col, row]
  const SHAPES = {
    I: [
      [[0, 1], [1, 1], [2, 1], [3, 1]],
      [[2, 0], [2, 1], [2, 2], [2, 3]],
      [[0, 2], [1, 2], [2, 2], [3, 2]],
      [[1, 0], [1, 1], [1, 2], [1, 3]],
    ],
    O: [
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
    ],
    T: [
      [[1, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [1, 1], [2, 1], [1, 2]],
      [[0, 1], [1, 1], [2, 1], [1, 2]],
      [[1, 0], [0, 1], [1, 1], [1, 2]],
    ],
    S: [
      [[1, 0], [2, 0], [0, 1], [1, 1]],
      [[1, 0], [1, 1], [2, 1], [2, 2]],
      [[1, 1], [2, 1], [0, 2], [1, 2]],
      [[0, 0], [0, 1], [1, 1], [1, 2]],
    ],
    Z: [
      [[0, 0], [1, 0], [1, 1], [2, 1]],
      [[2, 0], [1, 1], [2, 1], [1, 2]],
      [[0, 1], [1, 1], [1, 2], [2, 2]],
      [[1, 0], [0, 1], [1, 1], [0, 2]],
    ],
    J: [
      [[0, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [1, 2]],
      [[0, 1], [1, 1], [2, 1], [2, 2]],
      [[1, 0], [1, 1], [0, 2], [1, 2]],
    ],
    L: [
      [[2, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [1, 1], [1, 2], [2, 2]],
      [[0, 1], [1, 1], [2, 1], [0, 2]],
      [[0, 0], [1, 0], [1, 1], [1, 2]],
    ],
  };

  // SRS 踢墙表（屏幕坐标：+x 向右，+y 向下）
  const JLSTZ_KICKS = {
    '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  };

  const I_KICKS = {
    '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  };

  const PIECE_TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

  // ==================== 合成音效引擎（零外部音频文件） ====================
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    unlock() {
      if (!this.enabled) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    tone(freq, duration, type = 'sine', volume = 0.08, delay = 0, freqEnd = null) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    }

    move() {
      this.tone(320, 0.035, 'triangle', 0.045, 0, 380);
    }

    rotate() {
      this.tone(440, 0.055, 'sine', 0.06, 0, 620);
    }

    softDrop() {
      this.tone(220, 0.025, 'sine', 0.03);
    }

    hardDrop() {
      this.tone(170, 0.09, 'triangle', 0.11, 0, 58);
      this.tone(95, 0.07, 'sine', 0.08, 0.01, 45);
    }

    lock() {
      this.tone(150, 0.05, 'triangle', 0.06, 0, 110);
    }

    hold() {
      this.tone(360, 0.05, 'sine', 0.055, 0);
      this.tone(520, 0.06, 'sine', 0.055, 0.045);
    }

    clear(lines, isSpecial = false) {
      const notes =
        lines >= 4 || isSpecial
          ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
          : lines === 3
          ? [440, 554.37, 659.25, 880]
          : lines === 2
          ? [440, 554.37, 659.25]
          : [440, 587.33];

      notes.forEach((n, idx) => {
        this.tone(n, 0.12, 'triangle', 0.08, idx * 0.045);
      });
    }

    levelUp() {
      [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
        this.tone(n, 0.14, 'sine', 0.085, idx * 0.06);
      });
    }

    gameOver() {
      [392, 349.23, 311.13, 261.63, 196].forEach((n, idx) => {
        this.tone(n, 0.18, 'sawtooth', 0.05, idx * 0.09, n * 0.92);
      });
    }
  }

  const sound = new SoundEngine();

  // ==================== DOM 引用 ====================
  const gameCanvas = document.getElementById('game-canvas');
  const gameCtx = gameCanvas.getContext('2d');
  const holdCanvas = document.getElementById('hold-canvas');
  const holdCtx = holdCanvas.getContext('2d');
  const nextCanvas = document.getElementById('next-canvas');
  const nextCtx = nextCanvas.getContext('2d');
  const mHoldCanvas = document.getElementById('m-hold-canvas');
  const mHoldCtx = mHoldCanvas.getContext('2d');
  const mNextCanvas = document.getElementById('m-next-canvas');
  const mNextCtx = mNextCanvas.getContext('2d');

  const boardFrame = document.getElementById('board-frame');
  const actionBanner = document.getElementById('action-banner');
  const overlay = document.getElementById('overlay');
  const overlayStart = document.getElementById('overlay-start');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayGameover = document.getElementById('overlay-gameover');

  const scoreEl = document.getElementById('score-val');
  const bestEl = document.getElementById('best-val');
  const levelEl = document.getElementById('level-val');
  const linesEl = document.getElementById('lines-val');
  const comboEl = document.getElementById('combo-val');
  const levelProgText = document.getElementById('level-progress-text');
  const levelProgBar = document.getElementById('level-progress-bar');

  const mScoreEl = document.getElementById('m-score-val');
  const mLevelEl = document.getElementById('m-level-val');
  const mLinesEl = document.getElementById('m-lines-val');

  const finalScoreEl = document.getElementById('final-score');
  const finalLinesEl = document.getElementById('final-lines');
  const finalLevelEl = document.getElementById('final-level');
  const newRecordTip = document.getElementById('new-record-tip');
  const cloudSyncHint = document.getElementById('cloud-sync-hint');
  const leaderboardList = document.getElementById('leaderboard-list');
  const lbTitleEl = document.getElementById('lb-title');
  const tabLbGlobal = document.getElementById('tab-lb-global');
  const tabLbPersonal = document.getElementById('tab-lb-personal');

  const btnSound = document.getElementById('btn-sound');
  const soundIcon = document.getElementById('sound-icon');
  const btnGhost = document.getElementById('btn-ghost');
  const btnPause = document.getElementById('btn-pause');
  const pauseIcon = document.getElementById('pause-icon');
  const pauseText = document.getElementById('pause-text');
  const btnRestart = document.getElementById('btn-restart');
  const btnStartGame = document.getElementById('btn-start-game');
  const btnResumeGame = document.getElementById('btn-resume-game');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPlayAgain = document.getElementById('btn-play-again');
  const btnClearScores = document.getElementById('btn-clear-scores');
  const levelPills = document.querySelectorAll('#level-pills .pill');

  // 高 DPI 画布适配
  function setupHiDPI(canvas, ctx, cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setupHiDPI(gameCanvas, gameCtx, COLS * CELL, VISIBLE_ROWS * CELL);
  setupHiDPI(holdCanvas, holdCtx, 120, 84);
  setupHiDPI(nextCanvas, nextCtx, 120, 310);
  setupHiDPI(mHoldCanvas, mHoldCtx, 44, 28);
  setupHiDPI(mNextCanvas, mNextCtx, 44, 28);

  // ==================== 游戏状态 ====================
  const state = {
    status: 'ready', // 'ready' | 'playing' | 'paused' | 'gameover'
    board: createEmptyBoard(),
    bag: [],
    queue: [],
    current: null,
    hold: null,
    holdUsed: false,

    score: 0,
    bestScore: 0,
    startLevel: 1,
    level: 1,
    lines: 0,
    combo: -1,
    maxCombo: 0,
    backToBack: false,
    lastActionWasRotate: false,

    dropAccum: 0,
    lockTimer: 0,
    lockResets: 0,
    onGround: false,

    clearAnim: null, // { rows: number[], timer: number, duration: number, scoreInfo: object }
    particles: [],
    floatingTexts: [],

    ghostEnabled: true,
    soundEnabled: true,
    bannerTimeout: null,

    lbMode: 'global', // 'global' | 'personal'
    cloudGlobal: [],
    cloudPersonal: [],
    cloudBest: 0,
    pendingUpload: null,
  };

  // 按键 DAS/ARR 状态
  const input = {
    left: false,
    right: false,
    down: false,
    horizDir: 0, // -1 | 0 | 1
    dasTimer: 0,
    arrTimer: 0,
    softDropTimer: 0,
  };

  // ==================== 工具函数 ====================
  function createEmptyBoard() {
    return Array.from({ length: TOTAL_ROWS }, () => Array(COLS).fill(null));
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.soundEnabled === 'boolean') state.soundEnabled = parsed.soundEnabled;
        if (typeof parsed.ghostEnabled === 'boolean') state.ghostEnabled = parsed.ghostEnabled;
      }
    } catch (_) {}
    sound.enabled = state.soundEnabled;
    syncToggleUI();
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        STORAGE_PREFS_KEY,
        JSON.stringify({
          soundEnabled: state.soundEnabled,
          ghostEnabled: state.ghostEnabled,
        })
      );
    } catch (_) {}
  }

  function loadScores() {
    try {
      const raw = localStorage.getItem(STORAGE_SCORES_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveScoreEntry(score, lines, level) {
    if (score <= 0) return false;
    const scores = loadScores();
    const prevBest = scores.length > 0 ? scores[0].score : 0;
    const now = new Date();
    const dateStr = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    scores.push({ score, lines, level, date: dateStr });
    scores.sort((a, b) => b.score - a.score);
    const trimmed = scores.slice(0, 5);
    try {
      localStorage.setItem(STORAGE_SCORES_KEY, JSON.stringify(trimmed));
    } catch (_) {}
    state.bestScore = trimmed[0].score;
    renderLeaderboard();
    return score > prevBest;
  }

  function getEffectiveBestScore() {
    const local = loadScores();
    const localBest = local.length > 0 ? local[0].score : 0;
    const loggedIn = window.ArcadeAuth && window.ArcadeAuth.getUser();
    return loggedIn ? Math.max(state.cloudBest, state.score) : Math.max(localBest, state.score);
  }

  function renderLeaderboard() {
    const loggedIn = Boolean(window.ArcadeAuth && window.ArcadeAuth.getUser());
    state.bestScore = getEffectiveBestScore();
    bestEl.textContent = state.bestScore.toLocaleString();

    tabLbGlobal.classList.toggle('active', state.lbMode === 'global');
    tabLbPersonal.classList.toggle('active', state.lbMode === 'personal');
    btnClearScores.style.display = !loggedIn && state.lbMode === 'personal' ? '' : 'none';

    leaderboardList.innerHTML = '';

    if (state.lbMode === 'global') {
      lbTitleEl.textContent = '☁ 全服榜 TOP 10';
      const rows = state.cloudGlobal || [];
      if (rows.length === 0) {
        const li = document.createElement('li');
        li.className = 'empty-tip';
        li.textContent = '暂无全服上榜记录，登录即可抢占榜首';
        leaderboardList.appendChild(li);
        return;
      }
      rows.forEach((item, idx) => {
        const li = document.createElement('li');
        if (item.is_me) li.classList.add('lb-me-row');
        const left = document.createElement('div');
        left.className = 'lb-left';

        const badge = document.createElement('span');
        badge.className = `rank-badge ${idx < 3 ? `rank-${idx + 1}` : ''}`;
        badge.textContent = String(idx + 1);

        const info = document.createElement('div');
        const scoreSpan = document.createElement('span');
        scoreSpan.className = 'lb-score';
        scoreSpan.textContent = item.score.toLocaleString();
        const nameSpan = document.createElement('span');
        nameSpan.className = `lb-player-name${item.is_me ? ' lb-me-tag' : ''}`;
        nameSpan.textContent = item.is_me ? `${item.nickname} (我)` : item.nickname;
        info.appendChild(scoreSpan);
        info.appendChild(nameSpan);

        left.appendChild(badge);
        left.appendChild(info);

        const meta = document.createElement('span');
        meta.className = 'lb-meta';
        meta.textContent = `Lv.${item.metric_primary} · ${item.metric_secondary}行`;

        li.appendChild(left);
        li.appendChild(meta);
        leaderboardList.appendChild(li);
      });
      return;
    }

    lbTitleEl.textContent = loggedIn ? '☁ 我的云端记录' : '本地记录 TOP 5';
    const personalRows = loggedIn ? state.cloudPersonal : loadScores();
    if (!personalRows || personalRows.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty-tip';
      li.textContent = loggedIn ? '你还没有云端对局记录，快来一局吧' : '暂无本地对局记录';
      leaderboardList.appendChild(li);
      return;
    }

    personalRows.forEach((item, idx) => {
      const li = document.createElement('li');
      const left = document.createElement('div');
      left.className = 'lb-left';

      const badge = document.createElement('span');
      badge.className = `rank-badge ${idx < 3 ? `rank-${idx + 1}` : ''}`;
      badge.textContent = String(idx + 1);

      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'lb-score';
      scoreSpan.textContent = item.score.toLocaleString();

      left.appendChild(badge);
      left.appendChild(scoreSpan);

      const lvl = loggedIn ? item.metric_primary : item.level;
      const lns = loggedIn ? item.metric_secondary : item.lines;
      const meta = document.createElement('span');
      meta.className = 'lb-meta';
      meta.textContent = `Lv.${lvl} · ${lns}行`;

      li.appendChild(left);
      li.appendChild(meta);
      leaderboardList.appendChild(li);
    });
  }

  async function refreshCloudLeaderboard() {
    if (!window.ArcadeAuth) return;
    try {
      const data = await window.ArcadeAuth.fetchLeaderboard('tetris');
      state.cloudGlobal = data.global || [];
      state.cloudPersonal = data.personal || [];
      state.cloudBest = data.best_score || 0;
      renderLeaderboard();
      updateHUD();
    } catch (_) {
      renderLeaderboard();
    }
  }

  function syncToggleUI() {
    soundIcon.textContent = state.soundEnabled ? '🔊' : '🔇';
    btnSound.classList.toggle('active', state.soundEnabled);
    btnGhost.classList.toggle('active', state.ghostEnabled);
  }

  function syncPauseUI() {
    const isPaused = state.status === 'paused';
    pauseIcon.textContent = isPaused ? '▶' : '⏸';
    pauseText.textContent = isPaused ? '继续' : '暂停';
    btnPause.classList.toggle('active', isPaused);
  }

  function updateHUD() {
    const displayBest = Math.max(state.bestScore, state.score);
    scoreEl.textContent = state.score.toLocaleString();
    bestEl.textContent = displayBest.toLocaleString();
    levelEl.textContent = String(state.level);
    linesEl.textContent = String(state.lines);
    comboEl.textContent = String(state.maxCombo);

    mScoreEl.textContent = state.score.toLocaleString();
    mLevelEl.textContent = String(state.level);
    mLinesEl.textContent = String(state.lines);

    const progress = state.lines % 10;
    levelProgText.textContent = `${progress} / 10`;
    levelProgBar.style.width = `${(progress / 10) * 100}%`;
  }

  function showOverlay(mode) {
    overlayStart.classList.add('hidden');
    overlayPause.classList.add('hidden');
    overlayGameover.classList.add('hidden');

    if (mode === 'none') {
      overlay.classList.remove('visible');
      return;
    }

    overlay.classList.add('visible');
    if (mode === 'start') overlayStart.classList.remove('hidden');
    if (mode === 'pause') overlayPause.classList.remove('hidden');
    if (mode === 'gameover') overlayGameover.classList.remove('hidden');
  }

  function showBanner(mainText, subText = '') {
    if (state.bannerTimeout) clearTimeout(state.bannerTimeout);
    actionBanner.innerHTML = subText
      ? `${escapeHtml(mainText)}<span class="sub-banner">${escapeHtml(subText)}</span>`
      : escapeHtml(mainText);
    actionBanner.classList.add('show');
    state.bannerTimeout = setTimeout(() => {
      actionBanner.classList.remove('show');
    }, 1050);
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function triggerBoardShake(strong = false) {
    const cls = strong ? 'shake-strong' : 'shake';
    boardFrame.classList.remove('shake', 'shake-strong');
    void boardFrame.offsetWidth;
    boardFrame.classList.add(cls);
    setTimeout(() => boardFrame.classList.remove(cls), strong ? 240 : 90);
  }

  // ==================== 7-Bag 随机发牌与速度曲线 ====================
  function refillBag() {
    const bag = PIECE_TYPES.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    state.bag.push(...bag);
  }

  function ensureQueue() {
    while (state.queue.length < 6) {
      if (state.bag.length === 0) refillBag();
      state.queue.push(state.bag.shift());
    }
  }

  function getDropIntervalMs(level) {
    // Guideline 风格平滑加速曲线（Lv.1 ~ 800ms -> Lv.15+ ~ 65ms）
    const clamped = Math.min(Math.max(level, 1), 20);
    return Math.max(55, Math.round(800 * Math.pow(0.84, clamped - 1)));
  }

  // ==================== 方块碰撞、移动与 SRS 旋转 ====================
  function getCells(type, rot, x, y) {
    return SHAPES[type][rot].map(([cx, cy]) => [x + cx, y + cy]);
  }

  function collides(type, rot, x, y) {
    const cells = getCells(type, rot, x, y);
    for (const [cx, cy] of cells) {
      if (cx < 0 || cx >= COLS || cy >= TOTAL_ROWS) return true;
      if (cy >= 0 && state.board[cy][cx] !== null) return true;
    }
    return false;
  }

  function spawnPiece(explicitType = null) {
    ensureQueue();
    const type = explicitType || state.queue.shift();
    ensureQueue();

    const startX = 3;
    let startY = 1;
    if (collides(type, 0, startX, startY)) {
      startY = 0;
      if (collides(type, 0, startX, startY)) {
        state.current = { type, rot: 0, x: startX, y: startY };
        triggerGameOver();
        return;
      }
    }

    state.current = { type, rot: 0, x: startX, y: startY };
    state.dropAccum = 0;
    state.lockTimer = 0;
    state.lockResets = 0;
    state.lastActionWasRotate = false;
    state.onGround = collides(type, 0, startX, startY + 1);

    drawNextQueue();
    drawHoldPiece();
  }

  function resetLockIfNeeded() {
    if (!state.current) return;
    const grounded = collides(state.current.type, state.current.rot, state.current.x, state.current.y + 1);
    if (grounded && state.onGround && state.lockResets < MAX_LOCK_RESETS) {
      state.lockTimer = 0;
      state.lockResets++;
    }
    state.onGround = grounded;
  }

  function moveHorizontal(dir) {
    if (state.status !== 'playing' || !state.current || state.clearAnim) return false;
    const p = state.current;
    if (!collides(p.type, p.rot, p.x + dir, p.y)) {
      p.x += dir;
      state.lastActionWasRotate = false;
      resetLockIfNeeded();
      sound.move();
      return true;
    }
    return false;
  }

  function moveDown(isSoftDrop = false) {
    if (state.status !== 'playing' || !state.current || state.clearAnim) return false;
    const p = state.current;
    if (!collides(p.type, p.rot, p.x, p.y + 1)) {
      p.y += 1;
      state.lastActionWasRotate = false;
      state.onGround = collides(p.type, p.rot, p.x, p.y + 1);
      if (!state.onGround) {
        state.lockTimer = 0;
      }
      if (isSoftDrop) {
        state.score += 1;
        sound.softDrop();
        updateHUD();
      }
      return true;
    }
    state.onGround = true;
    return false;
  }

  function rotate(dir) {
    if (state.status !== 'playing' || !state.current || state.clearAnim) return false;
    const p = state.current;
    if (p.type === 'O') return false;

    const fromRot = p.rot;
    const toRot = (p.rot + (dir > 0 ? 1 : 3)) % 4;
    const key = `${fromRot}>${toRot}`;
    const kicks = p.type === 'I' ? I_KICKS[key] : JLSTZ_KICKS[key];

    for (const [kx, ky] of kicks) {
      if (!collides(p.type, toRot, p.x + kx, p.y + ky)) {
        p.x += kx;
        p.y += ky;
        p.rot = toRot;
        state.lastActionWasRotate = true;
        resetLockIfNeeded();
        sound.rotate();
        return true;
      }
    }
    return false;
  }

  function getGhostY() {
    const p = state.current;
    if (!p) return 0;
    let gy = p.y;
    while (!collides(p.type, p.rot, p.x, gy + 1)) {
      gy++;
    }
    return gy;
  }

  function hardDrop() {
    if (state.status !== 'playing' || !state.current || state.clearAnim) return;
    const p = state.current;
    const gy = getGhostY();
    const dist = gy - p.y;
    if (dist > 0) {
      p.y = gy;
      state.score += dist * 2;
      state.lastActionWasRotate = false;
      updateHUD();
    }
    sound.hardDrop();
    triggerBoardShake(false);
    lockCurrentPiece();
  }

  function holdPiece() {
    if (state.status !== 'playing' || !state.current || state.holdUsed || state.clearAnim) return;
    const currentType = state.current.type;
    state.holdUsed = true;
    sound.hold();

    if (state.hold === null) {
      state.hold = currentType;
      spawnPiece();
    } else {
      const swapType = state.hold;
      state.hold = currentType;
      spawnPiece(swapType);
    }
  }

  // 检测 T-Spin（3 角法则）
  function isTSpin() {
    const p = state.current;
    if (!p || p.type !== 'T' || !state.lastActionWasRotate) return false;
    const cx = p.x + 1;
    const cy = p.y + 1;
    const corners = [
      [cx - 1, cy - 1],
      [cx + 1, cy - 1],
      [cx - 1, cy + 1],
      [cx + 1, cy + 1],
    ];
    let filled = 0;
    for (const [x, y] of corners) {
      if (x < 0 || x >= COLS || y >= TOTAL_ROWS || (y >= 0 && state.board[y][x] !== null)) {
        filled++;
      }
    }
    return filled >= 3;
  }

  function lockCurrentPiece() {
    const p = state.current;
    if (!p) return;

    const tSpin = isTSpin();
    const cells = getCells(p.type, p.rot, p.x, p.y);
    let allAboveVisible = true;

    for (const [cx, cy] of cells) {
      if (cy >= BUFFER_ROWS) allAboveVisible = false;
      if (cy >= 0 && cy < TOTAL_ROWS && cx >= 0 && cx < COLS) {
        state.board[cy][cx] = p.type;
      }
    }

    state.current = null;
    state.holdUsed = false;

    if (allAboveVisible) {
      triggerGameOver();
      return;
    }

    // 检查满行
    const fullRows = [];
    for (let r = 0; r < TOTAL_ROWS; r++) {
      if (state.board[r].every((cell) => cell !== null)) {
        fullRows.push(r);
      }
    }

    if (fullRows.length > 0) {
      // 触发消行动画与粒子
      spawnRowParticles(fullRows);
      const scoreInfo = computeClearScore(fullRows.length, tSpin);
      sound.clear(fullRows.length, tSpin);
      if (fullRows.length >= 4 || tSpin) {
        triggerBoardShake(true);
      }
      state.clearAnim = {
        rows: fullRows,
        timer: 0,
        duration: CLEAR_ANIM_MS,
        scoreInfo,
      };
    } else {
      state.combo = -1;
      if (tSpin) {
        const pts = 400 * state.level;
        state.score += pts;
        showBanner('T-SPIN!', `+${pts}`);
        addFloatingText(`+${pts}`, COLS * CELL * 0.5, VISIBLE_ROWS * CELL * 0.4, '#c084fc');
        updateHUD();
      } else {
        sound.lock();
      }
      spawnPiece();
    }
  }

  function computeClearScore(count, tSpin) {
    let base = 0;
    let label = '';
    const isDifficult = tSpin || count === 4;

    if (tSpin) {
      base = [0, 800, 1200, 1600][count] || 1600;
      label = ['', 'T-SPIN SINGLE!', 'T-SPIN DOUBLE!', 'T-SPIN TRIPLE!'][count] || 'T-SPIN!';
    } else {
      base = [0, 100, 300, 500, 800][count] || 800;
      label = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS!'][count] || 'CLEAR!';
    }

    let points = base * state.level;
    let subParts = [];

    if (isDifficult && state.backToBack) {
      points = Math.round(points * 1.5);
      subParts.push('BACK-TO-BACK ×1.5');
    }
    state.backToBack = isDifficult;

    state.combo += 1;
    if (state.combo > 0) {
      const comboBonus = 50 * state.combo * state.level;
      points += comboBonus;
      subParts.push(`COMBO ×${state.combo}`);
      if (state.combo > state.maxCombo) {
        state.maxCombo = state.combo;
      }
    }

    return {
      points,
      label,
      sub: subParts.length > 0 ? `${subParts.join(' · ')}  +${points}` : `+${points}`,
      color: count === 4 ? '#38bdf8' : tSpin ? '#c084fc' : '#fbbf24',
    };
  }

  function finishLineClear() {
    const anim = state.clearAnim;
    if (!anim) return;
    const { rows, scoreInfo } = anim;

    // 过滤已消除行并在顶部补充空行
    const rowSet = new Set(rows);
    const remaining = state.board.filter((_, idx) => !rowSet.has(idx));
    while (remaining.length < TOTAL_ROWS) {
      remaining.unshift(Array(COLS).fill(null));
    }
    state.board = remaining;

    const prevLevel = state.level;
    state.lines += rows.length;
    state.score += scoreInfo.points;
    state.level = state.startLevel + Math.floor(state.lines / 10);

    // 消除中心高度用于浮动得分
    const avgRow = rows.reduce((a, b) => a + b, 0) / rows.length - BUFFER_ROWS;
    const popY = Math.max(60, Math.min(VISIBLE_ROWS * CELL - 40, avgRow * CELL));
    addFloatingText(`+${scoreInfo.points}`, COLS * CELL * 0.5, popY, scoreInfo.color);

    if (rows.length >= 2 || state.combo > 0 || scoreInfo.label.includes('T-SPIN')) {
      showBanner(scoreInfo.label, scoreInfo.sub);
    }

    if (state.level > prevLevel) {
      sound.levelUp();
      showBanner(`LEVEL ${state.level}`, '下落速度提升!');
    }

    state.clearAnim = null;
    updateHUD();
    spawnPiece();
  }

  // ==================== 粒子与浮字特效 ====================
  function spawnRowParticles(rows) {
    for (const r of rows) {
      const visibleY = (r - BUFFER_ROWS) * CELL + CELL * 0.5;
      for (let c = 0; c < COLS; c++) {
        const type = state.board[r][c];
        const col = COLORS[type] ? COLORS[type].main : '#38bdf8';
        for (let k = 0; k < 4; k++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 55 + Math.random() * 170;
          state.particles.push({
            x: c * CELL + CELL * 0.5 + (Math.random() - 0.5) * 12,
            y: visibleY + (Math.random() - 0.5) * 12,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 45,
            size: 3 + Math.random() * 4,
            color: col,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.3,
          });
        }
      }
    }
  }

  function addFloatingText(text, x, y, color = '#ffffff') {
    state.floatingTexts.push({
      text,
      x,
      y,
      color,
      life: 0,
      maxLife: 0.85,
    });
  }

  function updateEffects(dtSec) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life += dtSec;
      if (pt.life >= pt.maxLife) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dtSec;
      pt.y += pt.vy * dtSec;
      pt.vy += 420 * dtSec;
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life += dtSec;
      if (ft.life >= ft.maxLife) {
        state.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 42 * dtSec;
    }
  }

  // ==================== 游戏流程控制 ====================
  function startNewGame() {
    sound.unlock();
    state.board = createEmptyBoard();
    state.bag = [];
    state.queue = [];
    state.current = null;
    state.hold = null;
    state.holdUsed = false;

    state.score = 0;
    state.level = state.startLevel;
    state.lines = 0;
    state.combo = -1;
    state.maxCombo = 0;
    state.backToBack = false;
    state.lastActionWasRotate = false;

    state.dropAccum = 0;
    state.lockTimer = 0;
    state.lockResets = 0;
    state.onGround = false;
    state.clearAnim = null;
    state.particles = [];
    state.floatingTexts = [];

    resetInputState();
    state.status = 'playing';
    showOverlay('none');
    syncPauseUI();
    updateHUD();
    spawnPiece();
  }

  function togglePause() {
    if (state.status === 'playing') {
      state.status = 'paused';
      resetInputState();
      showOverlay('pause');
      syncPauseUI();
    } else if (state.status === 'paused') {
      sound.unlock();
      state.status = 'playing';
      showOverlay('none');
      syncPauseUI();
    }
  }

  function triggerGameOver() {
    state.status = 'gameover';
    resetInputState();
    sound.gameOver();
    const isLocalRecord = saveScoreEntry(state.score, state.lines, state.level);

    finalScoreEl.textContent = state.score.toLocaleString();
    finalLinesEl.textContent = String(state.lines);
    finalLevelEl.textContent = String(state.level);
    newRecordTip.textContent = '🏆 刷新最高纪录！';
    newRecordTip.classList.toggle('hidden', !isLocalRecord);

    const payload = {
      score: state.score,
      metric_primary: state.level,
      metric_secondary: state.lines,
      difficulty: `lv${state.startLevel}`,
    };

    if (window.ArcadeAuth && window.ArcadeAuth.getUser() && state.score > 0) {
      state.pendingUpload = null;
      cloudSyncHint.textContent = '☁ 正在同步战绩到 MySQL 云端...';
      window.ArcadeAuth.submitScore('tetris', payload)
        .then((res) => {
          state.cloudGlobal = res.global || state.cloudGlobal;
          state.cloudPersonal = res.personal || state.cloudPersonal;
          state.cloudBest = res.best_score || state.cloudBest;
          if (res.is_new_record) {
            newRecordTip.classList.remove('hidden');
            newRecordTip.textContent = '🏆 刷新个人云端最高纪录！';
          }
          cloudSyncHint.textContent = '✓ 战绩已自动同步至云端排行榜';
          renderLeaderboard();
          updateHUD();
        })
        .catch(() => {
          cloudSyncHint.textContent = '⚠ 云端同步暂不可用，已保存到本地';
        });
    } else if (state.score > 0) {
      state.pendingUpload = payload;
      cloudSyncHint.innerHTML = '当前为游客模式 · <button type="button" id="btn-sync-login">登录立即上传本局战绩</button>';
      const syncBtn = document.getElementById('btn-sync-login');
      if (syncBtn) {
        syncBtn.addEventListener('click', () => {
          if (window.ArcadeAuth) window.ArcadeAuth.openModal('login');
        });
      }
    } else {
      state.pendingUpload = null;
      cloudSyncHint.textContent = '';
    }

    updateHUD();
    syncPauseUI();
    showOverlay('gameover');
  }

  function resetInputState() {
    input.left = false;
    input.right = false;
    input.down = false;
    input.horizDir = 0;
    input.dasTimer = 0;
    input.arrTimer = 0;
    input.softDropTimer = 0;
  }

  // ==================== 渲染逻辑 ====================
  function drawTile(ctx, x, y, size, type, alpha = 1, isGhost = false) {
    const palette = COLORS[type];
    if (!palette) return;

    ctx.save();
    ctx.globalAlpha = alpha;

    const pad = 1.5;
    const rx = x + pad;
    const ry = y + pad;
    const rw = size - pad * 2;
    const rh = size - pad * 2;
    const r = Math.max(3, size * 0.16);

    if (isGhost) {
      ctx.strokeStyle = palette.main;
      ctx.lineWidth = 1.75;
      roundRect(ctx, rx + 1, ry + 1, rw - 2, rh - 2, r);
      ctx.stroke();

      ctx.fillStyle = palette.main;
      ctx.globalAlpha = 0.12;
      roundRect(ctx, rx + 1, ry + 1, rw - 2, rh - 2, r);
      ctx.fill();
      ctx.restore();
      return;
    }

    // 外发光
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 8;

    // 主体渐变
    const grad = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
    grad.addColorStop(0, palette.light);
    grad.addColorStop(0.28, palette.main);
    grad.addColorStop(1, palette.dark);

    ctx.fillStyle = grad;
    roundRect(ctx, rx, ry, rw, rh, r);
    ctx.fill();

    // 清除阴影以画内部高光斜角
    ctx.shadowBlur = 0;

    // 顶部玻璃高光
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    roundRect(ctx, rx + 2.5, ry + 2.5, rw - 5, rh * 0.34, Math.max(2, r - 1));
    ctx.fill();

    // 内框立体边
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    roundRect(ctx, rx + 0.5, ry + 0.5, rw - 1, rh - 1, r);
    ctx.stroke();

    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBoard() {
    const w = COLS * CELL;
    const h = VISIBLE_ROWS * CELL;

    // 清空背景
    gameCtx.fillStyle = '#060a13';
    gameCtx.fillRect(0, 0, w, h);

    // 细腻网格线
    gameCtx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    gameCtx.lineWidth = 1;
    gameCtx.beginPath();
    for (let c = 1; c < COLS; c++) {
      gameCtx.moveTo(c * CELL + 0.5, 0);
      gameCtx.lineTo(c * CELL + 0.5, h);
    }
    for (let r = 1; r < VISIBLE_ROWS; r++) {
      gameCtx.moveTo(0, r * CELL + 0.5);
      gameCtx.lineTo(w, r * CELL + 0.5);
    }
    gameCtx.stroke();

    // 顶部危险警戒线（微弱红晕提示）
    gameCtx.strokeStyle = 'rgba(251, 113, 133, 0.2)';
    gameCtx.beginPath();
    gameCtx.moveTo(0, 0.5);
    gameCtx.lineTo(w, 0.5);
    gameCtx.stroke();

    // 绘制已固定方块
    const clearingSet = state.clearAnim ? new Set(state.clearAnim.rows) : null;
    const flashRatio = state.clearAnim
      ? Math.sin((state.clearAnim.timer / state.clearAnim.duration) * Math.PI)
      : 0;

    for (let r = BUFFER_ROWS; r < TOTAL_ROWS; r++) {
      const vy = (r - BUFFER_ROWS) * CELL;
      for (let c = 0; c < COLS; c++) {
        const type = state.board[r][c];
        if (!type) continue;
        drawTile(gameCtx, c * CELL, vy, CELL, type, 1, false);
      }
      if (clearingSet && clearingSet.has(r)) {
        gameCtx.save();
        gameCtx.fillStyle = `rgba(255, 255, 255, ${0.25 + flashRatio * 0.7})`;
        gameCtx.fillRect(0, vy, w, CELL);
        gameCtx.restore();
      }
    }

    // 绘制幽灵落点与当前下落方块
    if (state.current && !state.clearAnim) {
      const p = state.current;

      if (state.ghostEnabled) {
        const gy = getGhostY();
        if (gy !== p.y) {
          const ghostCells = getCells(p.type, p.rot, p.x, gy);
          for (const [cx, cy] of ghostCells) {
            if (cy >= BUFFER_ROWS) {
              drawTile(gameCtx, cx * CELL, (cy - BUFFER_ROWS) * CELL, CELL, p.type, 1, true);
            }
          }
        }
      }

      // 触底锁定时轻微明暗脉冲提示
      let pieceAlpha = 1;
      if (state.onGround && state.lockTimer > 0) {
        const ratio = Math.min(1, state.lockTimer / LOCK_DELAY_MS);
        pieceAlpha = 0.72 + 0.28 * Math.cos(ratio * Math.PI * 3);
      }

      const activeCells = getCells(p.type, p.rot, p.x, p.y);
      for (const [cx, cy] of activeCells) {
        if (cy >= BUFFER_ROWS) {
          drawTile(gameCtx, cx * CELL, (cy - BUFFER_ROWS) * CELL, CELL, p.type, pieceAlpha, false);
        }
      }
    }

    // 粒子特效
    for (const pt of state.particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      gameCtx.save();
      gameCtx.globalAlpha = alpha;
      gameCtx.fillStyle = pt.color;
      gameCtx.shadowColor = pt.color;
      gameCtx.shadowBlur = 8;
      gameCtx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      gameCtx.restore();
    }

    // 浮动得分文字
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
      gameCtx.save();
      gameCtx.globalAlpha = alpha;
      gameCtx.font = '800 18px -apple-system, BlinkMacSystemFont, sans-serif';
      gameCtx.textAlign = 'center';
      gameCtx.fillStyle = ft.color;
      gameCtx.shadowColor = 'rgba(0,0,0,0.85)';
      gameCtx.shadowBlur = 6;
      gameCtx.fillText(ft.text, ft.x, ft.y);
      gameCtx.restore();
    }
  }

  function drawPreviewPiece(ctx, type, centerX, centerY, tileSize, alpha = 1) {
    const cells = SHAPES[type][0];
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const [cx, cy] of cells) {
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
    }
    const pieceW = (maxX - minX + 1) * tileSize;
    const pieceH = (maxY - minY + 1) * tileSize;
    const offsetX = centerX - pieceW / 2 - minX * tileSize;
    const offsetY = centerY - pieceH / 2 - minY * tileSize;

    for (const [cx, cy] of cells) {
      drawTile(ctx, offsetX + cx * tileSize, offsetY + cy * tileSize, tileSize, type, alpha, false);
    }
  }

  function drawHoldPiece() {
    holdCtx.clearRect(0, 0, 120, 84);
    mHoldCtx.clearRect(0, 0, 44, 28);
    if (!state.hold) return;
    const alpha = state.holdUsed ? 0.36 : 1;
    drawPreviewPiece(holdCtx, state.hold, 60, 42, 22, alpha);
    drawPreviewPiece(mHoldCtx, state.hold, 22, 14, 9, alpha);
  }

  function drawNextQueue() {
    nextCtx.clearRect(0, 0, 120, 310);
    mNextCtx.clearRect(0, 0, 44, 28);
    if (state.queue[0]) {
      drawPreviewPiece(mNextCtx, state.queue[0], 22, 14, 9, 1);
    }
    const previewCount = 4;
    for (let i = 0; i < previewCount; i++) {
      const type = state.queue[i];
      if (!type) continue;
      const centerY = 38 + i * 74;
      const size = i === 0 ? 22 : 19;
      drawPreviewPiece(nextCtx, type, 60, centerY, size, i === 0 ? 1 : 0.84);

      if (i < previewCount - 1) {
        nextCtx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
        nextCtx.beginPath();
        nextCtx.moveTo(14, centerY + 37);
        nextCtx.lineTo(106, centerY + 37);
        nextCtx.stroke();
      }
    }
  }

  // ==================== 主循环 ====================
  let lastTime = performance.now();

  function tick(now) {
    const dtMs = Math.min(now - lastTime, 50);
    lastTime = now;

    if (state.status === 'playing') {
      updateEffects(dtMs / 1000);

      if (state.clearAnim) {
        state.clearAnim.timer += dtMs;
        if (state.clearAnim.timer >= state.clearAnim.duration) {
          finishLineClear();
        }
      } else if (state.current) {
        // 处理水平按键连发（DAS / ARR）
        if (input.horizDir !== 0) {
          input.dasTimer += dtMs;
          if (input.dasTimer >= DAS_MS) {
            input.arrTimer += dtMs;
            while (input.arrTimer >= ARR_MS) {
              input.arrTimer -= ARR_MS;
              if (!moveHorizontal(input.horizDir)) break;
            }
          }
        }

        // 处理加速下落
        if (input.down) {
          input.softDropTimer += dtMs;
          while (input.softDropTimer >= SOFT_DROP_MS) {
            input.softDropTimer -= SOFT_DROP_MS;
            if (!moveDown(true)) break;
          }
        } else {
          // 自然重力下落
          const interval = getDropIntervalMs(state.level);
          state.dropAccum += dtMs;
          while (state.dropAccum >= interval) {
            state.dropAccum -= interval;
            if (!moveDown(false)) break;
          }
        }

        // 触底锁定延迟（允许微调滑行）
        if (state.current) {
          state.onGround = collides(state.current.type, state.current.rot, state.current.x, state.current.y + 1);
          if (state.onGround) {
            state.lockTimer += dtMs;
            if (state.lockTimer >= LOCK_DELAY_MS) {
              lockCurrentPiece();
            }
          } else {
            state.lockTimer = 0;
          }
        }
      }
    } else {
      updateEffects(dtMs / 1000);
    }

    drawBoard();
    requestAnimationFrame(tick);
  }

  // ==================== 键盘与按钮事件 ====================
  function onKeyDown(e) {
    if (window.ArcadeAuth && window.ArcadeAuth.isTypingInInput()) {
      return;
    }
    const code = e.code;

    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(code)) {
      e.preventDefault();
    }

    // 全局快捷键
    if (code === 'KeyM') {
      toggleSound();
      return;
    }
    if (code === 'KeyG') {
      toggleGhost();
      return;
    }

    if (state.status === 'ready') {
      if (code === 'Enter' || code === 'Space') {
        startNewGame();
      }
      return;
    }

    if (state.status === 'gameover') {
      if (code === 'Enter' || code === 'Space' || code === 'KeyR') {
        startNewGame();
      }
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      togglePause();
      return;
    }

    if (code === 'KeyR') {
      startNewGame();
      return;
    }

    if (state.status !== 'playing') return;

    sound.unlock();

    if (e.repeat) return;

    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = true;
        input.horizDir = -1;
        input.dasTimer = 0;
        input.arrTimer = 0;
        moveHorizontal(-1);
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = true;
        input.horizDir = 1;
        input.dasTimer = 0;
        input.arrTimer = 0;
        moveHorizontal(1);
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = true;
        input.softDropTimer = 0;
        moveDown(true);
        break;
      case 'ArrowUp':
      case 'KeyX':
      case 'KeyW':
        rotate(1);
        break;
      case 'KeyZ':
        rotate(-1);
        break;
      case 'Space':
        hardDrop();
        break;
      case 'KeyC':
      case 'ShiftLeft':
      case 'ShiftRight':
        holdPiece();
        break;
    }
  }

  function onKeyUp(e) {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = false;
        input.horizDir = input.right ? 1 : 0;
        input.dasTimer = 0;
        input.arrTimer = 0;
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = false;
        input.horizDir = input.left ? -1 : 0;
        input.dasTimer = 0;
        input.arrTimer = 0;
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = false;
        input.softDropTimer = 0;
        break;
    }
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    sound.enabled = state.soundEnabled;
    if (state.soundEnabled) sound.unlock();
    savePrefs();
    syncToggleUI();
  }

  function toggleGhost() {
    state.ghostEnabled = !state.ghostEnabled;
    savePrefs();
    syncToggleUI();
  }

  // 顶部与遮罩按钮（点击后移除焦点，避免游戏内按空格/回车误触按钮）
  btnSound.addEventListener('click', (e) => {
    e.currentTarget.blur();
    toggleSound();
  });
  btnGhost.addEventListener('click', (e) => {
    e.currentTarget.blur();
    toggleGhost();
  });
  btnPause.addEventListener('click', (e) => {
    e.currentTarget.blur();
    togglePause();
  });
  btnRestart.addEventListener('click', (e) => {
    e.currentTarget.blur();
    startNewGame();
  });
  btnStartGame.addEventListener('click', (e) => {
    e.currentTarget.blur();
    startNewGame();
  });
  btnResumeGame.addEventListener('click', (e) => {
    e.currentTarget.blur();
    togglePause();
  });
  btnPauseRestart.addEventListener('click', (e) => {
    e.currentTarget.blur();
    startNewGame();
  });
  btnPlayAgain.addEventListener('click', (e) => {
    e.currentTarget.blur();
    startNewGame();
  });

  btnClearScores.addEventListener('click', (e) => {
    e.currentTarget.blur();
    try {
      localStorage.removeItem(STORAGE_SCORES_KEY);
    } catch (_) {}
    renderLeaderboard();
    updateHUD();
  });

  tabLbGlobal.addEventListener('click', (e) => {
    e.currentTarget.blur();
    state.lbMode = 'global';
    renderLeaderboard();
  });

  tabLbPersonal.addEventListener('click', (e) => {
    e.currentTarget.blur();
    state.lbMode = 'personal';
    renderLeaderboard();
  });

  levelPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      levelPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      state.startLevel = Number(pill.dataset.level) || 1;
      state.level = state.startLevel;
      updateHUD();
    });
  });

  // 虚拟触控按键
  const touchButtons = document.querySelectorAll('.touch-btn');
  touchButtons.forEach((btn) => {
    const action = btn.dataset.action;

    const handlePress = (e) => {
      e.preventDefault();
      sound.unlock();
      if (state.status !== 'playing') return;

      if (action === 'left') {
        input.left = true;
        input.horizDir = -1;
        input.dasTimer = 0;
        input.arrTimer = 0;
        moveHorizontal(-1);
      } else if (action === 'right') {
        input.right = true;
        input.horizDir = 1;
        input.dasTimer = 0;
        input.arrTimer = 0;
        moveHorizontal(1);
      } else if (action === 'softDrop') {
        input.down = true;
        input.softDropTimer = 0;
        moveDown(true);
      } else if (action === 'rotateCW') {
        rotate(1);
      } else if (action === 'rotateCCW') {
        rotate(-1);
      } else if (action === 'hardDrop') {
        hardDrop();
      } else if (action === 'hold') {
        holdPiece();
      }
    };

    const handleRelease = (e) => {
      e.preventDefault();
      if (action === 'left') {
        input.left = false;
        input.horizDir = input.right ? 1 : 0;
      } else if (action === 'right') {
        input.right = false;
        input.horizDir = input.left ? -1 : 0;
      } else if (action === 'softDrop') {
        input.down = false;
      }
    };

    btn.addEventListener('pointerdown', handlePress);
    btn.addEventListener('pointerup', handleRelease);
    btn.addEventListener('pointercancel', handleRelease);
    btn.addEventListener('pointerleave', handleRelease);
  });

  // 画布手势支持（移动端滑动操作）
  let touchStartX = 0;
  let touchStartY = 0;
  let touchLastStepX = 0;
  let touchLastStepY = 0;
  let touchMoved = false;
  let touchStartTime = 0;

  gameCanvas.addEventListener(
    'touchstart',
    (e) => {
      if (state.status !== 'playing' || e.touches.length !== 1) return;
      sound.unlock();
      const t = e.touches[0];
      touchStartX = touchLastStepX = t.clientX;
      touchStartY = touchLastStepY = t.clientY;
      touchMoved = false;
      touchStartTime = performance.now();
    },
    { passive: true }
  );

  gameCanvas.addEventListener(
    'touchmove',
    (e) => {
      if (state.status !== 'playing' || e.touches.length !== 1) return;
      e.preventDefault();
      const t = e.touches[0];
      const step = 28;
      const dx = t.clientX - touchLastStepX;
      const dy = t.clientY - touchLastStepY;

      if (Math.abs(dx) >= step) {
        const dir = dx > 0 ? 1 : -1;
        moveHorizontal(dir);
        touchLastStepX += dir * step;
        touchMoved = true;
      }
      if (dy >= step) {
        moveDown(true);
        touchLastStepY += step;
        touchMoved = true;
      }
    },
    { passive: false }
  );

  gameCanvas.addEventListener(
    'touchend',
    (e) => {
      if (state.status !== 'playing') return;
      const elapsed = performance.now() - touchStartTime;
      const t = e.changedTouches[0];
      const totalDx = t.clientX - touchStartX;
      const totalDy = t.clientY - touchStartY;

      // 快速向下划动 -> 瞬间落底
      if (totalDy > 75 && Math.abs(totalDy) > Math.abs(totalDx) * 1.8 && elapsed < 240) {
        hardDrop();
        return;
      }

      // 轻点画布 -> 顺时针旋转
      if (!touchMoved && Math.hypot(totalDx, totalDy) < 14 && elapsed < 250) {
        rotate(1);
      }
    },
    { passive: true }
  );

  // 切后台自动暂停
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.status === 'playing') {
      togglePause();
    }
  });

  window.addEventListener('blur', () => {
    resetInputState();
  });

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);

  // ==================== 初始化 ====================
  loadPrefs();
  renderLeaderboard();
  updateHUD();
  ensureQueue();
  drawNextQueue();
  drawHoldPiece();
  showOverlay('start');
  requestAnimationFrame(tick);

  if (window.ArcadeAuth) {
    window.ArcadeAuth.init({
      slotSelector: '#auth-slot',
      onModalOpen: () => {
        if (state.status === 'playing') togglePause();
      },
      onAuthChange: async (user) => {
        if (user && state.pendingUpload) {
          const pending = state.pendingUpload;
          state.pendingUpload = null;
          try {
            const res = await window.ArcadeAuth.submitScore('tetris', pending);
            state.cloudGlobal = res.global || [];
            state.cloudPersonal = res.personal || [];
            state.cloudBest = res.best_score || 0;
            if (cloudSyncHint) cloudSyncHint.textContent = '✓ 本局战绩已补传至云端排行榜';
            window.ArcadeAuth.showToast('本局战绩已同步到云端！', 'success');
            renderLeaderboard();
            updateHUD();
            return;
          } catch (_) {}
        }
        await refreshCloudLeaderboard();
      },
    });
  }
})();
