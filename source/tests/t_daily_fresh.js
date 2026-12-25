/* The family's times on the daily puzzle are the times of now, and the words fit the player who reads them.
   The first trial of the Checker (24 Dec 2026) named these in the code; each was real:
   - the win pop-up and the daily screen kept the family times the phone had last read, also when newer ones had come in;
   - "Play it first" stood there for a player who had won today's puzzle, but without a time (won on a version before the times);
   - "Fastest in the family" stood there for a player with nobody else in a family. */
'use strict';
const TODAY = '2026-10-07', NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';   // lib.js: the tests' fixed day
const card = (name, av, s) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...(s ? { daily: TODAY, dT: `${TODAY}:${s}` } : {}) });
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const seed = others => ({ scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  ...(others ? { circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 3, t: NOW - 20 * 864e5, members: { [me]: card('Ik', '😎'), ...others } } }, myCircles: { [me]: { cfam: NOW - 5e8 } } } : {}) });
const open = async (t, sleep, others, extra = {}) => { const { FakeDB } = require('./lib');
  const p = await t.phone({ db: new FakeDB(seed(others)), routes, init: () => { window.__familyLaunch = true; },
    state: { level: 40, pid: me, name: 'Ik', avatar: '😎', ...(others ? { circleCur: 'cfam', rankScope: 'fam' } : {}), seen: { all: 1 }, ...extra } });
  await p.evaluate(() => fetchCircleRanking()); await sleep(300); await p.evaluate(() => { closeModal(); show('home'); });
  return p; };
// the box as it reads: its heading, its rows and the line under them
const read = (p, at) => p.evaluate(at => { const b = document.querySelector(at + ' .daytime'), q = s => [...b.querySelectorAll(s)].map(e => e.textContent);
  return b && { shown: b.checkVisibility({ visibilityProperty: true }), head: q('.dt-head')[0] || '', names: q('.dt-nm'), times: q('.dt-t'), line: q('.dt-mine')[0] || '' }; }, at);
const has = (p, at, name) => p.waitForFunction(([at, name]) => [...document.querySelectorAll(at + ' .dt-nm')].some(e => e.textContent === name), [at, name], { timeout: 6000 }).then(() => true, () => false);
const size = p => p.evaluate(() => { const b = document.querySelector('#modalBox'); return b.offsetHeight + ' ' + (b.style.getPropertyValue('--fit') || '1'); });

module.exports = [
  {
    name: 'daily fresh: a family time that comes in while the win pop-up is open shows there, and the pop-up keeps its size',
    async run(t, { solve, closeModal, sleep }) {
      for (const [what, others, extra] of [['Riet had a time', { 'test-riet': card('Riet', '🎅', 5), 'test-kees': card('Kees', '👴') }, {}], ['I was the first', { 'test-riet': card('Riet', '🎅'), 'test-kees': card('Kees', '👴') }, { streak: 6, lastDaily: '2026-10-06', daily: Object.fromEntries([1, 2, 3, 4, 5, 6].map(i => [`2026-10-0${i}`, 3])) }]]) {
        const p = await open(t, sleep, others, extra);
        await p.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
        await p.evaluate(() => { __mj.G.elapsed = 90; }); await solve(p, 5000); await p.waitForSelector('#modalBox .dt-big', { timeout: 12000 }); await sleep(2500);
        const before = await read(p, '#modalBox'), h = await size(p), text = await p.evaluate(() => document.querySelector('#modalBox').innerText);
        if (extra.streak) {
          t.eq([before.names, before.line], [[], 'Jij bent vandaag de eerste van de familie'], `${what}: before the new time`);
          t.ok(/🔥/.test(text) && /1:[34]\d/.test(text), `${what}: the seventh day of the streak and my time stand in the pop-up together`, text);
        }
        p.db.set('circles/cfam/members/test-kees', card('Kees', '👴', 3));
        await p.evaluate(() => fetchOnline().then(winFamilyRefresh));
        t.ok(await has(p, '#modalBox', 'Kees'), `${what}: Kees' new time stands in the pop-up`, await read(p, '#modalBox'));
        const after = await read(p, '#modalBox');
        t.ok(!/eerste/.test(after.line), `${what}: nothing says that I am the first any more`, after);
        await sleep(400); t.eq(await size(p), h, `${what}: the pop-up kept its size`);
        await p.setViewportSize({ width: 392, height: 700 }); await p.evaluate(() => winFamilyRefresh()); await sleep(200);
        t.eq(await p.evaluate(() => [document.querySelectorAll('#wFamily .fam-row').length, !!document.querySelector('#modalBox .dt-big')]), [0, true], `${what}: a screen of another size draws the times again, never the week list`);
        t.eq(p.errors, [], `${what}: no errors`);
        await p.ctx.close();
      }
    },
  },
  {
    name: 'daily fresh: after an earlier day\'s puzzle a family time that comes in shows too, in the same size',
    async run(t, { solve, closeModal, sleep }) {
      const p = await open(t, sleep, { 'test-kees': card('Kees', '👴') });
      await p.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startDaily('2026-10-05'); }); await sleep(1500); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 90; }); await solve(p, 5000); await p.waitForSelector('#modalBox .dt-big', { timeout: 12000 }); await sleep(2500);
      t.eq((await read(p, '#modalBox')).line, 'Nog geen andere tijden van deze dag', 'nobody else yet'); const h = await size(p);
      p.db.set('circles/cfam/members/test-kees/dH', '1005:7'); await p.evaluate(() => fetchOnline().then(winFamilyRefresh));
      t.ok(await has(p, '#modalBox', 'Kees'), 'Kees\' time of that day stands there', await read(p, '#modalBox'));
      const ends = await p.evaluate(() => ['.dt-big', '.near .dt-gap'].map(q => document.querySelector('#modalBox ' + q).getBoundingClientRect().right));
      t.ok(Math.abs(ends[0] - ends[1]) <= 2, 'the line ends where my large time ends', ends);
      await sleep(400); t.eq(await size(p), h, 'the pop-up kept its size'); t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'daily fresh: the daily screen reads the family\'s times again when it opens',
    async run(t, { sleep }) {
      const p = await open(t, sleep, { 'test-riet': card('Riet', '🎅', 60), 'test-kees': card('Kees', '👴') });
      p.db.set('circles/cfam/members/test-kees', card('Kees', '👴', 45));
      await p.evaluate(() => { S.lbOnlineAt = Date.now() - 60000; show('daily'); });
      t.ok(await has(p, '#dayTimeBox', 'Kees'), 'Kees\' new time comes in on the screen', await read(p, '#dayTimeBox'));
      t.eq((await read(p, '#dayTimeBox')).names, ['Kees', 'Riet'], 'the fastest first');
      const n = p.db.log.length; await p.evaluate(() => { show('home'); show('daily'); }); await sleep(700);
      t.ok(!p.db.log.slice(n).some(e => e.m === 'GET' && /circles/.test(e.p)), 'opened again within 20 seconds: no new read');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'daily fresh: back in the game after a while, home\'s button shows who is fastest now',
    async run(t, { sleep }) {
      const p = await open(t, sleep, { 'test-riet': card('Riet', '🎅', 60), 'test-kees': card('Kees', '👴') });
      p.db.set('circles/cfam/members/test-kees', card('Kees', '👴', 45));
      await p.evaluate(() => { const away = v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); };
        const now = Date.now; away(true); Date.now = () => now() + 11 * 60000; away(false); });
      const ok = await p.waitForFunction(() => /Kees\s*0:45/.test(document.querySelector('#dailyLabel').textContent), null, { timeout: 6000 }).then(() => true, () => false);
      t.ok(ok, 'Kees 0:45, without going to another screen first', await p.evaluate(() => document.querySelector('#dailyLabel').textContent));
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'daily fresh: who has won today without a time is not asked to play it first',
    async run(t, { sleep }) {
      const p = await open(t, sleep, { 'test-riet': card('Riet', '🎅') });
      await p.evaluate(() => show('daily')); await sleep(200);
      t.eq((await read(p, '#dayTimeBox')).line, 'Speel hem als eerste: wie is het snelst?', 'not played yet: the question');
      await p.evaluate(d => { S.daily[d] = 3; renderDaily(); }, TODAY);
      t.eq((await read(p, '#dayTimeBox')).line, 'Nog geen tijden van deze dag', 'won without a time');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'daily fresh: with nobody else in a family the daily screen does not speak of the family',
    async run(t, { sleep }) {
      for (const [what, others] of [['no family', null], ['a family of one', {}]]) {
        const p = await open(t, sleep, others);
        await p.evaluate(() => show('daily')); await sleep(200);
        const n = await read(p, '#dayTimeBox'); t.eq([n.head, n.names, n.line], ['⏱️ Jouw tijd', [], 'Speel hem: hoe snel ben jij?'], `${what}, not played yet`);
        await p.evaluate(d => { S.daily[d] = 3; S.dayT = { d, f: 83, k: 1 }; renderDaily(); }, TODAY); await sleep(200);
        const b = await read(p, '#dayTimeBox');
        t.eq([b.head, b.times, b.line], ['⏱️ Jouw tijd', ['1:23'], '1 hulpje'], `${what}, played: my own time`);
        t.eq(p.errors, [], `${what}: no errors`);
        await p.ctx.close();
      }
    },
  },
];
