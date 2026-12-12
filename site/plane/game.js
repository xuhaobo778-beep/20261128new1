(() => {
  'use strict';

  // ==================== 常量与难度配置 ====================
  const W = 460;
  const H = 690;
  const MAX_HP = 5;
  const MAX_BOMBS = 3;
  const MAX_POWER = 5;

  const STORAGE_SCORES_KEY = 'neon_plane_v1_scores';
  const STORAGE_PREFS_KEY = 'neon_plane_v1_prefs';

  const DIFFICULTIES = {
    normal: { label: '普通', hpMul: 1.0, bulletMul: 1.0, spawnMul: 1.0, scoreMul: 1.0 },
    hard: { label: '精英', hpMul: 1.3, bulletMul: 1.18, spawnMul: 0.84, scoreMul: 1.35 },
    hell: { label: '炼狱', hpMul: 1.65, bulletMul: 1.35, spawnMul: 0.7, scoreMul: 1.8 },
  };

  const BOSS_NAMES = [
    '深红母舰 · CRIMSON CARRIER',
    '量子堡垒 · QUANTUM CITADEL',
    '虚空裁决者 · VOID ARBITER',
  ];

  // ==================== 合成音效引擎 ====================
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.lastShootTime = 0;
      this.lastHitTime = 0;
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

    tone(freq, duration, type = 'sine', volume = 0.06, delay = 0, freqEnd = null) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.015);
    }

    shoot(power) {
      if (!this.enabled || !this.ctx) return;
      const now = performance.now();
      if (now - this.lastShootTime < 85) return;
      this.lastShootTime = now;
      const base = 720 + power * 45;
      this.tone(base, 0.045, 'triangle', 0.028, 0, base * 0.45);
    }

    hit() {
      if (!this.enabled || !this.ctx) return;
      const now = performance.now();
      if (now - this.lastHitTime < 55) return;
      this.lastHitTime = now;
      this.tone(240, 0.03, 'square', 0.022, 0, 140);
    }

    explode(big = false) {
      if (!this.enabled || !this.ctx) return;
      if (big) {
        this.tone(140, 0.35, 'sawtooth', 0.1, 0, 32);
        this.tone(95, 0.42, 'triangle', 0.11, 0.03, 26);
        this.tone(220, 0.22, 'square', 0.05, 0.06, 48);
      } else {
        this.tone(190, 0.13, 'sawtooth', 0.055, 0, 48);
        this.tone(110, 0.11, 'triangle', 0.055, 0.01, 42);
      }
    }

    powerUp() {
      [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
        this.tone(n, 0.09, 'sine', 0.065, idx * 0.045);
      });
    }

    shieldBlock() {
      this.tone(680, 0.14, 'sine', 0.08, 0, 260);
      this.tone(920, 0.1, 'triangle', 0.05, 0.02, 480);
    }

    playerHit() {
      this.tone(180, 0.24, 'sawtooth', 0.1, 0, 52);
      this.tone(115, 0.28, 'square', 0.07, 0.02, 38);
    }

    bomb() {
      this.tone(160, 0.55, 'sawtooth', 0.13, 0, 28);
      this.tone(85, 0.65, 'sine', 0.14, 0.02, 24);
      this.tone(420, 0.32, 'triangle', 0.07, 0, 60);
    }

    bossWarn() {
      for (let i = 0; i < 3; i++) {
        this.tone(540, 0.14, 'sawtooth', 0.065, i * 0.26, 360);
        this.tone(360, 0.1, 'square', 0.045, i * 0.26 + 0.12, 260);
      }
    }

    bossClear() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, idx) => {
        this.tone(n, 0.16, 'triangle', 0.08, idx * 0.07);
      });
    }

    gameOver() {
      [392, 349.23, 311.13, 261.63, 196].forEach((n, idx) => {
        this.tone(n, 0.19, 'sawtooth', 0.06, idx * 0.095, n * 0.9);
      });
    }
  }

  const sound = new SoundEngine();

  // ==================== DOM 引用 ====================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const eventBanner = document.getElementById('event-banner');
  const overlay = document.getElementById('overlay');
  const overlayStart = document.getElementById('overlay-start');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayGameover = document.getElementById('overlay-gameover');

  const scoreEl = document.getElementById('score-val');
  const bestEl = document.getElementById('best-val');
  const waveEl = document.getElementById('wave-val');
  const killsEl = document.getElementById('kills-val');
  const powerEl = document.getElementById('power-val');
  const hpTextEl = document.getElementById('hp-text');
  const hpHeartsEl = document.getElementById('hp-hearts');
  const bombTextEl = document.getElementById('bomb-text');
  const bombIconsEl = document.getElementById('bomb-icons');
  const comboTextEl = document.getElementById('combo-text');
  const comboBarEl = document.getElementById('combo-bar');

  const mScoreEl = document.getElementById('m-score-val');
  const mWaveEl = document.getElementById('m-wave-val');
  const mHpEl = document.getElementById('m-hp-val');
  const mPowerEl = document.getElementById('m-power-val');
  const mBombCountEl = document.getElementById('m-bomb-count');

  const finalScoreEl = document.getElementById('final-score');
  const finalWaveEl = document.getElementById('final-wave');
  const finalKillsEl = document.getElementById('final-kills');
  const newRecordTip = document.getElementById('new-record-tip');
  const cloudSyncHint = document.getElementById('cloud-sync-hint');
  const leaderboardList = document.getElementById('leaderboard-list');
  const lbTitleEl = document.getElementById('lb-title');
  const tabLbGlobal = document.getElementById('tab-lb-global');
  const tabLbPersonal = document.getElementById('tab-lb-personal');

  const btnSound = document.getElementById('btn-sound');
  const soundIcon = document.getElementById('sound-icon');
  const btnPause = document.getElementById('btn-pause');
  const pauseIcon = document.getElementById('pause-icon');
  const pauseText = document.getElementById('pause-text');
  const btnRestart = document.getElementById('btn-restart');
  const btnStartGame = document.getElementById('btn-start-game');
  const btnResumeGame = document.getElementById('btn-resume-game');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPlayAgain = document.getElementById('btn-play-again');
  const btnClearScores = document.getElementById('btn-clear-scores');
  const btnMobileBomb = document.getElementById('btn-mobile-bomb');
  const diffPills = document.querySelectorAll('#diff-pills .pill');

  // 高 DPI 适配
  function setupHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupHiDPI();

  // ==================== 星空背景 ====================
  const stars = [];
  for (let i = 0; i < 95; i++) {
    const layer = i < 45 ? 0 : i < 78 ? 1 : 2;
    stars.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: layer === 0 ? 0.9 : layer === 1 ? 1.4 : 2.1,
      speed: layer === 0 ? 32 : layer === 1 ? 75 : 145,
      alpha: layer === 0 ? 0.35 : layer === 1 ? 0.65 : 0.95,
      tint: Math.random() < 0.25 ? '#7dd3fc' : Math.random() < 0.15 ? '#e9d5ff' : '#ffffff',
    });
  }

  // ==================== 游戏状态 ====================
  const state = {
    status: 'ready', // 'ready' | 'playing' | 'paused' | 'gameover'
    difficulty: 'normal',
    score: 0,
    bestScore: 0,
    wave: 1,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    comboMaxTime: 3.2,

    waveTimer: 0,
    waveDuration: 19,
    spawnTimer: 0,
    bossActive: false,
    bossWarnTimer: 0,
    bossPending: false,
    starBoost: 1,

    shakeTime: 0,
    shakeMag: 0,
    flashAlpha: 0,
    bannerTimeout: null,
    soundEnabled: true,

    player: null,
    bullets: [],
    enemyBullets: [],
    enemies: [],
    boss: null,
    powerups: [],
    particles: [],
    rings: [],
    popups: [],

    lbMode: 'global',
    cloudGlobal: [],
    cloudPersonal: [],
    cloudBest: 0,
    pendingUpload: null,
  };

  // 输入控制
  const keys = {
    left: false,
    right: false,
    up: false,
    down: false,
  };

  const pointer = {
    active: false,
    x: W / 2,
    y: H - 105,
    isTouch: false,
  };

  // ==================== 持久化存储 ====================
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.soundEnabled === 'boolean') state.soundEnabled = parsed.soundEnabled;
      }
    } catch (_) {}
    sound.enabled = state.soundEnabled;
    syncSoundUI();
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify({ soundEnabled: state.soundEnabled }));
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

  function saveScoreEntry(score, wave, kills) {
    if (score <= 0) return false;
    const scores = loadScores();
    const prevBest = scores.length > 0 ? scores[0].score : 0;
    scores.push({ score, wave, kills, diff: state.difficulty });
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
      lbTitleEl.textContent = '☁ 全服王牌榜 TOP 10';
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
        const sc = document.createElement('span');
        sc.className = 'lb-score';
        sc.textContent = item.score.toLocaleString();
        const nameSpan = document.createElement('span');
        nameSpan.className = `lb-player-name${item.is_me ? ' lb-me-tag' : ''}`;
        nameSpan.textContent = item.is_me ? `${item.nickname} (我)` : item.nickname;
        info.appendChild(sc);
        info.appendChild(nameSpan);

        left.appendChild(badge);
        left.appendChild(info);

        const meta = document.createElement('span');
        meta.className = 'lb-meta';
        meta.textContent = `W${item.metric_primary} · ${item.metric_secondary}击毁`;

        li.appendChild(left);
        li.appendChild(meta);
        leaderboardList.appendChild(li);
      });
      return;
    }

    lbTitleEl.textContent = loggedIn ? '☁ 我的云端记录' : '本地王牌榜 TOP 5';
    const personalRows = loggedIn ? state.cloudPersonal : loadScores();
    if (!personalRows || personalRows.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty-tip';
      li.textContent = loggedIn ? '你还没有云端作战记录，快来一局吧' : '暂无本地作战记录';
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

      const sc = document.createElement('span');
      sc.className = 'lb-score';
      sc.textContent = item.score.toLocaleString();

      left.appendChild(badge);
      left.appendChild(sc);

      const wv = loggedIn ? item.metric_primary : item.wave;
      const kl = loggedIn ? item.metric_secondary : item.kills;
      const meta = document.createElement('span');
      meta.className = 'lb-meta';
      meta.textContent = `W${wv} · ${kl}击毁`;

      li.appendChild(left);
      li.appendChild(meta);
      leaderboardList.appendChild(li);
    });
  }

  async function refreshCloudLeaderboard() {
    if (!window.ArcadeAuth) return;
    try {
      const data = await window.ArcadeAuth.fetchLeaderboard('plane');
      state.cloudGlobal = data.global || [];
      state.cloudPersonal = data.personal || [];
      state.cloudBest = data.best_score || 0;
      renderLeaderboard();
      updateHUD();
    } catch (_) {
      renderLeaderboard();
    }
  }

  // ==================== UI 同步 ====================
  function syncSoundUI() {
    soundIcon.textContent = state.soundEnabled ? '🔊' : '🔇';
    btnSound.classList.toggle('active', state.soundEnabled);
  }

  function syncPauseUI() {
    const paused = state.status === 'paused';
    pauseIcon.textContent = paused ? '▶' : '⏸';
    pauseText.textContent = paused ? '继续' : '暂停';
    btnPause.classList.toggle('active', paused);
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

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function showBanner(main, sub = '', danger = false, duration = 1600) {
    if (state.bannerTimeout) clearTimeout(state.bannerTimeout);
    eventBanner.innerHTML = sub
      ? `${escapeHtml(main)}<span class="sub-text">${escapeHtml(sub)}</span>`
      : escapeHtml(main);
    eventBanner.classList.toggle('danger', danger);
    eventBanner.classList.add('show');
    state.bannerTimeout = setTimeout(() => {
      eventBanner.classList.remove('show');
    }, duration);
  }

  function getComboMultiplier() {
    return Math.min(5, 1 + Math.floor(state.combo / 4) * 0.5);
  }

  function updateHUD() {
    const p = state.player || { hp: 3, bombs: 2, power: 1 };
    const displayBest = Math.max(state.bestScore, state.score);
    scoreEl.textContent = state.score.toLocaleString();
    bestEl.textContent = displayBest.toLocaleString();
    waveEl.textContent = String(state.wave);
    killsEl.textContent = String(state.kills);
    powerEl.textContent = p.power >= MAX_POWER ? 'MAX' : `Lv.${p.power}`;

    hpTextEl.textContent = `${p.hp} / ${MAX_HP}`;
    hpHeartsEl.innerHTML = '';
    for (let i = 0; i < MAX_HP; i++) {
      const span = document.createElement('span');
      span.className = `heart-pip${i < p.hp ? '' : ' empty'}`;
      span.textContent = '❤';
      hpHeartsEl.appendChild(span);
    }

    bombTextEl.textContent = `${p.bombs} / ${MAX_BOMBS}`;
    bombIconsEl.innerHTML = '';
    for (let i = 0; i < MAX_BOMBS; i++) {
      const span = document.createElement('span');
      span.className = `bomb-pip${i < p.bombs ? '' : ' empty'}`;
      span.textContent = '💥';
      bombIconsEl.appendChild(span);
    }

    const mult = getComboMultiplier();
    comboTextEl.textContent = `×${mult.toFixed(1)}`;
    comboBarEl.style.width = `${Math.max(0, (state.comboTimer / state.comboMaxTime) * 100)}%`;

    mScoreEl.textContent = state.score.toLocaleString();
    mWaveEl.textContent = `W${state.wave}`;
    mHpEl.textContent = '❤'.repeat(Math.max(0, p.hp)) || '0';
    mPowerEl.textContent = p.power >= MAX_POWER ? 'MAX' : `Lv.${p.power}`;
    mBombCountEl.textContent = String(p.bombs);
  }

  // ==================== 特效辅助 ====================
  function addShake(mag, time = 0.2) {
    state.shakeMag = Math.max(state.shakeMag, mag);
    state.shakeTime = Math.max(state.shakeTime, time);
  }

  function spawnExplosion(x, y, color, count = 16, speedScale = 1, ringRadius = 32) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (55 + Math.random() * 190) * speedScale;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2 + Math.random() * 3.8,
        color: Math.random() < 0.35 ? '#ffffff' : color,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.35,
      });
    }
    if (ringRadius > 0) {
      state.rings.push({
        x,
        y,
        r: 6,
        maxR: ringRadius,
        color,
        life: 0,
        maxLife: 0.32,
        width: 3,
      });
    }
  }

  function addPopup(text, x, y, color = '#fde047', size = 14) {
    state.popups.push({
      text,
      x,
      y,
      color,
      size,
      life: 0,
      maxLife: 0.78,
    });
  }

  // ==================== 核心实体的生成与战斗 ====================
  function createPlayer() {
    return {
      x: W / 2,
      y: H - 100,
      vx: 0,
      vy: 0,
      bank: 0,
      r: 10, // 精准核心判定半径
      hp: 3,
      bombs: 2,
      power: 1,
      shield: false,
      invuln: 1.5,
      fireCd: 0,
      missileCd: 0,
      thrusterPhase: 0,
    };
  }

  function firePlayerWeapons(p) {
    const lvl = p.power;
    const baseDmg = lvl >= 5 ? 16 : 13;
    sound.shoot(lvl);

    const addBullet = (x, y, vx, vy, dmg, color = '#38bdf8', r = 4) => {
      state.bullets.push({ x, y, vx, vy, dmg, color, r, homing: false });
    };

    if (lvl === 1) {
      addBullet(p.x - 10, p.y - 16, 0, -680, baseDmg);
      addBullet(p.x + 10, p.y - 16, 0, -680, baseDmg);
    } else if (lvl === 2) {
      addBullet(p.x, p.y - 22, 0, -720, baseDmg + 2, '#7dd3fc', 4.5);
      addBullet(p.x - 14, p.y - 12, -80, -690, baseDmg);
      addBullet(p.x + 14, p.y - 12, 80, -690, baseDmg);
    } else if (lvl === 3) {
      addBullet(p.x - 9, p.y - 20, 0, -750, baseDmg + 2, '#7dd3fc', 4.5);
      addBullet(p.x + 9, p.y - 20, 0, -750, baseDmg + 2, '#7dd3fc', 4.5);
      addBullet(p.x - 18, p.y - 8, -135, -670, baseDmg, '#38bdf8', 4);
      addBullet(p.x + 18, p.y - 8, 135, -670, baseDmg, '#38bdf8', 4);
    } else if (lvl === 4) {
      addBullet(p.x, p.y - 24, 0, -780, baseDmg + 4, '#a5f3fc', 5);
      addBullet(p.x - 12, p.y - 16, -65, -740, baseDmg + 1, '#38bdf8', 4.2);
      addBullet(p.x + 12, p.y - 16, 65, -740, baseDmg + 1, '#38bdf8', 4.2);
      addBullet(p.x - 22, p.y - 6, -165, -660, baseDmg, '#c084fc', 4);
      addBullet(p.x + 22, p.y - 6, 165, -660, baseDmg, '#c084fc', 4);
    } else {
      // Lv.5 超载模式
      addBullet(p.x - 8, p.y - 24, 0, -820, baseDmg + 5, '#fde047', 5);
      addBullet(p.x + 8, p.y - 24, 0, -820, baseDmg + 5, '#fde047', 5);
      addBullet(p.x - 18, p.y - 14, -90, -760, baseDmg + 2, '#38bdf8', 4.4);
      addBullet(p.x + 18, p.y - 14, 90, -760, baseDmg + 2, '#38bdf8', 4.4);
      addBullet(p.x - 26, p.y - 4, -190, -680, baseDmg + 1, '#c084fc', 4);
      addBullet(p.x + 26, p.y - 4, 190, -680, baseDmg + 1, '#c084fc', 4);
    }
  }

  function fireHomingMissiles(p) {
    const count = p.power >= 5 ? 2 : 1;
    const offsets = count === 2 ? [-22, 22] : [0];
    for (const ox of offsets) {
      state.bullets.push({
        x: p.x + ox,
        y: p.y - 4,
        vx: ox * 5,
        vy: -260,
        dmg: 28,
        color: '#f472b6',
        r: 5,
        homing: true,
        speed: 520,
      });
    }
  }

  function triggerNovaBomb() {
    if (state.status !== 'playing' || !state.player) return;
    const p = state.player;
    if (p.bombs <= 0) return;

    p.bombs -= 1;
    p.invuln = Math.max(p.invuln, 1.4);
    sound.bomb();
    addShake(11, 0.45);
    state.flashAlpha = 0.72;

    state.rings.push({
      x: p.x,
      y: p.y,
      r: 18,
      maxR: 620,
      color: '#38bdf8',
      life: 0,
      maxLife: 0.55,
      width: 10,
    });
    state.rings.push({
      x: p.x,
      y: p.y,
      r: 10,
      maxR: 480,
      color: '#fde047',
      life: 0,
      maxLife: 0.46,
      width: 6,
    });

    // 清除全部敌弹并折算分数
    let clearedBullets = state.enemyBullets.length;
    for (const eb of state.enemyBullets) {
      spawnExplosion(eb.x, eb.y, '#7dd3fc', 3, 0.5, 0);
    }
    state.enemyBullets = [];
    if (clearedBullets > 0) {
      const pts = clearedBullets * 25;
      state.score += pts;
      addPopup(`清弹 +${pts}`, p.x, p.y - 45, '#7dd3fc', 15);
    }

    // 重创所有在场敌机与 Boss
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      damageEnemy(state.enemies[i], 180, i);
    }
    if (state.boss) {
      damageBoss(220);
    }

    showBanner('NOVA BOMB!', '全屏清弹打击', false, 1100);
    updateHUD();
  }

  function spawnEnemyWavePattern() {
    const diff = DIFFICULTIES[state.difficulty];
    const wScale = 1 + (state.wave - 1) * 0.22;
    const hpMul = diff.hpMul * wScale;
    const roll = Math.random();

    if (roll < 0.34) {
      // V 型侦察编队（3~5架）
      const count = 3 + (Math.random() < 0.45 ? 2 : 0);
      const centerX = 80 + Math.random() * (W - 160);
      for (let i = 0; i < count; i++) {
        const offset = i - Math.floor(count / 2);
        state.enemies.push({
          kind: 'scout',
          x: Math.max(30, Math.min(W - 30, centerX + offset * 42)),
          y: -26 - Math.abs(offset) * 32,
          vx: 0,
          vy: 150 + state.wave * 10,
          r: 15,
          hp: Math.round(24 * hpMul),
          maxHp: Math.round(24 * hpMul),
          score: 120,
          shootCd: 1.1 + Math.random() * 1.1,
          phase: Math.random() * Math.PI * 2,
          hitFlash: 0,
        });
      }
    } else if (roll < 0.62) {
      // 红色拦截机（左右双机发射瞄准弹）
      const count = state.wave >= 2 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const sx = count === 2 ? (i === 0 ? 110 + Math.random() * 80 : W - 110 - Math.random() * 80) : 60 + Math.random() * (W - 120);
        state.enemies.push({
          kind: 'striker',
          x: sx,
          y: -32 - i * 24,
          vx: (Math.random() < 0.5 ? -1 : 1) * (45 + Math.random() * 35),
          vy: 105 + state.wave * 6,
          r: 18,
          hp: Math.round(52 * hpMul),
          maxHp: Math.round(52 * hpMul),
          score: 260,
          shootCd: 0.8 + Math.random() * 0.6,
          phase: Math.random() * Math.PI * 2,
          hitFlash: 0,
        });
      }
    } else if (roll < 0.82) {
      // 重装巡洋轰炸机（带血条 + 必掉强化胶囊）
      const sx = 75 + Math.random() * (W - 150);
      state.enemies.push({
        kind: 'heavy',
        x: sx,
        y: -44,
        vx: (Math.random() < 0.5 ? -1 : 1) * 28,
        vy: 64 + state.wave * 4,
        r: 26,
        hp: Math.round(145 * hpMul),
        maxHp: Math.round(145 * hpMul),
        score: 650,
        shootCd: 1.0,
        phase: 0,
        hitFlash: 0,
        guaranteedDrop: true,
      });
    } else {
      // 高速自爆无人机
      const count = 2 + (state.wave >= 3 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        state.enemies.push({
          kind: 'drone',
          x: 40 + Math.random() * (W - 80),
          y: -24 - i * 48,
          vx: 0,
          vy: 235 + state.wave * 14,
          r: 14,
          hp: Math.round(30 * hpMul),
          maxHp: Math.round(30 * hpMul),
          score: 200,
          shootCd: 99,
          phase: Math.random() * Math.PI * 2,
          hitFlash: 0,
        });
      }
    }
  }

  function spawnBoss() {
    const diff = DIFFICULTIES[state.difficulty];
    const baseHp = 950 + (state.wave - 1) * 520;
    const hp = Math.round(baseHp * diff.hpMul);
    const name =
      state.wave <= BOSS_NAMES.length
        ? BOSS_NAMES[state.wave - 1]
        : `终焉旗舰 · OMEGA MK-${state.wave}`;

    state.boss = {
      name,
      x: W / 2,
      y: -90,
      targetY: 118,
      vx: 86 + state.wave * 10,
      r: 48,
      hp,
      maxHp: hp,
      score: 3000 + state.wave * 1200,
      entering: true,
      pattern: 0,
      patternTimer: 0,
      fireTimer: 0.6,
      spiralAngle: 0,
      hitFlash: 0,
    };
    state.bossActive = true;
    state.bossPending = false;
  }

  function spawnEnemyBullet(x, y, vx, vy, color = '#fb7185', r = 4.8) {
    const diff = DIFFICULTIES[state.difficulty];
    state.enemyBullets.push({
      x,
      y,
      vx: vx * diff.bulletMul,
      vy: vy * diff.bulletMul,
      color,
      r,
    });
  }

  function spawnPowerup(x, y, forceType = null) {
    let type = forceType;
    if (!type) {
      const p = state.player;
      const roll = Math.random();
      if (p && p.power < MAX_POWER && roll < 0.48) type = 'P';
      else if (p && !p.shield && roll < 0.72) type = 'S';
      else if (p && p.hp < MAX_HP && roll < 0.88) type = 'H';
      else type = 'B';
    }
    state.powerups.push({
      x: Math.max(26, Math.min(W - 26, x)),
      y,
      vy: 96,
      type,
      r: 14,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function applyPowerup(cap) {
    const p = state.player;
    if (!p) return;
    sound.powerUp();

    if (cap.type === 'P') {
      if (p.power < MAX_POWER) {
        p.power += 1;
        addPopup(p.power === MAX_POWER ? '火力 MAX!' : `火力 Lv.${p.power}`, p.x, p.y - 32, '#38bdf8', 15);
      } else {
        state.score += 800;
        addPopup('超载 +800', p.x, p.y - 32, '#fde047', 15);
      }
    } else if (cap.type === 'S') {
      if (!p.shield) {
        p.shield = true;
        addPopup('护盾展开!', p.x, p.y - 32, '#c084fc', 15);
      } else {
        state.score += 600;
        addPopup('护盾充能 +600', p.x, p.y - 32, '#c084fc', 14);
      }
    } else if (cap.type === 'B') {
      if (p.bombs < MAX_BOMBS) {
        p.bombs += 1;
        addPopup('核爆弹 +1', p.x, p.y - 32, '#fbbf24', 15);
      } else {
        state.score += 700;
        addPopup('弹药满 +700', p.x, p.y - 32, '#fbbf24', 14);
      }
    } else if (cap.type === 'H') {
      if (p.hp < MAX_HP) {
        p.hp += 1;
        addPopup('装甲 +1', p.x, p.y - 32, '#34d399', 15);
      } else {
        state.score += 1000;
        addPopup('满血 +1000', p.x, p.y - 32, '#34d399', 15);
      }
    }
    updateHUD();
  }

  function damageEnemy(enemy, dmg, indexInArray) {
    enemy.hp -= dmg;
    enemy.hitFlash = 0.08;
    if (enemy.hp > 0) {
      sound.hit();
      return false;
    }

    // 击毁敌机
    state.enemies.splice(indexInArray, 1);
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = state.comboMaxTime;

    const diff = DIFFICULTIES[state.difficulty];
    const gained = Math.round(enemy.score * getComboMultiplier() * diff.scoreMul);
    state.score += gained;

    const isBig = enemy.kind === 'heavy';
    const col =
      enemy.kind === 'heavy'
        ? '#fb923c'
        : enemy.kind === 'striker'
        ? '#fb7185'
        : enemy.kind === 'drone'
        ? '#facc15'
        : '#38bdf8';

    sound.explode(isBig);
    spawnExplosion(enemy.x, enemy.y, col, isBig ? 28 : 14, isBig ? 1.3 : 1, isBig ? 48 : 26);
    if (isBig) addShake(5, 0.16);
    addPopup(`+${gained}`, enemy.x, enemy.y - 10, col, isBig ? 16 : 13);

    if (enemy.guaranteedDrop || Math.random() < 0.16) {
      spawnPowerup(enemy.x, enemy.y);
    }
    updateHUD();
    return true;
  }

  function damageBoss(dmg) {
    const b = state.boss;
    if (!b || b.entering) return;
    b.hp -= dmg;
    b.hitFlash = 0.07;

    if (b.hp > 0) {
      sound.hit();
      return;
    }

    // BOSS 击败！
    const bx = b.x;
    const by = b.y;
    const diff = DIFFICULTIES[state.difficulty];
    const gained = Math.round(b.score * getComboMultiplier() * diff.scoreMul);
    state.score += gained;
    state.kills += 1;
    state.combo += 5;
    state.comboTimer = state.comboMaxTime;

    sound.explode(true);
    sound.bossClear();
    addShake(14, 0.55);
    state.flashAlpha = 0.6;

    // 连锁爆炸
    for (let i = 0; i < 4; i++) {
      const ox = (Math.random() - 0.5) * 76;
      const oy = (Math.random() - 0.5) * 44;
      spawnExplosion(bx + ox, by + oy, i % 2 === 0 ? '#fb7185' : '#fde047', 24, 1.5, 68);
    }

    // 清除 Boss 残弹
    for (const eb of state.enemyBullets) {
      spawnExplosion(eb.x, eb.y, '#fde047', 3, 0.5, 0);
    }
    state.enemyBullets = [];

    // 掉落双补给
    spawnPowerup(bx - 30, by, 'P');
    spawnPowerup(bx + 30, by, state.player && state.player.hp < MAX_HP ? 'H' : 'S');

    addPopup(`BOSS 击破 +${gained}`, bx, by, '#fde047', 18);

    state.boss = null;
    state.bossActive = false;
    state.wave += 1;
    state.waveTimer = 0;
    state.spawnTimer = 1.6;
    state.starBoost = 2.6;

    showBanner(`WAVE ${state.wave}`, '母舰击破 · 进入下一星域!', false, 1900);
    updateHUD();
  }

  function damagePlayer() {
    const p = state.player;
    if (!p || p.invuln > 0) return;

    if (p.shield) {
      p.shield = false;
      p.invuln = 1.1;
      sound.shieldBlock();
      addShake(6, 0.18);
      spawnExplosion(p.x, p.y, '#c084fc', 20, 1.1, 46);
      addPopup('护盾抵挡!', p.x, p.y - 34, '#c084fc', 15);
      updateHUD();
      return;
    }

    p.hp -= 1;
    p.power = Math.max(1, p.power - 1);
    p.invuln = 1.75;
    state.combo = 0;
    state.comboTimer = 0;

    sound.playerHit();
    addShake(10, 0.3);
    state.flashAlpha = 0.32;
    spawnExplosion(p.x, p.y, '#fb7185', 22, 1.2, 42);
    updateHUD();

    if (p.hp <= 0) {
      spawnExplosion(p.x, p.y, '#f43f5e', 42, 1.6, 80);
      triggerGameOver();
    }
  }

  // ==================== 流程控制 ====================
  function startNewGame() {
    sound.unlock();
    state.score = 0;
    state.wave = 1;
    state.kills = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.waveTimer = 0;
    state.spawnTimer = 0.7;
    state.bossActive = false;
    state.bossPending = false;
    state.bossWarnTimer = 0;
    state.starBoost = 1;
    state.shakeTime = 0;
    state.shakeMag = 0;
    state.flashAlpha = 0;

    state.player = createPlayer();
    state.bullets = [];
    state.enemyBullets = [];
    state.enemies = [];
    state.boss = null;
    state.powerups = [];
    state.particles = [];
    state.rings = [];
    state.popups = [];

    pointer.active = false;
    pointer.x = W / 2;
    pointer.y = H - 100;
    resetKeys();

    state.status = 'playing';
    showOverlay('none');
    syncPauseUI();
    updateHUD();
    showBanner('WAVE 1', '星际巡航开始 · 自动火力已开启', false, 1400);
  }

  function togglePause() {
    if (state.status === 'playing') {
      state.status = 'paused';
      resetKeys();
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
    resetKeys();
    sound.gameOver();
    const isLocalRecord = saveScoreEntry(state.score, state.wave, state.kills);

    finalScoreEl.textContent = state.score.toLocaleString();
    finalWaveEl.textContent = String(state.wave);
    finalKillsEl.textContent = String(state.kills);
    newRecordTip.textContent = '🏆 刷新最高纪录！';
    newRecordTip.classList.toggle('hidden', !isLocalRecord);

    const payload = {
      score: state.score,
      metric_primary: state.wave,
      metric_secondary: state.kills,
      difficulty: state.difficulty,
    };

    if (window.ArcadeAuth && window.ArcadeAuth.getUser() && state.score > 0) {
      state.pendingUpload = null;
      cloudSyncHint.textContent = '☁ 正在同步战绩到 MySQL 云端...';
      window.ArcadeAuth.submitScore('plane', payload)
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

  function resetKeys() {
    keys.left = keys.right = keys.up = keys.down = false;
  }

  // ==================== 更新循环 ====================
  function update(dt) {
    // 星空始终流动
    if (state.starBoost > 1) {
      state.starBoost = Math.max(1, state.starBoost - dt * 1.4);
    }
    for (const s of stars) {
      s.y += s.speed * state.starBoost * dt;
      if (s.y > H + 4) {
        s.y = -4;
        s.x = Math.random() * W;
      }
    }

    // 特效更新（暂停外均平滑消散）
    if (state.status !== 'paused') {
      updateParticlesAndPopups(dt);
    }
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime === 0) state.shakeMag = 0;
    }
    if (state.flashAlpha > 0) {
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.8);
    }

    if (state.status !== 'playing' || !state.player) return;

    const p = state.player;
    p.thrusterPhase += dt * 24;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    // 连击条衰减
    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) {
        state.combo = 0;
      }
      comboBarEl.style.width = `${(state.comboTimer / state.comboMaxTime) * 100}%`;
      comboTextEl.textContent = `×${getComboMultiplier().toFixed(1)}`;
    }

    // 战机移动：键盘优先，否则平滑跟随鼠标/触点
    let kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    const prevX = p.x;

    if (kx !== 0 || ky !== 0) {
      pointer.active = false;
      const len = Math.hypot(kx, ky) || 1;
      const spd = 370;
      p.x += (kx / len) * spd * dt;
      p.y += (ky / len) * spd * dt;
    } else if (pointer.active) {
      const follow = pointer.isTouch ? 24 : 18;
      const t = 1 - Math.exp(-follow * dt);
      p.x += (pointer.x - p.x) * t;
      p.y += (pointer.y - p.y) * t;
    }

    p.x = Math.max(22, Math.min(W - 22, p.x));
    p.y = Math.max(36, Math.min(H - 28, p.y));

    const dxMove = (p.x - prevX) / Math.max(dt, 0.001);
    const targetBank = Math.max(-1, Math.min(1, dxMove / 260));
    p.bank += (targetBank - p.bank) * Math.min(1, dt * 14);

    // 自动主炮 + 追踪导弹
    const fireIntervals = [0, 0.145, 0.135, 0.125, 0.115, 0.105];
    p.fireCd -= dt;
    if (p.fireCd <= 0) {
      p.fireCd = fireIntervals[p.power] || 0.12;
      firePlayerWeapons(p);
    }

    if (p.power >= 4) {
      p.missileCd -= dt;
      if (p.missileCd <= 0) {
        p.missileCd = p.power >= 5 ? 0.58 : 0.78;
        fireHomingMissiles(p);
      }
    }

    // 波次导演与 Boss 触发
    if (!state.bossActive && !state.bossPending) {
      state.waveTimer += dt;
      state.spawnTimer -= dt;
      const diff = DIFFICULTIES[state.difficulty];
      if (state.spawnTimer <= 0) {
        spawnEnemyWavePattern();
        const baseInterval = Math.max(0.72, 1.55 - state.wave * 0.11);
        state.spawnTimer = baseInterval * diff.spawnMul;
      }

      if (state.waveTimer >= state.waveDuration) {
        state.bossPending = true;
        state.bossWarnTimer = 2.1;
        state.starBoost = 2.0;
        sound.bossWarn();
        showBanner('⚠ WARNING · BOSS 接近', '高能反应侦测，准备迎战巨型母舰!', true, 2100);
      }
    } else if (state.bossPending) {
      state.bossWarnTimer -= dt;
      if (state.bossWarnTimer <= 0) {
        spawnBoss();
      }
    }

    // 更新玩家子弹
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];

      if (b.homing) {
        // 追踪最近目标
        let target = null;
        let bestDist = Infinity;
        if (state.boss && !state.boss.entering) {
          target = state.boss;
          bestDist = Math.hypot(state.boss.x - b.x, state.boss.y - b.y);
        }
        for (const e of state.enemies) {
          const d = Math.hypot(e.x - b.x, e.y - b.y);
          if (d < bestDist) {
            bestDist = d;
            target = e;
          }
        }
        if (target) {
          const desiredAngle = Math.atan2(target.y - b.y, target.x - b.x);
          const curAngle = Math.atan2(b.vy, b.vx);
          let diffAng = desiredAngle - curAngle;
          while (diffAng > Math.PI) diffAng -= Math.PI * 2;
          while (diffAng < -Math.PI) diffAng += Math.PI * 2;
          const newAngle = curAngle + Math.max(-7 * dt, Math.min(7 * dt, diffAng));
          b.vx = Math.cos(newAngle) * b.speed;
          b.vy = Math.sin(newAngle) * b.speed;
        }
        // 导弹尾焰粒子
        if (Math.random() < 0.5) {
          state.particles.push({
            x: b.x,
            y: b.y + 4,
            vx: (Math.random() - 0.5) * 20,
            vy: 40,
            size: 2.2,
            color: '#f472b6',
            life: 0,
            maxLife: 0.16,
          });
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y < -30 || b.y > H + 30 || b.x < -30 || b.x > W + 30) {
        state.bullets.splice(i, 1);
        continue;
      }

      // 命中普通敌机
      let hit = false;
      for (let j = state.enemies.length - 1; j >= 0; j--) {
        const e = state.enemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) <= e.r + b.r) {
          spawnExplosion(b.x, b.y, b.color, 4, 0.45, 0);
          damageEnemy(e, b.dmg, j);
          hit = true;
          break;
        }
      }
      if (hit) {
        state.bullets.splice(i, 1);
        continue;
      }

      // 命中 Boss
      if (state.boss && Math.hypot(b.x - state.boss.x, b.y - state.boss.y) <= state.boss.r + b.r) {
        spawnExplosion(b.x, b.y, b.color, 4, 0.45, 0);
        damageBoss(b.dmg);
        state.bullets.splice(i, 1);
      }
    }

    // 更新常规敌机
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.phase += dt * 3;

      if (e.kind === 'scout') {
        e.x += Math.sin(e.phase) * 58 * dt;
        e.y += e.vy * dt;
      } else if (e.kind === 'striker') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x < 26 || e.x > W - 26) e.vx *= -1;
      } else if (e.kind === 'heavy') {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x < 40 || e.x > W - 40) e.vx *= -1;
      } else if (e.kind === 'drone') {
        // 锁定玩家 X 坐标俯冲
        const dx = p.x - e.x;
        e.x += Math.max(-135, Math.min(135, dx * 2.2)) * dt;
        e.y += e.vy * dt;
      }

      // 敌机射击
      if (e.y > 20 && e.y < H - 150) {
        e.shootCd -= dt;
        if (e.shootCd <= 0) {
          if (e.kind === 'scout') {
            spawnEnemyBullet(e.x, e.y + 14, 0, 225, '#fb7185', 4.2);
            e.shootCd = 2.0 + Math.random() * 0.8;
          } else if (e.kind === 'striker') {
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            spawnEnemyBullet(e.x, e.y + 16, Math.cos(ang) * 245, Math.sin(ang) * 245, '#f43f5e', 5);
            e.shootCd = 1.55 + Math.random() * 0.5;
          } else if (e.kind === 'heavy') {
            const baseAng = Math.atan2(p.y - e.y, p.x - e.x);
            for (const offset of [-0.26, 0, 0.26]) {
              spawnEnemyBullet(
                e.x,
                e.y + 22,
                Math.cos(baseAng + offset) * 215,
                Math.sin(baseAng + offset) * 215,
                '#fb923c',
                5.4
              );
            }
            e.shootCd = 1.65;
          }
        }
      }

      // 撞击玩家检测
      if (Math.hypot(e.x - p.x, e.y - p.y) <= e.r + p.r) {
        damagePlayer();
        if (e.kind !== 'heavy') {
          spawnExplosion(e.x, e.y, '#fb7185', 14, 1, 28);
          state.enemies.splice(i, 1);
          continue;
        }
      }

      if (e.y > H + 60) {
        state.enemies.splice(i, 1);
      }
    }

    // 更新 Boss
    if (state.boss) {
      updateBoss(state.boss, dt, p);
    }

    // 更新敌方子弹
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const eb = state.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;

      if (eb.y < -30 || eb.y > H + 30 || eb.x < -30 || eb.x > W + 30) {
        state.enemyBullets.splice(i, 1);
        continue;
      }

      if (Math.hypot(eb.x - p.x, eb.y - p.y) <= eb.r + p.r) {
        state.enemyBullets.splice(i, 1);
        damagePlayer();
      }
    }

    // 更新补给胶囊（近距离磁吸）
    for (let i = state.powerups.length - 1; i >= 0; i--) {
      const cap = state.powerups[i];
      cap.phase += dt * 5;
      const dist = Math.hypot(p.x - cap.x, p.y - cap.y);
      if (dist < 105) {
        const pull = 300;
        cap.x += ((p.x - cap.x) / Math.max(dist, 1)) * pull * dt;
        cap.y += ((p.y - cap.y) / Math.max(dist, 1)) * pull * dt;
      } else {
        cap.y += cap.vy * dt;
      }

      if (dist <= cap.r + 18) {
        applyPowerup(cap);
        state.powerups.splice(i, 1);
        continue;
      }

      if (cap.y > H + 35) {
        state.powerups.splice(i, 1);
      }
    }
  }

  function updateBoss(b, dt, p) {
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

    if (b.entering) {
      b.y += 110 * dt;
      if (b.y >= b.targetY) {
        b.y = b.targetY;
        b.entering = false;
      }
      return;
    }

    const enraged = b.hp < b.maxHp * 0.5;
    b.x += b.vx * (enraged ? 1.25 : 1) * dt;
    if (b.x < 72) {
      b.x = 72;
      b.vx = Math.abs(b.vx);
    } else if (b.x > W - 72) {
      b.x = W - 72;
      b.vx = -Math.abs(b.vx);
    }

    b.patternTimer += dt;
    if (b.patternTimer >= 3.4) {
      b.patternTimer = 0;
      b.pattern = (b.pattern + 1) % 3;
    }

    b.fireTimer -= dt;
    if (b.fireTimer <= 0) {
      if (b.pattern === 0) {
        // 模式 0：瞄准扇形弹幕
        const base = Math.atan2(p.y - b.y, p.x - b.x);
        const half = enraged ? 3 : 2;
        for (let k = -half; k <= half; k++) {
          const ang = base + k * 0.18;
          spawnEnemyBullet(b.x, b.y + 32, Math.cos(ang) * 235, Math.sin(ang) * 235, '#fb7185', 5.2);
        }
        b.fireTimer = enraged ? 0.55 : 0.75;
      } else if (b.pattern === 1) {
        // 模式 1：旋转莲花弹环
        const petals = enraged ? 14 : 10;
        b.spiralAngle += 0.34;
        for (let k = 0; k < petals; k++) {
          const ang = b.spiralAngle + (k / petals) * Math.PI * 2;
          spawnEnemyBullet(b.x, b.y + 12, Math.cos(ang) * 185, Math.sin(ang) * 185, '#c084fc', 4.8);
        }
        b.fireTimer = enraged ? 0.52 : 0.68;
      } else {
        // 模式 2：双翼炮火齐射 + 偶尔放出自爆机
        spawnEnemyBullet(b.x - 36, b.y + 24, -22, 275, '#facc15', 5);
        spawnEnemyBullet(b.x + 36, b.y + 24, 22, 275, '#facc15', 5);
        spawnEnemyBullet(b.x, b.y + 34, 0, 295, '#fb7185', 5.4);
        if (Math.random() < 0.25 && state.enemies.length < 4) {
          state.enemies.push({
            kind: 'drone',
            x: b.x + (Math.random() < 0.5 ? -44 : 44),
            y: b.y + 22,
            vx: 0,
            vy: 230,
            r: 13,
            hp: 26,
            maxHp: 26,
            score: 180,
            shootCd: 99,
            phase: 0,
            hitFlash: 0,
          });
        }
        b.fireTimer = enraged ? 0.34 : 0.46;
      }
    }

    if (Math.hypot(b.x - p.x, b.y - p.y) <= b.r + p.r) {
      damagePlayer();
    }
  }

  function updateParticlesAndPopups(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.97;
      pt.vy *= 0.97;
    }

    for (let i = state.rings.length - 1; i >= 0; i--) {
      const rg = state.rings[i];
      rg.life += dt;
      if (rg.life >= rg.maxLife) {
        state.rings.splice(i, 1);
        continue;
      }
      const progress = rg.life / rg.maxLife;
      rg.r = rg.maxR * (1 - Math.pow(1 - progress, 3));
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        state.popups.splice(i, 1);
        continue;
      }
      pop.y -= 44 * dt;
    }
  }

  // ==================== 绘制逻辑 ====================
  function render() {
    ctx.save();

    if (state.shakeTime > 0) {
      const ox = (Math.random() - 0.5) * state.shakeMag * 2;
      const oy = (Math.random() - 0.5) * state.shakeMag * 2;
      ctx.translate(ox, oy);
    }

    // 深空背景渐变
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#040814');
    bgGrad.addColorStop(0.55, '#070f22');
    bgGrad.addColorStop(1, '#050812');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-16, -16, W + 32, H + 32);

    // 淡星云氛围
    const neb = ctx.createRadialGradient(W * 0.72, H * 0.28, 10, W * 0.72, H * 0.28, 220);
    neb.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
    neb.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, W, H);

    // 3 层视差星空
    for (const s of stars) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.tint;
      if (state.starBoost > 1.3) {
        ctx.fillRect(s.x, s.y, s.r, s.r * state.starBoost * 2.5);
      } else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 冲击波环
    for (const rg of state.rings) {
      const alpha = Math.max(0, 1 - rg.life / rg.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = rg.width * (0.4 + 0.6 * alpha);
      ctx.shadowColor = rg.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 补给胶囊
    for (const cap of state.powerups) {
      drawPowerup(cap);
    }

    // 玩家子弹
    for (const b of state.bullets) {
      ctx.save();
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = b.color;
      if (b.homing) {
        const ang = Math.atan2(b.vy, b.vx);
        ctx.translate(b.x, b.y);
        ctx.rotate(ang + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(4, 5);
        ctx.lineTo(0, 2);
        ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.r * 0.65, b.r * 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y - 2, b.r * 0.3, b.r * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 常规敌机
    for (const e of state.enemies) {
      drawEnemy(e);
    }

    // Boss
    if (state.boss) {
      drawBoss(state.boss);
    }

    // 敌方子弹
    for (const eb of state.enemyBullets) {
      ctx.save();
      ctx.shadowColor = eb.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = eb.color;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 玩家战机
    if (state.player && state.status !== 'gameover') {
      drawPlayer(state.player);
    }

    // 爆炸粒子
    for (const pt of state.particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      ctx.restore();
    }

    // 浮动得分文字
    for (const pop of state.popups) {
      const alpha = Math.max(0, 1 - pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${pop.size}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = pop.color;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 6;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Boss 顶部血条
    if (state.boss) {
      drawBossBar(state.boss);
    }

    // 全屏闪光（核爆或受击）
    if (state.flashAlpha > 0) {
      ctx.fillStyle = `rgba(224, 242, 254, ${state.flashAlpha})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  function drawPlayer(p) {
    // 无敌期闪烁
    if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) return;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1 - Math.abs(p.bank) * 0.14, 1);

    // 双引擎尾焰
    const flameH = 14 + Math.sin(p.thrusterPhase) * 5;
    for (const ox of [-7, 7]) {
      const fGrad = ctx.createLinearGradient(ox, 14, ox, 14 + flameH);
      fGrad.addColorStop(0, '#ffffff');
      fGrad.addColorStop(0.35, '#38bdf8');
      fGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(ox - 3.5, 14);
      ctx.lineTo(ox + 3.5, 14);
      ctx.lineTo(ox, 14 + flameH);
      ctx.closePath();
      ctx.fill();
    }

    // 战机主翼
    ctx.shadowColor = 'rgba(56, 189, 248, 0.7)';
    ctx.shadowBlur = 12;
    const bodyGrad = ctx.createLinearGradient(0, -24, 0, 18);
    bodyGrad.addColorStop(0, '#e0f2fe');
    bodyGrad.addColorStop(0.45, '#38bdf8');
    bodyGrad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = bodyGrad;

    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(8, -6);
    ctx.lineTo(24, 10);
    ctx.lineTo(22, 16);
    ctx.lineTo(9, 12);
    ctx.lineTo(6, 17);
    ctx.lineTo(-6, 17);
    ctx.lineTo(-9, 12);
    ctx.lineTo(-22, 16);
    ctx.lineTo(-24, 10);
    ctx.lineTo(-8, -6);
    ctx.closePath();
    ctx.fill();

    // 翼尖高亮炮口（随火力等级变色）
    ctx.shadowBlur = 0;
    ctx.fillStyle = p.power >= 5 ? '#fde047' : p.power >= 3 ? '#c084fc' : '#7dd3fc';
    ctx.fillRect(-18, 4, 3, 9);
    ctx.fillRect(15, 4, 3, 9);

    // 驾驶舱玻璃
    const cockGrad = ctx.createLinearGradient(0, -14, 0, 2);
    cockGrad.addColorStop(0, '#ffffff');
    cockGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = cockGrad;
    ctx.beginPath();
    ctx.ellipse(0, -5, 3.8, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 核心发光点（指示精准判定位置）
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 1, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 能量护盾力场
    if (p.shield) {
      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
      ctx.fillStyle = 'rgba(167, 139, 250, 0.14)';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 28 + Math.sin(p.thrusterPhase * 0.25) * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;

    if (e.kind === 'scout') {
      ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = flash ? '#ffffff' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, 17);
      ctx.lineTo(15, -10);
      ctx.lineTo(5, -6);
      ctx.lineTo(0, -14);
      ctx.lineTo(-5, -6);
      ctx.lineTo(-15, -10);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'striker') {
      ctx.shadowColor = 'rgba(244, 63, 94, 0.65)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = flash ? '#ffffff' : '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.lineTo(19, -4);
      ctx.lineTo(14, -15);
      ctx.lineTo(5, -9);
      ctx.lineTo(-5, -9);
      ctx.lineTo(-14, -15);
      ctx.lineTo(-19, -4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.arc(0, 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'heavy') {
      ctx.shadowColor = 'rgba(251, 146, 60, 0.65)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = flash ? '#ffffff' : '#ea580c';
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.lineTo(28, 6);
      ctx.lineTo(24, -18);
      ctx.lineTo(10, -24);
      ctx.lineTo(-10, -24);
      ctx.lineTo(-24, -18);
      ctx.lineTo(-28, 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = flash ? '#ffffff' : '#fed7aa';
      ctx.fillRect(-10, -10, 20, 16);
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();

      // 重型敌机迷你血条
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-24, -33, 48, 5);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(-24, -33, 48 * ratio, 5);
    } else if (e.kind === 'drone') {
      ctx.shadowColor = 'rgba(250, 204, 21, 0.7)';
      ctx.shadowBlur = 10;
      ctx.rotate(e.phase * 1.4);
      ctx.fillStyle = flash ? '#ffffff' : '#facc15';
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * 6, Math.sin(a + Math.PI / 4) * 6);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBoss(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const flash = b.hitFlash > 0;
    const enraged = b.hp < b.maxHp * 0.5;

    ctx.shadowColor = enraged ? 'rgba(244, 63, 94, 0.85)' : 'rgba(168, 85, 247, 0.75)';
    ctx.shadowBlur = 18;

    // 巨舰主翼装甲
    const hullGrad = ctx.createLinearGradient(0, -40, 0, 46);
    hullGrad.addColorStop(0, flash ? '#ffffff' : '#334155');
    hullGrad.addColorStop(0.5, flash ? '#ffffff' : enraged ? '#be123c' : '#6d28d9');
    hullGrad.addColorStop(1, flash ? '#ffffff' : '#9f1239');
    ctx.fillStyle = hullGrad;

    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(22, 30);
    ctx.lineTo(66, 16);
    ctx.lineTo(74, -8);
    ctx.lineTo(52, -32);
    ctx.lineTo(20, -38);
    ctx.lineTo(-20, -38);
    ctx.lineTo(-52, -32);
    ctx.lineTo(-74, -8);
    ctx.lineTo(-66, 16);
    ctx.lineTo(-22, 30);
    ctx.closePath();
    ctx.fill();

    // 装甲装饰线条
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 双侧副炮塔
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-40, 14, 8, 16);
    ctx.fillRect(32, 14, 8, 16);

    // 反应堆能量核心
    const pulse = 11 + Math.sin(performance.now() * 0.01) * 2.5;
    ctx.fillStyle = enraged ? '#fde047' : '#38bdf8';
    ctx.shadowColor = enraged ? '#fde047' : '#38bdf8';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(0, 4, pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 4, pulse * 0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawBossBar(b) {
    const ratio = Math.max(0, b.hp / b.maxHp);
    const barW = W - 44;
    const x = 22;
    const y = 16;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(x, y, barW, 12);
    ctx.strokeRect(x, y, barW, 12);

    const grad = ctx.createLinearGradient(x, y, x + barW, y);
    grad.addColorStop(0, '#f43f5e');
    grad.addColorStop(0.5, '#fb923c');
    grad.addColorStop(1, '#fde047');
    ctx.fillStyle = grad;
    ctx.fillRect(x + 1, y + 1, (barW - 2) * ratio, 10);

    ctx.font = '700 11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(b.name, x, y + 26);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fda4af';
    ctx.fillText(`${Math.ceil(ratio * 100)}%`, x + barW, y + 26);
    ctx.restore();
  }

  function drawPowerup(cap) {
    const map = {
      P: { bg: '#0284c7', border: '#7dd3fc', label: 'P' },
      S: { bg: '#7c3aed', border: '#ddd6fe', label: 'S' },
      B: { bg: '#d97706', border: '#fde68a', label: 'B' },
      H: { bg: '#059669', border: '#a7f3d0', label: '+' },
    };
    const style = map[cap.type] || map.P;
    const scale = 1 + Math.sin(cap.phase) * 0.08;

    ctx.save();
    ctx.translate(cap.x, cap.y);
    ctx.scale(scale, scale);

    ctx.shadowColor = style.border;
    ctx.shadowBlur = 12;
    ctx.fillStyle = style.bg;
    ctx.strokeStyle = style.border;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.arc(0, 0, cap.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 13px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.label, 0, 1);

    ctx.restore();
  }

  // ==================== 主循环 ====================
  let lastTime = performance.now();

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // ==================== 事件监听 ====================
  function toCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    if (state.status !== 'playing') return;
    const pos = toCanvasCoords(e.clientX, e.clientY);
    pointer.active = true;
    pointer.isTouch = false;
    pointer.x = pos.x;
    pointer.y = pos.y;
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (state.status === 'playing') {
      sound.unlock();
      triggerNovaBomb();
    }
  });

  canvas.addEventListener(
    'touchstart',
    (e) => {
      if (state.status !== 'playing' || e.touches.length === 0) return;
      e.preventDefault();
      sound.unlock();
      const t = e.touches[0];
      const pos = toCanvasCoords(t.clientX, t.clientY);
      pointer.active = true;
      pointer.isTouch = true;
      pointer.x = pos.x;
      pointer.y = Math.max(40, pos.y - 54);
    },
    { passive: false }
  );

  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (state.status !== 'playing' || e.touches.length === 0) return;
      e.preventDefault();
      const t = e.touches[0];
      const pos = toCanvasCoords(t.clientX, t.clientY);
      pointer.active = true;
      pointer.isTouch = true;
      pointer.x = pos.x;
      pointer.y = Math.max(40, pos.y - 54);
    },
    { passive: false }
  );

  window.addEventListener(
    'keydown',
    (e) => {
      if (window.ArcadeAuth && window.ArcadeAuth.isTypingInInput()) {
        return;
      }
      const code = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
        e.preventDefault();
      }

      if (code === 'KeyM') {
        toggleSound();
        return;
      }

      if (state.status === 'ready') {
        if (code === 'Enter' || code === 'Space') startNewGame();
        return;
      }

      if (state.status === 'gameover') {
        if (code === 'Enter' || code === 'Space' || code === 'KeyR') startNewGame();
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

      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          keys.left = true;
          break;
        case 'ArrowRight':
        case 'KeyD':
          keys.right = true;
          break;
        case 'ArrowUp':
        case 'KeyW':
          keys.up = true;
          break;
        case 'ArrowDown':
        case 'KeyS':
          keys.down = true;
          break;
        case 'Space':
        case 'KeyX':
        case 'KeyB':
          if (!e.repeat) triggerNovaBomb();
          break;
      }
    },
    { passive: false }
  );

  window.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        keys.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        keys.right = false;
        break;
      case 'ArrowUp':
      case 'KeyW':
        keys.up = false;
        break;
      case 'ArrowDown':
      case 'KeyS':
        keys.down = false;
        break;
    }
  });

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    sound.enabled = state.soundEnabled;
    if (state.soundEnabled) sound.unlock();
    savePrefs();
    syncSoundUI();
  }

  btnSound.addEventListener('click', (e) => {
    e.currentTarget.blur();
    toggleSound();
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
  btnMobileBomb.addEventListener('click', (e) => {
    e.currentTarget.blur();
    sound.unlock();
    triggerNovaBomb();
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

  diffPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      diffPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      state.difficulty = pill.dataset.diff || 'normal';
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.status === 'playing') togglePause();
  });
  window.addEventListener('blur', resetKeys);

  // ==================== 初始化 ====================
  loadPrefs();
  renderLeaderboard();
  updateHUD();
  showOverlay('start');
  requestAnimationFrame(loop);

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
            const res = await window.ArcadeAuth.submitScore('plane', pending);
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
