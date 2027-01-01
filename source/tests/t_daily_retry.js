/* A lost daily puzzle opens its pop-up under fingers that are still tapping tiles (owner, 31 Dec 2026: he went back to the menu "very
   often" that way). So Menu is a very small button at the top left, "Try again" fills the rest, and a tap on Menu only counts once the
   fingers have come to rest (core/modal.js, data-leaves). Only on the daily puzzle: a lost level keeps Menu under its other buttons. */
'use strict';
const STATE = { name: 'Lotte', pid: 'test-daily-retry', level: 84, sunSeen: true, econV: 2 };

const lose = () => {
  const order = G.tiles.map((_, i) => i).filter(i => !G.clock || i !== G.clock.i), gone = Math.round(0.6 * G.tiles.length);
  G.alive.fill(1);
  order.slice(0, gone + 4).forEach(i => { G.alive[i] = 0; });
  G.tray = order.slice(gone, gone + 4);
  checkStuck();
};
async function daily(p, sleep) {
  await p.evaluate(() => { closeModal(); localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); });
  await p.waitForFunction(() => G && G.mode === 'daily' && !G.done);
  await sleep(900);
  await p.evaluate(() => closeModal());
}
const box = (p, sel) => p.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, sel);
const onBoard = p => p.evaluate(() => curScreen === 'game' && !!document.querySelector('#modal:not(.hidden) #sMenu'));

// fingers that go on tapping where Menu is, then a quiet moment and one tap that is meant
async function fingers(t, p, sleep, open, what) {
  await p.evaluate(open);
  await p.waitForSelector('#modal:not(.hidden) #sMenu');
  const at = async () => { const b = await box(p, '#sMenu'); await p.mouse.click(b.x + b.w / 2, b.y + b.h / 2); };
  for (let i = 0; i < 5; i++) { await at(); await sleep(250); }
  t.ok(await onBoard(p), what + ': tapping on does not press Menu');
  if (!await onBoard(p)) return;
  await sleep(1000);
  await at();
  await sleep(400);
  t.eq(await p.evaluate(() => curScreen), 'home', what + ': a tap after a quiet moment does');
}

module.exports = [
  {
    name: 'daily lost: Menu is very small at the top left and try again fills the rest, on the usual and the smallest phone',
    async run(t, { sleep }) {
      for (const size of [[392, 785], [320, 568]]) {
        const p = await t.phone({ size, state: STATE });
        await daily(p, sleep);
        await p.evaluate(lose);
        await p.waitForSelector('#modal:not(.hidden) #sRetry');
        await sleep(600);
        const r = await box(p, '#sRetry'), m = await box(p, '#sMenu'), b = await box(p, '#modalBox'), at = size.join('x');
        const k = r.w / 312;   // (the smallest phone shows the same pop-up, drawn smaller as a whole)
        t.ok(r.h >= 190 * k && r.w >= 0.85 * b.w, at + ': try again is at least 190 px high and as wide as the pop-up', { r, b });
        const words = await p.evaluate(() => { const g = document.createRange(); g.selectNodeContents([...document.querySelectorAll('#sRetry b')].pop()); const q = g.getBoundingClientRect(); return { x: q.left, w: q.width }; });
        t.ok(words.x >= r.x + 12 * k && words.x + words.w <= r.x + r.w - 12 * k, at + ': the words stay inside the button', { words, r });
        t.ok(m.w <= 80 * k && m.h <= 36 * k, at + ': Menu is very small', m);
        t.ok(m.x - b.x <= 20 * k && m.y - b.y <= 20 * k, at + ': Menu is at the top left', { m, b });
        t.ok(r.y - (m.y + m.h) >= 60 * k, at + ': far away from try again', { r, m });
        t.ok(b.y >= 0 && b.y + b.h <= size[1] && r.y + r.h <= b.y + b.h, at + ': all of it fits on the phone', b);
      }
    },
  },
  {
    name: 'daily lost: Menu does not answer fingers that are still tapping; a lost level keeps Menu at the bottom',
    async run(t, { startLevel, sleep }) {
      const p = await t.phone({ size: [392, 785], state: STATE });
      await daily(p, sleep);
      await fingers(t, p, sleep, lose, 'daily');
      await startLevel(p, 84);
      await p.evaluate(lose);
      await p.waitForSelector('#modal:not(.hidden) #sMenu');
      await sleep(600);
      t.ok((await box(p, '#sMenu')).y > (await box(p, '#sRetry')).y, 'a lost level: Menu under try again');
    },
  },
];
