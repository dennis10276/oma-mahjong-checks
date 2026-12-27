/* The size of a board (the owner, 27 Dec 2026: "the level is fixed and each phone makes tiles bigger or smaller", "max 8 rows",
   5 layers): the daily puzzle stays inside the limit from its own day on. And a level 1-50 or 52 that gets one board for everyone
   (levels-early.js) shows that board on every phone, while who was in the middle of the old one finishes that very board. */
'use strict';
const L = require('../www/layouts.js');
const span = (tiles, k) => (Math.max(...tiles.map(t => t[k])) - Math.min(...tiles.map(t => t[k]))) / 2 + 1;
const tooBig = tiles => span(tiles, 'x') > 6 || span(tiles, 'y') > 8 || Math.max(...tiles.map(t => t.z)) > 4;
const sum = list => list.reduce((h, t) => (h * 31 + t.x * 7 + t.y * 13 + t.z * 17) | 0, 7);
const day = i => +new Date(Date.UTC(2026, 11, 28 + i)).toISOString().slice(0, 10).replace(/-/g, '');
const boardOf = p => p.evaluate(() => ({ key: G.key, tiles: G.tiles.map(t => [t.x, t.y, t.z, t.face].join()) }));

// the table of ready-made levels as it was until 27 December 2026 (from level 51), and as it is now
const outOfTable = () => { window.NOW = { ...EARLY_LEVELS }; EARLY_LEVELS.levels = NOW.levels.slice(50); EARLY_LEVELS.from = 51; };
const intoTable = () => Object.assign(EARLY_LEVELS, NOW);

module.exports = [
  { name: 'start boards: the daily puzzle keeps its board until 18 January 2027 and stays inside the limit from then on', async run(t) {
    const before = [], after = [];
    for (let i = 0; i < 400; i++) (day(i) < L.DAILY_LIMIT_FROM ? before : after).push(L.forDate(day(i), 1.6).tiles);
    t.eq([before.length, before.reduce((h, b) => (h * 33 + sum(b)) | 0, 5)], [21, -867143495], 'the days before are as every version makes them');
    t.eq(after.filter(tooBig).length, 0, 'none is too big');
    t.eq(after.filter(b => Math.max(...b.map(x => x.z)) < 2).length, 0, 'and none is flat');
    t.ok(new Set(after.map(sum)).size >= after.length - 3, 'nearly every day another pile (one came back in a year before, too)', new Set(after.map(sum)).size);
  } },
  { name: 'start boards: level 30 is the same on a small and a tall phone, as it stands in the table', async run(t) {
    const got = [];
    for (const size of [[360, 640], [412, 915]]) {
      const p = await t.phone({ state: { level: 30 }, size });
      await p.evaluate(() => startLevel(30)); got.push([await p.evaluate(() => innerHeight), await boardOf(p), await p.evaluate(() => { const d = Hard.unpack(30, EARLY_LEVELS.levels[30 - EARLY_LEVELS.from]); return d.tiles.map((x, i) => [...x, d.faces[i]].join()); })]); t.eq(p.errors, [], 'no errors');
    }
    t.ok(got[0][0] !== got[1][0], 'two different screens', got.map(g => g[0]));
    t.eq(got[0][1], got[1][1], 'one board'); t.eq(got[0][1].tiles, got[0][2], 'the one of the table');
  } },
  { name: 'start boards: who was in the middle of level 30 finishes that very board, and a new try after it is the new one', async run(t) {
    const p = await t.phone({ state: { level: 30 } }); await p.evaluate(outOfTable);
    // the board as it is without the table: for this screen
    const old = await p.evaluate(() => {
      startLevel(30);
      const free = G.tiles.map((_, i) => i).filter(i => G.alive[i] && !G.down[i] && canTake(i)); __mj.onTap(free[0]);
      return G.tiles.map(t => [t.x, t.y, t.z, t.face].join());
    });
    await p.waitForFunction(() => G.flights === 0); await p.evaluate(() => show('home')); await p.evaluate(intoTable);
    const open = async () => { await p.evaluate(() => { closeModal(); show('home'); startLevel(30); }); return p.evaluate(() => ({ tiles: G.tiles.map(t => [t.x, t.y, t.z, t.face].join()), left: G.alive.reduce((a, b) => a + b, 0), n: G.tiles.length })); };
    const again = await open(); t.eq(again.tiles, old, 'the same board'); t.eq(again.left, again.n - 1, 'with the one tile gone');
    t.eq((await open()).tiles, old, 'and once more: it was kept as the old kind');
    await p.evaluate(() => { show('home'); dropBoard('L30'); });
    const fresh = await open(), want = await p.evaluate(() => Hard.earlySpec(30).tiles.map(t => [t.x, t.y, t.z].join()));
    t.eq(fresh.tiles.map(s => s.split(',').slice(0, 3).join()), want, 'without a half-played board: the new one');
    t.eq(p.errors, [], 'no errors');
  } },
  { name: 'start boards: "Opnieuw" in the middle of the old level 30 gives the new one', async run(t) {
    const p = await t.phone({ state: { level: 30 } }); await p.evaluate(outOfTable);
    await p.evaluate(() => { startLevel(30); G.mv = 2; saveCur(); show('home'); }); await p.evaluate(intoTable);
    await p.evaluate(() => startLevel(30)); t.eq(await p.evaluate(() => [G.mv, G.o.oldPile]), [2, true], 'first the old board goes on');
    const got = await p.evaluate(() => { restart(); return [G.mv, G.tiles.map(t => [t.x, t.y, t.z].join()), Hard.earlySpec(30).tiles.map(t => [t.x, t.y, t.z].join())]; });
    t.eq(got[0], 0, 'a new try'); t.eq(got[1], got[2], 'on the board of the table'); t.eq(p.errors, [], 'no errors');
  } },
  { name: 'start boards: a half-played board resumes only when its level still has that same board', async run(t) {
    const p = await t.phone({ state: { level: 80, seenSp: { clock: 1, clockMoves: 1, ice: 1, lock: 1, gold: 1, joker: 1 } } });
    // [level or day, the version its saved board has, how many moves are left of it when it opens again]
    const day = '2027-01-19', before = '2027-01-10';
    for (const [what, hv, moves] of [[72, 7, 0], [73, null, 0], [74, 7, 0], [75, 7, 2], [79, null, 2], [62, 'e3', 0], [63, 'e3', 2], [64, 'e3', 2], [68, 'e3', 2], [day, null, 0], [before, null, 2]]) {
      const got = await p.evaluate(([what, hv]) => {
        const open = () => begin(typeof what === 'string' ? dailyGame(what) : levelGame(what));
        localStorage.removeItem(CUR); open(); G.mv = 2; saveCur(); open(); const now = G.mv;
        G.mv = 2; saveCur(); const c = JSON.parse(localStorage.getItem(CUR)); c.hv = hv; localStorage.setItem(CUR, JSON.stringify(c));
        open(); return [now, G.mv];
      }, [what, hv]);
      t.eq(got, [2, moves], `${what}: today's board resumes, one of version ${hv} ${moves ? 'too' : 'starts again'}`);
    }
    t.eq(p.errors, [], 'no errors');
  } },
];
