/* The win pop-up keeps the size it opened with (owner, 22 Dec 2026, on the live 1.0.16: "When I played it the popup after
   the level resized").
   The family's fresh standings come in a moment after the pop-up opened, or after the climb in the family box. When they
   had a member more, the box got a row taller: the pop-up grew, and one that just fitted (today's puzzle with the family's
   times) shrank as a whole. The line above the box also moved a pixel when it was written again.
   Watched on every frame from the moment it opens, while the server brings a new family member and other points:
   after today's puzzle (a first win and a replay), an earlier day's puzzle, a steep and a sunny level. */
'use strict';

const TODAY = '2026-10-07';             // lib.js: the tests' fixed day
const NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
const card = (name, av, s, pts = 50) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: pts, wkV: 2, ...(s ? { dT: `${TODAY}:${s}` } : {}) });
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const seed = () => ({
  scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, members: {
    [me]: card('Ik', '😎', 0, 20), 'test-riet': card('Riet', '🎅', 252, 94), 'test-kees': card('Kees', '👴', 347, 40), 'test-lot': card('Lotte', '🐢', 59, 25) } } },
  myCircles: { [me]: { cfam: NOW - 5e8 } },
});
// every frame the win pop-up is open: its height and how far it is scaled (window.__pop = [[ms, 'height fit'], ...] of every change)
const watch = p => p.evaluate(() => {
  const log = window.__pop = []; let t0 = 0;
  const tick = () => {
    const box = document.querySelector('#modalBox');
    if (!document.querySelector('#modal').classList.contains('hidden') && box.querySelector('#wNext')) {
      t0 = t0 || performance.now();
      const now = box.offsetHeight + ' ' + (box.style.getPropertyValue('--fit') || '1');
      if (!log.length || log[log.length - 1][1] !== now) log.push([Math.round(performance.now() - t0), now]);
    }
    requestAnimationFrame(tick);
  };
  tick();
});

module.exports = [
  {
    name: 'win size: the win pop-up keeps the size it opened with when the family\'s fresh standings come in',
    async run(t, { FakeDB, solve, closeModal, sleep }) {
      for (const size of [[392, 785], [320, 568]]) for (const c of ['today', 'replay', 'old', 'steep', 'sun']) {
        const at = size.join('x') + ' ' + c, db = new FakeDB(seed()), won = c === 'replay';
        const p = await t.phone({ db, routes, size, init: () => { window.__familyLaunch = true; },
          state: { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, streak: 5, lastDaily: won ? TODAY : '2026-10-06',
            daily: won ? { [TODAY]: 3, '2026-10-06': 1 } : { '2026-10-06': 1 }, ...(won ? { dayT: { d: TODAY, f: 300, k: 0 } } : {}) } });
        await p.evaluate(() => fetchCircleRanking()); await sleep(300);
        await p.evaluate(c => { show('home'); localStorage.removeItem('omamj.cur'); if (c === 'old') __mj.startDaily('2026-10-04'); else if (c === 'steep') __mj.startLevel(40); else if (c === 'sun') __mj.startSun(1); else __mj.startDaily(todayKey()); }, c);
        await sleep(1800); await closeModal(p); await sleep(300); await closeModal(p);
        // while she plays, the family changes: someone joins (one free place fewer) and Kees passes everyone
        db.set('circles/cfam/members/test-kees/wkPts', 99); db.set('circles/cfam/members/test-new', card('Nieuw', '🙂', 100, 60)); db.set('circles/cfam/n', 5);
        await watch(p);
        await solve(p, 5000);
        await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(7000);   // the stars, the climb in the family box and the fresh standings after it
        const w = await p.evaluate(() => ({ log: window.__pop, rows: [...document.querySelectorAll('#wFamily .fam-row')].map(r => r.querySelector('.fr-name').firstChild.textContent + ' ' + r.querySelector('.points').textContent),
          line: document.querySelector('#wStanding').textContent, fresh: onlineEntries('all').some(e => e.name === 'Nieuw'), fits: document.querySelector('#modalBox').scrollHeight <= document.querySelector('#modalBox').clientHeight + 1 }));
        // (after a daily puzzle the week's list is not in the pop-up since 24 Dec 2026, and no line about it since 27 Dec)
        const daily = c !== 'steep' && c !== 'sun';
        t.ok(daily ? w.fresh && !w.line && !w.rows.length : w.rows.some(r => /^Nieuw.* 60$/.test(r)), `${at}: the fresh standings did come in (${daily ? "the new member is known, and the pop-up says nothing of the week" : "the new member stands in the box"})`, [w.rows, w.line, w.fresh]);
        // (one pixel of the unscaled box is rounding in its first frames, under a pixel on screen: the fault was 30 and more, with another scale)
        const [h0, fit0] = w.log[0][1].split(' '), moved = w.log.filter(([, x]) => Math.abs(x.split(' ')[0] - h0) > 1 || x.split(' ')[1] !== fit0);
        t.ok(w.log.length && !moved.length, `${at}: one size from the first moment, it never grows or shrinks`, w.log);
        t.ok(w.fits, `${at}: and it fits`);
        t.eq(p.errors, [], `${at}: no errors`);
        await p.ctx.close();
      }
    },
  },
  {
    // 27 Dec 2026: with the server sparing (thrifty) the standings are drawn again at once, and my row, risen in the all-time list, stood still
    name: 'win row rises: my row slides up after I passed someone in the all-time list, also when the game spares the server',
    async run(t, { FakeDB, startLevel }) {
      const p = await t.phone({ db: new FakeDB(seed()), routes, init: () => { window.__familyLaunch = true; },
        state: { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, stars: { 12: 1 } } });
      await p.evaluate(() => fetchCircleRanking());
      await startLevel(p, 12);
      // a rise in the all-time list and not in the week: more stars on an old level
      await p.evaluate(() => { S.saving = { step: 2 }; const real = placeSince;
        placeSince = (...a) => { const r = real(...a); return { ...r, climbMode: 'all', wkBefore: r.wkAfter, wkRankBefore: r.wkRankAfter, rankBefore: r.rankAfter + 1, overtaken: [] }; }; win(); });
      await p.waitForSelector('#wNext', { timeout: 12000 });
      t.ok(await p.waitForFunction(() => document.querySelector('#wFamily .me.win-rank-rise'), null, { timeout: 3000 }).then(() => true, () => false), 'my row in the family box rises');
      t.eq(p.errors, [], 'no errors');
    },
  },
];
