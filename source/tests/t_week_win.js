/* The week comes from the win: points and cups once, the same number on the tile, the row, the upload and the home goal. */
'use strict';
const ME = { name: 'Daan', pid: 'test-weekwin', level: 5 };

module.exports = [
  {
    name: 'week: a fresh win adds the step-curve points once; reload, replay and a past Daily add none',
    async run(t, { startLevel, solve, sleep }) {
      const p = await t.phone({ state: ME });
      await startLevel(p, 5);
      t.ok(await solve(p, 1500), 'level 5 won');
      await p.waitForFunction(() => __mj.G.winSettled, null, { timeout: 10000 });   // (on a busy computer the win comes later than 1.5 s)
      t.eq(await p.evaluate(() => [S.wk.v, S.wk.pts, S.wk.dayWins]), [2, 25, 1], 'first win of the day: 25 points');
      await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(500);
      t.eq(await p.evaluate(() => S.wk.pts), 25, 'reload adds nothing');
      await startLevel(p, 5);
      t.ok(await solve(p, 1500), 'replay won');
      await p.waitForFunction(() => __mj.G.winSettled, null, { timeout: 10000 });
      t.eq(await p.evaluate(() => S.wk.pts), 25, 'replaying a won level adds nothing');
      const past = await p.evaluate(() => WeekEconomy.awardWin(S, { mode: 'daily', fresh: true, date: '2026-10-01' }).ptAdded);
      t.eq(past, 0, 'a past Daily adds nothing');
      const today = await p.evaluate(() => [WeekEconomy.awardWin(S, { mode: 'daily', fresh: true, date: S.wk.day }).ptAdded, WeekEconomy.awardWin(S, { mode: 'daily', fresh: true, date: S.wk.day }).ptAdded]);
      t.eq(today, [20, 0], "today's first Daily gives +20, the second nothing");
      const earlier = await p.evaluate(() => [WeekEconomy.awardWin(S, { mode: 'daily', fresh: true, date: '2026-10-05' }).ptAdded, WeekEconomy.awardWin(S, { mode: 'daily', fresh: true, date: '2026-10-05' }).ptAdded]);
      t.eq(earlier, [20, 0], 'an earlier Daily of this week, caught up from the calendar, gives +20 once');
      t.eq(await p.evaluate(() => WeekEconomy.awardWin(S, { mode: 'daily', fresh: true, date: '2026-10-08' }).ptAdded), 0, 'a future day gives nothing');
      t.eq(await p.evaluate(() => WeekEconomy.awardWin(S, { mode: 'daily', fresh: true, date: '2026-10-04' }).ptAdded), 0, "last week's Sunday gives nothing");
    },
  },
  {
    name: 'week: catching up an earlier Daily of this week from the calendar shows +20 pt on the win screen',
    async run(t, { solve, sleep }) {
      const p = await t.phone({ state: ME });
      await p.evaluate(() => { show('daily'); selDate = '2026-10-06'; renderDaily(); });
      t.ok((await p.evaluate(() => $('#dailyDateLabel').textContent)).endsWith('+20 pt'), 'the calendar says the day still counts');
      await p.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startDaily('2026-10-06'); });
      await sleep(1500);
      t.ok(await solve(p, 2500), 'Daily of Tuesday won');
      await p.waitForFunction(() => __mj.G.winSettled, null, { timeout: 10000 });
      t.eq(await p.evaluate(() => S.wk.pts), 20, 'week points +20');
      // (wait for the line itself: on the slower PC runner it was not there yet right after winSettled, 2026-12-20; if it
      // never comes, say what IS on the screen)
      const pay = await p.waitForFunction(() => document.querySelector('.win-payout'), null, { timeout: 10000 }).then(() => null, async () =>
        p.evaluate(() => [...document.querySelectorAll('.modal, .screen.active, #win')].map(e => (e.id || e.className) + ': ' + e.innerText.slice(0, 160)).join(' | ')));
      t.ok(!pay && await p.evaluate(() => document.querySelector('.win-payout').textContent.includes('+20 pt')), 'win screen shows +20 pt', pay || undefined);
      await p.evaluate(() => { closeModal(); show('daily'); selDate = '2026-10-06'; renderDaily(); });
      t.ok(!(await p.evaluate(() => $('#dailyDateLabel').textContent)).includes('+20'), 'solved: no more +20 on the calendar');
    },
  },
  {
    name: 'week: the win screen plays the climb, my row starts on my old place and ends above the people I passed',
    async run(t, { startLevel, solve, sleep, FakeDB, TODAY }) {
      const wk = '2026-10-05', at = new Date(TODAY + 'T14:00:00').getTime();
      const e = (name, avatar, pts) => ({ name, avatar, points: 100, level: 9, t: at, wk, wkV: 2, wkPts: pts });
      const scores = { a: e('Greta', '👵', 90), b: e('Henk', '🧔', 18), c: e('Mila', '👧', 12), d: e('Bram', '👦', 3) };
      const p = await t.phone({ db: new FakeDB({ scores }), lb: Object.entries(scores).map(([id, s]) => ({ id, ...s })),
        state: { ...ME, wk: { id: wk, v: 2, pts: 10, day: '2026-10-07', dayWins: 0, dailyDone: '', cups: [], postDiamond: 0, prPaid: false } } });
      await startLevel(p, 5);
      t.ok(await solve(p, 0), 'level 5 won');
      await p.waitForFunction(() => document.querySelector('#wFamily .fam-row.me'), null, { timeout: 10000 });
      const start = await p.evaluate(() => [document.querySelector('#wFamily .fam-row.me .fr-rank').textContent, document.querySelector('#wFamily .fam-row.me .points').textContent, document.querySelector('#wStanding').className]);
      t.eq(start, ['#4', '10', 'wait'], 'starts on the old place with the old points, the #4 → #2 line waits');
      // (the box scrolls since 24 Dec 2026: my row must be in view where the climb starts, not under the box's edge)
      t.ok(await p.evaluate(() => { const sc = document.querySelector('#wFamily .fam-scroll').getBoundingClientRect(), q = document.querySelector('#wFamily .fam-row.me').getBoundingClientRect(); return q.top >= sc.top - 2 && q.bottom <= sc.bottom + 2; }), 'my row is in view on my old place');
      await sleep(4500);
      const end = await p.evaluate(() => [document.querySelector('#wFamily .fam-row.me .fr-rank').textContent, document.querySelector('#wFamily .fam-row.me .points').textContent, document.querySelector('#wStanding').className, (() => { const sc = document.querySelector('#wFamily .fam-scroll').getBoundingClientRect(); return [...document.querySelectorAll('#wFamily .fam-row')].filter(r => { const q = r.getBoundingClientRect(); return q.top >= sc.top - 2 && q.bottom <= sc.bottom + 2; }); })().map(r => r.querySelector('.fr-rank').textContent).join(' ')]);
      t.eq(end, ['🥈', '35', '', '🥇 🥈 🥉 #4'], 'ends on #2 with 35 points; every row shows its new place (four rows show: above me, me, the two under me; the fifth is a scroll away)');
    },
  },
  {
    name: 'week: a cup pays its coins once, tile and own row show the same points, the home goal shows the cup',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { ...ME, level: 30, wk: { id: '2026-10-05', v: 2, pts: 95, day: '2026-10-07', dayWins: 1, dailyDone: '', cups: [], postDiamond: 0, prPaid: false } } });
      const c0 = await p.evaluate(() => S.coins);
      const r = await p.evaluate(() => { const a = WeekEconomy.awardWin(S, { mode: 'level', fresh: true, date: '' }); save(); return [a.ptAdded, a.cupCoins, S.coins, S.wk.cups]; });
      t.eq(r, [15, 15, c0 + 15, ['bronze']], 'crossing 100 pt pays the Brons cup once');
      await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(500);
      t.eq(await p.evaluate(() => [S.coins, S.wk.pts, S.wk.cups]), [c0 + 15, 110, ['bronze']], 'reload keeps it, no second payment');
      const home = await p.evaluate(() => document.querySelector('#nextUnlock').textContent);
      t.eq(home, 'Nog 140 pt tot 🥈 Zilver · +25 🪙', 'home goal row: the cup goal');
      await p.evaluate(() => { S.lang = 'en'; applyLang(); renderHome(); });
      t.eq(await p.evaluate(() => document.querySelector('#nextUnlock').textContent), '140 pt to 🥈 Silver · +25 🪙', 'English goal row');
      await p.evaluate(() => { S.lang = 'nl'; applyLang(); show('ranking'); });
      await sleep(400);
      const tile = await p.evaluate(() => document.querySelector('.week-tile .now').textContent);
      const row = await p.evaluate(() => document.querySelector('.rrow.me .rp').textContent);
      t.ok(tile.includes(row) && row === '110', 'tile and my row show the same points', [tile, row]);
    },
  },
  {
    name: 'week: a refused write still keeps the score (falls back step by step)',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ db, state: { ...ME } });
      // an old database refuses the fields it does not know
      const known = ['name', 'avatar', 'points', 'level', 't', 'online', 'frame', 'wk', 'wkPts'];
      await p.ctx.route(/\/scores\/test-weekwin\.json(\?|$)/, async route => {
        const req = route.request();
        if (req.method() === 'PUT' && Object.keys(JSON.parse(req.postData())).some(k => !known.includes(k))) return route.fulfill({ status: 401, body: '{"error":"Permission denied"}', headers: { 'Access-Control-Allow-Origin': '*' } });
        return route.fallback();
      });
      await p.evaluate(() => pushScore()); await sleep(400);
      const rec = db.get('scores/test-weekwin');
      t.ok(rec && rec.points === 0 && rec.wkPts === 0 && !('wkV' in rec), 'v1.77 fields stored after the new fields were refused', rec);
    },
  },
];
