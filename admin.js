/*
 * admin.js — 站內後台（#/admin）與首頁公告。
 * 只呼叫 Worker 的 /api/admin/* 與公開 /api/announcements，不含金鑰。
 */
(function () {
  'use strict';

  const I18N = window.__hymnI18n || {
    getLang: () => 'zh-Hant',
    t: (k) => k,
    isEnglish: () => false,
    applyMeta: (p) => { document.title = p ? `${p} — 主恢復詩歌翻譯與創作平台` : '主恢復詩歌翻譯與創作平台'; },
    onChange: () => () => {}
  };
  const t = (k, vars) => {
    let s = I18N.t(k);
    if (vars && typeof vars === 'object') {
      Object.keys(vars).forEach((key) => {
        s = s.replace(new RegExp('\\{' + key + '\\}', 'g'), String(vars[key]));
      });
    }
    return s;
  };
  const ACC = () => window.HymnAccount;
  const ANNOUNCE_DISMISS_KEY = 'hymn-announcement-dismissed';

  const TABS = [
    { id: 'overview', labelKey: 'admin.tabOverview' },
    { id: 'announcements', labelKey: 'admin.tabAnnouncements' },
    { id: 'submissions', labelKey: 'admin.tabSubmissions' },
    { id: 'users', labelKey: 'admin.tabUsers' },
    { id: 'projects', labelKey: 'admin.tabProjects' },
    { id: 'forum', labelKey: 'admin.tabForum' },
    { id: 'messages', labelKey: 'admin.tabMessages' },
    { id: 'reports', labelKey: 'admin.tabReports' },
    { id: 'ai', labelKey: 'admin.tabAi' },
    { id: 'audit', labelKey: 'admin.tabAudit' }
  ];

  // 翻譯顯示方向；創作顯示「創作・中文／英文」
  function kindDirLabel(p) {
    const en = Boolean(I18N.isEnglish && I18N.isEnglish());
    if (p && p.kind === 'compose') {
      return en ? `Composition · ${p.lang === 'en' ? 'English' : 'Chinese'}` : `創作・${p.lang === 'en' ? '英文' : '中文'}`;
    }
    return (p && p.direction) || '';
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString(I18N.isEnglish() ? 'en-US' : 'zh-Hant-TW');
  }

  function fmtTime(value) {
    if (value == null || value === '') return '—';
    const d = typeof value === 'number' ? new Date(value) : new Date(value);
    if (isNaN(d.getTime())) return String(value);
    try {
      return new Intl.DateTimeFormat(I18N.isEnglish() ? 'en-CA' : 'zh-Hant-TW', {
        timeZone: 'Asia/Taipei',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(d);
    } catch (_) {
      return d.toISOString();
    }
  }

  function errMsg(err) {
    if (!err) return t('admin.errorGeneric');
    if (err.status === 401) return t('admin.needSignIn');
    if (err.status === 403) return err.message || t('admin.forbidden');
    return err.message || t('admin.errorGeneric');
  }

  function readDismissed() {
    try {
      const raw = sessionStorage.getItem(ANNOUNCE_DISMISS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  }

  function writeDismissed(set) {
    try { sessionStorage.setItem(ANNOUNCE_DISMISS_KEY, JSON.stringify([...set])); } catch (_) {}
  }

  function levelLabel(level) {
    const key = 'admin.level.' + (level || 'info');
    const s = t(key);
    return s === key ? String(level || 'info') : s;
  }

  /* ---------- homepage announcements ---------- */

  async function mountHomeAnnouncements(el) {
    if (!el) return;
    try {
      const API = (ACC() && ACC().API) || ((window.HYMN_CONFIG || {}).API_BASE || '').replace(/\/+$/, '');
      const res = await fetch(API + '/api/announcements', { credentials: 'omit' });
      if (!res.ok) { el.hidden = true; return; }
      const data = await res.json();
      const items = Array.isArray(data && data.items) ? data.items : [];
      const dismissed = readDismissed();
      const visible = items.filter((item) => item && item.id && !dismissed.has(item.id));
      if (!visible.length) {
        el.hidden = true;
        el.innerHTML = '';
        return;
      }
      el.hidden = false;
      el.className = 'home-announcements';
      el.setAttribute('aria-label', t('announce.aria'));
      el.innerHTML = visible.map((item) => {
        const level = item.level === 'warning' || item.level === 'notice' ? item.level : 'info';
        const expiry = item.expires_at ? `<p class="announce-meta">${esc(t('announce.until', { time: fmtTime(item.expires_at) }))}</p>` : '';
        return `
          <article class="announce-strip announce-${esc(level)}" data-announce-id="${esc(item.id)}">
            <div class="announce-body">
              <p class="announce-level">${esc(levelLabel(level))}</p>
              <h2 class="announce-title">${esc(item.title || '')}</h2>
              <div class="announce-text">${esc(item.body || '').replace(/\n/g, '<br>')}</div>
              ${expiry}
            </div>
            <button type="button" class="btn btn-secondary announce-dismiss" data-dismiss="${esc(item.id)}">${esc(t('announce.dismiss'))}</button>
          </article>
        `;
      }).join('');
      el.querySelectorAll('[data-dismiss]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-dismiss');
          const set = readDismissed();
          set.add(id);
          writeDismissed(set);
          const card = el.querySelector('[data-announce-id="' + CSS.escape(id) + '"]');
          if (card) card.remove();
          if (!el.querySelector('.announce-strip')) {
            el.hidden = true;
            el.innerHTML = '';
          }
        });
      });
    } catch (_) {
      el.hidden = true;
    }
  }

  /* ---------- admin page ---------- */

  let currentTab = 'overview';
  let sessionEmail = '';

  function setTabHash(tab) {
    const next = tab && tab !== 'overview' ? '#/admin/' + tab : '#/admin';
    if (location.hash !== next) {
      try { history.replaceState(null, '', next); } catch (_) { location.hash = next; }
    }
  }

  function normalizeTab(tab) {
    const id = String(tab || '').replace(/^\/+/, '');
    return TABS.some((x) => x.id === id) ? id : 'overview';
  }

  async function render(container, tab) {
    if (!container) return;
    currentTab = normalizeTab(tab);
    I18N.applyMeta(t('admin.pageTitle'));

    const account = ACC();
    if (!account || !account.isLoggedIn()) {
      container.innerHTML = `
        <section class="admin-page" id="admin-page">
          <header class="admin-hero">
            <p class="hero-kicker">${esc(t('admin.kicker'))}</p>
            <h1>${esc(t('admin.title'))}</h1>
            <p class="hero-intro">${esc(t('admin.needSignIn'))}</p>
          </header>
          <div class="card admin-signin-card" id="admin-signin-card"></div>
        </section>
      `;
      const host = document.getElementById('admin-signin-card');
      if (host && typeof window.__hymnBuildLoginPanel === 'function') {
        host.appendChild(window.__hymnBuildLoginPanel('#/admin'));
      } else {
        host.innerHTML = `<p class="muted">${esc(t('admin.needSignIn'))}</p>`;
      }
      return;
    }

    if (!account.isAdmin()) {
      container.innerHTML = `
        <section class="admin-page" id="admin-page">
          <header class="admin-hero">
            <p class="hero-kicker">${esc(t('admin.kicker'))}</p>
            <h1>${esc(t('admin.title'))}</h1>
          </header>
          <div class="notice-box admin-forbidden" role="status">${esc(t('admin.forbiddenHint'))}</div>
        </section>
      `;
      return;
    }

    container.innerHTML = `
      <section class="admin-page" id="admin-page">
        <header class="admin-hero">
          <p class="hero-kicker">${esc(t('admin.kicker'))}</p>
          <h1>${esc(t('admin.title'))}</h1>
          <p class="admin-session muted" id="admin-session-line">${esc(t('common.loading'))}</p>
        </header>
        <nav class="admin-tabs" role="tablist" aria-label="${esc(t('admin.tabsAria'))}">
          ${TABS.map((tabDef) => `
            <button type="button" class="admin-tab${tabDef.id === currentTab ? ' is-active' : ''}"
              role="tab" aria-selected="${tabDef.id === currentTab ? 'true' : 'false'}"
              data-admin-tab="${tabDef.id}" id="admin-tab-${tabDef.id}">${esc(t(tabDef.labelKey))}</button>
          `).join('')}
        </nav>
        <div class="admin-panel" id="admin-panel" role="tabpanel">${esc(t('common.loading'))}</div>
      </section>
    `;

    container.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-admin-tab');
        currentTab = id;
        setTabHash(id);
        container.querySelectorAll('[data-admin-tab]').forEach((b) => {
          const on = b.getAttribute('data-admin-tab') === id;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        loadTab(id);
      });
    });

    try {
      const sess = await account.ensureAdminSession(true);
      sessionEmail = (sess && sess.email) || '';
      const line = document.getElementById('admin-session-line');
      if (line) line.textContent = sessionEmail ? t('admin.signedInAs', { email: sessionEmail }) : t('admin.ready');
    } catch (err) {
      const line = document.getElementById('admin-session-line');
      if (line) line.textContent = errMsg(err);
      const panel = document.getElementById('admin-panel');
      if (panel && (err.status === 401 || err.status === 403)) {
        panel.innerHTML = `<div class="notice-box admin-forbidden" role="status">${esc(t('admin.forbiddenHint'))}</div>`;
        return;
      }
    }
    await loadTab(currentTab);
  }

  async function loadTab(id) {
    const panel = document.getElementById('admin-panel');
    if (!panel) return;
    panel.innerHTML = `<p class="muted">${esc(t('common.loading'))}</p>`;
    const runners = {
      overview: renderOverview,
      announcements: renderAnnouncements,
      submissions: renderSubmissions,
      users: renderUsers,
      projects: renderProjects,
      forum: renderForum,
      messages: renderMessages,
      reports: renderReports,
      ai: renderAi,
      audit: renderAudit
    };
    try {
      await (runners[id] || renderOverview)(panel);
    } catch (err) {
      panel.innerHTML = `<div class="notice-box" role="alert">${esc(errMsg(err))}</div>`;
    }
  }

  /* ---------- AI 模型設定 ---------- */

  const AI_PROVIDER_ORDER = ['gemini', 'openai', 'anthropic'];
  const AI_PROVIDER_LABEL = {
    gemini: 'Google Gemini',
    openai: 'OpenAI',
    anthropic: 'Anthropic Claude'
  };

  function aiProviderCatalog(data) {
    const listed = Array.isArray(data && data.providers) ? data.providers : [];
    return AI_PROVIDER_ORDER.map((id) => {
      const found = listed.find((p) => p && p.id === id);
      return { id, label: (found && found.label) || AI_PROVIDER_LABEL[id] };
    });
  }

  function aiSettingsView(data) {
    const raw = data && typeof data === 'object' ? data : {};
    const st = raw.settings && typeof raw.settings === 'object' ? raw.settings : raw;
    const map = st.providers && !Array.isArray(st.providers) && typeof st.providers === 'object' ? st.providers : null;
    const models = { gemini: '', openai: '', anthropic: '' };
    if (map) {
      AI_PROVIDER_ORDER.forEach((id) => {
        const entry = map[id];
        if (entry && typeof entry === 'object' && typeof entry.model === 'string') models[id] = entry.model;
        else if (typeof entry === 'string') models[id] = entry;
      });
    }
    const fill = (provider, model) => {
      if (!provider || models[provider] || typeof model !== 'string' || !model) return;
      if (AI_PROVIDER_ORDER.indexOf(provider) === -1) return;
      models[provider] = model;
    };
    if (st.translate) fill(st.translate.provider, st.translate.model);
    if (st.compose) fill(st.compose.provider, st.compose.model);
    if (Array.isArray(st.options)) st.options.forEach((o) => { if (o) fill(o.provider, o.model); });
    const pick = (route, fallback) => {
      const id = route && route.provider;
      return AI_PROVIDER_ORDER.indexOf(id) !== -1 ? id : fallback;
    };
    let cap = 10;
    if (map && st.paid_daily_cap != null && st.paid_daily_cap !== '') {
      const n = Number(st.paid_daily_cap);
      if (Number.isFinite(n)) cap = n;
    } else if (!map && st.user_daily_cap != null && st.user_daily_cap !== '') {
      const n = Number(st.user_daily_cap);
      if (Number.isFinite(n)) cap = n;
    } else if (st.paid_daily_cap != null && st.paid_daily_cap !== '') {
      const n = Number(st.paid_daily_cap);
      if (Number.isFinite(n)) cap = n;
    }
    return {
      enabled: Boolean(st.enabled),
      models,
      translateProvider: pick(st.translate, 'gemini'),
      composeProvider: pick(st.compose, 'gemini'),
      cap
    };
  }

  async function renderAi(panel) {
    const data = await api()('/llm');
    const view = aiSettingsView(data);
    const keys = data.keys || {};
    const providers = aiProviderCatalog(data);
    const provOpts = (sel) => providers.map((p) => `<option value="${esc(p.id)}"${p.id === sel ? ' selected' : ''}>${esc(p.label)}</option>`).join('');
    const providerHtml = (p) => `<div class="admin-ai-route" data-provider="${esc(p.id)}">
        <h3>${esc(p.label)}</h3>
        <div class="admin-ai-row">
          <label class="grow">${esc(t('admin.aiModel'))}<input type="text" data-field="model" value="${esc(view.models[p.id] || '')}" list="ai-models-${esc(p.id)}" placeholder="${esc(t('admin.aiModelPlaceholder'))}" autocomplete="off"></label>
          <datalist id="ai-models-${esc(p.id)}"></datalist>
        </div>
        <div class="admin-ai-row">
          <button type="button" class="btn btn-secondary btn-sm" data-list-models>${esc(t('admin.aiListModels'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" data-test>${esc(t('admin.aiTest'))}</button>
          <span class="muted small" data-out></span>
        </div>
      </div>`;
    panel.innerHTML = `
      <p class="muted">${esc(t('admin.aiIntro'))}</p>
      ${data.can_store_keys ? '' : `<div class="notice-box" role="alert">${esc(t('admin.aiNoSecret'))}</div>`}
      <h2 class="admin-subhead">${esc(t('admin.aiKeys'))}</h2>
      <div class="admin-list">
        ${providers.map((p) => {
          const k = keys[p.id] || {};
          return `<article class="admin-item" data-key-provider="${esc(p.id)}">
            <div class="admin-item-main">
              <h3>${esc(p.label)}</h3>
              <p class="muted small">${k.set ? esc(t('admin.aiKeySet', { last4: k.last4 || '', time: fmtTime(k.updated_at) })) : esc(t('admin.aiKeyNotSet'))}</p>
              <input type="password" class="admin-ai-key" autocomplete="off" placeholder="${esc(t('admin.aiKeyPlaceholder'))}">
              <span class="muted small" data-auto-out></span>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-primary" data-save-key>${esc(t('admin.aiSaveKey'))}</button>
              <button type="button" class="btn btn-secondary" data-auto-detect>${esc(t('admin.aiAutoDetect'))}</button>
              ${k.set ? `<button type="button" class="btn btn-danger" data-del-key>${esc(t('admin.delete'))}</button>` : ''}
            </div>
          </article>`;
        }).join('')}
      </div>
      <h2 class="admin-subhead">${esc(t('admin.aiRoutes'))}</h2>
      <label class="admin-ai-toggle"><input type="checkbox" id="ai-enabled"${view.enabled ? ' checked' : ''}> ${esc(t('admin.aiEnabled'))}</label>
      ${providers.map(providerHtml).join('')}
      <h2 class="admin-subhead">${esc(t('admin.aiDefault'))}</h2>
      <div class="admin-ai-row">
        <label>${esc(t('admin.aiTranslate'))}<select id="ai-default-translate">${provOpts(view.translateProvider)}</select></label>
        <label>${esc(t('admin.aiCompose'))}<select id="ai-default-compose">${provOpts(view.composeProvider)}</select></label>
      </div>
      <div class="admin-ai-row">
        <label>${esc(t('admin.aiCap'))}<input type="number" id="ai-cap" min="0" max="100000" step="1" value="${esc(String(view.cap))}"></label>
      </div>
      <p class="muted small">${esc(t('admin.aiFree', { model: data.free_model || '' }))}</p>
      <div class="admin-ai-row"><button type="button" class="btn btn-primary" id="ai-save">${esc(t('admin.aiSave'))}</button><span class="muted small" id="ai-save-out"></span></div>
    `;

    panel.querySelectorAll('[data-key-provider]').forEach((card) => {
      const provider = card.getAttribute('data-key-provider');
      const saveBtn = card.querySelector('[data-save-key]');
      const input = card.querySelector('.admin-ai-key');
      saveBtn.addEventListener('click', async () => {
        const key = input.value.trim();
        if (!key) { input.focus(); return; }
        saveBtn.disabled = true;
        try {
          await api()('/llm/keys/' + encodeURIComponent(provider), { method: 'PUT', body: { key } });
          input.value = '';
          await renderAi(panel);
        } catch (err) {
          alert(errMsg(err));
          saveBtn.disabled = false;
        }
      });
      const wireDelete = (delBtn) => delBtn.addEventListener('click', async () => {
        if (!window.confirm(t('admin.aiConfirmDeleteKey'))) return;
        delBtn.disabled = true;
        try {
          await api()('/llm/keys/' + encodeURIComponent(provider), { method: 'DELETE' });
          await renderAi(panel);
        } catch (err) {
          alert(errMsg(err));
          delBtn.disabled = false;
        }
      });
      const delBtn = card.querySelector('[data-del-key]');
      if (delBtn) wireDelete(delBtn);

      const autoBtn = card.querySelector('[data-auto-detect]');
      const autoOut = card.querySelector('[data-auto-out]');
      let keySet = Boolean((keys[provider] || {}).set);
      autoBtn.addEventListener('click', async () => {
        const newKey = input.value.trim();
        if (!newKey && !keySet) { autoOut.textContent = t('admin.aiAutoNeedKey'); input.focus(); return; }
        autoBtn.disabled = true;
        try {
          if (newKey) {
            // 先存新金鑰；輸入框空白時沿用已存金鑰，絕不以空值覆蓋
            let saved;
            try {
              saved = await api()('/llm/keys/' + encodeURIComponent(provider), { method: 'PUT', body: { key: newKey } });
            } catch (err) {
              autoOut.textContent = t('admin.aiAutoDetectFail', { msg: errMsg(err) });
              return;
            }
            input.value = '';
            keySet = true;
            // 只更新這張卡片的狀態文字，不重繪，以免清掉偵測結果與已填入的模型欄
            const status = card.querySelector('.admin-item-main > p');
            if (status) status.textContent = t('admin.aiKeySet', { last4: (saved && saved.last4) || '', time: fmtTime(saved && saved.updated_at) });
            if (!card.querySelector('[data-del-key]')) {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'btn btn-danger';
              btn.setAttribute('data-del-key', '');
              btn.textContent = t('admin.delete');
              card.querySelector('.admin-item-actions').appendChild(btn);
              wireDelete(btn);
            }
          }
          autoOut.textContent = t('admin.aiAutoDetecting');
          const res = await api()('/llm/auto-detect', { method: 'POST', body: { provider } });
          if (res.ok && res.model) {
            const box = panel.querySelector(`.admin-ai-route[data-provider="${provider}"]`);
            if (box) box.querySelector('[data-field="model"]').value = res.model;
            const dl = document.getElementById('ai-models-' + provider);
            if (dl && !Array.from(dl.options).some((o) => o.value === res.model)) {
              const opt = document.createElement('option');
              opt.value = res.model;
              dl.appendChild(opt);
            }
            autoOut.textContent = t('admin.aiAutoDetectOk', { model: res.model, ms: res.elapsed_ms || 0 });
          } else {
            const tried = (res.tried || []).map((x) => x.model).filter(Boolean);
            autoOut.textContent = t('admin.aiAutoDetectFail', { msg: res.error || '' })
              + (tried.length ? t('admin.aiAutoTried', { list: tried.join(', ') }) : '');
          }
        } catch (err) {
          autoOut.textContent = t('admin.aiAutoDetectFail', { msg: errMsg(err) });
        } finally {
          autoBtn.disabled = false;
        }
      });
    });

    panel.querySelectorAll('.admin-ai-route').forEach((box) => {
      const provider = box.getAttribute('data-provider');
      const out = box.querySelector('[data-out]');
      const model = () => box.querySelector('[data-field="model"]').value.trim();
      box.querySelector('[data-list-models]').addEventListener('click', async (ev) => {
        const btn = ev.currentTarget;
        btn.disabled = true;
        out.textContent = t('common.loading');
        try {
          const res = await api()('/llm/models?provider=' + encodeURIComponent(provider));
          const dl = document.getElementById('ai-models-' + provider);
          dl.innerHTML = (res.models || []).map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');
          out.textContent = t('admin.aiModelsLoaded', { n: (res.models || []).length });
          box.querySelector('[data-field="model"]').focus();
        } catch (err) {
          out.textContent = errMsg(err);
        } finally {
          btn.disabled = false;
        }
      });
      box.querySelector('[data-test]').addEventListener('click', async (ev) => {
        const btn = ev.currentTarget;
        if (!model()) { box.querySelector('[data-field="model"]').focus(); return; }
        btn.disabled = true;
        out.textContent = t('admin.aiTesting');
        try {
          const res = await api()('/llm/test', { method: 'POST', body: { provider, model: model() } });
          out.textContent = res.ok
            ? t('admin.aiTestOk', { sec: ((res.elapsed_ms || 0) / 1000).toFixed(1), sample: res.sample || '' })
            : t('admin.aiTestFail', { msg: res.error || '' });
        } catch (err) {
          out.textContent = errMsg(err);
        } finally {
          btn.disabled = false;
        }
      });
    });

    document.getElementById('ai-save').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const outEl = document.getElementById('ai-save-out');
      const modelOf = (id) => {
        const box = panel.querySelector(`.admin-ai-route[data-provider="${id}"]`);
        return box ? box.querySelector('[data-field="model"]').value.trim() : '';
      };
      const providerModels = {};
      AI_PROVIDER_ORDER.forEach((id) => { providerModels[id] = { model: modelOf(id) }; });
      const translateId = document.getElementById('ai-default-translate').value;
      const composeId = document.getElementById('ai-default-compose').value;
      const capRaw = document.getElementById('ai-cap').value.trim();
      const paidDailyCap = capRaw === '' ? 10 : Number(capRaw);
      btn.disabled = true;
      try {
        await api()('/llm', {
          method: 'POST',
          body: {
            enabled: document.getElementById('ai-enabled').checked,
            paid_daily_cap: paidDailyCap,
            providers: providerModels,
            translate: { provider: translateId, model: providerModels[translateId] ? providerModels[translateId].model : '' },
            compose: { provider: composeId, model: providerModels[composeId] ? providerModels[composeId].model : '' }
          }
        });
        outEl.textContent = t('admin.aiSaved');
      } catch (err) {
        outEl.textContent = errMsg(err);
      } finally {
        btn.disabled = false;
      }
    });
  }

  function api() {
    return ACC().adminApi.bind(ACC());
  }

  /* ---------- overview ---------- */

  async function renderOverview(panel) {
    const stats = await api()('/stats');
    const corpus = stats.corpus || {};
    const jobs = stats.jobs_24h || {};
    const cards = [
      ['admin.statUsers', stats.users],
      ['admin.statBanned', stats.banned],
      ['admin.statProjects', stats.projects],
      ['admin.statPublic', stats.public_projects],
      ['admin.statForum', stats.forum_items],
      ['admin.statReports', stats.open_reports],
      ['admin.statPending', stats.pending_submissions],
      ['admin.statAnnouncements', stats.active_announcements]
    ];
    const corpusCards = [
      ['admin.corpusIsaiah', corpus.isaiah_pairs],
      ['admin.corpusLexicon', corpus.lexicon_terms],
      ['admin.corpusOfficial', corpus.official_line_refs]
    ];
    const usage = Array.isArray(stats.daily_usage) ? stats.daily_usage : [];
    panel.innerHTML = `
      <div class="admin-stat-grid" id="admin-stat-grid">
        ${cards.map(([key, val]) => `<div class="admin-stat-card"><p class="admin-stat-label">${esc(t(key))}</p><p class="admin-stat-value">${esc(fmtNum(val))}</p></div>`).join('')}
      </div>
      <h2 class="admin-subhead">${esc(t('admin.corpusHeading'))}</h2>
      <div class="admin-stat-grid admin-corpus-grid">
        ${corpusCards.map(([key, val]) => `<div class="admin-stat-card"><p class="admin-stat-label">${esc(t(key))}</p><p class="admin-stat-value">${esc(fmtNum(val))}</p></div>`).join('')}
      </div>
      <h2 class="admin-subhead">${esc(t('admin.jobsHeading'))}</h2>
      <p class="muted">${esc(t('admin.jobs24h', { total: fmtNum(jobs.total), done: fmtNum(jobs.done), error: fmtNum(jobs.error), running: fmtNum(jobs.running) }))}</p>
      ${usage.length ? `<h2 class="admin-subhead">${esc(t('admin.usageHeading'))}</h2>
        <ul class="admin-usage-list">${usage.map((row) => `<li><span>${esc(row.date || '')}</span><strong>${esc(fmtNum(row.count))}</strong></li>`).join('')}</ul>` : ''}
    `;
  }

  /* ---------- announcements ---------- */

  function announcementFormHtml(item) {
    const a = item || {};
    const expires = a.expires_at ? new Date(typeof a.expires_at === 'number' ? a.expires_at : a.expires_at).toISOString().slice(0, 16) : '';
    return `
      <form class="admin-form" id="announce-form" data-id="${esc(a.id || '')}">
        <label>${esc(t('admin.fieldTitle'))}<input name="title" type="text" maxlength="200" required value="${esc(a.title || '')}"></label>
        <label>${esc(t('admin.fieldBody'))}<textarea name="body" rows="5" required>${esc(a.body || '')}</textarea></label>
        <div class="admin-form-row">
          <label>${esc(t('admin.fieldLevel'))}
            <select name="level">
              <option value="info"${a.level === 'info' || !a.level ? ' selected' : ''}>${esc(t('admin.level.info'))}</option>
              <option value="notice"${a.level === 'notice' ? ' selected' : ''}>${esc(t('admin.level.notice'))}</option>
              <option value="warning"${a.level === 'warning' ? ' selected' : ''}>${esc(t('admin.level.warning'))}</option>
            </select>
          </label>
          <label class="admin-check"><input name="active" type="checkbox"${a.active === false || a.active === 0 ? '' : ' checked'}> ${esc(t('admin.fieldActive'))}</label>
          <label>${esc(t('admin.fieldExpires'))}<input name="expires_at" type="datetime-local" value="${esc(expires)}"></label>
        </div>
        <div class="admin-form-actions">
          <button type="submit" class="btn btn-primary">${esc(a.id ? t('admin.save') : t('admin.create'))}</button>
          ${a.id ? `<button type="button" class="btn btn-secondary" id="announce-cancel">${esc(t('admin.cancel'))}</button>` : ''}
        </div>
      </form>
    `;
  }

  function formPayload(form) {
    const title = form.title.value.trim();
    const body = form.body.value.trim();
    const level = form.level.value;
    const active = form.active.checked;
    const expRaw = form.expires_at.value;
    const payload = { title, body, level, active };
    payload.expires_at = expRaw ? new Date(expRaw).toISOString() : null;
    return payload;
  }

  async function renderAnnouncements(panel) {
    const data = await api()('/announcements');
    const items = Array.isArray(data.items) ? data.items : [];
    panel.innerHTML = `
      <h2 class="admin-subhead">${esc(t('admin.createAnnouncement'))}</h2>
      <div id="announce-form-host">${announcementFormHtml(null)}</div>
      <h2 class="admin-subhead">${esc(t('admin.existingAnnouncements'))}</h2>
      <div class="admin-list" id="announce-list">
        ${items.length ? items.map((item) => `
          <article class="admin-item" data-id="${esc(item.id)}">
            <div class="admin-item-main">
              <p class="admin-item-kicker">${esc(levelLabel(item.level))} · ${item.active ? esc(t('admin.active')) : esc(t('admin.inactive'))}${item.expires_at ? ' · ' + esc(fmtTime(item.expires_at)) : ''}</p>
              <h3>${esc(item.title || '')}</h3>
              <p>${esc((item.body || '').slice(0, 240))}</p>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-secondary" data-edit="${esc(item.id)}">${esc(t('admin.edit'))}</button>
              <button type="button" class="btn btn-secondary" data-toggle="${esc(item.id)}" data-active="${item.active ? '1' : '0'}">${esc(item.active ? t('admin.deactivate') : t('admin.activate'))}</button>
              <button type="button" class="btn btn-danger" data-del="${esc(item.id)}">${esc(t('admin.delete'))}</button>
            </div>
          </article>
        `).join('') : `<p class="muted">${esc(t('admin.empty'))}</p>`}
      </div>
    `;
    bindAnnouncementForm(panel, null);
    panel.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit');
        const item = items.find((x) => x.id === id);
        const host = document.getElementById('announce-form-host');
        if (host && item) {
          host.innerHTML = announcementFormHtml(item);
          bindAnnouncementForm(panel, item);
          host.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
    panel.querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-toggle');
        const active = btn.getAttribute('data-active') !== '1';
        btn.disabled = true;
        try {
          await api()('/announcements/' + encodeURIComponent(id), { method: 'PATCH', body: { active } });
          await renderAnnouncements(panel);
        } catch (err) {
          alert(errMsg(err));
          btn.disabled = false;
        }
      });
    });
    panel.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm(t('admin.confirmDelete'))) return;
        const id = btn.getAttribute('data-del');
        btn.disabled = true;
        try {
          await api()('/announcements/' + encodeURIComponent(id), { method: 'DELETE' });
          await renderAnnouncements(panel);
        } catch (err) {
          alert(errMsg(err));
          btn.disabled = false;
        }
      });
    });
  }

  function bindAnnouncementForm(panel, existing) {
    const form = document.getElementById('announce-form');
    if (!form) return;
    const cancel = document.getElementById('announce-cancel');
    if (cancel) cancel.addEventListener('click', () => renderAnnouncements(panel));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const payload = formPayload(form);
      if (!payload.title || !payload.body) return;
      const submit = form.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      try {
        if (existing && existing.id) {
          await api()('/announcements/' + encodeURIComponent(existing.id), { method: 'PATCH', body: payload });
        } else {
          await api()('/announcements', { method: 'POST', body: payload });
        }
        await renderAnnouncements(panel);
      } catch (err) {
        alert(errMsg(err));
        if (submit) submit.disabled = false;
      }
    });
  }

  /* ---------- submissions ---------- */

  async function renderSubmissions(panel, status) {
    const st = status || 'pending';
    const data = await api()('/submissions?status=' + encodeURIComponent(st));
    const items = Array.isArray(data.items) ? data.items : [];
    const filters = ['pending', 'approved', 'rejected', 'all'];
    panel.innerHTML = `
      <div class="admin-filters" role="group" aria-label="${esc(t('admin.filterStatus'))}">
        ${filters.map((s) => `<button type="button" class="btn ${s === st ? 'btn-primary' : 'btn-secondary'}" data-status="${s}">${esc(t('admin.review.' + s))}</button>`).join('')}
      </div>
      <div class="admin-list">
        ${items.length ? items.map((item) => `
          <article class="admin-item">
            <div class="admin-item-main">
              <p class="admin-item-kicker">${esc(item.review_status || '')} · ${esc(item.visibility || '')} · ${esc(item.owner_nickname || item.user_id || '')}</p>
              <h3>${esc(item.title_zh || item.title_en || item.title || t('admin.untitled'))}</h3>
              <p class="muted small">${esc(item.hymn_no || '')} ${esc(kindDirLabel(item))} · ${esc(fmtTime(item.updated_at))}</p>
              ${item.review_note ? `<p>${esc(t('admin.note'))}：${esc(item.review_note)}</p>` : ''}
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-primary" data-approve="${esc(item.id)}">${esc(t('admin.approve'))}</button>
              <button type="button" class="btn btn-danger" data-reject="${esc(item.id)}">${esc(t('admin.reject'))}</button>
            </div>
          </article>
        `).join('') : `<p class="muted">${esc(t('admin.empty'))}</p>`}
      </div>
    `;
    panel.querySelectorAll('[data-status]').forEach((btn) => {
      btn.addEventListener('click', () => renderSubmissions(panel, btn.getAttribute('data-status')));
    });
    async function review(id, action) {
      const note = window.prompt(t(action === 'approve' ? 'admin.approveNote' : 'admin.rejectNote'), '') || '';
      try {
        await api()('/submissions/' + encodeURIComponent(id) + '/' + action, { method: 'POST', body: { note } });
        await renderSubmissions(panel, st);
      } catch (err) {
        alert(errMsg(err));
      }
    }
    panel.querySelectorAll('[data-approve]').forEach((btn) => {
      btn.addEventListener('click', () => review(btn.getAttribute('data-approve'), 'approve'));
    });
    panel.querySelectorAll('[data-reject]').forEach((btn) => {
      btn.addEventListener('click', () => review(btn.getAttribute('data-reject'), 'reject'));
    });
  }

  /* ---------- users ---------- */

  async function renderUsers(panel, q, page) {
    const query = q == null ? '' : q;
    const pg = page || 1;
    const data = await api()('/users?page=' + pg + (query ? '&q=' + encodeURIComponent(query) : ''));
    const items = Array.isArray(data.items) ? data.items : [];
    panel.innerHTML = `
      <form class="admin-search" id="user-search">
        <input type="search" name="q" value="${esc(query)}" placeholder="${esc(t('admin.searchUsers'))}" aria-label="${esc(t('admin.searchUsers'))}">
        <button type="submit" class="btn btn-secondary">${esc(t('admin.search'))}</button>
      </form>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr>
            <th>${esc(t('admin.colName'))}</th>
            <th>${esc(t('admin.colProvider'))}</th>
            <th>${esc(t('admin.colRole'))}</th>
            <th>${esc(t('admin.colProjects'))}</th>
            <th>${esc(t('admin.colStatus'))}</th>
            <th></th>
          </tr></thead>
          <tbody>
            ${items.map((u) => `
              <tr>
                <td>${esc(u.nickname || u.display_name || u.id)}</td>
                <td>${esc(u.provider || '')}</td>
                <td>${esc(u.role || 'user')}</td>
                <td>${esc(fmtNum(u.project_count))}</td>
                <td>${u.deleted_at ? esc(t('admin.deleted')) : (u.banned ? esc(t('admin.banned')) : esc(t('admin.active')))}</td>
                <td>${u.deleted_at ? '' : `<button type="button" class="btn btn-secondary" data-ban="${esc(u.id)}" data-banned="${u.banned ? '1' : '0'}">${esc(u.banned ? t('admin.unban') : t('admin.ban'))}</button>`}</td>
              </tr>
            `).join('') || `<tr><td colspan="6" class="muted">${esc(t('admin.empty'))}</td></tr>`}
          </tbody>
        </table>
      </div>
      ${pagerHtml(data.page || pg, data.has_more)}
    `;
    const form = document.getElementById('user-search');
    if (form) form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      renderUsers(panel, form.q.value.trim(), 1);
    });
    bindPager(panel, (next) => renderUsers(panel, query, next), pg);
    panel.querySelectorAll('[data-ban]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-ban');
        const banned = btn.getAttribute('data-banned') === '1';
        let body = {};
        if (!banned) {
          const reason = window.prompt(t('admin.banReason'), '');
          if (reason == null) return;
          body = { reason: reason.trim() };
        }
        btn.disabled = true;
        try {
          await api()('/users/' + encodeURIComponent(id) + (banned ? '/unban' : '/ban'), { method: 'POST', body });
          await renderUsers(panel, query, pg);
        } catch (err) {
          alert(errMsg(err));
          btn.disabled = false;
        }
      });
    });
  }

  /* ---------- projects ---------- */

  async function renderProjects(panel, state) {
    const st = state || { visibility: 'public', q: '', page: 1, detail: null };
    if (st.detail) {
      const row = await api()('/projects/' + encodeURIComponent(st.detail));
      panel.innerHTML = `
        <p><button type="button" class="btn btn-secondary" id="proj-back">${esc(t('admin.back'))}</button></p>
        <article class="admin-detail card">
          <p class="admin-item-kicker">${esc(row.visibility || '')} · ${esc(row.status || '')} · ${row.hidden_by_admin ? esc(t('admin.hidden')) : esc(t('admin.visible'))}</p>
          <h2>${esc(row.title_zh || row.title_en || row.title || '')}</h2>
          <p>${esc(t('admin.owner'))}：${esc(row.owner_nickname || row.user_id || '')}</p>
          <p class="muted">${esc(row.hymn_no || '')} ${esc(kindDirLabel(row))} · ${esc(fmtTime(row.updated_at))}</p>
          <pre class="admin-json">${esc(JSON.stringify(row.data || {}, null, 2).slice(0, 4000))}</pre>
          <div class="admin-item-actions">
            <button type="button" class="btn btn-secondary" id="proj-hide">${esc(row.hidden_by_admin ? t('admin.unhide') : t('admin.hide'))}</button>
          </div>
        </article>
      `;
      document.getElementById('proj-back').addEventListener('click', () => {
        st.detail = null;
        renderProjects(panel, st);
      });
      document.getElementById('proj-hide').addEventListener('click', async () => {
        const action = row.hidden_by_admin ? 'unhide' : 'hide';
        try {
          await api()('/projects/' + encodeURIComponent(row.id) + '/' + action, { method: 'POST', body: {} });
          renderProjects(panel, st);
        } catch (err) {
          alert(errMsg(err));
        }
      });
      return;
    }
    const vis = st.visibility === 'all' ? '' : st.visibility;
    const qs = new URLSearchParams({ page: String(st.page || 1) });
    if (vis) qs.set('visibility', vis);
    if (st.q) qs.set('q', st.q);
    const data = await api()('/projects?' + qs.toString());
    const items = Array.isArray(data.items) ? data.items : [];
    panel.innerHTML = `
      <form class="admin-search" id="proj-search">
        <select name="visibility">
          <option value="public"${st.visibility === 'public' ? ' selected' : ''}>${esc(t('admin.visPublic'))}</option>
          <option value="private"${st.visibility === 'private' ? ' selected' : ''}>${esc(t('admin.visPrivate'))}</option>
          <option value="all"${st.visibility === 'all' ? ' selected' : ''}>${esc(t('common.all'))}</option>
        </select>
        <input type="search" name="q" value="${esc(st.q || '')}" placeholder="${esc(t('admin.searchProjects'))}">
        <button type="submit" class="btn btn-secondary">${esc(t('admin.search'))}</button>
      </form>
      <div class="admin-list">
        ${items.length ? items.map((item) => `
          <article class="admin-item">
            <div class="admin-item-main">
              <p class="admin-item-kicker">${esc(item.visibility || '')} · ${esc(item.status || '')} · ${item.hidden_by_admin ? esc(t('admin.hidden')) : esc(t('admin.visible'))} · ${esc(item.owner_nickname || '')}</p>
              <h3>${esc(item.title_zh || item.title_en || item.title || t('admin.untitled'))}</h3>
              <p class="muted small">${esc(item.hymn_no || '')} ${esc(kindDirLabel(item))} · ${esc(fmtTime(item.updated_at))}</p>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-secondary" data-view="${esc(item.id)}">${esc(t('admin.view'))}</button>
              <button type="button" class="btn btn-secondary" data-hide="${esc(item.id)}" data-hidden="${item.hidden_by_admin ? '1' : '0'}">${esc(item.hidden_by_admin ? t('admin.unhide') : t('admin.hide'))}</button>
            </div>
          </article>
        `).join('') : `<p class="muted">${esc(t('admin.empty'))}</p>`}
      </div>
      ${pagerHtml(data.page || st.page, data.has_more)}
    `;
    const form = document.getElementById('proj-search');
    if (form) form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      renderProjects(panel, { visibility: form.visibility.value, q: form.q.value.trim(), page: 1 });
    });
    bindPager(panel, (next) => renderProjects(panel, Object.assign({}, st, { page: next })), st.page || 1);
    panel.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => renderProjects(panel, Object.assign({}, st, { detail: btn.getAttribute('data-view') })));
    });
    panel.querySelectorAll('[data-hide]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-hide');
        const hidden = btn.getAttribute('data-hidden') === '1';
        try {
          await api()('/projects/' + encodeURIComponent(id) + (hidden ? '/unhide' : '/hide'), { method: 'POST', body: {} });
          await renderProjects(panel, st);
        } catch (err) {
          alert(errMsg(err));
        }
      });
    });
  }

  /* ---------- forum ---------- */

  async function renderForum(panel, page) {
    const pg = page || 1;
    const data = await api()('/forum?page=' + pg);
    const items = Array.isArray(data.items) ? data.items : [];
    panel.innerHTML = `
      <div class="admin-list">
        ${items.length ? items.map((item) => `
          <article class="admin-item">
            <div class="admin-item-main">
              <p class="admin-item-kicker">${esc(item.kind || '')} · ${item.hidden_by_admin ? esc(t('admin.hidden')) : esc(t('admin.visible'))}${item.deleted ? ' · ' + esc(t('admin.deleted')) : ''}</p>
              <h3>${esc(item.title || (item.body_md || '').slice(0, 80) || t('admin.untitled'))}</h3>
              <p class="muted small">${esc(fmtTime(item.created_at))}</p>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-secondary" data-hide="${esc(item.id)}" data-hidden="${item.hidden_by_admin ? '1' : '0'}">${esc(item.hidden_by_admin ? t('admin.unhide') : t('admin.hide'))}</button>
              <button type="button" class="btn btn-danger" data-del="${esc(item.id)}">${esc(t('admin.delete'))}</button>
            </div>
          </article>
        `).join('') : `<p class="muted">${esc(t('admin.empty'))}</p>`}
      </div>
      ${pagerHtml(data.page || pg, data.has_more)}
    `;
    bindPager(panel, (next) => renderForum(panel, next), pg);
    panel.querySelectorAll('[data-hide]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-hide');
        const hidden = btn.getAttribute('data-hidden') === '1';
        try {
          await api()('/forum/' + encodeURIComponent(id) + (hidden ? '/unhide' : '/hide'), { method: 'POST', body: {} });
          await renderForum(panel, pg);
        } catch (err) {
          alert(errMsg(err));
        }
      });
    });
    panel.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm(t('admin.confirmDelete'))) return;
        try {
          await api()('/forum/' + encodeURIComponent(btn.getAttribute('data-del')) + '/delete', { method: 'POST', body: {} });
          await renderForum(panel, pg);
        } catch (err) {
          alert(errMsg(err));
        }
      });
    });
  }

  /* ---------- messages ---------- */

  async function renderMessages(panel, state) {
    const st = state || { page: 1, thread: null };
    if (st.thread) {
      const data = await api()('/messages/threads/' + encodeURIComponent(st.thread));
      const msgs = Array.isArray(data.messages) ? data.messages : [];
      panel.innerHTML = `
        <p><button type="button" class="btn btn-secondary" id="msg-back">${esc(t('admin.back'))}</button></p>
        <div class="admin-list">
          ${msgs.map((m) => `
            <article class="admin-item">
              <div class="admin-item-main">
                <p class="admin-item-kicker">${esc(m.sender_id || '')} · ${esc(fmtTime(m.created_at))}${m.hidden_by_admin ? ' · ' + esc(t('admin.hidden')) : ''}</p>
                <p>${esc(m.body || '')}</p>
              </div>
              ${m.hidden_by_admin ? '' : `<div class="admin-item-actions"><button type="button" class="btn btn-secondary" data-hide-msg="${esc(m.id)}">${esc(t('admin.hide'))}</button></div>`}
            </article>
          `).join('') || `<p class="muted">${esc(t('admin.empty'))}</p>`}
        </div>
      `;
      document.getElementById('msg-back').addEventListener('click', () => renderMessages(panel, { page: st.page }));
      panel.querySelectorAll('[data-hide-msg]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api()('/messages/' + encodeURIComponent(btn.getAttribute('data-hide-msg')) + '/hide', { method: 'POST', body: {} });
            await renderMessages(panel, st);
          } catch (err) {
            alert(errMsg(err));
          }
        });
      });
      return;
    }
    const data = await api()('/messages/threads?page=' + (st.page || 1));
    const items = Array.isArray(data.items) ? data.items : (Array.isArray(data.threads) ? data.threads : []);
    panel.innerHTML = `
      <div class="admin-list">
        ${items.length ? items.map((th) => `
          <article class="admin-item">
            <div class="admin-item-main">
              <h3>${esc(th.id)}</h3>
              <p class="muted small">${esc(th.user_a || '')} · ${esc(th.user_b || '')} · ${esc(fmtTime(th.last_message_at || th.updated_at || th.created_at))}</p>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="btn btn-secondary" data-thread="${esc(th.id)}">${esc(t('admin.view'))}</button>
            </div>
          </article>
        `).join('') : `<p class="muted">${esc(t('admin.empty'))}</p>`}
      </div>
      ${pagerHtml(data.page || st.page, data.has_more)}
    `;
    bindPager(panel, (next) => renderMessages(panel, { page: next }), st.page || 1);
    panel.querySelectorAll('[data-thread]').forEach((btn) => {
      btn.addEventListener('click', () => renderMessages(panel, { page: st.page, thread: btn.getAttribute('data-thread') }));
    });
  }

  /* ---------- reports ---------- */

  async function renderReports(panel, page) {
    const pg = page || 1;
    const data = await api()('/reports?page=' + pg);
    const items = Array.isArray(data.items) ? data.items : [];
    panel.innerHTML = `
      <div class="admin-list">
        ${items.length ? items.map((item) => `
          <article class="admin-item">
            <div class="admin-item-main">
              <p class="admin-item-kicker">${esc(item.kind || '')} · ${esc(item.status || '')} · ${esc(fmtTime(item.created_at))}</p>
              <p>${esc(item.reason || '')}</p>
              <p class="muted small">${esc(t('admin.target'))}：${esc(item.target_id || '')}</p>
            </div>
            ${item.status === 'open' ? `<div class="admin-item-actions">
              <button type="button" class="btn btn-primary" data-resolve="${esc(item.id)}" data-status="resolved">${esc(t('admin.resolve'))}</button>
              <button type="button" class="btn btn-secondary" data-resolve="${esc(item.id)}" data-status="dismissed">${esc(t('admin.dismiss'))}</button>
            </div>` : ''}
          </article>
        `).join('') : `<p class="muted">${esc(t('admin.empty'))}</p>`}
      </div>
      ${pagerHtml(data.page || pg, data.has_more)}
    `;
    bindPager(panel, (next) => renderReports(panel, next), pg);
    panel.querySelectorAll('[data-resolve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const status = btn.getAttribute('data-status');
        const note = window.prompt(t('admin.resolveNote'), '') || '';
        try {
          await api()('/reports/' + encodeURIComponent(btn.getAttribute('data-resolve')) + '/resolve', {
            method: 'POST',
            body: { status, note }
          });
          await renderReports(panel, pg);
        } catch (err) {
          alert(errMsg(err));
        }
      });
    });
  }

  /* ---------- audit ---------- */

  async function renderAudit(panel, page) {
    const pg = page || 1;
    const data = await api()('/audit?page=' + pg);
    const items = Array.isArray(data.items) ? data.items : [];
    panel.innerHTML = `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr>
            <th>${esc(t('admin.colTime'))}</th>
            <th>${esc(t('admin.colAdmin'))}</th>
            <th>${esc(t('admin.colAction'))}</th>
            <th>${esc(t('admin.colTarget'))}</th>
            <th>${esc(t('admin.colDetail'))}</th>
          </tr></thead>
          <tbody>
            ${items.map((row) => `
              <tr>
                <td>${esc(fmtTime(row.created_at))}</td>
                <td>${esc(row.admin_email || '')}</td>
                <td>${esc(row.action || '')}</td>
                <td>${esc((row.target_kind || '') + (row.target_id ? ' ' + row.target_id : ''))}</td>
                <td>${esc(row.detail || '')}</td>
              </tr>
            `).join('') || `<tr><td colspan="5" class="muted">${esc(t('admin.empty'))}</td></tr>`}
          </tbody>
        </table>
      </div>
      ${pagerHtml(data.page || pg, data.has_more)}
    `;
    bindPager(panel, (next) => renderAudit(panel, next), pg);
  }

  function pagerHtml(page, hasMore) {
    const p = Number(page) || 1;
    if (p <= 1 && !hasMore) return '';
    return `<div class="admin-pager">
      <button type="button" class="btn btn-secondary" data-page="prev"${p <= 1 ? ' disabled' : ''}>${esc(t('common.prevPage'))}</button>
      <span class="muted">${esc(t('admin.page', { n: p }))}</span>
      <button type="button" class="btn btn-secondary" data-page="next"${hasMore ? '' : ' disabled'}>${esc(t('common.nextPage') === 'common.nextPage' ? (I18N.isEnglish() ? 'Next' : '下一頁') : t('common.nextPage'))}</button>
    </div>`;
  }

  function bindPager(panel, go, page) {
    const prev = panel.querySelector('[data-page="prev"]');
    const next = panel.querySelector('[data-page="next"]');
    if (prev) prev.addEventListener('click', () => { if (page > 1) go(page - 1); });
    if (next) next.addEventListener('click', () => go(page + 1));
  }

  window.HymnAdmin = {
    render,
    mountHomeAnnouncements,
    normalizeTab
  };
})();
