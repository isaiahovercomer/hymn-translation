/*
 * model-picker.js — 登入者自選付費模型供應商（詩歌初譯、詩歌初創共用）
 * 選項來自 Worker GET /api/llm/options。登入且後台有開放的供應商時，顯示精簡下拉選單，
 * 預設為上次的選擇或後台預設供應商，並在產生時帶上 provider。
 * 還有付費次數時不顯示剩餘次數或提醒；只有每日額度用完（或這次回應標成已用完）才顯示提醒。
 * 未登入、或沒有可選供應商時，不顯示選單。
 */
(function () {
  'use strict';

  const I18N = window.__hymnI18n || { isEnglish: () => false, t: (k) => k };
  const isEn = () => Boolean(I18N.isEnglish && I18N.isEnglish());
  const STORE_KEY = 'hymn-paid-provider';
  const LEGACY_KEYS = ['hymn-model-choice-translate', 'hymn-model-choice-compose'];
  const PROVIDER_IDS = ['gemini', 'openai', 'anthropic'];
  const CONFIG = window.HYMN_CONFIG || {};
  const API = CONFIG.API_BASE || 'https://hymn-translation-api.isaiah-overcomer.workers.dev';

  const FALLBACK = {
    'zh-Hant': {
      'llm.provider': '付費模型',
      'llm.paidExhausted': '今日 {cap} 次付費模型額度已用完，已自動改用免費模型生成（每日台灣時間 00:00 重置）。'
    },
    en: {
      'llm.provider': 'Paid model',
      'llm.paidExhausted': 'Today\'s {cap} paid model generations have been used up. Automatically switched to the free model (resets daily at 00:00 Taipei time).'
    }
  };

  let cache = null;
  let cacheAt = 0;
  let cacheToken = '';
  let stickyExhausted = false;

  function tx(key, vars) {
    if (I18N.t) {
      const translated = I18N.t(key, vars);
      if (translated && translated !== key) return translated;
    }
    const table = isEn() ? FALLBACK.en : FALLBACK['zh-Hant'];
    let s = table[key] || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, name) => (vars[name] != null ? String(vars[name]) : ''));
    return s;
  }

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function session() {
    const acc = window.HymnAccount;
    return acc && typeof acc.getSession === 'function' ? acc.getSession() : null;
  }

  function providersOf(data) {
    const list = data && Array.isArray(data.providers) ? data.providers : [];
    return list.filter((p) => p && typeof p.id === 'string' && p.id);
  }

  function isOptionsExhausted(data) {
    if (!data || data.enabled !== true) return false;
    const cap = Number(data.paid_daily_cap);
    if (!(cap > 0)) return false;
    if (data.paid_remaining == null || data.paid_remaining === '') return false;
    return Number(data.paid_remaining) === 0;
  }

  function responseExhausted(data) {
    return !!(data && (data.paid_exhausted === true || data.tier_reason === 'paid-cap'));
  }

  function capFrom(data) {
    const n = Number(data && data.paid_daily_cap);
    return n > 0 ? n : 0;
  }

  function displayCap(data) {
    return capFrom(data) || capFrom(cache) || 10;
  }

  function message(data) {
    return tx('llm.paidExhausted', { cap: displayCap(data) });
  }

  function saved() {
    try {
      const current = localStorage.getItem(STORE_KEY) || '';
      if (current) return current;
      for (let i = 0; i < LEGACY_KEYS.length; i++) {
        const old = localStorage.getItem(LEGACY_KEYS[i]) || '';
        if (PROVIDER_IDS.indexOf(old) !== -1) return old;
      }
      return '';
    } catch (_) {
      return '';
    }
  }

  function remember(id) {
    if (!id) return;
    try { localStorage.setItem(STORE_KEY, id); } catch (_) {}
  }

  async function load(force) {
    const s = session();
    const token = s && s.token ? s.token : '';
    if (!token) return { guest: true, enabled: false, providers: [] };
    if (!force && cache && cacheToken === token && Date.now() - cacheAt < 60000) return cache;
    try {
      const res = await fetch(`${API}/api/llm/options`, {
        headers: { Authorization: 'Bearer ' + token },
        credentials: 'omit'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data && data.error);
      cache = data && typeof data === 'object' ? data : { enabled: false, providers: [] };
      cacheAt = Date.now();
      cacheToken = token;
      return cache;
    } catch (_) {
      return cache || { enabled: false, providers: [], error: true };
    }
  }

  function hide(el) {
    el.hidden = true;
    el.innerHTML = '';
  }

  function optionText(p) {
    const label = p.label || p.id;
    const model = p.model ? String(p.model) : '';
    if (model && String(label).indexOf(model) === -1) return label + '（' + model + '）';
    return label;
  }

  async function mount(el, task, force, opts) {
    if (!el) return;
    const options = opts || {};
    el.classList.add('model-picker');
    el.dataset.task = task;
    const seq = Number(el.dataset.mountSeq || 0) + 1;
    el.dataset.mountSeq = String(seq);
    if (!session()) {
      hide(el);
      return;
    }
    const data = await load(!!force);
    if (!el.isConnected || el.dataset.mountSeq !== String(seq)) return;
    const providers = providersOf(data);
    if (!data || data.enabled !== true || !providers.length) {
      if ((options.holdExhausted || stickyExhausted) && el.querySelector('select')) {
        el.hidden = false;
        if (!el.querySelector('.model-picker-note')) {
          el.insertAdjacentHTML('beforeend', `<p class="model-picker-note is-exhausted" role="status">${esc(message(data))}</p>`);
        }
        return;
      }
      hide(el);
      return;
    }
    const optionsExhausted = isOptionsExhausted(data);
    if (optionsExhausted) stickyExhausted = true;
    else if (!options.holdExhausted && data.paid_remaining != null && Number(data.paid_remaining) > 0) stickyExhausted = false;
    const showNotice = optionsExhausted || stickyExhausted || !!options.holdExhausted;
    let cur = saved();
    const ids = providers.map((p) => p.id);
    if (ids.indexOf(cur) === -1) {
      cur = data.default_provider && ids.indexOf(data.default_provider) !== -1
        ? data.default_provider
        : providers[0].id;
    }
    remember(cur);
    const label = tx('llm.provider');
    const optsHtml = providers.map((p) => (
      `<option value="${esc(p.id)}"${p.id === cur ? ' selected' : ''}>${esc(optionText(p))}</option>`
    )).join('');
    el.hidden = false;
    el.innerHTML = `<label class="model-picker-row"><span>${esc(label)}</span><select aria-label="${esc(label)}">${optsHtml}</select></label>`
      + (showNotice ? `<p class="model-picker-note is-exhausted" role="status">${esc(message(data))}</p>` : '');
    const select = el.querySelector('select');
    if (select) {
      select.addEventListener('change', (ev) => remember(ev.target.value));
    }
  }

  function choice(task) {
    if (!session()) return '';
    const el = document.querySelector(`.model-picker[data-task="${task}"]:not([hidden]) select`);
    if (el && el.value) return el.value;
    const providers = providersOf(cache);
    const stored = saved();
    if (stored && providers.some((p) => p.id === stored)) return stored;
    if (cache && cache.default_provider && providers.some((p) => p.id === cache.default_provider)) {
      return cache.default_provider;
    }
    if (stored && PROVIDER_IDS.indexOf(stored) !== -1) return stored;
    return '';
  }

  function refresh(task, result) {
    const hold = responseExhausted(result);
    if (hold) {
      stickyExhausted = true;
      if (cache && result && result.paid_daily_cap != null) cache.paid_daily_cap = result.paid_daily_cap;
      if (cache) cache.paid_remaining = 0;
    }
    const el = document.querySelector(`.model-picker[data-task="${task}"]`);
    if (el) return mount(el, task, true, { holdExhausted: hold });
  }

  if (window.HymnAccount && typeof window.HymnAccount.onChange === 'function') {
    window.HymnAccount.onChange(() => {
      cache = null;
      cacheToken = '';
      stickyExhausted = false;
      document.querySelectorAll('.model-picker[data-task]').forEach((el) => mount(el, el.dataset.task, true));
    });
  }

  window.HymnModelPicker = {
    mount,
    choice,
    refresh,
    responseExhausted,
    message
  };
})();
