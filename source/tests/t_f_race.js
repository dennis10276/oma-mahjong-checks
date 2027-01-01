/* 2.02 part F: the ranking race as plain logic (ranking/race.js, RaceCalc). The nearest goal, the honest "one win is
   enough" line, the track zoomed in on the nearest five, one more beside either end, today's points in the score line, the Stijger, and the
   family news worked out from two snapshots. Names here are invented. */
'use strict';
const { RaceCalc: R, RACE_RULES } = require('../www/js/features/ranking/race.js');

const T = '2026-10-07';                 // a Wednesday (the tests' day)
const WK = '2026-10-05', LAST = '2026-09-28', BEFORE = '2026-09-21';
const STEPS = { steps: [25, 15, 15, 5, 5, 5], minStep: 2 };
const TIERS = [{ id: 'bronze', pt: 100, ico: '🥉' }, { id: 'silver', pt: 250, ico: '🥈' }, { id: 'gold', pt: 500, ico: '🥇' }, { id: 'diamond', pt: 800, ico: '💎' }];
const CUPS = { tiers: TIERS, repeatStep: 200 };
const p = (id, points, more = {}) => ({ id, name: id, points, ...more });

module.exports = [
  {
    name: 'race F: weeks and days (prevWeek, the day code in the score line)',
    async run(t) {
      t.eq(R.prevWeek(WK), LAST, 'the week before');
      t.eq(R.prevWeek('2026-03-02'), '2026-02-23', 'over a month end');
      t.eq(R.dayCode(T, 40), '2026-10-07:40', 'today and the week points of today');
      t.eq(R.dayPts('2026-10-07:40', T), { today: true, n: 40 }, 'a line from today');
      t.eq(R.dayPts('2026-10-06:55', T), { today: false, n: 0 }, 'a line from yesterday: nothing today');
      t.eq(R.dayPts(undefined, T), null, 'an old line without dPts: unknown');
      t.eq(R.dayPts('rubbish', T), null, 'nonsense: unknown');
      t.eq(R.dayPts(40, T), null, 'a bare number (no day): unknown');
      t.ok(R.dayCode(T, 100000).length <= 16, 'fits the rule (16 characters)');
    },
  },
  {
    name: 'race F: the points the next wins really give today',
    async run(t) {
      t.eq(R.winSteps({ day: T, dayWins: 0 }, T, STEPS), [25, 15, 15], 'first win of the day 25');
      t.eq(R.winSteps({ day: T, dayWins: 1 }, T, STEPS), [15, 15, 5], 'after one win: 15');
      t.eq(R.winSteps({ day: '2026-10-06', dayWins: 4 }, T, STEPS), [25, 15, 15], 'yesterday\'s wins do not count today');
      t.eq(R.winSteps({ day: T, dayWins: 6 }, T, STEPS), [2, 2, 2], 'past the steps: the small step');
    },
  },
  {
    name: 'race F: "one win is enough" only when it is true today; nothing past three wins',
    async run(t) {
      t.eq(R.enough(15, [15, 15, 5], 0), { k: 'one', n: 15 }, 'exactly one win (a tie puts you above)');
      t.eq(R.enough(16, [15, 15, 5], 0), { k: 'two' }, '16 with a 15 win: two wins');
      t.eq(R.enough(16, [15, 15, 5], 20), { k: 'daily', n: 20 }, 'the daily puzzle (20) is enough where one win is not');
      t.eq(R.enough(10, [15, 15, 5], 20), { k: 'one', n: 15 }, 'one win is named first when it is enough');
      t.eq(R.enough(35, [15, 15, 5], 0), { k: 'three' }, 'three wins');
      t.eq(R.enough(36, [15, 15, 5], 20), null, 'more than three wins: say nothing');
      t.eq(R.enough(0, [15, 15, 5], 20), null, 'no gap: nothing');
    },
  },
  {
    name: 'race F: the goal is the nearest of the person above, the next cup, the record, the shadow; when first, the lead',
    async run(t) {
      const base = { me: p('me', 125), cupNeed: 125, recordNeed: null };
      t.eq(R.goal({ ...base, above: p('Marjan', 140), below: p('Riet', 95) }), { k: 'person', need: 15, who: 'Marjan' }, 'the person above');
      t.eq(R.goal({ ...base, above: p('Marjan', 300), below: null, cupNeed: 25 }), { k: 'cup', need: 25 }, 'the cup when nearer');
      t.eq(R.goal({ ...base, above: p('Marjan', 300), recordNeed: 10, cupNeed: 25 }), { k: 'record', need: 10 }, 'the record when nearest');
      t.eq(R.goal({ ...base, above: p('Marjan', 135), recordNeed: 10, cupNeed: 10 }), { k: 'person', need: 10, who: 'Marjan' }, 'a tie: the person first');
      t.eq(R.goal({ ...base, above: null, below: null, ghost: { points: 150 }, cupNeed: 125 }), { k: 'ghost', need: 25 }, 'alone: last week\'s shadow');
      const lead = R.goal({ ...base, above: null, below: p('Marjan', 110), cupNeed: 125, recordNeed: 50 });
      t.eq(lead, { k: 'record', need: 50, lead: { who: 'Marjan', by: 15 } }, 'first: the lead over the next one, the goal is a cup or the record');
      t.eq(R.goal({ ...base, me: p('me', 0), above: null, below: p('Marjan', 0) }), { k: 'cup', need: 125 }, 'level with the one below: no lead line');
    },
  },
  {
    // owner, 2026-12-31: at 343 points, 455 and 404 were not on the track and 349 stood on top of me
    name: 'race F: the track shows the five nearest to me and zooms in on them; nobody covers anybody',
    async run(t) {
      const L = pts => pts.map((n, i) => p('p' + i, n)), W = 316;   // his phone: 392 wide
      const at = (r, l) => r.figs.map(f => l[f.i].points);
      const his = L([455, 404, 391, 372, 349, 343, 215, 120]), r = R.track(his, 5, CUPS, W);
      t.eq(at(r, his), [455, 404, 391, 372, 349, 343], 'everyone he is chasing, not the one far below');
      t.eq([r.figs[0].pct, r.figs[4].pct - r.figs[5].pct > 10], [95, true], 'the highest at the end, me clear of 349');
      t.eq(r.spot(120), null, 'outside the track: no place');
      const gap = (a, b) => r.figs[a].pct - r.figs[b].pct;
      t.ok(gap(0, 1) > gap(1, 2) && gap(2, 3) > gap(1, 2), 'a bigger gap in points is a bigger gap on the track');
      const room = (l, me, w) => { const x = R.track(l, me, CUPS, w), len = w - RACE_RULES.outPx * ((x.out.low != null) + (x.out.high != null)); return x.figs.slice(1).every((f, i) => (x.figs[i].pct - f.pct) / 100 * len >= RACE_RULES.figPx - 0.5); };
      const tight = L([104, 103, 102, 102, 101, 100, 100, 99]);
      for (const w of [244, 316, 484]) for (let me = 0; me < 8; me++) t.ok(room(his, me, w) && room(tight, me, w), `everyone has their own room (${w} px, place ${me + 1})`);
      const first = L([343, 300, 215]), f = R.track(first, 0, CUPS, W);
      t.eq([f.cups.map(c => c.id), f.spot(500) > f.figs[0].pct], [['silver', 'gold'], true], 'first: the track runs on to the next cup, and has only the cups on it');
      t.eq(R.track([p('me', 0)], 0, CUPS, W).figs.length, 1, 'alone: one figure');
    },
  },
  {
    // owner, 2026-12-31: "If people don't fit put them a bit left of the bar", "Only 1 player that would drop off on either side"
    name: 'race F: who just does not fit stands beside the track, one at most on either side',
    async run(t) {
      const L = pts => pts.map((n, i) => p('p' + i, n)), pt = (l, i) => i == null ? null : l[i].points;
      const out = (l, me, w) => { const o = R.track(l, me, CUPS, w).out; return [pt(l, o.low), pt(l, o.high)]; };
      const his = L([455, 404, 391, 372, 349, 343, 215, 120]);
      t.eq(out(his, 5, 316), [215, null], 'the next one below, not the one after');
      t.eq(out(his, 7, 316), [null, 404], 'last: the next one above the five');
      t.eq(out(his, 5, 244), [215, 455], 'smallest phone: one goes, and stands on the other side');
      t.eq(out(L([300, 200, 100]), 1, 316), [null, null], 'everybody fits: nobody beside it');
    },
  },
  {
    name: 'race F: the Stijger (largest gain over their own last week; last week played, 30 points, from Thursday; ties share)',
    async run(t) {
      const rows = [{ id: 'a', pts: 95, base: 40 }, { id: 'b', pts: 140, base: 180 }, { id: 'c', pts: 60, base: 0 }, { id: 'me', pts: 125, base: 110 }];
      t.eq(R.riser(rows), ['a'], '+55 wins; a drop or no last week never');
      t.eq(R.riser([{ id: 'a', pts: 29, base: 1 }, { id: 'b', pts: 40, base: 35 }]), ['b'], 'under 30 points this week: not yet');
      t.eq(R.riser([{ id: 'a', pts: 80, base: 40 }, { id: 'b', pts: 90, base: 50 }]), ['a', 'b'], 'a tie: both');
      t.eq(R.riser([{ id: 'a', pts: 80, base: 90 }]), [], 'nobody gained: nobody');
      t.eq([1, 2, 3, 4, 5, 6, 0].map(d => R.riserDay(d)), [false, false, false, true, true, true, true], 'shown Thursday to Sunday');
    },
  },
  {
    name: 'race F: the family news from two snapshots (daily, level, cup, passing, Stijger); never me, never bad news',
    async run(t) {
      const line = (id, level, wkPts, daily = '') => ({ id, name: id, level, wk: WK, wkPts, wkV: 2, daily });
      const before = [line('Riet', 9, 75), line('Marjan', 14, 90), line('Tom', 13, 95), line('me', 12, 50)];
      const prev = R.snap(before, WK, ['Tom']);
      const now = [line('Riet', 9, 95, T), line('Marjan', 15, 110), line('Tom', 13, 60), line('me', 13, 300, T)];
      const items = R.news(prev, now, { today: T, week: WK, me: 'me', riser: ['Tom', 'Riet'], tiers: TIERS });
      const keys = items.map(i => `${i.k}:${i.id}${i.lv ? ':' + i.lv : ''}${i.c ? ':' + i.c : ''}${i.m ? ':' + i.m : ''}`).sort();
      t.eq(keys, ['cup:Marjan:bronze', 'daily:Riet', 'level:Marjan:15', 'pass:Marjan:Tom', 'pass:Riet:Tom', 'riser:Riet'].sort(), 'what happened, nothing about me');
      t.ok(!items.some(i => i.id === 'Tom'), 'Tom fell back: not news');
      t.eq(R.news(null, now, { today: T, week: WK, me: 'me', riser: [], tiers: TIERS }).map(i => i.k + ':' + i.id), ['daily:Riet'], 'a first look: only today\'s daily puzzles');
      const nextWeek = R.news(R.snap(before, LAST, []), now, { today: T, week: WK, me: 'me', riser: [], tiers: TIERS });
      t.ok(!nextWeek.some(i => i.k === 'pass' || i.k === 'cup'), 'a snapshot of last week: no passing or cups');
      t.eq(R.news(R.snap(now, WK, []), now, { today: T, week: WK, me: 'me', riser: [], tiers: TIERS }).filter(i => i.k !== 'daily'), [], 'nothing changed: nothing new');
      // kept for today, newest first, no doubles
      const kept = R.keepNews([{ d: '2026-10-06', k: 'daily', id: 'x', t: 1 }, { d: T, k: 'level', id: 'y', lv: 3, t: 2 }], [{ k: 'level', id: 'y', lv: 3, t: 5 }, { k: 'daily', id: 'z', t: 6 }], T);
      t.eq(kept.map(i => i.k + ':' + i.id), ['daily:z', 'level:y'], 'yesterday dropped, a double once, newest first');
      t.ok(R.keepNews([], Array.from({ length: 30 }, (_, i) => ({ k: 'level', id: 'p' + i, lv: 2, t: i })), T).length <= 10, 'at most 10 kept');
    },
  },
  {
    name: 'race F: the week history per player (for the Stijger on Monday) keeps three weeks',
    async run(t) {
      let h = R.remember({}, [{ id: 'a', wk: BEFORE, wkV: 2, wkPts: 40, prevWk: '2026-09-14', prevWkPts: 10 }]);
      h = R.remember(h, [{ id: 'a', wk: LAST, wkV: 2, wkPts: 95, prevWk: BEFORE, prevWkPts: 40 }]);
      h = R.remember(h, [{ id: 'a', wk: WK, wkV: 2, wkPts: 5, prevWk: LAST, prevWkPts: 95 }]);
      t.eq(h.a, { [WK]: 5, [LAST]: 95, [BEFORE]: 40 }, 'three newest weeks');
      t.eq(R.remember({}, [{ id: 'a', wk: WK, wkV: 1, wkPts: 50 }]).a || {}, {}, 'a week of the old system (wkV 1) does not count');
    },
  },
];
