'use strict';
/* The picture on a tile fills the tile (owner, 22 Dec 2026, about level 350: "the tiles are too small"): on the board
   and in the tray it follows RULES.pictures (1.2 = 20% bigger, 1 = the old size), it sits in the middle, and the widest
   emoji (the tractor, 1.14 letter sizes) still fits on the tile. The ice, lock and key signs keep their own size. */
module.exports = [
  { name: 'big pictures: the emoji fill the tiles on the board and in the tray, in the middle, on a normal and a small phone', async run(t, { startLevel, sleep }) {
    for (const size of [[392, 785], [320, 568]]) {
      const p = await t.phone({ size, state: { name: 'Daan', pid: 'test-big-pics', level: 400, theme: 'sunflower', bg: 'sunfield', emo: 'android' } });
      for (const lv of [350, 345]) {
        await startLevel(p, lv);
        const m = await p.evaluate(() => {
          const look = (emo, box) => { const a = emo.getBoundingClientRect(), b = box.getBoundingClientRect(), fs = parseFloat(getComputedStyle(emo).fontSize);
            return { part: fs / b.width, fits: fs * 1.14 <= b.width, off: Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2) }; };
          const board = [...document.querySelectorAll('#board .tile:not(.back)')].filter(e => e.querySelector('.emo:not(.sp)')).map(e => look(e.querySelector('.emo'), e));
          const i = G.tiles.findIndex((_, k) => free(k) && G.tiles[k].el.querySelector('.emo:not(.sp)'));
          G.tray = [i]; renderTray();
          const mini = document.querySelector('#tray .tmini');
          return { k: RULES.pictures, n: board.length, least: Math.min(...board.map(x => x.part)), fits: board.every(x => x.fits), off: Math.max(...board.map(x => x.off)), tray: look(mini.querySelector('.emo'), mini),
            sign: parseFloat(getComputedStyle(document.querySelector('#board .ob[data-k="lock"]') || document.body, '::after').fontSize) / G.tw };
        });
        const at = `level ${lv} on ${size.join('x')}`;
        t.ok(m.n > 20 && m.least >= 0.65 * m.k, at + ': the pictures are big', m);
        t.ok(m.fits && m.off < 1, at + ': the pictures fit and sit in the middle', m);
        t.ok(m.tray.part >= 0.61 * m.k && m.tray.fits && m.tray.off < 1, at + ': the same in the tray', m.tray);
        t.ok(m.sign < 0.45, at + ': the lock sign did not grow', m.sign);
      }
      await p.ctx.close();
    }
  } },
];
module.exports.push({ name: 'big pictures: RULES.pictures is the one switch, 1 gives the old size back on the board and in the tray', async run(t, { startLevel }) {
  const p = await t.phone({ size: [392, 785], state: { name: 'Daan', pid: 'test-big-pics-old', level: 400, theme: 'sunflower', emo: 'android' } });
  await startLevel(p, 345);
  const m = await p.evaluate(() => {
    const root = document.documentElement, on = root.style.getPropertyValue('--pic');
    G.tray = [G.tiles.findIndex((_, k) => free(k) && G.tiles[k].el.querySelector('.emo:not(.sp)'))]; renderTray();
    const size = q => parseFloat(getComputedStyle(document.querySelector(q)).fontSize), v = (q, n) => parseFloat(getComputedStyle(document.querySelector(q)).getPropertyValue(n));
    root.style.setProperty('--pic', 1);
    return { on: +on, rule: RULES.pictures, board: size('#board .tile .emo') / v('#board', '--fs'), tray: size('#tray .tmini .emo') / v('#tray', '--sfs') };
  });
  t.eq(m.on, m.rule, 'the page takes the size from RULES.pictures');
  t.ok(Math.abs(m.board - 1) < 0.01 && Math.abs(m.tray - 1) < 0.01, 'with 1 the pictures have the old size', m);
  await p.ctx.close();
} });
