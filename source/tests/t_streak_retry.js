/* The owner, 28 Dec 2026: "if you've already passed the level that includes the daily puzzle, all retries that fail or you have
   to retry, don't break streak". A daily puzzle that is won stays won: a retry that is lost, started over, left or won slower
   changes neither the days in a row, nor the stars, nor the levels in a row. */
'use strict';
const { TODAY } = require('./lib');

module.exports = [
  {
    name: 'streak retry: a daily puzzle that is won keeps the days in a row, whatever happens in a retry',
    async run(t, { solve, closeModal, sleep }) {
      const p = await t.phone({ size: [392, 785], state: { level: 40, name: 'Ik', seen: { all: 1 }, streak: 3, winStreak: 4, lastDaily: '2026-10-06', daily: { '2026-10-06': 3, '2026-10-05': 3 } } });
      const start = async () => { await closeModal(p); await p.evaluate(day => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(day); }, TODAY); await sleep(1500); await closeModal(p); };
      const kept = () => p.evaluate(day => ({ days: streak(), stars: S.daily[day], won: Object.keys(S.daily).length, at: (S.dailyAt || {})[day], row: S.winStreak }), TODAY);
      const lose = async () => { await p.evaluate(() => gameOver()); await p.waitForSelector('#sRetry', { timeout: 12000 }); await sleep(600); };

      await start(); await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(2600);
      const won = await kept();
      t.ok(won.days === 3 && won.stars > 0 && won.at === TODAY, 'the first win of today makes it three days in a row', won);

      await start(); await lose();
      t.eq(await kept(), won, 'a lost retry changes nothing');
      t.ok(!/reeks|streak|op rij|in a row/i.test(await p.evaluate(() => document.querySelector('#modalBox').textContent)), 'and the pop-up after it says nothing about a streak');
      await p.evaluate(() => document.querySelector('#sRetry').click()); await sleep(1500); await closeModal(p);
      t.eq(await kept(), won, 'nor does starting over after it');
      await lose(); await p.evaluate(() => document.querySelector('#sMenu').click()); await sleep(1200); await closeModal(p);
      t.eq(await kept(), won, 'nor does losing again and going to the menu');
      await start(); await p.evaluate(() => show('home')); await sleep(600);
      t.eq(await kept(), won, 'nor does leaving a retry half way');

      await start(); await p.evaluate(() => { __mj.G.elapsed = 900; saveCur(); }); await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(2600);
      const again = await kept();
      t.ok(again.days === won.days && again.stars >= won.stars && again.at === won.at, 'a slower win keeps the days, the stars and the time of the first win', again);

      // the next day the row goes on from there
      const next = await p.evaluate(day => StreakCalc.state(S.daily, S.dailyAt || {}, StreakCalc.addDays(day, 1)).n, TODAY);
      t.eq(next, 3, 'and tomorrow the row is still there');
      t.eq(p.errors, [], 'no errors');
    },
  },
];
