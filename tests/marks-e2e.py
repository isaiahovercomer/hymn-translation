#!/usr/bin/env python3
"""Optional Playwright E2E test for mark-to-retranslate flows (desktop + mobile).

Run manually:
  python3 tests/marks-e2e.py
"""

import functools
import http.server
import json
import os
import socketserver
import threading
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=ROOT)
    httpd = socketserver.TCPServer(('127.0.0.1', 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def select_range_in_page(page, start_line, start_off, end_line, end_off):
    page.evaluate(
        """([sLine, sOff, eLine, eOff]) => {
          function textNodeAt(lineIdx, offset) {
            const disp = document.querySelector(`.out-display[data-line-idx="${lineIdx}"]`);
            if (!disp) throw new Error('missing line ' + lineIdx);
            const walker = document.createTreeWalker(disp, NodeFilter.SHOW_TEXT);
            let remaining = offset;
            let node = walker.nextNode();
            while (node) {
              if (node.parentElement && node.parentElement.closest('.mark-remove-btn')) {
                node = walker.nextNode();
                continue;
              }
              const len = node.textContent.length;
              if (remaining <= len) {
                return { node, offset: remaining };
              }
              remaining -= len;
              node = walker.nextNode();
            }
            throw new Error('offset out of range');
          }
          const a = textNodeAt(sLine, sOff);
          const b = textNodeAt(eLine, eOff);
          const range = document.createRange();
          range.setStart(a.node, a.offset);
          range.setEnd(b.node, b.offset);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          document.dispatchEvent(new Event('selectionchange'));
        }""",
        [start_line, start_off, end_line, end_off],
    )


def run_flow(browser, base_url, mode_name, viewport, has_touch):
    context = browser.new_context(
        viewport=viewport,
        has_touch=has_touch,
        locale='zh-TW',
    )
    page = context.new_page()

    captured_payloads = []

    def handle_api(route):
        url = route.request.url
        if '/api/translate' in url:
            body = json.loads(route.request.post_data or '{}')
            captured_payloads.append(body)
            route.fulfill(
                status=200,
                content_type='application/json',
                body=json.dumps({
                    'direction': 'en->zh',
                    'model': 'mock-model',
                    'lines': [
                        {'i': 0, 'src': 'Line 1', 'out': '天天頌讚恩典湧流', 'target': 8, 'got': 8, 'ok': True},
                        {'i': 1, 'src': 'Line 2', 'out': '奇異恩典何等甘甜', 'target': 8, 'got': 8, 'ok': True},
                        {'i': 2, 'src': 'Line 3', 'out': '主愛長存永不改變', 'target': 8, 'got': 8, 'ok': True},
                    ],
                    'spans': [],
                    'rejected_hits': 1,
                    'similar_hits': 1,
                    'rejected_report': [
                        {'i': 0, 'hits': ['恩典'], 'kind': 'exact'},
                        {'i': 2, 'hits': ['慈愛'], 'kind': 'similar'},
                    ],
                }),
            )
            return
        if '/api/jobs' in url:
            route.fulfill(status=404, content_type='application/json', body='{"error":"fallback"}')
            return
        if 'workers.dev' in url:
            route.fulfill(status=200, content_type='application/json', body='{}')
            return
        route.continue_()

    page.route('**/*', handle_api)
    page.goto(f'{base_url}/?lang=zh-Hant', wait_until='networkidle')
    page.wait_for_selector('#hymn-text')

    # Fill source text with 3 non-blank lines matching round 1
    page.fill('#hymn-text', 'Line 1\nLine 2\nLine 3')

    # Render initial round 1 result
    page.evaluate(
        """() => {
          window.__hymnResult.render({
            direction: 'en->zh',
            model: 'mock-model',
            lines: [
              { i: 0, src: 'Line 1', out: '日日頌讚主日日恩典', target: 9, got: 9, ok: true },
              { i: 1, src: 'Line 2', out: '奇異恩典何等甘甜', target: 8, got: 8, ok: true },
              { i: 2, src: 'Line 3', out: '主的慈愛永不改變', target: 8, got: 8, ok: true }
            ],
            spans: []
          }, { direction: 'en->zh', refs: [{ en: 'Line 1', zh: '日日頌讚', hymn: '1' }], stanzaStarts: [] });
        }"""
    )
    page.wait_for_selector('#toggle-mark-mode')

    # Enter mark mode
    page.click('#toggle-mark-mode')
    page.wait_for_selector('#mark-summary')
    assert page.locator('#mark-selection-btn').is_disabled(), f'{mode_name}: mark-selection-btn should start disabled'

    # 1. Single-line repeated character selection ("日" at index 5..6 on line 0)
    select_range_in_page(page, 0, 5, 0, 6)
    page.wait_for_timeout(50)
    assert page.locator('#mark-float-btn').is_visible(), f'{mode_name}: float btn should be visible'
    assert not page.locator('#mark-selection-btn').is_disabled(), f'{mode_name}: mark-selection-btn should enable'
    if has_touch:
        page.click('#mark-selection-btn')
    else:
        page.click('#mark-float-btn')
    page.wait_for_timeout(50)

    # All 4 occurrences of "日" on line 0 must be marked, only 1 remove button
    line0_marks = page.locator('.out-display[data-line-idx="0"] mark.reject-mark')
    line0_rm = page.locator('.out-display[data-line-idx="0"] .mark-remove-btn')
    assert line0_marks.count() == 4, f'{mode_name}: expected 4 occurrences of 日, got {line0_marks.count()}'
    assert line0_rm.count() == 1, f'{mode_name}: expected 1 remove button, got {line0_rm.count()}'
    assert page.locator('.mark-chip').count() == 1
    assert '排除 1 處' in page.locator('#retranslate-btn').inner_text()

    # Verify chip remove button touch target >= 36px
    rm_box = page.locator('.mark-chip-remove').first.bounding_box()
    assert rm_box['width'] >= 36 and rm_box['height'] >= 36, f'{mode_name}: chip remove too small: {rm_box}'

    # 2. Multi-line selection across line 1 ("恩典何等甘甜") and line 2 ("主的慈愛")
    select_range_in_page(page, 1, 2, 2, 4)
    page.wait_for_timeout(50)
    if has_touch:
        page.click('#mark-selection-btn')
    else:
        page.click('#mark-float-btn')
    page.wait_for_timeout(50)

    assert page.locator('.mark-chip').count() == 3, f'{mode_name}: expected 3 chips after multi-line mark'
    assert '排除 3 處' in page.locator('#retranslate-btn').inner_text()

    # 3. Remove 1 chip via chip × button
    page.locator('.mark-chip-remove').nth(1).click()
    page.wait_for_timeout(50)
    assert page.locator('.mark-chip').count() == 2, f'{mode_name}: expected 2 chips after removing 1'

    # 4. Clear all marks
    page.click('#clear-all-marks-btn')
    page.wait_for_timeout(50)
    assert page.locator('.mark-chip').count() == 0, f'{mode_name}: expected 0 chips after clear all'
    assert page.locator('#retranslate-btn').inner_text().strip() == '重新翻譯'

    # 5. Re-mark across line 0 ("恩典") and line 2 ("慈愛") then test line-mismatch guard
    select_range_in_page(page, 0, 7, 0, 9)
    page.wait_for_timeout(30)
    page.click('#mark-selection-btn')
    page.wait_for_timeout(50)

    select_range_in_page(page, 2, 2, 2, 4)
    page.wait_for_timeout(30)
    page.click('#mark-selection-btn')
    page.wait_for_timeout(50)
    assert page.locator('.mark-chip').count() == 2

    # Change textarea to 2 lines -> retranslate should abort without sending request
    page.fill('#hymn-text', 'Line 1\nLine 2')
    page.click('#retranslate-btn')
    page.wait_for_timeout(100)
    assert len(captured_payloads) == 0, f'{mode_name}: should block retranslate on line count mismatch'
    assert '不同' in page.locator('#gen-status').inner_text()

    # Restore 3 lines -> retranslate should send payload with rejected_marks
    page.fill('#hymn-text', 'Line 1\nLine 2\nLine 3')
    page.click('#retranslate-btn')
    page.wait_for_selector('.rejected-hits-note')

    assert len(captured_payloads) == 1, f'{mode_name}: expected 1 translate request'
    retrans = captured_payloads[0].get('retranslate') or {}
    assert retrans.get('marked') == [{'i': 0, 'text': '恩典'}, {'i': 2, 'text': '慈愛'}], retrans
    assert retrans.get('rejected') == ['恩典', '慈愛'], retrans
    assert retrans.get('rejected_marks') == [{'i': 0, 'text': '恩典'}, {'i': 2, 'text': '慈愛'}], retrans

    # Check rejected_report rendering: both lines listed, similar note shown, exact highlighted without remove btn, similar NOT highlighted
    note_text = page.locator('.rejected-hits-note').inner_text()
    assert '第 1 行' in note_text and '恩典' in note_text, note_text
    assert '第 3 行' in note_text and '慈愛' in note_text and '只換了詞序或近形詞' in note_text, note_text

    leftover_line0 = page.locator('.out-display[data-line-idx="0"] mark.reject-mark.reject-leftover')
    assert leftover_line0.count() == 1 and leftover_line0.inner_text() == '恩典'
    assert page.locator('.out-display[data-line-idx="0"] .mark-remove-btn').count() == 0
    assert page.locator('.out-display[data-line-idx="2"] mark.reject-mark').count() == 0

    context.close()
    print(f'[PASS] {mode_name}')


def main():
    httpd, port = start_server()
    base_url = f'http://127.0.0.1:{port}'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            try:
                run_flow(browser, base_url, 'desktop (1280x800)', {'width': 1280, 'height': 800}, False)
                run_flow(browser, base_url, 'mobile (390x844)', {'width': 390, 'height': 844}, True)
            finally:
                browser.close()
    finally:
        httpd.shutdown()


if __name__ == '__main__':
    main()
