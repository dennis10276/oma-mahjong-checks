'use strict';
/* The page of a player who gets the new main game boards: which board, which step of 15, why, and board by board (the owner, 2026-12-29:
   "I want to see it on the dashboard that he's playing those games ... on what strength he currently is, 1 to 15, and why").
   site/dash/main-game.js counts by a copy of the game's rules and shares: the first two tests fail when the game's own move.
   New boards in the game: `node source/tests/t_dash_main_game.js --write`, then `node source/tools/dash_marks.js`. Made-up players only. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = path.join(__dirname, '../site/dash/main-game.js'), GAME = path.join(__dirname, '../www/js/features/new_boards');
const game = () => {
  const c = vm.createContext({ Board: { on() {} } }), read = f => fs.readFileSync(path.join(GAME, f), 'utf8');
  vm.runInContext(read('boards.js') + '\n' + read('new_boards.js') + '\nglobalThis.out = { NewBoards, NEW_BOARDS };', c);
  return c.out;
};
const shares = () => Object.fromEntries(game().NEW_BOARDS.map(b => [b.l, Array.from({ length: 9 }, (_, i) => (b.b[i + 7] || [])[6] || 0)]));
if (require.main === module) {
  if (process.argv[2] !== '--write') throw new Error('to fill the shares: --write');
  const text = Object.entries(shares()).map(([l, a]) => `${l}: [${a}]`).join(', ').replace(/(.{100,}?\],) /g, '$1\n    ');
  fs.writeFileSync(FILE, fs.readFileSync(FILE, 'utf8').replace(/\/\* SHARE \*\/[\s\S]*?\/\* \/SHARE \*\//, () => `/* SHARE */ const SHARE = {\n    ${text} }; /* /SHARE */`));
}
const DashMain = require(FILE), T0 = new Date(2026, 11, 17, 12).getTime();

// tries: [level, board, step, result, tiles left, more]; every try is a start and an end
const log = list => list.flatMap(([lv, b, s, r, left = 40, more = {}], i) => {
  const same = { lv, z: 1, m: 'l', nb: `${b}-${s}`, aid: 'a' + i, at: 1 }, { ck, ...end } = more;
  return [{ ...same, k: 'start', t: T0 + i * 2e5, n: 80, ...(ck ? { ck } : {}) }, ...(r ? [{ ...same, k: 'end', t: T0 + i * 2e5 + 9e4, r, n: 80, left: r === 'win' ? 0 : left, dur: 90, ...end }] : [])];
});

module.exports = [
  {
    name: 'dashboard main game: the rules and the shares per board are those of the game',
    async run(t) {
      t.eq(JSON.stringify(DashMain.RULE), JSON.stringify(game().NewBoards.RULE), 'the same numbers in the rules');
      t.eq(JSON.stringify(DashMain.SHARE), JSON.stringify(shares()), 'the same shares; new boards: node source/tests/t_dash_main_game.js --write');
    },
  },
  {
    name: 'dashboard main game: counts the step like the game, over many made-up players',
    async run(t) {
      const { NewBoards, NEW_BOARDS } = game();
      let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const seen = new Set(); let bad = '';
      for (let who = 0; who < 60 && !bad; who++) {
        const skill = rnd(), list = []; let step = 7 + Math.floor(rnd() * 9);
        for (let i = 0; i < 25 && !bad; i++) {
          for (let n = 0, won = false; n < 12 && !won; n++) {
            const nb = NewBoards.replay(log(list)), s = nb && nb.at[261 + i] ? nb.at[261 + i].s : step;
            const x = rnd(), r = x < skill ? 'win' : x > .95 ? 'restart' : 'stuck', left = Math.floor(rnd() * 81);
            list.push([261 + i, NEW_BOARDS[i].l, s, r, left, rnd() < .15 ? { h: true } : {}]); won = r === 'win';
          }
          const g = NewBoards.replay(log(list)), d = DashMain.build(log(list));
          for (const k of ['step', 'run', 'clean', 'low']) if (Math.abs((g[k] || 0) - d[k]) > 1e-9) bad = `player ${who}, level ${i}: ${k} is ${g[k]} in the game and ${d[k]} here`;
          if (g.at[261 + i].s !== d.levels[i].s) bad = `player ${who}, level ${i}: the step inside the level`;
          if (d.levels[i].after) seen.add(d.levels[i].after.move);
          step = g.step;
        }
      }
      t.eq(bad, '', 'the same step, row and count for a step back');
      t.eq([...seen].sort().join(), '-1,0,1', 'steps up, back and none all came by');
    },
  },
  {
    name: 'dashboard main game: says why, tells the first tries with a clock apart, and nothing for who has no such boards',
    async run(t) {
      t.eq([DashMain.build([]), DashMain.brief([{ k: 'start', t: 1, z: 1, lv: 5 }])], [null, ''], 'an ordinary player: nothing');
      const up = DashMain.build(log([[261, 90, 10, 'win', 0, { ck: 12 }], [262, 91, 10, 'stuck', 30], [262, 91, 10, 'win'], [263, 92, 10, 'win'], [264, 93, 11, 'win']]));
      t.eq([up.step, up.moved.b, up.moved.after.move, up.run, up.sure, up.here], [11, 92, 1, 1, true, true], 'three in a row: a step up, and one won there');
      const why = DashMain.reasons(up).join(' ');
      t.ok(/hoofdspel 92 \(zonnig 263\): omhoog naar 11: 3 op rij gehaald, 2 in één keer/.test(why), 'why he stands there: ' + why);
      t.ok(/Nog 2 levels op rij halen, dan stap 12 \(4 moeilijk\)/.test(why), 'what is needed next: ' + why);
      t.eq(DashMain.build(log([[261, 90, 10, 'win'], [262, 91, 12, 'win']])).sure, false, 'the log says another step than counted: it says so');
      const back = DashMain.build([...log([[261, 90, 10, 'win']]), { k: 'start', t: T0 + 9e6, z: 1, lv: 262 }]);
      t.eq(back.here, false, 'an ordinary sunny level again');
      const tagged = DashMain.tag([...log([[261, 90, 10]]), { k: 'hint', t: T0 + 5, z: 1, lv: 261 }, { k: 'hint', t: T0 + 6, lv: 261 }]);
      t.eq(tagged.slice(-2).map(e => e.nb || ''), ['90-10', ''], 'a hint gets the board of its try, a steep level with that number does not');
    },
  },
  {
    name: 'dashboard main game: the live page names the board too',
    async run(t) {
      const LiveStats = require('../site/dash/live/stats.js'), now = Date.now();
      const main = { k: 'start', t: now - 6e4, z: 1, lv: 264, nb: '93-11', n: 80 }, sunny = { k: 'start', t: now - 6e4, z: 1, lv: 12, n: 60 };
      const s = LiveStats.summarize({ scores: { pA: { name: 'Ann', level: 40, zLv: 264, ts: now }, pB: { name: 'Bob', level: 3, zLv: 12, ts: now } }, recent: { pA: { a: main }, pB: { b: sunny } } }, now);
      t.eq(['Ann', 'Bob'].map(n => s.people.find(p => p.name === n).mainBoard), [93, 0], 'only who plays such a board');
      t.ok(/Hoofdspel 93 \(zonnig 264\)/.test(JSON.stringify(LiveStats.describeEvent(main))), 'and the line in the feed', LiveStats.describeEvent(main));
      const own = { k: 'end', r: 'win', t: now, ml: 7, mg: 9 }, o = LiveStats.summarize({ scores: { pA: { name: 'Ann', stLv: 4, zLv: 9, ts: now } }, recent: { pA: { a: own } } }, now).people[0];
      t.eq([LiveStats.describeEvent(own).title, o.steepLv, o.sunLv, o.mainBoard], ['Hoofdspel 7 gewonnen', 4, 9, 0], 'a level of the main game itself (ml) has its name and moves no route');
    },
  },
  {
    name: 'dashboard main game: the page shows the step, the reason and every board, also on a phone',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const ev = log([[261, 90, 10, 'win', 0, { ck: 12 }], [262, 91, 10, 'stuck', 30], [262, 91, 10, 'win'], [263, 92, 10, 'win'], [264, 93, 11, 'stuck', 60, { ck: 9 }], [264, 93, 10]])
        .map((e, i) => ['-e' + String(i).padStart(4, '0'), { v: '2.03', dev: 'android', ses: 's1', ...e, t: e.t - T0 + Date.now() - 36e5 }]);
      const db = new FakeDB({ scores: { pA: { name: 'Speler A', level: 12, ts: Date.now() }, pB: { name: 'Speler B', level: 3, ts: Date.now() } },
        plays: { pA: Object.fromEntries(ev), pB: { '-b1': { k: 'end', t: Date.now() - 1e6, lv: 3, r: 'win', dur: 60, at: 1, n: 60, left: 0 } } } });
      for (const width of [392, 1280]) {
        const ctx = await browser.newContext({ viewport: { width, height: 900 } }); await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(String(e)));
        await p.goto(site.url + 'dash/#pA'); await p.waitForSelector('.mg');
        t.eq(await p.locator('.mg-step b').innerText(), '11', 'the step in big');
        t.ok(/Nu bij hoofdspel 93 \(zonnig 264\)/.test(await p.locator('.mg').innerText()), 'the main game board, with the number the player sees');
        t.eq(await p.locator('.mg-tbl tbody tr').count(), 4, 'every board a row');
        t.ok(/stap 11 · wekker · niet gehaald, 60 over · 1:30/.test(await p.locator('.mg-tbl tbody tr').first().innerText()), 'the try with its step and clock');
        t.ok(/Hoofdspel, stap 11/.test(await p.locator('#ranking').textContent()), 'and in the ranking');
        t.ok(/Hoofdspel 93 \(zonnig 264\)/.test(await p.locator('#tbl').textContent()), 'the list of levels names the board too');
        t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing sticks out at ' + width);
        await p.goto(site.url + 'dash/#pB'); await p.reload(); await p.waitForFunction(() => /Speler B/.test(document.querySelector('#name').textContent));
        t.eq(await p.locator('.mg').count(), 0, 'a player without these boards: nothing'); t.eq(errors, [], 'no errors');
        await ctx.close();
      }
    },
  },
];
