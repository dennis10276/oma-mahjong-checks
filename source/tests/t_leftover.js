/* A level always ends, also with a tile that has no twin (owner, 21 Dec 2026, level 350 on 2.02.13: "it stays on dit kan
   niet meer misgaan screen", with one tile left in the tray). Levels 350 and 400 have one joker and one picture that only
   the joker can match (by design). Used on another picture: no auto-finish, and the try is lost with the reason. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const Hard = require('../www/hard');

// the end of a level: only the odd picture (and `pairs` pairs) still on the board; the joker stays only with keepJoker
const toTheEnd = (p, { pairs = 0, keepJoker = false } = {}) => p.evaluate(({ pairs, keepJoker }) => {
  const G = __mj.G, by = {};
  G.tiles.forEach((t, i) => (by[t.face] = by[t.face] || []).push(i));
  const joker = by[101][0]; delete by[101];
  const odd = Object.values(by).filter(a => a.length % 2).map(a => a[0]);
  // pairs that stand loose from everything that stays, so that each can be taken in any order
  const beside = (a, b) => ['above', 'left', 'right'].some(k => G.nb[k][a].includes(b) || G.nb[k][b].includes(a));
  const twos = [], stay = [...odd];
  for (const a of Object.values(by)) {
    if (twos.length === pairs) break;
    if (a.length % 2 || a.includes(G.clock.i)) continue;
    const two = a.slice(0, 2);
    if (beside(two[0], two[1]) || two.some(i => stay.some(j => beside(i, j)))) continue;
    twos.push(two); stay.push(...two);
  }
  const keep = new Set([...odd, ...twos.flat(), ...(keepJoker ? [joker] : [])]);
  G.tiles.forEach((t, i) => { if (!keep.has(i)) { G.alive[i] = 0; t.el.classList.add('hidden'); } });
  G.down.fill(0); G.ob = null;
  return { odd, twos, joker };
}, { pairs, keepJoker });
const won = p => p.waitForFunction(() => __mj.G.winSettled && document.querySelector('#wNext'), null, { timeout: 12000 }).then(() => true, () => false);
const end = p => p.evaluate(() => ({ tray: __mj.G.tray.length, level: __mj.S.level, banner: !!document.querySelector('#autoBanner.on') }));

module.exports = [
  ...[350, 400].map(lv => ({
    name: `level ${lv}: the joker used on another picture: no auto-finish, and the try ends with the reason`,
    async run(t, { startLevel, modal }) {
      const p = await t.phone({ state: { name: 'Daan', pid: 'test-left' + lv, level: lv } });
      await startLevel(p, lv);
      const { odd, twos } = await toTheEnd(p, { pairs: 3 });
      const tap = pair => p.evaluate(([a, b]) => { __mj.onTap(a); __mj.onTap(b); }, pair);
      await tap(twos[2]);
      await p.waitForFunction(() => !__mj.G.flights);
      t.eq(await p.evaluate(() => [!!__mj.G.autoFin, document.querySelectorAll('#autoBanner.on').length]), [false, 0], 'no promise that nothing can go wrong');
      await tap(twos[1]); await tap(twos[0]);
      await p.evaluate(i => __mj.onTap(i), odd[0]);
      await p.waitForSelector('#sRetry', { timeout: 8000 });
      t.ok((await modal(p)).text.includes('Deze steen past alleen bij de joker'), 'the pop-up says why');
      t.ok(await p.evaluate(() => document.querySelector('#modalBox').offsetHeight <= 320), 'a small pop-up (owner, 22 Dec 2026)');
      t.eq(await p.evaluate(() => [__mj.S.level, localStorage.getItem('omamj.cur')]), [lv, null], 'the try is lost and closed');
      await p.evaluate(() => document.querySelector('#sRetry').click());
      await p.waitForFunction(() => __mj.G.alive.every(Boolean) && !__mj.G.overShown);
    },
  })),
  {
    name: 'level 375 (every picture has a twin): the auto-finish still ends in a win after the joker was used',
    async run(t, { startLevel }) {
      const p = await t.phone({ state: { name: 'Daan', pid: 'test-left375', level: 375 } });
      await startLevel(p, 375);
      const { twos } = await toTheEnd(p, { pairs: 3 });
      await p.evaluate(([a, b]) => { __mj.onTap(a); __mj.onTap(b); }, twos[2]);
      t.ok(await won(p), 'the win screen comes');
      t.ok(await p.evaluate(() => __mj.G.autoFin), 'it was the auto-finish that played the end');
      t.eq(await end(p), { tray: 0, level: 376, banner: false }, 'won, the next level is open, the banner is gone');
    },
  },
  {
    name: 'a phone that is stuck with one tile in the tray and an empty board starts the level again, without a lost try',
    async run(t, { startLevel, sleep, modal }) {
      const p = await t.phone({ state: { name: 'Daan', pid: 'test-leftre', level: 350, winStreak: 2 } });
      await startLevel(p, 350);
      const { odd } = await toTheEnd(p);
      // the save as 2.02.13 left it: nothing on the board, the odd tile in the tray
      await p.evaluate(i => {
        document.querySelector('#btnHome').click();   // (saves the level, as closing the app does)
        const c = JSON.parse(localStorage.getItem('omamj.cur'));
        c.alive.fill(0); c.tray = [i]; localStorage.setItem('omamj.cur', JSON.stringify(c));
      }, odd[0]);
      await p.evaluate(() => __mj.startLevel(350));
      await sleep(1500);
      t.eq(await p.evaluate(() => ({ full: __mj.G.alive.every(Boolean), tray: __mj.G.tray.length, clock: __mj.G.mv, fails: __mj.S.fails.L350 || 0, losses: (__mj.S.stats || {}).losses || 0, streak: __mj.S.winStreak, level: __mj.S.level })),
        { full: true, tray: 0, clock: 0, fails: 0, losses: 0, streak: 2, level: 350 }, 'a full, fresh board and nothing counted as lost');
      t.ok(!((await modal(p)) || { buttons: [] }).buttons.includes('sRetry'), 'no loss pop-up');
    },
  },
  {
    name: 'the last picture and the joker tapped right after each other: both in the tray, the level still ends',
    async run(t, { startLevel }) {
      const p = await t.phone({ state: { name: 'Daan', pid: 'test-leftfast', level: 350 } });
      await startLevel(p, 350);
      const { odd, joker } = await toTheEnd(p, { keepJoker: true });
      await p.evaluate(([a, j]) => { __mj.onTap(a); __mj.onTap(j); }, [odd[0], joker]);
      t.ok(await won(p), 'the win screen comes');
      t.eq((await end(p)).level, 351, 'the win counts');
    },
  },
  {
    name: 'only levels with a single joker may have a picture without a twin, and never more than one',
    async run(t) {
      const read = (file, name) => vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../www', file), 'utf8') + ';' + name);
      const early = read('levels-early.js', 'EARLY_LEVELS'), before = global.HARD_LEVELS;
      const T = global.HARD_LEVELS = read('levels-hard.js', 'HARD_LEVELS');
      const bad = [];
      const check = (level, faces, joker) => {
        const n = new Map(); for (const f of faces) n.set(f, (n.get(f) || 0) + 1);
        const jokers = n.get(joker) || 0; n.delete(joker);
        const odd = [...n.values()].filter(k => k % 2).length;
        if (odd > (jokers === 1 ? 1 : 0)) bad.push(level);
      };
      try {
        early.levels.forEach((r, k) => { if (r) check(early.from + k, [...r[1]], '_'); });
        for (let level = T.from; level < T.from + T.levels.length; level++) check(level, Hard.get(level).faces, 101);
      } finally { global.HARD_LEVELS = before; }
      t.eq(bad, [], 'levels with a tile that cannot be matched');
    },
  },
];
