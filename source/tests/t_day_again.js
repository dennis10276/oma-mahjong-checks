/* After a daily puzzle the win pop-up offers the same puzzle again first (features/win.js). The owner, 23 Dec 2026: "Make it
   easy to retry a daypuzzel instead of it linking you to main level. Sometimes you wanna repeat to get lower time", and pinned on
   the green "Volgende: level 120" of the live pop-up: "We want after a win you ccan retry easy to beat best time!".
   "Nog een keer" is the green button, with my time to beat under it where times are kept.
   The same evening, on his phone: "We need bigger buttons on the daily puzzle win screen and a bigger retry button and it's should
   be on the same spot as when you fail or win a normal game to press next level". So it is as wide as "Volgende" after a level and
   its lower edge is on the same line of the phone; the level is the first of the smaller buttons under it. */
'use strict';
const { TODAY } = require('./lib');

// a tap on "Nog een keer"; what the win still owes her (new prizes, a chest) comes first, as on every way out: close those
const tapAgain = async (p, { closeModal, sleep }, until) => {
  await p.evaluate(() => document.querySelector('#wAgain').click());
  for (let i = 0; i < 12 && !(await p.evaluate(until)); i++) { await sleep(500); await p.evaluate(() => { const b = !document.querySelector('#modal').classList.contains('hidden') && !document.querySelector('#wAgain') && document.querySelector('#modalBox .big-btn, #modalBox .btn2'); if (b) b.click(); }); }
};
// the two buttons of the pop-up, measured in the pop-up's own pixels (it is scaled to fit the phone)
const row = p => p.evaluate(() => {
  const b = document.querySelector('#modalBox'), z = b.getBoundingClientRect().width / b.offsetWidth, a = b.querySelector('#wAgain'), n = b.querySelector('#wNext');
  const box = e => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top / z), h: Math.round(r.height / z), w: Math.round(r.width / z), bottom: Math.round(r.bottom / z) }; };
  const sub = a && a.querySelector('small'), big = b.querySelector('.dt-big'), prev = a && a.previousElementSibling;
  return { again: a && a.querySelector('b').textContent, sub: sub ? sub.textContent : '', subPx: sub ? parseFloat(getComputedStyle(sub).fontSize) : 0, big: big ? big.textContent : '',
    aCls: a ? a.className : '', nCls: n.className, next: n.textContent.replace(/\s+/g, ' ').trim(), nPx: parseFloat(getComputedStyle(n).fontSize), a: a && box(a), n: box(n), want: b.querySelectorAll('.want').length,
    gapAbove: a && prev ? Math.round(a.getBoundingClientRect().top / z - prev.getBoundingClientRect().bottom / z) : null, prev: prev ? prev.id || prev.className : '',
    oneLine: a ? [a.querySelector('b'), sub, n].filter(Boolean).every(e => e.getClientRects().length === 1 && e.scrollWidth <= e.clientWidth + 1) : true,
    fits: b.scrollHeight <= b.clientHeight + 1 && b.getBoundingClientRect().bottom <= innerHeight + 1 };
});

module.exports = [
  {
    /* Fails before 23 Dec 2026: the pop-up after a daily puzzle had no way to play it again, its green button led to a level. */
    name: 'day again: after a daily puzzle "Nog een keer" is the green button and starts the same puzzle, the level stands under it',
    async run(t, { solve, closeModal, sleep }) {
      for (const size of [[392, 785], [320, 568]]) {
        const at = size.join('x');
        const p = await t.phone({ size, state: { level: 40, name: 'Ik', seen: { all: 1 }, streak: 3, lastDaily: '2026-10-06', daily: { '2026-10-06': 3, '2026-10-05': 3 } } });
        const start = async day => { await closeModal(p); await p.evaluate(day => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(day); }, day); await sleep(1500); await closeModal(p); };
        const win = async sec => { await p.evaluate(sec => { __mj.G.elapsed = sec; saveCur(); }, sec); await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(2600); return row(p); };
        const again = async () => { await tapAgain(p, { closeModal, sleep }, () => !__mj.G.done && __mj.G.alive.every(x => x)); await sleep(1200); await closeModal(p);
          return p.evaluate(() => ({ mode: __mj.G.mode, date: __mj.G.date, sec: Math.round(__mj.G.elapsed), whole: __mj.G.alive.every(x => x), screen: document.querySelector('.screen.active, .screen:not(.hidden)').id })); };
        // today's puzzle, the first win
        await start(TODAY);
        const a = await win(200);
        t.ok(a.again === '↻ Nog een keer' && /^Sneller dan 3:2\d\?$/.test(a.sub) && a.sub === `Sneller dan ${a.big}?`, `${at}: "Nog een keer" with my time to beat under it`, a);
        t.ok(/\bbig-btn\b/.test(a.aCls) && /\bplay\b/.test(a.aCls) && /\bwant\b/.test(a.aCls) && a.want === 1 && /\bbig-btn play\b/.test(a.nCls) && !/\bwant\b/.test(a.nCls) && a.next === '⛰️ ▶ Level 40',
          `${at}: it is the one button we want most; the level has the sign and colour of its route (t_daily_spot.js)`, a);
        t.ok(a.a.bottom < a.n.top && a.a.h >= 60 && a.a.w >= 300 && a.n.h >= 56 && a.n.w >= 70 && a.oneLine && a.subPx >= 15 && a.nPx >= 15 && a.fits,
          `${at}: the green one over the whole width and 60 px or higher, the level under it 56 px or higher, every word on one line, letters of 15 px or more, and the pop-up fits`, a);
        const g = await again();
        t.eq([g.mode, g.date, g.whole, g.sec < 5], ['daily', TODAY, true, true], `${at}: one tap starts today's puzzle again, whole, with the clock at 0`);
        const b = await win(95);
        t.ok(/^Sneller dan 1:3\d\?$/.test(b.sub) && b.sub === `Sneller dan ${b.big}?`, `${at}: after a faster win the time to beat is the new one`, b);
        await again(); const c = await win(300);
        t.ok(c.sub === b.sub && c.fits, `${at}: after a slower one it stays my fastest`, [c.sub, b.sub]);
        // a puzzle of an earlier day, and one of longer ago than the times are kept
        await start('2026-10-05'); const d = await win(120);
        t.ok(/^Sneller dan 2:0\d\?$/.test(d.sub) && d.a.bottom < d.n.top && d.fits, `${at}: an earlier day's puzzle gets it too`, d);
        t.eq((await again()).date, '2026-10-05', `${at}: and it starts that day's puzzle`);
        await start('2026-09-15'); const e = await win(120);
        t.ok(e.again === '↻ Nog een keer' && e.sub === '' && e.big === '' && e.a.bottom < e.n.top && e.a.h >= 44 && e.fits, `${at}: a puzzle of three weeks ago: again without a time, as no times are kept there`, e);
        t.eq((await again()).date, '2026-09-15', `${at}: and it starts that day's puzzle`);
        // she came to the daily from a hard level: "Terug naar level" is the wanted one, the row stands a button's distance under it
        await p.evaluate(day => { S.exit = { k: 'L84', m: 'steep', lv: 84, d: day }; save(); }, TODAY);
        await start(TODAY); const f = await win(400);
        t.ok(f.want === 1 && !/\bwant\b/.test(f.aCls) && f.prev === 'wBack' && f.gapAbove >= 15 && f.a.bottom < f.n.top && f.fits, `${at}: with "Terug naar level 84" above it there is still one wanted button, and 10 px of air under its edge`, f);
        await p.evaluate(() => { delete S.exit; save(); });
        // English
        await p.evaluate(() => setLang('en')); await start(TODAY); const en = await win(500);
        t.ok(en.again === '↻ Play again' && en.sub === b.sub.replace('Sneller dan', 'Faster than') && en.next === '⛰️ ▶ Level 40' && en.oneLine && en.fits, `${at}: English`, en);
        await p.evaluate(() => setLang('nl'));
        // a level's win pop-up is as it was
        await closeModal(p); await p.evaluate(() => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startLevel(40); }); await sleep(1500); await closeModal(p);
        await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(1200);
        const lv = await row(p);
        t.ok(lv.again === null && /big-btn play want/.test(lv.nCls) && lv.next === 'Volgende ▶Level 41', `${at}: after a level the green button is the next level, with the level under it`, lv);
        t.eq(p.errors, [], `${at}: no errors`);
        await p.ctx.close();
      }
    },
  },
  {
    /* Fails before 24 Dec 2026: "Nog een keer" was 183 px wide with the level beside it, and stood up to 15 px lower or higher than
       "Volgende" after a level, because each pop-up hung in the middle of the phone at its own height. */
    name: 'day again: "Nog een keer" stands where "Volgende" stands after a level, at least as big, on six phones, with and without a family',
    async run(t, { FakeDB, solve, closeModal, sleep }) {
      const NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
      const card = (name, av, pts) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: pts, wkV: 2 });
      const seed = () => ({ scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } }, circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 3, t: NOW - 20 * 864e5,
        members: { [me]: card('Ik', '😎', 30), 'test-lot': card('Lot', '🐢', 80), 'test-riet': card('Riet', '🎅', 55) } } }, myCircles: { [me]: { cfam: NOW - 5e8 } } });
      const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
      // the green button and the row under it, in the phone's own pixels
      const spot = (p, sel) => p.evaluate(sel => { const b = document.querySelector('#modalBox'), e = b.querySelector(sel), r = e.getBoundingClientRect(), k = [...b.querySelectorAll('.win-links .win-link')].map(x => x.getBoundingClientRect());
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, shrunk: b.getBoundingClientRect().width / b.offsetWidth < .999, links: k.length, linkH: Math.min(...k.map(x => x.height)) / (b.getBoundingClientRect().width / b.offsetWidth),
          linksFit: k.every(x => x.left >= b.getBoundingClientRect().left && x.right <= b.getBoundingClientRect().right) && [...b.querySelectorAll('.win-links .wl-w')].every(w => { const r = w.getBoundingClientRect(), o = w.parentElement.getBoundingClientRect(); return r.left >= o.left + 1 && r.right <= o.right - 1; }),
          boxH: b.getBoundingClientRect().height, week: !!b.querySelector('#wFamily .fam-row, #wFamily .rank-row, #wFamily > *'), goal: !!b.querySelector('#wGoal'), dayRows: b.querySelectorAll('.daytime .dt-row, .daytime li').length,
          fits: b.scrollHeight <= b.clientHeight + 1 && b.getBoundingClientRect().bottom <= innerHeight && b.getBoundingClientRect().top >= 0 }; }, sel);
      for (const [size, fam] of [[[392, 785], true], [[392, 785], false], [[320, 568], true], [[320, 568], false], [[360, 640], true], [[360, 780], true], [[412, 915], true], [[430, 932], false]]) {
        const at = `${size.join('x')} ${fam ? 'with a family' : 'alone'}`;
        const open = () => t.phone({ size, ...(fam ? { db: new FakeDB(seed()), routes, init: () => { window.__familyLaunch = true; } } : {}),
          // (askJoin: the weekly "Ken je iemand die wil meedoen?" was there already; it takes the place of "Uitdagen" on one win a week, t_challenge.js)
          state: { level: 40, name: 'Ik', avatar: '😎', pid: me, seen: { all: 1 }, askJoin: NOW, streak: 3, lastDaily: '2026-10-06', daily: { '2026-10-06': 3 }, ...(fam ? { circleCur: 'cfam', rankScope: 'fam' } : {}) } });
        let p = await open(); await closeModal(p);
        await p.evaluate(() => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startLevel(20); }); await sleep(1500); await closeModal(p);
        await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(5000);
        const lv = await spot(p, '#wNext'); await p.ctx.close();
        p = await open(); await closeModal(p);
        await p.evaluate(day => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(day); }, TODAY); await sleep(1500); await closeModal(p);
        await p.evaluate(() => { __mj.G.elapsed = 212; saveCur(); }); await solve(p, 5000); await p.waitForSelector('#wAgain', { timeout: 12000 }); await sleep(6000);
        const day = await spot(p, '#wAgain'); await p.ctx.close();
        const near = lv.shrunk || day.shrunk ? 9 : 1;   // (a pop-up that had to shrink for a small phone is drawn a little smaller, its rows too)
        t.ok(Math.abs(day.bottom - lv.bottom) <= near && Math.abs(day.left - lv.left) <= 6 && Math.abs(day.right - lv.right) <= 6, `${at}: its lower edge on the line of "Volgende" (${near} px), from the same left to the same right`, { day, lv });
        t.ok(day.h >= lv.h && day.top <= lv.top + 1, `${at}: at least as high, so a thumb that finds "Volgende" finds it`, { day: day.h, lv: lv.h });
        t.ok(day.linkH >= 56 && lv.linkH >= 56 && day.links === 3 && lv.links === (fam ? 2 : 3) && day.linksFit && lv.linksFit, `${at}: the white buttons under it are 56 px or higher and every word fits`, { day, lv });
        t.ok(day.fits && lv.fits, `${at}: both pop-ups fit on the phone`, { day, lv });
        /* Fails before 24 Dec 2026: with a family the pop-up after a daily puzzle was 742 px of a 785 px phone (the week list, the free
           places and the medal bar stood in it) and its lower buttons were 41 px. The owner: "We want to go back to big buttons and
           smaller screens in the daily too". Now the day's times are its only list, and the week list is on the ranking screen.
           Later that day, on the three win screens side by side: "Keep all 3 same size popup". So the daily pop-up is as high as the one after a
           level (WIN_RULES.height, 79% of his phone), also for a player alone, where it was 62%. */
        t.ok(!day.week && !day.goal && Math.abs(day.boxH - lv.boxH) <= 1 && !day.shrunk === !lv.shrunk || (!day.week && !day.goal && day.boxH <= size[1] * .92 && size[1] < 600),
          `${at}: the daily pop-up is small: no week list and no medal bar in it, and it is as high as the pop-up after a level`, { h: day.boxH, of: size[1], week: day.week, goal: day.goal });
      }
    },
  },
  {
    name: 'day again: with a new version waiting, "Nog een keer" switches to it and then starts the puzzle',
    async run(t, { solve, closeModal, sleep }) {
      const p = await t.phone({ state: { level: 40, name: 'Ik', seen: { all: 1 } } });
      await p.evaluate(() => { show('home'); __mj.startDaily('2026-10-05'); }); await sleep(1500); await closeModal(p);
      await solve(p, 5000); await p.waitForSelector('#wAgain', { timeout: 12000 }); await sleep(1500);
      await p.evaluate(() => { updateReady = true; });
      await tapAgain(p, { closeModal, sleep }, () => !!S.afterUpdate).catch(() => {});   // (the page loads anew 0.9 s after it noted where to go)
      await p.waitForFunction(() => window.__mjReady === true && window.__mj && __mj.G && __mj.G.mode === 'daily' && !__mj.G.done, null, { timeout: 15000 });
      t.eq(await p.evaluate(() => [__mj.G.date, S.afterUpdate || null]), ['2026-10-05', null], 'after the switch that day\'s puzzle is on, once');
      await p.ctx.close();
    },
  },
];
