(function () {
  'use strict';

  const STORAGE_KEY = 'hymn-lang';
  const LANG_ZH = 'zh-Hant';
  const LANG_EN = 'en';

  function normalizeLang(raw) {
    const s = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!s) return '';
    if (s === 'en' || s.startsWith('en-')) return LANG_EN;
    if (s === 'zh' || s.startsWith('zh-')) return LANG_ZH;
    return '';
  }

  function detectInitialLang() {
    try {
      const searchParams = new URLSearchParams(window.location.search || '');
      const qLang = normalizeLang(searchParams.get('lang'));
      if (qLang) return qLang;
    } catch (_) {}

    try {
      const saved = normalizeLang(localStorage.getItem(STORAGE_KEY));
      if (saved) return saved;
    } catch (_) {}

    try {
      const navLang = (navigator.language || (Array.isArray(navigator.languages) && navigator.languages[0]) || '').toLowerCase();
      if (navLang.startsWith('zh')) return LANG_ZH;
      return LANG_EN;
    } catch (_) {
      return LANG_ZH;
    }
  }

  let currentLang = detectInitialLang();
  const listeners = new Set();

  const MESSAGES = {
    'zh-Hant': {
      'site.title': '主恢復詩歌翻譯',
      'site.shortTitle': '詩歌翻譯',
      'site.description': '貼上中文或英文詩歌，參考語料庫產生字數、音節相符的初譯；另有中英搜尋、韻腳檢索與恢復本經文。',
      'site.ogLocale': 'zh_TW',
      'site.ogImageAlt': '主恢復詩歌翻譯：詩歌初譯、中英搜尋、韻腳檢索與恢復本經文',
      'site.sealAlt': '詩',

      'nav.aria': '主導覽',
      'nav.menu': '選單',
      'nav.translate': '翻譯',
      'nav.lookup': '查詢',
      'nav.search': '搜尋',
      'nav.hymns': '詩歌目錄',
      'nav.bible': '恢復本經文',
      'nav.tools': '工具',
      'nav.rhymePriority': '主恢復常用韻腳',
      'nav.rhymeGeneral': '一般韻腳檢索',
      'nav.counter': '字數／音節計算',
      'nav.help': '說明',
      'nav.tour': '導覽教學',
      'nav.guide': '使用教學',
      'nav.changelog': '更新紀錄',
      'nav.about': '關於',

      'lang.aria': '語言切換',
      'lang.zh': '中文',
      'lang.en': 'EN',

      'theme.aria': '主題',
      'theme.system': '系統',
      'theme.systemTitle': '跟隨系統',
      'theme.light': '淺',
      'theme.lightTitle': '淺色（紙墨）',
      'theme.dark': '深',
      'theme.darkTitle': '深色（夜墨）',

      'footer.lineHtml': '歌詞來源：<a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a>（Living Stream Ministry）｜經文：<a href="https://www.lsm.org/" target="_blank" rel="noopener">聖經恢復本</a>｜本站只供翻譯研究參考（<a href="#/about">關於與來源</a>）',
      'footer.versionLoading': '版本資料載入中',
      'footer.versionTitle': '更新紀錄（CHANGELOG.md）',
      'footer.admin': '後台',
      'footer.loginRequired': '（需登入）',

      'common.loading': '載入中…',
      'common.loadError': '資料載入失敗，請重新整理',
      'common.all': '全部',
      'common.showMore': '顯示更多',
      'common.prevPage': '上一頁',
      'common.nextPage': '下一頁',
      'common.pageOf': '第 {page} / {pages} 頁',
      'common.backHome': '回到首頁',
      'common.copied': '已複製',
      'common.copyFailed': '複製失敗，請手動選取',
      'common.taipeiTimeSuffix': ' (台北時間)',

      'dir.enZh': '英譯中',
      'dir.zhEn': '中譯英',
      'dir.unknown': '方向未定',
      'dir.auto': '自動判斷',

      'ann.terms': '用詞',
      'ann.verbs': '動詞',
      'ann.clauses': '句法',
      'ann.rhetoric': '修辭',
      'ann.additions_omissions': '增譯／省譯',
      'ann.scripture': '經文',
      'ann.rhyme': '押韻',
      'ann.scriptureRef': '經文出處：{ref}',

      'home.pageTitle': '詩歌初譯',
      'home.kicker': '詩歌初譯',
      'home.heroTitle': '把一首詩歌，譯成可唱的初稿',
      'home.heroIntroHtml': '貼上一首詩歌（中文或英文），自動判斷翻譯方向，參考語料庫產生可唱的初譯稿；每行字數／音節盡量與原文相同，或依你輸入的音符數。<a class="guide-intro-link" href="#/guide">使用教學</a>',
      'home.sourceLabel': '詩歌原文',
      'home.urlPlaceholder': '或貼上詩歌網址，例如 hymnal.net 或部落格文章',
      'home.urlAria': '詩歌網址',
      'home.urlBtn': '擷取歌詞',
      'home.textareaPlaceholder': '在此貼上詩歌。空行代表新的一節。\n\nO Jesus Christ, grow Thou in me,\nAnd all things else recede;...',
      'home.directionLabel': '翻譯方向',
      'home.countsLabel': '每行音符數（選填）',
      'home.countsPlaceholder': '例如 8,6,8,6；留空則用原文音節／字數',
      'home.hintEmpty': '貼上詩歌後，會自動偵測方向與行數。',
      'home.hintDetected': '偵測：{dir}，共 {count} 行',
      'home.hintSelected': '採用：{dir}，共 {count} 行',
      'home.hintCountsMatch': '音符數 {count} 個，與行數相符',
      'home.hintCountsMismatch': '音符數 {count} 個，與 {lines} 行不符',
      'home.hintWrongDir': '這段文字看起來是英文，但目前方向是中譯英。',
      'home.hintWrongDirAuto': '改用自動判斷',
      'home.hintWrongDirEnZh': '改為英譯中',
      'home.previewHeadSyllables': '逐行原文與音節',
      'home.previewHeadChars': '逐行原文與字數',
      'home.offlineNotice': '離線時無法產生初譯，可用「只複製提示詞」',
      'home.generateBtn': '產生初譯',
      'home.promptBtn': '只複製提示詞',
      'home.otherTools': '其他工具',
      'home.quickSearchTitle': '搜尋',
      'home.quickSearchDesc': '用關鍵詞（可交集、聯集、排除）與字數、音節條件，找到詩歌中的對應行。',
      'home.quickHymnsTitle': '詩歌目錄',
      'home.quickHymnsDesc': '依分類瀏覽中英詩歌，查看逐行對照與註解。',
      'home.quickRhymeTitle': '韻腳檢索',
      'home.quickRhymeDesc': '查主恢復詩歌常用韻腳，或一般華語韻腳。',
      'home.quickBibleTitle': '恢復本經文',
      'home.quickBibleDesc': '查考恢復本聖經，對照英文經文。',
      'home.statsHeading': '語料庫統計',
      'home.statsLoading': '統計載入中…',
      'home.statsBuiltAt': '資料時間：{date}',
      'home.statsNote': '統計為最近一次匯出資料，不代表所有詩歌都已註解。',

      'home.countsFormatErr': '音符數請用逗號分隔的正整數，例如 8,6,8,6',
      'home.countsRangeErr': '音符數需介於 1 到 200 之間',
      'home.urlDetected': '偵測到網址，按「擷取歌詞」從網頁取得內容',
      'home.urlInvalid': '網址格式不正確，僅支援 http:// 或 https:// 網址。',
      'home.urlEmpty': '請先貼上詩歌網址（限 http:// 或 https://）。',
      'home.urlExtracting': '擷取中…',
      'home.urlRateLimit': '請求過於頻繁，請稍後再試，或改為直接貼上歌詞',
      'home.urlFailed': '擷取失敗，請改為直接貼上歌詞',
      'home.urlExtractedWithTitle': '已從 {site} 擷取「<a href="{href}" target="_blank" rel="noopener">{title}</a>」，請確認或修改內容後再按「產生初譯」。',
      'home.urlExtractedNoTitle': '已從 <a href="{href}" target="_blank" rel="noopener">{site}</a> 擷取歌詞，請確認或修改內容後再按「產生初譯」。',

      'home.errNoSource': '請先貼上詩歌原文。',
      'home.errCountsMismatch': '音符數有 {counts} 個，但原文有 {lines} 行；請調整後再試。',
      'home.errNoDir': '無法判斷翻譯方向，請改選「英譯中」或「中譯英」。',
      'home.statusBuildingPrompt': '正在檢索語料庫並整理提示詞…',
      'home.statusPromptCopied': '提示詞已複製到剪貼簿。',
      'home.statusPromptCopyFail': '無法自動複製，請從下方提示詞手動選取。',
      'home.promptSection': '提示詞',
      'home.promptSummary': '已整理的完整提示詞',
      'home.statusPromptError': '整理提示詞時發生錯誤：{msg}',
      'home.statusSearchingCorpus': '正在檢索語料庫…',
      'home.actionRetranslating': '正在重新翻譯',
      'home.actionGenerating': '正在參考語料庫產生初譯',
      'home.statusWorking': '{action}，約需 10–60 秒…（{sec} 秒）',
      'home.errServiceUnavailable': '生成服務暫時無法使用',
      'home.errIncompleteResponse': '生成服務回傳格式不完整，請稍後再試。',
      'home.statusDone': '完成（第 {round} 輪），共 {lines} 行（{sec} 秒）。',
      'home.statusTimeout': '生成逾時（150 秒）。可先按「只複製提示詞」，把提示詞貼到其他工具使用。',
      'home.statusError': '{msg}。可先按「只複製提示詞」，把提示詞貼到其他工具使用。',

      'trans.sectionTitle': '初譯結果',
      'trans.roundBadge': '第 {n} 輪',
      'trans.model': '模型：{model}',
      'trans.linesCount': '{n} 行',
      'trans.targetActual': '目標 {target}，實際 {got}',
      'trans.matchedCount': '符合 {ok}／{total}',
      'trans.elapsedSec': '{sec} 秒',
      'trans.repairRounds': '自動修整 {n} 輪',
      'trans.rejectedHitsNote': '仍有 {n} 行含先前排除的字句，可再圈選重譯',
      'trans.disclaimer': '這是初譯草稿，字數／音節通過不代表語意、重音或押韻已驗收；仍需人工校譯與試唱。',
      'trans.colSource': '原文',
      'trans.colDraft': '初譯',
      'trans.colTarget': '目標',
      'trans.colActual': '實際',
      'trans.okTitle': '符合',
      'trans.mismatchBadge': '字數不符',
      'trans.basisLegend': '有底線的字句可看依據；標示「譯者自擬」者沒有語料依據。',
      'trans.rhymeLabel': '韻腳',
      'trans.rhymeCaution': '模型建議（待核對）',
      'trans.strategyStanza': '整節重譯 {n} 次',
      'trans.strategyHymn': '整首重譯 {n} 次',
      'trans.reasonRhyme': '韻腳未保留',
      'trans.regenNoBetter': '已整節／整首重譯 {n} 次，未得更佳譯法，保留目前譯文',
      'trans.reasonRejected': '排除字句仍在',
      'trans.reasonSep': '、',
      'trans.reasonWrap': '（原因：{r}）',
      'trans.patchWarning': '已用逐行修補作最後補救（第 {lines} 行），請連同整節校閱',
      'trans.patchWarningNoLines': '已用逐行修補作最後補救，請連同整節校閱',
      'trans.rhymeCheck': '韻腳檢查 {matched}/{pairs}（{status}）',
      'trans.rhymePassed': '通過',
      'trans.rhymeReview': '待校閱',
      'trans.rhymeNoPairs': '無可驗證的原韻對',
      'trans.rhymeHeuristic': '英文韻腳檢查為啟發式比對，不保證押韻。',
      'trans.notesLabel': '校譯提示',
      'trans.markBtn': '圈選不滿意處',
      'trans.retranslateBtn': '重新翻譯',
      'trans.roundsAria': '翻譯輪次',
      'trans.retransHint': '圈選處的原譯法會被排除，其餘會依整節重新斟酌（未圈選的字句也可能隨之調整）。未圈選任何字句時，會整首重新翻譯並避開上一版。',
      'trans.copyDraft': '複製',
      'trans.copyCompare': '複製中英對照',
      'trans.shotBtn': '截圖',
      'trans.shotIncludeSrc': '截圖含原文對照',
      'trans.shotNoResult': '目前沒有可截圖的翻譯結果',
      'trans.shotGenError': '無法產生圖片',
      'trans.shotFailed': '截圖失敗：{msg}',
      'trans.shotFallbackTitle': '詩歌初譯',
      'trans.refsSummary': '參考資料',
      'trans.corpusRefsHeading': '語料庫相似句',
      'trans.corpusRefsEmpty': '目前沒有找到相近的語料句。',
      'trans.isaiahRefsHeading': 'Isaiah 定稿範例',
      'trans.isaiahRefsEmpty': '本次沒有回傳定稿範例。',
      'trans.promptSummary': '本次使用的提示詞',
      'trans.markFloat': '圈選',
      'trans.markRemove': '移除',
      'trans.markRemoveAria': '移除圈選',

      'basis.title': '依據',
      'basis.selfTag': '譯者自擬',
      'basis.selfMsg': '譯者自擬：此處沒有對應的語料或經文依據。',
      'basis.typeVerse': '經文',
      'basis.typeHymn': '詩歌',
      'basis.goSource': '前往出處 →',

      'search.pageTitle': '搜尋',
      'search.kicker': '搜尋',
      'search.heroTitle': '在詩歌裏尋找一句話',
      'search.heroIntro': '同時搜尋中文與英文詩歌行，支援交集、聯集、排除、完整詞組與英文字首查詢。',
      'search.queryLabel': '搜尋詞',
      'search.queryPlaceholder': '例如：恩典 平安、恩典 OR 慈愛、"the Lord"、grac*',
      'search.help': '空格或 AND：同時包含（恩典 平安）｜OR 或 ｜：任一（恩典 OR 慈愛）｜-詞 或 NOT 詞：排除（恩典 -平安）｜"引號"：完整詞組（"the Lord"）｜英文字尾加 * 可查字首（grac*）',
      'search.scopeLabel': '搜尋範圍',
      'search.scopeBoth': '中英皆搜',
      'search.scopeZh': '僅中文',
      'search.scopeEn': '僅英文',
      'search.zhCountLabel': '中文字數',
      'search.enCountLabel': '英文音節',
      'search.rangePlaceholder': 'n 或 n-m',
      'search.alignLabel': '對齊來源',
      'search.alignAll': '全部',
      'search.alignAligned': '只看逐行對齊',
      'search.alignFuzzy': '含模糊對齊',
      'search.dirLabel': '翻譯方向',
      'search.loading': '正在載入搜尋資料…',
      'search.promptStart': '輸入關鍵詞，或設定字數／音節條件後開始搜尋。',
      'search.foundHtml': '找到 <strong>{count}</strong> 行',
      'search.summaryZh': '｜中文字數 {val}',
      'search.summaryEn': '｜英文音節 {val}',
      'search.titleMatches': '詩歌標題符合',
      'search.empty': '沒有符合的詩歌行。可試試減少關鍵詞、放寬字數範圍，或改用 OR。',
      'search.lineNum': '第 {n} 行',
      'search.countBadge': '{zc} 字 / {es} 音節',
      'search.fuzzyBadge': '模糊對齊',
      'search.loadFailed': '搜尋資料載入失敗：{msg}',

      'hymns.pageTitle': '詩歌目錄',
      'hymns.kicker': '詩歌目錄',
      'hymns.heroTitle': '按卷瀏覽中英詩歌',
      'hymns.heroIntro': '共收錄一千餘首詩歌，可依標題、編號、分類與翻譯方向篩選；點入可看逐行對照與翻譯註解。',
      'hymns.qLabel': '標題或編號',
      'hymns.qPlaceholder': '例如：恩典、h/395、ch/298',
      'hymns.catLabel': '分類',
      'hymns.catAll': '全部分類',
      'hymns.dirLabel': '翻譯方向',
      'hymns.summaryHtml': '共 <strong>{total}</strong> 首',
      'hymns.summaryOfAll': '（全部 {all} 首）',
      'hymns.empty': '沒有符合的詩歌，請調整篩選條件。',
      'hymns.stanzasCount': '{n} 節',
      'hymns.loadFailed': '詩歌目錄載入失敗：{msg}',

      'hymn.pageTitle': '詩歌',
      'hymn.notFound': '找不到這首詩歌（{key}）。',
      'hymn.backToDir': '回到詩歌目錄',
      'hymn.backToDirShort': '回目錄',
      'hymn.linkZh': 'hymnal.net 中文',
      'hymn.linkEn': 'hymnal.net 英文',
      'hymn.colZh': '中文',
      'hymn.colEn': 'English',
      'hymn.annotations': '翻譯註解（{n}）',
      'hymn.prev': '上一首：{title}',
      'hymn.next': '下一首：{title}',

      'rhyme.pageTitle': '韻腳',
      'rhyme.kicker': '韻腳',
      'rhyme.heroTitle': '為詩歌找一個自然的韻',
      'rhyme.heroIntro': '先查主恢復詩歌常用韻腳，再查一般華語韻腳；可依介音、韻母、聲調、聲母與字數篩選。',
      'rhyme.tabPriority': '主恢復詩歌常用韻腳',
      'rhyme.tabGeneral': '一般韻腳檢索',
      'rhyme.loading': '載入韻腳資料…',
      'rhyme.priorityEmpty': '目前沒有常用韻腳資料。',
      'rhyme.prioritySummary': '優先參考主恢復詩歌語料中的用韻；括號數字為語料標記（節次或次數），空白表示未標註。',
      'rhyme.priorityError': '常用韻腳資料載入失敗：{msg}',
      'rhyme.wordLabel': '查字或詞',
      'rhyme.wordPlaceholder': '例如：光、榮耀、生命',
      'rhyme.lookupBtn': '查韻腳',
      'rhyme.medialLabel': '介音',
      'rhyme.finalLabel': '韻母',
      'rhyme.none': '無',
      'rhyme.toneLabel': '聲調（末字）',
      'rhyme.tone1': '一聲',
      'rhyme.tone2': '二聲',
      'rhyme.tone3': '三聲',
      'rhyme.tone4': '四聲',
      'rhyme.tone5': '輕聲',
      'rhyme.initialLabel': '聲母（末字）',
      'rhyme.lengthLabel': '字數',
      'rhyme.len1': '1 字',
      'rhyme.len2': '2 字',
      'rhyme.len3': '3 字',
      'rhyme.len4': '4 字',
      'rhyme.len5': '5 字以上',
      'rhyme.doubleLabel': '雙押',
      'rhyme.doubleCheck': '末兩字同韻',
      'rhyme.initialSummary': '選介音、韻母，或輸入字詞後按「查韻腳」。',
      'rhyme.creditHtml': '<a href="https://infoqme.com/yung/" target="_blank" rel="noopener">韻腳大師</a>未提供可重製授權，本站以連結整合；本地一般韻腳改用 MIT 授權 McBopomofo 詞庫。',
      'rhyme.notLoaded': '一般韻腳資料尚未載入。',
      'rhyme.noKey': '索引中沒有「{key}」這個韻母組合。',
      'rhyme.generalLoadError': '韻腳資料載入失敗：{msg}',
      'rhyme.generalSummary': '韻母 {key}｜找到 {total} 個字詞',
      'rhyme.generalSummaryReading': '｜讀音 {reading}',
      'rhyme.generalEmpty': '沒有符合條件的字詞，可放寬聲調、聲母或字數。',
      'rhyme.enterWord': '請先輸入一個字或詞。',
      'rhyme.lookingUp': '正在查讀音…',
      'rhyme.readingNotFound': '查不到「{word}」的讀音；仍可手動選介音與韻母。',
      'rhyme.readingFound': '讀音：{reading}',
      'rhyme.readingError': '讀音查詢失敗：{msg}',
      'rhyme.doubleNeedTwo': '雙押需要先輸入至少兩個字的詞，並查到讀音。',
      'rhyme.readyStatus': '可輸入字詞查讀音，或直接選介音、韻母。',
      'rhyme.indexErrorStatus': '一般韻腳資料尚未建立或載入失敗。',
      'rhyme.indexErrorSummary': '一般韻腳資料尚未建立；常用韻腳仍可使用。',

      'bible.pageTitle': '恢復本',
      'bible.kicker': '恢復本聖經',
      'bible.heroTitle': '中英對照讀經',
      'bible.heroIntro': '選擇書卷與章，逐節對照中文恢復本與英文經文。',
      'bible.bookLabel': '書卷',
      'bible.ot': '舊約',
      'bible.nt': '新約',
      'bible.chapterLabel': '章',
      'bible.chapterOption': '第 {n} 章',
      'bible.prevChapter': '上一章',
      'bible.nextChapter': '下一章',
      'bible.summaryHtml': '<strong>{book}</strong> 第 {ch} 章｜{count} 節',
      'bible.emptyChapter': '這一章目前沒有資料。',
      'bible.loadBooksError': '聖經目錄載入失敗：{msg}',
      'bible.badBooksFormat': '聖經目錄格式不正確。',
      'bible.loadVersesError': '經文載入失敗：{msg}',

      'counter.pageTitle': '字數／音節',
      'counter.kicker': '字數／音節',
      'counter.heroTitle': '量一量每一行的長度',
      'counter.heroIntro': '貼上中文與英文詩歌，逐行計算中文字數與英文音節，方便對齊翻譯與檢查可唱性。',
      'counter.zhLabel': '中文',
      'counter.zhPlaceholder': '每行一句；空行會保留為詩節分隔。',
      'counter.enLabel': 'English',
      'counter.enPlaceholder': 'One line per line; blank lines mark stanza breaks.',
      'counter.zhLines': '中文行數',
      'counter.zhChars': '中文字數',
      'counter.enLines': '英文行數',
      'counter.enSyllables': '英文音節',
      'counter.empty': '貼上文字後，會逐行顯示字數與音節。',
      'counter.colZh': '中文',
      'counter.colEn': 'English',
      'counter.colChars': '字數',
      'counter.colSyllables': '音節',
      'counter.hint': '英文音節為程式估算，專有名詞與不規則拼法可能需人工校正；中文以漢字計，不含標點與空白。',

      'guide.pageTitle': '使用教學',
      'guide.kicker': '使用教學',
      'guide.heroTitle': '主恢復詩歌翻譯站使用指南',
      'guide.heroIntro': '本頁說明初譯工具、語料搜尋、韻腳檢索、恢復本經文、字數音節計算與安裝到主畫面的操作方式。',
      'guide.tourBtn': '開始導覽教學',
      'guide.tocAria': '教學目錄',
      'guide.tocTitle': '目錄',

      'about.pageTitle': '關於',
      'about.kicker': '關於本站',
      'about.heroTitle': '為詩歌翻譯留下一個工作臺',
      'about.heroIntro': '本站整理主恢復詩歌的中英對照、翻譯註解、搜尋與韻腳資料，並提供詩歌初譯工具，供翻譯研究與服事參考。',
      'about.bodyHtml': `
        <h2>詩歌初譯工具</h2>
        <p>初譯工具透過本站的 Cloudflare Worker，呼叫 NVIDIA Build 託管的語言模型，參考站內語料與韻腳資料產生初稿。模型輸出會有變動，結果僅為<strong>初步草稿</strong>，必須經人工逐行校閱、修改與確認，不可直接當作定稿使用。</p>

        <h2>資料與來源</h2>
        <ul>
          <li>詩歌歌詞與英譯：<a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a>（Living Stream Ministry）。</li>
          <li>聖經經文：<a href="https://www.lsm.org/" target="_blank" rel="noopener">聖經恢復本</a>（Living Stream Ministry）。</li>
          <li>一般韻腳資料：<a href="https://github.com/openvanilla/McBopomofo" target="_blank" rel="noopener">McBopomofo（小麥注音輸入法）詞庫</a>，MIT 授權。</li>
          <li>更完整的線上韻腳查詢：<a href="https://infoqme.com/yung/" target="_blank" rel="noopener">韻腳大師</a>。</li>
          <li>字型（LXGW WenKai TC、Noto Serif TC）、古文字印章與底紋等完整授權與致謝名單見 <a href="CREDITS.md" target="_blank" rel="noopener">CREDITS.md</a>。</li>
        </ul>

        <h2>版本</h2>
        <p>目前版本：<a href="#/changelog" id="about-version">{version}</a></p>

        <h2>使用提醒</h2>
        <p>本站內容只供翻譯研究、語料查考與服事參考；引用詩歌與經文時，請依原出版者規定使用。若發現資料錯誤，歡迎透過後台回報。</p>
      `,

      'changelog.pageTitle': '更新紀錄',
      'changelog.kicker': '更新紀錄',
      'changelog.heroTitle': '更新紀錄',
      'changelog.versionIntro': '目前版本：{version}',
      'changelog.empty': '更新紀錄尚未建立或無法載入。',

      'moved.pageTitle': '此區已移到後台',
      'moved.kicker': '已移至後台',
      'moved.heroTitle': '此區已移到後台',
      'moved.heroIntro': 'Isaiah 定稿譯文與翻譯手冊現在放在後台（需登入）。公開網站只保留詩歌、經文、搜尋、韻腳與初譯工具。',
      'moved.goAdmin': '前往後台',
      'moved.note': '後台需要登入；若沒有帳號，請聯絡管理者。',

      'notFound.pageTitle': '找不到頁面',
      'notFound.heroTitle': '找不到這個頁面',
      'notFound.heroIntro': '網址可能已經變更，或這個頁面尚未建立。',

      'sw.updated': '網站已更新到新版本',
      'sw.reload': '重新整理',
      'sw.later': '稍後',

      'tour.skip': '略過',
      'tour.prev': '上一步',
      'tour.next': '下一步',
      'tour.done': '完成'
    },

    en: {
      'site.title': 'Hymn Translation Studio',
      'site.shortTitle': 'Hymn Studio',
      'site.description': 'Draft singable English or Chinese hymn translations grounded in the Recovery hymn corpus, with bilingual search, rhyme lookup, and the Recovery Version Bible.',
      'site.ogLocale': 'en_US',
      'site.ogImageAlt': 'Hymn Translation Studio: hymn drafting, bilingual search, rhyme lookup, and Recovery Version Bible',
      'site.sealAlt': 'Hymn seal',

      'nav.aria': 'Main navigation',
      'nav.menu': 'Menu',
      'nav.translate': 'Translate',
      'nav.lookup': 'Explore',
      'nav.search': 'Search',
      'nav.hymns': 'Hymn library',
      'nav.bible': 'Recovery Version',
      'nav.tools': 'Tools',
      'nav.rhymePriority': 'Hymn rhymes',
      'nav.rhymeGeneral': 'General rhymes',
      'nav.counter': 'Syllable counter',
      'nav.help': 'Help',
      'nav.tour': 'Take a tour',
      'nav.guide': 'User guide',
      'nav.changelog': "What's new",
      'nav.about': 'About',

      'lang.aria': 'Language',
      'lang.zh': '中文',
      'lang.en': 'EN',

      'theme.aria': 'Theme',
      'theme.system': 'Auto',
      'theme.systemTitle': 'Match system appearance',
      'theme.light': 'Light',
      'theme.lightTitle': 'Light theme (paper & ink)',
      'theme.dark': 'Dark',
      'theme.darkTitle': 'Dark theme (night ink)',

      'footer.lineHtml': 'Hymn texts: <a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a> (Living Stream Ministry) · Scripture: <a href="https://www.lsm.org/" target="_blank" rel="noopener">Recovery Version</a> · For translation study and reference (<a href="#/about">About &amp; sources</a>)',
      'footer.versionLoading': 'Loading version…',
      'footer.versionTitle': "What's new (CHANGELOG.md)",
      'footer.admin': 'Admin',
      'footer.loginRequired': '(sign-in required)',

      'common.loading': 'Loading…',
      'common.loadError': 'Could not load data. Please refresh and try again.',
      'common.all': 'All',
      'common.showMore': 'Show more',
      'common.prevPage': 'Previous',
      'common.nextPage': 'Next',
      'common.pageOf': 'Page {page} of {pages}',
      'common.backHome': 'Back to Translate',
      'common.copied': 'Copied',
      'common.copyFailed': 'Could not copy automatically. Please select and copy manually.',
      'common.taipeiTimeSuffix': ' (Taipei time)',

      'dir.enZh': 'EN → ZH',
      'dir.zhEn': 'ZH → EN',
      'dir.unknown': 'Direction unknown',
      'dir.auto': 'Auto-detect',

      'ann.terms': 'Wording',
      'ann.verbs': 'Verbs',
      'ann.clauses': 'Syntax',
      'ann.rhetoric': 'Rhetoric',
      'ann.additions_omissions': 'Additions / Omissions',
      'ann.scripture': 'Scripture',
      'ann.rhyme': 'Rhyme',
      'ann.scriptureRef': 'Scripture reference: {ref}',

      'home.pageTitle': 'Translate',
      'home.kicker': 'Hymn Drafting',
      'home.heroTitle': 'Shape a hymn. Find its voice.',
      'home.heroIntroHtml': 'Paste a Chinese or English hymn to draft a singable translation grounded in the Recovery hymn corpus. Each line matches the source meter—or your custom note counts—with corpus references you can inspect line by line. <a class="guide-intro-link" href="#/guide">User guide</a>',
      'home.sourceLabel': 'Source lyrics',
      'home.urlPlaceholder': 'Or paste a hymn URL (e.g. hymnal.net or a blog post)',
      'home.urlAria': 'Hymn URL',
      'home.urlBtn': 'Fetch lyrics',
      'home.textareaPlaceholder': 'Paste your Chinese (or English) hymn here. Leave a blank line between stanzas.\n\n哦主耶穌，在我裏長，\n使一切都消減；...',
      'home.directionLabel': 'Direction',
      'home.countsLabel': 'Notes per line (optional)',
      'home.countsPlaceholder': 'e.g. 8,6,8,6 — leave blank to match source meter',
      'home.hintEmpty': 'Paste a hymn to translate ZH → EN by default, or choose auto-detect. Line count updates as you type.',
      'home.hintDetected': 'Detected: {dir} · {count} lines',
      'home.hintSelected': 'Using: {dir} · {count} lines',
      'home.hintCountsMatch': '{count} note counts (matches lines)',
      'home.hintCountsMismatch': '{count} note counts (expected {lines} lines)',
      'home.hintWrongDir': 'This looks like English, but the direction is ZH → EN.',
      'home.hintWrongDirAuto': 'Use Auto-detect',
      'home.hintWrongDirEnZh': 'Switch to EN → ZH',
      'home.previewHeadSyllables': 'Source lines & syllable count',
      'home.previewHeadChars': 'Source lines & character count',
      'home.offlineNotice': 'You are offline. Drafting requires a connection, but you can still use "Copy prompt only".',
      'home.generateBtn': 'Draft translation',
      'home.promptBtn': 'Copy prompt only',
      'home.otherTools': 'More tools',
      'home.quickSearchTitle': 'Search',
      'home.quickSearchDesc': 'Find matching bilingual lines with boolean queries, phrases, and meter filters.',
      'home.quickHymnsTitle': 'Hymn library',
      'home.quickHymnsDesc': 'Browse over 1,100 hymns by topic with parallel lines and translation notes.',
      'home.quickRhymeTitle': 'Rhyme lookup',
      'home.quickRhymeDesc': 'Explore frequent Recovery hymn rhymes and general Mandarin rhymes.',
      'home.quickBibleTitle': 'Recovery Version',
      'home.quickBibleDesc': 'Read the English and Chinese Recovery Version Bible side by side.',
      'home.statsHeading': 'Corpus statistics',
      'home.statsLoading': 'Loading statistics…',
      'home.statsBuiltAt': 'Data as of {date}',
      'home.statsNote': 'Counts reflect the latest export; not every hymn has annotations.',

      'home.countsFormatErr': 'Enter positive integers separated by commas, e.g. 8,6,8,6.',
      'home.countsRangeErr': 'Each note count must be between 1 and 200.',
      'home.urlDetected': 'URL detected. Click "Fetch lyrics" to import from the page.',
      'home.urlInvalid': 'Invalid URL. Only http:// and https:// links are supported.',
      'home.urlEmpty': 'Paste a hymn URL first (http:// or https://).',
      'home.urlExtracting': 'Fetching lyrics…',
      'home.urlRateLimit': 'Too many requests. Please wait a moment or paste the lyrics directly.',
      'home.urlFailed': 'Could not fetch lyrics from that page. Please paste them directly.',
      'home.urlExtractedWithTitle': 'Imported "<a href="{href}" target="_blank" rel="noopener">{title}</a>" from {site}. Review or edit the text, then click "Draft translation".',
      'home.urlExtractedNoTitle': 'Imported lyrics from <a href="{href}" target="_blank" rel="noopener">{site}</a>. Review or edit the text, then click "Draft translation".',

      'home.errNoSource': 'Please paste the source hymn lyrics first.',
      'home.errCountsMismatch': 'You entered {counts} note counts, but the lyrics have {lines} lines. Please adjust them to match.',
      'home.errNoDir': 'Could not detect the language. Choose EN → ZH or ZH → EN manually.',
      'home.statusBuildingPrompt': 'Searching corpus and preparing prompt…',
      'home.statusPromptCopied': 'Prompt copied to clipboard.',
      'home.statusPromptCopyFail': 'Could not copy automatically. Select the prompt below to copy it.',
      'home.promptSection': 'Prompt',
      'home.promptSummary': 'Full prompt with corpus references',
      'home.statusPromptError': 'Failed to prepare prompt: {msg}',
      'home.statusSearchingCorpus': 'Searching hymn corpus…',
      'home.actionRetranslating': 'Revising translation',
      'home.actionGenerating': 'Drafting from corpus references',
      'home.statusWorking': '{action} (usually 10–60 s)… ({sec} s)',
      'home.errServiceUnavailable': 'Translation service is temporarily unavailable',
      'home.errIncompleteResponse': 'Incomplete response from translation service. Please try again.',
      'home.statusDone': 'Done (Round {round}) · {lines} lines ({sec} s).',
      'home.statusTimeout': 'Request timed out (150 s). Try "Copy prompt only" to use the prompt in another tool.',
      'home.statusError': '{msg}. Try "Copy prompt only" to use the prompt in another tool.',

      'trans.sectionTitle': 'Draft translation',
      'trans.roundBadge': 'Round {n}',
      'trans.model': 'Model: {model}',
      'trans.linesCount': '{n} lines',
      'trans.targetActual': 'Target {target}, actual {got}',
      'trans.matchedCount': '{ok}/{total} on meter',
      'trans.elapsedSec': '{sec} s',
      'trans.repairRounds': '{n} meter repairs',
      'trans.rejectedHitsNote': 'Line(s) still containing previously rejected wording: {n} — mark and revise again if needed.',
      'trans.disclaimer': 'This is a working draft. Matching syllable or character counts does not guarantee meaning, stress, or rhyme—always review and sing through it.',
      'trans.colSource': 'Source',
      'trans.colDraft': 'Draft',
      'trans.colTarget': 'Target',
      'trans.colActual': 'Actual',
      'trans.okTitle': 'On meter',
      'trans.mismatchBadge': 'Off meter',
      'trans.basisLegend': 'Underlined phrases link to corpus or Scripture basis; dashed phrases are translator-coined without direct corpus basis.',
      'trans.rhymeLabel': 'Rhyme',
      'trans.rhymeCaution': 'Model suggestion (verify)',
      'trans.strategyStanza': 'Stanza-level regeneration: {n} attempts',
      'trans.strategyHymn': 'Whole-hymn regeneration: {n} attempts',
      'trans.reasonRhyme': 'rhyme not preserved',
      'trans.regenNoBetter': 'Tried {n} stanza/hymn regenerations; none scored better, so the current translation is kept',
      'trans.reasonRejected': 'excluded wording remained',
      'trans.reasonSep': '; ',
      'trans.reasonWrap': ' (reason: {r})',
      'trans.patchWarning': 'Last-resort line patch on lines {lines} — review the whole stanza.',
      'trans.patchWarningNoLines': 'Last-resort line patch — review the whole stanza.',
      'trans.rhymeCheck': 'Rhyme check {matched}/{pairs} ({status})',
      'trans.rhymePassed': 'passed',
      'trans.rhymeReview': 'review needed',
      'trans.rhymeNoPairs': 'No source rhyme pairs to verify',
      'trans.rhymeHeuristic': 'English rhyme matching is heuristic, not a guarantee.',
      'trans.notesLabel': 'Revision note',
      'trans.markBtn': 'Mark wording to revise',
      'trans.retranslateBtn': 'Retranslate',
      'trans.roundsAria': 'Draft rounds',
      'trans.retransHint': 'Marked phrases are excluded on the next round while the whole stanza is reconsidered (unmarked words may shift to keep flow and rhyme). With nothing marked, the entire hymn is redrafted away from the previous version.',
      'trans.copyDraft': 'Copy draft',
      'trans.copyCompare': 'Copy parallel',
      'trans.shotBtn': 'Save image',
      'trans.shotIncludeSrc': 'Include parallel text',
      'trans.shotNoResult': 'No translation draft to export yet.',
      'trans.shotGenError': 'Could not generate image.',
      'trans.shotFailed': 'Image export failed: {msg}',
      'trans.shotFallbackTitle': 'Hymn Draft',
      'trans.refsSummary': 'References used',
      'trans.corpusRefsHeading': 'Similar corpus lines',
      'trans.corpusRefsEmpty': 'No close corpus matches were found for this draft.',
      'trans.isaiahRefsHeading': 'Finalized examples',
      'trans.isaiahRefsEmpty': 'No finalized examples were returned for this draft.',
      'trans.promptSummary': 'Prompt used for this draft',
      'trans.markFloat': 'Mark',
      'trans.markRemove': 'Remove',
      'trans.markRemoveAria': 'Remove mark',

      'basis.title': 'Where this comes from',
      'basis.selfTag': 'Translator-coined',
      'basis.selfMsg': "Translator's own wording — no corpus or verse source.",
      'basis.typeVerse': 'Scripture',
      'basis.typeHymn': 'Hymn',
      'basis.goSource': 'See it in context →',

      'search.pageTitle': 'Search',
      'search.kicker': 'Search',
      'search.heroTitle': 'Find a line across the hymnal',
      'search.heroIntro': 'Search English and Chinese hymn lines together with AND/OR/NOT operators, exact phrases, prefix wildcards, and meter filters.',
      'search.queryLabel': 'Search query',
      'search.queryPlaceholder': 'e.g. grace peace, grace OR mercy, "the Lord", grac*, 恩典',
      'search.help': 'Space or AND: match all (grace peace) · OR or |: match any (grace OR mercy) · -word or NOT word: exclude (grace -peace) · "quotes": exact phrase ("the Lord") · trailing * for English prefix (grac*)',
      'search.scopeLabel': 'Language scope',
      'search.scopeBoth': 'English & Chinese',
      'search.scopeZh': 'Chinese only',
      'search.scopeEn': 'English only',
      'search.zhCountLabel': 'Chinese chars',
      'search.enCountLabel': 'English syllables',
      'search.rangePlaceholder': 'n or n-m',
      'search.alignLabel': 'Alignment',
      'search.alignAll': 'All',
      'search.alignAligned': 'Line-aligned only',
      'search.alignFuzzy': 'Fuzzy-aligned only',
      'search.dirLabel': 'Direction',
      'search.loading': 'Loading search index…',
      'search.promptStart': 'Enter keywords or set a meter filter to start searching.',
      'search.foundHtml': '<strong>{count}</strong> matching lines',
      'search.summaryZh': ' · Chinese chars {val}',
      'search.summaryEn': ' · English syllables {val}',
      'search.titleMatches': 'Matching hymn titles',
      'search.empty': 'No matching lines found. Try fewer terms, a wider meter range, or OR.',
      'search.lineNum': 'Line {n}',
      'search.countBadge': '{es} syl / {zc} chars',
      'search.fuzzyBadge': 'Fuzzy align',
      'search.loadFailed': 'Could not load search data: {msg}',

      'hymns.pageTitle': 'Hymn library',
      'hymns.kicker': 'Hymn Library',
      'hymns.heroTitle': 'Browse bilingual hymns',
      'hymns.heroIntro': 'Explore over 1,100 hymns by title, number, topic, or translation direction. Open any hymn for parallel stanzas and translation notes.',
      'hymns.qLabel': 'Title or number',
      'hymns.qPlaceholder': 'e.g. grace, h/395, ch/298',
      'hymns.catLabel': 'Topic',
      'hymns.catAll': 'All topics',
      'hymns.dirLabel': 'Direction',
      'hymns.summaryHtml': '<strong>{total}</strong> hymns',
      'hymns.summaryOfAll': ' (of {all})',
      'hymns.empty': 'No hymns match your filters.',
      'hymns.stanzasCount': '{n} stanzas',
      'hymns.loadFailed': 'Could not load hymn library: {msg}',

      'hymn.pageTitle': 'Hymn',
      'hymn.notFound': 'Hymn not found ({key}).',
      'hymn.backToDir': 'Back to Hymn library',
      'hymn.backToDirShort': 'Library',
      'hymn.linkZh': 'hymnal.net (Chinese)',
      'hymn.linkEn': 'hymnal.net (English)',
      'hymn.colZh': 'Chinese',
      'hymn.colEn': 'English',
      'hymn.annotations': 'Translation notes ({n})',
      'hymn.prev': 'Previous: {title}',
      'hymn.next': 'Next: {title}',

      'rhyme.pageTitle': 'Rhymes',
      'rhyme.kicker': 'Rhyme Lookup',
      'rhyme.heroTitle': 'Find a natural Chinese rhyme',
      'rhyme.heroIntro': 'Start with rhymes commonly used in Recovery hymns, or explore the general Mandarin rhyme table by medial, final, tone, initial, and length.',
      'rhyme.tabPriority': 'Hymn rhymes',
      'rhyme.tabGeneral': 'General rhymes',
      'rhyme.loading': 'Loading rhyme data…',
      'rhyme.priorityEmpty': 'No hymn rhyme data available.',
      'rhyme.prioritySummary': 'Frequent end-rhymes from the Recovery hymn corpus. Superscript numbers indicate corpus frequency; deeper shading marks more common rhymes.',
      'rhyme.priorityError': 'Could not load hymn rhymes: {msg}',
      'rhyme.wordLabel': 'Look up a character or word',
      'rhyme.wordPlaceholder': 'e.g. 光, 榮耀, 生命',
      'rhyme.lookupBtn': 'Find rhymes',
      'rhyme.medialLabel': 'Medial',
      'rhyme.finalLabel': 'Final',
      'rhyme.none': 'None',
      'rhyme.toneLabel': 'Tone (last char)',
      'rhyme.tone1': '1st tone',
      'rhyme.tone2': '2nd tone',
      'rhyme.tone3': '3rd tone',
      'rhyme.tone4': '4th tone',
      'rhyme.tone5': 'Neutral tone',
      'rhyme.initialLabel': 'Initial (last char)',
      'rhyme.lengthLabel': 'Length',
      'rhyme.len1': '1 char',
      'rhyme.len2': '2 chars',
      'rhyme.len3': '3 chars',
      'rhyme.len4': '4 chars',
      'rhyme.len5': '5+ chars',
      'rhyme.doubleLabel': 'Double rhyme',
      'rhyme.doubleCheck': 'Match last 2 syllables',
      'rhyme.initialSummary': 'Choose a medial and final, or enter a Chinese word and click "Find rhymes".',
      'rhyme.creditHtml': 'External lookup: <a href="https://infoqme.com/yung/" target="_blank" rel="noopener">Yung Rhyme Master</a>. Local general rhymes are built from the MIT-licensed McBopomofo lexicon.',
      'rhyme.notLoaded': 'General rhyme index is still loading.',
      'rhyme.noKey': 'No entries for final combination "{key}".',
      'rhyme.generalLoadError': 'Could not load rhyme group: {msg}',
      'rhyme.generalSummary': 'Final {key} · {total} matches',
      'rhyme.generalSummaryReading': ' · reading {reading}',
      'rhyme.generalEmpty': 'No matches. Try relaxing the tone, initial, or length filter.',
      'rhyme.enterWord': 'Enter a Chinese character or word first.',
      'rhyme.lookingUp': 'Looking up reading…',
      'rhyme.readingNotFound': 'Reading not found for "{word}". You can still pick a medial and final manually.',
      'rhyme.readingFound': 'Reading: {reading}',
      'rhyme.readingError': 'Lookup failed: {msg}',
      'rhyme.doubleNeedTwo': 'Double rhyme requires a 2+ character word with a matched reading.',
      'rhyme.readyStatus': 'Enter a Chinese word to look up its reading, or pick a medial and final directly.',
      'rhyme.indexErrorStatus': 'General rhyme data is unavailable.',
      'rhyme.indexErrorSummary': 'General rhyme data could not be loaded; Hymn rhymes remain available.',

      'bible.pageTitle': 'Recovery Version',
      'bible.kicker': 'Recovery Version Bible',
      'bible.heroTitle': 'Read Scripture side by side',
      'bible.heroIntro': 'Select a book and chapter to read the English and Chinese Recovery Version verse by verse.',
      'bible.bookLabel': 'Book',
      'bible.ot': 'Old Testament',
      'bible.nt': 'New Testament',
      'bible.chapterLabel': 'Chapter',
      'bible.chapterOption': 'Chapter {n}',
      'bible.prevChapter': 'Previous',
      'bible.nextChapter': 'Next',
      'bible.summaryHtml': '<strong>{book}</strong> Chapter {ch} · {count} verses',
      'bible.emptyChapter': 'No verses available for this chapter.',
      'bible.loadBooksError': 'Could not load Bible book list: {msg}',
      'bible.badBooksFormat': 'Bible book index format is invalid.',
      'bible.loadVersesError': 'Could not load chapter text: {msg}',

      'counter.pageTitle': 'Syllable counter',
      'counter.kicker': 'Syllable Counter',
      'counter.heroTitle': 'Check your meter line by line',
      'counter.heroIntro': 'Paste English and Chinese lyrics side by side to compare syllable and character counts for singable alignment.',
      'counter.zhLabel': 'Chinese',
      'counter.zhPlaceholder': 'One line per line; blank lines mark stanza breaks.',
      'counter.enLabel': 'English',
      'counter.enPlaceholder': 'One line per line; blank lines mark stanza breaks.',
      'counter.zhLines': 'Chinese lines',
      'counter.zhChars': 'Chinese chars',
      'counter.enLines': 'English lines',
      'counter.enSyllables': 'English syllables',
      'counter.empty': 'Paste lyrics above to see line-by-line counts.',
      'counter.colZh': 'Chinese',
      'counter.colEn': 'English',
      'counter.colChars': 'Chars',
      'counter.colSyllables': 'Syllables',
      'counter.hint': 'English syllable counts are estimated automatically—verify proper nouns and irregular words by ear. Chinese counts CJK characters only, ignoring punctuation and spaces.',

      'guide.pageTitle': 'User guide',
      'guide.kicker': 'User Guide',
      'guide.heroTitle': 'How to use Hymn Translation Studio',
      'guide.heroIntro': 'Everything you need to draft translations, search the bilingual corpus, look up rhymes, read parallel Scripture, and install the app.',
      'guide.tourBtn': 'Take a guided tour',
      'guide.tocAria': 'Guide sections',
      'guide.tocTitle': 'Contents',

      'about.pageTitle': 'About',
      'about.kicker': 'About',
      'about.heroTitle': 'A workbench for hymn translation',
      'about.heroIntro': 'Hymn Translation Studio brings together parallel Recovery hymns, translation annotations, search, rhyme tables, and a corpus-grounded drafting tool for study and service.',
      'about.bodyHtml': `
        <h2>Drafting tool</h2>
        <p>The drafting tool connects through a Cloudflare Worker to a language model hosted on NVIDIA Build, grounding each draft in similar corpus lines and rhyme tables. Model output varies—every result is a <strong>working draft</strong> that should be carefully checked for meaning, truth, stress, and singability.</p>

        <h2>Data &amp; sources</h2>
        <ul>
          <li>Hymn lyrics and translations: <a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a> (Living Stream Ministry).</li>
          <li>Scripture text: <a href="https://www.lsm.org/" target="_blank" rel="noopener">Recovery Version Bible</a> (Living Stream Ministry).</li>
          <li>General Mandarin rhymes: <a href="https://github.com/openvanilla/McBopomofo" target="_blank" rel="noopener">McBopomofo lexicon</a> (MIT License).</li>
          <li>External rhyme search: <a href="https://infoqme.com/yung/" target="_blank" rel="noopener">Yung Rhyme Master</a>.</li>
          <li>Fonts (LXGW WenKai TC, Noto Serif TC), seal artwork, and full attributions are listed in <a href="CREDITS.md" target="_blank" rel="noopener">CREDITS.md</a>.</li>
        </ul>

        <h2>Version</h2>
        <p>Current release: <a href="#/changelog" id="about-version">{version}</a></p>

        <h2>Usage note</h2>
        <p>This site is intended for hymn translation study, corpus lookup, and service reference. When quoting hymns or Scripture, please follow the original publisher's guidelines. To report data issues, contact the maintainer through the admin portal.</p>
      `,

      'changelog.pageTitle': "What's new",
      'changelog.kicker': "What's New",
      'changelog.heroTitle': 'Release notes',
      'changelog.versionIntro': 'Current release: {version} (historical entries below are kept in their original Chinese)',
      'changelog.empty': 'Release notes could not be loaded.',

      'moved.pageTitle': 'Moved to Admin',
      'moved.kicker': 'Moved',
      'moved.heroTitle': 'This section has moved to Admin',
      'moved.heroIntro': 'Finalized translations and the translation handbook now live in the sign-in admin portal. The public site hosts the drafting tool, hymn library, search, rhymes, and Recovery Version.',
      'moved.goAdmin': 'Open Admin',
      'moved.note': 'Sign-in is required. Contact the maintainer if you need access.',

      'notFound.pageTitle': 'Page not found',
      'notFound.heroTitle': 'Page not found',
      'notFound.heroIntro': 'The link may have changed, or this page does not exist.',

      'sw.updated': 'A new version is available',
      'sw.reload': 'Refresh',
      'sw.later': 'Later',

      'tour.skip': 'Skip',
      'tour.prev': 'Back',
      'tour.next': 'Next',
      'tour.done': 'Done'
    }
  };

  function getLang() {
    return currentLang;
  }

  function isEnglish() {
    return currentLang === LANG_EN;
  }

  function parallelPair(zh, en) {
    return isEnglish() ? [en, zh] : [zh, en];
  }

  function t(key, params) {
    const dict = MESSAGES[currentLang] || MESSAGES[LANG_ZH];
    let str = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : (Object.prototype.hasOwnProperty.call(MESSAGES[LANG_ZH], key) ? MESSAGES[LANG_ZH][key] : key);
    if (params && typeof str === 'string') {
      str = str.replace(/\{(\w+)\}/g, (_, k) => (params[k] != null ? String(params[k]) : ''));
    }
    return str;
  }

  function applyMeta(pageTitle) {
    const siteTitle = t('site.title');
    const desc = t('site.description');
    const fullTitle = pageTitle ? `${pageTitle} — ${siteTitle}` : siteTitle;
    document.title = fullTitle;

    const setMeta = (selector, value) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', value);
    };
    setMeta('meta[name="description"]', desc);
    setMeta('meta[name="apple-mobile-web-app-title"]', t('site.shortTitle'));
    setMeta('meta[property="og:site_name"]', siteTitle);
    setMeta('meta[property="og:title"]', fullTitle);
    setMeta('meta[property="og:description"]', desc);
    setMeta('meta[property="og:locale"]', t('site.ogLocale'));
    setMeta('meta[property="og:image:alt"]', t('site.ogImageAlt'));
    setMeta('meta[name="twitter:title"]', fullTitle);
    setMeta('meta[name="twitter:description"]', desc);

    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink) {
      const targetHref = isEnglish() ? 'manifest-en.webmanifest' : 'manifest.webmanifest';
      if (manifestLink.getAttribute('href') !== targetHref) {
        manifestLink.setAttribute('href', targetHref);
      }
    }
  }

  function updateStaticChrome() {
    document.documentElement.lang = currentLang;
    document.documentElement.dataset.lang = currentLang;

    const seal = document.querySelector('.brand-seal');
    if (seal) seal.setAttribute('alt', t('site.sealAlt'));
    const brandName = document.querySelector('.brand-name');
    if (brandName) brandName.textContent = t('site.title');

    const navToggle = document.getElementById('nav-toggle');
    if (navToggle) navToggle.textContent = t('nav.menu');
    const navEl = document.getElementById('site-nav');
    if (navEl) navEl.setAttribute('aria-label', t('nav.aria'));

    const setText = (selector, key) => {
      const el = document.querySelector(selector);
      if (el) el.textContent = t(key);
    };
    const setGroupBtnText = (id, key) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.innerHTML = `${t(key)} <span class="nav-caret" aria-hidden="true">▾</span>`;
    };

    setText('a[data-nav="home"]', 'nav.translate');
    setGroupBtnText('nav-group-lookup', 'nav.lookup');
    setText('a[data-nav="search"]', 'nav.search');
    setText('a[data-nav="hymns"]', 'nav.hymns');
    setText('a[data-nav="bible"]', 'nav.bible');
    setGroupBtnText('nav-group-tools', 'nav.tools');
    setText('a[data-rhyme-mode="priority"]', 'nav.rhymePriority');
    setText('a[data-rhyme-mode="general"]', 'nav.rhymeGeneral');
    setText('a[data-nav="counter"]', 'nav.counter');
    setGroupBtnText('nav-group-help', 'nav.help');
    setText('#tour-launch', 'nav.tour');
    setText('a[data-nav="guide"]', 'nav.guide');
    setText('a[data-nav="changelog"]', 'nav.changelog');
    setText('a[data-nav="about"]', 'nav.about');

    const langSwitcher = document.getElementById('language-switcher');
    if (langSwitcher) {
      langSwitcher.setAttribute('aria-label', t('lang.aria'));
      langSwitcher.querySelectorAll('.lang-btn[data-lang-value]').forEach((btn) => {
        const active = btn.dataset.langValue === currentLang;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    const themeSwitcher = document.getElementById('theme-switcher');
    if (themeSwitcher) {
      themeSwitcher.setAttribute('aria-label', t('theme.aria'));
      const map = {
        system: ['theme.system', 'theme.systemTitle'],
        light: ['theme.light', 'theme.lightTitle'],
        dark: ['theme.dark', 'theme.darkTitle']
      };
      themeSwitcher.querySelectorAll('.theme-btn[data-theme-value]').forEach((btn) => {
        const pair = map[btn.dataset.themeValue];
        if (!pair) return;
        btn.textContent = t(pair[0]);
        btn.title = t(pair[1]);
      });
    }

    const footerLine = document.querySelector('.footer-line');
    if (footerLine) footerLine.innerHTML = t('footer.lineHtml');
    const versionEl = document.getElementById('site-version');
    if (versionEl) versionEl.title = t('footer.versionTitle');
    const adminEl = document.getElementById('admin-link');
    if (adminEl) adminEl.textContent = t('footer.admin');
    const loginMuted = document.getElementById('admin-login-note');
    if (loginMuted) loginMuted.textContent = t('footer.loginRequired');

    const swToast = document.getElementById('sw-update-toast');
    if (swToast) {
      const msgSpan = swToast.querySelector('.update-toast-msg');
      if (msgSpan) msgSpan.textContent = t('sw.updated');
      const reloadBtn = document.getElementById('sw-reload-btn');
      if (reloadBtn) reloadBtn.textContent = t('sw.reload');
      const laterBtn = document.getElementById('sw-dismiss-btn');
      if (laterBtn) laterBtn.textContent = t('sw.later');
    }

    applyMeta();
  }

  function setLang(lang, options) {
    const normalized = normalizeLang(lang) || LANG_ZH;
    const opts = options || {};
    const changed = normalized !== currentLang;
    currentLang = normalized;
    if (opts.persist !== false) {
      try {
        localStorage.setItem(STORAGE_KEY, currentLang);
      } catch (_) {}
    }
    updateStaticChrome();
    if (changed || opts.force) {
      listeners.forEach((fn) => {
        try { fn(currentLang); } catch (_) {}
      });
    }
    return currentLang;
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getTourSteps(isMobileFn) {
    if (isEnglish()) {
      return [
        {
          route: '#/',
          selector: () => '.site-logo',
          title: () => 'Welcome to Hymn Translation Studio',
          body: () => 'A quiet workbench for drafting singable hymns, searching the bilingual Recovery corpus, checking rhymes, and reading parallel Scripture.'
        },
        {
          route: '#/',
          selector: () => '#hymn-text',
          title: () => 'Start with the words',
          body: () => 'Paste your Chinese or English hymn—leave a blank line between stanzas—or fetch lyrics from a URL above. Direction and meter are detected automatically.'
        },
        {
          route: '#/',
          selector: () => '#generate-btn',
          title: () => 'Draft, then refine',
          body: () => 'Generate a corpus-grounded first draft in 10–60 seconds. Inspect phrase basis tooltips, mark lines to revise, or copy the full prompt offline.'
        },
        {
          selector: () => (isMobileFn() ? '#nav-toggle' : '#nav-group-lookup'),
          title: () => (isMobileFn() ? 'Menu: Explore' : 'Explore the corpus'),
          body: () => (isMobileFn()
            ? 'Open Menu to reach Search, the Hymn library, and the Recovery Version Bible—with boolean queries and meter filters.'
            : 'Search bilingual hymn lines with boolean and meter filters, browse the Hymn library, or read the Recovery Version side by side.')
        },
        {
          selector: () => (isMobileFn() ? '#nav-toggle' : '#nav-group-tools'),
          title: () => (isMobileFn() ? 'Menu: Tools' : 'Craft tools'),
          body: () => (isMobileFn()
            ? 'Open Menu for Hymn rhymes, General rhymes, and the Syllable counter.'
            : 'Check frequent Recovery hymn rhymes, search general Mandarin rhymes, or measure syllables and characters line by line.')
        },
        {
          selector: () => '#theme-switcher',
          title: () => 'Paper ink or night ink',
          body: () => 'Switch between Auto, Light, and Dark themes—and toggle English or Chinese anytime right beside it.'
        },
        {
          selector: () => (isMobileFn() ? '#nav-toggle' : '#nav-group-help'),
          title: () => (isMobileFn() ? 'Menu: Help' : 'Help & guide'),
          body: () => (isMobileFn()
            ? 'Open Menu to replay this tour anytime, read the full User guide, or check release notes.'
            : 'Replay this tour anytime, read the complete User guide, or check release notes and source credits.')
        },
        {
          selector: () => '#site-version',
          title: () => 'Releases & Admin',
          body: () => "Check the current release and changelog here. The adjacent Admin link is for maintainers to manage finalized texts."
        }
      ];
    }

    return [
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
        selector: () => (isMobileFn() ? '#nav-toggle' : '#nav-group-lookup'),
        title: () => (isMobileFn() ? '選單：查詢' : '查詢'),
        body: () => (isMobileFn()
          ? '「選單」裏的「查詢」包含搜尋、詩歌目錄與恢復本經文；搜尋支援交集、聯集與排除。'
          : '搜尋中英詩句、詩歌目錄與恢復本經文；搜尋支援交集、聯集與排除。')
      },
      {
        selector: () => (isMobileFn() ? '#nav-toggle' : '#nav-group-tools'),
        title: () => (isMobileFn() ? '選單：工具' : '工具'),
        body: () => (isMobileFn()
          ? '「選單」裏的「工具」提供主恢復常用韻腳、一般韻腳檢索兩表與字數／音節計算。'
          : '提供主恢復常用韻腳與一般韻腳檢索兩表，以及字數／音節計算。')
      },
      {
        selector: () => '#theme-switcher',
        title: () => '主題切換',
        body: () => '可在「系統」、「淺」（紙墨）與「深」（夜墨）之間切換，設定會記在目前瀏覽器裏。'
      },
      {
        selector: () => (isMobileFn() ? '#nav-toggle' : '#nav-group-help'),
        title: () => (isMobileFn() ? '選單：說明' : '說明'),
        body: () => (isMobileFn()
          ? '「選單」裏的「說明」可隨時重新開啟導覽教學，或看完整使用教學與更新紀錄。'
          : '可隨時從這裏重新開啟導覽教學，或看完整使用教學、更新紀錄與關於本站。')
      },
      {
        selector: () => '#site-version',
        title: () => '版本與後台',
        body: () => '版本與更新紀錄；一旁的後台供維護定稿與手冊，需登入使用。'
      }
    ];
  }

  function getGuideSections() {
    if (isEnglish()) {
      return [
        { id: 'guide-translate', label: 'Hymn drafting' },
        { id: 'guide-search', label: 'Search' },
        { id: 'guide-hymns', label: 'Hymn library' },
        { id: 'guide-rhyme', label: 'Rhymes' },
        { id: 'guide-bible', label: 'Recovery Version' },
        { id: 'guide-counter', label: 'Syllable counter' },
        { id: 'guide-theme', label: 'Theme & language' },
        { id: 'guide-admin', label: 'Admin portal' },
        { id: 'guide-pwa', label: 'Install as an app' },
        { id: 'guide-version', label: 'Releases & updates' }
      ];
    }
    return [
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
  }

  function getGuideSectionsHtml() {
    if (isEnglish()) {
      return `
        <section class="card guide-section" id="guide-translate">
          <h2>Hymn drafting</h2>
          <ol>
            <li><strong>Paste your lyrics</strong>: Paste a Chinese or English hymn on the Translate page and separate stanzas with a <strong>blank line</strong>. A live preview below shows each line's character or syllable count.</li>
            <li><strong>Fetch from a URL</strong>: You can also paste a hymn page URL (such as hymnal.net or a blog post) into the URL field—or directly into the lyrics box—and click <strong>Fetch lyrics</strong>. Review the imported stanzas before drafting.</li>
            <li><strong>Translation direction</strong>: <strong>Auto-detect</strong> determines ZH → EN or EN → ZH from your pasted lyrics. If a hymn mixes both languages, choose the direction manually.</li>
            <li><strong>Custom note counts (optional)</strong>: When a tune's meter differs from the source text, enter comma-separated counts (for example <code>8,6,8,6</code>) matching the number of <strong>non-blank lines</strong>. Leave blank to follow the source counts.</li>
            <li><strong>Generate a draft</strong>: Click <strong>Draft translation</strong>. The studio retrieves similar lines from the Recovery hymn corpus and sends them to the language model, taking roughly <strong>10–60 seconds</strong>.</li>
            <li><strong>Inspect meter, basis, and revise</strong>: Results show parallel lines alongside target and actual counts, flagging any line that is off meter. Click or hover underlined phrases to inspect their hymn or Scripture basis, or use <strong>Mark wording to revise</strong> to select phrases to exclude in the next round.</li>
            <li><strong>Copy &amp; export</strong>: Use <strong>Copy draft</strong> (target text only, preserving stanza breaks), <strong>Copy parallel</strong> (bilingual lines ordered for your current UI language), or <strong>Save image</strong> to export a classical PNG card with optional parallel text.</li>
            <li><strong>Check references</strong>: Expand <strong>References used</strong> to review the corpus lines and finalized examples consulted for your draft.</li>
            <li><strong>Copy prompt only</strong>: Want to run the prompt in another AI tool or prepare material offline? Click <strong>Copy prompt only</strong> to copy the full corpus-grounded prompt.</li>
            <li><strong>Limits &amp; reminder</strong>: Rate limits apply per minute and per day to keep the service reliable. Every output is a <strong>working draft</strong>—always review for truth, wording, stress, and singability.</li>
          </ol>
        </section>

        <section class="card guide-section" id="guide-search">
          <h2>Search</h2>
          <p>The <a href="#/search">Search page</a> scans every English and Chinese hymn line in the corpus and highlights matching hymn titles at the top.</p>
          <h3>Query syntax</h3>
          <ul>
            <li><strong>AND (match all)</strong>: Separate terms with spaces, <code>AND</code>, or <code>+</code> — e.g. <code>grace peace</code>, <code>grace AND peace</code>.</li>
            <li><strong>OR (match any)</strong>: Use <code>OR</code> or <code>|</code> — e.g. <code>grace OR mercy</code>, <code>joy | praise</code>.</li>
            <li><strong>Exclude</strong>: Prefix with <code>-</code> or <code>NOT</code> — e.g. <code>grace -peace</code>, <code>Lord NOT king</code>.</li>
            <li><strong>Exact phrase</strong>: Wrap in quotes <code>"..."</code> or <code>「...」</code> — e.g. <code>"living water"</code>, <code>「生命活水」</code>.</li>
            <li><strong>Whole word vs. prefix</strong>: English terms match whole words by default (<code>grace</code> will not match <code>gracious</code>). Add a trailing <code>*</code> for prefix matching (<code>grac*</code> matches both).</li>
          </ul>
          <h3>Filters &amp; deep links</h3>
          <ul>
            <li>Combine queries with <strong>English syllables</strong> (single number like <code>8</code> or range like <code>7-9</code>), <strong>Chinese characters</strong>, <strong>Alignment</strong>, and <strong>Direction</strong>.</li>
            <li>Click any hymn link in the results to open the hymn page directly.</li>
          </ul>
        </section>

        <section class="card guide-section" id="guide-hymns">
          <h2>Hymn library</h2>
          <ul>
            <li>Browse the <a href="#/hymns">Hymn library</a> by title, hymn number, topic, or original translation direction.</li>
            <li>Each hymn page displays parallel stanzas, per-line syllable and character counts, translation direction, and expandable <strong>translation notes</strong>.</li>
            <li>Header links open the corresponding English and Chinese pages on <strong>hymnal.net</strong> to listen to tunes or verify originals.</li>
          </ul>
        </section>

        <section class="card guide-section" id="guide-rhyme">
          <h2>Rhymes</h2>
          <ol>
            <li><strong>Hymn rhymes</strong>: On the <a href="#/rhyme">Rhymes page</a>, browse rhyme groups drawn from the Recovery hymn corpus. Superscript numbers show corpus frequency, with deeper shading for the most common rhymes.</li>
            <li><strong>General rhymes</strong>: Switch to <strong>General rhymes</strong> to look up any Chinese word's reading or filter by <strong>medial, final, tone, initial, character length, and double rhyme</strong>.</li>
            <li><strong>External tool</strong>: For additional multi-criteria Mandarin rhyme queries, follow the link to Yung Rhyme Master at the bottom of the panel.</li>
          </ol>
        </section>

        <section class="card guide-section" id="guide-bible">
          <h2>Recovery Version</h2>
          <ul>
            <li>Open the <a href="#/bible">Recovery Version</a> page to read English and Chinese Scripture side by side by book and chapter.</li>
            <li>Book menus follow canonical order (Old Testament, then New Testament), and verse links from translation basis tooltips jump straight to and highlight the referenced verse.</li>
          </ul>
        </section>

        <section class="card guide-section" id="guide-counter">
          <h2>Syllable counter</h2>
          <ul>
            <li>Paste English and Chinese lyrics on the <a href="#/counter">Syllable counter</a> page to compare counts line by line.</li>
            <li>Chinese counts <strong>CJK characters only</strong> (ignoring punctuation and spaces); English syllables are estimated automatically and rows with mismatched counts are highlighted for quick review.</li>
          </ul>
        </section>

        <section class="card guide-section" id="guide-theme">
          <h2>Theme &amp; language</h2>
          <p>Use the header controls to switch between <strong>中文 / EN</strong> and between <strong>Auto</strong> (system), <strong>Light</strong> (paper &amp; ink), and <strong>Dark</strong> (night ink). Both preferences are saved in your browser.</p>
        </section>

        <section class="card guide-section" id="guide-admin">
          <h2>Admin portal</h2>
          <p>Finalized translations and the translation handbook are stored in the private admin portal (sign-in required). All public drafting, corpus search, library, rhyme, Scripture, and meter tools are freely available here.</p>
        </section>

        <section class="card guide-section" id="guide-pwa">
          <h2>Install as an app</h2>
          <p>Hymn Translation Studio is a Progressive Web App (PWA) you can add to your home screen for full-screen access:</p>
          <ul>
            <li><strong>iPhone / iPad (Safari)</strong>: Open this site in Safari → tap <strong>Share</strong> → choose <strong>Add to Home Screen</strong> → tap <strong>Add</strong>.</li>
            <li><strong>Android (Chrome)</strong>: Open the browser menu → tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
            <li><strong>Desktop Chrome / Edge</strong>: Click the install icon on the right side of the address bar.</li>
          </ul>
          <p class="muted small">Offline use: Previously visited pages and cached corpus data remain readable offline. Generating a new draft requires an internet connection; offline you can still use "Copy prompt only".</p>
        </section>

        <section class="card guide-section" id="guide-version">
          <h2>Releases &amp; updates</h2>
          <p>The footer displays the active version number and links to <a href="#/changelog">What's new</a>. When a newer release is deployed, a prompt appears in the corner—click <strong>Refresh</strong> to load the latest version.</p>
        </section>
      `;
    }

    return `
      <section class="card guide-section" id="guide-translate">
        <h2>詩歌初譯</h2>
        <ol>
          <li><strong>貼上原文</strong>：在首頁輸入框貼上中文或英文詩歌，以<strong>空行分隔各節</strong>。下方會即時顯示逐行原文與每行的中文字數或英文音節數。</li>
          <li><strong>從網址擷取歌詞</strong>：也可在原文輸入框上方貼上詩歌網址（例如 hymnal.net 或部落格文章，或直接將網址貼到原文框），按「擷取歌詞」自動帶入並整理詩節；確認或修改內容後再按「產生初譯」。</li>
          <li><strong>自動判斷方向</strong>：預設為「自動判斷」，會依原文語言決定「英譯中」或「中譯英」；若原文混有中英文，也可手動切換方向。</li>
          <li><strong>每行音符數（選填）</strong>：若旋律的音符數與原文不同，可在「每行音符數」欄位以逗號分隔輸入（例如 <code>8,6,8,6</code>），數量必須與原文的<strong>非空行數相同</strong>；留空則沿用原文音節或字數。</li>
          <li><strong>產生初譯</strong>：按下「產生初譯」後，系統會先檢索站內語料庫，再呼叫語言模型生成初稿，大約需要 <strong>10–60 秒</strong>。</li>
          <li><strong>核對「目標／實際」與修改</strong>：結果表會並排顯示原文、譯文、目標字數／音節與實際計數；若不符會以底色與「字數不符」標示。有底線的字句可查看語料或經文依據，亦可開啟「圈選不滿意處」標記後重新翻譯。</li>
          <li><strong>複製結果</strong>：下方提供「複製」（僅譯文，保留空行分節）與「複製中英對照」（原文與譯文逐行並列）按鈕，以及「截圖」（產生古典風格的 PNG 圖檔）。</li>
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
          <li>點選搜尋結果的詩歌連結，會直接跳到該首詩歌頁。</li>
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
          <li>書卷依舊約與新約正典順序排列；從翻譯依據連結點入時會直接定位並反白該節經文。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-counter">
        <h2>字數／音節計算器</h2>
        <ul>
          <li>在<a href="#/counter">字數／音節頁</a>貼上中文或英文歌詞，即可逐行計算。</li>
          <li>中文僅計算<strong>漢字</strong>（自動忽略標點與空白）；英文音節為自動估算，字數與音節不符的行會以底色標示。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-theme">
        <h2>主題</h2>
        <p>頁首右側提供語言（<strong>中文／EN</strong>）與三段式主題切換：<strong>系統</strong>（跟隨裝置外觀）、<strong>淺</strong>（紙墨淺色）、<strong>深</strong>（夜墨深色）。切換後偏好會記在目前瀏覽器裏，下次開啟自動套用。</p>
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
  }

  window.__hymnI18n = {
    getLang,
    setLang,
    t,
    isEnglish,
    parallelPair,
    onChange,
    applyMeta,
    updateStaticChrome,
    getTourSteps,
    getGuideSections,
    getGuideSectionsHtml
  };
})();
