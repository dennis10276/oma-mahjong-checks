/* The peek pair (board.js peekPair): with 3 tiles waiting, a face-down tile and its free twin still go together
   without a tray slot. The hint's solver and the solution check know it (owner decision, 2026-11-06). */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const L = global.Layouts = require(path.join(__dirname, '..', 'www', 'layouts.js'));
const H = require(path.join(__dirname, '..', 'www', 'hard.js'));
// three far tiles (faces 0, 1, 2) go into the tray first; then only the pair 3 (face-down) + 4 is free on the
// pile, and under it lie the twins of the three waiting tiles
const tiles = [[10, 0, 0], [14, 0, 0], [18, 0, 0], [1, 0, 1], [3, 0, 1], [0, 0, 0], [2, 0, 0], [4, 0, 0]].map(([x, y, z]) => ({ x, y, z }));
const faces = [0, 1, 2, 3, 3, 0, 1, 2], nb = L.neighbors(tiles), down = Uint8Array.from([0, 0, 0, 1, 0, 0, 0, 0]);
module.exports = [
  {
    name: 'peek pair: the hint finds the way out with 3 tiles waiting, face-down tile first',
    async run(t) {
      const alive = Uint8Array.from([0, 0, 0, 1, 1, 1, 1, 1]);
      t.eq(L.solve(tiles, nb, faces, alive, [0, 1, 2], 10000), null, 'without the rule: no way');
      const p = L.solve(tiles, nb, faces, alive, [0, 1, 2], 10000, null, down);
      t.ok(p && p.length === 5, 'with the rule: a way through', p);
      t.eq(p && p.slice(0, 2).join(','), '3,4', 'the face-down tile comes first, then its twin');
      t.eq(L.solve(tiles, nb, faces, alive, [0, 1, 2], 10000, null, new Uint8Array(8)), null, 'no face-down tile: no shortcut');
    },
  },
  {
    name: 'peek pair: the solution check accepts it, and only with a face-down tile',
    async run(t) {
      const sol = [0, 1, 2, 3, 4, 5, 7, 6];
      t.ok(H.validSolution({ tiles, nb, faces, down, rules: null, clock: null }, sol), 'a pair with 3 waiting is fine');
      t.ok(!H.validSolution({ tiles, nb, faces, rules: null, clock: null }, sol), 'without face-down information: the 4th tile loses');
      t.ok(!H.validSolution({ tiles, nb, faces, down: new Uint8Array(8), rules: null, clock: null }, sol), 'both face-up: the 4th tile loses');
      t.ok(!H.validSolution({ tiles, nb, faces, down, rules: null, clock: null }, [0, 1, 2, 3, 5, 4, 7, 6]), 'the twin must come right after');
      const clock = { i: 4, n: 5 };
      t.ok(H.validSolution({ tiles, nb, faces, down, rules: null, clock }, sol), 'the clock in the pair, in time (move index 4 < 5)');
      // the game looks at the clock after the whole pair (js/board.js checkClock), so the pair that holds it may end one
      // move past its number (owner decision, 2026-11-20)
      t.ok(H.validSolution({ tiles, nb, faces, down, rules: null, clock: { i: 4, n: 4 } }, sol), 'the clock as second tile of the pair, one move past its number: still caught');
      t.ok(!H.validSolution({ tiles, nb, faces, down, rules: null, clock: { i: 4, n: 3 } }, sol), 'two moves past: too late');
      t.ok(!H.validSolution({ tiles, nb, faces, down, rules: null, clock: { i: 5, n: 4 } }, sol), 'a pair without the clock does not stop it');
      t.ok(!H.validSolution({ tiles, nb, faces, down: new Uint8Array(8), rules: null, clock: { i: 4, n: 4 } }, sol), 'both face-up: no pair');
      // the same with one tile waiting: two free tiles first, then the pair at once
      const few = [0, 3, 4, 5, 1, 2, 6, 7];
      t.ok(H.validSolution({ tiles, nb, faces, down, rules: null, clock: { i: 4, n: 2 } }, few), 'also while there is room in the tray');
      t.ok(!H.validSolution({ tiles, nb, faces, down: new Uint8Array(8), rules: null, clock: { i: 4, n: 2 } }, few), 'but not with both face-up');
    },
  },
  {
    name: 'second pair of keys: its locks open with its own keys, a packed board keeps it, and no level in the game has it',
    async run(t) {
      const rules = { ice: {}, iceNb: [], locks: new Set([0]), keys: [1], locks2: new Set([2]), keys2: [3, 4] };
      const alive = new Uint8Array(8).fill(1), free = i => L.takeable(i, alive, nb, rules, new Uint8Array(8).fill(1));
      t.ok(!free(0) && !free(2), 'both locks are shut');
      alive[1] = 0; t.ok(free(0) && !free(2), 'the first key opens only its own lock');
      alive[3] = 0; t.ok(!free(2), 'one of the second pair is not enough');
      alive[4] = 0; t.ok(free(2), 'both of the second pair are');
      const d = { tiles: tiles.map(u => [u.x, u.y, u.z]), faces, down: [3], gold: [], clock: { i: 4, n: 5 }, solution: [0, 1, 2, 3, 4, 5, 7, 6], info: { rate: 0, strong: 0 }, obst: { ice: {}, locks: [], keys: [], locks2: [2], keys2: [3, 4] } };
      t.eq(H.unpack(1, H.pack(d)).obst, d.obst, 'packed and unpacked');
      t.eq(H.pack({ ...d, obst: { ice: {}, locks: [0], keys: [1, 5] } }).length, 11, 'a board without it is packed as before');
      const T = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../www/levels-hard.js'), 'utf8') + ';HARD_LEVELS');
      t.eq(T.levels.filter(r => r && r.length > 11).length, 0, 'the board on the phone (js/board.js) cannot show it yet, so no level may have it');
    },
  },
  {
    name: 'ready-made pile: the level builder can hand a pile to the designer',
    cpu: true,
    async run(t) {
      const pile = L.forLevel(1, 1.6, 1, '').tiles, d = H.makeNow(60, 1.6, 1, 0, { tiles: pile });
      t.eq(d.tiles, pile.map(u => [u.x, u.y, u.z]), 'the design is on that pile');
      t.ok(d.faces.length === pile.length && d.faces.every(f => f >= 0), 'with a picture on every tile');
    },
  },
];
