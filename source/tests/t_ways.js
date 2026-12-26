/* Every next move that can still win (js/core/ways.js), against trying every tap there is, by the rules of the game written
   out once more here. (The solver of layouts.js skips ways when a picture lies there more than twice: its "no" is no proof.) */
'use strict';
const L = require('../www/layouts.js'), Ways = require('../www/js/core/ways.js'), J = 101;

// a small board with everything on it: pictures that lie there twice or more often, face-down tiles, ice, a lock with its keys, two jokers
function small(seed) {
  const r = L.rng(seed * 977), W = 2 + Math.floor(r() * 3), H = 2 + Math.floor(r() * 2), tiles = [];
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) tiles.push({ x: 2 * x, y: 2 * y, z: 0 });
  for (let z = 1; z < 4; z++) for (let x = 0; x < W - 1; x++) for (let y = 0; y < H - 1; y++) if (r() < .75) tiles.push(z % 2 ? { x: 2 * x + 1, y: 2 * y + 1, z } : { x: 2 * x, y: 2 * y, z });
  tiles.length = Math.min(16, tiles.length - tiles.length % 2); const n = tiles.length, pairs = n / 2, kinds = Math.max(2, Math.round(pairs * (.5 + .5 * r()))), pf = Array.from({ length: pairs }, (_, i) => i % kinds);
  const twice = pf.filter(f => pf.filter(x => x === f).length === 1), faces = L.shuffleArr(r, [...pf, ...pf]).map(f => f === twice[0] && seed % 2 ? J : f), near = L.iceNeighbors(tiles), ob = { need: {}, locks: [], keys: [] };
  const any = () => Math.floor(r() * n); if (r() < .5) for (let q = 0; q < 2; q++) { const i = any(); if (near[i].length && faces[i] !== J) ob.need[i] = 1 + Math.floor(r() * Math.min(3, near[i].length)); }
  if (twice.length > 1 && r() < .5) { const lock = any(); if (faces[lock] !== twice[1] && faces[lock] !== J && !ob.need[lock]) { ob.keys = faces.flatMap((f, i) => f === twice[1] ? [i] : []); ob.locks = [lock]; } }
  return { tiles, faces, down: tiles.map(() => +(r() < .25)), ob, near, nb: L.neighbors(tiles), r };
}
// the game's rules (core/play.js), written a second time on purpose. s: { alive, tray (pictures) }; turned: the face-down tile that lies turned over
function rules(b) {
  const { faces: F, tiles, nb, ob, near, down } = b, n = F.length, free = (s, i) => L.isFree(i, s.alive, nb), has = (s, i) => s.alive[i] === 1;
  const open = (s, i) => free(s, i) && !(ob.need[i] > near[i].filter(j => !s.alive[j]).length) && !(ob.locks.includes(i) && ob.keys.some(k => s.alive[k]));
  function tap(s, i, turned) {
    const q = { alive: s.alive.slice(), tray: s.tray.slice() }, f = F[i], k = q.tray.indexOf(f), off = j => { if (j >= 0) q.alive[j] = 0; };
    if (k < 0 && turned >= 0 && turned !== i && F[turned] === f) { off(i); off(turned); return q; }
    if (f === J && !q.tray.length && q.alive.filter(Boolean).length === 1) { off(i); return q; }
    if (k < 0) {
      const x = f === J ? q.tray.find(t => !F.some((g, j) => g === t && open(s, j))) ?? q.tray[0] : q.tray.includes(J) ? f : undefined;
      if (x !== undefined) { let y = -1, best = -1; F.forEach((g, j) => { if (g === x && j !== i && has(s, j)) { const v = (free(s, j) ? 1000 : 0) + tiles[j].z; if (v > best) { best = v; y = j; } } }); off(i); off(y); q.tray.splice(q.tray.indexOf(f === J ? x : J), 1); return q; }
    }
    off(i); if (k >= 0) q.tray.splice(k, 1); else q.tray.push(f); return q;
  }
  const known = new Map();
  const wins = s => {
    if (!s.alive.includes(1)) return !s.tray.length || s.tray.includes(J); if (s.tray.length > 3) return false;
    const key = s.alive.join('') + s.tray; if (!known.has(key)) known.set(key, F.some((_, i) => open(s, i) && good(s, i))); return known.get(key);
  };
  // turning a tile over is free, so a tile can be tapped with any open face-down tile turned
  const good = (s, i) => [-1, ...F.flatMap((f, j) => j !== i && f === F[i] && open(s, j) && (down[i] || down[j]) ? [j] : [])].some(j => wins(tap(s, i, j)));
  return { open, tap, good, wins, n };
}
module.exports = [
  { name: 'mahjong ways: every winning next move and no other, on boards with face-down tiles, ice, locks and jokers', cpu: true, run(t) {
    const wrong = [], seen = { good: 0, bad: 0, three: 0, joker: 0, twin: 0 };
    for (let seed = 1; seed <= 500; seed++) {
      const b = small(seed), g = rules(b), w = Ways.create(b), slow = Ways.create(b);
      for (let game = 0; game < 4; game++) {
        let s = { alive: Array(g.n).fill(1), tray: [] };
        while (s.alive.includes(1) && s.tray.length < 4) {
          const open = b.faces.map((_, i) => i).filter(i => g.open(s, i)); if (!open.length) break;
          const pos = { ...s, down: b.down.map((d, i) => d && s.alive[i]) }, a = w.look(pos), good = open.filter(i => g.good(s, i)), sort = x => [...x].sort((p, q) => p - q).join();
          if (sort(a.good) !== good.join() || a.good.length + a.bad.length !== open.length || a.win !== good.length > 0) wrong.push(`board ${seed}, ${s.alive.join('')}, waiting ${s.tray}: ${sort(a.good)} and not ${good}`);
          for (const i of a.good) { const j = a.twin[i] ?? -1; if (!g.wins(g.tap(s, i, j))) wrong.push(`board ${seed}, ${s.alive.join('')}, waiting ${s.tray}: tile ${i} with twin ${j} does not win`); seen.twin += j >= 0; }
          if (sort(slow.look(pos, { piece: 30 }).good) !== good.join()) wrong.push(`board ${seed} in small pieces`);
          seen.good += good.length; seen.bad += open.length - good.length; seen.three += s.tray.length === 3; seen.joker += s.tray.includes(J);
          s = g.tap(s, open[Math.floor(b.r() * open.length)], -1);
        }
      }
    }
    t.eq(wrong.slice(0, 3), [], 'wrong answers'); t.ok(seen.good > 5000 && seen.bad > 500 && seen.three > 200 && seen.joker > 50 && seen.twin > 50, 'enough of everything: ' + JSON.stringify(seen));
  } },
  { name: 'mahjong ways: what does not fit in the work it may do is unsure, never a guess', cpu: true, run(t) {
    const spec = L.forLevel(20, 1.6, 1, 'care'), faces = L.makeDeal(spec, 4, true).faces, pos = { alive: faces.map(() => 1), down: faces.map(() => 0), tray: [] }, all = Ways.create({ tiles: spec.tiles, faces }).look(pos), w = Ways.create({ tiles: spec.tiles, faces }), a = w.look(pos, { most: 1, piece: 5 });
    t.eq(all.unsure, [], 'a whole board is worked out'); t.ok(all.win && all.good.length > 0, 'and can be won'); t.ok(a.unsure.length > 0 && a.win === null, 'five positions are not enough');
    t.eq(a.good.length + a.bad.length + a.unsure.length, all.good.length + all.bad.length, 'every open tile has an answer'); t.ok(a.good.every(i => all.good.includes(i)) && a.bad.every(i => all.bad.includes(i)), 'and none is wrong');
    t.eq(w.look(pos).good.length, all.good.length, 'asked again with more time'); t.eq(Ways.create({ tiles: spec.tiles, faces }).look(pos).work, all.work, 'the work is the same every time: the builder can put a limit on it');
  } },
];
