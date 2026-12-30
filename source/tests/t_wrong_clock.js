/* A phone whose clock is days off, and right again later (found 22 Dec 2026): opening the game once with the clock 8 days off
   cost all points of this week, and a daily won with the clock ahead made the streak rewards pay again. Offline the
   game keeps the week it left and the runs it paid (family/week.js, rewards/streak.js); online the server's time
   counts (core/auth.js clockOff). */
'use strict';
const { TODAY } = require('./lib');
const DAY = 864e5, T0 = new Date(TODAY + 'T15:00:00').getTime();   // a Wednesday
const key = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const WEEK = '2026-10-05', NEXT = '2026-10-12';
const PID = 'test-clock';
const wk = (pts, extra = {}) => ({ id: WEEK, v: 2, pts, day: TODAY, dayWins: 2, dailyDone: '', dailyDays: [], cups: [], postDiamond: 0, prPaid: false, freeUndo: false, boughtUndo: 0, freePeek: false, boughtPeek: 0, ...extra });
const open = async (p, at) => { await p.clock.setFixedTime(at); await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 }); await p.evaluate(() => { ensureWeek(); save(); }); };
const week = p => p.evaluate(() => { ensureWeek(); return [S.wk.id, S.wk.pts]; });
// (the coins of cups or streaks only: a new day also brings a gift)
const coinsOf = async (p, src) => {
  await p.waitForFunction(() => { flushLog(); return !readQ().length; }, null, { timeout: 8000, polling: 100 });
  return p.db.plays(PID).filter(e => e.k === 'coin' && e.src === src).reduce((n, e) => n + e.d, 0);
};
// a new level won: the week points of one win
const winOne = p => p.evaluate(() => { const r = WeekEconomy.awardWin(S, { mode: 'level', fresh: true }); save(); return r.ptAdded; });
const daily = (p, d) => p.evaluate(d => { const first = !S.daily[d]; S.daily[d] = 3; const due = streakOnDailyWin(d, first); save(); return due.map(m => m.n); }, d);

module.exports = [
  {
    name: 'wrong clock: the points of this week survive a clock that is days off, offline too',
    async run(t) {
      for (const off of [8, -8, 30, -400]) {
        const p = await t.phone({ state: { pid: PID, wk: wk(60, { cups: ['bronze'], freeUndo: true }), bestWeekPts: 90, prevWk: { id: '2026-09-28', pts: 90, v: 2 } } });
        await open(p, T0 + off * DAY);
        t.ok((await week(p))[0] !== WEEK, `clock ${off} days off: another week on screen`);
        await open(p, T0);
        t.eq(await week(p), [WEEK, 60], `clock ${off} days off and right again: the 60 points are back`);
        t.eq(await p.evaluate(() => [S.wk.freeUndo, S.wk.cups, S.prevWk && S.prevWk.pts, S.lastWeek, S.bestWeekPts]), [true, ['bronze'], 90, null, 90], 'with the free helper, the cup, last week and the record; no result of a week that is not over');
        // and a real Monday still ends this week
        await open(p, T0 + 6 * DAY);
        t.eq(await p.evaluate(() => [S.wk.id, S.wk.pts, S.prevWk.id, S.prevWk.pts, S.bestWeekPts]), [NEXT, 0, WEEK, 60, 90], 'the next Monday starts a new week as always');
        await p.ctx.close();
      }
    },
  },
  {
    name: 'wrong clock: points won while the clock was off come along to the real week, cups pay once',
    async run(t) {
      for (const off of [8, -400]) {
        const p = await t.phone({ state: { pid: PID, wk: wk(10), coins: 0 } });
        await open(p, T0 + off * DAY);
        let won = 0;
        for (let i = 0; i < 32; i++) won += await winOne(p);
        const cups = [await p.evaluate(() => S.wk.cups), await coinsOf(p, 'cup')];
        t.ok(cups[0].length > 0 && cups[1] > 0, `clock ${off} days off: ${won} points and a cup`, cups);
        await open(p, T0);
        t.eq(await week(p), [WEEK, 10 + won], 'all of them are in the real week');
        const now = [await p.evaluate(() => S.wk.cups), await coinsOf(p, 'cup')];
        t.eq(now[0].filter(c => cups[0].includes(c)), cups[0], 'the cups came along');
        const paid = await p.evaluate(c => SHOP_RULES.cups.tiers.filter(x => c.includes(x.id)).reduce((s, x) => s + x.coins, 0), now[0]);
        t.eq(now[1], paid, 'every cup is paid exactly once');
        // off and back a second time: nothing doubles
        await open(p, T0 + off * DAY); await open(p, T0);
        t.eq(await week(p), [WEEK, 10 + won], 'a second time changes nothing');
        t.eq(await coinsOf(p, 'cup'), paid, 'and pays nothing');
        await p.ctx.close();
      }
    },
  },
  {
    name: 'wrong clock: streak rewards are paid once, also after a daily won on a day to come or long ago',
    async run(t) {
      const days = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [key(T0 - (i + 1) * DAY), 3]));
      for (const off of [10, -400]) {
        const p = await t.phone({ state: { pid: PID, daily: days(30), bestStreak: 30, streakPaid: 30, streakRun: key(T0 - 30 * DAY), coins: 0 } });
        t.eq(await daily(p, TODAY), [], 'day 31: nothing to pay');
        await open(p, T0 + off * DAY);
        await daily(p, key(T0 + off * DAY));
        await open(p, T0 + DAY);
        t.eq(await daily(p, key(T0 + DAY)), [], `after a daily won ${off} days off: day 32 pays nothing again`);
        t.eq([...await p.evaluate(() => [streak(), S.streakPaid]), await coinsOf(p, 'streak')], [32, 30, 0], 'the streak goes on');
        await p.ctx.close();
      }
      // a save the old game left behind with a run on a day to come
      const q = await t.phone({ state: { pid: PID, daily: { ...days(31), [key(T0 + 9 * DAY)]: 3 }, streakPaid: 0, streakRun: key(T0 + 9 * DAY), coins: 0 } });
      t.eq(await daily(q, TODAY), [], 'nothing old is paid for that save either');
      // and a run that really ended still starts again
      const r = await t.phone({ state: { pid: PID, daily: { [key(T0 - DAY)]: 3, [key(T0 - 2 * DAY)]: 3 }, streakPaid: 30, streakRun: key(T0 - 60 * DAY), coins: 0 } });
      t.eq(await daily(r, TODAY), [3], 'a new run pays its third day');
    },
  },
  {
    name: 'wrong clock: with internet the server\'s time decides which day and week it is',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {} });
      db.auth = { signUps: 0, refreshes: 0, fail: false, n: 0, now: T0 };
      const p = await t.phone({ state: { pid: PID, wk: wk(60) }, db, init: () => { window.__fbKey = 'test-key'; } });
      const look = () => p.evaluate(() => { ensureWeek(); return [todayKey(), S.wk.id, S.wk.pts, Auth.clockSure()]; });
      const online = async at => { await open(p, at); await p.evaluate(() => pushScore()); await sleep(300); };
      await p.evaluate(() => pushScore()); await sleep(300);
      t.eq(await look(), [TODAY, WEEK, 60, true], 'a right clock');
      for (const off of [8, -3]) {
        await online(T0 + off * DAY);
        t.eq(await look(), [TODAY, WEEK, 60, true], `clock ${off} days off: still today, this week, 60 points`);
        t.eq(db.get('scores/' + PID).wk, WEEK, 'and that is what the family gets');
        const n = await winOne(p);
        t.eq((await look())[2], 60 + n, 'a win counts for this week');
        await p.evaluate(n => { S.wk.pts -= n; S.wk.set = S.wk.pts; save(); }, n);
        // the token is old and there is no internet: the clock is still wrong, or was put right
        db.auth.fail = true;
        await open(p, T0 + off * DAY + 3 * 36e5);
        t.eq((await look()).slice(0, 3), [TODAY, WEEK, 60], 'offline, clock still wrong: still today');
        await open(p, T0 + 4 * 36e5);
        t.eq((await look()).slice(0, 3), [TODAY, WEEK, 60], 'offline, clock right again: today');
        db.auth.fail = false;
        await online(T0);
        t.eq(await look(), [TODAY, WEEK, 60, true], 'online again');
      }
      // first offline with a wrong clock, points won there, then online while the clock is still wrong
      db.auth.fail = true;
      await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('omamj.auth')); a.off = 0; localStorage.setItem('omamj.auth', JSON.stringify(a)); });
      await open(p, T0 + 8 * DAY);
      const n = await winOne(p);
      t.eq(await week(p), [key(T0 + 5 * DAY), n], 'offline the phone can only believe its own clock');
      db.auth.fail = false;
      await online(T0 + 8 * DAY);
      t.eq(await look(), [TODAY, WEEK, 60 + n, true], 'online: the real week, with the points of both');
      // six days later it is Monday, for a wrong clock too
      db.auth.now = T0 + 6 * DAY;
      await online(T0 + 14 * DAY);
      t.eq(await p.evaluate(() => [S.wk.id, S.wk.pts, S.prevWk.id, S.prevWk.pts]), [NEXT, 0, WEEK, 60 + n], 'the new week starts on the real Monday');
    },
  },
];
