/*
 * namehymn.js — 名字作詩歌：名字的屬靈意義
 * 規則與資料沿用「主恢復寶寶命名大師」（https://github.com/isaiahovercomer/baby-naming-master，
 * assets/meaning.js、assets/kw.js、assets/cn.js；資料 data/chars.json、terms.json、hymns.json、vp/*.json），
 * 規則說明見本 repo docs/name-hymn-rules.md。資料直接從命名大師網站讀取，字庫更新時這裏自動跟著更新。
 */
(function () {
  'use strict';

  const BASE = 'https://isaiahovercomer.github.io/baby-naming-master/';
  const CJK = /[㐀-鿿豈-﫿]/;

  // 「其、主、恩……」這類常用來組名字的字（同命名大師 cn.js 的 CONN）：[字義, 組合說法]
  const CONN = {
    其: ['祂的、神的', '祂（神）的{t}'], 恩: ['恩典', '蒙恩而有{t}'], 主: ['主', '主的{t}'], 蒙: ['蒙受', '蒙{t}'], 承: ['承受', '承受{t}'],
    慕: ['愛慕', '愛慕{t}'], 以: ['以……為', '以{t}為生命'], 心: ['心', '心中有{t}'], 信: ['信心', '憑信得著{t}'], 安: ['平安', '在{t}中有平安'],
    樂: ['喜樂', '以{t}為樂'], 光: ['光', '{t}的光'], 靈: ['靈', '在靈裏享受{t}'], 愛: ['愛', '愛{t}'], 頌: ['頌讚', '頌讚{t}'], 欣: ['欣喜', '因{t}而欣喜'],
    悅: ['喜悅', '以{t}為喜悅'], 初: ['起初', '起初的{t}'], 晨: ['早晨', '每早晨都是新的{t}'], 慈: ['恩慈', '恩慈與{t}'], 惠: ['恩惠', '{t}與恩惠'],
    嘉: ['嘉美', '嘉美的{t}'], 睿: ['睿智', '有智慧的{t}'], 寧: ['安寧', '{t}與安寧'], 念: ['記念', '記念{t}'], 望: ['盼望', '盼望{t}'], 恆: ['恆久', '恆久的{t}'],
    誠: ['真誠', '真誠的{t}'], 謙: ['謙卑', '謙卑而有{t}'], 柔: ['柔和', '柔和的{t}'], 詩: ['詩歌', '{t}的詩歌'], 馨: ['馨香', '{t}的馨香'], 霖: ['甘霖', '{t}如甘霖'],
    琳: ['美玉', '如美玉的{t}'], 賜: ['賜予', '神所賜的{t}'], 宣: ['宣揚', '宣揚{t}'], 得: ['得著', '得著{t}'], 雅: ['優雅', '優雅的{t}']
  };
  // 在聖經裏是不好意思的字，不從聖經解釋，改按讀音聯想
  const NEG = { 龍: '聖經裏的「龍」指撒但（啟12:9），所以不從聖經解釋這個字' };
  // 讀音相近時優先聯想到的字
  const PREF = new Set('恩榮光義信望愛聖靈奇生命救頌讚喜樂平安典慈約道真美德寶珍珠晨曦新活泉恆勝冠磐建謙柔溫和睦福賜祐佑誠潔清同話忠好');
  // 虛詞組成的詞語不拿來解釋名字
  const FUNC = new Set('其中 其他 其實 其餘 其次 尤其 與其 光是 用以 以及 以後 以前 以致 所以 可以 以為 因此 至於 既然 即使 只是 就是 乃是 雖然 然而 而且 並且 或者 如此 一同 一起 自己 之中 之後 之前 之間 其上 其下 以外 以內 以上 以下 不但 不僅 還是 正是 便是 也是 都是 已經 曾經 能夠 應當 若是'.split(' '));
  // 意義標籤 → 照著神經綸的說法（同命名大師 meaning.js 的 ECON）
  const ECON = {
    恩典: '享受基督作恩典', 平安: '在基督裏有平安', 喜樂: '在主裏常常喜樂', 光: '活在神的光中，也照亮別人', 生命: '有神的生命在裏面長大',
    新生: '在基督裏是新造', 建造: '被建造在基督的身體裏', 得勝: '作主的得勝者', 純潔: '單純、清潔地愛主', 忠信: '忠信地跟隨主',
    屬神: '分別歸神、屬於神', 憐憫: '常常蒙神憐憫', 愛: '被神的愛構成，也去愛人', 敬拜: '敬拜事奉神', 讚美: '常常讚美神',
    禱告: '活在禱告中', 豐盛: '享受基督追測不盡的豐富', 尊貴: '彰顯神的榮耀', 智慧: '以基督為智慧', 真理: '被神的話構成',
    信心: '憑信而活', 盼望: '有榮耀的盼望', 謙卑: '在神面前謙卑', 溫柔: '有基督柔和的性情', 勇敢: '剛強壯膽', 安息: '在基督裏得安息',
    變化: '在生命裏被變化', 寶貴: '被變化成為寶貴的材料', 盛裝神: '作盛裝神的器皿', 服事: '服事神也服事人', 神同在: '與神同行',
    救恩: '經歷神完整的救恩', 祝福: '蒙福也成為別人的福', 甘甜: '散發基督的馨香', 堅定: '在主裏堅定不移', 美麗: '活出基督的美麗',
    恩賜: '盡功用、供應別人', 牧養: '有牧人的心腸', 和睦: '與人和睦', 友誼: '在交通中與聖徒同心', 公義: '活出神的公義', 聖潔: '過聖別的生活'
  };
  // 意思相近的字（名字的字沒有一起出現在經文裏時，換成意思相近的字再找）
  const SYN = ['晨早朝曉曙旦旭', '光明亮輝耀暉照曦燦', '恩惠慈憐憫', '喜樂歡悅欣怡愉', '安平寧康靜', '信誠實忠真', '盼望冀', '生活命', '青翠綠茂蒼',
    '美佳嘉善好麗秀', '義公正直', '聖潔純淨清', '榮耀華', '勝克凱捷', '堅固剛強毅勇', '智慧聰哲睿知', '福祉祥祺禧祿', '慕想念思渴戀', '泉源湧流溪河',
    '星辰', '雨霖霈露', '香馨芳芬', '磐石岩', '樹林森松柏', '愛慈', '恩寵', '望盼'];

  let CH = null;
  let HY = null;
  let T = null;
  let basePromise = null;
  let termsPromise = null;
  let pinyinPromise = null;
  const VP = {};

  function getJson(path) {
    return fetch(BASE + path).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  }
  function loadBase() {
    if (!basePromise) {
      basePromise = Promise.all([getJson('data/chars.json'), getJson('data/hymns.json')]).then(([c, h]) => {
        CH = c || { c: {}, e: {}, s: {} };
        HY = h;
      });
    }
    return basePromise;
  }
  function loadTerms() {
    if (!termsPromise) termsPromise = getJson('data/terms.json').then((t) => { T = t || {}; });
    return termsPromise;
  }
  function loadPinyin() {
    if (window.pinyinPro) return Promise.resolve(true);
    if (!pinyinPromise) {
      pinyinPromise = new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = BASE + 'vendor/pinyin-pro.js';
        s.onload = () => resolve(Boolean(window.pinyinPro));
        s.onerror = () => resolve(false);
        document.head.appendChild(s);
      });
    }
    return pinyinPromise;
  }
  const shardOf = (c) => c.codePointAt(0) % 256;
  async function vpLoad(pairs) {
    const need = [...new Set(pairs.map(([a, b]) => shardOf(a < b ? a : b)))].filter((s) => !(s in VP));
    await Promise.all(need.map((s) => getJson(`data/vp/${s.toString(16).padStart(2, '0')}.json`).then((j) => { VP[s] = j || {}; })));
  }
  function vp(a, b) {
    if (a === b) return [];
    const [x, y] = a < b ? [a, b] : [b, a];
    const m = VP[shardOf(x)];
    return (m && m[x] && m[x][y]) || [];
  }
  const synOf = (c) => [...new Set(SYN.filter((g) => g.includes(c)).join('').replace(new RegExp(c, 'g'), ''))];

  // 去掉姓，只留名字：三個字以上（含複姓）取最後兩個字；兩個字以下就是名字本身
  function givenOf(full) {
    const c = [...String(full || '').replace(/[^㐀-鿿豈-﫿]/g, '')];
    if (c.length >= 3) return { surname: c.slice(0, c.length - 2).join(''), given: c.slice(-2).join('') };
    return { surname: '', given: c.join('') };
  }

  function hymnsFor(ch, max) {
    const ids = HY && HY.c && HY.c[ch];
    if (!ids) return '';
    return ids.slice(0, max || 2).map((i) => {
      const [b, n, cat] = HY.h[i];
      return `${b ? '補充本' : '大本'} ${n}（${String(cat || '').replace(/</g, '')}）`;
    }).join('、');
  }

  const linked = (c) => {
    const d = CH && CH.c[c];
    return Boolean(d && d.v && !(d.g || []).includes('不用'));
  };
  const pyOf = (c) => (window.pinyinPro ? window.pinyinPro.pinyin(c, { toneType: 'num' }) : '');
  const nearKey = (p) => p.replace(/\d/g, '').replace(/^zh/, 'z').replace(/^ch/, 'c').replace(/^sh/, 's').replace(/^[rn]/, 'l').replace(/^f/, 'h').replace(/eng$/, 'en').replace(/ing$/, 'in').replace(/ang$/, 'an');
  let PYI = null;
  function soundAlike(ch) {
    if (!window.pinyinPro || !CH) return null;
    if (!PYI) PYI = Object.keys(CH.c).filter(linked).map((c) => { const p = pyOf(c); return { c, p, b: p.replace(/\d/g, ''), n: nearKey(p), t: p.slice(-1) }; });
    const p = pyOf(ch);
    const b = p.replace(/\d/g, '');
    const n = nearKey(p);
    const t = p.slice(-1);
    let best = null;
    for (const x of PYI) {
      if (x.c === ch) continue;
      let sc = x.p === p ? 3 : x.b === b ? 2 : x.n === n ? 1 : 0;
      if (!sc) continue;
      if (x.t === t) sc += 0.4;
      if (PREF.has(x.c)) sc += 0.5;
      if (CH.c[x.c].s) sc += 0.2;
      if (!best || sc > best.sc) best = { ...x, sc };
    }
    return best ? { c: best.c, py: window.pinyinPro.pinyin(best.c), same: best.sc >= 2 } : null;
  }

  function fromChars(ch, homo) {
    const d = CH.c[ch];
    return {
      c: homo ? homo.from : ch,
      m: homo ? `${homo.gloss ? homo.gloss + '；' : ''}按讀音聯想到${homo.same ? '同音的' : '音近的'}「${ch}」（${homo.py}）＝${d.m}` : d.m,
      wish: d.w || '',
      tags: d.g || [],
      ref: d.v ? d.v[0] : '',
      verse: d.v ? String(d.v[2] || '').replace(/^…[，。；、：]+/, '…') : '',
      note_ref: d.s && d.s[0] ? d.s[0][0] : '',
      note: d.s && d.s[0] ? d.s[0][1] : '',
      homo: homo ? `${homo.neg || ''}${homo.neg ? '；' : ''}讀音聯想：${homo.from}→${ch}（這是按讀音的祝福，不是原本的字義）` : '',
      hymns: hymnsFor(ch, 2)
    };
  }

  function charTerm(ch) {
    if (!T) return null;
    let best = null;
    let bestQ = -Infinity;
    for (const [w, d] of Object.entries(T)) {
      if (!w.includes(ch) || d.bad || !d.def || FUNC.has(w) || (d.g || []).length < 2) continue;
      if (/[的之]/.test(w) && w.length > 4) continue;
      const q = (d.s ? 6 : 0) + (d.g || []).length - Math.abs(w.length - 2) * 1.5 + (d.v ? 1 : 0);
      if (q > bestQ) { bestQ = q; best = [w, d]; }
    }
    if (!best) return null;
    const [w, d] = best;
    return { w, m: `聖經詞語「${w}」：${(d.g || []).join('、')}`, tags: d.g || [], ref: d.v ? d.v[0] : '', note_ref: d.s && d.s[0] ? d.s[0][0] : '', note: d.s && d.s[0] ? d.s[0][1] : '' };
  }

  // 一個字：常用字庫（字義＋經文＋恢復本註解）→ 組名字的字 → 恢復本詞語 → 讀音聯想
  async function forChar(ch) {
    await loadBase();
    const d = CH.c[ch];
    if (d && linked(ch)) return fromChars(ch, null);
    const tryHomo = async (gloss) => {
      if (!(await loadPinyin())) return null;
      const h = soundAlike(ch);
      return h ? fromChars(h.c, { from: ch, gloss, neg: NEG[ch] || '', py: h.py, same: h.same }) : null;
    };
    if (d) {
      const h = await tryHomo(d.m);
      return h || { c: ch, m: d.m, wish: '', tags: [], ref: '', verse: '', note_ref: '', note: '', homo: '', hymns: '' };
    }
    const out = { c: ch, m: '', wish: '', tags: [], ref: '', verse: '', note_ref: '', note: '', homo: '', hymns: hymnsFor(ch, 2) };
    if (CONN[ch]) out.m = CONN[ch][0];
    await loadTerms();
    const term = charTerm(ch);
    if (term) {
      out.m = out.m ? `${out.m}；${term.m}` : term.m;
      out.tags = term.tags;
      out.ref = term.ref;
      out.note_ref = term.note_ref;
      out.note = term.note;
      return out;
    }
    if (out.m) return out;
    const h = await tryHomo('');
    return h || { ...out, m: '聖經裏沒有直接相關的詞語' };
  }

  async function together(given) {
    const g = [...given];
    if (g.length !== 2) return null;
    await vpLoad([[g[0], g[1]]]);
    let hits = vp(g[0], g[1]);
    let syn = null;
    if (!hits.length) {
      const pairs = [...synOf(g[0]).map((s) => [s, g[1]]), ...synOf(g[1]).map((s) => [g[0], s])];
      await vpLoad(pairs);
      for (const [a, b] of pairs) {
        const hs = vp(a, b);
        if (hs.length) { hits = hs; syn = g.includes(a) ? b : a; break; }
      }
    }
    if (!hits.length) return null;
    const h = hits.find((e) => e[2]) || hits[0];
    return { ref: h[0], text: h[1] + (syn ? `（意思相近：${syn}）` : ''), note_ref: h[2] || '', note: h[3] || '' };
  }

  const say = (w) => (w.length > 1 ? w.slice(0, -1).join('，') + '，也' + w[w.length - 1] : w[0]);

  async function explain(full) {
    const { surname, given } = givenOf(full);
    if (!given) return null;
    await loadBase();
    const chars = [];
    for (const c of [...given]) chars.push(await forChar(c));
    const tg = await together(given);
    const E = (CH && CH.e) || {};
    const econ = [];
    const wishes = [];
    for (const x of chars) {
      if (x.wish) wishes.push(x.wish);
      else {
        const t0 = (x.tags || []).find((t) => ECON[t]);
        if (t0) wishes.push(ECON[t0]);
      }
      const t = (x.tags || []).find((g) => E[g] && !econ.some((e) => e.tag === g));
      if (t && econ.length < 2) econ.push({ tag: t, text: String(E[t][0]).replace(/。$/, ''), ref: E[t][1] });
    }
    const uniq = [...new Set(wishes)];
    const summary = uniq.length ? `「${given}」盼望${say(uniq)}。` : '';
    return {
      full: String(full || '').trim(),
      surname,
      given,
      chars: chars.map((x) => ({ c: x.c, m: x.m, wish: x.wish, ref: x.ref, verse: x.verse, note_ref: x.note_ref, note: x.note, homo: x.homo, hymns: x.hymns })),
      together: tg,
      econ: econ.map((e) => ({ text: e.text, ref: e.ref })),
      summary
    };
  }

  window.HymnNames = { explain, givenOf, isCJK: (s) => CJK.test(s || '') };
})();
