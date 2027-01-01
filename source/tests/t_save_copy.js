/* The online copy of the save (js/core/save_copy.js): every phone with a name keeps one, also the phone whose scores and log
   the database refuses because another account owns its player (24 Dec 2026: such a phone played on for a week with nothing
   online). The maker gives a copy back with a moving code. */
'use strict';
const { TODAY } = require('./lib');
const NOW = new Date(TODAY + 'T15:00:00').getTime(), MIN = 60000;
const PID = 'test-copy', KEY = PID + '~u1', OTHER = 'other-account';
const init = on => { window.__fbKey = 'test-key'; window.__saveCopy = { on }; };
const stars = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 3]));
const SAVE = { econV: 2, pid: PID, name: 'Riet', level: 31, stars: stars(30), coins: 480, undoStock: 2, peekStock: 1 };
// the rules (firebase/rules_circles.js) in short: only the owner writes scores and log; a copy only under your own account,
// both places together, once in 10 minutes. now(): the server's clock
function locked(db) {
  const handle = db.handle.bind(db);
  db.handle = route => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    if (m === 'GET' || m === 'OPTIONS') return handle(route);
    const uid = (u.searchParams.get('auth') || '').replace(/^tok-/, '').replace(/-[^-]+$/, ''), path = decodeURIComponent(u.pathname).replace(/^\/|\.json$/g, '');
    const owner = pid => (db.get('owners/' + pid) || {}).uid, body = JSON.parse(req.postData() || 'null'), [top, id] = path.split('/');
    let ok = !/^(scores|plays)$/.test(top) || owner(id) === uid;
    if (!path) for (const [k, v] of Object.entries(body)) {
      const [place, key] = k.split('/');
      if (place === 'owners') { const by = v.code && db.get('handover/' + v.code); if (owner(key) && !(by && by.pid === key)) ok = false; }
      if (place === 'saves' || place === 'saveInfo') {
        const was = db.get('saveInfo/' + key);
        if (!key.endsWith('~' + uid) || !body['saves/' + key] || !body['saveInfo/' + key]) ok = false;
      }
    }
    return ok ? handle(route) : route.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"error":"Permission denied"}' });
  };
  return db;
}
const check = (p, hidden = false) => p.evaluate(h => SaveCopy.check(h), hidden);
const copies = db => db.log.filter(e => e.m === 'PATCH' && e.p === '/' && Object.keys(e.body || {}).some(k => k.startsWith('saves/')));
const later = (p, min) => p.clock.setFixedTime(NOW + min * MIN);

module.exports = [
  {
    name: 'save copy: a phone the database refuses still gets its whole game online, and the owner\'s record stays as it was',
    async run(t, { FakeDB, sleep }) {
      const owned = { [PID]: { uid: OTHER, t: NOW - 9e6 } }, score = { [PID]: { name: 'Riet', avatar: '🌷', level: 12, points: 900, t: NOW - 9e6 } };
      const db = locked(new FakeDB({ owners: owned, scores: score }));
      const p = await t.phone({ state: SAVE, db, init, initArg: true });
      await p.evaluate(() => pushScore());
      await p.waitForFunction(() => __mj.S.refused > 0, null, { timeout: 8000 });
      for (let i = 0; i < 30 && !db.get('saveInfo/' + KEY); i++) await sleep(100);
      const info = db.get('saveInfo/' + KEY), save = JSON.parse(db.get('saves/' + KEY) || '{}');
      t.ok(info && info.pid === PID && info.lv === 31 && info.st === 90 && info.since > 0 && info.t > 0, 'the small line says level, stars and since when it is refused', info);
      t.eq([Object.keys(save.stars || {}).length, save.coins, save.name, save.copy && save.copy.no], [30, 480, 'Riet', 1], 'the copy holds every level and the coins, and says it comes from a refused phone');
      t.ok(!('refused' in save) && !('scoreDue' in save), 'what is only about this phone stays out of it');
      t.eq([db.get('owners/' + PID), db.get('scores/' + PID)], [owned[PID], score[PID]], 'owner and score of the other account are unchanged');
      t.eq(await p.evaluate(() => [__mj.S.level, __mj.S.coins]), [31, 480], 'and the player simply has the game');
    },
  },
  {
    name: 'save copy: sent when something changed, at most every 15 minutes, sooner when the game is put away; never a poorer one',
    async run(t, { FakeDB }) {
      const db = locked(new FakeDB({ scores: {} }));
      const p = await t.phone({ state: SAVE, db, init, initArg: true });
      t.eq(await check(p), true, 'no copy yet: at once');
      t.ok(!db.get('saveInfo/' + KEY).since, 'not refused');
      await later(p, 20); t.eq(await check(p), false, 'nothing changed: nothing goes out');
      await p.evaluate(() => { S.coins += 5; save(); });
      t.eq(await check(p), true, 'changed: a new copy');
      await p.evaluate(() => { S.coins += 5; save(); });
      await later(p, 25); t.eq(await check(p, true), false, 'within 10 minutes: not even when the game is put away');
      await later(p, 32); t.eq([await check(p), await check(p, true)], [false, true], 'after 12 minutes: only when the game is put away');
      await p.evaluate(() => { S.stars = { 1: 1 }; S.level = 2; save(); });
      await later(p, 60); t.eq(await check(p), false, 'fewer stars than online: the good copy stays');
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
      t.eq([await check(p), JSON.parse(db.get('saves/' + KEY)).level], [false, 31], 'also after a new start');
      await p.evaluate(() => { S.redoDone = 'redo-1'; save(); });
      t.eq([await check(p), db.get('saveInfo/' + KEY).redo], [true, 'redo-1'], 'unless the maker put the player back');
      t.eq(copies(db).length, 4, 'four copies in all');
    },
  },
  {
    name: 'save copy: nothing without a name, nothing after "delete my data" was asked, nothing while it is switched off',
    async run(t, { FakeDB, sleep }) {
      const db = locked(new FakeDB({ scores: {} }));
      const p = await t.phone({ state: { ...SAVE, name: '' }, db, init, initArg: true });
      t.eq(await check(p, true), false, 'no name');
      await p.evaluate(() => { S.name = 'Riet'; S.delAsked = Date.now(); });
      t.eq(await check(p, true), false, 'deletion asked');
      const db2 = locked(new FakeDB({ scores: {} })), off = await t.phone({ state: SAVE, db: db2, init, initArg: false });
      t.eq(await check(off, true), false, 'switched off'); await sleep(200);
      t.eq([db, db2].map(d => d.log.filter(e => /save/.test(e.p + JSON.stringify(e.body && Object.keys(e.body)))).length), [0, 0], 'not one request about copies');
      db2.data.saves = { [KEY]: '{}' }; db2.data.saveInfo = { [KEY]: { pid: PID } };
      await off.evaluate(async () => { await pushScore(); await removeOwnData(); });
      t.eq([db2.get('saves/' + KEY), db2.get('saveInfo/' + KEY)], [null, null], '"delete my data" takes the copy too');
    },
  },
  {
    name: 'save copy: given back with a code, with what the play log got after it on top',
    async run(t, { FakeDB, sleep }) {
      const T = NOW - 60 * MIN, keyAt = (ms, n) => { const C = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'; let s = ''; for (let i = 0; i < 8; i++) { s = C[ms % 64] + s; ms = Math.floor(ms / 64); } return s + 'aaaaaaaaaaa' + n; };
      const ev = (min, n, e) => [keyAt(T + min * MIN, n), { t: T + min * MIN, ...e }];
      const plays = Object.fromEntries([ev(-5, 1, { k: 'coin', d: 1, src: 'win', co: 9 }), ev(1, 2, { k: 'end', r: 'win', lv: 31, z: 0, st: 2, sc: 100, co: 480 }),
        ev(1, 3, { k: 'coin', d: 10, src: 'win', co: 490 }), ev(2, 4, { k: 'shop_buy', cat: 'helper', id: 'undo', stock: 3, co: 440 }), ev(3, 5, { k: 'loss_gift', tool: 'peek', co: 440 })]);
      for (const no of [0, 1]) {
        const db = locked(new FakeDB({
          owners: { [PID]: { uid: OTHER, t: NOW - 9e6 } }, scores: { [PID]: { name: 'Riet', avatar: '🌷', level: 32, points: 900, t: NOW - 9e6 } }, plays: { [PID]: plays },
          handover: { ABCDEFGH: { pid: PID, t: NOW - MIN, save: JSON.stringify({ ...SAVE, copy: { t: T, ...(no ? { no: 1 } : {}) } }) } },
        }));
        const p = await t.phone({ state: { pid: 'test-new', name: '' }, db, init, initArg: true });
        const r = await p.evaluate(async () => { const c = await Move.claim('ABCDEFGH'); if (c.err) return c.err; const next = c.take ? await c.take() : c.next; return [next.pid, next.level, Object.keys(next.stars).length, next.coins, next.undoStock, next.peekStock, 'copy' in JSON.parse(JSON.stringify(next))]; });
        t.eq(r, [PID, 32, 31, no ? 480 : 440, no ? 2 : 3, no ? 1 : 2, false], no ? 'a refused phone\'s copy: levels from the log, its own coins and helpers' : 'levels, coins and helpers up to the last event');
        t.eq(db.get('owners/' + PID).uid, 'u1', 'the new phone owns the player');
      }
    },
  },
  {
    name: 'save copy: the clothes of an ended Familiepas come along, from the copy, from the log after it and with a moving code',
    async run(t, { FakeDB }) {
      const ALL = ['av_fairy', 'av_family', 'av_peacock', 'back_angel', 'hat_flowers', 'pet_chick'], T = NOW - 90 * MIN;
      const owned = { avatar: ALL.slice(0, 3), fig: ALL.slice(3) }, late = { a: { k: 'open', t: NOW - 60 * MIN, v: '2.02.17', co: 480, ps: 1 } };
      await Promise.all([
        ['in the copy', { owned, copy: { t: T } }, {}, ALL], ['got after the copy', { copy: { t: T } }, late, ALL], ['a copy of a refused phone', { copy: { t: T, no: 1 } }, late, ALL],
        ['a moving code', { owned }, {}, ALL], ['never a pass', { copy: { t: T } }, { a: { ...late.a, ps: null } }, []],
      ].map(async ([what, save, plays, want]) => {
        const db = locked(new FakeDB({ owners: { [PID]: { uid: OTHER, t: NOW - 9e6 } }, scores: { [PID]: { name: 'Riet', avatar: '🌷', level: 31, points: 900, t: NOW - 9e6 } }, plays: { [PID]: plays },
          handover: { ABCDEFGH: { pid: PID, t: NOW - MIN, save: JSON.stringify({ ...SAVE, ...save }) } } }));
        const p = await t.phone({ state: { pid: 'test-new', name: '', level: 1 }, db, init, initArg: true });
        const got = () => p.evaluate(ALL => [S.pid, S.coins, S.undoStock, S.peekStock, Object.values(S.owned).flat().filter(id => ALL.includes(id)).sort()], ALL);
        await p.evaluate(() => { Move.typed('ABCDEFGH', document.createElement('p'), document.createElement('button'), null, { here: () => true, close() { } }); });
        await p.waitForFunction(pid => window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.pid === pid, PID, { timeout: 8000 });
        t.eq(await got(), [PID, 480, 2, 1, want], `${what}: the clothes that were had, coins and helpers as they were`);
        await p.reload(); await p.waitForFunction(() => window.__mj && S.pid);
        t.eq(await got(), [PID, 480, 2, 1, want], `${what}: the same after a reload`);
      }));
    },
  },
  {
    name: 'save copy: what was paid after the copy is not paid again, and the week points won after it stay',
    async run(t, { FakeDB }) {
      const T = NOW - 60 * MIN, ev = (min, e, i) => ['-zz' + i, { t: T + min * MIN, ...e }], WK = '2026-10-05';
      const plays = Object.fromEntries([{ k: 'open', v: '2.02.20', co: 480 }, { k: 'gift', stars: 1, coins: 5, co: 485 }, { k: 'coin', d: 5, src: 'task', co: 490 }, { k: 'coin', d: 5, src: 'task', co: 495 }, { k: 'coin', d: 5, src: 'task', co: 500 },
        { k: 'chest', co: 520 }, { k: 'undo_free', stock: 3, co: 520 }, { k: 'giveback', id: 'g1', undo: 3, peek: 1, co: 530 }].map((e, i) => ev(i + 1, e, i)));
      const db = locked(new FakeDB({ owners: { [PID]: { uid: OTHER, t: 1 } }, plays: { [PID]: plays },
        scores: { [PID]: { name: 'Riet', avatar: '🌷', level: 31, points: 5000, wk: WK, wkV: 2, wkPts: 160, dPts: TODAY + ':40', t: NOW - 50 * MIN } },
        handover: { ABCDEFGH: { pid: PID, t: NOW - MIN, save: JSON.stringify({ ...SAVE, wk: { id: WK, v: 2, pts: 30, day: TODAY, dayWins: 1, dayPts: 10, cups: [] }, copy: { t: T } }) } } }));
      const p = await t.phone({ state: { pid: 'test-new', name: '', level: 1 }, db, init, initArg: true });
      await p.evaluate(() => { Move.typed('ABCDEFGH', document.createElement('p'), document.createElement('button'), null, { here: () => true, close() { } }); });
      await p.waitForFunction(pid => window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.pid === pid, PID, { timeout: 8000 });
      t.eq(await p.evaluate(() => [S.coins, Ret.giftWaits(), ensureTasks().list.every(x => x.done), S.tasks.chest, S.wk.freeUndo, S.giveDone]), [530, false, true, true, true, ['g1']], 'the coins, and all they came from is used up');
      const { tiers } = await p.evaluate(() => SHOP_RULES.cups);
      t.eq(await p.evaluate(() => [S.wk.id, S.wk.pts, S.wk.dayPts, S.wk.cups]), [WK, 160, 40, tiers.filter(c => c.pt <= 160).map(c => c.id)], 'the week as it was, its cups paid');
      t.eq(await p.evaluate(() => myPoints()), 5000, 'and the all-time points');
      t.ok(db.get('scores/' + PID).wkPts === 160 && db.get('scores/' + PID).points === 5000, 'the ranking is not lowered', db.get('scores/' + PID));
    },
  },
  {
    name: 'save copy: nothing about other people and no codes in it; a heart that was not shown yet comes again',
    async run(t, { FakeDB }) {
      const db = locked(new FakeDB({ scores: {} })), X = 'Zwaantje';
      const p = await t.phone({ state: SAVE, db, init, initArg: true });
      await p.evaluate(X => Object.assign(S, { pendingHearts: [{ from: 'pa', name: X, t: 5, msg: X }, { from: 'pb', name: X, t: 6, pc: 'x', msg: X }], heartsSeen: { pa: 5, pc: 4 }, postcardsSeen: { k1: 6, k2: 3 },
        passedNews: { by: [{ name: X }] }, rkSnap: { a: X }, rkHist: { pa: {} }, rkNews: [{ n: X }], chalGot: { ABC: { n: X } }, chalSent: { ABD: { seen: { pa: 9 } } }, chalWait: { ABE: { pid: 'pa', n: X, lv: 3, s: 9, t: Date.now() } }, invitedBy: { c: X }, circleCodes: { c: X }, inviteCode: X, famBelow: ['pa'], cfg: { restore: X } }), X);
      t.eq(await check(p), true, 'sent');
      const text = db.get('saves/' + KEY), save = JSON.parse(text);
      t.ok(!text.includes(X), 'no name, message or code of another');
      t.eq([save.heartsSeen, save.postcardsSeen], [{ pa: 5 - 120001, pc: 4 }, { k2: 3 }], 'not shown yet = not seen: only what came before it is');
    },
  },
  {
    name: 'save copy: a code on the phone that has the same game already keeps what is there, and the database takes its scores again',
    async run(t, { FakeDB, sleep }) {
      const db = locked(new FakeDB({ owners: { [PID]: { uid: OTHER, t: NOW - 9e6 } }, scores: {},
        handover: { ABCDEFGH: { pid: PID, t: NOW - MIN, save: JSON.stringify({ ...SAVE, coins: 5, copy: { t: NOW - 60 * MIN, no: 1 } }) } } }));
      const p = await t.phone({ state: SAVE, db, init, initArg: true });
      await p.evaluate(() => pushScore());
      await p.waitForFunction(() => __mj.S.refused > 0, null, { timeout: 8000 });
      await p.evaluate(() => { const b = document.createElement('button'), m = document.createElement('p'); return Move.typed('ABCDEFGH', m, b, null, { here: () => true, close() { } }); });
      await p.waitForFunction(() => !__mj.S.refused, null, { timeout: 8000 }); await sleep(300);
      t.eq(await p.evaluate(() => [__mj.S.coins, __mj.S.level]), [480, 31], 'its own coins, not those of the older copy');
      t.ok(db.get('scores/' + PID), 'the score arrives');
      await later(p, 12); await check(p);
      t.ok(db.get('saveInfo/' + KEY).t && !db.get('saveInfo/' + KEY).since, 'and its line no longer says refused', db.get('saveInfo/' + KEY));
    },
  },
  {
    name: 'save copy: a copy with more in it only adds to the same player\'s phone; coins and helpers there stay',
    async run(t, { FakeDB }) {
      const db = locked(new FakeDB({ scores: {} })), p = await t.phone({ state: { ...SAVE, coins: 900, undoStock: 3 }, db, init, initArg: true });
      const more = { ...SAVE, level: 33, stars: { ...stars(32), 5: 1 }, coins: 5, undoStock: 0, sun: { level: 3, stars: { 1: 3, 2: 2 }, pts: {}, careAt: {} } };
      t.eq(await p.evaluate(m => { const n = raiseByCopy(m); return [n.level, Object.keys(n.stars).length, n.stars[5], n.sun.level, n.coins, n.undoStock]; }, more), [33, 32, 3, 3, 900, 3], 'the best of both, own coins and helpers');
      t.eq(await p.evaluate(m => { S.redoDone = 'r1'; return raiseByCopy(m).level; }, more), 31, 'after a redo the older levels do not come back');
      const nb = (...lv) => ({ step: 11, run: 1, at: Object.fromEntries(lv.map(n => [n, { b: 90, s: 11 }])) });
      t.eq(await p.evaluate(([few, many]) => { S.nb = few; const up = raiseByCopy({ ...S, nb: many }).nb; S.nb = many; const stay = raiseByCopy({ ...S, nb: few }).nb; delete S.nb;
        return [Object.keys(up.at), Object.keys(stay.at)]; }, [nb(251), nb(251, 252)]), [['251', '252'], ['251', '252']], 'new main game boards: who knows the most of them wins');
      // the whole way, with a code
      await p.evaluate(() => { delete S.redoDone; save(); });
      db.data.handover = { ABCDEFGH: { pid: PID, t: NOW - MIN, save: JSON.stringify({ ...more, copy: { t: NOW - 60 * MIN } }) } };
      await p.evaluate(() => { Move.typed('ABCDEFGH', document.createElement('p'), document.createElement('button'), null, { here: () => true, close() { } }); });
      await p.waitForFunction(() => window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.level === 33, null, { timeout: 8000 });
      t.eq(await p.evaluate(() => [__mj.S.coins, __mj.S.undoStock, Object.keys(__mj.S.stars).length]), [900, 3, 32], 'typed in: the levels are added, coins and helpers stay');
    },
  },
  {
    name: 'save copy: the boards that are half-way go along, and come back on a phone that takes the game over; one that is over does not',
    async run(t, { FakeDB, sleep, closeModal }) {
      const db = locked(new FakeDB({ scores: {} })), state = { ...SAVE, level: 16, stars: stars(15), sun: { level: 12, stars: {}, pts: {}, careAt: {} } };
      const open = async (p, key) => {
        await p.evaluate(k => { if (curScreen !== 'home') show('home'); if (k[0] === 'D') __mj.startDaily(k.slice(1)); else if (k[0] === 'Z') __mj.startSun(+k.slice(1)); else __mj.startLevel(+k.slice(1)); }, key);
        await p.waitForFunction(k => !document.querySelector('#buildMsg') && G && G.key === k, key, { timeout: 30000 }); await sleep(700); await closeModal(p);
      };
      const board = p => p.evaluate(() => ({ alive: [...G.alive], down: [...G.down], faces: G.tiles.map(t => t.face), tray: [...G.tray], mv: G.mv, gold: [...G.gold].sort(), at: G.attempt }));
      const p = await t.phone({ state, db, init, initArg: true }), D = await p.evaluate(() => 'D' + todayKey()), was = {};
      t.eq([await check(p), JSON.parse(db.get('saves/' + KEY)).copy.cur], [true, undefined], 'no board begun: none in the copy');
      for (const key of ['L16', D, 'Z12']) {
        await open(p, key);
        for (let k = 0; k < 2; k++) { await p.evaluate(() => __mj.onTap(G.tiles.findIndex((_, i) => G.alive[i] && !G.down[i] && canTake(i)))); await p.waitForFunction(() => G.flights === 0); }
        was[key] = await board(p);
      }
      await p.evaluate(() => show('home'));
      await later(p, 20); t.eq(await check(p), true, 'three boards begun: a new copy');
      const text = db.get('saves/' + KEY), cur = JSON.parse(text).copy.cur;
      t.eq(cur.map(c => c.key).sort(), [D, 'L16', 'Z12'].sort(), 'steep, sunny and the daily puzzle are in it');
      t.ok(cur.every(c => !c.rp) && text.length < 40000, 'without their recordings', text.length);
      // only a clock that moved on is no news; one tile more is
      await later(p, 40); await p.evaluate(() => { const c = JSON.parse(localStorage.getItem('omamj.cur')); c.elapsed += 9; localStorage.setItem('omamj.cur', JSON.stringify(c)); });
      const sent = copies(db).length; await check(p);
      t.eq(copies(db).length, sent, 'nothing moved on the boards: nothing goes out');
      await p.evaluate(() => { const c = JSON.parse(localStorage.getItem('omamj.cur')); c.mv++; localStorage.setItem('omamj.cur', JSON.stringify(c)); });
      t.eq(await check(p), true, 'a move on a board is news, also when the save itself is the same');

      // a new phone, with the code of the maker. The log says that the sunny board was won after the copy
      const T = JSON.parse(text).copy.t, win = { t: T + MIN, k: 'end', r: 'win', lv: 12, z: 1, st: 3, sc: 100 }, lost = { t: T + 2 * MIN, k: 'end', r: 'stuck', lv: 16, z: 0 };
      for (const [no, log, left] of [[0, [win], ['L16', D]], [0, [win, lost], [D]], [1, [win, lost], ['L16', D]]]) {
        const h = JSON.parse(text); if (no) h.copy.no = 1;
        const plays = Object.fromEntries(log.map((e, i) => ['-zzzzzzz' + i, e]));
        const db2 = locked(new FakeDB({ owners: { [PID]: { uid: OTHER, t: 1 } }, scores: {}, plays: { [PID]: plays }, handover: { ABCDEFGH: { pid: PID, t: NOW + 40 * MIN, save: JSON.stringify(h) } } }));
        const q = await t.phone({ state: { pid: 'test-new', name: '', level: 1 }, db: db2, init, initArg: true });
        await later(q, 41);
        await q.evaluate(() => { Move.typed('ABCDEFGH', document.createElement('p'), document.createElement('button'), null, { here: () => true, close() { } }); });
        await q.waitForFunction(pid => window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.pid === pid, PID, { timeout: 8000 });
        t.eq(await q.evaluate(D => ['L16', 'Z12', D].filter(k => savedBoard(k)), D), left, `${no ? 'a refused phone' : 'the phone'}, ${log.length} board(s) over in the log: the others are back`);
        t.ok(!(await q.evaluate(() => 'copy' in JSON.parse(localStorage.getItem('omamj.v1')))), 'the boards are not in the save itself');
        if (log.length > 1) continue;
        await q.waitForFunction(() => curScreen === 'home'); await closeModal(q);
        for (const key of left) { await open(q, key); t.eq(await board(q), was[key], key + ' opens as it was left'); }
        t.eq(q.errors, [], 'no page errors');
      }
      // the same player's own phone: its own board stays, that of the copy does not come over it
      await open(p, 'L16'); await p.evaluate(() => { __mj.onTap(G.tiles.findIndex((_, i) => G.alive[i] && !G.down[i] && canTake(i))); }); await p.waitForFunction(() => G.flights === 0);
      const mine = await board(p); await p.evaluate(() => show('home'));
      db.data.handover = { ABCDEFGH: { pid: PID, t: NOW + 40 * MIN, save: JSON.stringify({ ...JSON.parse(text), level: 18, stars: stars(17) }) } };
      await p.evaluate(() => { Move.typed('ABCDEFGH', document.createElement('p'), document.createElement('button'), null, { here: () => true, close() { } }); });
      await p.waitForFunction(() => window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.level === 18, null, { timeout: 8000 });
      await closeModal(p); await open(p, 'L16'); t.eq(await board(p), mine, 'her own phone keeps her own board');
    },
  },
  {
    name: 'save copy: a new main game board that is half-way comes back as the same board, with the ones that were had',
    async run(t, { FakeDB, sleep, closeModal }) {
      const CFG = { 'test-cfg-copy': { a: { k: 'cfg', t: 5, newBoards: '10/204' } } }, db = locked(new FakeDB({ scores: {}, plays: { ...CFG } }));
      const p = await t.phone({ state: { ...SAVE, sunV: 1, sunSeen: true, sun: { level: 204, stars: {}, pts: {}, careAt: {} } }, db, init, initArg: true });
      const open = async q => {
        await q.evaluate(() => { closeModal(); if (curScreen !== 'home') show('home'); __mj.startSun(204); });
        await q.waitForFunction(() => !document.querySelector('#buildMsg') && G && G.key === 'Z204' && !G.done, null, { timeout: 30000 }); await sleep(500); await closeModal(q);
      };
      const board = q => q.evaluate(() => [G.o.fresh?.id, G.tiles.map(t => t.face).join(), [...G.tray], G.alive.join('')]);
      await p.evaluate(() => loadPlayerCfg()); await open(p);
      await p.evaluate(() => { __mj.onTap(G.tiles.findIndex((_, i) => G.alive[i] && !G.down[i] && canTake(i))); }); await p.waitForFunction(() => G.flights === 0 && G.tray.length === 1);
      const was = await board(p), had = await p.evaluate(() => { show('home'); return JSON.parse(JSON.stringify(S.nb)); });
      t.ok(was[0] && had.at[204], 'a new board was begun', was[0]);
      t.eq(await check(p), true, 'sent');
      const db2 = locked(new FakeDB({ owners: { [PID]: { uid: OTHER, t: 1 } }, scores: {}, plays: { ...CFG }, handover: { ABCDEFGH: { pid: PID, t: NOW, save: db.get('saves/' + KEY) } } }));
      const q = await t.phone({ state: { pid: 'test-new', name: '', level: 1 }, db: db2, init, initArg: true });
      await q.evaluate(() => { Move.typed('ABCDEFGH', document.createElement('p'), document.createElement('button'), null, { here: () => true, close() { } }); });
      await q.waitForFunction(pid => window.__mjReady === true && !window.__mjMoving && window.__mj && __mj.S.pid === pid, PID, { timeout: 8000 });
      t.eq(await q.evaluate(() => JSON.parse(JSON.stringify(S.nb))), had, 'which boards were had, and the step');
      await closeModal(q); await open(q); t.eq(await board(q), was, 'the same board, as it was left');
      t.eq([...p.errors, ...q.errors], [], 'no page errors');
    },
  },
  {
    name: 'save copy: another phone on the same account sent a richer one meanwhile: it stays',
    async run(t, { FakeDB }) {
      const db = locked(new FakeDB({ scores: {} }));
      const p = await t.phone({ state: SAVE, db, init, initArg: true });
      await check(p);
      db.data.saveInfo[KEY] = { pid: PID, lv: 40, st: 120, dev: 'ios', t: NOW + 5 * MIN };
      await later(p, 30); await p.evaluate(() => { S.coins += 1; save(); });
      t.eq([await check(p), db.get('saveInfo/' + KEY).lv], [false, 40], 'not overwritten');
    },
  },
  {
    name: 'save copy: a phone without the main game never replaces a copy that has it, also after "again from level n"',
    async run(t, { FakeDB }) {
      const mainGame = { level: 3, stars: { 1: 3, 2: 2 }, pts: { 1: 9 }, strength: 2 }, db = locked(new FakeDB({ scores: {} }));
      const p = await t.phone({ state: SAVE, db, init, initArg: true });
      const line = () => { const { mlv, mst, lv, st } = db.get('saveInfo/' + KEY); return [lv, st, mlv, mst]; };
      await check(p); t.eq(line(), [31, 90, undefined, undefined], 'no main game: the line is what it always was');
      await p.evaluate(m => { S.mainGame = m; save(); }, mainGame); await later(p, 20);
      t.eq([await check(p), line(), JSON.parse(db.get('saves/' + KEY)).mainGame], [true, [31, 90, 3, 5], mainGame], 'it goes along whole');
      let at = 40;
      for (const [what, change] of [['none', undefined], ['a lower level', { ...mainGame, level: 2 }], ['fewer stars', { ...mainGame, stars: { 1: 3 } }]]) {
        await p.evaluate(m => { if (m) S.mainGame = m; else delete S.mainGame; S.coins += 1; save(); }, change); await later(p, at += 20);
        t.eq([await check(p), line()], [false, [31, 90, 3, 5]], what + ': the copy stays');
      }
      await p.evaluate(() => { S.redoDone = 'redo-1'; S.level = 9; delete S.mainGame; save(); }); await later(p, at += 20);
      t.eq(await check(p), false, '"again from level n" is about steep, so the main game still stays');
      await p.evaluate(m => { S.mainGame = { ...m, level: 4 }; save(); }, mainGame); await later(p, at += 20);
      t.eq([await check(p), line()], [true, [9, 90, 4, 5]], 'further in the main game: a new copy');
    },
  },
  {
    name: 'save copy: a failed sign-in is not "another account has your game" (24 Dec 2026)',
    async run(t, { FakeDB, sleep }) {
      const db = locked(new FakeDB({ scores: {} }));
      const p = await t.phone({ state: SAVE, db, init, initArg: false });
      await p.evaluate(() => pushScore()); await sleep(200);
      db.auth.fail = true;   // the token has run out and Google gives no new one
      await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('omamj.auth')); a.exp = 1; a.tok = 'old'; localStorage.setItem('omamj.auth', JSON.stringify(a)); });
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
      await p.evaluate(() => pushScore()); await sleep(300);
      t.ok(db.log.length && !(await p.evaluate(() => __mj.S.refused)), 'refused, but not marked as taken over', await p.evaluate(() => __mj.S.refused));
      t.eq(await p.evaluate(() => Rank.missed), false, 'the score was really refused');
    },
  },
  {
    name: 'save copy: a full waiting log never drops a win',
    async run(t) {
      const p = await t.phone({ state: SAVE });
      const n = await p.evaluate(() => { flushLog = async () => {}; writeQ(Array.from({ length: LOG.max }, (_, i) => ({ k: 'end', r: 'win', lv: i + 1, t: i + 1 }))); logEvt('end', { r: 'win', lv: 501 }); logEvt('hide'); return [readQ().filter(e => e.k === 'end').length, readQ()[0].lv]; });
      t.eq(n, [501, 1], 'all 501 wins still wait');
    },
  },
  {
    // the first moments of a new player wait here until there is a name; how long the way to a name took is read from them
    name: 'save copy: a full waiting log keeps the first start, the first board and the first name question',
    async run(t) {
      const p = await t.phone({ state: SAVE });
      const n = await p.evaluate(() => {
        flushLog = async () => {}; writeQ([]);
        for (const k of ['open', 'start', 'name_ask', 'open', 'start', 'name_ask']) logEvt(k, { lv: 1 });
        const first = readQ().slice(0, 3).map(e => e.k);
        for (let i = 0; i < LOG.max; i++) logEvt('hide');
        const q = readQ(); return [first, q.length, q.slice(0, 4).map(e => e.k)];
      });
      t.eq(n, [['open', 'start', 'name_ask'], 500, ['open', 'start', 'name_ask', 'hide']], 'the first of each stays, the later ones make room');
    },
  },
];
