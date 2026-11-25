(function () {
  'use strict';

  const SITE_TITLE = '主恢復詩歌翻譯';
  const appEl = document.getElementById('app');
  const navEl = document.getElementById('site-nav');

  // In-memory data cache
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

  // HTML escaping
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
    const links = navEl.querySelectorAll('a[data-nav]');
    for (const a of links) {
      a.classList.toggle('active', a.dataset.nav === key);
    }
  }

  function showLoading() {
    appEl.innerHTML = '<div class="loading">載入中…</div>';
  }

  function showError(msg) {
    appEl.innerHTML = `<div class="error-box">${esc(msg || '資料載入失敗，請重新整理')}</div>`;
  }

  // Direction helpers
  function directionLabel(dir) {
    if (dir === 'en->zh') return '英譯中';
    if (dir === 'zh->en') return '中譯英';
    return '方向未定';
  }

  function directionBadge(dir) {
    const cls = dir === 'en->zh' ? 'badge-en-zh' : dir === 'zh->en' ? 'badge-zh-en' : 'badge-unknown';
    return `<span class="badge ${cls}">${directionLabel(dir)}</span>`;
  }

  // Stanza label formatting
  function formatStanzaLabel(s) {
    const str = String(s == null ? '' : s).trim();
    if (/^\d+$/.test(str)) return `第 ${str} 節`;
    if (/^[cC]1?$/.test(str)) return '副歌';
    if (/^[cC](\d+)$/.test(str)) return `副歌 ${str.slice(1)}`;
    if (/^[cC]/.test(str)) return `副歌（${str}）`;
    return str || '詩節';
  }

  // Annotation kind labels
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

  // CJK & English syllable counting
  const CJK_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;
  const ZH_STRIP_RE = /[\s\u3000-\u303f\uff00-\uffef!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~—–…·•「」『』《》〈〉（）〔〕【】、。，；：？！“”‘’]/g;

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

    // Handle -le ending preceded by consonant (e.g., table, gentle)
    if (/[^aeiouy]le$/.test(word)) {
      add += 1;
      word = word.slice(0, -2);
    } else if (/[^aeiouy]les$/.test(word)) {
      add += 1;
      word = word.slice(0, -3);
    } else if (word.endsWith('e') && !/[aeiouy]e$/.test(word)) {
      // Silent final e
      word = word.slice(0, -1);
    } else if (word.endsWith('ed') && !/[td]ed$/.test(word) && word.length > 3) {
      // Silent -ed unless preceded by t or d
      word = word.slice(0, -2);
    } else if (word.endsWith('es') && !/(s|x|z|ch|sh|g|c)es$/.test(word) && word.length > 3) {
      word = word.slice(0, -2);
    }

    const groups = word.match(/[aeiouy]+/g);
    let count = (groups ? groups.length : 0) + add;

    // Common hiatus patterns that add a syllable
    const hiatus = word.match(/(ia|io|eo|ua|uo|iu|ier|ying)/g);
    if (hiatus) count += hiatus.length;

    // -tion / -sion / -cious / -tious already counted via io/iou hiatus above; adjust back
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

  // Highlighting helpers
  function normalizeZh(str) {
    return String(str || '').replace(ZH_STRIP_RE, '');
  }

  function highlightZh(text, rawQuery) {
    const s = String(text || '');
    const q = normalizeZh(rawQuery);
    if (!q) return esc(s);

    // Map normalized chars back to original string indices
    const normChars = [];
    const idxMap = [];
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (!ZH_STRIP_RE.test(ch)) {
        normChars.push(ch);
        idxMap.push(i);
      }
      ZH_STRIP_RE.lastIndex = 0;
    }
    const normStr = normChars.join('');
    const ranges = [];
    let pos = 0;
    while (pos < normStr.length) {
      const found = normStr.indexOf(q, pos);
      if (found === -1) break;
      const origStart = idxMap[found];
      const origEnd = idxMap[found + q.length - 1] + 1;
      ranges.push([origStart, origEnd]);
      pos = found + q.length;
    }
    if (!ranges.length) return esc(s);

    let out = '';
    let last = 0;
    for (const [start, end] of ranges) {
      out += esc(s.slice(last, start));
      out += '<mark>' + esc(s.slice(start, end)) + '</mark>';
      last = end;
    }
    out += esc(s.slice(last));
    return out;
  }

  function highlightEn(text, rawQuery) {
    const s = String(text || '');
    const q = String(rawQuery || '').trim();
    if (!q) return esc(s);
    const lowerS = s.toLowerCase();
    const lowerQ = q.toLowerCase();
    let out = '';
    let pos = 0;
    while (pos < s.length) {
      const found = lowerS.indexOf(lowerQ, pos);
      if (found === -1) break;
      out += esc(s.slice(pos, found));
      out += '<mark>' + esc(s.slice(found, found + q.length)) + '</mark>';
      pos = found + q.length;
    }
    out += esc(s.slice(pos));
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

  // Bible reference parser
  const ZH_DIGITS = { '零': 0, '〇': 0, '一': 1, '二': 2, '兩': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };

  function parseZhNumber(str) {
    const s = String(str || '').trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) return Number(s);
    // Pure positional digits like 三六 -> 36, 一一九 -> 119
    if (/^[零〇一二兩三四五六七八九]+$/.test(s)) {
      let n = 0;
      for (const ch of s) n = n * 10 + ZH_DIGITS[ch];
      return n;
    }
    // Standard Chinese numerals with 十 / 百
    let total = 0;
    let cur = 0;
    let seenUnit = false;
    for (const ch of s) {
      if (ch === '百') {
        total += (cur || 1) * 100;
        cur = 0;
        seenUnit = true;
      } else if (ch === '十') {
        total += (cur || 1) * 10;
        cur = 0;
        seenUnit = true;
      } else if (Object.prototype.hasOwnProperty.call(ZH_DIGITS, ch)) {
        cur = ZH_DIGITS[ch];
      } else {
        return null;
      }
    }
    total += cur;
    return seenUnit || total > 0 ? total : null;
  }

  const EXTRA_BOOK_ALIASES = {
    Gen: ['gn', 'ge', 'gen'],
    Exod: ['ex', 'exo', 'exod'],
    Lev: ['lv', 'le', 'lev'],
    Num: ['nm', 'nu', 'num'],
    Deut: ['dt', 'de', 'deu', 'deut'],
    Josh: ['jos', 'josh'],
    Judg: ['jdg', 'judg', 'jgs'],
    Ruth: ['ru', 'rth', 'ruth'],
    '1Sam': ['1sam', '1sa', '1sm', '撒上'],
    '2Sam': ['2sam', '2sa', '2sm', '撒下'],
    '1Kgs': ['1kgs', '1ki', '1kg', '王上'],
    '2Kgs': ['2kgs', '2ki', '2kg', '王下'],
    '1Chr': ['1chr', '1ch', '代上'],
    '2Chr': ['2chr', '2ch', '代下'],
    Ezra: ['ezr', 'ezra'],
    Neh: ['ne', 'neh'],
    Esth: ['est', 'esth'],
    Job: ['jb', 'job'],
    Ps: ['ps', 'psa', 'psm', 'psalm', 'psalms', '詩篇'],
    Prov: ['pr', 'pro', 'prv', 'prov'],
    Eccl: ['ec', 'ecc', 'eccl', 'qoh'],
    Song: ['ss', 'sg', 'sos', 'sng', 'song', 'songofsongs', 'songofsolomon', '雅歌'],
    Isa: ['is', 'isa'],
    Jer: ['je', 'jer'],
    Lam: ['la', 'lam'],
    Ezek: ['ezk', 'eze', 'ezek'],
    Dan: ['dn', 'da', 'dan'],
    Hos: ['ho', 'hos'],
    Joel: ['jl', 'joe', 'joel'],
    Amos: ['am', 'amo', 'amos'],
    Obad: ['ob', 'oba', 'obad'],
    Jonah: ['jon', 'jnh', 'jonah'],
    Mic: ['mi', 'mic'],
    Nah: ['na', 'nah', 'nam'],
    Hab: ['hb', 'hab'],
    Zeph: ['zep', 'zeph'],
    Hag: ['hg', 'hag'],
    Zech: ['zc', 'zec', 'zech'],
    Mal: ['ml', 'mal'],
    Matt: ['mt', 'mat', 'matt'],
    Mark: ['mk', 'mr', 'mrk', 'mark'],
    Luke: ['lk', 'lu', 'luk', 'luke'],
    John: ['jn', 'jhn', 'joh', 'john'],
    Acts: ['ac', 'act', 'acts'],
    Rom: ['rm', 'ro', 'rom'],
    '1Cor': ['1cor', '1co', '林前'],
    '2Cor': ['2cor', '2co', '林後'],
    Gal: ['ga', 'gal'],
    Eph: ['ep', 'eph'],
    Phil: ['php', 'phl', 'phil'],
    Col: ['cl', 'col'],
    '1Thess': ['1thess', '1thes', '1th', '帖前'],
    '2Thess': ['2thess', '2thes', '2th', '帖後'],
    '1Tim': ['1tim', '1ti', '提前'],
    '2Tim': ['2tim', '2ti', '提後'],
    Titus: ['ti', 'tit', 'titus'],
    Phlm: ['phm', 'phlm', 'philem'],
    Heb: ['he', 'heb'],
    Jas: ['jm', 'ja', 'jas', 'james'],
    '1Pet': ['1pet', '1pe', '1pt', '彼前'],
    '2Pet': ['2pet', '2pe', '2pt', '彼後'],
    '1John': ['1jn', '1jhn', '1jo', '1john', '約壹'],
    '2John': ['2jn', '2jhn', '2jo', '2john', '約貳'],
    '3John': ['3jn', '3jhn', '3jo', '3john', '約參'],
    Jude: ['jd', 'jud', 'jude'],
    Rev: ['re', 'rv', 'rev']
  };

  function getBooksLookup(books) {
    if (cache.booksLookup) return cache.booksLookup;
    const entries = [];
    for (const bk of books) {
      const names = new Set([
        bk.b.toLowerCase(),
        bk.en.toLowerCase(),
        bk.en.toLowerCase().replace(/\s+/g, ''),
        bk.zh,
        bk.zhFull
      ]);
      const extras = EXTRA_BOOK_ALIASES[bk.b] || [];
      for (const ex of extras) names.add(ex.toLowerCase());
      for (const name of names) {
        if (name) entries.push({ key: name, book: bk });
      }
    }
    // Sort longest key first so "約壹" matches before "約", "1 John" before "John"
    entries.sort((a, b) => b.key.length - a.key.length);
    cache.booksLookup = entries;
    return entries;
  }

  function parseBibleRef(rawInput, books) {
    if (!rawInput || !books) return null;
    const input = String(rawInput).trim().replace(/[：]/g, ':').replace(/[－–—~～]/g, '-');
    if (!input) return null;

    const lookup = getBooksLookup(books);
    const lower = input.toLowerCase();

    let matchedBook = null;
    let rest = '';

    for (const item of lookup) {
      const k = item.key;
      // Match prefix; for ASCII keys allow optional period and require space/digit boundary
      if (/^[a-z0-9]+$/.test(k)) {
        const compactLower = lower.replace(/^(\d)\s+/, '$1');
        if (compactLower.startsWith(k)) {
          const after = compactLower.slice(k.length);
          if (/^(\.|\s|\d|$)/.test(after)) {
            matchedBook = item.book;
            rest = after.replace(/^\./, '').trim();
            break;
          }
        }
      } else {
        if (input.startsWith(k)) {
          matchedBook = item.book;
          rest = input.slice(k.length).trim();
          break;
        }
      }
    }

    if (!matchedBook) return null;

    // Single-chapter books (e.g. Jude 5, Phlm 6)
    let chapter = 1;
    let verseStart = null;
    let verseEnd = null;

    if (!rest) {
      return { book: matchedBook, chapter: 1, verseStart: null, verseEnd: null };
    }

    // Format: chapter:verse(-verseEnd)
    let m = rest.match(/^([零〇一二兩三四五六七八九十百]+|\d+)\s*[:.]\s*(\d+)(?:\s*-\s*(\d+))?/);
    if (m) {
      chapter = parseZhNumber(m[1]);
      verseStart = Number(m[2]);
      verseEnd = m[3] ? Number(m[3]) : verseStart;
    } else {
      // Format: Chinese chapter + Arabic verse, e.g. "三16" or "十五45" or "三六8"
      m = rest.match(/^([零〇一二兩三四五六七八九十百]+)\s*(\d+)(?:\s*-\s*(\d+))?/);
      if (m) {
        chapter = parseZhNumber(m[1]);
        verseStart = Number(m[2]);
        verseEnd = m[3] ? Number(m[3]) : verseStart;
      } else {
        // Format: chapter only (Arabic or Chinese)
        m = rest.match(/^([零〇一二兩三四五六七八九十百]+|\d+)/);
        if (m) {
          const num = parseZhNumber(m[1]);
          if (matchedBook.chapters === 1 && num > 1) {
            chapter = 1;
            verseStart = num;
            verseEnd = num;
          } else {
            chapter = num;
          }
        } else {
          return null;
        }
      }
    }

    if (!chapter || chapter < 1 || chapter > matchedBook.chapters) return null;
    return { book: matchedBook, chapter, verseStart, verseEnd };
  }

  // URL hash parsing
  function parseHash() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const qIdx = raw.indexOf('?');
    const path = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
    const queryStr = qIdx >= 0 ? raw.slice(qIdx + 1) : '';
    const params = new URLSearchParams(queryStr);
    const cleanPath = path.startsWith('/') ? path : '/' + path;
    return { path: cleanPath, params };
  }

  function buildHash(path, params) {
    const qs = params ? params.toString() : '';
    return '#' + path + (qs ? '?' + qs : '');
  }

  // Helper: hymns index
  async function getHymnsData() {
    const data = await fetchJson('data/hymns.json');
    if (!cache.hymnIndexByKey) {
      const map = new Map();
      data.rows.forEach((row, idx) => {
        map.set(row[0], { row, idx });
      });
      cache.hymnIndexByKey = map;
    }
    return data;
  }

  // =========================================================
  // PAGE 1: HOME (#/)
  // =========================================================
  async function renderHome() {
    setTitle('');
    setActiveNav('home');
    showLoading();

    try {
      const meta = await fetchJson('data/meta.json');
      const c = meta.counts || {};
      const updated = formatTaipeiTime(meta.generated_at);

      appEl.innerHTML = `
        <section class="hero">
          <h1>主恢復詩歌翻譯</h1>
          <p class="hero-intro">中英詩歌逐行對照語料庫，供翻譯詩歌時查用詞、節奏與押韻</p>
          <form class="hero-search" id="home-search-form">
            <input type="search" id="home-search-input" placeholder="輸入中文或英文歌詞片語（例如：得勝、grace、生命）…" aria-label="搜尋歌詞">
            <button type="submit" class="btn btn-primary">搜尋歌詞</button>
          </form>
        </section>

        <section class="stats-grid" aria-label="語料庫統計">
          <div class="stat-item">
            <div class="stat-num">${fmtNum(c.hymns)}</div>
            <div class="stat-label">詩歌對數</div>
          </div>
          <div class="stat-item">
            <div class="stat-num">${fmtNum(c.pairs)}</div>
            <div class="stat-label">逐行對照</div>
          </div>
          <div class="stat-item">
            <div class="stat-num">${fmtNum(c.annotations)}</div>
            <div class="stat-label">翻譯註解</div>
          </div>
          <div class="stat-item">
            <div class="stat-num">${fmtNum(c.rhymes)}</div>
            <div class="stat-label">韻腳詞</div>
          </div>
          <div class="stat-item">
            <div class="stat-num">${fmtNum(c.verses)}</div>
            <div class="stat-label">經節</div>
          </div>
        </section>
        ${updated ? `<p class="muted small" style="text-align:center;margin-top:-0.4rem;">資料更新時間：${esc(updated)}</p>` : ''}

        <section class="quick-grid" aria-label="功能選單">
          <a class="quick-card" href="#/search">
            <h3>逐行搜尋</h3>
            <p>依中英文詞彙、中文字數、英文音節篩選全庫歌詞對照。</p>
          </a>
          <a class="quick-card" href="#/hymns">
            <h3>詩歌目錄</h3>
            <p>依編號、歌名與翻譯方向瀏覽全部 ${fmtNum(c.hymns)} 首中英對照詩歌。</p>
          </a>
          <a class="quick-card" href="#/isaiah">
            <h3>Isaiah 定稿譯文</h3>
            <p>檢視 15 首 Isaiah 定稿詩歌譯文與逐行中英對照。</p>
          </a>
          <a class="quick-card" href="#/rhyme">
            <h3>韻腳表</h3>
            <p>依 16 韻部瀏覽並搜尋詩歌常用押韻詞彙與出現頻率。</p>
          </a>
          <a class="quick-card" href="#/bible">
            <h3>恢復本經文</h3>
            <p>中英對照查詢聖經恢復本經文，支援縮寫與章節跳轉。</p>
          </a>
          <a class="quick-card" href="#/handbook">
            <h3>翻譯手冊</h3>
            <p>中文詩歌寫法、去除翻譯腔、英文寫法與 Isaiah 翻譯原則。</p>
          </a>
          <a class="quick-card" href="#/counter">
            <h3>字數／音節計算器</h3>
            <p>即時計算中文字數、英文音節與旋律音符數對比。</p>
          </a>
          <a class="quick-card" href="#/about">
            <h3>關於與來源</h3>
            <p>語料來源、對齊方式、註解說明與資料統計。</p>
          </a>
        </section>
      `;

      const form = document.getElementById('home-search-form');
      const input = document.getElementById('home-search-input');
      form.addEventListener('submit', e => {
        e.preventDefault();
        const q = input.value.trim();
        const params = new URLSearchParams();
        if (q) params.set('q', q);
        location.hash = buildHash('/search', params);
      });
    } catch (_) {
      showError('資料載入失敗，請重新整理');
    }
  }

  // =========================================================
  // PAGE 2: BILINGUAL LINE SEARCH (#/search)
  // =========================================================
  async function renderSearch(params) {
    setTitle('逐行搜尋');
    setActiveNav('search');

    const initQ = params.get('q') || '';
    const initF = ['zh', 'en', 'both'].includes(params.get('f')) ? params.get('f') : 'both';
    const initZc = params.get('zc') || '';
    const initEs = params.get('es') || '';
    const initSrc = params.get('src') === 'all' ? 'all' : 'p';

    appEl.innerHTML = `
      <h1>逐行搜尋</h1>
      <div class="filter-bar">
        <div class="filter-field grow">
          <label for="s-q">關鍵詞（中文忽略標點空白，英文不分大小寫）</label>
          <input type="search" id="s-q" value="${esc(initQ)}" placeholder="輸入中文或英文詞句，或留空僅用字數／音節篩選">
        </div>
        <div class="filter-field">
          <label for="s-f">搜尋範圍</label>
          <select id="s-f">
            <option value="both"${initF === 'both' ? ' selected' : ''}>中英皆搜</option>
            <option value="zh"${initF === 'zh' ? ' selected' : ''}>僅搜中文</option>
            <option value="en"${initF === 'en' ? ' selected' : ''}>僅搜英文</option>
          </select>
        </div>
        <div class="filter-field">
          <label for="s-zc">中文字數</label>
          <input type="text" id="s-zc" value="${esc(initZc)}" placeholder="如 7 或 7-9">
        </div>
        <div class="filter-field">
          <label for="s-es">英文音節</label>
          <input type="text" id="s-es" value="${esc(initEs)}" placeholder="如 8 或 6-8">
        </div>
        <div class="filter-field">
          <label for="s-src">對齊來源</label>
          <select id="s-src">
            <option value="p"${initSrc === 'p' ? ' selected' : ''}>只看逐行對齊</option>
            <option value="all"${initSrc === 'all' ? ' selected' : ''}>含模糊對齊</option>
          </select>
        </div>
      </div>
      <div id="search-status" class="muted small" style="margin-bottom:0.75rem;">載入語料庫中…</div>
      <div id="search-results" class="result-list"></div>
      <div id="search-more" class="pagination"></div>
    `;

    const qEl = document.getElementById('s-q');
    const fEl = document.getElementById('s-f');
    const zcEl = document.getElementById('s-zc');
    const esEl = document.getElementById('s-es');
    const srcEl = document.getElementById('s-src');
    const statusEl = document.getElementById('search-status');
    const resultsEl = document.getElementById('search-results');
    const moreEl = document.getElementById('search-more');

    let hymnsData, linesData;
    try {
      [hymnsData, linesData] = await Promise.all([
        getHymnsData(),
        fetchJson('data/lines.json')
      ]);
    } catch (_) {
      statusEl.innerHTML = '<div class="error-box">資料載入失敗，請重新整理</div>';
      return;
    }

    const hymnRows = hymnsData.rows;
    const lineRows = linesData.rows;

    // Precompute normalized Chinese & lowercase English once per session
    if (!linesData._normZh) {
      const n = lineRows.length;
      const normZh = new Array(n);
      const lowerEn = new Array(n);
      for (let i = 0; i < n; i++) {
        normZh[i] = normalizeZh(lineRows[i][4]);
        lowerEn[i] = String(lineRows[i][3] || '').toLowerCase();
      }
      linesData._normZh = normZh;
      linesData._lowerEn = lowerEn;
    }

    const normZhArr = linesData._normZh;
    const lowerEnArr = linesData._lowerEn;

    let currentMatches = [];
    let renderedCount = 0;
    const PAGE_SIZE = 200;

    function syncUrl() {
      const p = new URLSearchParams();
      const q = qEl.value.trim();
      if (q) p.set('q', q);
      if (fEl.value !== 'both') p.set('f', fEl.value);
      if (zcEl.value.trim()) p.set('zc', zcEl.value.trim());
      if (esEl.value.trim()) p.set('es', esEl.value.trim());
      if (srcEl.value !== 'p') p.set('src', srcEl.value);
      const newHash = buildHash('/search', p);
      if (location.hash !== newHash) {
        history.replaceState(null, '', newHash);
      }
    }

    function renderBatch(q, scope) {
      const end = Math.min(renderedCount + PAGE_SIZE, currentMatches.length);
      const frag = [];
      for (let k = renderedCount; k < end; k++) {
        const idx = currentMatches[k];
        const row = lineRows[idx];
        const [hIdx, stanza, lineNo, en, zh, es, zc, src] = row;
        const h = hymnRows[hIdx] || [];
        const key = h[0] || '';
        const enId = h[1] || '';
        const zhId = h[2] || '';
        const enTitle = h[3] || '';
        const zhTitle = h[4] || '';

        const zhHtml = (q && (scope === 'both' || scope === 'zh')) ? highlightZh(zh, q) : esc(zh);
        const enHtml = (q && (scope === 'both' || scope === 'en')) ? highlightEn(en, q) : esc(en);

        let fuzzyBadge = '';
        if (src && src !== 'p') {
          const conf = src.replace(/^x:/, '');
          const confZh = conf === 'high' ? '高' : conf === 'medium' ? '中' : conf === 'low' ? '低' : conf;
          fuzzyBadge = `<span class="badge badge-fuzzy">模糊對齊（${esc(confZh)}）</span>`;
        }

        const link = `#/hymn/${encodeURIComponent(key)}?s=${encodeURIComponent(stanza)}&n=${encodeURIComponent(lineNo)}`;
        frag.push(`
          <article class="result-item">
            <div class="result-lines">
              <div class="result-zh">${zhHtml}</div>
              <div class="result-en">${enHtml}</div>
            </div>
            <div class="result-meta">
              <a href="${link}"><strong>${esc(zhTitle || enTitle || key)}</strong></a>
              <span>${esc(zhId)}${zhId && enId ? ' / ' : ''}${esc(enId)}</span>
              <span>${esc(formatStanzaLabel(stanza))} 第 ${esc(lineNo)} 行</span>
              ${zc != null ? `<span class="badge badge-count">${esc(zc)} 字</span>` : ''}
              ${es != null ? `<span class="badge badge-count">${esc(es)} 音節</span>` : ''}
              ${fuzzyBadge}
            </div>
          </article>
        `);
      }

      resultsEl.insertAdjacentHTML('beforeend', frag.join(''));
      renderedCount = end;

      if (renderedCount < currentMatches.length) {
        moreEl.innerHTML = `<button type="button" class="btn" id="btn-load-more">顯示更多（已顯示 ${fmtNum(renderedCount)} / ${fmtNum(currentMatches.length)}）</button>`;
        document.getElementById('btn-load-more').addEventListener('click', () => renderBatch(q, scope));
      } else {
        moreEl.innerHTML = '';
      }
    }

    function runSearch() {
      syncUrl();
      const q = qEl.value.trim();
      const scope = fEl.value;
      const zcRange = parseRange(zcEl.value);
      const esRange = parseRange(esEl.value);
      const onlyExact = srcEl.value === 'p';

      const qZh = normalizeZh(q);
      const qEn = q.toLowerCase();

      resultsEl.innerHTML = '';
      moreEl.innerHTML = '';
      renderedCount = 0;

      if (!q && !zcRange && !esRange) {
        statusEl.textContent = `共載入 ${fmtNum(lineRows.length)} 行歌詞。請輸入關鍵詞，或設定中文字數／英文音節條件開始搜尋。`;
        return;
      }

      const matches = [];
      for (let i = 0; i < lineRows.length; i++) {
        const row = lineRows[i];
        if (onlyExact && row[7] !== 'p') continue;
        if (zcRange && !inRange(row[6], zcRange)) continue;
        if (esRange && !inRange(row[5], esRange)) continue;

        if (q) {
          let hit = false;
          if ((scope === 'both' || scope === 'zh') && qZh && normZhArr[i].includes(qZh)) {
            hit = true;
          }
          if (!hit && (scope === 'both' || scope === 'en') && qEn && lowerEnArr[i].includes(qEn)) {
            hit = true;
          }
          if (!hit) continue;
        }
        matches.push(i);
      }

      currentMatches = matches;
      if (!matches.length) {
        statusEl.textContent = '找不到符合條件的詩歌行。';
        return;
      }

      statusEl.textContent = `共找到 ${fmtNum(matches.length)} 筆符合結果。`;
      renderBatch(q, scope);
    }

    let timer = null;
    function debouncedSearch() {
      clearTimeout(timer);
      timer = setTimeout(runSearch, 250);
    }

    qEl.addEventListener('input', debouncedSearch);
    zcEl.addEventListener('input', debouncedSearch);
    esEl.addEventListener('input', debouncedSearch);
    fEl.addEventListener('change', runSearch);
    srcEl.addEventListener('change', runSearch);

    runSearch();
  }

  // =========================================================
  // PAGE 3: HYMNS DIRECTORY (#/hymns)
  // =========================================================
  async function renderHymns(params) {
    setTitle('詩歌目錄');
    setActiveNav('hymns');
    showLoading();

    try {
      const data = await getHymnsData();
      const rows = data.rows;
      const initQ = params.get('q') || '';
      const initDir = params.get('dir') || 'all';
      let currentPage = Math.max(1, Number(params.get('page')) || 1);
      const PER_PAGE = 100;

      appEl.innerHTML = `
        <h1>詩歌目錄</h1>
        <div class="filter-bar">
          <div class="filter-field grow">
            <label for="h-q">篩選編號或標題（中文／英文）</label>
            <input type="search" id="h-q" value="${esc(initQ)}" placeholder="例如：395、ch/298、主、Jesus">
          </div>
          <div class="filter-field">
            <label for="h-dir">翻譯方向</label>
            <select id="h-dir">
              <option value="all"${initDir === 'all' ? ' selected' : ''}>全部方向</option>
              <option value="en->zh"${initDir === 'en->zh' ? ' selected' : ''}>英譯中</option>
              <option value="zh->en"${initDir === 'zh->en' ? ' selected' : ''}>中譯英</option>
              <option value="unknown"${initDir === 'unknown' ? ' selected' : ''}>方向未定</option>
            </select>
          </div>
        </div>
        <div id="h-status" class="muted small" style="margin-bottom:0.6rem;"></div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>中文標題</th>
                <th>English Title</th>
                <th>編號</th>
                <th>方向</th>
                <th>節／註</th>
              </tr>
            </thead>
            <tbody id="h-tbody"></tbody>
          </table>
        </div>
        <div id="h-pager" class="pagination"></div>
      `;

      const qEl = document.getElementById('h-q');
      const dirEl = document.getElementById('h-dir');
      const statusEl = document.getElementById('h-status');
      const tbodyEl = document.getElementById('h-tbody');
      const pagerEl = document.getElementById('h-pager');

      function update(resetPage) {
        if (resetPage) currentPage = 1;
        const q = qEl.value.trim().toLowerCase();
        const dir = dirEl.value;

        const filtered = rows.filter(r => {
          if (dir !== 'all' && r[7] !== dir) return false;
          if (!q) return true;
          return (
            String(r[1] || '').toLowerCase().includes(q) ||
            String(r[2] || '').toLowerCase().includes(q) ||
            String(r[3] || '').toLowerCase().includes(q) ||
            String(r[4] || '').toLowerCase().includes(q)
          );
        });

        const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
        if (currentPage > totalPages) currentPage = totalPages;

        const p = new URLSearchParams();
        if (qEl.value.trim()) p.set('q', qEl.value.trim());
        if (dir !== 'all') p.set('dir', dir);
        if (currentPage > 1) p.set('page', String(currentPage));
        const newHash = buildHash('/hymns', p);
        if (location.hash !== newHash) history.replaceState(null, '', newHash);

        const start = (currentPage - 1) * PER_PAGE;
        const slice = filtered.slice(start, start + PER_PAGE);

        statusEl.textContent = `共 ${fmtNum(filtered.length)} 首詩歌（第 ${currentPage} / ${totalPages} 頁）`;

        if (!slice.length) {
          tbodyEl.innerHTML = '<tr><td colspan="5" class="empty-state">找不到符合條件的詩歌。</td></tr>';
          pagerEl.innerHTML = '';
          return;
        }

        tbodyEl.innerHTML = slice.map(r => {
          const [key, enId, zhId, enTitle, zhTitle, , , rDir, , , , , nStanzas, nAnn] = r;
          const href = `#/hymn/${encodeURIComponent(key)}`;
          return `
            <tr>
              <td><a href="${href}"><strong>${esc(zhTitle || '（無中文標題）')}</strong></a></td>
              <td><a href="${href}">${esc(enTitle || '')}</a></td>
              <td class="small muted">${esc(zhId)}${zhId && enId ? ' / ' : ''}${esc(enId)}</td>
              <td>${directionBadge(rDir)}</td>
              <td class="small muted">${esc(nStanzas)} 節 / ${esc(nAnn)} 註</td>
            </tr>
          `;
        }).join('');

        if (totalPages > 1) {
          pagerEl.innerHTML = `
            <button type="button" class="btn" id="h-prev"${currentPage <= 1 ? ' disabled' : ''}>上一頁</button>
            <span class="small muted">第 ${currentPage} / ${totalPages} 頁</span>
            <button type="button" class="btn" id="h-next"${currentPage >= totalPages ? ' disabled' : ''}>下一頁</button>
          `;
          document.getElementById('h-prev').addEventListener('click', () => {
            if (currentPage > 1) {
              currentPage--;
              update(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          });
          document.getElementById('h-next').addEventListener('click', () => {
            if (currentPage < totalPages) {
              currentPage++;
              update(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          });
        } else {
          pagerEl.innerHTML = '';
        }
      }

      let timer = null;
      qEl.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => update(true), 200);
      });
      dirEl.addEventListener('change', () => update(true));
      update(false);
    } catch (_) {
      showError('資料載入失敗，請重新整理');
    }
  }

  // =========================================================
  // PAGE 4: HYMN DETAIL (#/hymn/<key>)
  // =========================================================
  async function renderHymnDetail(key, params) {
    setTitle('詩歌對照');
    setActiveNav('hymns');
    showLoading();

    const targetStanza = params.get('s');
    const targetLine = params.get('n') ? Number(params.get('n')) : null;

    try {
      const [hymnsData, hymnDetail, books] = await Promise.all([
        getHymnsData(),
        fetchJson(`data/hymn/${encodeURIComponent(key)}.json`),
        fetchJson('data/bible/books.json')
      ]);

      const entry = cache.hymnIndexByKey.get(key);
      const row = entry ? entry.row : null;
      const idx = entry ? entry.idx : -1;
      const prevRow = idx > 0 ? hymnsData.rows[idx - 1] : null;
      const nextRow = idx >= 0 && idx < hymnsData.rows.length - 1 ? hymnsData.rows[idx + 1] : null;

      const enId = row ? row[1] : hymnDetail.en_id;
      const zhId = row ? row[2] : hymnDetail.zh_id;
      const enTitle = row ? row[3] : '';
      const zhTitle = row ? row[4] : '';
      const meter = row ? row[5] : '';
      const category = row ? row[6] : '';
      const dir = row ? row[7] : 'unknown';
      const enUrl = row ? row[8] : '';
      const zhUrl = row ? row[9] : '';
      const enCredit = row ? row[10] : '';
      const zhCredit = row ? row[11] : '';

      setTitle(zhTitle || enTitle || key);

      // Group annotations by stanza
      const annByStanza = new Map();
      for (const a of (hymnDetail.ann || [])) {
        const sKey = String(a.s || '');
        if (!annByStanza.has(sKey)) annByStanza.set(sKey, []);
        annByStanza.get(sKey).push(a);
      }

      function renderRefHtml(ref) {
        if (!ref) return '';
        const parsed = parseBibleRef(ref, books);
        if (parsed) {
          const p = new URLSearchParams();
          if (parsed.verseStart) {
            p.set('v', parsed.verseEnd && parsed.verseEnd !== parsed.verseStart
              ? `${parsed.verseStart}-${parsed.verseEnd}`
              : String(parsed.verseStart));
          }
          const href = buildHash(`/bible/${parsed.book.b}/${parsed.chapter}`, p);
          return `<a class="ann-ref" href="${href}">[經文：${esc(ref)}]</a>`;
        }
        return `<span class="ann-ref muted">[經文：${esc(ref)}]</span>`;
      }

      function renderStanzaAnnotations(stanzaKey) {
        const list = annByStanza.get(String(stanzaKey)) || [];
        if (!list.length) return '';

        const grouped = new Map();
        for (const a of list) {
          const k = a.k || 'terms';
          if (!grouped.has(k)) grouped.set(k, []);
          grouped.get(k).push(a);
        }

        const kinds = [...grouped.keys()].sort((a, b) => {
          const ia = ANN_KIND_ORDER.indexOf(a);
          const ib = ANN_KIND_ORDER.indexOf(b);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });

        const groupsHtml = kinds.map(k => {
          const items = grouped.get(k);
          const itemsHtml = items.map(a => {
            const pair = a.en || a.zh
              ? `<div class="ann-pair">${esc(a.en || '')}${a.en && a.zh ? ' → ' : ''}${esc(a.zh || '')}${renderRefHtml(a.ref)}</div>`
              : (a.ref ? `<div class="ann-pair">${renderRefHtml(a.ref)}</div>` : '');
            const note = a.note ? `<div class="ann-note">${esc(a.note)}</div>` : '';
            return `<li class="ann-item">${pair}${note}</li>`;
          }).join('');
          return `
            <div class="ann-group">
              <div class="ann-kind">${esc(ANN_KIND_LABELS[k] || k)}</div>
              <ul class="ann-list">${itemsHtml}</ul>
            </div>
          `;
        }).join('');

        return `
          <details class="ann-details">
            <summary>翻譯註解 (${list.length})</summary>
            ${groupsHtml}
          </details>
        `;
      }

      const stanzasHtml = (hymnDetail.stanzas || []).map(st => {
        const sLabel = String(st.s || '');
        const zhLines = st.zh || [];
        const enLines = st.en || [];
        const isAligned = st.aligned !== 0;

        let bodyHtml = '';
        if (isAligned) {
          const maxLen = Math.max(zhLines.length, enLines.length);
          const rowsHtml = [];
          for (let i = 0; i < maxLen; i++) {
            const zh = zhLines[i] || '';
            const en = enLines[i] || '';
            const lineNo = i + 1;
            const isTarget = targetStanza === sLabel && targetLine === lineNo;
            const zc = countCjk(zh);
            const es = countEnglishSyllables(en);
            rowsHtml.push(`
              <div class="bilingual-row${isTarget ? ' highlighted' : ''}"${isTarget ? ' id="target-line"' : ''}>
                <div class="bilingual-cell">
                  <span class="line-text">${esc(zh)}</span>
                  ${zh ? `<span class="line-count">${zc} 字</span>` : ''}
                </div>
                <div class="bilingual-cell">
                  <span class="line-text">${esc(en)}</span>
                  ${en ? `<span class="line-count">${es} 音節</span>` : ''}
                </div>
              </div>
            `);
          }
          bodyHtml = `<div class="bilingual-rows">${rowsHtml.join('')}</div>`;
        } else {
          const zhHtml = zhLines.map((zh, i) => {
            const isTarget = targetStanza === sLabel && targetLine === i + 1;
            return `
              <div class="unaligned-line${isTarget ? ' highlighted' : ''}"${isTarget ? ' id="target-line"' : ''}>
                <span class="line-text">${esc(zh)}</span>
                <span class="line-count">${countCjk(zh)} 字</span>
              </div>
            `;
          }).join('');
          const enHtml = enLines.map(en => `
            <div class="unaligned-line">
              <span class="line-text">${esc(en)}</span>
              <span class="line-count">${countEnglishSyllables(en)} 音節</span>
            </div>
          `).join('');
          bodyHtml = `
            <div class="notice-box">本節中英行數不同，只並列顯示，未逐行對齊</div>
            <div class="unaligned-grid">
              <div>
                <div class="unaligned-col-title">中文（${zhLines.length} 行）</div>
                ${zhHtml}
              </div>
              <div>
                <div class="unaligned-col-title">English（${enLines.length} 行）</div>
                ${enHtml}
              </div>
            </div>
          `;
        }

        return `
          <section class="stanza-card">
            <h2 class="stanza-label">${esc(formatStanzaLabel(sLabel))}</h2>
            ${bodyHtml}
            ${renderStanzaAnnotations(sLabel)}
          </section>
        `;
      }).join('');

      const creditText = zhCredit && enCredit && zhCredit !== enCredit
        ? `${zhCredit} / ${enCredit}`
        : (zhCredit || enCredit);

      appEl.innerHTML = `
        <header class="hymn-header">
          <h1 class="hymn-title-zh">${esc(zhTitle || enTitle || key)}</h1>
          ${enTitle && zhTitle ? `<div class="hymn-title-en">${esc(enTitle)}</div>` : ''}
          <div class="meta-list">
            <span>${directionBadge(dir)}</span>
            ${zhId || enId ? `<span>編號：${esc(zhId)}${zhId && enId ? ' / ' : ''}${esc(enId)}</span>` : ''}
            ${meter ? `<span>格律：${esc(meter)}</span>` : ''}
            ${category ? `<span>分類：${esc(category)}</span>` : ''}
            ${creditText ? `<span>作者：${esc(creditText)}</span>` : ''}
          </div>
          <div class="hymn-links">
            ${zhUrl ? `<a class="btn" href="${esc(zhUrl)}" target="_blank" rel="noopener">hymnal.net 中文原頁</a>` : ''}
            ${enUrl ? `<a class="btn" href="${esc(enUrl)}" target="_blank" rel="noopener">hymnal.net English</a>` : ''}
            <a class="btn" href="#/hymns">返回詩歌目錄</a>
          </div>
        </header>

        ${stanzasHtml}

        <nav class="hymn-nav" aria-label="上下首詩歌">
          ${prevRow ? `<a class="btn" href="#/hymn/${encodeURIComponent(prevRow[0])}">上一首：${esc(prevRow[4] || prevRow[3] || prevRow[0])}</a>` : '<span></span>'}
          ${nextRow ? `<a class="btn" href="#/hymn/${encodeURIComponent(nextRow[0])}">下一首：${esc(nextRow[4] || nextRow[3] || nextRow[0])}</a>` : '<span></span>'}
        </nav>
      `;

      const targetEl = document.getElementById('target-line');
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch (_) {
      showError('找不到此詩歌或資料載入失敗，請重新整理');
    }
  }

  // =========================================================
  // PAGE 5: ISAIAH FINALIZED TRANSLATIONS (#/isaiah)
  // =========================================================
  async function renderIsaiah(songSlug) {
    setTitle('Isaiah 定稿譯文');
    setActiveNav('isaiah');
    showLoading();

    try {
      const data = await fetchJson('data/isaiah.json');
      // Group rows by zh_id, then stanza
      const songsMap = new Map();
      for (const r of data.rows) {
        const [enId, zhId, enTitle, zhTitle, source, stanza, lineNo, en, zh, es, zc] = r;
        if (!songsMap.has(zhId)) {
          songsMap.set(zhId, { enId, zhId, enTitle, zhTitle, source, stanzas: new Map(), lineCount: 0 });
        }
        const song = songsMap.get(zhId);
        if (!song.stanzas.has(stanza)) song.stanzas.set(stanza, []);
        song.stanzas.get(stanza).push({ lineNo, en, zh, es, zc });
        song.lineCount++;
      }

      const songs = [...songsMap.values()];

      if (songSlug) {
        const decoded = decodeURIComponent(songSlug);
        const song = songsMap.get(decoded);
        if (!song) {
          showError('找不到指定的譯文。');
          return;
        }
        setTitle(`${song.zhTitle || song.enTitle} — Isaiah 定稿譯文`);

        const stanzasHtml = [...song.stanzas.entries()].map(([stLabel, lines]) => {
          const rowsHtml = lines.map(l => `
            <div class="bilingual-row">
              <div class="bilingual-cell">
                <span class="line-text">${esc(l.zh)}</span>
                <span class="line-count">${l.zc != null ? l.zc : countCjk(l.zh)} 字</span>
              </div>
              <div class="bilingual-cell">
                <span class="line-text">${esc(l.en)}</span>
                <span class="line-count">${l.es != null ? l.es : countEnglishSyllables(l.en)} 音節</span>
              </div>
            </div>
          `).join('');
          return `
            <section class="stanza-card">
              <h2 class="stanza-label">${esc(formatStanzaLabel(stLabel))}</h2>
              <div class="bilingual-rows">${rowsHtml}</div>
            </section>
          `;
        }).join('');

        appEl.innerHTML = `
          <div style="margin-bottom:0.85rem;">
            <a class="btn" href="#/isaiah">返回 Isaiah 定稿譯文列表</a>
          </div>
          <header class="hymn-header">
            <h1 class="hymn-title-zh">${esc(song.zhTitle)}</h1>
            ${song.enTitle ? `<div class="hymn-title-en">${esc(song.enTitle)}</div>` : ''}
            <div class="meta-list">
              <span>來源：${esc(song.source)}</span>
              <span>編號：${esc(song.zhId)}</span>
              <span>共 ${song.stanzas.size} 節、${song.lineCount} 行</span>
            </div>
          </header>
          ${stanzasHtml}
        `;
        return;
      }

      const cardsHtml = songs.map(s => `
        <a class="quick-card" href="#/isaiah/${encodeURIComponent(s.zhId)}">
          <h3>${esc(s.zhTitle || s.enTitle)}</h3>
          ${s.enTitle ? `<p style="margin-bottom:0.35rem;color:var(--text);">${esc(s.enTitle)}</p>` : ''}
          <p>${esc(s.source)} ｜ ${s.stanzas.size} 節・${s.lineCount} 行</p>
        </a>
      `).join('');

      appEl.innerHTML = `
        <h1>Isaiah 定稿譯文</h1>
        <p class="muted">共收錄 ${songs.length} 首定稿譯文，點擊任一首檢視完整中英逐行對照與字數／音節統計。</p>
        <div class="quick-grid">${cardsHtml}</div>
      `;
    } catch (_) {
      showError('資料載入失敗，請重新整理');
    }
  }

  // =========================================================
  // PAGE 6: RHYME TABLE (#/rhyme)
  // =========================================================
  async function renderRhyme(params) {
    setTitle('韻腳表');
    setActiveNav('rhyme');
    showLoading();

    try {
      const data = await fetchJson('data/rhymes.json');
      const groups = data.groups || [];
      let activeGroup = params.get('g') || (groups[0] ? groups[0].g : '');
      const initQ = params.get('q') || '';

      function parseCountWeight(cntStr) {
        if (!cntStr) return 0;
        const nums = String(cntStr).split(',').map(s => Number(s.trim())).filter(n => !isNaN(n));
        if (!nums.length) return 0;
        return Math.max(...nums);
      }

      function tierClass(cntStr) {
        const w = parseCountWeight(cntStr);
        if (w >= 20) return 'rhyme-tier-3';
        if (w >= 6) return 'rhyme-tier-2';
        if (w >= 1) return 'rhyme-tier-1';
        return '';
      }

      function renderChip(word, cntStr) {
        const cls = tierClass(cntStr);
        const sup = cntStr ? `<sup>(${esc(cntStr)})</sup>` : '';
        return `<span class="rhyme-chip ${cls}">${esc(word)}${sup}</span>`;
      }

      appEl.innerHTML = `
        <h1>韻腳表</h1>
        <p class="muted small">括號數字是該韻腳在詩歌本出現的次數，越常見越優先。</p>
        <div class="filter-bar">
          <div class="filter-field grow">
            <label for="r-q">搜尋韻腳字或詞（跨全部 16 韻部查詢）</label>
            <input type="search" id="r-q" value="${esc(initQ)}" placeholder="輸入單字或詞彙（例如：愛、光、心、無比）">
          </div>
        </div>
        <div id="r-search-results"></div>
        <div id="r-tabs" class="rhyme-tabs" role="tablist"></div>
        <div id="r-content"></div>
      `;

      const qEl = document.getElementById('r-q');
      const searchResEl = document.getElementById('r-search-results');
      const tabsEl = document.getElementById('r-tabs');
      const contentEl = document.getElementById('r-content');

      function renderTabs() {
        tabsEl.innerHTML = groups.map(grp => `
          <button type="button" class="rhyme-tab${grp.g === activeGroup ? ' active' : ''}" data-g="${esc(grp.g)}" role="tab" aria-selected="${grp.g === activeGroup}">
            ${esc(grp.g)}
          </button>
        `).join('');
        tabsEl.querySelectorAll('.rhyme-tab').forEach(btn => {
          btn.addEventListener('click', () => {
            activeGroup = btn.dataset.g;
            renderTabs();
            renderGroupContent();
          });
        });
      }

      function renderGroupContent() {
        const grp = groups.find(x => x.g === activeGroup) || groups[0];
        if (!grp) {
          contentEl.innerHTML = '';
          return;
        }
        contentEl.innerHTML = (grp.subs || []).map(sub => `
          <section class="rhyme-sub">
            <h2 class="rhyme-sub-title">${esc(sub.r)}</h2>
            <div class="rhyme-chips">
              ${(sub.words || []).map(([w, cnt]) => renderChip(w, cnt)).join('')}
            </div>
          </section>
        `).join('');
      }

      function runRhymeSearch() {
        const q = qEl.value.trim();
        if (!q) {
          searchResEl.innerHTML = '';
          tabsEl.style.display = '';
          contentEl.style.display = '';
          return;
        }
        tabsEl.style.display = 'none';
        contentEl.style.display = 'none';

        const hits = [];
        for (const grp of groups) {
          for (const sub of (grp.subs || [])) {
            const matchedWords = (sub.words || []).filter(([w]) => String(w).includes(q));
            if (matchedWords.length) {
              hits.push({ g: grp.g, r: sub.r, words: matchedWords });
            }
          }
        }

        if (!hits.length) {
          searchResEl.innerHTML = '<div class="empty-state">韻腳表裏找不到包含此字詞的項目。</div>';
          return;
        }

        searchResEl.innerHTML = `
          <p class="muted small">共在 ${hits.length} 個韻部裏找到符合「${esc(q)}」的韻腳詞：</p>
          ${hits.map(h => `
            <section class="rhyme-sub">
              <h2 class="rhyme-sub-title">韻部 ${esc(h.g)} ／ ${esc(h.r)}</h2>
              <div class="rhyme-chips">
                ${h.words.map(([w, cnt]) => renderChip(w, cnt)).join('')}
              </div>
            </section>
          `).join('')}
        `;
      }

      qEl.addEventListener('input', runRhymeSearch);
      renderTabs();
      renderGroupContent();
      if (initQ) runRhymeSearch();
    } catch (_) {
      showError('資料載入失敗，請重新整理');
    }
  }

  // =========================================================
  // PAGE 7: BIBLE (#/bible and #/bible/<b>/<chapter>?v=16)
  // =========================================================
  async function renderBible(bookCode, chapterStr, params) {
    setTitle('恢復本經文');
    setActiveNav('bible');
    showLoading();

    try {
      const books = await fetchJson('data/bible/books.json');
      const currentBook = books.find(b => b.b.toLowerCase() === String(bookCode || '').toLowerCase()) || books.find(b => b.b === 'John') || books[0];
      let currentChapter = Math.max(1, Math.min(currentBook.chapters, Number(chapterStr) || 1));

      const vParam = params.get('v') || '';
      let hlStart = null;
      let hlEnd = null;
      if (vParam) {
        const m = vParam.match(/^(\d+)(?:-(\d+))?$/);
        if (m) {
          hlStart = Number(m[1]);
          hlEnd = m[2] ? Number(m[2]) : hlStart;
        }
      }

      setTitle(`${currentBook.zhFull} 第 ${currentChapter} 章 — 恢復本經文`);

      const otOptions = books.filter(b => b.t === 'OT').map(b =>
        `<option value="${esc(b.b)}"${b.b === currentBook.b ? ' selected' : ''}>${esc(b.zhFull)} (${esc(b.en)})</option>`
      ).join('');
      const ntOptions = books.filter(b => b.t === 'NT').map(b =>
        `<option value="${esc(b.b)}"${b.b === currentBook.b ? ' selected' : ''}>${esc(b.zhFull)} (${esc(b.en)})</option>`
      ).join('');

      const chOptions = [];
      for (let c = 1; c <= currentBook.chapters; c++) {
        chOptions.push(`<option value="${c}"${c === currentChapter ? ' selected' : ''}>第 ${c} 章</option>`);
      }

      appEl.innerHTML = `
        <h1>恢復本經文查詢</h1>
        <div class="filter-bar">
          <div class="filter-field grow">
            <label for="b-ref">快速跳轉經節（如 約3:16、約三16、John 3:16、Jn 3:16-18、羅8、Rom 8:28）</label>
            <div style="display:flex;gap:0.45rem;">
              <input type="text" id="b-ref" placeholder="輸入書卷章節…" style="flex:1;">
              <button type="button" class="btn btn-primary" id="b-ref-go">跳轉</button>
            </div>
          </div>
          <div class="filter-field">
            <label for="b-book">書卷</label>
            <select id="b-book">
              <optgroup label="舊約">${otOptions}</optgroup>
              <optgroup label="新約">${ntOptions}</optgroup>
            </select>
          </div>
          <div class="filter-field">
            <label for="b-ch">章</label>
            <select id="b-ch">${chOptions.join('')}</select>
          </div>
        </div>
        <div id="b-ref-err" class="muted small" style="color:var(--err-text);margin:-0.5rem 0 0.75rem;"></div>

        <div class="filter-bar">
          <div class="filter-field grow">
            <label for="b-kw">在本卷書（${esc(currentBook.zhFull)}）內搜尋關鍵詞（中文或英文）</label>
            <input type="search" id="b-kw" placeholder="輸入關鍵詞於本書卷裏搜尋…">
          </div>
        </div>
        <div id="b-kw-results"></div>

        <div id="b-chapter-view">
          <div class="loading">載入經文中…</div>
        </div>

        <p class="muted small" style="margin-top:1rem;">經文：聖經恢復本（Living Stream Ministry）</p>
      `;

      const refInput = document.getElementById('b-ref');
      const refGo = document.getElementById('b-ref-go');
      const refErr = document.getElementById('b-ref-err');
      const bookSel = document.getElementById('b-book');
      const chSel = document.getElementById('b-ch');
      const kwInput = document.getElementById('b-kw');
      const kwResEl = document.getElementById('b-kw-results');
      const chViewEl = document.getElementById('b-chapter-view');

      function jumpRef() {
        refErr.textContent = '';
        const parsed = parseBibleRef(refInput.value, books);
        if (!parsed) {
          refErr.textContent = '無法辨識此經節格式，請試試如「約3:16」、「約三16」或「Rom 8:28」。';
          return;
        }
        const p = new URLSearchParams();
        if (parsed.verseStart) {
          p.set('v', parsed.verseEnd && parsed.verseEnd !== parsed.verseStart
            ? `${parsed.verseStart}-${parsed.verseEnd}`
            : String(parsed.verseStart));
        }
        location.hash = buildHash(`/bible/${parsed.book.b}/${parsed.chapter}`, p);
      }

      refGo.addEventListener('click', jumpRef);
      refInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') jumpRef();
      });

      bookSel.addEventListener('change', () => {
        location.hash = `#/bible/${encodeURIComponent(bookSel.value)}/1`;
      });

      chSel.addEventListener('change', () => {
        location.hash = `#/bible/${encodeURIComponent(currentBook.b)}/${chSel.value}`;
      });

      const bookData = await fetchJson(`data/bible/${encodeURIComponent(currentBook.b)}.json`);
      const verses = (bookData.c && bookData.c[String(currentChapter)]) || [];

      const prevCh = currentChapter > 1 ? currentChapter - 1 : null;
      const nextCh = currentChapter < currentBook.chapters ? currentChapter + 1 : null;

      chViewEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem;">
          <h2 style="margin:0;">${esc(currentBook.zhFull)} ${esc(currentBook.en)} 第 ${currentChapter} 章</h2>
          <div style="display:flex;gap:0.4rem;">
            ${prevCh ? `<a class="btn" href="#/bible/${encodeURIComponent(currentBook.b)}/${prevCh}">上一章</a>` : ''}
            ${nextCh ? `<a class="btn" href="#/bible/${encodeURIComponent(currentBook.b)}/${nextCh}">下一章</a>` : ''}
          </div>
        </div>
        <div class="verse-list">
          ${verses.map(([vNum, en, zh]) => {
            const isHl = hlStart != null && vNum >= hlStart && vNum <= hlEnd;
            const isFirstHl = hlStart != null && vNum === hlStart;
            return `
              <div class="verse-row${isHl ? ' highlighted' : ''}"${isFirstHl ? ' id="target-verse"' : ''}>
                <div class="verse-num">${esc(vNum)}</div>
                <div class="verse-zh">${esc(zh)}</div>
                <div class="verse-en">${esc(en)}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      const targetVerseEl = document.getElementById('target-verse');
      if (targetVerseEl) {
        targetVerseEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      // Keyword search within loaded book
      let kwTimer = null;
      kwInput.addEventListener('input', () => {
        clearTimeout(kwTimer);
        kwTimer = setTimeout(() => {
          const q = kwInput.value.trim();
          if (!q) {
            kwResEl.innerHTML = '';
            chViewEl.style.display = '';
            return;
          }
          chViewEl.style.display = 'none';
          const qZh = normalizeZh(q);
          const qEn = q.toLowerCase();
          const hits = [];
          const chapters = Object.keys(bookData.c || {}).map(Number).sort((a, b) => a - b);
          for (const ch of chapters) {
            for (const [vNum, en, zh] of bookData.c[String(ch)]) {
              const zhHit = qZh && normalizeZh(zh).includes(qZh);
              const enHit = qEn && String(en).toLowerCase().includes(qEn);
              if (zhHit || enHit) {
                hits.push({ ch, vNum, en, zh });
              }
            }
          }
          if (!hits.length) {
            kwResEl.innerHTML = `<div class="empty-state">在${esc(currentBook.zhFull)}裏找不到「${esc(q)}」。</div>`;
            return;
          }
          const shown = hits.slice(0, 150);
          kwResEl.innerHTML = `
            <p class="muted small">在${esc(currentBook.zhFull)}裏找到 ${fmtNum(hits.length)} 節${hits.length > 150 ? '（顯示前 150 節）' : ''}：</p>
            <div class="verse-list">
              ${shown.map(h => `
                <div class="verse-row">
                  <div class="verse-num"><a href="#/bible/${encodeURIComponent(currentBook.b)}/${h.ch}?v=${h.vNum}">${h.ch}:${h.vNum}</a></div>
                  <div class="verse-zh">${highlightZh(h.zh, q)}</div>
                  <div class="verse-en">${highlightEn(h.en, q)}</div>
                </div>
              `).join('')}
            </div>
          `;
        }, 200);
      });
    } catch (_) {
      showError('經文資料載入失敗，請重新整理');
    }
  }

  // =========================================================
  // PAGE 8: HANDBOOK (#/handbook and #/handbook/<id>)
  // =========================================================
  async function renderHandbook(id) {
    setTitle('翻譯手冊');
    setActiveNav('handbook');
    showLoading();

    try {
      const list = await fetchJson('data/handbooks/index.json');

      if (!id) {
        appEl.innerHTML = `
          <h1>翻譯手冊</h1>
          <p class="muted">收錄四份詩歌翻譯參考手冊，點擊閱讀全文與目錄。</p>
          <div class="quick-grid">
            ${list.map(item => `
              <a class="quick-card" href="#/handbook/${encodeURIComponent(item.id)}">
                <h3>${esc(item.title)}</h3>
                <p>${esc(item.file)}</p>
              </a>
            `).join('')}
          </div>
        `;
        return;
      }

      const doc = list.find(x => x.id === id);
      if (!doc) {
        showError('找不到指定的翻譯手冊。');
        return;
      }

      setTitle(`${doc.title} — 翻譯手冊`);
      const mdText = await fetchText(`data/handbooks/${encodeURIComponent(doc.file)}`);
      const rendered = window.MarkdownRenderer.render(mdText);

      const navLinks = list.map(item => `
        <a class="btn${item.id === id ? ' btn-primary' : ''}" href="#/handbook/${encodeURIComponent(item.id)}">${esc(item.title)}</a>
      `).join('');

      const tocHtml = rendered.toc.length ? `
        <aside class="toc-box" aria-label="手冊目錄">
          <div class="toc-title">本篇目錄</div>
          <ul class="toc-list">
            ${rendered.toc.map(t => `
              <li class="toc-h${t.level}">
                <a href="javascript:void(0)" data-scroll-to="${esc(t.id)}">${esc(t.title)}</a>
              </li>
            `).join('')}
          </ul>
        </aside>
      ` : '';

      appEl.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-bottom:1rem;">
          ${navLinks}
        </div>
        <div class="${rendered.toc.length ? 'handbook-layout' : ''}">
          ${tocHtml}
          <article class="markdown-body">${rendered.html}</article>
        </div>
      `;

      appEl.querySelectorAll('[data-scroll-to]').forEach(a => {
        a.addEventListener('click', e => {
          e.preventDefault();
          const target = document.getElementById(a.dataset.scrollTo);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    } catch (_) {
      showError('手冊資料載入失敗，請重新整理');
    }
  }

  // =========================================================
  // PAGE 9: COUNTER (#/counter)
  // =========================================================
  function renderCounter() {
    setTitle('字數／音節計算器');
    setActiveNav('counter');

    const defaultOverrideText = [
      'every=2',
      'heaven=2',
      'spirit=2',
      'jesus=2',
      'fire=1',
      'our=1',
      'hour=1',
      'power=2',
      'lord=1',
      'glory=2',
      'the=1'
    ].join(', ');

    appEl.innerHTML = `
      <h1>字數／音節計算器</h1>
      <p class="muted small">中文僅計算漢字（忽略標點與空白）；英文音節為程式估算，可能與實際唱法差 1，可在下方自訂例外詞表。</p>

      <div class="counter-inputs">
        <div class="card">
          <label for="c-zh" style="display:block;font-weight:600;margin-bottom:0.4rem;">中文歌詞（每行一句）</label>
          <textarea id="c-zh" rows="7" placeholder="貼上中文歌詞，每行一句…"></textarea>
        </div>
        <div class="card">
          <label for="c-en" style="display:block;font-weight:600;margin-bottom:0.4rem;">English Lyrics（每行一句）</label>
          <textarea id="c-en" rows="7" placeholder="Paste English lyrics, one line per row..."></textarea>
        </div>
      </div>

      <div class="filter-bar">
        <div class="filter-field grow">
          <label for="c-melody">旋律音符數（選填，以逗號分隔每行音符數，例如：8,6,8,6）</label>
          <input type="text" id="c-melody" placeholder="例如：8,6,8,6">
        </div>
        <div class="filter-field grow">
          <label for="c-overrides">英文音節自訂例外（格式 word=N，逗號分隔）</label>
          <input type="text" id="c-overrides" value="${esc(defaultOverrideText)}">
        </div>
      </div>

      <div id="c-summary" class="muted small" style="margin-bottom:0.65rem;"></div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>行</th>
              <th>中文</th>
              <th>字數</th>
              <th>English</th>
              <th>音節（估）</th>
              <th>旋律</th>
              <th>對比</th>
            </tr>
          </thead>
          <tbody id="c-tbody"></tbody>
        </table>
      </div>
    `;

    const zhEl = document.getElementById('c-zh');
    const enEl = document.getElementById('c-en');
    const melEl = document.getElementById('c-melody');
    const ovEl = document.getElementById('c-overrides');
    const sumEl = document.getElementById('c-summary');
    const tbodyEl = document.getElementById('c-tbody');

    function parseOverrides(str) {
      const map = Object.assign({}, DEFAULT_SYLLABLE_OVERRIDES);
      const parts = String(str || '').split(/[,，\n]+/);
      for (const part of parts) {
        const m = part.trim().match(/^([a-zA-Z]+)\s*=\s*(\d+)$/);
        if (m) map[m[1].toLowerCase()] = Number(m[2]);
      }
      return map;
    }

    function recalc() {
      const zhLines = zhEl.value ? zhEl.value.replace(/\r\n?/g, '\n').split('\n') : [];
      const enLines = enEl.value ? enEl.value.replace(/\r\n?/g, '\n').split('\n') : [];
      const melNums = melEl.value.trim()
        ? melEl.value.split(/[,，\s]+/).map(s => Number(s.trim())).filter(n => !isNaN(n) && n > 0)
        : [];
      const overrides = parseOverrides(ovEl.value);

      const maxLines = Math.max(zhLines.length, enLines.length, melNums.length);
      if (maxLines === 0) {
        sumEl.textContent = '請在上方輸入中文或英文歌詞以即時計算。';
        tbodyEl.innerHTML = '<tr><td colspan="7" class="empty-state">尚未輸入歌詞。</td></tr>';
        return;
      }

      let totalZh = 0;
      let totalEn = 0;
      let totalMel = 0;
      let mismatches = 0;
      const hasBoth = zhLines.some(l => l.trim()) && enLines.some(l => l.trim());
      const rows = [];

      for (let i = 0; i < maxLines; i++) {
        const zh = zhLines[i] || '';
        const en = enLines[i] || '';
        const zc = zh.trim() ? countCjk(zh) : 0;
        const es = en.trim() ? countEnglishSyllables(en, overrides) : 0;
        const mel = i < melNums.length ? melNums[i] : null;

        totalZh += zc;
        totalEn += es;
        if (mel != null) totalMel += mel;

        const notes = [];
        let mismatch = false;
        if (hasBoth && zh.trim() && en.trim() && zc !== es) {
          mismatch = true;
          const diff = zc - es;
          notes.push(`中英差 ${diff > 0 ? '+' + diff : diff}`);
        }
        if (mel != null) {
          if (zh.trim() && zc !== mel) {
            mismatch = true;
            notes.push(`中文≠旋律(${mel})`);
          }
          if (en.trim() && es !== mel) {
            mismatch = true;
            notes.push(`英文≠旋律(${mel})`);
          }
        }
        if (mismatch) mismatches++;

        rows.push(`
          <tr class="${mismatch ? 'row-mismatch' : ''}">
            <td class="muted small">${i + 1}</td>
            <td>${esc(zh)}</td>
            <td><strong>${zh.trim() ? zc : '—'}</strong></td>
            <td>${esc(en)}</td>
            <td><strong>${en.trim() ? es : '—'}</strong></td>
            <td>${mel != null ? mel : '—'}</td>
            <td class="small">${notes.length ? esc(notes.join('；')) : (zh.trim() || en.trim() ? '一致' : '—')}</td>
          </tr>
        `);
      }

      rows.push(`
        <tr style="background:var(--surface-alt);font-weight:700;">
          <td>合計</td>
          <td>共 ${maxLines} 行</td>
          <td>${totalZh}</td>
          <td></td>
          <td>${totalEn}</td>
          <td>${melNums.length ? totalMel : '—'}</td>
          <td class="small">${mismatches ? `${mismatches} 行不合` : '全部一致'}</td>
        </tr>
      `);

      sumEl.textContent = `合計：中文 ${totalZh} 字｜英文約 ${totalEn} 音節${melNums.length ? `｜旋律 ${totalMel} 音符` : ''}${mismatches ? `｜${mismatches} 行有差異` : ''}`;
      tbodyEl.innerHTML = rows.join('');
    }

    zhEl.addEventListener('input', recalc);
    enEl.addEventListener('input', recalc);
    melEl.addEventListener('input', recalc);
    ovEl.addEventListener('input', recalc);
    recalc();
  }

  // =========================================================
  // PAGE 10: ABOUT (#/about)
  // =========================================================
  async function renderAbout() {
    setTitle('關於與來源');
    setActiveNav('about');
    showLoading();

    try {
      const meta = await fetchJson('data/meta.json');
      const c = meta.counts || {};
      const updated = formatTaipeiTime(meta.generated_at);

      appEl.innerHTML = `
        <h1>關於與來源</h1>
        <div class="card">
          <h2>資料來源</h2>
          <ul>
            <li>詩歌歌詞來源：<a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a>（Living Stream Ministry 水流職事站）。</li>
            <li>聖經經文來源：<a href="https://www.lsm.org/" target="_blank" rel="noopener">聖經恢復本（Living Stream Ministry）</a>。</li>
          </ul>

          <h2>使用說明與限制</h2>
          <ul>
            <li><strong>翻譯註解</strong>：本站詩歌頁裏的翻譯註解由 AI 協助產生，並經部分人工檢核，<strong>只供翻譯參考，不是官方定譯</strong>。</li>
            <li><strong>逐行對齊</strong>：中英歌詞主要依行次位置對齊；由於中文詩歌常跨行調動語序，部分語意對應可能分布在相鄰行內。行數不同的詩節則並列顯示，未強制逐行對齊。</li>
            <li><strong>英文音節估算</strong>：英文音節數由程式規則估算，實際唱詩時可能因連讀或分音而與估算值相差 1。</li>
          </ul>

          <h2>語料庫統計</h2>
          <div class="stats-grid">
            <div class="stat-item"><div class="stat-num">${fmtNum(c.hymns)}</div><div class="stat-label">詩歌對數</div></div>
            <div class="stat-item"><div class="stat-num">${fmtNum(c.stanzas)}</div><div class="stat-label">詩節數</div></div>
            <div class="stat-item"><div class="stat-num">${fmtNum(c.pairs)}</div><div class="stat-label">逐行對照</div></div>
            <div class="stat-item"><div class="stat-num">${fmtNum(c.pairs_extra)}</div><div class="stat-label">模糊對齊</div></div>
            <div class="stat-item"><div class="stat-num">${fmtNum(c.isaiah_pairs)}</div><div class="stat-label">Isaiah 譯文行數</div></div>
            <div class="stat-item"><div class="stat-num">${fmtNum(c.annotations)}</div><div class="stat-label">翻譯註解</div></div>
            <div class="stat-item"><div class="stat-num">${fmtNum(c.rhymes)}</div><div class="stat-label">韻腳詞</div></div>
            <div class="stat-item"><div class="stat-num">${fmtNum(c.verses)}</div><div class="stat-label">恢復本經節</div></div>
          </div>
          ${updated ? `<p class="muted small">資料更新時間：${esc(updated)}</p>` : ''}
        </div>
      `;
    } catch (_) {
      showError('資料載入失敗，請重新整理');
    }
  }

  // =========================================================
  // ROUTER
  // =========================================================
  async function route() {
    const { path, params } = parseHash();
    const parts = path.split('/').filter(Boolean);

    if (parts.length === 0) {
      await renderHome();
    } else if (parts[0] === 'search') {
      await renderSearch(params);
    } else if (parts[0] === 'hymns') {
      await renderHymns(params);
    } else if (parts[0] === 'hymn' && parts[1]) {
      await renderHymnDetail(decodeURIComponent(parts[1]), params);
    } else if (parts[0] === 'isaiah') {
      const slug = parts.slice(1).join('/');
      await renderIsaiah(slug || null);
    } else if (parts[0] === 'rhyme') {
      await renderRhyme(params);
    } else if (parts[0] === 'bible') {
      await renderBible(parts[1] || null, parts[2] || null, params);
    } else if (parts[0] === 'handbook') {
      await renderHandbook(parts[1] ? decodeURIComponent(parts[1]) : null);
    } else if (parts[0] === 'counter') {
      renderCounter();
    } else if (parts[0] === 'about') {
      await renderAbout();
    } else {
      setTitle('找不到頁面');
      setActiveNav('');
      appEl.innerHTML = `
        <div class="card" style="text-align:center;padding:2rem;">
          <h1>找不到頁面</h1>
          <p class="muted">您所開啟的路徑不存在。</p>
          <a class="btn btn-primary" href="#/">返回首頁</a>
        </div>
      `;
    }
  }

  window.addEventListener('hashchange', () => {
    window.scrollTo(0, 0);
    route();
  });

  window.addEventListener('DOMContentLoaded', route);
})();
