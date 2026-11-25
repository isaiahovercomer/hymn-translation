(function () {
  'use strict';

  const SITE_TITLE = '主恢復詩歌翻譯';
  const CONFIG = window.HYMN_CONFIG || {};
  const API_BASE = CONFIG.API_BASE || 'https://hymn-translation-api.isaiah-overcomer.workers.dev';
  const ADMIN_URL = CONFIG.ADMIN_URL || (API_BASE + '/admin/');
  const appEl = document.getElementById('app');
  const navEl = document.getElementById('site-nav');

  const cache = {
    json: new Map(),
    text: new Map(),
    hymnIndexByKey: null,
    booksLookup: null
  };

  async function fetchJson(path) {
    if (cache.json.has(path)) return cache.json.get(path);
    const p = fetch(path).then(res => {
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
    const p = fetch(path).then(res => {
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
    return Number(n || 0).toLocaleString('zh-Hant-TW');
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
      return `${map.year}-${map.month}-${map.day} ${hh}:${map.minute} (台北時間)`;
    } catch (_) {
      return String(isoStr);
    }
  }

  function setTitle(pageTitle) {
    document.title = pageTitle ? `${pageTitle} — ${SITE_TITLE}` : SITE_TITLE;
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

  function closeMobileNav() {
    if (!navEl) return;
    navEl.classList.remove('open');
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
    const toggle = document.getElementById('nav-toggle');
    const groups = Array.from(navEl.querySelectorAll('.nav-group'));

    if (toggle) {
      toggle.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const open = !navEl.classList.contains('open');
        navEl.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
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
    appEl.innerHTML = '<div class="loading">載入中…</div>';
  }

  function showError(msg) {
    appEl.innerHTML = `<div class="error-box">${esc(msg || '資料載入失敗，請重新整理')}</div>`;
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
    if (!info || !info.version) return '版本資料載入中';
    return `v${info.version}${info.date ? `（${info.date}）` : ''}`;
  }

  async function initFooterVersion() {
    const versionEl = document.getElementById('site-version');
    const adminEl = document.getElementById('admin-link');
    if (adminEl) adminEl.href = ADMIN_URL;
    if (!versionEl) return;
    versionEl.textContent = '版本資料載入中';
    versionEl.title = '更新紀錄（CHANGELOG.md）';
    const info = await getVersionInfo();
    versionEl.textContent = versionLabel(info);
  }

  function directionLabel(dir) {
    if (dir === 'en->zh') return '英譯中';
    if (dir === 'zh->en') return '中譯英';
    return '方向未定';
  }

  function directionBadge(dir) {
    const cls = dir === 'en->zh' ? 'badge-en-zh' : dir === 'zh->en' ? 'badge-zh-en' : 'badge-unknown';
    return `<span class="badge ${cls}">${directionLabel(dir)}</span>`;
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
    if (/^\d+$/.test(str)) return `第${toChineseNumber(Number(str))}節`;
    if (/^[cC]1?$/.test(str)) return '副歌';
    if (/^[cC](\d+)$/.test(str)) return `副歌${toChineseNumber(Number(str.slice(1)))}`;
    if (/^[cC]/.test(str)) return `副歌（${str}）`;
    return str || '詩節';
  }

  const ANN_KIND_LABELS = {
    terms: '用詞',
    verbs: '動詞',
    clauses: '句法',
    rhetoric: '修辭',
    additions_omissions: '增譯／省譯',
    scripture: '經文',
    rhyme: '押韻'
  };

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
    return String(str || '').replace(ZH_STRIP_RE, '');
  }

  function buildZhNormMap(str) {
    const s = String(str || '');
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
    return item.zh_title || item.en_title || key;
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
        let hymnLabel = String(item.h);
        if (meta) {
          const title = meta.zh_title || meta.en_title || item.h;
          const ids = [meta.zh_id, meta.en_id].filter(Boolean).join(' / ');
          hymnLabel = ids ? `${title} ${ids}` : String(title);
        }
        refs.push({
          en: item.en,
          zh: item.zh,
          hymn: hymnLabel,
          h: item.h,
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

  async function buildRhymeHints(limitPerGroup) {
    const groups = await loadRhymeGroups();
    const out = [];
    for (const group of groups) {
      const words = [];
      for (const entry of group.entries) {
        if (!entry.word) continue;
        if (words.includes(entry.word)) continue;
        words.push(entry.word);
        if (words.length >= (limitPerGroup || 8)) break;
      }
      if (words.length) out.push({ key: group.key, words });
    }
    return out;
  }

  function buildTranslationPrompt() {
    return '';
  }

  async function buildPromptForText(text, direction, countValues) {
    const dir = direction || detectDirection(text);
    const content = translationContentLines(text);
    const counts = content.map((line, i) => {
      if (countValues && countValues[i]) return countValues[i];
      return targetCountForLine(line, dir);
    });
    let refs = [];
    let rhymeHints = [];
    try {
      refs = await retrieveSimilarRefs(text, dir, 40);
    } catch (_) {
      refs = [];
    }
    if (dir === 'en->zh') {
      try {
        rhymeHints = await buildRhymeHints(8);
      } catch (_) {
        rhymeHints = [];
      }
    }
    return {
      prompt: buildTranslationPrompt(text, dir, refs, rhymeHints, counts),
      refs,
      counts,
      direction: dir
    };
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
        return { values: null, error: '音符數請用逗號分隔的正整數，例如 8,6,8,6' };
      }
      const n = Number(p);
      if (!n || n > 200) {
        return { values: null, error: '音符數需介於 1 到 200 之間' };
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

  function renderTranslationResult(result, meta) {
    const box = document.getElementById('trans-result');
    if (!box) return;
    const lines = Array.isArray(result.lines) ? result.lines : [];
    const dir = result.direction || meta.direction;
    const isEnToZh = dir === 'en->zh';
    const starts = resultStanzaStarts(result, meta.stanzaStarts);
    const totalTarget = lines.reduce((sum, l) => sum + (Number(l.target) || 0), 0);
    const totalGot = lines.reduce((sum, l) => sum + (Number(l.got) || 0), 0);
    const okCount = lines.filter(l => l.ok !== false).length;

    let html = '<div class="section-ornament"><span>初譯結果</span></div>';
    html += '<div class="result-summary">';
    html += directionBadge(dir);
    if (result.model) html += `<span>模型：${esc(result.model)}</span>`;
    html += `<span>${lines.length} 行</span>`;
    html += `<span>目標 ${fmtNum(totalTarget)}，實際 ${fmtNum(totalGot)}</span>`;
    html += `<span>符合 ${fmtNum(okCount)}／${fmtNum(lines.length)}</span>`;
    if (typeof result.elapsed_ms === 'number') html += `<span>${(result.elapsed_ms / 1000).toFixed(1)} 秒</span>`;
    if (typeof result.repair_rounds === 'number' && result.repair_rounds > 0) {
      html += `<span>自動修整 ${fmtNum(result.repair_rounds)} 輪</span>`;
    }
    html += '</div>';

    html += '<p class="draft-disclaimer">這是初譯草稿，字數／音節通過不代表語意、重音或押韻已驗收；仍需人工校譯與試唱。</p>';

    html += '<div class="trans-table" id="trans-table">';
    html += '<div class="trans-head"><div>原文</div><div>初譯</div><div>目標</div><div>實際</div></div>';

    lines.forEach((line, idx) => {
      const lineIdx = Number.isFinite(Number(line.i)) ? Number(line.i) : idx;
      if (starts.has(lineIdx) && idx !== 0) {
        html += `<div class="stanza-break"><span>第${toChineseNumber(starts.size > 1 ? Array.from(starts).sort((a, b) => a - b).indexOf(lineIdx) + 1 : 1)}節</span></div>`;
      }
      const target = Number(line.target) || 0;
      const got = Number(line.got) || 0;
      const ok = line.ok !== false && target === got;
      html += `<div class="trans-row${ok ? '' : ' mismatch'}" data-line-idx="${esc(lineIdx)}" data-direction="${esc(dir)}" data-target="${target}">`;
      html += `<div class="trans-src">${esc(line.src || '')}</div>`;
      html += `<div class="trans-out"><input class="out-edit" type="text" value="${esc(line.out || '')}" aria-label="第 ${idx + 1} 行初譯" data-original="${esc(line.out || '')}"></div>`;
      html += `<div class="trans-target">${target || '—'}</div>`;
      html += `<div class="trans-got"><span class="got-num">${got || '—'}</span>${ok ? '<span class="ok-mark" title="符合">○</span>' : '<span class="mismatch-badge">字數不符</span>'}</div>`;
      html += '</div>';
    });
    html += '</div>';

    if (result.rhyme) {
      html += `<div class="result-notes"><p><strong>韻腳</strong>：<span class="rhyme-caution">模型建議（待核對）</span>${esc(typeof result.rhyme === 'string' ? result.rhyme : JSON.stringify(result.rhyme))}</p></div>`;
    }
    if (result.notes) {
      const notes = Array.isArray(result.notes) ? result.notes : [result.notes];
      html += '<div class="result-notes">';
      for (const n of notes) {
        if (!n) continue;
        html += `<p><strong>校譯提示</strong>：${esc(typeof n === 'string' ? n : JSON.stringify(n))}</p>`;
      }
      html += '</div>';
    }

    html += '<div class="result-actions">';
    html += '<button type="button" class="btn btn-primary" id="copy-draft">複製初譯</button>';
    html += '<button type="button" class="btn btn-secondary" id="copy-compare">複製對照</button>';
    html += '</div>';

    html += '<details class="refs-details"><summary>參考資料</summary>';
    html += '<div class="refs-section"><h3>語料庫相似句</h3>';
    if (meta.refs && meta.refs.length) {
      html += '<ul class="ref-list">';
      for (const ref of meta.refs) {
        html += '<li class="ref-item">';
        html += `<div class="ref-en">${esc(ref.en || '')}</div>`;
        html += `<div>${esc(ref.zh || '')}</div>`;
        html += `<div class="ref-meta">${ref.h ? `<a href="#/hymn/${esc(ref.h)}">${esc(ref.hymn || ref.h)}</a>` : esc(ref.hymn || '')}</div>`;
        html += '</li>';
      }
      html += '</ul>';
    } else {
      html += '<p class="muted small">目前沒有找到相近的語料句。</p>';
    }
    html += '</div>';

    html += '<div class="refs-section"><h3>Isaiah 定稿範例</h3>';
    const isaiahRefs = Array.isArray(result.isaiah_refs) ? result.isaiah_refs : [];
    if (isaiahRefs.length) {
      html += '<ul class="isaiah-ref-list">';
      for (const ref of isaiahRefs) {
        html += '<li class="ref-item">';
        if (ref.title) html += `<div class="ref-meta">${esc(ref.title)}</div>`;
        if (ref.en) html += `<div class="ref-en">${esc(ref.en)}</div>`;
        if (ref.zh) html += `<div>${esc(ref.zh)}</div>`;
        html += '</li>';
      }
      html += '</ul>';
    } else {
      html += '<p class="muted small">本次沒有回傳定稿範例。</p>';
    }
    html += '</div></details>';

    html += '<details class="prompt-details" id="prompt-box"><summary>本次使用的提示詞</summary><pre class="prompt-pre" id="prompt-pre"></pre></details>';
    box.innerHTML = html;

    const promptPre = document.getElementById('prompt-pre');
    if (promptPre) promptPre.textContent = meta.prompt || '';

    box.querySelectorAll('.out-edit').forEach(input => {
      input.addEventListener('input', () => {
        const row = input.closest('.trans-row');
        if (!row) return;
        const target = Number(row.dataset.target) || 0;
        const dir2 = row.dataset.direction;
        const val = input.value;
        const got = dir2 === 'en->zh' ? countCjk(val) : countEnglishSyllables(val);
        const ok = target === got;
        row.classList.toggle('mismatch', !ok);
        const gotNum = row.querySelector('.got-num');
        if (gotNum) gotNum.textContent = got || '—';
        const badge = row.querySelector('.mismatch-badge, .ok-mark');
        if (badge) {
          if (ok) {
            badge.className = 'ok-mark';
            badge.title = '符合';
            badge.textContent = '○';
          } else {
            badge.className = 'mismatch-badge';
            badge.removeAttribute('title');
            badge.textContent = '字數不符';
          }
        }
      });
    });

    const copyDraft = document.getElementById('copy-draft');
    if (copyDraft) {
      copyDraft.addEventListener('click', async () => {
        const rows = Array.from(box.querySelectorAll('.trans-row'));
        const parts = [];
        const startSet = starts;
        rows.forEach((row, idx) => {
          const lineIdx = Number(row.dataset.lineIdx);
          if (startSet.has(lineIdx) && idx !== 0) parts.push('');
          const input = row.querySelector('.out-edit');
          parts.push(input ? input.value : '');
        });
        const ok = await copyToClipboard(parts.join('\n'));
        copyDraft.textContent = ok ? '已複製初譯' : '複製失敗，請手動選取';
        setTimeout(() => { copyDraft.textContent = '複製初譯'; }, 1800);
      });
    }

    const copyCompare = document.getElementById('copy-compare');
    if (copyCompare) {
      copyCompare.addEventListener('click', async () => {
        const rows = Array.from(box.querySelectorAll('.trans-row'));
        const parts = rows.map(row => {
          const src = row.querySelector('.trans-src');
          const input = row.querySelector('.out-edit');
          return `${src ? src.textContent : ''}\t${input ? input.value : ''}`;
        });
        const ok = await copyToClipboard(parts.join('\n'));
        copyCompare.textContent = ok ? '已複製對照' : '複製失敗，請手動選取';
        setTimeout(() => { copyCompare.textContent = '複製對照'; }, 1800);
      });
    }
  }

  function renderHome() {
    setTitle('詩歌初譯');
    setActiveNav('home');
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">詩歌初譯</p>
        <h1>把一首詩歌，譯成可唱的初稿</h1>
        <p class="hero-intro">貼上一首詩歌（中文或英文），自動判斷翻譯方向，參考語料庫產生可唱的初譯稿；每行字數／音節盡量與原文相同，或依你輸入的音符數。<a class="guide-intro-link" href="#/guide">使用教學</a></p>
      </section>

      <section class="card tool-card">
        <div class="tool-field">
          <label for="hymn-text">詩歌原文</label>
          <textarea id="hymn-text" class="hymn-input" placeholder="在此貼上詩歌。空行代表新的一節。&#10;&#10;O Jesus Christ, grow Thou in me,&#10;And all things else recede;..."></textarea>
        </div>

        <div class="trans-controls">
          <div class="filter-field">
            <label for="trans-direction">翻譯方向</label>
            <select id="trans-direction">
              <option value="auto">自動判斷</option>
              <option value="en->zh">英譯中</option>
              <option value="zh->en">中譯英</option>
            </select>
          </div>
          <div class="filter-field grow">
            <label for="note-counts">每行音符數（選填）</label>
            <input id="note-counts" type="text" inputmode="numeric" placeholder="例如 8,6,8,6；留空則用原文音節／字數">
          </div>
        </div>

        <p class="tool-hint" id="trans-hint">貼上詩歌後，會自動偵測方向與行數。</p>
        <div class="source-preview" id="source-preview" hidden></div>

        <div class="notice-box offline-notice" id="offline-notice" role="status" hidden>離線時無法產生初譯，可用「只複製提示詞」</div>

        <div class="tool-actions">
          <button type="button" class="btn btn-primary" id="generate-btn">產生初譯</button>
          <button type="button" class="btn btn-secondary" id="prompt-btn">只複製提示詞</button>
        </div>
        <div class="gen-status" id="gen-status" role="status"></div>
        <div id="trans-result"></div>
      </section>

      <div class="section-ornament"><span>其他工具</span></div>
      <div class="quick-grid">
        <a class="quick-card" href="#/search"><h3>搜尋</h3><p>用關鍵詞（可交集、聯集、排除）與字數、音節條件，找到詩歌中的對應行。</p></a>
        <a class="quick-card" href="#/hymns"><h3>詩歌目錄</h3><p>依分類瀏覽中英詩歌，查看逐行對照與註解。</p></a>
        <a class="quick-card" href="#/rhyme"><h3>韻腳檢索</h3><p>查主恢復詩歌常用韻腳，或一般華語韻腳。</p></a>
        <a class="quick-card" href="#/bible"><h3>恢復本經文</h3><p>查考恢復本聖經，對照英文經文。</p></a>
      </div>
    `;

    const ta = document.getElementById('hymn-text');
    const dirSel = document.getElementById('trans-direction');
    const countsInput = document.getElementById('note-counts');
    const hint = document.getElementById('trans-hint');
    const preview = document.getElementById('source-preview');
    const status = document.getElementById('gen-status');
    const resultBox = document.getElementById('trans-result');
    const generateBtn = document.getElementById('generate-btn');
    const promptBtn = document.getElementById('prompt-btn');

    const state = {
      refs: [],
      prompt: '',
      result: null,
      stanzaStarts: [],
      abort: null,
      busy: false
    };

    function currentDirection() {
      return dirSel.value === 'auto' ? detectDirection(ta.value) : dirSel.value;
    }

    function refresh() {
      const text = ta.value;
      const detected = detectDirection(text);
      const content = translationContentLines(text);
      const dir = dirSel.value === 'auto' ? detected : dirSel.value;
      const counts = parseCountsInput(countsInput.value);

      let msg = '';
      if (!text.trim()) {
        msg = '貼上詩歌後，會自動偵測方向與行數。';
      } else {
        msg = `偵測：${directionLabel(detected)}，共 ${content.length} 行`;
        if (dirSel.value !== 'auto') msg = `採用：${directionLabel(dirSel.value)}，共 ${content.length} 行`;
        if (counts.error) msg += `｜${counts.error}`;
        else if (counts.values) {
          msg += counts.values.length === content.length
            ? `｜音符數 ${counts.values.length} 個，與行數相符`
            : `｜音符數 ${counts.values.length} 個，與 ${content.length} 行不符`;
        }
      }
      hint.innerHTML = esc(msg).replace(/偵測：([^，]+)/, '偵測：<strong>$1</strong>');
      hint.classList.toggle('error-text', Boolean(counts.error));

      if (!content.length) {
        preview.hidden = true;
        preview.innerHTML = '';
        return;
      }

      preview.hidden = false;
      let html = `<div class="source-preview-head">逐行原文與${dir === 'en->zh' ? '音節' : '字數'}</div>`;
      content.forEach((line, idx) => {
        const count = targetCountForLine(line, dir);
        html += `<div class="source-line"><span class="source-line-no">${idx + 1}</span><span class="source-line-text">${esc(line)}</span><span class="source-count">${count || '—'}</span></div>`;
      });
      preview.innerHTML = html;
    }

    ta.addEventListener('input', refresh);
    dirSel.addEventListener('change', refresh);
    countsInput.addEventListener('input', refresh);

    function syncOfflineNotice() {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const notice = document.getElementById('offline-notice');
      if (notice) notice.hidden = !offline;
      if (!state.busy) {
        generateBtn.disabled = offline;
      }
    }

    function setBusy(busy) {
      state.busy = busy;
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      generateBtn.disabled = busy || offline;
      promptBtn.disabled = busy;
      dirSel.disabled = busy;
    }

    async function makePrompt() {
      const text = ta.value.trim();
      if (!text) {
        status.textContent = '請先貼上詩歌原文。';
        return null;
      }
      const counts = parseCountsInput(countsInput.value);
      if (counts.error) {
        status.textContent = counts.error;
        return null;
      }
      const content = translationContentLines(text);
      if (counts.values && counts.values.length !== content.length) {
        status.textContent = `音符數有 ${counts.values.length} 個，但原文有 ${content.length} 行；請調整後再試。`;
        return null;
      }
      const dir = currentDirection();
      if (!dir) {
        status.textContent = '無法判斷翻譯方向，請改選「英譯中」或「中譯英」。';
        return null;
      }
      status.innerHTML = '<span class="spinner"></span>正在檢索語料庫並整理提示詞…';
      const built = await buildPromptForText(text, dir, counts.values);
      state.refs = built.refs;
      state.prompt = built.prompt;
      return built;
    }

    promptBtn.addEventListener('click', async () => {
      if (state.busy) return;
      setBusy(true);
      try {
        const built = await makePrompt();
        if (!built) return;
        const ok = await copyToClipboard(built.prompt);
        status.textContent = ok ? '提示詞已複製到剪貼簿。' : '無法自動複製，請從下方提示詞手動選取。';
        resultBox.innerHTML = `<div class="section-ornament"><span>提示詞</span></div><details class="prompt-details" open><summary>已整理的完整提示詞</summary><textarea class="prompt-fallback visible" readonly>${esc(built.prompt)}</textarea></details>`;
      } catch (err) {
        status.textContent = '整理提示詞時發生錯誤：' + (err && err.message ? err.message : String(err));
      } finally {
        setBusy(false);
      }
    });

    generateBtn.addEventListener('click', async () => {
      if (state.busy) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        status.textContent = '離線時無法產生初譯，可用「只複製提示詞」';
        syncOfflineNotice();
        return;
      }
      const text = ta.value.trim();
      if (!text) {
        status.textContent = '請先貼上詩歌原文。';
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
        status.textContent = `音符數有 ${counts.values.length} 個，但原文有 ${content.length} 行；請調整後再試。`;
        countsInput.focus();
        return;
      }

      setBusy(true);
      state.stanzaStarts = stanzaStartsFromText(text);
      const dir = currentDirection();
      if (!dir) {
        status.textContent = '無法判斷翻譯方向，請改選「英譯中」或「中譯英」。';
        setBusy(false);
        return;
      }

      const started = Date.now();
      let timer = null;
      let abort = null;
      try {
        status.innerHTML = '<span class="spinner"></span>正在檢索語料庫…';
        const built = await buildPromptForText(text, dir, counts.values);
        state.refs = built.refs;
        state.prompt = built.prompt;

        const refs = built.refs.map(ref => ({
          en: ref.en,
          zh: ref.zh,
          hymn: ref.hymn || ''
        }));

        const payload = { text, direction: dirSel.value, refs };
        if (counts.values) payload.counts = counts.values;

        abort = new AbortController();
        state.abort = abort;
        const timeoutId = setTimeout(() => abort.abort(), 150000);
        timer = setInterval(() => {
          const sec = Math.floor((Date.now() - started) / 1000);
          status.innerHTML = `<span class="spinner"></span>正在參考語料庫產生初譯，約需 10–60 秒…（${sec} 秒）`;
        }, 1000);
        status.innerHTML = '<span class="spinner"></span>正在參考語料庫產生初譯，約需 10–60 秒…（0 秒）';

        const res = await fetch(`${API_BASE}/api/translate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: abort.signal
        });
        clearTimeout(timeoutId);

        let data = null;
        try {
          data = await res.json();
        } catch (_) {
          data = null;
        }

        if (!res.ok) {
          const msg = data && data.error ? data.error : '生成服務暫時無法使用';
          throw new Error(msg);
        }
        if (!data || !Array.isArray(data.lines)) {
          throw new Error('生成服務回傳格式不完整，請稍後再試。');
        }

        state.result = data;
        const elapsed = ((Date.now() - started) / 1000).toFixed(1);
        status.textContent = `完成，共 ${data.lines.length} 行（${elapsed} 秒）。`;
        renderTranslationResult(data, {
          direction: dir,
          refs: state.refs,
          prompt: state.prompt,
          stanzaStarts: state.stanzaStarts
        });
        const resultEl = document.getElementById('trans-result');
        if (resultEl) resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) {
        if (err && err.name === 'AbortError') {
          status.textContent = '生成逾時（150 秒）。可先按「只複製提示詞」，把提示詞貼到其他工具使用。';
        } else {
          const msg = err && err.message ? err.message : '生成服務暫時無法使用';
          status.textContent = `${msg}。可先按「只複製提示詞」，把提示詞貼到其他工具使用。`;
        }
      } finally {
        if (timer) clearInterval(timer);
        state.abort = null;
        setBusy(false);
      }
    });

    refresh();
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

  function renderSearch() {
    setTitle('搜尋');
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

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">搜尋</p>
        <h1>在詩歌裏尋找一句話</h1>
        <p class="hero-intro">同時搜尋中文與英文詩歌行，支援交集、聯集、排除、完整詞組與英文字首查詢。</p>
      </section>

      <section class="card">
        <div class="tool-field">
          <label for="search-q">搜尋詞</label>
          <input id="search-q" type="search" class="search-input" placeholder="例如：恩典 平安、恩典 OR 慈愛、&quot;the Lord&quot;、grac*" value="${esc(initial.q)}" autocomplete="off">
        </div>
        <p class="search-help">空格或 AND：同時包含（恩典 平安）｜OR 或 ｜：任一（恩典 OR 慈愛）｜-詞 或 NOT 詞：排除（恩典 -平安）｜"引號"：完整詞組（"the Lord"）｜英文字尾加 * 可查字首（grac*）</p>

        <div class="filter-bar">
          <div class="filter-field">
            <label for="search-scope">搜尋範圍</label>
            <select id="search-scope">
              <option value="both">中英皆搜</option>
              <option value="zh">僅中文</option>
              <option value="en">僅英文</option>
            </select>
          </div>
          <div class="filter-field">
            <label for="search-zh">中文字數</label>
            <input id="search-zh" type="text" inputmode="numeric" placeholder="n 或 n-m" value="${esc(initial.zh)}">
          </div>
          <div class="filter-field">
            <label for="search-en">英文音節</label>
            <input id="search-en" type="text" inputmode="numeric" placeholder="n 或 n-m" value="${esc(initial.en)}">
          </div>
          <div class="filter-field">
            <label for="search-align">對齊來源</label>
            <select id="search-align">
              <option value="all">全部</option>
              <option value="aligned">只看逐行對齊</option>
              <option value="fuzzy">含模糊對齊</option>
            </select>
          </div>
          <div class="filter-field">
            <label for="search-dir">翻譯方向</label>
            <select id="search-dir">
              <option value="all">全部</option>
              <option value="en->zh">英譯中</option>
              <option value="zh->en">中譯英</option>
              <option value="unknown">方向未定</option>
            </select>
          </div>
        </div>

        <div class="result-summary" id="search-summary"></div>
        <div id="search-title-matches"></div>
        <div id="search-results"></div>
        <div class="result-actions" id="search-more-wrap" hidden>
          <button type="button" class="btn btn-secondary" id="search-more">顯示更多</button>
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

    function runSearch() {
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
        summaryEl.textContent = '輸入關鍵詞，或設定字數／音節條件後開始搜尋。';
        titlesEl.innerHTML = '';
        resultsEl.innerHTML = '';
        moreWrap.hidden = true;
        return;
      }

      const filtered = [];
      const allLines = state.lines.items;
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

      if (token !== state.token) return;
      state.filtered = filtered;
      state.shown = Math.min(state.pageSize, filtered.length);

      summaryEl.innerHTML = `找到 <strong>${fmtNum(filtered.length)}</strong> 行`;
      if (zhRange) summaryEl.innerHTML += `｜中文字數 ${esc(form.zh)}`;
      if (enRange) summaryEl.innerHTML += `｜英文音節 ${esc(form.en)}`;

      const titleMatches = hymnTitleMatches(parsed, state.hymns);
      if (titleMatches.length) {
        let th = '<div class="title-matches"><div class="title-matches-box"><h2>詩歌標題符合</h2><div class="title-match-list">';
        for (const item of titleMatches) {
          th += `<a class="badge" href="#/hymn/${esc(item.key)}">${esc(item.zh_title || item.en_title || item.key)}</a>`;
        }
        th += '</div></div></div>';
        titlesEl.innerHTML = th;
      } else {
        titlesEl.innerHTML = '';
      }

      renderResults();
    }

    function renderResults() {
      const list = state.filtered.slice(0, state.shown);
      if (!list.length) {
        resultsEl.innerHTML = '<div class="empty-state">沒有符合的詩歌行。可試試減少關鍵詞、放寬字數範圍，或改用 OR。</div>';
        moreWrap.hidden = true;
        return;
      }

      let html = '<div class="result-list">';
      for (const item of list) {
        const hymn = state.hymns.items[item.h];
        const zhHtml = highlightSearchText(item.zh, state.parsed, 'zh');
        const enHtml = highlightSearchText(item.en, state.parsed, 'en');
        const title = hymn ? (hymn.zh_title || hymn.en_title || hymn.key) : '';
        const key = hymn ? hymn.key : '';
        html += '<div class="result-item">';
        html += '<div class="result-lines">';
        html += `<div class="result-zh">${zhHtml}</div>`;
        html += `<div class="result-en">${enHtml}</div>`;
        html += '</div>';
        html += '<div class="result-meta">';
        if (key) html += `<a href="#/hymn/${esc(key)}">${esc(title)}</a>`;
        else html += esc(title);
        html += ` <span class="muted">· ${esc(formatStanzaLabel(item.s))} · 第 ${esc(item.n)} 行</span>`;
        html += `<span class="badge badge-count">${esc(item.zc)} 字 / ${esc(item.es)} 音節</span>`;
        if (item.src !== 'p') html += '<span class="badge badge-fuzzy">模糊對齊</span>';
        html += '</div></div>';
      }
      html += '</div>';
      resultsEl.innerHTML = html;
      moreWrap.hidden = state.shown >= state.filtered.length;
    }

    moreBtn.addEventListener('click', () => {
      state.shown = Math.min(state.shown + state.pageSize, state.filtered.length);
      renderResults();
    });

    function schedule() {
      clearTimeout(state.timer);
      state.timer = setTimeout(runSearch, 250);
    }

    [qEl, zhEl, enEl].forEach(el => el.addEventListener('input', schedule));
    [scopeEl, alignEl, dirEl].forEach(el => el.addEventListener('change', runSearch));

    summaryEl.textContent = '正在載入搜尋資料…';
    (async () => {
      try {
        const [lines, hymns] = await Promise.all([loadLines(), loadHymns()]);
        state.lines = lines;
        state.hymns = hymns;
        if (!appEl.contains(qEl)) return;
        runSearch();
      } catch (err) {
        if (!appEl.contains(qEl)) return;
        summaryEl.textContent = '';
        resultsEl.innerHTML = `<div class="empty-state">搜尋資料載入失敗：${esc(err && err.message ? err.message : String(err))}</div>`;
      }
    })();
  }

  function renderHymns() {
    setTitle('詩歌目錄');
    setActiveNav('hymns');
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">詩歌目錄</p>
        <h1>按卷瀏覽中英詩歌</h1>
        <p class="hero-intro">共收錄一千餘首詩歌，可依標題、編號、分類與翻譯方向篩選；點入可看逐行對照與翻譯註解。</p>
      </section>
      <section class="card">
        <div class="filter-bar">
          <div class="filter-field grow">
            <label for="hymns-q">標題或編號</label>
            <input id="hymns-q" type="search" placeholder="例如：恩典、h/395、ch/298" autocomplete="off">
          </div>
          <div class="filter-field grow">
            <label for="hymns-cat">分類</label>
            <select id="hymns-cat"><option value="">全部分類</option></select>
          </div>
          <div class="filter-field">
            <label for="hymns-dir">翻譯方向</label>
            <select id="hymns-dir">
              <option value="all">全部</option>
              <option value="en->zh">英譯中</option>
              <option value="zh->en">中譯英</option>
              <option value="unknown">方向未定</option>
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
      summaryEl.innerHTML = `共 <strong>${fmtNum(total)}</strong> 首${total !== state.hymns.items.length ? `（全部 ${fmtNum(state.hymns.items.length)} 首）` : ''}`;

      if (!pageItems.length) {
        listEl.innerHTML = '<div class="empty-state">沒有符合的詩歌，請調整篩選條件。</div>';
        pagEl.innerHTML = '';
        return;
      }

      let html = '<div class="result-list">';
      for (const item of pageItems) {
        html += '<div class="result-item">';
        html += '<div class="result-lines">';
        html += `<div class="result-zh"><a href="#/hymn/${esc(item.key)}">${esc(item.zh_title || item.key)}</a></div>`;
        html += `<div class="result-en">${esc(item.en_title || '')}</div>`;
        html += '</div>';
        html += '<div class="result-meta">';
        html += `<span class="badge badge-count">${esc(item.zh_id || '')}</span>`;
        html += `<span class="badge badge-count">${esc(item.en_id || '')}</span>`;
        if (item.category) html += `<span>${esc(item.category)}</span>`;
        html += directionBadge(item.direction || 'unknown');
        html += `<span class="muted">${esc(item.n_stanzas || 0)} 節</span>`;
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
        <button type="button" class="btn btn-secondary" id="hymns-prev" ${state.page === 0 ? 'disabled' : ''}>上一頁</button>
        <span class="muted">第 ${state.page + 1} / ${pages} 頁</span>
        <button type="button" class="btn btn-secondary" id="hymns-next" ${state.page >= pages - 1 ? 'disabled' : ''}>下一頁</button>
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
        catEl.innerHTML = '<option value="">全部分類</option>' + categories.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
        apply();
      } catch (err) {
        showError('詩歌目錄載入失敗：' + (err && err.message ? err.message : String(err)));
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
      html += `<div class="ann-kind">${esc(ANN_KIND_LABELS[kind] || kind)}</div>`;
      html += '<ul class="ann-list">';
      for (const ann of byKind.get(kind)) {
        html += '<li class="ann-item">';
        const pair = [ann.en, ann.zh].filter(Boolean).join(' → ');
        if (pair) html += `<div class="ann-pair">${esc(pair)}</div>`;
        if (ann.note) html += `<div class="ann-note">${esc(ann.note)}</div>`;
        if (ann.ref) html += `<span class="ann-ref">經文出處：${esc(ann.ref)}</span>`;
        html += '</li>';
      }
      html += '</ul></div>';
    }
    return html;
  }

  async function renderHymnDetail(key) {
    setTitle('詩歌');
    setActiveNav('hymns');
    showLoading();
    let hymns = null;
    let hymn = null;
    try {
      hymns = await loadHymns();
      hymn = await fetchJson(`data/hymn/${encodeURIComponent(key)}.json`);
    } catch (err) {
      appEl.innerHTML = `<div class="empty-state">找不到這首詩歌（${esc(key)}）。<a href="#/hymns">回到詩歌目錄</a></div>`;
      return;
    }

    const idx = hymns.items.findIndex(x => x.key === key);
    const meta = idx >= 0 ? hymns.items[idx] : {};
    const prev = idx > 0 ? hymns.items[idx - 1] : null;
    const next = idx >= 0 && idx < hymns.items.length - 1 ? hymns.items[idx + 1] : null;

    const zhTitle = meta.zh_title || hymn.zh_id || key;
    const enTitle = meta.en_title || hymn.en_id || '';
    setTitle(zhTitle);

    let html = '<section class="hymn-header">';
    html += `<h1 class="hymn-title-zh">${esc(zhTitle)}</h1>`;
    if (enTitle) html += `<p class="hymn-title-en">${esc(enTitle)}</p>`;
    html += '<div class="meta-list">';
    if (meta.zh_id) html += `<span>${esc(meta.zh_id)}</span>`;
    if (meta.en_id) html += `<span>${esc(meta.en_id)}</span>`;
    if (meta.meter) html += `<span>${esc(meta.meter)}</span>`;
    if (meta.category) html += `<span>${esc(meta.category)}</span>`;
    html += directionBadge(meta.direction || 'unknown');
    html += `<span>${esc((hymn.stanzas || []).length)} 節</span>`;
    html += '</div>';
    html += '<div class="hymn-links">';
    if (meta.zh_url) html += `<a class="btn btn-secondary" href="${esc(meta.zh_url)}" target="_blank" rel="noopener">hymnal.net 中文</a>`;
    if (meta.en_url) html += `<a class="btn btn-secondary" href="${esc(meta.en_url)}" target="_blank" rel="noopener">hymnal.net 英文</a>`;
    html += '<a class="btn btn-secondary" href="#/hymns">回目錄</a>';
    html += '</div>';
    if (meta.zh_credit || meta.en_credit) {
      html += `<p class="credit-line muted small">${esc([meta.zh_credit, meta.en_credit].filter(Boolean).join('｜'))}</p>`;
    }
    html += '</section>';

    const anns = Array.isArray(hymn.ann) ? hymn.ann : [];
    const stanzas = Array.isArray(hymn.stanzas) ? hymn.stanzas : [];

    for (const stanza of stanzas) {
      html += '<section class="stanza-card">';
      html += `<div class="stanza-label">${esc(formatStanzaLabel(stanza.s))}</div>`;
      if (stanza.aligned) {
        const en = stanza.en || [];
        const zh = stanza.zh || [];
        const n = Math.max(en.length, zh.length);
        html += '<div class="bilingual-rows">';
        for (let i = 0; i < n; i++) {
          html += '<div class="bilingual-row">';
          html += `<div class="bilingual-cell"><span class="line-text">${esc(zh[i] || '')}</span><span class="line-count">${countCjk(zh[i] || '') || ''}</span></div>`;
          html += `<div class="bilingual-cell"><span class="line-text">${esc(en[i] || '')}</span><span class="line-count">${countEnglishSyllables(en[i] || '') || ''}</span></div>`;
          html += '</div>';
        }
        html += '</div>';
      } else {
        const en = stanza.en || [];
        const zh = stanza.zh || [];
        html += '<div class="unaligned-grid">';
        html += '<div><div class="unaligned-col-title">中文</div>';
        for (const line of zh) {
          html += `<div class="unaligned-line"><span class="line-text">${esc(line)}</span><span class="line-count">${countCjk(line)}</span></div>`;
        }
        html += '</div><div><div class="unaligned-col-title">English</div>';
        for (const line of en) {
          html += `<div class="unaligned-line"><span class="line-text">${esc(line)}</span><span class="line-count">${countEnglishSyllables(line)}</span></div>`;
        }
        html += '</div></div>';
      }

      const stanzaAnns = anns.filter(a => String(a.s) === String(stanza.s));
      if (stanzaAnns.length) {
        html += `<details class="ann-details"><summary>翻譯註解（${stanzaAnns.length}）</summary>${renderAnnGroup(stanzaAnns)}</details>`;
      }
      html += '</section>';
    }

    html += '<div class="hymn-nav">';
    html += prev ? `<a class="btn btn-secondary" href="#/hymn/${esc(prev.key)}">上一首：${esc(prev.zh_title || prev.key)}</a>` : '<span></span>';
    html += next ? `<a class="btn btn-secondary" href="#/hymn/${esc(next.key)}">下一首：${esc(next.zh_title || next.key)}</a>` : '<span></span>';
    html += '</div>';

    appEl.innerHTML = html;
    window.scrollTo({ top: 0 });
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
    const w = String(word || '').trim();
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
            <label for="rg-word">查字或詞</label>
            <input id="rg-word" type="text" placeholder="例如：光、榮耀、生命" autocomplete="off">
          </div>
          <button type="button" class="btn btn-secondary" id="rg-lookup-btn">查韻腳</button>
        </div>
        <div class="rhyme-lookup-status" id="rg-status"></div>

        <div class="rhyme-picker">
          <div class="picker-row">
            <span class="picker-label">介音</span>
            <div class="seg-buttons" id="rg-medials">
              <button type="button" class="seg-btn active" data-medial="">無</button>
              <button type="button" class="seg-btn" data-medial="ㄧ">ㄧ</button>
              <button type="button" class="seg-btn" data-medial="ㄨ">ㄨ</button>
              <button type="button" class="seg-btn" data-medial="ㄩ">ㄩ</button>
            </div>
          </div>
          <div class="picker-row">
            <span class="picker-label">韻母</span>
            <div class="seg-buttons" id="rg-finals">
              <button type="button" class="seg-btn active" data-final="">無</button>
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
              <label for="rg-tone">聲調（末字）</label>
              <select id="rg-tone">
                <option value="">全部</option>
                <option value="1">一聲</option>
                <option value="2">二聲</option>
                <option value="3">三聲</option>
                <option value="4">四聲</option>
                <option value="5">輕聲</option>
              </select>
            </div>
            <div class="filter-field">
              <label for="rg-initial">聲母（末字）</label>
              <select id="rg-initial">
                <option value="">全部</option>
                <option value="ㄅ">ㄅ</option><option value="ㄆ">ㄆ</option><option value="ㄇ">ㄇ</option><option value="ㄈ">ㄈ</option>
                <option value="ㄉ">ㄉ</option><option value="ㄊ">ㄊ</option><option value="ㄋ">ㄋ</option><option value="ㄌ">ㄌ</option>
                <option value="ㄍ">ㄍ</option><option value="ㄎ">ㄎ</option><option value="ㄏ">ㄏ</option>
                <option value="ㄐ">ㄐ</option><option value="ㄑ">ㄑ</option><option value="ㄒ">ㄒ</option>
                <option value="ㄓ">ㄓ</option><option value="ㄔ">ㄔ</option><option value="ㄕ">ㄕ</option><option value="ㄖ">ㄖ</option>
                <option value="ㄗ">ㄗ</option><option value="ㄘ">ㄘ</option><option value="ㄙ">ㄙ</option>
              </select>
            </div>
            <div class="filter-field">
              <label for="rg-length">字數</label>
              <select id="rg-length">
                <option value="">全部</option>
                <option value="1">1 字</option>
                <option value="2">2 字</option>
                <option value="3">3 字</option>
                <option value="4">4 字</option>
                <option value="5">5 字以上</option>
              </select>
            </div>
            <div class="filter-field">
              <label for="rg-double">雙押</label>
              <label class="small"><input id="rg-double" type="checkbox" disabled> 末兩字同韻</label>
            </div>
          </div>
        </div>

        <div class="rhyme-summary" id="rg-summary">選介音、韻母，或輸入字詞後按「查韻腳」。</div>
        <div class="rhyme-chips" id="rg-chips"></div>
        <div class="result-actions" id="rg-more-wrap" hidden>
          <button type="button" class="btn btn-secondary" id="rg-more">顯示更多</button>
        </div>

        <div class="credit-line">
          <p><a href="https://infoqme.com/yung/" target="_blank" rel="noopener">韻腳大師</a>未提供可重製授權，本站以連結整合；本地一般韻腳改用 MIT 授權 McBopomofo 詞庫。</p>
        </div>
      </div>
    `;
  }

  function renderRhyme(params) {
    setTitle('韻腳');
    setActiveNav('rhyme');
    const initialMode = params && params.get('mode') === 'general' ? 'general' : 'priority';
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">韻腳</p>
        <h1>為詩歌找一個自然的韻</h1>
        <p class="hero-intro">先查主恢復詩歌常用韻腳，再查一般華語韻腳；可依介音、韻母、聲調、聲母與字數篩選。</p>
      </section>
      <section class="card">
        <div class="rhyme-mode-tabs" id="rhyme-mode-tabs">
          <button type="button" class="rhyme-mode-tab active" data-mode="priority">主恢復詩歌常用韻腳</button>
          <button type="button" class="rhyme-mode-tab" data-mode="general">一般韻腳檢索</button>
        </div>
        <div id="rhyme-priority-panel">
          <div class="loading">載入韻腳資料…</div>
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
        priorityPanel.innerHTML = '<div class="empty-state">目前沒有常用韻腳資料。</div>';
        return;
      }
      if (!pState.group || !groups.some(g => g.g === pState.group)) pState.group = groups[0].g;
      const group = groups.find(g => g.g === pState.group) || groups[0];

      let html = '<p class="rhyme-summary">優先參考主恢復詩歌語料中的用韻；括號數字為語料標記（節次或次數），空白表示未標註。</p>';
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
        priorityPanel.innerHTML = `<div class="empty-state">常用韻腳資料載入失敗：${esc(err && err.message ? err.message : String(err))}</div>`;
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
        summaryEl.textContent = '一般韻腳資料尚未載入。';
        chipsEl.innerHTML = '';
        moreWrap.hidden = true;
        return;
      }
      const entry = (gState.index.keys || []).find(k => k.key === key);
      if (!entry) {
        gState.rows = [];
        summaryEl.textContent = `索引中沒有「${key}」這個韻母組合。`;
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
        summaryEl.textContent = '韻腳資料載入失敗：' + (err && err.message ? err.message : String(err));
        chipsEl.innerHTML = '';
        moreWrap.hidden = true;
      }
    }

    function renderGeneralResults() {
      const total = gState.rows.length;
      const list = gState.rows.slice(0, gState.shown);
      summaryEl.textContent = `韻母 ${gState.key}｜找到 ${fmtNum(total)} 個字詞${gState.reading ? `｜讀音 ${gState.reading}` : ''}`;
      if (!list.length) {
        chipsEl.innerHTML = '<div class="empty-state">沒有符合條件的字詞，可放寬聲調、聲母或字數。</div>';
        moreWrap.hidden = true;
        return;
      }
      let html = '';
      for (const row of list) {
        const readings = Array.from(row.readings).join('、');
        html += `<span class="rhyme-chip rg-chip" title="${esc(readings)}">${esc(row.word)}<sup>${fmtNum(row.freq)}</sup></span>`;
      }
      chipsEl.innerHTML = html;
      moreWrap.hidden = gState.shown >= total;
    }

    async function lookupWord() {
      const word = wordEl.value.trim();
      if (!word) {
        setStatus('請先輸入一個字或詞。');
        return;
      }
      const token = ++gState.lookupToken;
      setStatus('正在查讀音…');
      try {
        const reading = await findGeneralReadingForWord(word);
        if (token !== gState.lookupToken) return;
        if (!reading) {
          gState.reading = '';
          setStatus(`查不到「${word}」的讀音；仍可手動選介音與韻母。`);
          setDoubleAvailability();
          await applyGeneral();
          return;
        }
        gState.reading = reading;
        syncPickerFromReading(reading);
        setDoubleAvailability();
        setStatus(`讀音：${reading}`);
        await applyGeneral();
      } catch (err) {
        if (token !== gState.lookupToken) return;
        setStatus('讀音查詢失敗：' + (err && err.message ? err.message : String(err)));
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
        setStatus('雙押需要先輸入至少兩個字的詞，並查到讀音。');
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
        setStatus('可輸入字詞查讀音，或直接選介音、韻母。');
        await applyGeneral();
      } catch (err) {
        if (!appEl.contains(wordEl)) return;
        setStatus('一般韻腳資料尚未建立或載入失敗。');
        summaryEl.textContent = '一般韻腳資料尚未建立；常用韻腳仍可使用。';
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
      chapter: Number(params.get('ch') || params.get('chapter') || parts[1] || 1)
    };
  }

  async function renderBible() {
    setTitle('恢復本');
    setActiveNav('bible');
    showLoading();
    let books;
    try {
      books = await loadBooks();
    } catch (err) {
      showError('聖經目錄載入失敗：' + (err && err.message ? err.message : String(err)));
      return;
    }
    if (!Array.isArray(books) || !books.length) {
      showError('聖經目錄格式不正確。');
      return;
    }

    let { book, chapter } = bibleParamsFromHash();
    if (!books.some(b => b.b === book)) book = books[0].b;
    const bookInfo = books.find(b => b.b === book) || books[0];
    if (!Number.isFinite(chapter) || chapter < 1) chapter = 1;
    if (chapter > bookInfo.chapters) chapter = bookInfo.chapters;

    const ot = books.filter(b => b.t === 'OT');
    const nt = books.filter(b => b.t === 'NT');

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">恢復本聖經</p>
        <h1>中英對照讀經</h1>
        <p class="hero-intro">選擇書卷與章，逐節對照中文恢復本與英文經文。</p>
      </section>
      <section class="card">
        <div class="filter-bar">
          <div class="filter-field grow">
            <label for="bible-book">書卷</label>
            <select id="bible-book">
              <optgroup label="舊約">${ot.map(b => `<option value="${esc(b.b)}"${b.b === book ? ' selected' : ''}>${esc(b.zhFull)}（${esc(b.en)}）</option>`).join('')}</optgroup>
              <optgroup label="新約">${nt.map(b => `<option value="${esc(b.b)}"${b.b === book ? ' selected' : ''}>${esc(b.zhFull)}（${esc(b.en)}）</option>`).join('')}</optgroup>
            </select>
          </div>
          <div class="filter-field">
            <label for="bible-chapter">章</label>
            <select id="bible-chapter">
              ${Array.from({ length: bookInfo.chapters }, (_, i) => `<option value="${i + 1}"${i + 1 === chapter ? ' selected' : ''}>第 ${i + 1} 章</option>`).join('')}
            </select>
          </div>
          <div class="filter-field">
            <label>&nbsp;</label>
            <button type="button" class="btn btn-secondary" id="bible-prev">上一章</button>
          </div>
          <div class="filter-field">
            <label>&nbsp;</label>
            <button type="button" class="btn btn-secondary" id="bible-next">下一章</button>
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

    async function loadChapter() {
      summaryEl.textContent = '載入中…';
      versesEl.innerHTML = '';
      try {
        const data = await fetchJson(`data/bible/${encodeURIComponent(book)}.json`);
        if (!appEl.contains(bookSel)) return;
        const verses = (data.c && data.c[String(chapter)]) || [];
        summaryEl.innerHTML = `<strong>${esc(bookInfo.zhFull)}</strong> 第 ${chapter} 章｜${verses.length} 節`;
        if (!verses.length) {
          versesEl.innerHTML = '<div class="empty-state">這一章目前沒有資料。</div>';
          return;
        }
        let html = '';
        for (const v of verses) {
          html += '<div class="verse-row">';
          html += `<div class="verse-num">${esc(v[0])}</div>`;
          html += `<div>${esc(v[2] || '')}</div>`;
          html += `<div class="verse-en">${esc(v[1] || '')}</div>`;
          html += '</div>';
        }
        versesEl.innerHTML = html;
        try {
          history.replaceState(null, '', `#/bible/${encodeURIComponent(book)}/${chapter}`);
        } catch (_) {}
      } catch (err) {
        summaryEl.textContent = '';
        versesEl.innerHTML = `<div class="empty-state">經文載入失敗：${esc(err && err.message ? err.message : String(err))}</div>`;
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
      chSel.innerHTML = Array.from({ length: info.chapters }, (_, i) => `<option value="${i + 1}"${i + 1 === chapter ? ' selected' : ''}>第 ${i + 1} 章</option>`).join('');
      loadChapter();
    }

    bookSel.addEventListener('change', () => {
      book = bookSel.value;
      chapter = 1;
      const info = books.find(b => b.b === book) || books[0];
      chSel.innerHTML = Array.from({ length: info.chapters }, (_, i) => `<option value="${i + 1}"${i + 1 === chapter ? ' selected' : ''}>第 ${i + 1} 章</option>`).join('');
      loadChapter();
    });
    chSel.addEventListener('change', () => {
      chapter = Number(chSel.value) || 1;
      loadChapter();
    });
    prevBtn.addEventListener('click', () => go(-1));
    nextBtn.addEventListener('click', () => go(1));

    loadChapter();
  }

  function renderCounter() {
    setTitle('字數／音節');
    setActiveNav('counter');
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">字數／音節</p>
        <h1>量一量每一行的長度</h1>
        <p class="hero-intro">貼上中文與英文詩歌，逐行計算中文字數與英文音節，方便對齊翻譯與檢查可唱性。</p>
      </section>
      <section class="card">
        <div class="counter-inputs">
          <div class="tool-field">
            <label for="counter-zh">中文</label>
            <textarea id="counter-zh" class="hymn-input" placeholder="每行一句；空行會保留為詩節分隔。"></textarea>
          </div>
          <div class="tool-field">
            <label for="counter-en">English</label>
            <textarea id="counter-en" class="hymn-input" placeholder="One line per line; blank lines mark stanza breaks."></textarea>
          </div>
        </div>
        <div class="stats-grid" id="counter-stats"></div>
        <div id="counter-lines"></div>
        <p class="tool-hint">英文音節為程式估算，專有名詞與不規則拼法可能需人工校正；中文以漢字計，不含標點與空白。</p>
      </section>
    `;

    const zhEl = document.getElementById('counter-zh');
    const enEl = document.getElementById('counter-en');
    const statsEl = document.getElementById('counter-stats');
    const linesEl = document.getElementById('counter-lines');

    function update() {
      const zhLines = translationSourceLines(zhEl.value);
      const enLines = translationSourceLines(enEl.value);
      const zhContent = zhLines.filter(l => l !== '');
      const enContent = enLines.filter(l => l !== '');
      const zhTotal = zhContent.reduce((sum, l) => sum + countCjk(l), 0);
      const enTotal = enContent.reduce((sum, l) => sum + countEnglishSyllables(l), 0);
      const maxLen = Math.max(zhContent.length, enContent.length);

      statsEl.innerHTML = `
        <div class="stat-item"><div class="stat-num">${fmtNum(zhContent.length)}</div><div class="stat-label">中文行數</div></div>
        <div class="stat-item"><div class="stat-num">${fmtNum(zhTotal)}</div><div class="stat-label">中文字數</div></div>
        <div class="stat-item"><div class="stat-num">${fmtNum(enContent.length)}</div><div class="stat-label">英文行數</div></div>
        <div class="stat-item"><div class="stat-num">${fmtNum(enTotal)}</div><div class="stat-label">英文音節</div></div>
      `;

      if (!maxLen) {
        linesEl.innerHTML = '<div class="empty-state">貼上文字後，會逐行顯示字數與音節。</div>';
        return;
      }

      let html = '<div class="trans-table"><div class="trans-head"><div>中文</div><div>English</div><div>字數</div><div>音節</div></div>';
      for (let i = 0; i < maxLen; i++) {
        const zh = zhContent[i] || '';
        const en = enContent[i] || '';
        const zc = zh ? countCjk(zh) : 0;
        const es = en ? countEnglishSyllables(en) : 0;
        const mismatch = zh && en && zc !== es;
        html += `<div class="trans-row${mismatch ? ' row-mismatch' : ''}">`;
        html += `<div class="trans-src">${esc(zh)}</div>`;
        html += `<div class="trans-src">${esc(en)}</div>`;
        html += `<div class="trans-target">${zh ? zc : '—'}</div>`;
        html += `<div class="trans-target">${en ? es : '—'}</div>`;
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
    setTitle('使用教學');
    setActiveNav('guide');
    const sections = [
      { id: 'guide-translate', label: '詩歌初譯' },
      { id: 'guide-search', label: '搜尋' },
      { id: 'guide-hymns', label: '詩歌目錄與詩歌頁' },
      { id: 'guide-rhyme', label: '韻腳' },
      { id: 'guide-bible', label: '恢復本經文' },
      { id: 'guide-counter', label: '字數／音節計算器' },
      { id: 'guide-theme', label: '主題' },
      { id: 'guide-admin', label: '後台' },
      { id: 'guide-pwa', label: '加到手機主畫面' },
      { id: 'guide-version', label: '版本與更新' }
    ];
    const tocHtml = sections
      .map(s => `<li><button type="button" class="guide-toc-btn" data-scroll="${esc(s.id)}">${esc(s.label)}</button></li>`)
      .join('');

    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">使用教學</p>
        <h1>主恢復詩歌翻譯站使用指南</h1>
        <p class="hero-intro">本頁說明初譯工具、語料搜尋、韻腳檢索、恢復本經文、字數音節計算與安裝到主畫面的操作方式。</p>
        <p class="guide-tour-bar"><button type="button" class="btn btn-primary" id="guide-tour-btn">開始導覽教學</button></p>
      </section>

      <nav class="guide-toc" aria-label="教學目錄">
        <p class="guide-toc-title">目錄</p>
        <ul class="guide-toc-list">${tocHtml}</ul>
      </nav>

      <section class="card guide-section" id="guide-translate">
        <h2>詩歌初譯</h2>
        <ol>
          <li><strong>貼上原文</strong>：在首頁輸入框貼上中文或英文詩歌，以<strong>空行分隔各節</strong>。下方會即時顯示逐行原文與每行的中文字數或英文音節數。</li>
          <li><strong>自動判斷方向</strong>：預設為「自動判斷」，會依原文語言決定「英譯中」或「中譯英」；若原文混有中英文，也可手動切換方向。</li>
          <li><strong>每行音符數（選填）</strong>：若旋律的音符數與原文不同，可在「每行音符數」欄位以逗號分隔輸入（例如 <code>8,6,8,6</code>），數量必須與原文的<strong>非空行數相同</strong>；留空則沿用原文音節或字數。</li>
          <li><strong>產生初譯</strong>：按下「產生初譯」後，系統會先檢索站內語料庫，再呼叫語言模型生成初稿，大約需要 <strong>10–60 秒</strong>。</li>
          <li><strong>核對「目標／實際」與修改</strong>：結果表會並排顯示原文、譯文、目標字數／音節與實際計數；若不符會以底色與「字數不符」標示。每一行譯文都可<strong>直接點選修改</strong>，系統會即時重新計算字數或音節。</li>
          <li><strong>複製結果</strong>：下方提供「複製初譯」（僅譯文，保留空行分節）與「複製對照」（原文與譯文並列）按鈕。</li>
          <li><strong>查看參考資料</strong>：展開「參考資料」可看到本次系統參考的語料庫相似句與 Isaiah 定稿範例，方便自行斟酌用詞。</li>
          <li><strong>只複製提示詞</strong>：若想貼到其他 AI 工具使用，或在離線狀態下整理素材，可按「只複製提示詞」，取得包含語料參考的完整提示詞。</li>
          <li><strong>使用限制與提醒</strong>：為維持服務穩定，初譯功能設有每人每分鐘與每日次數上限。此處產出僅為<strong>初譯草稿</strong>，仍須人工校譯、核對真理用詞並實際試唱。</li>
        </ol>
      </section>

      <section class="card guide-section" id="guide-search">
        <h2>搜尋</h2>
        <p>在<a href="#/search">搜尋頁</a>可跨全站詩歌逐行查找中英文用詞，標題相符的詩歌也會列在上方。</p>
        <h3>查詢語法</h3>
        <ul>
          <li><strong>交集（同時包含）</strong>：以空格、<code>AND</code> 或 <code>+</code> 連接，例如 <code>恩典 平安</code>、<code>grace AND peace</code>。</li>
          <li><strong>聯集（包含任一）</strong>：使用 <code>OR</code> 或 <code>|</code>，例如 <code>恩典 OR 慈愛</code>、<code>joy | praise</code>。</li>
          <li><strong>排除</strong>：在詞前加 <code>-</code> 或 <code>NOT</code>，例如 <code>恩典 -平安</code>、<code>Lord NOT king</code>。</li>
          <li><strong>完整詞組</strong>：用英文雙引號 <code>"..."</code> 或中文引號 <code>「...」</code> 包住，例如 <code>"living water"</code>、<code>「生命活水」</code>。</li>
          <li><strong>英文整字與字首比對</strong>：英文不加 <code>*</code> 時採<strong>整字比對</strong>（查 <code>grace</code> 不會命中 <code>gracious</code>）；加上 <code>*</code> 可做字首查詢（例如 <code>grac*</code> 可同時找到 <code>grace</code>、<code>gracious</code>）。</li>
        </ul>
        <h3>進階篩選與跳轉</h3>
        <ul>
          <li>可搭配篩選<strong>中文字數</strong>（輸入單一數字如 <code>7</code>，或區間如 <code>7-9</code>）、<strong>英文音節</strong>、<strong>對齊來源</strong>與<strong>翻譯方向</strong>。</li>
          <li>點選搜尋結果的詩歌連結，會直接跳到該首詩歌頁並<strong>反白該行</strong>。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-hymns">
        <h2>詩歌目錄與詩歌頁</h2>
        <ul>
          <li>在<a href="#/hymns">詩歌目錄</a>可依分類、編號、關鍵字與翻譯方向快速篩選詩歌。</li>
          <li>進入詩歌頁後，會顯示中英逐節對照、每行字數與英文音節、翻譯方向標記，以及可展開閱讀的<strong>翻譯註解</strong>。</li>
          <li>頁首附有 <strong>hymnal.net</strong> 原站連結，方便查聽曲調與核對原文。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-rhyme">
        <h2>韻腳</h2>
        <ol>
          <li><strong>主恢復詩歌常用韻腳</strong>：在<a href="#/rhyme">韻腳頁</a>先依韻部瀏覽或搜尋，字旁的數字代表該字在主恢復詩歌本裏作為韻腳出現的次數，顏色越深表示越常用。</li>
          <li><strong>一般韻腳檢索</strong>：若需要更多押韻候選字詞，切換至「一般韻腳檢索」，可直接輸入字詞按「查韻腳」，或依<strong>介音、韻母、聲調、聲母、字數、雙押</strong>條件篩選。</li>
          <li><strong>外部工具</strong>：如需更進階的多重條件查詢，頁內也提供連結可前往「韻腳大師」。</li>
        </ol>
      </section>

      <section class="card guide-section" id="guide-bible">
        <h2>恢復本經文</h2>
        <ul>
          <li>在<a href="#/bible">恢復本頁</a>可從下拉選單選擇書卷與章節，並排閱讀中英文恢復本經文。</li>
          <li><strong>快速跳轉</strong>：在跳轉欄輸入經節縮寫即可直達並反白該節，支援中英文格式，例如 <code>約3:16</code>、<code>約三16</code>、<code>John 3:16</code>、<code>Jn 3:16-18</code>、<code>羅8</code>、<code>Rom 8:28</code>。</li>
          <li><strong>卷內搜尋</strong>：可在目前書卷內以關鍵字查找相關經節。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-counter">
        <h2>字數／音節計算器</h2>
        <ul>
          <li>在<a href="#/counter">字數／音節頁</a>貼上中文或英文歌詞，即可逐行計算。</li>
          <li>中文僅計算<strong>漢字</strong>（自動忽略標點與空白）；英文音節為自動估算，若個別字詞唸法不同，可在例外欄位以 <code>word=N</code> 格式自訂（例如 <code>hour=1</code>、<code>fire=2</code>）。</li>
          <li>可同時輸入每行旋律音符數，系統會自動比對並標示不符的行。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-theme">
        <h2>主題</h2>
        <p>頁首右側提供三段式主題切換：<strong>系統</strong>（跟隨裝置外觀）、<strong>淺</strong>（紙墨淺色）、<strong>深</strong>（夜墨深色）。切換後偏好會記在目前瀏覽器裏，下次開啟自動套用。</p>
      </section>

      <section class="card guide-section" id="guide-admin">
        <h2>後台</h2>
        <p>Isaiah 定稿譯文與翻譯手冊目前收錄在後台，需使用 Isaiah 的 Gmail 以一次性驗證碼登入；一般使用者不會看到後台內容，公開網站則完整提供詩歌初譯、語料搜尋、目錄、韻腳、經文與計算工具。</p>
      </section>

      <section class="card guide-section" id="guide-pwa">
        <h2>加到手機主畫面</h2>
        <p>本站支援漸進式網頁應用程式（PWA），可像一般 App 一樣加入主畫面全螢幕使用：</p>
        <ul>
          <li><strong>iPhone／iPad（Safari）</strong>：請務必用 Safari 開啟本站 → 點底部「分享」按鈕 → 選「加入主畫面」→ 點「新增」。</li>
          <li><strong>Android（Chrome）</strong>：點右上角選單 → 選「安裝應用程式」或「加到主畫面」；若網址列直接出現安裝提示，也可直接點「安裝」。</li>
          <li><strong>電腦版 Chrome／Edge</strong>：點網址列右側的安裝圖示，依指示安裝即可。</li>
        </ul>
        <p class="muted small">離線說明：曾瀏覽過的頁面與已載入的語料在離線時仍可查閱；但「產生初譯」需要連線至雲端服務，離線時可改用「只複製提示詞」。</p>
      </section>

      <section class="card guide-section" id="guide-version">
        <h2>版本與更新</h2>
        <p>頁尾會顯示目前版本號，點選可進入<a href="#/changelog">更新紀錄頁</a>查看歷次異動。當網站發佈新版本時，畫面右下角會出現「網站已更新到新版本」提示，點選「重新整理」即可套用最新版。</p>
      </section>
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
    setTitle('關於');
    setActiveNav('about');
    const info = await getVersionInfo();
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">關於本站</p>
        <h1>為詩歌翻譯留下一個工作臺</h1>
        <p class="hero-intro">本站整理主恢復詩歌的中英對照、翻譯註解、搜尋與韻腳資料，並提供詩歌初譯工具，供翻譯研究與服事參考。</p>
      </section>

      <section class="card">
        <h2>詩歌初譯工具</h2>
        <p>初譯工具透過本站的 Cloudflare Worker，呼叫 NVIDIA Build 託管的語言模型，參考站內語料與韻腳資料產生初稿。模型輸出會有變動，結果僅為<strong>初步草稿</strong>，必須經人工逐行校閱、修改與確認，不可直接當作定稿使用。</p>

        <h2>資料與來源</h2>
        <ul>
          <li>詩歌歌詞與英譯：<a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a>（Living Stream Ministry）。</li>
          <li>聖經經文：<a href="https://www.lsm.org/" target="_blank" rel="noopener">聖經恢復本</a>（Living Stream Ministry）。</li>
          <li>一般韻腳資料：<a href="https://github.com/openvanilla/McBopomofo" target="_blank" rel="noopener">McBopomofo（小麥注音輸入法）詞庫</a>，MIT 授權。</li>
          <li>更完整的線上韻腳查詢：<a href="https://infoqme.com/yung/" target="_blank" rel="noopener">韻腳大師</a>。</li>
        </ul>

        <h2>版本</h2>
        <p>目前版本：<a href="#/changelog" id="about-version">${esc(versionLabel(info))}</a></p>

        <h2>使用提醒</h2>
        <p>本站內容只供翻譯研究、語料查考與服事參考；引用詩歌與經文時，請依原出版者規定使用。若發現資料錯誤，歡迎透過後台回報。</p>
      </section>
    `;
    const vEl = document.getElementById('about-version');
    if (vEl) vEl.textContent = versionLabel(info);
  }

  async function renderChangelog() {
    setTitle('更新紀錄');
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
          <p class="hero-kicker">更新紀錄</p>
          <h1>更新紀錄</h1>
          <p class="hero-intro">目前版本：${esc(versionLabel(info))}</p>
        </section>
        <div class="empty-state">更新紀錄尚未建立或無法載入。${error ? `<br><span class="muted small">${esc(error)}</span>` : ''}<br><a href="#/">回到首頁</a></div>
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
        <p class="hero-kicker">更新紀錄</p>
        <h1>更新紀錄</h1>
        <p class="hero-intro">目前版本：${esc(versionLabel(info))}</p>
      </section>
      <article class="markdown-body">${rendered}</article>
    `;
  }

  function renderMoved() {
    setTitle('此區已移到後台');
    setActiveNav('');
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">已移至後台</p>
        <h1>此區已移到後台</h1>
        <p class="hero-intro">Isaiah 定稿譯文與翻譯手冊現在放在後台（需登入）。公開網站只保留詩歌、經文、搜尋、韻腳與初譯工具。</p>
      </section>
      <section class="card">
        <div class="tool-actions">
          <a class="btn btn-primary" href="${esc(ADMIN_URL)}" target="_blank" rel="noopener">前往後台</a>
          <a class="btn btn-secondary" href="#/">回到首頁</a>
        </div>
        <p class="muted small">後台需要登入；若沒有帳號，請聯絡管理者。</p>
      </section>
    `;
  }

  function renderNotFound() {
    setTitle('找不到頁面');
    setActiveNav('');
    appEl.innerHTML = `
      <section class="home-hero">
        <p class="hero-kicker">404</p>
        <h1>找不到這個頁面</h1>
        <p class="hero-intro">網址可能已經變更，或這個頁面尚未建立。</p>
      </section>
      <section class="card">
        <div class="tool-actions">
          <a class="btn btn-primary" href="#/">回到首頁</a>
          <a class="btn btn-secondary" href="#/search">搜尋</a>
        </div>
      </section>
    `;
  }

  function route() {
    closeAllNavMenus();
    const rawHash = location.hash || '#/';
    const qIdx = rawHash.indexOf('?');
    const path = (qIdx === -1 ? rawHash : rawHash.slice(0, qIdx)).replace(/^#/, '') || '/';
    const queryParams = qIdx === -1 ? new URLSearchParams() : new URLSearchParams(rawHash.slice(qIdx + 1));
    const normalized = path.length > 1 ? path.replace(/\/+$/, '') : path;

    if (normalized === '/' || normalized === '' || normalized === '/index.html') {
      renderHome();
    } else if (normalized === '/search') {
      renderSearch();
    } else if (normalized === '/hymns') {
      renderHymns();
    } else if (normalized.startsWith('/hymn/')) {
      const key = decodeURIComponent(normalized.slice('/hymn/'.length));
      renderHymnDetail(key);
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
    } else if (normalized === '/isaiah' || normalized === '/handbook' || normalized.startsWith('/handbook/')) {
      renderMoved();
    } else {
      renderNotFound();
    }

    if (!location.hash) {
      try { history.replaceState(null, '', '#/'); } catch (_) {}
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
      <span>網站已更新到新版本</span>
      <span class="update-toast-actions">
        <button type="button" class="btn btn-primary" id="sw-reload-btn">重新整理</button>
        <button type="button" class="btn" id="sw-dismiss-btn">稍後</button>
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

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController) {
          showUpdateToast(null);
        }
      });
    });
  }

  const TOUR_STORAGE_KEY = 'hymn-tour-done';

  function createSpotlightTour() {
    const STEPS = [
      {
        route: '#/',
        selector: () => '.site-logo',
        title: () => '歡迎來到主恢復詩歌翻譯',
        body: () => '這是一個為詩歌翻譯與服事準備的工作臺，提供初譯草稿、中英詩歌搜尋、韻腳檢索與恢復本經文對照。'
      },
      {
        route: '#/',
        selector: () => '#hymn-text',
        title: () => '貼上詩歌原文',
        body: () => '貼上一首中文或英文詩歌，空行代表新的一節；系統會自動偵測翻譯方向並計算每行字數或音節。'
      },
      {
        route: '#/',
        selector: () => '#generate-btn',
        title: () => '產生初譯',
        body: () => '按下後會參考語料庫產生初譯草稿，約需 10–60 秒；離線時也可改用「只複製提示詞」。'
      },
      {
        selector: () => (isMobileViewport() ? '#nav-toggle' : '#nav-group-lookup'),
        title: () => (isMobileViewport() ? '選單：查詢' : '查詢'),
        body: () => (isMobileViewport()
          ? '「選單」裏的「查詢」包含搜尋、詩歌目錄與恢復本經文；搜尋支援交集、聯集與排除。'
          : '搜尋中英詩句、詩歌目錄與恢復本經文；搜尋支援交集、聯集與排除。')
      },
      {
        selector: () => (isMobileViewport() ? '#nav-toggle' : '#nav-group-tools'),
        title: () => (isMobileViewport() ? '選單：工具' : '工具'),
        body: () => (isMobileViewport()
          ? '「選單」裏的「工具」提供主恢復常用韻腳、一般韻腳檢索兩表與字數／音節計算。'
          : '提供主恢復常用韻腳與一般韻腳檢索兩表，以及字數／音節計算。')
      },
      {
        selector: () => '#theme-switcher',
        title: () => '主題切換',
        body: () => '可在「系統」、「淺」（紙墨）與「深」（夜墨）之間切換，設定會記在目前瀏覽器裏。'
      },
      {
        selector: () => (isMobileViewport() ? '#nav-toggle' : '#nav-group-help'),
        title: () => (isMobileViewport() ? '選單：說明' : '說明'),
        body: () => (isMobileViewport()
          ? '「選單」裏的「說明」可隨時重新開啟導覽教學，或看完整使用教學與更新紀錄。'
          : '可隨時從這裏重新開啟導覽教學，或看完整使用教學、更新紀錄與關於本站。')
      },
      {
        selector: () => '#site-version',
        title: () => '版本與後台',
        body: () => '版本與更新紀錄；一旁的後台供維護定稿與手冊，需登入使用。'
      }
    ];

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
        const step = STEPS[currentIndex];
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
          <button type="button" class="btn btn-secondary tour-skip-btn" id="tour-skip">略過</button>
          <button type="button" class="btn btn-secondary tour-prev-btn" id="tour-prev">上一步</button>
          <button type="button" class="btn btn-primary tour-next-btn" id="tour-next">下一步</button>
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

    async function showStep(index) {
      if (!active) return;
      if (index < 0) index = 0;
      if (index >= STEPS.length) {
        end();
        return;
      }

      closeAllNavMenus();
      currentIndex = index;
      const token = ++stepToken;
      const step = STEPS[index];

      if (step.route) {
        const targetPath = step.route.replace(/^#/, '').split('?')[0] || '/';
        const cur = normalizedCurrentRoute();
        const isHome = cur === '/' || cur === '' || cur === '/index.html';
        if ((targetPath === '/' && !isHome) || (targetPath !== '/' && cur !== targetPath)) {
          location.hash = step.route;
        }
      }

      const target = await waitForElement(step.selector, token, 2500);
      if (!active || token !== stepToken) return;
      if (!target) {
        if (index + 1 < STEPS.length) {
          showStep(index + 1);
        } else {
          end();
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
      counterEl.textContent = `${index + 1} / ${STEPS.length}`;
      prevBtn.disabled = index === 0;
      nextBtn.textContent = index === STEPS.length - 1 ? '完成' : '下一步';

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
      if (currentIndex + 1 >= STEPS.length) {
        end();
      } else {
        showStep(currentIndex + 1);
      }
    }

    function prev() {
      if (!active || currentIndex <= 0) return;
      showStep(currentIndex - 1);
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

  window.addEventListener('hashchange', route);
  window.addEventListener('DOMContentLoaded', () => {
    initGroupedNav();
    initThemeSwitcher();
    initOfflineWatcher();
    initFooterVersion();
    route();
    tour.maybeAutoStart();
  });
  initServiceWorker();
})();
