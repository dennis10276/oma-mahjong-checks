/* The daily puzzle, 20 Dec 2026 (owner): the family's total time on today's daily (family/daytime.js), no lag after the
   tap on Dagpuzzel (board.js dailyPrep), and a player who wears the figure shows its head, never an old emoji (a dragon)
   on home's daily button or in a line of text (family/profile.js picHTML). */
'use strict';

const TODAY = '2026-10-07';             // lib.js: the tests' fixed day
const NOW = Date.parse(TODAY + 'T15:00:00');
const FIG = '12000000000';              // a dressed figure (figure.js encodeFig)
const card = (name, av, extra = {}) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...extra });
const routes = [[/\/js\/rules\.js/, async route => {
  const res = await route.fetch();
  route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' });
}]];
const me = 'test-me';
// a family: Riet wears the figure (her old emoji was the dragon) and did today's daily in 4:12; Kees did it in 5:47
const seed = () => ({
  scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 3, t: NOW - 20 * 864e5, members: {
    [me]: card('Ik', '😎'),
    'test-riet': card('Riet', '🐲', { fig: FIG, daily: TODAY, dT: TODAY + ':252' }),
    'test-kees': card('Kees', '👴', { daily: TODAY, dT: TODAY + ':347' }),
  } } },
  myCircles: { [me]: { cfam: NOW - 5e8 } },
});
const famPhone = (t, extra = {}) => t.phone({ db: new (require('./lib').FakeDB)(seed()), routes, state: { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, ...extra }, init: () => { window.__familyLaunch = true; } });

module.exports = [
  {
    name: 'daily 20 Dec: no lag after the tap on Dagpuzzel (the deal is made beforehand), and it is the same board',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 40 } });
      await p.evaluate(() => { localStorage.removeItem('omamj.cur'); show('home'); });
      // the home screen makes today's deal while nobody taps
      const made = await p.waitForFunction(() => !!localStorage.getItem('omamj.dprep'), null, { timeout: 8000 }).then(() => true, () => false);
      t.ok(made, 'the home screen made today\'s daily deal beforehand');
      // the board without the prepared deal, as every phone deals it
      const fresh = await p.evaluate(() => { const L = __mj.Layouts, k = todayKey(), spec = L.ease(L.forDate(dnum(k), sameShape(''), 1, ''), 0); return L.makeDeal(spec, 24, true).faces; });
      await p.evaluate(() => { window.__deals = 0; const f = Layouts.makeDeal; Layouts.makeDeal = function (...a) { __deals++; return f.apply(this, a); }; });
      const ms = await p.evaluate(() => { const t0 = performance.now(); document.querySelector('#btnDaily').click(); return performance.now() - t0; });
      await sleep(800);
      t.eq(await p.evaluate(() => [__mj.G.mode, __deals]), ['daily', 0], 'a tap on Dagpuzzel deals nothing: the board is there at once');
      t.eq(await p.evaluate(() => __mj.G.tiles.map(x => x.face)), fresh, 'the same board as without the prepared deal');
      t.ok(ms < 800, `the tap took ${Math.round(ms)} ms`);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'play 21 Dec: no lag after the tap on Spelen or Zonnig either (home deals the next steep and sunny board beforehand), and after a win the next one',
    async run(t, { sleep, solve }) {
      const p = await t.phone({ state: { level: 30, sun: { level: 20 } } });
      // a first start shows the shape of the pile area; that board, dealt the ordinary way, is the one to match
      const fresh = await p.evaluate(() => { startLevel(30); return __mj.G.tiles.map(x => x.face); });
      await p.evaluate(() => { closeModal(); show('home'); localStorage.removeItem('omamj.cur'); });   // (going home saves the board: gone, as after a loss)
      const has = keys => p.waitForFunction(ks => { const l = JSON.parse(localStorage.getItem('omamj.dprep') || '[]'); return Array.isArray(l) && ks.every(k => l.some(c => c.k === k)); }, keys, { timeout: 10000 }).then(() => true, () => false);
      t.ok(await has(['L30', 'Z20']), 'home dealt level 30 and sunny level 20 beforehand');
      await p.evaluate(() => { window.__deals = 0; const f = Layouts.makeDeal; Layouts.makeDeal = function (...a) { __deals++; return f.apply(this, a); }; });
      const ms = await p.evaluate(() => { const t0 = performance.now(); document.querySelector('#btnPlay').click(); return performance.now() - t0; });
      t.eq(await p.evaluate(() => [__mj.G.key, __deals]), ['L30', 0], 'a tap on Spelen deals nothing');
      t.eq(await p.evaluate(() => __mj.G.tiles.map(x => x.face)), fresh, 'the same board as without the deal made beforehand');
      t.ok(ms < 800, `the tap took ${Math.round(ms)} ms`);
      await p.evaluate(() => { closeModal(); show('home'); document.querySelector('#btnRoute').click(); });
      t.eq(await p.evaluate(() => [__mj.G.key, __deals, __mj.G.tiles.every(x => x.face > 0)]), ['Z20', 0, true], 'a tap on Zonnig deals nothing either, and every tile has a picture');
      // a win: the win screen deals the next level while she reads
      await p.evaluate(() => { closeModal(); startLevel(30); });
      await solve(p, 3500);
      t.ok(await has(['L31']), 'after the win, level 31 is dealt beforehand');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'daily 20 Dec: a player who wears the figure shows its head, not the old emoji (the dragon), on home and in the time list',
    async run(t, { sleep }) {
      const p = await famPhone(t);
      await p.evaluate(() => fetchCircleRanking()); await sleep(400);
      await p.evaluate(() => { closeModal(); show('home'); }); await sleep(400);
      const home = await p.evaluate(() => document.querySelector('#btnDaily').innerHTML);   // (the pictures stand beside the title since 22 Dec 2026: t_daily_row.js)
      t.ok(!home.includes('🐲'), 'home\'s daily button shows no dragon for Riet');
      t.ok(/<svg/.test(home), 'it shows the head of her figure');
      t.ok(/Riet\s*4:12/.test(await p.evaluate(() => document.querySelector('#dailyLabel').textContent)), 'and the fastest of today: Riet 4:12');
      await p.evaluate(() => show('daily')); await sleep(300);
      const box = await p.evaluate(() => document.querySelector('#dayTimeBox').innerHTML);
      t.ok(!box.includes('🐲') && /<svg/.test(box), 'the time list shows her figure too');
      t.ok(box.includes('👴'), 'a player without a figure keeps the emoji');
      // the same helper in a line of text (the chase line, the climb, the invite picture, the family goal markers)
      t.eq(await p.evaluate(() => [picHTML({ avatar: '🐲', fig: '12000000000' }).includes('🐲'), picHTML({ avatar: '🐻' }).includes('🐻')]), [false, true], 'picHTML: the figure over the emoji');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'daily 20 Dec: the time is the winning try\'s own, +30 s a helper, and goes to the family',
    async run(t, { sleep, solve, closeModal }) {
      const p = await famPhone(t);
      await p.evaluate(() => fetchCircleRanking()); await sleep(300);
      await p.evaluate(() => { closeModal(); localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); }); await sleep(1200); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 200; restart(); }); await sleep(1000); await closeModal(p);   // a first try of 3:20
      await p.evaluate(() => { __mj.G.elapsed = 90; __mj.G.peekUsed = 1; saveCur(); });                       // the second: 1:30 so far and one Spieken
      await solve(p, 4500);
      const f = await p.evaluate(() => S.dayT.f);
      t.ok(f >= 120 && f < 135, `the win fixes the time: 90 + 30 for the helper, nothing of the try of 3:20 before it (${f} s; the owner, 22 Dec 2026: only the winning try counts)`);
      t.eq(p.db.get('scores/test-me/dT'), `${TODAY}:${Math.round(f)}`, 'the score line carries it');
      t.eq(p.db.get('circles/cfam/members/test-me/dT'), `${TODAY}:${Math.round(f)}`, 'the family card too');
      const box = await p.evaluate(() => document.querySelector('#modalBox .daytime')?.innerText || '');
      t.ok(/Riet\s+4:12/.test(box) && /Kees\s+5:47/.test(box), 'the win screen lists the family\'s times');
      // a try after the win: until it is won, and faster, my time stands (t_win_time.js)
      await p.evaluate(() => { closeModal(); localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); }); await sleep(1200); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 5; saveCur(); restart(); }); await sleep(800);
      t.eq(await p.evaluate(() => S.dayT.f), f, 'a replay that is not won keeps the time');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'daily 20 Dec: DayTime reads only that day\'s code and ranks the fastest first',
    async run(t) {
      const { DayTime } = require('../www/js/features/family/daytime.js');
      t.eq([DayTime.secs('2026-10-07:252', '2026-10-07'), DayTime.secs('2026-10-06:100', '2026-10-07'), DayTime.secs('', '2026-10-07'), DayTime.secs(undefined, '2026-10-07')], [252, 0, 0, 0], 'only today counts');
      t.eq(DayTime.rank([{ name: 'a', dT: '2026-10-07:300' }, { name: 'b', dT: '2026-10-07:200' }, { name: 'c' }, { name: 'me', me: true, s: 200 }], '2026-10-07').map(e => e.name), ['me', 'b', 'a'], 'fastest first, me above on a tie, no time no row');
      t.eq([DayTime.fmt(65), DayTime.fmt(3725)], ['1:05', '1:02:05'], 'm:ss and h:mm:ss');
    },
  },
];
