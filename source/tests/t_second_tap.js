/* A quick double tap is one choice: when the first tap opened or closed a pop-up, the second one on the same spot does nothing
   (js/core/screens.js TAP_TWICE). Found 23 Dec 2026: two taps on ⚠️ sent a report nobody chose, two on a heart opened and
   closed it. Real finger taps here: a tap from the code itself (b.click()) is never held back. */
'use strict';
const NOW = Date.parse('2026-10-07T15:00:00'), wk = '2026-10-05', T0 = NOW - 9e8;
const card = (name, level = 30) => ({ name, avatar: '😊', points: level * 100, level, j: 3, t: T0, wk, wkPts: 100, wkV: 2 });
const seed = () => ({
  scores: { 'test-ann': card('Ann'), 'test-bob': card('Bob') }, founders: { count: 3, of: { 'test-ann': 1 }, free: { 'test-ann': 'c1' } },
  circles: { c1: { name: 'Buren', owner: 'test-ann', kind: 'founder', cap: 8, n: 2, t: T0, members: { 'test-ann': card('Ann'), 'test-bob': card('Bob') } } }, myCircles: { 'test-ann': { c1: T0 } },
});
const start = async (t, FakeDB, sleep, db = new FakeDB(seed()), more = {}) => {
  const p = await t.phone({ ...more, db, init: () => { window.__familyLaunch = true; }, state: { pid: 'test-ann', name: 'Ann', level: 30, circleCur: 'c1', rankScope: 'fam' } });
  await p.evaluate(() => fetchCircleRanking()); await sleep(200);
  await p.evaluate(() => { closeModal(); show('ranking'); document.head.insertAdjacentHTML('beforeend', '<style>#modal, #modal * { animation: none !important; transition: none !important }</style>'); }); await sleep(500);   // (still pop-ups: a finger lands where it was measured)
  return p;
};
const tap = async (p, x, y, times = 1, gap = 60) => { for (let i = 0; i < times; i++) { if (i) await new Promise(r => setTimeout(r, gap)); await p.touchscreen.tap(x, y); } };
const mid = (p, sel) => p.evaluate(sel => { const b = document.querySelector(sel).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, sel);

module.exports = [
  {
    name: 'second tap: two quick taps on Melden never send a report, two on a heart leave the heart open',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB(seed()), p = await start(t, FakeDB, sleep, db);
      await p.evaluate(() => { openRankCard('test-bob'); }); await sleep(200);
      // every spot of the button: the reasons come up under some of them
      const box = await p.evaluate(() => { const b = document.querySelector('#rcReport').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
      for (const f of [.15, .5, .85]) {
        await p.evaluate(() => { closeModal(); openRankCard('test-bob'); }); await sleep(450);
        await tap(p, box[0] + box[2] * f, box[1] + box[3] / 2, 3); await sleep(250);
        t.ok(await p.evaluate(() => !modalFree() && !!document.querySelector('#modalBox [data-r]')), 'the reasons are on screen');
      }
      // wherever the reasons come up on a phone: here every spot of the new pop-up is a reason
      await p.evaluate(() => { closeModal(); openRankCard('test-bob'); const r = document.querySelector('#rcReport'), was = r.onclick;
        r.onclick = () => { was(); const b = document.querySelector('#modalBox [data-r="name"]'); setTimeout(() => { document.querySelector('#modal').onclick = () => b.click(); }); }; });
      await sleep(450); await tap(p, ...await mid(p, '#rcReport'), 2); await sleep(400);
      await p.evaluate(() => { document.querySelector('#modal').onclick = null; });
      t.eq(db.get('reports'), null, 'nothing was sent');
      await sleep(300); await p.evaluate(() => closeModal()); await sleep(450);
      await tap(p, ...await mid(p, '#rankList .heart-btn'), 2); await sleep(400);
      t.ok(await p.evaluate(() => !modalFree() && !!document.querySelector('#hmNone')), 'the heart is open');
      await tap(p, 5, 5); await sleep(100);
      t.ok(await p.evaluate(() => modalFree()), 'a tap beside it still closes it');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'second tap: a tap somewhere else, or a calm second tap, counts at once',
    async run(t, { FakeDB, sleep }) {
      const p = await start(t, FakeDB, sleep);
      await p.evaluate(() => { window.__n = 0; const one = () => { openModal('<div class="btn-row"><button class="btn2" id="aa">A</button><button class="btn2" id="bb">B</button></div>'); aa.onclick = () => { __n++; one(); }; bb.onclick = () => { __n += 10; one(); }; }; one(); });
      const a = await mid(p, '#aa'), b = await mid(p, '#bb');
      await tap(p, ...a, 2); t.eq(await p.evaluate(() => __n), 1, 'twice on A: once');
      await sleep(450); await tap(p, ...a); await tap(p, ...b); t.eq(await p.evaluate(() => __n), 12, 'A and at once B: both');
      await sleep(450); await tap(p, ...b, 2, 450); t.eq(await p.evaluate(() => __n), 32, 'half a second later on the same spot: that counts');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'second tap: on a slow phone the time between the fingers counts, not the time the phone needs for the first tap',
    async run(t, { FakeDB, sleep }) {
      const p = await start(t, FakeDB, sleep, undefined, { clock: false }), cdp = await p.context().newCDPSession(p);
      await p.evaluate(() => { window.__n = 0; const one = () => { openModal('<button class="btn2" id="aa">A</button>'); aa.onclick = () => {
        __n++; one(); const until = performance.now() + 700; while (performance.now() < until); }; }; one(); }); await sleep(450);
      const [x, y] = await mid(p, '#aa'), touch = type => cdp.send('Input.dispatchTouchEvent', { type, timestamp: Date.now() / 1000, touchPoints: type === 'touchStart' ? [{ x, y }] : [] });
      const first = [touch('touchStart'), touch('touchEnd')]; await sleep(150);   // (the phone is still busy with this one; the tests' own clock would also stamp the taps, so the real one here)
      await Promise.all([...first, touch('touchStart'), touch('touchEnd')]); await sleep(300);
      t.eq(await p.evaluate(() => __n), 1, 'twice within a fifth of a second: once');
      await sleep(400); await tap(p, x, y); await sleep(200); t.eq(await p.evaluate(() => __n), 2, 'a calm tap after it counts');
      t.eq(p.errors, [], 'no errors');
    },
  },
];
