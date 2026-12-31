/* The home screen of an iPhone (js/features/player/home_icon.js). The owner, 29 Dec 2026: "We should really make it easy", ask after
   winning level 2, "we still need to nudge players, not force". Before that a new player who went from board to board was never
   asked, a player from level 6 on was held by a screen without a way out, and the steps left out taps of newer iPhones.
   omasmahjong.nl is played by routing it to the test server, like t_must_move.js.
   (SHOTS=<folder> keeps a picture of every screen) */
'use strict';
const path = require('path');
const HOME = 'https://omasmahjong.nl/play/', PID = 'test-home-icon';
const ua = (v, os = '18_7') => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v} Mobile/15E148 Safari/604.1`;
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const SAVE = { pid: PID, name: 'Riet', avatar: '🌷', level: 2, sunSeen: true, moveAsked: true, stars: { 1: 3 }, lvlPts: { 1: 900 } };
const routes = lib => [[HOME + '**', async route => { const u = new URL(route.request().url());
  // (a page that goes away or loads again drops its requests halfway)
  try { await route.fulfill({ response: await route.fetch({ url: lib.server.url + u.pathname.replace(/^.*?\/play\//, '') }) }); } catch (e) { if (!/disposed|closed|handled/.test(e.message)) throw e; } }]];
function init(arg) {
  window.__fbKey = 'test-key';
  window.__move = { on: true, home: arg.home };
  try { delete Navigator.prototype.serviceWorker; } catch (e) { }
  if (arg.ua) Object.defineProperty(navigator, 'userAgent', { get: () => arg.ua });
  if (arg.pad) { Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); }
  if (arg.brave) Object.defineProperty(navigator, 'brave', { get: () => ({}) });
  if (arg.ff) window.__firefox__ = {};
  Object.defineProperty(navigator, 'clipboard', { get: () => ({ writeText: async x => { window.copied = x; } }) });
  if (arg.standalone) Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true });
}
const open = async (t, lib, state, { arg = {}, ...more } = {}) => {
  const p = await t.phone({ db: new lib.FakeDB({ scores: {} }), ios: true, init, initArg: { home: HOME, ...arg }, routes: routes(lib), url: HOME, state, ...more });
  await p.waitForFunction(() => window.__mjReady === true && !window.__mjMoving, null, { timeout: 15000 });
  return p;
};
const kind = p => p.evaluate(() => { const d = document.querySelector('#mustMove'); return d ? d.dataset.kind : ''; });
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }) : null;
// the way out of a win screen, as WinOnward gets it
const winOf = (p, lv, first = []) => p.evaluate(([lv, first]) => { S.level = lv + 1; S.stars[lv] = 3; save(); window.went = 0; const a = adBeforeNext; adBeforeNext = (w, f) => { window.went++; adBeforeNext = a; }; WinOnward.go({ next: { level: lv + 1 }, first }, 'next'); }, [lv, first]);

module.exports = [
  {
    name: 'home icon: after winning level 2 an iPhone player is asked once a day, not after level 1; "Later" plays on',
    async run(t, lib) {
      const p = await open(t, lib, SAVE);
      await winOf(p, 1); t.eq([await kind(p), await p.evaluate(() => went)], ['', 1], 'after level 1: straight on');
      await winOf(p, 2); t.eq([await kind(p), await p.evaluate(() => went)], ['offer', 0], 'after level 2: the question, and the next board waits');
      await p.click('#mmLater'); t.eq([await kind(p), await p.evaluate(() => went)], ['', 1], '"Later": the next board');
      await winOf(p, 3); t.eq([await kind(p), await p.evaluate(() => went)], ['', 1], 'not twice on one day');
      await p.evaluate(() => { S.homeAsk = '2026-01-01'; }); await winOf(p, 4);
      t.eq(await kind(p), 'offer', 'another day: again'); t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'home icon: a player far along gets the question with "Later", never a screen without a way out',
    async run(t, lib) {
      const p = await open(t, lib, { ...SAVE, level: 40, stars: { 1: 3, 39: 3 } });
      await p.waitForSelector('#mustMove', { timeout: 20000 });
      t.eq([await kind(p), await p.evaluate(() => !!document.querySelector('#mmLater'))], ['offer', true], 'level 40: asked, with "Later"');
      await p.click('#mmLater'); await lib.sleep(9000);
      t.eq([await kind(p), await p.evaluate(() => location.search)], ['', ''], 'and it stays away');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'home icon: the taps of this very iPhone, both languages, nothing cut off and the arrow free',
    async run(t, lib) {
      const WANT = { '27.0': [5, 'left', /linksonder|Bottom left/], '26.2': [5, 'right', /rechtsonder|Bottom right/], '18.0': [3, 'mid', /onderaan|At the bottom/], pad: [3, '', /rechtsboven|Top right/] };
      await Promise.all([[392, 709, 'nl'], [392, 709, 'en'], [320, 508, 'nl'], [320, 508, 'en']].map(async ([w, h, lang]) => {
        for (const v of Object.keys(WANT)) {
          const p = await open(t, lib, { ...SAVE, level: 3, lang }, { size: [w, h], lang, scale: process.env.SHOTS ? 2 : 1, arg: v === 'pad' ? { ua: IPAD, pad: true } : { ua: ua(v) } });
          await winOf(p, 2); t.eq(await kind(p), 'offer', `${v} ${lang} ${w}: asked`); await shot(p, `offer-${v}-${lang}-${w}`);
          const fits = () => p.evaluate(() => { const b = document.querySelector('.mu-box'), r = b.getBoundingClientRect(), a = document.querySelector('.hi-here');
            return { cut: b.scrollHeight - b.clientHeight > 1 || r.bottom > innerHeight || r.top < 0, wide: [...b.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.closest('svg')).length, arrow: !a || a.getBoundingClientRect().top >= r.bottom }; });
          const OK = { cut: false, wide: 0, arrow: true };
          t.eq(await fits(), OK, `${v} ${lang} ${w}: the question fits`);
          await p.click('#hiHow'); await p.waitForSelector('#mustMove[data-kind=ios]', { timeout: 10000 }); await shot(p, `steps-${v}-${lang}-${w}`);
          const a = await p.evaluate(() => ({ rows: document.querySelectorAll('.hi-row').length, side: (document.querySelector('.hi-here') || { className: '' }).className.replace(/hi-here ?/, ''), first: document.querySelector('.hi-row').innerText }));
          t.eq([a.rows, a.side, WANT[v][2].test(a.first)], [WANT[v][0], WANT[v][1], true], `${v} ${lang} ${w}: the taps`, a);
          t.eq(await fits(), OK, `${v} ${lang} ${w}: the steps fit`);
          await p.click('#hiOther'); await shot(p, `other-${v}-${lang}-${w}`);
          t.eq(await p.evaluate(() => [/beginscherm|Home/.test(document.querySelector('.hi-other').innerText), /icoon|icon/.test(document.querySelector('.hi-other .hi-then').innerText), document.querySelectorAll('.hi-other small .mu-sym').length]), [true, true, 3], `${v} ${lang} ${w}: the general steps name both first buttons, the round one, and what comes after`);
          t.eq([await fits(), await p.evaluate(() => [/support@/.test(document.querySelector('.hi-other').innerText), ...['.hi-main', '#hiOther'].map(q => document.querySelector(q).offsetHeight)])], [OK, [true, 0, 0]], `${v} ${lang} ${w}: the general steps fit`);
          await p.click('#mmLater'); t.eq([await kind(p), await p.evaluate(() => [location.search, went])], ['', ['', 1]], `${v} ${lang} ${w}: "Later" plays on, a clean address`);
          t.eq(p.errors, [], 'no errors'); await p.ctx.close();
        }
      }));
    },
  },
  {
    name: 'home icon: the icon opens with the game and says it worked; Safari then says where the game is; no code, no steps',
    async run(t, lib) {
      const db = new lib.FakeDB({ scores: {} }), p = await open(t, lib, { ...SAVE, level: 3 }, { db });
      await winOf(p, 2); await p.click('#hiHow'); await p.waitForSelector('#mustMove[data-kind=ios]', { timeout: 10000 });
      const url = await p.evaluate(() => location.href), code = new URL(url).searchParams.get('overzetten');
      t.ok(/^[A-Z0-9]{8}$/.test(code || '') && !!db.get('handover/' + code), 'the address holds the code for the icon', url);
      await p.click('#mmLater');
      const icon = await t.phone({ db, ios: true, scale: process.env.SHOTS ? 2 : 1, init, initArg: { home: HOME, standalone: true }, routes: routes(lib), url, state: null });
      await icon.waitForSelector('#mvOk', { timeout: 20000 }); await lib.sleep(500); await shot(icon, 'done');
      t.eq([await icon.evaluate(() => [S.pid, S.level]), /Gelukt/.test((await lib.modal(icon)).title)], [[PID, 3], true], 'her own game, and "Gelukt!"');
      await icon.click('#mvOk'); await lib.sleep(1500); t.eq(await kind(icon), '', 'the icon asks nothing');
      await p.evaluate(() => { show('home'); document.dispatchEvent(new Event('visibilitychange')); });   // (she comes back to Safari)
      await p.waitForSelector('#mustMove[data-kind=done]', { timeout: 20000 }); t.ok(true, 'Safari says where the game is, also after "Later"');
      const q = await open(t, lib, { ...SAVE, pid: PID + '2', level: 3 });
      await winOf(q, 2); await q.evaluate(() => { dbSend = async () => ({ ok: false }); }); await q.click('#hiHow');
      await q.waitForFunction(() => !document.querySelector('#mustMove'), null, { timeout: 15000 });
      t.eq(await q.evaluate(() => [location.search, went, /lukt nu even niet/.test(document.body.innerText)]), ['', 1, true], 'no code: no steps to an empty game, and she plays on');
      t.eq([...p.errors, ...icon.errors, ...q.errors], [], 'no errors');
    },
  },
  {
    name: 'home icon: Firefox, Chrome and Edge get their own taps, or the way through Safari; other browsers are not asked',
    async run(t, lib) {
      const b = (token, os = '18_7') => `Mozilla/5.0 (iPhone; CPU iPhone OS ${os} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${token} Mobile/15E148 Safari/604.1`;
      // [browser, what it tells us, the way, the first tap]
      const ALL = [['chrome', { ua: b('CriOS/143.0.7499.92') }, 'chrome', /naast het adres|Next to the address/], ['chrome-ipad', { pad: true, ua: IPAD.replace('Version/26.0', 'CriOS/143.0') }, 'chrome', /naast het adres|Next to/],
        ['firefox', { ua: b('FxiOS/146.0') }, 'other', /in het.menu|in the.menu/], ['firefox-hidden', { ff: true, ua: ua('26.2') }, 'other', /menu/], ['edge', { ua: b('Version/26.0 EdgiOS/143.0.3650.80') }, 'other', /menu/],
        ['chrome-old', { ua: b('CriOS/110.0', '16_3') }, 'safari']];
      const PICS = ['chrome', 'firefox'];
      for (const [name, arg] of [['duck', { ua: b('Version/26.2') + ' DuckDuckGo/7' }], ['google', { ua: b('GSA/399.0') }], ['unknown', { ua: b('') }], ['brave', { brave: true, ua: ua('26.2') }]]) {
        const p = await open(t, lib, { ...SAVE, level: 3 }, { arg }); await winOf(p, 2);
        t.eq([await p.evaluate(() => Move.canHome()), await kind(p)], [false, ''], name + ': not asked'); t.eq(p.errors, [], 'no errors'); await p.ctx.close();
      }
      for (const [name, arg, way, first] of ALL) for (const [w, h, lang] of PICS.includes(name) ? [[392, 709, 'nl'], [392, 709, 'en'], [320, 508, 'nl'], [320, 508, 'en']] : [[392, 709, 'nl']]) {
        const at = `${name} ${lang} ${w}`, p = await open(t, lib, { ...SAVE, level: 3, lang }, { size: [w, h], lang, scale: process.env.SHOTS ? 2 : 1, arg });
        await winOf(p, 2); t.eq(await kind(p), 'offer', at + ': asked');
        await p.click('#hiHow'); await p.waitForSelector('#mustMove[data-kind=ios]', { timeout: 10000 }); await shot(p, `steps-${name}-${lang}-${w}`);
        const fits = () => p.evaluate(() => { const b = document.querySelector('.mu-box'), r = b.getBoundingClientRect(), c = document.querySelector('#hiCopy'); if (c && c.offsetHeight && c.nextElementSibling.getBoundingClientRect().top < c.getBoundingClientRect().bottom + 6) return 'the button lies on the line'; return b.scrollHeight - b.clientHeight <= 1 && r.bottom <= innerHeight && r.top >= 0 && ![...b.querySelectorAll('*')].some(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.closest('svg')); });
        t.eq([await p.evaluate(() => HomeIcon.which()), await fits(), await p.evaluate(() => !!document.querySelector('.hi-here'))], [way, true, false], at + ': its way, it fits, and no arrow to a place we do not know');
        if (first) { t.ok(first.test(await p.evaluate(() => document.querySelector('.hi-row').innerText)), at + ': the first tap'); await p.click('#hiOther'); await shot(p, `other-${name}-${lang}-${w}`); t.eq(await fits(), true, at + ': the way through Safari fits'); }
        await p.click('#hiCopy'); await p.waitForFunction(() => /Safari/.test(document.querySelector('#hiCopy').innerText));
        t.eq(await p.evaluate(() => [window.copied === location.href, /[?&]overzetten=[A-Z0-9]{8}/.test(window.copied)]), [true, true], at + ': the copied address holds the code');
        await p.click('#mmLater'); t.eq([await kind(p), await p.evaluate(() => [location.search, went])], ['', ['', 1]], at + ': "Later" plays on');
        t.eq(p.errors, [], 'no errors'); await p.ctx.close();
      }
    },
  },
  {
    name: 'home icon: from Firefox to Safari with the copied address the game comes along, Safari asks, Firefox says where it is',
    async run(t, lib) {
      const db = new lib.FakeDB({ scores: {} }), p = await open(t, lib, { ...SAVE, level: 3 }, { db, arg: { ua: ua('26.2').replace('Version/26.2', 'FxiOS/146.0') } });
      await winOf(p, 2); await p.click('#hiHow'); await p.waitForSelector('#mustMove[data-kind=ios]', { timeout: 10000 });
      await p.click('#hiOther'); await p.click('#hiCopy'); await p.waitForFunction(() => window.copied);
      const url = await p.evaluate(() => window.copied);
      const q = await t.phone({ db, ios: true, init, initArg: { home: HOME, ua: ua('26.2') }, routes: routes(lib), url, state: null });
      await q.waitForSelector('#mvOk', { timeout: 20000 }); t.eq(await q.evaluate(() => [S.pid, S.level]), [PID, 3], 'her own game in Safari');
      await q.click('#mvOk'); await q.waitForSelector('#mustMove[data-kind=offer]', { timeout: 10000 });
      await q.click('#hiHow'); await q.waitForSelector('#mustMove[data-kind=ios]', { timeout: 10000 }); t.eq(await q.evaluate(() => HomeIcon.which()), '26', 'and Safari shows its own taps');
      await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
      await p.waitForSelector('#mustMove[data-kind=done]', { timeout: 20000 }); t.ok(/in Safari/.test(await p.evaluate(() => document.querySelector('#mustMove h1').innerText)), 'Firefox says the game is in Safari');
      t.eq([...p.errors, ...q.errors], [], 'no errors');
    },
  },
  {
    name: 'home icon: an icon opened after its code ran out gets the game after all; a reload keeps the steps and the code',
    async run(t, lib) {
      const db = new lib.FakeDB({ scores: {} }), p = await open(t, lib, { ...SAVE, level: 3 }, { db });
      await winOf(p, 2); await p.click('#hiHow'); await p.waitForSelector('#mustMove[data-kind=ios]', { timeout: 10000 });
      const url = await p.evaluate(() => location.href), code = new URL(url).searchParams.get('overzetten');
      await p.reload(); await p.waitForSelector('#mustMove[data-kind=ios]', { timeout: 15000 });
      t.eq(await p.evaluate(() => new URLSearchParams(location.search).get('overzetten')), code, 'after a reload: the steps again, with the same code in the address');
      await p.click('#mmLater');
      const old = 3 * 3600000;   // (three hours later)
      await p.evaluate(ms => { const l = JSON.parse(localStorage.getItem('omamj.move')); l.t -= ms; l.at -= ms; localStorage.setItem('omamj.move', JSON.stringify(l)); }, old);
      const was = await p.evaluate(ms => Date.now() - ms, old);   // (a test page has its own clock)
      await p.goto('about:blank'); db.get('handover/' + code).t = was;   // (and the browser closed)
      const icon = await t.phone({ db, ios: true, scale: process.env.SHOTS ? 2 : 1, init, initArg: { home: HOME, standalone: true }, routes: routes(lib), url, state: null });
      await icon.waitForSelector('#hiRetry', { timeout: 20000 }); await lib.sleep(400); await shot(icon, 'late'); t.ok(true, 'the icon says where the game is, no empty game without a word');
      await p.goto(HOME); await p.waitForFunction(() => window.__mjReady === true); await p.evaluate(() => show('home'));
      const till = Date.now() + 20000; while (Date.now() < till && !(db.get('handover/' + code) && db.get('handover/' + code).t !== was)) await lib.sleep(300);
      t.ok(Date.now() < till, 'the browser makes the same code good again');
      await icon.click('#hiRetry'); await icon.waitForSelector('#mvOk', { timeout: 20000 });
      t.eq(await icon.evaluate(() => [S.pid, S.level]), [PID, 3], 'the same icon now has her game');
      t.eq([...p.errors, ...icon.errors], [], 'no errors');
    },
  },
  /* The owner, 30 Dec 2026: "Apple users to jump into the game and get explained to put it on the start screen. After some levels
     they get nudged." */
  {
    name: 'home icon: someone new on an iPhone is asked once at the start, and again after winning level 2',
    async run(t, lib) {
      const asked = p => p.waitForSelector('#mustMove[data-kind=offer]', { timeout: 10000 });
      for (const [size, lang] of [[[392, 709], 'nl'], [[320, 508], 'en']]) {
        const p = await open(t, lib, null, { size, locale: lang === 'nl' ? 'nl-NL' : 'en-GB', scale: process.env.SHOTS ? 2 : 1 });
        await asked(p); await shot(p, `new-${lang}-${size[0]}`);
        t.eq(await p.evaluate(() => S.lang), lang, `${lang}: in the language of the phone`);
        t.eq(await p.evaluate(() => [!!document.querySelector('.mu-safe'), document.querySelector('.mu-box').getBoundingClientRect().bottom <= innerHeight]), [false, true], `${lang}: nothing about her levels, she has none yet`);
        await p.click('#hiHow'); await p.waitForSelector('#mustMove[data-kind=ios]', { timeout: 10000 }); await shot(p, `new-steps-${lang}-${size[0]}`);
        t.eq(await p.evaluate(() => location.search), '', `${lang}: no code in the address, there is nothing to bring along`);
        await p.click('#mmLater'); t.eq(await kind(p), '', `${lang}: "Later" is the game`);
        await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await lib.sleep(2500);
        t.eq(await kind(p), '', `${lang}: not a second time`);
        await p.evaluate(() => { S.name = 'Test'; });
        await winOf(p, 2); t.eq(await kind(p), 'offer', `${lang}: after winning level 2 she is asked again, also on the same day`);
        t.eq(p.errors, [], 'no errors'); await p.ctx.close();
      }
      const android = await open(t, lib, null, { arg: { ua: 'Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' } });
      const played = await open(t, lib, { ...SAVE, level: 2 });
      await lib.sleep(2500);
      t.eq([await kind(android), await kind(played)], ['', ''], 'not on Android, not for somebody who plays already');
    },
  },
  {
    name: 'home icon: a link opened inside Instagram or Facebook asks too and shows the way to Safari; after level 2 the game comes along',
    async run(t, lib) {
      const own = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 ';
      for (const [name, tail, size, lang] of [['instagram', 'Instagram 410.0', [392, 709], 'nl'], ['facebook', '[FBAN/FBIOS;FBAV/540.0]', [320, 508], 'en']]) {
        const p = await open(t, lib, null, { size, locale: lang === 'nl' ? 'nl-NL' : 'en-GB', scale: process.env.SHOTS ? 2 : 1, arg: { ua: own + tail } });
        const steps = async () => { await p.click('#hiHow'); await p.waitForSelector('#mustMove[data-kind=ios] #hiCopy', { timeout: 10000 }); };
        await p.waitForSelector('#mustMove[data-kind=offer]', { timeout: 10000 });
        await steps(); await shot(p, `inapp-${name}-${lang}-${size[0]}`);
        t.eq(await p.evaluate(() => { const b = document.querySelector('.mu-box'); return [b.scrollHeight - b.clientHeight <= 1, b.getBoundingClientRect().bottom <= innerHeight, location.search]; }), [true, true, ''], `${name}: it fits, and nothing to bring along yet`);
        await p.click('#mmLater'); t.eq(await kind(p), '', `${name}: "Later" is the game`);
        await p.evaluate(() => { S.name = 'Test'; });
        await winOf(p, 2); t.eq(await kind(p), 'offer', `${name}: asked again after winning level 2`);
        await steps(); t.ok(await p.evaluate(() => /[?&]overzetten=/.test(location.search)), `${name}: now the address holds the moving code`);
        t.eq(p.errors, [], 'no errors'); await p.ctx.close();
      }
    },
  },
];
