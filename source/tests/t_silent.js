/* A request that never gets an answer (a phone that changes network) is given up and blocks nothing: the families, the
   invite and the scores still arrive without a restart (22 Dec 2026: one silent read left the families empty and one
   silent write kept all later scores on the phone; js/rules.js DB_LIMIT, dbSend, dbRead). */
'use strict';
const http = require('http');
const NOW = new Date('2026-10-07T15:00:00').getTime();
const card = (name, level) => ({ name, avatar: '🙂', points: 10, level, j: level, t: NOW - 1e6, online: 0, wk: '2026-10-05', wkPts: 0, wkV: 2, stars: 3 });
const data = () => ({
  founders: { count: 120 }, myCircles: { 'test-a': { c1: 1 } }, invites: { ABCD2345: { cid: 'c2', by: 'px', bn: 'Mia', t: 1 } },
  circles: {
    c1: { name: 'Fam', owner: 'test-a', kind: 'extra', cap: 8, n: 2, t: NOW - 3 * 864e5, members: { px: card('Mia', 9), 'test-a': card('Tester', 5) } },
    c2: { name: 'Bloemen', owner: 'px', kind: 'extra', cap: 8, n: 1, t: 1, members: { px: card('Mia', 9) } },
  },
  scores: {},
});
/* hang(request) true: that request never gets an answer. The game's limit is made short for the test (the real one: 15 seconds) */
async function phone(t, db, hang, state = {}) {
  const p = await t.phone({ db, init: () => { window.__familyLaunch = true; }, state: { pid: 'test-a', seatNews: 0, ...state }, routes: [[/firebasedatabase\.app\//, r => hang(r.request()) ? undefined : db.handle(r)]] });
  await p.evaluate(() => window.__mjBoot);
  await p.evaluate(() => { if (typeof DB_LIMIT === 'object') DB_LIMIT.silentMs = 700; });
  return p;
}
const isRead = (q, path) => q.method() === 'GET' && q.url().includes(path);
const isWrite = (q, path) => /PUT|PATCH/.test(q.method()) && q.url().includes(path);
const beat = p => p.evaluate(() => Promise.race([updatePresence(), new Promise(r => setTimeout(r, 3000))]));   // (what main.js does every half minute)
const until = (p, fn) => p.waitForFunction(fn, null, { timeout: 6000 }).then(() => true, () => false);

module.exports = [
  {
    name: 'silent: a family list that gets no answer is read again when the internet is back, and the families stay as they were',
    async run(t, { FakeDB }) {
      const db = new FakeDB(data()); let arm = 0;
      const p = await phone(t, db, q => arm && isRead(q, 'myCircles/test-a') && arm--);
      t.eq(await p.evaluate(() => Object.keys(circleData.list)).catch(e => e.message), ['c1'], 'the family is there');
      db.set('myCircles/test-a/c2', 1); db.set('circles/c2/members/test-a', card('Tester', 5));
      arm = 1;
      const ok = await p.evaluate(() => Promise.race([fetchCircleRanking(), new Promise(r => setTimeout(() => r('still waiting'), 4000))]));
      t.eq([ok, await p.evaluate(() => Object.keys(circleData.list))], [false, ['c1']], 'given up; the families stay as they were');
      await p.evaluate(() => dispatchEvent(new Event('online')));
      t.ok(await until(p, () => Object.keys(circleData.list).length === 2), 'both families arrive without a restart');
      const reads = db.log.filter(e => e.p.includes('myCircles')).length;
      await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(500);
      t.eq(db.log.filter(e => e.p.includes('myCircles')).length, reads, 'nothing missed: no extra reads');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'silent: one family that gets no answer does not hold up the others and is read again',
    async run(t, { FakeDB }) {
      const db = new FakeDB(data()); let arm = 0;
      const p = await phone(t, db, q => arm && isRead(q, 'circles/c2.json') && arm--);
      db.set('myCircles/test-a/c2', 1); db.set('circles/c2/members/test-a', card('Tester', 5));
      db.set('circles/c1/name', 'Nieuw');
      arm = 1;
      const ok = await p.evaluate(() => Promise.race([syncCircles(), new Promise(r => setTimeout(() => r('still waiting'), 4000))]));
      t.eq([ok, await p.evaluate(() => Object.values(circleData.list).map(c => c.name))], [true, ['Nieuw']], 'the family that answered is up to date');
      await p.evaluate(() => dispatchEvent(new Event('online')));
      t.ok(await until(p, () => !!circleData.list.c2), 'the silent one comes with the next try');
      t.ok(db.get('myCircles/test-a/c2') === 1, 'and was never dropped from my list');
    },
  },
  {
    name: 'silent: an invite is offered although the family list got no answer',
    async run(t, { FakeDB }) {
      const db = new FakeDB(data()); let arm = 0;
      const p = await phone(t, db, q => arm && isRead(q, 'myCircles/test-a') && arm--);
      arm = 1;
      await p.evaluate(() => { S.inviteCode = 'ABCD2345'; save(); fetchOnline().then(maybeOfferInvite); });   // (as at the start, main.js)
      t.ok(await until(p, () => !!document.querySelector('#ivJoin')), 'the invite is on screen');
    },
  },
  {
    name: 'silent: a score without an answer does not hold up the next ones, and the last one is sent again',
    async run(t, { FakeDB }) {
      const db = new FakeDB(data()); let arm = 0;
      const p = await phone(t, db, q => arm && isWrite(q, 'scores/test-a.json') && arm--);
      await beat(p);
      const levels = () => [db.get('scores/test-a/level'), db.get('circles/c1/members/test-a/level')];
      const win = n => p.evaluate(n => { S.stars[n - 1] = 3; S.level = n; pushScore(); }, n);
      const arrives = async n => { for (let i = 0; i < 40 && levels().some(l => l !== n); i++) await p.waitForTimeout(100); return levels(); };
      arm = 1; await win(6); await win(7);
      t.eq(await arrives(7), [7, 7], 'two wins, the first silent: the ranking and the family have the last one');
      arm = 1; await win(8); await p.waitForTimeout(1200);
      t.eq(levels(), [7, 7], 'the last win got no answer');
      await p.evaluate(() => { updatePresence(); });   // (the beat of every half minute, main.js)
      t.eq(await arrives(8), [8, 8], 'the next beat brings it');
      const puts = () => db.log.filter(e => e.m === 'PUT' && e.p.endsWith('scores/test-a')).length, n = puts();
      await beat(p);
      t.eq(puts(), n, 'after that a beat is only a beat');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'silent: a family card without an answer is sent again, one try at a time',
    async run(t, { FakeDB }) {
      const db = new FakeDB(data()); let dead = false, tries = 0;
      const p = await phone(t, db, q => dead && q.method() === 'PATCH' && new URL(q.url()).pathname === '/.json' && ++tries);
      dead = true;
      await p.evaluate(() => { S.level = 9; return Promise.race([pushScore(), new Promise(r => setTimeout(r, 5000))]); });
      t.eq([tries, db.get('scores/test-a/level'), db.get('circles/c1/members/test-a/level')], [1, 9, 5], 'no answer is not a refusal: no smaller cards after it');
      dead = false;
      await beat(p);
      t.eq(db.get('circles/c1/members/test-a/level'), 9, 'the next beat brings the card');
    },
  },
  {
    name: 'silent: a slow answer that keeps coming is read to the end, one that stops halfway is given up',
    async run(t, { FakeDB }) {
      const srv = http.createServer((q, r) => {
        r.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' });
        const parts = ['{"a":"', 'é', 'n","b"', ':[1,', '2,3', ']}']; let i = 0;
        const next = () => { if (q.url === '/stops' && i === 3) return; r.write(parts[i++]); if (i < parts.length) setTimeout(next, 300); else r.end(); };
        next();
      });
      await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
      try {
        const p = await phone(t, new FakeDB(data()), () => false);
        t.ok(await p.evaluate(() => DB_LIMIT.silentMs) === 700, 'the limit is 0.7 s here');
        const read = path => p.evaluate(u => Promise.race([dbRead(u).then(r => r.value, e => e.name), new Promise(r => setTimeout(() => r('still waiting'), 5000))]), `http://127.0.0.1:${srv.address().port}/${path}`);
        t.eq(await read('slow'), { a: 'én', b: [1, 2, 3] }, '1.5 seconds of small pieces: all of it arrives');
        t.eq(await read('stops'), 'AbortError', 'nothing more after half of it: given up');
      } finally { srv.closeAllConnections(); srv.close(); }
    },
  },
  /* 22 Dec 2026: one 503 on a score sent shorter and shorter lines (then without "show me in 🌐 Iedereen", a field that is gone
     now that everyone is in that list), and nothing tried again */
  {
    name: 'silent: a score refused by a busy server (503) keeps my whole line and is sent again; a shorter line only when the rules refuse',
    async run(t, { FakeDB }) {
      const db = new FakeDB(data()); let answer = () => 0;
      const p = await t.phone({ db, init: () => { window.__familyLaunch = true; }, state: { pid: 'test-a', seatNews: 0, level: 30, sun: { level: 12 }, oma70: true, gp: 'oma' },
        routes: [[/firebasedatabase\.app\//, r => { const status = answer(r.request()); return status ? r.fulfill({ status, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"no"}' }) : db.handle(r); }]] });
      await p.evaluate(() => window.__mjBoot);
      const puts = [], isPut = q => isWrite(q, 'scores/test-a.json') && q.method() === 'PUT' && puts.push(JSON.parse(q.postData()));
      const line = () => { const s = db.get('scores/test-a'); return [s.level, s.gp, s.stLv, s.zLv]; };
      const push = n => p.evaluate(n => { S.level = n; return pushScore(); }, n);
      await push(30); t.eq(line(), [30, 'oma', 30, 12], 'the whole line');
      answer = q => isPut(q) ? 503 : 0;
      await push(31);
      t.eq([puts.length, line()], [1, [30, 'oma', 30, 12]], 'server trouble is not a refusal: no shorter line');
      answer = () => 0; await beat(p);
      t.eq(line(), [31, 'oma', 31, 12], 'the next beat brings the whole line');
      // 401 may only be the sign-in that ran out: the same line once more, then it goes
      puts.length = 0; answer = q => isPut(q) && puts.length === 1 ? 401 : 0;
      await push(32); t.eq(line(), [32, 'oma', 32, 12], 'one 401 costs nothing');
      // the rules really refuse a field: without it, and not again and again
      puts.length = 0; answer = q => isPut(q) && 'stLv' in puts.at(-1) ? 401 : 0;
      await push(33); t.eq(line().slice(0, 3), [33, 'oma', undefined], 'refused by the rules: the shorter line');
      const n = puts.length; await beat(p); t.eq(puts.length, n, 'and that is the end of it');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'silent: a family card refused by a busy server (503) is sent again at the next beat',
    async run(t, { FakeDB }) {
      const db = new FakeDB(data()); let busy = false, tries = 0;
      const p = await t.phone({ db, init: () => { window.__familyLaunch = true; }, state: { pid: 'test-a', seatNews: 0 },
        routes: [[/firebasedatabase\.app\//, r => busy && r.request().method() === 'PATCH' && new URL(r.request().url()).pathname === '/.json' ? (tries++, r.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' })) : db.handle(r)]] });
      await p.evaluate(() => window.__mjBoot);
      busy = true; await p.evaluate(() => { S.level = 9; return pushScore(); });
      t.eq([tries, db.get('circles/c1/members/test-a/level')], [1, 5], 'one try, the card is still the old one');
      busy = false; await beat(p);
      t.eq(db.get('circles/c1/members/test-a/level'), 9, 'the next beat brings it');
    },
  },
  {
    name: 'silent: a score that could not be sent before the game was closed goes at the next start',
    async run(t, { FakeDB }) {
      const db = new FakeDB(data()); let dead = false;
      const p = await t.phone({ db, init: () => { window.__familyLaunch = true; }, state: { pid: 'test-a', seatNews: 0 }, routes: [[/firebasedatabase\.app\//, r => dead ? r.abort() : db.handle(r)]] });
      await p.evaluate(() => window.__mjBoot);
      dead = true; await p.evaluate(() => { S.level = 9; save(); return pushScore(); });
      await p.reload(); dead = false; await p.reload();
      await p.waitForFunction(() => window.__mjReady === true);
      for (let i = 0; i < 40 && db.get('scores/test-a/level') !== 9; i++) await p.waitForTimeout(100);
      t.eq([db.get('scores/test-a/level'), db.get('circles/c1/members/test-a/level')], [9, 9], 'the ranking and the family have the last level');
    },
  },
];
