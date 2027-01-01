'use strict';
/* The green side of a tile goes right and down. So of two tiles in one layer that touch, the one on the left or above is painted first:
   else its side lies over the face of its neighbour and they no longer look like one row (the owner 2026-12-31, sunny level 47: the side
   of the basket lay over the lemon, half a row higher on its right). The game, a tile put back and the dashboard film ask Layouts.paintOrder. */
const Layouts = require('../www/layouts.js');

// every place a second tile can lie against the first one, with the second on its right or below it
const AFTER = [[2, -1], [2, 0], [2, 1], [2, 2], [-1, 2], [0, 2], [1, 2]];

module.exports = [
  { name: 'tile order: the side of a tile never lies over the neighbour on its right or below it', cpu: true, async run(t) {
    const order = (x, y, z = 0) => Layouts.paintOrder({ x, y, z });
    t.ok(order(4, 6, 2) < order(6, 5, 2), 'sunny 47: the basket is painted before the lemon');
    const wrong = [];
    for (let x = 1; x < 24; x++) for (let y = 1; y < 36; y++) for (const [dx, dy] of AFTER)
      if (order(x, y) >= order(x + dx, y + dy)) wrong.push(`${x},${y} over ${x + dx},${y + dy}`);
    t.eq(wrong.slice(0, 5).join(' | '), '', 'no tile is painted over a neighbour its side points at');
    t.ok(order(26, 38) < 9000, 'inside a layer the number stays below that of a tile that waits beside the board (9000, core/pile.js)');
    t.ok(order(26, 38, 0) < order(0, 0, 1), 'a higher layer always lies on top');
  } },
];
