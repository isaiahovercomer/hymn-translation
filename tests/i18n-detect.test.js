const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const I18N_SOURCE = fs.readFileSync('i18n.js', 'utf8');

function loadI18n({ languages, language, savedLang, search = '' } = {}) {
  const storage = new Map();
  if (savedLang !== undefined) storage.set('hymn-lang', savedLang);

  const windowObj = {
    location: { search },
    addEventListener() {},
    matchMedia: () => ({ matches: false })
  };
  const navigatorObj = {};
  if (languages !== undefined) navigatorObj.languages = languages;
  if (language !== undefined) navigatorObj.language = language;

  const documentObj = {
    documentElement: { lang: 'zh-Hant', dataset: {} },
    title: '',
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null
  };

  const context = {
    window: windowObj,
    document: documentObj,
    navigator: navigatorObj,
    URLSearchParams,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => { storage.set(k, String(v)); },
      removeItem: (k) => { storage.delete(k); }
    },
    Set,
    console
  };
  vm.runInNewContext(I18N_SOURCE, context);
  return { i18n: windowObj.__hymnI18n, storage, documentObj };
}

test('zh-* system languages default to zh-Hant', () => {
  for (const loc of ['zh-TW', 'zh-HK', 'zh-CN', 'zh', 'zh-Hant', 'zh-Hans']) {
    const { i18n } = loadI18n({ languages: [loc] });
    assert.equal(i18n.getLang(), 'zh-Hant', `expected zh-Hant for ${loc}`);
  }
});

test('non-zh system languages default to en', () => {
  for (const loc of ['en-US', 'en', 'ja-JP', 'ko-KR', 'fr-FR']) {
    const { i18n } = loadI18n({ languages: [loc] });
    assert.equal(i18n.getLang(), 'en', `expected en for ${loc}`);
  }
  const { i18n: enFirst } = loadI18n({ languages: ['en-US', 'zh-TW'] });
  assert.equal(enFirst.getLang(), 'en');
});

test('falls back to navigator.language when navigator.languages is missing or empty', () => {
  assert.equal(loadI18n({ languages: [], language: 'zh-TW' }).i18n.getLang(), 'zh-Hant');
  assert.equal(loadI18n({ language: 'ja-JP' }).i18n.getLang(), 'en');
  assert.equal(loadI18n({}).i18n.getLang(), 'en');
});

test('saved localStorage hymn-lang and URL ?lang= take priority over system detection', () => {
  assert.equal(loadI18n({ languages: ['en-US'], savedLang: 'zh-Hant' }).i18n.getLang(), 'zh-Hant');
  assert.equal(loadI18n({ languages: ['zh-TW'], savedLang: 'en' }).i18n.getLang(), 'en');
  assert.equal(loadI18n({ languages: ['zh-TW'], savedLang: 'zh-Hant', search: '?lang=en' }).i18n.getLang(), 'en');
});

test('setLang persists to hymn-lang and updates html lang', () => {
  const { i18n, storage, documentObj } = loadI18n({ languages: ['ja-JP'] });
  assert.equal(i18n.getLang(), 'en');
  i18n.setLang('zh-Hant');
  assert.equal(storage.get('hymn-lang'), 'zh-Hant');
  assert.equal(documentObj.documentElement.lang, 'zh-Hant');
  i18n.setLang('en');
  assert.equal(storage.get('hymn-lang'), 'en');
  assert.equal(documentObj.documentElement.lang, 'en');
});
