/* features/welcome/daycard.js: the front desk of "Welcome" (the card of the day, the line on the home screen). The old lines that stood in
   the rest of the game beside the question that took their place. */
'use strict';

module.exports = [
  {
    name: 'the front desk of the daily card: busy and the waiting time are what the old lines said, in the same order',
    async run(t) {
      const p = await t.phone({ state: { level: 30 } });
      const got = await p.evaluate(() => {
        const was = { pending: Welcome.pending, open: Welcome.open, day: S.wbDay }, out = [], seen = new Set(); let n = 0;
        for (const pending of [false, true]) for (const open of [false, true]) for (const day of ['', todayKey()]) {
          const set = () => { Welcome.pending = pending; Welcome.open = open; S.wbDay = day; };
          set(); const a = [!!(Welcome.pending || welcomeHolds()), Welcome.open];
          set(); const b = [!!DayCard.busy(), Welcome.open]; n++; seen.add(a[0]);
          if (String(a) !== String(b)) out.push([pending, open, day, a, b]);
        }
        Welcome.pending = was.pending; Welcome.open = was.open; S.wbDay = was.day;
        return { out, n, seen: seen.size, wait: DayCard.waitMs() === WELCOME.waitMs && WELCOME.waitMs > 0 };
      });
      t.eq(got, { out: [], n: 8, seen: 2, wait: true }, 'the same answers, and the card that is over is tidied up the same');
    },
  },
  {
    name: 'the front desk of the daily card: "Tomorrow" comes before a tip and leaves the tip out, and each line goes to its own work',
    async run(t) {
      const p = await t.phone({ state: { level: 30 } });
      const got = await p.evaluate(() => {
        const work = ['homeTomorrow', 'homeTip', 'renderDayLoop', 'drawStreakChip', 'noteDayDone'], was = work.map(n => window[n]), calls = [];
        let tomorrow = true;
        work.forEach(n => { window[n] = () => { calls.push(n); return n === 'homeTomorrow' ? tomorrow : undefined; }; });
        const of = ask => { calls.length = 0; ask(); return calls.join(' '); };
        try {
          const first = of(DayCard.homeLine); tomorrow = false;
          return { odd: was.filter(f => typeof f !== 'function').length, first, then: of(DayCard.homeLine), drawn: of(DayCard.homeDrawn), streak: of(DayCard.drawStreak), done: of(DayCard.dayDone) };
        } finally { work.forEach((n, i) => { window[n] = was[i]; }); }
      });
      t.eq(got, { odd: 0, first: 'homeTomorrow', then: 'homeTomorrow homeTip', drawn: 'renderDayLoop', streak: 'drawStreakChip', done: 'noteDayDone' }, 'each to its own work');
    },
  },
];
