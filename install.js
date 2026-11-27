/*
 * install.js — 安裝到手機主畫面
 * - Android／電腦 Chrome、Edge：接住 beforeinstallprompt，按「安裝」直接跳出系統安裝視窗。
 * - iPhone／iPad：顯示「分享 → 加入主畫面」步驟。
 * - LINE、Facebook 等 App 內建瀏覽器：先請使用者用瀏覽器開啟（LINE 可直接跳到預設瀏覽器）。
 * - 已經從主畫面開啟（standalone）時，不顯示任何安裝提示。
 */
(function () {
  'use strict';

  const I18N = window.__hymnI18n || { isEnglish: () => false, onChange: () => () => {} };
  const isEn = () => Boolean(I18N.isEnglish && I18N.isEnglish());
  const DISMISS_KEY = 'hymn-install-dismissed-at';
  const DISMISS_DAYS = 14;

  const S = {
    zh: {
      menu: '安裝到手機主畫面',
      bannerText: '把本站加到手機主畫面，像 App 一樣一點就開。',
      bannerBtn: '安裝',
      bannerClose: '不用了',
      title: '安裝到手機主畫面',
      installedTitle: '已經安裝了',
      installed: '你現在就是從主畫面開啟本站，不需要再安裝。',
      promptIntro: '按下面的按鈕，再在跳出的視窗按「安裝」即可。',
      promptBtn: '立即安裝',
      iosSafari: ['點畫面下方（或上方）的「分享」按鈕 <span class="ins-ico">⬆︎</span>', '往下找到並點「加入主畫面」', '右上角點「新增」，主畫面就會出現本站的圖示'],
      iosOther: ['點網址列旁的「分享」按鈕 <span class="ins-ico">⬆︎</span>', '點「加入主畫面」（找不到的話，請改用 Safari 開啟本站再做一次）', '點「新增」'],
      android: ['點瀏覽器右上角的「⋮」選單', '點「安裝應用程式」或「加到主畫面」', '依指示確認，主畫面就會出現本站的圖示'],
      desktop: ['點網址列右側的「安裝」圖示（或瀏覽器選單 →「安裝主恢復詩歌翻譯與創作平台」）', '確認安裝後，就能像一般程式一樣開啟'],
      inApp: '你現在是在 {app} 裏面開啟本站，這裏不能安裝。請先用手機的瀏覽器開啟：',
      inAppSteps: ['點右上角（或右下角）的「⋮」或「…」', '選「用瀏覽器開啟」／「在 Safari／Chrome 中開啟」', '在瀏覽器裏再點一次「安裝到手機主畫面」'],
      openBrowser: '用瀏覽器開啟',
      copyLink: '複製網址',
      copied: '已複製網址，貼到瀏覽器即可',
      offline: '安裝後，看過的頁面離線也能查閱；產生初譯、初創仍需要連線。',
      done: '已安裝，可以從手機主畫面開啟了。',
      close: '關閉'
    },
    en: {
      menu: 'Install on home screen',
      bannerText: 'Add this site to your home screen and open it like an app.',
      bannerBtn: 'Install',
      bannerClose: 'Not now',
      title: 'Install on your home screen',
      installedTitle: 'Already installed',
      installed: 'You opened this site from your home screen, so it is already installed.',
      promptIntro: 'Tap the button below, then choose "Install".',
      promptBtn: 'Install now',
      iosSafari: ['Tap the <strong>Share</strong> button <span class="ins-ico">⬆︎</span> at the bottom (or top) of the screen', 'Scroll down and tap <strong>Add to Home Screen</strong>', 'Tap <strong>Add</strong> at the top right'],
      iosOther: ['Tap the <strong>Share</strong> button <span class="ins-ico">⬆︎</span> beside the address bar', 'Tap <strong>Add to Home Screen</strong> (if it is missing, open this site in Safari and try again)', 'Tap <strong>Add</strong>'],
      android: ['Tap the <strong>⋮</strong> menu at the top right of the browser', 'Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>', 'Confirm, and the icon appears on your home screen'],
      desktop: ['Click the <strong>Install</strong> icon at the right of the address bar (or the browser menu → Install)', 'Once installed, it opens like a regular app'],
      inApp: 'You are viewing this site inside {app}, which cannot install it. Open it in your phone\'s browser first:',
      inAppSteps: ['Tap the <strong>⋮</strong> or <strong>…</strong> menu', 'Choose <strong>Open in browser</strong> / <strong>Open in Safari or Chrome</strong>', 'Then tap <strong>Install on home screen</strong> again in the browser'],
      openBrowser: 'Open in browser',
      copyLink: 'Copy link',
      copied: 'Link copied — paste it into your browser',
      offline: 'Once installed, pages you have visited stay readable offline; drafting and composing still need a connection.',
      done: 'Installed — open it from your home screen.',
      close: 'Close'
    }
  };
  const tx = (k, v) => {
    let s = (isEn() ? S.en : S.zh)[k];
    if (typeof s === 'string' && v) s = s.replace(/\{(\w+)\}/g, (_, x) => (v[x] != null ? String(v[x]) : ''));
    return s;
  };
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---- 環境判斷 ----
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
  const iosSafari = isIOS && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//i.test(ua);
  function inAppName() {
    if (/\bLine\//i.test(ua)) return 'LINE';
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook';
    if (/Instagram/i.test(ua)) return 'Instagram';
    if (/MicroMessenger/i.test(ua)) return isEn() ? 'WeChat' : '微信';
    return '';
  }
  function isStandalone() {
    return (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }

  let deferred = null;
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    deferred = ev;
    syncMenu();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    hideBanner();
    syncMenu();
    toast(tx('done'));
  });

  function toast(msg) {
    const k = window.__hymnKit;
    if (k && typeof k.showBriefToast === 'function') k.showBriefToast(msg);
  }

  async function nativePrompt() {
    if (!deferred) return false;
    const ev = deferred;
    deferred = null;
    try {
      ev.prompt();
      const r = await ev.userChoice;
      if (r && r.outcome === 'accepted') hideBanner();
    } catch (_) {}
    return true;
  }

  function stepsHtml(list) {
    return `<ol class="install-steps">${list.map((x) => `<li>${x}</li>`).join('')}</ol>`;
  }

  function openGuide() {
    const k = window.__hymnKit || {};
    if (isStandalone()) {
      if (k.openModal) k.openModal({ title: tx('installedTitle'), bodyHtml: `<p>${esc(tx('installed'))}</p>`, actions: [{ label: tx('close'), className: 'btn btn-primary', onClick: (m) => m.close() }] });
      return;
    }
    if (deferred) { nativePrompt(); return; }
    const app = inAppName();
    let body = '';
    const actions = [];
    if (app) {
      body = `<p>${esc(tx('inApp', { app }))}</p>${stepsHtml(tx('inAppSteps'))}`;
      if (app === 'LINE') {
        actions.push({
          label: tx('openBrowser'),
          className: 'btn btn-primary',
          onClick: () => {
            const u = new URL(location.href);
            u.searchParams.set('openExternalBrowser', '1');
            location.href = u.toString();
          }
        });
      }
      actions.push({
        label: tx('copyLink'),
        className: 'btn btn-secondary',
        onClick: async () => {
          const url = location.href.replace(/[?&]openExternalBrowser=1/, '');
          try {
            if (k.copyToClipboard) await k.copyToClipboard(url); else await navigator.clipboard.writeText(url);
            toast(tx('copied'));
          } catch (_) {}
        }
      });
    } else if (isIOS) {
      body = stepsHtml(iosSafari ? tx('iosSafari') : tx('iosOther'));
    } else if (isAndroid) {
      body = stepsHtml(tx('android'));
    } else {
      body = stepsHtml(tx('desktop'));
    }
    body = `<div class="install-guide">${body}<p class="muted small">${esc(tx('offline'))}</p></div>`;
    actions.push({ label: tx('close'), className: 'btn btn-secondary', onClick: (m) => m.close() });
    if (k.openModal) k.openModal({ title: tx('title'), bodyHtml: body, actions });
  }

  // ---- 選單裏的「安裝到手機主畫面」 ----
  function syncMenu() {
    const btn = document.getElementById('install-launch');
    if (!btn) return;
    btn.textContent = tx('menu');
    btn.hidden = isStandalone();
  }

  // ---- 手機上的底部提示 ----
  function dismissedRecently() {
    try {
      const at = Number(localStorage.getItem(DISMISS_KEY)) || 0;
      return Date.now() - at < DISMISS_DAYS * 86400000;
    } catch (_) {
      return true;
    }
  }
  function hideBanner() {
    const b = document.getElementById('install-banner');
    if (b) b.remove();
    document.documentElement.classList.remove('has-install-banner');
  }
  function showBanner() {
    if (document.getElementById('install-banner') || isStandalone() || !isMobile || dismissedRecently()) return;
    if (document.querySelector('.tour-overlay, .tour-tooltip, .tour-popover')) return;
    const b = document.createElement('div');
    b.id = 'install-banner';
    b.className = 'install-banner';
    b.setAttribute('role', 'region');
    b.setAttribute('aria-label', tx('menu'));
    b.innerHTML = `<img src="icons/icon-192.png" alt="" width="40" height="40">
      <p>${esc(tx('bannerText'))}</p>
      <button type="button" class="btn btn-primary btn-sm" data-ins="go">${esc(tx('bannerBtn'))}</button>
      <button type="button" class="install-banner-x" data-ins="x" aria-label="${esc(tx('bannerClose'))}" title="${esc(tx('bannerClose'))}">×</button>`;
    document.body.appendChild(b);
    document.documentElement.classList.add('has-install-banner');
    b.querySelector('[data-ins="go"]').addEventListener('click', () => {
      if (deferred) nativePrompt(); else openGuide();
    });
    b.querySelector('[data-ins="x"]').addEventListener('click', () => {
      try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (_) {}
      hideBanner();
    });
  }

  function init() {
    const btn = document.getElementById('install-launch');
    if (btn) {
      btn.addEventListener('click', () => {
        if (typeof window.__hymnCloseMenus === 'function') window.__hymnCloseMenus();
        openGuide();
      });
    }
    syncMenu();
    // 第一次進站先讓人看內容，6 秒後再出現提示
    setTimeout(showBanner, 6000);
    if (I18N.onChange) I18N.onChange(() => {
      syncMenu();
      if (document.getElementById('install-banner')) { hideBanner(); showBanner(); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.HymnInstall = { open: openGuide, canPrompt: () => Boolean(deferred), isStandalone };
})();
