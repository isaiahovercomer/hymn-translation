/*
 * section-nav.js — 並列頁面的頁籤與左右滑動切換
 * 同一組並列的頁面（初譯／初創、交流、查詢、工具、說明、後台分頁）在頁面上方顯示頁籤；
 * 手機上左右滑動畫面就切換到同組的上一頁、下一頁。
 */
(function () {
  'use strict';

  const I18N = window.__hymnI18n || { t: (k) => k, isEnglish: () => false };
  const isEn = () => Boolean(I18N.isEnglish && I18N.isEnglish());
  const t = (k) => (I18N.t ? I18N.t(k) : k);
  const HINT_KEY = 'hymn-swipe-hint-seen';

  const L = (zh, en) => () => (isEn() ? en : zh);

  // 每組的頁面，依頁籤順序（左 → 右）
  const GROUPS = [
    {
      id: 'studio',
      items: [
        { hash: '#/', label: L('詩歌初譯', 'Translate'), match: (p) => p === '/' },
        { hash: '#/compose', label: L('詩歌初創', 'Compose'), match: (p) => p === '/compose' }
      ]
    },
    {
      id: 'community',
      items: [
        { hash: '#/public', label: () => t('nav.public'), match: (p) => p === '/public' },
        { hash: '#/forum', label: () => t('nav.forum'), match: (p) => p === '/forum' },
        { hash: '#/inbox', label: () => t('nav.inbox'), match: (p) => p === '/inbox' }
      ]
    },
    {
      id: 'lookup',
      items: [
        { hash: '#/search', label: () => t('nav.search'), match: (p) => p === '/search' },
        { hash: '#/hymns', label: () => t('nav.hymns'), match: (p) => p === '/hymns' },
        { hash: '#/bible', label: () => t('nav.bible'), match: (p) => p === '/bible' || p.startsWith('/bible/') }
      ]
    },
    {
      id: 'tools',
      items: [
        { hash: '#/rhyme', label: () => t('nav.rhymePriority'), match: (p, q) => p === '/rhyme' && q.get('mode') !== 'general' },
        { hash: '#/rhyme?mode=general', label: () => t('nav.rhymeGeneral'), match: (p, q) => p === '/rhyme' && q.get('mode') === 'general' },
        { hash: '#/counter', label: () => t('nav.counter'), match: (p) => p === '/counter' }
      ]
    },
    {
      id: 'help',
      items: [
        { hash: '#/guide', label: () => t('nav.guide'), match: (p) => p === '/guide' },
        { hash: '#/changelog', label: () => t('nav.changelog'), match: (p) => p === '/changelog' },
        { hash: '#/about', label: () => t('nav.about'), match: (p) => p === '/about' }
      ]
    },
    {
      // 後台已有自己的分頁列，這裏只提供滑動切換
      id: 'admin',
      noTabs: true,
      items: ['overview', 'announcements', 'submissions', 'users', 'projects', 'forum', 'messages', 'reports', 'ai', 'audit'].map((id) => ({
        hash: '#/admin/' + id,
        label: () => id,
        match: (p) => (id === 'overview' ? p === '/admin' || p === '/admin/overview' : p === '/admin/' + id)
      }))
    }
  ];

  function current() {
    const raw = location.hash || '#/';
    const qi = raw.indexOf('?');
    let path = (qi === -1 ? raw : raw.slice(0, qi)).replace(/^#/, '') || '/';
    if (path.length > 1) path = path.replace(/\/+$/, '');
    if (path === '/index.html') path = '/';
    const q = new URLSearchParams(qi === -1 ? '' : raw.slice(qi + 1));
    for (const g of GROUPS) {
      const idx = g.items.findIndex((it) => it.match(path, q));
      if (idx >= 0) return { group: g, idx };
    }
    return null;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function isTouch() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  }

  function hintSeen() {
    try { return localStorage.getItem(HINT_KEY) === '1'; } catch (_) { return true; }
  }

  function afterRoute() {
    slideIn();
    const box = document.getElementById('section-tabs');
    if (!box) return;
    const cur = current();
    if (!cur || cur.group.noTabs) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    const { group, idx } = cur;
    const hint = isTouch() && !hintSeen()
      ? `<p class="studio-swipe-hint">${esc(isEn() ? '‹ Swipe left or right to switch pages ›' : '‹ 左右滑動畫面，可以切換這幾頁 ›')}</p>`
      : '';
    box.innerHTML = `<nav class="studio-tabs studio-tabs-${group.items.length}" aria-label="${esc(isEn() ? 'Related pages' : '並列頁面')}">
      ${group.items.map((it, i) => `<a class="studio-tab${i === idx ? ' active' : ''}" href="${esc(it.hash)}"${i === idx ? ' aria-current="page"' : ''}>${esc(it.label())}</a>`).join('')}
    </nav>${hint}`;
    box.hidden = false;
  }

  // ---- 滑動 ----
  function blocked(target) {
    if (!target || !target.closest) return true;
    if (target.closest('input, textarea, select, [contenteditable], .hymn-modal, .hymn-modal-backdrop, .site-header, .tour-overlay, .tour-card, .tour-popover')) return true;
    if (target.closest('.cmp-lyrics.is-marking, .cmp-lyrics.is-editing')) return true;
    const kit = window.__hymnKit || {};
    if (target.closest('#trans-result') && typeof kit.isTranslateMarkingOrEditing === 'function' && kit.isTranslateMarkingOrEditing()) return true;
    let el = target;
    while (el && el !== document.body) {
      if (el.scrollWidth > el.clientWidth + 4) {
        const ox = getComputedStyle(el).overflowX;
        if (ox === 'auto' || ox === 'scroll') return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  // 手指拖著頁面左右移動；放開時夠遠（或夠快）就滑到下一頁，否則彈回原位
  const app = () => document.getElementById('app');
  let g = null;            // 進行中的手勢
  let incoming = 0;        // 換頁後新頁面要從哪一邊滑進來（-1 左、1 右）

  function setX(el, x, withTransition, ms) {
    el.style.transition = withTransition ? `transform ${ms}ms cubic-bezier(.22,.61,.36,1), opacity ${ms}ms ease-out` : 'none';
    el.style.transform = x ? `translate3d(${x}px,0,0)` : '';
    const w = window.innerWidth || 1;
    el.style.opacity = x ? String(Math.max(0.55, 1 - Math.abs(x) / w * 0.6)) : '';
  }
  function clearStyle(el) {
    el.style.transition = '';
    el.style.transform = '';
    el.style.opacity = '';
    el.style.willChange = '';
  }

  document.addEventListener('touchstart', (ev) => {
    g = null;
    if (ev.touches.length !== 1 || document.documentElement.classList.contains('nav-open')) return;
    const cur = current();
    if (!cur || blocked(ev.target)) return;
    const p = ev.touches[0];
    g = { x: p.clientX, y: p.clientY, t: Date.now(), cur, mode: '', dx: 0, lastX: p.clientX, lastT: Date.now(), v: 0 };
  }, { passive: true });

  document.addEventListener('touchmove', (ev) => {
    if (!g) return;
    const p = ev.touches[0];
    const dx = p.clientX - g.x;
    const dy = p.clientY - g.y;
    if (!g.mode) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const sel = window.getSelection && window.getSelection();
        if (sel && !sel.isCollapsed) { g = null; return; }
        g.mode = 'h';
        const el = app();
        if (el) el.style.willChange = 'transform, opacity';
      } else if (Math.abs(dy) > 10) {
        g = null;
        return;
      } else {
        return;
      }
    }
    const now = Date.now();
    g.v = (p.clientX - g.lastX) / Math.max(1, now - g.lastT);
    g.lastX = p.clientX;
    g.lastT = now;
    const next = g.cur.idx + (dx < 0 ? 1 : -1);
    const hasNext = next >= 0 && next < g.cur.group.items.length;
    g.dx = hasNext ? dx : dx * 0.25;   // 沒有下一頁時只拉動一點點
    const el = app();
    if (el) setX(el, g.dx, false);
  }, { passive: true });

  function finishGesture() {
    if (!g) return;
    const s = g;
    g = null;
    const el = app();
    if (s.mode !== 'h' || !el) return;
    const w = window.innerWidth || 375;
    const dir = s.dx < 0 ? 1 : -1;
    const next = s.cur.idx + dir;
    const hasNext = next >= 0 && next < s.cur.group.items.length;
    const far = Math.abs(s.dx) > w * 0.22 || (Math.abs(s.v) > 0.45 && Math.abs(s.dx) > 40 && Math.sign(s.v) === Math.sign(s.dx));
    if (!hasNext || !far) {
      setX(el, 0, true, 220);
      setTimeout(() => clearStyle(el), 240);
      return;
    }
    setX(el, -dir * w, true, 170);
    try { localStorage.setItem(HINT_KEY, '1'); } catch (_) {}
    setTimeout(() => {
      incoming = dir;
      el.style.transition = 'none';
      el.style.opacity = '0';
      location.hash = s.cur.group.items[next].hash;
    }, 160);
  }
  document.addEventListener('touchend', finishGesture, { passive: true });
  document.addEventListener('touchcancel', () => {
    if (g && g.mode === 'h') {
      const el = app();
      if (el) { setX(el, 0, true, 200); setTimeout(() => clearStyle(el), 220); }
    }
    g = null;
  }, { passive: true });

  // 換頁後，新頁面從手指滑過來的那一邊滑進來
  function slideIn() {
    const el = app();
    if (!el || !incoming) return;
    const w = window.innerWidth || 375;
    const from = incoming * w * 0.35;
    incoming = 0;
    el.style.transition = 'none';
    el.style.transform = `translate3d(${from}px,0,0)`;
    el.style.opacity = '0.6';
    void el.offsetWidth;
    requestAnimationFrame(() => {
      setX(el, 0, true, 260);
      el.style.opacity = '1';
      setTimeout(() => clearStyle(el), 280);
    });
  }

  window.HymnSectionNav = { afterRoute, groups: GROUPS };
})();
