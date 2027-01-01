/* features/ranking/ranking.js: the front desk of "Ranking" (places, the week, the times of the day, being here). The table puts the old
   lines that stood in the rest of the game beside the question that took their place. */
'use strict';

// [where it stood, the old line, the new question]
const OLD = [
  ['the list of the week (win, invite, reminder)', `ranking(undefined, 'week')`, `Ranking.rows('week')`],
  ['the same, with the points of this win', `ranking(500, 'week')`, `Ranking.rows('week', 500)`],
  ['the list of all time', `ranking(undefined, 'all')`, `Ranking.rows()`],
  ['my place on the badge (home)', `'#' + myRank(undefined, 'week')`, `'#' + Ranking.place()`],
  ['everybody I know (hearts, daily)', `everyone()`, `Ranking.people()`],
  ['the same by level (challenge, shop)', `everyone().sort(byLevel)`, `Ranking.peopleByLevel()`],
  ['is there anybody else', `hasFamilyList()`, `Ranking.hasOthers()`],
  ['one player (card, block, report)', `[famEntry('pBob'), famEntry('pDaan')]`, `[Ranking.person('pBob'), Ranking.person('pDaan')]`],
  ['myself', `myEntry()`, `Ranking.me()`],
  ['my points', `myPoints()`, `Ranking.points()`],
  ['the world is on (invite, families)', `rankWorld()`, `Ranking.showsWorld()`],
  ['the week is on (picture of the ranking)', `rankMode === 'week'`, `Ranking.showsWeek()`],
  ['which week (tasks, reminder)', `[weekInfo().id, weekInfo(new Date(2026, 8, day)).id]`, `[Ranking.week().id, Ranking.week(new Date(2026, 8, day)).id]`],
  ['the next cup (home)', `(ensureWeek(), WeekEconomy.getCupGoalState(S))`, `Ranking.cupGoal()`],
  ['its name', `cupName((ensureWeek(), WeekEconomy.getCupGoalState(S)).nextTier)`, `Ranking.cupName(Ranking.cupGoal().nextTier)`],
  ['points on the button of the daily', `WeekEconomy.dailyCounts(WeekEconomy.ensureWeek(S), date) ? WeekEconomy.dailyPt() : null`, `Ranking.dailyPoints(date)`],
  ['my places before a win', `placeNow()`, `Ranking.before()`],
  ['and after it', `placeSince({ rankBefore: 3, wkBefore: 10 }, 500)`, `Ranking.after({ rankBefore: 3, wkBefore: 10 }, 500)`],
  ['the family on the win pop-up', `famHTML('week', ranking(500, 'week'), 'x', true, true, 0, 3)`, `Ranking.familyHTML('week', Ranking.rows('week', 500), 'x', true, true, 0, 3)`],
  ['who played today (home, daily)', `dayTimeList()`, `Ranking.dayTimes()`],
  ['how many of the others (home)', `dayOthers()`, `Ranking.dayOthers()`],
  ['the fastest (home)', `dayTimeFastest()`, `Ranking.dayFastest()`],
  ['who was first on which day (daily)', `dayResults()`, `Ranking.dayResults()`],
  ['that day on the page', `dayResultsHTML(date, 'day', '2026-10')`, `Ranking.dayResultsHTML(date, 'day', '2026-10')`],
  ['the medals', `dayMedals([day, 1, 0])`, `Ranking.dayMedals([day, 1, 0])`],
  ['the times on an old card (old_save)', `({ secs: DayTime.secsOn(theCard, todayKey(), todayKey()), days: DayTime.hist(theCard.dH, todayKey()), late: DayTime.histLate(theCard.dH, todayKey()) })`, `Ranking.dayFromCard(theCard, todayKey())`],
  ['two phones, one box of days (restore)', `DayResults.mergeBoxes(S.dayRes, DayResults.write({ [date]: [['pAnn'], [], []] }))`, `Ranking.mergeDays(S.dayRes, DayResults.write({ [date]: [['pAnn'], [], []] }))`],
  ['who shows PERFECT (home, trophies)', `Player.part('perfect') || (Routes.steep.level > RULES.perfect.from && !Perfect.missing().length)`, `Perfect.mine()`],
];

module.exports = [
  {
    name: 'the front desk of the ranking: the same answer as each old line, alone and in a family, on every scope, page and day',
    async run(t) {
      const p = await t.phone({ state: { pid: 'pAnn', name: 'Ann', level: 40 } });
      const got = await p.evaluate(old => {
        const out = [], seen = {}, now = Date.now(), today = todayKey(), wk = weekInfo().id, ago = d => StreakCalc.addDays(today, -d); let n = 0;
        const one = (name, level, wkPts, s, dH) => ({ name, avatar: '🐢', level, points: level * 100, t: now, wk, wkPts, wkV: 2, ...(s ? { daily: today, dT: `${today}:${s}` } : {}), ...(dH ? { dH } : {}) });
        const fam = members => ({ c1: { name: 'Familie Jansen', owner: 'pAnn', kind: 'founder', cap: 8, n: 4, t: 1, pass: { until: now + 9e9 }, members: { 'pAnn': one('Ann', 40, 0), ...members } } });
        const code = `${ago(1).slice(5).replace('-', '')}:64`;
        const has = { alone: {}, two: fam({ 'pBob': one('Bob', 9, 90) }), more: fam({ 'pBob': one('Bob', 9, 90, 59, code), 'pDaan': one('Daan', 80, 700, 254), 'pSanne': one('Sanne', 41, 0, 0, code) }) };
        RULES.circles.on = true;
        for (const [what, list] of Object.entries(has)) for (const scope of ['', 'fam', 'world']) for (const mode of ['week', 'all']) for (const level of [2, 40, 90]) for (const day of [1, 9]) {
          Fam.set({ list, at: now }); S.circleCur = list.c1 ? 'c1' : ''; S.rankScope = scope; rankMode = mode;
          S.level = level; S.stars = Object.fromEntries(Array.from({ length: level - 1 }, (_, i) => [i + 1, 3]));
          S.bonusPts = day * 10; S.dayT = day === 1 ? { d: today, f: 100, k: 0 } : null; S.dayRes = day === 1 ? undefined : DayResults.write({ [ago(2)]: [['pBob'], ['pAnn'], []] });
          S.wk = undefined; ensureWeek(); if (day === 9) for (let i = 0; i < 40; i++) WeekEconomy.awardWin(S, { mode: 'level', fresh: true });
          window.date = ago(day); window.day = day; window.theCard = { dT: `${today}:${40 + day}`, dH: day === 1 ? code : '' };
          n++;
          for (const [name, was, is] of old) {
            const f = src => { try { return JSON.stringify(new Function(`return (${src});`)()) ?? 'undefined'; } catch (e) { return 'threw ' + e.message; } }, a = f(was), b = f(is);
            (seen[name] ??= new Set()).add(a);
            if ((a !== b || a.startsWith('threw')) && out.length < 20) out.push(`${name} [${what}, ${scope}, ${mode}, level ${level}]: was ${a.slice(0, 200)}, is ${b.slice(0, 200)}`);
          }
        }
        return { out, n, dull: Object.keys(seen).filter(k => seen[k].size < 2) };
      }, OLD);
      t.eq(got.out, [], 'no answer changed');
      t.eq(got.dull, [], 'every question has more than one answer in this table');
      t.eq(got.n, 3 * 3 * 2 * 3 * 2, 'every case was tried');
    },
  },
  {
    name: 'the front desk of the ranking: each line goes to its own work, with what was given, also when that work was replaced later',
    async run(t) {
      const p = await t.phone({ state: { pid: 'pAnn', name: 'Ann', level: 40 } });
      const got = await p.evaluate(() => {
        const R = Ranking, log = [], say = [], can = {};
        const lines = [
          ['bindRankingNavigation', () => R.start()], ['renderRanking', () => R.draw(true), true], ['rankVisitStart', () => R.opened('home'), 'home'], ['rankVisitEnd', () => R.left('game'), 'game'],
          ['checkLastWeek', () => R.lookLastWeek()], ['checkAskedWeek', () => R.askAgain()], ['takeLastWeek', () => R.takeLastWeek()], ['clockLearned', () => R.clockLearned()],
          ['dayTimeFresh', () => R.freshDay()], ['dayTimeWon', () => R.dayWon()], ['dayTimeHTML', () => R.dayHTML({ now: 9 }, 'd1'), { now: 9 }, 'd1'], ['dayTimeMineText', () => R.myDayText('d1', 9), 'd1', 9],
          ['dayPassed', () => R.dayPassed({ now: 9 }, 'd1'), { now: 9 }, 'd1'], ['checkDayPlace', () => R.lookDayPlace()], ['dayPlaceBusy', () => R.dayPlaceBusy()], ['takeDayPlace', () => R.takeDayPlace()],
          ['dayPlaceDone', () => R.dayPlaceDone({ a: 1 }, 'd1'), { a: 1 }, 'd1'], ['fetchOnline', () => R.read()], ['fetchWorld', () => R.readWorld()], ['pushScore', () => R.send()], ['presenceBeat', () => R.beat()],
          ['updatePresence', () => R.here(false), false], ['checkPassed', () => R.checkPassed()], ['notePassedBaseline', () => R.passedSoFar(), false],
          ['famView', () => R.familyRows('box', 4, true), 'box', 4, true], ['animateFamClimb', () => R.climb('box', [3, 1], 'done', 'ready'), 'box', [3, 1], 'done', 'ready'],
          ['showClimb', () => R.showClimb(3, 1, 'then', 'week'), 3, 1, 'then', 'week'],
        ];
        const silent = ['bindRankingNavigation', 'renderRanking', 'rankVisitStart', 'rankVisitEnd', 'checkLastWeek', 'checkAskedWeek', 'clockLearned', 'dayTimeFresh', 'dayPassed', 'checkDayPlace', 'dayPlaceDone', 'presenceBeat', 'updatePresence', 'checkPassed', 'notePassedBaseline', 'showClimb'];
        for (const [name, ask, ...given] of lines) {
          can[name] = typeof window[name]; const was = window[name], calls = [];
          window[name] = (...v) => { calls.push(v); return name; };
          const back = ask(); window[name] = was;
          log.push([name, calls]); say.push([name, [given]]);
          if (back !== (silent.includes(name) ? undefined : name)) can[name] = 'gave back ' + back;
        }
        return { log, say, odd: Object.entries(can).filter(([, v]) => v !== 'function') };
      });
      t.eq(got.log, got.say, 'each to its own work');
      t.eq(got.odd, [], 'and its answer comes back');
    },
  },
  {
    name: 'the front desk of the ranking: a win counts once, a missed win gives only its points, and the page keeps what was picked',
    async run(t) {
      const p = await t.phone({ state: { pid: 'pAnn', name: 'Ann', level: 40 } });
      const got = await p.evaluate(() => {
        const win = { mode: 'level', fresh: true };
        S.wk = undefined; const plain = WeekEconomy.awardWin(S, win);
        S.wk = undefined; const now = Ranking.won(win), after = JSON.stringify(S.wk);
        S.wk = undefined; Ranking.addMissedWin(win); const missed = JSON.stringify(S.wk);
        Ranking.keep([{ id: 'pBob' }]); const kept = localStorage.getItem(LB_CACHE); Ranking.forget();
        Ranking.look('world'); const world = S.rankScope; rankMode = 'all'; Ranking.toFamilyWeek();
        S.lastWeek = { id: '2026-09-28' }; lastWeekRead = null; const waits = Ranking.lastWeekReady(); lastWeekRead = { id: '2026-09-28', ready: true, rows: [] }; const ready = [waits, Ranking.lastWeekReady()]; S.lastWeek = null; lastWeekRead = null;
        rankVisit = null; rankCard = null; Ranking.heartSent(); Ranking.pieceSeen();   // (no page and no card open: nothing to count)
        rankVisit = { hearts: 1 }; rankCard = { pieces: 4 }; Ranking.heartSent(); Ranking.pieceSeen();
        const counted = [rankVisit.hearts, rankCard.pieces]; rankVisit = null; rankCard = null;
        return { now, want: { coins: plain.cupCoins, points: plain.ptAdded, cups: plain.unlockedCups }, pt: plain.ptAdded, same: after === missed, kept, gone: localStorage.getItem(LB_CACHE), world, scope: S.rankScope, mode: rankMode, counted, ready };
      });
      t.eq(got.now, got.want, 'the coins, the points and the cups of a win');
      t.ok(got.pt > 0, 'a win gives points');
      t.eq(got.same, true, 'the week is the same after both');
      t.eq([got.kept, got.gone], ['[{"id":"pBob"}]', null], 'the rows are kept, and forgotten');
      t.eq([got.world, got.scope, got.mode], ['world', 'fam', 'week'], 'what was picked, and back to the week of the family');
      t.eq(got.ready, [false, true], 'last week waits for its answer');
      t.eq(got.counted, [2, 5], 'a heart and a piece are counted');
    },
  },
];
