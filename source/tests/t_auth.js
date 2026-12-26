/* Invisible sign-in for the database lock (js/core/auth.js): every phone gets its own anonymous account,
   claims its player id once and sends its token with every database request. The player never sees it,
   and nothing breaks when Google cannot be reached. */
'use strict';
const { TODAY } = require('./lib');
const NOW = new Date(TODAY + 'T15:00:00').getTime();
const KEY = () => { window.__fbKey = 'test-key'; };
const PID = 'test-auth';

module.exports = [
  {
    name: 'auth: a phone signs in once, claims its player and sends its token',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: { pid: PID }, db, init: KEY });
      await p.evaluate(() => pushScore()); await sleep(300);
      t.eq(db.auth && db.auth.signUps, 1, 'one anonymous account');
      const owner = db.get('owners/' + PID);
      t.ok(owner && owner.uid === 'u1' && typeof owner.t === 'number' && owner.t > 0 && !('code' in owner), 'the player id is claimed with the server time (the fake database fills in .sv like Firebase)', owner);
      t.eq(db.get('pidOf/u1'), PID, 'and the account points back at the player');
      const score = db.log.filter(e => e.p === '/scores/' + PID && e.m === 'PUT').pop();
      t.ok(score && score.auth === 'tok-u1-1', 'the score is sent with the token', score && score.auth);
      await p.evaluate(() => { logEvt('open', {}); return flushLog(); });
      await sleep(400);
      const play = db.log.filter(e => e.p === '/plays/' + PID && e.m === 'POST').pop();
      t.ok(play && play.auth === 'tok-u1-1', 'play events carry the token too', play && play.auth);
      // a second start of the app keeps the same account and does not claim again
      const claims = db.log.filter(e => e.m === 'PATCH' && e.p === '/').length;
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
      await p.evaluate(() => pushScore()); await sleep(300);
      t.eq(db.auth.signUps, 1, 'no new account after a restart');
      t.eq(db.log.filter(e => e.m === 'PATCH' && e.p === '/').length, claims, 'no second claim');
      t.eq(await p.evaluate(() => [Auth.uid(), Auth.owns(__mj.S.pid)]), ['u1', true], 'the account owns the player');
    },
  },
  {
    name: 'auth: an expired token is refreshed, not replaced by a new account',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: { pid: PID }, db, init: KEY });
      await p.evaluate(() => pushScore()); await sleep(300);
      // the token runs out (an hour later)
      await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('omamj.auth')); a.exp = Date.now() - 1000; localStorage.setItem('omamj.auth', JSON.stringify(a)); });
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
      await p.evaluate(() => pushScore()); await sleep(300);
      t.eq([db.auth.signUps, db.auth.refreshes > 0], [1, true], 'refreshed with the same account');
      const score = db.log.filter(e => e.p === '/scores/' + PID && e.m === 'PUT').pop();
      t.ok(score && /^tok-u1-[2-9]/.test(score.auth), 'the new token is used', score && score.auth);
    },
  },
  {
    name: 'auth: without Google the game plays and sends as before',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {} });
      db.auth = { signUps: 0, refreshes: 0, fail: true, n: 0 };
      const p = await t.phone({ state: { pid: PID }, db, init: KEY });
      await p.evaluate(() => pushScore()); await sleep(300);
      t.ok(db.get('scores/' + PID), 'the score still arrives (without a token)');
      t.ok(!db.get('owners/' + PID), 'no claim without an account');
      // Google is back: the next request signs in (after the one-minute pause between tries)
      db.auth.fail = false;
      await p.clock.setFixedTime(NOW + 2 * 60000);
      await p.evaluate(() => pushScore()); await sleep(300);
      t.eq(db.get('owners/' + PID) && db.get('owners/' + PID).uid, 'u1', 'claimed once Google answers');
    },
  },
  {
    name: 'auth: a new phone takes over its player with the restore code',
    async run(t, { FakeDB, modal, click, sleep }) {
      const db = new FakeDB({
        scores: { 'test-restore': { name: 'Rosita', avatar: '🌷', frame: 'none', level: 4, points: 3500, t: NOW - 9e6 } },
        plays: { 'test-restore': { a: { k: 'start', lv: 1, at: 1, t: NOW - 9e6 } } },
        owners: { 'test-restore': { uid: 'old-phone', t: NOW - 9e6 } },
        restoreCodes: { K7M2QX: { pid: 'test-restore', t: NOW - 60000 } },
      });
      const p = await t.phone({ state: { level: 1, name: undefined, pid: undefined, stars: {}, lvlPts: {} }, db, init: KEY });
      await p.evaluate(() => openSettings()); await sleep(200);
      await click(p, '#mRestore'); await sleep(200);
      await p.fill('#rcIn', 'K7M2QX');
      await click(p, '#rcGo'); await sleep(800);
      const m = await modal(p);
      t.ok(m && m.title.includes('Rosita'), 'found through restoreCodes/', m);
      t.eq(db.get('owners/test-restore').uid, 'old-phone', 'nothing taken over before the yes');
      const loaded = p.waitForEvent('load', { timeout: 8000 });
      await click(p, '#rcYes');
      await loaded;
      await p.waitForFunction(() => window.__mjReady === true && __mj.S.pid === 'test-restore', null, { timeout: 8000 });
      await sleep(300);
      const owner = db.get('owners/test-restore');
      t.ok(owner && owner.uid === 'u1' && owner.code === 'K7M2QX', 'the new phone owns the player, proven by the code', owner);
      const order = db.log.map(e => e.p);
      t.ok(order.includes('/') && order.indexOf('/') < order.indexOf('/plays/test-restore'), 'claimed before reading the play log (only the owner may)', order);
      t.eq(await p.evaluate(() => [Auth.uid(), Auth.owns('test-restore')]), ['u1', true], 'same account after the reload, owning the player');
    },
  },
  {
    // The owner, 19 Dec 2026: "Can't make a family in the test app?". The test app's first builds (15 Dec) played in the
    // live area and claimed the player there; the phone remembered the claim, so it never claimed in test/ and every write
    // that needs the owner (making a family) was refused. A claim now counts only in the area it was made in.
    name: 'auth: the test app claims its player in its own area (test/), even when the phone claimed it in the live area before',
    async run(t, { FakeDB, sleep }) {
      const old = { tok: 'tok-u1-1', refresh: 'ref-u1', uid: 'u1', exp: NOW + 3600e3, claimed: PID };   // as the live-area builds left it
      const start = async testApp => {
        const db = new FakeDB({ scores: {} });
        const p = await t.phone({ state: { pid: PID }, db, init: ([old, testApp]) => {
          window.__fbKey = 'test-key'; localStorage.setItem('omamj.auth', JSON.stringify(old));
          if (testApp) { const ua = navigator.userAgent + ' OmaTestApp'; Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => ua }); }
        }, initArg: [old, testApp] });
        await p.evaluate(() => pushScore()); await sleep(400);
        return { db, p, claims: db.log.filter(e => e.m === 'PATCH' && /^\/(test\/)?$/.test(e.p)).map(e => e.p) };
      };
      const a = await start(true);
      t.eq(a.claims, ['/test/'], 'the test app claims once, in test/');
      t.eq([a.db.get('test/owners/' + PID)?.uid, a.db.get('test/pidOf/u1')], ['u1', PID], 'test/owners and test/pidOf are written');
      t.eq(await a.p.evaluate(pid => Auth.owns(pid), PID), true, 'and the account owns the player there');
      const b = await start(false);
      t.eq(b.claims, [], 'a live phone with the same claim does not claim again (nothing changes for players)');
    },
  },
  /* The four below: found 22 Dec 2026 (open work, round 2). The real database refuses a token after an hour, whatever the
     phone's clock says; `server` does the same here: it takes only the tokens in `good`. */
  {
    name: 'auth: a clock that was ahead and is put right does not leave the phone with a dead sign-in',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: { pid: PID }, db, init: KEY });
      const lastScore = () => db.log.filter(e => e.p === '/scores/' + PID && e.m === 'PUT').pop();
      const push = async () => { await p.evaluate(() => pushScore()); await sleep(300); };
      await push();
      await p.clock.setFixedTime(NOW + 10 * 864e5); await push();
      t.eq(db.auth.refreshes, 1, 'the clock 10 days ahead: a new token, believed good until 10 days from now');
      await p.clock.setFixedTime(NOW + 60000); await push();
      t.eq([db.auth.refreshes, lastScore().auth], [2, 'tok-u1-3'], 'the clock is right again: that end time is impossible, so a new token');
      for (let i = 0; i < 5; i++) await push();
      t.eq(db.auth.refreshes, 2, 'and then no more');
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 }); await push();
      t.eq([db.auth.refreshes, db.auth.signUps, Object.keys(db.get('owners'))], [2, 1, [PID]], 'still the one account and the one player');
    },
  },
  {
    name: 'auth: a refused token is renewed once, for the same account',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {} }), good = new Set(['tok-u1-1']);
      const no = { status: 401, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"error":"Permission denied"}' };
      const server = r => r.request().method() === 'OPTIONS' || good.has(new URL(r.request().url()).searchParams.get('auth')) ? db.handle(r) : r.fulfill(no);
      const p = await t.phone({ state: { pid: PID }, db, init: KEY, routes: [[/firebasedatabase\.app\//, server]] });
      const push = async () => { await p.evaluate(() => pushScore()); await sleep(300); };
      await push();
      t.eq(db.get('owners/' + PID)?.uid, 'u1', 'signed in and claimed');
      // the token ran out on the server; the phone's clock (put back a little) still thinks it is good
      good.clear(); good.add('tok-u1-2'); db.set('scores/' + PID, null);
      await push(); await push();
      t.eq([db.auth.refreshes, db.auth.signUps], [1, 1], 'one new token, no new account');
      t.ok(db.get('scores/' + PID), 'the score arrives again');
      // a server that keeps refusing is not asked for token after token
      good.clear();
      for (let i = 0; i < 6; i++) await push();
      t.eq([db.auth.refreshes, db.auth.signUps], [1, 1], 'still refused: no new tokens');
      await p.clock.setFixedTime(NOW + 30 * 60000); await push(); await push();
      t.eq(db.auth.refreshes, 1, 'nor half an hour later');
      t.eq(await p.evaluate(() => [S.pid, Auth.uid()]), [PID, 'u1'], 'same player, same account');
    },
  },
  {
    name: 'auth: a claim lost by the network is tried again after a minute, a refused one after an hour',
    async run(t, { FakeDB, sleep }) {
      for (const how of ['dropped', 'server trouble', 'refused']) {
        const db = new FakeDB({ scores: {} }); let bad = true, tries = 0;
        const claim = r => {
          if (r.request().method() === 'PATCH') tries++;
          if (!bad || r.request().method() === 'OPTIONS') return db.handle(r);
          if (how === 'dropped') return r.abort();
          return r.fulfill({ status: how === 'refused' ? 401 : 503, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"error":"no"}' });
        };
        const p = await t.phone({ state: { pid: PID }, db, init: KEY, routes: [[/firebasedatabase\.app\/\.json/, claim]] });
        const push = async min => { await p.clock.setFixedTime(NOW + min * 60000); await p.evaluate(() => pushScore()); await sleep(250); };
        await push(0); await push(0.2); await push(0.4);
        t.eq([tries, db.get('owners/' + PID)], [how === 'refused' ? 2 : 1, null], how + ': no second round of asking within the minute');   // (refused: once more with a new token)
        const n = tries; bad = false;
        await push(1.1);
        if (how !== 'refused') t.eq(db.get('owners/' + PID)?.uid, 'u1', how + ': claimed a minute later');
        else {
          await push(30); t.eq(tries, n, 'refused: not asked again within the hour');
          await push(62); t.eq(db.get('owners/' + PID)?.uid, 'u1', 'refused: asked again after an hour');
        }
        t.eq(db.auth.signUps, 1, how + ': one account');
      }
      // refused while the clock was 10 days ahead: that hour is over once the clock is right
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: { pid: PID }, db, init: ([pid, at]) => { window.__fbKey = 'test-key'; if (!localStorage.getItem('omamj.auth')) localStorage.setItem('omamj.auth', JSON.stringify({ tok: 'tok-u1-1', refresh: 'ref-u1', uid: 'u1', exp: at + 3600e3, triedPid: pid, triedAt: at })); }, initArg: [PID, NOW + 10 * 864e5] });
      await p.evaluate(() => pushScore()); await sleep(300);
      t.eq(db.get('owners/' + PID)?.uid, 'u1', 'a try from the future does not block the claim');
    },
  },
  {
    name: 'auth: a claim that gets no answer does not hold up the score',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: { pid: PID }, db, clock: false, routes: [[/firebasedatabase\.app\/\.json/, () => { }]],   // (never answered)
        init: () => { window.__fbKey = 'test-key'; const wait = window.setTimeout; window.setTimeout = (f, ms, ...a) => wait(f, ms === 8000 ? 400 : ms, ...a); } });   // the 8 s limit, sped up (clock: false, as the fake clock brings its own setTimeout)
      await p.evaluate(() => { pushScore(); }); await sleep(2000);
      t.ok(db.get('scores/' + PID), 'the score arrives while the claim hangs');
    },
  },
];
