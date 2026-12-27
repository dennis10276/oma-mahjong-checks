/* The move to the game's own address (js/features/move/move.js, RULES.move): the old web address shows "Oma's Mahjong
   verhuist" with a one-time handover code, the new address takes the exact save in. The new address is played here by
   routing https://omasmahjong.nl/play/ to the test server, with the same fake database behind both.
   The second move (owner, 19 Dec 2026: "Can we make omasmahjong.nl the public facing site?"): omajong.nl/play/
   (RULES.move.prev) is an old address too, except for a home-screen app there, which plays on quietly. */
'use strict';
const HOME = 'https://omasmahjong.nl/play/';
const PREV = 'https://omajong.nl/play/';
const PID = 'test-move';
const OLD_SAVE = { pid: PID, name: 'Riet', avatar: '🌷', level: 40, sunSeen: true, stars: { 1: 3, 2: 2, 39: 3 }, lvlPts: { 1: 900, 2: 700, 39: 1200 } };

// the new address: same files, other origin (no service worker there: it would bypass the test routes)
const serve = lib => async route => {
  const u = new URL(route.request().url());
  const resp = await route.fetch({ url: lib.server.url + u.pathname.replace(/^.*?\/play\//, '') });   // (also GitHub Pages' /oma-mahjong/play/)
  return route.fulfill({ response: resp });
};
const routes = lib => [[HOME + '**', serve(lib)], [PREV + '**', serve(lib)]];
function init(arg) {
  window.__fbKey = arg.key;
  window.__move = { on: true, home: arg.home };
  if (/^(omasmahjong|omajong)\.nl$/.test(location.hostname)) try { delete Navigator.prototype.serviceWorker; } catch (e) { }
  if (arg.standalone) Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true });
  if (arg.pwa) { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode: standalone/.test(q) ? { matches: true, media: q, addEventListener() { }, removeEventListener() { } } : mm(q); }
}
// the database lock (firebase/rules.json): only the account that owns a player writes for that player, and an owned player
// changes hands only with a code. noCodes: a handover code cannot be made.
function locked(db) {
  const handle = db.handle.bind(db);
  db.handle = route => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (m === 'GET' || m === 'OPTIONS') return handle(route);
    const uid = (u.searchParams.get('auth') || '').replace(/^tok-/, '').replace(/-[^-]+$/, ''), path = decodeURIComponent(u.pathname).replace(/^\/|\.json$/g, '');
    const owner = pid => (db.get('owners/' + pid) || {}).uid, body = JSON.parse(req.postData() || 'null');
    const [top, id] = path.split('/');
    let ok = true;
    if (top === 'scores' || top === 'plays') ok = owner(id.replace(/^(cfg|msg|gift)-/, '')) === uid;
    if (top === 'handover' && m === 'PUT') ok = !db.noCodes && owner(body.pid) === uid;
    if (!path) for (const [k, v] of Object.entries(body)) if (k.startsWith('owners/')) {
      const pid = k.slice(7), by = v.code && (db.get('handover/' + v.code) || db.get('restoreCodes/' + v.code));
      if (owner(pid) && !(by && by.pid === pid)) ok = false;
    }
    return ok ? handle(route) : route.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"error":"Permission denied"}' });
  };
  return db;
}
const atNewHome = async (p, pid) => {
  await p.waitForFunction(([home, pid]) => location.href.startsWith(home) && window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.pid === pid && !location.search, [HOME, pid], { timeout: 10000 });
};

module.exports = [
  {
    name: 'move: the old address makes a code with the whole save, one tap moves it to omasmahjong.nl',
    async run(t, lib) {
      const { FakeDB, modal, click, sleep } = lib;
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: OLD_SAVE, db, init, initArg: { key: 'test-key', home: HOME }, routes: routes(lib) });
      await p.waitForSelector('#mvGo', { timeout: 6000 });
      const m = await modal(p);
      t.ok(m && /verhuist/.test(m.title), 'the old address shows "Oma\'s Mahjong verhuist"', m);
      t.ok(m && m.buttons.includes('mvLater'), 'with a way to play on here for now', m && m.buttons);
      const codes = Object.entries(db.get('handover') || {});
      t.eq(codes.length, 1, 'one handover code');
      const [code, h] = codes[0] || [];
      t.ok(/^[A-Z0-9]{8}$/.test(code || ''), 'of 8 characters', code);
      const carried = h && JSON.parse(h.save);
      t.ok(h && h.pid === PID && typeof h.t === 'number', 'for this player, with the server time', h && { pid: h.pid, t: h.t });
      t.ok(carried && carried.level === 40 && carried.stars[39] === 3 && carried.name === 'Riet', 'the code carries the save itself', carried && carried.level);
      const old = await p.evaluate(() => JSON.parse(localStorage.getItem('omamj.v1')));
      await click(p, '#mvGo');
      await atNewHome(p, PID);
      const S = await p.evaluate(() => __mj.S);
      t.eq([S.level, S.name, S.avatar, S.stars[39], S.coins], [40, 'Riet', '🌷', 3, old.coins], 'the new address plays on with the exact save (coins too)');
      const owner = db.get('owners/' + PID);
      t.ok(owner && owner.uid !== 'u1' && owner.code === code, 'the new address owns the player now, proven by the code', owner);
      t.eq(await p.evaluate(pid => Auth.owns(pid), PID), true, 'and knows it');
      t.eq(db.get('handover/' + code), null, 'the used code is thrown away');
      await sleep(700);
      const w = await modal(p);
      t.ok(w && /Welkom op omasmahjong\.nl, Riet/.test(w.title), 'a welcome on the new address', w && w.title);
      t.ok(w && /oude Oma's Mahjong/.test(w.text), 'which says the old icon or bookmark can go', w && w.text);
      await click(p, '#mvOk'); await sleep(200);
      await p.reload(); await atNewHome(p, PID); await sleep(1200);
      t.eq(await modal(p), null, 'the welcome shows only once');
    },
  },
  {
    name: 'move: an iPhone home-screen app shows the code; the new home-screen app takes it typed in',
    async run(t, lib) {
      const { FakeDB, modal, click, sleep } = lib;
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: OLD_SAVE, db, ios: true, init, initArg: { key: 'test-key', home: HOME, standalone: true }, routes: routes(lib) });
      await p.waitForSelector('.mv-code', { timeout: 6000 });
      const code = await p.evaluate(() => document.querySelector('.mv-code').textContent);
      t.ok(db.get('handover/' + code) && db.get('handover/' + code).pid === PID, 'the code on screen is in the database', code);
      t.ok(await p.evaluate(() => /omasmahjong\.nl\/play/.test(document.querySelector('.mu-steps').innerText) && !document.querySelector('#mustMove a')), 'the new address to open in Safari, and no link (a link opens in a small browser inside the icon)');
      t.ok(await p.evaluate(() => document.querySelectorAll('.mu-steps li').length === 5), 'with the steps (Safari, Share, home screen, type the code, the old icon)');
      t.ok(await p.evaluate(() => /Voortgang terugzetten/.test(document.querySelector('.mu-steps').innerText) && !document.querySelector('#mvLater')), 'the steps say where the code is typed, and an icon on an old address gets no "Later"');
      t.eq(await p.evaluate(() => document.querySelector('#mvGo')), null, 'no one-tap move: a home-screen app cannot take its storage along');
      // the new home-screen app starts empty and asks nothing (owner, 23 Dec 2026): the steps end at Settings, "Voortgang terugzetten"
      await p.goto(HOME);
      await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
      await sleep(2500);
      t.eq(await modal(p), null, 'a fresh home-screen app asks nothing by itself');
      await p.evaluate(() => document.querySelector('#btnSettings').click());
      await p.waitForSelector('#mRestore', { timeout: 4000 });
      await click(p, '#mRestore'); await sleep(250);
      t.ok(/verhuiscode/.test((await modal(p)).text), 'Settings, "Voortgang terugzetten": the code screen names the moving code');
      await p.fill('#rcIn', code.toLowerCase());
      await click(p, '#rcGo');
      await atNewHome(p, PID);
      t.eq(await p.evaluate(() => [__mj.S.level, __mj.S.name, __mj.S.moveAsked]), [40, 'Riet', undefined], 'the save is in');
      t.eq(db.get('handover/' + code), null, 'the used code is thrown away');
    },
  },
  {
    // The Checker, 26 Dec 2026: who first said how old they are on the new phone and then typed the moving code was asked again after it
    name: 'move: the age picked on the new phone is not asked again after the moving code; a mark in the moved game wins',
    async run(t, lib) {
      const { FakeDB, click, sleep } = lib;
      const come = async (more, group) => {
        const db = new FakeDB({ scores: {} });
        const p = await t.phone({ state: { ...OLD_SAVE, ...more }, db, ios: true, init, initArg: { key: 'test-key', home: HOME, standalone: true }, routes: routes(lib) });
        await p.waitForSelector('.mv-code', { timeout: 6000 });
        const code = await p.evaluate(() => document.querySelector('.mv-code').textContent);
        await p.goto(HOME);
        await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
        await p.evaluate(() => askName()); await sleep(200);
        await click(p, `[data-age="${group}"]`); await sleep(250);
        await click(p, '#nmRestore'); await sleep(250);
        await p.fill('#rcIn', code);
        await click(p, '#rcGo');
        await atNewHome(p, PID);
        return p.evaluate(() => [S.name, S.ageFrom, S.oma70, S.gp, Age.due()]);
      };
      t.eq(await come({}, 31), ['Riet', 31, null, null, false], 'answered before the code: not asked again');
      t.eq(await come({ oma70: true, gp: 'opa' }, 31), ['Riet', null, true, 'opa', false], 'the mark of the moved game stays');
    },
  },
  {
    // owner, 23 Dec 2026, on the question every fresh visitor got: "We doint want to show this to new players at all. Only
    // to players we know already have progress". Fails on the game of before: Safari and every other browser asked.
    name: 'move: a new player at omasmahjong.nl is not asked whether they played before (Safari, another browser, a fresh iPhone home-screen icon)',
    async run(t, lib) {
      const { FakeDB, modal, sleep } = lib;
      for (const [who, opts, arg] of [['Safari on an iPhone', { ios: true }, {}], ['another browser', {}, {}], ['a fresh home-screen icon on an iPhone', { ios: true }, { standalone: true }]]) {
        const p = await t.phone({ db: new FakeDB({ scores: {} }), ...opts, init, initArg: { key: 'test-key', home: HOME, ...arg }, routes: routes(lib), url: HOME, state: null });
        await p.waitForFunction(() => window.__mjReady === true); await sleep(2500);
        const m = await modal(p);
        t.ok(!m || !/Speelde je al/.test(m.title), who + ': no question about an old game', m && m.title);
        t.eq(await p.evaluate(() => [!!document.querySelector('#mvNew, #mvOld, #mvHave'), __mj.S.moveAsked === true, Move.freshDue()]), [false, false, false], who + ': nothing of it on screen, nothing marked, and nothing waits for it');
        t.eq(p.errors, [], who + ': no errors');
      }
    },
  },
  {
    name: 'move: in Safari the code stays for the home-screen app, and a wrong code says so',
    async run(t, lib) {
      const { FakeDB, modal, click, sleep } = lib;
      const db = new FakeDB({ scores: {}, handover: { AAAA2345: { pid: PID, t: Date.now(), save: JSON.stringify(OLD_SAVE) } } });
      const p = await t.phone({ state: null, db, ios: true, init, initArg: { key: 'test-key', home: HOME }, routes: routes(lib), url: HOME + '?overzetten=AAAA2345' });
      await atNewHome(p, PID); await sleep(700);
      // a player we know (level 40) is welcomed, and then gets the must-move screen: its icon needs no typing (t_must_move.js)
      const w = await modal(p);
      t.ok(w && /Welkom/.test(w.title) && !w.text.includes('AAAA2345'), 'Safari on an iPhone, a known player: a welcome without a code to type', w && w.text);
      await click(p, '#mvOk');
      // (it waits its turn behind other news of this start, such as a new piece for the figure: tap those away)
      for (let i = 0; i < 12 && !await p.$('#mustMove'); i++) { await p.evaluate(() => { if (!document.querySelector('#modal').classList.contains('hidden')) closeModal(); }); await sleep(800); }
      const came = await p.waitForSelector('#mustMove[data-kind="ios"]', { timeout: 15000 }).then(() => true, () => false);
      t.ok(came, 'then the must-move screen for an iPhone', came || await p.evaluate(() => ({ kind: Move.mustKind(), modal: document.querySelector('#modal').classList.contains('hidden') ? '' : document.querySelector('#modalBox').innerText.slice(0, 80), owns: Auth.owns(S.pid), screen: curScreen, online: navigator.onLine, last: localStorage.getItem('omamj.move') })));
      t.ok(/^[A-Z0-9]{8}$/.test(await p.evaluate(() => new URLSearchParams(location.search).get('overzetten') || '')), 'then the home-screen steps, with a fresh code in the address for the icon');
      // a player who only just began (level 3) is told to put it on the home screen and type the code there once more
      db.set('handover/BBBB2345', { pid: 'test-move-3', t: Date.now(), save: JSON.stringify({ ...OLD_SAVE, pid: 'test-move-3', level: 3, stars: { 1: 3 }, lvlPts: { 1: 900 } }) });
      const q = await t.phone({ state: null, db, ios: true, init, initArg: { key: 'test-key', home: HOME }, routes: routes(lib), url: HOME + '?overzetten=BBBB2345' });
      await atNewHome(q, 'test-move-3'); await sleep(700);
      const w3 = await modal(q);
      t.ok(w3 && /beginscherm/.test(w3.text) && w3.text.includes('BBBB2345') && /Voortgang terugzetten/.test(w3.text), 'level 3: put it on the home screen and type the code there once more, under "Voortgang terugzetten"', w3 && w3.text);
      t.ok(db.get('handover/BBBB2345'), 'so that code stays (it runs out after an hour)');
      await p.goto(HOME + '?overzetten=ZZZZ2345');
      await p.waitForSelector('#mvTry', { timeout: 6000 });
      t.ok(/klopt niet/.test((await modal(p)).text), 'an unknown code: a clear message and a way to type another');
      t.eq(await p.evaluate(() => [__mj.S.level, location.search]), [40, ''], 'nothing is lost, and the code leaves the address');
    },
  },
  {
    name: 'move: without a code (not signed in) a browser carries the save in the address',
    async run(t, lib) {
      const { FakeDB, click } = lib;
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: OLD_SAVE, db, init, initArg: { key: '', home: HOME }, routes: routes(lib) });
      await p.waitForSelector('#mvGo', { timeout: 6000 });
      t.eq(db.get('handover'), null, 'no code could be made');
      await click(p, '#mvGo');
      await atNewHome(p, PID);
      t.eq(await p.evaluate(() => [__mj.S.level, __mj.S.stars[39], location.hash]), [40, 3, ''], 'the save arrived, and left the address');
    },
  },
  {
    name: 'move: a new player is simply sent on; Later plays on here',
    async run(t, lib) {
      const { FakeDB, modal, click, sleep } = lib;
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: { level: 1, stars: {}, lvlPts: {} }, db, init, initArg: { key: 'test-key', home: HOME }, routes: routes(lib) });
      await p.waitForSelector('#mvGo', { timeout: 6000 });
      t.eq(db.get('handover'), null, 'nothing to take along: no code');
      await click(p, '#mvLater'); await sleep(200);
      t.eq(await modal(p), null, 'Later closes it');
    },
  },
  {
    name: 'move: one switch moves updates, invite links and the terms link; off changes nothing',
    async run(t, lib) {
      const { FakeDB, modal, sleep } = lib;
      const off = await t.phone({ db: new FakeDB({ scores: {} }), init: () => { window.__move = { on: false }; } });   // 2.01 ships it on
      await sleep(900);
      t.eq(await modal(off), null, 'switched off: no moving screen');
      t.eq(await off.evaluate(() => [UPDATE_URL, Move.isOld()]), ['https://omajong.nl/play/bundle.json', false], 'switched off: the app updates from the address before it');
      const on = await t.phone({ db: new FakeDB({ scores: {} }), init, initArg: { key: '', home: HOME }, routes: routes(lib), url: HOME, state: null });
      t.eq(await on.evaluate(() => [UPDATE_URL, Move.isOld(), Move.atHome()]), [HOME + 'bundle.json', false, true], 'switched on: the app updates from omasmahjong.nl');
      t.eq(await on.evaluate(() => Move.inviteLink('ABCD2345', 'Oma Riet')), 'https://omasmahjong.nl/uitnodiging/?c=ABCD2345&van=Oma%20Riet', 'invite links go to the website\'s invite page (c and van)');
      t.eq(await on.evaluate(() => { __mj.S.lang = 'en'; return [Move.inviteLink('ABCD2345', ''), Move.siteUrl('terms')]; }), ['https://omasmahjong.nl/en/invite/?c=ABCD2345', 'https://omasmahjong.nl/en/terms/'], 'in English the English pages');
      t.eq(await on.evaluate(() => [RULES.move.home, RULES.move.site, RULES.move.prev]), ['https://omasmahjong.nl/play/', 'https://omasmahjong.nl/', 'https://omajong.nl/play/'],
        'the released game lives at omasmahjong.nl; omajong.nl is the address before it (owner, 19 Dec 2026)');
    },
  },
  {
    name: 'move: a browser at omajong.nl/play hops to omasmahjong.nl without a word, with the whole save and its link',
    async run(t, lib) {
      // owner, 19 Dec 2026: "I want this move to happen without players noticing and informing"
      const { FakeDB, modal, sleep } = lib;
      const db = new FakeDB({ scores: {} });
      // only the test server stands in for both addresses
      const at = await t.phone({ state: OLD_SAVE, db, init, initArg: { key: 'test-key', home: HOME }, routes: routes(lib), url: PREV + '?kring=ABCD2345' });
      await at.waitForFunction(([home, pid]) => location.href.startsWith(home) && window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.pid === pid, [HOME, PID], { timeout: 10000 });
      t.eq(await at.evaluate(() => [location.origin, __mj.S.level, __mj.S.stars[39], __mj.S.name]), ['https://omasmahjong.nl', 40, 3, 'Riet'], 'plays on at omasmahjong.nl, exactly where she was');
      t.eq(await at.evaluate(() => [location.search, location.hash, __mj.S.inviteCode]), ['', '', 'ABCD2345'], 'the invite she came with comes along in her save; the code leaves the address');
      await sleep(1500);
      const m = await modal(at);
      t.ok(!m || !/verhuis|Welkom op/i.test((m.title || '') + (m.text || '')), 'no moving screen and no welcome', m && m.title);
      t.eq(await at.evaluate(() => __mj.S.movedIn && [__mj.S.movedIn.how, __mj.S.movedIn.quiet, __mj.S.movedIn.shown]), ['link', true, true], 'moved by the code, quietly');
      t.eq(Object.keys(db.get('handover') || {}).length, 0, 'the code is used up');
      // a new player at the old address simply lands at the new one
      const nn = await t.phone({ state: null, db: new FakeDB({ scores: {} }), init, initArg: { key: 'test-key', home: HOME }, routes: routes(lib), url: PREV + '?kring=WXYZ2345' });
      await nn.waitForFunction(home => location.href.startsWith(home) && window.__mjReady === true && window.__mj && __mj.S.inviteCode === 'WXYZ2345', HOME, { timeout: 10000 }).catch(() => {});
      t.eq(await nn.evaluate(() => [location.origin, __mj.S.inviteCode]), ['https://omasmahjong.nl', 'WXYZ2345'], 'a new player with an invite lands at omasmahjong.nl with that invite');
      // not signed in (no code can be made): the save travels in the address, just as quietly
      const h = await t.phone({ state: OLD_SAVE, db: new FakeDB({ scores: {} }), init, initArg: { key: '', home: HOME }, routes: routes(lib), url: PREV });
      await h.waitForFunction(home => location.href.startsWith(home) && window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.level === 40, HOME, { timeout: 10000 });
      await sleep(1200);
      const hm = await modal(h);
      t.ok(!hm || !/verhuis|Welkom op/i.test((hm.title || '') + (hm.text || '')), 'without a code: no screen either', hm && hm.title);
      t.eq(await h.evaluate(() => [__mj.S.stars[39], location.hash, __mj.S.movedIn && __mj.S.movedIn.how]), [3, '', 'hash'], 'the save arrived and left the address');
    },
  },
  {
    // until 23 Dec 2026 such an app played on quietly at omajong.nl; the owner: an icon on an old address is out of step
    // and must move (the screens themselves: t_must_move.js)
    name: 'move: a home-screen app at omajong.nl (iPhone or Android) gets the moving screen without "Later"',
    async run(t, lib) {
      const { FakeDB, modal, sleep } = lib;
      for (const [what, opts, arg, sel] of [['iPhone', { ios: true }, { standalone: true }, '.mv-code'], ['Android', {}, { pwa: true }, '#mvGo']]) {
        const db = new FakeDB({ scores: {} });
        const p = await t.phone({ state: OLD_SAVE, db, ...opts, init, initArg: { key: 'test-key', home: HOME, ...arg }, routes: routes(lib), url: PREV });
        await p.waitForSelector(sel, { timeout: 8000 });
        const m = await p.evaluate(() => [document.querySelector('#mustMove h1, #modalBox h2').innerText, !!document.querySelector('#mvLater')]);
        t.ok(/verhuist|nieuw icoon/.test(m[0]) && !m[1], `${what}: the moving screen, without "Later"`, m);
        t.eq(await p.evaluate(() => [location.origin, Move.atPrev(), Move.isOld(), __mj.S.level]), ['https://omajong.nl', true, true, 40], `${what}: still there with its own save until the player moves`);
      }
      // the same kind of app on GitHub Pages (the first old address) still gets the code and the steps
      const OLD = 'https://old-address.github.io/oma-mahjong/play/';
      const g = await t.phone({ state: OLD_SAVE, db: new FakeDB({ scores: {} }), ios: true, init, initArg: { key: 'test-key', home: HOME, standalone: true }, routes: [...routes(lib), [OLD + '**', serve(lib)]], url: OLD });
      await g.waitForSelector('.mv-code', { timeout: 6000 });
      t.ok(await g.evaluate(() => /omasmahjong\.nl\/play/.test(document.querySelector('#mustMove').innerText)), 'GitHub Pages home-screen app: the code, and the way to omasmahjong.nl');
    },
  },
  {
    // 17 Dec 2026: a player moved with the save in the address while the old address owned the player. The new address could
    // never save anything again, and nobody saw it for five days.
    name: 'move: without a code a player who is already claimed stays where the game can save, and moves at a later start',
    async run(t, lib) {
      const { FakeDB, modal, sleep } = lib;
      const db = locked(new FakeDB({ scores: {} }));
      db.noCodes = true;
      const opts = { state: OLD_SAVE, db, init, initArg: { key: 'test-key', home: HOME }, routes: routes(lib) };
      const p = await t.phone({ ...opts, url: PREV });
      await sleep(2000);
      t.eq(await p.evaluate(() => [location.origin, __mj.S.level, !!window.__mjMoving]), ['https://omajong.nl', 40, false], 'omajong.nl: the same game plays on there');
      t.ok(db.get('scores/' + PID), 'and it saves');
      db.noCodes = false;
      await p.reload();
      await p.waitForFunction(home => location.href.startsWith(home) && window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.level === 40, HOME, { timeout: 10000 });
      await p.evaluate(() => { __mj.S.level = 41; return pushScore(); });
      t.eq([db.get('scores/' + PID).level, db.get('owners/' + PID).uid !== 'u1'], [41, true], 'the next start has a code: moved, and the new address saves');
      const db2 = locked(new FakeDB({ scores: {} })); db2.noCodes = true;
      const g = await t.phone({ ...opts, db: db2 });
      await g.waitForSelector('#mvAgain', { timeout: 6000 });
      const m = await modal(g);
      t.ok(m && !m.buttons.includes('mvGo') && m.buttons.includes('mvLater'), 'the first old address: try again or later, no way to move without a code', m && m.buttons);
    },
  },
  {
    name: 'move: a player whose phone may not save any more gets that back with a restore code, and keeps what was played since',
    async run(t, lib) {
      const { FakeDB, click, sleep } = lib;
      const db = locked(new FakeDB({
        scores: { [PID]: { name: 'Riet', avatar: '🌷', level: 38, points: 900, t: Date.now() - 5 * 864e5 } },
        plays: { [PID]: { a: { k: 'end', r: 'win', lv: 37, z: 0, st: 3, sc: 900, co: 12, t: Date.now() - 5 * 864e5 } } },
        owners: { [PID]: { uid: 'old-address', t: 1 } }, restoreCodes: { K7M2QX: { pid: PID, t: Date.now() } },
      }));
      const p = await t.phone({ state: { ...OLD_SAVE, coins: 777 }, db, init: () => { window.__fbKey = 'test-key'; }, clock: false });
      const had = await p.evaluate(async () => { await pushScore().catch(() => { }); logEvt('end', { lv: 39, z: 0, r: 'win', st: 3, sc: 1200 }); return __mj.S.coins; });
      await sleep(300);
      t.eq([db.get('scores/' + PID).level, db.plays(PID).length], [38, 1], 'stuck: neither the score nor the play log arrives');
      await p.evaluate(() => openSettings()); await sleep(200);
      await click(p, '#mRestore'); await sleep(200);
      await p.fill('#rcIn', 'K7M2QX'); await click(p, '#rcGo');
      await p.waitForSelector('#rcYes', { timeout: 6000 });
      const loaded = p.waitForEvent('load', { timeout: 8000 });
      await click(p, '#rcYes'); await loaded;
      await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
      await sleep(1500);
      t.eq(await p.evaluate(() => [__mj.S.level, __mj.S.stars[39], __mj.S.coins]), [40, 3, had], 'nothing of what was played since is lost');
      t.eq(db.get('scores/' + PID).level, 40, 'the score is saved again');
      t.ok(db.plays(PID).some(e => e.k === 'end' && e.lv === 39), 'and the games that waited on the phone arrive');
    },
  },
];
module.exports.locked = locked;   // (t_must_move.js plays the same lock)
