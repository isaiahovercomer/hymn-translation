#!/usr/bin/env python3
"""Bump the site version and prepend a changelog entry.

Usage: python3 scripts/bump_version.py patch|minor|major "changelog message"
"""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

USAGE = 'Usage: python3 scripts/bump_version.py patch|minor|major "changelog message"'
VALID_PARTS = {"patch", "minor", "major"}


def today_taipei() -> str:
    return datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d")


def bump(version: str, part: str) -> str:
    match = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)", version.strip())
    if not match:
        raise SystemExit(f"Invalid version in version.json: {version!r}")
    major, minor, patch = (int(x) for x in match.groups())
    if part == "major":
        major, minor, patch = major + 1, 0, 0
    elif part == "minor":
        minor, patch = minor + 1, 0
    else:
        patch += 1
    return f"{major}.{minor}.{patch}"


def main() -> int:
    if len(sys.argv) != 3 or sys.argv[1] not in VALID_PARTS:
        print(USAGE, file=sys.stderr)
        return 2

    part = sys.argv[1]
    message = sys.argv[2]

    repo_root = Path(__file__).resolve().parent.parent
    version_path = repo_root / "version.json"
    changelog_path = repo_root / "CHANGELOG.md"
    sw_path = repo_root / "sw.js"

    version_data = json.loads(version_path.read_text(encoding="utf-8"))
    new_version = bump(str(version_data.get("version", "")), part)
    date = today_taipei()

    version_data["version"] = new_version
    version_data["date"] = date
    version_path.write_text(
        json.dumps(version_data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    if sw_path.exists():
        sw_text = sw_path.read_text(encoding="utf-8")
        new_sw_text, count = re.subn(
            r"(const\s+VERSION\s*=\s*['\"])([^'\"]+)(['\"];?)",
            rf"\g<1>{new_version}\g<3>",
            sw_text,
            count=1,
        )
        if count:
            sw_path.write_text(new_sw_text, encoding="utf-8")

    if changelog_path.exists():
        lines = changelog_path.read_text(encoding="utf-8").splitlines()
    else:
        lines = ["# 更新日誌", ""]

    section = [f"## v{new_version} — {date}", f"- {message}"]

    title_idx = None
    for i, line in enumerate(lines):
        if line.startswith("# "):
            title_idx = i
            break

    if title_idx is None:
        lines = ["# 更新日誌", ""] + section + [""] + lines
    else:
        insert_at = title_idx + 1
        body_at = insert_at
        while body_at < len(lines) and not lines[body_at].strip():
            body_at += 1
        lines = lines[:insert_at] + [""] + section + [""] + lines[body_at:]

    changelog_path.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")

    print(new_version)
    return 0


if __name__ == "__main__":
    sys.exit(main())
