/* What a win earns (features/rewards/win_earnings.js): coins, week points, stars, the next level, daily tasks and the extras for
   levels and days in a row. The amounts were recorded on 24 Dec 2026 from the game as it was then, before this work moved out
   of the win screen, so a move or a clean-up of the code cannot change what a player gets. On 25 Dec 2026 the coins of the new
   prizes came on top (a first step reached by that very win), measured on the game before and after the move: the same.
   Each case starts a level as the game does, says how it was played (what the board gave, helpers used) and wins it; it looks at what
   the player then has and at what the win screen says. */
'use strict';
const { TODAY } = require('./lib');

const task = (id, goal, prog = 0) => ({ id, goal, prog, done: false });
const OTHER_TASKS = [task('flips', 99), task('pairs', 999), task('heart', 9)];   // three tasks a win does not touch
// what every case has, unless it says otherwise: a player on level 23 of the steep route and 13 of the sunny one
const base = () => ({ name: 'Ik', pid: 'test-winearn', level: 23, coins: 100, seen: { all: 1 }, sun: { level: 13, stars: { 12: 2 }, pts: {} },
  stars: { 20: 2, 21: 3 }, tasks: { date: TODAY, list: OTHER_TASKS, chest: false } });

/* start: how the level opens; save: what this player has besides `base`; played: how it went.
   earns: screen = the line on the win screen; the rest = what is really added to the save: coins (daily tasks, prizes and days in a row
   too, which the line does not count), week points, stars, next level, wins, wins in a row, the gold pair promised for a level, daily
   tasks done, the best score of this level, and the cups and the promise of the gold pair the screen shows */
const CASES = [
  { name: 'sunny, PERFECT', start: ['startSun', 13],
    earns: { screen: '+8 🪙 · +25 pt', coins: 8, week: 25, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
  { name: 'sunny, one helper', start: ['startSun', 13], played: { usedHint: true },
    earns: { screen: '+6 🪙 · +25 pt', coins: 6, week: 25, stars: 2, next: 1, wins: 1, row: 1, best: 1100 } },
  { name: 'sunny, played again', start: ['startSun', 12],
    earns: { screen: '+4 🪙 · +0 pt', coins: 4, stars: 1, wins: 1, best: 1150 } },
  { name: 'sunny, third win in a row', start: ['startSun', 13], save: { winStreak: 2 },
    earns: { screen: '+8 🪙 · +25 pt', coins: 13, week: 25, stars: 3, next: 1, wins: 1, row: 1, gold: 'sunny 14', best: 1150, extra: 1 } },
  { name: 'steep, PERFECT', start: ['startLevel', 23],
    earns: { screen: '+8 🪙 · +25 pt', coins: 8, week: 25, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
  { name: 'steep, two helpers', start: ['startLevel', 23], played: { usedHint: true, usedShuffle: true },
    earns: { screen: '+6 🪙 · +25 pt', coins: 6, week: 25, stars: 1, next: 1, wins: 1, row: 1, best: 1050 } },
  // help is one thing, the calm clock included (the owner, 30 Dec 2026): one star at most in the main game, and never "without help"
  { name: 'sunny, a helper and the calm clock cost one star together', start: ['startSun', 13], played: { usedHint: true, clock: { calm: true } }, says: 'noHelpStars',
    earns: { screen: '+6 🪙 · +25 pt', coins: 6, week: 25, stars: 2, next: 1, wins: 1, row: 1, best: 1100 } },
  { name: 'steep, a helper and the calm clock cost a star each', start: ['startLevel', 23], played: { usedHint: true, clock: { calm: true } },
    earns: { screen: '+6 🪙 · +25 pt', coins: 6, week: 25, stars: 1, next: 1, wins: 1, row: 1, best: 1050 } },
  { name: 'steep, a tile put back and the calm clock: the screen names help, not one of the two', start: ['startLevel', 23], played: { rescued: true, clock: { calm: true } }, says: 'noHelpStars',
    earns: { screen: '+6 🪙 · +25 pt', coins: 6, week: 25, stars: 1, next: 1, wins: 1, row: 1, best: 1050 } },
  { name: 'the task "without help" counts a win without help', start: ['startLevel', 23], save: { tasks: { date: TODAY, list: [task('nohelp', 1), task('pairs', 999), task('heart', 9)], chest: false } },
    earns: { screen: '+8 🪙 · +25 pt', coins: 10, week: 25, stars: 3, next: 1, wins: 1, row: 1, tasks: 1, best: 1150 } },
  { name: 'the task "without help" does not count the calm clock', start: ['startLevel', 23], played: { clock: { calm: true } }, save: { tasks: { date: TODAY, list: [task('nohelp', 1), task('pairs', 999), task('heart', 9)], chest: false } },
    earns: { screen: '+6 🪙 · +25 pt', coins: 6, week: 25, stars: 2, next: 1, wins: 1, row: 1, best: 1100 } },
  { name: 'steep, the calm clock', start: ['startLevel', 23], played: { clock: { calm: true } },
    earns: { screen: '+6 🪙 · +25 pt', coins: 6, week: 25, stars: 2, next: 1, wins: 1, row: 1, best: 1100 } },
  { name: 'steep, the board of the intro film', start: ['startLevel', 23], played: { film: true },
    earns: { screen: '+0 🪙 · +0 pt', stars: 3, next: 1, best: 1150 } },
  { name: 'steep, a big board', start: ['startLevel', 30], save: { level: 30 },
    earns: { screen: '+12 🪙 · +25 pt', coins: 37, week: 25, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
  { name: 'steep, third win in a row', start: ['startLevel', 23], save: { winStreak: 2 },
    earns: { screen: '+8 🪙 · +25 pt', coins: 13, week: 25, stars: 3, next: 1, wins: 1, row: 1, gold: 'steep 24', best: 1150, extra: 1 } },
  { name: 'steep, after the full wins of the week', start: ['startLevel', 23], fullWeek: 0,
    earns: { screen: '+2 🪙 · +25 pt', coins: 2, week: 25, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
  { name: 'steep, the last full win of the week', start: ['startLevel', 23], fullWeek: 1,
    earns: { screen: '+8 🪙 · +25 pt', coins: 8, week: 25, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
  { name: 'steep, a new week after a week that was full', start: ['startLevel', 23], fullWeek: 0, weekAgo: true,
    earns: { screen: '+8 🪙 · +25 pt', coins: 8, week: 25, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
  { name: 'steep, again from 2 stars to PERFECT', start: ['startLevel', 20],
    earns: { screen: '+4 🪙 · +0 pt', coins: 4, stars: 1, wins: 1, best: 1150 } },
  { name: 'steep, again after PERFECT', start: ['startLevel', 21],
    earns: { screen: '+0 🪙 · +0 pt', wins: 1, best: 1150 } },
  { name: 'steep, an old save that wrote its stars as L20', start: ['startLevel', 20], save: { stars: { L20: 2 } },
    earns: { screen: '+4 🪙 · +0 pt', coins: 4, stars: 1, wins: 1, best: 1150 } },
  { name: 'daily of today, PERFECT', start: ['startDaily', TODAY],
    earns: { screen: '+10 🪙 · +20 pt', coins: 15, week: 20, stars: 3, wins: 1, best: 1150 } },
  { name: 'daily of today, one helper', start: ['startDaily', TODAY], played: { rescued: true },
    earns: { screen: '+8 🪙 · +20 pt', coins: 13, week: 20, stars: 2, wins: 1, best: 1100 } },
  { name: 'daily of today, played again', start: ['startDaily', TODAY], save: { daily: { [TODAY]: 3 } },
    earns: { screen: '+0 🪙 · +0 pt', wins: 1, best: 1150 } },
  { name: 'daily of yesterday, caught up', start: ['startDaily', '2026-10-06'],
    earns: { screen: '+0 🪙 · +20 pt', coins: 5, week: 20, stars: 3, wins: 1, best: 1150 } },
  { name: 'daily that makes seven days in a row', start: ['startDaily', TODAY], save: { daily: Object.fromEntries(['01', '02', '03', '04', '05', '06'].map(d => ['2026-10-' + d, 3])) },
    earns: { screen: '+10 🪙 · +20 pt', coins: 50, week: 20, stars: 3, wins: 1, best: 1150 } },
  { name: 'a win that finishes daily tasks', start: ['startLevel', 23], save: { tasks: { date: TODAY, list: [task('levels', 3, 2), task('stars3', 2, 1), task('heart', 9)], chest: false } },
    earns: { screen: '+8 🪙 · +25 pt', coins: 12, week: 25, stars: 3, next: 1, wins: 1, row: 1, tasks: 2, best: 1150 } },
  { name: 'a win that reaches a week cup', start: ['startLevel', 23], weekPts: true,
    earns: { screen: '+23 🪙 · +25 pt', coins: 23, week: 25, stars: 3, next: 1, wins: 1, row: 1, best: 1150, cups: 1 } },
];

/* The main game: like a sunny win, also in the week race (one ladder a day for all routes: our choice of 1 Jan 2027, the owner still has to
   confirm it), the promise of a gold pair left out. Nothing in the game opens it yet, so the board is handed over here. */
const MAIN = { mainGame: { level: 43, stars: { 38: 2 }, pts: {} } };
CASES.push(
  { name: 'main game, PERFECT', start: ['startMain', 43], save: MAIN,
    earns: { screen: '+8 🪙 · +25 pt', coins: 8, week: 25, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
  { name: 'main game, a helper and the calm clock cost one star together', start: ['startMain', 43], save: MAIN, played: { usedHint: true, clock: { calm: true } },
    earns: { screen: '+6 🪙 · +25 pt', coins: 6, week: 25, stars: 2, next: 1, wins: 1, row: 1, best: 1100 } },
  { name: 'main game, played again', start: ['startMain', 38], save: MAIN,
    earns: { screen: '+4 🪙 · +0 pt', coins: 4, stars: 1, wins: 1, best: 1150 } },
  { name: 'main game, third win in a row: no gold pair is promised', start: ['startMain', 43], save: { ...MAIN, winStreak: 2 },
    earns: { screen: '+8 🪙 · +25 pt', coins: 13, week: 25, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
  // (13 coins, here and above: the prize for three wins in a row pays 5)
  { name: 'main game, the gold pair promised for a steep level stays', start: ['startMain', 43], save: { ...MAIN, winStreak: 3, momentumLevel: 23 },
    earns: { screen: '+8 🪙 · +25 pt', coins: 13, week: 25, stars: 3, next: 1, wins: 1, row: 1, gold: 'steep 23', best: 1150 } },
  { name: 'main game, the second win of the day: one ladder with steep and sunny', start: ['startMain', 43], save: MAIN, dayWins: 1,
    earns: { screen: '+8 🪙 · +15 pt', coins: 8, week: 15, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
  { name: 'steep, after six wins of the day in the main game', start: ['startLevel', 23], save: MAIN, dayWins: 6,
    earns: { screen: '+8 🪙 · +2 pt', coins: 8, week: 2, stars: 3, next: 1, wins: 1, row: 1, best: 1150 } },
);

const winCase = (p, c) => p.evaluate(async c => {
  localStorage.removeItem('omamj.cur');
  // (fullWeek: how many full wins this week, or with weekAgo the week before, still had)
  if (c.fullWeek != null) S.coinWeek = { id: Days.week(new Date(+gameNow() - (c.weekAgo ? 7 * 864e5 : 0))), wins: SHOP_RULES.coins.fullMainWinsPerWeek - c.fullWeek };
  if (c.weekPts) { WeekEconomy.ensureWeek(S); S.wk.pts = WeekEconomy.getCupGoalState(S).nextAt - 1; }
  if (c.dayWins) for (let i = 0; i < c.dayWins; i++) WeekEconomy.awardWin(S, { mode: 'level', fresh: true });
  if (c.start[0] === 'startMain') begin({ ...levelGame(16), level: c.start[1], key: 'M' + c.start[1], track: Routes.mainGame.track, main: 9 }); else __mj[c.start[0]](c.start[1]);
  for (let i = 0; i < 300 && !(__mj.G && !document.querySelector('#buildMsg') && (__mj.G.level === c.start[1] || __mj.G.date === c.start[1])); i++) await new Promise(r => setTimeout(r, 100));
  const G = __mj.G;
  Object.assign(G, { boardCoins: 4, score: 1000, elapsed: 60 }, c.played || {});
  const was = JSON.parse(JSON.stringify(S));
  win();
  const now = JSON.parse(JSON.stringify(S));
  for (let i = 0; i < 100 && !document.querySelector('.win-payout'); i++) await new Promise(r => setTimeout(r, 100));
  const el = document.querySelector('.win-payout');
  const cups = document.querySelectorAll('.win-cup').length, extra = !!document.querySelector('.win-mom');
  return { was, now, screen: el && el.textContent, cups, extra, score: G.score, said: !c.says || document.querySelector('#modalBox').innerText.includes(tx(c.says)) };
}, c);

/* What the win changed, in one flat list; what stayed the same is left out. */
const gains = ({ was, now, screen, cups, extra }, [start, key]) => {
  const stars = s => start === 'startDaily' ? s.daily[key] : start === 'startSun' ? s.sun.stars[key] : start === 'startMain' ? s.mainGame.stars[key] : Math.max(s.stars[key] || 0, s.stars['L' + key] || 0);
  const up = (a = 0, b = 0) => b - a;
  const list = {
    coins: up(was.coins, now.coins), week: up(was.wk && was.wk.pts, now.wk && now.wk.pts), stars: up(stars(was), stars(now)),
    next: start === 'startMain' ? up(was.mainGame.level, now.mainGame.level) : start === 'startSun' ? up(was.sun.level, now.sun.level) : up(was.level, now.level), wins: up((was.stats || {}).wins, (now.stats || {}).wins),
    row: up(was.winStreak, now.winStreak), gold: now.momentumLevel ? (now.momentumSun ? 'sunny ' : 'steep ') + now.momentumLevel : 0,
    tasks: now.tasks.list.filter(t => t.done).length, best: ((start === 'startDaily' ? now.dayPts : start === 'startSun' ? now.sun.pts : start === 'startMain' ? now.mainGame.pts : now.lvlPts) || {})[key] || 0,
    cups, extra: Number(extra),
  };
  return { screen, ...Object.fromEntries(Object.entries(list).filter(([, v]) => v)) };
};

module.exports = CASES.map(c => ({
  name: 'win earns: ' + c.name,
  async run(t) {
    const p = await t.phone({ state: { ...base(), ...(c.save || {}) } });
    const won = await winCase(p, c);
    t.eq(gains(won, c.start), c.earns, 'what the player gets'); t.ok(won.said, 'and the win screen says: ' + c.says);
  },
}));

/* Today's puzzle, begun in the evening and won after midnight, paid 0 coins: it had become "a puzzle of an earlier day" while the
   player sat at it (26 Dec 2026). The day it was begun counts, also when the app was closed in between; a day later no more. */
const NIGHT = [
  { name: 'won ten minutes after midnight', at: '2026-10-08T00:10:00', screen: '+10 🪙 · +20 pt' },
  { name: 'closed, and taken up again after midnight', at: '2026-10-08T00:10:00', shut: true, screen: '+10 🪙 · +20 pt' },
  { name: 'taken up again two days later', at: '2026-10-09T09:00:00', shut: true, screen: '+0 🪙 · +20 pt' },
  { name: 'begun again after midnight: a puzzle of an earlier day', at: '2026-10-08T00:10:00', anew: true, screen: '+0 🪙 · +20 pt' },
];
module.exports.push(...NIGHT.map(c => ({
  name: "win earns: yesterday's puzzle, " + c.name,
  async run(t) {
    const p = await t.phone({ state: base() });
    const ready = () => p.waitForFunction(day => __mj.G && __mj.G.date === day && !document.querySelector('#buildMsg'), TODAY);
    await p.evaluate(day => { localStorage.removeItem('omamj.cur'); __mj.startDaily(day); }, TODAY);
    await ready();
    await p.evaluate(() => { __mj.G.boardCoins = 4; saveCur(); });
    await p.clock.setFixedTime(new Date(c.at));
    if (c.shut) {
      await p.reload();
      await p.waitForFunction(() => window.__mjReady === true);
      await p.evaluate(day => __mj.startDaily(day), TODAY);
      await ready();
    }
    if (c.anew) { await p.evaluate(() => restart()); await ready(); }
    const got = await p.evaluate(async () => {
      Object.assign(__mj.G, { score: 1000, elapsed: 60 });
      win();
      for (let i = 0; i < 100 && !document.querySelector('.win-payout'); i++) await new Promise(r => setTimeout(r, 100));
      return document.querySelector('.win-payout').textContent;
    });
    t.eq(got, c.screen, 'coins and week points');
  },
})));
