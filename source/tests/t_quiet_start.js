/* Nothing about a player leaves the phone before they choose a name (docs/server.md). Until 22 Dec 2026 the game broke it: a fresh
   start signed in, claimed its new player id in the database, read a dozen places with that id and told the website's
   counter which player plays on which network. These tests watch EVERY request and every call to the Android app, so a new
   feature that forgets the rule fails here. The gate is Auth.ready in www/js/core/auth.js.
   One thing may go out, with the owner's yes (27 Dec 2026): a mark for the day totals of new players (core/first_steps.js),
   which says that somebody somewhere got this far, and nothing about who. STEP is its exact shape: with one field more, a
   player id or a visit number, it is an ordinary request again and the tests fail. */
'use strict';
const path = require('path');

const GAME_FILE = /^https:\/\/[^?]+\/(version|bundle|apk)\.json\?t=\d+$/;   // the game asks whether there is a newer game: nothing about the player in it
const STEP = /^POST https:\/\/europe-west1-oma-mahjong\.cloudfunctions\.net\/siteHit \{"k":"n","w":"(open|start|lesson|skip|win|ask|name)","d":"(web|android|iphone)"(,"l":1)?\}$/;
const cors = { 'Access-Control-Allow-Origin': '*' };
// a brand-new player with everything on (sign-in, families, the website's counter, the site visit this tab came from)
const init = ({ code }) => {
  window.__fbKey = 'test-key'; window.__familyLaunch = true; window.__hitTest = true; window.__saveCopy = { on: true };
  if (/overzetten=|#verhuis=/.test(location.href)) window.__move = { on: true, home: location.origin + location.pathname };   // (this is the new address, which takes the game in)
  if (!sessionStorage.getItem('oj.visit')) sessionStorage.setItem('oj.visit', JSON.stringify({ v: 'abcdefgh12', t0: Date.now(), last: Date.now() }));
  if (!code) return;
  if (!localStorage.getItem('omamj.code')) localStorage.setItem('omamj.code', code);
  const calls = window.__calls = [], say = (k, v) => (...a) => { calls.push(k); return v; };
  window.Android = { shellCode: () => 999, caps: () => '{"code":999,"caps":[]}', installer: () => 'com.android.vending', googleSignIn: say('googleSignIn'), pushOn: say('pushOn'), passConnect: say('passConnect'), passOwned: say('passOwned') };
};
/* p.sent(): what went out since the last call, as "METHOD address body", without the game's own files (this test's web
   server, or the files inside the app) and without the question for a newer version (kept in p.updates) and the marks of the day totals (kept in p.steps). */
async function fresh(t, lib, { app = false, search = '', db, state = null } = {}) {
  const home = app ? 'file://' + path.join(lib.WWW, 'index.html') : lib.server.url, own = app ? 'file://' : home, seen = [], updates = [], steps = [];
  const watch = req => {
    const url = req.url();
    if (/^(data|blob):/.test(url) || req.method() === 'GET' && url.startsWith(own)) return;
    if (req.method() === 'GET' && GAME_FILE.test(url)) updates.push(url); else if (req.method() !== 'OPTIONS') {
      const line = `${req.method()} ${url} ${req.postData() || ''}`, step = STEP.exec(line);
      if (step) steps.push([step[1], step[2], ...(step[3] ? ['link'] : [])].join(' ')); else seen.push(line);
    }
  };
  const p = await t.phone({
    state, clock: false, db, url: home + search, init, initArg: { code: app ? JSON.stringify(lib.buildBundle('9999.0')) : '' },
    routes: [[/^https:\/\/(?![^/]*(firebasedatabase\.app|googleapis\.com)\/)/, r => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{}' })]],
    onRequest: watch,
  });
  p.updates = updates; p.steps = steps; p.sent = () => seen.splice(0);
  return p;
}
// the age question comes first, then the name; both say nothing to anybody
const nameScreen = async p => {
  await p.waitForFunction(() => !!document.querySelector('#modal:not(.hidden) [data-age="31"]'), null, { timeout: 8000 });
  await p.evaluate(() => document.querySelector('#modal [data-age="31"]').click());
  await p.waitForFunction(() => !!document.querySelector('#modal:not(.hidden) #nmIn'), null, { timeout: 8000 });
};
// everything the game does by itself while it is open: the rounds of every half minute and minute, coming back to it, going online
const rounds = p => p.evaluate(async () => {
  for (const ev of ['online', 'focus', 'pageshow', 'pagehide']) dispatchEvent(new Event(ev));
  document.dispatchEvent(new Event('visibilitychange'));
  SaveCopy.check(true); Con.lookHearts(); Con.lookSent(); loadCfg(); updatePresence(); startHeartStream(); restartHeartStream(); checkUpdate(); appSeen();
  await Promise.all([fetchOnline(), fetchWorld(true), flushLog(), pushScore(), syncCircles(), catchUp(), checkDeletion()].map(x => Promise.resolve(x).catch(() => { })));
});

// the reminder half of the Android bridge; only the last two tests here have a phone with it
const bridge = () => { const set = window.__set = []; Object.assign(window.Android, { remindSupported: () => true, remindAllowed: () => true, remindAsk: () => setTimeout(() => remindEvent(JSON.stringify({ type: 'perm', granted: true })), 50), remindClear: () => {}, remindSet: j => { set.push(j); } }); };

module.exports = [
  ...[false, true].map(app => ({
    name: `quiet start: a new player sends nothing until the name is chosen, then everything arrives (${app ? 'the Android app with a downloaded update' : 'in the browser'})`,
    async run(t, lib) {
      const { click, sleep } = lib, on = app ? 'android' : 'web';
      const p = await fresh(t, lib, { app });
      if (app) t.eq(await p.evaluate(() => window.__mjCode), '9999.0', 'the app runs the downloaded update');
      await sleep(3500);   // the first seconds: sign-in, families, hearts, settings, the update check, the pop-ups
      t.eq(p.sent(), [], 'a fresh start: nothing goes out');
      t.eq(p.steps, [`open ${on}`], 'only the mark that somebody opened the game');
      await rounds(p);
      for (const scr of ['ranking', 'shop', 'daily', 'home']) { await p.evaluate(s => show(s), scr); await sleep(300); }
      await p.evaluate(() => openSettings()); await sleep(300); await p.evaluate(() => closeModal());
      t.eq(p.sent(), [], 'looking around and the rounds of every half minute: nothing goes out');
      await p.evaluate(() => __mj.startLevel(1));   // (a new player first gets the lesson film: skip it)
      await p.waitForFunction(() => !!document.querySelector('#lessonSkip'), null, { timeout: 8000 }); await click(p, '#lessonSkip');
      await p.waitForFunction(() => __mj.G && __mj.G.key === 'L1' && !document.querySelector('#buildMsg'), null, { timeout: 15000 });
      await sleep(700); await lib.solve(p, 1500);
      await p.waitForFunction(() => !!document.querySelector('#modal:not(.hidden) #wNext'), null, { timeout: 8000 });
      await click(p, '#wNext'); await nameScreen(p); await rounds(p); await sleep(300);
      t.eq(p.sent(), [], 'level 1 played, the name screen open: still nothing');
      t.eq(p.steps, ['open', 'start', 'skip', 'win', 'ask'].map(w => `${w} ${on}`), 'and each mark once');
      if (app) t.eq(await p.evaluate(() => window.__calls), [], 'and no Google Play, Google login or push through the app');
      t.ok(await p.evaluate(() => __mj.S.pid && !__mj.S.name), 'the player id exists only on the phone');

      // the name: from here on everything works as for every player
      await p.fill('#nmIn', 'Riet'); await click(p, '#nmOk');
      const pid = await p.evaluate(() => __mj.S.pid), db = p.db;
      const until = async (what, ok) => { for (let i = 0; i < 80 && !ok(); i++) await sleep(100); t.ok(ok(), what); };
      const out = []; const sent = re => { out.push(...p.sent()); return out.some(x => re.test(x)); };
      await until('the player is in the ranking', () => (db.get('scores/' + pid) || {}).name === 'Riet');
      await until('the account owns the player', () => (db.get('owners/' + pid) || {}).uid === 'u1');
      await until('the waiting play log of level 1 arrives', () => db.plays(pid).some(e => e.k === 'end' && e.r === 'win' && e.lv === 1));
      await until('the website counts the new player', () => sent(new RegExp(`siteHit .*"w":"newplayer".*"pid":"${pid}"`)));
      await until('and knows the player plays', () => sent(new RegExp(`siteHit .*"k":"a","pid":"${pid}"`)));
      t.eq(db.auth.signUps, 1, 'one account');
      t.eq(p.steps.slice(5), [`name ${on}`], 'the mark that somebody chose a name');
    },
  })),
  {
    name: 'quiet start: only what the player asks for goes out before a name: a restore code, without the player id',
    async run(t, lib) {
      const { click, sleep, FakeDB } = lib;
      const p = await fresh(t, lib, { db: new FakeDB({ scores: {} }) });
      await p.evaluate(() => openSettings()); await sleep(200);
      await click(p, '#mRestore'); await sleep(200);
      t.eq(p.sent(), [], 'opening the code screen sends nothing');
      await p.fill('#rcIn', 'ABC234'); await click(p, '#rcGo');
      await p.waitForFunction(() => !document.querySelector('#rcGo').disabled, null, { timeout: 8000 });
      const pid = await p.evaluate(() => __mj.S.pid), got = p.sent();
      t.ok(got.some(x => /^GET .*\/restoreCodes\/ABC234\.json/.test(x)), 'the code is looked up', got);
      t.ok(!got.some(x => x.includes(pid)), 'the player id of this phone is in none of it', got);
      t.ok(got.every(x => /^POST https:\/\/identitytoolkit\.|^GET .*\/restoreCodes\/ABC234\.json/.test(x)), 'only the sign-in and the look-up', got);
      await p.evaluate(() => closeModal()); await rounds(p); await sleep(300);
      t.eq(p.sent(), [], 'after a wrong code the game is quiet again');
    },
  },
  {
    name: 'quiet start: an invite link asks for the name before it reads the family',
    async run(t, lib) {
      const { click, sleep, FakeDB } = lib;
      const now = Date.now(), db = new FakeDB({ scores: {}, invites: { ABCD2345: { cid: 'c1', by: 'pOma', bn: 'Oma', t: now } }, circles: { c1: { name: 'Jansen', n: 1, cap: 8, own: 'pOma', m: { pOma: { t: now, name: 'Oma' } } } } });
      const p = await fresh(t, lib, { search: '?kring=ABCD2345', db });
      await nameScreen(p); await sleep(1500);
      t.eq(p.sent(), [], 'the name screen is open, nothing went out');
      t.eq(p.steps, ['open web link', 'ask web link'], 'the marks say that a link brought somebody');
      await p.fill('#nmIn', 'Riet'); await click(p, '#nmOk');
      for (let i = 0; i < 60 && !db.log.some(e => e.p === '/invites/ABCD2345'); i++) await sleep(100);
      t.ok(db.log.some(e => e.p === '/invites/ABCD2345'), 'after the name the invite is read');
    },
  },
  {
    name: 'quiet start: a challenge link looks up the challenge without saying who asks, and then sends nothing',
    async run(t, lib) {
      const { sleep, FakeDB } = lib;
      const p = await fresh(t, lib, { search: '?kring=KX7P2QRM&u=1', db: new FakeDB({ scores: {} }) });
      let got = [];
      for (let i = 0; i < 80 && !got.some(x => x.includes('/challenges/KX7P2QRM/by.json')); i++) { await sleep(100); got = got.concat(p.sent()); }
      await sleep(1500); got = got.concat(p.sent());
      const pid = await p.evaluate(() => __mj.S.pid);
      t.ok(got.some(x => x.includes('/challenges/KX7P2QRM/by.json')), 'the challenge is looked up', got);
      t.ok(!got.some(x => x.includes(pid)), 'the player id of this phone is in none of it', got);
      t.ok(got.every(x => /^POST https:\/\/identitytoolkit\.|^GET [^?]*\/(challenges|handover)\/KX7P2QRM\b/.test(x)), 'only the sign-in and the look-up', got);
    },
  },
  {
    name: 'quiet start: the practice boards give one mark, finished or skipped, and only after the last one',
    async run(t, lib) {
      const { sleep } = lib, log = (p, ...all) => p.evaluate(all => all.forEach(e => logEvt('intro', e)), all);
      const p = await fresh(t, lib);
      await sleep(500); await log(p, { step: 1 }, { step: 2 }); await sleep(300);
      t.eq(p.steps, ['open web'], 'one or two boards finished: no mark yet');
      await log(p, { step: 3, done: 1 }, { step: 3, skip: 1 }, { step: 3, done: 1 }); await sleep(300);
      t.eq(p.steps, ['open web', 'lesson web'], 'the last one finished: one mark, and nothing after it');
      t.eq(p.sent(), [], 'and nothing else goes out');
    },
  },
  {
    name: 'quiet start: opened again, a phone sends no mark twice, and somebody who played before this part sends none',
    async run(t, lib) {
      const { sleep } = lib;
      const again = async p => { await sleep(300); await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await sleep(500); };
      const p = await fresh(t, lib);
      await again(p); await p.evaluate(() => logEvt('start', { lv: 1 })); await again(p); await p.evaluate(() => logEvt('start', { lv: 1 })); await sleep(300);
      t.eq(p.steps, ['open web', 'start web'], 'opened three times, started twice: each mark once');
      const old = await fresh(t, lib, { state: { name: '', level: 3, stars: { 1: 3, 2: 3 } } });
      await old.evaluate(() => logEvt('end', { lv: 3, r: 'win' })); await again(old);
      t.eq(old.steps, [], 'a game of before this part, without a name: no marks');
      // opened before this part but never played: only the waiting log tells
      const seen = await fresh(t, lib), before = ms => seen.evaluate(ms => {
        localStorage.removeItem('omamj.steps');
        localStorage.setItem('omamj.logq', JSON.stringify([{ k: 'open', t: Date.now() - ms, ses: 'earlier' }]));
      }, ms);
      seen.steps.length = 0; await before(2 * 864e5); await again(seen);
      t.eq(seen.steps, [], 'opened days before this part, nothing played: no marks');
      // a new app from the store opens with the game packed in it, fetches the newest one and starts again
      await before(3 * 6e4); await again(seen);
      t.eq(seen.steps, ['open web'], 'first opened minutes ago with an older game: counted');
    },
  },
  {
    name: 'quiet start: who brings a game along from elsewhere is not counted as new here',
    async run(t, lib) {
      const { sleep } = lib;
      const again = async p => { await sleep(300); await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await sleep(500); };
      // a restore code or Google login: the game comes back under its name, and the page starts again
      const back = await fresh(t, lib);
      await back.evaluate(() => { __mj.S.name = 'Riet'; __mj.S.level = 40; save(); }); await again(back);
      await back.evaluate(() => { logEvt('start', { lv: 40 }); logEvt('end', { lv: 40, r: 'win' }); }); await sleep(300);
      t.eq(back.steps, ['open web'], 'restored: no first board, no first win');
      // a moving code typed in on a new phone, for a game that has no name yet
      const typed = await fresh(t, lib);
      await typed.evaluate(() => { __mj.S.movedIn = { code: 'ABCD2345', t: Date.now() }; save(); }); await again(typed);
      await typed.evaluate(() => { logEvt('start', { lv: 7 }); logEvt('name_ok', {}); }); await sleep(300);
      t.eq(typed.steps, ['open web'], 'moved in by a typed code: nothing after it');
      // the address carries the game (the move from the old address, or a home-screen icon)
      for (const search of ['?overzetten=ABCD2345', '#verhuis=e30']) t.eq((await fresh(t, lib, { search })).steps, [], search + ': not counted');
    },
  },
  {
    name: 'quiet start: a link tapped after the first start marks the steps that still come',
    async run(t, lib) {
      const { sleep } = lib;
      for (const [call, arg] of [['joinInvite', 'ABCD2345'], ['familyDoor', 'open']]) {
        const p = await fresh(t, lib);
        await p.evaluate(([call, arg]) => { window[call](arg); logEvt('start', { lv: 1 }); }, [call, arg]); await sleep(300);
        t.eq(p.steps.slice(0, 2), ['open web', 'start web link'], call);
      }
    },
  },
  {
    name: 'quiet start: "yes" to reminders before there is a name stays on the phone; the push address waits for the name',
    async run(t, lib) {
      const { sleep } = lib, p = await fresh(t, lib, { app: true });
      await p.addInitScript(bridge); await p.evaluate(() => localStorage.removeItem('omamj.v2')); await p.reload();
      await p.waitForSelector('#modal:not(.hidden) #remYes', { timeout: 15000 });
      p.sent();
      await p.evaluate(() => document.querySelector('#remYes').click()); await sleep(1200);
      t.ok(await p.evaluate(() => __mj.S.remind.on && !__mj.S.name && window.__set.length > 0), 'the reminders are on and planned on the phone, without a name');
      t.eq([p.sent(), await p.evaluate(() => window.__calls.filter(c => c === 'pushOn'))], [[], []], 'nothing goes out');
      await p.evaluate(() => { __mj.S.name = 'Riet'; Ret.address(); });
      t.eq(await p.evaluate(() => window.__calls.filter(c => c === 'pushOn')), ['pushOn'], 'with a name it does');
    },
  },
  {
    name: 'quiet start: who comes in through a challenge or family link is not asked for reminders first',
    async run(t, lib) {
      const { FakeDB } = lib, now = Date.now(), db = () => new FakeDB({ scores: {}, invites: { ABCD2345: { cid: 'c1', by: 'pOma', bn: 'Oma', t: now } } });
      // [how it comes in, the link in the address, or the call of an app that was already open]
      const ways = [['no link', ''], ['family invite', '?kring=ABCD2345'], ['challenge', '?kring=KX7P2QRM&u=1'], ['family screen', '?familie=open'],
        ['invite, app open', '', 'joinInvite', 'ABCD2345'], ['family screen, app open', '', 'familyDoor', 'open']];
      const seen = await Promise.all(ways.map(async ([way, search, call, arg]) => {   // (side by side: each waits a few seconds for a question that must not come)
        const p = await fresh(t, lib, { app: true, db: db() });
        await p.addInitScript(bridge); await p.evaluate(() => localStorage.removeItem('omamj.v2'));
        if (call) await p.addInitScript(([call, arg]) => { const n = setInterval(() => { if (window.__mjReady) { clearInterval(n); window[call](arg); } }, 5); }, [call, arg]);
        await p.goto('file://' + path.join(lib.WWW, 'index.html') + search);
        await p.waitForFunction(() => window.__mjReady === true);
        const asked = await p.waitForSelector('#modal:not(.hidden) #remYes', { timeout: way === 'no link' ? 15000 : 4000 }).then(() => true, () => false);
        const counted = await p.evaluate(() => (__mj.S.remind && __mj.S.remind.asks) || 0) > 0;
        await p.close();
        return [way, asked, counted];
      }));
      t.eq(seen, ways.map(([way]) => [way, way === 'no link', way === 'no link']), '[how it came in, asked, counted as asked]');
    },
  },
];
