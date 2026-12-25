(function () {
  'use strict';

  const STORAGE_KEY = 'hymn-lang';
  const LANG_ZH = 'zh-Hant';
  const LANG_EN = 'en';

  function normalizeLang(raw) {
    const s = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!s) return '';
    if (s === 'en' || s.startsWith('en-') || s.startsWith('en_')) return LANG_EN;
    if (s === 'zh' || s.startsWith('zh-') || s.startsWith('zh_')) return LANG_ZH;
    return '';
  }

  function detectSystemLang(nav) {
    try {
      const source = nav || (typeof navigator !== 'undefined' ? navigator : null);
      const list = (source && Array.isArray(source.languages) && source.languages.length)
        ? source.languages
        : (source && source.language ? [source.language] : []);
      for (let i = 0; i < list.length; i++) {
        const candidate = String(list[i] == null ? '' : list[i]).trim().toLowerCase();
        if (!candidate) continue;
        return (candidate === 'zh' || candidate.startsWith('zh-') || candidate.startsWith('zh_'))
          ? LANG_ZH
          : LANG_EN;
      }
    } catch (_) {}
    return LANG_EN;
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

    return detectSystemLang();
  }

  let currentLang = detectInitialLang();
  const listeners = new Set();

  const MESSAGES = {
    'zh-Hant': {
      'site.title': '主恢復詩歌翻譯與創作平台',
      'site.shortTitle': '主恢復詩歌翻譯創作',
      'site.description': '貼上中文或英文詩歌，參考語料庫產生字數、音節相符的初譯；也可依經節與真理範圍創作新詩歌；另有中英搜尋、韻腳檢索與恢復本經文。',
      'site.ogLocale': 'zh_TW',
      'site.ogImageAlt': '主恢復詩歌翻譯與創作平台：詩歌初譯、詩歌初創、中英搜尋、韻腳檢索與恢復本經文',
      'site.sealAlt': '詩',

      'nav.aria': '主導覽',
      'nav.menu': '選單',
      'nav.translate': '翻譯',
      'nav.compose': '創作',
      'nav.mine': '我的詩歌',
      'nav.community': '交流',
      'nav.public': '正在翻譯的詩歌',
      'nav.forum': '討論區',
      'nav.inbox': '站內信',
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

      'footer.lineHtml': '歌詞來源：<a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a>（Living Stream Ministry）｜經文：<a href="https://www.lsm.org/" target="_blank" rel="noopener">聖經恢復本</a>｜本站只供翻譯與創作研究參考（<a href="#/about">關於與來源</a>）｜<a href="privacy.html">隱私說明</a>',
      'footer.versionLoading': '版本資料載入中',
      'footer.versionTitle': '更新紀錄（CHANGELOG.md）',
      'footer.admin': '後台',

      'footer.loginRequired': '（需登入）',

      'announce.aria': '網站公告',
      'announce.dismiss': '收起',
      'announce.until': '至 {time}',

      'admin.pageTitle': '後台',
      'admin.kicker': '網站管理',
      'admin.title': '後台',
      'admin.tabsAria': '後台功能',
      'admin.needSignIn': '請先以 Google 帳號登入。',
      'admin.forbidden': '需要管理員權限',
      'admin.forbiddenHint': '需要管理員權限（請確認已用管理員 Google 帳號重新登入）',
      'admin.signedInAs': '已登入為 {email}',
      'admin.ready': '已準備就緒',
      'admin.errorGeneric': '操作失敗，請稍後再試',
      'admin.tabOverview': '總覽與語料統計',
      'admin.tabAnnouncements': '首頁公告',
      'admin.tabSubmissions': '投稿審核',
      'admin.tabUsers': '會員管理',
      'admin.tabProjects': '翻譯專案',
      'admin.tabForum': '交流區',
      'admin.tabMessages': '站內訊息',
      'admin.tabReports': '檢舉處理',
      'admin.tabAudit': '操作紀錄',
      'admin.tabAi': 'AI 模型設定',
      'admin.aiIntro': '登入的使用者會自動使用付費模型，並可在詩歌初譯與詩歌初創頁選擇 Google Gemini、OpenAI 或 Anthropic Claude。未登入的使用者、付費模型失敗，或用完每人每日付費次數時，自動改用 NVIDIA 免費模型。金鑰在伺服器加密保存，這裏只顯示最後 4 碼。',
      'admin.aiNoSecret': '伺服器尚未設定 SESSION_SECRET，無法加密保存金鑰。',
      'admin.aiKeys': 'API 金鑰',
      'admin.aiKeySet': '已設定（••••{last4}，{time}）',
      'admin.aiKeyNotSet': '尚未設定',
      'admin.aiKeyPlaceholder': '貼上新的 API 金鑰（儲存後不會再顯示）',
      'admin.aiSaveKey': '儲存金鑰',
      'admin.aiConfirmDeleteKey': '確定刪除這把金鑰？使用它的模型會改用免費模型。',
      'admin.aiRoutes': '各家模型',
      'admin.aiDefault': '預設供應商',
      'admin.aiEnabled': '啟用付費模型',
      'admin.aiTranslate': '詩歌初譯',
      'admin.aiCompose': '詩歌初創',
      'admin.aiProvider': '供應商',
      'admin.aiModel': '模型',
      'admin.aiModelPlaceholder': '按「列出模型」選擇，或直接輸入模型名稱',
      'admin.aiListModels': '列出模型',
      'admin.aiModelsLoaded': '找到 {n} 個模型，點模型欄即可選',
      'admin.aiTest': '測試連線',
      'admin.aiTesting': '測試中…',
      'admin.aiTestOk': '可以用（{sec} 秒）：{sample}',
      'admin.aiTestFail': '失敗：{msg}',
      'admin.aiAutoDetect': '自動找可用模型',
      'admin.aiAutoDetecting': '正在偵測可用模型…',
      'admin.aiAutoDetectOk': '已找到可用模型：{model}（{ms} ms），已填入下方模型欄，請按最下方「儲存設定」套用',
      'admin.aiAutoDetectFail': '失敗：{msg}',
      'admin.aiAutoTried': '（試過：{list}）',
      'admin.aiAutoNeedKey': '請先貼上並儲存這家的 API 金鑰',
      'admin.aiCap': '每人每日付費次數上限（跨家合計，預設 10）',
      'admin.aiUsedToday': '今天已用 {n} 次',
      'admin.aiFree': '免費模型：NVIDIA {model}（未登入者與備援）',
      'admin.aiSave': '儲存設定',
      'admin.aiSaved': '已儲存',
      'admin.aiOptions': '開放給登入者自選的模型',
      'admin.aiOptionsHint': '登入的人在初譯、初創頁可以從這些模型（加上上面的預設模型與免費模型）裏自己選。沒有金鑰的供應商不會列出。',
      'admin.aiAddOption': '＋ 新增可選模型',
      'admin.aiOptionLabel': '顯示名稱',
      'admin.aiOptionLabelPh': '例：Claude（品質最好）',
      'admin.aiUserCap': '每人每天付費次數上限（0 為不限）',
      'llm.provider': '付費模型',
      'llm.paidExhausted': '今日 {cap} 次付費模型額度已用完，已自動改用免費模型生成（每日台灣時間 00:00 重置）。',
      'admin.statUsers': '會員',
      'admin.statBanned': '已停權',
      'admin.statProjects': '翻譯專案',
      'admin.statPublic': '公開詩歌',
      'admin.statForum': '討論區文章',
      'admin.statReports': '未處理檢舉',
      'admin.statPending': '待審投稿',
      'admin.statAnnouncements': '進行中公告',
      'admin.corpusHeading': '語料統計',
      'admin.corpusIsaiah': 'Isaiah 譯例',
      'admin.corpusLexicon': '恢復本詞表',
      'admin.corpusOfficial': '官方對照行數',
      'admin.jobsHeading': '近 24 小時翻譯工作',
      'admin.jobs24h': '共 {total} 件，完成 {done}，錯誤 {error}，進行中 {running}',
      'admin.usageHeading': '近日用量',
      'admin.createAnnouncement': '新增公告',
      'admin.existingAnnouncements': '既有公告',
      'admin.fieldTitle': '標題',
      'admin.fieldBody': '內容',
      'admin.fieldLevel': '層級',
      'admin.fieldActive': '顯示於首頁',
      'admin.fieldExpires': '到期時間（臺北時間，可留空）',
      'admin.level.info': '一般',
      'admin.level.notice': '提醒',
      'admin.level.warning': '警告',
      'admin.create': '新增',
      'admin.save': '儲存',
      'admin.cancel': '取消',
      'admin.edit': '編輯',
      'admin.delete': '刪除',
      'admin.confirmDelete': '確定要刪除嗎？',
      'admin.activate': '顯示',
      'admin.deactivate': '隱藏',
      'admin.active': '顯示中',
      'admin.inactive': '已隱藏',
      'admin.empty': '目前沒有資料',
      'admin.filterStatus': '審核狀態',
      'admin.review.pending': '待審',
      'admin.review.approved': '已通過',
      'admin.review.rejected': '已退回',
      'admin.review.all': '全部',
      'admin.approve': '通過',
      'admin.reject': '退回',
      'admin.approveNote': '通過備註（可留空）',
      'admin.rejectNote': '退回原因（可留空）',
      'admin.note': '備註',
      'admin.untitled': '（無標題）',
      'admin.search': '搜尋',
      'admin.searchUsers': '搜尋暱稱或姓名',
      'admin.searchProjects': '搜尋標題或詩歌編號',
      'admin.colName': '名稱',
      'admin.colProvider': '登入方式',
      'admin.colRole': '角色',
      'admin.colProjects': '專案',
      'admin.colStatus': '狀態',
      'admin.colTime': '時間',
      'admin.colAdmin': '管理員',
      'admin.colAction': '操作',
      'admin.colTarget': '對象',
      'admin.colDetail': '說明',
      'admin.banned': '已停權',
      'admin.deleted': '已刪除',
      'admin.ban': '停權',
      'admin.unban': '解除停權',
      'admin.banReason': '停權原因（可留空）',
      'admin.view': '查看',
      'admin.hide': '隱藏',
      'admin.unhide': '取消隱藏',
      'admin.hidden': '已隱藏',
      'admin.visible': '公開可見',
      'admin.back': '返回列表',
      'admin.owner': '譯者',
      'admin.visPublic': '公開',
      'admin.visPrivate': '私人',
      'admin.target': '對象',
      'admin.resolve': '結案',
      'admin.dismiss': '駁回',
      'admin.resolveNote': '處理說明（可留空）',
      'admin.page': '第 {n} 頁',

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
      'home.offlineNotice': '離線時無法產生初譯，請連線後再試。',
      'home.generateBtn': '產生初譯',
      'home.communityHeading': '社群交流',
      'home.communityIntro': '與弟兄姊妹一同翻譯、創作、分享進度，並管理你的草稿與定稿。',
      'home.communityBadgeMine': '社群',
      'home.communityBadgePublic': '協作',
      'home.communityCta': '進入',
      'home.communityLoginHint': '登入後可同步到雲端，並公開分享、參與討論。',
      'home.toolsHeading': '工具與查詢',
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

      'dup.title': '這首詩歌已有翻譯',
      'dup.checking': '正在檢查是否已有人翻譯這首…',
      'dup.introOthers': '以下的人已經在翻譯這首詩歌：',
      'dup.introSelf': '你自己已經有這首的翻譯：',
      'dup.introBoth': '這首詩歌已有人在翻譯，你自己也已有一份。',
      'dup.personBusy': '{name}已經在翻譯這首了（{status}，{time}）',
      'dup.personSelf': '你已經在翻譯這首了（{status}，{time}）',
      'dup.statusDraft': '翻譯中',
      'dup.statusFinal': '定稿',
      'dup.visibilityPublic': '公開',
      'dup.visibilityPrivate': '未公開',
      'dup.viewPublic': '查看對方版本',
      'dup.viewMine': '開啟我的詩歌',
      'dup.continue': '仍要自己翻譯',
      'dup.cancel': '取消',
      'dup.localSource': '本機',
      'dup.cloudSource': '雲端',
      'dup.untitled': '未命名詩歌',

      'home.errNoSource': '請先貼上詩歌原文。',
      'home.errCountsMismatch': '音符數有 {counts} 個，但原文有 {lines} 行；請調整後再試。',
      'home.errRetransLineMismatch': '原文行數（{current} 行）和上一輪（{prev} 行）不同，請按「重新開始」或恢復原文後再重翻。',
      'home.errNoDir': '無法判斷翻譯方向，請改選「英譯中」或「中譯英」。',
      'home.statusSearchingCorpus': '正在檢索語料庫…',
      'home.actionRetranslating': '正在重新翻譯',
      'home.actionGenerating': '正在參考語料庫產生初譯',
      'home.statusWorking': '{action}，約需 10–60 秒…（{sec} 秒）',
      'home.errServiceUnavailable': '生成服務暫時無法使用',
      'home.errIncompleteResponse': '生成服務回傳格式不完整，請稍後再試。',
      'home.statusDone': '完成（第 {round} 輪），共 {lines} 行（{sec} 秒）。',
      'home.statusTimeout': '生成逾時（150 秒），請稍後再試。',
      'home.statusError': '{msg}。請稍後再試。',

      'trans.sectionTitle': '初譯結果',
      'trans.roundBadge': '第 {n} 輪',
      'trans.model': '模型：{model}',
      'trans.linesCount': '{n} 行',
      'trans.targetActual': '目標 {target}，實際 {got}',
      'trans.matchedCount': '符合 {ok}／{total}',
      'trans.elapsedSec': '{sec} 秒',
      'trans.repairRounds': '自動修整 {n} 輪',
      'trans.rejectedHitsNote': '仍有 {n} 行含先前排除的字句，可再圈選重譯',
      'trans.similarHitsNote': '仍有 {n} 行與先前排除的字句相近（只換了詞序或近形詞），可再圈選重譯',
      'trans.rejectedSimilarTag': '（只換了詞序或近形詞）',
      'trans.rejectedReportItem': '{line}：{hits}{note}',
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
      'trans.retranslateWithMarksBtn': '重新翻譯（排除 {n} 處）',
      'trans.roundsAria': '翻譯輪次',
      'trans.markHint': '圈選模式：在上方譯文反白選取不要的字句，再按「圈選」或下方「圈選目前選取的文字」（支援跨行選取；圈選的字句在該行出現處都會一起排除）。',
      'trans.markSummaryCount': '已圈選 {n} 處',
      'trans.markSummaryEmpty': '尚未圈選任何字句；在上方譯文反白選取要排除的詞即可加入。',
      'trans.markClearAll': '清除全部圈選',
      'trans.markLineLabel': '第 {n} 行',
      'trans.markRemoveChipAria': '移除圈選：{line}「{text}」',
      'trans.markSelectionBtn': '圈選目前選取的文字',
      'trans.markSelectionHint': '請先在上方譯文反白選取文字',
      'trans.markLimitReached': '每輪最多只能圈選 {max} 處，請先移除部分再加入。',
      'trans.markTooLong': '單筆圈選最多 {max} 個字元，請縮短選取範圍。',
      'trans.retransHint': '圈選處的原譯法會被排除（圈選的字句在該行出現處都會一起排除），其餘會依整節重新斟酌（未圈選的字句也可能隨之調整）。未圈選任何字句時，會整首重新翻譯並避開上一版。',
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
      'guide.heroTitle': '主恢復詩歌翻譯與創作平台使用指南',
      'guide.heroIntro': '依工作分類說明：開始使用、詩歌初譯、詩歌初創（含名字作詩歌）、我的詩歌與帳號、交流、查詢與工具。想快速認識，可以先看導覽教學。',
      'guide.tourBtn': '開始導覽教學',
      'guide.tocAria': '教學目錄',
      'guide.tocTitle': '目錄',

      'about.pageTitle': '關於',
      'about.kicker': '關於本站',
      'about.heroTitle': '為詩歌翻譯與創作留下一個工作臺',
      'about.heroIntro': '本站整理主恢復詩歌的中英對照、翻譯註解、搜尋與韻腳資料，並提供詩歌初譯與詩歌初創工具，供翻譯、創作研究與服事參考。',
      'about.bodyHtml': `
        <h2>詩歌初譯工具</h2>
        <p>初譯工具透過本站的 Cloudflare Worker，呼叫 NVIDIA Build 託管的語言模型，參考站內語料與韻腳資料產生初稿。模型輸出會有變動，結果僅為<strong>初步草稿</strong>，必須經人工逐行校閱、修改與確認，不可直接當作定稿使用。</p>

        <h2>資料與來源</h2>
        <ul>
          <li>詩歌歌詞與英譯：<a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a>（Living Stream Ministry）。</li>
          <li>聖經經文：<a href="https://www.lsm.org/" target="_blank" rel="noopener">聖經恢復本</a>（Living Stream Ministry）。</li>
          <li>一般韻腳資料：<a href="https://github.com/openvanilla/McBopomofo" target="_blank" rel="noopener">McBopomofo（小麥注音輸入法）詞庫</a>，MIT 授權。</li>
          <li>更完整的線上韻腳查詢：<a href="https://infoqme.com/yung/" target="_blank" rel="noopener">韻腳大師</a>。</li>
          <li>字型：中文內文使用系統明體／宋體，標題為 GenWanMin 與 Cormorant Garamond；完整授權與古文字印章、底紋致謝見 <a href="CREDITS.md" target="_blank" rel="noopener">CREDITS.md</a>。</li>
        </ul>

        <h2>隱私</h2>
        <p>本站使用 Google 或 LINE 登入以保存你的翻譯與討論。關於資料儲存、帳號綁定、匯出與刪除，請見 <a href="privacy.html">隱私說明</a>。</p>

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
      'tour.done': '完成',

      'common.close': '關閉',
      'common.cancel': '取消',
      'common.save': '儲存',
      'common.saving': '儲存中…',
      'common.saved': '已儲存',
      'common.delete': '刪除',
      'common.edit': '編輯',
      'common.confirm': '確認',
      'common.send': '送出',
      'common.retry': '重試',
      'common.search': '搜尋',
      'common.clear': '清除',
      'common.back': '返回',
      'common.optional': '選填',
      'common.shared': '已分享',
      'common.error': '操作失敗：{msg}',
      'common.networkError': '網路連線失敗，請稍後再試。',
      'common.anonymous': '匿名',

      'home.quickMineTitle': '我的詩歌',
      'home.quickMineDesc': '翻譯與創作的作品都在這裏：本機或雲端的草稿、版本紀錄、定稿與投稿。',
      'home.quickPublicTitle': '正在翻譯的詩歌',
      'home.quickPublicDesc': '瀏覽大家公開分享的翻譯草稿與定稿，並參與討論。',
      'home.startOverBtn': '重新開始',
      'home.startOverTitle': '重新開始',
      'home.startOverDesc': '要先把目前的翻譯存到「我的詩歌」再清空，還是直接捨棄？',
      'home.startOverSave': '儲存到我的詩歌',
      'home.startOverDiscard': '捨棄',
      'home.startOverCleared': '已清空工作區',
      'home.jobQueued': '翻譯工作已送出，伺服器處理中…（{sec} 秒）',
      'home.jobStillRunning': '翻譯仍在伺服器進行中…',
      'home.jobResumedDone': '伺服器端翻譯已完成，已存至「{title}」',
      'home.jobResumedError': '伺服器端翻譯失敗：{msg}',
      'home.jobTimeout': '伺服器翻譯逾時（5 分鐘），請稍後再試。',

      'trans.editBtn': '編輯',
      'trans.editDoneBtn': '完成編輯',
      'trans.saveEditsBtn': '儲存編輯',
      'trans.savedVersion': '已儲存為第 {n} 版',
      'trans.savedLocalCloudWarn': '已存為本機第 {n} 版（雲端同步暫時失敗，稍後可再儲存）',
      'trans.unsavedWarn': '你有尚未儲存的人工編修。確定要捨棄並繼續嗎？',
      'trans.editHint': '編輯模式：點選任一譯文行直接修改（純文字，按 Enter 完成該行）；人工修改處以綠底虛線標示，按「儲存編輯」建立新版本。',
      'trans.keptEdits': '保留人工編修 {kept}/{total} 處',
      'trans.legendBasis': '語料／經文依據',
      'trans.legendSelf': '譯者自擬',
      'trans.legendReject': '圈選排除',
      'trans.legendEdit': '人工編修',
      'trans.publicToggle': '公開到「正在翻譯的詩歌」',
      'trans.publicLoginHint': '登入後才能公開',
      'trans.conflictPrompt': '雲端已有更新的版本（第 {v} 版）。按「確定」將以目前內容覆蓋雲端；按「取消」可選擇重新載入雲端版本。',
      'trans.conflictReloadPrompt': '要重新載入雲端的第 {v} 版嗎？（目前未儲存的修改將會被取代）',
      'trans.conflictReloaded': '已重新載入雲端版本',
      'trans.quotaPruned': '瀏覽器空間接近上限，已自動精簡較舊版本並儲存。',
      'trans.quotaNear': '提醒：本機儲存空間已接近上限，建議登入並匯入雲端或清理舊草稿。',
      'trans.localFull': '本機最多儲存 50 首詩歌，請先刪除舊草稿或登入後匯入雲端。',

      'auth.signIn': '登入',
      'auth.signOut': '登出',
      'auth.signInGoogle': '以 Google 登入',
      'auth.signInLine': '以 LINE 登入',
      'auth.comingSoon': '登入功能即將開放（管理者尚未完成 Google／LINE 設定）',
      'auth.exchanging': '正在完成登入…',
      'auth.exchangeFailed': '登入驗證失敗，請再試一次。',
      'auth.signedOut': '已登出',
      'auth.signedInAs': '已登入為 {name}',
      'auth.loginRequired': '請先登入以使用此功能。',
      'auth.menuAria': '帳號選單',
      'auth.privacyLink': '隱私說明',
      'auth.loginErrorTitle': '登入或綁定未完成',
      'auth.loginErrorLink': '帳號綁定沒有完成。可能是操作逾時，或綁定連結已失效。請回到個人資料再試一次。',
      'auth.loginErrorRate': '嘗試次數過於頻繁，請稍候再登入或綁定。',
      'auth.loginErrorState': '登入驗證已失效或已過期，請重新登入。',
      'auth.loginErrorToken': '授權代碼交換失敗，請再試一次。',
      'auth.loginErrorVerify': '無法向登入服務核對身分，請稍候再試。',
      'auth.loginErrorUser': '無法讀取你的帳號資料，請再試一次。',
      'auth.loginErrorDenied': '你取消了授權，或登入服務拒絕了這次請求。若要繼續，請再登入一次。',
      'auth.loginErrorProvider': '登入服務暫時無法使用，請稍候再試。',
      'auth.loginErrorConfig': '網站登入設定不完整，請稍後再試，或與站務聯絡。',
      'auth.loginErrorGeneric': '登入沒有完成，請再試一次。',
      'auth.loginErrorBack': '回到我的詩歌',


      'banner.localOnly': '你的詩歌目前只存在這個瀏覽器裏；清除瀏覽器資料就會遺失。登入後可匯入雲端，在其他裝置繼續。',
      'banner.dismiss': '7 天內不再顯示',

      'import.title': '匯入到雲端',
      'import.btn': '匯入本機紀錄到雲端',
      'import.intro': '偵測到本機瀏覽器裏有 {n} 首詩歌翻譯。勾選要匯入雲端的項目（將保留完整版本歷史）：',
      'import.dedupeNote': '去重規則：內容與雲端完全相同者會自動略過；若是同一首詩歌但內容不同，請選擇處理方式：',
      'import.modeSkip': '略過衝突項目（保留雲端現有版本）',
      'import.modeOverwrite': '附加保留兩份歷史（以本機版本接續更新雲端）',
      'import.keepLocal': '匯入後保留本機副本',
      'import.clearLocal': '匯入後清除本機副本',
      'import.startBtn': '開始匯入',
      'import.importing': '正在匯入…',
      'import.selectOne': '請至少勾選一首詩歌。',
      'import.confirmOverwrite': '你選擇了在衝突時附加覆蓋雲端版本。確定要繼續匯入嗎？',
      'import.doneTitle': '匯入結果',
      'import.outcomeCreated': '已建立雲端專案',
      'import.outcomeDuplicate': '內容相同，已略過',
      'import.outcomeConflict': '已有不同版本，已略過',
      'import.outcomeUpdated': '已附加更新版本歷史',
      'import.versionsCount': '{n} 個版本',

      'mine.pageTitle': '我的詩歌',
      'mine.kicker': '我的詩歌',
      'mine.heroTitle': '管理你的詩歌草稿與定稿',
      'mine.heroIntroCloud': '已登入雲端帳號，所有詩歌（翻譯與創作）與版本紀錄會同步保存於伺服器。',
      'mine.heroIntroLocal': '目前未登入，詩歌保存在本機瀏覽器裏。登入後可同步至雲端並跨裝置繼續。',
      'mine.empty': '還沒有任何詩歌。',
      'mine.startTranslating': '開始我的第一首詩歌',
      'mine.untitled': '未命名詩歌',
      'mine.kindTranslate': '翻譯',
      'mine.kindCompose': '創作',
      'mine.composeLangZh': '中文創作',
      'mine.composeLangEn': '英文創作',
      'mine.roundsBadge': '第 {n} 輪',
      'mine.cloudBadge': '雲端',
      'mine.localBadge': '本機',
      'mine.deleteComposeConfirm': '確定刪除創作稿「{title}」？',
      'mine.versionBadge': '第 {n} 版',
      'mine.statusDraft': '草稿',
      'mine.statusFinal': '定稿',
      'mine.updatedAt': '更新：{time}',
      'mine.openBtn': '開啟繼續',
      'mine.versionsBtn': '版本紀錄',
      'mine.finalizeBtn': '定稿',
      'mine.unfinalizeBtn': '取消定稿',
      'mine.shareBtn': '分享',
      'mine.copyBtn': '複製',
      'mine.shotBtn': '截圖',
      'mine.deleteBtn': '刪除',
      'mine.metaBtn': '詩歌資訊',
      'mine.renamePlaceholder': '輸入詩歌標題…',
      'mine.renameSaved': '已更新標題',
      'mine.hymnNoLabel': '詩歌編號',
      'mine.hymnNoPlaceholder': '例如 E1234 或 補充本 567',
      'mine.titleZhLabel': '中文標題',
      'mine.titleEnLabel': '英文標題',
      'mine.metaSaved': '已更新詩歌資訊',
      'mine.confirmDelete': '確定要刪除「{title}」嗎？此動作無法復原。',
      'mine.deleted': '已刪除「{title}」',
      'mine.finalized': '已標記為定稿',
      'mine.unfinalized': '已改回草稿',
      'mine.publicOn': '已公開到「正在翻譯的詩歌」',
      'mine.publicPendingToast': '已送出公開申請，審核通過後才會顯示在公開區。',
      'mine.publicOff': '已改為私人',
      'mine.reviewPending': '審核中，通過後公開',
      'mine.reviewApproved': '已通過公開',
      'mine.reviewRejected': '未通過',
      'mine.versionsTitle': '版本紀錄 — {title}',
      'mine.versionsEmpty': '目前沒有版本紀錄。',
      'mine.viewVersionBtn': '檢視',
      'mine.restoreVersionBtn': '還原此版',
      'mine.restoredVersion': '已還原第 {v} 版並建立為最新版本',
      'mine.confirmRestore': '確定要還原第 {v} 版嗎？這會建立一個新的最新版本。',
      'mine.versionPreviewTitle': '第 {v} 版預覽（唯讀）',
      'mine.profileHeading': '個人資料與帳號',
      'mine.nicknameLabel': '暱稱（公開顯示於「正在翻譯的詩歌」、討論區與站內信）',
      'mine.nicknamePlaceholder': '1–30 字',
      'mine.nicknameSave': '儲存暱稱',
      'mine.nicknameSaved': '已更新暱稱',
      'mine.nicknameInvalid': '暱稱長度需為 1 到 30 個字。',
      'mine.exportBtn': '匯出我的資料',
      'mine.exported': '已下載資料匯出檔',
      'mine.deleteAccountBtn': '刪除帳號',
      'mine.deleteAccountTitle': '刪除帳號',
      'mine.deleteAccountWarn': '刪除帳號將永久移除你的雲端詩歌、討論區與帳號資料，且無法復原。請輸入你目前的暱稱「{name}」以確認：',
      'mine.deleteAccountMismatch': '輸入的暱稱不符。',
      'mine.deleteAccountDone': '帳號已刪除',
      'mine.providerGoogle': 'Google',
      'mine.providerLine': 'LINE',
      'mine.listJoin': '、',
      'mine.linkedProviders': '已綁定登入方式：{list}',
      'mine.linkedNone': '尚未綁定登入方式',
      'mine.linkGoogle': '綁定 Google 帳號',
      'mine.linkLine': '綁定 LINE 帳號',
      'mine.linkReassurance': '若另一個帳號已經有資料，系統會先讓你預覽摘要，再以聯集方式合併，既有詩歌、討論與站內信都不會消失。',
      'mine.linkDone': '已綁定登入方式',
      'mine.linkNeedLogin': '請先登入後再完成帳號綁定。',
      'mine.linkMissingTicket': '找不到這次綁定請求，或連結已過期。請回到個人資料重新綁定。',
      'mine.linkConfirmTitle': '確認合併並綁定',
      'mine.linkConfirmIntro': '這個 {provider} 帳號（{name}）已有資料。確認後會與你目前的帳號合併為同一個帳號，兩邊的資料都會保留。',
      'mine.linkConfirmAnonymous': '這個已有資料的帳號',
      'mine.linkConfirmBtn': '確認合併並綁定',
      'mine.linkCancelBtn': '取消',
      'mine.linkCancelled': '已取消綁定',
      'mine.linkBannedWarn': '其中一方帳號已被停權；合併後這個帳號仍會維持停權。',
      'mine.linkCountProjects': '詩歌專案：{n}',
      'mine.linkCountVersions': '版本紀錄：{n}',
      'mine.linkCountForum': '討論區文章：{n}',
      'mine.linkCountMessages': '站內信：{n}',
      'mine.linkCountThreads': '對話串：{n}',
      'mine.linkCountBlocks': '封鎖名單：{n}',
      'mine.linkCountReports': '檢舉：{n}',
      'mine.linkSelfDmNote': '兩帳號之間的 {n} 則站內信會封存於資料匯出，不再顯示於收件匣。',

      'submit.btn': '投稿台灣福音書房',
      'submit.subjectPrefix': '詩歌翻譯投稿：',
      'submit.emailBlankHint': '投稿信箱尚未設定，請自行填入收件人。',
      'submit.shortBody': '（全文已複製，請貼上）',
      'submit.copiedToast': '投稿內容較長，全文已複製到剪貼簿，請在郵件視窗貼上。',
      'submit.copiedAndBlankToast': '全文已複製到剪貼簿，請在郵件視窗貼上；投稿信箱尚未設定，請自行填入收件人。',
      'submit.metaHymnNo': '詩歌編號',
      'submit.metaTitleZh': '中文標題',
      'submit.metaTitleEn': '英文標題',
      'submit.metaDirection': '翻譯方向',
      'submit.metaTranslator': '譯者暱稱',
      'submit.metaKind': '種類',
      'submit.kindCompose': '詩歌創作',
      'submit.metaTitle': '標題',
      'submit.metaCategory': '創作類別',
      'submit.metaLang': '語言',
      'submit.metaAuthor': '作者暱稱',
      'submit.subjectPrefixCompose': '詩歌創作投稿：',

      'public.pageTitle': '正在翻譯的詩歌',
      'public.kicker': '公開交流',
      'public.heroTitle': '正在翻譯的詩歌',
      'public.heroIntro': '弟兄姊妹公開分享的翻譯草稿與定稿，可依標題、編號、方向與狀態篩選，也可前往討論或寫信給譯者。',
      'public.searchLabel': '搜尋編號或標題',
      'public.searchPlaceholder': '輸入關鍵字或編號…',
      'public.dirLabel': '方向',
      'public.kindLabel': '種類',
      'public.colAuthor': '作者',
      'public.messageAuthorBtn': '寫信給作者',
      'public.translatorLabel': '譯者',
      'public.statusLabel': '狀態',
      'public.sortLabel': '排序',
      'public.sortUpdated': '最後更新',
      'public.sortTitle': '標題',
      'public.sortHymnNo': '詩歌編號',
      'public.sortVersion': '版本數',
      'public.colHymnNo': '詩歌編號',
      'public.colTitle': '標題（中／英）',
      'public.colDir': '種類／方向',
      'public.colTranslator': '譯者／作者',
      'public.colStatus': '狀態',
      'public.colVersion': '版本',
      'public.colUpdated': '最後更新',
      'public.colStanzas': '節數',
      'public.colDiscussions': '討論',
      'public.empty': '目前沒有符合條件的公開詩歌。',
      'public.backList': '回到正在翻譯的詩歌',
      'public.discussBtn': '討論',
      'public.messageBtn': '寫信給譯者',
      'public.reportBtn': '檢舉',
      'public.notFound': '找不到這首公開詩歌，可能已改為私人或刪除。',

      'inbox.pageTitle': '站內信',
      'inbox.kicker': '站內信',
      'inbox.heroTitle': '站內信',
      'inbox.heroIntro': '與其他譯者私下聯絡，交流用詞、韻腳與試唱心得。',
      'inbox.empty': '目前沒有任何對話。你可以在「正在翻譯的詩歌」或「討論區」點選信封圖示寫信給譯者。',
      'inbox.backList': '回到收件匣',
      'inbox.composeTitle': '寫信給 {name}',
      'inbox.relatedHymn': '相關詩歌：{title}',
      'inbox.bodyLabel': '訊息內容（純文字，最多 4000 字）',
      'inbox.bodyPlaceholder': '輸入你想說的話…',
      'inbox.sendBtn': '送出訊息',
      'inbox.sent': '已送出訊息',
      'inbox.emptyBody': '請輸入訊息內容。',
      'inbox.blockBtn': '封鎖此使用者',
      'inbox.unblockBtn': '解除封鎖',
      'inbox.confirmBlock': '確定要封鎖「{name}」嗎？封鎖後將無法互相傳送訊息。',
      'inbox.blocked': '已封鎖「{name}」',
      'inbox.unblocked': '已解除封鎖',
      'inbox.blockedListHeading': '已封鎖名單',
      'inbox.reportBtn': '檢舉',
      'inbox.unreadTag': '未讀',
      'inbox.replyPlaceholder': '回覆訊息…',

      'forum.pageTitle': '討論區',
      'forum.kicker': '公開討論區',
      'forum.heroTitle': '詩歌翻譯討論區',
      'forum.heroIntro': '公開分享翻譯心得、提問字詞與韻腳，並可連結至「正在翻譯的詩歌」討論。',
      'forum.newPostBtn': '發表新文章',
      'forum.searchPlaceholder': '搜尋討論標題或內文…',
      'forum.kindAll': '全部類型',
      'forum.kindPost': '討論',
      'forum.kindQuestion': '提問',
      'forum.filteredByProject': '篩選詩歌：{title}',
      'forum.clearFilter': '清除篩選',
      'forum.empty': '目前沒有符合條件的文章。',
      'forum.repliesCount': '{n} 則回覆',
      'forum.repliesCountOne': '1 則回覆',
      'forum.backList': '回到討論區',
      'forum.titleLabel': '標題',
      'forum.titlePlaceholder': '輸入文章標題…',
      'forum.kindLabel': '類型',
      'forum.linkHymnLabel': '連結公開詩歌（選填）',
      'forum.linkHymnNone': '不連結詩歌',
      'forum.linkHymnCustom': '或輸入公開詩歌 ID',
      'forum.bodyLabel': '內容（支援基本 Markdown：**粗體**、*斜體*、`程式碼`、> 引言、- 清單、[連結](https://...)）',
      'forum.bodyPlaceholder': '輸入文章內容…',
      'forum.previewBtn': '預覽',
      'forum.writeBtn': '編輯',
      'forum.publishBtn': '發佈文章',
      'forum.published': '文章已發佈',
      'forum.replyBtn': '回覆',
      'forum.replyingTo': '回覆 {name}：',
      'forum.replyPlaceholder': '寫下你的回覆…',
      'forum.replySent': '已送出回覆',
      'forum.editedTag': '（已編輯）',
      'forum.deletedText': '（已刪除）',
      'forum.confirmDelete': '確定要刪除此內容嗎？',
      'forum.deleted': '已刪除',
      'forum.updated': '已更新',
      'forum.loginToPost': '登入後即可發文與回覆。',
      'forum.notFound': '找不到這篇文章。',

      'report.title': '檢舉內容',
      'report.reasonLabel': '檢舉原因',
      'report.reasonPlaceholder': '請簡述檢舉原因…',
      'report.submitBtn': '送出檢舉',
      'report.sent': '已送出檢舉，感謝回報。',
      'report.emptyReason': '請填寫檢舉原因。'
    },

    en: {
      'site.title': 'Hymn Translation & Composition Studio',
      'site.shortTitle': 'Hymn Studio',
      'site.description': 'Draft singable hymn translations and compose new hymns from Scripture and truth, grounded in the Recovery hymn corpus, with bilingual search, rhyme lookup, and the Recovery Version Bible.',
      'site.ogLocale': 'en_US',
      'site.ogImageAlt': 'Hymn Translation & Composition Studio: hymn drafting, composing, bilingual search, rhyme lookup, and Recovery Version Bible',
      'site.sealAlt': 'Hymn seal',

      'nav.aria': 'Main navigation',
      'nav.menu': 'Menu',
      'nav.translate': 'Translate',
      'nav.compose': 'Compose',
      'nav.mine': 'My hymns',
      'nav.community': 'Community',
      'nav.public': 'Hymns in progress',
      'nav.forum': 'Forum',
      'nav.inbox': 'Messages',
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

      'footer.lineHtml': 'Hymn texts: <a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a> (Living Stream Ministry) · Scripture: <a href="https://www.lsm.org/" target="_blank" rel="noopener">Recovery Version</a> · For translation and composition study (<a href="#/about">About &amp; sources</a>) · <a href="privacy.html">Privacy</a>',
      'footer.versionLoading': 'Loading version…',
      'footer.versionTitle': "What's new (CHANGELOG.md)",
      'footer.admin': 'Admin',

      'footer.loginRequired': '(sign-in required)',

      'announce.aria': 'Site announcements',
      'announce.dismiss': 'Hide',
      'announce.until': 'Until {time}',

      'admin.pageTitle': 'Admin',
      'admin.kicker': 'Site administration',
      'admin.title': 'Admin',
      'admin.tabsAria': 'Admin sections',
      'admin.needSignIn': 'Please sign in with Google first.',
      'admin.forbidden': 'Administrator access required',
      'admin.forbiddenHint': 'Administrator access required (please sign out and sign back in with the administrator Google account)',
      'admin.signedInAs': 'Signed in as {email}',
      'admin.ready': 'Ready',
      'admin.errorGeneric': 'Something went wrong. Please try again later.',
      'admin.tabOverview': 'Overview & corpus',
      'admin.tabAnnouncements': 'Announcements',
      'admin.tabSubmissions': 'Submission review',
      'admin.tabUsers': 'Members',
      'admin.tabProjects': 'Projects',
      'admin.tabForum': 'Forum',
      'admin.tabMessages': 'Messages',
      'admin.tabReports': 'Reports',
      'admin.tabAudit': 'Audit log',
      'admin.tabAi': 'AI models',
      'admin.aiIntro': 'Signed-in users automatically use a paid model and can choose Google Gemini, OpenAI, or Anthropic Claude on the Translate and Compose pages. Guests, failed paid calls, and requests after a person’s daily paid limit use the free NVIDIA model. Keys are encrypted on the server; only the last 4 characters are shown.',
      'admin.aiNoSecret': 'SESSION_SECRET is not set on the server, so keys cannot be stored.',
      'admin.aiKeys': 'API keys',
      'admin.aiKeySet': 'Set (••••{last4}, {time})',
      'admin.aiKeyNotSet': 'Not set',
      'admin.aiKeyPlaceholder': 'Paste a new API key (it will not be shown again)',
      'admin.aiSaveKey': 'Save key',
      'admin.aiConfirmDeleteKey': 'Delete this key? Models using it will fall back to the free model.',
      'admin.aiRoutes': 'Model for each provider',
      'admin.aiDefault': 'Default provider',
      'admin.aiEnabled': 'Enable paid models',
      'admin.aiTranslate': 'Translate',
      'admin.aiCompose': 'Compose',
      'admin.aiProvider': 'Provider',
      'admin.aiModel': 'Model',
      'admin.aiModelPlaceholder': 'Click "List models" to pick one, or type a model name',
      'admin.aiListModels': 'List models',
      'admin.aiModelsLoaded': '{n} models found — pick one in the Model field',
      'admin.aiTest': 'Test',
      'admin.aiTesting': 'Testing…',
      'admin.aiTestOk': 'Works ({sec}s): {sample}',
      'admin.aiTestFail': 'Failed: {msg}',
      'admin.aiAutoDetect': 'Auto-find model',
      'admin.aiAutoDetecting': 'Looking for a working model…',
      'admin.aiAutoDetectOk': 'Found a working model: {model} ({ms} ms). It is filled into the Model field below — click "Save settings" at the bottom to apply it.',
      'admin.aiAutoDetectFail': 'Failed: {msg}',
      'admin.aiAutoTried': ' (tried: {list})',
      'admin.aiAutoNeedKey': 'Paste and save an API key for this provider first',
      'admin.aiCap': 'Paid generations per person per day (all providers combined, default 10)',
      'admin.aiUsedToday': '{n} used today',
      'admin.aiFree': 'Free model: NVIDIA {model} (guests and fallback)',
      'admin.aiSave': 'Save settings',
      'admin.aiSaved': 'Saved',
      'admin.aiOptions': 'Models signed-in users can choose',
      'admin.aiOptionsHint': 'On the Translate and Compose pages, signed-in users choose from these models (plus the defaults above and the free model). Providers without a key are hidden.',
      'admin.aiAddOption': '+ Add a model',
      'admin.aiOptionLabel': 'Display name',
      'admin.aiOptionLabelPh': 'e.g. Claude (best quality)',
      'admin.aiUserCap': 'Paid runs per person per day (0 = no limit)',
      'llm.provider': 'Paid model',
      'llm.paidExhausted': 'Today\'s {cap} paid model generations have been used up. Automatically switched to the free model (resets daily at 00:00 Taipei time).',
      'admin.statUsers': 'Members',
      'admin.statBanned': 'Banned',
      'admin.statProjects': 'Projects',
      'admin.statPublic': 'Public hymns',
      'admin.statForum': 'Forum posts',
      'admin.statReports': 'Open reports',
      'admin.statPending': 'Pending submissions',
      'admin.statAnnouncements': 'Active announcements',
      'admin.corpusHeading': 'Corpus counts',
      'admin.corpusIsaiah': 'Isaiah examples',
      'admin.corpusLexicon': 'Recovery Version lexicon',
      'admin.corpusOfficial': 'Official line pairs',
      'admin.jobsHeading': 'Translation jobs in the last 24 hours',
      'admin.jobs24h': '{total} total, {done} done, {error} failed, {running} running',
      'admin.usageHeading': 'Recent usage',
      'admin.createAnnouncement': 'New announcement',
      'admin.existingAnnouncements': 'Existing announcements',
      'admin.fieldTitle': 'Title',
      'admin.fieldBody': 'Body',
      'admin.fieldLevel': 'Level',
      'admin.fieldActive': 'Show on the homepage',
      'admin.fieldExpires': 'Expires (Taipei time, optional)',
      'admin.level.info': 'Info',
      'admin.level.notice': 'Notice',
      'admin.level.warning': 'Warning',
      'admin.create': 'Create',
      'admin.save': 'Save',
      'admin.cancel': 'Cancel',
      'admin.edit': 'Edit',
      'admin.delete': 'Delete',
      'admin.confirmDelete': 'Delete this item?',
      'admin.activate': 'Show',
      'admin.deactivate': 'Hide',
      'admin.active': 'Active',
      'admin.inactive': 'Hidden',
      'admin.empty': 'Nothing here yet',
      'admin.filterStatus': 'Review status',
      'admin.review.pending': 'Pending',
      'admin.review.approved': 'Approved',
      'admin.review.rejected': 'Rejected',
      'admin.review.all': 'All',
      'admin.approve': 'Approve',
      'admin.reject': 'Reject',
      'admin.approveNote': 'Approval note (optional)',
      'admin.rejectNote': 'Rejection note (optional)',
      'admin.note': 'Note',
      'admin.untitled': '(Untitled)',
      'admin.search': 'Search',
      'admin.searchUsers': 'Search by nickname or name',
      'admin.searchProjects': 'Search by title or hymn number',
      'admin.colName': 'Name',
      'admin.colProvider': 'Sign-in',
      'admin.colRole': 'Role',
      'admin.colProjects': 'Projects',
      'admin.colStatus': 'Status',
      'admin.colTime': 'Time',
      'admin.colAdmin': 'Admin',
      'admin.colAction': 'Action',
      'admin.colTarget': 'Target',
      'admin.colDetail': 'Detail',
      'admin.banned': 'Banned',
      'admin.deleted': 'Deleted',
      'admin.ban': 'Ban',
      'admin.unban': 'Unban',
      'admin.banReason': 'Reason for the ban (optional)',
      'admin.view': 'View',
      'admin.hide': 'Hide',
      'admin.unhide': 'Unhide',
      'admin.hidden': 'Hidden',
      'admin.visible': 'Visible',
      'admin.back': 'Back to list',
      'admin.owner': 'Translator',
      'admin.visPublic': 'Public',
      'admin.visPrivate': 'Private',
      'admin.target': 'Target',
      'admin.resolve': 'Resolve',
      'admin.dismiss': 'Dismiss',
      'admin.resolveNote': 'Resolution note (optional)',
      'admin.page': 'Page {n}',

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
      'home.offlineNotice': 'You are offline. Drafting requires a connection; please reconnect and try again.',
      'home.generateBtn': 'Draft translation',
      'home.communityHeading': 'Community',
      'home.communityIntro': 'Translate, compose and share progress with fellow saints, and manage your own drafts and finalized hymns.',
      'home.communityBadgeMine': 'Community',
      'home.communityBadgePublic': 'Shared',
      'home.communityCta': 'Open',
      'home.communityLoginHint': 'Sign in to sync to the cloud, share your work, and join the discussion.',
      'home.toolsHeading': 'Tools and reference',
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

      'dup.title': 'This hymn is already being translated',
      'dup.checking': 'Checking whether this hymn already has a translation…',
      'dup.introOthers': 'Someone is already working on this hymn:',
      'dup.introSelf': 'You already have a translation of this hymn:',
      'dup.introBoth': 'This hymn already has a translation, including one of your own.',
      'dup.personBusy': '{name} is already translating this hymn ({status}, {time})',
      'dup.personSelf': 'You already have a translation of this hymn ({status}, {time})',
      'dup.statusDraft': 'In progress',
      'dup.statusFinal': 'Final',
      'dup.visibilityPublic': 'Public',
      'dup.visibilityPrivate': 'Private',
      'dup.viewPublic': 'View their version',
      'dup.viewMine': 'Open My hymns',
      'dup.continue': 'Translate it myself anyway',
      'dup.cancel': 'Cancel',
      'dup.localSource': 'On this device',
      'dup.cloudSource': 'Cloud',
      'dup.untitled': 'Untitled hymn',

      'home.errNoSource': 'Please paste the source hymn lyrics first.',
      'home.errCountsMismatch': 'You entered {counts} note counts, but the lyrics have {lines} lines. Please adjust them to match.',
      'home.errRetransLineMismatch': 'Source line count ({current}) differs from the previous round ({prev}). Click "Start over" or restore the original lines before retranslating.',
      'home.errNoDir': 'Could not detect the language. Choose EN → ZH or ZH → EN manually.',
      'home.statusSearchingCorpus': 'Searching hymn corpus…',
      'home.actionRetranslating': 'Revising translation',
      'home.actionGenerating': 'Drafting from corpus references',
      'home.statusWorking': '{action} (usually 10–60 s)… ({sec} s)',
      'home.errServiceUnavailable': 'Translation service is temporarily unavailable',
      'home.errIncompleteResponse': 'Incomplete response from translation service. Please try again.',
      'home.statusDone': 'Done (Round {round}) · {lines} lines ({sec} s).',
      'home.statusTimeout': 'Request timed out (150 s). Please try again later.',
      'home.statusError': '{msg}. Please try again later.',

      'trans.sectionTitle': 'Draft translation',
      'trans.roundBadge': 'Round {n}',
      'trans.model': 'Model: {model}',
      'trans.linesCount': '{n} lines',
      'trans.targetActual': 'Target {target}, actual {got}',
      'trans.matchedCount': '{ok}/{total} on meter',
      'trans.elapsedSec': '{sec} s',
      'trans.repairRounds': '{n} meter repairs',
      'trans.rejectedHitsNote': 'Line(s) still containing previously rejected wording: {n} — mark and revise again if needed.',
      'trans.similarHitsNote': 'Line(s) still close to previously rejected wording (reordered or near-duplicate): {n} — mark and revise again if needed.',
      'trans.rejectedSimilarTag': ' (reordered or near-duplicate wording)',
      'trans.rejectedReportItem': '{line}: {hits}{note}',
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
      'trans.strategyStanza': 'Stanza-level regeneration: {n} attempt{s}',
      'trans.strategyHymn': 'Whole-hymn regeneration: {n} attempt{s}',
      'trans.reasonRhyme': 'rhyme not preserved',
      'trans.regenNoBetter': 'Tried {n} stanza/hymn regeneration{s}; none scored better, so the current translation is kept',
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
      'trans.retranslateWithMarksBtn': 'Retranslate (exclude {n})',
      'trans.roundsAria': 'Draft rounds',
      'trans.markHint': 'Mark mode: highlight unwanted wording in the draft above, then click "Mark" or "Mark selected text" below (multi-line selection supported; every occurrence of a marked phrase on that line is excluded).',
      'trans.markSummaryCount': 'Marked: {n}',
      'trans.markSummaryEmpty': 'No wording marked yet. Highlight text in the draft above to add a mark.',
      'trans.markClearAll': 'Clear all marks',
      'trans.markLineLabel': 'Line {n}',
      'trans.markRemoveChipAria': 'Remove mark: {line} "{text}"',
      'trans.markSelectionBtn': 'Mark selected text',
      'trans.markSelectionHint': 'Select text in the draft above first',
      'trans.markLimitReached': 'You can mark up to {max} items per round. Remove some before adding more.',
      'trans.markTooLong': 'Each marked phrase can be at most {max} characters. Please select a shorter span.',
      'trans.retransHint': 'Marked phrases are excluded on the next round (every occurrence on that line is excluded) while the whole stanza is reconsidered (unmarked words may shift to keep flow and rhyme). With nothing marked, the entire hymn is redrafted away from the previous version.',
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
      'guide.heroTitle': 'How to use Hymn Translation & Composition Studio',
      'guide.heroIntro': 'Grouped by task: getting started, translating, composing (including names in the hymn), your work and account, community, look-up and tools. For a quick start, take the guided tour.',
      'guide.tourBtn': 'Take a guided tour',
      'guide.tocAria': 'Guide sections',
      'guide.tocTitle': 'Contents',

      'about.pageTitle': 'About',
      'about.kicker': 'About',
      'about.heroTitle': 'A workbench for hymn translation and composition',
      'about.heroIntro': 'Hymn Translation & Composition Studio brings together parallel Recovery hymns, translation annotations, search, rhyme tables, a corpus-grounded drafting tool, and a hymn composing tool for study and service.',
      'about.bodyHtml': `
        <h2>Drafting tool</h2>
        <p>The drafting tool connects through a Cloudflare Worker to a language model hosted on NVIDIA Build, grounding each draft in similar corpus lines and rhyme tables. Model output varies—every result is a <strong>working draft</strong> that should be carefully checked for meaning, truth, stress, and singability.</p>

        <h2>Data &amp; sources</h2>
        <ul>
          <li>Hymn lyrics and translations: <a href="https://www.hymnal.net/" target="_blank" rel="noopener">hymnal.net</a> (Living Stream Ministry).</li>
          <li>Scripture text: <a href="https://www.lsm.org/" target="_blank" rel="noopener">Recovery Version Bible</a> (Living Stream Ministry).</li>
          <li>General Mandarin rhymes: <a href="https://github.com/openvanilla/McBopomofo" target="_blank" rel="noopener">McBopomofo lexicon</a> (MIT License).</li>
          <li>External rhyme search: <a href="https://infoqme.com/yung/" target="_blank" rel="noopener">Yung Rhyme Master</a>.</li>
          <li>Fonts: body text uses the system Ming / Song serif stack; titles use GenWanMin and Cormorant Garamond. Full licences, seal artwork, and attributions are listed in <a href="CREDITS.md" target="_blank" rel="noopener">CREDITS.md</a>.</li>
        </ul>

        <h2>Privacy</h2>
        <p>This site uses Google or LINE sign-in to save your translations and discussions. See the <a href="privacy.html">privacy notice</a> for how we store data, link accounts, and let you export or delete them.</p>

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
      'tour.done': 'Done',

      'common.close': 'Close',
      'common.cancel': 'Cancel',
      'common.save': 'Save',
      'common.saving': 'Saving…',
      'common.saved': 'Saved',
      'common.delete': 'Delete',
      'common.edit': 'Edit',
      'common.confirm': 'Confirm',
      'common.send': 'Send',
      'common.retry': 'Retry',
      'common.search': 'Search',
      'common.clear': 'Clear',
      'common.back': 'Back',
      'common.optional': 'Optional',
      'common.shared': 'Shared',
      'common.error': 'Error: {msg}',
      'common.networkError': 'Network error. Please try again later.',
      'common.anonymous': 'Anonymous',

      'home.quickMineTitle': 'My hymns',
      'home.quickMineDesc': 'All your translations and compositions: local or cloud drafts, version history, finalized hymns, and submissions.',
      'home.quickPublicTitle': 'Hymns in progress',
      'home.quickPublicDesc': 'Browse shared drafts and finalized hymns from fellow translators.',
      'home.startOverBtn': 'Start over',
      'home.startOverTitle': 'Start over',
      'home.startOverDesc': 'Save your current work to My hymns before clearing, or discard it?',
      'home.startOverSave': 'Save to My hymns',
      'home.startOverDiscard': 'Discard',
      'home.startOverCleared': 'Workspace cleared',
      'home.jobQueued': 'Job submitted — running on server… ({sec} s)',
      'home.jobStillRunning': 'Your translation is still running on the server…',
      'home.jobResumedDone': 'Server translation finished and saved to "{title}"',
      'home.jobResumedError': 'Server translation failed: {msg}',
      'home.jobTimeout': 'Server translation timed out (5 min). Please try again later.',

      'trans.editBtn': 'Edit',
      'trans.editDoneBtn': 'Done editing',
      'trans.saveEditsBtn': 'Save edits',
      'trans.savedVersion': 'Saved as version {n}',
      'trans.savedLocalCloudWarn': 'Saved locally as version {n} (cloud sync failed; try saving again later)',
      'trans.unsavedWarn': 'You have unsaved manual edits. Continue without saving?',
      'trans.editHint': 'Edit mode: click any draft line to edit plain text (press Enter to finish a line). Manual edits appear in green with a dotted underline. Click "Save edits" to create a new version.',
      'trans.keptEdits': 'Kept {kept}/{total} manual edits',
      'trans.legendBasis': 'Corpus / Scripture basis',
      'trans.legendSelf': 'Translator-coined',
      'trans.legendReject': 'Marked to revise',
      'trans.legendEdit': 'Manual edit',
      'trans.publicToggle': 'Show in “Hymns in progress”',
      'trans.publicLoginHint': 'Sign in to share publicly',
      'trans.conflictPrompt': 'A newer cloud version exists (version {v}). Click OK to overwrite with your changes, or Cancel to reload the cloud version instead.',
      'trans.conflictReloadPrompt': 'Reload cloud version {v}? (Your unsaved changes will be replaced.)',
      'trans.conflictReloaded': 'Reloaded cloud version',
      'trans.quotaPruned': 'Browser storage was nearly full; older local versions were trimmed to save.',
      'trans.quotaNear': 'Notice: local browser storage is nearly full. Sign in to import to the cloud or delete old drafts.',
      'trans.localFull': 'Local storage limit reached (50 hymns). Delete older drafts or sign in to import to the cloud.',

      'auth.signIn': 'Sign in',
      'auth.signOut': 'Sign out',
      'auth.signInGoogle': 'Sign in with Google',
      'auth.signInLine': 'Sign in with LINE',
      'auth.comingSoon': 'Sign-in is coming soon (the administrator has not finished Google/LINE setup)',
      'auth.exchanging': 'Completing sign-in…',
      'auth.exchangeFailed': 'Sign-in failed. Please try again.',
      'auth.signedOut': 'Signed out',
      'auth.signedInAs': 'Signed in as {name}',
      'auth.loginRequired': 'Please sign in to use this feature.',
      'auth.menuAria': 'Account menu',
      'auth.privacyLink': 'Privacy',
      'auth.loginErrorTitle': 'Sign-in or linking was not completed',
      'auth.loginErrorLink': 'Account linking did not finish. The request may have expired, or the link is no longer valid. Please return to your profile and try again.',
      'auth.loginErrorRate': 'Too many attempts. Please wait a moment and try signing in or linking again.',
      'auth.loginErrorState': 'The sign-in check expired or was no longer valid. Please sign in again.',
      'auth.loginErrorToken': 'The authorization code could not be exchanged. Please try again.',
      'auth.loginErrorVerify': 'We could not verify your identity with the sign-in service. Please wait a moment and try again.',
      'auth.loginErrorUser': 'We could not read your account details. Please try again.',
      'auth.loginErrorDenied': 'You cancelled authorization, or the sign-in service declined this request. Sign in again if you want to continue.',
      'auth.loginErrorProvider': 'The sign-in service is temporarily unavailable. Please try again shortly.',
      'auth.loginErrorConfig': 'Sign-in is not fully configured on this site. Please try again later, or contact the maintainer.',
      'auth.loginErrorGeneric': 'Sign-in did not finish. Please try again.',
      'auth.loginErrorBack': 'Back to My hymns',

      'banner.localOnly': 'Your hymns are currently stored only in this browser and will be lost if you clear browser data. Sign in to import them to the cloud and continue on other devices.',
      'banner.dismiss': 'Dismiss for 7 days',

      'import.title': 'Import to cloud',
      'import.btn': 'Import local drafts to cloud',
      'import.intro': 'Found {n} local hymn translation(s) in this browser. Select which ones to import to the cloud (full version history is preserved):',
      'import.dedupeNote': 'Deduplication: identical projects are skipped automatically. If the same project has different content in the cloud, choose how to handle it:',
      'import.modeSkip': 'Skip conflicts (keep existing cloud version)',
      'import.modeOverwrite': 'Keep both histories by appending (overwrite latest)',
      'import.keepLocal': 'Keep local copies after import',
      'import.clearLocal': 'Clear local copies after import',
      'import.startBtn': 'Start import',
      'import.importing': 'Importing…',
      'import.selectOne': 'Select at least one hymn to import.',
      'import.confirmOverwrite': 'You chose to append/overwrite conflicting cloud projects. Proceed with import?',
      'import.doneTitle': 'Import results',
      'import.outcomeCreated': 'Created in cloud',
      'import.outcomeDuplicate': 'Identical, skipped',
      'import.outcomeConflict': 'Conflict, skipped',
      'import.outcomeUpdated': 'Updated with appended history',
      'import.versionsCount': '{n} version(s)',

      'mine.pageTitle': 'My hymns',
      'mine.kicker': 'My Hymns',
      'mine.heroTitle': 'Your hymn drafts & finalized hymns',
      'mine.heroIntroCloud': 'Signed in — your hymns (translations and compositions) and version history are synced to the cloud.',
      'mine.heroIntroLocal': 'Signed out — your hymns are saved locally in this browser. Sign in to sync across devices.',
      'mine.empty': 'You have no saved hymns yet.',
      'mine.startTranslating': 'Start my first hymn',
      'mine.untitled': 'Untitled hymn',
      'mine.kindTranslate': 'Translation',
      'mine.kindCompose': 'Composition',
      'mine.composeLangZh': 'Chinese',
      'mine.composeLangEn': 'English',
      'mine.roundsBadge': 'Round {n}',
      'mine.cloudBadge': 'Cloud',
      'mine.localBadge': 'This device',
      'mine.deleteComposeConfirm': 'Delete the composition "{title}"?',
      'mine.versionBadge': 'Version {n}',
      'mine.statusDraft': 'Draft',
      'mine.statusFinal': 'Final',
      'mine.updatedAt': 'Updated: {time}',
      'mine.openBtn': 'Open',
      'mine.versionsBtn': 'Versions',
      'mine.finalizeBtn': 'Finalize',
      'mine.unfinalizeBtn': 'Unfinalize',
      'mine.shareBtn': 'Share',
      'mine.copyBtn': 'Copy',
      'mine.shotBtn': 'Screenshot',
      'mine.deleteBtn': 'Delete',
      'mine.metaBtn': 'Metadata',
      'mine.renamePlaceholder': 'Enter hymn title…',
      'mine.renameSaved': 'Title updated',
      'mine.hymnNoLabel': 'Hymn number',
      'mine.hymnNoPlaceholder': 'e.g. E1234 or Supp. 567',
      'mine.titleZhLabel': 'Chinese title',
      'mine.titleEnLabel': 'English title',
      'mine.metaSaved': 'Metadata updated',
      'mine.confirmDelete': 'Delete "{title}"? This cannot be undone.',
      'mine.deleted': 'Deleted "{title}"',
      'mine.finalized': 'Marked as Final',
      'mine.unfinalized': 'Reverted to Draft',
      'mine.publicOn': 'Now visible in “Hymns in progress”',
      'mine.publicPendingToast': 'Submitted for review. It will appear in the public gallery once approved.',
      'mine.reviewPending': 'Under review; public after approval',
      'mine.reviewApproved': 'Approved and public',
      'mine.reviewRejected': 'Not approved',
      'mine.publicOff': 'Set to private',
      'mine.versionsTitle': 'Version history — {title}',
      'mine.versionsEmpty': 'No versions recorded.',
      'mine.viewVersionBtn': 'View',
      'mine.restoreVersionBtn': 'Restore',
      'mine.restoredVersion': 'Restored version {v} as the new latest version',
      'mine.confirmRestore': 'Restore version {v}? This will create a new latest version.',
      'mine.versionPreviewTitle': 'Version {v} preview (read-only)',
      'mine.profileHeading': 'Profile & account',
      'mine.nicknameLabel': 'Nickname (shown publicly on shared hymns, forum, and messages)',
      'mine.nicknamePlaceholder': '1–30 characters',
      'mine.nicknameSave': 'Save nickname',
      'mine.nicknameSaved': 'Nickname updated',
      'mine.nicknameInvalid': 'Nickname must be 1–30 characters.',
      'mine.exportBtn': 'Export my data',
      'mine.exported': 'Exported data downloaded',
      'mine.deleteAccountBtn': 'Delete account',
      'mine.deleteAccountTitle': 'Delete account',
      'mine.deleteAccountWarn': 'Deleting your account permanently removes your cloud projects and account data and cannot be undone. Type your current nickname "{name}" to confirm:',
      'mine.deleteAccountMismatch': 'Nickname does not match.',
      'mine.deleteAccountDone': 'Account deleted',
      'mine.providerGoogle': 'Google',
      'mine.providerLine': 'LINE',
      'mine.listJoin': ', ',
      'mine.linkedProviders': 'Linked sign-in methods: {list}',
      'mine.linkedNone': 'No sign-in methods linked yet',
      'mine.linkGoogle': 'Link Google account',
      'mine.linkLine': 'Link LINE account',
      'mine.linkReassurance': 'If the other account already has data, you will first see a preview, then everything is merged as a union. Your hymns, discussions, and messages will not be lost.',
      'mine.linkDone': 'Sign-in method linked',
      'mine.linkNeedLogin': 'Please sign in to finish linking your account.',
      'mine.linkMissingTicket': 'This linking request was not found or has expired. Please return to your profile and try again.',
      'mine.linkConfirmTitle': 'Confirm merge and link',
      'mine.linkConfirmIntro': 'This {provider} account ({name}) already has data. After you confirm, it will be merged with your current account, and data from both sides will be kept.',
      'mine.linkConfirmAnonymous': 'this existing account',
      'mine.linkConfirmBtn': 'Confirm merge and link',
      'mine.linkCancelBtn': 'Cancel',
      'mine.linkCancelled': 'Linking cancelled',
      'mine.linkBannedWarn': 'One of the accounts is currently banned. After the merge, this account will remain banned.',
      'mine.linkCountProjects': 'Hymn projects: {n}',
      'mine.linkCountVersions': 'Version records: {n}',
      'mine.linkCountForum': 'Forum posts: {n}',
      'mine.linkCountMessages': 'Messages: {n}',
      'mine.linkCountThreads': 'Conversations: {n}',
      'mine.linkCountBlocks': 'Blocks: {n}',
      'mine.linkCountReports': 'Reports: {n}',
      'mine.linkSelfDmNote': '{n} messages between the two accounts will be archived in your data export and will no longer appear in the inbox.',

      'submit.btn': 'Submit to Taiwan Gospel Book Room',
      'submit.subjectPrefix': '詩歌翻譯投稿：',
      'submit.emailBlankHint': 'Submission email is not configured yet — please fill in the recipient address.',
      'submit.shortBody': '(Full text copied to clipboard — please paste here)',
      'submit.copiedToast': 'Submission text is long — full text copied to clipboard. Please paste it into your email.',
      'submit.copiedAndBlankToast': 'Full text copied to clipboard — please paste into your email. Recipient email is blank; please fill it in.',
      'submit.metaHymnNo': 'Hymn number',
      'submit.metaTitleZh': 'Chinese title',
      'submit.metaTitleEn': 'English title',
      'submit.metaDirection': 'Direction',
      'submit.metaTranslator': 'Translator',
      'submit.metaKind': 'Type',
      'submit.kindCompose': 'Original hymn',
      'submit.metaTitle': 'Title',
      'submit.metaCategory': 'Category',
      'submit.metaLang': 'Language',
      'submit.metaAuthor': 'Author',
      'submit.subjectPrefixCompose': '詩歌創作投稿：',

      'public.pageTitle': 'Hymns in progress',
      'public.kicker': 'Shared Work',
      'public.heroTitle': 'Hymns in progress',
      'public.heroIntro': 'Browse hymn drafts and finalized translations shared by fellow translators. Filter by keyword, direction, or status, join discussions, or message the translator.',
      'public.searchLabel': 'Search number or title',
      'public.searchPlaceholder': 'Keyword or hymn number…',
      'public.dirLabel': 'Direction',
      'public.kindLabel': 'Type',
      'public.colAuthor': 'Author',
      'public.messageAuthorBtn': 'Message the author',
      'public.translatorLabel': 'Translator',
      'public.statusLabel': 'Status',
      'public.sortLabel': 'Sort by',
      'public.sortUpdated': 'Recently updated',
      'public.sortTitle': 'Title',
      'public.sortHymnNo': 'Hymn number',
      'public.sortVersion': 'Version',
      'public.colHymnNo': 'Hymn #',
      'public.colTitle': 'Title (ZH / EN)',
      'public.colDir': 'Type / Direction',
      'public.colTranslator': 'Translator / Author',
      'public.colStatus': 'Status',
      'public.colVersion': 'Version',
      'public.colUpdated': 'Updated',
      'public.colStanzas': 'Stanzas',
      'public.colDiscussions': 'Discussions',
      'public.empty': 'No public hymns match your filters.',
      'public.backList': 'Back to Hymns in progress',
      'public.discussBtn': 'Discuss',
      'public.messageBtn': 'Message translator',
      'public.reportBtn': 'Report',
      'public.notFound': 'Public hymn not found — it may have been made private or deleted.',

      'inbox.pageTitle': 'Messages',
      'inbox.kicker': 'Messages',
      'inbox.heroTitle': 'Direct messages',
      'inbox.heroIntro': 'Exchange private messages with fellow translators about wording, rhyme, and singability.',
      'inbox.empty': 'No conversations yet. Click the envelope icon next to a translator on “Hymns in progress” or the Forum to start one.',
      'inbox.backList': 'Back to inbox',
      'inbox.composeTitle': 'Message {name}',
      'inbox.relatedHymn': 'Related hymn: {title}',
      'inbox.bodyLabel': 'Message (plain text, max 4000 chars)',
      'inbox.bodyPlaceholder': 'Write your message…',
      'inbox.sendBtn': 'Send message',
      'inbox.sent': 'Message sent',
      'inbox.emptyBody': 'Please enter a message.',
      'inbox.blockBtn': 'Block user',
      'inbox.unblockBtn': 'Unblock',
      'inbox.confirmBlock': 'Block "{name}"? You will no longer exchange messages with them.',
      'inbox.blocked': 'Blocked "{name}"',
      'inbox.unblocked': 'Unblocked',
      'inbox.blockedListHeading': 'Blocked users',
      'inbox.reportBtn': 'Report',
      'inbox.unreadTag': 'Unread',
      'inbox.replyPlaceholder': 'Write a reply…',

      'forum.pageTitle': 'Forum',
      'forum.kicker': 'Public Forum',
      'forum.heroTitle': 'Translation forum',
      'forum.heroIntro': 'Share notes, ask wording or rhyme questions, and link posts to shared hymns.',
      'forum.newPostBtn': 'New post',
      'forum.searchPlaceholder': 'Search posts…',
      'forum.kindAll': 'All types',
      'forum.kindPost': 'Discussion',
      'forum.kindQuestion': 'Question',
      'forum.filteredByProject': 'Filtered by hymn: {title}',
      'forum.clearFilter': 'Clear filter',
      'forum.empty': 'No forum posts found.',
      'forum.repliesCount': '{n} replies',
      'forum.repliesCountOne': '1 reply',
      'forum.backList': 'Back to forum',
      'forum.titleLabel': 'Title',
      'forum.titlePlaceholder': 'Post title…',
      'forum.kindLabel': 'Type',
      'forum.linkHymnLabel': 'Link a public hymn (optional)',
      'forum.linkHymnNone': 'None',
      'forum.linkHymnCustom': 'Or paste a public hymn ID',
      'forum.bodyLabel': 'Body (supports basic Markdown: **bold**, *italic*, `code`, > quote, - list, [link](https://...))',
      'forum.bodyPlaceholder': 'Write your post…',
      'forum.previewBtn': 'Preview',
      'forum.writeBtn': 'Write',
      'forum.publishBtn': 'Publish post',
      'forum.published': 'Post published',
      'forum.replyBtn': 'Reply',
      'forum.replyingTo': 'Replying to {name}:',
      'forum.replyPlaceholder': 'Write your reply…',
      'forum.replySent': 'Reply posted',
      'forum.editedTag': '(edited)',
      'forum.deletedText': '(Deleted)',
      'forum.confirmDelete': 'Delete this item?',
      'forum.deleted': 'Deleted',
      'forum.updated': 'Updated',
      'forum.loginToPost': 'Sign in to post and reply.',
      'forum.notFound': 'Post not found.',

      'report.title': 'Report content',
      'report.reasonLabel': 'Reason for reporting',
      'report.reasonPlaceholder': 'Briefly describe the issue…',
      'report.submitBtn': 'Submit report',
      'report.sent': 'Report submitted. Thank you.',
      'report.emptyReason': 'Please enter a reason.'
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

  function syncBrandName() {
    const brandName = document.querySelector('.brand-name');
    if (!brandName) return;
    const useShort = typeof window !== 'undefined' && window.matchMedia && window.matchMedia(currentLang === 'en' ? '(max-width: 420px)' : '(max-width: 400px)').matches;
    brandName.textContent = useShort ? t('site.shortTitle') : t('site.title');
  }

  function updateStaticChrome() {
    document.documentElement.lang = currentLang;
    document.documentElement.dataset.lang = currentLang;

    const seal = document.querySelector('.brand-seal');
    if (seal) seal.setAttribute('alt', t('site.sealAlt'));
    syncBrandName();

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
    setText('a[data-nav="compose"]', 'nav.compose');
    setText('a[data-nav="mine"]', 'nav.mine');
    setGroupBtnText('nav-group-community', 'nav.community');
    setText('a[data-nav="public"]', 'nav.public');
    setText('a[data-nav="forum"]', 'nav.forum');
    setText('a[data-nav="inbox"] .nav-label', 'nav.inbox');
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
          title: () => 'Welcome to Hymn Translation & Composition Studio',
          body: () => 'A workbench for hymns: draft singable translations, compose new hymns from Scripture and truth, revise round by round, save versions, search the Recovery corpus, and share with fellow translators.'
        },
        {
          route: '#/',
          selector: () => '#section-tabs',
          title: () => 'Translate and Compose',
          body: () => 'The two main tools sit side by side. Tap a tab—or on a phone, swipe the page left or right—to switch. Other side-by-side pages (Community, Explore, Tools, Help) work the same way.'
        },
        {
          route: '#/',
          selector: () => '#hymn-text',
          title: () => 'Translate: start with the words',
          body: () => 'Paste a Chinese or English hymn—leave a blank line between stanzas—or paste a URL or title above. If this site or an official source already has a translation, a reminder appears so you do not start the same hymn twice. Direction and meter are detected automatically.'
        },
        {
          route: '#/',
          selector: () => '#generate-btn',
          title: () => 'Draft, revise, start over',
          body: () => 'Click "Draft translation" to run a server-side job (it keeps going even if you close the tab). On the draft, mark words to change, edit lines yourself, then retranslate round by round—your edits are kept. "Start over" saves or clears the workspace.'
        },
        {
          route: '#/compose',
          selector: () => '#cmp-refs',
          title: () => 'Compose: scope of truth',
          body: () => 'Type Scripture references (e.g. Eph. 3:16-19; John 1:1-4) or add them from the book/chapter/verse pickers. You can also write what you want to express or list hymns to draw truth from.'
        },
        {
          route: '#/compose',
          selector: () => '.cmp-names-field',
          title: () => 'Names in the hymn',
          body: () => 'Type one or more names (+ adds more). The surname is dropped and the two characters are embedded as an acrostic or inside the lines, linked to Scripture and footnotes with the Baby Naming Master rules.'
        },
        {
          route: '#/compose',
          selector: () => '.cmp-cats',
          title: () => 'Kind of hymn',
          body: () => 'Scripture song (not one word changed), truth hymn (parallel stanzas), experiential hymn (a prayer to the Lord) or mixed. Below, choose hymns whose structure to follow, a tune, meter, stanzas and chorus.'
        },
        {
          route: '#/compose',
          selector: () => '#cmp-generate',
          title: () => 'Compose and revise round by round',
          body: () => 'Each line shows its count against the tune and its Scripture basis. Mark, lock or edit lines, then compose round 2, 3… Every round is kept under My compositions on this device, and can be sent to Translate.'
        },
        {
          route: '#/',
          selector: () => '#home-community-heading',
          title: () => 'Community',
          body: () => 'My hymns and Hymns in progress have their own section. A hymn you set to public first shows "Under review; public after approval," and appears publicly only after a maintainer approves it.'
        },
        {
          route: '#/',
          selector: () => '#home-tools-heading',
          title: () => 'Tools and reference',
          body: () => 'Search, the Hymn library, Rhymes, the Recovery Version, and the Syllable counter are grouped here.'
        },
        {
          selector: () => (isMobileFn() ? '#nav-toggle' : 'a[data-nav="mine"]'),
          title: () => (isMobileFn() ? 'Menu: My hymns' : 'My hymns'),
          body: () => (isMobileFn()
            ? 'Open Menu → My hymns to reopen drafts, restore versions, finalize, submit to the Taiwan Gospel Book Room, or link Google and LINE. The menu scrolls if it is long.'
            : 'Reopen saved drafts, inspect or restore version history, mark finalized hymns, share, screenshot, or prepare a submission to the Taiwan Gospel Book Room. The profile card on this page also lets you link Google and LINE accounts.')
        },
        {
          selector: () => '#account-chip',
          title: () => 'Sign in, messages & account linking',
          body: () => 'Signed out, translations stay in this browser. Sign in with Google or LINE to sync across devices; an unread-message count stays beside your name. You can link the other sign-in method and merge both accounts with nothing lost.'
        },
        {
          selector: () => '#theme-switcher',
          title: () => 'Language and theme',
          body: () => 'Switch between Chinese and English, and between Auto, Light (paper ink) and Dark (night ink).'
        },
        {
          selector: () => (isMobileFn() ? '#nav-toggle' : '#nav-group-help'),
          title: () => (isMobileFn() ? 'Menu: Help' : 'Help & guide'),
          body: () => 'Replay this tour anytime, read the User guide (grouped by task), or check release notes.'
        },
        {
          selector: () => '#site-version',
          title: () => 'Releases & Admin',
          body: () => 'The current release and changelog are here. Maintainers signed in with an administrator Google account can open the in-site Admin portal.'
        }
      ];
    }

    return [
      {
        route: '#/',
        selector: () => '.site-logo',
        title: () => '歡迎來到主恢復詩歌翻譯與創作平台',
        body: () => '這是為詩歌翻譯、創作與服事準備的工作臺：產生可唱的初譯、依經文與真理創作新詩歌、一輪一輪修改、保存版本、中英搜尋、韻腳檢索，並和弟兄姊妹交流。'
      },
      {
        route: '#/',
        selector: () => '#section-tabs',
        title: () => '詩歌初譯與詩歌初創',
        body: () => '兩個主要工具並排在這裏，點頁籤切換；用手機時，直接左右滑動畫面也能切換。其他並列的頁面（交流、查詢、工具、說明）也一樣可以左右滑動。'
      },
      {
        route: '#/',
        selector: () => '#hymn-text',
        title: () => '詩歌初譯：貼上原文',
        body: () => '貼上一首中文或英文詩歌，空行代表新的一節；也可貼上網址或歌名。若站內或官方已有翻譯，會跳出提醒，以免重複翻同一首。系統會自動偵測方向與每行字數或音節。'
      },
      {
        route: '#/',
        selector: () => '#generate-btn',
        title: () => '產生初譯、修改與重新開始',
        body: () => '按「產生初譯」會送出伺服器端工作，即使關閉分頁也會繼續完成。初稿出來後，可以圈選要改的字、按「編輯」自己改，再重新翻譯下一輪，你改的字會保留。「重新開始」可先儲存再清空工作區。'
      },
      {
        route: '#/compose',
        selector: () => '#cmp-refs',
        title: () => '詩歌初創：真理範圍',
        body: () => '輸入經節出處（例如「弗三16-19；約一1-4」），或用書卷、章、節選單加入；也可以寫下想表達的重點，或填真理上參照的詩歌。'
      },
      {
        route: '#/compose',
        selector: () => '.cmp-names-field',
        title: () => '名字作詩歌',
        body: () => '輸入一個或幾個名字（按「＋ 新增名字」再加），會去掉姓，把名字的兩個字藏頭或嵌在句中；每個字照「主恢復寶寶命名大師」的規則連到經文、恢復本註解與詩歌。'
      },
      {
        route: '#/compose',
        selector: () => '.cmp-cats',
        title: () => '創作類別',
        body: () => '經文詩歌（一字不改）、真理性詩歌（多節並行）、經歷性詩歌（向主的禱告）或綜合類。下面還可以選參照架構的詩歌、套用曲調、韻律、節數與副歌。'
      },
      {
        route: '#/compose',
        selector: () => '#cmp-generate',
        title: () => '產生初稿，一輪一輪修改',
        body: () => '每行會標出字數合不合曲調與經文出處。可以圈選、鎖定、編輯，再產生第二輪、第三輪；每一輪都存在這台裝置的「我的創作稿」，也可以送去翻譯。'
      },
      {
        route: '#/',
        selector: () => '#home-community-heading',
        title: () => '社群交流',
        body: () => '「我的詩歌」與「正在翻譯的詩歌」放在這個專區。設為公開的詩歌會先顯示「審核中，通過後公開」，經管理員審核通過才會出現在公開區。'
      },
      {
        route: '#/',
        selector: () => '#home-tools-heading',
        title: () => '工具與查詢',
        body: () => '搜尋、詩歌目錄、韻腳、恢復本經文與字數音節計算都在這裏。'
      },
      {
        selector: () => (isMobileFn() ? '#nav-toggle' : 'a[data-nav="mine"]'),
        title: () => (isMobileFn() ? '選單：我的詩歌' : '我的詩歌'),
        body: () => (isMobileFn()
          ? '「選單」裏的「我的詩歌」可開啟草稿繼續、還原版本、定稿、投稿台灣福音書房，也可綁定 Google 與 LINE。選單太長時可以在選單裏往下滑。'
          : '集中管理你的翻譯草稿與定稿，可開啟繼續、還原版本紀錄、編輯詩歌編號與標題，定稿後可一鍵準備「投稿台灣福音書房」信件。本頁個人資料卡也可綁定 Google 與 LINE 登入方式。')
      },
      {
        selector: () => '#account-chip',
        title: () => '帳號、站內信與綁定',
        body: () => '未登入時翻譯只存在本機瀏覽器；用 Google 或 LINE 登入後可在其他裝置繼續，名字旁邊會顯示站內信未讀數。也可綁定另一種登入方式，兩邊資料以聯集合併、不會消失。'
      },
      {
        selector: () => '#theme-switcher',
        title: () => '語言與主題',
        body: () => '可切換中文或英文，以及「系統」、「淺」（紙墨）、「深」（夜墨）三種主題，設定會記在目前的瀏覽器。'
      },
      {
        selector: () => (isMobileFn() ? '#nav-toggle' : '#nav-group-help'),
        title: () => (isMobileFn() ? '選單：說明' : '說明'),
        body: () => '可隨時重新開啟導覽教學，或看依工作分類的使用教學、更新紀錄與關於本站。'
      },
      {
        selector: () => '#site-version',
        title: () => '版本與後台',
        body: () => '目前版本與更新紀錄在這裏。管理員以 Google 帳號登入後，可從這裏進入站內後台。'
      }
    ];
  }

  function getGuideGroups() {
    if (isEnglish()) {
      return [
        { group: 'Getting started', items: [{ id: 'guide-home', label: 'Home page & sections' }, { id: 'guide-mobile', label: 'On a phone & swiping' }, { id: 'guide-theme', label: 'Language & theme' }, { id: 'guide-pwa', label: 'Install as an app' }] },
        { group: 'Translate', items: [{ id: 'guide-translate', label: 'Hymn drafting & Start over' }, { id: 'guide-editing', label: 'Marking, editing & retranslating' }] },
        { group: 'Compose', items: [{ id: 'guide-compose', label: 'Composing & names in the hymn' }] },
        { group: 'My work & account', items: [{ id: 'guide-mine', label: 'My hymns & Submission' }, { id: 'guide-account', label: 'Account & Server-side jobs' }, { id: 'guide-storage', label: 'Local storage & Cloud import' }] },
        { group: 'Community', items: [{ id: 'guide-community', label: 'Shared hymns, Forum & Messages' }] },
        { group: 'Explore', items: [{ id: 'guide-search', label: 'Search' }, { id: 'guide-hymns', label: 'Hymn library' }, { id: 'guide-bible', label: 'Recovery Version' }] },
        { group: 'Tools', items: [{ id: 'guide-rhyme', label: 'Rhymes' }, { id: 'guide-counter', label: 'Syllable counter' }] },
        { group: 'More', items: [{ id: 'guide-version', label: 'Releases & updates' }, { id: 'guide-admin', label: 'Admin portal' }] }
      ];
    }
    return [
      { group: '開始使用', items: [{ id: 'guide-home', label: '首頁與頁面分區' }, { id: 'guide-mobile', label: '手機操作與左右滑動' }, { id: 'guide-theme', label: '語言與主題' }, { id: 'guide-pwa', label: '加到手機主畫面' }] },
      { group: '詩歌初譯', items: [{ id: 'guide-translate', label: '產生初譯與重新開始' }, { id: 'guide-editing', label: '圈選、人工編修與重新翻譯' }] },
      { group: '詩歌初創', items: [{ id: 'guide-compose', label: '詩歌初創與名字作詩歌' }] },
      { group: '我的詩歌與帳號', items: [{ id: 'guide-mine', label: '我的詩歌與投稿' }, { id: 'guide-account', label: '帳號登入與伺服器端工作' }, { id: 'guide-storage', label: '本機儲存與匯入雲端' }] },
      { group: '交流', items: [{ id: 'guide-community', label: '正在翻譯的詩歌、討論區與站內信' }] },
      { group: '查詢', items: [{ id: 'guide-search', label: '搜尋' }, { id: 'guide-hymns', label: '詩歌目錄與詩歌頁' }, { id: 'guide-bible', label: '恢復本經文' }] },
      { group: '工具', items: [{ id: 'guide-rhyme', label: '韻腳' }, { id: 'guide-counter', label: '字數／音節計算器' }] },
      { group: '其他', items: [{ id: 'guide-version', label: '版本與更新' }, { id: 'guide-admin', label: '後台' }] }
    ];
  }

  function getGuideSections() {
    return getGuideGroups().reduce((all, g) => all.concat(g.items), []);
  }

  function getGuideSectionsHtml() {
    if (isEnglish()) {
      return `
        <h2 class="guide-group-title">Getting started</h2>
        <section class="card guide-section" id="guide-home">
          <h2>Home page sections</h2>
          <ul>
            <li><strong>Translate and Compose</strong>: The two main tools sit side by side under the tabs at the top (on a phone you can also swipe). Translate is the home page; Compose writes new hymns from Scripture, truth and names.</li>
            <li><strong>Community</strong>: Below the drafting tool, <a href="#/mine">My hymns</a> and <a href="#/public">Hymns in progress</a> are grouped in their own <strong>Community</strong> section, separate from the reference tools.</li>
            <li><strong>Tools and reference</strong>: <a href="#/search">Search</a>, the <a href="#/hymns">Hymn library</a>, <a href="#/rhyme">Rhymes</a>, the <a href="#/bible">Recovery Version</a>, and the <a href="#/counter">Syllable counter</a> live under <strong>Tools and reference</strong>.</li>
            <li>The same destinations are also available from the header menu.</li>
          </ul>
        </section>

        <section class="card guide-section" id="guide-mobile">
          <h2>On a phone &amp; swiping</h2>
          <ul>
            <li><strong>Menu</strong>: Tap <strong>Menu</strong> at the top right to see every page. When the menu is long, scroll inside it; the page behind stays still.</li>
            <li><strong>Swipe between side-by-side pages</strong>: Pages that belong together show tabs at the top: Translate | Compose; Hymns in progress | Forum | Messages; Search | Hymn library | Recovery Version; the rhyme pages and Syllable counter; User guide | Release notes | About. Tap a tab, or swipe the page left or right to move to the next or previous one.</li>
            <li>Swiping is ignored while you type in a box, select text to mark, or edit lines, so it never switches pages by accident.</li>
          </ul>
        </section>

        <section class="card guide-section" id="guide-theme">
          <h2>Theme &amp; language</h2>
          <p>Use the header controls to switch between <strong>中文 / EN</strong> and between <strong>Auto</strong> (system), <strong>Light</strong> (paper &amp; ink), and <strong>Dark</strong> (night ink). Both preferences are saved in your browser.</p>
        </section>

        <section class="card guide-section" id="guide-pwa">
          <h2>Install as an app</h2>
          <p>Hymn Translation & Composition Studio is a Progressive Web App (PWA) you can add to your home screen for full-screen access. The easiest way: open <strong>Help → Install on home screen</strong> (or tap <strong>Install</strong> on the banner at the bottom of your phone); it installs directly where supported, or shows the steps for your phone. Inside LINE, it first opens the site in your browser.</p>
          <ul>
            <li><strong>iPhone / iPad (Safari)</strong>: Open this site in Safari → tap <strong>Share</strong> → choose <strong>Add to Home Screen</strong> → tap <strong>Add</strong>.</li>
            <li><strong>Android (Chrome)</strong>: Open the browser menu → tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
            <li><strong>Desktop Chrome / Edge</strong>: Click the install icon on the right side of the address bar.</li>
          </ul>
          <p class="muted small">Offline use: Previously visited pages and cached corpus data remain readable offline. Generating a new draft requires an internet connection.</p>
        </section>

        <h2 class="guide-group-title">Translate</h2>
        <section class="card guide-section" id="guide-translate">
          <h2>Hymn drafting &amp; Start over</h2>
          <ol>
            <li><strong>Paste your lyrics</strong>: Paste a Chinese or English hymn on the Translate page and separate stanzas with a <strong>blank line</strong>. A live preview below shows each line's character or syllable count.</li>
            <li><strong>Fetch from a URL</strong>: Paste a hymn page URL (such as hymnal.net or a blog post) into the URL field—or directly into the lyrics box—and click <strong>Fetch lyrics</strong>. Review the imported stanzas before drafting.</li>
            <li><strong>Translation direction</strong>: <strong>Auto-detect</strong> determines ZH → EN or EN → ZH from your pasted lyrics. If a hymn mixes both languages, choose the direction manually.</li>
            <li><strong>Custom note counts (optional)</strong>: When a tune's meter differs from the source text, enter comma-separated counts (for example <code>8,6,8,6</code>) matching the number of <strong>non-blank lines</strong>. Leave blank to follow the source counts.</li>
            <li><strong>Generate a draft</strong>: Click <strong>Draft translation</strong>. The request runs as a server-side job (usually <strong>10–60 seconds</strong>) and automatically saves a new version to My hymns when finished.</li>
            <li><strong>Duplicate translation reminder</strong>: When you paste a URL or a hymn title—or click <strong>Fetch lyrics</strong> or <strong>Draft translation</strong>—the site checks both translations already on this site (Hymns in progress and My hymns, on this device and in the cloud) and official published translations. If the same hymn already exists, a reminder appears with status and time so you do not start the same hymn twice. You can <strong>View their version</strong> when it is public, <strong>Translate it myself anyway</strong>, or <strong>Cancel</strong>.</li>
            <li><strong>Start over</strong>: Because the Translate page restores your last session, click <strong>Start over</strong> to begin a new hymn. You can choose <strong>Save to My hymns</strong> before clearing, <strong>Discard</strong>, or <strong>Cancel</strong>.</li>
            <li><strong>Copy &amp; export</strong>: Use <strong>Copy draft</strong>, <strong>Copy parallel</strong>, or <strong>Save image</strong> to export a classical PNG card. All exports include your latest manual edits.</li>
            <li><strong>Draft quality &amp; corpus</strong>: Drafts draw on the distilled guidance from all <strong>785 fully annotated hymns</strong>. After generation, the site automatically checks Recovery Version official wording and lightly adjusts English or Chinese meter when a line is off by one syllable or character. Search and similar-line lookup now run on demand, so the page no longer downloads a large corpus file first.</li>
            <li><strong>Limits &amp; reminder</strong>: Rate limits apply per minute and per day. Every output is a <strong>working draft</strong>—always review for truth, wording, stress, and singability.</li>
          </ol>
        </section>

        <section class="card guide-section" id="guide-editing">
          <h2>Manual editing</h2>
          <ul>
            <li><strong>Inline editing</strong>: Below the draft result, click <strong>Edit</strong> to enter edit mode, then click any translated line to revise it directly. Input is plain text only (formatting is stripped on paste; press <strong>Enter</strong> to finish a line).</li>
            <li><strong>Color legend</strong>: Underlined phrases show corpus or Scripture basis; dashed underlines mark translator-coined wording; warm red highlights mark phrases excluded for retranslation; <strong>soft green with a dotted underline</strong> highlights your manual character/word changes compared to the AI draft.</li>
            <li><strong>Live meter counts</strong>: Character counts (Chinese) or syllable counts (English) and the on-meter indicator update live as you type.</li>
            <li><strong>Save edits</strong>: Click <strong>Save edits</strong> to store your edits into the current round and create a new version (saved locally always, and synced to the cloud when signed in). Navigating away or retranslating with unsaved edits prompts a confirmation.</li>
            <li><strong>Retranslating respects your edits</strong>: When you click <strong>Retranslate</strong>, your edited lines and spans are sent to the server as preferred wording. After retranslation, the status bar reports how many manual edits were kept (<em>Kept X/Y manual edits</em>).</li>
          </ul>
        </section>

        <h2 class="guide-group-title">Compose</h2>
        <section class="card guide-section" id="guide-compose">
          <h2>Composing a new hymn</h2>
          <ol>
            <li><strong>Open Compose</strong>: Use the <strong>Compose</strong> tab next to Translate (or <a href="#/compose">this link</a>).</li>
            <li><strong>Scope of truth</strong>: Type Scripture references such as <code>Eph. 3:16-19; John 1:1-4, 14</code>, or pick book, chapter and verses from the menus and click <strong>Add</strong>. You may also write what you want to express, list hymns to draw truth from (e.g. <code>Hymns 501</code>, <code>大本 298</code>, <code>補充本 216</code>) or paste text.</li>
            <li><strong>Names in the hymn</strong>: Type one or more names (+ to add more). The surname is dropped and the two characters of each given name are embedded — as an acrostic (first character of consecutive lines) or inside the lines. Each character is linked to Scripture, Recovery Version footnotes and hymns with the same rules as the Baby Naming Master site. Composing in English weaves in the meanings instead.</li>
            <li><strong>Kind of hymn</strong>: <strong>Scripture song</strong> (not one word changed; only line breaks, stanzas and repeats), <strong>Truth hymn</strong> (parallel stanzas, like most of Witness Lee's hymns), <strong>Experiential hymn</strong> (a prayer to the Lord) or <strong>Mixed</strong>.</li>
            <li><strong>Structure &amp; tune</strong>: Enter hymns whose structure to follow, fetch lyrics from a URL, or paste a hymn. <strong>Use the tune of</strong> takes the line counts of a hymn's first stanza (and chorus); or type a meter such as <code>8.7.8.7</code>. Choose stanzas, chorus, rhyme and language (Chinese or English).</li>
            <li><strong>Revise round by round</strong>: In the draft, turn on <strong>Mark</strong> and select words (or tap a line number) to mark what should change, add a note if you like; tap 🔓 to lock lines you are happy with; use <strong>Edit</strong> to rewrite lines yourself. Then click <strong>Compose round 2</strong>, 3… Earlier rounds stay in the round tabs.</li>
            <li><strong>Checks</strong>: Every line shows its count against the tune (red when off) and its Scripture basis. Scripture songs are checked word for word against the Recovery Version.</li>
            <li><strong>Keep &amp; share</strong>: Each round is saved on this device under <strong>My compositions</strong>. <strong>Copy lyrics</strong>, <strong>Download text</strong>, or <strong>Send to Translate</strong> to draft the other language.</li>
          </ol>
        </section>

        <h2 class="guide-group-title">My work & account</h2>
        <section class="card guide-section" id="guide-mine">
          <h2>My hymns &amp; Submission</h2>
          <ul>
            <li><strong>Manage drafts &amp; finalized hymns</strong>: Open <a href="#/mine">My hymns</a> to see all your hymns (cloud when signed in, local when signed out), sorted by most recently updated.</li>
            <li><strong>Rename &amp; metadata</strong>: Edit titles inline and open <strong>Metadata</strong> to record the hymn number (e.g. <code>E1234</code>), Chinese title, and English title.</li>
            <li><strong>Open, Versions &amp; Restore</strong>: Click <strong>Open</strong> to resume editing on the Translate page. Click <strong>Versions</strong> to inspect past versions read-only or <strong>Restore</strong> any earlier version as a new latest version.</li>
            <li><strong>Finalize, Share, Copy, Screenshot &amp; Delete</strong>: Toggle <strong>Finalize</strong> / <strong>Unfinalize</strong> to mark finished hymns, share via your device share sheet or copy text, export a PNG screenshot, or delete with confirmation.</li>
            <li><strong>Submit to Taiwan Gospel Book Room</strong>: For finalized hymns (<strong>Final</strong> status), a <strong>Submit to Taiwan Gospel Book Room</strong> button opens your email client pre-filled with the parallel hymn text, metadata, and your nickname (CC to the maintainer). If the text is long, it copies the full text to your clipboard so you can paste it directly. The site never sends emails itself.</li>
            <li><strong>Review before a hymn is public</strong>: After you set a hymn to public, it first shows <strong>Under review; public after approval</strong>. It appears in the public gallery only after a maintainer approves it. If it is not approved, the hymn is marked <strong>Not approved</strong> and any review note is shown.</li>
            <li><strong>Link sign-in methods</strong>: The profile card on this page lets you link Google and LINE. See <a href="#guide-account">Account</a> for how data is merged.</li>
          </ul>
        </section>

        <section class="card guide-section" id="guide-account">
          <h2>Account &amp; Server-side jobs</h2>
          <ul>
            <li><strong>Sign in with Google or LINE</strong>: Click <strong>Sign in</strong> in the header to sign in with Google or LINE (buttons are disabled with a notice if the administrator has not yet enabled them).</li>
            <li><strong>Cross-device sync</strong>: Once signed in, your translations, versions, and visibility settings are stored in the cloud so you can continue on any device.</li>
            <li><strong>Server-side translation jobs</strong>: Translations run on the server and are polled automatically. Even if you close the tab or switch apps, reopening the site resumes pending jobs and saves the finished result to the matching hymn.</li>
            <li><strong>Nickname, export &amp; account deletion</strong>: On <a href="#/mine">My hymns</a>, set your public <strong>Nickname</strong> (1–30 characters; your email is never displayed), download a JSON archive via <strong>Export my data</strong>, or permanently remove your account with <strong>Delete account</strong>.</li>
            <li><strong>Link Google and LINE</strong>: On the profile card in <a href="#/mine">My hymns</a>, you can link the other sign-in method. If that account already has drafts, versions, discussions, or messages, you will first see a summary to confirm; after you confirm, the two accounts are merged as a union, with nothing lost. Either Google or LINE then signs you into the same account.</li>
            <li><strong>Privacy</strong>: For how sign-in data is stored, how accounts are linked, and how you can export or delete your data, see the <a href="privacy.html">privacy notice</a>.</li>
          </ul>
        </section>

        <section class="card guide-section" id="guide-storage">
          <h2>Local storage &amp; Cloud import</h2>
          <ul>
            <li><strong>Signed-out storage risk</strong>: When you are not signed in, drafts are stored only in this browser's local storage (up to 50 hymns × 30 versions). Clearing browser data or switching devices will lose local-only drafts.</li>
            <li><strong>Import to cloud</strong>: After signing in, if local drafts exist, an <strong>Import to cloud</strong> dialog appears (also available anytime on <a href="#/mine">My hymns</a>). Identical hymns are skipped automatically; if the same hymn has different content in the cloud, you can choose to skip or append both version histories (with confirmation).</li>
            <li><strong>Keep or clear local copies</strong>: Choose whether to keep local copies after importing (default) or clear them once imported.</li>
            <li><strong>Privacy</strong>: Details about local storage, cloud sync, account linking, and deletion are in the <a href="privacy.html">privacy notice</a>.</li>
          </ul>
        </section>

        <h2 class="guide-group-title">Community</h2>
        <section class="card guide-section" id="guide-community">
          <h2>Shared hymns, Forum &amp; Messages</h2>
          <ul>
            <li><strong>Hymns in progress</strong>: When signed in, toggle <strong>Show in “Hymns in progress”</strong> (default private) on a hymn in <a href="#/mine">My hymns</a>. The hymn first shows <strong>Under review; public after approval</strong>, and appears on <a href="#/public">Hymns in progress</a> only after a maintainer approves it. If it is not approved, a review note is shown. Anyone can then search, filter by direction or status, sort, read the latest parallel draft, copy, screenshot, or jump to related discussions.</li>
            <li><strong>Public Forum</strong>: Browse <a href="#/forum">Forum</a> discussions and questions publicly; sign in to post, reply in threads (up to 4 levels deep), link a public hymn, edit or delete your own posts, or report issues. Forum posts support safe basic Markdown (<code>**bold**</code>, <code>*italic*</code>, <code>\`code\`</code>, <code>&gt; quote</code>, <code>- list</code>, and <code>https://</code> links).</li>
            <li><strong>Direct Messages</strong>: After you sign in, an unread-message count stays beside your name in the header (muted when it is 0, with a red background when you have mail). Click it to open <a href="#/inbox">Messages</a>. You can also start a conversation from the envelope icon next to a translator on Hymns in progress or the Forum, and block, unblock, or report messages anytime.</li>
          </ul>
        </section>

        <h2 class="guide-group-title">Explore</h2>
        <section class="card guide-section" id="guide-search">
          <h2>Search</h2>
          <p>The <a href="#/search">Search page</a> scans every English and Chinese hymn line in the corpus and highlights matching hymn titles at the top. Queries run on demand against the server, so opening Search no longer downloads a large corpus file first.</p>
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

        <section class="card guide-section" id="guide-bible">
          <h2>Recovery Version</h2>
          <ul>
            <li>Open the <a href="#/bible">Recovery Version</a> page to read English and Chinese Scripture side by side by book and chapter.</li>
            <li>Book menus follow canonical order (Old Testament, then New Testament), and verse links from translation basis tooltips jump straight to and highlight the referenced verse.</li>
          </ul>
        </section>

        <h2 class="guide-group-title">Tools</h2>
        <section class="card guide-section" id="guide-rhyme">
          <h2>Rhymes</h2>
          <ol>
            <li><strong>Hymn rhymes</strong>: On the <a href="#/rhyme">Rhymes page</a>, browse rhyme groups drawn from the Recovery hymn corpus. Superscript numbers show corpus frequency, with deeper shading for the most common rhymes.</li>
            <li><strong>General rhymes</strong>: Switch to <strong>General rhymes</strong> to look up any Chinese word's reading or filter by <strong>medial, final, tone, initial, character length, and double rhyme</strong>.</li>
            <li><strong>External tool</strong>: For additional multi-criteria Mandarin rhyme queries, follow the link to Yung Rhyme Master at the bottom of the panel.</li>
          </ol>
        </section>

        <section class="card guide-section" id="guide-counter">
          <h2>Syllable counter</h2>
          <ul>
            <li>Paste English and Chinese lyrics on the <a href="#/counter">Syllable counter</a> page to compare counts line by line.</li>
            <li>Chinese counts <strong>CJK characters only</strong> (ignoring punctuation and spaces); English syllables are estimated automatically and rows with mismatched counts are highlighted for quick review.</li>
          </ul>
        </section>

        <h2 class="guide-group-title">More</h2>
        <section class="card guide-section" id="guide-version">
          <h2>Releases &amp; updates</h2>
          <p>The footer displays the active version number and links to <a href="#/changelog">What's new</a>. When a newer release is deployed, a prompt appears in the corner—click <strong>Refresh</strong> to load the latest version.</p>
        </section>

        <section class="card guide-section" id="guide-admin">
          <h2>Admin portal</h2>
          <p>The maintainer portal is built into the site at <a href="#/admin">#/admin</a>. After you sign in with an administrator Google account, an <strong>Admin</strong> button appears beside your name in the header. From there you can manage announcements, submissions, members, projects, the forum, messages, reports, and the audit log—without going through a Cloudflare sign-in page. Regular users do not see admin tools. All public drafting, corpus search, library, rhyme, Scripture, and meter tools remain freely available.</p>
        </section>

      `;
    }

    return `
      <h2 class="guide-group-title">開始使用</h2>
      <section class="card guide-section" id="guide-home">
        <h2>首頁與頁面分區</h2>
        <ul>
          <li><strong>詩歌初譯與詩歌初創</strong>：兩個主要工具並列在上方頁籤（手機也可以左右滑動切換）。首頁就是詩歌初譯；詩歌初創則依經文、真理和名字寫新的詩歌。</li>
          <li><strong>社群交流</strong>：初譯工具下方，<a href="#/mine">我的詩歌</a>與<a href="#/public">正在翻譯的詩歌</a>獨立放在「社群交流」專區，與一般工具分開，方便與其他譯者互動。</li>
          <li><strong>工具與查詢</strong>：<a href="#/search">搜尋</a>、<a href="#/hymns">詩歌目錄</a>、<a href="#/rhyme">韻腳</a>、<a href="#/bible">恢復本經文</a>與<a href="#/counter">字數音節計算</a>則歸在「工具與查詢」。</li>
          <li>以上入口也可從頁首選單進入。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-mobile">
        <h2>手機操作與左右滑動</h2>
        <ul>
          <li><strong>選單</strong>：點右上角「選單」可以看到所有頁面；選單太長時直接在選單裏往下滑，後面的網頁不會跟著動。</li>
          <li><strong>左右滑動切換並列頁面</strong>：同一組的頁面上方會有頁籤，例如「詩歌初譯｜詩歌初創」、「正在翻譯的詩歌｜討論區｜站內信」、「搜尋｜詩歌目錄｜恢復本經文」、韻腳與字數計算、「使用教學｜更新紀錄｜關於」。點頁籤，或在畫面上左右滑動，就能切到下一頁或上一頁。</li>
          <li>在輸入框打字、圈選文字或編輯歌詞時，左右滑動不會切換頁面，以免誤觸。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-theme">
        <h2>主題</h2>
        <p>頁首右側提供語言（<strong>中文／EN</strong>）與三段式主題切換：<strong>系統</strong>（跟隨裝置外觀）、<strong>淺</strong>（紙墨淺色）、<strong>深</strong>（夜墨深色）。切換後偏好會記在目前瀏覽器裏，下次開啟自動套用。</p>
      </section>

      <section class="card guide-section" id="guide-pwa">
        <h2>加到手機主畫面</h2>
        <p>本站支援漸進式網頁應用程式（PWA），可像一般 App 一樣加入主畫面全螢幕使用。最簡單的方法：點選單「說明 → 安裝到手機主畫面」（手機下方出現提示時也可以直接按「安裝」）；支援的瀏覽器會直接安裝，其他會依你的手機顯示步驟。在 LINE 裏開啟時，會先幫你改用瀏覽器開啟。</p>
        <ul>
          <li><strong>iPhone／iPad（Safari）</strong>：請務必用 Safari 開啟本站 → 點底部「分享」按鈕 → 選「加入主畫面」→ 點「新增」。</li>
          <li><strong>Android（Chrome）</strong>：點右上角選單 → 選「安裝應用程式」或「加到主畫面」；若網址列直接出現安裝提示，也可直接點「安裝」。</li>
          <li><strong>電腦版 Chrome／Edge</strong>：點網址列右側的安裝圖示，依指示安裝即可。</li>
        </ul>
        <p class="muted small">離線說明：曾瀏覽過的頁面與已載入的語料在離線時仍可查閱；但「產生初譯」需要連線至雲端服務。</p>
      </section>

      <h2 class="guide-group-title">詩歌初譯</h2>
      <section class="card guide-section" id="guide-translate">
        <h2>詩歌初譯與重新開始</h2>
        <ol>
          <li><strong>貼上原文</strong>：在首頁輸入框貼上中文或英文詩歌，以<strong>空行分隔各節</strong>。下方會即時顯示逐行原文與每行的中文字數或英文音節數。</li>
          <li><strong>從網址擷取歌詞</strong>：也可在原文輸入框上方貼上詩歌網址（例如 hymnal.net 或部落格文章，或直接將網址貼到原文框），按「擷取歌詞」自動帶入並整理詩節；確認或修改內容後再按「產生初譯」。</li>
          <li><strong>自動判斷方向</strong>：預設為「自動判斷」，會依原文語言決定「英譯中」或「中譯英」；若原文混有中英文，也可手動切換方向。</li>
          <li><strong>每行音符數（選填）</strong>：若旋律的音符數與原文不同，可在「每行音符數」欄位以逗號分隔輸入（例如 <code>8,6,8,6</code>），數量必須與原文的<strong>非空行數相同</strong>；留空則沿用原文音節或字數。</li>
          <li><strong>產生初譯</strong>：按下「產生初譯」後，會送出伺服器端翻譯工作（約需 <strong>10–60 秒</strong>），完成後自動存入「我的詩歌」成為新版本。</li>
          <li><strong>重複翻譯提醒</strong>：貼入網址或歌名，或按下「擷取歌詞」「產生初譯」時，系統會比對站內已有翻譯（「正在翻譯的詩歌」與「我的詩歌」，含本機與雲端）以及官方已有的譯本。若同一首已存在，會跳出提醒並顯示狀態與時間，以免重複翻同一首。公開的版本可「查看對方版本」；你也可以「仍要自己翻譯」或「取消」。</li>
          <li><strong>重新開始</strong>：首頁會自動還原上次的工作狀態；要開始翻譯新的一首時，按「重新開始」，可選擇<strong>儲存到我的詩歌</strong>後再清空、直接<strong>捨棄</strong>或<strong>取消</strong>。</li>
          <li><strong>複製與截圖</strong>：下方提供「複製」、「複製中英對照」與「截圖」（產生古典風格 PNG 圖檔），都會採用你最新的人工編修內容。</li>
          <li><strong>翻譯品質與語料</strong>：初譯會參考已完整標註的 <strong>785 首詩歌語料精華</strong>；譯後會自動核對恢復本官方用字，並對中英格律（字數或音節相差 1 者）做自動微調。搜尋與相似句改為即時查詢，不必再整包下載大型對照檔。</li>
          <li><strong>使用限制與提醒</strong>：為維持服務穩定，初譯功能設有每人每分鐘與每日次數上限。此處產出僅為<strong>初譯草稿</strong>，仍須人工校譯、核對真理用詞並實際試唱。</li>
        </ol>
      </section>

      <section class="card guide-section" id="guide-editing">
        <h2>人工編修</h2>
        <ul>
          <li><strong>原地編輯譯文</strong>：在初譯結果下方按「編輯」進入編輯模式，點選任一譯文行即可直接修改。僅接受純文字（貼上時自動清除格式，按 <strong>Enter</strong> 結束該行，不允許換行）。</li>
          <li><strong>顏色標示說明</strong>：實線底線表示有語料或經文依據；虛線底線為「譯者自擬」；紅底標記為「圈選不滿意處」；<strong>綠底虛線底線</strong>則標示你相較於 AI 原稿所修改或新增的字詞。</li>
          <li><strong>即時字數／音節</strong>：輸入時每行的漢字數（英譯中）或音節數（中譯英），以及「符合／字數不符」標示都會即時更新。</li>
          <li><strong>儲存編輯</strong>：按「儲存編輯」會把編修寫入目前輪次並建立新版本（本機一律保存，登入時同時存至雲端），顯示「已儲存為第 N 版」。若有未儲存的編修，離開或重新翻譯前會先提醒確認。</li>
          <li><strong>重新翻譯保留人工編修</strong>：按下「重新翻譯」時，系統會將你修改過的行與範圍送到伺服器優先保留，完成後會在狀態區顯示「保留人工編修 N/M 處」。</li>
        </ul>
      </section>

      <h2 class="guide-group-title">詩歌初創</h2>
      <section class="card guide-section" id="guide-compose">
        <h2>詩歌初創</h2>
        <ol>
          <li><strong>進入頁面</strong>：點上方「翻譯」旁邊的<strong>創作</strong>，或頁面上方的「詩歌初創」頁籤（<a href="#/compose">直接前往</a>）。</li>
          <li><strong>真理範圍</strong>：輸入經節出處，例如 <code>弗三16-19；約一1-4, 14</code>，或用書卷、章、節選單選好後按<strong>加入</strong>。也可寫下想表達的重點、填入真理上參照的詩歌（如 <code>大本 298</code>、<code>補充本 216</code>、<code>Hymns 501</code>），或貼上文字。</li>
          <li><strong>名字作詩歌</strong>：輸入一個或幾個名字（按「＋ 新增名字」再加），會去掉姓，把名字的兩個字藏頭（連續幾行的第一個字）或嵌在句中；每個字照「主恢復寶寶命名大師」的規則連到經文、恢復本註解與詩歌。兩個名字通常就在四句藏頭。</li>
          <li><strong>創作類別</strong>：<strong>經文詩歌</strong>（一字不改，只安排斷行、分節與反覆）、<strong>真理性詩歌</strong>（多節並行，李常受弟兄的詩歌多為此類）、<strong>經歷性詩歌</strong>（向主的禱告）、<strong>綜合類</strong>。</li>
          <li><strong>架構與曲調</strong>：填入要參照架構的詩歌、用網址擷取歌詞或直接貼上；<strong>套用曲調</strong>會採用該首第一節（和副歌）每行的字數／音節，也可直接填韻律如 <code>8.7.8.7</code>。另可選節數、副歌、韻式與創作語言（中文或英文）。</li>
          <li><strong>一輪一輪修改</strong>：在初稿上按<strong>圈選</strong>後選取文字（或點行號圈整行），可補一句想怎麼改；滿意的行按 🔓 鎖定；按<strong>編輯</strong>可自己改字。然後按<strong>產生第 2 輪</strong>、第 3 輪……之前的輪次都留在上方頁籤。</li>
          <li><strong>自動檢查</strong>：每行顯示字數／音節是否合曲調（不合會標紅）與經文依據；經文詩歌會逐字對照恢復本。</li>
          <li><strong>保存與分享</strong>：每一輪自動存在這台裝置的<strong>我的創作稿</strong>；可<strong>複製歌詞</strong>、<strong>下載文字檔</strong>，或<strong>送去翻譯</strong>產生另一種語言的初譯。</li>
        </ol>
      </section>

      <h2 class="guide-group-title">我的詩歌與帳號</h2>
      <section class="card guide-section" id="guide-mine">
        <h2>我的詩歌與投稿</h2>
        <ul>
          <li><strong>集中管理</strong>：前往<a href="#/mine">我的詩歌</a>查看所有草稿與定稿（登入時顯示雲端，未登入時顯示本機），依最後更新時間由新到舊排列。</li>
          <li><strong>改名與詩歌資訊</strong>：可直接修改標題，並展開「詩歌資訊」編輯詩歌編號（如 <code>E1234</code>、<code>補充本 567</code>）、中文標題與英文標題。</li>
          <li><strong>開啟、版本紀錄與還原</strong>：按「開啟繼續」可回到翻譯頁接續編修；按「版本紀錄」可唯讀檢視歷次版本，並可「還原此版」建立新的最新版本。</li>
          <li><strong>定稿、分享、複製、截圖與刪除</strong>：可切換「定稿／取消定稿」，一鍵分享、複製中英對照、產生截圖或確認後刪除。</li>
          <li><strong>投稿台灣福音書房</strong>：標記為「定稿」的詩歌會顯示「投稿台灣福音書房」按鈕，開啟你自己的郵件程式並帶入中英對照、原詩資訊、譯者暱稱與副本；內容過長時會自動將全文複製到剪貼簿以便貼上。本站不會自行寄信。</li>
          <li><strong>投稿先審後公開</strong>：在「我的詩歌」將專案設為公開後，會先顯示「審核中，通過後公開」，經管理員審核通過才會出現在公開區；若未通過，也會顯示「未通過」與備註。</li>
          <li><strong>綁定登入方式</strong>：本頁個人資料卡可綁定 Google 與 LINE，細節見<a href="#guide-account">帳號登入</a>。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-account">
        <h2>帳號登入與伺服器端工作</h2>
        <ul>
          <li><strong>Google／LINE 登入</strong>：點頁首「登入」可藉著 Google 或 LINE 登入（若管理者尚未完成設定，按鈕會停用並顯示說明）。</li>
          <li><strong>跨裝置同步</strong>：登入後所有翻譯與版本紀錄會保存到雲端，可在手機與電腦之間接續翻譯。</li>
          <li><strong>伺服器端翻譯工作</strong>：翻譯改為伺服器端工作與自動輪詢；即使關閉分頁或切換 App，重新開啟網站仍會接續完成並把結果存回對應詩歌。</li>
          <li><strong>暱稱、匯出與刪除帳號</strong>：在<a href="#/mine">我的詩歌</a>可設定公開顯示的「暱稱」（1–30 字，不會公開電子郵件）、下載 JSON 備份（匯出我的資料），或經二次確認後刪除帳號。</li>
          <li><strong>綁定 Google 與 LINE</strong>：在「我的詩歌」個人資料卡可綁定另一種登入方式。若另一帳號已有資料，會先預覽摘要，確認後以聯集合併、資料零遺失；綁定後用 Google 或 LINE 都能登入同一個帳號。</li>
          <li><strong>隱私說明</strong>：關於登入資料的儲存、帳號綁定、匯出與刪除，請見<a href="privacy.html">隱私說明</a>。</li>
        </ul>
      </section>

      <section class="card guide-section" id="guide-storage">
        <h2>本機儲存與匯入雲端</h2>
        <ul>
          <li><strong>未登入的風險</strong>：未登入時，翻譯只存在目前瀏覽器的本機儲存空間裏（上限 50 首 × 每首 30 版）；清除瀏覽器資料或換裝置將會遺失。首頁與我的詩歌會顯示提醒橫幅。</li>
          <li><strong>匯入到雲端</strong>：登入後若偵測到本機草稿，會跳出「匯入到雲端」視窗（日後也可在<a href="#/mine">我的詩歌</a>按「匯入本機紀錄到雲端」開啟）。系統會保留完整版本歷史，內容完全相同者自動略過；同一首但內容不同時，可選擇略過或附加保留兩份歷史（覆蓋前會再確認）。</li>
          <li><strong>保留或清除本機副本</strong>：匯入前可選擇「匯入後保留本機副本」（預設）或「匯入後清除本機副本」。</li>
          <li><strong>隱私說明</strong>：本機儲存、雲端同步、帳號綁定與刪除資料的說明，請見<a href="privacy.html">隱私說明</a>。</li>
        </ul>
      </section>

      <h2 class="guide-group-title">交流</h2>
      <section class="card guide-section" id="guide-community">
        <h2>正在翻譯的詩歌、討論區與站內信</h2>
        <ul>
          <li><strong>正在翻譯的詩歌</strong>：登入後可在<a href="#/mine">我的詩歌</a>勾選「公開到『正在翻譯的詩歌』」（預設為私人）。設為公開後會先顯示「審核中，通過後公開」，經管理員審核通過才會出現在<a href="#/public">正在翻譯的詩歌</a>；若未通過，也會顯示備註。通過後，大家可依編號、標題、方向、狀態搜尋與排序，查看唯讀中英對照、複製、截圖、分享、前往討論或寫信給譯者。</li>
          <li><strong>公開討論區</strong>：免登入即可瀏覽<a href="#/forum">討論區</a>；登入後可發表討論或提問、連結公開詩歌、分層回覆（最多縮排 4 層）、編輯／刪除自己的內容或檢舉。內文支援安全的基本 Markdown（<code>**粗體**</code>、<code>*斜體*</code>、<code>\`程式碼\`</code>、<code>&gt; 引言</code>、<code>- 清單</code>與 <code>https://</code> 連結）。</li>
          <li><strong>站內信</strong>：登入後，頁首名字旁邊會常駐顯示站內信未讀數（0 為淡色，有未讀為紅底），點擊即可開啟<a href="#/inbox">站內信</a>。也可在「正在翻譯的詩歌」或「討論區」點譯者旁的信封圖示寫信；對話內可封鎖／解除封鎖或檢舉。</li>
        </ul>
      </section>

      <h2 class="guide-group-title">查詢</h2>
      <section class="card guide-section" id="guide-search">
        <h2>搜尋</h2>
        <p>在<a href="#/search">搜尋頁</a>可跨全站詩歌逐行查找中英文用詞，標題相符的詩歌也會列在上方。查詢改為向伺服器即時搜尋，開啟頁面時不必再整包下載大型對照檔。</p>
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

      <section class="card guide-section" id="guide-bible">
        <h2>恢復本經文</h2>
        <ul>
          <li>在<a href="#/bible">恢復本頁</a>可從下拉選單選擇書卷與章節，並排閱讀中英文恢復本經文。</li>
          <li>書卷依舊約與新約正典順序排列；從翻譯依據連結點入時會直接定位並反白該節經文。</li>
        </ul>
      </section>

      <h2 class="guide-group-title">工具</h2>
      <section class="card guide-section" id="guide-rhyme">
        <h2>韻腳</h2>
        <ol>
          <li><strong>主恢復詩歌常用韻腳</strong>：在<a href="#/rhyme">韻腳頁</a>先依韻部瀏覽或搜尋，字旁的數字代表該字在主恢復詩歌本裏作為韻腳出現的次數，顏色越深表示越常用。</li>
          <li><strong>一般韻腳檢索</strong>：若需要更多押韻候選字詞，切換至「一般韻腳檢索」，可直接輸入字詞按「查韻腳」，或依<strong>介音、韻母、聲調、聲母、字數、雙押</strong>條件篩選。</li>
          <li><strong>外部工具</strong>：如需更進階的多重條件查詢，頁內也提供連結可前往「韻腳大師」。</li>
        </ol>
      </section>

      <section class="card guide-section" id="guide-counter">
        <h2>字數／音節計算器</h2>
        <ul>
          <li>在<a href="#/counter">字數／音節頁</a>貼上中文或英文歌詞，即可逐行計算。</li>
          <li>中文僅計算<strong>漢字</strong>（自動忽略標點與空白）；英文音節為自動估算，字數與音節不符的行會以底色標示。</li>
        </ul>
      </section>

      <h2 class="guide-group-title">其他</h2>
      <section class="card guide-section" id="guide-version">
        <h2>版本與更新</h2>
        <p>頁尾會顯示目前版本號，點選可進入<a href="#/changelog">更新紀錄頁</a>查看歷次異動。當網站發佈新版本時，畫面右下角會出現「網站已更新到新版本」提示，點選「重新整理」即可套用最新版。</p>
      </section>

      <section class="card guide-section" id="guide-admin">
        <h2>後台</h2>
        <p>站內後台已做進網站（<a href="#/admin">#/admin</a>）。管理員以 Google 帳號登入後，可從頁首名字旁的「後台」進入，管理公告、投稿審核、會員、翻譯專案、交流區、站內信、檢舉與操作紀錄，不必再經過 Cloudflare 登入頁。一般使用者不會看到後台內容；公開網站仍完整提供詩歌初譯、語料搜尋、目錄、韻腳、經文與計算工具。</p>
      </section>

    `;
  }

  if (typeof window !== 'undefined' && !window.__hymnBrandResizeBound) {
    window.__hymnBrandResizeBound = true;
    window.addEventListener('resize', () => {
      try { syncBrandName(); } catch (_) {}
    });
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
    getGuideGroups,
    getGuideSectionsHtml
  };
})();
