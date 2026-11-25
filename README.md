# 主恢復詩歌翻譯

中英詩歌逐行對照語料庫靜態網站，供翻譯詩歌時查考用詞、節奏、押韻、恢復本經文與翻譯手冊。

線上網址：<https://isaiahovercomer.github.io/hymn-translation/>

## 主要功能

- **首頁 (`#/`)**：快速搜尋入口、各區塊導覽與語料庫統計。
- **逐行搜尋 (`#/search`)**：支援中英文片語搜尋（中文忽略標點與空白、英文不分大小寫），可依中文字數、英文音節（精確值或區間）與對齊來源篩選。
- **詩歌目錄與對照頁 (`#/hymns`、`#/hymn/<key>`)**：依編號、標題與翻譯方向篩選，逐節顯示中英對照、字數／音節與可折疊之翻譯註解。
- **Isaiah 定稿譯文 (`#/isaiah`)**：檢視定稿詩歌之中英逐行對照。
- **韻腳表 (`#/rhyme`)**：16 韻部瀏覽與跨部字詞搜尋，標示詩歌本出現頻率。
- **恢復本經文 (`#/bible`)**：支援書卷章節選擇、中英文經節縮寫跳轉（如 `約3:16`、`約三16`、`Rom 8:28`）與單卷書內關鍵詞搜尋。
- **翻譯手冊 (`#/handbook`)**：線上閱讀四份詩歌翻譯參考手冊並附目錄導覽。
- **字數／音節計算器 (`#/counter`)**：即時計算中文字數與英文估算音節，支援旋律音符數比對與英文例外音節自訂。

## 本機預覽

本網站為純靜態網頁（無建置步驟、無外部相依套件），在專案根目錄執行任意靜態伺服器即可預覽：

```bash
python3 -m http.server 8765
```

接著以瀏覽器開啟 `http://localhost:8765/`。

## 來源與聲明

- 歌詞來源：[hymnal.net](https://www.hymnal.net/)（Living Stream Ministry 水流職事站）
- 經文來源：[聖經恢復本](https://www.lsm.org/)（Living Stream Ministry）
- 翻譯註解由 AI 協助產生並經部分檢核，只供翻譯研究參考，非官方定譯。

## 更新資料

資料來源是 `/workspace/daniel/corpus/export/`（由 `export_corpus.py` 產生）。

```bash
bash scripts/refresh.sh               # 重建 data/ 並推送
bash scripts/refresh.sh --wait <PID>  # 先等註解工作結束、匯出更新後再重建推送
```

`scripts/build_data.py` 只用 Python 標準函式庫，會把匯出檔轉成 `data/` 裏的小型 JSON（每個檔都小於 45 MB）。
