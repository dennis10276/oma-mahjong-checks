/* features/retention/retention.js: the front desk of "Retention" (days in a row, the daily gift, reminders, the store's review, back to
   sunny). The table puts the old lines that stood in the rest of the game beside the question that took their place. */
'use strict';

// [where it stood, the old line, the new question]
const OLD = [
  ['days in a row (home, trophies, welcome, my card)', `streakState()`, `Retention.days()`],
  ['a gift waits (welcome)', `giftDue()`, `Retention.giftWaits()`],
  ['the day on the gift (welcome)', `giftDayLabel()`, `Retention.giftLabel()`],
  ['the days on the win pop-up', `streakWinHTML([])`, `Retention.dayWonHTML([])`],
  ['ask for the steep route (home)', `sunNudgeDue()`, `Retention.steepOffer()`],
  ['the settings row', `remindSettingsHTML()`, `Retention.settingsHTML()`],
  ['the line on home', `remindHomeLine()`, `Retention.homeLine()`],
  ['tell me (a challenge, passed)', `typeof remindEasyDue === 'function' && remindEasyDue()`, `Retention.canTell()`],
  ['tell me (the ranking)', `typeof remindEasyLineHTML === 'function' ? remindEasyLineHTML() : ''`, `Retention.tellMeHTML()`],
];

module.exports = [
  {
    name: 'the front desk of retention: the same answer as each old line, for days in a row, a gift, sunny levels, and with or without reminders',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-oma', name: 'OmaTest', oma70: true, gp: 'oma', level: 40, sunV: 1, sunSeen: true, sun: { level: 1, stars: {} } } });
      const got = await p.evaluate(old => {
        const out = [], seen = {}, ago = d => StreakCalc.addDays(todayKey(), -d); let n = 0;
        for (const days of [[], [0], [1, 2], [0, 1, 2, 3], [2, 3, 4]]) for (const gift of [null, 0, 1]) for (const sunny of [1, 60, 400]) for (const app of [false, true]) for (const on of [false, true]) {
          S.daily = Object.fromEntries(days.map(d => [ago(d), { time: 100, stars: 3 }])); S.dailyAt = Object.fromEntries(days.map(d => [ago(d), ago(d)]));
          S.giftDay = gift === null ? '' : ago(gift); S.sun = { ...S.sun, level: sunny }; S.level = 2; S.sunNudge = 0;
          S.remind = on ? { on: true, daily: true, week: true } : null;
          window.Android = app ? { remindSupported: () => true, remindAllowed: () => false } : undefined;
          n++;
          for (const [name, was, is] of old) {
            const f = src => { try { return JSON.stringify(new Function(`return (${src});`)()) ?? 'undefined'; } catch (e) { return 'threw ' + e.message; } }, a = f(was), b = f(is);
            (seen[name] ??= new Set()).add(a);
            if ((a !== b || a.startsWith('threw')) && out.length < 20) out.push(`${name}: was ${a}, is ${b}`);
          }
        }
        return { out, n, dull: Object.keys(seen).filter(k => seen[k].size < 2) };
      }, OLD);
      t.eq(got.out, [], 'no answer changed');
      t.eq(got.dull, [], 'every question has more than one answer in this table');
      t.eq(got.n, 5 * 3 * 3 * 2 * 2, 'every case was tried');
    },
  },
  {
    name: 'the front desk of retention: each line goes to its own work, with what was given, also when that work was replaced later',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40 } });
      const got = await p.evaluate(() => {
        const log = [], note = n => (...v) => { log.push([n, ...v]); return n; }, R = Retention;
        for (const n of ['streakOnDailyWin', 'streakWinHTML', 'streakWinFx', 'claimDailyGift', 'maybeDailyGift', 'remindBoot', 'remindAtStart', 'remindNotePlay', 'bindRemindSettings', 'pushSync', 'remindEasyOn',
          'remindAfterWin', 'steepAnswer', 'steepLost', 'askBackToSunny']) window[n] = note(n);
        const back = [R.dayWon('2026-12-01', true), R.dayWonHTML([1]), R.dayWonFx(), R.takeGift(), R.offerGift(), R.start(), R.askAtStart(), R.gameStarts(), R.bindSettings('back'), R.sendAddress(), R.tellMe('done'),
          R.afterWin({ stars: 3 }), R.steepAnswer(true), R.steepAnswer(false), R.steepLost(), R.askSunny('why', { n: 2 })];
        return { log, back };
      });
      t.eq(got.log, [['streakOnDailyWin', '2026-12-01', true], ['streakWinHTML', [1]], ['streakWinFx'], ['claimDailyGift'], ['maybeDailyGift'], ['remindBoot'], ['remindAtStart'], ['remindNotePlay'], ['bindRemindSettings', 'back'],
        ['pushSync'], ['remindEasyOn', 'done'], ['remindAfterWin', { stars: 3 }], ['steepAnswer', true], ['steepAnswer', false], ['steepLost'], ['askBackToSunny', 'why', { n: 2 }]], 'each to its own work');
      t.eq(got.back, got.log.map(x => x[0]), 'and its answer comes back');
    },
  },
];
