/* The rules of play without a screen (js/core/play.js): each kind of tap and each end, the fast search of core/ways.js held to
   them, and the level on the screen making the same moves. */
'use strict';
const L = require('../www/layouts.js'), Play = require('../www/js/core/play.js'), Ways = require('../www/js/core/ways.js'), J = Play.JOKER;
// tiles beside each other with room between them (all free), or stacked: 'x,z'
const row = n => Array.from({ length: n }, (_, i) => ({ x: 4 * i, y: 0, z: 0 }));
const game = (faces, o = {}) => Play.start({ tiles: o.tiles || row(faces.length), faces, ...o });
const taps = (s, ...list) => list.map(i => Play.tap(s, i).kind);
const copy = s => ({ ...s, alive: s.alive.slice(), down: s.down.slice(), tray: s.tray.slice(), ob: s.ob && { ...s.ob, left: { ...s.ob.left } } });
const pile = (r, W, H) => { const tiles = []; for (let z = 0; z < 3; z++) for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (!z || r() < .6) tiles.push({ x: 2 * x + z % 2, y: 2 * y + z % 2, z }); tiles.length = Math.min(14, tiles.length - tiles.length % 2); return tiles; };

module.exports = [
  { name: 'play rules: every kind of tap', cpu: true, run(t) {
    let s = game([1, 2, 1, 2]);
    t.eq([taps(s, 0, 1, 2, 3), Play.end(s), s.mv], [['tray', 'tray', 'pair', 'pair'], 'won', 4], 'a pair goes when its twin waits');
    s = game([1, 1], { tiles: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }] });
    t.eq([taps(s, 0), s.mv, taps(s, 1, 0), Play.end(s)], [['covered'], 0, ['tray', 'pair'], 'won'], 'a covered tile stays');
    s = game([1, 2, 1, 2], { down: [0, 1] });
    t.eq([taps(s, 0, 1), s.peek], [['flip', 'flip'], 1], 'one face-down tile open at a time');
    t.eq([taps(s, 3, 2, 0), [...s.down], s.tray, Play.end(s)], [['peek', 'tray', 'pair'], [0, 0, 0, 0], [], 'won'], 'the open one goes with its twin without the tray; with its twin waiting it needs no turning');
    s = game([1, 1, 2, 3, 4, 5], { down: [0] });
    t.eq([taps(s, 2, 3, 4, 0, 1), Play.end(s)], [['tray', 'tray', 'tray', 'flip', 'peek'], null], 'also with three waiting');
    t.eq([taps(s, 5), Play.end(s)], [['tray'], 'full'], 'a fourth without a twin: lost');
    s = game([1, 2, 2, 3], { ob: { need: { 1: 1 } } }); s.inb = [[], [0], [], []];
    t.eq([taps(s, 1, 0, 1), s.ob.left[1]], [['ice', 'tray', 'tray'], 0], 'ice melts when a tile beside it leaves');
    s = game([1, 1, 2, 2], { ob: { locks: [2], keys: [0, 1] } });
    t.eq([taps(s, 2, 0, 2, 1, 2, 3), Play.end(s)], [['lock', 'tray', 'lock', 'pair', 'tray', 'pair'], 'won'], 'a lock opens when both keys are gone');
  } },
  { name: 'play rules: the joker', cpu: true, run(t) {
    let s = game([1, 1, 2, 2, J, J]);
    t.eq([taps(s, 0, 4), [...s.alive], s.tray], [['tray', 'joker'], [0, 0, 1, 1, 0, 1], []], 'it takes the waiting picture and its twin');
    t.eq([taps(s, 5, 2), Play.end(s)], [['tray', 'joker'], 'won'], 'waiting, it takes the next picture');
    t.eq(taps(game([J, J]), 0, 1), ['tray', 'pair'], 'two jokers are a pair');
    s = game([J]); t.eq([taps(s, 0), Play.end(s)], [['last'], 'won'], 'as the very last tile it ends the level');
    s = game([1, 2, J, 1, 2], { tiles: [{ x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }, { x: 12, y: 0, z: 0 }, { x: 16, y: 0, z: 0 }], ob: { need: { 4: 1 } } });
    t.eq([taps(s, 0, 1, 2), s.tray], [['tray', 'tray', 'joker'], [0]], 'of two waiting it takes the one whose twin cannot be taken');
  } },
  { name: 'play rules: the ends, and a tile put back', cpu: true, run(t) {
    let s = game([1, 2, 1, 2], { clock: { i: 3, n: 2 } });
    t.eq([taps(s, 0), Play.end(s), taps(s, 1), Play.end(s)], [['tray'], null, ['tray'], 'clock'], 'the clock');
    s = game([1, 2, 1, 2], { clock: { i: 1, n: 2 } });
    t.eq([taps(s, 0, 1), Play.end(s)], [['tray', 'tray'], null], 'its tile off in the last move: saved');
    Play.putBack(s, 1); t.eq([[...s.alive], s.tray, s.clock, s.mv], [[0, 1, 1, 1], [0], null, 2], 'put back: a plain tile, and the move stays counted');
    Play.putBack(s, 1); t.eq([[...s.alive], s.tray], [[0, 1, 1, 1], [0]], 'a second time does nothing');
    const ends = ob => Play.end(game([1, 1], { ob }));
    t.eq([ends({ need: { 0: 1, 1: 1 } }), ends({ need: { 0: 1 }, locks: [1], keys: [0] }), ends({ locks: [0, 1], keys: [0, 1] }), ends({ need: { 0: 1 } })], ['ice', 'both', 'lock', null], 'nothing can be taken any more');
    s = game([1]); taps(s, 0); t.eq(Play.end(s), 'lone', 'a picture nobody can take');
    s = game([J, 3], {}); s.tiles[1].face = J; taps(s, 0); s.alive[1] = 0; t.eq(Play.end(s), 'joker', 'a joker left waiting takes what is left');
  } },
  { name: 'play rules: what ways.js calls winning is winning by these rules, and nothing else is', cpu: true, run(t) {
    const wrong = [], seen = { good: 0, bad: 0, joker: 0, peek: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      const r = L.rng(seed * 7919), tiles = pile(r, 2 + seed % 2, 2), n = tiles.length, kinds = Math.max(2, Math.ceil(n / 3)), pf = Array.from({ length: n / 2 }, (_, i) => i % kinds);
      if (seed % 3 === 0) pf[pf.length - 1] = J;
      const faces = L.shuffleArr(r, [...pf, ...pf]), down = tiles.map((_, i) => i).filter(() => r() < .25), near = L.iceNeighbors(tiles), i0 = Math.floor(r() * n);
      const ob = seed % 2 && near[i0].length && faces[i0] !== J ? { need: { [i0]: 1 }, locks: [], keys: [] } : { need: {}, locks: [], keys: [] };
      const w = Ways.create({ tiles, faces, ob }), known = new Map();
      // every tap there is, by the rules of the game (turning a tile over is free: the turned tile is part of the position)
      const wins = s => {
        const e = Play.end(s); if (e) return e === 'won' || e === 'joker';
        const key = s.alive.join('') + s.tray.map(i => faces[i]) + '|' + s.peek; if (known.has(key)) return known.get(key);
        known.set(key, false);   // (turning back and forth brings nothing)
        const yes = tiles.some((_, i) => s.alive[i] && Play.open(s, i) && tapWins(s, i)); known.set(key, yes); return yes;
      };
      const after = (s, i) => { const q = copy(s), m = Play.tap(q, i); seen.peek += m.kind === 'peek'; seen.joker += m.kind === 'joker'; return [q, m]; };
      const tapWins = (s, i) => { const [q, m] = after(s, i); if (m.kind !== 'flip') return wins(q); return tiles.some((_, j) => s.alive[j] && Play.open(q, j) && (!s.down[j] || j === i || faces[j] === faces[i]) && Play.look(q, j).kind !== 'flip' && wins(after(q, j)[0])); };
      const s = game(faces, { tiles, down, ob });
      for (let k = 0; k < 40 && !Play.end(s); k++) {
        const a = w.look({ alive: s.alive, down: s.down, tray: s.tray.map(i => faces[i]) });
        if (a.win !== wins(copy(s))) wrong.push(`board ${seed} after ${s.mv} tiles, waiting ${s.tray.map(i => faces[i])}: ways.js says ${a.win}`);
        seen[a.win ? 'good' : 'bad']++;
        const open = tiles.map((_, i) => i).filter(i => s.alive[i] && Play.open(s, i)); Play.tap(s, open[Math.floor(r() * open.length)]);
      }
    }
    t.eq(wrong.slice(0, 3), [], 'wrong answers'); t.ok(seen.good > 300 && seen.bad > 50 && seen.joker > 50 && seen.peek > 50, 'enough of everything: ' + JSON.stringify(seen));
  } },
  { name: 'play rules: the level on the screen makes exactly these moves', async run(t, { startLevel }) {
    const p = await t.phone({ state: { name: 'Daan', pid: 'test-daan', level: 60, toolsSeen: true } }), kinds = new Set(), ends = new Set();
    for (const [level, seed] of [[12, 1], [33, 2], [48, 3], [350, 4]]) {
      await startLevel(p, level);
      const r = await p.evaluate(async seed => {
        const g = G, rnd = Layouts.rng(seed), now = s => JSON.stringify([[...s.alive], [...s.down], s.peek, s.tray, s.mv, s.ob && [s.ob.left, s.ob.unlocked]]), kinds = [];
        const s = Play.start({ tiles: g.tiles, faces: g.tiles.map(t => t.face), down: [...g.down.keys()].filter(i => g.down[i]), ob: g.ob && { ...g.ob, locks: [...g.ob.locks] }, clock: g.clock });
        if (now(s) !== now(g)) return { wrong: 'the start' };
        let path = seed < 4 ? __mj.solveNow(80000) : null;
        for (let k = 0; k < 600 && !Play.end(s); k++) {
          // the solver's way to a win with other taps in between, or (level 350) any tap, the joker as soon as it can
          const left = g.tiles.map((_, i) => i).filter(i => g.alive[i]), any = left[Math.floor(rnd() * left.length)];
          while (path && path.length && !g.alive[path[0]]) path.shift();
          const jo = left.find(i => faceOf(i) === JOKER && canTake(i) && g.tray.length), fit = left.find(i => canTake(i) && trayHas(faceOf(i)));
          const i = path ? (rnd() < .3 && !canTake(any) ? any : g.peek === path[0] && g.tray.length === 3 && path[1] !== undefined && faceOf(path[1]) === faceOf(path[0]) ? path[1] : path[0]) : jo ?? fit ?? any;
          if (i === undefined) return { wrong: 'no way forward' };
          const m = Play.tap(s, i); onTap(i, true); kinds.push(m.kind);
          if (now(s) !== now(g)) return { wrong: `tap ${k} (${m.kind})`, rules: now(s), game: now(g) };
          await new Promise(r => setTimeout(r, 15));
        }
        await new Promise(r => setTimeout(r, 900));
        return { kinds, end: Play.end(s), over: !!g.overShown, done: !!g.done, blocked: g.blocked };
      }, seed);
      t.ok(!r.wrong, `level ${level}: the same board after every tap`, r);
      (r.kinds || []).forEach(k => kinds.add(k)); ends.add(r.end);
      t.ok(r.end === 'won' || r.end === 'joker' ? r.done : r.end ? r.over : true, `level ${level}: the same end`, r);
    }
    t.ok(['covered', 'flip', 'pair', 'tray', 'joker'].every(k => kinds.has(k)) && ends.has('won'), 'enough kinds of taps and a win', [[...kinds], [...ends]]);
    t.eq(p.errors, [], 'no errors');
  } },
];
