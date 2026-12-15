const test = require('node:test');
const assert = require('node:assert/strict');
const marks = require('../marks-util.js');

test('normalizeMarkText trims whitespace and handles empty or non-string values', () => {
  assert.equal(marks.normalizeMarkText('  恩典  '), '恩典');
  assert.equal(marks.normalizeMarkText('\t\nGrace \r\n'), 'Grace');
  assert.equal(marks.normalizeMarkText('\u3000榮耀\u3000'), '榮耀');
  assert.equal(marks.normalizeMarkText('   \n\t  '), '');
  assert.equal(marks.normalizeMarkText(null), '');
  assert.equal(marks.normalizeMarkText(undefined), '');
  assert.equal(marks.normalizeMarkText(123), '123');
});

test('findAllMatches marks all non-overlapping occurrences, longest needle first', () => {
  const m1 = { i: 0, text: '日' };
  const m2 = { i: 0, text: '日日' };
  const res = marks.findAllMatches('日日新，日復日', [m1, m2], m => m.text);
  assert.deepEqual(
    res.map(r => ({ start: r.start, end: r.end, text: r.item.text })),
    [
      { start: 0, end: 2, text: '日日' },
      { start: 4, end: 5, text: '日' },
      { start: 6, end: 7, text: '日' }
    ]
  );
});

test('findAllMatches handles repeated single character without overlapping', () => {
  const m = { i: 0, text: '日日' };
  const res = marks.findAllMatches('日日日日日', [m], x => x.text);
  assert.deepEqual(
    res.map(r => [r.start, r.end]),
    [[0, 2], [2, 4]]
  );
});

test('findAllMatches handles punctuation, English words, and empty needles', () => {
  const res = marks.findAllMatches(
    'Grace, grace! Amazing grace.',
    [{ text: '' }, { text: 'grace' }, { text: 'Grace,' }],
    x => x.text
  );
  assert.deepEqual(
    res.map(r => ({ start: r.start, end: r.end, needle: r.item.text })),
    [
      { start: 0, end: 6, needle: 'Grace,' },
      { start: 7, end: 12, needle: 'grace' },
      { start: 22, end: 27, needle: 'grace' }
    ]
  );
  assert.deepEqual(marks.findAllMatches('', [{ text: 'a' }], x => x.text), []);
  assert.deepEqual(marks.findAllMatches('abc', [], x => x.text), []);
});

test('splitSelectionSegments trims, drops blank segments, and preserves multi-line order', () => {
  const out = marks.splitSelectionSegments([
    { lineIdx: 0, text: '  恩典， ' },
    { lineIdx: 1, text: '   \t\n ' },
    { lineIdx: 2, text: '日' },
    { lineIdx: 2, text: '  日  ' },
    { lineIdx: -1, text: 'invalid' },
    { lineIdx: 'abc', text: 'invalid2' },
    { lineIdx: 3, text: '永遠長存！' }
  ]);
  assert.deepEqual(out, [
    { i: 0, text: '恩典，' },
    { i: 2, text: '日' },
    { i: 3, text: '永遠長存！' }
  ]);
});

test('collectRejectedTexts deduplicates and keeps the newest 120 items', () => {
  const rounds = [
    {
      marks: Array.from({ length: 80 }, (_, idx) => ({ i: 0, text: `old-${idx}` }))
    },
    {
      marks: [
        ...Array.from({ length: 70 }, (_, idx) => ({ i: 1, text: `new-${idx}` })),
        { i: 0, text: '  old-0  ' },
        { i: 0, text: '   ' }
      ]
    }
  ];
  const collected = marks.collectRejectedTexts(rounds);
  assert.equal(collected.length, 120);
  // old-0 was re-marked most recently, so it must be kept at the very end
  assert.equal(collected[collected.length - 1], 'old-0');
  assert.equal(collected[collected.length - 2], 'new-69');
  // oldest kept item should be old-31 (80 + 70 unique = 150 total; newest 120 are old-31..old-79 (49), new-0..new-69 (70), old-0 (1))
  assert.equal(collected[0], 'old-31');
  assert.equal(collected.includes('old-1'), false);
  assert.equal(collected.includes('old-30'), false);
});

test('collectRejectedMarks deduplicates by (i, text), trims, filters >80 chars, and keeps newest 120', () => {
  const longText = '字'.repeat(81);
  const ok80 = '字'.repeat(80);
  const rounds = [
    {
      marks: Array.from({ length: 130 }, (_, idx) => ({ i: idx % 4, text: `m-${idx}` }))
    },
    {
      marks: [
        { i: 0, text: `  ${ok80}  ` },
        { i: 0, text: longText },
        { i: 1, text: 'm-129' }, // same line as idx=129 (129 % 4 === 1), duplicate
        { i: 2, text: 'm-129' }, // different line, distinct entry
        { i: -1, text: 'bad-line' },
        { i: 0, text: '   ' }
      ]
    }
  ];
  const collected = marks.collectRejectedMarks(rounds);
  assert.equal(collected.length, 120);
  assert.equal(collected.some(x => x.text === longText), false);
  assert.equal(collected.some(x => x.text === ok80 && x.i === 0), true);
  assert.equal(collected.some(x => x.text === 'm-129' && x.i === 1), true);
  assert.equal(collected.some(x => x.text === 'm-129' && x.i === 2), true);
  // Oldest items (m-0..m-11) should be evicted
  assert.equal(collected.some(x => x.text === 'm-0'), false);
  assert.equal(collected[collected.length - 1].text, 'm-129');
  assert.equal(collected[collected.length - 1].i, 2);
});

test('addMarkLimited enforces maxCount (40), maxLen (80), empty, and duplicate rules', () => {
  const list = [];
  assert.deepEqual(marks.addMarkLimited(list, { i: 0, text: '   ' }), { ok: false, reason: 'empty' });
  assert.deepEqual(marks.addMarkLimited(list, { i: -1, text: '日' }), { ok: false, reason: 'invalid' });
  assert.deepEqual(
    marks.addMarkLimited(list, { i: 0, text: 'a'.repeat(81) }),
    { ok: false, reason: 'too_long' }
  );

  // Exactly 80 chars is allowed
  assert.deepEqual(
    marks.addMarkLimited(list, { i: 0, text: ` ${'a'.repeat(80)} ` }),
    { ok: true, reason: '' }
  );
  assert.equal(list.length, 1);
  assert.equal(list[0].text.length, 80);

  // Duplicate on same line rejected
  assert.deepEqual(
    marks.addMarkLimited(list, { i: 0, text: 'a'.repeat(80) }),
    { ok: false, reason: 'duplicate' }
  );

  // Same text on a different line is allowed
  assert.deepEqual(
    marks.addMarkLimited(list, { i: 1, text: 'a'.repeat(80) }),
    { ok: true, reason: '' }
  );

  // Fill up to 40
  for (let k = 2; k < 40; k++) {
    const r = marks.addMarkLimited(list, { i: k % 5, text: `w${k}` });
    assert.equal(r.ok, true);
  }
  assert.equal(list.length, 40);

  // 41st rejected with limit_reached
  assert.deepEqual(
    marks.addMarkLimited(list, { i: 0, text: 'overflow' }),
    { ok: false, reason: 'limit_reached' }
  );
  assert.equal(list.length, 40);

  // Duplicate still returns duplicate even when full
  assert.deepEqual(
    marks.addMarkLimited(list, { i: 0, text: 'a'.repeat(80) }),
    { ok: false, reason: 'duplicate' }
  );
});
