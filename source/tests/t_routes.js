/* The two routes (owner decision 2026-12-15, www/js/core/routes.js): ⛰️ the steep route (the levels
   everyone has) and 🌻 the sunny route (gentler levels made on the phone, no alarm clock), each with its own level.
   Spelen starts the steep route and the sunny one sits under it; in grandma mode the other way round. PERFECT counts
   the steep route only; points of both routes count; the ranking shows the higher level, with a 🌻 when it is sunny. */
'use strict';
const DAAN = { name: 'Daan', pid: 'test-daan', level: 5 };

const homeButtons = p => p.evaluate(() => ({
  play: document.querySelector('#playLabel').textContent.trim(), playSun: document.querySelector('#btnPlay').classList.contains('sun'),
  route: document.querySelector('#routeName').textContent.trim(), routeLabel: document.querySelector('#routeLabel').textContent.trim(),
}));

module.exports = [
  {
    name: 'routes: Spelen is the steep route, the sunny route is the tile beside it; a sunny win moves only the sunny route on',
    async run(t, { solve, sleep, closeModal }) {
      const p = await t.phone({ state: DAAN });
      await p.evaluate(() => __mj.show('home')); await sleep(300);
      t.eq(await homeButtons(p), { play: 'Level 5', playSun: false, route: 'Zonnig', routeLabel: '1' }, 'Spelen with the sunny tile beside it');
      await p.evaluate(() => { localStorage.removeItem('omamj.cur'); document.querySelector('#btnRoute').click(); });
      await p.waitForFunction(() => __mj.G && __mj.G.key === 'Z1', null, { timeout: 30000 }); await sleep(700); await closeModal(p);
      t.eq(await p.evaluate(() => [__mj.G.o.track, __mj.G.clock]), ['care', null], 'the sunny route: gentler levels, no clock');
      t.ok(await solve(p), 'sunny level 1 cleared');
      await sleep(800);
      t.eq(await p.evaluate(() => [__mj.S.level, __mj.S.sun.level, __mj.S.sun.stars[1] > 0, !!__mj.S.stars[1]]), [5, 2, true, false], 'the sunny route moved on, the steep one did not');
      t.eq(await p.evaluate(() => (document.querySelector('#wPerfect') || {}).textContent || ''), 'PERFECT! ✨', 'PERFECT after three stars on the sunny route too (the owner, 24 Dec 2026: "3 starts shows perfect"; before that only on steep)');
      t.ok(await p.evaluate(() => (document.querySelector('#wNext') || {}).textContent.includes('🌻 Level 2')), 'next: the next sunny level');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'routes: in grandma mode Spelen is the sunny route and the steep route is the tile beside it',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { name: 'OmaFenny', pid: 'test-oma', level: 30, sunV: undefined } });   // (her 30 levels become her sunny route)
      await p.evaluate(() => __mj.show('home')); await sleep(300);
      const h = await homeButtons(p);
      t.eq(h, { play: '🌻 Level 30', playSun: true, route: 'Steil', routeLabel: '1' }, 'her big button is the sunny route');
    },
  },
  {
    name: 'routes: once the sunny level passes the steep one, Spelen becomes the sunny route (and back)',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { ...DAAN, sun: { level: 9 } } });
      await p.evaluate(() => __mj.show('home')); await sleep(300);
      t.eq(await homeButtons(p), { play: '🌻 Level 9', playSun: true, route: 'Steil', routeLabel: '5' }, 'sunny 9 > steep 5: Spelen is sunny');
      await p.evaluate(() => { localStorage.removeItem('omamj.cur'); document.querySelector('#btnPlay').click(); });
      await p.waitForFunction(() => __mj.G && __mj.G.key === 'Z9', null, { timeout: 30000 });
      await p.evaluate(() => { __mj.S.level = 9; __mj.show('home'); }); await sleep(300);
      t.eq(await homeButtons(p), { play: 'Level 9', playSun: false, route: 'Zonnig', routeLabel: '9' }, 'equal: Spelen is steep again');
    },
  },
  {
    name: 'routes: the ranking shows the higher level with a 🌻, points of both routes count, the score carries sun',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: { 'test-ann': { name: 'Ann', avatar: '🦊', points: 500, level: 20, t: 1 } } });
      const p = await t.phone({ db, state: { ...DAAN, lvlPts: { 1: 100 }, sun: { level: 40, stars: { 1: 3 }, pts: { 1: 50, 2: 60 } } } });
      t.eq(await p.evaluate(() => [Routes.top(), Routes.main().sun, __mj.myPoints() >= 210]), [40, true, true], 'level 40 (sunny), points of both routes');
      await p.evaluate(() => __mj.pushScore()); await sleep(500);
      const sc = db.get('scores/test-daan');
      t.eq(sc && [sc.level, sc.sun], [40, true], 'the score: the higher level, marked sunny');
      await p.evaluate(() => { Rank.list = 'all'; __mj.show('ranking'); }); await sleep(800);
      const page = await p.evaluate(() => ({ salt: !!document.querySelector('.rk-salt'), me: document.querySelector('.rrow.me .rp').textContent }));
      t.ok(!page.salt, 'no line under the ranking: Deze week and All-time are the same height (owner, 25 Dec 2026)');
      t.ok(page.me.includes('🌻') && page.me.includes('40'), 'my row: 🌻 level 40', page);
      t.eq(await p.evaluate(() => Perfect.missing().length), 4, 'PERFECT looks at the steep route only');
    },
  },
  {
    name: 'routes: grandma doing well on the sunny route is asked once to try the steep route',
    async run(t, { sleep, modal }) {
      const p = await t.phone({ state: { name: 'OmaFenny', pid: 'test-oma', level: 1, sunV: 1, sun: { level: 52 } } });
      await p.evaluate(() => __mj.show('home')); await sleep(1300);
      const m = await modal(p);
      t.ok(m && m.buttons.includes('snYes'), 'the nudge', m);
      t.eq(await p.evaluate(() => __mj.S.sunNudge), 50, 'remembered');
      await p.evaluate(() => document.querySelector('#snNo').click()); await sleep(300);
      await p.evaluate(() => __mj.show('home')); await sleep(1300);
      t.eq(await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden')), true, 'not again until level 75');
    },
  },
  {
    name: 'routes: the levels screen switches between the routes',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { ...DAAN, sun: { level: 4, stars: { 1: 3, 2: 2 } } } });
      await p.evaluate(() => __mj.show('levels')); await sleep(300);
      t.eq(await p.evaluate(() => [document.querySelector('#lvRoute').hidden, document.querySelector('#levelGrid .current').textContent.trim()[0]]), [false, '5'], 'the route Spelen plays first (steep)');
      await p.evaluate(() => document.querySelector('#lvRoute [data-sun="1"]').click()); await sleep(300);
      t.eq(await p.evaluate(() => [document.querySelector('#levelsFilter').hidden, document.querySelector('#levelGrid .current').textContent.trim()[0]]), [true, '4'], 'the sunny route: its own levels, no PERFECT filter');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'routes: progress in the main game stays through load and save, and moves no screen, own level or week; its points are in the total, its stars and its level in what others see',
    async run(t) {
      const mainGame = { level: 300, stars: { 1: 3, 2: 3 }, pts: { 1: 999 }, strength: 5 }, state = { ...DAAN, lvlPts: { 1: 100 }, sun: { level: 3, stars: { 1: 2 }, pts: { 1: 50 }, careAt: {} } };
      const say = async more => {
        const p = await t.phone({ state: { ...state, ...more } });
        await p.evaluate(() => __mj.show('home'));
        const home = await homeButtons(p), r = await p.evaluate(() => { save(); const { t, ...line } = ScoreCard.make(); return { all: [Routes.top(), totalStars(), myPoints(), myWeekPts()], line, main: JSON.parse(localStorage.getItem('omamj.v1')).mainGame }; });
        t.eq(p.errors, [], 'no page errors');
        return { home, ...r };
      };
      const without = await say({}), withIt = await say({ mainGame });
      t.eq([without.main, withIt.main], [undefined, mainGame], 'kept as it was; not written when there is none');
      const [top, stars, points, week] = without.all;
      t.eq({ ...withIt, main: 0 }, { ...without, main: 0, all: [top, stars, points + 999, week], line: { ...without.line, points: points + 999, stars: without.line.stars + 6, level: 300, stLv: state.level, zLv: 3, sun: null } },
        'the total is higher by its points, the stars others see by its stars, and they see its level as the highest of the three; everything else is the same');
    },
  },
  {
    name: 'routes: a main game board won or lost moves only the main game, and nothing around it takes it for steep or sunny',
    async run(t, { sleep, closeModal }) {
      const state = { ...DAAN, level: 23, stars: { 20: 2 }, lvlPts: { 20: 9 }, sun: { level: 13, stars: { 12: 2 }, pts: { 12: 5 }, careAt: {} }, sunV: 1, mainGame: { level: 40, stars: {}, pts: {} },
        seen: { all: 1 } };
      const p = await t.phone({ state });
      const start = async level => {
        await p.evaluate(level => { closeModal(); localStorage.removeItem('omamj.cur'); begin({ ...levelGame(16), level, key: 'M' + level, track: Routes.mainGame.track, main: 9 }); }, level);
        await p.waitForFunction(l => __mj.G && __mj.G.key === 'M' + l && !document.querySelector('#buildMsg'), level, { timeout: 30000 }); await sleep(400); await closeModal(p);
      };
      const others = () => p.evaluate(() => ({ level: S.level, stars: S.stars, pts: S.lvlPts, sun: S.sun, points: myPoints(), week: myWeekPts() }));

      // the levels on hold are steep ones (rules.js levelBlocked)
      await p.evaluate(() => { RULES.levels.blockedFrom = 30; });
      await start(40);
      const was = await others();
      const said = await p.evaluate(() => {
        S.fails[G.key] = 9; S.steepTry = { n: 0 };
        const r = { exits: exitsDue(), steep: onSteep(), chip: (S.winStreak = 4, winsChip(), document.querySelectorAll('.rows-chip').length) };
        S.winStreak = 0; delete S.steepTry; delete S.fails[G.key];
        return r;
      });
      t.eq(said, { exits: false, steep: false, chip: 0 }, 'no way out to sunny, no nudge, no row of steep wins');

      // lost, and again
      await p.evaluate(() => { restart(); });
      await p.waitForFunction(() => __mj.G && __mj.G.attempt === 2 && !document.querySelector('#buildMsg'), null, { timeout: 30000 }); await sleep(400); await closeModal(p);
      t.eq(await p.evaluate(() => [__mj.G.key, S.mainGame, S.fails.M40]), ['M40', { level: 40, stars: {}, pts: {} }, 1], 'a lost board: the same main level again, nothing changed');
      t.eq(await others(), was, 'and nothing on steep and sunny');

      // won
      const won = await p.evaluate(() => {
        let review = 0; window.remindAfterWin = () => { review++; return null; }; window.chalOn = () => true;
        Object.assign(G, { boardCoins: 0, score: 1000, elapsed: 60, usedHint: false, usedShuffle: false, rescued: false });
        S.chalDay = undefined; win();
        return { main: S.mainGame, chal: S.chalPend || null, review };
      });
      t.eq(won, { main: { level: 41, stars: { 40: 3 }, pts: { 40: 1150 } }, chal: null, review: 0 }, 'won: the main game goes a level on; no challenge of a steep board, and no store review');
      t.eq(await others(), { ...was, points: was.points + 1150, week: was.week + 25 }, 'steep and sunny stay; the total grows by the points of this win, the week by the first win of the day');
      await p.waitForSelector('#wNext', { timeout: 20000 });
      const label = await p.evaluate(() => document.querySelector('#wNext').textContent);
      t.eq(label.trim(), '🏠 Menu', 'the main game is off for this player: the button promises no level 41, and has no sign of the other two');

      // a new version waits: the save says which route it goes on with; opening that board is for later, so home, never steep or sunny 41
      const kept = await p.evaluate(() => {
        const open = window.openNewVersion; updateReady = true; window.openNewVersion = () => {};
        WinOnward.go({ next: { level: 41, sun: false, key: 'M41' }, first: [] }, 'next'); window.openNewVersion = open;
        const a = S.afterUpdate; delete S.afterUpdate; updateReady = false; save();
        startRoute(Routes.of(a), a.level);
        return { ...a, old: [{ level: 5, sun: true }, { level: 5 }].map(o => Routes.of(o).letter) };
      });
      t.eq([kept.level, kept.key, kept.old], [41, 'M41', ['Z', 'L']], 'kept for after the update; what an older version kept still opens its route');
      await sleep(500);
      t.eq(await p.evaluate(() => [curScreen, ['L41', 'Z41'].includes(__mj.G?.key)]), ['home', false], 'nothing else opens in its place');
      t.eq(p.errors, [], 'no page errors');
    },
  },
];
