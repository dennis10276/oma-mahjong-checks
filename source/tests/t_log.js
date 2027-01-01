/* The play log that feeds the family dashboard, and that a new phone and the catch-up at start rebuild a player from. */
'use strict';

const CORS = { 'Access-Control-Allow-Origin': '*' };
const wins = (p, pid) => p.db.plays(pid).filter(e => e.k === 'end' && e.r === 'win').map(e => e.lv);
const waiting = p => p.evaluate(() => readQ().length);
const settled = p => p.waitForFunction(() => !flushing, null, { timeout: 5000 });
// a phone whose play log goes through `gate(event, route)`: true = the gate answered (or never will), otherwise the database does
const gated = (t, FakeDB, pid, gate, state = {}) => {
  const db = new FakeDB({ scores: {} });
  return t.phone({ db, state: { pid, ...state }, routes: [[new RegExp(`plays/${pid}\\.json`), async r => {
    const m = r.request().method();
    if (m === 'POST' && await gate(JSON.parse(r.request().postData()), r)) return;
    return db.handle(r);
  }]] });
};
const refuse = r => r.fulfill({ status: 401, headers: CORS, body: '{"error":"Permission denied"}' });

module.exports = [
  {
    name: 'log: app and level starts say what the player has on (background, tiles, music; owner 2026-12-15)',
    async run(t, { startLevel, sleep }) {
      const p = await t.phone({ state: { level: 5, name: 'Greta', pid: 'test-look' } });
      await startLevel(p, 5); await sleep(800);
      const want = await p.evaluate(() => ({ th: S.theme, bg: S.bg, fin: S.finish, tray: S.tray, fx: S.winFx, mu: S.music === false ? 'off' : S.musicTrack, sx: S.sfx === false ? 'off' : S.sfxPack }));   // (test phones start with sound off)
      t.ok(Object.values(want).every(v => typeof v === 'string' && v), 'the player has a look', want);
      const ev = p.db.plays('test-look'), open = ev.find(e => e.k === 'open'), start = ev.find(e => e.k === 'start');
      for (const [what, e] of [['open', open], ['start', start]])
        t.eq(e && { th: e.th, bg: e.bg, fin: e.fin, tray: e.tray, fx: e.fx, mu: e.mu, sx: e.sx }, want, what + ' carries the look');
      const flip = await p.evaluate(() => { S.music = !(S.music !== false); S.sfx = !(S.sfx !== false); save(); return { mu: S.music ? S.musicTrack : 'off', sx: S.sfx ? S.sfxPack : 'off' }; });
      await p.evaluate(() => { closeModal && closeModal(); show('home'); }).catch(() => { });
      await startLevel(p, 5); await sleep(800);
      const last = p.db.plays('test-look').filter(e => e.k === 'start').pop();
      t.eq([last.mu, last.sx], [flip.mu, flip.sx], 'switching music and sounds on or off shows at the next start ("off" when off)');
      t.ok(['off', 'off'].join() !== [want.mu, flip.mu].join() && (want.mu === 'off') !== (flip.mu === 'off'), 'both states were seen');
    },
  },
  {
    name: 'log: the web game says whether it was started from the home screen, the Android app says nothing (owner, 22 Dec 2026)',
    async run(t, { WWW, sleep }) {
      const hs = async opts => {
        const p = await t.phone({ state: { level: 5, name: 'Greta', pid: 'test-home' }, ...opts });
        await p.evaluate(() => flushLog()); await sleep(300);
        return p.db.plays('test-home').filter(e => e.k === 'open').map(e => e.hs);
      };
      t.eq(await hs({}), [0], 'in a browser tab: 0');
      t.eq(await hs({ init: () => Object.defineProperty(navigator, 'standalone', { get: () => true }) }), [1], 'from the home screen: 1');
      t.eq(await hs({ url: 'file://' + require('path').join(WWW, 'index.html'), routes: [['**/version.json*', r => r.fulfill({ status: 404, body: '' })]] }), [undefined], 'the Android app: nothing');
    },
  },
  {
    name: 'log: start, stuck, retry, win and pause reach the database',
    async run(t, { startLevel, fillTray, click, solve, sleep }) {
      const p = await t.phone({ state: { level: 16, name: 'Daan', pid: 'test-log' } });
      await startLevel(p, 16);
      await fillTray(p);
      await click(p, '#sRetry'); await sleep(1200);
      await solve(p, 3500);
      await click(p, '#wMenu'); await sleep(800);
      for (let i = 0; i < 4; i++) { const id = await p.evaluate(() => [...document.querySelectorAll('#modalBox button')].map(b => b.id).find(id => id && id !== 'trSee')); if (!id || await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden'))) break; await click(p, '#' + id); await sleep(600); }
      await startLevel(p, 17); await click(p, '#btnHome'); await sleep(1500);
      const ev = p.db.plays('test-log');
      const ks = ev.map(e => e.k + (e.r ? ':' + e.r : '')).join(' ');
      t.ok(/open .*start .*end:stuck .*start .*end:win .*start .*pause/.test(ks), 'events in order', ks);
      const stuck = ev.find(e => e.r === 'stuck'), win = ev.find(e => e.r === 'win');
      t.ok(stuck && stuck.lv === 16 && stuck.at === 1 && stuck.tm === 4 && stuck.left > 0 && stuck.tp >= 4, 'stuck details', stuck);
      t.ok(win && win.at === 2 && win.st === 3 && win.dur >= 0 && win.tp > 10, 'win details', win);
      t.ok(ev.every(e => e.v && e.dev && e.ses), 'version, device and session on every event');
      t.eq(await p.evaluate(() => JSON.parse(localStorage.getItem('omamj.logq') || '[]').length), 0, 'queue sent');
    },
  },
  {
    // an older game reads every z but 1 as steep, and the dashboard took any z for sunny: so a line of the main game has neither lv nor z
    name: 'log: a try of the main game says its level as ml, without lv and z; the two routes as before',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 16, name: 'Daan', pid: 'test-log-main', sun: { level: 9, stars: {}, pts: {} } } });
      const of = async o => {
        await p.evaluate(o => { closeModal(); begin({ ...levelGame(16), ...o }); logLvl('pause'); setCalm(true, 'test'); logErr(new Error('t'), 'test'); logEnd('restart'); }, o);
        await sleep(700); await p.evaluate(() => flushLog()); await sleep(300);
        const ev = p.db.plays('test-log-main'), last = k => ev.filter(e => e.k === k).pop();
        return Object.fromEntries(['start', 'pause', 'calm', 'end'].map(k => { const { lv, z, ml } = last(k) || {}; return [k, [lv, z, ml]]; }));
      };
      const u = undefined, all = (v, calm) => ({ start: v, pause: v, calm, end: v });
      t.eq(await of({}), all([16, 0, u], [16, u, u]), 'steep');
      t.eq(await of({ level: 9, key: 'Z9', sun: true }), all([9, 1, u], [9, u, u]), 'sunny');
      t.eq(await of({ level: 40, key: 'M40' }), all([u, u, 40], [u, u, 40]), 'the main game');
      // the alarm clock taken away: the line keeps the level of the main game, the moves left have their own name
      const lines = await p.evaluate(() => [levelGame(16), { ...levelGame(16), level: 40, key: 'M40' }].map(o => { closeModal(); begin(o); G.clock = { i: 0, n: 9 }; clockMove(0); return readQ().filter(e => e.k === 'clock').pop(); }));
      t.eq(lines.map(e => [e.lv, e.ml, typeof e.cl]), [[16, u, 'number'], [u, 40, 'number']], 'the alarm clock');
      const errs = p.db.plays('test-log-main').filter(e => e.k === 'err');
      t.ok(errs.length && errs.every(e => e.lv <= 16), 'an error does not say the level of the main game as a steep one', errs.map(e => e.lv));
    },
  },
  {
    name: 'log: nothing is sent for players without a name',
    async run(t, { startLevel, sleep }) {
      const p = await t.phone({ state: { level: 1, name: undefined } });   // (past level 1 a name is required: t_onboarding.js)
      await startLevel(p, 1); await sleep(800);
      t.eq(p.db.log.filter(r => r.p.startsWith('/plays') && r.m !== 'GET').length, 0, 'no plays written (reading its settings is fine)');
      t.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('omamj.logq') || '[]').length) > 0, 'events wait in the queue');
    },
  },
  {
    name: 'log: a level that fails to draw still logs its start and clock (the 0-second win bug)',
    async run(t, { startLevel, solve, sleep }) {
      const p = await t.phone({ state: { level: 2, name: 'Rosita', pid: 'test-rash' } });
      // make drawing the tray fail once, like the iPhone in 1.10
      await p.evaluate(() => { const orig = renderTray; let n = 0; renderTray = function () { if (n++ === 0) throw new Error('test: tray could not be drawn'); return orig.apply(this, arguments); }; });
      await startLevel(p, 2);
      t.ok(await p.evaluate(() => !!(__mj.G.st && __mj.G.attempt && __mj.G.tStart)), 'clock and counters running');
      await sleep(1200);
      await solve(p, 3000);
      const ev = p.db.plays('test-rash');
      t.ok(ev.some(e => e.k === 'start' && e.lv === 2 && e.at === 1), 'start logged');
      t.ok(ev.some(e => e.k === 'err' && /tray could not be drawn/.test(e.msg) && e.w === 'begin'), 'the error itself logged', ev.filter(e => e.k === 'err'));
      const win = ev.find(e => e.k === 'end' && e.r === 'win');
      t.ok(win && win.tp > 10 && win.dur >= 1, 'win has taps and time', win);
    },
  },
  {
    name: 'log: a request that never gets an answer does not stop the sending, and its event arrives once (22 Dec 2026)',
    async run(t, { FakeDB, sleep }) {
      let mode = '';
      const p = await gated(t, FakeDB, 'test-hang', async (e, r) => {
        if (mode === 'lost') return true;                                       // the request hangs, nothing arrives
        if (mode === 'late') { await p.db.handle({ request: () => r.request(), fulfill: () => { } }); return true; }   // it arrives, the answer does not
        return false;
      });
      await sleep(500); await settled(p);
      await p.evaluate(() => { if (typeof LOG !== 'undefined') LOG.requestMs = 200; });
      for (const [m, lv] of [['lost', 9], ['late', 10]]) {
        mode = m;
        await p.evaluate(lv => logEvt('end', { r: 'win', lv, z: 0 }), lv);
        await sleep(900); mode = '';
        await p.evaluate(() => flushLog()); await sleep(500);
        t.eq([wins(p, 'test-hang').filter(x => x === lv).length, await waiting(p)], [1, 0], `${m}: the win arrives once and nothing waits`);
      }
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'log: events the database refuses do not hold up the wins behind them (22 Dec 2026)',
    async run(t, { FakeDB, sleep }) {
      const tried = [];
      const p = await gated(t, FakeDB, 'test-poison', (e, r) => { if (!e.k.startsWith('poison')) return false; tried.push(e.k); refuse(r); return true; });
      await sleep(500); await settled(p);
      await p.evaluate(() => {
        flushing = true;   // (all of them wait first)
        for (let i = 0; i < 4; i++) logEvt('poison' + i, {});
        for (let lv = 1; lv <= 5; lv++) logEvt('end', { r: 'win', lv, z: 0 });
        flushing = false;
      });
      for (let i = 0; i < 6; i++) { await p.evaluate(() => flushLog()); await settled(p); }
      t.eq(wins(p, 'test-poison').sort(), [1, 2, 3, 4, 5], 'every win arrived');
      t.ok(p.db.plays('test-poison').some(e => e.k === 'err' && /^log refused 401/.test(e.msg)), 'the dashboard hears that an event was refused', p.db.plays('test-poison').filter(e => e.k === 'err'));
      const n = tried.length;
      await p.evaluate(() => logEvt('end', { r: 'win', lv: 6, z: 0 })); await sleep(400);
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await sleep(600);
      t.eq([tried.length - n, wins(p, 'test-poison').includes(6)], [0, true], 'a refused event is set aside: not sent again by this version, also after a restart');
      await p.evaluate(() => { window.__mjCode = '99.0'; return flushLog(); }); await sleep(400);
      t.ok(tried.length > n, 'the next version tries it again');
      t.ok(!p.db.plays('test-poison').some(e => 'refused' in e), 'the mark itself is never sent');
    },
  },
  {
    name: 'log: while the database refuses everything (not signed in yet) nothing is set aside or lost',
    async run(t, { FakeDB, sleep }) {
      let shut = true, asked = 0;
      const p = await gated(t, FakeDB, 'test-shut', (e, r) => { if (!shut) return false; asked++; refuse(r); return true; });
      await sleep(500); await settled(p);
      await p.evaluate(() => { flushing = true; for (let lv = 1; lv <= 5; lv++) logEvt('end', { r: 'win', lv, z: 0 }); flushing = false; });
      const n = asked;
      for (let i = 0; i < 8; i++) { await p.evaluate(() => flushLog()); await settled(p); }
      t.ok(asked - n <= 16, 'at most two requests a time', asked - n);
      t.eq(await p.evaluate(() => readQ().filter(e => 'refused' in e).length), 0, 'nothing is marked as refused');
      shut = false;
      await p.evaluate(() => flushLog()); await sleep(600);
      t.eq([wins(p, 'test-shut').sort(), await waiting(p)], [[1, 2, 3, 4, 5], 0], 'everything arrives once the door is open');
      // the sign-in runs out halfway through a row of events: one refusal, then everything is accepted again
      let once = 0;
      await p.ctx.route(/plays\/test-shut\.json/, r => r.request().method() === 'POST' && ++once === 3 ? refuse(r) : r.fallback());
      await p.evaluate(() => { flushing = true; for (let lv = 6; lv <= 10; lv++) logEvt('end', { r: 'win', lv, z: 0 }); flushing = false; return flushLog(); });
      t.eq([wins(p, 'test-shut').filter(lv => lv > 5).length, await waiting(p), once], [5, 0, 6], 'a sign-in that ran out halfway sets nothing aside');
    },
  },
  {
    name: 'log: a long time without internet drops the small events first, wins and purchases last (22 Dec 2026)',
    async run(t, { FakeDB, sleep }) {
      let off = true;
      const p = await gated(t, FakeDB, 'test-off', (e, r) => { if (!off) return false; r.abort(); return true; });
      await settled(p);
      const r = await p.evaluate(() => {
        flushing = true; localStorage.setItem('omamj.logq', '[]');
        logEvt('shop_buy', { cat: 'bg', id: 'ocean', p: 70 });
        logEvt('pass_bought', { cid: 'c1', way: 'play' });
        for (let i = 0; i < 150; i++) { logEvt('start', { lv: 6 + i }); logEvt('coin', { d: 1 }); logEvt('end', { r: 'win', lv: 6 + i, z: 0 }); logEvt('coin', { d: 1 }); logEvt('look', {}); }
        flushing = false;
        const q = readQ();
        return { n: q.length, wins: q.filter(e => e.r === 'win').length, buys: q.filter(e => /^(shop_buy|pass_bought)$/.test(e.k)).length, last: q[q.length - 1].k, order: q.every((e, i) => !i || e.t >= q[i - 1].t) };
      });
      t.eq(r, { n: 500, wins: 150, buys: 2, last: 'look', order: true }, '150 wins offline: all of them and the purchases still wait, and the newest events');
      off = false;
      for (let i = 0; i < 10 && await waiting(p); i++) { await p.evaluate(() => flushLog()); await settled(p); }
      t.eq(wins(p, 'test-off').length, 150, 'with internet again every win arrives');
    },
  },
  {
    name: 'log: a win on a phone with full storage reaches the database and is back after a restart (22 Dec 2026)',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: {} }), state: { pid: 'test-full', level: 12 } });
      await p.waitForFunction(() => !!__mj.S.catchT);
      await startLevel(p, 12); await settled(p);
      await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; });
      await solve(p, 2500); await settled(p);
      t.eq(wins(p, 'test-full'), [12], 'the win is in the play log, once');
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await p.waitForFunction(() => __mj.S.level === 13, null, { timeout: 6000 }).catch(() => { });
      t.eq(await p.evaluate(() => [__mj.S.level, JSON.parse(localStorage.getItem('omamj.v1')).level]), [13, 13], 'level 13 again after a restart, on screen and saved');
    },
  },
  {
    name: 'log: recordings make room for a win when the storage is full, so the win itself is saved too (22 Dec 2026)',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: {} }), state: { pid: 'test-room', level: 12 }, routes: [[/\/replays\//, r => r.abort()]] });
      await startLevel(p, 12); await settled(p);
      await p.evaluate(() => {
        // a phone where this much fits and no more, most of it recordings that could not be sent yet
        localStorage.setItem(REPLAY.queue + '.old', 'x'.repeat(200000));
        const used = () => Object.keys(localStorage).reduce((n, k) => n + k.length + localStorage.getItem(k).length, 0);
        const room = used() - 50000, set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (used() - (localStorage.getItem(k) || '').length + String(v).length > room) throw new DOMException('full', 'QuotaExceededError');
          return set.call(this, k, v);
        };
        flushing = true;   // (no internet: the win has to wait on the phone)
      });
      await solve(p, 2500);
      t.eq(await p.evaluate(() => [JSON.parse(localStorage.getItem('omamj.v1')).level, JSON.parse(localStorage.getItem('omamj.logq') || '[]').filter(e => e.r === 'win').length]), [13, 1], 'level 13 and the win are stored on the phone');
    },
  },
];
