/* Players we know play in the app (js/features/player/move.js "Play in the app"). The owner, 23 Dec 2026: "We doint want to
   show this to new players at all. Only to players we know already have progress on the app. Those we want to move to the
   app depending on what they are on now", and "if they can ahve the app/webapp and thats proven from previous data then we
   should force them to play in the app". So: a new player is asked nothing; a known player in Safari on an iPhone or in a
   browser on Android gets a screen without "Later"; so does a phone the database refuses, and an icon on an old address.
   omasmahjong.nl is played by routing it to the test server, like t_move.js. */
'use strict';
const HOME = 'https://omasmahjong.nl/play/', PREV = 'https://omajong.nl/play/', GH = 'https://old-address.github.io/oma-mahjong/play/';
const PID = 'test-must';
const SAVE = { pid: PID, name: 'Riet', avatar: '🌷', level: 40, sunSeen: true, moveAsked: true, iosTip: true, stars: { 1: 3, 2: 2, 39: 3 }, lvlPts: { 1: 900, 2: 700, 39: 1200 } };
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const FACEBOOK = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0]';

const serve = lib => async route => {
  const u = new URL(route.request().url());
  return route.fulfill({ response: await route.fetch({ url: lib.server.url + u.pathname.replace(/^.*?\/play\//, '') }) });
};
// (apk: does the website serve the app? The must-move screen for Android only comes when it does)
const routes = (lib, apk = true) => [[HOME + '**', serve(lib)], [PREV + '**', serve(lib)], [GH + '**', serve(lib)],
  ['https://omasmahjong.nl/apk.json**', route => route.fulfill(apk ? { status: 200, contentType: 'application/json', body: '{"code":140}' } : { status: 404, body: '' })]];
function init(arg) {
  window.__fbKey = 'test-key';
  if (arg.family) window.__familyLaunch = true;   // (families on: the app's invite door)
  window.__move = { on: true, home: arg.home || location.origin + '/' };
  if (/^(omasmahjong|omajong)\.nl$|github\.io$/.test(location.hostname)) try { delete Navigator.prototype.serviceWorker; } catch (e) { }
  if (arg.ua) Object.defineProperty(navigator, 'userAgent', { get: () => arg.ua });
  if (arg.standalone) Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true });
}
const ready = async p => { await p.waitForFunction(() => window.__mjReady === true && !window.__mjMoving, null, { timeout: 15000 }); };
const must = p => p.evaluate(() => { const d = document.querySelector('#mustMove'); return d ? d.dataset.kind : ''; });
const back = p => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));   // (the player comes back to this tab)

module.exports = [
  {
    name: 'must move: a new player hears of no old game; an iPhone browser gets only the home-screen question; Android, a computer and an icon get nothing',
    async run(t, lib) {
      const { FakeDB, modal, sleep } = lib;
      const open = (state, opts = {}, arg = {}) => t.phone({ db: new FakeDB({ scores: {} }), ...opts, init, initArg: { home: HOME, ...arg }, routes: routes(lib), url: HOME, state });
      for (const [who, p, kind = ''] of [   // ('offer': the home-screen question with "Later", asked at once since 30 Dec 2026)
        ['new in Safari', await open(null, { ios: true }), 'offer'], ['new on Android', await open(null, {}, { ua: ANDROID })],
        ['a fresh home-screen icon on an iPhone', await open(null, { ios: true }, { standalone: true })],
        ['level 2 in Safari', await open({ ...SAVE, level: 2, stars: { 1: 3 }, lvlPts: {} }, { ios: true })],   // (after winning level 2 she is asked: t_home_icon.js)
        ['level 40 on a computer', await open(SAVE)],
        ['level 40 in the Facebook browser', await open(SAVE, { ios: true }, { ua: FACEBOOK }), 'offer'],
        ['level 40 in a home-screen icon at the new address', await open(SAVE, { ios: true }, { standalone: true })],
      ]) {
        await ready(p); await sleep(3500);
        const m = await modal(p);
        t.eq([await must(p), m && /Speelde je al/.test(m.title) || false, await p.evaluate(() => location.search)], [kind, false, ''], who + ': only the screen meant for them, no question about an old game, a clean address');
        t.eq(p.errors, [], who + ': no errors');
      }
    },
  },
  {
    name: 'must move: an iPhone player in Safari gets the home-screen steps, the new icon opens with the whole game, and Safari then says where the game is',
    async run(t, lib) {
      const { FakeDB, modal, click, sleep } = lib;
      const db = new FakeDB({ scores: {} });
      const safari = await t.phone({ db, ios: true, init, initArg: { home: HOME }, routes: routes(lib), url: HOME, state: SAVE });
      await safari.waitForSelector('#mustMove[data-kind=offer]', { timeout: 15000 });
      t.eq(await safari.evaluate(() => location.search), '', 'the question alone makes no code');
      await click(safari, '#hiHow'); await safari.waitForSelector('#mustMove[data-kind=ios]', { timeout: 15000 });
      const a = await safari.evaluate(() => ({ kind: document.querySelector('#mustMove').dataset.kind, text: document.querySelector('#mustMove').innerText,
        buttons: document.querySelectorAll('#mustMove button, #mustMove a').length, code: new URLSearchParams(location.search).get('overzetten') || '',
        manifest: !!document.querySelector('link[rel="manifest"]'), free: modalFree(), over: document.elementFromPoint(196, 60).closest('#mustMove') !== null }));
      t.eq([a.kind, a.buttons, a.manifest, a.free, a.over], ['ios', 2, false, false, true], 'the screen with the steps lies over everything', a);
      t.ok(/Tik onderaan op/.test(a.text) && /Zet op beginscherm/.test(a.text) && /Voeg toe/.test(a.text) && /Later/.test(a.text), 'it says how, always with "Later"', a.text);
      t.ok(/^[A-Z0-9]{8}$/.test(a.code) && !!db.get('handover/' + a.code), 'the address holds a moving code, so "Zet op beginscherm" saves it in the icon', a.code);
      await safari.evaluate(() => { try { closeModal(); } catch (e) { } }); await sleep(600);
      t.eq(await must(safari), 'ios', 'closing pop-ups does not take it away');

      // the icon made from that address: its own empty storage, and the game comes by itself
      const url = await safari.evaluate(() => location.href);
      const icon = await t.phone({ db, ios: true, init, initArg: { home: HOME, standalone: true }, routes: routes(lib), url, state: null });
      await icon.waitForFunction(pid => window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.pid === pid && !location.search, PID, { timeout: 12000 });
      t.eq(await icon.evaluate(() => [__mj.S.level, __mj.S.name, Object.keys(__mj.S.stars).length]), [40, 'Riet', 3], 'the new icon has the whole game, without typing anything');
      await icon.waitForSelector('#mvOk', { timeout: 6000 }); await click(icon, '#mvOk');
      await sleep(3500);
      t.eq([await must(icon), await modal(icon)], ['', null], 'and it plays there: no must-move screen in the icon');
      // the icon opens with the same address every time: the used code is no news
      await icon.goto(url); await ready(icon); await sleep(2500);
      t.eq([await modal(icon), await icon.evaluate(() => __mj.S.level)], [null, 40], 'the next start from the icon is a plain start (no "code is wrong")', await modal(icon));
      t.eq(icon.errors, [], 'icon: no errors');

      // back in Safari: the game lives on the home screen now, for good
      await back(safari);
      await safari.waitForSelector('#mustMove[data-kind="done"]', { timeout: 15000 });
      t.ok(/Je spel staat op je beginscherm/.test(await safari.evaluate(() => document.querySelector('#mustMove').innerText)), 'Safari says the game is on the home screen');
      await safari.goto(HOME); await ready(safari);
      await safari.waitForSelector('#mustMove[data-kind="done"]', { timeout: 15000 });
      t.ok(true, 'and says so again at the next visit');
      // opened again days later, on a phone that forgot it (every save was refused meanwhile): not "mail the maker"
      await safari.evaluate(() => { delete S.movedOut; S.refused = Date.now() - 4 * 864e5; save(); });
      await safari.goto(HOME); await ready(safari);
      await safari.waitForSelector('#mustMove', { timeout: 15000 });
      t.eq(await must(safari), 'done', 'days later, with every save refused meanwhile: still "your game is on your home screen"');
      t.eq(safari.errors, [], 'Safari: no errors');
    },
  },
  {
    name: 'must move: an Android player in a browser gets "download the app" and "move my game" without "Later"; the app takes the game in through its invite door',
    async run(t, lib) {
      const { FakeDB, modal, sleep } = lib;
      const db = new FakeDB({ scores: {} });
      // the app is not on the website (yet): nobody is locked in front of a download that is not there
      const none = await t.phone({ db: new FakeDB({ scores: {} }), init, initArg: { home: HOME, ua: ANDROID }, routes: routes(lib, false), url: HOME, state: { ...SAVE, pid: 'test-must-n' } });
      await ready(none); await sleep(4000);
      t.eq(await must(none), '', 'no screen while the website has no app to download');

      const web = await t.phone({ db, init, initArg: { home: HOME, ua: ANDROID }, routes: routes(lib), url: HOME, state: SAVE });
      await web.waitForSelector('#mustMove[data-kind="android"]', { timeout: 15000 });
      await web.waitForFunction(() => /^omajong:\/\/join\?kring=[A-Z0-9]{8}$/.test(document.querySelector('#apMove').getAttribute('href') || ''), null, { timeout: 15000 });
      const a = await web.evaluate(() => ({ get: document.querySelector('#apGet').getAttribute('href'), move: document.querySelector('#apMove').getAttribute('href'),
        text: document.querySelector('#mustMove').innerText, n: document.querySelectorAll('#mustMove button, #mustMove a').length }));
      t.eq([a.get, a.n, /Later/.test(a.text)], ['https://omasmahjong.nl/Omajong.apk', 2, false], 'two buttons: the app from the website, and "move my game"; no "Later"', a);
      const code = a.move.slice(-8);
      t.ok(!!db.get('handover/' + code), 'button 2 opens the app with a moving code', a.move);
      await web.evaluate(() => { const g = document.querySelector('#apMove'); g.addEventListener('click', e => e.preventDefault()); g.click(); });
      t.ok(await web.evaluate(c => document.querySelector('#apCode').innerText.includes(c) && /Voortgang terugzetten/.test(document.querySelector('#apCode').innerText), code), 'after the tap the code is on screen too, with where to type it in the app');

      // the app: the code arrives where an invite code would (omajong://join?kring=CODE, MainActivity passes it to joinInvite)
      const app = await t.phone({ db, init, initArg: { ua: ANDROID, standalone: true, family: true }, state: null });   // (its own address is its home, as in the app)
      await ready(app); await sleep(800);
      await app.evaluate(c => window.joinInvite(c), code);
      await app.waitForFunction(pid => window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.pid === pid, PID, { timeout: 12000 });
      t.eq(await app.evaluate(() => [__mj.S.level, __mj.S.name, __mj.S.inviteCode || '']), [40, 'Riet', ''], 'the app has the whole game, and the code is not kept as an invite');
      t.eq(app.errors, [], 'app: no errors');

      await back(web);
      await web.waitForSelector('#mustMove[data-kind="done"]', { timeout: 15000 });
      t.eq(await web.evaluate(() => [/Je spel staat in de app/.test(document.querySelector('#mustMove').innerText), document.querySelector('#apOpen').getAttribute('href')]), [true, 'omajong://play'], 'the browser says the game is in the app, with a button that opens it');
      t.eq(web.errors, [], 'browser: no errors');
      t.eq(await modal(web), null, 'no pop-up under it');
    },
  },
  {
    // 17 Dec 2026: a phone moved while another account owned its player; nothing was saved for five days and nobody told the player
    name: 'must move: a phone the database refuses for 3 days is told so, with the way to a code; the player may play on, and it is back at the next start',
    async run(t, lib) {
      const { FakeDB, click, sleep } = lib;
      const refuse = db => { const handle = db.handle.bind(db); db.handle = route => { const r = route.request();
        return (/\/scores\//.test(r.url()) || r.method() === 'PATCH' && /owners/.test(r.postData())) && r.method() !== 'GET' && r.method() !== 'OPTIONS' ? route.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"error":"Permission denied"}' }) : handle(route); }; return db; };
      // the game notes when the refusing began, and forgets it with the first score that is taken
      const db = refuse(new FakeDB({ scores: {}, owners: { [SAVE.pid]: { uid: 'another-account', t: 1 } } }));
      const p = await t.phone({ db, init, initArg: { home: HOME }, routes: routes(lib), url: HOME, state: SAVE });
      await ready(p);
      await p.evaluate(() => pushScore());
      await p.waitForFunction(() => __mj.S.refused > 0, null, { timeout: 15000 });
      await sleep(3000);
      t.eq(await must(p), '', 'refused since a moment: no screen yet');
      await p.evaluate(() => { S.refused = Date.now() - 4 * 864e5; save(); });
      await p.waitForSelector('#mustMove[data-kind="code"]', { timeout: 15000 });
      const text = await p.evaluate(() => document.querySelector('#mustMove').innerText);
      t.ok(/Je spel wordt niet meer bewaard/.test(text) && /support@omasmahjong\.nl/.test(text) && /Riet/.test(text), 'it says the game is not saved, and whom to mail with which name', text);
      await click(p, '#mmCode');
      await p.waitForSelector('#rcIn', { timeout: 4000 });
      t.ok(true, '"Ik heb een code" opens the place to type it');
      await p.evaluate(() => closeModal());
      await p.waitForSelector('#mustMove[data-kind="code"]', { timeout: 15000 });
      await click(p, '#mmPlay'); await sleep(5000);
      t.eq(await must(p), '', '"Nu verder spelen" lets the player play for this visit');
      await p.goto(HOME); await ready(p);
      await p.waitForSelector('#mustMove[data-kind="code"]', { timeout: 15000 });
      t.ok(true, 'and the screen is back at the next start');
      db.handle = FakeDB.prototype.handle.bind(db);
      await p.evaluate(() => pushScore());
      await p.waitForFunction(() => !__mj.S.refused, null, { timeout: 15000 });
      await p.goto(HOME); await ready(p); await sleep(3500);
      t.eq(await must(p), '', 'once the database takes a score again the screen is gone');
      t.eq(p.errors.filter(e => !/401/.test(e)), [], 'no errors');
    },
  },
  {
    name: 'must move: a home-screen icon on an old address gets the moving screen without "Later", and it comes back',
    async run(t, lib) {
      const { FakeDB, modal, sleep } = lib;
      for (const [what, url] of [['omajong.nl', PREV], ['GitHub Pages', GH]]) {
        const p = await t.phone({ db: new FakeDB({ scores: {} }), ios: true, init, initArg: { home: HOME, standalone: true }, routes: routes(lib), url, state: { ...SAVE, pid: 'test-must-' + what.length } });
        await p.waitForSelector('.mv-code', { timeout: 15000 });
        const text = await p.evaluate(() => document.querySelector('#mustMove').innerText);
        t.ok(/nieuw icoon/.test(text) && /Voortgang terugzetten/.test(text), what + ' icon: the moving screen, and the steps say where the code is typed', text);
        t.eq([await must(p), await p.evaluate(() => !!document.querySelector('#mvLater')), await modal(p)], ['icon', false, null], what + ' icon: no "Later", and no pop-up under it');
        await p.evaluate(() => document.querySelector('#mustMove').remove());
        await p.waitForSelector('.mv-code', { timeout: 15000 });
        t.ok(true, what + ' icon: closed by something else, it comes back');
        t.eq(p.errors, [], what + ' icon: no errors');
      }
    },
  },
  {   // (owner, 31 Dec 2026: "We want to get rid of the old address ... So just make it a screen": the app, or omasmahjong.nl)
    name: 'must move: a browser at the first address gets the app or omasmahjong.nl, and no "Later"',
    async run(t, lib) {
      const { FakeDB, modal, click, sleep } = lib;
      const NEW = { level: 1, stars: {}, lvlPts: {} };
      const open = (state, ua) => t.phone({ db: new FakeDB({ scores: {} }), init, initArg: { home: HOME, ua }, routes: routes(lib), url: GH, state });
      const see = p => p.evaluate(() => ({ kind: document.querySelector('#mustMove').dataset.kind, get: document.querySelector('#apGet').href, move: !!document.querySelector('#apMove'),
        site: document.querySelector('#mmSite').innerText, later: !!document.querySelector('#mvLater, #mmLater') }));
      const APK = 'https://omasmahjong.nl/Omajong.apk';
      const a = await open({ ...SAVE, pid: 'test-must-first' }, ANDROID);
      await a.waitForSelector('#mmSite', { timeout: 15000 });
      t.eq(await see(a), { kind: 'android', get: APK, move: true, site: 'Naar omasmahjong.nl', later: false }, 'Android: the app with the game, or the website');
      await click(a, '#mmSite');
      await a.waitForFunction(h => location.href.startsWith(h) && window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.level > 1
        && !/verhuis=|overzetten=|stil=/.test(location.href), HOME, { timeout: 15000 });
      t.eq(await a.evaluate(() => [__mj.S.level, __mj.S.pid]), [SAVE.level, 'test-must-first'], 'Android: the website button takes the whole game along');
      const b = await open(NEW, ANDROID);
      await b.waitForSelector('#mmSite', { timeout: 15000 });
      t.eq(await see(b), { kind: 'android', get: APK, move: false, site: 'Naar omasmahjong.nl', later: false }, 'Android, new player: only the app or the website, nothing to bring along');
      for (const [who, state] of [['a player', { ...SAVE, pid: 'test-must-web' }], ['a new player', NEW]]) {
        const c = await open(state);
        await c.waitForSelector('#mvGo', { timeout: 15000 });
        await sleep(300);
        const m = await modal(c);
        t.ok(!m.buttons.includes('mvLater'), who + ' at a computer: one button to the new address, no "Later"', m.buttons);
        t.eq(c.errors, [], who + ': no errors');
      }
      t.eq([a.errors, b.errors], [[], []], 'no errors');
    },
  },
  {   // (the Checker, 31 Dec 2026: the buttons of this screen opened the bare address, so whoever came by an invite lost it)
    name: 'must move: a new player who came to the first address by an invite still has it at omasmahjong.nl',
    async run(t, lib) {
      const { FakeDB, click } = lib;
      for (const [who, ua, go] of [['Android', ANDROID, '#mmSite'], ['a computer', undefined, '#mvGo']]) {
        const p = await t.phone({ state: null, db: new FakeDB({ scores: {} }), init, initArg: { home: HOME, ua }, routes: routes(lib), url: GH + '?kring=WXYZ2345&u=1' });
        await p.waitForSelector(go, { timeout: 15000 });
        if (who === 'Android') {   // the app instead: it reads the invite from the clipboard at its first start
          await p.evaluate(() => {
            Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async s => { window.__copied = s; } } });
            document.querySelector('#apGet').addEventListener('click', e => e.preventDefault());
          });
          await click(p, '#apGet');
          t.ok(/^https:\/\/omasmahjong\.nl\/(uitnodiging|en\/invite)\/\?c=WXYZ2345$/.test(await p.evaluate(() => window.__copied)), 'the download button puts the invite on the clipboard for the app');
        }
        await click(p, go);
        await p.waitForFunction(h => location.href.startsWith(h) && window.__mjReady === true && window.__mj, HOME, { timeout: 15000 });
        t.eq(await p.evaluate(() => [__mj.S.inviteCode, __mj.S.inviteChal]), ['WXYZ2345', 'WXYZ2345'], who + ': the invite and its challenge came along');
        t.eq(p.errors, [], who + ': no errors');
      }
    },
  },
  {
    // 24 Dec 2026: "progress on the browser was gone". The old address sent its old copy again and it replaced the newer game.
    name: 'must move: an old copy at an old address never replaces what the same player won since at the new one',
    async run(t, lib) {
      const { FakeDB, sleep } = lib;
      const { locked } = require('./t_move');
      const pid = 'test-must-copy', far = { ...SAVE, pid, level: 46, stars: { ...SAVE.stars, 40: 3, 41: 3, 42: 3, 43: 3, 44: 3, 45: 3 } };
      const settle = p => p.waitForFunction(() => window.__mjReady === true && !window.__mjMoving && window.__mj && !/verhuis=|overzetten=|stil=/.test(location.href), null, { timeout: 15000 });
      const level = p => p.evaluate(() => [location.origin, __mj.S.level, Object.keys(__mj.S.stars).length]);
      const db = locked(new FakeDB({ scores: {}, owners: { [pid]: { uid: 'another-account', t: 1 } } }));
      // the save in the address (this browser never owned the player)
      const p = await t.phone({ db, init, initArg: { home: HOME }, routes: routes(lib), url: HOME, state: far });
      await settle(p);
      const copy = Buffer.from(JSON.stringify({ ...SAVE, pid })).toString('base64url');
      await p.goto(HOME + '?stil=1#verhuis=' + copy); await settle(p); await sleep(2500);
      t.eq(await level(p), ['https://omasmahjong.nl', 46, 9], 'the old copy (level 40) arrives, and level 46 stays');
      // a moving code of the same player
      db.set('handover/K7MP2QXA', { pid, t: Date.now(), save: JSON.stringify({ ...SAVE, pid }) });
      const q = await t.phone({ db, clock: false, init, initArg: { home: HOME }, routes: routes(lib), url: HOME + '?overzetten=K7MP2QXA&stil=1', state: far });
      await settle(q); await sleep(2500);
      t.eq(await level(q), ['https://omasmahjong.nl', 46, 9], 'the same with a code');
      // and a copy that is further does come in, after a yes (anybody can make such an address: t_move.js)
      const near = await t.phone({ db: new FakeDB({ scores: {} }), init, initArg: { home: HOME }, routes: routes(lib), url: HOME, state: { ...SAVE, pid } });
      await settle(near);
      await near.goto(HOME + '?stil=1#verhuis=' + Buffer.from(JSON.stringify(far)).toString('base64url'));
      await near.waitForSelector('#mvYes', { timeout: 15000 });
      t.eq(await level(near), ['https://omasmahjong.nl', 40, 3], 'a copy that is further asks first');
      await near.click('#mvYes');
      await near.waitForFunction(() => window.__mj && __mj.S.level === 46, null, { timeout: 15000 });
      t.ok(true, 'and does come in after the yes');
      t.eq([...p.errors, ...q.errors, ...near.errors].filter(e => !/401/.test(e)), [], 'no errors');
    },
  },
  {
    // 24 Dec 2026, players did not find the way: "it should be very clear what they must do"
    name: 'must move: the iPhone steps show the signs of Safari on every iPhone, in both languages, and nothing is cut off',
    async run(t, lib) {
      const { FakeDB } = lib;
      await Promise.all([[392, 785, 'nl'], [392, 785, 'en'], [320, 568, 'nl'], [320, 568, 'en']].map(async ([w, h, lang]) => {
        const p = await t.phone({ db: new FakeDB({ scores: {} }), ios: true, size: [w, h], lang, init, initArg: { standalone: true }, state: { ...SAVE, lang } });
        await ready(p);
        for (const kind of ['icon']) {   // (the taps of a new icon: t_home_icon.js)
          const a = await p.evaluate(kind => { closeModal(); Move.mustShow(kind, 'K7MP2QXA');
            const d = document.querySelector('#mustMove'), b = d.querySelector('.mu-box'), r = b.getBoundingClientRect(), li = [...d.querySelectorAll('.mu-steps li')];
            d.scrollTop = 1e6; const end = b.getBoundingClientRect().bottom, scrolls = d.scrollHeight > d.clientHeight + 1; d.scrollTop = 0;
            return { share: li.some(x => /Deel|Share/.test(x.innerText) && x.querySelectorAll('.mu-sym').length === 3), home: /Zet\sop\sbeginscherm|Add\sto\sHome\sScreen/.test(d.innerText), emoji: /⬆/.test(d.innerText),
              wide: [...b.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > r.right + 1).length, inBox: b.scrollHeight <= b.clientHeight + 1, top: r.top >= 0, end: end <= innerHeight, scrolls }; }, kind);
          t.eq(a, { share: true, home: true, emoji: false, wide: 0, inBox: true, top: true, end: true, scrolls: kind === 'icon' && w === 320 }, `${kind} ${lang} ${w} x ${h}: Share as it looks, the way when it hides behind the dots or the three lines, everything within reach`);
        }
      }));
    },
  },
  {
    // 24 Dec 2026: a player whose phone the database had refused since the move of 17 Dec opened the old icon. It said only
    // "check the internet connection", without a way back to the game or a place for a code, with a week of play on that phone.
    name: 'must move: an old icon that gets no code never locks the player out; a code from the maker brings the whole game to the new icon',
    async run(t, lib) {
      const { FakeDB, modal, click, sleep } = lib;
      const { locked } = require('./t_move');
      const icon = (db, url, state, pid = PID) => t.phone({ db, ios: true, clock: false, init, initArg: { home: HOME, standalone: true }, routes: routes(lib), url, state: state && { ...state, pid } });
      for (const [what, url] of [['omajong.nl', PREV], ['GitHub Pages', GH]]) {
        const pid = 'test-must-lost-' + what.length;
        const db = locked(new FakeDB({ scores: { [pid]: { name: 'Riet', avatar: '🌷', level: 38, points: 900, t: Date.now() - 5 * 864e5 } }, owners: { [pid]: { uid: 'another-account', t: 1 } } }));
        const old = await icon(db, url, { ...SAVE, coins: 777 }, pid);
        await old.waitForSelector('#mustMove[data-kind="code"]', { timeout: 15000 });
        const text = await old.evaluate(() => document.querySelector('#mustMove').innerText), had = await old.evaluate(() => __mj.S.coins);
        t.ok(/support@omasmahjong\.nl/.test(text) && !/internetverbinding/.test(text), what + ': it says a code from the maker is needed, not "check your internet"', text);
        await click(old, '#mmPlay'); await sleep(4000);
        t.eq([await must(old), await modal(old)], ['', null], what + ': the player can play on, and no screen comes back in this visit');

        db.set('restoreCodes/ABC234', { pid, t: Date.now() });
        await old.goto(url);
        await old.waitForSelector('#mmCode', { timeout: 15000 });
        await click(old, '#mmCode');
        await old.waitForSelector('#rcIn', { timeout: 4000 });
        await old.fill('#rcIn', 'ABC234'); await click(old, '#rcGo');
        await old.waitForSelector('#rcYes', { timeout: 8000 }); await click(old, '#rcYes');
        await old.waitForSelector('.mv-code', { timeout: 15000 });
        t.eq(await old.evaluate(() => [__mj.S.level, __mj.S.coins, Object.keys(__mj.S.stars).length]), [40, had, 3], what + ': the code of the maker costs nothing of what is on this phone, and now there is a moving code');
        const code = await old.evaluate(() => document.querySelector('b.mv-code').innerText.trim());

        // Safari and back: the iPhone starts the old icon again; the code on her piece of paper is still right
        await old.goto(url);
        await old.waitForSelector('b.mv-code', { timeout: 15000 });
        t.eq(await old.evaluate(() => document.querySelector('b.mv-code').innerText.trim()), code, what + ': the same code after coming back');
        t.ok(!!db.get('handover/' + code), what + ': and the database knows it');

        const fresh = await icon(db, HOME, null);
        await ready(fresh);
        await fresh.evaluate(() => askRestore());
        await fresh.fill('#rcIn', code); await click(fresh, '#rcGo');
        await fresh.waitForFunction(pid => window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.pid === pid, pid, { timeout: 15000 });
        t.eq(await fresh.evaluate(() => [__mj.S.level, __mj.S.coins, Object.keys(__mj.S.stars).length]), [40, had, 3], what + ': the new icon has the whole game');

        await old.goto(url);
        await old.waitForSelector('#mustMove[data-kind="done"]', { timeout: 15000 });
        t.ok(/oude icoon/.test(await old.evaluate(() => document.querySelector('#mustMove').innerText)), what + ': the old icon then says the game is in the new one');
        t.eq([...old.errors, ...fresh.errors].filter(e => !/401/.test(e)), [], what + ': no errors');
      }
      // no connection or no answer: try again, or play on
      const db = locked(new FakeDB({ scores: {} })); db.noCodes = true;
      const off = await icon(db, PREV, SAVE, 'test-must-off');
      await off.waitForSelector('#mvAgain', { timeout: 15000 });
      t.ok((await modal(off)).buttons.includes('mvLater'), 'no code because of the connection: "Later" is there');
      await click(off, '#mvLater'); await sleep(4000);
      t.eq(await modal(off), null, 'and the player can play');
    },
  },
];
