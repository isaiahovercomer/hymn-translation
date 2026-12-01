#!/usr/bin/env python3
"""Build static JSON/Markdown data files for 「主恢復詩歌翻譯」 from corpus exports."""

from __future__ import annotations

import json
import os
import shutil
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

MAX_FILE_BYTES = 45 * 1024 * 1024  # 45 MB

# Characters to strip everywhere in all output (including lyrics and Bible text)
STRIP_CHARS = "✝✞✟†☦✠⛪☧☨☩"
STRIP_TABLE = str.maketrans("", "", STRIP_CHARS)

# Recovery Version (恢復本) 66 Bible books: code -> (zh_short, zh_full, en_name)
BIBLE_BOOKS: dict[str, tuple[str, str, str]] = {
    "Gen": ("創", "創世記", "Genesis"),
    "Exod": ("出", "出埃及記", "Exodus"),
    "Lev": ("利", "利未記", "Leviticus"),
    "Num": ("民", "民數記", "Numbers"),
    "Deut": ("申", "申命記", "Deuteronomy"),
    "Josh": ("書", "約書亞記", "Joshua"),
    "Judg": ("士", "士師記", "Judges"),
    "Ruth": ("得", "路得記", "Ruth"),
    "1Sam": ("撒上", "撒母耳記上", "1 Samuel"),
    "2Sam": ("撒下", "撒母耳記下", "2 Samuel"),
    "1Kgs": ("王上", "列王紀上", "1 Kings"),
    "2Kgs": ("王下", "列王紀下", "2 Kings"),
    "1Chr": ("代上", "歷代志上", "1 Chronicles"),
    "2Chr": ("代下", "歷代志下", "2 Chronicles"),
    "Ezra": ("拉", "以斯拉記", "Ezra"),
    "Neh": ("尼", "尼希米記", "Nehemiah"),
    "Esth": ("斯", "以斯帖記", "Esther"),
    "Job": ("伯", "約伯記", "Job"),
    "Ps": ("詩", "詩篇", "Psalms"),
    "Prov": ("箴", "箴言", "Proverbs"),
    "Eccl": ("傳", "傳道書", "Ecclesiastes"),
    "Song": ("歌", "雅歌", "Song of Songs"),
    "Isa": ("賽", "以賽亞書", "Isaiah"),
    "Jer": ("耶", "耶利米書", "Jeremiah"),
    "Lam": ("哀", "耶利米哀歌", "Lamentations"),
    "Ezek": ("結", "以西結書", "Ezekiel"),
    "Dan": ("但", "但以理書", "Daniel"),
    "Hos": ("何", "何西阿書", "Hosea"),
    "Joel": ("珥", "約珥書", "Joel"),
    "Amos": ("摩", "阿摩司書", "Amos"),
    "Obad": ("俄", "俄巴底亞書", "Obadiah"),
    "Jonah": ("拿", "約拿書", "Jonah"),
    "Mic": ("彌", "彌迦書", "Micah"),
    "Nah": ("鴻", "那鴻書", "Nahum"),
    "Hab": ("哈", "哈巴谷書", "Habakkuk"),
    "Zeph": ("番", "西番雅書", "Zephaniah"),
    "Hag": ("該", "哈該書", "Haggai"),
    "Zech": ("亞", "撒迦利亞書", "Zechariah"),
    "Mal": ("瑪", "瑪拉基書", "Malachi"),
    "Matt": ("太", "馬太福音", "Matthew"),
    "Mark": ("可", "馬可福音", "Mark"),
    "Luke": ("路", "路加福音", "Luke"),
    "John": ("約", "約翰福音", "John"),
    "Acts": ("徒", "使徒行傳", "Acts"),
    "Rom": ("羅", "羅馬書", "Romans"),
    "1Cor": ("林前", "哥林多前書", "1 Corinthians"),
    "2Cor": ("林後", "哥林多後書", "2 Corinthians"),
    "Gal": ("加", "加拉太書", "Galatians"),
    "Eph": ("弗", "以弗所書", "Ephesians"),
    "Phil": ("腓", "腓立比書", "Philippians"),
    "Col": ("西", "歌羅西書", "Colossians"),
    "1Thess": ("帖前", "帖撒羅尼迦前書", "1 Thessalonians"),
    "2Thess": ("帖後", "帖撒羅尼迦後書", "2 Thessalonians"),
    "1Tim": ("提前", "提摩太前書", "1 Timothy"),
    "2Tim": ("提後", "提摩太後書", "2 Timothy"),
    "Titus": ("多", "提多書", "Titus"),
    "Phlm": ("門", "腓利門書", "Philemon"),
    "Heb": ("來", "希伯來書", "Hebrews"),
    "Jas": ("雅", "雅各書", "James"),
    "1Pet": ("彼前", "彼得前書", "1 Peter"),
    "2Pet": ("彼後", "彼得後書", "2 Peter"),
    "1John": ("約壹", "約翰一書", "1 John"),
    "2John": ("約貳", "約翰二書", "2 John"),
    "3John": ("約參", "約翰三書", "3 John"),
    "Jude": ("猶", "猶大書", "Jude"),
    "Rev": ("啟", "啟示錄", "Revelation"),
}

HANDBOOKS: list[tuple[str, str, str, str]] = [
    ("style", "中文詩歌寫法手冊", "style.md", "STYLE_HANDBOOK.md"),
    ("anti-translationese", "去除翻譯腔手冊", "anti-translationese.md", "ANTI_TRANSLATIONESE.md"),
    ("english-style", "英文詩歌寫法手冊", "english-style.md", "ENGLISH_HYMN_STYLE.md"),
    ("isaiah-principles", "Isaiah 翻譯原則", "isaiah-principles.md", "ISAIAH_PRINCIPLES.md"),
]


def strip_forbidden(value: Any) -> Any:
    """Recursively strip forbidden symbol characters from strings."""
    if isinstance(value, str):
        return value.translate(STRIP_TABLE)
    if isinstance(value, list):
        return [strip_forbidden(v) for v in value]
    if isinstance(value, dict):
        return {k: strip_forbidden(v) for k, v in value.items()}
    return value


def normalize_editorial_text(text: str | None) -> str | None:
    """Apply editorial normalization (annotation notes & handbooks only) + strip forbidden chars."""
    if text is None:
        return None
    return (text.replace("裡", "裏").replace("什麼", "甚麼")
            .replace("借著", "藉著").replace("借着", "藉著").replace("藉着", "藉著")
            .translate(STRIP_TABLE))


def count_cjk(text: str | None) -> int:
    """Count CJK Unified Ideographs (U+3400-U+9FFF and U+F900-U+FAFF)."""
    if not text:
        return 0
    return sum(
        1
        for ch in text
        if ("\u3400" <= ch <= "\u9fff") or ("\uf900" <= ch <= "\ufaff")
    )


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def load_jsonl(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
    return rows


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    cleaned = strip_forbidden(data)
    text = json.dumps(cleaned, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text, encoding="utf-8")


def parse_lines_json(raw: Any) -> list[str]:
    if not raw:
        return []
    if isinstance(raw, list):
        return [str(x) for x in raw]
    if isinstance(raw, str):
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [str(x) for x in parsed]
    return []


def build() -> int:
    export_dir = Path(os.environ.get("CORPUS_EXPORT", "/workspace/daniel/corpus/export"))
    corpus_dir = Path(os.environ.get("CORPUS_DIR", "/workspace/daniel/corpus"))
    repo_root = Path(__file__).resolve().parent.parent
    data_dir = repo_root / "data"
    private_env = os.environ.get("PRIVATE_DIR")
    private_dir = Path(private_env) if private_env else repo_root / ".private"
    if not private_dir.is_absolute():
        private_dir = repo_root / private_dir

    # Delete and recreate ./data/
    if data_dir.exists():
        shutil.rmtree(data_dir)
    data_dir.mkdir(parents=True, exist_ok=True)

    # Read inputs
    manifest = load_json(export_dir / "manifest.json")
    hymns = load_json(export_dir / "hymns.json")
    stanzas = load_json(export_dir / "stanzas.json")
    pairs = load_jsonl(export_dir / "pairs.jsonl")
    pairs_extra = load_json(export_dir / "pairs_extra.json")
    isaiah_pairs = load_json(export_dir / "isaiah_pairs.json")
    # Isaiah's own blog translations (confirmed his, or official lyrics he posted); not_his rows excluded.
    corpus_dir = Path(os.environ.get("CORPUS_DIR", str(export_dir.parent)))
    blog_path = corpus_dir / "isaiah_blog_pairs.jsonl"
    blog_pairs = [r for r in load_jsonl(blog_path) if r.get("authorship") in ("confirmed_his", "official_lyrics")] if blog_path.exists() else []
    for r in blog_pairs:
        r.setdefault("source", "Isaiah 部落格")
        if r.get("zh_id") and not str(r["zh_id"]).startswith("isaiah/"):
            r["zh_id"] = "isaiah/blog/" + str(r["zh_id"])
    isaiah_pairs = list(isaiah_pairs) + blog_pairs
    annotations = load_json(export_dir / "annotations.json")
    rhymes = load_json(export_dir / "rhymes.json")
    verses = load_jsonl(export_dir / "verses.jsonl")

    # Group stanzas and annotations by en_id (preserving original file order)
    stanzas_by_hymn: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for st in stanzas:
        stanzas_by_hymn[st["en_id"]].append(st)

    ann_by_hymn: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for ann in annotations:
        ann_by_hymn[ann["en_id"]].append(ann)

    # 1. data/meta.json
    tz_taipei = timezone(timedelta(hours=8))
    generated_at = datetime.now(tz_taipei).isoformat(timespec="seconds")
    counts = {
        "hymns": len(hymns),
        "stanzas": len(stanzas),
        "pairs": len(pairs),
        "pairs_extra": len(pairs_extra),
        "isaiah_pairs": len(isaiah_pairs),
        "annotations": len(annotations),
        "rhymes": len(rhymes),
        "verses": len(verses),
    }
    write_json(
        data_dir / "meta.json",
        {
            "built_at": manifest.get("built_at"),
            "generated_at": generated_at,
            "counts": counts,
        },
    )

    # 2. data/hymns.json & 4. data/hymn/<key>.json
    hymn_index: dict[str, int] = {}
    hymn_rows: list[list[Any]] = []
    hymn_dir = data_dir / "hymn"
    hymn_dir.mkdir(parents=True, exist_ok=True)

    for idx, h in enumerate(hymns):
        en_id = h["en_id"]
        zh_id = h.get("zh_id")
        key = en_id.replace("/", "_")
        hymn_index[en_id] = idx

        zh_title = h.get("zh_title_norm") or h.get("zh_title") or ""
        h_stanzas = stanzas_by_hymn.get(en_id, [])
        h_anns = ann_by_hymn.get(en_id, [])

        hymn_rows.append(
            [
                key,
                en_id,
                zh_id,
                h.get("en_title"),
                zh_title,
                h.get("meter"),
                h.get("category"),
                h.get("direction"),
                h.get("en_url"),
                h.get("zh_url"),
                h.get("en_lyrics_credit"),
                h.get("zh_lyrics_credit"),
                len(h_stanzas),
                len(h_anns),
            ]
        )

        # Build per-hymn stanzas
        stanza_objs: list[dict[str, Any]] = []
        for st in h_stanzas:
            en_lines = parse_lines_json(st.get("en_lines_json"))
            zh_lines = parse_lines_json(st.get("zh_lines_norm_json"))
            if not zh_lines:
                zh_lines = parse_lines_json(st.get("zh_lines_json"))
            stanza_objs.append(
                {
                    "s": st.get("stanza"),
                    "aligned": st.get("aligned", 0),
                    "en": en_lines,
                    "zh": zh_lines,
                }
            )

        # Build per-hymn annotations
        ann_objs: list[dict[str, Any]] = []
        for ann in h_anns:
            obj: dict[str, Any] = {
                "s": ann.get("stanza"),
                "k": ann.get("kind"),
                "en": ann.get("en"),
                "zh": ann.get("zh"),
                "note": normalize_editorial_text(ann.get("note")),
            }
            raw_json = ann.get("raw_json")
            if isinstance(raw_json, str) and raw_json:
                try:
                    raw_obj = json.loads(raw_json)
                except json.JSONDecodeError:
                    raw_obj = None
            elif isinstance(raw_json, dict):
                raw_obj = raw_json
            else:
                raw_obj = None
            if isinstance(raw_obj, dict) and raw_obj.get("ref") is not None:
                obj["ref"] = raw_obj["ref"]
            ann_objs.append(obj)

        write_json(
            hymn_dir / f"{key}.json",
            {
                "key": key,
                "en_id": en_id,
                "zh_id": zh_id,
                "stanzas": stanza_objs,
                "ann": ann_objs,
            },
        )

    write_json(
        data_dir / "hymns.json",
        {
            "fields": [
                "key",
                "en_id",
                "zh_id",
                "en_title",
                "zh_title",
                "meter",
                "category",
                "direction",
                "en_url",
                "zh_url",
                "en_credit",
                "zh_credit",
                "n_stanzas",
                "n_ann",
            ],
            "rows": hymn_rows,
        },
    )

    # 3. data/lines.json
    line_rows: list[list[Any]] = []
    for row in pairs:
        h_idx = hymn_index.get(row.get("en_id"))
        if h_idx is None:
            continue
        zh_text = row.get("zh_norm") or row.get("zh") or ""
        es = row.get("en_syllables")
        zc = row.get("zh_chars")
        if zc is None:
            zc = count_cjk(zh_text)
        line_rows.append(
            [
                h_idx,
                row.get("stanza"),
                row.get("line_no"),
                row.get("en"),
                zh_text,
                es,
                zc,
                "p",
            ]
        )

    for row in pairs_extra:
        h_idx = hymn_index.get(row.get("en_id"))
        if h_idx is None:
            continue
        zh_text = row.get("zh_norm") or row.get("zh") or ""
        es = row.get("en_syllables")
        zc = row.get("zh_chars")
        if zc is None:
            zc = count_cjk(zh_text)
        conf = row.get("confidence") or ""
        line_rows.append(
            [
                h_idx,
                row.get("stanza"),
                row.get("line_no"),
                row.get("en"),
                zh_text,
                es,
                zc,
                f"x:{conf}",
            ]
        )

    write_json(
        data_dir / "lines.json",
        {
            "fields": ["h", "s", "n", "en", "zh", "es", "zc", "src"],
            "rows": line_rows,
        },
    )

    # 5. PRIVATE_DIR/isaiah.json
    isaiah_stanza_order: dict[tuple[str, str], int] = {}
    stanza_counters: dict[str, int] = defaultdict(int)
    for row in isaiah_pairs:
        z_id = row.get("zh_id") or ""
        st_name = str(row.get("stanza") or "")
        pair_key = (z_id, st_name)
        if pair_key not in isaiah_stanza_order:
            isaiah_stanza_order[pair_key] = stanza_counters[z_id]
            stanza_counters[z_id] += 1

    sorted_isaiah = sorted(
        isaiah_pairs,
        key=lambda r: (
            r.get("zh_id") or "",
            isaiah_stanza_order[(r.get("zh_id") or "", str(r.get("stanza") or ""))],
            r.get("line_no") if r.get("line_no") is not None else 0,
        ),
    )

    isaiah_rows: list[list[Any]] = []
    for row in sorted_isaiah:
        zh_text = row.get("zh") or ""
        zc = row.get("zh_chars")
        if zc is None:
            zc = count_cjk(zh_text)
        isaiah_rows.append(
            [
                row.get("en_id"),
                row.get("zh_id"),
                row.get("en_title"),
                row.get("zh_title"),
                row.get("source"),
                row.get("stanza"),
                row.get("line_no"),
                row.get("en"),
                zh_text,
                row.get("en_syllables"),
                zc,
            ]
        )

    write_json(
        private_dir / "isaiah.json",
        {
            "fields": [
                "en_id",
                "zh_id",
                "en_title",
                "zh_title",
                "source",
                "stanza",
                "line_no",
                "en",
                "zh",
                "es",
                "zc",
            ],
            "rows": isaiah_rows,
        },
    )

    # 6. data/rhymes.json
    rhyme_groups: list[dict[str, Any]] = []
    group_map: dict[str, dict[str, Any]] = {}
    sub_maps: dict[str, dict[str, dict[str, Any]]] = {}

    for row in rhymes:
        sheet = row.get("sheet") or ""
        rhyme = row.get("rhyme") or ""
        word = row.get("word") or ""
        cnt = "" if row.get("count") is None else str(row["count"])

        if sheet not in group_map:
            grp = {"g": sheet, "subs": []}
            group_map[sheet] = grp
            sub_maps[sheet] = {}
            rhyme_groups.append(grp)

        if rhyme not in sub_maps[sheet]:
            sub = {"r": rhyme, "words": []}
            sub_maps[sheet][rhyme] = sub
            group_map[sheet]["subs"].append(sub)

        sub_maps[sheet][rhyme]["words"].append([word, cnt])

    write_json(data_dir / "rhymes.json", {"groups": rhyme_groups})
    write_json(private_dir / "rhymes.json", {"groups": rhyme_groups})

    # 7. data/bible/books.json & 8. data/bible/<book>.json
    bible_dir = data_dir / "bible"
    bible_dir.mkdir(parents=True, exist_ok=True)

    book_order: list[str] = []
    book_testament: dict[str, str] = {}
    book_max_ch: dict[str, int] = {}
    book_chapters: dict[str, dict[str, list[list[Any]]]] = {}

    for v in verses:
        book = v["book"]
        ch = int(v["chapter"])
        vs = v["verse"]
        if book not in book_chapters:
            book_order.append(book)
            book_testament[book] = v.get("testament") or ""
            book_max_ch[book] = ch
            book_chapters[book] = {}
        elif ch > book_max_ch[book]:
            book_max_ch[book] = ch

        ch_key = str(ch)
        if ch_key not in book_chapters[book]:
            book_chapters[book][ch_key] = []
        book_chapters[book][ch_key].append([vs, v.get("en"), v.get("zh")])

    books_meta: list[dict[str, Any]] = []
    for book in book_order:
        if book not in BIBLE_BOOKS:
            raise ValueError(f"Unknown Bible book code: {book!r}")
        zh_short, zh_full, en_name = BIBLE_BOOKS[book]
        books_meta.append(
            {
                "b": book,
                "t": book_testament[book],
                "zh": zh_short,
                "zhFull": zh_full,
                "en": en_name,
                "chapters": book_max_ch[book],
            }
        )
        write_json(
            bible_dir / f"{book}.json",
            {"b": book, "c": book_chapters[book]},
        )

    write_json(bible_dir / "books.json", books_meta)

    # 9. PRIVATE_DIR/handbooks/<name>.md & PRIVATE_DIR/handbooks/index.json
    handbooks_dir = private_dir / "handbooks"
    handbooks_dir.mkdir(parents=True, exist_ok=True)
    handbook_index: list[dict[str, str]] = []

    for hb_id, title, out_name, src_name in HANDBOOKS:
        src_path = corpus_dir / src_name
        raw_md = src_path.read_text(encoding="utf-8")
        cleaned_md = normalize_editorial_text(raw_md) or ""
        (handbooks_dir / out_name).write_text(cleaned_md, encoding="utf-8")
        handbook_index.append({"id": hb_id, "title": title, "file": out_name})

    write_json(handbooks_dir / "index.json", handbook_index)

    # 10. data/rhyme_general/ (rebuilt after data/ was recreated)
    import subprocess

    rhyme_script = repo_root / "scripts" / "build_rhyme_general.py"
    if rhyme_script.exists():
        rc = subprocess.call([sys.executable, str(rhyme_script)], cwd=str(repo_root))
        if rc != 0:
            print("ERROR: build_rhyme_general.py failed", file=sys.stderr)
            return 1

    # 11. data/stats.json (public corpus counts only; no private content)
    support_dir = data_dir / "rhyme_general"
    general_rhyme_total = 0
    general_rhyme_index = support_dir / "index.json"
    if general_rhyme_index.exists():
        general_index = load_json(general_rhyme_index)
        for entry in general_index.get("keys", []):
            if isinstance(entry, dict):
                general_rhyme_total += int(entry.get("count") or 0)

    handbook_source_count = sum(
        1 for _, _, _, src_name in HANDBOOKS if (corpus_dir / src_name).is_file()
    )
    annotated_hymn_count = len(ann_by_hymn)

    zh = "zh-Hant"
    stats_sources = [
        {
            "id": "hymnal-net",
            "name": {zh: "hymnal.net 詩歌語料", "en": "hymnal.net hymn corpus"},
            "counts": [
                {"key": "hymns", "label": {zh: "詩歌", "en": "Hymns"}, "value": counts["hymns"], "unit": {zh: "首", "en": "hymns"}},
                {"key": "stanzas", "label": {zh: "詩節", "en": "Stanzas"}, "value": counts["stanzas"], "unit": {zh: "節", "en": "stanzas"}},
                {"key": "pairs", "label": {zh: "逐行對齊", "en": "Aligned pairs"}, "value": counts["pairs"], "unit": {zh: "對", "en": "pairs"}},
                {"key": "pairs_extra", "label": {zh: "補充對齊", "en": "Additional aligned pairs"}, "value": counts["pairs_extra"], "unit": {zh: "對", "en": "pairs"}},
                {"key": "annotations", "label": {zh: "翻譯註解", "en": "Annotations"}, "value": counts["annotations"], "unit": {zh: "筆", "en": "entries"}},
                {"key": "hymns_with_annotations", "label": {zh: "已註解詩歌", "en": "Hymns with annotations"}, "value": annotated_hymn_count, "unit": {zh: "首", "en": "hymns"}},
            ],
        },
        {
            "id": "isaiah",
            "name": {zh: "Isaiah 定稿譯文", "en": "Isaiah finalized translations"},
            "counts": [
                {"key": "isaiah_pairs", "label": {zh: "定稿對譯", "en": "Finalized pairs"}, "value": counts["isaiah_pairs"], "unit": {zh: "對", "en": "pairs"}},
            ],
        },
        {
            "id": "recovery-version",
            "name": {zh: "恢復本經文", "en": "Recovery Version"},
            "counts": [
                {"key": "verses", "label": {zh: "經節", "en": "Verses"}, "value": counts["verses"], "unit": {zh: "節", "en": "verses"}},
            ],
        },
        {
            "id": "hymn-rhymes",
            "name": {zh: "主恢復詩歌常用韻腳表", "en": "Hymn common rhyme table"},
            "counts": [
                {"key": "rhymes", "label": {zh: "韻腳詞條", "en": "Rhyme entries"}, "value": counts["rhymes"], "unit": {zh: "筆", "en": "entries"}},
            ],
        },
        {
            "id": "general-rhymes",
            "name": {zh: "一般華語韻腳", "en": "General Mandarin rhymes"},
            "counts": [
                {"key": "general_rhymes", "label": {zh: "字詞", "en": "Terms"}, "value": general_rhyme_total, "unit": {zh: "筆", "en": "entries"}},
            ],
        },
        {
            "id": "handbooks",
            "name": {zh: "私人翻譯手冊", "en": "Private translation handbooks"},
            "counts": [
                {"key": "handbooks", "label": {zh: "手冊", "en": "Handbooks"}, "value": handbook_source_count, "unit": {zh: "份", "en": "handbooks"}},
            ],
        },
    ]

    write_json(
        data_dir / "stats.json",
        {
            "built_at": manifest.get("built_at") or generated_at,
            "sources": stats_sources,
        },
    )

    # Summary & file size validation
    total_size = 0
    file_count = 0
    largest_size = 0
    largest_path: Path | None = None
    oversized: list[tuple[Path, int]] = []

    for p in data_dir.rglob("*"):
        if p.is_file():
            sz = p.stat().st_size
            total_size += sz
            file_count += 1
            if sz > largest_size:
                largest_size = sz
                largest_path = p
            if sz > MAX_FILE_BYTES:
                oversized.append((p, sz))

    print("=== Build Summary ===")
    print(f"Counts: {json.dumps(counts, ensure_ascii=False)}")
    print(
        f"Derived: lines={len(line_rows)}, hymn_files={len(hymn_rows)}, "
        f"bible_books={len(books_meta)}, handbooks={len(handbook_index)}, total_files={file_count}"
    )
    print(f"Total size of data/: {total_size:,} bytes ({total_size / (1024 * 1024):.2f} MB)")
    if largest_path is not None:
        rel = largest_path.relative_to(repo_root)
        print(
            f"Largest file: {rel} — {largest_size:,} bytes ({largest_size / (1024 * 1024):.2f} MB)"
        )

    if oversized:
        for p, sz in oversized:
            print(
                f"ERROR: {p.relative_to(repo_root)} exceeds 45 MB ({sz:,} bytes)",
                file=sys.stderr,
            )
        return 1

    # 7. PRIVATE_DIR/official.json: hymnal.net official line pairs for Worker retrieval
    #    (ranked below Isaiah's own lines). rows: [en, zh(裏-normalized), title, en_id, direction]
    off_rows = []
    titles = {(h.get("en_id"), h.get("zh_id")): (h.get("zh_title") or h.get("en_title") or "") for h in hymns}
    for r in pairs:
        en, zh = (r.get("en") or "").strip(), (r.get("zh_norm") or r.get("zh") or "").strip()
        if en and zh:
            off_rows.append([en, zh, titles.get((r.get("en_id"), r.get("zh_id")), ""), r.get("en_id"), r.get("direction") or "unknown"])
    write_json(private_dir / "official.json", {"fields": ["en", "zh", "title", "en_id", "direction"], "rows": off_rows})
    print(f"official.json: {len(off_rows)} official line pairs")
    # 6. PRIVATE_DIR/lexicon.json: short RV term pairs only (no note/outline text). Worker-side only.
    lex_path = corpus_dir / "rv_notes" / "lexicon.jsonl"
    if lex_path.exists():
        lex_rows = []
        for r in load_jsonl(lex_path):
            zh, en = (r.get("zh_norm") or r.get("zh") or "").strip(), (r.get("en") or "").strip()
            if 2 <= len(zh) <= 16 and 2 <= len(en) <= 60:
                lex_rows.append([zh, en, int(r.get("count") or r.get("count_notes") or 0)])
        lex_rows.sort(key=lambda x: -x[2])
        write_json(private_dir / "lexicon.json", {"fields": ["zh", "en", "count"], "rows": lex_rows})
        print(f"lexicon.json: {len(lex_rows)} term pairs")
    print(f"isaiah rows incl. blog: {len(isaiah_pairs)} (blog {len(blog_pairs)})")
    return 0


if __name__ == "__main__":
    sys.exit(build())
