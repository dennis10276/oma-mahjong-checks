/* The helpers of the main game (features/main_help): one hint, one shuffle, one undo and a fresh deal. Off for everybody, and no screen uses
   them yet: the test switches RULES.mainHelp.on on, and stands in for the screen that offers help at a loss. */
'use strict';
const lib = require('./lib.js'), { FakeDB, sleep, closeModal } = lib;
const Play = require('../www/js/core/play.js'), HelpRules = require('../www/js/features/main_help/help_rules.js'), Layouts = require('../www/layouts.js'), Judge = require('../www/js/core/judge.js');
const LIMITS = { looks: 500, all: 8000, orders: 15 }, JOKER = Play.JOKER;

// tiles beside each other, or [x, z] to lie on one another
const row = (faces, { at, ...o } = {}) => { return Play.start({ tiles: faces.map((_, i) => ({ x: at ? at[i][0] : i * 4, y: 0, z: at ? at[i][1] : 0 })), faces, ...o }); };
// two pairs under the four single ones: taking 0 to 3 fills the tray
const trap = o => row([1, 2, 3, 4, 1, 2, 3, 4], { at: [[0, 1], [4, 1], [8, 1], [12, 1], [0, 0], [4, 0], [8, 0], [12, 0]], ...o });

const STATE = { name: 'Daan', pid: 'test-main-help', level: 40, sunV: 1, sunSeen: true, econV: 2, sun: { level: 204, stars: {}, pts: {}, careAt: {} } };
async function open(t, step, on = true) {
  const db = new FakeDB({ plays: { 'test-cfg-main-help': { a: { k: 'cfg', t: 5, newBoards: step + '/204' } } } });
  const p = Object.assign(await t.phone({ db, state: STATE }), { db });
  await p.evaluate(async on => { await loadPlayerCfg(); RULES.mainHelp.on = on; window.asked = []; if (on) MainHelp.atLoss(o => asked.push(o)); }, on);
  await start(p); return p;
}
async function start(p) {
  await p.evaluate(() => { closeModal(); if (curScreen !== 'home') show('home'); __mj.startSun(204); });
  await ready(p);
}
async function ready(p) {
  await p.waitForFunction(() => !document.querySelector('#buildMsg') && G && G.level === 204 && !G.done && !G.introducing, null, { timeout: 30000 });
  await sleep(900); await closeModal(p);
}
// taps, one after the other
async function tap(p, taps) { for (const i of taps) { await p.evaluate(i => __mj.onTap(i), i); await p.waitForFunction(() => G.flights === 0, null, { timeout: 5000 }); } }
// a careless way to play on from here that loses, at least `least` taps long
const badWay = (p, least = 6) => p.evaluate(least => {
  for (let seed = 1; seed < 400; seed++) {
    const r = Layouts.rng(seed), s = Judge.copy(G), taps = [];
    while (!Play.end(s)) {
      const free = s.tiles.map((_, i) => i).filter(i => s.alive[i] && Play.open(s, i) && Play.look(s, i).kind !== 'full'); if (!free.length) break;
      const i = free[Math.floor(r() * free.length)]; taps.push(i); Play.tap(s, i);
    }
    if (taps.length >= least && Play.end(s) && Play.end(s) !== 'won') return taps;
  }
}, least);
const board = p => p.evaluate(() => JSON.stringify({ ...HelpRules.keep(G), c: G.clock && G.clock.n }));
const lost = async p => { await p.waitForFunction(() => asked.length || G.logged, null, { timeout: 20000 }); return p.evaluate(() => ({ asked: asked.map(a => a.offers), logged: !!G.logged })); };

module.exports = [
  {
    name: 'main help: undo goes back to the last moment that could still be won', cpu: true,
    run(t) {
      const s = trap(), k = HelpRules.keep(s), list = HelpRules.follow(s, k, [0, 1, 2, 3]);
      t.eq(Play.end(list[4].s), 'full', 'the four single ones fill the tray');
      t.eq(HelpRules.back(list, LIMITS), { at: 3 }, 'one tap back');
      t.eq(HelpRules.back(list.slice(0, 4), LIMITS), { why: 'still_ok' }, 'nothing to undo');
      const c = trap({ clock: { i: 7, n: 9 } }), late = HelpRules.follow(c, HelpRules.keep(c), [0, 1, 2, 3]), none = { looks: 0, all: 0 };
      t.eq([HelpRules.back(late, none), HelpRules.back(late, none, true)], [{ why: 'unsure' }, { at: 0 }], 'no time to look: only a board as dealt is certain');
      t.eq(HelpRules.follow(s, k, [0, 4, 1]).map(x => x.pairs), [0, 0, 1, 1], 'the pairs so far');
      t.eq(HelpRules.keep(s), k, 'the board itself is not touched');
    },
  },
  {
    name: 'main help: ice, locks, a joker, a turned-over tile and the clock go back with undo', cpu: true,
    run(t) {
      // 0 and 1 melt the ice of 2 beside them; 4 and 5 are the keys of the lock on 6; 8 is a joker; 10 lies face down; the clock lies on 11
      const s = row([1, 1, 2, 2, 3, 3, 4, 4, JOKER, JOKER, 5, 5], { at: [0, 4, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42].map(x => [x, 0]), down: [10], ob: { need: { 2: 1 }, locks: [6], keys: [4, 5] }, clock: { i: 11, n: 12 } });
      const see = q => ({ alive: q.alive.join(''), down: q.down.join(''), tray: [...q.tray], peek: q.peek, ice: q.ob.left[2], open: q.ob.unlocked, clock: Play.clockLeft(q), faces: q.tiles.map(x => x.face).join() });
      const taps = [0, 1, 4, 5, 3, 8, 10, 10, 11], q = Judge.copy(s), was = [see(q)]; for (const i of taps) { Play.tap(q, i); was.push(see(q)); }
      t.ok(was[0].ice === 1 && was[2].ice === 0 && !was[3].open && was[4].open && was[7].peek === 10 && was[0].clock - was[9].clock >= 8, 'all of them changed on the way', was);
      const list = HelpRules.follow(s, JSON.parse(JSON.stringify(HelpRules.keep(s))), taps);
      t.eq(list.map(x => see(x.s)), was, 'every moment as it was, also from a saved board');
    },
  },
  {
    name: 'main help: a hint keeps the board winnable, and says when it is too late', cpu: true,
    run(t) {
      const s = trap(); for (const i of [0, 1, 2]) Play.tap(s, i);
      const h = HelpRules.hint(s, LIMITS); t.ok(h.tiles && [4, 5, 6].includes(h.tiles[0]), 'a twin of what waits, not the fourth single one', h);
      Play.tap(s, 3); t.eq(HelpRules.hint(s, LIMITS), { why: 'too_late' }, 'a full tray');
      const c = row([1, 1, 2, 2], { clock: { i: 2, n: 1 } });
      t.eq(HelpRules.hint(c, LIMITS).tiles[0], 2, 'the clock tile first when it must');
    },
  },
  {
    name: 'main help: a shuffle moves only ordinary pictures and gives a board that can be won', cpu: true,
    run(t) {
      let n = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const s = row([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, JOKER, JOKER], { clock: { i: 2, n: 9 } }); Play.tap(s, 0);
        const was = s.tiles.map(x => x.face), x = HelpRules.shuffle(s, new Set([4, 5]), Layouts.rng(seed), LIMITS); if (!x.faces) continue; n++;
        t.eq([0, 2, 4, 5, 10, 11].map(i => x.faces[i]), [0, 2, 4, 5, 10, 11].map(i => was[i]), 'tray, clock, gold and jokers stay');
        t.eq([...x.faces].sort(), [...was].sort(), 'the same pictures');
        t.ok(x.faces.some((f, i) => f !== was[i]), 'something moved');
        t.eq(s.tiles.map(x => x.face), was, 'the board itself is not touched');
      }
      t.eq(n, 20, 'every time');
      t.eq(HelpRules.shuffle(row([1, 1]), new Set(), Layouts.rng(1), LIMITS), { why: 'no_way' }, 'one kind left: nothing to shuffle');
    },
  },
  {
    name: 'main help: switched off it does nothing, also at a loss',
    async run(t) {
      const p = await open(t, 11, false);
      t.eq(await p.evaluate(() => [RULES.mainHelp.on, MainHelp.on(), ...['hint', 'shuffle', 'back', 'fresh'].map(MainHelp.can)]), [false, false, 'off', 'off', 'off', 'off'], 'off');
      await p.evaluate(() => MainHelp.atLoss(o => asked.push(o)));
      await tap(p, await badWay(p));
      t.eq(await lost(p), { asked: [], logged: true }, 'a loss is a loss at once');
      t.ok(!('mh' in await p.evaluate(() => JSON.parse(JSON.stringify(packBoard())))), 'nothing more in the saved board');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'main help: also on a board of the main game, with its own strength; never on steep',
    async run(t) {
      const can = async cfg => {
        const p = await t.phone({ db: new FakeDB({ plays: { 'test-cfg-main-help': { a: { k: 'cfg', t: 5, ...cfg } } } }), state: STATE });
        await p.evaluate(async () => { await loadPlayerCfg(); RULES.mainHelp.on = true; closeModal(); show('home'); startRoute(Routes.mainGame); });
        await p.waitForFunction(() => G && !G.done && !G.introducing && curScreen === 'game' && !document.querySelector('#buildMsg'), null, { timeout: 30000 }); await sleep(900); await closeModal(p);
        const main = await p.evaluate(() => [G.key, G.o.main, MainHelp.can('hint'), MainHelp.can('shuffle'), MainHelp.can('back')]);
        // (the same game, as steep would have it)
        const steep = await p.evaluate(() => { const o = G.o; G.o = { ...o, key: 'L90' }; const r = MainHelp.can('hint'); G.o = o; return r; });
        t.eq(p.errors, [], 'no errors'); return [...main, steep];
      };
      t.eq(await can({ mainGame: '100' }), ['M100', 7, null, null, null, 'off'], 'step 7 is strength 3: all three helpers');
      t.eq(await can({ mainGame: '90', strength: 4 }), ['M90', 11, 'strength', 'strength', null, 'off'], 'step 11 is strength 4: undo only');
    },
  },
  {
    name: 'main help: on a board of the main game a fresh deal is the easier step that the loss gives, and there is none on the lowest step',
    async run(t) {
      const lose = async p => { await lib.fillTray(p); await p.waitForFunction(() => G.logged, null, { timeout: 20000 }); await sleep(900); };
      const p = await t.phone({ db: new FakeDB({ plays: { 'test-cfg-main-help': { a: { k: 'cfg', t: 5, mainGame: '90', strength: 4 } } } }), state: STATE });
      await p.evaluate(async () => { await loadPlayerCfg(); RULES.mainHelp.on = true; closeModal(); show('home'); startRoute(Routes.mainGame); });
      await p.waitForFunction(() => G && !G.done && !G.introducing && curScreen === 'game' && !document.querySelector('#buildMsg'), null, { timeout: 30000 }); await sleep(900); await closeModal(p);
      await lose(p); t.eq(await p.evaluate(() => MainHelp.can('fresh')), 'too_soon', 'one loss');
      await p.evaluate(() => { S.fails[G.key] = 2; });
      const was = await p.evaluate(() => G.o.main); t.eq(await p.evaluate(() => MainHelp.can('fresh')), null, 'two losses with nearly all tiles left');
      t.eq(await p.evaluate(() => { closeModal(); return MainHelp.fresh(); }), { ok: true }, 'taken');
      await p.waitForFunction(() => G && !G.done && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
      t.ok(await p.evaluate(() => G.o.main) < was, 'an easier step');
      await p.evaluate(() => { NEW_BOARDS.forEach(b => { if (b.l === 90) for (const s in b.b) if (+s < G.o.main) delete b.b[s]; }); });   // (now it is the lowest there is)
      await sleep(500); await closeModal(p); await lose(p); await p.evaluate(() => { S.fails[G.key] = 2; });
      t.eq([await p.evaluate(() => MainHelp.can('fresh')), p.errors], ['no_gentler', []], 'nothing easier');
    },
  },
  {
    name: 'main help: with the calm clock the star is gone already, so a helper does not ask for it again',
    async run(t) {
      for (const calm of [false, true]) {
        const p = await open(t, 9);
        await p.evaluate(calm => { G.clock = { i: G.tiles.length - 1, n: 99, ...(calm && { calm: 1 }) }; MainHelp.tap('hint'); }, calm);
        t.eq(await p.evaluate(() => [!!document.querySelector('#hYes'), Board.help().hint, WinEarnings.stars(G)]), calm ? [false, true, 2] : [true, false, 3], calm ? 'calm clock: the hint comes at once, still one star' : 'ordinary clock: asked first');
      }
    },
  },
  {
    name: 'main help: hint, undo at a loss, and the saved board',
    async run(t) {
      const p = await open(t, 9);
      const h = await p.evaluate(() => { RULES.playNotes.on = true; const h = MainHelp.hint(); h.noted = PlayNotes.end().tn; RULES.playNotes.on = false; return h; }), lit = () => p.evaluate(() => [...document.querySelectorAll('#board .hint')].length);
      t.ok(h.tiles && h.tiles.length, 'a hint', h); t.eq(await lit(), h.tiles.length, 'its tiles are lit'); t.eq(h.noted, 1, 'and noted as a tip');
      t.eq(await p.evaluate(() => [MainHelp.can('hint'), MainHelp.hint(), WinEarnings.stars(G)]), ['used', { why: 'used' }, 2], 'once in a try, for one star');
      await tap(p, h.tiles); t.eq(await lit(), 0, 'taken: the light is out');
      const way = await badWay(p); await tap(p, way.slice(0, -1));
      const before = await board(p);
      await p.evaluate(() => { saveCur(); G.done = true; }); await start(p);
      t.eq(await board(p), before, 'closed and opened: the same board');
      await tap(p, way.slice(-1));
      const l = await lost(p); t.ok(!l.logged && l.asked[0].includes('back'), 'the loss waits for the screen', l);
      const fails = await p.evaluate(() => S.fails[G.key] || 0);
      t.eq(await p.evaluate(() => MainHelp.back()), { ok: true }, 'undo');
      const now = await p.evaluate(() => ({ win: Judge.create(G, { looks: 60000 }).win(Judge.copy(G)), end: Play.end(G), busy: G.busy, tiles: document.querySelectorAll('#tray .tmini').length === G.tray.length,
        stars: WinEarnings.stars(G), can: MainHelp.can('back'), again: G.again, fails: S.fails[G.key] || 0, logged: !!G.logged }));
      t.eq({ ...now, again: 0 }, { win: 1, end: null, busy: false, tiles: true, stars: 2, can: 'used', again: 0, fails, logged: false }, 'the same try goes on, winnable, still one star');
      // the pairs that lie there again count once
      const s0 = await p.evaluate(() => { Board.jump(Judge.copy(G), 1 - G.again); Object.assign(G, { flow: 4, flowPaid: false }); saveCur(); return [G.score, S.matches, G.boardCoins]; });
      const pair = await p.evaluate(() => { const s = Judge.copy(G), j = Judge.create(s, { looks: 60000 }), out = []; while (!out.done) { const x = j.next(s); for (const i of x.taps) { out.push(i); if (Play.tap(s, i).kind === 'pair') return out; } } });
      await tap(p, pair); await sleep(300);
      t.eq(await p.evaluate(() => [G.score, S.matches, G.boardCoins, G.flowPaid, G.again]), [...s0, false, 0], 'a pair made again earns nothing, no spark coin either');
      // the fifth calm pair in a row is worth a coin, but not for a pair she already had; also when the joker makes it (then onMatch asks for the flow itself)
      const spark = again => p.evaluate(again => { const keep = [G.tray, G.flow, G.flowPaid, G.again, G.boardCoins]; Object.assign(G, { tray: [], flow: 4, flowPaid: false, again }); const was = G.boardCoins; onMatch({ x: 99, y: 99 }, 1, false); const r = [G.flowPaid, G.boardCoins > was]; [G.tray, G.flow, G.flowPaid, G.again, G.boardCoins] = keep; return r; }, again);
      const flow = await p.evaluate(() => !RULES.wholeScreen.on); t.eq(await spark(0), [flow, flow], 'a new pair: the coin (the full screen game has no Flow)'); t.eq(await spark(1), [false, false], 'a pair made again: no coin');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'main help: shuffle at a loss, refusing, and a fresh deal after the second loss',
    async run(t) {
      const p = await open(t, 9);
      await tap(p, await badWay(p)); let l = await lost(p);
      t.ok(l.asked[0].includes('shuffle'), 'shuffle is offered', l);
      t.eq(await p.evaluate(() => MainHelp.shuffle()), { ok: true }, 'shuffle');
      t.eq(await p.evaluate(() => [Judge.create(G, { looks: 60000 }).win(Judge.copy(G)), G.tray.length, MainHelp.can('shuffle'), WinEarnings.stars(G), G.logged ? 1 : 0]), [1, 3, 'used', 2, 0], 'winnable, with three in the tray');
      t.ok(await p.evaluate(() => G.tiles.every((x, i) => !G.alive[i] || G.down[i] || x.el.innerHTML.includes(Tiles.faceHTML(S.theme, x.face).slice(0, 40)))), 'the pictures on screen are the new ones');
      // home before the offer comes: nothing opens there, and the same loss waits when she comes back
      const bad = await badWay(p, 1); await tap(p, bad.slice(0, -1)); await p.evaluate(() => { asked.length = 0; });
      await p.evaluate(i => __mj.onTap(i), bad[bad.length - 1]); await p.waitForFunction(() => Board.own('mainHelp').held, null, { timeout: 5000 });
      await p.evaluate(() => show('home')); await sleep(1500);
      t.eq(await p.evaluate(() => [curScreen, asked.length, !!document.querySelector('#modal:not(.hidden) #sRetry')]), ['home', 0, false], 'home stays quiet');
      await start(p); l = await lost(p); t.ok(!l.logged && l.asked.length === 1, 'back in the level: the offer', l);
      // refuse: a loss as always
      await p.evaluate(() => asked[0].refuse()); await p.waitForSelector('#modal:not(.hidden)', { timeout: 5000 });
      t.eq(await p.evaluate(() => [!!G.logged, S.fails[G.key], MainHelp.can('fresh')]), [true, 1, 'too_soon'], 'refused: one loss');
      // the second loss
      await p.evaluate(() => { closeModal(); asked.length = 0; restart(); }); await ready(p);
      const first = await p.evaluate(() => G.o.fresh.s);
      await tap(p, await badWay(p)); await lost(p); await p.evaluate(() => { if (asked[0]) asked[0].refuse(); }); await sleep(900);
      t.eq(await p.evaluate(() => MainHelp.can('fresh')), null, 'now a fresh deal can be had');
      await p.evaluate(() => { closeModal(); MainHelp.fresh(); }); await ready(p);
      const s = await p.evaluate(() => [G.o.fresh.s, S.nb.at[204].s, G.logged ? 1 : 0, MainHelp.can('shuffle')]);
      t.eq(s, [first - 1, first - 1, 0, null], 'one step gentler, a new try with its helpers');
      await p.evaluate(() => flushLog()); await sleep(500);
      const ev = p.db.plays(STATE.pid).filter(e => e.k === 'start' || e.k === 'end');
      t.eq(await p.evaluate(ev => NewBoards.replay(ev).at[204].s, ev), first - 1, 'and read back from the play log');
      t.eq(p.errors, [], 'no page errors');
    },
  },
];
