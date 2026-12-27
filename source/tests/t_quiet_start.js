/* Nothing about a player leaves the phone before they choose a name. The privacy page promises it ("Only after you choose a
   player name. Before that, nothing about your play leaves your phone"), and until 22 Dec 2026 the game broke it: a fresh
   start signed in, claimed its new player id in the database, read a dozen places with that id and told the website's
   counter which player plays on which network. These tests watch EVERY request and every call to the Android app, so a new
   feature that forgets the rule fails here. The gate is Auth.ready in www/js/core/auth.js. */
'use strict';
const path = require('path');

const GAME_FILE = /^https:\/\/[^?]+\/(version|bundle|apk)\.json\?t=\d+$/;   // the game asks whether there is a newer game: nothing about the player in it
const cors = { 'Access-Control-Allow-Origin': '*' };
// a brand-new player with everything on (sign-in, families, the website's counter, the site visit this tab came from)
const init = ({ code }) => {
  window.__fbKey = 'test-key'; window.__familyLaunch = true; window.__hitTest = true; window.__saveCopy = { on: true };
  if (!sessionStorage.getItem('oj.visit')) sessionStorage.setItem('oj.visit', JSON.stringify({ v: 'abcdefgh12', t0: Date.now(), last: Date.now() }));
  if (!code) return;
  if (!localStorage.getItem('omamj.code')) localStorage.setItem('omamj.code', code);
  const calls = window.__calls = [], say = (k, v) => (...a) => { calls.push(k); return v; };
  window.Android = { shellCode: () => 999, caps: () => '{"code":999,"caps":[]}', installer: () => 'com.android.vending', googleSignIn: say('googleSignIn'), pushOn: say('pushOn'), passConnect: say('passConnect'), passOwned: say('passOwned') };
};
/* p.sent(): what went out since the last call, as "METHOD address body", without the game's own files (this test's web
   server, or the files inside the app) and without the question for a newer version (kept in p.updates). */
async function fresh(t, lib, { app = false, search = '', db } = {}) {
  const home = app ? 'file://' + path.join(lib.WWW, 'index.html') : lib.server.url, own = app ? 'file://' : home, seen = [], updates = [];
  const watch = req => {
    const url = req.url();
    if (/^(data|blob):/.test(url) || req.method() === 'GET' && url.startsWith(own)) return;
    if (req.method() === 'GET' && GAME_FILE.test(url)) updates.push(url); else if (req.method() !== 'OPTIONS') seen.push(`${req.method()} ${url} ${req.postData() || ''}`);
  };
  const p = await t.phone({
    state: null, clock: false, db, url: home + search, init, initArg: { code: app ? JSON.stringify(lib.buildBundle('9999.0')) : '' },
    routes: [[/^https:\/\/(?![^/]*(firebasedatabase\.app|googleapis\.com)\/)/, r => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{}' })]],
    onRequest: watch,
  });
  p.updates = updates; p.sent = () => seen.splice(0);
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
  SaveCopy.check(true); checkHearts(); checkSentHearts(); loadCfg(); updatePresence(); startHeartStream(); restartHeartStream(); checkUpdate(); appSeen();
  await Promise.all([fetchOnline(), fetchWorld(true), flushLog(), pushScore(), syncCircles(), catchUp(), checkDeletion()].map(x => Promise.resolve(x).catch(() => { })));
});

module.exports = [
  ...[false, true].map(app => ({
    name: `quiet start: a new player sends nothing until the name is chosen, then everything arrives (${app ? 'the Android app with a downloaded update' : 'in the browser'})`,
    async run(t, lib) {
      const { click, sleep } = lib;
      const p = await fresh(t, lib, { app });
      if (app) t.eq(await p.evaluate(() => window.__mjCode), '9999.0', 'the app runs the downloaded update');
      await sleep(3500);   // the first seconds: sign-in, families, hearts, settings, the update check, the pop-ups
      t.eq(p.sent(), [], 'a fresh start: nothing goes out');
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
      await p.fill('#nmIn', 'Riet'); await click(p, '#nmOk');
      for (let i = 0; i < 60 && !db.log.some(e => e.p === '/invites/ABCD2345'); i++) await sleep(100);
      t.ok(db.log.some(e => e.p === '/invites/ABCD2345'), 'after the name the invite is read');
    },
  },
];
