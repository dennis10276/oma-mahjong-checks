/* The links under the win pop-up's green button are one kind. The Checker, 22 Dec 2026, on the daily puzzle's win pop-up
   without a family: three links (then Ranglijst, Kalender, Menu; since 24 Dec Level, Kalender, Menu), two with the picture above the word because they did not fit
   on one line, and Menu with it beside the word, standing lower. Now three links each have the picture above the word;
   two links (an ordinary level) each stand on one line. */
'use strict';

const look = () => [...document.querySelectorAll('#modalBox .win-links .win-link')].map(b => { const r = b.getBoundingClientRect(), i = b.querySelector('.wl-i').getBoundingClientRect(), w = b.querySelector('.wl-w'), q = w.getBoundingClientRect();
  const g = document.createRange(); g.selectNodeContents(w); const lines = new Set([...g.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top))).size;
  return { id: b.id, top: Math.round(r.top), h: Math.round(r.height), above: i.bottom <= q.top + 2, beside: Math.abs((i.top + i.bottom) / 2 - (q.top + q.bottom) / 2) < 6 && i.right <= q.left + 1,
    icoTop: Math.round(i.top - r.top), wordTop: Math.round(q.top - r.top), lines, inside: q.left >= r.left + 2 && q.right <= r.right - 2 && i.left >= r.left && i.right <= r.right, word: w.textContent }; });
const same = (list, k) => new Set(list.map(x => x[k])).size === 1;

// (a family of four that has all played today's daily puzzle: tests/t_win_time.js has the same seed)
const TODAY = '2026-10-07', NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
const card = (name, av, s) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, daily: TODAY, dT: `${TODAY}:${s}` });
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const seed = () => ({ scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } }, myCircles: { [me]: { cfam: NOW - 5e8 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5,
    members: { [me]: { ...card('Ik', '😎', 1), dT: '', daily: '' }, 'test-lot': card('Lot', '🐢', 187), 'test-riet': card('Riet', '🎅', 252), 'test-kees': card('Kees', '👴', 347) } } } });

module.exports = [{
  /* The Checker, 22 Dec 2026: at 320x568 the daily win pop-up had no "Nog 80 pt tot Brons" bar and one family row fewer
     than at 392x785 (rules by the window's height; both left this pop-up on 24 Dec). The owner's rule: the same on every phone. */
  name: 'win pop-up: the smallest phone shows what the owner\'s phone shows (every part, every family time), nothing scrolls',
  async run(t, { FakeDB, solve, closeModal, sleep }) {
    const seen = {};
    for (const fam of [false, true]) for (const [w, h] of [[392, 785], [320, 568], [360, 640]]) {
      const p = await t.phone({ size: [w, h], ...(fam ? { db: new FakeDB(seed()), routes, init: () => { window.__familyLaunch = true; } } : {}),
        state: { level: 40, name: 'Ik', avatar: '😎', pid: me, seen: { all: 1 }, daily: { '2026-10-06': 1 }, streak: 5, lastDaily: '2026-10-06', ...(fam ? { circleCur: 'cfam', rankScope: 'fam' } : {}) } });
      if (fam) { await p.evaluate(() => fetchCircleRanking()); await sleep(300); }
      await p.evaluate(() => { show('home'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 212; saveCur(); });
      await solve(p, 5000); await p.waitForSelector('#modalBox #wMenu', { timeout: 15000 }); await sleep(3200);
      const m = await p.evaluate(() => { const b = document.querySelector('#modalBox'), vis = e => e.checkVisibility() && e.getBoundingClientRect().height > 0, r = b.getBoundingClientRect();
        // (lines of words: the rows of letters, a picture in the line may sit a px or two higher or lower)
        const lines = e => { const g = document.createRange(); g.selectNodeContents(e); let n = 0, last = -99; for (const y of [...g.getClientRects()].filter(x => x.width > 1).map(x => (x.top + x.bottom) / 2).sort((a, b) => a - b)) if (y - last > 6) { n++; last = y; } return n; };
        return { parts: [...b.querySelectorAll('[id]')].filter(vis).map(e => e.id), gone: ['#wGoal', '#wRanking', '.fam-row', '.win-two'].filter(q => b.querySelector(q)),
          timeRows: [...b.querySelectorAll('.dt-row')].filter(vis).length,
          stars: Math.round(parseFloat(getComputedStyle(b.querySelector('.stars .st')).fontSize)), againLines: lines(b.querySelector('#wAgain')),
          scroll: b.scrollHeight - b.clientHeight, inside: r.top >= 0 && r.bottom <= innerHeight + 1 }; });
      const at = `${fam ? 'with a family' : 'alone'}, ${w}x${h}`, own = seen[fam];
      t.eq(m.gone, [], `${at}: the week's list, the bar to the next cup and Ranglijst are not in the daily pop-up (owner, 24 Dec 2026: smaller again)`);
      t.ok(m.scroll <= 1 && m.inside, `${at}: the whole pop-up is on the screen, nothing scrolls`, m);
      if (fam) t.eq(m.timeRows, 3, `${at}: the first three of the family stand in the times (the fourth is on the daily screen)`);
      if (!own) seen[fam] = m;
      else t.eq([m.parts, m.timeRows, m.stars, m.againLines], [own.parts, own.timeRows, own.stars, own.againLines], `${at}: the same parts, rows, stars and button as on the owner's phone`);
      await p.context().close();
    }
  },
}, {
  name: 'win links: three links under the green button all have the picture above the word; two stand on one line; 320 to 430 wide, Dutch and English',
  async run(t, { solve, closeModal, sleep }) {
    for (const [w, h] of [[392, 785], [320, 568], [360, 640], [430, 932]]) for (const lang of ['nl', 'en']) {
      const p = await t.phone({ size: [w, h], state: { level: 40, lang, name: 'Sanne', pid: 'test-links', seen: { all: 1 } } }), at = `${w} ${lang}`;
      await p.evaluate(() => { show('home'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
      await solve(p, 5000); await p.waitForSelector('#modalBox #wMenu', { timeout: 15000 }); await sleep(2200);
      const three = await p.evaluate(look);
      t.eq(three.map(x => x.id), ['wNext', 'wCalendar', 'wMenu'], `${at}: the daily puzzle: three links`);
      t.ok(three.every(x => x.above && x.lines === 1 && x.inside) && same(three, 'top') && same(three, 'h') && same(three, 'icoTop') && same(three, 'wordTop'), `${at}: each one its picture above its word, the pictures on one line and the words on one line`, three);
      t.ok(three.every(x => x.h >= 44), `${at}: each 44 px high or more`, three.map(x => x.h));
      await p.evaluate(() => { modalOnClose = null; closeModal(); S.chalDay = todayKey(); __mj.startLevel(20); });   // (the challenge was offered today already: its small button is not there) await p.waitForFunction(() => __mj.G && __mj.G.key === 'L20'); await sleep(600);
      await solve(p, 4000); await p.waitForSelector('#modalBox #wMenu', { timeout: 15000 }); await sleep(1800);
      const two = await p.evaluate(look);
      t.eq(two.map(x => x.id), ['wRanking', 'wMenu'], `${at}: an ordinary level: two links`);
      t.ok(two.every(x => x.beside && x.lines === 1 && x.inside) && same(two, 'top') && same(two, 'h'), `${at}: each one on one line, the picture before the word`, two);
      await p.context().close();
    }
  },
}];
