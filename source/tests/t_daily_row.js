/* The daily button on home is laid out in fixed places (the owner, 22 Dec 2026, on his own phone, where "🔥 4" and
   "🥇 Tommybeer🐻 0:59" each stood on two lines with two pictures squeezed between them: "The dagpuzzel things look messy.
   Make it look structured"). The streak stands in the corner beside the title; the second line is one row: the pictures of who
   did it, the medal, the name and the time. Only a long name gets shorter; the time is always whole. */
'use strict';
const TODAY = '2026-10-07', NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
const card = (name, av, extra = {}) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...extra });
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const seed = (name, n, fast = 59) => ({ scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  circles: { cfam: { name: 'Tile Life', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, members: { [me]: card('Ik', '😎'),
    'test-a': card(name, '🎅', { daily: TODAY, dT: TODAY + ':' + fast }), 'test-b': card('Draakje', '🐲', { daily: TODAY, dT: TODAY + ':' + (fast + 288) }),
    ...(n > 2 ? { 'test-c': card('Oma Riet', '👵', { daily: TODAY, dT: TODAY + ':' + (fast + 341) }) } : {}) } } }, myCircles: { [me]: { cfam: NOW - 5e8 } } });
const days = (n, from = 0) => Object.fromEntries(Array.from({ length: n }, (_, i) => [new Date(Date.parse(TODAY) - (i + from) * 864e5).toISOString().slice(0, 10), 3]));
// how the button stands: every part of the second line with its place, the chip beside the title, the time
const look = () => { const b = document.querySelector('#btnDaily'), l = b.querySelector('#dailyLabel'), q = b.getBoundingClientRect(), z = q.width / b.offsetWidth, box = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, mid: (r.top + r.bottom) / 2, w: r.width }; };
  const parts = [...l.querySelectorAll('.daily-face, .dl-name, .dl-time')].filter(e => e.checkVisibility()).map(box), g = document.createRange(); g.selectNodeContents(l);
  const lines = []; for (const r of g.getClientRects()) if (r.width > 1 && !lines.some(y => Math.abs(y - (r.top + r.bottom) / 2) < r.height * .6 + 6)) lines.push((r.top + r.bottom) / 2);
  const chip = b.querySelector('#dailyHomeReward'), title = b.querySelector('.daily-top b'), time = b.querySelector('.dl-time'), name = b.querySelector('.dl-name');
  return { h: Math.round(q.height), lines: lines.length, out: parts.filter(p => p.l < q.left + 4 || p.r > q.right - 4).length, rows: Math.round(Math.max(0, ...parts.map(p => p.mid)) - Math.min(...parts.map(p => p.mid), 1e9)),
    chip: chip.hidden ? '' : chip.textContent, chipAt: chip.hidden ? null : (c => [Math.round((q.right - c.right) / z), Math.round((c.top - q.top) / z), Math.round(c.height / z)])(chip.getBoundingClientRect()), titleAt: Math.round((title.getBoundingClientRect().top - q.top) / z),   // (in drawn px)
 chipBeside: !chip.hidden && Math.abs(box(chip).mid - box(title).mid) < 8 && box(chip).l >= box(title).r - 1,
    time: time ? time.textContent : '', timeWhole: !!time && time.scrollWidth <= time.clientWidth + 1 && box(time).w > 20, name: name ? [name.textContent, name.scrollWidth > name.clientWidth + 1] : null,
    // the top row: the title, the pictures of who played (only whole ones, between the title and the corner), my streak; all inside the button
    ...(() => { const f = b.querySelector('#dailyFaces'), fr = f.getBoundingClientRect(), T = title.getBoundingClientRect(), C = chip.hidden ? null : chip.getBoundingClientRect();
      const more = f.querySelector('.more:not([hidden])'), pics = [...f.querySelectorAll('.daily-face:not([hidden]):not(.more)')].map(e => e.getBoundingClientRect()), seen = pics.filter(r => r.bottom > fr.top + 1 && r.top < fr.bottom - 1 && r.right > fr.left + 1 && r.left < fr.right - 1);
      return { all: seen.length + (more ? Number(more.textContent) : 0), faces: seen.length, cut: seen.filter(r => r.left < fr.left - .5 || r.right > fr.right + .5 || r.top < fr.top - .5 || r.bottom > fr.bottom + 4.5).length,
        between: seen.every(r => r.left >= T.right - 1 && (!C || r.right <= C.left + 1) && Math.abs((r.top + r.bottom) / 2 - (T.top + T.bottom) / 2) < 6),
        topIn: T.left >= q.left + 4 && (C ? C.right : T.right) <= q.right - 4 && (!C || C.left >= T.right), inLabel: l.querySelectorAll('.daily-face:not(.dl-me .daily-face)').length }; })() }; };

module.exports = [{
  // (the owner, 25 Dec 2026: four of the family stood under the calendar, two of them on the button)
  name: 'daily row: everybody of the family who has a time under the calendar is on the button, as a picture or counted in "+N"',
  async run(t, { sleep }) {
    const { FakeDB } = require('./lib');
    for (const lang of ['nl', 'en']) for (const n of [1, 2, 4, 7]) for (const streak of [4, 128]) {
      const db = seed('Anna', 2), fam = db.circles.cfam; fam.n = n + 1;
      fam.members = Object.fromEntries([[me, card('Ik', '😎')], ...['🎅', '🐲', '👵', '🦊', '🐼', '🐸', '🦉'].slice(0, n).map((av, i) => ['test-' + i, card('Speler ' + i, av, { daily: TODAY, dT: TODAY + ':' + (300 - i * 20) })])]);
      const p = await t.phone({ size: [392, 785], db: new FakeDB(db), routes, state: { level: 352, lang, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, daily: days(streak) }, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(300); await p.evaluate(() => { closeModal(); show('home'); }); await sleep(300);
      const a = await p.evaluate(look), list = await p.evaluate(() => dayTimeList().filter(e => !e.me).length), at = `${lang} ${n} played, streak ${streak}`;
      t.ok(list === n && a.all === n, `${at}: ${list} under the calendar, ${a.all} on the button`, a);
      t.ok(a.cut === 0 && a.between && a.topIn, `${at}: every picture whole, between the title and the streak`, a);
      if (streak < 10) t.ok(a.faces === Math.min(n, n > 4 ? 3 : 4), `${at}: four pictures have room, or three and a number (${a.faces})`, a);
      await p.context().close();
    }
  },
}, {
  name: 'daily row: the streak, the pictures, the fastest name and the time stand in fixed places on one row, 320 to 430 wide, Dutch and English',
  async run(t, { sleep }) {
    const { FakeDB } = require('./lib');
    for (const [w, h] of [[392, 785], [320, 568], [360, 640], [430, 932]]) for (const lang of ['nl', 'en']) for (const [name, n] of [['Tommybeer🐻', 2], ['Oma Elisabeth-Marie 🌻🌻', 3]]) {
      const p = await t.phone({ size: [w, h], db: new FakeDB(seed(name, n)), routes, state: { level: 352, lang, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, daily: days(4) }, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(400); await p.evaluate(() => { closeModal(); show('home'); }); await sleep(400);
      const a = await p.evaluate(look), at = `${w} ${lang} ${name}`;
      t.ok(a.lines === 1 && a.rows <= 6 && a.out === 0, `${at}: the second line is one row, nothing outside the button`, a);
      t.ok(a.time === '0:59' && a.timeWhole, `${at}: the time is whole`, a);
      t.ok(/🔥\s*4/.test(a.chip) && a.chipBeside, `${at}: the streak stands in the corner beside the title`, a);
      t.ok(a.name && a.name[0].startsWith(name.slice(0, 4)), `${at}: the name is there`, a);
      // (the owner, 22 Dec 2026: "show between dagpuzzel and fire the icons of people that played it")
      t.ok(a.all === n && a.cut === 0 && a.between && a.inLabel === 0 && a.topIn, `${at}: the pictures of who played stand between the title and the streak, each one whole or left out, all inside the button`, a);
      if (w >= 392) t.ok(a.faces >= 2, `${at}: on the owner's phone and wider at least two pictures have room (${a.faces})`);
      // today still open: one line under the title, and no reward on the button (the owner: "get rid of the +20pt 4 coins on the button")
      await p.evaluate(d => { S.daily = d; show('home'); }, days(3, 1)); await sleep(300);
      const o = await p.evaluate(look);
      t.ok(o.lines === 1 && !/pt|🪙/.test(await p.evaluate(() => document.querySelector('#btnDaily').innerText)) && o.cut === 0 && o.between && o.topIn, `${at}: today still open is one line, no reward on the button, the pictures beside the title`, o);
      // (the owner, 22 Dec 2026, on the fire of a day not played yet, which stood on the second line: "this should be in the same spot always")
      t.ok(/^🔥\s*3$/.test(o.chip) && o.chipBeside && !/🔥/.test(await p.evaluate(() => document.querySelector('#dailyLabel').innerText)), `${at}: today still open: the streak stands in the corner chip, not on the second line`, o);
      t.ok(a.h <= o.h + 1, `${at}: the button is no higher than with a puzzle still open (${a.h} and ${o.h})`);
      await p.context().close();
    }
  },
}, {
  // (the owner, 22 Dec 2026, on the row with the fastest name: "Make it look cooler if you are the current #1")
  name: 'daily row: when I am the fastest today the line is a gold bar with my own picture, a crown and my time, whole on every phone, without a glow',
  async run(t, { sleep }) {
    const { FakeDB } = require('./lib');
    for (const [w, h] of [[392, 785], [320, 568], [430, 932]]) for (const lang of ['nl', 'en']) for (const f of [45, 765]) {
      const p = await t.phone({ size: [w, h], db: new FakeDB(seed('Tommybeer🐻', 3, f + 14)), routes, state: { level: 352, lang, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, daily: days(4), dayT: { d: TODAY, t: { 1: f }, h: { 1: 0 }, f } }, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(400); await p.evaluate(() => { closeModal(); show('home'); }); await sleep(400);
      const at = `${w} ${lang} ${f}s`, a = await p.evaluate(() => { const b = document.querySelector('#btnDaily'), bar = b.querySelector('.dl-fast.me'), q = b.getBoundingClientRect(); if (!bar) return { bar: false, text: b.innerText };
        const r = bar.getBoundingClientRect(), name = bar.querySelector('.dl-name'), time = bar.querySelector('.dl-time'), kids = [...bar.children].map(e => e.getBoundingClientRect()), cs = getComputedStyle(bar);
        return { bar: true, h: Math.round(q.height), inside: r.left >= q.left + 4 && r.right <= q.right - 4 && kids.every(k => k.left >= r.left - 1 && k.right <= r.right + 1), apart: kids.every((k, i) => !i || k.left >= kids[i - 1].right - 1),
          whole: name.scrollWidth <= name.clientWidth + 1 && time.scrollWidth <= time.clientWidth + 1, name: name.textContent, time: time.textContent, mine: bar.querySelector('.daily-face').textContent, crown: !!bar.querySelector('.dl-me i'),
          faces: [...b.querySelectorAll('.dl-faces .daily-face')].filter(e => e.checkVisibility()).length, room: Math.round((r.top - b.querySelector('#dailyHomeReward').getBoundingClientRect().bottom) / (q.width / b.offsetWidth)), under: Math.round((q.bottom - r.bottom) / (q.width / b.offsetWidth)),   // (in drawn px: a smaller phone shows the owner's picture scaled)
           glow: cs.boxShadow + ' ' + cs.animationName, size: parseFloat(getComputedStyle(name).fontSize) }; });
      t.ok(a.bar && a.inside && a.apart && a.whole, `${at}: the gold bar stands inside the button, the words and the time whole and apart`, a);
      t.ok(a.bar && a.name === (lang === 'nl' ? 'Jij bent #1' : 'You are #1') && a.time === (f === 45 ? '0:45' : '12:45') && a.mine === '😎' && a.crown && a.faces === 0, `${at}: my own picture with the crown, the words, my time`, a);
      t.ok(a.bar && a.glow === 'none none' && a.size >= 15, `${at}: no glow, no movement, letters of at least 15 px`, a);
      t.ok(a.bar && a.room >= 7 && a.under >= 6, `${at}: the gold bar keeps its distance from the streak chip above it and from the button's lower edge (the owner: "distance between fire white and yellow of button is too small")`, a);
      const other = await p.evaluate(() => { S.dayT = null; show('home'); return Math.round(document.querySelector('#btnDaily').getBoundingClientRect().height); });
      t.ok(a.h <= other + 3, `${at}: the button is as high as when another is the fastest (${a.h} and ${other})`);
      await p.context().close();
    }
  },
}, {
  // (the owner, 22 Dec 2026: "what do you see when you get overtaken", and the same day: "I want to know my time after the dagpuzzel and how far away from the family")
  name: 'daily row: once someone is faster than I, my own place stands first on the row, with the fastest name and time',
  async run(t, { sleep }) {
    const { FakeDB } = require('./lib');
    for (const [w, h] of [[392, 785], [320, 568], [430, 932]]) for (const lang of ['nl', 'en']) for (const [f, place, name] of [[70, 2, 'Tommybeer🐻'], [380, 3, 'Oma Elisabeth-Marie 🌻🌻']]) {
      const p = await t.phone({ size: [w, h], db: new FakeDB(seed(name, 3)), routes, state: { level: 352, lang, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, daily: days(4), dayT: { d: TODAY, t: { 1: f }, h: { 1: 0 }, f } }, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(400); await p.evaluate(() => { closeModal(); show('home'); }); await sleep(400);
      const at = `${w} ${lang} place ${place}`, a = await p.evaluate(look), chip = await p.evaluate(() => { const c = document.querySelector('#dailyLabel .dl-mine'), l = document.querySelector('#dailyLabel'); if (!c) return null;
        const r = c.getBoundingClientRect(), n = l.querySelector('.dl-fast').getBoundingClientRect(), q = l.getBoundingClientRect();
        return { text: c.textContent, whole: c.scrollWidth <= c.clientWidth + 1, first: r.left >= q.left - 1 && r.right <= n.left, mid: Math.abs((r.top + r.bottom) / 2 - (n.top + n.bottom) / 2) < 4, size: parseFloat(getComputedStyle(c).fontSize), gold: !!l.querySelector('.dl-fast.me'), faces: [...l.querySelectorAll('.daily-face')].filter(e => e.checkVisibility()).length }; });
      t.ok(chip && chip.text === `${lang === 'nl' ? 'Jij' : 'You'} #${place}` && chip.whole && chip.first && chip.mid && chip.size >= 15 && !chip.gold && chip.faces === 0, `${at}: my place stands first on the row, whole`, chip);
      t.ok(a.lines === 1 && a.out === 0 && a.time === '0:59' && a.timeWhole && a.name && a.name[0].startsWith(name.slice(0, 3)), `${at}: one row with the fastest name and the whole time`, a);
      await p.context().close();
    }
  },
}, {
  // (the owner, 22 Dec 2026: "this should be in the same spot always")
  name: 'daily row: the streak and the title stand in the same spot on every day: played or not, another the fastest, I the fastest, overtaken',
  async run(t, { sleep }) {
    const { FakeDB } = require('./lib');
    for (const [w, h] of [[392, 785], [320, 568], [430, 932]]) for (const lang of ['nl', 'en']) {
      const p = await t.phone({ size: [w, h], db: new FakeDB(seed('Tommybeer🐻', 3)), routes, state: { level: 352, lang, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, daily: days(4) }, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(400); await p.evaluate(() => { closeModal(); show('home'); }); await sleep(400);
      const mine = f => ({ d: TODAY, t: { 1: f }, h: { 1: 0 }, f }), seen = {};
      for (const [what, daily, dayT] of [['played, another the fastest', days(4), null], ['not played yet', days(3, 1), null], ['I am the fastest', days(4), mine(45)], ['overtaken', days(4), mine(70)]]) {
        await p.evaluate(([d, x]) => { S.daily = d; S.dayT = x; show('home'); }, [daily, dayT]); await sleep(350);
        seen[what] = await p.evaluate(look);
        t.ok(/^🔥\s*\d+$/.test(seen[what].chip) && seen[what].chipBeside && seen[what].topIn, `${w} ${lang}, ${what}: the streak stands in the corner chip beside the title`, seen[what]);
      }
      const spots = Object.values(seen).map(x => [...x.chipAt, x.titleAt]), first = spots[0];
      // (the owner, 22 Dec 2026: "the white box around the fire a bit smaller": it was 33 px high, higher than the title beside it)
      t.ok(first[2] <= 28 && first[2] >= 24, `${w} ${lang}: the chip is no higher than the title beside it (${first[2]} px)`);
      t.ok(spots.every(s => s.every((v, i) => Math.abs(v - first[i]) <= 1)), `${w} ${lang}: the chip and the title stand in the same spot in all four (from the right, from the top, the chip's height, the title's top)`, Object.fromEntries(Object.keys(seen).map((k, i) => [k, spots[i]])));
      await p.context().close();
    }
  },
}, {
  // the owner, 23 Dec 2026, on the still next to the released game: "Are the letters the same as live? I like live letters more if not the same" (the word was 24 px in the trial)
  name: 'daily row: the letters on home\'s two big buttons are those of the released game, as drawn: Spelen 26, its level 16, Dagpuzzel 25, its second line 16',
  async run(t, { sleep }) {
    for (const [w, h] of [[392, 785], [320, 568]]) {
      const p = await t.phone({ size: [w, h], state: { level: 120, pid: 'test-letters', name: 'Ik', seen: { all: 1 } } });
      await p.evaluate(() => { closeModal(); show('home'); }); await sleep(300);
      const f = await p.evaluate(() => ['#btnPlay b', '#btnPlay small', '#btnDaily .daily-top b', '#dailyLabel'].map(s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize)));
      t.eq(f, [26, 16, 25, 16], `${w}x${h}: the drawn letters`);
      await p.context().close();
    }
  },
}, {
  // (the owner, 24 Dec 2026: "on the home screen daily puzzle button I dont see who is current #1 with their time ti beat instead of today is still open")
  name: 'daily row: not played yet: the fastest of today and the time to beat, with a streak or without; "be the first" when nobody in the family played',
  async run(t, { sleep }) {
    const { FakeDB } = require('./lib');
    for (const [w, h] of [[392, 785], [320, 568]]) for (const lang of ['nl', 'en']) for (const streak of [0, 1, 3]) for (const played of [true, false]) {
      const db = seed('Oma Elisabeth-Marie 🌻🌻', 3);
      if (!played) for (const m of Object.values(db.circles.cfam.members)) { delete m.daily; delete m.dT; }
      const p = await t.phone({ size: [w, h], db: new FakeDB(db), routes, state: { level: 352, lang, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, daily: days(streak, 1) }, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(400); await p.evaluate(() => { closeModal(); show('home'); }); await sleep(400);
      const at = `${w} ${lang} streak ${streak}`, a = await p.evaluate(look), text = await p.evaluate(() => document.querySelector('#dailyLabel').textContent.trim());
      if (played) t.ok(/^🥇/.test(text) && a.name && a.name[0].startsWith('Oma') && a.time === '0:59' && a.timeWhole, `${at}: the fastest and the time to beat`, text);
      else t.eq(text, lang === 'nl' ? 'Wees vandaag de eerste' : 'Be the first today', `${at}: nobody played yet`);
      t.ok(a.lines === 1 && a.out === 0, `${at}: one row, inside the button`, a);
      if (!played) {   // I am the first of the family to finish: number one already
        await p.evaluate(([d, day]) => { S.daily = d; S.dayT = { d: day, t: { 1: 83 }, h: { 1: 0 }, f: 83 }; show('home'); }, [days(streak + 1), TODAY]); await sleep(350);
        t.eq(await p.evaluate(() => ['.dl-fast.me .dl-name', '.dl-time'].map(q => (document.querySelector('#dailyLabel ' + q) || {}).textContent)), [lang === 'nl' ? 'Jij bent #1' : 'You are #1', '1:23'], `${at}: the first to finish is #1, with the time`);
      }
      await p.context().close();
    }
  },
}];
