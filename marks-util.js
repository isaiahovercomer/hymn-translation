(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HymnMarks = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_MAX_COUNT = 40;
  const DEFAULT_MAX_LEN = 80;
  const DEFAULT_COLLECT_LIMIT = 120;

  function normalizeMarkText(text) {
    return String(text == null ? '' : text).trim();
  }

  function findAllMatches(text, items, getNeedle) {
    const s = String(text == null ? '' : text);
    if (!s || !Array.isArray(items) || !items.length) return [];
    const needleFn = typeof getNeedle === 'function'
      ? getNeedle
      : (item => (typeof item === 'string' ? item : (item && item.text)));

    const sorted = items
      .map((item, idx) => ({ item, idx, needle: String(needleFn(item) || '') }))
      .filter(x => x.needle.length > 0)
      .sort((a, b) => b.needle.length - a.needle.length || a.idx - b.idx);

    const ranges = [];
    for (const entry of sorted) {
      let pos = 0;
      while (pos <= s.length - entry.needle.length) {
        const found = s.indexOf(entry.needle, pos);
        if (found === -1) break;
        const end = found + entry.needle.length;
        const overlaps = ranges.some(r => found < r.end && end > r.start);
        if (!overlaps) {
          ranges.push({ start: found, end, item: entry.item });
          pos = end;
        } else {
          pos = found + 1;
        }
      }
    }
    ranges.sort((a, b) => a.start - b.start);
    return ranges;
  }

  function splitSelectionSegments(segments) {
    if (!Array.isArray(segments) || !segments.length) return [];
    const out = [];
    const seen = new Set();
    for (const seg of segments) {
      if (!seg || typeof seg !== 'object') continue;
      const rawIdx = seg.lineIdx !== undefined ? seg.lineIdx : seg.i;
      if (rawIdx === '' || rawIdx == null) continue;
      const i = Number(rawIdx);
      if (!Number.isInteger(i) || i < 0) continue;
      const text = normalizeMarkText(seg.text);
      if (!text) continue;
      const key = `${i}\0${text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ i, text });
    }
    return out;
  }

  function collectRejectedTexts(rounds, opts) {
    const limit = (opts && Number.isFinite(Number(opts.maxCount)) && Number(opts.maxCount) > 0)
      ? Math.floor(Number(opts.maxCount))
      : DEFAULT_COLLECT_LIMIT;
    const list = Array.isArray(rounds) ? rounds : [];
    const collected = [];
    const seen = new Set();

    for (let rIdx = list.length - 1; rIdx >= 0; rIdx--) {
      const r = list[rIdx];
      const marks = r && Array.isArray(r.marks) ? r.marks : [];
      for (let mIdx = marks.length - 1; mIdx >= 0; mIdx--) {
        const m = marks[mIdx];
        const t = normalizeMarkText(m && m.text);
        if (!t || seen.has(t)) continue;
        seen.add(t);
        collected.push(t);
        if (collected.length >= limit) {
          collected.reverse();
          return collected;
        }
      }
    }
    collected.reverse();
    return collected;
  }

  function collectRejectedMarks(rounds, opts) {
    const limit = (opts && Number.isFinite(Number(opts.maxCount)) && Number(opts.maxCount) > 0)
      ? Math.floor(Number(opts.maxCount))
      : DEFAULT_COLLECT_LIMIT;
    const maxLen = (opts && Number.isFinite(Number(opts.maxLen)) && Number(opts.maxLen) > 0)
      ? Math.floor(Number(opts.maxLen))
      : DEFAULT_MAX_LEN;
    const list = Array.isArray(rounds) ? rounds : [];
    const collected = [];
    const seen = new Set();

    for (let rIdx = list.length - 1; rIdx >= 0; rIdx--) {
      const r = list[rIdx];
      const marks = r && Array.isArray(r.marks) ? r.marks : [];
      for (let mIdx = marks.length - 1; mIdx >= 0; mIdx--) {
        const m = marks[mIdx];
        if (!m || typeof m !== 'object') continue;
        const rawIdx = m.i;
        if (rawIdx === '' || rawIdx == null) continue;
        const i = Number(rawIdx);
        if (!Number.isInteger(i) || i < 0) continue;
        const text = normalizeMarkText(m.text);
        if (!text || text.length > maxLen) continue;
        const key = `${i}\0${text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        collected.push({ i, text });
        if (collected.length >= limit) {
          collected.reverse();
          return collected;
        }
      }
    }
    collected.reverse();
    return collected;
  }

  function addMarkLimited(marks, mark, opts) {
    const maxCount = (opts && Number.isFinite(Number(opts.maxCount)))
      ? Number(opts.maxCount)
      : DEFAULT_MAX_COUNT;
    const maxLen = (opts && Number.isFinite(Number(opts.maxLen)))
      ? Number(opts.maxLen)
      : DEFAULT_MAX_LEN;

    if (!Array.isArray(marks)) {
      return { ok: false, reason: 'invalid' };
    }
    if (!mark || typeof mark !== 'object') {
      return { ok: false, reason: 'empty' };
    }
    const rawIdx = mark.i;
    if (rawIdx === '' || rawIdx == null) {
      return { ok: false, reason: 'invalid' };
    }
    const i = Number(rawIdx);
    if (!Number.isInteger(i) || i < 0) {
      return { ok: false, reason: 'invalid' };
    }
    const text = normalizeMarkText(mark.text);
    if (!text) {
      return { ok: false, reason: 'empty' };
    }
    if (text.length > maxLen) {
      return { ok: false, reason: 'too_long' };
    }
    const exists = marks.some(m => m && Number(m.i) === i && normalizeMarkText(m.text) === text);
    if (exists) {
      return { ok: false, reason: 'duplicate' };
    }
    if (marks.length >= maxCount) {
      return { ok: false, reason: 'limit_reached' };
    }
    marks.push({ i, text });
    return { ok: true, reason: '' };
  }

  return {
    normalizeMarkText,
    findAllMatches,
    splitSelectionSegments,
    collectRejectedTexts,
    collectRejectedMarks,
    addMarkLimited
  };
}));
