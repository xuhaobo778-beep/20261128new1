(() => {
  'use strict';

  const API_BASE = '/api';

  const authState = {
    user: null,
    best: { tetris: null, plane: null },
    ready: false,
    modalOpen: false,
    mode: 'login', // 'login' | 'register'
    slotEl: null,
    onAuthChange: null,
    onModalOpen: null,
    toastTimer: null,
  };

  let modalBackdrop = null;
  let formEl = null;
  let tabLogin = null;
  let tabRegister = null;
  let fieldNickname = null;
  let inputUsername = null;
  let inputNickname = null;
  let inputPassword = null;
  let errorEl = null;
  let submitBtn = null;
  let toastEl = null;

  async function apiFetch(path, options = {}) {
    const res = await fetch(API_BASE + path, {
      credentials: 'same-origin',
      headers: Object.assign(
        { 'Content-Type': 'application/json' },
        options.headers || {}
      ),
      method: options.method || 'GET',
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      data = { ok: false, error: '服务器响应异常' };
    }
    if (!res.ok || !data.ok) {
      const err = new Error(data.error || `请求失败 (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function showToast(msg, type = 'info') {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'arcade-toast';
      document.body.appendChild(toastEl);
    }
    if (authState.toastTimer) clearTimeout(authState.toastTimer);
    toastEl.textContent = msg;
    toastEl.className = `arcade-toast ${type} show`;
    authState.toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, 2400);
  }

  function ensureModal() {
    if (modalBackdrop) return;
    modalBackdrop = document.createElement('div');
    modalBackdrop.className = 'arcade-modal-backdrop';
    modalBackdrop.innerHTML = `
      <div class="arcade-modal" role="dialog" aria-modal="true" aria-labelledby="arcade-modal-title">
        <div class="arcade-modal-head">
          <h3 id="arcade-modal-title">街机账号中心</h3>
          <button type="button" class="arcade-modal-close" aria-label="关闭">×</button>
        </div>
        <div class="arcade-modal-tabs">
          <button type="button" class="arcade-modal-tab active" data-tab="login">登录账号</button>
          <button type="button" class="arcade-modal-tab" data-tab="register">注册新账号</button>
        </div>
        <form class="arcade-form" novalidate>
          <div class="arcade-field">
            <label for="arcade-username">用户名（3~20位字母、数字或下划线）</label>
            <input id="arcade-username" name="username" type="text" autocomplete="username" placeholder="例如: xuhaobo" maxlength="20" required />
          </div>
          <div class="arcade-field hidden" id="arcade-nickname-wrap">
            <label for="arcade-nickname">游戏昵称（选填，支持中文）</label>
            <input id="arcade-nickname" name="nickname" type="text" autocomplete="nickname" placeholder="排行榜展示名，留空则同用户名" maxlength="20" />
          </div>
          <div class="arcade-field">
            <label for="arcade-password">密码（至少 6 位）</label>
            <input id="arcade-password" name="password" type="password" autocomplete="current-password" placeholder="请输入密码" maxlength="64" required />
          </div>
          <div class="arcade-form-error" aria-live="polite"></div>
          <button type="submit" class="arcade-submit-btn">立即登录</button>
        </form>
        <p class="arcade-modal-tip">登录后，游戏战绩与「今晚吃什么」自定义菜单和历史记录将自动存入服务器 MySQL，多设备同步。</p>
      </div>
    `;
    document.body.appendChild(modalBackdrop);

    const closeBtn = modalBackdrop.querySelector('.arcade-modal-close');
    formEl = modalBackdrop.querySelector('.arcade-form');
    tabLogin = modalBackdrop.querySelector('[data-tab="login"]');
    tabRegister = modalBackdrop.querySelector('[data-tab="register"]');
    fieldNickname = modalBackdrop.querySelector('#arcade-nickname-wrap');
    inputUsername = modalBackdrop.querySelector('#arcade-username');
    inputNickname = modalBackdrop.querySelector('#arcade-nickname');
    inputPassword = modalBackdrop.querySelector('#arcade-password');
    errorEl = modalBackdrop.querySelector('.arcade-form-error');
    submitBtn = modalBackdrop.querySelector('.arcade-submit-btn');

    closeBtn.addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });

    tabLogin.addEventListener('click', () => setModalMode('login'));
    tabRegister.addEventListener('click', () => setModalMode('register'));

    window.addEventListener('keydown', (e) => {
      if (authState.modalOpen && e.code === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    });

    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorEl.textContent = '';

      const username = inputUsername.value.trim();
      const nickname = inputNickname.value.trim();
      const password = inputPassword.value;

      if (!username || !password) {
        errorEl.textContent = '请填写用户名和密码';
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = authState.mode === 'login' ? '正在登录...' : '正在注册...';

      try {
        const endpoint = authState.mode === 'login' ? '/auth.php?action=login' : '/auth.php?action=register';
        const payload =
          authState.mode === 'login'
            ? { username, password }
            : { username, nickname, password };
        const data = await apiFetch(endpoint, { method: 'POST', body: payload });

        authState.user = data.user;
        authState.best = data.best || { tetris: null, plane: null };
        renderSlot();
        closeModal();
        showToast(
          authState.mode === 'login'
            ? `欢迎回来，${data.user.nickname}！`
            : `注册成功，欢迎 ${data.user.nickname}！`,
          'success'
        );
        if (typeof authState.onAuthChange === 'function') {
          authState.onAuthChange(authState.user, authState.best);
        }
      } catch (err) {
        errorEl.textContent = err.message || '操作失败，请重试';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = authState.mode === 'login' ? '立即登录' : '注册并登录';
      }
    });
  }

  function setModalMode(mode) {
    authState.mode = mode === 'register' ? 'register' : 'login';
    tabLogin.classList.toggle('active', authState.mode === 'login');
    tabRegister.classList.toggle('active', authState.mode === 'register');
    fieldNickname.classList.toggle('hidden', authState.mode === 'login');
    inputPassword.autocomplete = authState.mode === 'login' ? 'current-password' : 'new-password';
    submitBtn.textContent = authState.mode === 'login' ? '立即登录' : '注册并登录';
    errorEl.textContent = '';
  }

  function openModal(mode = 'login') {
    ensureModal();
    setModalMode(mode);
    inputPassword.value = '';
    errorEl.textContent = '';
    authState.modalOpen = true;
    modalBackdrop.classList.add('open');
    if (typeof authState.onModalOpen === 'function') {
      authState.onModalOpen();
    }
    setTimeout(() => {
      if (inputUsername) inputUsername.focus();
    }, 60);
  }

  function closeModal() {
    if (!modalBackdrop) return;
    authState.modalOpen = false;
    modalBackdrop.classList.remove('open');
  }

  function renderSlot() {
    if (!authState.slotEl) return;
    authState.slotEl.innerHTML = '';

    if (authState.user) {
      const pill = document.createElement('div');
      pill.className = 'auth-user-pill';

      const avatar = document.createElement('span');
      avatar.className = 'auth-avatar';
      avatar.textContent = (authState.user.nickname || authState.user.username || 'U').slice(0, 1).toUpperCase();

      const name = document.createElement('span');
      name.className = 'auth-name';
      name.textContent = authState.user.nickname || authState.user.username;
      name.title = `账号: ${authState.user.username}`;

      const logoutBtn = document.createElement('button');
      logoutBtn.type = 'button';
      logoutBtn.className = 'auth-logout-btn';
      logoutBtn.textContent = '退出';
      logoutBtn.addEventListener('click', async (e) => {
        e.currentTarget.blur();
        try {
          await apiFetch('/auth.php?action=logout', { method: 'POST', body: {} });
        } catch (_) {}
        authState.user = null;
        authState.best = { tetris: null, plane: null };
        renderSlot();
        showToast('已退出登录', 'info');
        if (typeof authState.onAuthChange === 'function') {
          authState.onAuthChange(null, authState.best);
        }
      });

      pill.appendChild(avatar);
      pill.appendChild(name);
      pill.appendChild(logoutBtn);
      authState.slotEl.appendChild(pill);
    } else {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'auth-login-btn';
      btn.textContent = '👤 登录 / 注册';
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        openModal('login');
      });
      authState.slotEl.appendChild(btn);
    }
  }

  async function refreshMe() {
    try {
      const data = await apiFetch('/auth.php?action=me');
      authState.user = data.user || null;
      authState.best = data.best || { tetris: null, plane: null };
    } catch (_) {
      authState.user = null;
      authState.best = { tetris: null, plane: null };
    }
    authState.ready = true;
    renderSlot();
    if (typeof authState.onAuthChange === 'function') {
      authState.onAuthChange(authState.user, authState.best);
    }
    return authState.user;
  }

  async function init(options = {}) {
    authState.slotEl = document.querySelector(options.slotSelector || '#auth-slot');
    authState.onAuthChange = options.onAuthChange || null;
    authState.onModalOpen = options.onModalOpen || null;
    ensureModal();
    renderSlot();
    return refreshMe();
  }

  async function fetchLeaderboard(game) {
    return apiFetch(`/scores.php?game=${encodeURIComponent(game)}`);
  }

  async function fetchHubSummary() {
    return apiFetch('/scores.php?game=all');
  }

  async function submitScore(game, payload) {
    if (!authState.user) {
      return { saved: false, guest: true };
    }
    const data = await apiFetch('/scores.php', {
      method: 'POST',
      body: {
        game,
        score: payload.score || 0,
        metric_primary: payload.metric_primary || 0,
        metric_secondary: payload.metric_secondary || 0,
        difficulty: payload.difficulty || 'normal',
      },
    });
    if (data.best_score !== undefined) {
      authState.best[game] = {
        best_score: data.best_score,
        games_played: data.games_played || 1,
      };
    }
    return data;
  }

  function isTypingInInput() {
    if (authState.modalOpen) return true;
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  window.ArcadeAuth = {
    init,
    openModal,
    closeModal,
    isModalOpen: () => authState.modalOpen,
    isTypingInInput,
    getUser: () => authState.user,
    getBest: () => authState.best,
    refreshMe,
    fetchLeaderboard,
    fetchHubSummary,
    submitScore,
    showToast,
  };
})();
