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

  let start = null;
  document.addEventListener('touchstart', (ev) => {
    start = null;
    if (ev.touches.length !== 1 || document.documentElement.classList.contains('nav-open')) return;
    if (!current() || blocked(ev.target)) return;
    const p = ev.touches[0];
    start = { x: p.clientX, y: p.clientY, t: Date.now() };
  }, { passive: true });

  document.addEventListener('touchend', (ev) => {
    if (!start) return;
    const s = start;
    start = null;
    const p = ev.changedTouches[0];
    const dx = p.clientX - s.x;
    const dy = p.clientY - s.y;
    if (Date.now() - s.t > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
    const sel = window.getSelection && window.getSelection();
    if (sel && !sel.isCollapsed) return;
    const cur = current();
    if (!cur) return;
    const next = cur.idx + (dx < 0 ? 1 : -1);
    if (next < 0 || next >= cur.group.items.length) return;
    const app = document.getElementById('app');
    if (app) {
      app.classList.remove('studio-slide-left', 'studio-slide-right');
      void app.offsetWidth;
      app.classList.add(dx < 0 ? 'studio-slide-left' : 'studio-slide-right');
      setTimeout(() => app.classList.remove('studio-slide-left', 'studio-slide-right'), 400);
    }
    try { localStorage.setItem(HINT_KEY, '1'); } catch (_) {}
    location.hash = cur.group.items[next].hash;
  }, { passive: true });

  window.HymnSectionNav = { afterRoute, groups: GROUPS };
})();
