# 主恢復詩歌翻譯與創作平台

中英詩歌逐行對照語料庫靜態網站，供翻譯與創作詩歌時查考用詞、節奏、押韻、恢復本經文與翻譯手冊。

線上網址：<https://isaiahovercomer.github.io/hymn-translation/>

## 主要功能

- **首頁 (`#/`)**：快速搜尋入口、各區塊導覽，以及頁尾依匯出清單自動更新的語料庫統計（`data/stats.json`，含各來源字數／筆數與資料時間）。
- **逐行搜尋 (`#/search`)**：支援中英文片語搜尋（中文忽略標點與空白、英文不分大小寫），可依中文字數、英文音節（精確值或區間）與對齊來源篩選。
- **詩歌目錄與對照頁 (`#/hymns`、`#/hymn/<key>`)**：依編號、標題與翻譯方向篩選，逐節顯示中英對照、字數／音節與可折疊之翻譯註解。
- **Isaiah 定稿譯文 (`#/isaiah`)**：檢視定稿詩歌之中英逐行對照。
- **韻腳表 (`#/rhyme`)**：16 韻部瀏覽與跨部字詞搜尋，標示詩歌本出現頻率。
- **恢復本經文 (`#/bible`)**：支援書卷章節選擇、中英文經節縮寫跳轉（如 `約3:16`、`約三16`、`Rom 8:28`）與單卷書內關鍵詞搜尋。
- **翻譯手冊 (`#/handbook`)**：線上閱讀四份詩歌翻譯參考手冊並附目錄導覽。
- **字數／音節計算器 (`#/counter`)**：即時計算中文字數與英文估算音節，支援旋律音符數比對與英文例外音節自訂。
- **使用教學 (`#/guide`)**：完整說明初譯流程、搜尋運算子、韻腳查詢、經文跳轉、字數計算、主題切換、後台與加入主畫面步驟。
- **詩歌初創 (`#/compose`)**：與初譯並列（初譯在前，兩頁上方有頁籤切換）。先定真理範圍（經節出處可直接輸入如 `弗三16-19；約一1-4, 14`，或用書卷／章／節選單加入；另可填想表達的重點、真理參照的詩歌或貼上內容），再選創作類別（經文詩歌一字不改、真理性多節並行、經歷性向主禱告、綜合類），並可填參照架構的詩歌（大本／補充本／Hymns 首數、hymnal.net 或其他網址、直接貼上）、套用曲調（採該首每行字數／音節）、韻律、節數、副歌、韻式與創作語言（中文或英文）。初稿每行顯示字數是否合曲調與經文出處；之後可圈選、鎖定、編輯，再產生第二輪、第三輪。每一輪自動存在本機「我的創作稿」，可複製、下載或送去翻譯。也可「名字作詩歌」：輸入名字（去掉姓），藏頭或嵌在句中，名字意義的找法沿用主恢復寶寶命名大師（`namehymn.js`，規則見 [docs/name-hymn-rules.md](docs/name-hymn-rules.md)）。經文詩歌由伺服器先把經文切段，模型只決定組行與反覆，歌詞一律用恢復本原文。程式在 `compose.js`，呼叫 Worker 的 `POST /api/compose`。
- **詩歌初譯 (`#/`)**：貼上原文或從網址擷取歌詞後產生初譯。若「正在翻譯的詩歌」或「我的詩歌翻譯」裏已有同一首，會先提示「某某某已經在翻譯這首了」，可查看公開版本、仍要自己翻譯或取消。

## PWA 與離線支援

- 網站提供 `manifest.webmanifest` 與 `sw.js`（Service Worker，範圍 `./`），可從手機（iOS Safari／Android Chrome）或電腦版 Chrome／Edge 安裝到主畫面。
- App Shell 與核心語料於安裝時預先快取；其餘 `data/*.json` 採 stale-while-revalidate 執行期快取，看過的頁面與資料在離線時仍可查閱。
- 跨來源請求與 `POST /api/translate` 不會被快取；離線時初譯頁會顯示提示，連線後即可產生初譯。
- `data/stats.json` 與新標題字型一併列入預先快取，離線仍可看到首頁統計與正確字體。
- 發佈新版本時，`scripts/bump_version.py` 會同步更新 `version.json`、`CHANGELOG.md` 與 `sw.js` 的 `VERSION`，前端偵測到新版本會提示重新整理。

## 主題切換

- 頁首提供「系統／淺（紙墨）／深（夜墨）」三段式切換，以 `<html data-theme>` 控制並記憶於 `localStorage`（`hymn-theme`），且在載入 CSS 前即先套用以避免畫面閃爍。
- 背景古文字浮水印以固定圖層置於頁面內容之後（`z-index: 0`，頁首／主要內容／頁尾在其上），淺色主題透明度 0.09、深色 0.11；桌面磚面 700px、手機 520px，只出現在頁首與卡片外緣，不覆蓋卡片文字。

## 字型

- 中文標題與站名使用 **GenWanMin 2 TW SemiBold** 子集，內文改用系統明體／宋體（Songti TC、PMingLiU 等，後備為 Noto Serif TC）；英文標題與站名使用 **Cormorant Garamond 600**（字距 0.02em），英文內文仍為 Georgia。
- 選用理由：實際比較 WenKai、GenWanMin SemiBold／Medium、Noto Serif TC、Cormorant 500／600 與 Cinzel 後，中文以 GenWanMin SemiBold 最古典、最具書卷氣；英文以 Cormorant Garamond 600 最合適（Cinzel 過於碑刻感，WenKai 偏手寫）。字型皆為 OFL，授權與來源見 [CREDITS.md](CREDITS.md)。

## 圖示與分享預覽

- 使用 `favicon.svg`、`favicon.ico`、`icons/favicon-*.png`、`icons/apple-touch-icon.png` 與 `icons/icon-*.png`／`maskable-512.png`。
- `<head>` 包含 Open Graph（`og:*`）與 Twitter Card（`twitter:*`）中繼標籤，指向 `icons/og-image.png`（1200×630）。

## 搜尋運算子

逐行搜尋支援下列語法（可混用）：

| 語法 | 意義 | 範例 |
| --- | --- | --- |
| 空格或 `AND` | 同時包含所有關鍵詞 | `恩典 平安` |
| `OR` 或 `\|` | 包含任一關鍵詞 | `恩典 OR 慈愛` |
| `-詞` 或 `NOT 詞` | 排除關鍵詞 | `恩典 -平安` |
| `"..."` | 完整詞組 | `"the Lord"` |
| `字首*` | 英文前綴查詢 | `grac*` |

## 本機預覽

本網站為純靜態網頁（無建置步驟、無外部相依套件），在專案根目錄執行任意靜態伺服器即可預覽：

```bash
python3 -m http.server 8765
```

接著以瀏覽器開啟 `http://localhost:8765/`。

## 後台 Worker 與私有資料

首頁初譯工具由 `/workspace/hymn-translation-worker` 的 Cloudflare Worker 提供，後台資料（Isaiah 定稿、翻譯手冊、韻腳表）不進這個公開 repo。

- 私有資料來源是本站 `.private/`：`isaiah.json`、`rhymes.json`、`handbooks/`。
- `scripts/refresh.sh` 只會同步這三類檔案到 `/workspace/hymn-translation-worker/private/`，不複製任何密鑰或設定。
- Worker 端 `python3 build_admin.py` 會把私有資料複製到 `public/admin/data/`；該路徑由 Cloudflare Access 保護。
- 部署 Worker（需先同步私有資料並建置後台資料）：

```bash
cd /workspace/hymn-translation-worker
python3 build_admin.py
PATH=/home/box/.local/node22/bin:$PATH npx wrangler deploy
```

### 模型與用量限制

設定值在 Worker 的 `wrangler.toml`：

- 主要模型：`nvidia/nemotron-3-ultra-550b-a55b`
- 備援模型：`minimaxai/minimax-m3.1-flash`
- 速率限制：每個 IP 每分鐘 6 次
- 全域每日上限：300 次
- 每個 IP 每日上限：40 次

## 版本與部署

版本號存於 `version.json`，更新日誌在 `CHANGELOG.md`，由 `scripts/bump_version.py` 維護。

```bash
bash scripts/deploy.sh patch "修正搜尋說明"   # 1.1.0 → 1.1.1
bash scripts/deploy.sh minor "新增功能"       # 1.1.0 → 1.2.0
bash scripts/deploy.sh major "重大改版"       # 1.1.0 → 2.0.0
bash scripts/deploy.sh --current "只發佈目前版本"  # 不升級版本
```

`scripts/deploy.sh` 會依序：升級版本（`--current` 除外）、以 `node --check` 檢查 `app.js`／`config.js`、只暫存網站程式、`data/`、`scripts/`、`version.json`、`CHANGELOG.md`、`README.md`、`.gitignore`（不含 `.prompt_*` 與日誌）、在已安裝時執行 `gitleaks` 掃描、以 `v<版本> <說明>` 提交並推送到 `origin main`。

## 更新資料

資料來源是 `/workspace/daniel/corpus/export/`（由 `export_corpus.py` 產生）。

```bash
bash scripts/refresh.sh                  # 重建 data/ 並推送
bash scripts/refresh.sh --wait <PID>     # 先等註解工作結束、匯出更新後再重建推送
bash scripts/refresh.sh --wait-progress  # 輪詢註解進度，完成後再等匯出更新
```

`--wait-progress` 每 60 秒讀取 `/workspace/daniel/corpus/annot/annotate_all_progress.json`（可用 `ANNOTATION_PROGRESS` 覆寫），直到 `done >= todo` 且 `todo > 0`；若進度檔超過 6 小時未更新就停止等待。完成後最多等 90 分鐘，直到 `CORPUS_EXPORT/manifest.json` 的修改時間不早於完成時間。

資料有變動時，`refresh.sh` 會自動 patch 升版、寫入更新日誌、推送，並同步 `.private/` 到 Worker、重建後台資料及部署 Worker；資料沒有變動就不推送也不部署。

`scripts/build_data.py` 只用 Python 標準函式庫，會把匯出檔轉成 `data/` 裏的小型 JSON（每個檔都小於 45 MB），並依 `export/manifest.json`、實際註解與韻腳資料寫出 `data/stats.json` 供首頁統計使用。

## 來源與聲明

- 歌詞來源：[hymnal.net](https://www.hymnal.net/)（Living Stream Ministry 水流職事站）
- 經文來源：[聖經恢復本](https://www.lsm.org/)（Living Stream Ministry）
- 翻譯註解由 AI 協助產生並經部分檢核，只供翻譯研究參考，非官方定譯。
- 字型、古文字圖像與第三方詞庫授權詳見 [CREDITS.md](CREDITS.md)。
