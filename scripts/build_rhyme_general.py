#!/usr/bin/env python3
"""Build the general (non-hymn) rhyme dictionary 「一般韻腳檢索」 from McBopomofo data."""

from __future__ import annotations

import json
import os
import shutil
import sys
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

MAX_FILE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_ROWS_PER_KEY = 6000

STRIP_CHARS = "✝✞✟†☦✠⛪☧☨☩"
STRIP_TABLE = str.maketrans("", "", STRIP_CHARS)

INITIALS = list("ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙ")
MEDIALS = list("ㄧㄨㄩ")
FINALS = list("ㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦ")
INITIAL_SET = set(INITIALS)
MEDIAL_SET = set(MEDIALS)
FINAL_SET = set(FINALS)
TONE_MARKS = {"ˊ": "2", "ˇ": "3", "ˋ": "4", "˙": "5"}

ALLOWED_CHARSETS = {"big5", "big5e", "big5-hkscs"}

SOURCE = "McBopomofo（小麥注音輸入法）詞庫資料，MIT 授權"
SOURCE_URL = "https://github.com/openvanilla/McBopomofo"
LICENSE = "MIT"


def strip_forbidden(value: Any) -> Any:
    if isinstance(value, str):
        return (value.replace("什麼", "甚麼").replace("借著", "藉著")
                .replace("借着", "藉著").replace("藉着", "藉著").translate(STRIP_TABLE))
    if isinstance(value, list):
        return [strip_forbidden(v) for v in value]
    if isinstance(value, dict):
        return {k: strip_forbidden(v) for k, v in value.items()}
    return value


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    cleaned = strip_forbidden(data)
    text = json.dumps(cleaned, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text, encoding="utf-8")


def parse_syllable(syllable: str) -> tuple[str, str, str, str]:
    """Split a zhuyin syllable into (initial, medial, final, tone)."""
    s = syllable
    tone = "1"
    if s.startswith("˙"):
        tone = "5"
        s = s[1:]
    elif s.endswith("˙"):
        tone = "5"
        s = s[:-1]
    elif s and s[-1] in TONE_MARKS:
        tone = TONE_MARKS[s[-1]]
        s = s[:-1]

    initial = ""
    if s and s[0] in INITIAL_SET:
        initial = s[0]
        s = s[1:]

    medial = ""
    if s and s[0] in MEDIAL_SET:
        medial = s[0]
        s = s[1:]

    final = s
    return initial, medial, final, tone


def rhyme_key(syllable: str) -> str:
    _initial, medial, final, _tone = parse_syllable(syllable)
    key = medial + final
    return key if key else "ㄭ"


def load_allowed(path: Path) -> tuple[set[str], list[tuple[str, str]]]:
    allowed: set[str] = set()
    singles: list[tuple[str, str]] = []
    seen: set[tuple[str, str]] = set()
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line.strip():
                continue
            parts = line.split()
            if len(parts) < 2 or parts[-1] not in ALLOWED_CHARSETS:
                continue
            char = parts[0]
            if len(char) != 1:
                continue
            reading = parts[1]
            allowed.add(char)
            pair = (char, reading)
            if pair not in seen:
                seen.add(pair)
                singles.append(pair)
    return allowed, singles


def load_phrases(path: Path, allowed: set[str]) -> list[tuple[str, str]]:
    phrases: list[tuple[str, str]] = []
    seen: set[tuple[str, str]] = set()
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line.strip():
                continue
            parts = line.split()
            if len(parts) < 3:
                continue
            word = parts[0]
            syllables = parts[1:]
            if not (2 <= len(word) <= 6):
                continue
            if len(syllables) != len(word):
                continue
            if any(ch not in allowed for ch in word):
                continue
            reading = " ".join(syllables)
            pair = (word, reading)
            if pair not in seen:
                seen.add(pair)
                phrases.append(pair)
    return phrases


def load_occurrences(path: Path) -> dict[str, int]:
    occ: dict[str, int] = {}
    if not path.exists():
        return occ
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            parts = line.split()
            if len(parts) != 2:
                continue
            key, count = parts
            try:
                occ[key] = int(count)
            except ValueError:
                continue
    return occ


def build() -> int:
    repo_root = Path(__file__).resolve().parent.parent
    src_env = os.environ.get("RHYME_SRC")
    src_dir = Path(src_env) if src_env else repo_root / ".rhyme-src"
    if not src_dir.is_absolute():
        src_dir = repo_root / src_dir
    out_dir = repo_root / "data" / "rhyme_general"

    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    allowed, singles = load_allowed(src_dir / "BPMFBase.txt")
    phrases = load_phrases(src_dir / "BPMFMappings.txt", allowed)
    occ = load_occurrences(src_dir / "phrase.occ")

    rows_by_key: dict[str, dict[tuple[str, str], int]] = defaultdict(dict)

    for word, reading in singles:
        word = word.translate(STRIP_TABLE)
        if not word:
            continue
        key = rhyme_key(reading)
        rows_by_key[key][(word, reading)] = occ.get(word, 0)

    for word, reading in phrases:
        word = word.translate(STRIP_TABLE)
        if not word:
            continue
        key = rhyme_key(reading.split()[-1])
        rows_by_key[key][(word, reading)] = occ.get(word, 0)

    keys_meta: list[dict[str, Any]] = []
    total_size = 0
    largest_size = 0
    largest_name = ""
    oversized: list[tuple[str, int]] = []

    for key in sorted(rows_by_key):
        rows = [
            [word, reading, freq]
            for (word, reading), freq in rows_by_key[key].items()
        ]
        rows.sort(key=lambda r: (r[0], r[1]))
        rows.sort(key=lambda r: (-r[2], len(r[0])))

        if len(rows) > MAX_ROWS_PER_KEY:
            selected = rows[:MAX_ROWS_PER_KEY]
            selected_pairs = {(r[0], r[1]) for r in selected}
            for row in rows:
                if len(row[0]) == 1 and (row[0], row[1]) not in selected_pairs:
                    selected.append(row)
                    selected_pairs.add((row[0], row[1]))
            selected.sort(key=lambda r: (r[0], r[1]))
            selected.sort(key=lambda r: (-r[2], len(r[0])))
            rows = selected

        out_path = out_dir / f"{key}.json"
        write_json(out_path, {"key": key, "rows": rows})

        size = out_path.stat().st_size
        total_size += size
        if size > largest_size:
            largest_size = size
            largest_name = out_path.name
        if size > MAX_FILE_BYTES:
            oversized.append((out_path.name, size))

        keys_meta.append({"key": key, "count": len(rows), "file": f"{key}.json"})
        print(f"{key}: {len(rows)} rows")

    keys_meta.sort(key=lambda k: (-k["count"], k["key"]))

    tz_taipei = timezone(timedelta(hours=8))
    generated_at = datetime.now(tz_taipei).isoformat(timespec="seconds")

    index = {
        "source": SOURCE,
        "source_url": SOURCE_URL,
        "license": LICENSE,
        "generated_at": generated_at,
        "keys": keys_meta,
        "initials": INITIALS,
        "medials": MEDIALS,
        "finals": FINALS,
    }
    index_path = out_dir / "index.json"
    write_json(index_path, index)
    index_size = index_path.stat().st_size
    total_size += index_size
    if index_size > largest_size:
        largest_size = index_size
        largest_name = index_path.name
    if index_size > MAX_FILE_BYTES:
        oversized.append((index_path.name, index_size))

    license_src = src_dir / "LICENSE.txt"
    if license_src.exists():
        shutil.copyfile(license_src, out_dir / "LICENSE-McBopomofo.txt")

    print(f"Keys: {len(keys_meta)}")
    print(f"Total size of data/rhyme_general/: {total_size:,} bytes ({total_size / (1024 * 1024):.2f} MB)")
    if largest_name:
        print(f"Largest file: {largest_name} — {largest_size:,} bytes ({largest_size / (1024 * 1024):.2f} MB)")

    if oversized:
        for name, size in oversized:
            print(f"ERROR: {name} exceeds 5 MB ({size:,} bytes)", file=sys.stderr)
        return 1

    return 0


if __name__ == "__main__":
    sys.exit(build())
