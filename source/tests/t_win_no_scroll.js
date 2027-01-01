/* The win pop-up never scrolls while it moves in (owner, 22 Dec 2026, after a daily puzzle on the live game: "on my screen
   after finishing the daypuzzel i saw a scrollbar for just a second").
   The pop-up was fitted to the screen when it opened and PERFECT grew in 1.9 s later: with a family on it the pop-up just
   fitted, so it scrolled for a moment (a scrollbar on the phone) until it was fitted again and jumped smaller.
   PERFECT now has its room from the start (style.css .perfect). Watched every frame, from the win until all has moved in. */
'use strict';

const TODAY = '2026-10-07';             // lib.js: the tests' fixed day
const NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
const card = (name, av, s) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...(s ? { dT: `${TODAY}:${s}` } : {}) });
const routes = [[/\/js\/rules\.js/, async route => {
  const res = await route.fetch();
  route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' });
}]];
const seed = () => ({
  scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, members: {
    [me]: card('Ik', '😎'), 'test-riet': card('Riet', '🎅', 252), 'test-kees': card('Kees', '👴', 347), 'test-lot': card('Lotte', '🐢', 59) } } },
  myCircles: { [me]: { cfam: NOW - 5e8 } },
});
// every frame the pop-up is open: is it taller than its room? (window.__pop = { frames, scrolls: [px], fits: [--fit] })
const watch = p => p.evaluate(() => {
  const w = window.__pop = { frames: 0, scrolls: [], fits: [] };
  const tick = () => {
    const box = document.querySelector('#modalBox');
    if (!document.querySelector('#modal').classList.contains('hidden')) {
      w.frames++;
      const over = box.scrollHeight - box.clientHeight, fit = box.style.getPropertyValue('--fit') || '1';
      if (over > 1) w.scrolls.push(over);
      if (w.fits[w.fits.length - 1] !== fit) w.fits.push(fit);
    }
    requestAnimationFrame(tick);
  };
  tick();
});

module.exports = [
  {
    name: 'win: the pop-up of a 3-star daily puzzle with the family on it never scrolls while it moves in',
    async run(t, { FakeDB, solve, closeModal, sleep }) {
      for (const size of [[392, 785], [320, 568], [412, 915]]) {
        const at = size.join('x');
        const p = await t.phone({ db: new FakeDB(seed()), routes, size, init: () => { window.__familyLaunch = true; },
          state: { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, streak: 5, lastDaily: '2026-10-06', daily: { '2026-10-06': 1 } } });
        await p.evaluate(() => fetchCircleRanking()); await sleep(300);
        await p.evaluate(() => { show('home'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
        await watch(p);
        await solve(p, 5000);
        await p.waitForSelector('#wPerfect.on', { timeout: 12000 }); await sleep(1500);   // PERFECT has come and is done moving
        const w = await p.evaluate(() => ({ ...window.__pop, family: !!document.querySelector('#modalBox .daytime .dt-row.me'), text: document.querySelector('#wPerfect').textContent }));
        t.ok(w.frames > 20 && w.family && w.text, `${at}: watched the win pop-up with the family's times and PERFECT on it`, w);
        t.eq(w.scrolls, [], `${at}: it never scrolls, not for one frame`);
        t.eq(w.fits.length, 1, `${at}: it is fitted once and does not jump smaller`, w.fits);
        t.eq(p.errors, [], `${at}: no errors`);
        await p.ctx.close();
      }
    },
  },
];
