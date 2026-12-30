'use strict';
/* The sunny route's tile size (the owner, 30 Dec 2026: "no level can contain smaller than 60 px tiles. Should be a rule."), so a tenth level too:
   that one had 53 px here. Sunny boards are made on the phone (Layouts.forLevel(.., 'care')), so this checks them as the phone draws them, on the
   owner's 392 x 785. All levels and screen shapes, without a phone: tile_size.test.js. */
const LEVELS = [...Array(60).keys()].map(i => i + 1).concat([118, 119, 120, 143, 156, 157, 158, 160, 200, 237, 240, 250, 300, 333, 349]);   // (250: a grandma played it on 2.01.5, before this rule, at 51.7 px and 10 rows)
module.exports = [
  { name: 'sunny route: every board keeps 60 px tiles, a tenth level too, on the 392 x 785 phone', heavy: true, async run(t, { startSun }) {
    const p = await t.phone({ size: [392, 785], state: { name: 'Daan', pid: 'test-sun-size', level: 400, sun: { level: 400, stars: {}, pts: {} },
      seenSp: { clock: 1, clockMoves: 1, ice: 1, lock: 1, gold: 1, joker: 1, trayPair: 1 } } });
    for (const lv of LEVELS) {
      await startSun(p, lv);
      const m = await p.evaluate(() => {
        const xs = G.tiles.map(x => x.x), ys = G.tiles.map(x => x.y);
        return { tw: G.tw, tr: G.o.track, w: (Math.max(...xs) - Math.min(...xs)) / 2 + 1, h: (Math.max(...ys) - Math.min(...ys)) / 2 + 1 };
      });
      t.eq(m.tr, 'care', 'level ' + lv + ' is the sunny route');
      t.ok(m.tw >= 60, 'tile size on sunny level ' + lv + ' (' + m.w + ' x ' + m.h + ')', m.tw);
      t.ok(m.w <= 6.5 && m.h <= 8, 'sunny level ' + lv + ' is at most 6.5 wide and 8 rows', m.w + ' x ' + m.h);
    }
  } },
];
