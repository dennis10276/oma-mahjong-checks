'use strict';
/* The sunny route's tile size (owner, 2026-12-18: "we still want the rules we set on with 60px on my phone roughly where
   only every 10th level could be a smaller size we agreed on already"). The same rule as the steep route's refit of
   251-349: an ordinary board is at most 6.5 tiles wide and 8 rows high, so its tiles are at least 58 px on the
   392 x 730 reference phone; a tenth level (the 96-tile party pile) at least 52 px. Sunny boards are made on the phone
   (Layouts.forLevel(.., 'care')), so this checks them as the phone draws them. The full screen game (RULES.wholeScreen, WHOLE=1) has the
   helpers in a row under the board: on this phone, without a camera, 54 px. */
const LEVELS = [...Array(60).keys()].map(i => i + 1).concat([118, 119, 120, 143, 156, 157, 158, 160, 200, 237, 240, 250, 300, 333, 349]);   // (250: a grandma played it on 2.01.5, before this rule, at 51.7 px and 10 rows)
module.exports = [
  { name: 'sunny route: ordinary boards keep 58 px tiles, tenth levels 52 px, on the 392 x 730 phone', heavy: true, async run(t, { startSun }) {
    const p = await t.phone({ size: [392, 730], state: { name: 'Daan', pid: 'test-sun-size', level: 400, sun: { level: 400, stars: {}, pts: {} },
      seenSp: { clock: 1, clockMoves: 1, ice: 1, lock: 1, gold: 1, joker: 1, trayPair: 1 } } });
    for (const lv of LEVELS) {
      await startSun(p, lv);
      const m = await p.evaluate(() => {
        const xs = G.tiles.map(x => x.x), ys = G.tiles.map(x => x.y);
        return { tw: G.tw, tr: G.o.track, w: (Math.max(...xs) - Math.min(...xs)) / 2 + 1, h: (Math.max(...ys) - Math.min(...ys)) / 2 + 1 };
      });
      t.eq(m.tr, 'care', 'level ' + lv + ' is the sunny route');
      const ten = lv >= 10 && lv % 10 === 0;
      t.ok(m.tw >= (ten ? 52 : process.env.WHOLE === '1' ? 54 : 58), 'tile size on sunny level ' + lv + ' (' + m.w + ' x ' + m.h + ')', m.tw);
      if (!ten) t.ok(m.w <= 6.5 && m.h <= 8, 'sunny level ' + lv + ' is at most 6.5 wide and 8 rows', m.w + ' x ' + m.h);
    }
  } },
];
