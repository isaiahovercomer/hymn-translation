(function () {
  'use strict';

  const I18N = window.__hymnI18n || {
    getLang: () => 'zh-Hant',
    setLang: (l) => l,
    t: (k) => k,
    isEnglish: () => false,
    parallelPair: (zh, en) => [zh, en],
    onChange: () => () => {},
    applyMeta: (p) => { document.title = p ? `${p} — 主恢復詩歌翻譯與創作平台` : '主恢復詩歌翻譯與創作平台'; },
    updateStaticChrome: () => {},
    getTourSteps: () => [],
    getGuideSections: () => [],
    getGuideSectionsHtml: () => ''
  };
  const t = I18N.t;
  const isEnglish = I18N.isEnglish;
  const parallelPair = I18N.parallelPair;
  const CONFIG = window.HYMN_CONFIG || {};
  const API_BASE = CONFIG.API_BASE || 'https://hymn-translation-api.isaiah-overcomer.workers.dev';
  const ADMIN_URL = CONFIG.ADMIN_URL || (API_BASE + '/admin/');
  const SUBMIT_EMAIL = String(CONFIG.SUBMIT_EMAIL || '').trim();
  const ACC = window.HymnAccount;
  const MARKS = window.HymnMarks;
  const appEl = document.getElementById('app');
  const navEl = document.getElementById('site-nav');

  const cache = {
    json: new Map(),
    text: new Map(),
    hymnIndexByKey: null,
    booksLookup: null
  };
  let corpusStatsSeq = 0;

  function fetchStatic(path) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    return fetch(path, { signal: controller.signal }).finally(() => clearTimeout(timer));
  }

  async function fetchJson(path) {
    if (cache.json.has(path)) return cache.json.get(path);
    const p = fetchStatic(path).then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
    cache.json.set(path, p);
    try {
      return await p;
    } catch (err) {
      cache.json.delete(path);
      throw err;
    }
  }

  async function fetchText(path) {
    if (cache.text.has(path)) return cache.text.get(path);
    const p = fetchStatic(path).then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    });
    cache.text.set(path, p);
    try {
      return await p;
    } catch (err) {
      cache.text.delete(path);
      throw err;
    }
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
    return Number(n || 0).toLocaleString(isEnglish() ? 'en-US' : 'zh-Hant-TW');
  }

  function formatTaipeiTime(isoStr) {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return String(isoStr);
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Taipei',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(d);
      const map = {};
      for (const p of parts) map[p.type] = p.value;
      const hh = map.hour === '24' ? '00' : map.hour;
      return `${map.year}-${map.month}-${map.day} ${hh}:${map.minute}${t('common.taipeiTimeSuffix')}`;
    } catch (_) {
      return String(isoStr);
    }
  }

  function formatLocalTime(isoStr) {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return String(isoStr);
      return new Intl.DateTimeFormat(isEnglish() ? 'en-US' : 'zh-Hant-TW', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }).format(d);
    } catch (_) {
      return String(isoStr);
    }
  }

  function envelopeSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 7l10 7 10-7"/></svg>';
  }

  function openModal(opts) {
    const o = opts || {};
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const backdrop = document.createElement('div');
    backdrop.className = 'hymn-modal-backdrop';
    const modal = document.createElement('div');
    modal.className = 'hymn-modal' + (o.wide ? ' hymn-modal-wide' : '');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    const titleId = 'modal-title-' + Math.random().toString(36).slice(2, 8);
    modal.setAttribute('aria-labelledby', titleId);

    const head = document.createElement('div');
    head.className = 'hymn-modal-head';
    const h2 = document.createElement('h2');
    h2.id = titleId;
    h2.textContent = String(o.title || '');
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn btn-secondary btn-sm';
    closeBtn.textContent = t('common.close');
    head.appendChild(h2);
    head.appendChild(closeBtn);
    modal.appendChild(head);

    const body = document.createElement('div');
    body.className = 'hymn-modal-body';
    if (o.bodyEl) body.appendChild(o.bodyEl);
    else if (o.bodyHtml) body.innerHTML = o.bodyHtml;
    modal.appendChild(body);

    let actionsEl = null;
    if (Array.isArray(o.actions) && o.actions.length) {
      actionsEl = document.createElement('div');
      actionsEl.className = 'hymn-modal-actions';
      for (const act of o.actions) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = act.className || 'btn btn-secondary';
        b.textContent = act.label || '';
        if (act.id) b.id = act.id;
        b.addEventListener('click', () => {
          if (typeof act.onClick === 'function') act.onClick(api);
        });
        actionsEl.appendChild(b);
      }
      modal.appendChild(actionsEl);
    }

    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    let closed = false;
    function onKey(ev) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        close();
      }
    }
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
      if (typeof o.onClose === 'function') {
        try { o.onClose(); } catch (_) {}
      }
      if (prevFocus && document.contains(prevFocus)) {
        try { prevFocus.focus({ preventScroll: true }); } catch (_) {}
      }
    }
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) close();
    });
    document.addEventListener('keydown', onKey);

    const api = { close, el: modal, body, actionsEl };
    const focusable = modal.querySelector('input, textarea, select, button:not(:first-child)');
    if (focusable) {
      try { focusable.focus({ preventScroll: true }); } catch (_) {}
    } else {
      closeBtn.focus();
    }
    return api;
  }

  const DUP_PUNCT_RE = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~，。、「」『』：；？！（）【】《》〈〉—–…·•'"“”‘’、]/g;

  function normalizeDupText(str) {
    return String(str || '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(DUP_PUNCT_RE, ' ')
      .replace(/[\u3000\s]+/g, ' ')
      .trim();
  }

  function dupContentLines(text) {
    return String(text || '').replace(/\r\n?/g, '\n').split('\n').map(function (line) {
      return line.trim();
    }).filter(Boolean);
  }

  function dupFirstLinesKey(text) {
    return dupContentLines(text).slice(0, 2).map(normalizeDupText).filter(Boolean).join('\n');
  }

  function normalizeDupHymnNo(value) {
    const raw = String(value || '').normalize('NFKC').trim();
    if (!raw) return '';
    const compact = raw.toLowerCase().replace(/[._\-／]+/g, ' ').replace(/\s+/g, ' ').trim();
    const keyed = compact.match(/^([a-z]{1,6})\s+(\d{1,5})$/) || compact.match(/^([a-z]{1,6})\/(\d{1,5})$/);
    if (keyed) return keyed[1] + '/' + keyed[2];
    const bare = compact.match(/^(?:no\.?|hymn|#|詩歌|詩)?\s*#?\s*(\d{1,5})$/i);
    if (bare) return bare[1];
    return compact.replace(/\s+/g, '');
  }

  function parseDupHymnUrl(url) {
    if (!url || typeof url !== 'string') return { normalized: '', hymnNo: '' };
    let parsed;
    try { parsed = new URL(url.trim()); } catch (_) { return { normalized: '', hymnNo: '' }; }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { normalized: '', hymnNo: '' };
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const path = (parsed.pathname.replace(/\/+$/, '') || '/').toLowerCase();
    const normalized = parsed.protocol + '//' + host + path;
    let hymnNo = '';
    const match = path.match(/\/hymn\/([a-z]{1,6})\/(\d{1,5})$/);
    if (match && (host === 'hymnal.net' || host.endsWith('.hymnal.net'))) hymnNo = match[1] + '/' + match[2];
    return { normalized: normalized, hymnNo: hymnNo };
  }

  function dupDice(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    const counts = new Map();
    for (let i = 0; i < a.length - 1; i++) {
      const gram = a.slice(i, i + 2);
      counts.set(gram, (counts.get(gram) || 0) + 1);
    }
    let overlap = 0;
    for (let i = 0; i < b.length - 1; i++) {
      const gram = b.slice(i, i + 2);
      const left = counts.get(gram) || 0;
      if (left > 0) {
        overlap += 1;
        counts.set(gram, left - 1);
      }
    }
    return (2 * overlap) / ((a.length - 1) + (b.length - 1));
  }

  function dupTitlePhraseContained(shorter, longer) {
    if (!shorter || !longer || shorter.length > longer.length) return false;
    if ((' ' + longer + ' ').indexOf(' ' + shorter + ' ') === -1) return false;
    const tokens = shorter.split(' ').filter(Boolean);
    return tokens.length >= 2 || shorter.length >= 10;
  }

  function dupTitlesMatch(queryTitles, rowTitles) {
    const queries = (queryTitles || []).map(normalizeDupText).filter(function (v) { return v.length >= 4; });
    const rows = (rowTitles || []).map(normalizeDupText).filter(function (v) { return v.length >= 4; });
    for (let i = 0; i < queries.length; i++) {
      for (let j = 0; j < rows.length; j++) {
        const a = queries[i];
        const b = rows[j];
        if (a === b || dupTitlePhraseContained(a, b) || dupTitlePhraseContained(b, a) || dupDice(a, b) >= 0.85) return true;
      }
    }
    return false;
  }

  function dupLinesMatch(queryKey, rowKey) {
    if (!queryKey || !rowKey) return false;
    if (queryKey === rowKey || dupDice(queryKey, rowKey) >= 0.72) return true;
    const q1 = queryKey.split('\n')[0] || '';
    const r1 = rowKey.split('\n')[0] || '';
    return q1.length >= 10 && q1 === r1;
  }

  function dupMatchReasons(query, row) {
    const reasons = [];
    if (query.normalizedUrl && row.normalizedUrl && query.normalizedUrl === row.normalizedUrl) reasons.push('url');
    const qNos = [query.hymnNo, query.urlHymnNo].map(normalizeDupHymnNo).filter(Boolean);
    const rNos = [row.hymnNo, row.urlHymnNo].map(normalizeDupHymnNo).filter(Boolean);
    if (qNos.some(function (a) { return rNos.indexOf(a) !== -1; })) reasons.push('hymn_no');
    if (dupTitlesMatch(query.titles, row.titles)) reasons.push('title');
    if (dupLinesMatch(query.firstLines, row.firstLines)) reasons.push('first_lines');
    return reasons;
  }

  function buildDupQuery(input) {
    const o = input || {};
    const parsed = parseDupHymnUrl(o.url);
    const titles = [o.title, o.title_zh, o.title_en].filter(function (v) { return String(v || '').trim(); });
    const lines = dupContentLines(o.text);
    if (lines.length === 1) titles.push(lines[0]);
    return {
      firstLines: dupFirstLinesKey(o.text),
      titles: titles,
      hymnNo: normalizeDupHymnNo(o.hymn_no) || parsed.hymnNo,
      urlHymnNo: parsed.hymnNo,
      normalizedUrl: parsed.normalized
    };
  }

  function findLocalDuplicates(input, opts) {
    const options = opts || {};
    if (!ACC || typeof ACC.listLocal !== 'function') return [];
    const query = buildDupQuery(input);
    const excludeClient = String(options.excludeClientId || '');
    const excludeCloud = String(options.excludeCloudId || '');
    const out = [];
    ACC.listLocal().forEach(function (p) {
      if (!p) return;
      if (excludeClient && String(p.client_id) === excludeClient) return;
      if (excludeCloud && p.cloud_id && String(p.cloud_id) === excludeCloud) return;
      const data = ACC.latestLocalData(p) || {};
      const storedUrl = parseDupHymnUrl(data.sourceUrl || '');
      const row = {
        titles: [p.title, p.title_zh, p.title_en].filter(Boolean),
        hymnNo: p.hymn_no,
        urlHymnNo: storedUrl.hymnNo,
        normalizedUrl: storedUrl.normalized,
        firstLines: dupFirstLinesKey(data.sourceText || '')
      };
      const reasons = dupMatchReasons(query, row);
      if (!reasons.length) return;
      const updatedMs = Date.parse(p.updated_at);
      out.push({
        translator: '',
        is_self: true,
        status: p.status === 'final' ? 'final' : 'draft',
        visibility: p.is_public ? 'public' : 'private',
        updated_at: Number.isFinite(updatedMs) ? updatedMs : 0,
        title: String(p.title || p.title_zh || p.title_en || '').trim(),
        hymn_no: String(p.hymn_no || '').trim(),
        match_reasons: reasons,
        public_path: (p.is_public && p.cloud_id) ? '#/public/' + encodeURIComponent(p.cloud_id) : null,
        id: p.cloud_id || null,
        client_id: p.client_id,
        source: 'local'
      });
    });
    return out;
  }

  function mergeDuplicateResults(cloud, local) {
    const others = Array.isArray(cloud && cloud.others) ? cloud.others.slice() : [];
    const self = Array.isArray(cloud && cloud.self) ? cloud.self.map(function (item) {
      const copy = Object.assign({ source: 'cloud' }, item);
      copy.is_self = true;
      return copy;
    }) : [];
    const seenCloud = new Set(self.map(function (item) { return item.id ? String(item.id) : ''; }).filter(Boolean));
    (local || []).forEach(function (item) {
      if (item.id && seenCloud.has(String(item.id))) return;
      self.push(item);
    });
    return { others: others, self: self };
  }

  function formatDupTime(value) {
    if (value == null || value === '') return '';
    if (typeof value === 'number' && Number.isFinite(value)) return formatTaipeiTime(new Date(value).toISOString());
    return formatTaipeiTime(String(value));
  }

  function safePublicPath(path) {
    if (typeof path !== 'string' || path.indexOf('#/public/') !== 0) return '';
    if (/[\n\r]/.test(path) || path.indexOf('://') !== -1) return '';
    const rest = path.slice('#/public/'.length);
    try {
      const id = decodeURIComponent(rest);
      if (!id || /[\/#?]/.test(id)) return '';
      return '#/public/' + encodeURIComponent(id);
    } catch (_) {
      return '';
    }
  }

  function renderDupItems(items, isSelf) {
    const ul = document.createElement('ul');
    ul.className = 'dup-list';
    items.forEach(function (item) {
      const li = document.createElement('li');
      li.className = 'dup-item';
      const status = item.status === 'final' ? t('dup.statusFinal') : t('dup.statusDraft');
      const time = formatDupTime(item.updated_at) || '—';
      const main = document.createElement('p');
      main.className = 'dup-item-main';
      main.textContent = isSelf
        ? t('dup.personSelf', { status: status, time: time })
        : t('dup.personBusy', { name: item.translator || t('dup.untitled'), status: status, time: time });
      li.appendChild(main);
      const metaParts = [];
      const title = String(item.title || '').trim();
      if (title) metaParts.push(title);
      if (item.hymn_no) metaParts.push(item.hymn_no);
      metaParts.push(item.visibility === 'public' ? t('dup.visibilityPublic') : t('dup.visibilityPrivate'));
      if (item.source === 'local') metaParts.push(t('dup.localSource'));
      else if (item.source === 'cloud' || item.id) metaParts.push(t('dup.cloudSource'));
      const meta = document.createElement('p');
      meta.className = 'dup-item-meta';
      meta.textContent = metaParts.join(isEnglish() ? ' · ' : '｜');
      li.appendChild(meta);
      const publicPath = !isSelf ? safePublicPath(item.public_path) : '';
      if (publicPath) {
        const link = document.createElement('a');
        link.className = 'dup-item-link';
        link.href = publicPath;
        link.textContent = t('dup.viewPublic');
        li.appendChild(link);
      }
      ul.appendChild(li);
    });
    return ul;
  }

  function showDuplicateModal(result) {
    const others = (result && result.others) || [];
    const self = (result && result.self) || [];
    if (!others.length && !self.length) return Promise.resolve('continue');

    return new Promise(function (resolve) {
      let settled = false;
      function finish(decision) {
        if (settled) return;
        settled = true;
        resolve(decision);
      }
      const bodyEl = document.createElement('div');
      const intro = document.createElement('p');
      intro.textContent = (others.length && self.length)
        ? t('dup.introBoth')
        : (self.length ? t('dup.introSelf') : t('dup.introOthers'));
      bodyEl.appendChild(intro);
      if (others.length) {
        if (self.length) {
          const h = document.createElement('h3');
          h.className = 'dup-section-title';
          h.textContent = t('dup.introOthers');
          bodyEl.appendChild(h);
        }
        bodyEl.appendChild(renderDupItems(others, false));
      }
      if (self.length) {
        if (others.length) {
          const h = document.createElement('h3');
          h.className = 'dup-section-title';
          h.textContent = t('dup.introSelf');
          bodyEl.appendChild(h);
        }
        bodyEl.appendChild(renderDupItems(self, true));
      }

      const publicMatch = others.find(function (item) { return safePublicPath(item.public_path); });
      const actions = [];
      if (publicMatch) {
        actions.push({
          label: t('dup.viewPublic'),
          className: 'btn btn-primary',
          onClick: function (api) {
            api.close();
            location.hash = safePublicPath(publicMatch.public_path);
            finish('cancel');
          }
        });
      }
      if (self.length) {
        actions.push({
          label: t('dup.viewMine'),
          className: 'btn btn-secondary',
          onClick: function (api) {
            api.close();
            location.hash = '#/mine';
            finish('cancel');
          }
        });
      }
      actions.push({
        label: t('dup.continue'),
        className: publicMatch ? 'btn btn-secondary' : 'btn btn-primary',
        onClick: function (api) {
          api.close();
          finish('continue');
        }
      });
      actions.push({
        label: t('dup.cancel'),
        className: 'btn btn-secondary',
        onClick: function (api) {
          api.close();
          finish('cancel');
        }
      });

      openModal({
        title: t('dup.title'),
        bodyEl: bodyEl,
        actions: actions,
        onClose: function () { finish('cancel'); }
      });
    });
  }

  async function confirmDuplicatesIfAny(input) {
    const local = findLocalDuplicates(input, {
      excludeClientId: input && input.excludeClientId,
      excludeCloudId: input && input.excludeCloudId
    });
    let cloud = { others: [], self: [] };
    if (ACC && typeof ACC.checkDuplicate === 'function') {
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller ? setTimeout(function () { try { controller.abort(); } catch (_) {} }, 8000) : null;
      try {
        const body = {
          text: input && input.text || '',
          title: input && input.title || '',
          title_zh: input && input.title_zh || '',
          title_en: input && input.title_en || '',
          hymn_no: input && input.hymn_no || '',
          url: input && input.url || ''
        };
        cloud = await ACC.checkDuplicate(body, { signal: controller && controller.signal }) || cloud;
      } catch (_) {
        cloud = { others: [], self: [] };
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    const merged = mergeDuplicateResults(cloud, local);
    if (!merged.others.length && !merged.self.length) return 'continue';
    return showDuplicateModal(merged);
  }

  function localizedField(value) {
    if (!value) return '';
    if (typeof value === 'string') return value;
    return isEnglish()
      ? (value.en || value['zh-Hant'] || '')
      : (value['zh-Hant'] || value.en || '');
  }

  function formatPatchedLines(raw) {
    let list = [];
    if (Array.isArray(raw)) list = raw;
    else if (typeof raw === 'string') list = raw.split(/[,\s]+/);
    else if (raw != null) list = [raw];
    return list
      .map(v => Number(v))
      .filter(n => Number.isInteger(n) && n >= 0)
      .map(n => String(n + 1))
      .join(isEnglish() ? ', ' : '、');
  }

  async function hydrateCorpusStats(section) {
    if (!section) return;
    const body = section.querySelector('.corpus-stats-body');
    if (!body) return;
    const seq = ++corpusStatsSeq;
    try {
      const stats = await fetchJson('data/stats.json');
      if (seq !== corpusStatsSeq || !section.isConnected) return;
      const sources = stats && Array.isArray(stats.sources) ? stats.sources : [];
      if (!sources.length) {
        section.hidden = true;
        return;
      }
      let html = `<p class="corpus-stats-meta muted small">${esc(t('home.statsBuiltAt', { date: formatTaipeiTime(stats.built_at) }))}</p>`;
      html += '<div class="corpus-stats-grid">';
      for (const source of sources) {
        const counts = Array.isArray(source.counts) ? source.counts : [];
        if (!counts.length) continue;
        html += '<section class="corpus-source">';
        html += `<h3>${esc(localizedField(source.name) || source.id || '')}</h3>`;
        html += '<table class="corpus-counts"><tbody>';
        for (const item of counts) {
          html += '<tr>';
          html += `<th scope="row">${esc(localizedField(item.label) || item.key || '')}</th>`;
          html += `<td class="corpus-count-num">${esc(fmtNum(item.value))}</td>`;
          html += `<td class="corpus-count-unit">${esc(localizedField(item.unit))}</td>`;
          html += '</tr>';
        }
        html += '</tbody></table>';
        html += '</section>';
      }
      html += '</div>';
      html += `<p class="corpus-stats-note muted small">${esc(t('home.statsNote'))}</p>`;
      body.innerHTML = html;
      section.hidden = false;
    } catch (_) {
      if (seq === corpusStatsSeq) section.hidden = true;
    }
  }

  function setTitle(pageTitle) {
    I18N.applyMeta(pageTitle || '');
  }

  function setActiveNav(key) {
    if (!navEl) return;
    const rhymeMode = key === 'rhyme'
      ? (searchParamsFromHash().get('mode') === 'general' ? 'general' : 'priority')
      : '';
    const links = navEl.querySelectorAll('a[data-nav]');
    for (const a of links) {
      let active = a.dataset.nav === key;
      if (active && key === 'rhyme' && a.dataset.rhymeMode) {
        active = a.dataset.rhymeMode === rhymeMode;
      }
      a.classList.toggle('active', active);
    }
    const groups = navEl.querySelectorAll('.nav-group');
    for (const group of groups) {
      const btn = group.querySelector('.nav-group-btn');
      if (!btn) continue;
      const belongs = Boolean(key && group.querySelector(`a[data-nav="${key}"]`));
      btn.classList.toggle('active', belongs);
    }
  }

  function closeNavDropdowns() {
    if (!navEl) return;
    const groups = navEl.querySelectorAll('.nav-group.open');
    for (const group of groups) {
      group.classList.remove('open');
      const btn = group.querySelector('.nav-group-btn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  }

  // 手機選單打開時：選單本身可以捲動，背景網頁不跟著捲
  function fitMobileNav() {
    if (!navEl || !navEl.classList.contains('open')) return;
    navEl.style.maxHeight = '';
    const top = navEl.getBoundingClientRect().top;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    navEl.style.maxHeight = Math.max(160, Math.floor(vh - top - 8)) + 'px';
  }

  function setMobileNavLock(open) {
    document.documentElement.classList.toggle('nav-open', Boolean(open) && isMobileViewport());
    if (open) {
      requestAnimationFrame(fitMobileNav);
    } else if (navEl) {
      navEl.style.maxHeight = '';
    }
  }

  function closeMobileNav() {
    if (!navEl) return;
    navEl.classList.remove('open');
    setMobileNavLock(false);
    const toggle = document.getElementById('nav-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }

  function closeAllNavMenus() {
    closeNavDropdowns();
    closeMobileNav();
  }

  function isMobileViewport() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 720px)').matches;
  }

  function initGroupedNav() {
    if (!navEl) return;
    const refit = () => {
      if (!navEl.classList.contains('open')) return;
      if (!isMobileViewport()) { closeMobileNav(); return; }
      fitMobileNav();
    };
    window.addEventListener('resize', refit);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', refit);
    const toggle = document.getElementById('nav-toggle');
    const groups = Array.from(navEl.querySelectorAll('.nav-group'));

    if (toggle) {
      toggle.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const open = !navEl.classList.contains('open');
        navEl.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        setMobileNavLock(open);
        if (!open) closeNavDropdowns();
      });
    }

    for (const group of groups) {
      const btn = group.querySelector('.nav-group-btn');
      if (!btn) continue;
      btn.addEventListener('click', (ev) => {
        if (isMobileViewport()) return;
        ev.stopPropagation();
        const willOpen = !group.classList.contains('open');
        closeNavDropdowns();
        if (willOpen) {
          group.classList.add('open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    }

    navEl.addEventListener('click', (ev) => {
      const link = ev.target.closest('a[href]');
      if (link) {
        closeAllNavMenus();
        return;
      }
      const launch = ev.target.closest('#tour-launch');
      if (launch) {
        closeAllNavMenus();
        if (window.__hymnTour && typeof window.__hymnTour.start === 'function') {
          window.__hymnTour.start();
        }
      }
    });

    document.addEventListener('click', (ev) => {
      if (!navEl.contains(ev.target) && (!toggle || !toggle.contains(ev.target))) {
        closeAllNavMenus();
      }
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      const openGroup = navEl.querySelector('.nav-group.open');
      if (openGroup) {
        const btn = openGroup.querySelector('.nav-group-btn');
        closeNavDropdowns();
        if (btn && !isMobileViewport()) btn.focus();
      }
      if (navEl.classList.contains('open')) {
        closeMobileNav();
        if (toggle && isMobileViewport()) toggle.focus();
      }
    });
  }

  function showLoading() {
    appEl.innerHTML = `<div class="loading">${esc(t('common.loading'))}</div>`;
  }

  function showError(msg) {
    appEl.innerHTML = `<div class="error-box">${esc(msg || t('common.loadError'))}</div>`;
  }

  let versionPromise = null;

  function getVersionInfo() {
    if (!versionPromise) {
      versionPromise = (async () => {
        try {
          const res = await fetch('version.json', { cache: 'no-cache' });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const data = await res.json();
          return {
            version: String(data.version || ''),
            date: String(data.date || '')
          };
        } catch (_) {
          return null;
        }
      })();
    }
    return versionPromise;
  }

  function versionLabel(info) {
    if (!info || !info.version) return t('footer.versionLoading');
    const date = info.date ? info.date.replace(/-/g, '/') : '';
    if (isEnglish()) return `Hymn Translation v${info.version}${date ? ` (${date})` : ''}`;
    return `主恢復詩歌翻譯 v${info.version}${date ? `（${date}）` : ''}`;
  }

  async function initFooterVersion() {
    const versionEl = document.getElementById('site-version');
    const adminEl = document.getElementById('admin-link');
    if (adminEl) {
      adminEl.href = '#/admin';
      adminEl.removeAttribute('target');
      adminEl.removeAttribute('rel');
    }
    syncFooterAdminNote();
    if (!versionEl) return;
    versionEl.textContent = t('footer.versionLoading');
    versionEl.title = t('footer.versionTitle');
    const info = await getVersionInfo();
    versionEl.textContent = versionLabel(info);
  }

  function directionLabel(dir) {
    if (dir === 'en->zh') return t('dir.enZh');
    if (dir === 'zh->en') return t('dir.zhEn');
    return t('dir.unknown');
  }

  function directionBadge(dir) {
    const cls = dir === 'en->zh' ? 'badge-en-zh' : dir === 'zh->en' ? 'badge-zh-en' : 'badge-unknown';
    return `<span class="badge ${cls}">${esc(directionLabel(dir))}</span>`;
  }

  const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  function toChineseNumber(n) {
    const v = Number(n);
    if (!Number.isFinite(v) || v < 0) return String(n);
    if (v < 10) return CN_DIGITS[v];
    if (v < 20) return '十' + (v % 10 ? CN_DIGITS[v % 10] : '');
    if (v < 100) {
      return CN_DIGITS[Math.floor(v / 10)] + '十' + (v % 10 ? CN_DIGITS[v % 10] : '');
    }
    return String(v);
  }

  function formatStanzaLabel(s) {
    const str = String(s == null ? '' : s).trim();
    if (isEnglish()) {
      if (/^\d+$/.test(str)) return `Stanza ${Number(str)}`;
      if (/^[cC]1?$/.test(str)) return 'Chorus';
      if (/^[cC](\d+)$/.test(str)) return `Chorus ${Number(str.slice(1))}`;
      if (/^[cC]/.test(str)) return `Chorus (${str})`;
      return str || 'Stanza';
    }
    if (/^\d+$/.test(str)) return `第${toChineseNumber(Number(str))}節`;
    if (/^[cC]1?$/.test(str)) return '副歌';
    if (/^[cC](\d+)$/.test(str)) return `副歌${toChineseNumber(Number(str.slice(1)))}`;
    if (/^[cC]/.test(str)) return `副歌（${str}）`;
    return str || '詩節';
  }

  function annKindLabel(kind) {
    const k = String(kind || '');
    const key = 'ann.' + k;
    const translated = t(key);
    return translated === key ? k : translated;
  }

  function hymnPrimaryTitle(item, fallback) {
    if (!item) return fallback || '';
    return isEnglish()
      ? (item.en_title || item.zh_title || item.key || fallback || '')
      : (item.zh_title || item.en_title || item.key || fallback || '');
  }

  function hymnSecondaryTitle(item) {
    if (!item) return '';
    const primary = hymnPrimaryTitle(item, '');
    const secondary = isEnglish() ? (item.zh_title || '') : (item.en_title || '');
    return secondary && secondary !== primary ? secondary : '';
  }

  function formatBasisLineLabel(sRaw, nRaw) {
    const s = String(sRaw == null ? '' : sRaw).trim();
    const n = String(nRaw == null ? '' : nRaw).trim();
    const isChorus = /^[cC]/.test(s);
    if (isEnglish()) {
      if (isChorus) return n ? `chorus, line ${n}` : 'chorus';
      if (s && n) return `stanza ${s}, line ${n}`;
      if (s) return `stanza ${s}`;
      return n ? `line ${n}` : '';
    }
    if (isChorus) return n ? `副歌第${n}行` : '副歌';
    if (s && n) return `第${s}節第${n}行`;
    if (s) return `第${s}節`;
    return n ? `第${n}行` : '';
  }

  function formatBasisHymnTitle(meta, key) {
    if (!meta) return key || '';
    const enTitle = meta.en_title || meta.zh_title || key || '';
    const zhTitle = meta.zh_title || meta.en_title || key || '';
    const enId = meta.en_id || '';
    const zhId = meta.zh_id || '';
    const enLabel = [enTitle, enId].filter(Boolean).join(' ');
    const zhLabel = [zhTitle, zhId].filter(Boolean).join(' ');
    const primary = isEnglish() ? enLabel : zhLabel;
    const secondary = isEnglish() ? zhLabel : enLabel;
    if (secondary && secondary !== primary) return `${primary} · ${secondary}`;
    return primary || key || '';
  }

  function formatBasisHymnLabel(meta, key, s, n, fallback) {
    const line = formatBasisLineLabel(s, n);
    if (meta) {
      const label = [formatBasisHymnTitle(meta, key), line].filter(Boolean).join(' · ');
      return label || fallback || '';
    }
    if (fallback) return fallback;
    return [key, line].filter(Boolean).join(' · ');
  }

  function parseHymnBasisLink(link) {
    const m = String(link || '').match(/^#\/hymn\/([^?]+)(?:\?(.*))?$/);
    if (!m) return null;
    let key = m[1];
    try { key = decodeURIComponent(key); } catch (_) {}
    const params = new URLSearchParams(m[2] || '');
    return { key, s: params.get('s') || '', l: params.get('l') || '' };
  }

  function parseVerseBasisLink(link) {
    const m = String(link || '').match(/^#\/bible\/([^/]+)\/(\d+)(?:\?(.*))?$/);
    if (!m) return null;
    let book = m[1];
    try { book = decodeURIComponent(book); } catch (_) {}
    const params = new URLSearchParams(m[3] || '');
    return { book, chapter: m[2], verse: params.get('v') || '' };
  }

  function findBibleBookByKey(books, key) {
    const k = String(key || '');
    for (const book of (Array.isArray(books) ? books : [])) {
      if (book && book.b === k) return book;
    }
    return null;
  }

  function formatBasisVerseLabel(item, parsed, book, fallback) {
    const raw = String(item && item.ref || '').trim();
    const chapter = parsed && parsed.chapter ? parsed.chapter : '';
    const verse = parsed && parsed.verse ? parsed.verse : '';
    const bookKey = parsed && parsed.book ? parsed.book : '';
    if (!isEnglish()) {
      if (raw && /[\u3400-\u4dbf\u4e00-\u9fff]/.test(raw)) return raw;
      const name = book ? (book.zhFull || book.zh || bookKey) : bookKey;
      const ref = [name, verse ? `${chapter}:${verse}` : chapter].filter(Boolean).join(' ');
      return ref || fallback || '';
    }
    const name = book ? (book.en || book.b || bookKey) : bookKey;
    const ref = [name, verse ? `${chapter}:${verse}` : chapter].filter(Boolean).join(' ');
    return ref || fallback || '';
  }

  async function resolveBasisDisplay(item) {
    const fallbackRef = String(item && item.ref || '').trim();
    const rawContext = String(item && item.context || '');
    const link = String(item && item.link || '');
    const type = String(item && item.type || '');
    let ref = fallbackRef;
    let context = rawContext;

    if (type === 'hymn' || link.startsWith('#/hymn/')) {
      const parsed = parseHymnBasisLink(link);
      if (!parsed) return { ref, context };
      let meta = null;
      try {
        const hymns = await loadHymns();
        meta = hymns && hymns.byKey ? hymns.byKey.get(parsed.key) : null;
      } catch (_) {}
      ref = formatBasisHymnLabel(meta, parsed.key, parsed.s, parsed.l, fallbackRef);
      if (parsed.s && parsed.l) {
        try {
          const hymnData = await fetchJson(`data/hymn/${encodeURIComponent(parsed.key)}.json`);
          const stanzas = hymnData && Array.isArray(hymnData.stanzas) ? hymnData.stanzas : [];
          const stanza = stanzas.find(st => String(st.s) === String(parsed.s));
          if (stanza) {
            const enArr = Array.isArray(stanza.en) ? stanza.en : [];
            const zhArr = Array.isArray(stanza.zh) ? stanza.zh : [];
            const idx = Number(parsed.l) - 1;
            const parts = [];
            for (let k = idx - 1; k <= idx + 1; k++) {
              if (k < 0) continue;
              const enLine = enArr[k] ? String(enArr[k]).trim() : '';
              const zhLine = zhArr[k] ? String(zhArr[k]).trim() : '';
              const [first, second] = parallelPair(zhLine, enLine);
              if (first) parts.push(first);
              if (second && second !== first) parts.push(second);
            }
            if (parts.length) context = parts.join(' / ');
          }
        } catch (_) {}
      }
      return { ref, context };
    }

    if (type === 'verse' || link.startsWith('#/bible/')) {
      const parsed = parseVerseBasisLink(link);
      if (!parsed) return { ref, context };
      let books = [];
      try { books = await loadBooks(); } catch (_) {}
      const book = findBibleBookByKey(books, parsed.book);
      ref = formatBasisVerseLabel(item, parsed, book, fallbackRef);
    }
    return { ref, context };
  }

  const ANN_KIND_ORDER = ['terms', 'verbs', 'clauses', 'rhetoric', 'additions_omissions', 'scripture', 'rhyme'];

  const CJK_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;
  const ZH_STRIP_RE = /[\s\u3000-\u303f\uff00-\uffef!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~—–…·•「」『』《》〈〉（）〔〕【】、。，；：？！“”‘’]/g;
  const ZH_STRIP_TEST_RE = /[\s\u3000-\u303f\uff00-\uffef!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~—–…·•「」『』《》〈〉（）〔〕【】、。，；：？！“”‘’]/;

  function countCjk(str) {
    const m = String(str || '').match(CJK_RE);
    return m ? m.length : 0;
  }

  const DEFAULT_SYLLABLE_OVERRIDES = {
    every: 2,
    heaven: 2,
    heavens: 2,
    heavenly: 3,
    spirit: 2,
    jesus: 2,
    fire: 1,
    our: 1,
    hour: 1,
    hours: 1,
    power: 2,
    powers: 2,
    lord: 1,
    glory: 2,
    the: 1,
    choir: 1,
    prayer: 1,
    prayers: 1,
    flower: 2,
    shower: 2,
    tower: 2,
    higher: 2,
    zion: 2,
    israel: 3,
    being: 2,
    seeing: 2,
    going: 2,
    doing: 2,
    dying: 2,
    crying: 2,
    lion: 2,
    triumph: 2,
    quiet: 2,
    savior: 2,
    saviour: 2,
    blessed: 1,
    beloved: 3,
    redeemed: 2
  };

  function countWordSyllables(rawWord, overrides) {
    const w = String(rawWord || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (overrides && Object.prototype.hasOwnProperty.call(overrides, w)) {
      return overrides[w];
    }
    if (Object.prototype.hasOwnProperty.call(DEFAULT_SYLLABLE_OVERRIDES, w)) {
      return DEFAULT_SYLLABLE_OVERRIDES[w];
    }
    if (w.length <= 3) return 1;

    let word = w;
    let add = 0;

    if (/[^aeiouy]le$/.test(word)) {
      add += 1;
      word = word.slice(0, -2);
    } else if (/[^aeiouy]les$/.test(word)) {
      add += 1;
      word = word.slice(0, -3);
    } else if (word.endsWith('e') && !/[aeiouy]e$/.test(word)) {
      word = word.slice(0, -1);
    } else if (word.endsWith('ed') && !/[td]ed$/.test(word) && word.length > 3) {
      word = word.slice(0, -2);
    } else if (word.endsWith('es') && !/(s|x|z|ch|sh|g|c)es$/.test(word) && word.length > 3) {
      word = word.slice(0, -2);
    }

    const groups = word.match(/[aeiouy]+/g);
    let count = (groups ? groups.length : 0) + add;

    const hiatus = word.match(/(ia|io|eo|ua|uo|iu|ier|ying)/g);
    if (hiatus) count += hiatus.length;

    const shuns = word.match(/(tion|sion|cious|tious|gious)/g);
    if (shuns) count -= shuns.length;

    return Math.max(1, count);
  }

  function countEnglishSyllables(line, overrides) {
    const tokens = String(line || '').split(/[\s\-—–/]+/);
    let total = 0;
    for (const tok of tokens) {
      if (/[a-zA-Z]/.test(tok)) {
        total += countWordSyllables(tok, overrides);
      }
    }
    return total;
  }

  function normalizeZh(str) {
    return String(str || '').replace(/什麼/g, '甚麼').replace(/借[著着]|藉着/g, '藉著').replace(ZH_STRIP_RE, '');
  }

  function buildZhNormMap(str) {
    const s = String(str || '').replace(/什麼/g, '甚麼').replace(/借[著着]|藉着/g, '藉著');
    const chars = [];
    const idx = [];
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (!ZH_STRIP_TEST_RE.test(ch)) {
        chars.push(ch);
        idx.push(i);
      }
    }
    return { norm: chars.join(''), idx };
  }

  function escapeRegExp(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function mergeRanges(ranges) {
    if (!ranges.length) return [];
    const sorted = ranges.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
      const cur = sorted[i];
      const last = out[out.length - 1];
      if (cur[0] <= last[1]) {
        last[1] = Math.max(last[1], cur[1]);
      } else {
        out.push([cur[0], cur[1]]);
      }
    }
    return out;
  }

  function escapeWithRanges(text, ranges) {
    const s = String(text || '');
    if (!ranges.length) return esc(s);
    let out = '';
    let last = 0;
    for (const [start, end] of ranges) {
      if (start < last) continue;
      out += esc(s.slice(last, start));
      out += '<mark>' + esc(s.slice(start, end)) + '</mark>';
      last = end;
    }
    out += esc(s.slice(last));
    return out;
  }

  function parseRange(str) {
    const s = String(str || '').trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) {
      const v = Number(s);
      return { min: v, max: v };
    }
    const m = s.match(/^(\d*)\s*[-~～]\s*(\d*)$/);
    if (!m) return null;
    const min = m[1] ? Number(m[1]) : 0;
    const max = m[2] ? Number(m[2]) : Infinity;
    return { min: Math.min(min, max), max: Math.max(min, max) };
  }

  function inRange(val, range) {
    if (!range) return true;
    if (val == null) return false;
    return val >= range.min && val <= range.max;
  }

  function termEnRegex(term, flags) {
    const body = escapeRegExp(String(term.text || '').toLowerCase());
    if (term.phrase) {
      return new RegExp(body, flags);
    }
    if (term.prefix) {
      return new RegExp('(^|[^a-z0-9])(' + body + '[a-z0-9]*)', flags);
    }
    return new RegExp('(^|[^a-z0-9])(' + body + '(?:[\'’]s)?)(?![a-z0-9])', flags);
  }

  function termMatches(term, zhNorm, enLower) {
    const text = String(term.text || '');
    if (!text) return false;

    const zhNeedle = normalizeZh(text);
    if (zhNeedle && zhNorm && zhNorm.includes(zhNeedle)) return true;

    if (!/[a-zA-Z]/.test(text)) return false;
    if (!enLower) return false;
    return termEnRegex(term, 'i').test(enLower);
  }

  function parseQuery(query) {
    const s = String(query || '');
    const groups = [];
    let current = [];
    const excludes = [];
    let pendingNot = false;
    let i = 0;

    function pushGroup() {
      if (current.length) {
        groups.push(current);
        current = [];
      }
    }

    while (i < s.length) {
      const ch = s[i];

      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      if (ch === '|' || ch === '｜') {
        pendingNot = false;
        pushGroup();
        i++;
        continue;
      }

      if (ch === '+' || ch === '＋') {
        i++;
        continue;
      }

      if (ch === '(' || ch === ')' || ch === '（' || ch === '）') {
        i++;
        continue;
      }

      let excluded = false;
      if (ch === '-' || ch === '－') {
        excluded = true;
        i++;
        if (i >= s.length) break;
      }

      let phrase = false;
      let text = '';

      if (s[i] === '"' || s[i] === '「' || s[i] === '“') {
        const open = s[i];
        const close = open === '「' ? '」' : open === '“' ? '”' : '"';
        i++;
        const start = i;
        while (i < s.length && s[i] !== close) i++;
        text = s.slice(start, i);
        if (i < s.length) i++;
        phrase = true;
      } else {
        const start = i;
        while (i < s.length) {
          const c = s[i];
          if (/\s/.test(c) || c === '|' || c === '｜' || c === '+' || c === '＋' ||
              c === '(' || c === ')' || c === '（' || c === '）' ||
              c === '"' || c === '「' || c === '“') {
            break;
          }
          i++;
        }
        text = s.slice(start, i);
      }

      text = text.trim();
      if (!text) {
        pendingNot = false;
        continue;
      }

      const isOperatorCandidate = !phrase && !excluded && !pendingNot;
      if (isOperatorCandidate && text === 'AND') continue;
      if (isOperatorCandidate && text === 'OR') {
        pushGroup();
        continue;
      }
      if (isOperatorCandidate && text === 'NOT') {
        pendingNot = true;
        continue;
      }

      let prefix = false;
      if (!phrase && /[*＊]$/.test(text)) {
        prefix = true;
        text = text.replace(/[*＊]$/, '');
      }
      if (!text) {
        pendingNot = false;
        continue;
      }

      const term = { text, phrase, prefix };
      if (excluded || pendingNot) {
        excludes.push(term);
      } else {
        current.push(term);
      }
      pendingNot = false;
    }

    if (current.length) groups.push(current);
    return { groups, excludes };
  }

  function matchLine(parsed, zhNorm, enLower) {
    if (!parsed) return true;
    for (const term of (parsed.excludes || [])) {
      if (termMatches(term, zhNorm, enLower)) return false;
    }
    if (!parsed.groups || !parsed.groups.length) return true;
    return parsed.groups.some(group =>
      group.every(term => termMatches(term, zhNorm, enLower))
    );
  }

  function positiveTerms(parsed) {
    if (!parsed || !parsed.groups) return [];
    const out = [];
    for (const group of parsed.groups) {
      for (const term of group) out.push(term);
    }
    return out;
  }

  function highlightSearchText(text, parsed, lang) {
    const s = String(text || '');
    const terms = positiveTerms(parsed);
    if (!terms.length) return esc(s);

    if (lang === 'zh') {
      const map = buildZhNormMap(s);
      if (!map.norm) return esc(s);
      const ranges = [];
      for (const term of terms) {
        const needle = normalizeZh(term.text);
        if (!needle) continue;
        let pos = 0;
        while (pos < map.norm.length) {
          const found = map.norm.indexOf(needle, pos);
          if (found === -1) break;
          ranges.push([map.idx[found], map.idx[found + needle.length - 1] + 1]);
          pos = found + needle.length;
        }
      }
      return escapeWithRanges(s, mergeRanges(ranges));
    }

    if (lang === 'en') {
      const lowered = s.toLowerCase();
      const ranges = [];
      for (const term of terms) {
        if (!/[a-zA-Z]/.test(term.text)) continue;
        const re = termEnRegex(term, 'gi');
        let m;
        while ((m = re.exec(lowered)) !== null) {
          const start = m.index + (m[1] ? m[1].length : 0);
          const end = m.index + m[0].length;
          if (end > start) ranges.push([start, end]);
          if (re.lastIndex === m.index) re.lastIndex++;
        }
      }
      return escapeWithRanges(s, mergeRanges(ranges));
    }

    return esc(s);
  }

  window.__hymnSearch = { parseQuery, matchLine };

  const EN_STOPWORDS = new Set(('a an the and or but nor for so yet of to in on at by with from into onto over under ' +
    'as is are was were be been being am do does did done have has had having i me my we our us you your he him his ' +
    'she her it its they them their this that these those there here not no than then when while who whom whose which ' +
    'what where why how all any both each few more most other some such only own same very can will just should now ' +
    'o oh ye thee thy thou shall unto upon').split(/\s+/));

  let booksPromise = null;
  let hymnsPromise = null;
  let linesPromise = null;

  function loadBooks() {
    if (!booksPromise) {
      booksPromise = fetchJson('data/bible/books.json').catch(err => {
        booksPromise = null;
        throw err;
      });
    }
    return booksPromise;
  }

  function loadHymns() {
    if (!hymnsPromise) {
      hymnsPromise = (async () => {
        const data = await fetchJson('data/hymns.json');
        const fields = data.fields || [];
        const rows = data.rows || [];
        const idx = {};
        for (let i = 0; i < fields.length; i++) idx[fields[i]] = i;
        const items = rows.map(row => {
          const obj = {};
          for (const k of fields) obj[k] = row[idx[k]];
          return obj;
        });
        const byKey = new Map();
        for (const item of items) byKey.set(item.key, item);
        cache.hymnIndexByKey = byKey;
        return { fields, rows, items, byKey };
      })().catch(err => {
        hymnsPromise = null;
        throw err;
      });
    }
    return hymnsPromise;
  }

  function loadLines() {
    if (!linesPromise) {
      linesPromise = (async () => {
        const data = await fetchJson('data/lines.json');
        const fields = data.fields || [];
        const idx = {};
        for (let i = 0; i < fields.length; i++) idx[fields[i]] = i;
        const rows = data.rows || [];
        const items = new Array(rows.length);
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          items[i] = {
            h: row[idx.h],
            s: row[idx.s],
            n: row[idx.n],
            en: row[idx.en],
            zh: row[idx.zh],
            es: row[idx.es],
            zc: row[idx.zc],
            src: row[idx.src]
          };
        }
        return { fields, rows, items };
      })().catch(err => {
        linesPromise = null;
        throw err;
      });
    }
    return linesPromise;
  }

  async function loadHymnTitleMap() {
    try {
      const hymns = await loadHymns();
      const map = new Map();
      hymns.items.forEach((item, i) => {
        map.set(i, item);
        map.set(item.key, item);
      });
      return map;
    } catch (_) {
      return new Map();
    }
  }

  function hymnTitleFor(map, key) {
    const item = map.get(key);
    if (!item) return key || '';
    return hymnPrimaryTitle(item, key);
  }

  function detectDirection(text) {
    const s = String(text || '');
    const zh = countCjk(s);
    const enWords = (s.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) || []).length;
    if (!zh && enWords) return 'en->zh';
    if (zh && !enWords) return 'zh->en';
    if (!zh && !enWords) return '';
    if (zh >= enWords * 2) return 'zh->en';
    return 'en->zh';
  }

  function translationSourceLines(text) {
    return String(text || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.trim());
  }

  function translationContentLines(text) {
    return translationSourceLines(text).filter(l => l !== '');
  }

  function targetCountForLine(line, direction, overrides) {
    if (direction === 'en->zh') return countEnglishSyllables(line, overrides);
    if (direction === 'zh->en') return countCjk(line);
    return 0;
  }

  function sourceCountForLine(line, direction) {
    if (direction === 'en->zh') return countCjk(line);
    if (direction === 'zh->en') return countEnglishSyllables(line);
    return 0;
  }

  function outputCountForLine(line, direction) {
    return direction === 'en->zh' ? countCjk(line) : countEnglishSyllables(line);
  }

  function buildBigrams(norm) {
    const out = new Set();
    if (!norm) return out;
    if (norm.length === 1) out.add(norm);
    for (let i = 0; i < norm.length - 1; i++) {
      out.add(norm.slice(i, i + 2));
    }
    return out;
  }

  function diceScore(aSet, bSet) {
    if (!aSet.size || !bSet.size) return 0;
    let common = 0;
    for (const g of aSet) if (bSet.has(g)) common++;
    return (2 * common) / (aSet.size + bSet.size);
  }

  function englishTokens(line) {
    const words = String(line || '').toLowerCase().match(/[a-z]+(?:['’][a-z]+)?/g) || [];
    const out = new Set();
    for (const w of words) {
      const base = w.replace(/['’]s$/, '');
      if (base.length < 2) continue;
      if (EN_STOPWORDS.has(base)) continue;
      out.add(base);
    }
    return out;
  }

  async function retrieveSimilarRefs(text, direction, maxTotal) {
    const content = translationContentLines(text);
    if (!content.length) return [];
    const linesData = await loadLines();
    const titleMap = await loadHymnTitleMap();
    const all = linesData.items;
    const isEnToZh = direction === 'en->zh';
    const targetField = isEnToZh ? 'zh' : 'en';
    const sourceField = isEnToZh ? 'en' : 'zh';
    const prepared = all.map(item => ({
      item,
      tokens: isEnToZh ? englishTokens(item[sourceField]) : buildBigrams(normalizeZh(item[sourceField]))
    }));

    const seen = new Set();
    const refs = [];
    const cap = maxTotal || 40;

    for (const srcLine of content) {
      const qSet = isEnToZh ? englishTokens(srcLine) : buildBigrams(normalizeZh(srcLine));
      if (!qSet.size) continue;
      const wanted = targetCountForLine(srcLine, direction);
      const candidates = prepared.map(entry => {
        const item = entry.item;
        const tSet = entry.tokens;
        let score = 0;
        if (isEnToZh) {
          let common = 0;
          for (const w of qSet) if (tSet.has(w)) common++;
          const overlap = common / Math.sqrt(qSet.size * Math.max(1, tSet.size));
          score = overlap + Math.min(common, 4) * 0.015;
          if (wanted && Number(item.zc) === wanted) score += 0.02;
        } else {
          score = diceScore(qSet, tSet);
          if (wanted && Number(item.es) === wanted) score += 0.02;
        }
        return { item, score };
      });

      candidates.sort((a, b) => b.score - a.score || String(a.item[sourceField]).localeCompare(String(b.item[sourceField])));
      let added = 0;
      for (const cand of candidates) {
        if (added >= 3) break;
        if (!cand.score || cand.score < 0.06) break;
        const item = cand.item;
        const key = item.h + '|' + item.s + '|' + item.n;
        if (seen.has(key)) continue;
        const sourceText = String(item[sourceField] || '');
        const targetText = String(item[targetField] || '');
        if (!sourceText || !targetText) continue;
        seen.add(key);
        const meta = titleMap.get(item.h);
        const hKey = meta && meta.key ? meta.key : String(item.h);
        let hymnLabel = hKey;
        if (meta) {
          const title = meta.zh_title || meta.en_title || hKey;
          const ids = [meta.zh_id, meta.en_id].filter(Boolean).join(' / ');
          hymnLabel = ids ? `${title} ${ids}` : String(title);
        }
        refs.push({
          en: item.en,
          zh: item.zh,
          hymn: hymnLabel,
          h: hKey,
          s: item.s,
          n: item.n
        });
        added++;
        if (refs.length >= cap) break;
      }
      if (refs.length >= cap) break;
    }

    return refs;
  }

  function truncateStr(str, maxLen) {
    const s = String(str == null ? '' : str).trim();
    if (!maxLen || s.length <= maxLen) return s;
    return s.slice(0, maxLen);
  }

  const ZH_NUM_MAP = { '零': 0, '〇': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };

  function parseChineseNumber(raw) {
    const s = String(raw || '').trim();
    if (!s) return NaN;
    if (/^\d+$/.test(s)) return Number(s);
    if (!/^[零〇一二三四五六七八九十百]+$/.test(s)) return NaN;
    if (!s.includes('十') && !s.includes('百')) {
      if (s.length === 1) return ZH_NUM_MAP[s];
      let val = 0;
      for (const ch of s) {
        const d = ZH_NUM_MAP[ch];
        if (d == null) return NaN;
        val = val * 10 + d;
      }
      return val;
    }
    let total = 0;
    let cur = 0;
    for (const ch of s) {
      if (ch === '百') {
        total += (cur || 1) * 100;
        cur = 0;
      } else if (ch === '十') {
        total += (cur || 1) * 10;
        cur = 0;
      } else {
        const d = ZH_NUM_MAP[ch];
        if (d == null) return NaN;
        cur = cur * 10 + d;
      }
    }
    return total + cur;
  }

  function buildBibleBookLookup(books) {
    if (cache.booksLookup) return cache.booksLookup;
    const entries = [];
    const enAliases = {
      Gen: ['Gen', 'Ge', 'Gn'],
      Exod: ['Exod', 'Exo', 'Ex'],
      Lev: ['Lev', 'Le', 'Lv'],
      Num: ['Num', 'Nu', 'Nm'],
      Deut: ['Deut', 'Deu', 'Dt'],
      Josh: ['Josh', 'Jos'],
      Judg: ['Judg', 'Jdg'],
      Ruth: ['Ruth', 'Ru'],
      '1Sam': ['1Sam', '1 Sam', '1Sa', '1 Sa'],
      '2Sam': ['2Sam', '2 Sam', '2Sa', '2 Sa'],
      '1Kgs': ['1Kgs', '1 Kgs', '1Ki', '1 Ki'],
      '2Kgs': ['2Kgs', '2 Kgs', '2Ki', '2 Ki'],
      '1Chr': ['1Chr', '1 Chr', '1Ch', '1 Ch'],
      '2Chr': ['2Chr', '2 Chr', '2Ch', '2 Ch'],
      Ezra: ['Ezra', 'Ezr'],
      Neh: ['Neh', 'Ne'],
      Esth: ['Esth', 'Est'],
      Job: ['Job', 'Jb'],
      Ps: ['Ps', 'Psa', 'Psalm', 'Psalms'],
      Prov: ['Prov', 'Pro', 'Pr'],
      Eccl: ['Eccl', 'Ecc', 'Ec'],
      Song: ['Song', 'S.S.', 'SS', 'Sos', 'Cant'],
      Isa: ['Isa', 'Is'],
      Jer: ['Jer', 'Je'],
      Lam: ['Lam', 'La'],
      Ezek: ['Ezek', 'Eze'],
      Dan: ['Dan', 'Da'],
      Hos: ['Hos', 'Ho'],
      Joel: ['Joel', 'Jl'],
      Amos: ['Amos', 'Am'],
      Obad: ['Obad', 'Ob'],
      Jonah: ['Jonah', 'Jon'],
      Mic: ['Mic', 'Mi'],
      Nah: ['Nah', 'Na'],
      Hab: ['Hab'],
      Zeph: ['Zeph', 'Zep'],
      Hag: ['Hag'],
      Zech: ['Zech', 'Zec'],
      Mal: ['Mal'],
      Matt: ['Matt', 'Mat', 'Mt'],
      Mark: ['Mark', 'Mrk', 'Mk'],
      Luke: ['Luke', 'Luk', 'Lk'],
      John: ['John', 'Joh', 'Jn'],
      Acts: ['Acts', 'Act', 'Ac'],
      Rom: ['Rom', 'Ro'],
      '1Cor': ['1Cor', '1 Cor', '1Co', '1 Co'],
      '2Cor': ['2Cor', '2 Cor', '2Co', '2 Co'],
      Gal: ['Gal', 'Ga'],
      Eph: ['Eph'],
      Phil: ['Phil', 'Php'],
      Col: ['Col'],
      '1Thess': ['1Thess', '1 Thess', '1Th', '1 Th'],
      '2Thess': ['2Thess', '2 Thess', '2Th', '2 Th'],
      '1Tim': ['1Tim', '1 Tim', '1Ti', '1 Ti'],
      '2Tim': ['2Tim', '2 Tim', '2Ti', '2 Ti'],
      Titus: ['Titus', 'Tit'],
      Phlm: ['Phlm', 'Phm'],
      Heb: ['Heb'],
      Jas: ['Jas', 'Jam'],
      '1Pet': ['1Pet', '1 Pet', '1Pe', '1 Pe'],
      '2Pet': ['2Pet', '2 Pet', '2Pe', '2 Pe'],
      '1John': ['1John', '1 John', '1Jn', '1 Jn'],
      '2John': ['2John', '2 John', '2Jn', '2 Jn'],
      '3John': ['3John', '3 John', '3Jn', '3 Jn'],
      Jude: ['Jude', 'Jud'],
      Rev: ['Rev', 'Re']
    };
    const zhAliases = {
      '1John': ['約一'],
      '2John': ['約二'],
      '3John': ['約三']
    };
    for (const book of (books || [])) {
      const names = new Set([book.zh, book.zhFull, book.b, book.en]);
      for (const a of (enAliases[book.b] || [])) names.add(a);
      for (const a of (zhAliases[book.b] || [])) names.add(a);
      for (const name of names) {
        if (!name) continue;
        entries.push({ key: String(name), lower: String(name).toLowerCase(), book });
      }
    }
    entries.sort((a, b) => b.key.length - a.key.length);
    cache.booksLookup = entries;
    return entries;
  }

  function parseSingleBibleRef(part, lookup) {
    const s = String(part || '').trim();
    if (!s) return null;
    const sLower = s.toLowerCase();
    for (const entry of lookup) {
      let matched = false;
      if (/^[a-z0-9.\s]+$/i.test(entry.key)) {
        if (sLower.startsWith(entry.lower)) {
          const next = s.slice(entry.key.length, entry.key.length + 1);
          if (!next || /[\s.0-9]/.test(next)) matched = true;
        }
      } else if (s.startsWith(entry.key)) {
        matched = true;
      }
      if (!matched) continue;
      let rest = s.slice(entry.key.length).replace(/^[\s.。：:]+/, '').trim();
      if (!rest) continue;

      let chapter = NaN;
      let verse = NaN;
      let m = rest.match(/^(\d+)\s*[:：]\s*(\d+)/);
      if (m) {
        chapter = Number(m[1]);
        verse = Number(m[2]);
      } else {
        m = rest.match(/^([零〇一二三四五六七八九十百]+)\s*[:：]?\s*(\d+)/);
        if (m) {
          chapter = parseChineseNumber(m[1]);
          verse = Number(m[2]);
        } else {
          m = rest.match(/^(\d+)\s*章\s*(\d+)\s*節?/);
          if (m) {
            chapter = Number(m[1]);
            verse = Number(m[2]);
          }
        }
      }

      if (Number.isFinite(chapter) && Number.isFinite(verse) &&
          chapter >= 1 && chapter <= (entry.book.chapters || 150) && verse >= 1) {
        return { book: entry.book.b, chapter, verse };
      }
    }
    return null;
  }

  function parseBibleRef(rawRef, books) {
    const raw = String(rawRef || '').trim();
    if (!raw || !Array.isArray(books) || !books.length) return null;
    const lookup = buildBibleBookLookup(books);
    const parts = raw.split(/[\/／;；]+/);
    for (const part of parts) {
      const parsed = parseSingleBibleRef(part, lookup);
      if (parsed) return parsed;
    }
    return null;
  }

  async function buildCandidatesForRefs(refs) {
    const list = Array.isArray(refs) ? refs.slice(0, 28) : [];
    if (!list.length) return [];

    const uniqueKeys = [];
    const seenKeys = new Set();
    const stanzasByHymn = new Map();
    for (const ref of list) {
      const h = String(ref.h || '').trim();
      if (!h) continue;
      if (!seenKeys.has(h)) {
        seenKeys.add(h);
        uniqueKeys.push(h);
      }
      if (!stanzasByHymn.has(h)) stanzasByHymn.set(h, new Set());
      stanzasByHymn.get(h).add(String(ref.s == null ? '' : ref.s));
    }

    const hymnDataMap = new Map();
    let books = [];
    const [booksRes, ...hymnResults] = await Promise.allSettled([
      loadBooks(),
      ...uniqueKeys.map(k => fetchJson(`data/hymn/${encodeURIComponent(k)}.json`))
    ]);
    if (booksRes.status === 'fulfilled' && Array.isArray(booksRes.value)) {
      books = booksRes.value;
    }
    uniqueKeys.forEach((k, i) => {
      const r = hymnResults[i];
      if (r && r.status === 'fulfilled' && r.value) {
        hymnDataMap.set(k, r.value);
      }
    });

    const candidates = [];
    let hCount = 0;
    for (const ref of list) {
      const h = String(ref.h || '').trim();
      const sStr = String(ref.s == null ? '' : ref.s);
      const nNum = Number(ref.n) || 1;
      const hymnData = hymnDataMap.get(h);
      let context = '';
      if (hymnData && Array.isArray(hymnData.stanzas)) {
        const stanza = hymnData.stanzas.find(st => String(st.s) === sStr);
        if (stanza) {
          const enArr = Array.isArray(stanza.en) ? stanza.en : [];
          const zhArr = Array.isArray(stanza.zh) ? stanza.zh : [];
          const idx = nNum - 1;
          const ctxParts = [];
          for (let k = idx - 1; k <= idx + 1; k++) {
            if (k < 0) continue;
            const enLine = enArr[k] ? String(enArr[k]).trim() : '';
            const zhLine = zhArr[k] ? String(zhArr[k]).trim() : '';
            if (enLine) ctxParts.push(enLine);
            if (zhLine) ctxParts.push(zhLine);
          }
          context = ctxParts.join(' / ');
        }
      }
      hCount++;
      const label = ref.hymn || h;
      const refLabel = `${label} 第${sStr}節第${nNum}行`;
      const link = h ? `#/hymn/${encodeURIComponent(h)}?s=${encodeURIComponent(sStr)}&l=${encodeURIComponent(nNum)}` : '';
      candidates.push({
        id: `h${hCount}`,
        type: 'hymn',
        ref: truncateStr(refLabel, 80),
        en: truncateStr(ref.en || '', 400),
        zh: truncateStr(ref.zh || '', 400),
        context: truncateStr(context, 600),
        link: truncateStr(link, 200)
      });
    }

    const seenVerseRefs = new Set();
    let vCount = 0;
    for (const h of uniqueKeys) {
      if (vCount >= 12) break;
      const hymnData = hymnDataMap.get(h);
      if (!hymnData || !Array.isArray(hymnData.ann)) continue;
      const allowedStanzas = stanzasByHymn.get(h) || new Set();
      for (const ann of hymnData.ann) {
        if (vCount >= 12) break;
        if (!ann || ann.k !== 'scripture') continue;
        if (!allowedStanzas.has(String(ann.s == null ? '' : ann.s))) continue;
        const rawRef = String(ann.ref || '').trim();
        if (!rawRef || seenVerseRefs.has(rawRef)) continue;
        const parsed = parseBibleRef(rawRef, books);
        if (!parsed) continue;
        seenVerseRefs.add(rawRef);
        vCount++;
        const link = `#/bible/${encodeURIComponent(parsed.book)}/${parsed.chapter}?v=${parsed.verse}`;
        candidates.push({
          id: `v${vCount}`,
          type: 'verse',
          ref: truncateStr(rawRef, 80),
          en: truncateStr(ann.en || '', 400),
          zh: truncateStr(ann.zh || '', 400),
          context: truncateStr(ann.note || '', 600),
          link: truncateStr(link, 200)
        });
      }
    }

    return candidates.slice(0, 40);
  }

  let rhymeGroupsPromise = null;

  function loadRhymeGroups() {
    if (!rhymeGroupsPromise) {
      rhymeGroupsPromise = fetchJson('data/rhymes.json').then(data => {
        const groups = (data.groups || []).map(group => {
          const entries = [];
          for (const sub of (group.subs || [])) {
            for (const pair of (sub.words || [])) {
              const word = pair[0];
              const freqStr = String(pair[1] || '');
              const freq = freqStr
                ? Math.max.apply(null, freqStr.split(',').map(x => Number(x) || 0))
                : 0;
              entries.push({ word, reading: sub.r, freq });
            }
          }
          entries.sort((a, b) => b.freq - a.freq);
          return { key: group.g, entries };
        });
        return groups;
      }).catch(err => {
        rhymeGroupsPromise = null;
        throw err;
      });
    }
    return rhymeGroupsPromise;
  }

  async function buildRefsForText(text, direction) {
    const dir = direction || detectDirection(text);
    // Official line pairs are looked up server-side (official_line_refs).
    // Do not download data/lines.json just to start a translation.
    return { refs: [], direction: dir };
  }


  async function copyToClipboard(text) {
    const value = String(text == null ? '' : text);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (_) {
      return false;
    }
  }

  function parseCountsInput(raw) {
    const s = String(raw || '').trim();
    if (!s) return { values: null, error: '' };
    const parts = s.split(/[\s,，、;；]+/).filter(Boolean);
    const values = [];
    for (const p of parts) {
      if (!/^\d+$/.test(p)) {
        return { values: null, error: t('home.countsFormatErr') };
      }
      const n = Number(p);
      if (!n || n > 200) {
        return { values: null, error: t('home.countsRangeErr') };
      }
      values.push(n);
    }
    return { values, error: '' };
  }

  function stanzaStartsFromText(text) {
    const lines = translationSourceLines(text);
    const starts = [];
    let sawContent = false;
    let pendingBreak = false;
    let contentIdx = 0;
    for (const line of lines) {
      if (line === '') {
        if (sawContent) pendingBreak = true;
        continue;
      }
      if (pendingBreak) {
        starts.push(contentIdx);
        pendingBreak = false;
      }
      sawContent = true;
      contentIdx++;
    }
    return starts;
  }

  function resultStanzaStarts(result, fallbackStarts) {
    const raw = result && Array.isArray(result.stanza_breaks) ? result.stanza_breaks : null;
    if (raw && raw.length) {
      const nums = raw.map(x => Number(x)).filter(x => Number.isFinite(x) && x >= 0);
      if (nums.length) return new Set(nums);
    }
    return new Set(fallbackStarts || []);
  }

  let briefToastTimer = null;

  function showBriefToast(msg) {
    let el = document.getElementById('brief-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'brief-toast';
      el.className = 'brief-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    if (briefToastTimer) {
      clearTimeout(briefToastTimer);
      briefToastTimer = null;
    }
    el.textContent = String(msg || '');
    el.classList.remove('fading');
    el.classList.add('visible');
    briefToastTimer = setTimeout(() => {
      el.classList.add('fading');
      briefToastTimer = setTimeout(() => {
        el.classList.remove('visible', 'fading');
        briefToastTimer = null;
      }, 320);
    }, 1280);
  }

  const ROUNDS_STORAGE_KEY = 'hymn-rounds';
  const transSession = {
    sourceText: '',
    direction: '',
    counts: null,
    title: '',
    rounds: [],
    activeIdx: 0,
    markMode: false,
    editMode: false,
    // Working (possibly unsaved) manual edits for the latest round: { lineIdx: text }
    draftEdits: {},
    // Current project association: { client_id, cloud_id, cloud_version, title, status, is_public, hymn_no, title_zh, title_en, version }
    project: null,
    loadSeq: 0,
    onRetranslate: null,
    onBusySync: null
  };

  let resultRenderSeq = 0;

  function serializeRounds(rounds, withCandidates) {
    return (rounds || []).map(r => ({
      round: r.round,
      result: r.result,
      meta: Object.assign({
        direction: r.meta && r.meta.direction || '',
        title: r.meta && r.meta.title || '',
        refs: r.meta && Array.isArray(r.meta.refs) ? r.meta.refs : [],
        stanzaStarts: r.meta && Array.isArray(r.meta.stanzaStarts) ? r.meta.stanzaStarts : []
      }, withCandidates ? { candidates: r.meta && Array.isArray(r.meta.candidates) ? r.meta.candidates : [] } : {}),
      marks: Array.isArray(r.marks) ? r.marks : [],
      edits: r.edits && typeof r.edits === 'object' ? r.edits : {}
    }));
  }

  function saveRoundsSession() {
    if (!transSession.rounds.length) return;
    try {
      const payload = {
        sourceText: transSession.sourceText,
        direction: transSession.direction,
        counts: transSession.counts,
        title: transSession.title || '',
        activeIdx: transSession.activeIdx,
        project: transSession.project || null,
        draftEdits: transSession.draftEdits || {},
        rounds: serializeRounds(transSession.rounds, true)
      };
      sessionStorage.setItem(ROUNDS_STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function loadRoundsSession() {
    try {
      const raw = sessionStorage.getItem(ROUNDS_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.rounds) || !parsed.rounds.length) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function collectRejectedTexts(rounds) {
    return MARKS.collectRejectedTexts(rounds);
  }

  function collectRejectedMarks(rounds) {
    return MARKS.collectRejectedMarks(rounds);
  }

  /* Inline manual editing & LCS diff helpers (v2.0.0 Feature 1) */
  function computeLcsMatchedB(aTokens, bTokens) {
    const m = aTokens.length;
    const n = bTokens.length;
    const matched = new Array(n).fill(false);
    if (!m || !n) return matched;
    if (m * n > 160000) {
      // Prefix/suffix fallback for very long lines
      let p = 0;
      while (p < m && p < n && aTokens[p] === bTokens[p]) { matched[p] = true; p++; }
      let s = 0;
      while (s < (m - p) && s < (n - p) && aTokens[m - 1 - s] === bTokens[n - 1 - s]) {
        matched[n - 1 - s] = true;
        s++;
      }
      return matched;
    }
    const stride = n + 1;
    const dp = new Uint16Array((m + 1) * stride);
    for (let i = m - 1; i >= 0; i--) {
      const row = i * stride;
      const nextRow = (i + 1) * stride;
      const ai = aTokens[i];
      for (let j = n - 1; j >= 0; j--) {
        if (ai === bTokens[j]) {
          dp[row + j] = dp[nextRow + j + 1] + 1;
        } else {
          const down = dp[nextRow + j];
          const right = dp[row + j + 1];
          dp[row + j] = down >= right ? down : right;
        }
      }
    }
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (aTokens[i] === bTokens[j]) {
        matched[j] = true;
        i++;
        j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + j + 1]) {
        i++;
      } else {
        j++;
      }
    }
    return matched;
  }

  function computeEditSpans(aiText, userText, dir) {
    const a = String(aiText == null ? '' : aiText);
    const b = String(userText == null ? '' : userText);
    if (!b || a === b) return [];

    if (dir === 'en->zh') {
      const aChars = Array.from(a);
      const bUnits = [];
      let pos = 0;
      for (const ch of Array.from(b)) {
        bUnits.push({ ch, start: pos, end: pos + ch.length });
        pos += ch.length;
      }
      const matched = computeLcsMatchedB(aChars, bUnits.map(u => u.ch));
      const spans = [];
      for (let k = 0; k < bUnits.length; k++) {
        if (matched[k]) continue;
        const u = bUnits[k];
        if (spans.length && spans[spans.length - 1].end === u.start) {
          spans[spans.length - 1].end = u.end;
        } else {
          spans.push({ start: u.start, end: u.end });
        }
      }
      return spans;
    }

    // Word-level LCS for English / other targets
    const tokRe = /[A-Za-z0-9'’]+|\s+|[^\sA-Za-z0-9'’]+/g;
    const tokenize = (str) => {
      const all = [];
      const words = [];
      let m;
      tokRe.lastIndex = 0;
      while ((m = tokRe.exec(str)) !== null) {
        const isSpace = /^\s+$/.test(m[0]);
        const item = { text: m[0], start: m.index, end: m.index + m[0].length, isSpace, wordIdx: -1 };
        if (!isSpace) {
          item.wordIdx = words.length;
          words.push(m[0]);
        }
        all.push(item);
      }
      return { all, words };
    };
    const aTok = tokenize(a);
    const bTok = tokenize(b);
    const matchedWords = computeLcsMatchedB(aTok.words, bTok.words);
    const spans = [];
    for (let k = 0; k < bTok.all.length; k++) {
      const item = bTok.all[k];
      if (item.isSpace) continue;
      if (matchedWords[item.wordIdx]) continue;
      if (spans.length) {
        const prev = spans[spans.length - 1];
        const between = b.slice(prev.end, item.start);
        if (/^\s*$/.test(between)) {
          prev.end = item.end;
          continue;
        }
      }
      spans.push({ start: item.start, end: item.end });
    }
    return spans;
  }

  function getEffectiveLineText(round, lineObj, lineIdx, includeDraft) {
    const key = String(lineIdx);
    if (includeDraft && transSession.draftEdits && Object.prototype.hasOwnProperty.call(transSession.draftEdits, key)) {
      return String(transSession.draftEdits[key]);
    }
    if (round && round.edits && round.edits[key] && typeof round.edits[key].text === 'string') {
      return String(round.edits[key].text);
    }
    return String(lineObj && lineObj.out != null ? lineObj.out : '');
  }

  function getSavedLineText(round, lineObj, lineIdx) {
    const key = String(lineIdx);
    if (round && round.edits && round.edits[key] && typeof round.edits[key].text === 'string') {
      return String(round.edits[key].text);
    }
    return String(lineObj && lineObj.out != null ? lineObj.out : '');
  }

  function hasUnsavedEdits() {
    if (!transSession.rounds.length || !transSession.draftEdits) return false;
    const keys = Object.keys(transSession.draftEdits);
    if (!keys.length) return false;
    const latest = transSession.rounds[transSession.rounds.length - 1];
    const lines = (latest && latest.result && Array.isArray(latest.result.lines)) ? latest.result.lines : [];
    for (const k of keys) {
      const idx = Number(k);
      const lineObj = lines.find((l, i) => (Number.isFinite(Number(l.i)) ? Number(l.i) : i) === idx);
      const saved = getSavedLineText(latest, lineObj, idx);
      if (String(transSession.draftEdits[k]) !== saved) return true;
    }
    return false;
  }

  function buildRoundEditsMap(round, dir, includeDraft) {
    const out = {};
    const lines = (round && round.result && Array.isArray(round.result.lines)) ? round.result.lines : [];
    lines.forEach((line, idx) => {
      const lineIdx = Number.isFinite(Number(line.i)) ? Number(line.i) : idx;
      const aiText = String(line.out || '');
      const eff = getEffectiveLineText(round, line, lineIdx, includeDraft);
      if (eff !== aiText) {
        out[String(lineIdx)] = {
          text: eff,
          spans: computeEditSpans(aiText, eff, dir)
        };
      }
    });
    return out;
  }

  function deriveProjectTitle(sourceText, explicitTitle, proj) {
    if (proj && proj.title && String(proj.title).trim()) return String(proj.title).trim();
    if (proj && proj.title_zh && String(proj.title_zh).trim()) return String(proj.title_zh).trim();
    if (proj && proj.title_en && String(proj.title_en).trim()) return String(proj.title_en).trim();
    if (explicitTitle && String(explicitTitle).trim()) return String(explicitTitle).trim();
    const lines = translationContentLines(sourceText || '');
    if (lines.length) return truncateStr(lines[0], 60);
    return t('mine.untitled');
  }

  function buildProjectDataSnapshot() {
    return {
      sourceText: transSession.sourceText,
      direction: transSession.direction,
      counts: transSession.counts,
      title: transSession.title || '',
      rounds: serializeRounds(transSession.rounds, false),
      activeIdx: transSession.activeIdx
    };
  }

  function buildDraftTextForResult(result, meta, editsMap) {
    const lines = Array.isArray(result && result.lines) ? result.lines : [];
    const starts = resultStanzaStarts(result, meta && meta.stanzaStarts);
    const parts = [];
    lines.forEach((line, idx) => {
      const lineIdx = Number.isFinite(Number(line.i)) ? Number(line.i) : idx;
      if (starts.has(lineIdx) && idx !== 0) parts.push('');
      const edited = editsMap && editsMap[String(lineIdx)] && typeof editsMap[String(lineIdx)].text === 'string'
        ? editsMap[String(lineIdx)].text
        : String(line.out || '');
      parts.push(edited);
    });
    return parts.join('\n');
  }

  function buildParallelTextForResult(result, meta, editsMap) {
    const lines = Array.isArray(result && result.lines) ? result.lines : [];
    const dir = (result && result.direction) || (meta && meta.direction) || 'en->zh';
    const starts = resultStanzaStarts(result, meta && meta.stanzaStarts);
    const parts = [];
    lines.forEach((line, idx) => {
      const lineIdx = Number.isFinite(Number(line.i)) ? Number(line.i) : idx;
      if (starts.has(lineIdx) && idx !== 0) parts.push('');
      const outText = editsMap && editsMap[String(lineIdx)] && typeof editsMap[String(lineIdx)].text === 'string'
        ? editsMap[String(lineIdx)].text
        : String(line.out || '');
      const srcText = String(line.src || '');
      const zhLine = dir === 'en->zh' ? outText : srcText;
      const enLine = dir === 'en->zh' ? srcText : outText;
      const [first, second] = parallelPair(zhLine, enLine);
      parts.push(first);
      parts.push(second);
    });
    return parts.join('\n');
  }

  async function handleSubmitToTGBR(project, data) {
    const p = project || {};
    const d = data || {};
    const rounds = Array.isArray(d.rounds) ? d.rounds : [];
    const latest = rounds.length ? rounds[rounds.length - 1] : null;
    const title = deriveProjectTitle(d.sourceText, p.title || d.title, p);
    const dir = p.direction || d.direction || (latest && latest.result && latest.result.direction) || '';
    const user = ACC ? ACC.getUser() : null;
    const translator = user ? ACC.displayName(user) : '';

    const metaLines = [];
    if (p.hymn_no) metaLines.push(`${t('submit.metaHymnNo')}：${p.hymn_no}`);
    if (p.title_zh) metaLines.push(`${t('submit.metaTitleZh')}：${p.title_zh}`);
    if (p.title_en) metaLines.push(`${t('submit.metaTitleEn')}：${p.title_en}`);
    if (!p.title_zh && !p.title_en && title) metaLines.push(`${t('submit.metaTitleZh')}：${title}`);
    if (dir) metaLines.push(`${t('submit.metaDirection')}：${directionLabel(dir)}`);
    if (translator) metaLines.push(`${t('submit.metaTranslator')}：${translator}`);

    const parallelText = latest && latest.result
      ? buildParallelTextForResult(latest.result, latest.meta || {}, latest.edits || {})
      : String(d.sourceText || '');

    const fullBody = (metaLines.length ? metaLines.join('\n') + '\n\n' : '') + parallelText;
    const subject = `${t('submit.subjectPrefix')}${title}`;
    const toAddr = SUBMIT_EMAIL ? encodeURIComponent(SUBMIT_EMAIL) : '';
    const ccParam = 'cc=' + encodeURIComponent('isaiah.overcomer@gmail.com');
    const subjParam = 'subject=' + encodeURIComponent(subject);
    const fullMailto = `mailto:${toAddr}?${ccParam}&${subjParam}&body=${encodeURIComponent(fullBody)}`;

    if (fullMailto.length > 1800) {
      await copyToClipboard(fullBody);
      const shortMailto = `mailto:${toAddr}?${ccParam}&${subjParam}&body=${encodeURIComponent(t('submit.shortBody'))}`;
      showBriefToast(SUBMIT_EMAIL ? t('submit.copiedToast') : t('submit.copiedAndBlankToast'));
      window.location.href = shortMailto;
    } else {
      if (!SUBMIT_EMAIL) showBriefToast(t('submit.emailBlankHint'));
      window.location.href = fullMailto;
    }
  }

  async function saveCurrentProjectVersion(note, opts) {
    if (!ACC) return null;
    const o = opts || {};
    if (o.commitEdits !== false && transSession.rounds.length) {
      const latest = transSession.rounds[transSession.rounds.length - 1];
      const dir = (latest.result && latest.result.direction) || transSession.direction || 'en->zh';
      latest.edits = buildRoundEditsMap(latest, dir, true);
      transSession.draftEdits = {};
    }
    const proj = transSession.project || {};
    const title = deriveProjectTitle(transSession.sourceText, transSession.title, proj);
    const data = buildProjectDataSnapshot();
    const saveOpts = {
      client_id: proj.client_id || undefined,
      cloud_id: proj.cloud_id || undefined,
      cloud_version: proj.cloud_version != null ? proj.cloud_version : undefined,
      title,
      direction: transSession.direction || '',
      data,
      note: note || '',
      is_public: proj.is_public,
      hymn_no: proj.hymn_no,
      title_zh: proj.title_zh,
      title_en: proj.title_en,
      onConflict: async (currentVersion) => {
        if (window.confirm(t('trans.conflictPrompt', { v: currentVersion }))) return 'overwrite';
        if (window.confirm(t('trans.conflictReloadPrompt', { v: currentVersion }))) return 'reload';
        return 'cancel';
      }
    };

    let res;
    try {
      res = await ACC.saveProjectVersion(saveOpts);
    } catch (err) {
      if (err && err.code === 'local_full') {
        showBriefToast(t('trans.localFull'));
      } else {
        showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
      }
      throw err;
    }

    if (res.reload && res.cloud_id) {
      try {
        const fresh = await ACC.getCloud(res.cloud_id);
        if (fresh && fresh.data) {
          loadProjectIntoHome(fresh, fresh.data, true);
          showBriefToast(t('trans.conflictReloaded'));
        }
      } catch (err) {
        showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
      }
      return res;
    }
    if (res.cancelled) return res;

    transSession.project = Object.assign({}, proj, {
      client_id: res.client_id,
      cloud_id: res.cloud_id || proj.cloud_id || null,
      cloud_version: res.cloudVersion != null ? res.cloudVersion : proj.cloud_version,
      version: res.version,
      title,
      direction: transSession.direction || proj.direction || '',
      status: proj.status || 'draft'
    });
    saveRoundsSession();

    if (!o.silent) {
      if (res.cloudError) {
        showBriefToast(t('trans.savedLocalCloudWarn', { n: res.localVersion || res.version }));
      } else {
        showBriefToast(t('trans.savedVersion', { n: res.version }));
      }
    }
    if (res.warning === 'pruned') {
      setTimeout(() => showBriefToast(t('trans.quotaPruned')), 1600);
    } else if (res.warning === 'near_quota' || res.warning === 'near_count') {
      setTimeout(() => showBriefToast(t('trans.quotaNear')), 1600);
    }
    return res;
  }

  function loadProjectIntoHome(proj, data, isCloud) {
    const p = proj || {};
    const d = data || {};
    const rounds = Array.isArray(d.rounds) ? d.rounds.map((r, i) => ({
      round: r.round || (i + 1),
      result: r.result,
      meta: r.meta || {},
      marks: Array.isArray(r.marks) ? r.marks : [],
      edits: r.edits && typeof r.edits === 'object' ? r.edits : {}
    })) : [];

    transSession.sourceText = String(d.sourceText || '');
    transSession.direction = String(d.direction || p.direction || '');
    transSession.counts = Array.isArray(d.counts) ? d.counts : null;
    transSession.title = String(p.title || d.title || '');
    transSession.rounds = rounds;
    transSession.activeIdx = rounds.length
      ? Math.max(0, Math.min(rounds.length - 1, Number(d.activeIdx != null ? d.activeIdx : rounds.length - 1)))
      : 0;
    transSession.markMode = false;
    transSession.editMode = false;
    transSession.draftEdits = {};
    transSession.project = {
      client_id: p.client_id || (isCloud ? (ACC && ACC.findLocalByCloudId(p.id) && ACC.findLocalByCloudId(p.id).client_id) || (ACC ? ACC.uuid() : '') : ''),
      cloud_id: isCloud ? (p.id || p.cloud_id || null) : (p.cloud_id || null),
      cloud_version: isCloud ? (Number(p.version) || 1) : (p.cloud_version || null),
      version: Number(p.version) || 1,
      title: p.title || d.title || '',
      direction: p.direction || d.direction || '',
      status: p.status || 'draft',
      is_public: Boolean(p.is_public),
      hymn_no: p.hymn_no || '',
      title_zh: p.title_zh || '',
      title_en: p.title_en || ''
    };
    transSession.loadSeq++;

    homeDraftState.text = transSession.sourceText;
    homeDraftState.url = '';
    homeDraftState.direction = transSession.direction || (isEnglish() ? 'zh->en' : 'auto');
    homeDraftState.directionChosen = Boolean(transSession.direction);
    homeDraftState.counts = Array.isArray(transSession.counts) ? transSession.counts.join(',') : '';
    homeDraftState.extractedTitle = transSession.title;

    if (rounds.length) {
      saveRoundsSession();
    } else {
      try { sessionStorage.removeItem(ROUNDS_STORAGE_KEY); } catch (_) {}
    }
  }

  /* Basis tooltip (Task 3) */
  let basisTooltipEl = null;
  let basisTooltipAnchor = null;
  let basisTooltipCloseTimer = null;
  let basisTooltipPinned = false;
  let basisGlobalListenersBound = false;
  let basisOpenToken = 0;

  function clearBasisCloseTimer() {
    if (basisTooltipCloseTimer) {
      clearTimeout(basisTooltipCloseTimer);
      basisTooltipCloseTimer = null;
    }
  }

  function closeBasisTooltip() {
    clearBasisCloseTimer();
    basisOpenToken++;
    basisTooltipPinned = false;
    basisTooltipAnchor = null;
    if (basisTooltipEl) {
      basisTooltipEl.hidden = true;
      basisTooltipEl.textContent = '';
    }
  }

  function scheduleBasisTooltipClose() {
    if (basisTooltipPinned) return;
    clearBasisCloseTimer();
    basisTooltipCloseTimer = setTimeout(() => {
      closeBasisTooltip();
    }, 180);
  }

  function ensureBasisTooltipDom() {
    if (!basisTooltipEl) {
      basisTooltipEl = document.createElement('div');
      basisTooltipEl.id = 'basis-tooltip';
      basisTooltipEl.className = 'basis-tooltip';
      basisTooltipEl.setAttribute('role', 'tooltip');
      basisTooltipEl.hidden = true;
      basisTooltipEl.addEventListener('mouseenter', () => clearBasisCloseTimer());
      basisTooltipEl.addEventListener('mouseleave', () => scheduleBasisTooltipClose());
      document.body.appendChild(basisTooltipEl);
    }
    if (!basisGlobalListenersBound) {
      basisGlobalListenersBound = true;
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && basisTooltipEl && !basisTooltipEl.hidden) {
          const prev = basisTooltipAnchor;
          closeBasisTooltip();
          if (prev && document.contains(prev)) {
            try { prev.focus({ preventScroll: true }); } catch (_) {}
          }
        }
      });
      document.addEventListener('pointerdown', (ev) => {
        if (!basisTooltipEl || basisTooltipEl.hidden) return;
        if (basisTooltipEl.contains(ev.target)) return;
        if (basisTooltipAnchor && basisTooltipAnchor.contains(ev.target)) return;
        closeBasisTooltip();
      });
      window.addEventListener('resize', () => {
        if (basisTooltipEl && !basisTooltipEl.hidden && basisTooltipAnchor) {
          positionBasisTooltip(basisTooltipAnchor);
        }
      });
    }
    return basisTooltipEl;
  }

  function positionBasisTooltip(anchor) {
    if (!basisTooltipEl || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const margin = 10;
    const gap = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    basisTooltipEl.style.left = '0px';
    basisTooltipEl.style.top = '0px';
    const tipRect = basisTooltipEl.getBoundingClientRect();
    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.max(margin, Math.min(vw - tipRect.width - margin, left));
    const belowTop = rect.bottom + gap;
    const aboveTop = rect.top - gap - tipRect.height;
    let top;
    if (belowTop + tipRect.height <= vh - margin) {
      top = belowTop;
    } else if (aboveTop >= margin) {
      top = aboveTop;
    } else {
      top = Math.max(margin, Math.min(vh - tipRect.height - margin, belowTop));
    }
    basisTooltipEl.style.left = `${Math.round(left)}px`;
    basisTooltipEl.style.top = `${Math.round(top)}px`;
  }

  async function openBasisTooltip(anchor, spanData, pinned) {
    if (transSession.markMode) return;
    if (!anchor || !spanData) return;
    clearBasisCloseTimer();
    const token = ++basisOpenToken;
    const tip = ensureBasisTooltipDom();
    basisTooltipAnchor = anchor;
    basisTooltipPinned = Boolean(pinned);
    tip.textContent = '';

    const head = document.createElement('div');
    head.className = 'basis-tooltip-head';
    const title = document.createElement('span');
    title.className = 'basis-tooltip-title';
    title.textContent = t('basis.title');
    head.appendChild(title);
    const basisList = Array.isArray(spanData.basis) ? spanData.basis : [];
    const isSelf = Boolean(spanData.self) || !basisList.length;
    if (isSelf) {
      const selfTag = document.createElement('span');
      selfTag.className = 'basis-type-tag basis-type-self';
      selfTag.textContent = t('basis.selfTag');
      head.appendChild(selfTag);
    }
    tip.appendChild(head);

    if (isSelf) {
      const msg = document.createElement('p');
      msg.className = 'basis-self-msg';
      msg.textContent = t('basis.selfMsg');
      tip.appendChild(msg);
      tip.hidden = false;
      positionBasisTooltip(anchor);
      return;
    }

    const displays = await Promise.all(basisList.map(item => (
      item ? resolveBasisDisplay(item).catch(() => null) : Promise.resolve(null)
    )));
    if (token !== basisOpenToken || basisTooltipAnchor !== anchor) return;

    const listEl = document.createElement('div');
    listEl.className = 'basis-items';
    for (let i = 0; i < basisList.length; i++) {
      const item = basisList[i];
      if (!item) continue;
      const display = displays[i] || {};
      const card = document.createElement('div');
      card.className = 'basis-item';

      const metaRow = document.createElement('div');
      metaRow.className = 'basis-item-meta';
      const isVerse = item.type === 'verse' || String(item.link || '').startsWith('#/bible/');
      const typeTag = document.createElement('span');
      typeTag.className = isVerse ? 'basis-type-tag basis-type-verse' : 'basis-type-tag basis-type-hymn';
      typeTag.textContent = isVerse ? t('basis.typeVerse') : t('basis.typeHymn');
      metaRow.appendChild(typeTag);
      const refText = display.ref || item.ref;
      if (refText) {
        const refEl = document.createElement('span');
        refEl.className = 'basis-item-ref';
        refEl.textContent = String(refText);
        metaRow.appendChild(refEl);
      }
      card.appendChild(metaRow);

      const zhNode = item.zh ? (() => {
        const el = document.createElement('div');
        el.className = 'basis-item-zh';
        el.textContent = String(item.zh);
        return el;
      })() : null;
      const enNode = item.en ? (() => {
        const el = document.createElement('div');
        el.className = 'basis-item-en';
        el.textContent = String(item.en);
        return el;
      })() : null;
      for (const node of parallelPair(zhNode, enNode)) {
        if (node) card.appendChild(node);
      }
      const contextText = display.context != null ? display.context : item.context;
      if (contextText) {
        const ctxEl = document.createElement('div');
        ctxEl.className = 'basis-item-context';
        ctxEl.textContent = String(contextText);
        card.appendChild(ctxEl);
      }
      if (typeof item.link === 'string' && item.link.startsWith('#/')) {
        const linkEl = document.createElement('a');
        linkEl.className = 'basis-item-link';
        linkEl.href = item.link;
        linkEl.textContent = t('basis.goSource');
        linkEl.addEventListener('click', () => {
          closeBasisTooltip();
        });
        card.appendChild(linkEl);
      }
      listEl.appendChild(card);
    }
    tip.appendChild(listEl);

    tip.hidden = false;
    positionBasisTooltip(anchor);
  }

  function findNonOverlappingMatches(text, items, getNeedle) {
    const s = String(text || '');
    if (!s || !Array.isArray(items) || !items.length) return [];
    const sorted = items
      .map((item, idx) => ({ item, idx, needle: String(getNeedle(item) || '') }))
      .filter(x => x.needle.length > 0)
      .sort((a, b) => b.needle.length - a.needle.length || a.idx - b.idx);

    const ranges = [];
    for (const entry of sorted) {
      let pos = 0;
      while (pos <= s.length - entry.needle.length) {
        const found = s.indexOf(entry.needle, pos);
        if (found === -1) break;
        const end = found + entry.needle.length;
        const overlaps = ranges.some(r => found < r.end && end > r.start);
        if (!overlaps) {
          ranges.push({ start: found, end, item: entry.item });
          break;
        }
        pos = found + 1;
      }
    }
    ranges.sort((a, b) => a.start - b.start);
    return ranges;
  }

  function renderOutDisplayContent(container, text, lineIdx, spansForLine, marksForLine, options) {
    const opts = options || {};
    const s = String(text == null ? '' : text);
    container.textContent = '';

    const hasMarks = Array.isArray(marksForLine) && marksForLine.length > 0;
    const leftoverHits = Array.isArray(opts.leftoverHits)
      ? opts.leftoverHits.map(x => MARKS.normalizeMarkText(x)).filter(Boolean)
      : [];

    if (opts.markMode || hasMarks) {
      const markMatches = MARKS.findAllMatches(s, marksForLine || [], m => m.text);
      const leftoverMatches = leftoverHits.length
        ? MARKS.findAllMatches(s, leftoverHits, h => h)
            .filter(lm => !markMatches.some(mm => lm.start < mm.end && lm.end > mm.start))
            .map(lm => ({ start: lm.start, end: lm.end, item: { text: lm.item, _leftover: true } }))
        : [];
      const combinedMarks = markMatches.concat(leftoverMatches).sort((a, b) => a.start - b.start);
      const shownRemoveFor = new Set();
      let cursor = 0;
      for (const m of combinedMarks) {
        if (m.start > cursor) {
          container.appendChild(document.createTextNode(s.slice(cursor, m.start)));
        }
        const isLeftover = Boolean(m.item && m.item._leftover);
        const markEl = document.createElement('mark');
        markEl.className = isLeftover ? 'reject-mark reject-leftover' : 'reject-mark';
        const txtSpan = document.createElement('span');
        txtSpan.textContent = s.slice(m.start, m.end);
        markEl.appendChild(txtSpan);
        const removeKey = m.item && m.item.text;
        if (!isLeftover && !opts.readOnlyMarks && typeof opts.onRemoveMark === 'function' && !shownRemoveFor.has(removeKey)) {
          shownRemoveFor.add(removeKey);
          const rmBtn = document.createElement('button');
          rmBtn.type = 'button';
          rmBtn.className = 'mark-remove-btn';
          rmBtn.textContent = t('trans.markRemove');
          rmBtn.setAttribute('aria-label', t('trans.markRemoveAria'));
          rmBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            opts.onRemoveMark(lineIdx, m.item.text);
          });
          markEl.appendChild(rmBtn);
        }
        container.appendChild(markEl);
        cursor = m.end;
      }
      if (cursor < s.length) {
        container.appendChild(document.createTextNode(s.slice(cursor)));
      }
      if (!s) container.appendChild(document.createTextNode(''));
      return;
    }

    const editSpans = Array.isArray(opts.userEditSpans)
      ? opts.userEditSpans.filter(sp => sp && sp.end > sp.start && sp.start >= 0 && sp.end <= s.length)
      : [];

    const leftoverMatches = leftoverHits.length
      ? MARKS.findAllMatches(s, leftoverHits, h => h)
          .filter(lm => !editSpans.some(ep => lm.start < ep.end && lm.end > ep.start))
      : [];

    const basisMatches = opts.noBasis
      ? []
      : findNonOverlappingMatches(s, spansForLine || [], sp => sp.span.tgt_span);

    // Combine edit spans (priority), leftover exact hits, and non-overlapping basis spans
    const combined = [];
    for (const ep of editSpans) {
      combined.push({ kind: 'edit', start: ep.start, end: ep.end });
    }
    for (const lm of leftoverMatches) {
      combined.push({ kind: 'leftover', start: lm.start, end: lm.end });
    }
    for (const bm of basisMatches) {
      const overlapsHigher = combined.some(c => bm.start < c.end && bm.end > c.start);
      if (!overlapsHigher) {
        combined.push({ kind: 'basis', start: bm.start, end: bm.end, item: bm.item });
      }
    }
    combined.sort((a, b) => a.start - b.start);

    if (!combined.length) {
      container.appendChild(document.createTextNode(s));
      return;
    }

    let cursor = 0;
    for (const m of combined) {
      if (m.start > cursor) {
        container.appendChild(document.createTextNode(s.slice(cursor, m.start)));
      }
      if (m.kind === 'edit') {
        const el = document.createElement('span');
        el.className = 'user-edit';
        el.textContent = s.slice(m.start, m.end);
        container.appendChild(el);
      } else if (m.kind === 'leftover') {
        const markEl = document.createElement('mark');
        markEl.className = 'reject-mark reject-leftover';
        markEl.textContent = s.slice(m.start, m.end);
        container.appendChild(markEl);
      } else {
        const spObj = m.item.span;
        const basisList = Array.isArray(spObj.basis) ? spObj.basis : [];
        const isSelf = Boolean(spObj.self) || !basisList.length;
        const el = document.createElement('span');
        el.className = isSelf ? 'basis-span basis-self' : 'basis-span';
        el.tabIndex = 0;
        el.dataset.spanIdx = String(m.item.globalIdx);
        el.textContent = s.slice(m.start, m.end);

        el.addEventListener('mouseenter', () => {
          if (!transSession.markMode && !transSession.editMode) openBasisTooltip(el, spObj, false);
        });
        el.addEventListener('mouseleave', () => {
          scheduleBasisTooltipClose();
        });
        el.addEventListener('focus', () => {
          if (!transSession.markMode && !transSession.editMode) openBasisTooltip(el, spObj, true);
        });
        el.addEventListener('click', (ev) => {
          if (transSession.markMode || transSession.editMode) return;
          ev.stopPropagation();
          if (basisTooltipAnchor === el && basisTooltipEl && !basisTooltipEl.hidden && basisTooltipPinned) {
            closeBasisTooltip();
          } else {
            openBasisTooltip(el, spObj, true);
          }
        });
        el.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            if (transSession.markMode || transSession.editMode) return;
            ev.preventDefault();
            openBasisTooltip(el, spObj, true);
          }
        });
        container.appendChild(el);
      }
      cursor = m.end;
    }
    if (cursor < s.length) {
      container.appendChild(document.createTextNode(s.slice(cursor)));
    }
  }

  /* Mark-mode floating button (Task 4) */
  let markFloatBtnEl = null;
  let pendingMarkSelection = null;
  let markSelectionListenersBound = false;

  function syncMarkSelectionBtn() {
    const btn = document.getElementById('mark-selection-btn');
    const hint = document.getElementById('mark-selection-hint');
    const hasSel = Array.isArray(pendingMarkSelection) && pendingMarkSelection.length > 0;
    if (btn) btn.disabled = !hasSel;
    if (hint) hint.hidden = hasSel;
  }

  function hideMarkFloatBtn() {
    pendingMarkSelection = null;
    if (markFloatBtnEl) markFloatBtnEl.hidden = true;
    syncMarkSelectionBtn();
  }

  function extractCleanRangeText(range) {
    const frag = range.cloneContents();
    frag.querySelectorAll('.mark-remove-btn').forEach(btn => btn.remove());
    return MARKS.normalizeMarkText(frag.textContent || '');
  }

  function addMarksFromSelection() {
    if (!Array.isArray(pendingMarkSelection) || !pendingMarkSelection.length) return;
    const items = pendingMarkSelection.slice();
    const activeRound = transSession.rounds[transSession.activeIdx];
    if (!activeRound || transSession.activeIdx !== transSession.rounds.length - 1) {
      hideMarkFloatBtn();
      return;
    }
    if (!Array.isArray(activeRound.marks)) activeRound.marks = [];
    let added = 0;
    let hitLimit = false;
    let hitTooLong = false;
    for (const seg of items) {
      const res = MARKS.addMarkLimited(activeRound.marks, seg, { maxCount: 40, maxLen: 80 });
      if (res.ok) {
        added++;
      } else if (res.reason === 'limit_reached') {
        hitLimit = true;
      } else if (res.reason === 'too_long') {
        hitTooLong = true;
      }
    }
    try {
      const s2 = window.getSelection();
      if (s2) s2.removeAllRanges();
    } catch (_) {}
    hideMarkFloatBtn();
    if (added > 0) {
      saveRoundsSession();
      renderActiveRound();
    }
    if (hitLimit) {
      showBriefToast(t('trans.markLimitReached', { max: 40 }));
    } else if (hitTooLong) {
      showBriefToast(t('trans.markTooLong', { max: 80 }));
    }
  }

  function evaluateMarkSelection() {
    if (!transSession.markMode) {
      hideMarkFloatBtn();
      return;
    }
    const table = document.getElementById('trans-table');
    if (!table) {
      hideMarkFloatBtn();
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      hideMarkFloatBtn();
      return;
    }
    const rawRange = sel.getRangeAt(0);
    if (!table.contains(rawRange.commonAncestorContainer) &&
        !rawRange.intersectsNode(table)) {
      hideMarkFloatBtn();
      return;
    }

    const displays = table.querySelectorAll('.out-display');
    const rawSegments = [];
    let anchorRect = null;
    for (const d of displays) {
      if (!rawRange.intersectsNode(d)) continue;
      let clipped;
      try {
        clipped = rawRange.cloneRange();
        if (!d.contains(clipped.startContainer)) {
          clipped.setStart(d, 0);
        }
        if (!d.contains(clipped.endContainer)) {
          clipped.setEnd(d, d.childNodes.length);
        }
      } catch (_) {
        continue;
      }
      if (clipped.collapsed) continue;
      const text = extractCleanRangeText(clipped);
      if (!text) continue;
      const lineIdx = Number(d.dataset.lineIdx);
      if (!Number.isFinite(lineIdx)) continue;
      rawSegments.push({ lineIdx, text });
      if (!anchorRect) {
        const r = clipped.getBoundingClientRect();
        if (r && (r.width > 0 || r.height > 0)) anchorRect = r;
      }
    }

    const marksToAdd = MARKS.splitSelectionSegments(rawSegments);
    if (!marksToAdd.length) {
      hideMarkFloatBtn();
      return;
    }

    pendingMarkSelection = marksToAdd;
    syncMarkSelectionBtn();

    if (!anchorRect) {
      if (markFloatBtnEl) markFloatBtnEl.hidden = true;
      return;
    }

    if (!markFloatBtnEl) {
      markFloatBtnEl = document.createElement('button');
      markFloatBtnEl.type = 'button';
      markFloatBtnEl.id = 'mark-float-btn';
      markFloatBtnEl.className = 'mark-float-btn';
      markFloatBtnEl.textContent = t('trans.markFloat');
      markFloatBtnEl.hidden = true;
      markFloatBtnEl.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      markFloatBtnEl.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      markFloatBtnEl.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        addMarksFromSelection();
      });
      document.body.appendChild(markFloatBtnEl);
    }

    markFloatBtnEl.textContent = t('trans.markFloat');
    markFloatBtnEl.hidden = false;
    const btnRect = markFloatBtnEl.getBoundingClientRect();
    const margin = 8;
    let left = anchorRect.left + anchorRect.width / 2 - btnRect.width / 2;
    left = Math.max(margin, Math.min(window.innerWidth - btnRect.width - margin, left));
    let top = anchorRect.top - btnRect.height - 8;
    if (top < margin) top = anchorRect.bottom + 8;
    top = Math.max(margin, Math.min(window.innerHeight - btnRect.height - margin, top));
    markFloatBtnEl.style.left = `${Math.round(left)}px`;
    markFloatBtnEl.style.top = `${Math.round(top)}px`;
  }

  function ensureMarkSelectionListeners() {
    if (markSelectionListenersBound) return;
    markSelectionListenersBound = true;
    document.addEventListener('selectionchange', () => {
      if (transSession.markMode) evaluateMarkSelection();
    });
    document.addEventListener('pointerup', () => {
      if (transSession.markMode) setTimeout(evaluateMarkSelection, 20);
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') hideMarkFloatBtn();
    });
  }

  /* Canvas screenshot generator (Task 5) */
  function wrapCanvasText(ctx, text, maxWidth) {
    const str = String(text == null ? '' : text).trim();
    if (!str) return [''];
    if (ctx.measureText(str).width <= maxWidth) return [str];
    const hasSpaces = /\s/.test(str) && /[A-Za-z]/.test(str);
    const lines = [];
    if (hasSpaces) {
      const words = str.split(/\s+/);
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
          current = candidate;
        } else {
          if (current) lines.push(current);
          if (ctx.measureText(word).width <= maxWidth) {
            current = word;
          } else {
            let chunk = '';
            for (const ch of Array.from(word)) {
              if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
                lines.push(chunk);
                chunk = ch;
              } else {
                chunk += ch;
              }
            }
            current = chunk;
          }
        }
      }
      if (current) lines.push(current);
    } else {
      let current = '';
      for (const ch of Array.from(str)) {
        if (ctx.measureText(current + ch).width > maxWidth && current) {
          lines.push(current);
          current = ch;
        } else {
          current += ch;
        }
      }
      if (current) lines.push(current);
    }
    return lines.length ? lines : [''];
  }

  async function renderTranslationCanvasBlob(options) {
    const opts = options || {};
    const activeRound = transSession.rounds[transSession.activeIdx];
    const result = opts.result || (activeRound && activeRound.result);
    const meta = opts.meta || (activeRound && activeRound.meta) || {};
    if (!result || !Array.isArray(result.lines) || !result.lines.length) {
      throw new Error(t('trans.shotNoResult'));
    }

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch (_) {}

    const cs = getComputedStyle(document.documentElement);
    const cssVar = (name, fallback) => (cs.getPropertyValue(name) || '').trim() || fallback;
    const bgColor = cssVar('--bg', '#f5efe3');
    const surfaceColor = cssVar('--surface', '#fbf7ee');
    const textColor = cssVar('--text', '#2a211a');
    const mutedColor = cssVar('--text-muted', '#6b5b48');
    const borderColor = cssVar('--border', '#d8c8ae');
    const ruleColor = cssVar('--rule', '#b08d57');
    const accentColor = cssVar('--accent', '#9b3a26');
    const accentTextColor = cssVar('--accent-text', '#fbf7ee');
    const serifFont = cssVar('--font-serif', '"Noto Serif TC", Georgia, serif');
    const enFont = cssVar('--font-en', 'Georgia, serif');

    const includeSrc = typeof opts.includeSource === 'boolean'
      ? opts.includeSource
      : Boolean(document.getElementById('shot-include-src') && document.getElementById('shot-include-src').checked);

    const dir = result.direction || meta.direction || 'en->zh';
    const info = await getVersionInfo();
    const versionStr = info && info.version ? `v${info.version}` : '';
    const siteTitle = t('site.title');
    const footerText = versionStr ? `${siteTitle} ${versionStr}` : siteTitle;

    const lines = result.lines;
    const starts = resultStanzaStarts(result, meta.stanzaStarts);
    const useActiveDraft = !opts.result && activeRound && transSession.activeIdx === transSession.rounds.length - 1;
    const editsOverride = opts.edits || (activeRound && activeRound.edits) || {};
    const stanzas = [];
    let curStanza = [];
    lines.forEach((line, idx) => {
      const lineIdx = Number.isFinite(Number(line.i)) ? Number(line.i) : idx;
      if (starts.has(lineIdx) && idx !== 0 && curStanza.length) {
        stanzas.push(curStanza);
        curStanza = [];
      }
      const outText = opts.result
        ? (editsOverride[String(lineIdx)] && typeof editsOverride[String(lineIdx)].text === 'string'
          ? editsOverride[String(lineIdx)].text
          : String(line.out || ''))
        : getEffectiveLineText(activeRound, line, lineIdx, useActiveDraft);
      curStanza.push({
        src: String(line.src || '').trim(),
        out: String(outText || '').trim()
      });
    });
    if (curStanza.length) stanzas.push(curStanza);

    const extractedTitle = String(
      (opts.title != null ? opts.title : (meta.title != null ? meta.title : transSession.title)) || ''
    ).trim();
    const firstSrc = lines[0] && lines[0].src ? String(lines[0].src).trim() : '';
    const titleText = extractedTitle || firstSrc || t('trans.shotFallbackTitle');

    const cssWidth = 1080;
    const scale = 2;
    const outerPad = 56;
    const cardPadX = 68;
    const cardPadTop = 64;
    const cardPadBottom = 56;
    const cardWidth = cssWidth - outerPad * 2;
    const contentWidth = cardWidth - cardPadX * 2;
    const sealSize = 64;
    const titleMaxWidth = contentWidth - sealSize - 24;

    const scratch = document.createElement('canvas');
    const mctx = scratch.getContext('2d');

    const titleFont = `700 36px ${serifFont}`;
    const stanzaLabelFont = `700 24px ${serifFont}`;
    const outFont = `500 32px ${isEnglish() ? enFont : serifFont}`;
    const srcFont = `400 22px ${isEnglish() ? serifFont : enFont}`;
    const footerFont = `400 20px ${serifFont}`;

    mctx.font = titleFont;
    const titleLines = wrapCanvasText(mctx, titleText, titleMaxWidth).slice(0, 2);

    const layoutStanzas = stanzas.map((stLines, sIdx) => {
      const items = stLines.map(item => {
        let primaryText = item.out;
        let secondaryText = '';
        if (includeSrc) {
          const zhLine = dir === 'en->zh' ? item.out : item.src;
          const enLine = dir === 'en->zh' ? item.src : item.out;
          const [firstLine, secondLine] = parallelPair(zhLine, enLine);
          primaryText = firstLine || item.out;
          secondaryText = secondLine || '';
        }
        mctx.font = outFont;
        const wrappedOut = wrapCanvasText(mctx, primaryText, contentWidth);
        let wrappedSrc = [];
        if (includeSrc && secondaryText) {
          mctx.font = srcFont;
          wrappedSrc = wrapCanvasText(mctx, secondaryText, contentWidth);
        }
        return { wrappedOut, wrappedSrc };
      });
      return {
        label: formatStanzaLabel(sIdx + 1),
        items
      };
    });

    let y = outerPad + cardPadTop;
    const headerHeight = Math.max(sealSize, titleLines.length * 48);
    y += headerHeight + 32;
    y += 28; // decorative rule + gap

    for (let sIdx = 0; sIdx < layoutStanzas.length; sIdx++) {
      if (sIdx > 0) y += 28;
      y += 38; // stanza label
      for (const item of layoutStanzas[sIdx].items) {
        y += item.wrappedOut.length * 48;
        if (item.wrappedSrc.length) {
          y += 6 + item.wrappedSrc.length * 32;
        }
        y += 14;
      }
    }

    y += 28; // space before footer rule
    y += 44; // footer text
    const totalHeight = Math.ceil(y + cardPadBottom + outerPad);

    const canvas = document.createElement('canvas');
    canvas.width = cssWidth * scale;
    canvas.height = totalHeight * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // Outer paper/ink background
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, cssWidth, totalHeight);

    // Inner classical card
    const cardX = outerPad;
    const cardY = outerPad;
    const cardH = totalHeight - outerPad * 2;
    ctx.fillStyle = surfaceColor;
    ctx.fillRect(cardX, cardY, cardWidth, cardH);

    // Card border + double top rule
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(cardX, cardY, cardWidth, cardH);

    ctx.fillStyle = ruleColor;
    ctx.fillRect(cardX, cardY, cardWidth, 5);
    ctx.fillRect(cardX, cardY + 9, cardWidth, 1.5);

    // Vermilion seal square top-left
    const contentX = cardX + cardPadX;
    let curY = cardY + cardPadTop;
    ctx.fillStyle = accentColor;
    ctx.fillRect(contentX, curY, sealSize, sealSize);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(contentX + 4, curY + 4, sealSize - 8, sealSize - 8);
    ctx.fillStyle = accentTextColor;
    ctx.font = `700 36px ${serifFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('詩', contentX + sealSize / 2, curY + sealSize / 2 + 1);

    // Title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = textColor;
    ctx.font = titleFont;
    const titleX = contentX + sealSize + 24;
    const titleStartY = curY + Math.max(0, (sealSize - titleLines.length * 46) / 2);
    titleLines.forEach((tl, idx) => {
      ctx.fillText(tl, titleX, titleStartY + idx * 48);
    });

    curY += headerHeight + 32;

    // Header divider
    ctx.strokeStyle = ruleColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(contentX, curY);
    ctx.lineTo(contentX + contentWidth, curY);
    ctx.stroke();
    curY += 28;

    // Stanzas
    for (let sIdx = 0; sIdx < layoutStanzas.length; sIdx++) {
      const st = layoutStanzas[sIdx];
      if (sIdx > 0) curY += 28;
      ctx.fillStyle = accentColor;
      ctx.font = stanzaLabelFont;
      ctx.fillText(st.label, contentX, curY);
      curY += 38;

      for (const item of st.items) {
        ctx.fillStyle = textColor;
        ctx.font = outFont;
        for (const ol of item.wrappedOut) {
          ctx.fillText(ol, contentX, curY);
          curY += 48;
        }
        if (item.wrappedSrc.length) {
          curY += 6;
          ctx.fillStyle = mutedColor;
          ctx.font = srcFont;
          for (const sl of item.wrappedSrc) {
            ctx.fillText(sl, contentX, curY);
            curY += 32;
          }
        }
        curY += 14;
      }
    }

    // Footer
    curY += 28;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(contentX, curY);
    ctx.lineTo(contentX + contentWidth, curY);
    ctx.stroke();
    curY += 18;

    ctx.fillStyle = mutedColor;
    ctx.font = footerFont;
    ctx.textAlign = 'right';
    ctx.fillText(footerText, contentX + contentWidth, curY);

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error(t('trans.shotGenError')));
      }, 'image/png');
    });
  }

  function formatShotFilename() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `hymn-translation-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
  }

  function renderActiveRound() {
    const active = transSession.rounds[transSession.activeIdx];
    if (!active) return;
    return renderTranslationResultInternal(active.result, active.meta || {}, {
      roundIndex: transSession.activeIdx,
      totalRounds: transSession.rounds.length,
      marks: active.marks || [],
      edits: active.edits || {}
    });
  }

  function renderTranslationResult(result, meta) {
    const m = meta || {};
    const roundEntry = {
      round: 1,
      result,
      meta: m,
      marks: [],
      edits: {}
    };
    transSession.rounds = [roundEntry];
    transSession.activeIdx = 0;
    transSession.markMode = false;
    transSession.editMode = false;
    transSession.draftEdits = {};
    renderTranslationResultInternal(result, m, {
      roundIndex: 0,
      totalRounds: 1,
      marks: [],
      edits: {}
    });
  }

  async function renderTranslationResultInternal(result, meta, roundCtx) {
    closeBasisTooltip();
    hideMarkFloatBtn();
    ensureMarkSelectionListeners();

    const box = document.getElementById('trans-result');
    if (!box) return;
    const seq = ++resultRenderSeq;
    let hymns = null;
    try { hymns = await loadHymns(); } catch (_) {}
    try { await loadBooks(); } catch (_) {}
    if (seq !== resultRenderSeq) return;
    if (!box.isConnected || document.getElementById('trans-result') !== box) return;
    const lines = Array.isArray(result.lines) ? result.lines : [];
    const dir = result.direction || meta.direction || 'en->zh';
    const starts = resultStanzaStarts(result, meta.stanzaStarts);

    const roundIndex = roundCtx ? roundCtx.roundIndex : 0;
    const totalRounds = roundCtx ? roundCtx.totalRounds : 1;
    const isLatestRound = roundIndex === totalRounds - 1;
    const activeRound = transSession.rounds[roundIndex] || { result, meta, marks: [], edits: (roundCtx && roundCtx.edits) || {} };
    const marks = (roundCtx && Array.isArray(roundCtx.marks)) ? roundCtx.marks : [];
    const effectiveMarkMode = isLatestRound && transSession.markMode && !transSession.editMode;
    const effectiveEditMode = isLatestRound && transSession.editMode;

    const lineStates = lines.map((line, idx) => {
      const lineIdx = Number.isFinite(Number(line.i)) ? Number(line.i) : idx;
      const aiText = String(line.out || '');
      const effText = getEffectiveLineText(activeRound, line, lineIdx, isLatestRound);
      const isEdited = effText !== aiText;
      const target = Number(line.target) || 0;
      const got = isEdited ? outputCountForLine(effText, dir) : (Number(line.got) || outputCountForLine(effText, dir));
      const ok = isEdited ? (target > 0 ? got === target : true) : (line.ok !== false && target === got);
      const editSpans = isEdited ? computeEditSpans(aiText, effText, dir) : [];
      return { line, idx, lineIdx, aiText, effText, isEdited, target, got, ok, editSpans };
    });

    const totalTarget = lineStates.reduce((sum, ls) => sum + ls.target, 0);
    const totalGot = lineStates.reduce((sum, ls) => sum + ls.got, 0);
    const okCount = lineStates.filter(ls => ls.ok).length;

    const allSpans = Array.isArray(result.spans) ? result.spans : [];
    const spansByLine = new Map();
    allSpans.forEach((sp, globalIdx) => {
      if (!sp || !sp.tgt_span) return;
      const li = Number(sp.i);
      if (!Number.isFinite(li)) return;
      if (!spansByLine.has(li)) spansByLine.set(li, []);
      spansByLine.get(li).push({ span: sp, globalIdx });
    });

    const marksByLine = new Map();
    for (const m of marks) {
      if (!m || !m.text) continue;
      const li = Number(m.i);
      if (!Number.isFinite(li)) continue;
      if (!marksByLine.has(li)) marksByLine.set(li, []);
      marksByLine.get(li).push(m);
    }

    const outFirst = isEnglish() ? (dir === 'zh->en') : (dir === 'en->zh');
    const col1Label = outFirst ? t('trans.colDraft') : t('trans.colSource');
    const col2Label = outFirst ? t('trans.colSource') : t('trans.colDraft');

    let html = `<div class="section-ornament"><span>${esc(t('trans.sectionTitle'))}</span></div>`;
    if (window.HymnModelPicker && window.HymnModelPicker.responseExhausted(result)) {
      html += `<div class="notice-box model-quota-note" role="status">${esc(window.HymnModelPicker.message(result))}</div>`;
    }
    html += '<div class="result-summary">';
    html += directionBadge(dir);
    html += `<span class="badge badge-round">${esc(t('trans.roundBadge', { n: roundIndex + 1 }))}</span>`;
    if (transSession.project && transSession.project.version) {
      html += `<span class="badge">${esc(t('mine.versionBadge', { n: transSession.project.version }))}</span>`;
    }
    if (result.model) html += `<span>${esc(t('trans.model', { model: result.model }))}</span>`;
    html += `<span>${esc(t('trans.linesCount', { n: lines.length }))}</span>`;
    html += `<span id="res-target-actual">${esc(t('trans.targetActual', { target: fmtNum(totalTarget), got: fmtNum(totalGot) }))}</span>`;
    html += `<span id="res-matched-count">${esc(t('trans.matchedCount', { ok: fmtNum(okCount), total: fmtNum(lines.length) }))}</span>`;
    if (typeof result.elapsed_ms === 'number') html += `<span>${esc(t('trans.elapsedSec', { sec: (result.elapsed_ms / 1000).toFixed(1) }))}</span>`;
    if (typeof result.repair_rounds === 'number' && result.repair_rounds > 0) {
      html += `<span>${esc(t('trans.repairRounds', { n: fmtNum(result.repair_rounds) }))}</span>`;
    }
    html += '</div>';

    if (result.kept_edits && typeof result.kept_edits === 'object' && Number(result.kept_edits.total) > 0) {
      html += `<div class="kept-edits-status" role="status">${esc(t('trans.keptEdits', {
        kept: fmtNum(Number(result.kept_edits.kept) || 0),
        total: fmtNum(Number(result.kept_edits.total) || 0)
      }))}</div>`;
    }

    const strategy = typeof result.strategy === 'string' ? result.strategy : '';
    const attempts = Math.max(0, Math.round(Number(result.attempts) || 0));
    const pluralS = attempts === 1 ? '' : 's';
    const reasons = Array.isArray(result.regen_reasons) ? result.regen_reasons : [];
    const reasonText = reasons.map((r) => (r === 'rhyme' ? t('trans.reasonRhyme') : r === 'rejected' ? t('trans.reasonRejected') : '')).filter(Boolean).join(t('trans.reasonSep'));
    if ((strategy === 'holistic' || strategy === 'initial') && attempts > 0) {
      html += `<div class="trans-strategy-status" role="status"><span>${esc(t('trans.regenNoBetter', { n: fmtNum(attempts), s: pluralS }))}${reasonText ? esc(t('trans.reasonWrap', { r: reasonText })) : ''}</span></div>`;
    }
    if (strategy === 'stanza' || strategy === 'hymn') {
      html += `<div class="trans-strategy-status" role="status"><span>${esc(t(strategy === 'hymn' ? 'trans.strategyHymn' : 'trans.strategyStanza', { n: fmtNum(attempts), s: pluralS }))}${reasonText ? esc(t('trans.reasonWrap', { r: reasonText })) : ''}</span></div>`;
    }
    if (strategy === 'line_patch') {
      const patched = formatPatchedLines(result.patched_lines);
      const msg = patched
        ? t('trans.patchWarning', { lines: patched })
        : t('trans.patchWarningNoLines');
      html += `<p class="trans-patch-warning" role="status">${esc(msg)}</p>`;
    }
    if (result.rhyme_check && typeof result.rhyme_check === 'object') {
      const pairs = Math.max(0, Number(result.rhyme_check.pairs) || 0);
      const matched = Math.max(0, Number(result.rhyme_check.matched) || 0);
      const rhymeMsg = pairs === 0
        ? t('trans.rhymeNoPairs')
        : t('trans.rhymeCheck', {
          matched: fmtNum(matched),
          pairs: fmtNum(pairs),
          status: result.rhyme_check.ok ? t('trans.rhymePassed') : t('trans.rhymeReview')
        });
      html += '<div class="trans-rhyme-status" role="status">';
      html += `<span>${esc(rhymeMsg)}</span>`;
      html += `<span class="trans-status-note">${esc(t('trans.rhymeHeuristic'))}</span>`;
      html += '</div>';
    }

    const rawRejectedReport = Array.isArray(result.rejected_report) ? result.rejected_report : [];
    const rejectedReport = rawRejectedReport
      .map(entry => {
        if (!entry || typeof entry !== 'object') return null;
        const li = Number(entry.i);
        if (!Number.isInteger(li) || li < 0) return null;
        const hits = Array.isArray(entry.hits)
          ? entry.hits.map(h => MARKS.normalizeMarkText(h)).filter(Boolean)
          : [];
        const kind = entry.kind === 'similar' ? 'similar' : 'exact';
        return { i: li, hits, kind };
      })
      .filter(Boolean);

    const leftoverByLine = new Map();
    for (const entry of rejectedReport) {
      if (entry.kind !== 'exact' || !entry.hits.length) continue;
      if (!leftoverByLine.has(entry.i)) leftoverByLine.set(entry.i, []);
      const arr = leftoverByLine.get(entry.i);
      for (const h of entry.hits) {
        if (!arr.includes(h)) arr.push(h);
      }
    }

    const rejectedHitsCount = typeof result.rejected_hits === 'number' && result.rejected_hits > 0
      ? result.rejected_hits
      : 0;
    const similarHitsCount = typeof result.similar_hits === 'number' && result.similar_hits > 0
      ? result.similar_hits
      : 0;

    if (rejectedReport.length > 0 || rejectedHitsCount > 0 || similarHitsCount > 0) {
      const reportLineCount = rejectedReport.length > 0
        ? new Set(rejectedReport.map(e => e.i)).size
        : 0;
      const hasExactReport = rejectedReport.some(e => e.kind === 'exact');
      const hasSimilarReport = rejectedReport.some(e => e.kind === 'similar');
      html += '<div class="rejected-hits-note muted small" role="status">';
      if (rejectedReport.length > 0) {
        const headingKey = (!hasExactReport && hasSimilarReport && rejectedHitsCount === 0)
          ? 'trans.similarHitsNote'
          : 'trans.rejectedHitsNote';
        html += `<p class="rejected-hits-summary">${esc(t(headingKey, { n: fmtNum(reportLineCount) }))}</p>`;
        html += '<ul class="rejected-report-list">';
        for (const entry of rejectedReport) {
          const lineLabel = t('trans.markLineLabel', { n: fmtNum(entry.i + 1) });
          const hitsStr = entry.hits
            .map(h => (isEnglish() ? `"${h}"` : `「${h}」`))
            .join(isEnglish() ? ', ' : '、');
          const simNote = entry.kind === 'similar' ? t('trans.rejectedSimilarTag') : '';
          html += `<li>${esc(t('trans.rejectedReportItem', { line: lineLabel, hits: hitsStr, note: simNote }))}</li>`;
        }
        html += '</ul>';
      } else {
        if (rejectedHitsCount > 0) {
          html += `<p class="rejected-hits-summary">${esc(t('trans.rejectedHitsNote', { n: fmtNum(rejectedHitsCount) }))}</p>`;
        }
        if (similarHitsCount > 0) {
          html += `<p class="rejected-hits-summary">${esc(t('trans.similarHitsNote', { n: fmtNum(similarHitsCount) }))}</p>`;
        }
      }
      html += '</div>';
    }

    html += `<p class="draft-disclaimer">${esc(t('trans.disclaimer'))}</p>`;

    html += `<div class="trans-table${effectiveMarkMode ? ' mark-mode' : ''}${effectiveEditMode ? ' edit-mode' : ''}" id="trans-table">`;
    html += `<div class="trans-head"><div>${esc(col1Label)}</div><div>${esc(col2Label)}</div><div>${esc(t('trans.colTarget'))}</div><div>${esc(t('trans.colActual'))}</div></div>`;

    const sortedStarts = Array.from(starts).sort((a, b) => a - b);
    lineStates.forEach((ls) => {
      const { line, idx, lineIdx, target, got, ok } = ls;
      if (starts.has(lineIdx) && idx !== 0) {
        const sPos = sortedStarts.indexOf(lineIdx);
        const stanzaNum = sPos >= 0 ? sPos + 2 : 2;
        html += `<div class="stanza-break"><span>${esc(formatStanzaLabel(stanzaNum))}</span></div>`;
      }
      const srcCell = `<div class="trans-src">${esc(line.src || '')}</div>`;
      const outCell = `<div class="trans-out"><div class="out-display" data-line-idx="${esc(lineIdx)}" data-row-idx="${idx}"${effectiveEditMode ? ' tabindex="0" role="textbox"' : ''}></div></div>`;
      html += `<div class="trans-row${ok ? '' : ' mismatch'}" data-line-idx="${esc(lineIdx)}" data-row-idx="${idx}" data-direction="${esc(dir)}" data-target="${target}">`;
      html += outFirst ? (outCell + srcCell) : (srcCell + outCell);
      html += `<div class="trans-target" data-label="${esc(t('trans.colTarget'))}">${target || '—'}</div>`;
      html += `<div class="trans-got" data-label="${esc(t('trans.colActual'))}"><span class="got-num">${got || '—'}</span>${ok ? `<span class="ok-mark" title="${esc(t('trans.okTitle'))}">○</span>` : `<span class="mismatch-badge">${esc(t('trans.mismatchBadge'))}</span>`}</div>`;
      html += '</div>';
    });
    html += '</div>';

    html += `<div class="color-legend" aria-label="Color legend">`;
    html += `<span class="legend-item"><span class="legend-swatch legend-swatch-basis">${esc(t('trans.legendBasis'))}</span></span>`;
    html += `<span class="legend-item"><span class="legend-swatch legend-swatch-self">${esc(t('trans.legendSelf'))}</span></span>`;
    html += `<span class="legend-item"><span class="legend-swatch legend-swatch-reject">${esc(t('trans.legendReject'))}</span></span>`;
    html += `<span class="legend-item"><span class="legend-swatch legend-swatch-edit">${esc(t('trans.legendEdit'))}</span></span>`;
    html += '</div>';
    html += `<p class="basis-legend">${esc(t('trans.basisLegend'))}</p>`;

    if (result.rhyme) {
      html += `<div class="result-notes"><p><strong>${esc(t('trans.rhymeLabel'))}</strong>：<span class="rhyme-caution">${esc(t('trans.rhymeCaution'))}</span>${esc(typeof result.rhyme === 'string' ? result.rhyme : JSON.stringify(result.rhyme))}</p></div>`;
    }
    if (result.notes) {
      const notes = Array.isArray(result.notes) ? result.notes : [result.notes];
      html += '<div class="result-notes">';
      for (const n of notes) {
        if (!n) continue;
        html += `<p><strong>${esc(t('trans.notesLabel'))}</strong>：${esc(typeof n === 'string' ? n : JSON.stringify(n))}</p>`;
      }
      html += '</div>';
    }

    const loggedIn = Boolean(ACC && ACC.isLoggedIn());
    const isPublic = Boolean(transSession.project && transSession.project.is_public);

    const retransBtnLabel = (isLatestRound && marks.length > 0)
      ? t('trans.retranslateWithMarksBtn', { n: fmtNum(marks.length) })
      : t('trans.retranslateBtn');

    html += '<div class="retrans-panel" id="retrans-panel">';
    html += '<div class="retrans-controls">';
    html += `<button type="button" class="btn btn-secondary${effectiveEditMode ? ' active' : ''}" id="toggle-edit-mode" aria-pressed="${effectiveEditMode ? 'true' : 'false'}"${isLatestRound ? '' : ' disabled'}>${esc(effectiveEditMode ? t('trans.editDoneBtn') : t('trans.editBtn'))}</button>`;
    html += `<button type="button" class="btn btn-secondary" id="save-edits-btn"${isLatestRound ? '' : ' disabled'}>${esc(t('trans.saveEditsBtn'))}</button>`;
    html += `<button type="button" class="btn btn-secondary${effectiveMarkMode ? ' active' : ''}" id="toggle-mark-mode" aria-pressed="${effectiveMarkMode ? 'true' : 'false'}"${isLatestRound ? '' : ' disabled'}>${esc(t('trans.markBtn'))}</button>`;
    html += `<button type="button" class="btn btn-primary" id="retranslate-btn"${isLatestRound ? '' : ' disabled'}>${esc(retransBtnLabel)}</button>`;
    html += `<div class="rounds-bar" id="rounds-bar" role="group" aria-label="${esc(t('trans.roundsAria'))}">`;
    for (let r = 0; r < totalRounds; r++) {
      html += `<button type="button" class="round-pill${r === roundIndex ? ' active' : ''}" data-round-idx="${r}" aria-pressed="${r === roundIndex ? 'true' : 'false'}">${esc(t('trans.roundBadge', { n: r + 1 }))}</button>`;
    }
    html += '</div>';
    html += '</div>';
    if (isLatestRound && (marks.length > 0 || effectiveMarkMode)) {
      html += '<div class="mark-summary" id="mark-summary">';
      if (effectiveMarkMode) {
        html += '<div class="mark-selection-bar">';
        html += `<button type="button" class="btn btn-secondary btn-sm" id="mark-selection-btn" disabled>${esc(t('trans.markSelectionBtn'))}</button>`;
        html += `<span class="mark-selection-hint muted small" id="mark-selection-hint">${esc(t('trans.markSelectionHint'))}</span>`;
        html += '</div>';
      }
      if (marks.length > 0) {
        html += '<div class="mark-summary-head">';
        html += `<span class="mark-summary-count">${esc(t('trans.markSummaryCount', { n: fmtNum(marks.length) }))}</span>`;
        html += `<button type="button" class="btn btn-secondary btn-sm" id="clear-all-marks-btn">${esc(t('trans.markClearAll'))}</button>`;
        html += '</div>';
        html += '<div class="mark-chip-list" role="list">';
        marks.forEach((m, mIdx) => {
          const lineLabel = t('trans.markLineLabel', { n: fmtNum(Number(m.i) + 1) });
          const aria = t('trans.markRemoveChipAria', { line: lineLabel, text: m.text });
          html += `<span class="mark-chip" role="listitem"><span class="mark-chip-label"><span class="mark-chip-line">${esc(lineLabel)}</span><span class="mark-chip-text">${esc(m.text)}</span></span><button type="button" class="mark-chip-remove" data-mark-idx="${mIdx}" aria-label="${esc(aria)}">×</button></span>`;
        });
        html += '</div>';
      } else {
        html += `<p class="mark-summary-empty muted small">${esc(t('trans.markSummaryEmpty'))}</p>`;
      }
      html += '</div>';
    }
    html += `<div class="public-toggle-wrap" style="margin-top:0.55rem">`;
    html += `<label class="public-toggle-label${loggedIn ? '' : ' disabled'}"><input type="checkbox" id="result-public-toggle"${isPublic ? ' checked' : ''}${loggedIn ? '' : ' disabled'}> ${esc(t('trans.publicToggle'))}</label>`;
    if (!loggedIn) html += `<span class="muted small">（${esc(t('trans.publicLoginHint'))}）</span>`;
    else {
      const badge = reviewBadgeHtml(transSession.project);
      const note = reviewNoteHtml(transSession.project);
      if (badge || note) html += `<span id="result-review-status"> ${badge}${note}</span>`;
      else html += `<span id="result-review-status"></span>`;
    }
    html += '</div>';
    if (effectiveEditMode) {
      html += `<p class="retrans-hint">${esc(t('trans.editHint'))}</p>`;
    }
    if (effectiveMarkMode) {
      html += `<p class="retrans-hint">${esc(t('trans.markHint'))}</p>`;
    }
    html += `<p class="retrans-hint">${esc(t('trans.retransHint'))}</p>`;
    html += '</div>';

    const isFinal = Boolean(transSession.project && transSession.project.status === 'final');
    html += '<div class="result-actions">';
    html += `<button type="button" class="btn btn-primary" id="copy-draft">${esc(t('trans.copyDraft'))}</button>`;
    html += `<button type="button" class="btn btn-secondary" id="copy-compare">${esc(t('trans.copyCompare'))}</button>`;
    html += `<button type="button" class="btn btn-secondary" id="shot-btn">${esc(t('trans.shotBtn'))}</button>`;
    html += `<label class="shot-compare-label"><input type="checkbox" id="shot-include-src"> ${esc(t('trans.shotIncludeSrc'))}</label>`;
    if (isFinal) {
      html += `<button type="button" class="btn btn-submit-tgbr" id="result-submit-tgbr">${esc(t('submit.btn'))}</button>`;
    }
    html += '</div>';

    html += `<details class="refs-details"><summary>${esc(t('trans.refsSummary'))}</summary>`;
    html += `<div class="refs-section"><h3>${esc(t('trans.corpusRefsHeading'))}</h3>`;
    if (meta.refs && meta.refs.length) {
      html += '<ul class="ref-list">';
      for (const ref of meta.refs) {
        const hKey = String(ref.h || '').trim();
        const refMeta = hymns && hymns.byKey ? hymns.byKey.get(hKey) : null;
        const refLabel = formatBasisHymnLabel(refMeta, hKey, ref.s, ref.n, ref.hymn || hKey);
        const refHref = hKey
          ? (ref.s != null && ref.n != null
            ? `#/hymn/${esc(hKey)}?s=${esc(ref.s)}&l=${esc(ref.n)}`
            : `#/hymn/${esc(hKey)}`)
          : '';
        const zhDiv = `<div class="ref-zh">${esc(ref.zh || '')}</div>`;
        const enDiv = `<div class="ref-en">${esc(ref.en || '')}</div>`;
        const [firstRef, secondRef] = parallelPair(zhDiv, enDiv);
        html += '<li class="ref-item">';
        html += firstRef + secondRef;
        html += `<div class="ref-meta">${refHref ? `<a href="${refHref}">${esc(refLabel)}</a>` : esc(refLabel)}</div>`;
        html += '</li>';
      }
      html += '</ul>';
    } else {
      html += `<p class="muted small">${esc(t('trans.corpusRefsEmpty'))}</p>`;
    }
    html += '</div>';

    html += `<div class="refs-section"><h3>${esc(t('trans.isaiahRefsHeading'))}</h3>`;
    const isaiahRefs = Array.isArray(result.isaiah_refs) ? result.isaiah_refs : [];
    if (isaiahRefs.length) {
      html += '<ul class="isaiah-ref-list">';
      for (const ref of isaiahRefs) {
        html += '<li class="ref-item">';
        if (ref.title) html += `<div class="ref-meta">${esc(ref.title)}</div>`;
        const zhDiv = ref.zh ? `<div class="ref-zh">${esc(ref.zh)}</div>` : '';
        const enDiv = ref.en ? `<div class="ref-en">${esc(ref.en)}</div>` : '';
        const [firstRef, secondRef] = parallelPair(zhDiv, enDiv);
        html += firstRef + secondRef;
        html += '</li>';
      }
      html += '</ul>';
    } else {
      html += `<p class="muted small">${esc(t('trans.isaiahRefsEmpty'))}</p>`;
    }
    html += '</div></details>';

    box.innerHTML = html;

    function updateSummaryCountsLive() {
      let sumGot = 0;
      let sumOk = 0;
      for (const ls of lineStates) {
        sumGot += ls.got;
        if (ls.ok) sumOk++;
      }
      const taEl = document.getElementById('res-target-actual');
      if (taEl) taEl.textContent = t('trans.targetActual', { target: fmtNum(totalTarget), got: fmtNum(sumGot) });
      const okEl = document.getElementById('res-matched-count');
      if (okEl) okEl.textContent = t('trans.matchedCount', { ok: fmtNum(sumOk), total: fmtNum(lineStates.length) });
    }

    function updateRowMeterLive(rowEl, ls, nextText) {
      const clean = String(nextText || '').replace(/[\r\n]+/g, ' ');
      ls.effText = clean;
      ls.isEdited = clean !== ls.aiText;
      ls.got = outputCountForLine(clean, dir);
      ls.ok = ls.target > 0 ? ls.got === ls.target : true;
      ls.editSpans = ls.isEdited ? computeEditSpans(ls.aiText, clean, dir) : [];
      if (rowEl) {
        rowEl.classList.toggle('mismatch', !ls.ok);
        const gotCell = rowEl.querySelector('.trans-got');
        if (gotCell) {
          gotCell.innerHTML = `<span class="got-num">${ls.got || '—'}</span>${ls.ok ? `<span class="ok-mark" title="${esc(t('trans.okTitle'))}">○</span>` : `<span class="mismatch-badge">${esc(t('trans.mismatchBadge'))}</span>`}`;
        }
      }
      updateSummaryCountsLive();
    }

    function renderSingleDisplay(disp, ls) {
      renderOutDisplayContent(
        disp,
        ls.effText,
        ls.lineIdx,
        spansByLine.get(ls.lineIdx) || [],
        marksByLine.get(ls.lineIdx) || [],
        {
          markMode: effectiveMarkMode,
          readOnlyMarks: !isLatestRound,
          userEditSpans: ls.editSpans,
          noBasis: effectiveEditMode,
          leftoverHits: leftoverByLine.get(ls.lineIdx) || [],
          onRemoveMark: (lIdx, txt) => {
            const cur = transSession.rounds[transSession.activeIdx];
            if (!cur || !Array.isArray(cur.marks)) return;
            cur.marks = cur.marks.filter(m => !(Number(m.i) === lIdx && m.text === txt));
            saveRoundsSession();
            renderActiveRound();
          }
        }
      );
    }

    function enterLineEdit(disp, ls) {
      if (!effectiveEditMode || !disp) return;
      if (disp.contentEditable === 'true') return;
      closeBasisTooltip();
      disp.contentEditable = 'true';
      disp.textContent = ls.effText;
      disp.focus();
      try {
        const range = document.createRange();
        range.selectNodeContents(disp);
        range.collapse(false);
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } catch (_) {}
    }

    const displays = box.querySelectorAll('.out-display');
    displays.forEach((disp) => {
      const rowIdx = Number(disp.dataset.rowIdx);
      const ls = lineStates[rowIdx];
      if (!ls) return;
      renderSingleDisplay(disp, ls);

      if (effectiveEditMode) {
        const rowEl = disp.closest('.trans-row');
        disp.addEventListener('click', () => enterLineEdit(disp, ls));
        disp.addEventListener('keydown', (ev) => {
          if (disp.contentEditable !== 'true' && (ev.key === 'Enter' || ev.key === ' ')) {
            ev.preventDefault();
            enterLineEdit(disp, ls);
            return;
          }
          if (ev.key === 'Enter') {
            ev.preventDefault();
            disp.blur();
          } else if (ev.key === 'Escape') {
            ev.preventDefault();
            disp.blur();
          }
        });
        disp.addEventListener('paste', (ev) => {
          ev.preventDefault();
          const clip = ev.clipboardData || window.clipboardData;
          const plain = (clip ? clip.getData('text/plain') : '').replace(/[\r\n]+/g, ' ');
          try {
            if (typeof document.execCommand === 'function') {
              document.execCommand('insertText', false, plain);
              return;
            }
          } catch (_) {}
          const sel = window.getSelection();
          if (sel && sel.rangeCount) {
            const range = sel.getRangeAt(0);
            range.deleteContents();
            range.insertNode(document.createTextNode(plain));
            range.collapse(false);
          } else {
            disp.textContent = (disp.textContent || '') + plain;
          }
          disp.dispatchEvent(new Event('input', { bubbles: true }));
        });
        disp.addEventListener('input', () => {
          const raw = disp.textContent || '';
          const clean = raw.replace(/[\r\n]+/g, ' ');
          if (clean !== raw) disp.textContent = clean;
          const key = String(ls.lineIdx);
          const savedText = getSavedLineText(activeRound, ls.line, ls.lineIdx);
          if (clean === savedText) {
            delete transSession.draftEdits[key];
          } else {
            transSession.draftEdits[key] = clean;
          }
          updateRowMeterLive(rowEl, ls, clean);
        });
        disp.addEventListener('blur', () => {
          if (disp.contentEditable !== 'true') return;
          disp.contentEditable = 'false';
          const clean = (disp.textContent || '').replace(/[\r\n]+/g, ' ');
          const key = String(ls.lineIdx);
          const savedText = getSavedLineText(activeRound, ls.line, ls.lineIdx);
          if (clean === savedText) {
            delete transSession.draftEdits[key];
          } else {
            transSession.draftEdits[key] = clean;
          }
          updateRowMeterLive(rowEl, ls, clean);
          renderSingleDisplay(disp, ls);
          saveRoundsSession();
        });
      }
    });

    const toggleEditBtn = document.getElementById('toggle-edit-mode');
    if (toggleEditBtn) {
      toggleEditBtn.addEventListener('click', () => {
        if (!isLatestRound) return;
        transSession.editMode = !transSession.editMode;
        if (transSession.editMode) {
          transSession.markMode = false;
          closeBasisTooltip();
          hideMarkFloatBtn();
        }
        renderActiveRound();
      });
    }

    const saveEditsBtn = document.getElementById('save-edits-btn');
    if (saveEditsBtn) {
      saveEditsBtn.addEventListener('click', async () => {
        if (!isLatestRound) return;
        saveEditsBtn.disabled = true;
        try {
          await saveCurrentProjectVersion(t('trans.saveEditsBtn'));
          renderActiveRound();
        } catch (_) {
        } finally {
          if (saveEditsBtn.isConnected) saveEditsBtn.disabled = false;
        }
      });
    }

    const toggleMarkBtn = document.getElementById('toggle-mark-mode');
    if (toggleMarkBtn) {
      toggleMarkBtn.addEventListener('click', () => {
        if (!isLatestRound) return;
        transSession.markMode = !transSession.markMode;
        if (transSession.markMode) {
          transSession.editMode = false;
          closeBasisTooltip();
        } else {
          hideMarkFloatBtn();
        }
        renderActiveRound();
      });
    }

    const markSelBtn = document.getElementById('mark-selection-btn');
    if (markSelBtn) {
      markSelBtn.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      markSelBtn.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      markSelBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        addMarksFromSelection();
      });
      syncMarkSelectionBtn();
    }

    const clearAllMarksBtn = document.getElementById('clear-all-marks-btn');
    if (clearAllMarksBtn) {
      clearAllMarksBtn.addEventListener('click', () => {
        if (!isLatestRound) return;
        const cur = transSession.rounds[transSession.activeIdx];
        if (!cur) return;
        cur.marks = [];
        saveRoundsSession();
        renderActiveRound();
      });
    }

    box.querySelectorAll('.mark-chip-remove[data-mark-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!isLatestRound) return;
        const idxToRemove = Number(btn.dataset.markIdx);
        const cur = transSession.rounds[transSession.activeIdx];
        if (!cur || !Array.isArray(cur.marks) || !Number.isInteger(idxToRemove)) return;
        if (idxToRemove < 0 || idxToRemove >= cur.marks.length) return;
        cur.marks.splice(idxToRemove, 1);
        saveRoundsSession();
        renderActiveRound();
      });
    });

    const publicToggle = document.getElementById('result-public-toggle');
    if (publicToggle && loggedIn) {
      publicToggle.addEventListener('change', async () => {
        const nextPublic = Boolean(publicToggle.checked);
        if (!transSession.project) {
          transSession.project = {
            client_id: ACC.uuid(),
            title: deriveProjectTitle(transSession.sourceText, transSession.title, null),
            direction: transSession.direction || dir,
            status: 'draft',
            is_public: nextPublic
          };
        } else {
          transSession.project.is_public = nextPublic;
        }
        saveRoundsSession();
        if (transSession.project.cloud_id) {
          try {
            const updated = await ACC.patchCloudMeta(transSession.project.cloud_id, { is_public: nextPublic });
            applyProjectReview(transSession.project, updated);
            if (transSession.project.client_id) ACC.updateLocalMeta(transSession.project.client_id, { is_public: nextPublic, review_status: transSession.project.review_status });
            const slot = document.getElementById('result-review-status');
            if (slot) slot.innerHTML = ' ' + reviewBadgeHtml(transSession.project) + reviewNoteHtml(transSession.project);
            showBriefToast(toastForPublicChange(transSession.project, nextPublic));
          } catch (err) {
            publicToggle.checked = !nextPublic;
            transSession.project.is_public = !nextPublic;
            showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
          }
        }
      });
    }

    const retransBtn = document.getElementById('retranslate-btn');
    if (retransBtn) {
      retransBtn.addEventListener('click', () => {
        if (!isLatestRound) return;
        if (hasUnsavedEdits() && !window.confirm(t('trans.unsavedWarn'))) return;
        if (typeof transSession.onRetranslate === 'function') {
          transSession.onRetranslate();
        }
      });
    }

    box.querySelectorAll('.round-pill[data-round-idx]').forEach(pill => {
      pill.addEventListener('click', () => {
        const nextIdx = Number(pill.dataset.roundIdx);
        if (!Number.isFinite(nextIdx) || nextIdx < 0 || nextIdx >= transSession.rounds.length) return;
        transSession.activeIdx = nextIdx;
        if (nextIdx !== transSession.rounds.length - 1) {
          transSession.markMode = false;
          transSession.editMode = false;
        }
        saveRoundsSession();
        renderActiveRound();
      });
    });

    const copyDraft = document.getElementById('copy-draft');
    if (copyDraft) {
      copyDraft.addEventListener('click', async () => {
        const curEdits = buildRoundEditsMap(activeRound, dir, isLatestRound);
        const ok = await copyToClipboard(buildDraftTextForResult(result, meta, curEdits));
        showBriefToast(ok ? t('common.copied') : t('common.copyFailed'));
      });
    }

    const copyCompare = document.getElementById('copy-compare');
    if (copyCompare) {
      copyCompare.addEventListener('click', async () => {
        const curEdits = buildRoundEditsMap(activeRound, dir, isLatestRound);
        const ok = await copyToClipboard(buildParallelTextForResult(result, meta, curEdits));
        showBriefToast(ok ? t('common.copied') : t('common.copyFailed'));
      });
    }

    const submitTgbrBtn = document.getElementById('result-submit-tgbr');
    if (submitTgbrBtn) {
      submitTgbrBtn.addEventListener('click', () => {
        const snap = buildProjectDataSnapshot();
        if (snap.rounds.length) {
          snap.rounds[snap.rounds.length - 1].edits = buildRoundEditsMap(activeRound, dir, isLatestRound);
        }
        handleSubmitToTGBR(transSession.project || {}, snap);
      });
    }

    const shotBtn = document.getElementById('shot-btn');
    if (shotBtn) {
      shotBtn.addEventListener('click', async () => {
        shotBtn.disabled = true;
        try {
          const blob = await renderTranslationCanvasBlob();
          const filename = formatShotFilename();
          const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
          let shared = false;
          if (isTouch && navigator.canShare && typeof File !== 'undefined') {
            try {
              const file = new File([blob], filename, { type: 'image/png' });
              if (navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file], title: t('site.title') });
                shared = true;
              }
            } catch (shareErr) {
              if (shareErr && shareErr.name === 'AbortError') shared = true;
            }
          }
          if (!shared) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }
        } catch (err) {
          showBriefToast(t('trans.shotFailed', { msg: err && err.message ? err.message : String(err) }));
        } finally {
          shotBtn.disabled = false;
        }
      });
    }

    if (typeof transSession.onBusySync === 'function') {
      transSession.onBusySync();
    }
  }

  window.__hymnResult = {
    render(result, meta) {
      renderTranslationResult(result, meta || {});
    }
  };

  window.__hymnShot = {
    toBlob(opts) {
      return renderTranslationCanvasBlob(opts);
    }
  };

  window.__hymnEdit = {
    async enter(lineIdx) {
      if (!transSession.rounds.length) return false;
      transSession.activeIdx = transSession.rounds.length - 1;
      transSession.markMode = false;
      transSession.editMode = true;
      await renderActiveRound();
      const disp = document.querySelector(`.out-display[data-line-idx="${lineIdx}"]`);
      if (disp) {
        disp.click();
        return true;
      }
      return false;
    },
    setText(lineIdx, text) {
      if (!transSession.rounds.length) return false;
      const clean = String(text == null ? '' : text).replace(/[\r\n]+/g, ' ');
      transSession.draftEdits[String(lineIdx)] = clean;
      const disp = document.querySelector(`.out-display[data-line-idx="${lineIdx}"]`);
      if (disp && transSession.editMode) {
        disp.textContent = clean;
        disp.dispatchEvent(new Event('input', { bubbles: true }));
        disp.blur();
      } else {
        renderActiveRound();
      }
      saveRoundsSession();
      return true;
    },
    async save() {
      const res = await saveCurrentProjectVersion(t('trans.saveEditsBtn'));
      await renderActiveRound();
      return res;
    }
  };

  const STANZA_LABEL_LINE_RE = /^\s*([一二三四五六七八九十]+[、.．]|\d+[.、．]?|副歌|Chorus|Refrain)\s*$/i;

  function parseHttpUrl(raw) {
    const trimmed = String(raw == null ? '' : raw).trim();
    if (!trimmed || /\s/.test(trimmed)) return null;
    try {
      const u = new URL(trimmed);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
      return u;
    } catch (_) {
      return null;
    }
  }

  function cleanExtractedLyrics(rawText) {
    const lines = String(rawText == null ? '' : rawText)
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .filter(line => !STANZA_LABEL_LINE_RE.test(line))
      .map(line => (line.trim() === '' ? '' : line));
    return lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/^\n+|\n+$/g, '');
  }

  const homeDraftState = {
    text: '',
    url: '',
    direction: '',
    directionChosen: false,
    counts: '',
    extractedTitle: '',
    extractedText: '',
    extractedUrl: '',
    shotIncludeSrc: false
  };

  function captureHomeDraftState() {
    const ta = document.getElementById('hymn-text');
    if (!ta) return;
    homeDraftState.text = ta.value;
    const urlInput = document.getElementById('hymn-url');
    if (urlInput) homeDraftState.url = urlInput.value;
    const dirSel = document.getElementById('trans-direction');
    if (dirSel) homeDraftState.direction = dirSel.value;
    const countsInput = document.getElementById('note-counts');
    if (countsInput) homeDraftState.counts = countsInput.value;
    const shotCb = document.getElementById('shot-include-src');
    if (shotCb) homeDraftState.shotIncludeSrc = Boolean(shotCb.checked);
  }

  // 詩歌初譯、詩歌初創兩頁共用的下半部：社群交流、工具與查詢、語料庫統計
  function studioSharedSectionsHtml(statsId) {
    return `
      <section class="community-entry" aria-labelledby="home-community-heading">
        <div class="section-ornament"><span id="home-community-heading">${esc(t('home.communityHeading'))}</span></div>
        <p class="community-entry-intro">${esc(t('home.communityIntro'))}</p>
        <div class="community-entry-grid">
          <a class="community-entry-card" href="#/mine">
            <span class="community-pill">${esc(t('home.communityBadgeMine'))}</span>
            <h3>${esc(t('home.quickMineTitle'))}</h3>
            <p>${esc(t('home.quickMineDesc'))}</p>
            <span class="community-cta">${esc(t('home.communityCta'))}</span>
          </a>
          <a class="community-entry-card" href="#/public">
            <span class="community-pill">${esc(t('home.communityBadgePublic'))}</span>
            <h3>${esc(t('home.quickPublicTitle'))}</h3>
            <p>${esc(t('home.quickPublicDesc'))}</p>
            <span class="community-cta">${esc(t('home.communityCta'))}</span>
          </a>
        </div>
        ${ACC && ACC.isLoggedIn() ? '' : `<p class="community-login-hint">${esc(t('home.communityLoginHint'))}</p>`}
      </section>

      <section class="tools-entry" aria-labelledby="home-tools-heading">
        <div class="section-ornament"><span id="home-tools-heading">${esc(t('home.toolsHeading'))}</span></div>
        <div class="quick-grid">
          <a class="quick-card" href="#/search"><h3>${esc(t('home.quickSearchTitle'))}</h3><p>${esc(t('home.quickSearchDesc'))}</p></a>
          <a class="quick-card" href="#/hymns"><h3>${esc(t('home.quickHymnsTitle'))}</h3><p>${esc(t('home.quickHymnsDesc'))}</p></a>
          <a class="quick-card" href="#/rhyme"><h3>${esc(t('home.quickRhymeTitle'))}</h3><p>${esc(t('home.quickRhymeDesc'))}</p></a>
          <a class="quick-card" href="#/bible"><h3>${esc(t('home.quickBibleTitle'))}</h3><p>${esc(t('home.quickBibleDesc'))}</p></a>
        </div>
      </section>

      <section class="corpus-stats" id="${statsId}" aria-labelledby="${statsId}-heading">
        <div class="section-ornament"><span id="${statsId}-heading">${esc(t('home.statsHeading'))}</span></div>
        <div class="corpus-stats-body"><p class="muted small">${esc(t('home.statsLoading'))}</p></div>
      </section>
    `;
  }

  function renderLocalBannerHtml() {
    if (!ACC || ACC.isLoggedIn() || ACC.isBannerDismissed() || !ACC.listLocal().length) return '';
    return `
      <div class="local-banner" id="local-only-banner" role="status">
        <span>${esc(t('banner.localOnly'))}</span>
        <span class="local-banner-actions">
          <button type="button" class="btn btn-primary btn-sm" data-banner-login="1">${esc(t('auth.signIn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" data-banner-dismiss="1">${esc(t('banner.dismiss'))}</button>
        </span>
      </div>
    `;
  }

  function bindLocalBanner(root) {
    if (!root) return;
    const banner = root.querySelector('#local-only-banner');
    if (!banner) return;
    const dismissBtn = banner.querySelector('[data-banner-dismiss]');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        if (ACC) ACC.dismissBanner();
        banner.remove();
      });
    }
    const loginBtn = banner.querySelector('[data-banner-login]');
    if (loginBtn) {
      loginBtn.addEventListener('click', () => {
        openLoginMenuOrModal();
      });
    }
  }

  function clearHomeWorkspace() {
    transSession.sourceText = '';
    transSession.direction = '';
    transSession.counts = null;
    transSession.title = '';
    transSession.rounds = [];
    transSession.activeIdx = 0;
    transSession.markMode = false;
    transSession.editMode = false;
    transSession.draftEdits = {};
    transSession.project = null;
    transSession.loadSeq++;

    homeDraftState.text = '';
    homeDraftState.url = '';
    homeDraftState.direction = '';
    homeDraftState.directionChosen = false;
    homeDraftState.counts = '';
    homeDraftState.extractedTitle = '';
    homeDraftState.extractedText = '';
    homeDraftState.extractedUrl = '';
    homeDraftState.shotIncludeSrc = false;

    try { sessionStorage.removeItem(ROUNDS_STORAGE_KEY); } catch (_) {}
  }

  function renderHome() {
    setTitle(t('home.pageTitle'));
    setActiveNav('home');
    const dirOptionsHtml = isEnglish()
      ? `<option value="auto">${esc(t('dir.auto'))}</option><option value="zh->en">${esc(t('dir.zhEn'))}</option><option value="en->zh">${esc(t('dir.enZh'))}</option>`
      : `<option value="auto">${esc(t('dir.auto'))}</option><option value="en->zh">${esc(t('dir.enZh'))}</option><option value="zh->en">${esc(t('dir.zhEn'))}</option>`;
    const pendingJobs = ACC ? ACC.listPendingJobs() : [];
    appEl.innerHTML = `
      <section class="home-announcements" id="home-announcements" hidden aria-label=""></section>

      <section class="home-hero home-hero-art">
        <div class="hero-seal-wrap">
          <img class="hero-seal" src="assets/art/seal-shi.svg" alt="${esc(t('site.sealAlt'))}" width="88" height="88" decoding="async">
        </div>
        <p class="hero-kicker">${esc(t('home.kicker'))}</p>
        <h1>${esc(t('home.heroTitle'))}</h1>
        <div class="hero-brush-rule" aria-hidden="true"></div>
        <p class="hero-intro">${t('home.heroIntroHtml')}</p>
      </section>

      ${renderLocalBannerHtml()}
      <div class="pending-job-bar" id="pending-job-bar" role="status"${pendingJobs.length ? '' : ' hidden'}>
        <span class="spinner"></span><span>${esc(t('home.jobStillRunning'))}</span>
      </div>

      <section class="card tool-card">
        <div class="tool-field">
          <label for="hymn-text">${esc(t('home.sourceLabel'))}</label>
          <div class="url-import-wrap">
            <div class="url-import-row">
              <input id="hymn-url" type="url" class="url-import-input" placeholder="${esc(t('home.urlPlaceholder'))}" aria-label="${esc(t('home.urlAria'))}" autocomplete="off">
              <button type="button" class="btn btn-secondary url-import-btn" id="hymn-url-btn">${esc(t('home.urlBtn'))}</button>
            </div>
            <div class="url-import-status" id="hymn-url-status" role="status" aria-live="polite"></div>
          </div>
          <textarea id="hymn-text" class="hymn-input" placeholder="${esc(t('home.textareaPlaceholder'))}"></textarea>
        </div>

        <div class="trans-controls">
          <div class="filter-field">
            <label for="trans-direction">${esc(t('home.directionLabel'))}</label>
            <select id="trans-direction">${dirOptionsHtml}</select>
          </div>
          <div class="filter-field grow">
            <label for="note-counts">${esc(t('home.countsLabel'))}</label>
            <input id="note-counts" type="text" inputmode="numeric" placeholder="${esc(t('home.countsPlaceholder'))}">
          </div>
        </div>

        <div class="model-picker" id="model-picker-translate" data-task="translate"></div>
        <p class="tool-hint" id="trans-hint">${esc(t('home.hintEmpty'))}</p>
        <div class="source-preview" id="source-preview" hidden></div>

        <div class="notice-box offline-notice" id="offline-notice" role="status" hidden>${esc(t('home.offlineNotice'))}</div>

        <div class="tool-actions">
          <button type="button" class="btn btn-danger" id="start-over-btn">${esc(t('home.startOverBtn'))}</button>
          <button type="button" class="btn btn-primary" id="generate-btn">${esc(t('home.generateBtn'))}</button>
        </div>
        <div class="gen-status" id="gen-status" role="status"></div>
        <div id="trans-result"></div>
      </section>

      ${studioSharedSectionsHtml('corpus-stats')}
    `;
    bindLocalBanner(appEl);
    if (window.HymnModelPicker) window.HymnModelPicker.mount(document.getElementById('model-picker-translate'), 'translate');
    hydrateCorpusStats(document.getElementById('corpus-stats'));
    if (window.HymnAdmin && typeof window.HymnAdmin.mountHomeAnnouncements === 'function') {
      window.HymnAdmin.mountHomeAnnouncements(document.getElementById('home-announcements'));
    }

    const urlInput = document.getElementById('hymn-url');
    const urlBtn = document.getElementById('hymn-url-btn');
    const urlStatus = document.getElementById('hymn-url-status');
    const ta = document.getElementById('hymn-text');
    const dirSel = document.getElementById('trans-direction');
    dirSel.value = (homeDraftState.directionChosen && homeDraftState.direction)
      ? homeDraftState.direction
      : (isEnglish() ? 'zh->en' : 'auto');
    const countsInput = document.getElementById('note-counts');
    const hint = document.getElementById('trans-hint');
    const preview = document.getElementById('source-preview');
    const status = document.getElementById('gen-status');
    const resultBox = document.getElementById('trans-result');
    const generateBtn = document.getElementById('generate-btn');
    const startOverBtn = document.getElementById('start-over-btn');

    const state = {
      refs: [],
      candidates: [],
      result: null,
      stanzaStarts: [],
      extractedTitle: '',
      extractedText: '',
      extractedUrl: '',
      abort: null,
      busy: false,
      extracting: false,
      checkingDup: false
    };

    function currentDirection() {
      return dirSel.value === 'auto' ? detectDirection(ta.value) : dirSel.value;
    }

    function isWrongDirectionMismatch(text) {
      return isEnglish() && dirSel.value === 'zh->en' && detectDirection(text) === 'en->zh';
    }

    function renderWrongDirectionHint() {
      hint.classList.remove('error-text');
      hint.textContent = '';
      hint.appendChild(document.createTextNode(t('home.hintWrongDir') + ' '));
      const addSwitch = (value, labelKey) => {
        const a = document.createElement('a');
        a.href = '#/';
        a.className = 'guide-intro-link';
        a.setAttribute('role', 'button');
        a.textContent = t(labelKey);
        a.addEventListener('click', (ev) => {
          ev.preventDefault();
          dirSel.value = value;
          homeDraftState.direction = value;
          homeDraftState.directionChosen = true;
          refresh();
          dirSel.focus();
        });
        return a;
      };
      hint.appendChild(addSwitch('auto', 'home.hintWrongDirAuto'));
      hint.appendChild(document.createTextNode(' · '));
      hint.appendChild(addSwitch('en->zh', 'home.hintWrongDirEnZh'));
    }

    function guardWrongDirection(text) {
      if (!isWrongDirectionMismatch(text)) return false;
      renderWrongDirectionHint();
      status.textContent = t('home.hintWrongDir');
      dirSel.focus();
      return true;
    }

    function refresh() {
      const text = ta.value;
      homeDraftState.text = text;
      homeDraftState.url = urlInput.value;
      homeDraftState.direction = dirSel.value;
      homeDraftState.counts = countsInput.value;
      if (!text.trim()) {
        state.extractedTitle = '';
        state.extractedText = '';
        state.extractedUrl = '';
        homeDraftState.extractedTitle = '';
        homeDraftState.extractedText = '';
        homeDraftState.extractedUrl = '';
      }
      const detected = detectDirection(text);
      const content = translationContentLines(text);
      const dir = dirSel.value === 'auto' ? detected : dirSel.value;
      const counts = parseCountsInput(countsInput.value);

      if (isWrongDirectionMismatch(text)) {
        renderWrongDirectionHint();
      } else {
        const sep = isEnglish() ? ' · ' : '｜';
        let msg = '';
        if (!text.trim()) {
          msg = t('home.hintEmpty');
        } else {
          msg = dirSel.value === 'auto'
            ? t('home.hintDetected', { dir: directionLabel(detected), count: content.length })
            : t('home.hintSelected', { dir: directionLabel(dirSel.value), count: content.length });
          if (counts.error) msg += sep + counts.error;
          else if (counts.values) {
            msg += sep + (counts.values.length === content.length
              ? t('home.hintCountsMatch', { count: counts.values.length })
              : t('home.hintCountsMismatch', { count: counts.values.length, lines: content.length }));
          }
        }
        hint.innerHTML = esc(msg)
          .replace(/偵測：([^，]+)/, '偵測：<strong>$1</strong>')
          .replace(/Detected: ([^·]+)/, 'Detected: <strong>$1</strong>');
        hint.classList.toggle('error-text', Boolean(counts.error));
      }

      if (!content.length) {
        preview.hidden = true;
        preview.innerHTML = '';
        return;
      }

      preview.hidden = false;
      const effectiveDir = dir || (isEnglish() ? 'zh->en' : 'en->zh');
      let html = `<div class="source-preview-head">${esc(effectiveDir === 'en->zh' ? t('home.previewHeadSyllables') : t('home.previewHeadChars'))}</div>`;
      content.forEach((line, idx) => {
        const count = targetCountForLine(line, effectiveDir);
        html += `<div class="source-line"><span class="source-line-no">${idx + 1}</span><span class="source-line-text">${esc(line)}</span><span class="source-count">${count || '—'}</span></div>`;
      });
      preview.innerHTML = html;
    }

    ta.addEventListener('input', refresh);
    ta.addEventListener('paste', (ev) => {
      const clip = ev.clipboardData || window.clipboardData;
      if (!clip) return;
      const pasted = clip.getData('text');
      const parsed = parseHttpUrl(pasted);
      if (!parsed) return;
      ev.preventDefault();
      urlInput.value = pasted.trim();
      homeDraftState.url = urlInput.value;
      urlStatus.classList.remove('is-error');
      urlStatus.textContent = t('home.urlDetected');
    });
    dirSel.addEventListener('change', () => {
      homeDraftState.directionChosen = true;
      homeDraftState.direction = dirSel.value;
      refresh();
    });
    countsInput.addEventListener('input', refresh);

    async function handleUrlExtract() {
      if (state.extracting || state.busy) return;
      const raw = urlInput.value.trim();
      const parsed = parseHttpUrl(raw);
      if (!parsed) {
        urlStatus.classList.add('is-error');
        urlStatus.textContent = raw ? t('home.urlInvalid') : t('home.urlEmpty');
        urlInput.focus();
        return;
      }

      state.extracting = true;
      urlBtn.disabled = true;
      urlStatus.classList.remove('is-error');
      urlStatus.innerHTML = `<span class="spinner"></span>${esc(t('home.urlExtracting'))}`;

      try {
        const res = await fetch(`${API_BASE}/api/extract`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: parsed.href })
        });
        let data = null;
        try {
          data = await res.json();
        } catch (_) {
          data = null;
        }
        if (!res.ok) {
          const serverMsg = data && (data.error || data.message);
          const fallback = res.status === 429 ? t('home.urlRateLimit') : t('home.urlFailed');
          throw new Error(serverMsg ? String(serverMsg) : fallback);
        }
        const cleaned = cleanExtractedLyrics(data && data.text);
        if (!cleaned) {
          const serverMsg = data && (data.error || data.message);
          throw new Error(serverMsg ? String(serverMsg) : t('home.urlFailed'));
        }

        const site = String((data && data.site) || '').trim() || parsed.hostname;
        const title = String((data && data.title) || '').trim();
        const respUrl = parseHttpUrl(data && data.url);
        const sourceHref = respUrl ? respUrl.href : parsed.href;

        state.extractedTitle = title;
        state.extractedText = cleaned;
        state.extractedUrl = sourceHref;
        homeDraftState.extractedTitle = title;
        homeDraftState.extractedText = cleaned;
        homeDraftState.extractedUrl = sourceHref;
        ta.value = cleaned;
        ta.dispatchEvent(new Event('input', { bubbles: true }));

        urlStatus.classList.remove('is-error');
        if (title) {
          urlStatus.innerHTML = t('home.urlExtractedWithTitle', {
            site: esc(site),
            href: esc(sourceHref),
            title: esc(title)
          });
        } else {
          urlStatus.innerHTML = t('home.urlExtractedNoTitle', {
            site: esc(site),
            href: esc(sourceHref)
          });
        }
        try {
          await confirmDuplicatesIfAny({
            text: cleaned,
            title: title,
            url: sourceHref
          });
        } catch (_) {}
      } catch (err) {
        urlStatus.classList.add('is-error');
        const msg = (err && err.message && err.name !== 'TypeError')
          ? String(err.message)
          : t('home.urlFailed');
        urlStatus.textContent = msg;
      } finally {
        state.extracting = false;
        urlBtn.disabled = state.busy;
      }
    }

    urlBtn.addEventListener('click', handleUrlExtract);
    urlInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        handleUrlExtract();
      }
    });

    function syncOfflineNotice() {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const notice = document.getElementById('offline-notice');
      if (notice) notice.hidden = !offline;
      if (!state.busy) {
        generateBtn.disabled = offline;
      }
      const retransBtn = document.getElementById('retranslate-btn');
      if (retransBtn && transSession.activeIdx === transSession.rounds.length - 1) {
        retransBtn.disabled = state.busy || offline;
      }
    }

    function setBusy(busy) {
      state.busy = busy;
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      generateBtn.disabled = busy || offline;
      dirSel.disabled = busy;
      urlBtn.disabled = busy || state.extracting;
      const retransBtn = document.getElementById('retranslate-btn');
      if (retransBtn && transSession.activeIdx === transSession.rounds.length - 1) {
        retransBtn.disabled = busy || offline;
      }
    }

    transSession.onBusySync = () => {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const retransBtn = document.getElementById('retranslate-btn');
      if (retransBtn && transSession.activeIdx === transSession.rounds.length - 1) {
        retransBtn.disabled = state.busy || offline;
      }
    };

    function currentTextFitsExtracted(text) {
      const extracted = state.extractedText || homeDraftState.extractedText || '';
      const extractedTitle = state.extractedTitle || homeDraftState.extractedTitle || '';
      const lines = dupContentLines(text);
      if (extracted && dupFirstLinesKey(text) === dupFirstLinesKey(extracted)) return true;
      if (extractedTitle && lines.length === 1 && normalizeDupText(lines[0]) === normalizeDupText(extractedTitle)) return true;
      return false;
    }

    function duplicateCheckPayload(text) {
      const lines = translationContentLines(text);
      const firstLine = lines[0] || '';
      const fits = currentTextFitsExtracted(text);
      const projectTitle = (transSession.project && transSession.project.title) || '';
      const title = (fits && state.extractedTitle) || projectTitle || (lines.length === 1 ? firstLine : '');
      const extractedUrl = state.extractedUrl || homeDraftState.extractedUrl || '';
      const rawUrl = (urlInput && urlInput.value) || '';
      const url = fits ? rawUrl : (extractedUrl && rawUrl === extractedUrl ? '' : rawUrl);
      return {
        text: text,
        title: title,
        title_zh: transSession.project && transSession.project.title_zh || '',
        title_en: transSession.project && transSession.project.title_en || '',
        hymn_no: transSession.project && transSession.project.hymn_no || '',
        url: url,
        excludeClientId: transSession.project && transSession.project.client_id,
        excludeCloudId: transSession.project && transSession.project.cloud_id
      };
    }

    async function executeTranslate(isRetranslate) {
      if (state.busy || state.checkingDup) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        status.textContent = t('home.offlineNotice');
        syncOfflineNotice();
        return;
      }
      const text = ta.value.trim() || (isRetranslate ? transSession.sourceText : '');
      if (!text) {
        status.textContent = t('home.errNoSource');
        ta.focus();
        return;
      }
      const counts = parseCountsInput(countsInput.value);
      if (counts.error) {
        status.textContent = counts.error;
        countsInput.focus();
        return;
      }
      const content = translationContentLines(text);
      if (counts.values && counts.values.length !== content.length) {
        status.textContent = t('home.errCountsMismatch', { counts: counts.values.length, lines: content.length });
        countsInput.focus();
        return;
      }
      if (isRetranslate && transSession.rounds.length) {
        const prevRound = transSession.rounds[transSession.activeIdx] || transSession.rounds[transSession.rounds.length - 1];
        const prevLineCount = (prevRound && prevRound.result && Array.isArray(prevRound.result.lines))
          ? prevRound.result.lines.length
          : 0;
        if (prevLineCount > 0 && content.length !== prevLineCount) {
          const msg = t('home.errRetransLineMismatch', { current: content.length, prev: prevLineCount });
          status.textContent = msg;
          showBriefToast(msg);
          ta.focus();
          return;
        }
      }
      if (guardWrongDirection(text)) return;

      if (!isRetranslate) {
        state.checkingDup = true;
        generateBtn.disabled = true;
        status.innerHTML = `<span class="spinner"></span>${esc(t('dup.checking'))}`;
        try {
          const decision = await confirmDuplicatesIfAny(duplicateCheckPayload(text));
          if (decision === 'cancel') {
            status.textContent = '';
            generateBtn.disabled = typeof navigator !== 'undefined' && navigator.onLine === false;
            return;
          }
        } catch (_) {
          /* 檢查失敗時不阻擋翻譯 */
        } finally {
          state.checkingDup = false;
        }
        status.textContent = '';
      }

      setBusy(true);
      state.stanzaStarts = stanzaStartsFromText(text);
      const dir = currentDirection() || (isRetranslate ? transSession.direction : '');
      if (!dir) {
        status.textContent = t('home.errNoDir');
        setBusy(false);
        return;
      }

      const started = Date.now();
      let timer = null;
      let abort = null;
      try {
        let builtRefs = state.refs;
        let candidates = state.candidates;

        if (!isRetranslate || !builtRefs.length) {
          status.innerHTML = `<span class="spinner"></span>${esc(t('home.statusSearchingCorpus'))}`;
          const built = await buildRefsForText(text, dir);
          builtRefs = built.refs;
          state.refs = builtRefs;
          try {
            candidates = await buildCandidatesForRefs(builtRefs);
          } catch (_) {
            candidates = [];
          }
          state.candidates = candidates;
        }

        const refs = builtRefs.map(ref => ({
          en: ref.en,
          zh: ref.zh,
          hymn: ref.hymn || ''
        }));

        const payload = {
          text,
          direction: dirSel.value,
          refs,
          candidates
        };
        if (counts.values) payload.counts = counts.values;
        if (window.HymnModelPicker) {
          const provider = window.HymnModelPicker.choice('translate');
          if (provider) payload.provider = provider;
        }

        if (isRetranslate && transSession.rounds.length) {
          const curRound = transSession.rounds[transSession.activeIdx] || transSession.rounds[transSession.rounds.length - 1];
          const curDir = (curRound.result && curRound.result.direction) || dir;
          const prevLines = (curRound.result && Array.isArray(curRound.result.lines))
            ? curRound.result.lines.map((l, idx) => {
              const li = Number.isFinite(Number(l.i)) ? Number(l.i) : idx;
              return getEffectiveLineText(curRound, l, li, true);
            })
            : [];
          const marked = Array.isArray(curRound.marks)
            ? curRound.marks.map(m => ({ i: m.i, text: m.text }))
            : [];
          const rejected = collectRejectedTexts(transSession.rounds);
          const rejectedMarks = collectRejectedMarks(transSession.rounds);
          const editsMap = buildRoundEditsMap(curRound, curDir, true);
          const editedList = Object.keys(editsMap).map(k => ({
            i: Number(k),
            text: editsMap[k].text,
            spans: editsMap[k].spans
          }));
          payload.retranslate = {
            round: transSession.rounds.length + 1,
            previous: prevLines,
            marked,
            rejected,
            rejected_marks: rejectedMarks
          };
          if (editedList.length) payload.retranslate.edited = editedList;
        }

        const roundTitle = state.extractedTitle || (isRetranslate ? (transSession.title || '') : '');
        const isSameSource = isRetranslate || (transSession.project && transSession.sourceText.trim() === text);
        if (!isSameSource) {
          transSession.project = {
            client_id: ACC ? ACC.uuid() : '',
            cloud_id: null,
            cloud_version: null,
            version: 0,
            title: deriveProjectTitle(text, roundTitle, null),
            direction: dir,
            status: 'draft',
            is_public: false
          };
        } else if (!transSession.project && ACC) {
          transSession.project = {
            client_id: ACC.uuid(),
            cloud_id: null,
            cloud_version: null,
            version: 0,
            title: deriveProjectTitle(text, roundTitle, null),
            direction: dir,
            status: 'draft',
            is_public: false
          };
        }

        const actionLabel = isRetranslate ? t('home.actionRetranslating') : t('home.actionGenerating');
        let usingJob = false;
        timer = setInterval(() => {
          const sec = Math.floor((Date.now() - started) / 1000);
          status.innerHTML = usingJob
            ? `<span class="spinner"></span>${esc(t('home.jobQueued', { sec }))}`
            : `<span class="spinner"></span>${esc(t('home.statusWorking', { action: actionLabel, sec }))}`;
        }, 1000);
        status.innerHTML = `<span class="spinner"></span>${esc(t('home.statusWorking', { action: actionLabel, sec: 0 }))}`;

        let data = null;
        let submittedJob = null;
        if (ACC) {
          submittedJob = await ACC.submitJob(payload);
        }

        if (submittedJob && !submittedJob.fallback) {
          usingJob = true;
          const pendingRecord = {
            job_id: submittedJob.job_id,
            anon_key: submittedJob.anon_key,
            user_id: submittedJob.user_id,
            client_id: transSession.project ? transSession.project.client_id : '',
            cloud_id: transSession.project ? transSession.project.cloud_id : null,
            cloud_version: transSession.project ? transSession.project.cloud_version : null,
            isRetranslate: Boolean(isRetranslate),
            text,
            direction: dir,
            counts: counts.values || null,
            title: roundTitle,
            refs: builtRefs,
            stanzaStarts: state.stanzaStarts,
            candidates,
            created_at: Date.now()
          };
          ACC.addPendingJob(pendingRecord);
          status.innerHTML = `<span class="spinner"></span>${esc(t('home.jobQueued', { sec: Math.floor((Date.now() - started) / 1000) }))}`;
          try {
            data = await ACC.pollJob(pendingRecord, {
              deadline: Date.now() + 5 * 60 * 1000
            });
          } finally {
            ACC.removePendingJob(pendingRecord.job_id);
          }
        } else {
          abort = new AbortController();
          state.abort = abort;
          const timeoutId = setTimeout(() => abort.abort(), 150000);
          const headers = { 'Content-Type': 'application/json' };
          if (ACC && typeof ACC.getSession === 'function') {
            const sess = ACC.getSession();
            if (sess && sess.token) headers.Authorization = 'Bearer ' + sess.token;
          }
          const res = await fetch(`${API_BASE}/api/translate`, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
            signal: abort.signal
          });
          clearTimeout(timeoutId);
          try {
            data = await res.json();
          } catch (_) {
            data = null;
          }
          if (!res.ok) {
            const msg = data && data.error ? data.error : t('home.errServiceUnavailable');
            throw new Error(msg);
          }
        }

        if (!data || !Array.isArray(data.lines)) {
          throw new Error(t('home.errIncompleteResponse'));
        }

        state.result = data;
        const roundMeta = {
          direction: dir,
          title: roundTitle,
          refs: builtRefs,
          stanzaStarts: state.stanzaStarts,
          candidates
        };

        if (isRetranslate && transSession.rounds.length) {
          const nextNum = transSession.rounds.length + 1;
          transSession.rounds.push({
            round: nextNum,
            result: data,
            meta: roundMeta,
            marks: [],
            edits: {}
          });
          transSession.activeIdx = transSession.rounds.length - 1;
          transSession.markMode = false;
          transSession.editMode = false;
          transSession.draftEdits = {};
        } else {
          transSession.sourceText = text;
          transSession.direction = dir;
          transSession.counts = counts.values || null;
          transSession.title = roundTitle;
          transSession.rounds = [{
            round: 1,
            result: data,
            meta: roundMeta,
            marks: [],
            edits: {}
          }];
          transSession.activeIdx = 0;
          transSession.markMode = false;
          transSession.editMode = false;
          transSession.draftEdits = {};
        }
        saveRoundsSession();
        saveCurrentProjectVersion(
          isRetranslate ? t('trans.roundBadge', { n: transSession.rounds.length }) : t('home.generateBtn'),
          { commitEdits: false, silent: true }
        ).catch(() => {});

        const elapsed = ((Date.now() - started) / 1000).toFixed(1);
        status.textContent = t('home.statusDone', { round: transSession.activeIdx + 1, lines: data.lines.length, sec: elapsed });
        if (window.HymnModelPicker) window.HymnModelPicker.refresh('translate', data);
        await renderActiveRound();
        const resultEl = document.getElementById('trans-result');
        if (resultEl) resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) {
        if (err && (err.name === 'AbortError' || err.code === 'timeout')) {
          status.textContent = err.code === 'timeout' ? t('home.jobTimeout') : t('home.statusTimeout');
        } else {
          const msg = err && err.message ? err.message : t('home.errServiceUnavailable');
          status.textContent = t('home.statusError', { msg });
        }
      } finally {
        if (timer) clearInterval(timer);
        state.abort = null;
        setBusy(false);
      }
    }

    transSession.onRetranslate = () => executeTranslate(true);
    generateBtn.addEventListener('click', () => executeTranslate(false));

    if (startOverBtn) {
      startOverBtn.addEventListener('click', () => {
        const hasAnything = Boolean(ta.value.trim() || transSession.rounds.length);
        if (!hasAnything) {
          clearHomeWorkspace();
          renderHome();
          return;
        }
        openModal({
          title: t('home.startOverTitle'),
          bodyHtml: `<p>${esc(t('home.startOverDesc'))}</p>`,
          actions: [
            {
              label: t('home.startOverSave'),
              className: 'btn btn-primary',
              onClick: async (modal) => {
                try {
                  if (!transSession.sourceText) transSession.sourceText = ta.value.trim();
                  if (!transSession.direction) transSession.direction = currentDirection();
                  await saveCurrentProjectVersion(t('home.startOverSave'));
                  modal.close();
                  clearHomeWorkspace();
                  renderHome();
                  showBriefToast(t('home.startOverCleared'));
                } catch (_) {}
              }
            },
            {
              label: t('home.startOverDiscard'),
              className: 'btn btn-danger',
              onClick: (modal) => {
                modal.close();
                clearHomeWorkspace();
                renderHome();
                showBriefToast(t('home.startOverCleared'));
              }
            },
            {
              label: t('common.cancel'),
              className: 'btn btn-secondary',
              onClick: (modal) => modal.close()
            }
          ]
        });
      });
    }

    // Restore in-memory draft and/or prior rounds from sessionStorage when returning to home or switching language
    const saved = loadRoundsSession();
    const hasMemoryRounds = transSession.rounds.length > 0;
    if (hasMemoryRounds || (saved && saved.sourceText && saved.rounds.length)) {
      if (!hasMemoryRounds && saved) {
        transSession.sourceText = saved.sourceText;
        transSession.direction = saved.direction || '';
        transSession.counts = saved.counts || null;
        transSession.rounds = saved.rounds;
        transSession.activeIdx = Math.max(0, Math.min(saved.rounds.length - 1, Number(saved.activeIdx) || 0));
        transSession.markMode = false;
        transSession.editMode = false;
        transSession.project = saved.project || null;
        transSession.draftEdits = saved.draftEdits || {};
        const curMeta0 = saved.rounds[transSession.activeIdx].meta || {};
        transSession.title = saved.title || curMeta0.title || '';
      }
      ta.value = homeDraftState.text || transSession.sourceText || '';
      urlInput.value = homeDraftState.url || '';
      if (homeDraftState.directionChosen && homeDraftState.direction) dirSel.value = homeDraftState.direction;
      if (homeDraftState.counts) {
        countsInput.value = homeDraftState.counts;
      } else if (Array.isArray(transSession.counts) && transSession.counts.length) {
        countsInput.value = transSession.counts.join(',');
      }
      const curMeta = (transSession.rounds[transSession.activeIdx] && transSession.rounds[transSession.activeIdx].meta) || {};
      state.extractedTitle = homeDraftState.extractedTitle || transSession.title || curMeta.title || '';
      state.extractedText = homeDraftState.extractedText || '';
      state.extractedUrl = homeDraftState.extractedUrl || '';
      state.refs = curMeta.refs || [];
      state.candidates = curMeta.candidates || [];
      state.stanzaStarts = curMeta.stanzaStarts || stanzaStartsFromText(ta.value);
      refresh();
      renderActiveRound();
      const shotCb = document.getElementById('shot-include-src');
      if (shotCb && homeDraftState.shotIncludeSrc) shotCb.checked = true;
    } else {
      if (homeDraftState.text) ta.value = homeDraftState.text;
      if (homeDraftState.url) urlInput.value = homeDraftState.url;
      if (homeDraftState.directionChosen && homeDraftState.direction) dirSel.value = homeDraftState.direction;
      if (homeDraftState.counts) countsInput.value = homeDraftState.counts;
      if (homeDraftState.extractedTitle) state.extractedTitle = homeDraftState.extractedTitle;
      if (homeDraftState.extractedText) state.extractedText = homeDraftState.extractedText;
      if (homeDraftState.extractedUrl) state.extractedUrl = homeDraftState.extractedUrl;
      refresh();
    }
    syncOfflineNotice();
  }

  function hymnTitleMatches(parsed, hymns) {
    const terms = positiveTerms(parsed);
    if (!terms.length) return [];
    const out = [];
    for (const item of hymns.items) {
      const zhNorm = normalizeZh(item.zh_title || '');
      const enLower = String(item.en_title || '').toLowerCase();
      const ids = `${item.zh_id || ''} ${item.en_id || ''} ${item.key || ''}`;
      let hit = false;
      for (const term of terms) {
        const zhNeedle = normalizeZh(term.text);
        if (zhNeedle && zhNorm.includes(zhNeedle)) { hit = true; break; }
        if (/[a-zA-Z]/.test(term.text) && termEnRegex(term, 'i').test(enLower)) { hit = true; break; }
        if (/^\d+$/.test(term.text) && ids.includes(term.text)) { hit = true; break; }
      }
      if (hit) {
        out.push(item);
        if (out.length >= 10) break;
      }
    }
    return out;
  }

  function searchParamsFromHash() {
    const hash = location.hash || '#/';
    const qIndex = hash.indexOf('?');
    if (qIndex === -1) return new URLSearchParams();
    return new URLSearchParams(hash.slice(qIndex + 1));
  }

  async function searchLinesViaApi(form, offset, limit) {
    const base = (window.HYMN_CONFIG && window.HYMN_CONFIG.API_BASE) || '';
    if (!base) throw new Error('no api');
    const params = new URLSearchParams();
    const q = String(form.q || '').trim();
    if (q) params.set('q', q.slice(0, 100));
    if (form.scope && form.scope !== 'both') params.set('scope', form.scope);
    if (String(form.zh || '').trim()) params.set('zh', String(form.zh).trim());
    if (String(form.en || '').trim()) params.set('en', String(form.en).trim());
    if (form.dir && form.dir !== 'all') params.set('direction', form.dir);
    params.set('limit', String(limit || 50));
    params.set('offset', String(offset || 0));
    const res = await fetch(base.replace(/\/$/, '') + '/api/search/lines?' + params.toString(), {
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) {
      const err = new Error('search ' + res.status);
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    if (data && data.error && !Array.isArray(data.items)) {
      throw new Error(data.error);
    }
    return data;
  }

  function normalizeApiLine(item) {
    return {
      en: item && item.en ? item.en : '',
      zh: item && item.zh ? item.zh : '',
      title: item && item.title ? item.title : '',
      hymn: item && item.hymn ? item.hymn : '',
      direction: item && item.direction ? item.direction : 'unknown',
      zc: item && item.zc != null ? item.zc : 0,
      es: item && item.es != null ? item.es : 0,
      src: 'p',
      h: null,
      s: null,
      n: null
    };
  }

  function renderSearch() {
    setTitle(t('search.pageTitle'));
    setActiveNav('search');
    const params = searchParamsFromHash();
    const initial = {
      q: params.get('q') || '',
      scope: params.get('scope') || params.get('f') || 'both',
      zh: params.get('zh') || params.get('zc') || '',
      en: params.get('en') || params.get('es') || '',
      align: params.get('align') || (params.get('src') === 'p' ? 'p' : 'all'),
      dir: params.get('dir') || 'all'
    };

    const zhFilterHtml = `
          <div class="filter-field">
            <label for="search-zh">${esc(t('search.zhCountLabel'))}</label>
            <input id="search-zh" type="text" inputmode="numeric" placeholder="${esc(t('search.rangePlaceholder'))}" value="${esc(initial.zh)}">
          </div>`;
    const enFilterHtml = `
          <div class="filter-field">
            <label for="search-en">${esc(t('search.enCountLabel'))}</label>
            <input id="search-en" type="text" inputmode="numeric" placeholder="${esc(t('search.rangePlaceholder'))}" value="${esc(initial.en)}">
          </div>`;
    const [firstCountFilter, secondCountFilter] = parallelPair(zhFilterHtml, enFilterHtml);

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('search.kicker'))}</p>
        <h1>${esc(t('search.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('search.heroIntro'))}</p>
      </section>

      <section class="card">
        <div class="tool-field">
          <label for="search-q">${esc(t('search.queryLabel'))}</label>
          <input id="search-q" type="search" class="search-input" placeholder="${esc(t('search.queryPlaceholder'))}" value="${esc(initial.q)}" autocomplete="off">
        </div>
        <p class="search-help">${esc(t('search.help'))}</p>

        <div class="filter-bar">
          <div class="filter-field">
            <label for="search-scope">${esc(t('search.scopeLabel'))}</label>
            <select id="search-scope">
              <option value="both">${esc(t('search.scopeBoth'))}</option>
              <option value="zh">${esc(t('search.scopeZh'))}</option>
              <option value="en">${esc(t('search.scopeEn'))}</option>
            </select>
          </div>
          ${firstCountFilter}
          ${secondCountFilter}
          <div class="filter-field">
            <label for="search-align">${esc(t('search.alignLabel'))}</label>
            <select id="search-align">
              <option value="all">${esc(t('search.alignAll'))}</option>
              <option value="aligned">${esc(t('search.alignAligned'))}</option>
              <option value="fuzzy">${esc(t('search.alignFuzzy'))}</option>
            </select>
          </div>
          <div class="filter-field">
            <label for="search-dir">${esc(t('search.dirLabel'))}</label>
            <select id="search-dir">
              <option value="all">${esc(t('common.all'))}</option>
              <option value="en->zh">${esc(t('dir.enZh'))}</option>
              <option value="zh->en">${esc(t('dir.zhEn'))}</option>
              <option value="unknown">${esc(t('dir.unknown'))}</option>
            </select>
          </div>
        </div>

        <div class="result-summary" id="search-summary"></div>
        <div id="search-title-matches"></div>
        <div id="search-results"></div>
        <div class="result-actions" id="search-more-wrap" hidden>
          <button type="button" class="btn btn-secondary" id="search-more">${esc(t('common.showMore'))}</button>
        </div>
      </section>
    `;

    const qEl = document.getElementById('search-q');
    const scopeEl = document.getElementById('search-scope');
    const zhEl = document.getElementById('search-zh');
    const enEl = document.getElementById('search-en');
    const alignEl = document.getElementById('search-align');
    const dirEl = document.getElementById('search-dir');
    const summaryEl = document.getElementById('search-summary');
    const titlesEl = document.getElementById('search-title-matches');
    const resultsEl = document.getElementById('search-results');
    const moreWrap = document.getElementById('search-more-wrap');
    const moreBtn = document.getElementById('search-more');

    scopeEl.value = initial.scope;
    alignEl.value = initial.align;
    dirEl.value = initial.dir;

    const state = {
      lines: null,
      hymns: null,
      filtered: [],
      shown: 0,
      pageSize: 50,
      parsed: null,
      timer: null,
      token: 0
    };

    function readForm() {
      return {
        q: qEl.value,
        scope: scopeEl.value,
        zh: zhEl.value,
        en: enEl.value,
        align: alignEl.value,
        dir: dirEl.value
      };
    }

    function syncUrl(form) {
      const p = new URLSearchParams();
      if (form.q.trim()) p.set('q', form.q.trim());
      if (form.scope !== 'both') p.set('scope', form.scope);
      if (form.zh.trim()) p.set('zh', form.zh.trim());
      if (form.en.trim()) p.set('en', form.en.trim());
      if (form.align !== 'all') p.set('align', form.align);
      if (form.dir !== 'all') p.set('dir', form.dir);
      const qs = p.toString();
      const newHash = '#/search' + (qs ? '?' + qs : '');
      try {
        history.replaceState(null, '', newHash);
      } catch (_) {}
    }

    function renderTitleMatches(parsed) {
      const titleMatches = hymnTitleMatches(parsed, state.hymns);
      if (titleMatches.length) {
        let th = `<div class="title-matches"><div class="title-matches-box"><h2>${esc(t('search.titleMatches'))}</h2><div class="title-match-list">`;
        for (const item of titleMatches) {
          th += `<a class="badge" href="#/hymn/${esc(item.key)}">${esc(hymnPrimaryTitle(item, item.key))}</a>`;
        }
        th += '</div></div></div>';
        titlesEl.innerHTML = th;
      } else {
        titlesEl.innerHTML = '';
      }
    }

    function filterLocalLines(form, parsed, zhRange, enRange) {
      const filtered = [];
      const allLines = (state.lines && state.lines.items) || [];
      for (let i = 0; i < allLines.length; i++) {
        const item = allLines[i];
        if (zhRange && !inRange(item.zc, zhRange)) continue;
        if (enRange && !inRange(item.es, enRange)) continue;
        if (form.align === 'aligned' && item.src !== 'p') continue;
        if (form.align === 'fuzzy' && item.src === 'p') continue;

        if (form.dir !== 'all') {
          const hymn = state.hymns.items[item.h];
          const d = hymn ? hymn.direction : 'unknown';
          if (form.dir === 'unknown') {
            if (d && d !== 'unknown') continue;
          } else if (d !== form.dir) {
            continue;
          }
        }

        const zhText = form.scope === 'en' ? '' : item.zh;
        const enText = form.scope === 'zh' ? '' : item.en;
        const lineZhNorm = normalizeZh(zhText);
        const lineEnLower = String(enText || '').toLowerCase();
        if (!matchLine(parsed, lineZhNorm, lineEnLower)) continue;
        filtered.push(item);
      }
      return filtered;
    }

    function applyLocalResults(form, parsed, zhRange, enRange) {
      const filtered = filterLocalLines(form, parsed, zhRange, enRange);
      state.source = 'local';
      state.total = filtered.length;
      state.hasMore = false;
      state.filtered = filtered;
      state.shown = Math.min(state.pageSize, filtered.length);
      summaryEl.innerHTML = t('search.foundHtml', { count: fmtNum(filtered.length) });
      if (zhRange) summaryEl.innerHTML += esc(t('search.summaryZh', { val: form.zh }));
      if (enRange) summaryEl.innerHTML += esc(t('search.summaryEn', { val: form.en }));
      renderTitleMatches(parsed);
      renderResults();
    }

    async function ensureLocalLines() {
      if (state.lines) return state.lines;
      state.lines = await loadLines();
      return state.lines;
    }

    async function runSearch() {
      const form = readForm();
      syncUrl(form);
      const parsed = parseQuery(form.q);
      state.parsed = parsed;
      const zhRange = parseRange(form.zh);
      const enRange = parseRange(form.en);
      const hasQuery = form.q.trim() !== '';
      const hasFilter = Boolean(zhRange || enRange || form.align !== 'all' || form.dir !== 'all');

      const token = ++state.token;

      if (!hasQuery && !hasFilter) {
        state.filtered = [];
        state.shown = 0;
        state.source = 'api';
        state.total = 0;
        state.hasMore = false;
        summaryEl.textContent = t('search.promptStart');
        titlesEl.innerHTML = '';
        resultsEl.innerHTML = '';
        moreWrap.hidden = true;
        return;
      }

      summaryEl.textContent = t('search.loading');

      const useLocal = form.align === 'fuzzy';
      if (!useLocal) {
        try {
          const data = await searchLinesViaApi(form, 0, state.pageSize);
          if (token !== state.token) return;
          const items = (data.items || []).map(normalizeApiLine);
          state.source = 'api';
          state.total = Number(data.total) || items.length;
          state.hasMore = Boolean(data.has_more);
          state.filtered = items;
          state.shown = items.length;
          summaryEl.innerHTML = t('search.foundHtml', { count: fmtNum(state.total) });
          if (zhRange) summaryEl.innerHTML += esc(t('search.summaryZh', { val: form.zh }));
          if (enRange) summaryEl.innerHTML += esc(t('search.summaryEn', { val: form.en }));
          renderTitleMatches(parsed);
          renderResults();
          return;
        } catch (_) {
          // Worker unreachable: fall back to the local official index.
        }
      }

      try {
        await ensureLocalLines();
        if (token !== state.token) return;
        applyLocalResults(form, parsed, zhRange, enRange);
      } catch (err) {
        if (token !== state.token) return;
        summaryEl.textContent = '';
        resultsEl.innerHTML = `<div class="empty-state">${esc(t('search.loadFailed', { msg: err && err.message ? err.message : String(err) }))}</div>`;
        moreWrap.hidden = true;
      }
    }

    function hymnForLine(item) {
      if (!item) return null;
      if (item.h != null && state.hymns && state.hymns.items && state.hymns.items[item.h]) {
        return state.hymns.items[item.h];
      }
      if (item.hymn && state.hymns && state.hymns.byKey) {
        return state.hymns.byKey.get(item.hymn) || null;
      }
      return null;
    }

    function renderResults() {
      const list = state.filtered.slice(0, state.shown);
      if (!list.length) {
        resultsEl.innerHTML = `<div class="empty-state">${esc(t('search.empty'))}</div>`;
        moreWrap.hidden = true;
        return;
      }

      let html = '<div class="result-list">';
      for (const item of list) {
        const hymn = hymnForLine(item);
        const zhHtml = `<div class="result-zh">${highlightSearchText(item.zh, state.parsed, 'zh')}</div>`;
        const enHtml = `<div class="result-en">${highlightSearchText(item.en, state.parsed, 'en')}</div>`;
        const [firstLine, secondLine] = parallelPair(zhHtml, enHtml);
        const key = hymn ? hymn.key : (item.hymn || '');
        const title = hymn ? hymnPrimaryTitle(hymn, key) : (item.title || key);
        html += '<div class="result-item">';
        html += '<div class="result-lines">';
        html += firstLine + secondLine;
        html += '</div>';
        html += '<div class="result-meta">';
        if (key) html += `<a href="#/hymn/${esc(key)}">${esc(title)}</a>`;
        else html += esc(title);
        if (item.s != null && item.n != null) {
          html += ` <span class="muted">· ${esc(formatStanzaLabel(item.s))} · ${esc(t('search.lineNum', { n: item.n }))}</span>`;
        }
        html += `<span class="badge badge-count">${esc(t('search.countBadge', { zc: item.zc, es: item.es }))}</span>`;
        if (item.src !== 'p') html += `<span class="badge badge-fuzzy">${esc(t('search.fuzzyBadge'))}</span>`;
        html += '</div></div>';
      }
      html += '</div>';
      resultsEl.innerHTML = html;
      if (state.source === 'api') moreWrap.hidden = !state.hasMore;
      else moreWrap.hidden = state.shown >= state.filtered.length;
    }

    moreBtn.addEventListener('click', async () => {
      if (state.source === 'api' && state.hasMore) {
        const form = readForm();
        const token = state.token;
        moreBtn.disabled = true;
        try {
          const data = await searchLinesViaApi(form, state.filtered.length, state.pageSize);
          if (token !== state.token) return;
          const items = (data.items || []).map(normalizeApiLine);
          state.filtered = state.filtered.concat(items);
          state.shown = state.filtered.length;
          state.total = Number(data.total) || state.total;
          state.hasMore = Boolean(data.has_more);
          renderResults();
        } catch (_) {
          try {
            await ensureLocalLines();
            if (token !== state.token) return;
            applyLocalResults(form, state.parsed, parseRange(form.zh), parseRange(form.en));
          } catch (err) {
            showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
          }
        } finally {
          moreBtn.disabled = false;
        }
        return;
      }
      state.shown = Math.min(state.shown + state.pageSize, state.filtered.length);
      renderResults();
    });

    function schedule() {
      clearTimeout(state.timer);
      state.timer = setTimeout(() => { runSearch(); }, 250);
    }

    [qEl, zhEl, enEl].forEach(el => el.addEventListener('input', schedule));
    [scopeEl, alignEl, dirEl].forEach(el => el.addEventListener('change', () => { runSearch(); }));

    summaryEl.textContent = t('search.loading');
    (async () => {
      try {
        state.hymns = await loadHymns();
        if (!appEl.contains(qEl)) return;
        await runSearch();
      } catch (err) {
        if (!appEl.contains(qEl)) return;
        summaryEl.textContent = '';
        resultsEl.innerHTML = `<div class="empty-state">${esc(t('search.loadFailed', { msg: err && err.message ? err.message : String(err) }))}</div>`;
      }
    })();
  }

  function renderHymns() {
    setTitle(t('hymns.pageTitle'));
    setActiveNav('hymns');
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('hymns.kicker'))}</p>
        <h1>${esc(t('hymns.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('hymns.heroIntro'))}</p>
      </section>
      <section class="card">
        <div class="filter-bar">
          <div class="filter-field grow">
            <label for="hymns-q">${esc(t('hymns.qLabel'))}</label>
            <input id="hymns-q" type="search" placeholder="${esc(t('hymns.qPlaceholder'))}" autocomplete="off">
          </div>
          <div class="filter-field grow">
            <label for="hymns-cat">${esc(t('hymns.catLabel'))}</label>
            <select id="hymns-cat"><option value="">${esc(t('hymns.catAll'))}</option></select>
          </div>
          <div class="filter-field">
            <label for="hymns-dir">${esc(t('hymns.dirLabel'))}</label>
            <select id="hymns-dir">
              <option value="all">${esc(t('common.all'))}</option>
              <option value="en->zh">${esc(t('dir.enZh'))}</option>
              <option value="zh->en">${esc(t('dir.zhEn'))}</option>
              <option value="unknown">${esc(t('dir.unknown'))}</option>
            </select>
          </div>
        </div>
        <div class="result-summary" id="hymns-summary"></div>
        <div id="hymns-list"></div>
        <div class="pagination" id="hymns-pagination"></div>
      </section>
    `;

    const qEl = document.getElementById('hymns-q');
    const catEl = document.getElementById('hymns-cat');
    const dirEl = document.getElementById('hymns-dir');
    const summaryEl = document.getElementById('hymns-summary');
    const listEl = document.getElementById('hymns-list');
    const pagEl = document.getElementById('hymns-pagination');

    const state = {
      hymns: null,
      filtered: [],
      page: 0,
      pageSize: 40,
      timer: null
    };

    function apply() {
      if (!state.hymns) return;
      const q = qEl.value.trim().toLowerCase();
      const cat = catEl.value;
      const dir = dirEl.value;
      const items = state.hymns.items.filter(item => {
        if (cat && item.category !== cat) return false;
        if (dir !== 'all') {
          const d = item.direction || 'unknown';
          if (dir === 'unknown') {
            if (d !== 'unknown') return false;
          } else if (d !== dir) return false;
        }
        if (!q) return true;
        const hay = [
          item.key,
          item.en_id,
          item.zh_id,
          item.en_title,
          item.zh_title,
          item.category,
          item.meter
        ].join(' ').toLowerCase();
        return hay.includes(q);
      });
      state.filtered = items;
      state.page = 0;
      render();
    }

    function render() {
      const total = state.filtered.length;
      const start = state.page * state.pageSize;
      const pageItems = state.filtered.slice(start, start + state.pageSize);
      summaryEl.innerHTML = t('hymns.summaryHtml', { total: fmtNum(total) }) +
        (total !== state.hymns.items.length ? esc(t('hymns.summaryOfAll', { all: fmtNum(state.hymns.items.length) })) : '');

      if (!pageItems.length) {
        listEl.innerHTML = `<div class="empty-state">${esc(t('hymns.empty'))}</div>`;
        pagEl.innerHTML = '';
        return;
      }

      let html = '<div class="result-list">';
      for (const item of pageItems) {
        const primary = hymnPrimaryTitle(item, item.key);
        const secondary = hymnSecondaryTitle(item);
        const primaryCls = isEnglish() ? 'result-en' : 'result-zh';
        const secondaryCls = isEnglish() ? 'result-zh' : 'result-en';
        const ids = parallelPair(item.zh_id || '', item.en_id || '').filter(Boolean);
        html += '<div class="result-item">';
        html += '<div class="result-lines">';
        html += `<div class="${primaryCls}"><a href="#/hymn/${esc(item.key)}">${esc(primary)}</a></div>`;
        html += `<div class="${secondaryCls}">${esc(secondary)}</div>`;
        html += '</div>';
        html += '<div class="result-meta">';
        for (const id of ids) {
          html += `<span class="badge badge-count">${esc(id)}</span>`;
        }
        if (item.category) html += `<span>${esc(item.category)}</span>`;
        html += directionBadge(item.direction || 'unknown');
        html += `<span class="muted">${esc(t('hymns.stanzasCount', { n: item.n_stanzas || 0 }))}</span>`;
        html += '</div></div>';
      }
      html += '</div>';
      listEl.innerHTML = html;

      const pages = Math.ceil(total / state.pageSize);
      if (pages <= 1) {
        pagEl.innerHTML = '';
        return;
      }
      pagEl.innerHTML = `
        <button type="button" class="btn btn-secondary" id="hymns-prev" ${state.page === 0 ? 'disabled' : ''}>${esc(t('common.prevPage'))}</button>
        <span class="muted">${esc(t('common.pageOf', { page: state.page + 1, pages }))}</span>
        <button type="button" class="btn btn-secondary" id="hymns-next" ${state.page >= pages - 1 ? 'disabled' : ''}>${esc(t('common.nextPage'))}</button>
      `;
      const prev = document.getElementById('hymns-prev');
      const next = document.getElementById('hymns-next');
      if (prev) prev.addEventListener('click', () => { state.page--; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      if (next) next.addEventListener('click', () => { state.page++; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    }

    function schedule() {
      clearTimeout(state.timer);
      state.timer = setTimeout(apply, 200);
    }

    qEl.addEventListener('input', schedule);
    catEl.addEventListener('change', apply);
    dirEl.addEventListener('change', apply);

    (async () => {
      try {
        const hymns = await loadHymns();
        if (!appEl.contains(qEl)) return;
        state.hymns = hymns;
        const categories = Array.from(new Set(hymns.items.map(x => x.category).filter(Boolean))).sort((a, b) => a.localeCompare(b));
        catEl.innerHTML = `<option value="">${esc(t('hymns.catAll'))}</option>` + categories.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
        apply();
      } catch (err) {
        showError(t('hymns.loadFailed', { msg: err && err.message ? err.message : String(err) }));
      }
    })();
  }

  function renderAnnGroup(anns) {
    const byKind = new Map();
    for (const ann of anns) {
      const kind = ann.k || 'terms';
      if (!byKind.has(kind)) byKind.set(kind, []);
      byKind.get(kind).push(ann);
    }
    const kinds = Array.from(byKind.keys()).sort((a, b) => {
      const ia = ANN_KIND_ORDER.indexOf(a);
      const ib = ANN_KIND_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    let html = '';
    for (const kind of kinds) {
      html += '<div class="ann-group">';
      html += `<div class="ann-kind">${esc(annKindLabel(kind))}</div>`;
      html += '<ul class="ann-list">';
      for (const ann of byKind.get(kind)) {
        html += '<li class="ann-item">';
        const pair = parallelPair(ann.zh, ann.en).filter(Boolean).join(' → ');
        if (pair) html += `<div class="ann-pair">${esc(pair)}</div>`;
        if (ann.note) html += `<div class="ann-note">${esc(ann.note)}</div>`;
        if (ann.ref) html += `<span class="ann-ref">${esc(t('ann.scriptureRef', { ref: ann.ref }))}</span>`;
        html += '</li>';
      }
      html += '</ul></div>';
    }
    return html;
  }

  function highlightDeepLinkTarget(el) {
    if (!el) return;
    el.classList.remove('line-highlight', 'line-highlight-fade');
    void el.offsetWidth;
    el.classList.add('line-highlight');
    requestAnimationFrame(() => {
      try {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (_) {
        el.scrollIntoView();
      }
    });
    setTimeout(() => {
      el.classList.add('line-highlight-fade');
      setTimeout(() => {
        el.classList.remove('line-highlight', 'line-highlight-fade');
      }, 650);
    }, 2400);
  }

  async function renderHymnDetail(key, queryParams) {
    setTitle(t('hymn.pageTitle'));
    setActiveNav('hymns');
    showLoading();
    let hymns = null;
    let hymn = null;
    try {
      hymns = await loadHymns();
      hymn = await fetchJson(`data/hymn/${encodeURIComponent(key)}.json`);
    } catch (err) {
      appEl.innerHTML = `<div class="empty-state">${esc(t('hymn.notFound', { key }))}<a href="#/hymns">${esc(t('hymn.backToDir'))}</a></div>`;
      return;
    }

    const idx = hymns.items.findIndex(x => x.key === key);
    const meta = idx >= 0 ? hymns.items[idx] : {};
    const prev = idx > 0 ? hymns.items[idx - 1] : null;
    const next = idx >= 0 && idx < hymns.items.length - 1 ? hymns.items[idx + 1] : null;

    const zhTitle = meta.zh_title || hymn.zh_id || '';
    const enTitle = meta.en_title || hymn.en_id || '';
    const [primaryTitle, secondaryTitle] = parallelPair(zhTitle || key, enTitle || zhTitle || key);
    const showSecondary = secondaryTitle && secondaryTitle !== primaryTitle;
    setTitle(primaryTitle);

    let html = '<section class="hymn-header">';
    html += `<h1 class="hymn-title-primary">${esc(primaryTitle)}</h1>`;
    if (showSecondary) html += `<p class="hymn-title-secondary">${esc(secondaryTitle)}</p>`;
    html += '<div class="meta-list">';
    for (const id of parallelPair(meta.zh_id, meta.en_id).filter(Boolean)) {
      html += `<span>${esc(id)}</span>`;
    }
    if (meta.meter) html += `<span>${esc(meta.meter)}</span>`;
    if (meta.category) html += `<span>${esc(meta.category)}</span>`;
    html += directionBadge(meta.direction || 'unknown');
    html += `<span>${esc(t('hymns.stanzasCount', { n: (hymn.stanzas || []).length }))}</span>`;
    html += '</div>';
    html += '<div class="hymn-links">';
    const zhLink = meta.zh_url ? `<a class="btn btn-secondary" href="${esc(meta.zh_url)}" target="_blank" rel="noopener">${esc(t('hymn.linkZh'))}</a>` : '';
    const enLink = meta.en_url ? `<a class="btn btn-secondary" href="${esc(meta.en_url)}" target="_blank" rel="noopener">${esc(t('hymn.linkEn'))}</a>` : '';
    const [firstLink, secondLink] = parallelPair(zhLink, enLink);
    html += firstLink + secondLink;
    html += `<a class="btn btn-secondary" href="#/hymns">${esc(t('hymn.backToDirShort'))}</a>`;
    html += '</div>';
    const credits = parallelPair(meta.zh_credit, meta.en_credit).filter(Boolean);
    if (credits.length) {
      html += `<p class="credit-line muted small">${esc(credits.join(isEnglish() ? ' · ' : '｜'))}</p>`;
    }
    html += '</section>';

    const anns = Array.isArray(hymn.ann) ? hymn.ann : [];
    const stanzas = Array.isArray(hymn.stanzas) ? hymn.stanzas : [];

    for (const stanza of stanzas) {
      const sLabel = String(stanza.s == null ? '' : stanza.s);
      html += `<section class="stanza-card" id="s-${esc(sLabel)}">`;
      html += `<div class="stanza-label">${esc(formatStanzaLabel(stanza.s))}</div>`;
      if (stanza.aligned) {
        const en = stanza.en || [];
        const zh = stanza.zh || [];
        const n = Math.max(en.length, zh.length);
        html += '<div class="bilingual-rows">';
        for (let i = 0; i < n; i++) {
          const lineNo = i + 1;
          const zhCell = `<div class="bilingual-cell bilingual-cell-zh"><span class="line-text">${esc(zh[i] || '')}</span><span class="line-count">${countCjk(zh[i] || '') || ''}</span></div>`;
          const enCell = `<div class="bilingual-cell bilingual-cell-en"><span class="line-text">${esc(en[i] || '')}</span><span class="line-count">${countEnglishSyllables(en[i] || '') || ''}</span></div>`;
          const [firstCell, secondCell] = parallelPair(zhCell, enCell);
          html += `<div class="bilingual-row" id="s-${esc(sLabel)}-l-${lineNo}" data-line="${lineNo}">`;
          html += firstCell + secondCell;
          html += '</div>';
        }
        html += '</div>';
      } else {
        const en = stanza.en || [];
        const zh = stanza.zh || [];
        const enFirst = isEnglish();
        let zhCol = `<div><div class="unaligned-col-title">${esc(t('hymn.colZh'))}</div>`;
        zh.forEach((line, i) => {
          const lineNo = i + 1;
          const idAttr = (!enFirst || i >= en.length) ? ` id="s-${esc(sLabel)}-l-${lineNo}"` : '';
          zhCol += `<div class="unaligned-line"${idAttr} data-line="${lineNo}"><span class="line-text">${esc(line)}</span><span class="line-count">${countCjk(line)}</span></div>`;
        });
        zhCol += '</div>';

        let enCol = `<div><div class="unaligned-col-title">${esc(t('hymn.colEn'))}</div>`;
        en.forEach((line, i) => {
          const lineNo = i + 1;
          const idAttr = (enFirst || i >= zh.length) ? ` id="s-${esc(sLabel)}-l-${lineNo}"` : '';
          enCol += `<div class="unaligned-line"${idAttr} data-line="${lineNo}"><span class="line-text">${esc(line)}</span><span class="line-count">${countEnglishSyllables(line)}</span></div>`;
        });
        enCol += '</div>';

        const [firstCol, secondCol] = parallelPair(zhCol, enCol);
        html += '<div class="unaligned-grid">' + firstCol + secondCol + '</div>';
      }

      const stanzaAnns = anns.filter(a => String(a.s) === sLabel);
      if (stanzaAnns.length) {
        html += `<details class="ann-details"><summary>${esc(t('hymn.annotations', { n: stanzaAnns.length }))}</summary>${renderAnnGroup(stanzaAnns)}</details>`;
      }
      html += '</section>';
    }

    html += '<div class="hymn-nav">';
    html += prev ? `<a class="btn btn-secondary" href="#/hymn/${esc(prev.key)}">${esc(t('hymn.prev', { title: hymnPrimaryTitle(prev, prev.key) }))}</a>` : '<span></span>';
    html += next ? `<a class="btn btn-secondary" href="#/hymn/${esc(next.key)}">${esc(t('hymn.next', { title: hymnPrimaryTitle(next, next.key) }))}</a>` : '<span></span>';
    html += '</div>';

    appEl.innerHTML = html;

    const params = queryParams || searchParamsFromHash();
    const targetS = params.get('s');
    const targetL = params.get('l');
    let targetEl = null;
    if (targetS && targetL) {
      targetEl = document.getElementById(`s-${targetS}-l-${targetL}`);
    }
    if (!targetEl && targetS) {
      targetEl = document.getElementById(`s-${targetS}`);
    }
    if (targetEl) {
      highlightDeepLinkTarget(targetEl);
    } else {
      window.scrollTo({ top: 0 });
    }
  }

  const ZHUYIN_INITIALS = new Set('ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙ'.split(''));
  const ZHUYIN_MEDIALS = new Set('ㄧㄨㄩ'.split(''));
  const ZHUYIN_FINALS = new Set('ㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦ'.split(''));

  function zhuyinTone(syllable) {
    const s = String(syllable || '');
    if (s.includes('ˊ')) return 2;
    if (s.includes('ˇ')) return 3;
    if (s.includes('ˋ')) return 4;
    if (s.includes('˙')) return 5;
    return 1;
  }

  function zhuyinParts(syllable) {
    const raw = String(syllable || '').replace(/[ˉˊˇˋ˙]/g, '');
    let initial = '';
    let medial = '';
    let final = '';
    let i = 0;
    if (i < raw.length && ZHUYIN_INITIALS.has(raw[i])) {
      initial = raw[i];
      i++;
    }
    while (i < raw.length && ZHUYIN_MEDIALS.has(raw[i])) {
      medial += raw[i];
      i++;
    }
    while (i < raw.length && ZHUYIN_FINALS.has(raw[i])) {
      final += raw[i];
      i++;
    }
    return {
      initial,
      medial,
      final,
      tone: zhuyinTone(syllable),
      key: (medial + final) || 'ㄭ'
    };
  }

  function readingSyllables(reading) {
    return String(reading || '').trim().split(/\s+/).filter(Boolean);
  }

  function lastSyllableParts(reading) {
    const parts = readingSyllables(reading);
    return parts.length ? zhuyinParts(parts[parts.length - 1]) : null;
  }

  let generalRhymeIndexPromise = null;
  let generalRhymeFilePromises = new Map();
  const generalReadingCache = new Map();
  const generalSingleCharCache = new Map();

  function loadGeneralRhymeIndex() {
    if (!generalRhymeIndexPromise) {
      generalRhymeIndexPromise = fetchJson('data/rhyme_general/index.json').catch(err => {
        generalRhymeIndexPromise = null;
        throw err;
      });
    }
    return generalRhymeIndexPromise;
  }

  function loadGeneralRhymeFile(file) {
    if (!generalRhymeFilePromises.has(file)) {
      const p = fetchJson(`data/rhyme_general/${encodeURIComponent(file)}`).catch(err => {
        generalRhymeFilePromises.delete(file);
        throw err;
      });
      generalRhymeFilePromises.set(file, p);
    }
    return generalRhymeFilePromises.get(file);
  }

  async function findGeneralReadingForWord(word) {
    const w = String(word || '').trim().replace(/什麼/g, '甚麼').replace(/借[著着]|藉着/g, '藉著');
    if (!w) return null;
    if (generalReadingCache.has(w)) return generalReadingCache.get(w);
    const index = await loadGeneralRhymeIndex();
    const keys = (index.keys || []).slice();
    const isSingle = Array.from(w).length === 1;
    for (const entry of keys) {
      const data = await loadGeneralRhymeFile(entry.file);
      const rows = Array.isArray(data.rows) ? data.rows : [];
      for (const row of rows) {
        const rowWord = row[0];
        if (rowWord !== w) continue;
        if (isSingle && Array.from(rowWord).length !== 1) continue;
        const reading = row[1];
        generalReadingCache.set(w, reading);
        return reading;
      }
      if (isSingle) {
        for (const row of rows) {
          const rowWord = row[0];
          if (Array.from(rowWord).length === 1 && !generalSingleCharCache.has(rowWord)) {
            generalSingleCharCache.set(rowWord, row[1]);
          }
        }
      }
    }
    generalReadingCache.set(w, null);
    return null;
  }

  function generalKeyFromSelection(medial, final) {
    if (!medial && !final) return 'ㄭ';
    return medial + final;
  }

  function aggregateGeneralRows(rows, options) {
    const byWord = new Map();
    for (const row of rows) {
      const word = row[0];
      const reading = row[1];
      const freq = Number(row[2]) || 0;
      const parts = lastSyllableParts(reading);
      if (!parts) continue;

      if (options.tone && parts.tone !== options.tone) continue;
      if (options.initial && parts.initial !== options.initial) continue;
      if (options.length) {
        const len = Array.from(word).length;
        if (options.length === 5 ? len < 5 : len !== options.length) continue;
      }
      if (options.doubleRhyme && options.doubleKey) {
        const sylls = readingSyllables(reading);
        if (sylls.length < 2) continue;
        const second = zhuyinParts(sylls[sylls.length - 2]);
        if (second.key !== options.doubleKey) continue;
      }

      if (!byWord.has(word)) {
        byWord.set(word, { word, readings: new Set(), freq: 0 });
      }
      const rec = byWord.get(word);
      rec.readings.add(reading);
      if (freq > rec.freq) rec.freq = freq;
    }
    const out = Array.from(byWord.values());
    out.sort((a, b) => b.freq - a.freq || a.word.localeCompare(b.word));
    return out;
  }

  function renderGeneralRhymePanel() {
    return `
      <div class="rhyme-general-panel">
        <div class="rhyme-lookup">
          <div class="filter-field grow">
            <label for="rg-word">${esc(t('rhyme.wordLabel'))}</label>
            <input id="rg-word" type="text" placeholder="${esc(t('rhyme.wordPlaceholder'))}" autocomplete="off">
          </div>
          <button type="button" class="btn btn-secondary" id="rg-lookup-btn">${esc(t('rhyme.lookupBtn'))}</button>
        </div>
        <div class="rhyme-lookup-status" id="rg-status"></div>

        <div class="rhyme-picker">
          <div class="picker-row">
            <span class="picker-label">${esc(t('rhyme.medialLabel'))}</span>
            <div class="seg-buttons" id="rg-medials">
              <button type="button" class="seg-btn active" data-medial="">${esc(t('rhyme.none'))}</button>
              <button type="button" class="seg-btn" data-medial="ㄧ">ㄧ</button>
              <button type="button" class="seg-btn" data-medial="ㄨ">ㄨ</button>
              <button type="button" class="seg-btn" data-medial="ㄩ">ㄩ</button>
            </div>
          </div>
          <div class="picker-row">
            <span class="picker-label">${esc(t('rhyme.finalLabel'))}</span>
            <div class="seg-buttons" id="rg-finals">
              <button type="button" class="seg-btn active" data-final="">${esc(t('rhyme.none'))}</button>
              <button type="button" class="seg-btn" data-final="ㄚ">ㄚ</button>
              <button type="button" class="seg-btn" data-final="ㄛ">ㄛ</button>
              <button type="button" class="seg-btn" data-final="ㄜ">ㄜ</button>
              <button type="button" class="seg-btn" data-final="ㄝ">ㄝ</button>
              <button type="button" class="seg-btn" data-final="ㄞ">ㄞ</button>
              <button type="button" class="seg-btn" data-final="ㄟ">ㄟ</button>
              <button type="button" class="seg-btn" data-final="ㄠ">ㄠ</button>
              <button type="button" class="seg-btn" data-final="ㄡ">ㄡ</button>
              <button type="button" class="seg-btn" data-final="ㄢ">ㄢ</button>
              <button type="button" class="seg-btn" data-final="ㄣ">ㄣ</button>
              <button type="button" class="seg-btn" data-final="ㄤ">ㄤ</button>
              <button type="button" class="seg-btn" data-final="ㄥ">ㄥ</button>
              <button type="button" class="seg-btn" data-final="ㄦ">ㄦ</button>
            </div>
          </div>
          <div class="filter-bar" style="margin:0;background:transparent;border:none;padding:0;">
            <div class="filter-field">
              <label for="rg-tone">${esc(t('rhyme.toneLabel'))}</label>
              <select id="rg-tone">
                <option value="">${esc(t('common.all'))}</option>
                <option value="1">${esc(t('rhyme.tone1'))}</option>
                <option value="2">${esc(t('rhyme.tone2'))}</option>
                <option value="3">${esc(t('rhyme.tone3'))}</option>
                <option value="4">${esc(t('rhyme.tone4'))}</option>
                <option value="5">${esc(t('rhyme.tone5'))}</option>
              </select>
            </div>
            <div class="filter-field">
              <label for="rg-initial">${esc(t('rhyme.initialLabel'))}</label>
              <select id="rg-initial">
                <option value="">${esc(t('common.all'))}</option>
                <option value="ㄅ">ㄅ</option><option value="ㄆ">ㄆ</option><option value="ㄇ">ㄇ</option><option value="ㄈ">ㄈ</option>
                <option value="ㄉ">ㄉ</option><option value="ㄊ">ㄊ</option><option value="ㄋ">ㄋ</option><option value="ㄌ">ㄌ</option>
                <option value="ㄍ">ㄍ</option><option value="ㄎ">ㄎ</option><option value="ㄏ">ㄏ</option>
                <option value="ㄐ">ㄐ</option><option value="ㄑ">ㄑ</option><option value="ㄒ">ㄒ</option>
                <option value="ㄓ">ㄓ</option><option value="ㄔ">ㄔ</option><option value="ㄕ">ㄕ</option><option value="ㄖ">ㄖ</option>
                <option value="ㄗ">ㄗ</option><option value="ㄘ">ㄘ</option><option value="ㄙ">ㄙ</option>
              </select>
            </div>
            <div class="filter-field">
              <label for="rg-length">${esc(t('rhyme.lengthLabel'))}</label>
              <select id="rg-length">
                <option value="">${esc(t('common.all'))}</option>
                <option value="1">${esc(t('rhyme.len1'))}</option>
                <option value="2">${esc(t('rhyme.len2'))}</option>
                <option value="3">${esc(t('rhyme.len3'))}</option>
                <option value="4">${esc(t('rhyme.len4'))}</option>
                <option value="5">${esc(t('rhyme.len5'))}</option>
              </select>
            </div>
            <div class="filter-field">
              <label for="rg-double">${esc(t('rhyme.doubleLabel'))}</label>
              <label class="small"><input id="rg-double" type="checkbox" disabled> ${esc(t('rhyme.doubleCheck'))}</label>
            </div>
          </div>
        </div>

        <div class="rhyme-summary" id="rg-summary">${esc(t('rhyme.initialSummary'))}</div>
        <div class="rhyme-chips" id="rg-chips"></div>
        <div class="result-actions" id="rg-more-wrap" hidden>
          <button type="button" class="btn btn-secondary" id="rg-more">${esc(t('common.showMore'))}</button>
        </div>

        <div class="credit-line">
          <p>${t('rhyme.creditHtml')}</p>
        </div>
      </div>
    `;
  }

  function renderRhyme(params) {
    setTitle(t('rhyme.pageTitle'));
    setActiveNav('rhyme');
    const initialMode = params && params.get('mode') === 'general' ? 'general' : 'priority';
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('rhyme.kicker'))}</p>
        <h1>${esc(t('rhyme.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('rhyme.heroIntro'))}</p>
      </section>
      <section class="card">
        <div class="rhyme-mode-tabs" id="rhyme-mode-tabs">
          <button type="button" class="rhyme-mode-tab active" data-mode="priority">${esc(t('rhyme.tabPriority'))}</button>
          <button type="button" class="rhyme-mode-tab" data-mode="general">${esc(t('rhyme.tabGeneral'))}</button>
        </div>
        <div id="rhyme-priority-panel">
          <div class="loading">${esc(t('rhyme.loading'))}</div>
        </div>
        <div id="rhyme-general-panel" hidden>${renderGeneralRhymePanel()}</div>
      </section>
    `;

    const modeTabs = document.getElementById('rhyme-mode-tabs');
    const priorityPanel = document.getElementById('rhyme-priority-panel');
    const generalPanel = document.getElementById('rhyme-general-panel');

    function setRhymeMode(mode, syncUrl) {
      const m = mode === 'general' ? 'general' : 'priority';
      modeTabs.querySelectorAll('.rhyme-mode-tab').forEach(b => {
        b.classList.toggle('active', b.dataset.mode === m);
      });
      priorityPanel.hidden = m !== 'priority';
      generalPanel.hidden = m !== 'general';
      if (syncUrl) {
        const targetHash = m === 'general' ? '#/rhyme?mode=general' : '#/rhyme';
        if (location.hash !== targetHash) {
          try { history.replaceState(null, '', targetHash); } catch (_) {}
        }
        setActiveNav('rhyme');
      }
    }

    modeTabs.addEventListener('click', ev => {
      const btn = ev.target.closest('[data-mode]');
      if (!btn) return;
      setRhymeMode(btn.dataset.mode, true);
    });

    setRhymeMode(initialMode, false);

    const pState = { data: null, group: '' };
    const gState = {
      index: null,
      medial: '',
      final: '',
      tone: '',
      initial: '',
      length: '',
      double: false,
      doubleKey: '',
      reading: '',
      key: '',
      rows: [],
      shown: 0,
      pageSize: 300,
      lookupToken: 0
    };

    function renderPriority() {
      if (!pState.data) return;
      const groups = pState.data.groups || [];
      if (!groups.length) {
        priorityPanel.innerHTML = `<div class="empty-state">${esc(t('rhyme.priorityEmpty'))}</div>`;
        return;
      }
      if (!pState.group || !groups.some(g => g.g === pState.group)) pState.group = groups[0].g;
      const group = groups.find(g => g.g === pState.group) || groups[0];

      let html = `<p class="rhyme-summary">${esc(t('rhyme.prioritySummary'))}</p>`;
      html += '<div class="rhyme-tabs">';
      for (const g of groups) {
        html += `<button type="button" class="rhyme-tab${g.g === group.g ? ' active' : ''}" data-rhyme-group="${esc(g.g)}">${esc(g.g)}</button>`;
      }
      html += '</div>';

      for (const sub of (group.subs || [])) {
        html += '<div class="rhyme-sub">';
        html += `<div class="rhyme-sub-title">${esc(sub.r)}</div>`;
        html += '<div class="rhyme-chips">';
        for (const pair of (sub.words || [])) {
          const word = pair[0];
          const raw = String(pair[1] || '');
          let tier = 'rhyme-tier-1';
          const maxFreq = raw ? Math.max.apply(null, raw.split(',').map(x => Number(x) || 0)) : 0;
          if (maxFreq >= 20) tier = 'rhyme-tier-3';
          else if (maxFreq >= 8) tier = 'rhyme-tier-2';
          html += `<span class="rhyme-chip ${tier}" title="${esc(sub.r)}">${esc(word)}${raw ? `<sup>${esc(raw)}</sup>` : ''}</span>`;
        }
        html += '</div></div>';
      }

      priorityPanel.innerHTML = html;
      priorityPanel.querySelectorAll('[data-rhyme-group]').forEach(btn => {
        btn.addEventListener('click', () => {
          pState.group = btn.dataset.rhymeGroup;
          renderPriority();
        });
      });
    }

    (async () => {
      try {
        pState.data = await fetchJson('data/rhymes.json');
        if (!appEl.contains(priorityPanel)) return;
        renderPriority();
      } catch (err) {
        priorityPanel.innerHTML = `<div class="empty-state">${esc(t('rhyme.priorityError', { msg: err && err.message ? err.message : String(err) }))}</div>`;
      }
    })();

    const wordEl = document.getElementById('rg-word');
    const lookupBtn = document.getElementById('rg-lookup-btn');
    const statusEl = document.getElementById('rg-status');
    const toneEl = document.getElementById('rg-tone');
    const initialEl = document.getElementById('rg-initial');
    const lengthEl = document.getElementById('rg-length');
    const doubleEl = document.getElementById('rg-double');
    const summaryEl = document.getElementById('rg-summary');
    const chipsEl = document.getElementById('rg-chips');
    const moreWrap = document.getElementById('rg-more-wrap');
    const moreBtn = document.getElementById('rg-more');
    const medialWrap = document.getElementById('rg-medials');
    const finalWrap = document.getElementById('rg-finals');

    function setActiveSegment(wrap, attr, value) {
      wrap.querySelectorAll('.seg-btn').forEach(btn => {
        btn.classList.toggle('active', (btn.dataset[attr] || '') === value);
      });
    }

    function setStatus(msg) {
      statusEl.textContent = msg || '';
    }

    function setDoubleAvailability() {
      const wordLen = Array.from(wordEl.value.trim()).length;
      const canDouble = wordLen >= 2 && readingSyllables(gState.reading).length >= 2;
      doubleEl.disabled = !canDouble;
      if (!canDouble) {
        doubleEl.checked = false;
        gState.double = false;
        gState.doubleKey = '';
      }
    }

    function syncPickerFromReading(reading) {
      const parts = lastSyllableParts(reading);
      if (!parts) return;
      gState.medial = parts.medial;
      gState.final = parts.final;
      setActiveSegment(medialWrap, 'medial', parts.medial);
      setActiveSegment(finalWrap, 'final', parts.final);
      const sylls = readingSyllables(reading);
      if (sylls.length >= 2) {
        const second = zhuyinParts(sylls[sylls.length - 2]);
        gState.doubleKey = second.key;
      } else {
        gState.doubleKey = '';
      }
    }

    function currentOptions() {
      return {
        tone: toneEl.value ? Number(toneEl.value) : 0,
        initial: initialEl.value,
        length: lengthEl.value ? Number(lengthEl.value) : 0,
        doubleRhyme: doubleEl.checked,
        doubleKey: gState.doubleKey
      };
    }

    async function applyGeneral() {
      const key = generalKeyFromSelection(gState.medial, gState.final);
      gState.key = key;
      gState.shown = gState.pageSize;
      if (!gState.index) {
        summaryEl.textContent = t('rhyme.notLoaded');
        chipsEl.innerHTML = '';
        moreWrap.hidden = true;
        return;
      }
      const entry = (gState.index.keys || []).find(k => k.key === key);
      if (!entry) {
        gState.rows = [];
        summaryEl.textContent = t('rhyme.noKey', { key });
        chipsEl.innerHTML = '';
        moreWrap.hidden = true;
        return;
      }
      try {
        const data = await loadGeneralRhymeFile(entry.file);
        const rows = Array.isArray(data.rows) ? data.rows : [];
        gState.rows = aggregateGeneralRows(rows, currentOptions());
        renderGeneralResults();
      } catch (err) {
        summaryEl.textContent = t('rhyme.generalLoadError', { msg: err && err.message ? err.message : String(err) });
        chipsEl.innerHTML = '';
        moreWrap.hidden = true;
      }
    }

    function renderGeneralResults() {
      const total = gState.rows.length;
      const list = gState.rows.slice(0, gState.shown);
      summaryEl.textContent = t('rhyme.generalSummary', { key: gState.key, total: fmtNum(total) }) +
        (gState.reading ? t('rhyme.generalSummaryReading', { reading: gState.reading }) : '');
      if (!list.length) {
        chipsEl.innerHTML = `<div class="empty-state">${esc(t('rhyme.generalEmpty'))}</div>`;
        moreWrap.hidden = true;
        return;
      }
      let html = '';
      for (const row of list) {
        const readings = Array.from(row.readings).join(isEnglish() ? ', ' : '、');
        html += `<span class="rhyme-chip rg-chip" title="${esc(readings)}">${esc(row.word)}<sup>${fmtNum(row.freq)}</sup></span>`;
      }
      chipsEl.innerHTML = html;
      moreWrap.hidden = gState.shown >= total;
    }

    async function lookupWord() {
      const word = wordEl.value.trim();
      if (!word) {
        setStatus(t('rhyme.enterWord'));
        return;
      }
      const token = ++gState.lookupToken;
      setStatus(t('rhyme.lookingUp'));
      try {
        const reading = await findGeneralReadingForWord(word);
        if (token !== gState.lookupToken) return;
        if (!reading) {
          gState.reading = '';
          setStatus(t('rhyme.readingNotFound', { word }));
          setDoubleAvailability();
          await applyGeneral();
          return;
        }
        gState.reading = reading;
        syncPickerFromReading(reading);
        setDoubleAvailability();
        setStatus(t('rhyme.readingFound', { reading }));
        await applyGeneral();
      } catch (err) {
        if (token !== gState.lookupToken) return;
        setStatus(t('rhyme.readingError', { msg: err && err.message ? err.message : String(err) }));
      }
    }

    medialWrap.addEventListener('click', ev => {
      const btn = ev.target.closest('[data-medial]');
      if (!btn) return;
      gState.medial = btn.dataset.medial || '';
      setActiveSegment(medialWrap, 'medial', gState.medial);
      applyGeneral();
    });

    finalWrap.addEventListener('click', ev => {
      const btn = ev.target.closest('[data-final]');
      if (!btn) return;
      gState.final = btn.dataset.final || '';
      setActiveSegment(finalWrap, 'final', gState.final);
      applyGeneral();
    });

    lookupBtn.addEventListener('click', lookupWord);
    wordEl.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        lookupWord();
      }
    });

    [toneEl, initialEl, lengthEl].forEach(el => el.addEventListener('change', applyGeneral));
    doubleEl.addEventListener('change', () => {
      if (doubleEl.checked && !gState.doubleKey) {
        doubleEl.checked = false;
        setStatus(t('rhyme.doubleNeedTwo'));
        return;
      }
      applyGeneral();
    });

    moreBtn.addEventListener('click', () => {
      gState.shown += gState.pageSize;
      renderGeneralResults();
    });

    (async () => {
      try {
        const index = await loadGeneralRhymeIndex();
        if (!appEl.contains(wordEl)) return;
        gState.index = index;
        setStatus(t('rhyme.readyStatus'));
        await applyGeneral();
      } catch (err) {
        if (!appEl.contains(wordEl)) return;
        setStatus(t('rhyme.indexErrorStatus'));
        summaryEl.textContent = t('rhyme.indexErrorSummary');
        chipsEl.innerHTML = '';
      }
    })();
  }

  function bibleParamsFromHash() {
    const hash = location.hash || '#/bible';
    const path = hash.split('?')[0].replace(/^#\/bible\/?/, '');
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    const params = searchParamsFromHash();
    return {
      book: params.get('book') || parts[0] || 'Gen',
      chapter: Number(params.get('ch') || params.get('chapter') || parts[1] || 1),
      verse: params.get('v') || ''
    };
  }

  async function renderBible() {
    setTitle(t('bible.pageTitle'));
    setActiveNav('bible');
    showLoading();
    let books;
    try {
      books = await loadBooks();
    } catch (err) {
      showError(t('bible.loadBooksError', { msg: err && err.message ? err.message : String(err) }));
      return;
    }
    if (!Array.isArray(books) || !books.length) {
      showError(t('bible.badBooksFormat'));
      return;
    }

    let { book, chapter, verse: initialVerse } = bibleParamsFromHash();
    if (!books.some(b => b.b === book)) book = books[0].b;
    const bookInfo = books.find(b => b.b === book) || books[0];
    if (!Number.isFinite(chapter) || chapter < 1) chapter = 1;
    if (chapter > bookInfo.chapters) chapter = bookInfo.chapters;

    const ot = books.filter(b => b.t === 'OT');
    const nt = books.filter(b => b.t === 'NT');
    const bookOptionLabel = (b) => isEnglish() ? `${b.en} (${b.zhFull})` : `${b.zhFull}（${b.en}）`;
    const bookDisplayName = (b) => isEnglish() ? b.en : b.zhFull;

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('bible.kicker'))}</p>
        <h1>${esc(t('bible.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('bible.heroIntro'))}</p>
      </section>
      <section class="card">
        <div class="filter-bar">
          <div class="filter-field grow">
            <label for="bible-book">${esc(t('bible.bookLabel'))}</label>
            <select id="bible-book">
              <optgroup label="${esc(t('bible.ot'))}">${ot.map(b => `<option value="${esc(b.b)}"${b.b === book ? ' selected' : ''}>${esc(bookOptionLabel(b))}</option>`).join('')}</optgroup>
              <optgroup label="${esc(t('bible.nt'))}">${nt.map(b => `<option value="${esc(b.b)}"${b.b === book ? ' selected' : ''}>${esc(bookOptionLabel(b))}</option>`).join('')}</optgroup>
            </select>
          </div>
          <div class="filter-field">
            <label for="bible-chapter">${esc(t('bible.chapterLabel'))}</label>
            <select id="bible-chapter">
              ${Array.from({ length: bookInfo.chapters }, (_, i) => `<option value="${i + 1}"${i + 1 === chapter ? ' selected' : ''}>${esc(t('bible.chapterOption', { n: i + 1 }))}</option>`).join('')}
            </select>
          </div>
          <div class="filter-field">
            <label>&nbsp;</label>
            <button type="button" class="btn btn-secondary" id="bible-prev">${esc(t('bible.prevChapter'))}</button>
          </div>
          <div class="filter-field">
            <label>&nbsp;</label>
            <button type="button" class="btn btn-secondary" id="bible-next">${esc(t('bible.nextChapter'))}</button>
          </div>
        </div>
        <div class="result-summary" id="bible-summary"></div>
        <div class="verse-list" id="bible-verses"></div>
      </section>
    `;

    const bookSel = document.getElementById('bible-book');
    const chSel = document.getElementById('bible-chapter');
    const prevBtn = document.getElementById('bible-prev');
    const nextBtn = document.getElementById('bible-next');
    const summaryEl = document.getElementById('bible-summary');
    const versesEl = document.getElementById('bible-verses');

    async function loadChapter(targetVerse) {
      summaryEl.textContent = t('common.loading');
      versesEl.innerHTML = '';
      try {
        const data = await fetchJson(`data/bible/${encodeURIComponent(book)}.json`);
        if (!appEl.contains(bookSel)) return;
        const curBookInfo = books.find(b => b.b === book) || books[0];
        const verses = (data.c && data.c[String(chapter)]) || [];
        summaryEl.innerHTML = t('bible.summaryHtml', { book: esc(bookDisplayName(curBookInfo)), ch: chapter, count: verses.length });
        if (!verses.length) {
          versesEl.innerHTML = `<div class="empty-state">${esc(t('bible.emptyChapter'))}</div>`;
          return;
        }
        let html = '';
        for (const v of verses) {
          const vNum = String(v[0] == null ? '' : v[0]);
          const zhDiv = `<div class="verse-zh">${esc(v[2] || '')}</div>`;
          const enDiv = `<div class="verse-en">${esc(v[1] || '')}</div>`;
          const [firstVerse, secondVerse] = parallelPair(zhDiv, enDiv);
          html += `<div class="verse-row" id="v-${esc(vNum)}" data-verse="${esc(vNum)}">`;
          html += `<div class="verse-num">${esc(vNum)}</div>`;
          html += firstVerse + secondVerse;
          html += '</div>';
        }
        versesEl.innerHTML = html;
        const vQuery = targetVerse ? `?v=${encodeURIComponent(targetVerse)}` : '';
        try {
          history.replaceState(null, '', `#/bible/${encodeURIComponent(book)}/${chapter}${vQuery}`);
        } catch (_) {}
        if (targetVerse) {
          const cleanV = String(targetVerse).match(/^\d+/) ? String(targetVerse).match(/^\d+/)[0] : String(targetVerse);
          const vEl = document.getElementById(`v-${targetVerse}`) || document.getElementById(`v-${cleanV}`);
          if (vEl) highlightDeepLinkTarget(vEl);
        }
      } catch (err) {
        summaryEl.textContent = '';
        versesEl.innerHTML = `<div class="empty-state">${esc(t('bible.loadVersesError', { msg: err && err.message ? err.message : String(err) }))}</div>`;
      }
      prevBtn.disabled = book === books[0].b && chapter === 1;
      nextBtn.disabled = book === books[books.length - 1].b && chapter === books[books.length - 1].chapters;
    }

    function go(delta) {
      let bIdx = books.findIndex(b => b.b === book);
      if (bIdx < 0) bIdx = 0;
      let newCh = chapter + delta;
      if (newCh < 1) {
        if (bIdx === 0) return;
        bIdx--;
        newCh = books[bIdx].chapters;
      } else if (newCh > books[bIdx].chapters) {
        if (bIdx >= books.length - 1) return;
        bIdx++;
        newCh = 1;
      }
      book = books[bIdx].b;
      chapter = newCh;
      const info = books[bIdx];
      bookSel.value = book;
      chSel.innerHTML = Array.from({ length: info.chapters }, (_, i) => `<option value="${i + 1}"${i + 1 === chapter ? ' selected' : ''}>${esc(t('bible.chapterOption', { n: i + 1 }))}</option>`).join('');
      loadChapter('');
    }

    bookSel.addEventListener('change', () => {
      book = bookSel.value;
      chapter = 1;
      const info = books.find(b => b.b === book) || books[0];
      chSel.innerHTML = Array.from({ length: info.chapters }, (_, i) => `<option value="${i + 1}"${i + 1 === chapter ? ' selected' : ''}>${esc(t('bible.chapterOption', { n: i + 1 }))}</option>`).join('');
      loadChapter('');
    });
    chSel.addEventListener('change', () => {
      chapter = Number(chSel.value) || 1;
      loadChapter('');
    });
    prevBtn.addEventListener('click', () => go(-1));
    nextBtn.addEventListener('click', () => go(1));

    loadChapter(initialVerse);
  }

  const counterDraftState = { zh: '', en: '' };

  function captureCounterDraftState() {
    const zhEl = document.getElementById('counter-zh');
    const enEl = document.getElementById('counter-en');
    if (zhEl) counterDraftState.zh = zhEl.value;
    if (enEl) counterDraftState.en = enEl.value;
  }

  function renderCounter() {
    setTitle(t('counter.pageTitle'));
    setActiveNav('counter');
    const zhField = `
          <div class="tool-field">
            <label for="counter-zh">${esc(t('counter.zhLabel'))}</label>
            <textarea id="counter-zh" class="hymn-input" placeholder="${esc(t('counter.zhPlaceholder'))}"></textarea>
          </div>`;
    const enField = `
          <div class="tool-field">
            <label for="counter-en">${esc(t('counter.enLabel'))}</label>
            <textarea id="counter-en" class="hymn-input" placeholder="${esc(t('counter.enPlaceholder'))}"></textarea>
          </div>`;
    const [firstField, secondField] = parallelPair(zhField, enField);

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('counter.kicker'))}</p>
        <h1>${esc(t('counter.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('counter.heroIntro'))}</p>
      </section>
      <section class="card">
        <div class="counter-inputs">
          ${firstField}
          ${secondField}
        </div>
        <div class="stats-grid" id="counter-stats"></div>
        <div id="counter-lines"></div>
        <p class="tool-hint">${esc(t('counter.hint'))}</p>
      </section>
    `;

    const zhEl = document.getElementById('counter-zh');
    const enEl = document.getElementById('counter-en');
    const statsEl = document.getElementById('counter-stats');
    const linesEl = document.getElementById('counter-lines');

    if (counterDraftState.zh) zhEl.value = counterDraftState.zh;
    if (counterDraftState.en) enEl.value = counterDraftState.en;

    function update() {
      counterDraftState.zh = zhEl.value;
      counterDraftState.en = enEl.value;
      const zhLines = translationSourceLines(zhEl.value);
      const enLines = translationSourceLines(enEl.value);
      const zhContent = zhLines.filter(l => l !== '');
      const enContent = enLines.filter(l => l !== '');
      const zhTotal = zhContent.reduce((sum, l) => sum + countCjk(l), 0);
      const enTotal = enContent.reduce((sum, l) => sum + countEnglishSyllables(l), 0);
      const maxLen = Math.max(zhContent.length, enContent.length);

      const zhStats = `
        <div class="stat-item"><div class="stat-num">${fmtNum(zhContent.length)}</div><div class="stat-label">${esc(t('counter.zhLines'))}</div></div>
        <div class="stat-item"><div class="stat-num">${fmtNum(zhTotal)}</div><div class="stat-label">${esc(t('counter.zhChars'))}</div></div>`;
      const enStats = `
        <div class="stat-item"><div class="stat-num">${fmtNum(enContent.length)}</div><div class="stat-label">${esc(t('counter.enLines'))}</div></div>
        <div class="stat-item"><div class="stat-num">${fmtNum(enTotal)}</div><div class="stat-label">${esc(t('counter.enSyllables'))}</div></div>`;
      const [firstStats, secondStats] = parallelPair(zhStats, enStats);
      statsEl.innerHTML = firstStats + secondStats;

      if (!maxLen) {
        linesEl.innerHTML = `<div class="empty-state">${esc(t('counter.empty'))}</div>`;
        return;
      }

      const [head1, head2] = parallelPair(t('counter.colZh'), t('counter.colEn'));
      const [cntHead1, cntHead2] = parallelPair(t('counter.colChars'), t('counter.colSyllables'));
      let html = `<div class="trans-table"><div class="trans-head"><div>${esc(head1)}</div><div>${esc(head2)}</div><div>${esc(cntHead1)}</div><div>${esc(cntHead2)}</div></div>`;
      for (let i = 0; i < maxLen; i++) {
        const zh = zhContent[i] || '';
        const en = enContent[i] || '';
        const zc = zh ? countCjk(zh) : 0;
        const es = en ? countEnglishSyllables(en) : 0;
        const mismatch = zh && en && zc !== es;
        const [c1, c2] = parallelPair(zh, en);
        const [n1, n2] = parallelPair(zh ? zc : '—', en ? es : '—');
        html += `<div class="trans-row${mismatch ? ' row-mismatch' : ''}">`;
        html += `<div class="trans-src">${esc(c1)}</div>`;
        html += `<div class="trans-src">${esc(c2)}</div>`;
        html += `<div class="trans-target" data-label="${esc(cntHead1)}">${n1}</div>`;
        html += `<div class="trans-target" data-label="${esc(cntHead2)}">${n2}</div>`;
        html += '</div>';
      }
      html += '</div>';
      linesEl.innerHTML = html;
    }

    zhEl.addEventListener('input', update);
    enEl.addEventListener('input', update);
    update();
  }

  function renderGuide() {
    setTitle(t('guide.pageTitle'));
    setActiveNav('guide');
    const groups = typeof I18N.getGuideGroups === 'function'
      ? I18N.getGuideGroups()
      : [{ group: '', items: I18N.getGuideSections() }];
    const tocHtml = groups
      .map(g => `<li class="guide-toc-group">${g.group ? `<span class="guide-toc-group-title">${esc(g.group)}</span>` : ''}<ul>${g.items
        .map(s => `<li><button type="button" class="guide-toc-btn" data-scroll="${esc(s.id)}">${esc(s.label)}</button></li>`)
        .join('')}</ul></li>`)
      .join('');

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('guide.kicker'))}</p>
        <h1>${esc(t('guide.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('guide.heroIntro'))}</p>
        <p class="guide-tour-bar"><button type="button" class="btn btn-primary" id="guide-tour-btn">${esc(t('guide.tourBtn'))}</button></p>
      </section>

      <nav class="guide-toc" aria-label="${esc(t('guide.tocAria'))}">
        <p class="guide-toc-title">${esc(t('guide.tocTitle'))}</p>
        <ul class="guide-toc-list">${tocHtml}</ul>
      </nav>

      ${I18N.getGuideSectionsHtml()}
    `;

    const guideTourBtn = document.getElementById('guide-tour-btn');
    if (guideTourBtn) {
      guideTourBtn.addEventListener('click', () => {
        if (window.__hymnTour && typeof window.__hymnTour.start === 'function') {
          window.__hymnTour.start();
        }
      });
    }

    const tocButtons = appEl.querySelectorAll('.guide-toc-btn[data-scroll]');
    for (const btn of tocButtons) {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.dataset.scroll);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  async function renderAbout() {
    setTitle(t('about.pageTitle'));
    setActiveNav('about');
    const info = await getVersionInfo();
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('about.kicker'))}</p>
        <h1>${esc(t('about.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('about.heroIntro'))}</p>
      </section>

      <section class="card">
        ${t('about.bodyHtml', { version: esc(versionLabel(info)) })}
      </section>
    `;
    const vEl = document.getElementById('about-version');
    if (vEl) vEl.textContent = versionLabel(info);
  }

  async function renderChangelog() {
    setTitle(t('changelog.pageTitle'));
    setActiveNav('changelog');
    showLoading();
    const info = await getVersionInfo();
    let markdown = '';
    let error = '';
    try {
      const res = await fetch('CHANGELOG.md', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      markdown = await res.text();
    } catch (err) {
      error = err && err.message ? err.message : String(err);
    }
    if (!markdown) {
      appEl.innerHTML = `
        <section class="home-hero">
          <p class="hero-kicker">${esc(t('changelog.kicker'))}</p>
          <h1>${esc(t('changelog.heroTitle'))}</h1>
          <p class="hero-intro">${esc(t('changelog.versionIntro', { version: versionLabel(info) }))}</p>
        </section>
        <div class="empty-state">${esc(t('changelog.empty'))}${error ? `<br><span class="muted small">${esc(error)}</span>` : ''}<br><a href="#/">${esc(t('common.backHome'))}</a></div>
      `;
      return;
    }
    let rendered = '';
    try {
      if (window.MarkdownRenderer && typeof window.MarkdownRenderer.render === 'function') {
        rendered = window.MarkdownRenderer.render(markdown).html;
      } else {
        rendered = '<pre>' + esc(markdown) + '</pre>';
      }
    } catch (_) {
      rendered = '<pre>' + esc(markdown) + '</pre>';
    }
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('changelog.kicker'))}</p>
        <h1>${esc(t('changelog.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('changelog.versionIntro', { version: versionLabel(info) }))}</p>
      </section>
      <article class="markdown-body">${rendered}</article>
    `;
  }

  function renderMoved() {
    setTitle(t('moved.pageTitle'));
    setActiveNav('');
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('moved.kicker'))}</p>
        <h1>${esc(t('moved.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('moved.heroIntro'))}</p>
      </section>
      <section class="card">
        <div class="tool-actions">
          <a class="btn btn-primary" href="${esc(ADMIN_URL)}" target="_blank" rel="noopener">${esc(t('moved.goAdmin'))}</a>
          <a class="btn btn-secondary" href="#/">${esc(t('common.backHome'))}</a>
        </div>
        <p class="muted small">${esc(t('moved.note'))}</p>
      </section>
    `;
  }

  function renderNotFound() {
    setTitle(t('notFound.pageTitle'));
    setActiveNav('');
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">404</p>
        <h1>${esc(t('notFound.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('notFound.heroIntro'))}</p>
      </section>
      <section class="card">
        <div class="tool-actions">
          <a class="btn btn-primary" href="#/">${esc(t('common.backHome'))}</a>
          <a class="btn btn-secondary" href="#/search">${esc(t('nav.search'))}</a>
        </div>
      </section>
    `;
  }

  /* ============================================================
   * v2.0.0 — Account chip, Auth, Import, Pending Jobs,
   *          My Hymns (#/mine), Public (#/public),
   *          Messages (#/inbox), Forum (#/forum)
   * ============================================================ */

  let unreadCountVal = 0;
  let unreadPollTimer = null;
  let accountMenuOpen = false;
  const activeResumedJobs = new Set();

  function updateUnreadBadges(count) {
    unreadCountVal = Math.max(0, Number(count) || 0);
    const navBadge = document.getElementById('nav-unread');
    if (navBadge) {
      navBadge.textContent = unreadCountVal > 99 ? '99+' : String(unreadCountVal);
      navBadge.hidden = unreadCountVal <= 0;
    }
    const chipBadge = document.getElementById('chip-unread');
    if (chipBadge) {
      const label = unreadCountVal > 99 ? '99+' : String(unreadCountVal);
      chipBadge.textContent = label;
      chipBadge.hidden = false;
      chipBadge.classList.toggle('is-zero', unreadCountVal <= 0);
      chipBadge.classList.toggle('has-unread', unreadCountVal > 0);
      const inboxName = t('nav.inbox');
      chipBadge.title = unreadCountVal > 0
        ? `${inboxName}（${label}）`
        : inboxName;
      chipBadge.setAttribute('aria-label', chipBadge.title);
    }
  }

  async function refreshUnreadCount() {
    if (!ACC || !ACC.isLoggedIn()) {
      updateUnreadBadges(0);
      return;
    }
    try {
      const c = await ACC.messages.unreadCount();
      updateUnreadBadges(c);
    } catch (_) {}
  }

  function initUnreadPolling() {
    if (unreadPollTimer) clearInterval(unreadPollTimer);
    unreadPollTimer = setInterval(() => {
      if (ACC && ACC.isLoggedIn() && !document.hidden) {
        refreshUnreadCount();
      }
    }, 60000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && ACC && ACC.isLoggedIn()) {
        refreshUnreadCount();
      }
    });
  }

  window.__hymnBuildLoginPanel = function (returnHash) {
    return buildLoginPanelEl(returnHash);
  };

  function buildLoginPanelEl(returnHash) {
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '0.5rem';

    const ret = ACC ? ACC.safeReturn(returnHash || location.hash || '#/mine') : '#/mine';
    const gBtn = document.createElement('button');
    gBtn.type = 'button';
    gBtn.className = 'login-provider-btn provider-google';
    gBtn.textContent = t('auth.signInGoogle');
    gBtn.disabled = true;

    const lBtn = document.createElement('button');
    lBtn.type = 'button';
    lBtn.className = 'login-provider-btn provider-line';
    lBtn.textContent = t('auth.signInLine');
    lBtn.disabled = true;

    const note = document.createElement('p');
    note.className = 'login-coming-soon';
    note.textContent = t('common.loading');

    wrap.appendChild(gBtn);
    wrap.appendChild(lBtn);
    wrap.appendChild(note);
    const priv = document.createElement('p');
    priv.className = 'muted small login-privacy';
    priv.style.margin = '0.15rem 0 0';
    priv.innerHTML = `<a href="privacy.html">${esc(t('auth.privacyLink'))}</a>`;
    wrap.appendChild(priv);

    if (ACC) {
      ACC.authConfig().then((cfg) => {
        const gOk = Boolean(cfg && cfg.google);
        const lOk = Boolean(cfg && cfg.line);
        gBtn.disabled = !gOk;
        lBtn.disabled = !lOk;
        if (!gOk && !lOk) {
          note.textContent = t('auth.comingSoon');
          note.hidden = false;
        } else {
          note.hidden = true;
        }
      });
    } else {
      note.textContent = t('auth.comingSoon');
    }

    gBtn.addEventListener('click', () => {
      if (!ACC || gBtn.disabled) return;
      window.location.href = ACC.loginUrl('google', ret);
    });
    lBtn.addEventListener('click', () => {
      if (!ACC || lBtn.disabled) return;
      window.location.href = ACC.loginUrl('line', ret);
    });
    return wrap;
  }

  function openLoginMenuOrModal(returnHash) {
    openModal({
      title: t('auth.signIn'),
      bodyEl: buildLoginPanelEl(returnHash || location.hash || '#/mine')
    });
  }

  function closeAccountMenu() {
    accountMenuOpen = false;
    const menu = document.getElementById('account-menu');
    if (menu) menu.remove();
    const btn = document.getElementById('account-signin-btn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function syncLoggedInClass() {
    document.documentElement.classList.toggle('is-logged-in', Boolean(ACC && ACC.isLoggedIn()));
  }

  function syncFooterAdminNote() {
    const note = document.getElementById('admin-login-note');
    if (note) note.hidden = Boolean(ACC && ACC.isAdmin && ACC.isAdmin());
  }

  function renderAccountChip() {
    const chip = document.getElementById('account-chip');
    syncLoggedInClass();
    syncFooterAdminNote();
    if (!chip) return;
    closeAccountMenu();
    chip.textContent = '';

    if (ACC && ACC.isLoggedIn()) {
      const user = ACC.getUser();
      const name = ACC.displayName(user) || t('common.anonymous');
      const initial = Array.from(name)[0] || 'U';

      const userLink = document.createElement('a');
      userLink.className = 'account-user-btn';
      userLink.href = '#/mine';
      userLink.title = name;
      userLink.innerHTML = `<span class="account-avatar" aria-hidden="true">${esc(initial.toUpperCase())}</span><span class="account-name">${esc(name)}</span>`;

      const unreadLink = document.createElement('a');
      unreadLink.href = '#/inbox';
      unreadLink.id = 'chip-unread';
      unreadLink.className = 'unread-badge chip-unread-link' + (unreadCountVal > 0 ? ' has-unread' : ' is-zero');
      unreadLink.title = t('nav.inbox');
      unreadLink.setAttribute('aria-label', t('nav.inbox'));
      unreadLink.textContent = unreadCountVal > 99 ? '99+' : String(unreadCountVal);
      unreadLink.hidden = false;

      const outBtn = document.createElement('button');
      outBtn.type = 'button';
      outBtn.className = 'account-logout-btn';
      outBtn.id = 'account-logout-btn';
      outBtn.textContent = t('auth.signOut');
      outBtn.addEventListener('click', async () => {
        outBtn.disabled = true;
        await ACC.logout();
        updateUnreadBadges(0);
        showBriefToast(t('auth.signedOut'));
        route();
      });

      chip.appendChild(userLink);
      chip.appendChild(unreadLink);
      updateUnreadBadges(unreadCountVal);
      if (ACC.isAdmin && ACC.isAdmin(user)) {
        const adminLink = document.createElement('a');
        adminLink.className = 'account-admin-btn';
        adminLink.id = 'account-admin-btn';
        adminLink.href = '#/admin';
        adminLink.textContent = t('footer.admin');
        chip.appendChild(adminLink);
      }
      chip.appendChild(outBtn);
    } else {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'account-signin-btn';
      btn.id = 'account-signin-btn';
      btn.setAttribute('aria-haspopup', 'true');
      btn.setAttribute('aria-expanded', 'false');
      btn.textContent = t('auth.signIn');
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (accountMenuOpen) {
          closeAccountMenu();
          return;
        }
        closeAllNavMenus();
        accountMenuOpen = true;
        btn.setAttribute('aria-expanded', 'true');
        const menu = document.createElement('div');
        menu.id = 'account-menu';
        menu.className = 'account-menu';
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-label', t('auth.menuAria'));
        menu.appendChild(buildLoginPanelEl(location.hash || '#/mine'));
        chip.appendChild(menu);
      });
      chip.appendChild(btn);
    }
  }

  function openImportModal(onComplete) {
    if (!ACC || !ACC.isLoggedIn()) return;
    const localItems = ACC.listLocal();
    if (!localItems.length) return;

    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '0.75rem';

    const intro = document.createElement('p');
    intro.style.margin = '0';
    intro.textContent = t('import.intro', { n: localItems.length });
    wrap.appendChild(intro);

    const listEl = document.createElement('div');
    listEl.className = 'import-list';
    localItems.forEach((p, idx) => {
      const lbl = document.createElement('label');
      lbl.className = 'import-item';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = true;
      cb.dataset.importIdx = String(idx);
      const latestData = ACC.latestLocalData(p);
      const title = deriveProjectTitle(latestData && latestData.sourceText, p.title, p);
      const span = document.createElement('span');
      span.innerHTML = `<strong>${esc(title)}</strong> <span class="muted small">(${esc(directionLabel(p.direction))} · ${esc(t('import.versionsCount', { n: (p.versions || []).length }))} · ${esc(formatLocalTime(p.updated_at))})</span>`;
      lbl.appendChild(cb);
      lbl.appendChild(span);
      listEl.appendChild(lbl);
    });
    wrap.appendChild(listEl);

    const dedupeNote = document.createElement('p');
    dedupeNote.className = 'muted small';
    dedupeNote.style.margin = '0';
    dedupeNote.textContent = t('import.dedupeNote');
    wrap.appendChild(dedupeNote);

    const modeGroup = document.createElement('div');
    modeGroup.className = 'import-radio-group';
    modeGroup.innerHTML = `
      <label><input type="radio" name="import-mode" value="skip" checked> <span>${esc(t('import.modeSkip'))}</span></label>
      <label><input type="radio" name="import-mode" value="overwrite"> <span>${esc(t('import.modeOverwrite'))}</span></label>
    `;
    wrap.appendChild(modeGroup);

    const copyGroup = document.createElement('div');
    copyGroup.className = 'import-radio-group';
    copyGroup.innerHTML = `
      <label><input type="radio" name="import-local" value="keep" checked> <span>${esc(t('import.keepLocal'))}</span></label>
      <label><input type="radio" name="import-local" value="clear"> <span>${esc(t('import.clearLocal'))}</span></label>
    `;
    wrap.appendChild(copyGroup);

    const statusEl = document.createElement('div');
    statusEl.className = 'muted small';
    wrap.appendChild(statusEl);

    const modal = openModal({
      title: t('import.title'),
      bodyEl: wrap,
      actions: [
        {
          label: t('common.cancel'),
          className: 'btn btn-secondary',
          onClick: (m) => m.close()
        },
        {
          id: 'import-start-btn',
          label: t('import.startBtn'),
          className: 'btn btn-primary',
          onClick: async (m) => {
            const checkedIdxs = Array.from(listEl.querySelectorAll('input[type="checkbox"]:checked'))
              .map(el => Number(el.dataset.importIdx));
            if (!checkedIdxs.length) {
              statusEl.textContent = t('import.selectOne');
              return;
            }
            const modeEl = modeGroup.querySelector('input[name="import-mode"]:checked');
            const mode = modeEl ? modeEl.value : 'skip';
            const localEl = copyGroup.querySelector('input[name="import-local"]:checked');
            const clearLocal = Boolean(localEl && localEl.value === 'clear');

            if (mode === 'overwrite' && !window.confirm(t('import.confirmOverwrite'))) {
              return;
            }

            const startBtn = m.el.querySelector('#import-start-btn');
            if (startBtn) startBtn.disabled = true;
            statusEl.textContent = t('import.importing');

            const selectedProjects = checkedIdxs.map(i => localItems[i]).filter(Boolean);
            const payloadItems = selectedProjects.map(ACC.importItemFromLocal);

            try {
              const results = await ACC.importCloud(payloadItems, mode);
              const byCid = new Map();
              results.forEach(r => { if (r && r.client_id) byCid.set(r.client_id, r); });

              const outcomeLabel = (oc) => {
                if (oc === 'created') return t('import.outcomeCreated');
                if (oc === 'duplicate') return t('import.outcomeDuplicate');
                if (oc === 'conflict') return t('import.outcomeConflict');
                if (oc === 'updated') return t('import.outcomeUpdated');
                return String(oc || '');
              };

              const resWrap = document.createElement('div');
              resWrap.innerHTML = `<p style="margin:0 0 0.5rem"><strong>${esc(t('import.doneTitle'))}</strong></p>`;
              const ul = document.createElement('ul');
              ul.className = 'import-result-list';

              for (const proj of selectedProjects) {
                const r = byCid.get(proj.client_id) || {};
                const oc = r.outcome || '';
                if (r.id && !clearLocal) {
                  ACC.updateLocalMeta(proj.client_id, { cloud_id: r.id });
                }
                if (clearLocal && (oc === 'created' || oc === 'duplicate' || oc === 'updated')) {
                  ACC.deleteLocal(proj.client_id);
                }
                const latestData = ACC.latestLocalData(proj);
                const pTitle = deriveProjectTitle(latestData && latestData.sourceText, proj.title, proj);
                const li = document.createElement('li');
                li.innerHTML = `<span>${esc(pTitle)}</span><span class="badge">${esc(outcomeLabel(oc))}</span>`;
                ul.appendChild(li);
              }
              resWrap.appendChild(ul);
              m.body.textContent = '';
              m.body.appendChild(resWrap);
              if (m.actionsEl) {
                m.actionsEl.textContent = '';
                const doneBtn = document.createElement('button');
                doneBtn.type = 'button';
                doneBtn.className = 'btn btn-primary';
                doneBtn.textContent = t('common.close');
                doneBtn.addEventListener('click', () => m.close());
                m.actionsEl.appendChild(doneBtn);
              }
              if (typeof onComplete === 'function') onComplete();
            } catch (err) {
              statusEl.textContent = t('common.error', { msg: err && err.message ? err.message : String(err) });
              if (startBtn) startBtn.disabled = false;
            }
          }
        }
      ]
    });
    return modal;
  }

  async function renderAuthDone(queryParams) {
    const code = queryParams.get('code') || '';
    const ret = ACC ? ACC.safeReturn(queryParams.get('return')) : '#/mine';
    try { history.replaceState(null, '', ret); } catch (_) {}

    setTitle(t('auth.signIn'));
    appEl.innerHTML = `<div class="loading">${esc(t('auth.exchanging'))}</div>`;

    if (!ACC || !code) {
      showError(t('auth.exchangeFailed'));
      return;
    }
    try {
      await ACC.exchangeCode(code);
      try { await ACC.refreshMe(); } catch (_) {}
      renderAccountChip();
      refreshUnreadCount();
      const name = ACC.displayName() || '';
      if (name) showBriefToast(t('auth.signedInAs', { name }));
      location.hash = ret;
      route();
      if (ACC.listLocal().length > 0) {
        setTimeout(() => {
          openImportModal(() => {
            if (location.hash.startsWith('#/mine')) renderMine();
          });
        }, 250);
      }
    } catch (_) {
      showError(t('auth.exchangeFailed'));
    }
  }

  function updatePendingJobBarVisibility() {
    const bar = document.getElementById('pending-job-bar');
    if (!bar) return;
    const has = Boolean(ACC && ACC.listPendingJobs().length > 0);
    bar.hidden = !has;
  }

  function resumePendingJobs() {
    if (!ACC) return;
    const pending = ACC.listPendingJobs();
    if (!pending.length) return;
    updatePendingJobBarVisibility();

    for (const job of pending) {
      if (!job || !job.job_id || activeResumedJobs.has(job.job_id)) continue;
      activeResumedJobs.add(job.job_id);
      const remainingMs = Math.max(10000, (Number(job.created_at) || Date.now()) + 5 * 60 * 1000 - Date.now());
      ACC.pollJob(job, { deadline: Date.now() + Math.min(remainingMs, 5 * 60 * 1000) })
        .then(async (data) => {
          ACC.removePendingJob(job.job_id);
          activeResumedJobs.delete(job.job_id);
          updatePendingJobBarVisibility();
          if (!data || !Array.isArray(data.lines)) return;

          const roundMeta = {
            direction: job.direction || data.direction || 'en->zh',
            title: job.title || '',
            refs: Array.isArray(job.refs) ? job.refs : [],
            stanzaStarts: Array.isArray(job.stanzaStarts) ? job.stanzaStarts : stanzaStartsFromText(job.text || ''),
            candidates: Array.isArray(job.candidates) ? job.candidates : []
          };

          const existingLocal = job.client_id ? ACC.getLocal(job.client_id) : null;
          const prevData = existingLocal ? ACC.latestLocalData(existingLocal) : null;
          const baseRounds = (job.isRetranslate && prevData && Array.isArray(prevData.rounds))
            ? prevData.rounds.slice()
            : [];
          baseRounds.push({
            round: baseRounds.length + 1,
            result: data,
            meta: roundMeta,
            marks: [],
            edits: {}
          });

          const projTitle = deriveProjectTitle(job.text, job.title, existingLocal);
          const snap = {
            sourceText: job.text || '',
            direction: roundMeta.direction,
            counts: job.counts || null,
            title: projTitle,
            rounds: serializeRounds(baseRounds, false),
            activeIdx: baseRounds.length - 1
          };

          let savedRes = null;
          try {
            savedRes = await ACC.saveProjectVersion({
              client_id: job.client_id || undefined,
              cloud_id: (existingLocal && existingLocal.cloud_id) || job.cloud_id || undefined,
              cloud_version: (existingLocal && existingLocal.cloud_version) || job.cloud_version || undefined,
              title: projTitle,
              direction: roundMeta.direction,
              data: snap,
              note: job.isRetranslate ? t('trans.roundBadge', { n: baseRounds.length }) : t('home.generateBtn')
            });
          } catch (_) {}

          showBriefToast(t('home.jobResumedDone', { title: projTitle }));

          // If user is on home viewing this project or empty workspace, render it right away
          const curPath = (location.hash || '#/').replace(/^#/, '').split('?')[0] || '/';
          const isHome = curPath === '/' || curPath === '' || curPath === '/index.html';
          const matchesCur = !transSession.project || !transSession.rounds.length ||
            (job.client_id && transSession.project.client_id === job.client_id);
          if (isHome && matchesCur) {
            loadProjectIntoHome(
              Object.assign({}, existingLocal || {}, {
                client_id: (savedRes && savedRes.client_id) || job.client_id,
                cloud_id: (savedRes && savedRes.cloud_id) || job.cloud_id || null,
                cloud_version: (savedRes && savedRes.cloudVersion) || job.cloud_version || null,
                version: (savedRes && savedRes.version) || 1,
                title: projTitle,
                direction: roundMeta.direction
              }),
              snap,
              Boolean(savedRes && savedRes.cloud_id)
            );
            renderHome();
          }
        })
        .catch((err) => {
          ACC.removePendingJob(job.job_id);
          activeResumedJobs.delete(job.job_id);
          updatePendingJobBarVisibility();
          if (err && err.code !== 'job_missing' && err.code !== 'cancelled') {
            showBriefToast(t('home.jobResumedError', { msg: err.message || String(err) }));
          }
        });
    }
  }

  /* ---------- Community shared modals & read-only renderer ---------- */

  function openReportModal(kind, targetId) {
    if (!ACC || !ACC.isLoggedIn()) {
      openLoginMenuOrModal();
      return;
    }
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <label for="report-reason" style="display:block;font-size:0.86rem;margin-bottom:0.35rem">${esc(t('report.reasonLabel'))}</label>
      <textarea id="report-reason" maxlength="2000" placeholder="${esc(t('report.reasonPlaceholder'))}"></textarea>
      <div class="error-text small" id="report-err" style="margin-top:0.35rem"></div>
    `;
    openModal({
      title: t('report.title'),
      bodyEl: wrap,
      actions: [
        { label: t('common.cancel'), className: 'btn btn-secondary', onClick: (m) => m.close() },
        {
          label: t('report.submitBtn'),
          className: 'btn btn-primary',
          onClick: async (m) => {
            const taEl = m.el.querySelector('#report-reason');
            const errEl = m.el.querySelector('#report-err');
            const reason = (taEl ? taEl.value : '').trim();
            if (!reason) {
              if (errEl) errEl.textContent = t('report.emptyReason');
              return;
            }
            try {
              await ACC.report(kind, targetId, reason);
              m.close();
              showBriefToast(t('report.sent'));
            } catch (err) {
              if (errEl) errEl.textContent = t('common.error', { msg: err && err.message ? err.message : String(err) });
            }
          }
        }
      ]
    });
  }

  function openComposeMessageModal(opts) {
    if (!ACC || !ACC.isLoggedIn()) {
      openLoginMenuOrModal();
      return;
    }
    const o = opts || {};
    const name = String(o.nickname || t('common.anonymous'));
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      ${o.projectTitle ? `<p class="muted small" style="margin:0 0 0.45rem">${esc(t('inbox.relatedHymn', { title: o.projectTitle }))}</p>` : ''}
      <label for="compose-msg-body" style="display:block;font-size:0.86rem;margin-bottom:0.35rem">${esc(t('inbox.bodyLabel'))}</label>
      <textarea id="compose-msg-body" maxlength="4000" placeholder="${esc(t('inbox.bodyPlaceholder'))}"></textarea>
      <div class="error-text small" id="compose-msg-err" style="margin-top:0.35rem"></div>
    `;
    openModal({
      title: t('inbox.composeTitle', { name }),
      bodyEl: wrap,
      actions: [
        { label: t('common.cancel'), className: 'btn btn-secondary', onClick: (m) => m.close() },
        {
          id: 'compose-send-btn',
          label: t('inbox.sendBtn'),
          className: 'btn btn-primary',
          onClick: async (m) => {
            const taEl = m.el.querySelector('#compose-msg-body');
            const errEl = m.el.querySelector('#compose-msg-err');
            const body = (taEl ? taEl.value : '').trim();
            if (!body) {
              if (errEl) errEl.textContent = t('inbox.emptyBody');
              return;
            }
            const sendBtn = m.el.querySelector('#compose-send-btn');
            if (sendBtn) sendBtn.disabled = true;
            try {
              const res = await ACC.messages.create(o.userId, o.projectId || null, body);
              m.close();
              showBriefToast(t('inbox.sent'));
              if (res && res.id) {
                location.hash = `#/inbox/${encodeURIComponent(res.id)}`;
              }
            } catch (err) {
              if (errEl) errEl.textContent = t('common.error', { msg: err && err.message ? err.message : String(err) });
              if (sendBtn) sendBtn.disabled = false;
            }
          }
        }
      ]
    });
  }

  function renderReadOnlyLinesEl(result, meta, editsMap) {
    const container = document.createElement('div');
    const lines = Array.isArray(result && result.lines) ? result.lines : [];
    const dir = (result && result.direction) || (meta && meta.direction) || 'en->zh';
    const starts = resultStanzaStarts(result || {}, meta && meta.stanzaStarts);
    const sortedStarts = Array.from(starts).sort((a, b) => a - b);
    const outFirst = isEnglish() ? (dir === 'zh->en') : (dir === 'en->zh');
    const col1Label = outFirst ? t('trans.colDraft') : t('trans.colSource');
    const col2Label = outFirst ? t('trans.colSource') : t('trans.colDraft');

    const table = document.createElement('div');
    table.className = 'trans-table';
    const head = document.createElement('div');
    head.className = 'trans-head';
    head.innerHTML = `<div>${esc(col1Label)}</div><div>${esc(col2Label)}</div><div>${esc(t('trans.colTarget'))}</div><div>${esc(t('trans.colActual'))}</div>`;
    table.appendChild(head);

    lines.forEach((line, idx) => {
      const lineIdx = Number.isFinite(Number(line.i)) ? Number(line.i) : idx;
      if (starts.has(lineIdx) && idx !== 0) {
        const sPos = sortedStarts.indexOf(lineIdx);
        const stanzaNum = sPos >= 0 ? sPos + 2 : 2;
        const br = document.createElement('div');
        br.className = 'stanza-break';
        br.innerHTML = `<span>${esc(formatStanzaLabel(stanzaNum))}</span>`;
        table.appendChild(br);
      }
      const aiText = String(line.out || '');
      const editObj = editsMap && editsMap[String(lineIdx)];
      const effText = editObj && typeof editObj.text === 'string' ? editObj.text : aiText;
      const isEdited = effText !== aiText;
      const editSpans = isEdited ? (Array.isArray(editObj && editObj.spans) ? editObj.spans : computeEditSpans(aiText, effText, dir)) : [];
      const target = Number(line.target) || 0;
      const got = isEdited ? outputCountForLine(effText, dir) : (Number(line.got) || outputCountForLine(effText, dir));
      const ok = isEdited ? (target > 0 ? got === target : true) : (line.ok !== false && target === got);

      const row = document.createElement('div');
      row.className = 'trans-row' + (ok ? '' : ' mismatch');

      const srcCell = document.createElement('div');
      srcCell.className = 'trans-src';
      srcCell.textContent = String(line.src || '');

      const outCell = document.createElement('div');
      outCell.className = 'trans-out';
      const disp = document.createElement('div');
      disp.className = 'out-display';
      renderOutDisplayContent(disp, effText, lineIdx, [], [], { userEditSpans: editSpans, noBasis: true });
      outCell.appendChild(disp);

      if (outFirst) {
        row.appendChild(outCell);
        row.appendChild(srcCell);
      } else {
        row.appendChild(srcCell);
        row.appendChild(outCell);
      }

      const tgtCell = document.createElement('div');
      tgtCell.className = 'trans-target';
      tgtCell.dataset.label = t('trans.colTarget');
      tgtCell.textContent = target ? String(target) : '—';
      row.appendChild(tgtCell);

      const gotCell = document.createElement('div');
      gotCell.className = 'trans-got';
      gotCell.dataset.label = t('trans.colActual');
      gotCell.innerHTML = `<span class="got-num">${got || '—'}</span>${ok ? `<span class="ok-mark" title="${esc(t('trans.okTitle'))}">○</span>` : `<span class="mismatch-badge">${esc(t('trans.mismatchBadge'))}</span>`}`;
      row.appendChild(gotCell);

      table.appendChild(row);
    });

    container.appendChild(table);
    return container;
  }

  async function shareOrCopyText(title, text) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const ok = await copyToClipboard((title ? title + '\n\n' : '') + text);
    showBriefToast(ok ? t('common.copied') : t('common.copyFailed'));
  }

  async function downloadProjectScreenshot(title, data) {
    const rounds = Array.isArray(data && data.rounds) ? data.rounds : [];
    const latest = rounds.length ? rounds[rounds.length - 1] : null;
    if (!latest || !latest.result) {
      showBriefToast(t('trans.shotNoResult'));
      return;
    }
    try {
      const blob = await renderTranslationCanvasBlob({
        result: latest.result,
        meta: latest.meta || { direction: data.direction },
        edits: latest.edits || {},
        title,
        includeSource: true
      });
      const filename = formatShotFilename();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      showBriefToast(t('trans.shotFailed', { msg: err && err.message ? err.message : String(err) }));
    }
  }

  /* ---------- Feature 3, 10, 11: My Hymns (#/mine) ---------- */


  function providerLabel(provider) {
    if (provider === 'line') return t('mine.providerLine');
    if (provider === 'google') return t('mine.providerGoogle');
    return String(provider || '');
  }

  function formatProviderList(list) {
    return (list || []).map(providerLabel).join(t('mine.listJoin'));
  }

  function renderLinkedProvidersHtml(user) {
    const providers = ACC && typeof ACC.linkedProviders === 'function' ? ACC.linkedProviders(user) : [];
    const listText = providers.length
      ? t('mine.linkedProviders', { list: formatProviderList(providers) })
      : t('mine.linkedNone');
    const buttons = [];
    if (providers.indexOf('google') === -1) {
      buttons.push(`<button type="button" class="login-provider-btn provider-google" data-link-provider="google">${esc(t('mine.linkGoogle'))}</button>`);
    }
    if (providers.indexOf('line') === -1) {
      buttons.push(`<button type="button" class="login-provider-btn provider-line" data-link-provider="line">${esc(t('mine.linkLine'))}</button>`);
    }
    return `
          <div class="profile-link-section">
            <p class="profile-linked" id="profile-linked-providers">${esc(listText)}</p>
            ${buttons.length ? `<p class="profile-link-hint">${esc(t('mine.linkReassurance'))}</p><div class="profile-link-actions">${buttons.join('')}</div>` : ''}
          </div>
    `;
  }

  function bindProfileLinkButtons(root) {
    if (!root || !ACC) return;
    const buttons = root.querySelectorAll('[data-link-provider]');
    for (const btn of buttons) {
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await ACC.startLink(btn.getAttribute('data-link-provider'), '#/mine');
        } catch (err) {
          btn.disabled = false;
          showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
        }
      });
    }
  }

  async function renderLinkDone(queryParams) {
    const ret = ACC ? ACC.safeReturn(queryParams.get('return')) : '#/mine';
    try { history.replaceState(null, '', ret); } catch (_) {}
    setTitle(t('mine.profileHeading'));
    if (!ACC || !ACC.isLoggedIn()) {
      showError(t('mine.linkNeedLogin'));
      return;
    }
    appEl.innerHTML = `<div class="loading">${esc(t('common.loading'))}</div>`;
    try { await ACC.refreshMe(); } catch (_) {}
    renderAccountChip();
    showBriefToast(t('mine.linkDone'));
    location.hash = ret;
    route();
  }

  function countLine(key, value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return '';
    return `<li>${esc(t(key, { n: fmtNum(n) }))}</li>`;
  }

  async function renderLinkConfirm(queryParams) {
    setTitle(t('mine.linkConfirmTitle'));
    setActiveNav('mine');
    const ticket = (queryParams.get('ticket') || '').trim();
    if (!ACC || !ACC.isLoggedIn()) {
      showError(t('mine.linkNeedLogin'));
      return;
    }
    if (!ticket) {
      showError(t('mine.linkMissingTicket'));
      return;
    }
    appEl.innerHTML = `<div class="loading">${esc(t('common.loading'))}</div>`;
    let preview;
    try {
      preview = await ACC.getPendingLink(ticket);
    } catch (err) {
      showError(err && err.message ? err.message : t('mine.linkMissingTicket'));
      return;
    }
    const counts = (preview && preview.counts) || {};
    const providerName = providerLabel(preview && preview.provider);
    const rawName = preview && preview.profile && preview.profile.name ? String(preview.profile.name).trim() : '';
    const name = rawName || t('mine.linkConfirmAnonymous');
    const selfDm = Number(counts.self_dm_messages) || 0;
    const countItems = [
      countLine('mine.linkCountProjects', counts.projects),
      countLine('mine.linkCountVersions', counts.versions),
      countLine('mine.linkCountForum', counts.forum_items),
      countLine('mine.linkCountMessages', counts.messages),
      countLine('mine.linkCountThreads', counts.threads),
      countLine('mine.linkCountBlocks', counts.blocks),
      countLine('mine.linkCountReports', counts.reports)
    ].filter(Boolean).join('');
    const banned = Boolean(preview && preview.banned);
    const warnHtml = banned
      ? `<p class="link-banned-warn" role="alert">${esc((preview && preview.warning) || t('mine.linkBannedWarn'))}</p>`
      : '';
    const selfDmHtml = selfDm > 0
      ? `<p class="profile-link-hint">${esc(t('mine.linkSelfDmNote', { n: fmtNum(selfDm) }))}</p>`
      : '';

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('mine.profileHeading'))}</p>
        <h1>${esc(t('mine.linkConfirmTitle'))}</h1>
        <p class="hero-intro">${esc(t('mine.linkConfirmIntro', { provider: providerName, name }))}</p>
      </section>
      <section class="card link-confirm-card">
        ${warnHtml}
        <ul class="link-confirm-counts">${countItems}</ul>
        ${selfDmHtml}
        <div class="link-confirm-actions">
          <button type="button" class="btn btn-primary" id="link-confirm-btn">${esc(t('mine.linkConfirmBtn'))}</button>
          <button type="button" class="btn btn-secondary" id="link-cancel-btn">${esc(t('mine.linkCancelBtn'))}</button>
        </div>
      </section>
    `;

    const confirmBtn = document.getElementById('link-confirm-btn');
    const cancelBtn = document.getElementById('link-cancel-btn');
    confirmBtn.addEventListener('click', async () => {
      confirmBtn.disabled = true;
      if (cancelBtn) cancelBtn.disabled = true;
      try {
        await ACC.confirmLink(ticket);
        try { await ACC.refreshMe(); } catch (_) {}
        renderAccountChip();
        showBriefToast(t('mine.linkDone'));
        location.hash = '#/mine';
      } catch (err) {
        confirmBtn.disabled = false;
        if (cancelBtn) cancelBtn.disabled = false;
        showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
      }
    });
    cancelBtn.addEventListener('click', async () => {
      cancelBtn.disabled = true;
      if (confirmBtn) confirmBtn.disabled = true;
      try {
        await ACC.cancelPendingLink(ticket);
      } catch (_) {}
      showBriefToast(t('mine.linkCancelled'));
      location.hash = '#/mine';
    });
  }

  function reviewStatusOf(item) {
    if (!item) return 'none';
    return String(item.review_status || 'none');
  }

  function reviewBadgeHtml(item) {
    const st = reviewStatusOf(item);
    if (st === 'pending') {
      return `<span class="badge badge-review-pending">${esc(t('mine.reviewPending'))}</span>`;
    }
    if (st === 'approved' && item && item.is_public) {
      return `<span class="badge badge-review-approved">${esc(t('mine.reviewApproved'))}</span>`;
    }
    if (st === 'rejected') {
      return `<span class="badge badge-review-rejected">${esc(t('mine.reviewRejected'))}</span>`;
    }
    return '';
  }

  function reviewNoteHtml(item) {
    if (reviewStatusOf(item) !== 'rejected') return '';
    const note = item && item.review_note ? String(item.review_note).trim() : '';
    if (!note) return '';
    return `<span class="review-note">${esc(note)}</span>`;
  }

  function applyProjectReview(item, updated) {
    if (!item || !updated) return item;
    if (updated.is_public != null) item.is_public = Boolean(updated.is_public);
    else if (updated.visibility) item.is_public = updated.visibility === 'public';
    if (updated.review_status != null) item.review_status = updated.review_status;
    if (updated.review_note != null) item.review_note = updated.review_note;
    return item;
  }

  function toastForPublicChange(item, nextPublic) {
    if (!nextPublic) return t('mine.publicOff');
    if (reviewStatusOf(item) === 'pending') return t('mine.publicPendingToast');
    if (reviewStatusOf(item) === 'approved') return t('mine.publicOn');
    return t('mine.publicPendingToast');
  }

  function renderLoginError(queryParams) {
    setTitle(t('auth.loginErrorTitle'));
    setActiveNav('');
    const reason = (queryParams.get('reason') || '').trim();
    const reasonKeys = {
      link: 'auth.loginErrorLink',
      rate: 'auth.loginErrorRate',
      state: 'auth.loginErrorState',
      token: 'auth.loginErrorToken',
      verify: 'auth.loginErrorVerify',
      user: 'auth.loginErrorUser',
      denied: 'auth.loginErrorDenied',
      provider: 'auth.loginErrorProvider',
      config: 'auth.loginErrorConfig'
    };
    const reasonKey = reasonKeys[reason];
    const message = reasonKey ? t(reasonKey) : t('auth.loginErrorGeneric');
    appEl.innerHTML = `
      <section class="home-hero">
        <h1>${esc(t('auth.loginErrorTitle'))}</h1>
        <p class="hero-intro">${esc(message)}</p>
        <p><a class="btn btn-primary" href="#/mine">${esc(t('auth.loginErrorBack'))}</a></p>
      </section>
    `;
  }

  // 「我的詩歌」的作品卡片：翻譯與創作共用同一套功能（改名、版本、資料、定稿、投稿、分享、複製、截圖、公開、刪除）
  function buildMineCard(entry, loggedIn) {
    const HC = window.HymnCompose;
    const isCompose = entry.kind === 'compose';
    const item = entry.item;
    const cmp = entry.compose || null;
    const isCloud = loggedIn && Boolean(item.id);
    const id = isCloud ? item.id : item.client_id;
    const localData = (isCloud || isCompose) ? null : ACC.latestLocalData(item);
    const fallbackTitle = isCompose
      ? (item.title || (cmp && cmp.title) || t('mine.untitled'))
      : deriveProjectTitle(localData && localData.sourceText, item.title, item);
    const isFinal = item.status === 'final';
    const verNum = Number(item.version) || (item.versions ? item.versions.length : 1);
    const errMsg = (err) => t('common.error', { msg: err && err.message ? err.message : String(err) });

    const card = document.createElement('article');
    card.className = 'project-card' + (isCompose ? ' project-card-compose' : '');

    const head = document.createElement('div');
    head.className = 'project-card-head';

    const titleRow = document.createElement('div');
    titleRow.className = 'project-title-row';
    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.className = 'project-title-input';
    titleInput.value = item.title || fallbackTitle;
    titleInput.placeholder = t('mine.renamePlaceholder');
    titleInput.setAttribute('aria-label', t('mine.renamePlaceholder'));
    let savedTitle = titleInput.value;
    async function commitRename() {
      const next = titleInput.value.trim();
      if (!next || next === savedTitle) {
        titleInput.value = savedTitle;
        return;
      }
      try {
        if (isCloud) await ACC.patchCloudMeta(id, { title: next });
        else if (!isCompose) ACC.updateLocalMeta(id, { title: next });
        if (isCompose && HC) HC.updateLocalMeta(cmp, { title: next });
        savedTitle = next;
        item.title = next;
        showBriefToast(t('mine.renameSaved'));
      } catch (err) {
        titleInput.value = savedTitle;
        showBriefToast(errMsg(err));
      }
    }
    titleInput.addEventListener('blur', commitRename);
    titleInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); titleInput.blur(); }
    });
    titleRow.appendChild(titleInput);

    const badges = document.createElement('div');
    badges.className = 'project-badges';
    let kindBadges;
    if (isCompose) {
      const cat = HC && cmp && cmp.category ? HC.categoryName(cmp.category) : '';
      const langLabel = cmp && cmp.lang === 'en' ? t('mine.composeLangEn') : t('mine.composeLangZh');
      kindBadges = `
      <span class="kind-badge kind-compose">${esc(t('mine.kindCompose'))}</span>
      <span class="badge">${esc(langLabel)}</span>
      ${cat ? `<span class="badge">${esc(cat)}</span>` : ''}
      ${cmp && cmp.rounds ? `<span class="badge">${esc(t('mine.roundsBadge', { n: cmp.rounds }))}</span>` : ''}`;
    } else {
      kindBadges = `
      <span class="kind-badge kind-translate">${esc(t('mine.kindTranslate'))}</span>
      ${directionBadge(item.direction || '')}`;
    }
    badges.innerHTML = `${kindBadges}
      <span class="badge">${esc(t('mine.versionBadge', { n: verNum }))}</span>
      <span class="status-badge ${isFinal ? 'status-final' : 'status-draft'}">${esc(isFinal ? t('mine.statusFinal') : t('mine.statusDraft'))}</span>
      ${reviewBadgeHtml(item)}
    `;

    head.appendChild(titleRow);
    head.appendChild(badges);
    card.appendChild(head);

    const sub = document.createElement('div');
    sub.className = 'project-submeta';
    const subParts = [];
    if (item.hymn_no) subParts.push(`<span>${esc(t('mine.hymnNoLabel'))}：<strong>${esc(item.hymn_no)}</strong></span>`);
    if (item.title_zh) subParts.push(`<span>${esc(item.title_zh)}</span>`);
    if (item.title_en) subParts.push(`<span>${esc(item.title_en)}</span>`);
    if (isCompose && cmp && cmp.first) subParts.push(`<span class="project-first-line">${esc(cmp.first)}</span>`);
    subParts.push(`<span>${esc(t('mine.updatedAt', { time: formatLocalTime(item.updated_at) }))}</span>`);
    sub.innerHTML = subParts.join('');
    card.appendChild(sub);

    // Public toggle
    const pubWrap = document.createElement('div');
    pubWrap.className = 'public-toggle-wrap';
    const pubLbl = document.createElement('label');
    pubLbl.className = 'public-toggle-label' + (isCloud ? '' : ' disabled');
    const pubCb = document.createElement('input');
    pubCb.type = 'checkbox';
    pubCb.checked = Boolean(item.is_public);
    pubCb.disabled = !isCloud;
    pubLbl.appendChild(pubCb);
    pubLbl.appendChild(document.createTextNode(' ' + t('trans.publicToggle')));
    pubWrap.appendChild(pubLbl);
    if (!isCloud) {
      const hintSpan = document.createElement('span');
      hintSpan.className = 'muted small';
      hintSpan.textContent = `（${t('trans.publicLoginHint')}）`;
      pubWrap.appendChild(hintSpan);
    } else {
      pubCb.addEventListener('change', async () => {
        const nextPub = Boolean(pubCb.checked);
        try {
          const updated = await ACC.patchCloudMeta(id, { is_public: nextPub });
          item.is_public = nextPub;
          applyProjectReview(item, updated);
          showBriefToast(toastForPublicChange(item, nextPub));
          renderMine();
        } catch (err) {
          pubCb.checked = !nextPub;
          showBriefToast(errMsg(err));
        }
      });
    }
    const reviewNote = reviewNoteHtml(item);
    if (reviewNote) {
      const noteEl = document.createElement('div');
      noteEl.innerHTML = reviewNote;
      card.appendChild(noteEl);
    }
    card.appendChild(pubWrap);

    // Expandable metadata editor
    const metaEditor = document.createElement('div');
    metaEditor.className = 'project-meta-editor';
    metaEditor.hidden = true;
    metaEditor.innerHTML = `
      <label>${esc(t('mine.hymnNoLabel'))}<input type="text" data-meta="hymn_no" value="${esc(item.hymn_no || '')}" placeholder="${esc(t('mine.hymnNoPlaceholder'))}"></label>
      <label>${esc(t('mine.titleZhLabel'))}<input type="text" data-meta="title_zh" value="${esc(item.title_zh || '')}"></label>
      <label>${esc(t('mine.titleEnLabel'))}<input type="text" data-meta="title_en" value="${esc(item.title_en || '')}"></label>
      <div class="project-meta-actions">
        <button type="button" class="btn btn-primary btn-sm" data-save-meta="1">${esc(t('common.save'))}</button>
      </div>
    `;
    const saveMetaBtn = metaEditor.querySelector('[data-save-meta]');
    saveMetaBtn.addEventListener('click', async () => {
      const patch = {
        hymn_no: metaEditor.querySelector('[data-meta="hymn_no"]').value.trim(),
        title_zh: metaEditor.querySelector('[data-meta="title_zh"]').value.trim(),
        title_en: metaEditor.querySelector('[data-meta="title_en"]').value.trim()
      };
      saveMetaBtn.disabled = true;
      try {
        if (isCloud) await ACC.patchCloudMeta(id, patch);
        else if (isCompose) HC.updateLocalMeta(cmp, patch);
        else ACC.updateLocalMeta(id, patch);
        Object.assign(item, patch);
        showBriefToast(t('mine.metaSaved'));
        renderMine();
      } catch (err) {
        showBriefToast(errMsg(err));
        saveMetaBtn.disabled = false;
      }
    });
    card.appendChild(metaEditor);

    async function resolveFullData() {
      if (isCompose) return HC.snapshotFor(cmp);
      if (!isCloud) return ACC.latestLocalData(item);
      if (item.data) return item.data;
      const full = await ACC.getCloud(id);
      if (full && full.data) item.data = full.data;
      return full && full.data ? full.data : null;
    }
    const currentTitle = () => item.title || fallbackTitle;

    const actions = document.createElement('div');
    actions.className = 'project-actions';

    const mkBtn = (label, cls, handler) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-sm ' + cls;
      b.textContent = label;
      b.addEventListener('click', () => handler(b));
      return b;
    };
    // 包一層：按下時停用按鈕、出錯顯示訊息
    const guarded = (fn) => async (b) => {
      b.disabled = true;
      try { await fn(b); } catch (err) { showBriefToast(errMsg(err)); } finally { if (b.isConnected) b.disabled = false; }
    };

    actions.appendChild(mkBtn(t('mine.openBtn'), 'btn-primary', async (b) => {
      b.disabled = true;
      try {
        if (isCompose) {
          await HC.openEntry(cmp);
          return;
        }
        const fullProj = isCloud ? await ACC.getCloud(id) : item;
        const d = isCloud ? (fullProj && fullProj.data) : ACC.latestLocalData(item);
        loadProjectIntoHome(fullProj || item, d || {}, isCloud);
        location.hash = '#/';
      } catch (err) {
        showBriefToast(errMsg(err));
        b.disabled = false;
      }
    }));

    actions.appendChild(mkBtn(t('mine.versionsBtn'), 'btn-secondary', async () => {
      openVersionsModal(item, isCloud, cmp);
    }));

    actions.appendChild(mkBtn(t('mine.metaBtn'), 'btn-secondary', () => {
      metaEditor.hidden = !metaEditor.hidden;
    }));

    actions.appendChild(mkBtn(isFinal ? t('mine.unfinalizeBtn') : t('mine.finalizeBtn'), 'btn-secondary', async (b) => {
      b.disabled = true;
      const nextFinal = !isFinal;
      try {
        if (isCloud) await ACC.finalizeCloud(id, nextFinal);
        else if (isCompose) HC.updateLocalMeta(cmp, { status: nextFinal ? 'final' : 'draft' });
        else ACC.updateLocalMeta(id, { status: nextFinal ? 'final' : 'draft' });
        showBriefToast(nextFinal ? t('mine.finalized') : t('mine.unfinalized'));
        renderMine();
      } catch (err) {
        showBriefToast(errMsg(err));
        b.disabled = false;
      }
    }));

    if (isFinal) {
      actions.appendChild(mkBtn(t('submit.btn'), 'btn-submit-tgbr', guarded(async () => {
        const d = await resolveFullData();
        if (isCompose) await handleSubmitComposeToTGBR(item, cmp, d);
        else await handleSubmitToTGBR(item, d || {});
      })));
    }

    actions.appendChild(mkBtn(t('mine.shareBtn'), 'btn-secondary', guarded(async () => {
      const d = await resolveFullData();
      let txt;
      if (isCompose) {
        txt = HC.lyricsOf(d, false, '');
      } else {
        const rounds = Array.isArray(d && d.rounds) ? d.rounds : [];
        const latest = rounds.length ? rounds[rounds.length - 1] : null;
        txt = latest && latest.result
          ? buildDraftTextForResult(latest.result, latest.meta || {}, latest.edits || {})
          : String(d && d.sourceText || '');
      }
      await shareOrCopyText(currentTitle(), txt);
    })));

    actions.appendChild(mkBtn(t('mine.copyBtn'), 'btn-secondary', guarded(async () => {
      const d = await resolveFullData();
      let txt;
      if (isCompose) {
        txt = HC.lyricsOf(d, true, currentTitle());
      } else {
        const rounds = Array.isArray(d && d.rounds) ? d.rounds : [];
        const latest = rounds.length ? rounds[rounds.length - 1] : null;
        txt = latest && latest.result
          ? buildParallelTextForResult(latest.result, latest.meta || {}, latest.edits || {})
          : String(d && d.sourceText || '');
      }
      const ok = await copyToClipboard(txt);
      showBriefToast(ok ? t('common.copied') : t('common.copyFailed'));
    })));

    actions.appendChild(mkBtn(t('mine.shotBtn'), 'btn-secondary', guarded(async () => {
      const d = await resolveFullData();
      if (isCompose) await HC.screenshotOf(d, currentTitle());
      else await downloadProjectScreenshot(currentTitle(), d || {});
    })));

    actions.appendChild(mkBtn(t('mine.deleteBtn'), 'btn-danger', async (b) => {
      const titleName = currentTitle();
      const confirmMsg = isCompose ? t('mine.deleteComposeConfirm', { title: titleName }) : t('mine.confirmDelete', { title: titleName });
      if (!window.confirm(confirmMsg)) return;
      b.disabled = true;
      try {
        if (isCompose) await HC.deleteEntry(cmp);
        else if (isCloud) await ACC.deleteCloud(id);
        else ACC.deleteLocal(id);
        showBriefToast(t('mine.deleted', { title: titleName }));
        renderMine();
      } catch (err) {
        showBriefToast(errMsg(err));
        b.disabled = false;
      }
    }));

    card.appendChild(actions);
    return card;
  }

  // 創作稿投稿：標明是創作，附類別、語言與作者
  async function handleSubmitComposeToTGBR(project, cmp, snapshot) {
    const HC = window.HymnCompose;
    const p = project || {};
    const title = p.title || (cmp && cmp.title) || t('mine.untitled');
    const user = ACC ? ACC.getUser() : null;
    const author = user ? ACC.displayName(user) : '';
    const metaLines = [`${t('submit.metaKind')}：${t('submit.kindCompose')}`];
    if (p.hymn_no) metaLines.push(`${t('submit.metaHymnNo')}：${p.hymn_no}`);
    if (p.title_zh) metaLines.push(`${t('submit.metaTitleZh')}：${p.title_zh}`);
    if (p.title_en) metaLines.push(`${t('submit.metaTitleEn')}：${p.title_en}`);
    if (!p.title_zh && !p.title_en) metaLines.push(`${t('submit.metaTitle')}：${title}`);
    if (cmp && cmp.category && HC) metaLines.push(`${t('submit.metaCategory')}：${HC.categoryName(cmp.category)}`);
    metaLines.push(`${t('submit.metaLang')}：${cmp && cmp.lang === 'en' ? t('mine.composeLangEn') : t('mine.composeLangZh')}`);
    if (author) metaLines.push(`${t('submit.metaAuthor')}：${author}`);
    const lyrics = HC ? HC.lyricsOf(snapshot, true, title) : '';
    const fullBody = metaLines.join('\n') + '\n\n' + lyrics;
    const subject = `${t('submit.subjectPrefixCompose')}${title}`;
    const toAddr = SUBMIT_EMAIL ? encodeURIComponent(SUBMIT_EMAIL) : '';
    const ccParam = 'cc=' + encodeURIComponent('isaiah.overcomer@gmail.com');
    const subjParam = 'subject=' + encodeURIComponent(subject);
    const fullMailto = `mailto:${toAddr}?${ccParam}&${subjParam}&body=${encodeURIComponent(fullBody)}`;
    if (fullMailto.length > 1800) {
      await copyToClipboard(fullBody);
      const shortMailto = `mailto:${toAddr}?${ccParam}&${subjParam}&body=${encodeURIComponent(t('submit.shortBody'))}`;
      showBriefToast(SUBMIT_EMAIL ? t('submit.copiedToast') : t('submit.copiedAndBlankToast'));
      window.location.href = shortMailto;
    } else {
      if (!SUBMIT_EMAIL) showBriefToast(t('submit.emailBlankHint'));
      window.location.href = fullMailto;
    }
  }

  async function renderMine() {
    setTitle(t('mine.pageTitle'));
    setActiveNav('mine');
    const loggedIn = Boolean(ACC && ACC.isLoggedIn());
    const localCount = ACC ? ACC.listLocal().length : 0;

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('mine.kicker'))}</p>
        <h1>${esc(t('mine.heroTitle'))}</h1>
        <p class="hero-intro">${esc(loggedIn ? t('mine.heroIntroCloud') : t('mine.heroIntroLocal'))}</p>
      </section>
      ${renderLocalBannerHtml()}
      <div class="mine-toolbar">
        <a class="btn btn-primary" href="#/">${esc(t('nav.translate'))}</a>
        <a class="btn btn-primary" href="#/compose">${esc(t('nav.compose'))}</a>
        ${loggedIn && localCount > 0 ? `<button type="button" class="btn btn-secondary" id="mine-import-btn">${esc(t('import.btn'))} (${localCount})</button>` : ''}
      </div>
      <div id="mine-list"><div class="loading">${esc(t('common.loading'))}</div></div>
      <div id="mine-profile"></div>
    `;
    bindLocalBanner(appEl);

    const importBtn = document.getElementById('mine-import-btn');
    if (importBtn) {
      importBtn.addEventListener('click', () => {
        openImportModal(() => renderMine());
      });
    }

    const listBox = document.getElementById('mine-list');
    let items = [];
    try {
      items = loggedIn ? await ACC.listCloud() : (ACC ? ACC.listLocal() : []);
      items.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
    } catch (err) {
      listBox.innerHTML = `<div class="error-box">${esc(t('common.error', { msg: err && err.message ? err.message : String(err) }))}</div>`;
      items = [];
      window.alert(isEnglish() ? 'Cloud list unavailable. Showing local drafts.' : '無法取得雲端清單，顯示本機草稿。');
    }

    // 創作稿：雲端專案 client_id 以 cmp- 開頭；未登入時用本機的創作稿
    const HC = window.HymnCompose;
    let composeEntries = [];
    if (items !== null) {
      if (loggedIn && HC) {
        try {
          const synced = await HC.syncLocalToCloud();
          if (synced) {
            items = await ACC.listCloud();
            items.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
          }
        } catch (_) {}
      }
      const localCompose = HC ? HC.listLocalEntries() : [];
      if (loggedIn) {
        composeEntries = items.filter((x) => String(x.client_id || '').startsWith('cmp-')).map((x) => {
          const lid = String(x.client_id).slice(4);
          const local = localCompose.find((l) => l.id === lid || l.cloud_id === x.id) || {};
          const compose = { kind: 'compose', id: lid, cloud_id: x.id, title: x.title || local.title, category: local.category, lang: x.lang || local.lang || (x.direction === 'en->zh' ? 'en' : 'zh'), rounds: local.rounds, first: local.first };
          return { item: x, compose };
        });
        items = items.filter((x) => !String(x.client_id || '').startsWith('cmp-'));
        for (const local of localCompose) {
          if (composeEntries.some(x => x.compose.id === local.id || (local.cloud_id && x.compose.cloud_id === local.cloud_id))) continue;
          composeEntries.push({ item: { client_id: 'cmp-' + local.id, title: local.title, status: local.status, version: local.version, updated_at: local.updated_at }, compose: Object.assign({ kind: 'compose' }, local) });
        }
      } else {
        composeEntries = localCompose.map((l) => ({
          item: {
            client_id: 'cmp-' + l.id,
            title: l.title,
            status: l.status,
            version: l.version,
            hymn_no: l.hymn_no,
            title_zh: l.title_zh,
            title_en: l.title_en,
            updated_at: l.updated_at,
            is_public: false
          },
          compose: Object.assign({ kind: 'compose' }, l)
        }));
      }
    }
    const timeOf = (v) => (typeof v === 'number' ? v : (Date.parse(v) || Number(v) || 0));

    if (items !== null) {
      const entries = items.map((it) => ({ kind: 'translate', item: it, at: timeOf(it.updated_at) }))
        .concat(composeEntries.map((c) => ({ kind: 'compose', item: c.item, compose: c.compose, at: timeOf(c.item.updated_at) })))
        .sort((a, b) => b.at - a.at);
      if (!entries.length) {
        listBox.innerHTML = `
          <div class="empty-state">
            <p>${esc(t('mine.empty'))}</p>
            <p><a class="btn btn-primary" href="#/">${esc(t('mine.startTranslating'))}</a></p>
          </div>
        `;
      } else {
        const listEl = document.createElement('div');
        listEl.className = 'project-list';

        for (const entry of entries) {
          listEl.appendChild(buildMineCard(entry, loggedIn));
        }

        listBox.textContent = '';
        listBox.appendChild(listEl);
      }
    }

    // Feature 10: Profile & account section when logged in
    if (loggedIn) {
      const profileBox = document.getElementById('mine-profile');
      const user = ACC.getUser() || {};
      const curNick = ACC.displayName(user);
      profileBox.innerHTML = `
        <section class="card profile-card">
          <h2 style="margin:0;font-size:1.1rem">${esc(t('mine.profileHeading'))}</h2>
          <div>
            <label for="profile-nickname" style="display:block;font-size:0.86rem;margin-bottom:0.35rem">${esc(t('mine.nicknameLabel'))}</label>
            <div class="profile-nick-row">
              <input id="profile-nickname" type="text" maxlength="30" value="${esc(curNick)}" placeholder="${esc(t('mine.nicknamePlaceholder'))}">
              <button type="button" class="btn btn-primary btn-sm" id="profile-nick-save">${esc(t('mine.nicknameSave'))}</button>
            </div>
          </div>
          ${renderLinkedProvidersHtml(user)}
          <div class="profile-danger-row">
            <button type="button" class="btn btn-secondary btn-sm" id="profile-export-btn">${esc(t('mine.exportBtn'))}</button>
            <button type="button" class="btn btn-danger btn-sm" id="profile-delete-btn">${esc(t('mine.deleteAccountBtn'))}</button>
          </div>
        </section>
      `;
      bindProfileLinkButtons(profileBox);

      const nickInput = document.getElementById('profile-nickname');
      const nickSaveBtn = document.getElementById('profile-nick-save');
      nickSaveBtn.addEventListener('click', async () => {
        const val = nickInput.value.trim();
        if (val.length < 1 || val.length > 30) {
          showBriefToast(t('mine.nicknameInvalid'));
          nickInput.focus();
          return;
        }
        nickSaveBtn.disabled = true;
        try {
          await ACC.updateNickname(val);
          renderAccountChip();
          showBriefToast(t('mine.nicknameSaved'));
        } catch (err) {
          showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
        } finally {
          nickSaveBtn.disabled = false;
        }
      });

      const exportBtn = document.getElementById('profile-export-btn');
      exportBtn.addEventListener('click', async () => {
        exportBtn.disabled = true;
        try {
          const data = await ACC.exportMyData();
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const d = new Date();
          const pad = n => String(n).padStart(2, '0');
          a.href = url;
          a.download = `hymn-my-data-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showBriefToast(t('mine.exported'));
        } catch (err) {
          showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
        } finally {
          exportBtn.disabled = false;
        }
      });

      const delBtn = document.getElementById('profile-delete-btn');
      delBtn.addEventListener('click', () => {
        const expected = ACC.displayName() || '';
        const wrap = document.createElement('div');
        wrap.innerHTML = `
          <p style="margin:0 0 0.5rem">${esc(t('mine.deleteAccountWarn', { name: expected }))}</p>
          <input type="text" id="del-acc-confirm" autocomplete="off" placeholder="${esc(expected)}">
          <div class="error-text small" id="del-acc-err" style="margin-top:0.35rem"></div>
        `;
        openModal({
          title: t('mine.deleteAccountTitle'),
          bodyEl: wrap,
          actions: [
            { label: t('common.cancel'), className: 'btn btn-secondary', onClick: (m) => m.close() },
            {
              label: t('mine.deleteAccountBtn'),
              className: 'btn btn-danger',
              onClick: async (m) => {
                const inp = m.el.querySelector('#del-acc-confirm');
                const errEl = m.el.querySelector('#del-acc-err');
                if ((inp ? inp.value.trim() : '') !== expected) {
                  if (errEl) errEl.textContent = t('mine.deleteAccountMismatch');
                  return;
                }
                try {
                  await ACC.deleteAccount();
                  m.close();
                  renderAccountChip();
                  updateUnreadBadges(0);
                  showBriefToast(t('mine.deleteAccountDone'));
                  location.hash = '#/';
                } catch (err) {
                  if (errEl) errEl.textContent = t('common.error', { msg: err && err.message ? err.message : String(err) });
                }
              }
            }
          ]
        });
      });
    }
  }

  async function openVersionsModal(project, isCloud, compose) {
    const HC = window.HymnCompose;
    const isCompose = Boolean(compose && HC);
    const id = isCloud ? project.id : project.client_id;
    const title = project.title || t('mine.untitled');
    const bodyEl = document.createElement('div');
    bodyEl.innerHTML = `<div class="loading">${esc(t('common.loading'))}</div>`;
    const modal = openModal({
      title: t('mine.versionsTitle', { title }),
      bodyEl,
      wide: true
    });

    let versions = [];
    try {
      versions = isCloud
        ? await ACC.versionsCloud(id)
        : (isCompose ? HC.localVersions(compose) : (project.versions || [])).slice().reverse();
    } catch (err) {
      bodyEl.innerHTML = `<div class="error-box">${esc(t('common.error', { msg: err && err.message ? err.message : String(err) }))}</div>`;
      return;
    }

    if (!versions.length) {
      bodyEl.innerHTML = `<p class="muted">${esc(t('mine.versionsEmpty'))}</p>`;
      return;
    }

    const listEl = document.createElement('div');
    listEl.className = 'version-list';
    const previewBox = document.createElement('div');

    for (const v of versions) {
      const vNum = Number(v.version) || 1;
      const row = document.createElement('div');
      row.className = 'version-row';
      const info = document.createElement('div');
      info.className = 'version-info';
      info.innerHTML = `<strong>${esc(t('mine.versionBadge', { n: vNum }))}</strong><span class="muted small">${esc(formatLocalTime(v.created_at))}${v.note ? ' · ' + esc(v.note) : ''}</span>`;

      const acts = document.createElement('div');
      acts.className = 'version-actions';

      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'btn btn-secondary btn-sm';
      viewBtn.textContent = t('mine.viewVersionBtn');
      viewBtn.addEventListener('click', async () => {
        previewBox.innerHTML = `<div class="loading">${esc(t('common.loading'))}</div>`;
        try {
          const fullV = isCloud ? await ACC.versionCloud(id, vNum) : v;
          const d = fullV && fullV.data ? fullV.data : (fullV && fullV.snapshot ? fullV.snapshot : null);
          const rounds = d && Array.isArray(d.rounds) ? d.rounds : [];
          const latest = rounds.length ? rounds[rounds.length - 1] : null;
          previewBox.textContent = '';
          const h3 = document.createElement('h3');
          h3.style.margin = '0.8rem 0 0.5rem';
          h3.style.fontSize = '0.96rem';
          h3.textContent = t('mine.versionPreviewTitle', { v: vNum });
          previewBox.appendChild(h3);
          if (isCompose) {
            previewBox.appendChild(HC.readOnlyEl(d));
          } else if (latest && latest.result) {
            previewBox.appendChild(renderReadOnlyLinesEl(latest.result, latest.meta || {}, latest.edits || {}));
          } else {
            const pre = document.createElement('pre');
            pre.textContent = String(d && d.sourceText || '');
            previewBox.appendChild(pre);
          }
        } catch (err) {
          previewBox.innerHTML = `<div class="error-box">${esc(t('common.error', { msg: err && err.message ? err.message : String(err) }))}</div>`;
        }
      });

      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'btn btn-primary btn-sm';
      restoreBtn.textContent = t('mine.restoreVersionBtn');
      restoreBtn.addEventListener('click', async () => {
        if (!window.confirm(t('mine.confirmRestore', { v: vNum }))) return;
        restoreBtn.disabled = true;
        try {
          if (isCloud) {
            await ACC.restoreCloud(id, vNum);
            if (isCompose) await HC.afterCloudRestore(compose);
          } else if (isCompose) {
            HC.restoreLocalVersion(compose, vNum);
          } else {
            ACC.restoreLocal(id, vNum, t('mine.restoreVersionBtn') + ' v' + vNum);
          }
          modal.close();
          showBriefToast(t('mine.restoredVersion', { v: vNum }));
          renderMine();
        } catch (err) {
          showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
          restoreBtn.disabled = false;
        }
      });

      acts.appendChild(viewBtn);
      acts.appendChild(restoreBtn);
      row.appendChild(info);
      row.appendChild(acts);
      listEl.appendChild(row);
    }

    bodyEl.textContent = '';
    bodyEl.appendChild(listEl);
    bodyEl.appendChild(previewBox);
  }

  /* ---------- Feature 7: Public Hymns (#/public & #/public/:id) ---------- */

  const publicFilterState = { q: '', kind: '', direction: '', status: '', sort: 'updated', page: 1 };

  // 公開區「種類／方向」欄：翻譯顯示方向，創作顯示創作語言
  function publicKindBadge(it) {
    if (it && it.kind === 'compose') {
      return `<span class="kind-badge kind-compose">${esc(t('mine.kindCompose'))}</span> <span class="badge">${esc(it.lang === 'en' ? t('mine.composeLangEn') : t('mine.composeLangZh'))}</span>`;
    }
    return directionBadge((it && it.direction) || '');
  }

  async function renderPublicList() {
    setTitle(t('public.pageTitle'));
    setActiveNav('public');
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('public.kicker'))}</p>
        <h1>${esc(t('public.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('public.heroIntro'))}</p>
      </section>
      <section class="card">
        <div class="community-filters">
          <div class="filter-field">
            <label for="pub-q">${esc(t('public.searchLabel'))}</label>
            <input id="pub-q" type="text" value="${esc(publicFilterState.q)}" placeholder="${esc(t('public.searchPlaceholder'))}">
          </div>
          <div class="filter-field">
            <label for="pub-kind">${esc(t('public.kindLabel'))}</label>
            <select id="pub-kind">
              <option value="">${esc(t('common.all'))}</option>
              <option value="translate"${publicFilterState.kind === 'translate' ? ' selected' : ''}>${esc(t('mine.kindTranslate'))}</option>
              <option value="compose"${publicFilterState.kind === 'compose' ? ' selected' : ''}>${esc(t('mine.kindCompose'))}</option>
            </select>
          </div>
          <div class="filter-field">
            <label for="pub-dir">${esc(t('public.dirLabel'))}</label>
            <select id="pub-dir">
              <option value="">${esc(t('common.all'))}</option>
              <option value="en->zh"${publicFilterState.direction === 'en->zh' ? ' selected' : ''}>${esc(t('dir.enZh'))}</option>
              <option value="zh->en"${publicFilterState.direction === 'zh->en' ? ' selected' : ''}>${esc(t('dir.zhEn'))}</option>
            </select>
          </div>
          <div class="filter-field">
            <label for="pub-status">${esc(t('public.statusLabel'))}</label>
            <select id="pub-status">
              <option value="">${esc(t('common.all'))}</option>
              <option value="draft"${publicFilterState.status === 'draft' ? ' selected' : ''}>${esc(t('mine.statusDraft'))}</option>
              <option value="final"${publicFilterState.status === 'final' ? ' selected' : ''}>${esc(t('mine.statusFinal'))}</option>
            </select>
          </div>
          <div class="filter-field">
            <label for="pub-sort">${esc(t('public.sortLabel'))}</label>
            <select id="pub-sort">
              <option value="updated"${publicFilterState.sort === 'updated' ? ' selected' : ''}>${esc(t('public.sortUpdated'))}</option>
              <option value="title"${publicFilterState.sort === 'title' ? ' selected' : ''}>${esc(t('public.sortTitle'))}</option>
              <option value="hymn_no"${publicFilterState.sort === 'hymn_no' ? ' selected' : ''}>${esc(t('public.sortHymnNo'))}</option>
              <option value="version"${publicFilterState.sort === 'version' ? ' selected' : ''}>${esc(t('public.sortVersion'))}</option>
            </select>
          </div>
        </div>
        <div id="pub-results"><div class="loading">${esc(t('common.loading'))}</div></div>
      </section>
    `;

    const qEl = document.getElementById('pub-q');
    const kindEl = document.getElementById('pub-kind');
    const dirEl = document.getElementById('pub-dir');
    const stEl = document.getElementById('pub-status');
    const sortEl = document.getElementById('pub-sort');
    const resultsBox = document.getElementById('pub-results');

    let reqSeq = 0;
    let debounceTimer = null;

    async function fetchAndRender() {
      const seq = ++reqSeq;
      resultsBox.innerHTML = `<div class="loading">${esc(t('common.loading'))}</div>`;
      try {
        const res = await ACC.publicApi.list(publicFilterState);
        if (seq !== reqSeq || !resultsBox.isConnected) return;
        const items = Array.isArray(res && res.items) ? res.items : [];
        if (!items.length) {
          resultsBox.innerHTML = `<div class="empty-state">${esc(t('public.empty'))}</div>`;
          return;
        }
        const me = ACC ? ACC.getUser() : null;
        const meId = me && me.id != null ? String(me.id) : '';

        let html = '<div class="public-table-wrap"><table class="public-table"><thead><tr>';
        html += `<th>${esc(t('public.colHymnNo'))}</th>`;
        html += `<th>${esc(t('public.colTitle'))}</th>`;
        html += `<th>${esc(t('public.colDir'))}</th>`;
        html += `<th>${esc(t('public.colTranslator'))}</th>`;
        html += `<th>${esc(t('public.colStatus'))}</th>`;
        html += `<th>${esc(t('public.colVersion'))}</th>`;
        html += `<th>${esc(t('public.colUpdated'))}</th>`;
        html += `<th>${esc(t('public.colStanzas'))}</th>`;
        html += `<th>${esc(t('public.colDiscussions'))}</th>`;
        html += '</tr></thead><tbody>';

        for (const it of items) {
          const [tPrimary, tSecondary] = parallelPair(it.title_zh || it.title || '', it.title_en || '');
          const mainTitle = tPrimary || tSecondary || it.title || t('mine.untitled');
          const subTitle = tPrimary && tSecondary && tPrimary !== tSecondary ? tSecondary : '';
          const tr = it.translator || {};
          const trName = tr.nickname || t('common.anonymous');
          const trId = tr.id != null ? String(tr.id) : '';
          const canMsg = Boolean(trId && trId !== meId);
          const isFinal = it.status === 'final';

          html += '<tr>';
          html += `<td data-label="${esc(t('public.colHymnNo'))}">${esc(it.hymn_no || '—')}</td>`;
          html += `<td class="public-cell-title" data-label="${esc(t('public.colTitle'))}"><a class="public-title-link" href="#/public/${esc(encodeURIComponent(it.id))}">${esc(mainTitle)}</a>${subTitle ? `<span class="public-sub-title">${esc(subTitle)}</span>` : ''}</td>`;
          html += `<td data-label="${esc(t('public.colDir'))}">${publicKindBadge(it)}</td>`;
          html += `<td data-label="${esc(t('public.colTranslator'))}"><span class="translator-cell"><span>${esc(trName)}</span>${canMsg ? `<button type="button" class="envelope-btn" data-msg-uid="${esc(trId)}" data-msg-name="${esc(trName)}" data-msg-pid="${esc(it.id)}" data-msg-ptitle="${esc(mainTitle)}" title="${esc(t('public.messageBtn'))}" aria-label="${esc(t('public.messageBtn'))}">${envelopeSvg()}</button>` : ''}</span></td>`;
          html += `<td data-label="${esc(t('public.colStatus'))}"><span class="status-badge ${isFinal ? 'status-final' : 'status-draft'}">${esc(isFinal ? t('mine.statusFinal') : t('mine.statusDraft'))}</span></td>`;
          html += `<td data-label="${esc(t('public.colVersion'))}">${esc(t('mine.versionBadge', { n: Number(it.version) || 1 }))}</td>`;
          html += `<td data-label="${esc(t('public.colUpdated'))}">${esc(formatLocalTime(it.updated_at))}</td>`;
          html += `<td data-label="${esc(t('public.colStanzas'))}">${esc(fmtNum(it.stanza_count || 0))}</td>`;
          html += `<td data-label="${esc(t('public.colDiscussions'))}"><a href="#/forum?project_id=${esc(encodeURIComponent(it.id))}">${esc(fmtNum(it.discussion_count || 0))}</a></td>`;
          html += '</tr>';
        }
        html += '</tbody></table></div>';

        const page = Number(res.page) || publicFilterState.page;
        if (page > 1 || res.has_more) {
          html += '<div class="pagination-bar">';
          html += `<button type="button" class="btn btn-secondary btn-sm" id="pub-prev"${page <= 1 ? ' disabled' : ''}>${esc(t('common.prevPage'))}</button>`;
          html += `<span class="muted small">${page}</span>`;
          html += `<button type="button" class="btn btn-secondary btn-sm" id="pub-next"${!res.has_more ? ' disabled' : ''}>${esc(t('common.nextPage'))}</button>`;
          html += '</div>';
        }

        resultsBox.innerHTML = html;

        resultsBox.querySelectorAll('.envelope-btn[data-msg-uid]').forEach(btn => {
          btn.addEventListener('click', () => {
            openComposeMessageModal({
              userId: btn.dataset.msgUid,
              nickname: btn.dataset.msgName,
              projectId: btn.dataset.msgPid,
              projectTitle: btn.dataset.msgPtitle
            });
          });
        });

        const prevBtn = document.getElementById('pub-prev');
        if (prevBtn) prevBtn.addEventListener('click', () => { publicFilterState.page = Math.max(1, page - 1); fetchAndRender(); });
        const nextBtn = document.getElementById('pub-next');
        if (nextBtn) nextBtn.addEventListener('click', () => { publicFilterState.page = page + 1; fetchAndRender(); });
      } catch (err) {
        if (seq !== reqSeq) return;
        resultsBox.innerHTML = `<div class="error-box">${esc(t('common.error', { msg: err && err.message ? err.message : String(err) }))}</div>`;
      }
    }

    qEl.addEventListener('input', () => {
      publicFilterState.q = qEl.value.trim();
      publicFilterState.page = 1;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(fetchAndRender, 260);
    });
    const onFilterChange = () => {
      publicFilterState.kind = kindEl.value;
      publicFilterState.direction = kindEl.value === 'compose' ? '' : dirEl.value;
      publicFilterState.status = stEl.value;
      publicFilterState.sort = sortEl.value;
      publicFilterState.page = 1;
      fetchAndRender();
    };
    kindEl.addEventListener('change', onFilterChange);
    dirEl.addEventListener('change', onFilterChange);
    stEl.addEventListener('change', onFilterChange);
    sortEl.addEventListener('change', onFilterChange);

    fetchAndRender();
  }

  async function renderPublicDetail(id) {
    setTitle(t('public.pageTitle'));
    setActiveNav('public');
    showLoading();

    let proj;
    try {
      proj = await ACC.publicApi.get(id);
    } catch (err) {
      appEl.innerHTML = `
        <div class="empty-state">
          <p>${esc(err && err.status === 404 ? t('public.notFound') : t('common.error', { msg: err && err.message ? err.message : String(err) }))}</p>
          <p><a class="btn btn-secondary" href="#/public">${esc(t('public.backList'))}</a></p>
        </div>
      `;
      return;
    }

    const [tPrimary, tSecondary] = parallelPair(proj.title_zh || proj.title || '', proj.title_en || '');
    const mainTitle = tPrimary || tSecondary || proj.title || t('mine.untitled');
    const subTitle = tPrimary && tSecondary && tPrimary !== tSecondary ? tSecondary : '';
    setTitle(mainTitle);

    const tr = proj.translator || {};
    const trName = tr.nickname || t('common.anonymous');
    const trId = tr.id != null ? String(tr.id) : '';
    const me = ACC ? ACC.getUser() : null;
    const canMsg = Boolean(trId && (!me || String(me.id) !== trId));
    const isFinal = proj.status === 'final';
    const d = proj.data || {};
    const HC = window.HymnCompose;
    const isCompose = Boolean((proj.kind === 'compose' || d.kind === 'compose') && HC);
    const rounds = Array.isArray(d.rounds) ? d.rounds : [];
    const latest = rounds.length ? rounds[rounds.length - 1] : null;

    appEl.innerHTML = `
      <p style="margin:0 0 0.75rem"><a href="#/public">← ${esc(t('public.backList'))}</a></p>
      <section class="card">
        <div class="project-card-head">
          <div>
            ${proj.hymn_no ? `<span class="badge" style="margin-bottom:0.3rem">${esc(proj.hymn_no)}</span>` : ''}
            <h1 style="margin:0.15rem 0 0;font-size:1.35rem">${esc(mainTitle)}</h1>
            ${subTitle ? `<p class="muted" style="margin:0.15rem 0 0">${esc(subTitle)}</p>` : ''}
          </div>
          <div class="project-badges">
            ${isCompose ? publicKindBadge(Object.assign({ lang: d.lang }, proj)) : directionBadge(proj.direction || d.direction || '')}
            <span class="badge">${esc(t('mine.versionBadge', { n: Number(proj.version) || 1 }))}</span>
            <span class="status-badge ${isFinal ? 'status-final' : 'status-draft'}">${esc(isFinal ? t('mine.statusFinal') : t('mine.statusDraft'))}</span>
          </div>
        </div>
        <div class="project-submeta" style="margin:0.55rem 0 0.9rem">
          <span class="translator-cell">${esc(isCompose ? t('public.colAuthor') : t('public.translatorLabel'))}：<strong>${esc(trName)}</strong>${canMsg ? ` <button type="button" class="envelope-btn" id="pub-detail-msg" title="${esc(t('public.messageBtn'))}" aria-label="${esc(t('public.messageBtn'))}">${envelopeSvg()}</button>` : ''}</span>
          <span>${esc(t('mine.updatedAt', { time: formatLocalTime(proj.updated_at) }))}</span>
        </div>
        <div id="pub-detail-body"></div>
        <div class="result-actions" style="margin-top:1rem">
          <button type="button" class="btn btn-primary btn-sm" id="pub-copy">${esc(t('mine.copyBtn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="pub-shot">${esc(t('mine.shotBtn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="pub-share">${esc(t('mine.shareBtn'))}</button>
          <a class="btn btn-secondary btn-sm" href="#/forum?project_id=${esc(encodeURIComponent(proj.id))}">${esc(t('public.discussBtn'))}${proj.discussion_count ? ` (${fmtNum(proj.discussion_count)})` : ''}</a>
          ${canMsg ? `<button type="button" class="btn btn-secondary btn-sm" id="pub-msg-btn">${esc(isCompose ? t('public.messageAuthorBtn') : t('public.messageBtn'))}</button>` : ''}
          <button type="button" class="btn btn-secondary btn-sm" id="pub-report">${esc(t('public.reportBtn'))}</button>
        </div>
      </section>
    `;

    const bodyBox = document.getElementById('pub-detail-body');
    if (isCompose) {
      bodyBox.appendChild(HC.readOnlyEl(d));
    } else if (latest && latest.result) {
      bodyBox.appendChild(renderReadOnlyLinesEl(latest.result, latest.meta || { direction: proj.direction }, latest.edits || {}));
    } else if (d.sourceText) {
      const pre = document.createElement('pre');
      pre.textContent = String(d.sourceText);
      bodyBox.appendChild(pre);
    }

    const triggerMsg = () => openComposeMessageModal({ userId: trId, nickname: trName, projectId: proj.id, projectTitle: mainTitle });
    const msgIcon = document.getElementById('pub-detail-msg');
    if (msgIcon) msgIcon.addEventListener('click', triggerMsg);
    const msgBtn = document.getElementById('pub-msg-btn');
    if (msgBtn) msgBtn.addEventListener('click', triggerMsg);

    document.getElementById('pub-copy').addEventListener('click', async () => {
      const txt = isCompose ? HC.lyricsOf(d, true, mainTitle) : latest && latest.result
        ? buildParallelTextForResult(latest.result, latest.meta || { direction: proj.direction }, latest.edits || {})
        : String(d.sourceText || '');
      const ok = await copyToClipboard(txt);
      showBriefToast(ok ? t('common.copied') : t('common.copyFailed'));
    });

    document.getElementById('pub-shot').addEventListener('click', async () => {
      if (!isCompose) {
        downloadProjectScreenshot(mainTitle, d);
        return;
      }
      try { await HC.screenshotOf(d, mainTitle); } catch (err) {
        showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
      }
    });

    document.getElementById('pub-share').addEventListener('click', () => {
      const txt = isCompose ? HC.lyricsOf(d, false, '') : latest && latest.result
        ? buildDraftTextForResult(latest.result, latest.meta || { direction: proj.direction }, latest.edits || {})
        : String(d.sourceText || '');
      shareOrCopyText(mainTitle, txt);
    });

    document.getElementById('pub-report').addEventListener('click', () => {
      openReportModal('project', proj.id);
    });
  }

  /* ---------- Feature 8: Messages / Inbox (#/inbox & #/inbox/:id) ---------- */

  async function renderInbox() {
    setTitle(t('inbox.pageTitle'));
    setActiveNav('inbox');
    if (!ACC || !ACC.isLoggedIn()) {
      appEl.innerHTML = `
        <section class="home-hero">
          <p class="hero-kicker">${esc(t('inbox.kicker'))}</p>
          <h1>${esc(t('inbox.heroTitle'))}</h1>
          <p class="hero-intro">${esc(t('inbox.heroIntro'))}</p>
        </section>
        <section class="card" id="inbox-login-card">
          <p>${esc(t('auth.loginRequired'))}</p>
        </section>
      `;
      const card = document.getElementById('inbox-login-card');
      if (card) card.appendChild(buildLoginPanelEl('#/inbox'));
      return;
    }

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('inbox.kicker'))}</p>
        <h1>${esc(t('inbox.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('inbox.heroIntro'))}</p>
      </section>
      <div id="inbox-body"><div class="loading">${esc(t('common.loading'))}</div></div>
      <div id="inbox-blocks"></div>
    `;

    const bodyEl = document.getElementById('inbox-body');
    const blocksEl = document.getElementById('inbox-blocks');
    try {
      const [threads, blocks] = await Promise.all([
        ACC.messages.threads(),
        ACC.messages.blocks().catch(() => [])
      ]);

      if (!threads.length) {
        bodyEl.innerHTML = `<div class="empty-state">${esc(t('inbox.empty'))}</div>`;
      } else {
        let html = '<div class="thread-list">';
        for (const th of threads) {
          const other = th.other || {};
          const otherName = other.nickname || t('common.anonymous');
          const isUnread = Boolean(th.unread);
          html += `<a class="thread-item${isUnread ? ' is-unread' : ''}" href="#/inbox/${esc(encodeURIComponent(th.id))}">`;
          html += '<div class="thread-item-head">';
          html += `<span><strong>${esc(otherName)}</strong>${isUnread ? ` <span class="unread-badge">${esc(t('inbox.unreadTag'))}</span>` : ''}</span>`;
          html += `<span class="muted small">${esc(formatLocalTime(th.last_message_at))}</span>`;
          html += '</div>';
          if (th.project && th.project.title) {
            html += `<div class="small muted">${esc(t('inbox.relatedHymn', { title: th.project.title }))}</div>`;
          }
          html += `<div class="thread-snippet">${esc(th.last_snippet || '')}</div>`;
          html += '</a>';
        }
        html += '</div>';
        bodyEl.innerHTML = html;
      }

      if (blocks.length) {
        const sec = document.createElement('section');
        sec.className = 'card';
        sec.style.marginTop = '1.25rem';
        sec.innerHTML = `<h2 style="margin:0 0 0.65rem;font-size:1rem">${esc(t('inbox.blockedListHeading'))}</h2>`;
        const ul = document.createElement('div');
        ul.className = 'version-list';
        for (const blk of blocks) {
          const uid = blk.user_id != null ? blk.user_id : blk.id;
          const bName = blk.nickname || String(uid || '');
          const row = document.createElement('div');
          row.className = 'version-row';
          row.innerHTML = `<span>${esc(bName)}</span>`;
          const ub = document.createElement('button');
          ub.type = 'button';
          ub.className = 'btn btn-secondary btn-sm';
          ub.textContent = t('inbox.unblockBtn');
          ub.addEventListener('click', async () => {
            ub.disabled = true;
            try {
              await ACC.messages.unblock(uid);
              showBriefToast(t('inbox.unblocked'));
              renderInbox();
            } catch (err) {
              showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
              ub.disabled = false;
            }
          });
          row.appendChild(ub);
          ul.appendChild(row);
        }
        sec.appendChild(ul);
        blocksEl.appendChild(sec);
      }
    } catch (err) {
      bodyEl.innerHTML = `<div class="error-box">${esc(t('common.error', { msg: err && err.message ? err.message : String(err) }))}</div>`;
    }
  }

  async function renderInboxThread(threadId) {
    setTitle(t('inbox.pageTitle'));
    setActiveNav('inbox');
    if (!ACC || !ACC.isLoggedIn()) {
      renderInbox();
      return;
    }
    showLoading();

    let data;
    let blocks = [];
    try {
      [data, blocks] = await Promise.all([
        ACC.messages.thread(threadId),
        ACC.messages.blocks().catch(() => [])
      ]);
      refreshUnreadCount();
    } catch (err) {
      appEl.innerHTML = `
        <p><a href="#/inbox">← ${esc(t('inbox.backList'))}</a></p>
        <div class="error-box">${esc(t('common.error', { msg: err && err.message ? err.message : String(err) }))}</div>
      `;
      return;
    }

    const th = (data && data.thread) || {};
    const msgs = Array.isArray(data && data.messages) ? data.messages : [];
    const other = th.other || {};
    const otherId = other.id != null ? String(other.id) : '';
    const otherName = other.nickname || t('common.anonymous');
    const isBlocked = blocks.some(b => String(b.user_id != null ? b.user_id : b.id) === otherId);

    appEl.innerHTML = `
      <p style="margin:0 0 0.75rem"><a href="#/inbox">← ${esc(t('inbox.backList'))}</a></p>
      <section class="card">
        <div class="project-card-head">
          <div>
            <h1 style="margin:0;font-size:1.25rem">${esc(otherName)}</h1>
            ${th.project && th.project.title ? `<p class="muted small" style="margin:0.2rem 0 0">${esc(t('inbox.relatedHymn', { title: th.project.title }))}${th.project.id ? ` · <a href="#/public/${esc(encodeURIComponent(th.project.id))}">${esc(t('public.colTitle'))}</a>` : ''}</p>` : ''}
          </div>
          <div class="project-actions">
            ${otherId ? `<button type="button" class="btn btn-secondary btn-sm" id="thread-block-btn">${esc(isBlocked ? t('inbox.unblockBtn') : t('inbox.blockBtn'))}</button>` : ''}
            ${otherId ? `<button type="button" class="btn btn-secondary btn-sm" id="thread-report-user">${esc(t('inbox.reportBtn'))}</button>` : ''}
          </div>
        </div>
        <div class="msg-list" id="thread-msg-list"></div>
        <form class="msg-form" id="thread-reply-form">
          <textarea id="thread-reply-body" maxlength="4000" placeholder="${esc(t('inbox.replyPlaceholder'))}"></textarea>
          <div style="margin-top:0.5rem;display:flex;justify-content:flex-end">
            <button type="submit" class="btn btn-primary" id="thread-reply-send">${esc(t('inbox.sendBtn'))}</button>
          </div>
        </form>
      </section>
    `;

    const msgList = document.getElementById('thread-msg-list');
    for (const m of msgs) {
      const bub = document.createElement('div');
      bub.className = 'msg-bubble ' + (m.from_me ? 'from-me' : 'from-other');
      const bodyDiv = document.createElement('div');
      bodyDiv.textContent = String(m.body || '');
      bub.appendChild(bodyDiv);
      const meta = document.createElement('div');
      meta.className = 'msg-meta';
      const timeSpan = document.createElement('span');
      timeSpan.textContent = formatLocalTime(m.created_at);
      meta.appendChild(timeSpan);
      if (!m.from_me && m.id != null) {
        const rep = document.createElement('button');
        rep.type = 'button';
        rep.className = 'btn btn-secondary btn-sm';
        rep.style.padding = '0.08rem 0.35rem';
        rep.style.fontSize = '0.72rem';
        rep.textContent = t('inbox.reportBtn');
        rep.addEventListener('click', () => openReportModal('message', m.id));
        meta.appendChild(rep);
      }
      bub.appendChild(meta);
      msgList.appendChild(bub);
    }

    const blockBtn = document.getElementById('thread-block-btn');
    if (blockBtn && otherId) {
      blockBtn.addEventListener('click', async () => {
        if (!isBlocked && !window.confirm(t('inbox.confirmBlock', { name: otherName }))) return;
        blockBtn.disabled = true;
        try {
          if (isBlocked) {
            await ACC.messages.unblock(otherId);
            showBriefToast(t('inbox.unblocked'));
          } else {
            await ACC.messages.block(otherId);
            showBriefToast(t('inbox.blocked', { name: otherName }));
          }
          renderInboxThread(threadId);
        } catch (err) {
          showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
          blockBtn.disabled = false;
        }
      });
    }

    const repUserBtn = document.getElementById('thread-report-user');
    if (repUserBtn && otherId) {
      repUserBtn.addEventListener('click', () => openReportModal('user', otherId));
    }

    const form = document.getElementById('thread-reply-form');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const taEl = document.getElementById('thread-reply-body');
      const sendBtn = document.getElementById('thread-reply-send');
      const body = (taEl.value || '').trim();
      if (!body) {
        showBriefToast(t('inbox.emptyBody'));
        taEl.focus();
        return;
      }
      sendBtn.disabled = true;
      try {
        await ACC.messages.send(threadId, body);
        taEl.value = '';
        renderInboxThread(threadId);
      } catch (err) {
        showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
        sendBtn.disabled = false;
      }
    });
  }

  /* ---------- Feature 9: Forum (#/forum & #/forum/:postId) ---------- */

  async function openNewForumPostModal(prefillProjectId, onCreated) {
    if (!ACC || !ACC.isLoggedIn()) {
      openLoginMenuOrModal();
      return;
    }
    let myPublicProjects = [];
    try {
      const mine = await ACC.listCloud();
      myPublicProjects = mine.filter(p => p && p.is_public);
    } catch (_) {}

    const wrap = document.createElement('div');
    wrap.className = 'forum-form';
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '0.65rem';

    const optsHtml = [`<option value="">${esc(t('forum.linkHymnNone'))}</option>`]
      .concat(myPublicProjects.map(p => `<option value="${esc(p.id)}"${String(p.id) === String(prefillProjectId || '') ? ' selected' : ''}>${esc(p.title || p.title_zh || p.title_en || p.id)}</option>`))
      .join('');

    wrap.innerHTML = `
      <div>
        <label for="fp-title" style="display:block;font-size:0.84rem;margin-bottom:0.25rem">${esc(t('forum.titleLabel'))}</label>
        <input id="fp-title" type="text" maxlength="200" placeholder="${esc(t('forum.titlePlaceholder'))}">
      </div>
      <div>
        <label for="fp-kind" style="display:block;font-size:0.84rem;margin-bottom:0.25rem">${esc(t('forum.kindLabel'))}</label>
        <select id="fp-kind">
          <option value="post">${esc(t('forum.kindPost'))}</option>
          <option value="question">${esc(t('forum.kindQuestion'))}</option>
        </select>
      </div>
      <div>
        <label for="fp-project" style="display:block;font-size:0.84rem;margin-bottom:0.25rem">${esc(t('forum.linkHymnLabel'))}</label>
        <select id="fp-project">${optsHtml}</select>
        <input id="fp-project-custom" type="text" style="margin-top:0.35rem" value="${esc(prefillProjectId && !myPublicProjects.some(p => String(p.id) === String(prefillProjectId)) ? prefillProjectId : '')}" placeholder="${esc(t('forum.linkHymnCustom'))}">
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.25rem">
          <label for="fp-body" style="font-size:0.84rem">${esc(t('forum.bodyLabel'))}</label>
          <button type="button" class="btn btn-secondary btn-sm" id="fp-preview-toggle">${esc(t('forum.previewBtn'))}</button>
        </div>
        <textarea id="fp-body" placeholder="${esc(t('forum.bodyPlaceholder'))}"></textarea>
        <div id="fp-preview" class="md-safe card" hidden style="padding:0.7rem;min-height:4rem"></div>
      </div>
      <div class="error-text small" id="fp-err"></div>
    `;

    let previewOn = false;
    const prevBtn = wrap.querySelector('#fp-preview-toggle');
    const bodyTa = wrap.querySelector('#fp-body');
    const prevDiv = wrap.querySelector('#fp-preview');
    prevBtn.addEventListener('click', () => {
      previewOn = !previewOn;
      bodyTa.hidden = previewOn;
      prevDiv.hidden = !previewOn;
      prevBtn.textContent = previewOn ? t('forum.writeBtn') : t('forum.previewBtn');
      if (previewOn) prevDiv.innerHTML = ACC.mdSafe(bodyTa.value);
    });

    openModal({
      title: t('forum.newPostBtn'),
      bodyEl: wrap,
      wide: true,
      actions: [
        { label: t('common.cancel'), className: 'btn btn-secondary', onClick: (m) => m.close() },
        {
          id: 'fp-submit-btn',
          label: t('forum.publishBtn'),
          className: 'btn btn-primary',
          onClick: async (m) => {
            const title = wrap.querySelector('#fp-title').value.trim();
            const kind = wrap.querySelector('#fp-kind').value;
            const projSel = wrap.querySelector('#fp-project').value.trim();
            const projCustom = wrap.querySelector('#fp-project-custom').value.trim();
            const projectId = projCustom || projSel || null;
            const bodyMd = bodyTa.value.trim();
            const errEl = wrap.querySelector('#fp-err');
            if (!title || !bodyMd) {
              errEl.textContent = t('inbox.emptyBody');
              return;
            }
            const btn = m.el.querySelector('#fp-submit-btn');
            if (btn) btn.disabled = true;
            try {
              const body = { title, kind, body_md: bodyMd };
              if (projectId) body.project_id = projectId;
              const created = await ACC.forum.create(body);
              m.close();
              showBriefToast(t('forum.published'));
              if (created && created.id) {
                location.hash = `#/forum/${encodeURIComponent(created.id)}`;
              } else if (typeof onCreated === 'function') {
                onCreated();
              }
            } catch (err) {
              errEl.textContent = t('common.error', { msg: err && err.message ? err.message : String(err) });
              if (btn) btn.disabled = false;
            }
          }
        }
      ]
    });
  }

  async function renderForumList(queryParams) {
    setTitle(t('forum.pageTitle'));
    setActiveNav('forum');
    const initProjectId = queryParams.get('project_id') || '';
    const state = {
      q: queryParams.get('q') || '',
      kind: queryParams.get('kind') || '',
      project_id: initProjectId,
      page: 1
    };

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">${esc(t('forum.kicker'))}</p>
        <h1>${esc(t('forum.heroTitle'))}</h1>
        <p class="hero-intro">${esc(t('forum.heroIntro'))}</p>
      </section>
      <section class="card">
        <div class="mine-toolbar">
          <div style="display:flex;flex-wrap:wrap;gap:0.5rem;flex:1 1 16rem">
            <input id="forum-q" type="text" value="${esc(state.q)}" placeholder="${esc(t('forum.searchPlaceholder'))}" style="flex:1 1 12rem;padding:0.45rem 0.65rem;border:1px solid var(--border);border-radius:4px;background:var(--bg);color:var(--text);font-family:inherit">
            <select id="forum-kind" style="padding:0.45rem 0.65rem;border:1px solid var(--border);border-radius:4px;background:var(--bg);color:var(--text);font-family:inherit">
              <option value="">${esc(t('forum.kindAll'))}</option>
              <option value="post"${state.kind === 'post' ? ' selected' : ''}>${esc(t('forum.kindPost'))}</option>
              <option value="question"${state.kind === 'question' ? ' selected' : ''}>${esc(t('forum.kindQuestion'))}</option>
            </select>
          </div>
          <button type="button" class="btn btn-primary" id="forum-new-btn">${esc(t('forum.newPostBtn'))}</button>
        </div>
        <div id="forum-project-chip"></div>
        <div id="forum-list-box"><div class="loading">${esc(t('common.loading'))}</div></div>
      </section>
    `;

    const qEl = document.getElementById('forum-q');
    const kindEl = document.getElementById('forum-kind');
    const chipBox = document.getElementById('forum-project-chip');
    const listBox = document.getElementById('forum-list-box');
    const newBtn = document.getElementById('forum-new-btn');

    function renderProjectChip() {
      if (!state.project_id) {
        chipBox.textContent = '';
        return;
      }
      chipBox.innerHTML = `<div class="filter-chip"><span>${esc(t('forum.filteredByProject', { title: state.project_id }))}</span><button type="button" class="btn btn-secondary btn-sm" id="forum-clear-proj">${esc(t('forum.clearFilter'))}</button></div>`;
      const clr = document.getElementById('forum-clear-proj');
      if (clr) clr.addEventListener('click', () => { state.project_id = ''; state.page = 1; renderProjectChip(); loadPosts(); });
    }
    renderProjectChip();

    newBtn.addEventListener('click', () => {
      openNewForumPostModal(state.project_id, loadPosts);
    });

    let seq = 0;
    let deb = null;
    async function loadPosts() {
      const mySeq = ++seq;
      listBox.innerHTML = `<div class="loading">${esc(t('common.loading'))}</div>`;
      try {
        const res = await ACC.forum.list(state);
        if (mySeq !== seq || !listBox.isConnected) return;
        const items = Array.isArray(res && res.items) ? res.items : [];
        if (!items.length) {
          listBox.innerHTML = `<div class="empty-state">${esc(t('forum.empty'))}</div>`;
          return;
        }
        const me = ACC ? ACC.getUser() : null;
        const meId = me && me.id != null ? String(me.id) : '';
        let html = '<div class="forum-list">';
        for (const p of items) {
          const author = p.author || {};
          const aName = author.nickname || t('common.anonymous');
          const aId = author.id != null ? String(author.id) : '';
          const canMsg = Boolean(aId && aId !== meId);
          const rc = Number(p.reply_count) || 0;
          const replyStr = rc === 1 ? t('forum.repliesCountOne') : t('forum.repliesCount', { n: fmtNum(rc) });
          html += '<article class="forum-card">';
          html += '<div class="forum-card-head">';
          html += `<span class="forum-kind-badge${p.kind === 'question' ? ' kind-question' : ''}">${esc(p.kind === 'question' ? t('forum.kindQuestion') : t('forum.kindPost'))}</span>`;
          html += `<a class="forum-card-title" href="#/forum/${esc(encodeURIComponent(p.id))}">${esc(p.title || '')}</a>`;
          html += '</div>';
          html += '<div class="forum-meta">';
          html += `<span class="translator-cell"><span>${esc(aName)}</span>${canMsg ? `<button type="button" class="envelope-btn" data-msg-uid="${esc(aId)}" data-msg-name="${esc(aName)}" title="${esc(t('public.messageBtn'))}" aria-label="${esc(t('public.messageBtn'))}">${envelopeSvg()}</button>` : ''}</span>`;
          if (p.project && p.project.id) {
            html += `<a href="#/public/${esc(encodeURIComponent(p.project.id))}">${esc(p.project.title || p.project.id)}</a>`;
          }
          html += `<span>${esc(replyStr)}</span>`;
          html += `<span>${esc(formatLocalTime(p.updated_at || p.created_at))}</span>`;
          html += '</div>';
          html += '</article>';
        }
        html += '</div>';
        if (state.page > 1 || res.has_more) {
          html += '<div class="pagination-bar">';
          html += `<button type="button" class="btn btn-secondary btn-sm" id="forum-prev"${state.page <= 1 ? ' disabled' : ''}>${esc(t('common.prevPage'))}</button>`;
          html += `<span class="muted small">${state.page}</span>`;
          html += `<button type="button" class="btn btn-secondary btn-sm" id="forum-next"${!res.has_more ? ' disabled' : ''}>${esc(t('common.nextPage'))}</button>`;
          html += '</div>';
        }
        listBox.innerHTML = html;

        listBox.querySelectorAll('.envelope-btn[data-msg-uid]').forEach(btn => {
          btn.addEventListener('click', () => {
            openComposeMessageModal({ userId: btn.dataset.msgUid, nickname: btn.dataset.msgName });
          });
        });
        const prevBtn = document.getElementById('forum-prev');
        if (prevBtn) prevBtn.addEventListener('click', () => { state.page = Math.max(1, state.page - 1); loadPosts(); });
        const nextBtn = document.getElementById('forum-next');
        if (nextBtn) nextBtn.addEventListener('click', () => { state.page++; loadPosts(); });
      } catch (err) {
        if (mySeq !== seq) return;
        listBox.innerHTML = `<div class="error-box">${esc(t('common.error', { msg: err && err.message ? err.message : String(err) }))}</div>`;
      }
    }

    qEl.addEventListener('input', () => {
      state.q = qEl.value.trim();
      state.page = 1;
      clearTimeout(deb);
      deb = setTimeout(loadPosts, 260);
    });
    kindEl.addEventListener('change', () => {
      state.kind = kindEl.value;
      state.page = 1;
      loadPosts();
    });

    loadPosts();
  }

  function buildReplyTreeFlat(replies) {
    const byParent = new Map();
    const ids = new Set(replies.map(r => String(r.id)));
    for (const r of replies) {
      const pid = (r.parent_id != null && ids.has(String(r.parent_id))) ? String(r.parent_id) : '';
      if (!byParent.has(pid)) byParent.set(pid, []);
      byParent.get(pid).push(r);
    }
    const out = [];
    const visited = new Set();
    function walk(parentKey, depth) {
      const list = byParent.get(parentKey) || [];
      for (const r of list) {
        const rid = String(r.id);
        if (visited.has(rid)) continue;
        visited.add(rid);
        out.push({ reply: r, depth: Math.min(4, depth) });
        walk(rid, depth + 1);
      }
    }
    walk('', 0);
    // Append any orphans just in case
    for (const r of replies) {
      if (!visited.has(String(r.id))) out.push({ reply: r, depth: 0 });
    }
    return out;
  }

  function openEditForumItemModal(item, isPost, onSaved) {
    const wrap = document.createElement('div');
    wrap.className = 'forum-form';
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '0.55rem';
    wrap.innerHTML = `
      ${isPost ? `<div><label for="edit-f-title" style="display:block;font-size:0.84rem;margin-bottom:0.25rem">${esc(t('forum.titleLabel'))}</label><input id="edit-f-title" type="text" value="${esc(item.title || '')}"></div>` : ''}
      <div><label for="edit-f-body" style="display:block;font-size:0.84rem;margin-bottom:0.25rem">${esc(t('forum.bodyLabel'))}</label><textarea id="edit-f-body">${esc(item.body_md || '')}</textarea></div>
      <div class="error-text small" id="edit-f-err"></div>
    `;
    openModal({
      title: t('common.edit'),
      bodyEl: wrap,
      wide: true,
      actions: [
        { label: t('common.cancel'), className: 'btn btn-secondary', onClick: (m) => m.close() },
        {
          label: t('common.save'),
          className: 'btn btn-primary',
          onClick: async (m) => {
            const bodyMd = wrap.querySelector('#edit-f-body').value.trim();
            const titleEl = wrap.querySelector('#edit-f-title');
            const errEl = wrap.querySelector('#edit-f-err');
            if (!bodyMd) { errEl.textContent = t('inbox.emptyBody'); return; }
            const payload = { body_md: bodyMd };
            if (isPost && titleEl) payload.title = titleEl.value.trim();
            try {
              await ACC.forum.edit(item.id, payload);
              m.close();
              showBriefToast(t('forum.updated'));
              if (typeof onSaved === 'function') onSaved();
            } catch (err) {
              errEl.textContent = t('common.error', { msg: err && err.message ? err.message : String(err) });
            }
          }
        }
      ]
    });
  }

  async function renderForumPost(postId) {
    setTitle(t('forum.pageTitle'));
    setActiveNav('forum');
    showLoading();

    let data;
    try {
      data = await ACC.forum.get(postId);
    } catch (err) {
      appEl.innerHTML = `
        <p><a href="#/forum">← ${esc(t('forum.backList'))}</a></p>
        <div class="empty-state">${esc(err && err.status === 404 ? t('forum.notFound') : t('common.error', { msg: err && err.message ? err.message : String(err) }))}</div>
      `;
      return;
    }

    const post = (data && data.post) || {};
    const replies = Array.isArray(data && data.replies) ? data.replies : [];
    setTitle(post.title || t('forum.pageTitle'));

    const author = post.author || {};
    const aName = author.nickname || t('common.anonymous');
    const aId = author.id != null ? String(author.id) : '';
    const me = ACC ? ACC.getUser() : null;
    const meId = me && me.id != null ? String(me.id) : '';
    const loggedIn = Boolean(ACC && ACC.isLoggedIn());
    const canMsgAuthor = Boolean(aId && aId !== meId);

    appEl.innerHTML = `
      <p style="margin:0 0 0.75rem"><a href="#/forum">← ${esc(t('forum.backList'))}</a></p>
      <article class="card">
        <div class="forum-card-head" style="margin-bottom:0.45rem">
          <span class="forum-kind-badge${post.kind === 'question' ? ' kind-question' : ''}">${esc(post.kind === 'question' ? t('forum.kindQuestion') : t('forum.kindPost'))}</span>
          <h1 style="margin:0;font-size:1.3rem">${esc(post.title || '')}</h1>
        </div>
        <div class="forum-meta" style="margin-bottom:0.85rem">
          <span class="translator-cell"><strong>${esc(aName)}</strong>${canMsgAuthor ? ` <button type="button" class="envelope-btn" id="post-msg-author" title="${esc(t('public.messageBtn'))}" aria-label="${esc(t('public.messageBtn'))}">${envelopeSvg()}</button>` : ''}</span>
          ${post.project && post.project.id ? `<a href="#/public/${esc(encodeURIComponent(post.project.id))}">${esc(post.project.title || post.project.id)}</a>` : ''}
          <span>${esc(formatLocalTime(post.created_at))}${post.edited_at ? ' ' + esc(t('forum.editedTag')) : ''}</span>
        </div>
        <div class="md-safe" id="post-body-md"></div>
        <div class="project-actions" style="margin-top:0.9rem">
          ${post.mine ? `<button type="button" class="btn btn-secondary btn-sm" id="post-edit-btn">${esc(t('common.edit'))}</button>` : ''}
          ${post.mine ? `<button type="button" class="btn btn-danger btn-sm" id="post-del-btn">${esc(t('common.delete'))}</button>` : ''}
          <button type="button" class="btn btn-secondary btn-sm" id="post-report-btn">${esc(t('public.reportBtn'))}</button>
        </div>
      </article>

      <section style="margin-top:1.15rem">
        <h2 style="font-size:1.05rem;margin:0 0 0.5rem">${esc(replies.length === 1 ? t('forum.repliesCountOne') : t('forum.repliesCount', { n: fmtNum(replies.length) }))}</h2>
        <div class="reply-list" id="forum-replies"></div>
      </section>

      <section class="card" style="margin-top:1rem" id="forum-reply-box"></section>
    `;

    document.getElementById('post-body-md').innerHTML = ACC.mdSafe(post.body_md || '');

    const msgAuthorBtn = document.getElementById('post-msg-author');
    if (msgAuthorBtn) {
      msgAuthorBtn.addEventListener('click', () => openComposeMessageModal({
        userId: aId,
        nickname: aName,
        projectId: post.project && post.project.id ? post.project.id : null,
        projectTitle: post.project && post.project.title ? post.project.title : ''
      }));
    }

    const editPostBtn = document.getElementById('post-edit-btn');
    if (editPostBtn) {
      editPostBtn.addEventListener('click', () => openEditForumItemModal(post, true, () => renderForumPost(postId)));
    }
    const delPostBtn = document.getElementById('post-del-btn');
    if (delPostBtn) {
      delPostBtn.addEventListener('click', async () => {
        if (!window.confirm(t('forum.confirmDelete'))) return;
        try {
          await ACC.forum.remove(post.id);
          showBriefToast(t('forum.deleted'));
          location.hash = '#/forum';
        } catch (err) {
          showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
        }
      });
    }
    document.getElementById('post-report-btn').addEventListener('click', () => openReportModal('post', post.id));

    let replyParentId = null;
    let replyParentName = '';
    const replyBox = document.getElementById('forum-reply-box');

    function updateReplyTargetUi() {
      const targetEl = document.getElementById('reply-target-indicator');
      if (!targetEl) return;
      if (replyParentId) {
        targetEl.hidden = false;
        targetEl.innerHTML = `<span>${esc(t('forum.replyingTo', { name: replyParentName }))}</span> <button type="button" class="btn btn-secondary btn-sm" id="clear-reply-target">${esc(t('common.cancel'))}</button>`;
        const clr = document.getElementById('clear-reply-target');
        if (clr) clr.addEventListener('click', () => { replyParentId = null; replyParentName = ''; updateReplyTargetUi(); });
      } else {
        targetEl.hidden = true;
        targetEl.textContent = '';
      }
    }

    const repliesEl = document.getElementById('forum-replies');
    const flatReplies = buildReplyTreeFlat(replies);
    for (const entry of flatReplies) {
      const r = entry.reply;
      const card = document.createElement('div');
      card.className = `reply-card reply-depth-${entry.depth}`;
      if (r.deleted) {
        card.innerHTML = `<p class="reply-deleted" style="margin:0">${esc(t('forum.deletedText'))}</p>`;
        repliesEl.appendChild(card);
        continue;
      }
      const rAuth = r.author || {};
      const rName = rAuth.nickname || t('common.anonymous');
      const rAid = rAuth.id != null ? String(rAuth.id) : '';
      const canMsgR = Boolean(rAid && rAid !== meId);

      const meta = document.createElement('div');
      meta.className = 'forum-meta';
      meta.style.marginBottom = '0.4rem';
      meta.innerHTML = `
        <span class="translator-cell"><strong>${esc(rName)}</strong>${canMsgR ? ` <button type="button" class="envelope-btn" data-msg-r="1" title="${esc(t('public.messageBtn'))}" aria-label="${esc(t('public.messageBtn'))}">${envelopeSvg()}</button>` : ''}</span>
        <span>${esc(formatLocalTime(r.created_at))}${r.edited_at ? ' ' + esc(t('forum.editedTag')) : ''}</span>
      `;
      const rMsgBtn = meta.querySelector('[data-msg-r]');
      if (rMsgBtn) rMsgBtn.addEventListener('click', () => openComposeMessageModal({ userId: rAid, nickname: rName }));

      const body = document.createElement('div');
      body.className = 'md-safe';
      body.innerHTML = ACC.mdSafe(r.body_md || '');

      const acts = document.createElement('div');
      acts.className = 'project-actions';
      acts.style.marginTop = '0.5rem';

      const repBtn = document.createElement('button');
      repBtn.type = 'button';
      repBtn.className = 'btn btn-secondary btn-sm';
      repBtn.textContent = t('forum.replyBtn');
      repBtn.addEventListener('click', () => {
        if (!loggedIn) { openLoginMenuOrModal(); return; }
        replyParentId = r.id;
        replyParentName = rName;
        updateReplyTargetUi();
        const ta = document.getElementById('forum-reply-ta');
        if (ta) { ta.scrollIntoView({ behavior: 'smooth', block: 'center' }); ta.focus(); }
      });
      acts.appendChild(repBtn);

      if (r.mine) {
        const eb = document.createElement('button');
        eb.type = 'button';
        eb.className = 'btn btn-secondary btn-sm';
        eb.textContent = t('common.edit');
        eb.addEventListener('click', () => openEditForumItemModal(r, false, () => renderForumPost(postId)));
        acts.appendChild(eb);

        const db = document.createElement('button');
        db.type = 'button';
        db.className = 'btn btn-danger btn-sm';
        db.textContent = t('common.delete');
        db.addEventListener('click', async () => {
          if (!window.confirm(t('forum.confirmDelete'))) return;
          try {
            await ACC.forum.remove(r.id);
            showBriefToast(t('forum.deleted'));
            renderForumPost(postId);
          } catch (err) {
            showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
          }
        });
        acts.appendChild(db);
      }

      const reportBtn = document.createElement('button');
      reportBtn.type = 'button';
      reportBtn.className = 'btn btn-secondary btn-sm';
      reportBtn.textContent = t('public.reportBtn');
      reportBtn.addEventListener('click', () => openReportModal('post', r.id));
      acts.appendChild(reportBtn);

      card.appendChild(meta);
      card.appendChild(body);
      card.appendChild(acts);
      repliesEl.appendChild(card);
    }

    if (!loggedIn) {
      replyBox.innerHTML = `<p style="margin:0 0 0.6rem">${esc(t('forum.loginToPost'))}</p>`;
      const signInBtn = document.createElement('button');
      signInBtn.type = 'button';
      signInBtn.className = 'btn btn-primary btn-sm';
      signInBtn.textContent = t('auth.signIn');
      signInBtn.addEventListener('click', () => openLoginMenuOrModal());
      replyBox.appendChild(signInBtn);
    } else {
      replyBox.innerHTML = `
        <form class="forum-form" id="forum-reply-form">
          <div id="reply-target-indicator" class="filter-chip" hidden></div>
          <label for="forum-reply-ta" style="display:block;font-size:0.84rem;margin-bottom:0.3rem">${esc(t('forum.bodyLabel'))}</label>
          <textarea id="forum-reply-ta" placeholder="${esc(t('forum.replyPlaceholder'))}"></textarea>
          <div style="margin-top:0.55rem;display:flex;justify-content:flex-end">
            <button type="submit" class="btn btn-primary" id="forum-reply-submit">${esc(t('forum.replyBtn'))}</button>
          </div>
        </form>
      `;
      document.getElementById('forum-reply-form').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const taEl = document.getElementById('forum-reply-ta');
        const btn = document.getElementById('forum-reply-submit');
        const bodyMd = (taEl.value || '').trim();
        if (!bodyMd) {
          showBriefToast(t('inbox.emptyBody'));
          taEl.focus();
          return;
        }
        btn.disabled = true;
        try {
          const payload = { body_md: bodyMd };
          if (replyParentId) payload.parent_id = replyParentId;
          await ACC.forum.reply(postId, payload);
          showBriefToast(t('forum.replySent'));
          renderForumPost(postId);
        } catch (err) {
          showBriefToast(t('common.error', { msg: err && err.message ? err.message : String(err) }));
          btn.disabled = false;
        }
      });
    }
  }

  let lastCommittedHash = '';
  let revertingHash = false;

  function route() {
    if (revertingHash) {
      revertingHash = false;
      return;
    }
    const rawHash = location.hash || '#/';
    const qIdx = rawHash.indexOf('?');
    const path = (qIdx === -1 ? rawHash : rawHash.slice(0, qIdx)).replace(/^#/, '') || '/';
    const queryParams = qIdx === -1 ? new URLSearchParams() : new URLSearchParams(rawHash.slice(qIdx + 1));
    const normalized = path.length > 1 ? path.replace(/\/+$/, '') : path;

    const prevPath = (lastCommittedHash || '#/').replace(/^#/, '').split('?')[0] || '/';
    const wasHome = prevPath === '/' || prevPath === '' || prevPath === '/index.html';
    const isNowHome = normalized === '/' || normalized === '' || normalized === '/index.html';
    if (lastCommittedHash && wasHome && !isNowHome && hasUnsavedEdits()) {
      if (!window.confirm(t('trans.unsavedWarn'))) {
        revertingHash = true;
        location.hash = lastCommittedHash;
        return;
      }
    }
    lastCommittedHash = rawHash;

    closeAllNavMenus();
    closeAccountMenu();
    if (typeof closeBasisTooltip === 'function') closeBasisTooltip();
    if (typeof hideMarkFloatBtn === 'function') hideMarkFloatBtn();

    if (normalized === '/' || normalized === '' || normalized === '/index.html') {
      renderHome();
    } else if (normalized === '/auth-done') {
      renderAuthDone(queryParams);
    } else if (normalized === '/link-done') {
      renderLinkDone(queryParams);
    } else if (normalized === '/link-confirm') {
      renderLinkConfirm(queryParams);
    } else if (normalized === '/login-error') {
      renderLoginError(queryParams);
    } else if (normalized === '/compose') {
      if (window.HymnCompose && typeof window.HymnCompose.render === 'function') {
        window.HymnCompose.render(appEl);
      } else {
        appEl.innerHTML = `<p class="muted">${esc(t('common.loadError'))}</p>`;
      }
    } else if (normalized === '/mine') {
      renderMine();
    } else if (normalized === '/public') {
      renderPublicList();
    } else if (normalized.startsWith('/public/')) {
      const id = decodeURIComponent(normalized.slice('/public/'.length));
      renderPublicDetail(id);
    } else if (normalized === '/inbox') {
      renderInbox();
    } else if (normalized.startsWith('/inbox/')) {
      const tid = decodeURIComponent(normalized.slice('/inbox/'.length));
      renderInboxThread(tid);
    } else if (normalized === '/forum') {
      renderForumList(queryParams);
    } else if (normalized.startsWith('/forum/')) {
      const pid = decodeURIComponent(normalized.slice('/forum/'.length));
      renderForumPost(pid);
    } else if (normalized === '/search') {
      renderSearch();
    } else if (normalized === '/hymns') {
      renderHymns();
    } else if (normalized.startsWith('/hymn/')) {
      const key = decodeURIComponent(normalized.slice('/hymn/'.length));
      renderHymnDetail(key, queryParams);
    } else if (normalized === '/rhyme') {
      renderRhyme(queryParams);
    } else if (normalized === '/bible' || normalized.startsWith('/bible/')) {
      renderBible();
    } else if (normalized === '/counter') {
      renderCounter();
    } else if (normalized === '/guide') {
      renderGuide();
    } else if (normalized === '/about') {
      renderAbout();
    } else if (normalized === '/changelog') {
      renderChangelog();
    } else if (normalized === '/admin' || normalized.startsWith('/admin/')) {
      const tab = normalized === '/admin' ? 'overview' : decodeURIComponent(normalized.slice('/admin/'.length));
      setActiveNav('');
      if (window.HymnAdmin && typeof window.HymnAdmin.render === 'function') {
        window.HymnAdmin.render(appEl, tab);
      } else {
        appEl.innerHTML = `<p class="muted">${esc(t('common.loadError'))}</p>`;
      }
    } else if (normalized === '/isaiah' || normalized === '/handbook' || normalized.startsWith('/handbook/')) {
      renderMoved();
    } else {
      renderNotFound();
    }

    if (!location.hash) {
      try { history.replaceState(null, '', '#/'); } catch (_) {}
    }
    if (window.HymnSectionNav && typeof window.HymnSectionNav.afterRoute === 'function') {
      try { window.HymnSectionNav.afterRoute(); } catch (_) {}
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const THEME_STORAGE_KEY = 'hymn-theme';

  function updateThemeColorMeta(mode) {
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    if (!metas.length) return;
    if (mode === 'light') {
      for (const m of metas) m.setAttribute('content', '#f5efe3');
    } else if (mode === 'dark') {
      for (const m of metas) m.setAttribute('content', '#1f1a15');
    } else {
      for (const m of metas) {
        const media = m.getAttribute('media') || '';
        m.setAttribute('content', media.includes('dark') ? '#1f1a15' : '#f5efe3');
      }
    }
  }

  function applyTheme(mode, persist) {
    const normalized = (mode === 'light' || mode === 'dark') ? mode : 'system';
    if (normalized === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', normalized);
    }
    updateThemeColorMeta(normalized);
    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, normalized);
      } catch (_) {}
    }
    const switcher = document.getElementById('theme-switcher');
    if (switcher) {
      const buttons = switcher.querySelectorAll('.theme-btn[data-theme-value]');
      for (const btn of buttons) {
        const active = btn.dataset.themeValue === normalized;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
  }

  function initThemeSwitcher() {
    let saved = 'system';
    try {
      const v = localStorage.getItem(THEME_STORAGE_KEY);
      if (v === 'light' || v === 'dark' || v === 'system') saved = v;
    } catch (_) {}
    applyTheme(saved, false);

    const switcher = document.getElementById('theme-switcher');
    if (!switcher) return;
    switcher.addEventListener('click', (e) => {
      const btn = e.target.closest('.theme-btn[data-theme-value]');
      if (!btn) return;
      applyTheme(btn.dataset.themeValue, true);
    });
  }

  function initOfflineWatcher() {
    function onConnectivityChange() {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const notice = document.getElementById('offline-notice');
      if (notice) notice.hidden = !offline;
      const genBtn = document.getElementById('generate-btn');
      if (genBtn) genBtn.disabled = offline;
    }
    window.addEventListener('online', onConnectivityChange);
    window.addEventListener('offline', onConnectivityChange);
  }

  function showUpdateToast(waitingWorker) {
    if (document.getElementById('sw-update-toast')) return;
    const toast = document.createElement('div');
    toast.id = 'sw-update-toast';
    toast.className = 'update-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML = `
      <span class="update-toast-msg">${esc(t('sw.updated'))}</span>
      <span class="update-toast-actions">
        <button type="button" class="btn btn-primary" id="sw-reload-btn">${esc(t('sw.reload'))}</button>
        <button type="button" class="btn" id="sw-dismiss-btn">${esc(t('sw.later'))}</button>
      </span>
    `;
    document.body.appendChild(toast);

    const reloadBtn = document.getElementById('sw-reload-btn');
    const dismissBtn = document.getElementById('sw-dismiss-btn');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', () => {
        if (waitingWorker) {
          try { waitingWorker.postMessage({ type: 'SKIP_WAITING' }); } catch (_) {}
        }
        window.location.reload();
      });
    }
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        toast.remove();
      });
    }
  }

  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      const hadController = Boolean(navigator.serviceWorker.controller);
      const registerWorker = () => {
        navigator.serviceWorker.register('sw.js', { scope: './' })
          .then((reg) => {
            if (reg.waiting && hadController) {
              showUpdateToast(reg.waiting);
            }
            reg.addEventListener('updatefound', () => {
              const worker = reg.installing;
              if (!worker) return;
              worker.addEventListener('statechange', () => {
                if (worker.state === 'installed' && navigator.serviceWorker.controller) {
                  showUpdateToast(worker);
                }
              });
            });
          })
          .catch(() => {});
      };

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController) {
          showUpdateToast(null);
        }
      });

      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(registerWorker, { timeout: 1200 });
      } else {
        setTimeout(registerWorker, 1200);
      }
    });
  }

  const TOUR_STORAGE_KEY = 'hymn-tour-done';

  function createSpotlightTour() {
    let steps = [];
    let active = false;
    let currentIndex = -1;
    let stepToken = 0;
    let previousFocus = null;
    let backdropEl = null;
    let spotlightEl = null;
    let tooltipEl = null;
    let titleEl = null;
    let counterEl = null;
    let bodyEl = null;
    let skipBtn = null;
    let prevBtn = null;
    let nextBtn = null;
    let currentTarget = null;
    let rafId = 0;

    function markDone() {
      try {
        localStorage.setItem(TOUR_STORAGE_KEY, '1');
      } catch (_) {}
    }

    function normalizedCurrentRoute() {
      const rawHash = location.hash || '#/';
      const path = rawHash.replace(/^#/, '').split('?')[0] || '/';
      return path.length > 1 ? path.replace(/\/+$/, '') : path;
    }

    function waitForElement(getSelector, token, timeoutMs) {
      return new Promise((resolve) => {
        const deadline = Date.now() + (timeoutMs || 2500);
        function check() {
          if (!active || token !== stepToken) {
            resolve(null);
            return;
          }
          const sel = getSelector();
          const el = sel ? document.querySelector(sel) : null;
          if (el) {
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              resolve(el);
              return;
            }
          }
          if (Date.now() >= deadline) {
            resolve(el || null);
            return;
          }
          requestAnimationFrame(check);
        }
        check();
      });
    }

    function positionOverlay(target) {
      if (!active || !target || !spotlightEl || !tooltipEl) return;
      const rect = target.getBoundingClientRect();
      const pad = 6;
      const spotTop = rect.top - pad;
      const spotLeft = rect.left - pad;
      const spotWidth = Math.max(0, rect.width + pad * 2);
      const spotHeight = Math.max(0, rect.height + pad * 2);

      spotlightEl.style.top = `${spotTop}px`;
      spotlightEl.style.left = `${spotLeft}px`;
      spotlightEl.style.width = `${spotWidth}px`;
      spotlightEl.style.height = `${spotHeight}px`;

      const margin = 12;
      const gap = 12;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tipRect = tooltipEl.getBoundingClientRect();

      let left = rect.left + rect.width / 2 - tipRect.width / 2;
      left = Math.max(margin, Math.min(vw - tipRect.width - margin, left));

      const belowTop = spotTop + spotHeight + gap;
      const aboveTop = spotTop - gap - tipRect.height;
      let top;
      if (belowTop + tipRect.height <= vh - margin) {
        top = belowTop;
      } else if (aboveTop >= margin) {
        top = aboveTop;
      } else {
        top = Math.max(margin, Math.min(vh - tipRect.height - margin, belowTop));
      }

      tooltipEl.style.top = `${Math.round(top)}px`;
      tooltipEl.style.left = `${Math.round(left)}px`;
    }

    function scheduleReposition() {
      if (!active || currentIndex < 0) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (!active || currentIndex < 0) return;
        const step = steps[currentIndex];
        if (!step) return;
        const sel = step.selector();
        const el = sel ? document.querySelector(sel) : null;
        if (el) {
          currentTarget = el;
          if (titleEl) titleEl.textContent = step.title();
          if (bodyEl) bodyEl.textContent = step.body();
          positionOverlay(el);
        }
      });
    }

    function onKeyDown(ev) {
      if (!active) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        end();
        return;
      }
      if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        next();
        return;
      }
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        prev();
        return;
      }
      if (ev.key === 'Enter') {
        if (ev.target !== prevBtn && ev.target !== skipBtn) {
          ev.preventDefault();
          next();
        }
        return;
      }
      if (ev.key === 'Tab' && tooltipEl) {
        const focusables = [skipBtn, prevBtn, nextBtn].filter(b => b && !b.disabled);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (ev.shiftKey) {
          if (document.activeElement === first || !tooltipEl.contains(document.activeElement)) {
            ev.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !tooltipEl.contains(document.activeElement)) {
          ev.preventDefault();
          first.focus();
        }
      }
    }

    function ensureDom() {
      if (backdropEl) return;
      backdropEl = document.createElement('div');
      backdropEl.className = 'tour-backdrop';
      backdropEl.id = 'tour-backdrop';
      backdropEl.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      });

      spotlightEl = document.createElement('div');
      spotlightEl.className = 'tour-spotlight';
      spotlightEl.id = 'tour-spotlight';
      spotlightEl.setAttribute('aria-hidden', 'true');

      tooltipEl = document.createElement('div');
      tooltipEl.className = 'tour-tooltip';
      tooltipEl.id = 'tour-tooltip';
      tooltipEl.setAttribute('role', 'dialog');
      tooltipEl.setAttribute('aria-modal', 'true');
      tooltipEl.setAttribute('aria-labelledby', 'tour-title');
      tooltipEl.innerHTML = `
        <div class="tour-head">
          <h2 class="tour-title" id="tour-title"></h2>
          <span class="tour-counter" id="tour-counter"></span>
        </div>
        <p class="tour-body" id="tour-body"></p>
        <div class="tour-actions">
          <button type="button" class="btn btn-secondary tour-skip-btn" id="tour-skip">${esc(t('tour.skip'))}</button>
          <button type="button" class="btn btn-secondary tour-prev-btn" id="tour-prev">${esc(t('tour.prev'))}</button>
          <button type="button" class="btn btn-primary tour-next-btn" id="tour-next">${esc(t('tour.next'))}</button>
        </div>
      `;

      document.body.appendChild(backdropEl);
      document.body.appendChild(spotlightEl);
      document.body.appendChild(tooltipEl);

      titleEl = tooltipEl.querySelector('#tour-title');
      counterEl = tooltipEl.querySelector('#tour-counter');
      bodyEl = tooltipEl.querySelector('#tour-body');
      skipBtn = tooltipEl.querySelector('#tour-skip');
      prevBtn = tooltipEl.querySelector('#tour-prev');
      nextBtn = tooltipEl.querySelector('#tour-next');

      skipBtn.addEventListener('click', () => end());
      prevBtn.addEventListener('click', () => prev());
      nextBtn.addEventListener('click', () => next());
    }

    async function showStep(index, direction) {
      if (!active) return;
      const dir = direction === -1 ? -1 : 1;
      if (index < 0) {
        return;
      }
      if (index >= steps.length) {
        end();
        return;
      }

      closeAllNavMenus();
      currentIndex = index;
      const token = ++stepToken;
      const step = steps[index];

      if (step.route) {
        const targetPath = step.route.replace(/^#/, '').split('?')[0] || '/';
        const cur = normalizedCurrentRoute();
        const isHome = cur === '/' || cur === '' || cur === '/index.html';
        if ((targetPath === '/' && !isHome) || (targetPath !== '/' && cur !== targetPath)) {
          location.hash = step.route;
        }
      }

      const timeoutMs = step.optional ? 150 : 2500;
      const target = await waitForElement(step.selector, token, timeoutMs);
      if (!active || token !== stepToken) return;
      if (!target) {
        if (dir === -1) {
          if (index - 1 >= 0) showStep(index - 1, -1);
          else end();
        } else {
          if (index + 1 < steps.length) showStep(index + 1, 1);
          else end();
        }
        return;
      }

      currentTarget = target;
      if (!target.closest('.site-header')) {
        try {
          target.scrollIntoView({ behavior: 'auto', block: 'center' });
        } catch (_) {
          target.scrollIntoView();
        }
      }

      titleEl.textContent = step.title();
      bodyEl.textContent = step.body();
      counterEl.textContent = `${index + 1} / ${steps.length}`;
      prevBtn.disabled = index === 0;
      skipBtn.textContent = t('tour.skip');
      prevBtn.textContent = t('tour.prev');
      nextBtn.textContent = index === steps.length - 1 ? t('tour.done') : t('tour.next');

      positionOverlay(target);
      try {
        nextBtn.focus({ preventScroll: true });
      } catch (_) {
        nextBtn.focus();
      }
      requestAnimationFrame(() => {
        if (active && token === stepToken && currentTarget) {
          positionOverlay(currentTarget);
        }
      });
    }

    function start(startIndex) {
      steps = I18N.getTourSteps(isMobileViewport);
      if (!steps.length) return;
      if (active) {
        showStep(typeof startIndex === 'number' ? startIndex : 0);
        return;
      }
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      active = true;
      closeAllNavMenus();
      ensureDom();
      window.addEventListener('resize', scheduleReposition);
      window.addEventListener('scroll', scheduleReposition, true);
      document.addEventListener('keydown', onKeyDown, true);
      showStep(typeof startIndex === 'number' ? startIndex : 0);
    }

    function next() {
      if (!active) return;
      if (currentIndex + 1 >= steps.length) {
        end();
      } else {
        showStep(currentIndex + 1);
      }
    }

    function prev() {
      if (!active || currentIndex <= 0) return;
      showStep(currentIndex - 1, -1);
    }

    function end() {
      if (!active) return;
      active = false;
      stepToken++;
      currentIndex = -1;
      currentTarget = null;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      markDone();
      window.removeEventListener('resize', scheduleReposition);
      window.removeEventListener('scroll', scheduleReposition, true);
      document.removeEventListener('keydown', onKeyDown, true);
      if (backdropEl) { backdropEl.remove(); backdropEl = null; }
      if (spotlightEl) { spotlightEl.remove(); spotlightEl = null; }
      if (tooltipEl) { tooltipEl.remove(); tooltipEl = null; }
      titleEl = counterEl = bodyEl = skipBtn = prevBtn = nextBtn = null;
      if (previousFocus && document.contains(previousFocus)) {
        try { previousFocus.focus({ preventScroll: true }); } catch (_) { previousFocus.focus(); }
      }
      previousFocus = null;
    }

    function maybeAutoStart() {
      const searchParams = new URLSearchParams(location.search || '');
      const hashParams = searchParamsFromHash();
      const hasNoTour = searchParams.has('notour') || hashParams.has('notour');
      const forceTour = searchParams.get('tour') === '1' || hashParams.get('tour') === '1';

      const cur = normalizedCurrentRoute();
      const isLandingHome = cur === '/' || cur === '' || cur === '/index.html';

      if (hasNoTour) return;
      if (forceTour) {
        setTimeout(() => start(0), 600);
        return;
      }
      if (navigator.webdriver) return;
      if (!isLandingHome) return;

      let done = false;
      try {
        done = localStorage.getItem(TOUR_STORAGE_KEY) === '1';
      } catch (_) {}
      if (!done) {
        setTimeout(() => start(0), 600);
      }
    }

    return {
      start,
      end,
      step: () => currentIndex,
      maybeAutoStart
    };
  }

  const tour = createSpotlightTour();
  window.__hymnTour = {
    start: (idx) => tour.start(idx),
    end: () => tour.end(),
    step: () => tour.step()
  };

  function initLanguageSwitcher() {
    const switcher = document.getElementById('language-switcher');
    if (!switcher) return;
    switcher.addEventListener('click', (e) => {
      const btn = e.target.closest('.lang-btn[data-lang-value]');
      if (!btn) return;
      I18N.setLang(btn.dataset.langValue, { persist: true });
    });
  }

  I18N.onChange(() => {
    if (tour.step() >= 0) {
      tour.end();
    }
    captureHomeDraftState();
    captureCounterDraftState();
    initFooterVersion();
    renderAccountChip();
    route();
  });

  if (ACC && typeof ACC.onChange === 'function') {
    ACC.onChange(() => {
      renderAccountChip();
      refreshUnreadCount();
    });
  }

  document.addEventListener('click', (ev) => {
    const chip = document.getElementById('account-chip');
    if (accountMenuOpen && chip && !chip.contains(ev.target)) {
      closeAccountMenu();
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && accountMenuOpen) closeAccountMenu();
  });

  window.addEventListener('beforeunload', (ev) => {
    if (hasUnsavedEdits()) {
      ev.preventDefault();
      ev.returnValue = '';
    }
  });

  // Shared helpers for compose.js (詩歌初創).
  function sendComposedToTranslate(text, title, direction, confirmMsg) {
    const hasWork = Boolean(transSession.rounds.length || (homeDraftState.text && homeDraftState.text.trim()));
    if (hasWork && !window.confirm(confirmMsg || t('home.startOverTitle'))) return false;
    clearHomeWorkspace();
    homeDraftState.text = String(text || '');
    homeDraftState.extractedTitle = String(title || '');
    homeDraftState.extractedText = homeDraftState.text;
    if (direction === 'zh->en' || direction === 'en->zh') {
      homeDraftState.direction = direction;
      homeDraftState.directionChosen = true;
    }
    location.hash = '#/';
    return true;
  }

  window.__hymnCloseMenus = closeAllNavMenus;
  window.__hymnKit = {
    API_BASE,
    esc,
    t,
    isEnglish,
    setTitle,
    setActiveNav,
    fetchJson,
    loadBooks,
    loadHymns,
    buildBibleBookLookup,
    parseChineseNumber,
    parseBibleRef,
    countEnglishSyllables,
    copyToClipboard,
    showBriefToast,
    openModal,
    sendToTranslate: sendComposedToTranslate,
    openBasisTooltip: (anchor, data, pinned) => openBasisTooltip(anchor, data, pinned),
    closeBasisTooltip: () => closeBasisTooltip(),
    scheduleBasisTooltipClose: () => scheduleBasisTooltipClose(),
    isBasisTooltipOpenFor: (el) => Boolean(basisTooltipAnchor === el && basisTooltipEl && !basisTooltipEl.hidden && basisTooltipPinned),
    hydrateCorpusStats: (el) => hydrateCorpusStats(el),
    studioSharedSectionsHtml: (statsId) => studioSharedSectionsHtml(statsId),
    renderLocalBannerHtml: () => renderLocalBannerHtml(),
    bindLocalBanner: (root) => bindLocalBanner(root),
    mountAnnouncements: (el) => {
      if (el && window.HymnAdmin && typeof window.HymnAdmin.mountHomeAnnouncements === 'function') window.HymnAdmin.mountHomeAnnouncements(el);
    },
    isTranslateMarkingOrEditing: () => Boolean(transSession.markMode || transSession.editMode)
  };

  window.addEventListener('hashchange', route);
  window.addEventListener('DOMContentLoaded', () => {
    I18N.updateStaticChrome();
    initLanguageSwitcher();
    initGroupedNav();
    initThemeSwitcher();
    initOfflineWatcher();
    initFooterVersion();
    renderAccountChip();
    initUnreadPolling();
    if (ACC && ACC.isLoggedIn()) {
      ACC.refreshMe().then(() => renderAccountChip()).catch(() => {});
      refreshUnreadCount();
    }
    route();
    resumePendingJobs();
    tour.maybeAutoStart();
  });
  initServiceWorker();
})();
