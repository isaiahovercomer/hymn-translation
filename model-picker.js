/*
 * model-picker.js — 登入者自選生成模型（詩歌初譯、詩歌初創共用）
 * 選項來自 Worker GET /api/llm/options（後台「AI 模型設定」開放的模型），每人每天有付費次數上限；
 * 未登入者固定用免費模型。選擇記在這個瀏覽器（localStorage）。
 */
(function () {
  'use strict';

  const I18N = window.__hymnI18n || { isEnglish: () => false };
  const isEn = () => Boolean(I18N.isEnglish && I18N.isEnglish());
  const KEY = (task) => `hymn-model-choice-${task}`;
  const CONFIG = window.HYMN_CONFIG || {};
  const API = CONFIG.API_BASE || 'https://hymn-translation-api.isaiah-overcomer.workers.dev';

  const T = {
    zh: {
      label: '生成模型',
      free: '免費模型（NVIDIA）',
      guest: '未登入時使用免費模型；登入後可以自選付費模型。',
      off: '目前使用免費模型。',
      remaining: '今天還可以用付費模型 {n} 次（每人每天 {cap} 次）。',
      unlimited: '付費模型不限次數。',
      used: '今天的付費次數已用完，這次會用免費模型，明天再恢復。',
      loading: '讀取模型…'
    },
    en: {
      label: 'Model',
      free: 'Free model (NVIDIA)',
      guest: 'Guests use the free model; sign in to choose a paid model.',
      off: 'Using the free model.',
      remaining: '{n} paid runs left today ({cap} per person per day).',
      unlimited: 'Paid models have no daily limit.',
      used: 'You have used today\'s paid runs, so the free model will be used until tomorrow.',
      loading: 'Loading models…'
    }
  };
  const tx = (k, v) => {
    let s = (isEn() ? T.en : T.zh)[k] || k;
    if (v) s = s.replace(/\{(\w+)\}/g, (_, x) => (v[x] != null ? String(v[x]) : ''));
    return s;
  };
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  let cache = null;
  let cacheAt = 0;
  let cacheToken = '';

  function session() {
    const acc = window.HymnAccount;
    return acc && typeof acc.getSession === 'function' ? acc.getSession() : null;
  }

  async function load(force) {
    const s = session();
    const token = s && s.token ? s.token : '';
    if (!token) return { guest: true, enabled: false, options: [] };
    if (!force && cache && cacheToken === token && Date.now() - cacheAt < 60000) return cache;
    try {
      const res = await fetch(`${API}/api/llm/options`, { headers: { Authorization: 'Bearer ' + token }, credentials: 'omit' });
      const data = await res.json();
      if (!res.ok) throw new Error(data && data.error);
      cache = data;
      cacheAt = Date.now();
      cacheToken = token;
      return data;
    } catch (_) {
      return { guest: false, enabled: false, options: [], error: true };
    }
  }

  function saved(task) {
    try { return localStorage.getItem(KEY(task)) || ''; } catch (_) { return ''; }
  }

  // 目前要送出的選擇：'free'、模型 id，或空字串（用後台預設）
  function choice(task) {
    const el = document.querySelector(`.model-picker[data-task="${task}"] select`);
    if (el) return el.value;
    return saved(task);
  }

  async function mount(el, task, force) {
    if (!el) return;
    el.classList.add('model-picker');
    el.dataset.task = task;
    if (!session()) {
      el.innerHTML = `<p class="model-picker-note muted small">${esc(tx('guest'))}</p>`;
      return;
    }
    if (!el.innerHTML.trim()) el.innerHTML = `<p class="model-picker-note muted small">${esc(tx('loading'))}</p>`;
    const data = await load(force);
    if (!document.body.contains(el)) return;
    if (!data.enabled || !data.options.length) {
      el.innerHTML = `<p class="model-picker-note muted small">${esc(tx('off'))}</p>`;
      return;
    }
    const exhausted = data.remaining === 0;
    let cur = saved(task);
    if (cur !== 'free' && !data.options.some((o) => o.id === cur)) cur = (data.defaults && data.defaults[task]) || data.options[0].id;
    if (exhausted) cur = 'free';
    const opts = data.options.map((o) => `<option value="${esc(o.id)}"${o.id === cur ? ' selected' : ''}${exhausted ? ' disabled' : ''}>${esc(o.label)}</option>`).join('')
      + `<option value="free"${cur === 'free' ? ' selected' : ''}>${esc(tx('free'))}</option>`;
    const note = exhausted ? tx('used')
      : data.remaining == null ? tx('unlimited')
        : tx('remaining', { n: data.remaining, cap: data.user_daily_cap });
    el.innerHTML = `<label class="model-picker-row"><span>${esc(tx('label'))}</span><select aria-label="${esc(tx('label'))}">${opts}</select></label>
      <p class="model-picker-note muted small${exhausted ? ' is-warn' : ''}">${esc(note)}</p>`;
    el.querySelector('select').addEventListener('change', (ev) => {
      try { localStorage.setItem(KEY(task), ev.target.value); } catch (_) {}
    });
  }

  // 產生完成後更新剩餘次數
  function refresh(task) {
    const el = document.querySelector(`.model-picker[data-task="${task}"]`);
    if (el) mount(el, task, true);
  }

  if (window.HymnAccount && typeof window.HymnAccount.onChange === 'function') {
    window.HymnAccount.onChange(() => {
      cache = null;
      document.querySelectorAll('.model-picker[data-task]').forEach((el) => mount(el, el.dataset.task, true));
    });
  }

  window.HymnModelPicker = { mount, choice, refresh };
})();
