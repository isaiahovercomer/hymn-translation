/*
 * compose.js — 詩歌初創（#/compose）
 * 依經節範圍、真理重點、創作類別與參照詩歌架構，呼叫 Worker 的 POST /api/compose 產生詩歌初稿，
 * 之後可圈選、鎖定、編輯，再產生第二輪、第三輪。工作內容存在本機（localStorage）。
 * 需要 app.js 提供的 window.__hymnKit。
 */
(function () {
  'use strict';

  const STORE_KEY = 'hymn-compose-v1';
  const HIST_KEY = 'hymn-compose-history-v1';
  const HIST_MAX = 30;
  const REQUEST_TIMEOUT_MS = 180000;

  const I18N = window.__hymnI18n || { isEnglish: () => false };
  const kit = () => window.__hymnKit || {};
  const isEn = () => Boolean(I18N.isEnglish && I18N.isEnglish());

  const STR = {
    zh: {
      pageTitle: '詩歌初創',
      tabTranslate: '詩歌初譯',
      tabCompose: '詩歌初創',
      kicker: '詩歌初創',
      heroTitle: '從經文與真理，寫一首新的詩歌',
      heroIntro: '選定真理範圍與創作類別，參照既有詩歌的架構，產生可唱的初稿；再圈選、鎖定、編輯，一輪一輪修到滿意。',
      guideLink: '使用教學',
      step1: '一、真理範圍',
      refsLabel: '經節出處',
      refsPlaceholder: '例：弗三16-19；約一1-4, 14；羅八2',
      refsHint: '可直接輸入，或用下面的選單加入。多段用「；」分開。',
      pickBook: '書卷',
      pickFrom: '起',
      pickTo: '迄',
      chapter: '章',
      verse: '節',
      addPassage: '加入',
      themeLabel: '想表達的重點（選填）',
      themePlaceholder: '例：基督作生命分賜到我們裏面，使我們被變化、被建造……也可貼上信息綱要。',
      namesLabel: '名字作詩歌（選填）',
      namesHint: '輸入全名或名字都可以，會去掉姓，把名字的兩個字嵌入詩歌，並照聖經與恢復本註解連結名字的意義（規則同「主恢復寶寶命名大師」）。',
      namePlaceholder: '例：簡晨光',
      addName: '＋ 新增名字',
      removeName: '移除這個名字',
      nameModeLabel: '嵌入方式',
      nameModeAuto: '自動（先藏頭，太勉強就嵌在句中）',
      nameModeAcrostic: '藏頭（每行第一個字）',
      nameModeInline: '嵌在句中（每行一字，位置不拘）',
      nameEnHint: '英文創作時，名字以字義融入歌詞，不嵌入中文字。',
      nameLooking: '查名字的意義…',
      nameTogether: '兩字一起出現',
      nameChecked: '{name}：{how}（第 {lines} 行）',
      nameHowAcrostic: '藏頭',
      nameHowInline: '嵌在句中',
      nameHowScattered: '有嵌入但沒有連續',
      nameHowMissing: '沒有嵌好',
      errScriptureNames: '經文詩歌一字不改，不能嵌入名字；請改選其他類別，或清空名字。',
      truthHymnsLabel: '真理上參照的詩歌（選填）',
      truthHymnsPlaceholder: '例：大本 539、補充本 216、Hymns 501',
      truthTextLabel: '真理上參照的內容（選填，貼上詩歌或文字）',
      step2: '二、創作類別',
      catScripture: '經文詩歌',
      catScriptureDesc: '一字都不更改，只安排斷行、分節、反覆，配上曲調。',
      catTruth: '真理性詩歌',
      catTruthDesc: '多節並行，客觀陳明真理（李常受弟兄的詩歌多為此類）。',
      catExperience: '經歷性詩歌',
      catExperienceDesc: '主觀、出自經歷，多是向主的禱告。',
      catMixed: '綜合類',
      catMixedDesc: '真理與經歷並重，例如前幾節講真理，末節轉為禱告。',
      mixedPlanLabel: '綜合安排（選填）',
      mixedPlanPlaceholder: '例：第1–3節真理，第4節與副歌向主禱告',
      step3: '三、架構與曲調',
      refHymnsLabel: '參照架構的詩歌',
      refHymnsPlaceholder: '例：大本 298、補充本 216，或貼 hymnal.net 網址',
      refUrlPlaceholder: '或貼上其他詩歌網址',
      refUrlBtn: '擷取歌詞',
      refTextLabel: '或貼上參照詩歌的歌詞（只學架構，不抄詞句）',
      tuneLabel: '套用曲調（選填，填一首詩歌，依它的每行字數／音節）',
      tunePlaceholder: '例：大本 298',
      meterLabel: '韻律／每行字數',
      meterPlaceholder: '例：8.7.8.7 或 7,7,7,7',
      meterPreset: '常用',
      meterCustom: '自訂',
      stanzasLabel: '節數',
      stanzasAuto: '自動',
      chorusLabel: '要有副歌',
      rhymeLabel: '韻式',
      rhymeAuto: '自動',
      rhymeNone: '不押韻',
      titleLabel: '詩題（選填）',
      langLabel: '創作語言',
      langZh: '中文',
      langEn: '英文',
      generate: '產生初稿',
      startOver: '重新開始',
      startOverConfirm: '要清除目前的創作嗎？（已存到「我的詩歌」的不受影響）',
      offline: '目前離線，連線後才能產生。',
      working: '正在創作… {sec} 秒（約 20–90 秒）',
      workingRound: '正在產生第 {n} 輪… {sec} 秒',
      done: '完成第 {n} 輪，共 {lines} 行，用時 {sec} 秒。',
      errPrefix: '產生失敗：{msg}',
      errTimeout: '等候逾時，請稍後再試。',
      errNotLive: '創作服務正在上線中，請稍後再試。',
      errNoBasis: '請至少輸入經節出處、想表達的重點、名字或真理參照。',
      errScriptureNeedsVerses: '經文詩歌必須輸入經節出處。',
      errRefs: '看不懂這段經節：{seg}',
      errHymn: '找不到這首詩歌：{seg}',
      errExtract: '擷取失敗：{msg}',
      extracting: '擷取中…',
      extracted: '已擷取〈{title}〉',
      resolving: '正在整理經節與參照詩歌…',
      versesCount: '{n} 節',
      tuneCounts: '曲調每行：{counts}',
      resultTitle: '初稿結果',
      legend: '有底線的詞句出自經文（實線）或參照詩歌（虛線），點一下可以看出處；每行右邊是字數／曲調要求（紅色＝不合）、經文出處與 🔓 鎖定。',
      statsHeading: '語料庫統計',
      statsLoading: '統計載入中…',
      editDone: '完成編輯',
      saveEdits: '儲存編輯',
      editsSaved: '已儲存編輯，並存到我的詩歌',
      editHint: '直接點任一行修改，按 Enter 換到完成；字數會即時重算，綠色底線是你改過的行。',
      markHint: '選取要改的字詞，再按出現的「圈選」；點行號可以圈整行，點已圈選的字可以取消。',
      markThis: '圈選',
      reviseHint: '圈選要改的地方、鎖定滿意的行、或直接編輯後，按「產生第 {n} 輪」。',
      roundsAria: '輪次',
      shot: '存成圖片',
      roundLabel: '第 {n} 輪',
      stanzaLabel: '第 {n} 節',
      chorus: '副歌',
      meterShown: '韻律 {meter}',
      modelShown: '模型 {model}',
      notes: '說明',
      sources: '依據',
      scriptureOk: '經文逐字核對通過',
      scriptureFixed: '這次沒有取得合適的斷行安排，已依字數用原文自動斷行（請自行調整斷行與反覆，或再產生一次）',
      repeatTag: '反覆',
      markMode: '圈選',
      markModeOn: '圈選中（按這裏結束）',
      editMode: '編輯',
      editModeOn: '完成編輯',
      lockHint: '鎖定這一行（下一輪不改）',
      unlockHint: '解除鎖定',
      marksTitle: '圈選要改的地方',
      marksEmpty: '還沒有圈選。按「圈選」後選取歌詞文字，或點行號圈選整行。',
      markNotePlaceholder: '想怎麼改（選填）',
      removeMark: '移除',
      instructionLabel: '這一輪想怎麼改（選填）',
      instructionPlaceholder: '例：第2節更多經歷；副歌短一點；多用「那靈」',
      keepStructure: '保持行數與分節',
      nextRound: '產生第 {n} 輪',
      copy: '複製歌詞',
      copied: '已複製',
      download: '下載文字檔',
      sendToTranslate: '送去翻譯',
      sendConfirm: '初譯頁目前有內容，要清除並換成這首詩歌嗎？',
      save: '存到我的詩歌',
      saved: '已存到我的詩歌',
      historyTitle: '我的創作稿（也列在「我的詩歌」）',
      openFailed: '找不到這份創作稿',
      historyEmpty: '還沒有存過的創作稿。',
      historyLoad: '載入',
      historyDelete: '刪除',
      historyDeleteConfirm: '確定刪除這份創作稿？',
      historyLoadConfirm: '載入會取代目前畫面上的創作，要繼續嗎？',
      untitled: '（未命名）',
      countUnitZh: '字',
      countUnitEn: '音節',
      viewingOld: '你正在看第 {n} 輪；下一輪會以這一輪為底稿。',
      disclaimer: '初稿只供參考，真理與用詞請對照恢復本與職事話語仔細斟酌。',
      lineMarked: '整行已圈選'
    },
    en: {
      pageTitle: 'Compose',
      tabTranslate: 'Translate',
      tabCompose: 'Compose',
      kicker: 'Hymn Composing',
      heroTitle: 'Write a new hymn from the Word and the truth',
      heroIntro: 'Choose the scope of truth and the kind of hymn, borrow the structure of an existing hymn, and get a singable first draft. Then mark, lock and edit, round by round. ',
      guideLink: 'User guide',
      step1: '1. Scope of truth',
      refsLabel: 'Scripture references',
      refsPlaceholder: 'e.g. Eph. 3:16-19; John 1:1-4, 14; Rom. 8:2',
      refsHint: 'Type them, or add them with the pickers below. Separate passages with ";".',
      pickBook: 'Book',
      pickFrom: 'From',
      pickTo: 'To',
      chapter: 'ch.',
      verse: 'v.',
      addPassage: 'Add',
      themeLabel: 'What you want to express (optional)',
      themePlaceholder: 'e.g. Christ as life dispensed into us to transform and build us… You may paste a message outline.',
      namesLabel: 'Names in the hymn (optional)',
      namesHint: 'Type a full name or the given name. The surname is dropped and the two characters of the given name are woven into the hymn, linked to their meaning from the Bible and Recovery Version footnotes (same rules as the Baby Naming Master site).',
      namePlaceholder: 'e.g. 簡晨光',
      addName: '+ Add a name',
      removeName: 'Remove this name',
      nameModeLabel: 'How to embed',
      nameModeAuto: 'Auto (acrostic first; inside the lines if forced)',
      nameModeAcrostic: 'Acrostic (first character of each line)',
      nameModeInline: 'Inside the lines (one per line, any position)',
      nameEnHint: 'When composing in English, names are woven in by their meaning, not as Chinese characters.',
      nameLooking: 'Looking up the names…',
      nameTogether: 'Together in',
      nameChecked: '{name}: {how} (line {lines})',
      nameHowAcrostic: 'acrostic',
      nameHowInline: 'inside the lines',
      nameHowScattered: 'present but not consecutive',
      nameHowMissing: 'not embedded',
      errScriptureNames: 'A Scripture song cannot change a word, so names cannot be embedded. Choose another kind or clear the names.',
      truthHymnsLabel: 'Hymns to draw truth from (optional)',
      truthHymnsPlaceholder: 'e.g. Hymns 501, 539, or Chinese 大本 298',
      truthTextLabel: 'Text to draw truth from (optional, paste lyrics or notes)',
      step2: '2. Kind of hymn',
      catScripture: 'Scripture song',
      catScriptureDesc: 'Not one word changed; only line breaks, stanzas and repeats are arranged for a tune.',
      catTruth: 'Truth hymn',
      catTruthDesc: 'Parallel stanzas presenting the truth objectively (like most of Witness Lee\'s hymns).',
      catExperience: 'Experiential hymn',
      catExperienceDesc: 'Subjective, from experience, mostly a prayer to the Lord.',
      catMixed: 'Mixed',
      catMixedDesc: 'Truth and experience together, e.g. truth first, then a prayer in the last stanza.',
      mixedPlanLabel: 'How to mix (optional)',
      mixedPlanPlaceholder: 'e.g. stanzas 1–3 truth; stanza 4 and chorus a prayer',
      step3: '3. Structure & tune',
      refHymnsLabel: 'Hymns to borrow the structure from',
      refHymnsPlaceholder: 'e.g. Hymns 501, 1151, or a hymnal.net URL',
      refUrlPlaceholder: 'or paste another hymn URL',
      refUrlBtn: 'Fetch lyrics',
      refTextLabel: 'Or paste a reference hymn (structure only, wording is not copied)',
      tuneLabel: 'Use the tune of (optional: a hymn whose line counts to follow)',
      tunePlaceholder: 'e.g. Hymns 501',
      meterLabel: 'Meter / counts per line',
      meterPlaceholder: 'e.g. 8.7.8.7 or 7,7,7,7',
      meterPreset: 'Common',
      meterCustom: 'Custom',
      stanzasLabel: 'Stanzas',
      stanzasAuto: 'Auto',
      chorusLabel: 'Include a chorus',
      rhymeLabel: 'Rhyme',
      rhymeAuto: 'Auto',
      rhymeNone: 'None',
      titleLabel: 'Title (optional)',
      langLabel: 'Language',
      langZh: 'Chinese',
      langEn: 'English',
      generate: 'Compose draft',
      startOver: 'Start over',
      startOverConfirm: 'Clear the current composition? (Hymns saved to My hymns are kept.)',
      offline: 'You are offline. Connect to compose.',
      working: 'Composing… {sec}s (about 20–90s)',
      workingRound: 'Composing round {n}… {sec}s',
      done: 'Round {n} ready: {lines} lines in {sec}s.',
      errPrefix: 'Failed: {msg}',
      errTimeout: 'Timed out. Please try again later.',
      errNotLive: 'The composing service is being switched on. Please try again shortly.',
      errNoBasis: 'Enter at least a Scripture reference, what you want to express, a name, or a truth reference.',
      errScriptureNeedsVerses: 'A Scripture song needs Scripture references.',
      errRefs: 'Could not read this reference: {seg}',
      errHymn: 'Hymn not found: {seg}',
      errExtract: 'Fetch failed: {msg}',
      extracting: 'Fetching…',
      extracted: 'Fetched "{title}"',
      resolving: 'Looking up verses and reference hymns…',
      versesCount: '{n} vv.',
      tuneCounts: 'Tune line counts: {counts}',
      resultTitle: 'Draft',
      legend: 'Underlined words come from Scripture (solid) or a reference hymn (dashed); tap to see the source. Right of each line: count / tune target (red = off), Scripture reference and 🔓 lock.',
      statsHeading: 'Corpus statistics',
      statsLoading: 'Loading statistics…',
      editDone: 'Done editing',
      saveEdits: 'Save edits',
      editsSaved: 'Edits saved to My hymns',
      editHint: 'Tap any line to change it; press Enter to finish. Counts update live; a green underline marks lines you changed.',
      markHint: 'Select the words to change, then tap the "Mark" button that appears; tap a line number to mark the whole line, or tap marked text to unmark it.',
      markThis: 'Mark',
      reviseHint: 'Mark what to change, lock lines you like, or edit directly, then tap "Compose round {n}".',
      roundsAria: 'Rounds',
      shot: 'Save image',
      roundLabel: 'Round {n}',
      stanzaLabel: 'Stanza {n}',
      chorus: 'Chorus',
      meterShown: 'Meter {meter}',
      modelShown: 'Model {model}',
      notes: 'Notes',
      sources: 'Basis',
      scriptureOk: 'Scripture checked word for word',
      scriptureFixed: 'No usable arrangement came back, so the verses were split by length (adjust breaks and repeats yourself, or compose again).',
      repeatTag: 'repeat',
      markMode: 'Mark',
      markModeOn: 'Marking (tap to stop)',
      editMode: 'Edit',
      editModeOn: 'Editing',
      lockHint: 'Lock this line (keep it next round)',
      unlockHint: 'Unlock',
      marksTitle: 'Marked for change',
      marksEmpty: 'Nothing marked yet. Press "Mark" and select lyric text, or tap a line number to mark the whole line.',
      markNotePlaceholder: 'How to change it (optional)',
      removeMark: 'Remove',
      instructionLabel: 'What to change this round (optional)',
      instructionPlaceholder: 'e.g. more experience in stanza 2; a shorter chorus',
      keepStructure: 'Keep lines and stanzas',
      nextRound: 'Compose round {n}',
      copy: 'Copy lyrics',
      copied: 'Copied',
      download: 'Download text',
      sendToTranslate: 'Send to Translate',
      sendConfirm: 'The Translate page has content. Replace it with this hymn?',
      save: 'Save to My hymns',
      saved: 'Saved to My hymns',
      historyTitle: 'My compositions (also listed in My hymns)',
      openFailed: 'This composition could not be found',
      historyEmpty: 'No saved compositions yet.',
      historyLoad: 'Open',
      historyDelete: 'Delete',
      historyDeleteConfirm: 'Delete this composition?',
      historyLoadConfirm: 'Opening replaces the composition on screen. Continue?',
      untitled: '(untitled)',
      countUnitZh: 'chars',
      countUnitEn: 'syl.',
      viewingOld: 'You are viewing round {n}; the next round will build on it.',
      disclaimer: 'Drafts are for reference only. Weigh every truth and term against the Recovery Version and the ministry.',
      lineMarked: 'Whole line marked'
    }
  };

  function tc(key, vars) {
    const dict = isEn() ? STR.en : STR.zh;
    let s = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : (STR.zh[key] || key);
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : ''));
    return s;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  function uuid() {
    try { return crypto.randomUUID(); } catch (_) { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  }

  function defaultForm() {
    return {
      lang: isEn() ? 'en' : 'zh',
      refsText: '',
      theme: '',
      truthHymnsText: '',
      truthText: '',
      names: [''],
      nameMode: 'auto',
      category: 'truth',
      mixedPlan: '',
      refHymnsText: '',
      refUrl: '',
      refText: '',
      tuneText: '',
      meter: '',
      stanzas: 0,
      chorus: false,
      rhyme: 'auto',
      title: ''
    };
  }

  function freshState() {
    return { id: uuid(), created_at: Date.now(), form: defaultForm(), rounds: [], activeIdx: 0, keepStructure: true, instruction: '' };
  }

  let state = loadState() || freshState();
  const ui = { markMode: false, editMode: false, busy: false, status: '', statusErr: false };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || typeof s !== 'object' || !s.form) return null;
      s.form = Object.assign(defaultForm(), s.form);
      if (!Array.isArray(s.form.names) || !s.form.names.length) s.form.names = [''];
      s.rounds = Array.isArray(s.rounds) ? s.rounds : [];
      s.activeIdx = Math.max(0, Math.min(s.rounds.length - 1, Number(s.activeIdx) || 0));
      if (typeof s.keepStructure !== 'boolean') s.keepStructure = true;
      return s;
    } catch (_) {
      return null;
    }
  }

  let saveTimer = null;
  function saveState(now) {
    clearTimeout(saveTimer);
    const write = () => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); return !state.rounds.length || autoSaveHistory(); }
      catch (_) { window.alert(isEn() ? 'Local storage failed. Copy or download your work before leaving this page.' : '本機儲存失敗。請在離開頁面前複製或下載作品備份。'); return false; }
    };
    if (now) return write();
    saveTimer = setTimeout(write, 300);
  }

  function loadHistory() {
    try {
      const list = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(list) {
    const items = list.slice(0, HIST_MAX);
    // 空間不夠時先減少舊稿的版本紀錄，再不行就只留目前內容
    for (const keep of [Infinity, 3, 1, 0]) {
      const trimmed = keep === Infinity ? items : items.map((h, idx) => {
        if (!Array.isArray(h.versions)) return h;
        const n = idx === 0 ? Math.max(keep, 1) : keep;
        return Object.assign({}, h, { versions: n ? h.versions.slice(-n) : [] });
      });
      try { localStorage.setItem(HIST_KEY, JSON.stringify(trimmed)); return true; } catch (_) {}
    }
    window.alert(isEn() ? 'Draft history could not be saved. Copy or download your work before leaving this page.' : '草稿紀錄儲存失敗。請在離開頁面前複製或下載作品備份。');
    return false;
  }

  function activeRound() {
    return state.rounds[state.activeIdx] || null;
  }

  function lineText(round, i) {
    if (!round) return '';
    if (round.edits && Object.prototype.hasOwnProperty.call(round.edits, i)) return round.edits[i];
    const l = round.result.lines[i];
    return l ? l.out : '';
  }

  // ---------------------------------------------------------------------------
  // Counting
  // ---------------------------------------------------------------------------

  function countFor(text, lang) {
    if (lang === 'zh') {
      const m = String(text || '').match(/[㐀-鿿豈-﫿]/g);
      return m ? m.length : 0;
    }
    const k = kit();
    return typeof k.countEnglishSyllables === 'function' ? k.countEnglishSyllables(text) : String(text || '').split(/\s+/).filter(Boolean).length;
  }

  // ---------------------------------------------------------------------------
  // Scripture references
  // ---------------------------------------------------------------------------

  const ZH_NUM = '零〇一二三四五六七八九十百';
  const ZH_NUM_RE = new RegExp('^[' + ZH_NUM + ']+$');

  function num(raw) {
    const s = String(raw || '').trim();
    if (/^\d+$/.test(s)) return Number(s);
    const k = kit();
    if (ZH_NUM_RE.test(s) && typeof k.parseChineseNumber === 'function') return k.parseChineseNumber(s);
    return NaN;
  }

  async function bookLookup() {
    const k = kit();
    const books = await k.loadBooks();
    const entries = k.buildBibleBookLookup(books).filter(e => !/^約[一二三]$/.test(e.key));
    return { books, entries };
  }

  function matchBook(seg, entries) {
    const s = seg.trim();
    const lower = s.toLowerCase();
    for (const e of entries) {
      if (/^[a-z0-9.\s]+$/i.test(e.key)) {
        if (lower.startsWith(e.lower)) {
          const next = s.slice(e.key.length, e.key.length + 1);
          if (!next || /[\s.0-9]/.test(next)) return { book: e.book, rest: s.slice(e.key.length) };
        }
      } else if (s.startsWith(e.key)) {
        const rest = s.slice(e.key.length);
        if (!rest || /^[\s.:：0-9零〇一二三四五六七八九十百章篇]/.test(rest)) return { book: e.book, rest };
      }
    }
    return null;
  }

  function normalizeRefText(raw) {
    return String(raw || '')
      .replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0))
      .replace(/[：]/g, ':')
      .replace(/[－–—~～〜至到]/g, '-')
      .replace(/[，、]/g, ',')
      .replace(/[；;\n]+/g, ';')
      .replace(/\s*-\s*/g, '-')
      .replace(/\s*:\s*/g, ':');
  }

  // Returns { passages: [{book, c1, v1, c2, v2, whole}], errors: [segment] }
  function parsePassages(raw, entries) {
    const passages = [];
    const errors = [];
    let lastBook = null;
    const N = '(\\d+|[' + ZH_NUM + ']+)';
    const reCV = new RegExp('^' + N + '\\s*[:章篇]\\s*(\\d+)\\s*節?(?:-(?:' + N + '\\s*[:章]\\s*)?(\\d+)\\s*節?)?$');
    const reZhCV = new RegExp('^([' + ZH_NUM + ']+)(\\d+)(?:-(?:([' + ZH_NUM + ']+):?|(\\d+):)?(\\d+))?$');
    const reChap = new RegExp('^' + N + '\\s*[章篇]?(?:-' + N + '\\s*[章篇]?)?$');
    for (const segRaw of normalizeRefText(raw).split(';')) {
      const seg = segRaw.trim().replace(/[。.]$/, '');
      if (!seg) continue;
      const m = matchBook(seg, entries);
      let book = m ? m.book : lastBook;
      let rest = m ? m.rest : seg;
      rest = rest.replace(/^[\s.]+/, '').trim();
      if (!book || !rest) { errors.push(segRaw.trim()); continue; }
      lastBook = book;
      let chap = null;
      let ok = true;
      for (const partRaw of rest.split(',')) {
        const part = partRaw.trim();
        if (!part) continue;
        let x = part.match(reCV);
        if (x) {
          const c1 = num(x[1]);
          const v1 = Number(x[2]);
          const c2 = x[3] ? num(x[3]) : c1;
          const v2 = x[4] ? Number(x[4]) : v1;
          passages.push({ book: book.b, c1, v1, c2, v2 });
          chap = c2;
          continue;
        }
        x = part.match(reZhCV);
        if (x) {
          const c1 = num(x[1]);
          const v1 = Number(x[2]);
          const c2 = x[3] ? num(x[3]) : (x[4] ? Number(x[4]) : c1);
          const v2 = x[5] ? Number(x[5]) : v1;
          passages.push({ book: book.b, c1, v1, c2, v2 });
          chap = c2;
          continue;
        }
        if (chap != null && /^\d+(?:-\d+)?$/.test(part)) {
          const [a, b] = part.split('-').map(Number);
          passages.push({ book: book.b, c1: chap, v1: a, c2: chap, v2: b || a });
          continue;
        }
        x = part.match(reChap);
        if (x && chap == null) {
          const c1 = num(x[1]);
          const c2 = x[2] ? num(x[2]) : c1;
          passages.push({ book: book.b, c1, v1: 1, c2, v2: null, whole: true });
          chap = c2;
          continue;
        }
        ok = false;
      }
      if (!ok) errors.push(segRaw.trim());
    }
    return { passages, errors };
  }

  async function loadBookData(b) {
    return kit().fetchJson('data/bible/' + encodeURIComponent(b) + '.json');
  }

  // Validate against the actual Bible data, fill whole-chapter ends, count verses.
  async function resolvePassages(raw) {
    const text = String(raw || '').trim();
    if (!text) return { passages: [], labels: [], errors: [], total: 0 };
    const { books, entries } = await bookLookup();
    const parsed = parsePassages(text, entries);
    const byB = new Map(books.map(b => [b.b, b]));
    const out = [];
    const labels = [];
    const errors = parsed.errors.slice();
    let total = 0;
    for (const p of parsed.passages) {
      const book = byB.get(p.book);
      if (!book || !Number.isFinite(p.c1) || !Number.isFinite(p.c2) || p.c1 < 1 || p.c2 > book.chapters || p.c2 < p.c1) {
        errors.push(formatPassage(p, book));
        continue;
      }
      let data;
      try { data = await loadBookData(p.book); } catch (_) { data = null; }
      if (!data || !data.c) { errors.push(formatPassage(p, book)); continue; }
      const lastOf = (c) => {
        const vs = data.c[String(c)] || [];
        return vs.length ? Number(vs[vs.length - 1][0]) : 0;
      };
      if (p.whole) p.v2 = lastOf(p.c2);
      if (!lastOf(p.c1) || p.v1 > lastOf(p.c1) || p.v2 > lastOf(p.c2) || (p.c1 === p.c2 && p.v2 < p.v1)) {
        errors.push(formatPassage(p, book));
        continue;
      }
      let n = 0;
      for (let c = p.c1; c <= p.c2; c++) {
        for (const row of (data.c[String(c)] || [])) {
          const v = Number(row[0]);
          if ((c === p.c1 && v < p.v1) || (c === p.c2 && v > p.v2)) continue;
          n++;
        }
      }
      total += n;
      out.push({ book: p.book, c1: p.c1, v1: p.v1, c2: p.c2, v2: p.v2 });
      labels.push({ label: formatPassage(p, book), n });
    }
    return { passages: out, labels, errors, total };
  }

  function formatPassage(p, book) {
    const name = book ? (isEn() ? book.b : book.zh) : p.book;
    const sep = isEn() ? ' ' : '';
    if (p.whole && p.v2 == null) return `${name}${sep}${p.c1}${p.c2 !== p.c1 ? '-' + p.c2 : ''}`;
    if (p.c1 === p.c2) return `${name}${sep}${p.c1}:${p.v1}${p.v2 !== p.v1 ? '-' + p.v2 : ''}`;
    return `${name}${sep}${p.c1}:${p.v1}-${p.c2}:${p.v2}`;
  }

  // ---------------------------------------------------------------------------
  // Hymn references
  // ---------------------------------------------------------------------------

  function hymnalUrl(id) {
    const type = id.split('/')[0];
    const zh = type === 'ch' || type === 'ts';
    return `https://www.hymnal.net/${zh ? 'zh' : 'en'}/hymn/${id}`;
  }

  // Returns { items: [{key, item}], external: [{id|url, label}], errors: [] }
  async function resolveHymns(raw, lang) {
    const text = String(raw || '').trim();
    const res = { items: [], external: [], errors: [] };
    if (!text) return res;
    const hymns = await kit().loadHymns();
    const byEn = new Map();
    const byZh = new Map();
    for (const it of hymns.items) {
      if (it.en_id) byEn.set(it.en_id, it);
      if (it.zh_id) byZh.set(it.zh_id, it);
    }
    const tokens = text.split(/[,，、;；\n]+/).map(s => s.trim()).filter(Boolean);
    for (const tok of tokens) {
      let id = '';
      const url = tok.match(/^https?:\/\/\S+$/i);
      if (url) {
        const hm = tok.match(/hymnal\.net\/(?:en|zh|cn)\/hymn\/([a-z]+)\/(\d+[a-z]?)/i);
        if (hm) id = `${hm[1].toLowerCase() === 'c' ? 'ch' : hm[1].toLowerCase()}/${hm[2]}`;
        else { res.external.push({ url: tok, label: tok }); continue; }
      } else {
        const s = tok.replace(/\s+/g, ' ');
        let m;
        if ((m = s.match(/^(?:大本|大|ch|詩歌)\s*#?\s*(\d+)$/i))) id = 'ch/' + m[1];
        else if ((m = s.match(/^(?:補充本|補充|補|ts)\s*#?\s*(\d+)$/i))) id = 'ts/' + m[1];
        else if ((m = s.match(/^(?:新歌|ns)\s*#?\s*(\d+)$/i))) id = 'ns/' + m[1];
        else if ((m = s.match(/^(?:英文?|英文詩歌|hymns?|h|e)\s*#?\s*(\d+)$/i))) id = 'h/' + m[1];
        else if ((m = s.match(/^#?(\d+)$/))) id = (lang === 'zh' ? 'ch/' : 'h/') + m[1];
        else { res.errors.push(tok); continue; }
      }
      const item = byZh.get(id) || byEn.get(id);
      if (item) {
        if (!res.items.some(x => x.key === item.key)) res.items.push({ key: item.key, item, label: tok });
      } else {
        res.external.push({ url: hymnalUrl(id), label: tok });
      }
    }
    return res;
  }

  async function extractUrl(url) {
    const k = kit();
    const res = await fetch(`${k.API_BASE}/api/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    let data = null;
    try { data = await res.json(); } catch (_) {}
    if (!res.ok || !data || !data.text) {
      throw new Error((data && (data.error || data.message)) || (res.status === 429 ? 'rate limited' : 'HTTP ' + res.status));
    }
    return { title: String(data.title || '').trim(), text: String(data.text || '').trim(), stanzas: data.stanzas || [] };
  }

  function hymnLabel(item, lang) {
    const zhNo = item.zh_id ? item.zh_id.replace(/^ch\//, isEn() ? 'Ch ' : '大本 ').replace(/^ts\//, isEn() ? 'Supp. ' : '補充本 ') : '';
    const enNo = item.en_id ? item.en_id.replace(/^h\//, 'Hymns ').replace(/^ns\//, 'NS ') : '';
    const title = lang === 'zh' ? (item.zh_title || item.en_title) : (item.en_title || item.zh_title);
    const no = lang === 'zh' ? (zhNo || enNo) : (enNo || zhNo);
    return `${no}${isEn() ? ` “${title}”` : `〈${title}〉`}${item.meter ? ' ' + item.meter.replace(/\s*with chorus\.?/i, '+C') : ''}`;
  }

  async function tuneCounts(raw, lang) {
    const res = await resolveHymns(raw, lang);
    let stanzas = null;
    let label = '';
    let key = '';
    let meter = '';
    if (res.items.length) {
      const it = res.items[0].item;
      key = it.key;
      label = hymnLabel(it, lang);
      meter = it.meter || '';
      const data = await kit().fetchJson('data/hymn/' + encodeURIComponent(it.key) + '.json');
      stanzas = (data.stanzas || []).map(s => ({ s: String(s.s || ''), lines: (s[lang] || []).filter(l => String(l).trim()) }));
    } else if (res.external.length) {
      const ex = await extractUrl(res.external[0].url);
      label = ex.title || res.external[0].label;
      stanzas = (ex.stanzas || []).map((s, i) => ({ s: String(s.label || s.s || i + 1), lines: s.lines || [] }));
    } else {
      return null;
    }
    const first = stanzas.find(s => !/^c|chorus/i.test(s.s) && s.lines.length);
    const chorus = stanzas.find(s => /^c|chorus/i.test(s.s) && s.lines.length);
    if (!first) return null;
    return {
      key,
      label,
      meter,
      counts: first.lines.slice(0, 16).map(l => countFor(l, lang)).map(n => Math.max(1, Math.min(30, n))),
      chorusCounts: chorus ? chorus.lines.slice(0, 16).map(l => Math.max(1, Math.min(30, countFor(l, lang)))) : null
    };
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  const METER_PRESETS = ['8.7.8.7', '8.7.8.7.D', 'C.M.', 'C.M.D.', 'L.M.', 'S.M.', '7.7.7.7', '6.6.8.6', '8.8.8.8', '7.6.7.6.D', '10.10.10.10', '11.10.11.10'];

  function catCard(id, title, desc) {
    const f = state.form;
    return `<label class="cmp-cat${f.category === id ? ' active' : ''}">
      <input type="radio" name="cmp-category" value="${id}"${f.category === id ? ' checked' : ''}>
      <span class="cmp-cat-title">${esc(title)}</span>
      <span class="cmp-cat-desc">${esc(desc)}</span>
    </label>`;
  }

  let rootEl = null;

  function render(appEl) {
    rootEl = appEl;
    const k = kit();
    if (k.setTitle) k.setTitle(tc('pageTitle'));
    if (k.setActiveNav) k.setActiveNav('compose');
    const f = state.form;
    const stanzaOpts = [`<option value="0">${esc(tc('stanzasAuto'))}</option>`]
      .concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<option value="${n}"${f.stanzas === n ? ' selected' : ''}>${n}</option>`)).join('');
    const meterOpts = [`<option value="">${esc(tc('meterCustom'))}</option>`]
      .concat(METER_PRESETS.map(m => `<option value="${esc(m)}"${f.meter === m ? ' selected' : ''}>${esc(m)}</option>`)).join('');
    const rhymeOpts = [['auto', tc('rhymeAuto')], ['none', tc('rhymeNone')], ['ABAB', 'ABAB'], ['ABCB', 'ABCB'], ['AABB', 'AABB']]
      .map(([v, l]) => `<option value="${v}"${f.rhyme === v ? ' selected' : ''}>${esc(l)}</option>`).join('');

    appEl.innerHTML = `
      <section class="home-announcements" id="cmp-announcements" hidden aria-label=""></section>

      <section class="home-hero home-hero-art cmp-hero">
        <div class="hero-seal-wrap">
          <img class="hero-seal" src="assets/art/seal-shi.svg" alt="${esc(isEn() ? 'Seal: 詩 (hymn)' : '詩')}" width="88" height="88" decoding="async">
        </div>
        <p class="hero-kicker">${esc(tc('kicker'))}</p>
        <h1>${esc(tc('heroTitle'))}</h1>
        <div class="hero-brush-rule" aria-hidden="true"></div>
        <p class="hero-intro">${esc(tc('heroIntro'))}<a class="guide-intro-link" href="#/guide">${esc(tc('guideLink'))}</a></p>
      </section>

      ${k.renderLocalBannerHtml ? k.renderLocalBannerHtml() : ''}

      <section class="card tool-card cmp-card">
        <h2 class="cmp-step">${esc(tc('step1'))}</h2>
        <div class="tool-field">
          <label for="cmp-refs">${esc(tc('refsLabel'))}</label>
          <input id="cmp-refs" type="text" class="cmp-input" data-field="refsText" placeholder="${esc(tc('refsPlaceholder'))}" value="${esc(f.refsText)}" autocomplete="off">
          <p class="tool-hint">${esc(tc('refsHint'))}</p>
          <div class="cmp-picker" id="cmp-picker">
            <select id="cmp-pick-book" aria-label="${esc(tc('pickBook'))}"><option value="">${esc(tc('pickBook'))}…</option></select>
            <span class="cmp-pick-group"><span class="muted small">${esc(tc('pickFrom'))}</span>
              <select id="cmp-pick-c1" aria-label="${esc(tc('pickFrom'))} ${esc(tc('chapter'))}"></select><span class="muted small">${esc(tc('chapter'))}</span>
              <select id="cmp-pick-v1" aria-label="${esc(tc('pickFrom'))} ${esc(tc('verse'))}"></select><span class="muted small">${esc(tc('verse'))}</span></span>
            <span class="cmp-pick-group"><span class="muted small">${esc(tc('pickTo'))}</span>
              <select id="cmp-pick-c2" aria-label="${esc(tc('pickTo'))} ${esc(tc('chapter'))}"></select><span class="muted small">${esc(tc('chapter'))}</span>
              <select id="cmp-pick-v2" aria-label="${esc(tc('pickTo'))} ${esc(tc('verse'))}"></select><span class="muted small">${esc(tc('verse'))}</span></span>
            <button type="button" class="btn btn-secondary btn-sm" id="cmp-pick-add" disabled>${esc(tc('addPassage'))}</button>
          </div>
          <div class="cmp-chips" id="cmp-refs-preview" aria-live="polite"></div>
        </div>
        <div class="tool-field">
          <label for="cmp-theme">${esc(tc('themeLabel'))}</label>
          <textarea id="cmp-theme" class="cmp-textarea" data-field="theme" rows="3" placeholder="${esc(tc('themePlaceholder'))}">${esc(f.theme)}</textarea>
        </div>
        <div class="tool-field cmp-names-field">
          <label>${esc(tc('namesLabel'))}</label>
          <p class="tool-hint">${esc(tc('namesHint'))}</p>
          <div class="cmp-names" id="cmp-names"></div>
          <div class="cmp-names-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="cmp-add-name">${esc(tc('addName'))}</button>
            <label class="cmp-inline-label" for="cmp-name-mode">${esc(tc('nameModeLabel'))}</label>
            <select id="cmp-name-mode">
              <option value="auto"${f.nameMode === 'auto' ? ' selected' : ''}>${esc(tc('nameModeAuto'))}</option>
              <option value="acrostic"${f.nameMode === 'acrostic' ? ' selected' : ''}>${esc(tc('nameModeAcrostic'))}</option>
              <option value="inline"${f.nameMode === 'inline' ? ' selected' : ''}>${esc(tc('nameModeInline'))}</option>
            </select>
          </div>
          <p class="tool-hint cmp-name-en-hint"${f.lang === 'en' ? '' : ' hidden'}>${esc(tc('nameEnHint'))}</p>
          <div class="cmp-name-preview" id="cmp-name-preview" aria-live="polite"></div>
        </div>
        <div class="tool-field">
          <label for="cmp-truth-hymns">${esc(tc('truthHymnsLabel'))}</label>
          <input id="cmp-truth-hymns" type="text" class="cmp-input" data-field="truthHymnsText" placeholder="${esc(tc('truthHymnsPlaceholder'))}" value="${esc(f.truthHymnsText)}" autocomplete="off">
          <div class="cmp-chips" id="cmp-truth-preview"></div>
        </div>
        <details class="cmp-details"${f.truthText ? ' open' : ''}>
          <summary>${esc(tc('truthTextLabel'))}</summary>
          <textarea id="cmp-truth-text" class="cmp-textarea" data-field="truthText" rows="4">${esc(f.truthText)}</textarea>
        </details>
      </section>

      <section class="card tool-card cmp-card">
        <h2 class="cmp-step">${esc(tc('step2'))}</h2>
        <div class="cmp-cats" role="radiogroup" aria-label="${esc(tc('step2'))}">
          ${catCard('scripture', tc('catScripture'), tc('catScriptureDesc'))}
          ${catCard('truth', tc('catTruth'), tc('catTruthDesc'))}
          ${catCard('experience', tc('catExperience'), tc('catExperienceDesc'))}
          ${catCard('mixed', tc('catMixed'), tc('catMixedDesc'))}
        </div>
        <div class="tool-field cmp-mixed-plan"${f.category === 'mixed' ? '' : ' hidden'}>
          <label for="cmp-mixed">${esc(tc('mixedPlanLabel'))}</label>
          <input id="cmp-mixed" type="text" class="cmp-input" data-field="mixedPlan" placeholder="${esc(tc('mixedPlanPlaceholder'))}" value="${esc(f.mixedPlan)}">
        </div>
      </section>

      <section class="card tool-card cmp-card">
        <h2 class="cmp-step">${esc(tc('step3'))}</h2>
        <div class="tool-field">
          <label for="cmp-ref-hymns">${esc(tc('refHymnsLabel'))}</label>
          <input id="cmp-ref-hymns" type="text" class="cmp-input" data-field="refHymnsText" placeholder="${esc(tc('refHymnsPlaceholder'))}" value="${esc(f.refHymnsText)}" autocomplete="off">
          <div class="cmp-chips" id="cmp-ref-preview"></div>
          <div class="url-import-row cmp-url-row">
            <input id="cmp-ref-url" type="url" class="url-import-input" data-field="refUrl" placeholder="${esc(tc('refUrlPlaceholder'))}" value="${esc(f.refUrl)}" autocomplete="off">
            <button type="button" class="btn btn-secondary url-import-btn" id="cmp-ref-url-btn">${esc(tc('refUrlBtn'))}</button>
          </div>
          <div class="url-import-status" id="cmp-ref-url-status" role="status"></div>
          <details class="cmp-details"${f.refText ? ' open' : ''}>
            <summary>${esc(tc('refTextLabel'))}</summary>
            <textarea id="cmp-ref-text" class="cmp-textarea" data-field="refText" rows="5">${esc(f.refText)}</textarea>
          </details>
        </div>
        <div class="tool-field">
          <label for="cmp-tune">${esc(tc('tuneLabel'))}</label>
          <input id="cmp-tune" type="text" class="cmp-input" data-field="tuneText" placeholder="${esc(tc('tunePlaceholder'))}" value="${esc(f.tuneText)}" autocomplete="off">
          <div class="cmp-chips" id="cmp-tune-preview"></div>
        </div>
        <div class="trans-controls cmp-controls">
          <div class="filter-field grow">
            <label for="cmp-meter">${esc(tc('meterLabel'))}</label>
            <div class="cmp-meter-row">
              <input id="cmp-meter" type="text" data-field="meter" placeholder="${esc(tc('meterPlaceholder'))}" value="${esc(f.meter)}">
              <select id="cmp-meter-preset" aria-label="${esc(tc('meterPreset'))}">${meterOpts}</select>
            </div>
          </div>
          <div class="filter-field">
            <label for="cmp-stanzas">${esc(tc('stanzasLabel'))}</label>
            <select id="cmp-stanzas">${stanzaOpts}</select>
          </div>
          <div class="filter-field">
            <label for="cmp-rhyme">${esc(tc('rhymeLabel'))}</label>
            <select id="cmp-rhyme">${rhymeOpts}</select>
          </div>
          <div class="filter-field">
            <label for="cmp-lang">${esc(tc('langLabel'))}</label>
            <select id="cmp-lang">
              <option value="zh"${f.lang === 'zh' ? ' selected' : ''}>${esc(tc('langZh'))}</option>
              <option value="en"${f.lang === 'en' ? ' selected' : ''}>${esc(tc('langEn'))}</option>
            </select>
          </div>
        </div>
        <div class="trans-controls cmp-controls">
          <label class="cmp-check"><input type="checkbox" id="cmp-chorus"${f.chorus ? ' checked' : ''}> ${esc(tc('chorusLabel'))}</label>
          <div class="filter-field grow">
            <label for="cmp-title">${esc(tc('titleLabel'))}</label>
            <input id="cmp-title" type="text" data-field="title" value="${esc(f.title)}" maxlength="60">
          </div>
        </div>
        <div class="model-picker" id="model-picker-compose" data-task="compose"></div>
        <div class="notice-box offline-notice" id="cmp-offline" role="status" hidden>${esc(tc('offline'))}</div>
        <div class="tool-actions">
          <button type="button" class="btn btn-primary" id="cmp-generate">${esc(tc('generate'))}</button>
          <button type="button" class="btn btn-secondary" id="cmp-start-over">${esc(tc('startOver'))}</button>
        </div>
        <div class="gen-status" id="cmp-status" role="status"></div>
        <p class="tool-hint">${esc(tc('disclaimer'))}</p>
      </section>

      <section class="card cmp-result" id="cmp-result" hidden></section>

      ${k.studioSharedSectionsHtml ? k.studioSharedSectionsHtml('cmp-corpus-stats') : ''}
    `;

    bindForm();
    if (k.bindLocalBanner) k.bindLocalBanner(appEl);
    if (k.hydrateCorpusStats) k.hydrateCorpusStats(document.getElementById('cmp-corpus-stats'));
    if (k.mountAnnouncements) k.mountAnnouncements(document.getElementById('cmp-announcements'));
    if (window.HymnModelPicker) window.HymnModelPicker.mount(document.getElementById('model-picker-compose'), 'compose');
    renderResult();
    syncOffline();
    refreshPreviews();
  }

  // ---------------------------------------------------------------------------
  // Form bindings
  // ---------------------------------------------------------------------------

  function $(id) { return document.getElementById(id); }

  let previewTimer = null;
  function schedulePreviews() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(refreshPreviews, 500);
  }

  function chip(text, cls) {
    return `<span class="cmp-chip${cls ? ' ' + cls : ''}">${esc(text)}</span>`;
  }

  let previewSeq = 0;
  async function refreshPreviews() {
    const seq = ++previewSeq;
    const f = state.form;
    try {
      const r = await resolvePassages(f.refsText);
      if (seq !== previewSeq) return;
      const el = $('cmp-refs-preview');
      if (el) {
        el.innerHTML = r.labels.map(l => chip(isEn() ? `${l.label} (${tc('versesCount', { n: l.n })})` : `${l.label}（${tc('versesCount', { n: l.n })}）`)).join('')
          + r.errors.map(e => chip(tc('errRefs', { seg: e }), 'is-error')).join('');
      }
    } catch (_) {}
    for (const [field, elId] of [['truthHymnsText', 'cmp-truth-preview'], ['refHymnsText', 'cmp-ref-preview']]) {
      try {
        const r = await resolveHymns(f[field], f.lang);
        if (seq !== previewSeq) return;
        const el = $(elId);
        if (el) {
          el.innerHTML = r.items.map(x => chip(hymnLabel(x.item, f.lang))).join('')
            + r.external.map(x => chip(x.label + ' ↗', 'is-ext')).join('')
            + r.errors.map(e => chip(tc('errHymn', { seg: e }), 'is-error')).join('');
        }
      } catch (_) {}
    }
    const tuneEl = $('cmp-tune-preview');
    if (tuneEl) {
      if (!f.tuneText.trim()) {
        tuneEl.innerHTML = '';
      } else {
        try {
          const r = await resolveHymns(f.tuneText, f.lang);
          if (seq !== previewSeq) return;
          if (r.items.length) {
            const tune = await tuneCounts(f.tuneText, f.lang);
            if (seq !== previewSeq) return;
            tuneEl.innerHTML = tune
              ? chip(tune.label) + chip(tc('tuneCounts', { counts: tune.counts.join(',') + (tune.chorusCounts ? ' ／ C ' + tune.chorusCounts.join(',') : '') }), 'is-ok')
              : '';
          } else {
            tuneEl.innerHTML = r.external.map(x => chip(x.label + ' ↗', 'is-ext')).join('')
              + r.errors.map(e => chip(tc('errHymn', { seg: e }), 'is-error')).join('');
          }
        } catch (_) {}
      }
    }
  }

  function bindForm() {
    rootEl.querySelectorAll('[data-field]').forEach(el => {
      el.addEventListener('input', () => {
        state.form[el.dataset.field] = el.value;
        saveState();
        if (['refsText', 'truthHymnsText', 'refHymnsText', 'tuneText'].includes(el.dataset.field)) schedulePreviews();
        if (el.dataset.field === 'meter') {
          const preset = $('cmp-meter-preset');
          if (preset) preset.value = METER_PRESETS.includes(el.value) ? el.value : '';
        }
      });
    });
    rootEl.querySelectorAll('input[name="cmp-category"]').forEach(r => {
      r.addEventListener('change', () => {
        state.form.category = r.value;
        rootEl.querySelectorAll('.cmp-cat').forEach(c => c.classList.toggle('active', c.querySelector('input').checked));
        const mp = rootEl.querySelector('.cmp-mixed-plan');
        if (mp) mp.hidden = r.value !== 'mixed';
        saveState();
      });
    });
    $('cmp-meter-preset').addEventListener('change', (ev) => {
      if (!ev.target.value) return;
      state.form.meter = ev.target.value;
      $('cmp-meter').value = ev.target.value;
      saveState();
    });
    $('cmp-stanzas').addEventListener('change', (ev) => { state.form.stanzas = Number(ev.target.value) || 0; saveState(); });
    $('cmp-rhyme').addEventListener('change', (ev) => { state.form.rhyme = ev.target.value; saveState(); });
    $('cmp-lang').addEventListener('change', (ev) => {
      state.form.lang = ev.target.value === 'en' ? 'en' : 'zh';
      const h = rootEl.querySelector('.cmp-name-en-hint');
      if (h) h.hidden = state.form.lang !== 'en';
      saveState();
      schedulePreviews();
    });
    $('cmp-chorus').addEventListener('change', (ev) => { state.form.chorus = ev.target.checked; saveState(); });
    renderNameRows();
    $('cmp-add-name').addEventListener('click', () => {
      if (state.form.names.length >= 4) return;
      state.form.names.push('');
      saveState();
      renderNameRows(true);
    });
    $('cmp-name-mode').addEventListener('change', (ev) => { state.form.nameMode = ev.target.value; saveState(); });
    $('cmp-ref-url-btn').addEventListener('click', handleRefUrl);
    $('cmp-ref-url').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); handleRefUrl(); } });
    $('cmp-generate').addEventListener('click', () => generate(false));
    $('cmp-start-over').addEventListener('click', () => {
      if ((state.rounds.length || state.form.refsText || state.form.theme || activeNames().length) && !window.confirm(tc('startOverConfirm'))) return;
      if (state.rounds.length && !autoSaveHistory()) return;
      state = freshState();
      saveState(true);
      render(rootEl);
    });
    initPicker();
  }

  function renderNameRows(focusLast) {
    const box = $('cmp-names');
    if (!box) return;
    const names = state.form.names;
    box.innerHTML = names.map((n, i) => `<div class="cmp-name-row">
        <input type="text" class="cmp-input cmp-name-input" data-name-idx="${i}" value="${esc(n)}" placeholder="${esc(tc('namePlaceholder'))}" maxlength="8" autocomplete="off" aria-label="${esc(tc('namesLabel'))} ${i + 1}">
        ${names.length > 1 ? `<button type="button" class="cmp-name-remove" data-name-remove="${i}" aria-label="${esc(tc('removeName'))}" title="${esc(tc('removeName'))}">×</button>` : ''}
      </div>`).join('');
    box.querySelectorAll('[data-name-idx]').forEach(inp => inp.addEventListener('input', () => {
      state.form.names[Number(inp.dataset.nameIdx)] = inp.value;
      saveState();
      scheduleNamePreview();
    }));
    box.querySelectorAll('[data-name-remove]').forEach(b => b.addEventListener('click', () => {
      state.form.names.splice(Number(b.dataset.nameRemove), 1);
      if (!state.form.names.length) state.form.names = [''];
      saveState();
      renderNameRows();
      scheduleNamePreview();
    }));
    const add = $('cmp-add-name');
    if (add) add.disabled = names.length >= 4;
    if (focusLast) {
      const all = box.querySelectorAll('.cmp-name-input');
      if (all.length) all[all.length - 1].focus();
    }
    scheduleNamePreview();
  }

  const nameCache = new Map();
  async function explainName(full) {
    const key = String(full || '').trim();
    if (!key || !window.HymnNames) return null;
    if (!nameCache.has(key)) {
      const p = window.HymnNames.explain(key).catch(() => null);
      nameCache.set(key, p);
    }
    return nameCache.get(key);
  }

  function activeNames() {
    return state.form.names.map(n => String(n || '').trim()).filter(n => window.HymnNames ? window.HymnNames.isCJK(n) : n);
  }

  let nameTimer = null;
  let nameSeq = 0;
  function scheduleNamePreview() {
    clearTimeout(nameTimer);
    nameTimer = setTimeout(renderNamePreview, 500);
  }
  async function renderNamePreview() {
    const seq = ++nameSeq;
    const el = $('cmp-name-preview');
    if (!el) return;
    const list = activeNames();
    if (!list.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<p class="muted small"><span class="spinner"></span>${esc(tc('nameLooking'))}</p>`;
    const results = [];
    for (const n of list) results.push(await explainName(n));
    if (seq !== nameSeq) return;
    el.innerHTML = results.filter(Boolean).map(r => `<div class="cmp-name-card">
        <div class="cmp-name-head"><strong>${esc(r.given)}</strong>${r.surname ? `<span class="muted small">（${esc(r.full)}）</span>` : ''}</div>
        <ul>${r.chars.map(c => `<li><b>${esc(c.c)}</b>：${esc(c.m)}${c.ref ? `｜${esc(c.ref)}${c.verse ? `「${esc(c.verse)}」` : ''}` : ''}${c.note ? `<br><span class="muted small">${esc(c.note_ref)}：${esc(c.note)}</span>` : ''}</li>`).join('')}</ul>
        ${r.together ? `<p class="small">${esc(tc('nameTogether'))} ${esc(r.together.ref)}：「${esc(r.together.text)}」</p>` : ''}
        ${r.summary ? `<p class="small">${esc(r.summary)}</p>` : ''}
      </div>`).join('');
  }

  async function handleRefUrl() {
    const input = $('cmp-ref-url');
    const status = $('cmp-ref-url-status');
    const url = input.value.trim();
    if (!/^https?:\/\//i.test(url)) { input.focus(); return; }
    status.classList.remove('is-error');
    status.innerHTML = `<span class="spinner"></span>${esc(tc('extracting'))}`;
    try {
      const ex = await extractUrl(url);
      state.form.refText = (state.form.refText ? state.form.refText.trim() + '\n\n' : '') + (ex.title ? `〈${ex.title}〉\n` : '') + ex.text;
      const ta = $('cmp-ref-text');
      if (ta) {
        ta.value = state.form.refText;
        ta.closest('details').open = true;
      }
      saveState();
      status.textContent = tc('extracted', { title: ex.title || url });
    } catch (err) {
      status.classList.add('is-error');
      status.textContent = tc('errExtract', { msg: err && err.message ? err.message : '' });
    }
  }

  // Book / chapter / verse picker
  async function initPicker() {
    const bookSel = $('cmp-pick-book');
    const c1 = $('cmp-pick-c1');
    const v1 = $('cmp-pick-v1');
    const c2 = $('cmp-pick-c2');
    const v2 = $('cmp-pick-v2');
    const addBtn = $('cmp-pick-add');
    let books = [];
    let data = null;
    try { books = await kit().loadBooks(); } catch (_) { return; }
    if (!bookSel) return;
    bookSel.innerHTML = `<option value="">${esc(tc('pickBook'))}…</option>` + books.map(b => `<option value="${esc(b.b)}">${esc(isEn() ? b.en : b.zhFull)}</option>`).join('');
    const opts = (n, from) => {
      let h = '';
      for (let i = from || 1; i <= n; i++) h += `<option value="${i}">${i}</option>`;
      return h;
    };
    const versesIn = (c) => {
      const vs = data && data.c && data.c[String(c)];
      return vs && vs.length ? Number(vs[vs.length - 1][0]) : 0;
    };
    const syncV1 = () => { v1.innerHTML = opts(versesIn(Number(c1.value))); };
    const syncC2 = () => {
      const book = books.find(b => b.b === bookSel.value);
      const keep = Number(c2.value);
      c2.innerHTML = opts(Math.min(book.chapters, Number(c1.value) + 3), Number(c1.value));
      if (keep >= Number(c1.value)) c2.value = String(Math.min(keep, Number(c1.value) + 3));
    };
    const syncV2 = () => {
      const from = Number(c2.value) === Number(c1.value) ? Number(v1.value) : 1;
      const keep = Number(v2.value);
      v2.innerHTML = opts(versesIn(Number(c2.value)), from);
      if (keep >= from) v2.value = String(keep);
    };
    bookSel.addEventListener('change', async () => {
      addBtn.disabled = true;
      [c1, v1, c2, v2].forEach(s => { s.innerHTML = ''; });
      const book = books.find(b => b.b === bookSel.value);
      if (!book) return;
      try { data = await loadBookData(book.b); } catch (_) { data = null; return; }
      c1.innerHTML = opts(book.chapters);
      syncV1(); syncC2(); syncV2();
      addBtn.disabled = false;
    });
    c1.addEventListener('change', () => { syncV1(); syncC2(); syncV2(); });
    v1.addEventListener('change', syncV2);
    c2.addEventListener('change', syncV2);
    addBtn.addEventListener('click', () => {
      const book = books.find(b => b.b === bookSel.value);
      if (!book) return;
      const p = { c1: Number(c1.value), v1: Number(v1.value), c2: Number(c2.value), v2: Number(v2.value) };
      const label = formatPassage(p, book);
      const cur = state.form.refsText.trim();
      state.form.refsText = cur ? `${cur.replace(/[；;]\s*$/, '')}${isEn() ? '; ' : '；'}${label}` : label;
      $('cmp-refs').value = state.form.refsText;
      saveState();
      refreshPreviews();
    });
  }

  function syncOffline() {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const n = $('cmp-offline');
    if (n) n.hidden = !offline;
    const g = $('cmp-generate');
    if (g) g.disabled = ui.busy || offline;
    const nr = $('cmp-next-round');
    if (nr) nr.disabled = ui.busy || offline;
  }
  window.addEventListener('online', () => { if (rootEl && $('cmp-generate')) syncOffline(); syncLocalToCloud(); });
  window.addEventListener('offline', () => { if (rootEl && $('cmp-generate')) syncOffline(); });

  // ---------------------------------------------------------------------------
  // Generation
  // ---------------------------------------------------------------------------

  function setStatus(html, isErr) {
    ui.status = html;
    ui.statusErr = Boolean(isErr);
    const el = $('cmp-status');
    if (el) {
      el.innerHTML = html;
      el.classList.toggle('error-text', Boolean(isErr));
    }
  }

  async function buildPayload(isRound) {
    const f = state.form;
    const lang = f.lang;
    const passagesRes = await resolvePassages(f.refsText);
    if (passagesRes.errors.length) throw new Error(tc('errRefs', { seg: passagesRes.errors[0] }));
    const truth = await resolveHymns(f.truthHymnsText, lang);
    if (truth.errors.length) throw new Error(tc('errHymn', { seg: truth.errors[0] }));
    const refs = await resolveHymns(f.refHymnsText, lang);
    if (refs.errors.length) throw new Error(tc('errHymn', { seg: refs.errors[0] }));

    let truthText = f.truthText.trim();
    for (const ex of truth.external.slice(0, 2)) {
      try {
        const got = await extractUrl(ex.url);
        truthText += `\n\n〈${got.title || ex.label}〉\n${got.text}`;
      } catch (_) {}
    }
    let refText = f.refText.trim();
    for (const ex of refs.external.slice(0, 2)) {
      try {
        const got = await extractUrl(ex.url);
        refText += `\n\n〈${got.title || ex.label}〉\n${got.text}`;
      } catch (_) {}
    }

    const structure = {
      meter: f.meter.trim(),
      stanzas: Number(f.stanzas) || 0,
      chorus: Boolean(f.chorus),
      rhyme: f.rhyme,
      mixed_plan: f.category === 'mixed' ? f.mixedPlan.trim() : '',
      title: f.title.trim()
    };
    if (f.tuneText.trim()) {
      const tune = await tuneCounts(f.tuneText, lang);
      if (!tune) throw new Error(tc('errHymn', { seg: f.tuneText.trim() }));
      structure.counts = tune.counts;
      if (tune.chorusCounts) structure.chorus_counts = tune.chorusCounts;
      if (!structure.meter && tune.meter) structure.meter = tune.meter;
      if (tune.key) structure.tune_key = tune.key;
    }

    const nameList = activeNames();
    if (nameList.length && f.category === 'scripture') throw new Error(tc('errScriptureNames'));
    const names = [];
    for (const n of nameList) {
      const r = await explainName(n);
      if (r) names.push({ full: r.full, given: r.given, chars: r.chars, together: r.together ? { ref: r.together.ref, text: r.together.text } : null, econ: r.econ, summary: r.summary });
    }

    const payload = {
      lang,
      category: f.category,
      names,
      name_mode: f.nameMode || 'auto',
      passages: passagesRes.passages,
      theme: f.theme.trim(),
      truth_hymns: truth.items.map(x => x.key),
      truth_text: truthText.trim().slice(0, 4000),
      ref_hymns: refs.items.map(x => x.key),
      ref_text: refText.trim().slice(0, 4000),
      structure
    };
    if (window.HymnModelPicker) {
      const provider = window.HymnModelPicker.choice('compose');
      if (provider) payload.provider = provider;
    }
    if (!payload.passages.length && !payload.theme && !payload.truth_text && !payload.truth_hymns.length && !payload.names.length) {
      throw new Error(tc('errNoBasis'));
    }
    if (payload.category === 'scripture' && !payload.passages.length) throw new Error(tc('errScriptureNeedsVerses'));

    if (isRound) {
      const r = activeRound();
      const prev = r.result.lines.map((l, i) => ({ text: lineText(r, i), s: l.s, ref: l.ref || '' }));
      const edited = Object.keys(r.edits || {}).map(Number)
        .filter(i => r.edits[i] !== (r.result.lines[i] && r.result.lines[i].out))
        .map(i => ({ i, text: r.edits[i] }));
      const rejected = [];
      for (const rd of state.rounds) for (const m of (rd.marks || [])) if (m.text && !rejected.includes(m.text)) rejected.push(m.text);
      payload.round = {
        n: state.rounds.length + 1,
        previous: prev,
        marked: (r.marks || []).map(m => ({ i: m.i, text: m.text, note: m.note || '' })),
        locked: (r.locked || []).slice(),
        edited,
        rejected: rejected.slice(0, 60),
        instruction: (state.instruction || '').trim(),
        keep_structure: state.keepStructure !== false
      };
    }
    return payload;
  }

  async function generate(isRound) {
    if (ui.busy) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { syncOffline(); return; }
    ui.busy = true;
    syncOffline();
    const started = Date.now();
    let timer = null;
    try {
      setStatus(`<span class="spinner"></span>${esc(tc('resolving'))}`);
      const payload = await buildPayload(isRound);
      const n = isRound ? state.rounds.length + 1 : 1;
      const tick = () => {
        const sec = Math.floor((Date.now() - started) / 1000);
        setStatus(`<span class="spinner"></span>${esc(isRound ? tc('workingRound', { n, sec }) : tc('working', { sec }))}`);
      };
      tick();
      timer = setInterval(tick, 1000);
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
      let res;
      try {
        const headers = { 'Content-Type': 'application/json' };
        const sess = window.HymnAccount && typeof window.HymnAccount.getSession === 'function' ? window.HymnAccount.getSession() : null;
        if (sess && sess.token) headers.Authorization = 'Bearer ' + sess.token;
        res = await fetch(`${kit().API_BASE}/api/compose`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: ctrl.signal
        });
      } finally {
        clearTimeout(to);
      }
      let data = null;
      try { data = await res.json(); } catch (_) {}
      if (res.status === 404) throw new Error(tc('errNotLive'));
      if (!res.ok || !data || !Array.isArray(data.lines)) {
        throw new Error((data && data.error) || ('HTTP ' + res.status));
      }
      const round = { n, result: data, marks: [], locked: [], edits: {}, created_at: Date.now(), instruction: isRound ? (state.instruction || '') : '' };
      if (isRound) {
        // Carry locks forward when the structure is unchanged.
        const base = activeRound();
        if (base && base.result.lines.length === data.lines.length) round.locked = (base.locked || []).slice();
        state.rounds.push(round);
      } else {
        state.rounds = [round];
        state.id = state.id || uuid();
      }
      state.activeIdx = state.rounds.length - 1;
      state.instruction = '';
      if (!state.form.title && data.title) state.form.title = data.title;
      ui.markMode = false;
      ui.editMode = false;
      saveState(true);
      autoSaveHistory();
      const sec = ((Date.now() - started) / 1000).toFixed(1);
      setStatus(esc(tc('done', { n, lines: data.lines.length, sec })));
      if (window.HymnModelPicker) window.HymnModelPicker.refresh('compose', data);
      renderResult();
      renderHistory();
      const el = $('cmp-result');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      const msg = err && err.name === 'AbortError' ? tc('errTimeout') : (err && err.message ? err.message : '');
      setStatus(esc(tc('errPrefix', { msg })), true);
    } finally {
      if (timer) clearInterval(timer);
      ui.busy = false;
      syncOffline();
    }
  }

  // ---------------------------------------------------------------------------
  // Result
  // ---------------------------------------------------------------------------

  function marksFor(round, i) {
    return (round.marks || []).filter(m => m.i === i);
  }

  // 一行歌詞的顯示：真理根據底線（出自經文或詩歌的詞句）＋圈選處＋名字的字
  function renderLineHtml(text, marks, nameChar, basisSpans) {
    const chars = [...text];
    const n = chars.length;
    const basisAt = new Array(n).fill(-1);
    const markAt = new Array(n).fill(false);
    const nameAt = new Array(n).fill(false);
    // 以 UTF-16 位置換算成字元位置
    const cpIndex = (u16) => [...text.slice(0, u16)].length;
    (basisSpans || []).forEach((b, bi) => {
      const a = cpIndex(b.start);
      const e = cpIndex(b.end);
      for (let x = a; x < e && x < n; x++) basisAt[x] = bi;
    });
    for (const m of marks || []) {
      if (m.whole) { markAt.fill(true); continue; }
      const at = text.indexOf(m.text);
      if (at < 0) continue;
      const a = cpIndex(at);
      const e = cpIndex(at + m.text.length);
      for (let x = a; x < e; x++) markAt[x] = true;
    }
    if (nameChar) {
      const at = text.indexOf(nameChar);
      if (at >= 0) { const a = cpIndex(at); nameAt[a] = true; }
    }
    let out = '';
    let x = 0;
    while (x < n) {
      const b = basisAt[x];
      let y = x;
      while (y < n && basisAt[y] === b) y++;
      let inner = '';
      let z = x;
      while (z < y) {
        const mk = markAt[z];
        const nm = nameAt[z];
        let w = z;
        while (w < y && markAt[w] === mk && nameAt[w] === nm) w++;
        let seg = esc(chars.slice(z, w).join(''));
        if (nm) seg = `<b class="cmp-name-ch">${seg}</b>`;
        if (mk) seg = `<mark class="cmp-mark">${seg}</mark>`;
        inner += seg;
        z = w;
      }
      out += b >= 0
        ? `<span class="basis-span cmp-basis${basisSpans[b].kind === 'hymn' ? ' cmp-basis-hymn' : ''}" tabindex="0" data-basis="${b}">${inner}</span>`
        : inner;
      x = y;
    }
    return out;
  }

  // ---- 真理根據：歌詞裏出自經文（或參照詩歌）的詞句 ----
  const BASIS_STOP = new Set('我們 你們 他們 我的 你的 祂的 他的 一切 這個 那個 因為 所以 如此 就是 乃是 不是 沒有 我要 你要 都是 也是 在我 在你 使我 叫我 與我 同在 一同 的人 之人 為我 給我 我心 你是 我是 祂是 主你 主我 哦主 主啊 阿們'.split(' '));
  const EN_STOP = new Set('a an and are as at be but by for from he her him his i in is it its me my of on or our she so that the their them they this to us was we were with you your thy thee thou shall will all'.split(' '));
  const basisCache = new Map();

  async function sourcesFor(round) {
    const key = 'src:' + state.id + ':' + (round.n || 1) + ':' + state.form.refsText + '|' + state.form.truthHymnsText + '|' + state.form.refHymnsText;
    if (basisCache.has(key)) return basisCache.get(key);
    const p = (async () => {
      const lang = round.result.lang || state.form.lang;
      const verses = [];
      const seen = new Set();
      const k = kit();
      const { books, entries } = await bookLookup();
      const byB = new Map(books.map((b) => [b.b, b]));
      const addPassage = async (pp, primaryLine) => {
        let data;
        try { data = await loadBookData(pp.book); } catch (_) { return; }
        const book = byB.get(pp.book);
        for (let c = pp.c1; c <= pp.c2; c++) {
          for (const row of (data.c[String(c)] || [])) {
            const v = Number(row[0]);
            if ((c === pp.c1 && v < pp.v1) || (c === pp.c2 && v > (pp.v2 || 999))) continue;
            const id = `${pp.book}.${c}.${v}`;
            const zh = String(row[2] || '').replace(/[\[\]]/g, '');
            const en = String(row[1] || '');
            if (!seen.has(id)) {
              seen.add(id);
              verses.push({ id, kind: 'verse', zh, en, text: lang === 'zh' ? zh : en, lines: new Set(), ref: `${book ? (isEn() ? book.b : book.zh) : pp.book}${isEn() ? ' ' : ''}${c}:${v}`, link: `#/bible/${encodeURIComponent(pp.book)}/${c}?v=${v}` });
            }
            if (primaryLine != null) verses.find((x) => x.id === id).lines.add(primaryLine);
          }
        }
      };
      const main = await resolvePassages(state.form.refsText).catch(() => ({ passages: [] }));
      for (const pp of main.passages) await addPassage(pp, null);
      for (const l of round.result.lines) {
        if (!l.ref) continue;
        const parsed = parsePassages(String(l.ref).replace(/[–—]/g, '-'), entries);
        for (const pp of parsed.passages.slice(0, 3)) {
          if (pp.whole) continue;
          if ((pp.c2 - pp.c1) > 1 || (pp.c1 === pp.c2 && pp.v2 - pp.v1 > 8)) continue;
          await addPassage(pp, l.i);
        }
      }
      const hymnLines = [];
      for (const field of ['truthHymnsText', 'refHymnsText']) {
        let res;
        try { res = await resolveHymns(state.form[field], lang); } catch (_) { continue; }
        for (const it of res.items.slice(0, 4)) {
          let data;
          try { data = await k.fetchJson('data/hymn/' + encodeURIComponent(it.key) + '.json'); } catch (_) { continue; }
          for (const st of (data.stanzas || [])) {
            const arrZh = st.zh || [];
            const arrEn = st.en || [];
            const arr = lang === 'zh' ? arrZh : arrEn;
            arr.forEach((ln, li) => {
              hymnLines.push({ kind: 'hymn', zh: arrZh[li] || '', en: arrEn[li] || '', text: String(ln), ref: hymnLabel(it.item, lang), link: `#/hymn/${encodeURIComponent(it.key)}?s=${encodeURIComponent(st.s)}&l=${li + 1}` });
            });
          }
        }
      }
      return { verses, hymnLines, lang };
    })();
    basisCache.set(key, p);
    return p;
  }

  function findBasisZh(text, lineIdx, src) {
    const spans = [];
    const isC = (ch) => /[㐀-鿿豈-﫿]/.test(ch);
    const chars = [...text];
    let i = 0;
    let u16 = 0;
    const u16At = [];
    for (const ch of chars) { u16At.push(u16); u16 += ch.length; }
    u16At.push(u16);
    while (i < chars.length) {
      if (!isC(chars[i])) { i++; continue; }
      let best = null;
      for (let len = Math.min(12, chars.length - i); len >= 2; len--) {
        const sub = chars.slice(i, i + len);
        if (!sub.every(isC)) continue;
        const str = sub.join('');
        if (len === 2 && BASIS_STOP.has(str)) continue;
        const primary = src.verses.filter((v) => v.lines.has(lineIdx) && v.text.includes(str));
        const verses = primary.length ? primary : src.verses.filter((v) => v.text.includes(str));
        // 兩個字的詞只認這行標明出處的經文，避免把常用詞也畫上底線
        if (len === 2 && !primary.length) continue;
        if (verses.length) { best = { len, items: verses.slice(0, 2), kind: 'verse' }; break; }
        if (len >= 3) {
          const hy = src.hymnLines.filter((h) => h.text.includes(str));
          if (hy.length) { best = { len, items: hy.slice(0, 2), kind: 'hymn' }; break; }
        }
      }
      if (best) {
        spans.push({ start: u16At[i], end: u16At[i + best.len], kind: best.kind, items: best.items });
        i += best.len;
      } else {
        i++;
      }
    }
    return spans;
  }

  function findBasisEn(text, lineIdx, src) {
    const spans = [];
    const re = /[A-Za-z’']+/g;
    const words = [];
    let m;
    while ((m = re.exec(text))) words.push({ w: m[0].toLowerCase().replace(/’/g, "'"), start: m.index, end: m.index + m[0].length });
    const norm = (t) => ' ' + String(t).toLowerCase().replace(/’/g, "'").replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
    const vs = src.verses.map((v) => ({ v, n: norm(v.text) }));
    const hs = src.hymnLines.map((h) => ({ h, n: norm(h.text) }));
    let i = 0;
    while (i < words.length) {
      let best = null;
      for (let len = Math.min(8, words.length - i); len >= 2; len--) {
        const seq = words.slice(i, i + len).map((x) => x.w);
        const content = seq.filter((w) => !EN_STOP.has(w));
        if (!content.length || (len === 2 && content.length < 2)) continue;
        const needle = ' ' + seq.join(' ') + ' ';
        const primary = vs.filter((x) => x.v.lines.has(lineIdx) && x.n.includes(needle)).map((x) => x.v);
        const verses = primary.length ? primary : (len >= 3 ? vs.filter((x) => x.n.includes(needle)).map((x) => x.v) : []);
        if (verses.length) { best = { len, items: verses.slice(0, 2), kind: 'verse' }; break; }
        if (len >= 3) {
          const hy = hs.filter((x) => x.n.includes(needle)).map((x) => x.h);
          if (hy.length) { best = { len, items: hy.slice(0, 2), kind: 'hymn' }; break; }
        }
      }
      if (best) {
        spans.push({ start: words[i].start, end: words[i + best.len - 1].end, kind: best.kind, items: best.items });
        i += best.len;
      } else {
        i++;
      }
    }
    return spans;
  }

  let basisSeq = 0;
  async function applyBasis(round) {
    const seq = ++basisSeq;
    if (ui.editMode) return;
    let src;
    try { src = await sourcesFor(round); } catch (_) { return; }
    if (seq !== basisSeq || ui.editMode || activeRound() !== round) return;
    const lyrics = $('cmp-lyrics');
    if (!lyrics) return;
    const res = round.result;
    const nameAt = {};
    for (const c of (res.name_check || [])) {
      if (c.mode === 'missing') continue;
      [...c.given].forEach((ch, kx) => { if (c.lines[kx] != null) nameAt[c.lines[kx]] = ch; });
    }
    const k = kit();
    lyrics.querySelectorAll('.cmp-text').forEach((span) => {
      const i = Number(span.dataset.i);
      const text = lineText(round, i);
      const spans = src.lang === 'zh' ? findBasisZh(text, i, src) : findBasisEn(text, i, src);
      if (!spans.length) return;
      span.innerHTML = renderLineHtml(text, marksFor(round, i), nameAt[i], spans);
      span.querySelectorAll('.cmp-basis').forEach((el) => {
        const b = spans[Number(el.dataset.basis)];
        const data = { basis: b.items.map((it) => ({ type: it.kind, ref: it.ref, zh: it.zh, en: it.en, link: it.link })) };
        el.addEventListener('mouseenter', () => { if (!ui.markMode && !ui.editMode && k.openBasisTooltip) k.openBasisTooltip(el, data, false); });
        el.addEventListener('mouseleave', () => { if (k.scheduleBasisTooltipClose) k.scheduleBasisTooltipClose(); });
        el.addEventListener('click', (ev) => {
          if (ui.markMode || ui.editMode || !k.openBasisTooltip) return;
          ev.stopPropagation();
          if (k.isBasisTooltipOpenFor && k.isBasisTooltipOpenFor(el)) k.closeBasisTooltip();
          else k.openBasisTooltip(el, data, true);
        });
        el.addEventListener('keydown', (ev) => {
          if ((ev.key === 'Enter' || ev.key === ' ') && !ui.markMode && k.openBasisTooltip) { ev.preventDefault(); k.openBasisTooltip(el, data, true); }
        });
      });
      if (ui.markMode) {
        span.querySelectorAll('mark.cmp-mark').forEach(mk => mk.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const txt = mk.textContent;
          round.marks = (round.marks || []).filter(m => !(m.i === i && (m.text === txt || (m.whole && lineText(round, i) === txt))));
          saveState();
          renderResult();
        }));
      }
    });
  }

  function refLink(ref) {
    if (!ref) return '';
    return `<a class="cmp-ref" href="#" data-ref="${esc(ref)}" title="${esc(ref)}">${esc(ref)}</a>`;
  }

  function stanzaTitle(s) {
    return s === 'C' ? tc('chorus') : tc('stanzaLabel', { n: s });
  }

  function lyricsText(round, withLabels, titleOverride) {
    if (!round) return '';
    const lines = round.result.lines;
    const out = [];
    const title = titleOverride !== undefined ? titleOverride : (state.form.title || round.result.title);
    if (title) out.push(title, '');
    let cur = null;
    lines.forEach((l, i) => {
      if (l.s !== cur) {
        if (cur !== null) out.push('');
        if (withLabels) out.push(`【${stanzaTitle(l.s)}】`);
        cur = l.s;
      }
      out.push(lineText(round, i));
    });
    return out.join('\n');
  }

  function renderResult() {
    const box = $('cmp-result');
    if (!box) return;
    const round = activeRound();
    if (!round) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    const res = round.result;
    const lang = res.lang || state.form.lang;
    const unit = lang === 'zh' ? tc('countUnitZh') : tc('countUnitEn');
    const isLatest = state.activeIdx === state.rounds.length - 1;

    const nameAt = {};
    for (const c of (res.name_check || [])) {
      if (c.mode === 'missing') continue;
      [...c.given].forEach((ch, k) => { if (c.lines[k] != null) nameAt[c.lines[k]] = ch; });
    }
    let linesHtml = '';
    let cur = null;
    res.lines.forEach((l, i) => {
      if (l.s !== cur) {
        if (cur !== null) linesHtml += '</div>';
        linesHtml += `<div class="cmp-stanza${l.s === 'C' ? ' is-chorus' : ''}"><div class="cmp-stanza-label">${esc(stanzaTitle(l.s))}</div>`;
        cur = l.s;
      }
      const text = lineText(round, i);
      const n = countFor(text, lang);
      const target = l.target;
      const countCls = target == null ? '' : (n === target ? ' is-ok' : ' is-bad');
      const locked = (round.locked || []).includes(i);
      const edited = round.edits && Object.prototype.hasOwnProperty.call(round.edits, i) && round.edits[i] !== l.out;
      linesHtml += `<div class="cmp-line${locked ? ' is-locked' : ''}${edited ? ' is-edited' : ''}" data-i="${i}">
        <button type="button" class="cmp-no" data-mark-line="${i}" title="${esc(tc('lineMarked'))}">${i + 1}</button>
        <span class="cmp-text" data-i="${i}"${ui.editMode ? ' contenteditable="plaintext-only" spellcheck="false"' : ''}>${ui.editMode ? esc(text) : renderLineHtml(text, marksFor(round, i), nameAt[i], null)}</span>
        ${l.repeat ? `<span class="cmp-tag">${esc(tc('repeatTag'))}</span>` : ''}
        <span class="cmp-count${countCls}" data-count="${i}" title="${esc(unit)}">${n}${target != null ? '/' + target : ''}</span>
        ${refLink(l.ref)}
        <button type="button" class="cmp-lock" data-lock="${i}" aria-pressed="${locked}" title="${esc(locked ? tc('unlockHint') : tc('lockHint'))}">${locked ? '🔒' : '🔓'}</button>
      </div>`;
    });
    if (cur !== null) linesHtml += '</div>';

    const marks = round.marks || [];
    const marksHtml = marks.length
      ? `<ul class="cmp-marks">${marks.map((m, idx) => `<li>
          <span class="cmp-mark-what"><strong>${m.i + 1}</strong>「${esc(m.whole ? lineText(round, m.i) : m.text)}」</span>
          <input type="text" class="cmp-mark-note" data-mark-note="${idx}" value="${esc(m.note || '')}" placeholder="${esc(tc('markNotePlaceholder'))}" maxlength="200">
          <button type="button" class="btn btn-sm btn-secondary" data-mark-remove="${idx}">${esc(tc('removeMark'))}</button>
        </li>`).join('')}</ul>`
      : `<p class="muted small">${esc(tc('marksEmpty'))}</p>`;

    let scriptureHtml = '';
    if (res.scripture) {
      scriptureHtml = (res.scripture.repaired || res.scripture.grouped === 'fallback')
        ? `<div class="notice-box">${esc(tc('scriptureFixed'))}</div>`
        : (res.scripture.ok ? `<div class="cmp-ok-badge">✓ ${esc(tc('scriptureOk'))}</div>` : '');
    }
    const howKey = { acrostic: 'nameHowAcrostic', inline: 'nameHowInline', scattered: 'nameHowScattered', missing: 'nameHowMissing' };
    const nameHtml = (res.name_check || []).length
      ? `<div class="cmp-name-badges">${res.name_check.map(c => `<span class="cmp-chip ${c.mode === 'acrostic' || c.mode === 'inline' ? 'is-ok' : 'is-error'}">${esc(tc('nameChecked', { name: c.given, how: tc(howKey[c.mode] || 'nameHowMissing'), lines: (c.lines || []).map(x => x + 1).join(isEn() ? ', ' : '、') || '—' }))}</span>`).join('')}</div>`
      : '';
    const src = res.sources || {};
    const srcBits = []
      .concat((src.verses || []).map(v => `${v.ref}`))
      .concat((src.ref_hymns || []).map(h => `〈${h.title}〉`))
      .concat((src.truth_hymns || []).map(h => `〈${h.title}〉`));

    const pills = state.rounds.map((r, idx) => `<button type="button" class="round-pill${idx === state.activeIdx ? ' active' : ''}" data-round-idx="${idx}" aria-pressed="${idx === state.activeIdx}">${esc(tc('roundLabel', { n: r.n || idx + 1 }))}</button>`).join('');
    const quotaNote = window.HymnModelPicker && window.HymnModelPicker.responseExhausted(res)
      ? `<div class="notice-box model-quota-note" role="status">${esc(window.HymnModelPicker.message(res))}</div>`
      : '';
    box.innerHTML = `
      <div class="section-ornament cmp-result-title"><span>${esc(tc('resultTitle'))}</span></div>
      ${quotaNote}
      ${isLatest ? '' : `<p class="notice-box">${esc(tc('viewingOld', { n: round.n || state.activeIdx + 1 }))}</p>`}
      <h2 class="cmp-song-title">${esc(state.form.title || res.title || tc('untitled'))}</h2>
      <p class="cmp-meta muted small">${res.model ? `${esc(tc('modelShown', { model: res.model }))}${res.meter || srcBits.length ? (isEn() ? ' · ' : '｜') : ''}` : ''}${res.meter ? esc(tc('meterShown', { meter: res.meter })) : ''}${srcBits.length ? `${res.meter ? (isEn() ? ' · ' : '｜') : ''}${esc(tc('sources'))}${isEn() ? ': ' : '：'}${esc(srcBits.join(isEn() ? '; ' : '、'))}` : ''}</p>
      ${scriptureHtml}
      ${nameHtml}
      <p class="cmp-legend muted small">${esc(tc('legend'))}</p>
      <div class="cmp-lyrics${ui.markMode ? ' is-marking' : ''}${ui.editMode ? ' is-editing' : ''}" id="cmp-lyrics">${linesHtml}</div>
      ${res.notes ? `<details class="cmp-notes" open><summary>${esc(tc('notes'))}</summary><p>${esc(res.notes)}</p></details>` : ''}

      <div class="retrans-panel cmp-retrans">
        <div class="retrans-controls">
          <button type="button" class="btn btn-secondary${ui.editMode ? ' active' : ''}" id="cmp-edit-mode" aria-pressed="${ui.editMode}">${esc(ui.editMode ? tc('editDone') : tc('editMode'))}</button>
          <button type="button" class="btn btn-secondary" id="cmp-save-edits">${esc(tc('saveEdits'))}</button>
          <button type="button" class="btn btn-secondary${ui.markMode ? ' active' : ''}" id="cmp-mark-mode" aria-pressed="${ui.markMode}">${esc(ui.markMode ? tc('markModeOn') : tc('markMode'))}</button>
          <button type="button" class="btn btn-primary" id="cmp-next-round">${esc(tc('nextRound', { n: state.rounds.length + 1 }))}</button>
          <div class="rounds-bar" role="group" aria-label="${esc(tc('roundsAria'))}">${pills}</div>
        </div>
        ${ui.editMode ? `<p class="retrans-hint">${esc(tc('editHint'))}</p>` : ''}
        ${ui.markMode ? `<p class="retrans-hint">${esc(tc('markHint'))}</p>` : ''}
        <p class="retrans-hint">${esc(tc('reviseHint', { n: state.rounds.length + 1 }))}</p>
        <div class="cmp-revise">
          <h3>${esc(tc('marksTitle'))}</h3>
          ${marksHtml}
          <div class="tool-field">
            <label for="cmp-instruction">${esc(tc('instructionLabel'))}</label>
            <textarea id="cmp-instruction" class="cmp-textarea" rows="2" maxlength="600" placeholder="${esc(tc('instructionPlaceholder'))}">${esc(state.instruction || '')}</textarea>
          </div>
          <label class="cmp-check"><input type="checkbox" id="cmp-keep-structure"${state.keepStructure !== false ? ' checked' : ''}> ${esc(tc('keepStructure'))}</label>
        </div>
      </div>

      <div class="result-actions cmp-actions">
        <button type="button" class="btn btn-primary" id="cmp-copy">${esc(tc('copy'))}</button>
        <button type="button" class="btn btn-secondary" id="cmp-shot">${esc(tc('shot'))}</button>
        <button type="button" class="btn btn-secondary" id="cmp-download">${esc(tc('download'))}</button>
        <button type="button" class="btn btn-secondary" id="cmp-send">${esc(tc('sendToTranslate'))}</button>
        <button type="button" class="btn btn-secondary" id="cmp-save">${esc(tc('save'))}</button>
      </div>
    `;
    bindResult(round, lang);
    syncOffline();
    applyBasis(round);
  }

  // ---- 圈選：選取文字後出現「圈選」浮動按鈕（和初譯頁一樣，手機也好用） ----
  let markRound = null;
  let markFloat = null;
  let pendingMark = null;
  function hideMarkFloat() {
    if (markFloat) markFloat.hidden = true;
    pendingMark = null;
  }
  function evaluateSelection() {
    if (!ui.markMode || !markRound) { hideMarkFloat(); return; }
    const sel = window.getSelection && window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) { hideMarkFloat(); return; }
    const range = sel.getRangeAt(0);
    const node = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const span = (node && node.closest && node.closest('.cmp-text')) || (startEl && startEl.closest && startEl.closest('.cmp-text'));
    const lyrics = $('cmp-lyrics');
    if (!span || !lyrics || !lyrics.contains(span)) { hideMarkFloat(); return; }
    const i = Number(span.dataset.i);
    const full = lineText(markRound, i);
    const picked = sel.toString().replace(/\s+/g, ' ').trim();
    if (!picked || !full.includes(picked)) { hideMarkFloat(); return; }
    pendingMark = { i, text: picked };
    if (!markFloat) {
      markFloat = document.createElement('button');
      markFloat.type = 'button';
      markFloat.className = 'mark-float-btn';
      markFloat.addEventListener('mousedown', (e) => e.preventDefault());
      markFloat.addEventListener('click', () => {
        if (!pendingMark || !markRound) return;
        markRound.marks = markRound.marks || [];
        if (!markRound.marks.some(m => m.i === pendingMark.i && m.text === pendingMark.text)) {
          markRound.marks.push({ i: pendingMark.i, text: pendingMark.text, note: '' });
        }
        const sel2 = window.getSelection && window.getSelection();
        if (sel2) sel2.removeAllRanges();
        hideMarkFloat();
        saveState();
        renderResult();
      });
      document.body.appendChild(markFloat);
    }
    markFloat.textContent = tc('markThis');
    const rect = range.getBoundingClientRect();
    markFloat.hidden = false;
    const w = markFloat.offsetWidth || 80;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, rect.left + rect.width / 2 - w / 2));
    // 手機的系統選單常在選取文字上方，所以按鈕放在下方
    const top = Math.min(window.innerHeight - 52, rect.bottom + 10);
    markFloat.style.left = left + 'px';
    markFloat.style.top = top + 'px';
  }
  document.addEventListener('selectionchange', () => {
    if (!ui.markMode) return;
    clearTimeout(evaluateSelection._t);
    evaluateSelection._t = setTimeout(evaluateSelection, 120);
  });
  window.addEventListener('scroll', () => { if (markFloat && !markFloat.hidden) evaluateSelection(); }, { passive: true });
  window.addEventListener('hashchange', hideMarkFloat);

  // ---- 存成圖片 ----
  async function renderImageBlob(round, lang, titleOverride) {
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (_) {} }
    const W = 1080;
    const pad = 84;
    const title = (titleOverride !== undefined ? titleOverride : (state.form.title || round.result.title)) || tc('untitled');
    const lines = round.result.lines;
    const body = [];
    let cur = null;
    lines.forEach((l, i) => {
      if (l.s !== cur) { body.push({ kind: 'label', text: stanzaTitle(l.s) }); cur = l.s; }
      body.push({ kind: 'line', text: lineText(round, i), chorus: l.s === 'C' });
    });
    const lineH = lang === 'zh' ? 62 : 56;
    const height = pad + 120 + body.reduce((a, b) => a + (b.kind === 'label' ? 64 : lineH), 0) + 140;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f5efe3';
    ctx.fillRect(0, 0, W, height);
    ctx.strokeStyle = '#b08d57';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, height - 56);
    ctx.lineWidth = 1;
    ctx.strokeRect(38, 38, W - 76, height - 76);
    const serif = '"GenWanMin 2 TW SB", "Songti TC", "Noto Serif TC", "PMingLiU", serif';
    ctx.fillStyle = '#2a211a';
    ctx.textAlign = 'center';
    ctx.font = `600 54px ${serif}`;
    ctx.fillText(title, W / 2, pad + 60, W - pad * 2);
    ctx.fillStyle = '#b08d57';
    ctx.fillRect(W / 2 - 90, pad + 92, 180, 2);
    let y = pad + 150;
    ctx.textAlign = 'left';
    for (const b of body) {
      if (b.kind === 'label') {
        y += 18;
        ctx.fillStyle = '#9b3a26';
        ctx.font = `600 28px ${serif}`;
        ctx.fillText(b.text, pad, y);
        y += 46;
      } else {
        ctx.fillStyle = '#2a211a';
        ctx.font = `${lang === 'zh' ? 40 : 36}px ${lang === 'zh' ? serif : 'Georgia, serif'}`;
        ctx.fillText(b.text, pad + (b.chorus ? 40 : 20), y, W - pad * 2 - 40);
        y += lineH;
      }
    }
    ctx.fillStyle = '#6b5b48';
    ctx.font = `26px ${serif}`;
    ctx.textAlign = 'center';
    ctx.fillText(isEn() ? 'Hymn Translation & Composition Studio' : '主恢復詩歌翻譯與創作平台', W / 2, height - 78);
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  }

  async function shareImage(round, lang, titleOverride) {
    const blob = await renderImageBlob(round, lang, titleOverride);
    if (!blob) return;
    const titleForName = titleOverride !== undefined ? titleOverride : (state.form.title || round.result.title);
    const name = `${(titleForName || 'hymn').replace(/[\\/:*?"<>|]/g, '')}.png`;
    const touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    if (touch && navigator.canShare && typeof File !== 'undefined') {
      try {
        const file = new File([blob], name, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: name });
          return;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  function bindResult(round, lang) {
    const box = $('cmp-result');
    box.querySelectorAll('[data-round-idx]').forEach(b => b.addEventListener('click', () => {
      state.activeIdx = Number(b.dataset.roundIdx);
      ui.editMode = false;
      ui.markMode = false;
      hideMarkFloat();
      saveState();
      renderResult();
    }));
    $('cmp-mark-mode').addEventListener('click', () => { const kk = kit(); if (kk.closeBasisTooltip) kk.closeBasisTooltip(); ui.markMode = !ui.markMode; if (ui.markMode) ui.editMode = false; hideMarkFloat(); renderResult(); });
    $('cmp-edit-mode').addEventListener('click', () => {
      ui.editMode = !ui.editMode;
      if (ui.editMode) ui.markMode = false;
      hideMarkFloat();
      renderResult();
      if (ui.editMode) {
        const first = document.querySelector('#cmp-lyrics .cmp-text');
        if (first) first.focus();
      }
    });
    $('cmp-save-edits').addEventListener('click', () => {
      ui.editMode = false;
      const saved = saveState(true);
      renderResult();
      renderHistory();
      const k = kit();
      if (saved && k.showBriefToast) k.showBriefToast(tc('editsSaved'));
    });
    $('cmp-shot').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      try { await shareImage(round, lang); } catch (_) {} finally { btn.disabled = false; }
    });

    box.querySelectorAll('[data-lock]').forEach(b => b.addEventListener('click', () => {
      const i = Number(b.dataset.lock);
      round.locked = round.locked || [];
      const at = round.locked.indexOf(i);
      if (at >= 0) round.locked.splice(at, 1); else round.locked.push(i);
      saveState();
      renderResult();
    }));

    box.querySelectorAll('[data-mark-line]').forEach(b => b.addEventListener('click', () => {
      if (!ui.markMode) return;
      const i = Number(b.dataset.markLine);
      round.marks = round.marks || [];
      const existing = round.marks.findIndex(m => m.i === i && m.whole);
      if (existing >= 0) round.marks.splice(existing, 1);
      else round.marks.push({ i, text: lineText(round, i), whole: true, note: '' });
      saveState();
      renderResult();
    }));

    const lyrics = $('cmp-lyrics');
    if (ui.markMode) {
      markRound = round;
      lyrics.querySelectorAll('mark.cmp-mark').forEach(mk => mk.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const span = mk.closest('.cmp-text');
        const i = Number(span.dataset.i);
        const txt = mk.textContent;
        round.marks = (round.marks || []).filter(m => !(m.i === i && (m.text === txt || (m.whole && lineText(round, i) === txt))));
        saveState();
        renderResult();
      }));
    } else {
      markRound = null;
    }

    if (ui.editMode) {
      lyrics.querySelectorAll('.cmp-text').forEach(span => {
        span.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); span.blur(); } });
        span.addEventListener('paste', (ev) => {
          ev.preventDefault();
          const text = (ev.clipboardData || window.clipboardData).getData('text').replace(/\s*\n\s*/g, ' ');
          document.execCommand('insertText', false, text);
        });
        span.addEventListener('input', () => {
          const i = Number(span.dataset.i);
          const text = span.textContent.replace(/\s*\n\s*/g, ' ');
          round.edits = round.edits || {};
          if (text === round.result.lines[i].out) delete round.edits[i]; else round.edits[i] = text;
          const cnt = box.querySelector(`[data-count="${i}"]`);
          if (cnt) {
            const n = countFor(text, lang);
            const target = round.result.lines[i].target;
            cnt.textContent = `${n}${target != null ? '/' + target : ''}`;
            cnt.classList.toggle('is-ok', target != null && n === target);
            cnt.classList.toggle('is-bad', target != null && n !== target);
          }
          span.closest('.cmp-line').classList.toggle('is-edited', Object.prototype.hasOwnProperty.call(round.edits, i));
          saveState();
        });
      });
    }

    box.querySelectorAll('[data-mark-note]').forEach(inp => inp.addEventListener('input', () => {
      const m = round.marks[Number(inp.dataset.markNote)];
      if (m) { m.note = inp.value; saveState(); }
    }));
    box.querySelectorAll('[data-mark-remove]').forEach(b => b.addEventListener('click', () => {
      round.marks.splice(Number(b.dataset.markRemove), 1);
      saveState();
      renderResult();
    }));
    box.querySelectorAll('a.cmp-ref').forEach(a => a.addEventListener('click', async (ev) => {
      ev.preventDefault();
      try {
        const k = kit();
        const books = await k.loadBooks();
        const p = k.parseBibleRef(a.dataset.ref, books);
        if (p) location.hash = `#/bible/${encodeURIComponent(p.book)}/${p.chapter}?v=${p.verse}`;
      } catch (_) {}
    }));

    $('cmp-instruction').addEventListener('input', (ev) => { state.instruction = ev.target.value; saveState(); });
    $('cmp-keep-structure').addEventListener('change', (ev) => { state.keepStructure = ev.target.checked; saveState(); });
    $('cmp-next-round').addEventListener('click', () => generate(true));
    $('cmp-copy').addEventListener('click', async () => {
      const k = kit();
      const text = lyricsText(round, true);
      try {
        if (k.copyToClipboard) await k.copyToClipboard(text); else await navigator.clipboard.writeText(text);
        if (k.showBriefToast) k.showBriefToast(tc('copied'));
      } catch (_) {}
    });
    $('cmp-download').addEventListener('click', () => {
      const text = lyricsText(round, true) + (round.result.notes ? `\n\n${tc('notes')}：\n${round.result.notes}` : '');
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${(state.form.title || round.result.title || 'hymn').replace(/[\\/:*?"<>|]/g, '')}-${tc('roundLabel', { n: round.n || 1 }).replace(/\s+/g, '')}.txt`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    });
    $('cmp-send').addEventListener('click', () => {
      const k = kit();
      if (typeof k.sendToTranslate !== 'function') return;
      const title = state.form.title || round.result.title || '';
      const body = lyricsText(round, false).split('\n');
      if (title && body[0] === title) body.splice(0, 2);
      k.sendToTranslate(body.join('\n').trim(), title, lang === 'zh' ? 'zh->en' : 'en->zh', tc('sendConfirm'));
    });
    $('cmp-save').addEventListener('click', () => {
      const saved = autoSaveHistory(true);
      const k = kit();
      if (saved && k.showBriefToast) k.showBriefToast(tc('saved'));
      renderHistory();
    });
  }

  // ---------------------------------------------------------------------------
  // History (local)
  // ---------------------------------------------------------------------------

  // ---- 雲端同步：登入時，創作稿也存成雲端專案（client_id 以 cmp- 開頭），在「我的詩歌」和翻譯列在一起 ----
  function acc() { return window.HymnAccount || null; }
  function loggedIn() { const a = acc(); return Boolean(a && a.isLoggedIn && a.isLoggedIn()); }
  function compactSnapshot(st) {
    const snap = JSON.parse(JSON.stringify(st));
    delete snap.cloud_id;
    delete snap.cloud_version;
    return snap;
  }
  function cloudTitle(st) {
    const r = st.rounds[st.rounds.length - 1];
    const t0 = (st.form && st.form.title) || (r && r.result && r.result.title) || '';
    const first = r ? lineText(r, 0) : '';
    return String(t0 || first || tc('untitled')).slice(0, 200);
  }
  // The server must atomically compare base_version and return 409 on a mismatch.
  const syncTimers = new Map();
  const syncQueues = new Map();
  function snapshotSignature(st) { return JSON.stringify(compactSnapshot(st)); }
  function scheduleCloudSync(id) {
    if (!loggedIn()) return;
    clearTimeout(syncTimers.get(id));
    syncTimers.set(id, setTimeout(() => { syncTimers.delete(id); syncDraft(id); }, 800));
  }
  function syncDraft(id) {
    const previous = syncQueues.get(id) || Promise.resolve();
    const next = previous.catch(() => {}).then(async () => {
      const current = loadHistory().find(h => h.id === id);
      if (!current || !current.snapshot || !current.pending_sync || current.sync_conflict || !loggedIn()) return false;
      const snapshot = JSON.parse(JSON.stringify(current.snapshot));
      const signature = snapshotSignature(snapshot);
      const a = acc();
      const body = { title: cloudTitle(snapshot), direction: snapshot.form.lang === 'en' ? 'en->zh' : 'zh->en',
        data: { kind: 'compose', v: 1, snapshot: compactSnapshot(snapshot) }, note: tc('roundLabel', { n: snapshot.rounds.length }) };
      let cloudId = current.cloud_id;
      try {
        let result;
        if (cloudId) {
          if (!Number.isInteger(current.cloud_version)) {
            const err = new Error('unknown cloud version'); err.status = 409; throw err;
          }
          result = await a.updateCloud(cloudId, Object.assign({}, body, { base_version: current.cloud_version }));
        } else {
          try { result = await a.createCloud(Object.assign({ client_id: 'cmp-' + id }, body)); }
          catch (err) {
            if (err.status !== 409) throw err;
            const hit = (await a.listCloud()).find(x => x.client_id === 'cmp-' + id);
            if (!hit) throw err;
            cloudId = hit.id;
            throw err;
          }
          cloudId = result && (result.id || result.project_id);
        }
        if (!cloudId || !Number.isInteger(result && result.version)) throw new Error('missing cloud version');
        const list = loadHistory(), h = list.find(x => x.id === id);
        if (!h) return false;
        h.cloud_id = cloudId; h.cloud_version = result.version;
        h.pending_sync = snapshotSignature(h.snapshot) !== signature;
        h.sync_conflict = false;
        if (!saveHistory(list)) return false;
        if (state.id === id) { state.cloud_id = cloudId; state.cloud_version = result.version; saveState(true); }
        if (h.pending_sync) scheduleCloudSync(id);
        return true;
      } catch (err) {
        const list = loadHistory(), h = list.find(x => x.id === id);
        if (h) { if (cloudId) h.cloud_id = cloudId; h.pending_sync = true; h.sync_conflict = err && err.status === 409; saveHistory(list); }
        window.alert(err && err.status === 409
          ? (isEn() ? 'Cloud version conflict. Open the draft to choose which version to keep. Your local draft is retained.' : '雲端版本有衝突。請開啟草稿選擇保留的版本；本機草稿仍會保留。')
          : (isEn() ? 'Cloud sync failed. Your local draft is retained and will retry when online.' : '雲端同步失敗，本機草稿已保留，連線後會重試。'));
        return false;
      }
    });
    syncQueues.set(id, next);
    next.finally(() => { if (syncQueues.get(id) === next) syncQueues.delete(id); });
    return next;
  }

  // 「我的詩歌」用：本機的創作稿（登入時先把還沒上傳的同步上去）
  function listLocalEntries() {
    return loadHistory().map((h) => ({
      id: h.id,
      cloud_id: h.cloud_id || (h.snapshot && h.snapshot.cloud_id) || '',
      title: h.title,
      category: h.category,
      lang: h.lang,
      rounds: h.rounds,
      first: h.first,
      updated_at: h.updated_at,
      status: h.status === 'final' ? 'final' : 'draft',
      hymn_no: h.hymn_no || '',
      title_zh: h.title_zh || '',
      title_en: h.title_en || '',
      version: Array.isArray(h.versions) && h.versions.length ? Number(h.versions[h.versions.length - 1].version) || h.versions.length : 1
    }));
  }
  async function syncLocalToCloud() {
    if (!loggedIn()) return 0;
    let n = 0;
    for (const h of loadHistory().slice(0, 30)) {
      if (h.snapshot && !h.sync_conflict && (h.pending_sync || !h.cloud_id || !Number.isInteger(h.cloud_version))) {
        if (!h.pending_sync) { const list = loadHistory(); const item = list.find(x => x.id === h.id); if (item) { item.pending_sync = true; saveHistory(list); } }
        if (await syncDraft(h.id)) n++;
      }
    }
    return n;
  }
  function categoryName(cat) {
    return { scripture: tc('catScripture'), truth: tc('catTruth'), experience: tc('catExperience'), mixed: tc('catMixed') }[cat] || '';
  }
  // 從「我的詩歌」開啟一份創作稿
  async function openEntry(entry) {
    if (state.rounds.length && !autoSaveHistory()) return;
    const openingId = state.id, openingSignature = snapshotSignature(state);
    let local = loadHistory().find(h => (entry.id && h.id === entry.id) || (entry.cloud_id && h.cloud_id === entry.cloud_id));
    let snap = local && local.snapshot, remote = null;
    const cloudId = entry.cloud_id || (local && local.cloud_id);
    if (cloudId && loggedIn()) {
      try { remote = await acc().getCloud(cloudId); }
      catch (_) { window.alert(isEn() ? 'Cloud unavailable; opening the local draft.' : '無法連線雲端，將開啟本機草稿。'); }
    }
    if (state.id !== openingId || snapshotSignature(state) !== openingSignature) {
      if (state.rounds.length) autoSaveHistory();
      window.alert(isEn() ? 'The draft changed while opening. Please open it again.' : '開啟期間草稿已有變更，請重新開啟。');
      return;
    }
    if (remote && remote.data && remote.data.snapshot && Number.isInteger(remote.version)) {
      const differs = local && (local.sync_conflict || (local.pending_sync && local.cloud_version !== remote.version) || (!Number.isInteger(local.cloud_version) && snapshotSignature(local.snapshot) !== snapshotSignature(remote.data.snapshot)));
      if (differs) {
        const useCloud = window.confirm(isEn() ? 'Cloud and local drafts differ. OK: open cloud (local remains in history). Cancel: keep local.' : '雲端與本機草稿不同。按確定開啟雲端版本（本機版本保留於歷史紀錄）；按取消保留本機版本。');
        if (useCloud) {
          const list = loadHistory(), h = list.find(x => x.id === local.id);
          const backup = JSON.parse(JSON.stringify(h));
          backup.id = uuid(); backup.cloud_id = ''; backup.cloud_version = null;
          backup.pending_sync = true; backup.sync_conflict = false;
          backup.snapshot.id = backup.id; delete backup.snapshot.cloud_id; delete backup.snapshot.cloud_version;
          list.unshift(backup);
          h.snapshot = JSON.parse(JSON.stringify(remote.data.snapshot)); h.snapshot.id = h.id;
          h.cloud_id = cloudId; h.cloud_version = remote.version; h.pending_sync = false; h.sync_conflict = false;
          if (!saveHistory(list)) return;
          local = h; snap = h.snapshot;
        } else {
          const overwrite = window.confirm(isEn() ? 'Keep local and replace the current cloud version? Cancel leaves both unchanged.' : '要保留本機稿並覆寫目前雲端版本嗎？取消則保留兩者不變。');
          if (overwrite) {
            const list = loadHistory(), h = list.find(x => x.id === local.id);
            h.cloud_id = cloudId; h.cloud_version = remote.version; h.pending_sync = true; h.sync_conflict = false;
            if (saveHistory(list)) scheduleCloudSync(h.id);
          }
        }
      } else if (!local || !local.pending_sync) {
        snap = remote.data.snapshot;
        if (remote.title && snap.form && remote.title !== cloudTitle(snap)) snap.form.title = remote.title;
        const list = loadHistory(), h = list.find(x => local && x.id === local.id);
        if (h) { h.snapshot = JSON.parse(JSON.stringify(snap)); h.snapshot.id = h.id; h.cloud_id = cloudId; h.cloud_version = remote.version; h.pending_sync = false; h.sync_conflict = false; saveHistory(list); }
      }
    }
    if (!snap) throw new Error(tc('openFailed'));
    if (state.rounds.length && state.id !== snap.id && !autoSaveHistory()) return;
    state = JSON.parse(JSON.stringify(snap));
    if (local) state.id = local.id;
    if (!local && remote && Number.isInteger(remote.version)) {
      const list = loadHistory();
      list.unshift({ id: state.id, cloud_id: cloudId, cloud_version: remote.version, pending_sync: false, snapshot: JSON.parse(JSON.stringify(state)), versions: [] });
      if (!saveHistory(list)) return;
    }
    state.form = Object.assign(defaultForm(), state.form);
    if (!Array.isArray(state.form.names) || !state.form.names.length) state.form.names = [''];
    if (cloudId) state.cloud_id = cloudId;
    saveState(true);
    location.hash = '#/compose';
  }
  async function deleteEntry(entry) {
    if (entry.cloud_id && loggedIn()) await acc().deleteCloud(entry.cloud_id);
    saveHistory(loadHistory().filter((h) => !((entry.id && h.id === entry.id) || (entry.cloud_id && h.cloud_id === entry.cloud_id))));
    if (state.id === entry.id || (entry.cloud_id && state.cloud_id === entry.cloud_id)) {
      state = freshState();
      saveState(true);
    }
  }

  function autoSaveHistory() {
    if (!state.rounds.length) return;
    const list = loadHistory().filter(h => h.id !== state.id);
    const round = state.rounds[state.rounds.length - 1];
    const prevEntry = loadHistory().find(h => h.id === state.id) || {};
    const snapshot = JSON.parse(JSON.stringify(state));
    const now = Date.now();
    const changed = !prevEntry.snapshot || snapshotSignature(prevEntry.snapshot) !== snapshotSignature(snapshot);
    list.unshift({
      id: state.id,
      cloud_version: prevEntry.cloud_version,
      pending_sync: changed || !!prevEntry.pending_sync || !prevEntry.cloud_id,
      sync_conflict: !!prevEntry.sync_conflict,
      cloud_id: state.cloud_id || prevEntry.cloud_id || '',
      title: state.form.title || round.result.title || '',
      category: state.form.category,
      lang: state.form.lang,
      rounds: state.rounds.length,
      first: lineText(round, 0),
      updated_at: now,
      status: prevEntry.status === 'final' ? 'final' : 'draft',
      hymn_no: prevEntry.hymn_no || '',
      title_zh: prevEntry.title_zh || '',
      title_en: prevEntry.title_en || '',
      versions: pushLocalVersion(prevEntry.versions, snapshot, tc('roundLabel', { n: state.rounds.length }), now),
      snapshot
    });
    const saved = saveHistory(list);
    if (saved && list[0].pending_sync && !list[0].sync_conflict) scheduleCloudSync(state.id);
    return saved;
  }

  // ---- 本機版本紀錄（未登入時用；登入後由雲端保存版本） ----
  const LOCAL_VERSION_MAX = 10;
  function versionSnapshot(snap) {
    const v = JSON.parse(JSON.stringify(snap));
    if (Array.isArray(v.rounds) && v.rounds.length > 3) {
      const keep = v.rounds.slice(-3);
      const active = v.rounds[v.activeIdx];
      v.rounds = keep.includes(active) ? keep : keep.slice(1).concat([active]);
      v.activeIdx = Math.max(0, v.rounds.indexOf(active));
    }
    delete v.cloud_id;
    return v;
  }
  function pushLocalVersion(prev, snapshot, note, now) {
    const versions = Array.isArray(prev) ? prev.slice() : [];
    const sig = lyricsText(activeRoundOf(snapshot), true, (snapshot.form && snapshot.form.title) || '');
    const last = versions[versions.length - 1];
    if (last && last.sig === sig) return versions;
    const nextNo = last ? (Number(last.version) || versions.length) + 1 : 1;
    versions.push({ version: nextNo, created_at: now, note: note || '', sig, snapshot: versionSnapshot(snapshot) });
    return versions.slice(-LOCAL_VERSION_MAX);
  }
  function activeRoundOf(snap) {
    if (!snap || !Array.isArray(snap.rounds) || !snap.rounds.length) return null;
    const i = Number.isInteger(snap.activeIdx) && snap.activeIdx >= 0 && snap.activeIdx < snap.rounds.length ? snap.activeIdx : snap.rounds.length - 1;
    return snap.rounds[i] || null;
  }

  // 歌詞資料：可來自完整 snapshot（data.kind='compose'）或公開區的精簡資料（{ title, lang, lines:[{s,text}] }）
  function lyricDataOf(src) {
    if (!src) return null;
    const d = src.kind === 'compose' && src.snapshot ? src.snapshot : src;
    if (Array.isArray(d.rounds)) {
      const r = activeRoundOf(d);
      if (!r || !r.result || !Array.isArray(r.result.lines)) return null;
      const form = d.form || {};
      return {
        title: form.title || r.result.title || '',
        lang: r.result.lang || form.lang || 'zh',
        category: form.category || '',
        lines: r.result.lines.map((l, i) => ({ s: l.s, text: lineText(r, i) })),
        notes: r.result.notes || ''
      };
    }
    if (Array.isArray(d.lines)) {
      return { title: d.title || '', lang: d.lang || 'zh', category: d.category || '', lines: d.lines.map((l) => ({ s: l.s, text: String(l.text || '') })), notes: '' };
    }
    return null;
  }
  function roundFromLyric(ld) {
    return { result: { title: ld.title, lines: ld.lines.map((l) => ({ s: l.s, out: l.text })) }, edits: {} };
  }
  function lyricsOf(src, withLabels, titleOverride) {
    const ld = lyricDataOf(src);
    if (!ld) return '';
    return lyricsText(roundFromLyric(ld), withLabels, titleOverride !== undefined ? titleOverride : ld.title);
  }
  async function screenshotOf(src, titleOverride) {
    const ld = lyricDataOf(src);
    if (!ld || !ld.lines.length) throw new Error(tc('openFailed'));
    await shareImage(roundFromLyric(ld), ld.lang, titleOverride !== undefined ? titleOverride : ld.title);
  }
  // 唯讀的歌詞區塊（版本預覽、公開詩歌）
  function readOnlyEl(src) {
    const ld = lyricDataOf(src);
    const box = document.createElement('div');
    box.className = 'cmp-readonly';
    if (!ld || !ld.lines.length) {
      box.innerHTML = `<p class="muted">${esc(tc('openFailed'))}</p>`;
      return box;
    }
    let cur = null;
    let html = '';
    ld.lines.forEach((l) => {
      if (l.s !== cur) {
        if (cur !== null) html += '</div>';
        html += `<div class="cmp-readonly-stanza${l.s === 'C' ? ' is-chorus' : ''}"><p class="cmp-readonly-label">${esc(stanzaTitle(l.s))}</p>`;
        cur = l.s;
      }
      html += `<p class="cmp-readonly-line" lang="${ld.lang === 'en' ? 'en' : 'zh-Hant'}">${esc(l.text)}</p>`;
    });
    html += '</div>';
    box.innerHTML = html;
    return box;
  }

  // 取得一份創作稿的完整資料（雲端優先）
  async function snapshotFor(entry) {
    if (entry && entry.cloud_id && loggedIn()) {
      const p = await acc().getCloud(entry.cloud_id);
      if (p && p.data && p.data.snapshot) return p.data.snapshot;
    }
    const h = loadHistory().find((x) => (entry.id && x.id === entry.id) || (entry.cloud_id && x.cloud_id === entry.cloud_id));
    if (h && h.snapshot) return h.snapshot;
    throw new Error(tc('openFailed'));
  }

  function findLocal(list, entry) {
    return list.find((x) => (entry.id && x.id === entry.id) || (entry.cloud_id && x.cloud_id === entry.cloud_id));
  }
  // 改本機創作稿的資料（標題、定稿、編號…）；標題同步到正在編輯的稿子
  function updateLocalMeta(entry, patch) {
    const list = loadHistory();
    const h = findLocal(list, entry);
    if (h) {
      ['status', 'hymn_no', 'title_zh', 'title_en'].forEach((k) => { if (patch[k] !== undefined) h[k] = patch[k]; });
      if (patch.title !== undefined) {
        h.title = patch.title;
        if (h.snapshot && h.snapshot.form) h.snapshot.form.title = patch.title;
      }
      saveHistory(list);
    }
    if (patch.title !== undefined && (state.id === entry.id || (entry.cloud_id && state.cloud_id === entry.cloud_id))) {
      state.form.title = patch.title;
      saveState(true);
    }
  }
  function localVersions(entry) {
    const h = findLocal(loadHistory(), entry);
    if (!h) return [];
    if (Array.isArray(h.versions) && h.versions.length) return h.versions.slice();
    // 更新前存的稿子還沒有版本紀錄：把目前內容當作第 1 版
    return h.snapshot ? [{ version: 1, created_at: h.updated_at, note: '', snapshot: h.snapshot }] : [];
  }
  // 還原本機某一版：當成新的一版存回
  function restoreLocalVersion(entry, vNum) {
    const list = loadHistory();
    const h = findLocal(list, entry);
    const v = h ? localVersions(entry).find((x) => Number(x.version) === Number(vNum)) : null;
    if (!v) throw new Error(tc('openFailed'));
    const snap = JSON.parse(JSON.stringify(v.snapshot));
    snap.id = h.id;
    if (h.cloud_id) snap.cloud_id = h.cloud_id;
    const r = activeRoundOf(snap);
    const now = Date.now();
    h.snapshot = snap;
    h.pending_sync = true;
    h.title = (snap.form && snap.form.title) || (r && r.result.title) || '';
    h.rounds = snap.rounds.length;
    h.first = r ? lineText(r, 0) : '';
    h.updated_at = now;
    h.versions = pushLocalVersion(h.versions, snap, 'restore v' + vNum, now);
    if (saveHistory(list)) scheduleCloudSync(h.id);
    if (state.id === h.id) {
      state = JSON.parse(JSON.stringify(snap));
      state.form = Object.assign(defaultForm(), state.form);
      saveState(true);
    }
  }
  // 雲端還原後：本機副本與正在編輯的稿子跟著更新，免得之後自動存檔蓋回舊稿
  async function afterCloudRestore(entry) {
    if (!entry || !entry.cloud_id || !loggedIn()) return;
    const p = await acc().getCloud(entry.cloud_id);
    const snap = p && p.data && p.data.snapshot;
    if (!snap) return;
    const list = loadHistory();
    const h = findLocal(list, entry);
    if (h) {
      h.snapshot = JSON.parse(JSON.stringify(snap));
      h.snapshot.id = h.id;
      h.snapshot.cloud_id = entry.cloud_id;
      h.updated_at = Date.now();
      h.cloud_version = Number.isInteger(p.version) ? p.version : null;
      h.pending_sync = false; h.sync_conflict = false;
      saveHistory(list);
    }
    if (state.cloud_id === entry.cloud_id || (entry.id && state.id === entry.id)) {
      const keepId = state.id;
      state = JSON.parse(JSON.stringify(snap));
      state.id = keepId;
      state.cloud_id = entry.cloud_id;
      state.form = Object.assign(defaultForm(), state.form);
      saveState(true);
    }
  }

  function renderHistory() {
    const el = $('cmp-history');
    if (!el) return;
    const list = loadHistory();
    const catName = { scripture: tc('catScripture'), truth: tc('catTruth'), experience: tc('catExperience'), mixed: tc('catMixed') };
    el.innerHTML = `<div class="section-ornament"><span>${esc(tc('historyTitle'))}</span></div>` + (list.length
      ? `<ul class="cmp-history-list">${list.map(h => `<li class="${h.id === state.id ? 'is-current' : ''}">
          <div class="cmp-history-main"><strong>${esc(h.title || tc('untitled'))}</strong>
            <span class="muted small">${esc(catName[h.category] || '')}${isEn() ? ' · ' : '｜'}${esc(tc('roundLabel', { n: h.rounds }))}${isEn() ? ' · ' : '｜'}${esc(new Date(h.updated_at).toLocaleString(isEn() ? 'en-CA' : 'zh-Hant-TW', { hour12: false }))}</span>
            <span class="muted small cmp-history-first">${esc(h.first || '')}</span></div>
          <div class="cmp-history-actions">
            <button type="button" class="btn btn-sm btn-secondary" data-hist-load="${esc(h.id)}">${esc(tc('historyLoad'))}</button>
            <button type="button" class="btn btn-sm btn-secondary" data-hist-del="${esc(h.id)}">${esc(tc('historyDelete'))}</button>
          </div></li>`).join('')}</ul>`
      : `<p class="muted small">${esc(tc('historyEmpty'))}</p>`);
    el.querySelectorAll('[data-hist-load]').forEach(b => b.addEventListener('click', () => {
      const h = loadHistory().find(x => x.id === b.dataset.histLoad);
      if (!h || !h.snapshot) return;
      if (h.id !== state.id && state.rounds.length && !window.confirm(tc('historyLoadConfirm'))) return;
      if (h.id !== state.id && state.rounds.length && !autoSaveHistory()) return;
      state = JSON.parse(JSON.stringify(h.snapshot));
      state.form = Object.assign(defaultForm(), state.form);
      saveState(true);
      render(rootEl);
      const r = $('cmp-result');
      if (r && !r.hidden) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    el.querySelectorAll('[data-hist-del]').forEach(b => b.addEventListener('click', () => {
      if (!window.confirm(tc('historyDeleteConfirm'))) return;
      saveHistory(loadHistory().filter(x => x.id !== b.dataset.histDel));
      renderHistory();
    }));
  }

  window.HymnCompose = {
    render,
    listLocalEntries,
    syncLocalToCloud,
    openEntry,
    deleteEntry,
    categoryName,
    lyricsOf,
    screenshotOf,
    readOnlyEl,
    snapshotFor,
    updateLocalMeta,
    localVersions,
    restoreLocalVersion,
    afterCloudRestore,
    // test hooks
    _parsePassages: parsePassages,
    _normalizeRefText: normalizeRefText
  };
})();
