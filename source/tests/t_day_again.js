/* After a daily puzzle the win pop-up offers the same puzzle again first (features/win.js). The owner, 23 Dec 2026: "Make it
   easy to retry a daypuzzel instead of it linking you to main level. Sometimes you wanna repeat to get lower time", and pinned on
   the green "Volgende: level 120" of the live pop-up: "We want after a win you ccan retry easy to beat best time!".
   "Nog een keer" is the green button, with my time to beat under it where times are kept; the level stands beside it in white. */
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
  const sub = a && a.querySelector('small'), big = b.querySelector('.dt-big'), prev = a && a.parentElement.previousElementSibling;
  return { again: a && a.querySelector('b').textContent, sub: sub ? sub.textContent : '', subPx: sub ? parseFloat(getComputedStyle(sub).fontSize) : 0, big: big ? big.textContent : '',
    aCls: a ? a.className : '', nCls: n.className, next: n.textContent, nPx: parseFloat(getComputedStyle(n).fontSize), a: a && box(a), n: box(n), want: b.querySelectorAll('.want').length,
    gapAbove: a && prev ? Math.round(a.getBoundingClientRect().top / z - prev.getBoundingClientRect().bottom / z) : null, prev: prev ? prev.id || prev.className : '',
    oneLine: a ? [a.querySelector('b'), sub, n].filter(Boolean).every(e => e.getClientRects().length === 1 && e.scrollWidth <= e.clientWidth + 1) : true,
    fits: b.scrollHeight <= b.clientHeight + 1 && b.getBoundingClientRect().bottom <= innerHeight + 1 };
});

module.exports = [
  {
    /* Fails before 23 Dec 2026: the pop-up after a daily puzzle had no way to play it again, its green button led to a level. */
    name: 'day again: after a daily puzzle "Nog een keer" is the green button and starts the same puzzle, the level stands beside it',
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
        t.ok(/\bbig-btn\b/.test(a.aCls) && /\bplay\b/.test(a.aCls) && /\bwant\b/.test(a.aCls) && a.want === 1 && /\bbtn2\b/.test(a.nCls) && !/big-btn|play/.test(a.nCls) && a.next === 'Level 40 ▶',
          `${at}: it is the one green button we want most; the level stands beside it as a white button`, a);
        t.ok(a.a.top === a.n.top && a.a.h === a.n.h && a.a.h >= 44 && a.a.w > a.n.w && a.n.w >= 100 && a.oneLine && a.subPx >= 15 && a.nPx >= 15 && a.fits,
          `${at}: side by side at one height, the green one the wider, every word on one line, letters of 15 px or more, and the pop-up fits`, a);
        const g = await again();
        t.eq([g.mode, g.date, g.whole, g.sec < 5], ['daily', TODAY, true, true], `${at}: one tap starts today's puzzle again, whole, with the clock at 0`);
        const b = await win(95);
        t.ok(/^Sneller dan 1:3\d\?$/.test(b.sub) && b.sub === `Sneller dan ${b.big}?`, `${at}: after a faster win the time to beat is the new one`, b);
        await again(); const c = await win(300);
        t.ok(c.sub === b.sub && c.fits, `${at}: after a slower one it stays my fastest`, [c.sub, b.sub]);
        // a puzzle of an earlier day, and one of longer ago than the times are kept
        await start('2026-10-05'); const d = await win(120);
        t.ok(/^Sneller dan 2:0\d\?$/.test(d.sub) && d.a.top === d.n.top && d.fits, `${at}: an earlier day's puzzle gets it too`, d);
        t.eq((await again()).date, '2026-10-05', `${at}: and it starts that day's puzzle`);
        await start('2026-09-15'); const e = await win(120);
        t.ok(e.again === '↻ Nog een keer' && e.sub === '' && e.big === '' && e.a.top === e.n.top && e.a.h === e.n.h && e.fits, `${at}: a puzzle of three weeks ago: again without a time, as no times are kept there`, e);
        t.eq((await again()).date, '2026-09-15', `${at}: and it starts that day's puzzle`);
        // she came to the daily from a hard level: "Terug naar level" is the wanted one, the row stands a button's distance under it
        await p.evaluate(day => { S.exit = { k: 'L84', m: 'steep', lv: 84, d: day }; save(); }, TODAY);
        await start(TODAY); const f = await win(400);
        t.ok(f.want === 1 && !/\bwant\b/.test(f.aCls) && f.prev === 'wBack' && f.gapAbove >= 15 && f.a.top === f.n.top && f.fits, `${at}: with "Terug naar level 84" above it there is still one wanted button, and 10 px of air under its edge`, f);
        await p.evaluate(() => { delete S.exit; save(); });
        // English
        await p.evaluate(() => setLang('en')); await start(TODAY); const en = await win(500);
        t.ok(en.again === '↻ Play again' && en.sub === b.sub.replace('Sneller dan', 'Faster than') && en.next === 'Level 40 ▶' && en.oneLine && en.fits, `${at}: English`, en);
        await p.evaluate(() => setLang('nl'));
        // a level's win pop-up is as it was
        await closeModal(p); await p.evaluate(() => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startLevel(40); }); await sleep(1500); await closeModal(p);
        await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(1200);
        const lv = await row(p);
        t.ok(lv.again === null && /big-btn play want/.test(lv.nCls) && lv.next === 'Volgende: level 41 ▶', `${at}: after a level nothing changed: the green button is the next level`, lv);
        t.eq(p.errors, [], `${at}: no errors`);
        await p.ctx.close();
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
