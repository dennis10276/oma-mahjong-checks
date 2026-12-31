/* The daily puzzle screen, 22 Dec 2026 (owner): "When you open the dagpuzzel it should show a quick animation and then make
   the calender smaller and just show the curren 2 weeks or something. The the snelste van vandaag ranking can go above the
   speel button. remove the text at the bottom alle pogingen... 30 sec."
   The calendar opens on the whole month and folds to this week and last week (features/daily/daily.js calOpen, calFold); the month
   and older months stay a tap away; the family's times stand above Speel; the rule line is gone from this screen.
   Later that day: "Let it tick all the days in the month where you made it and then collapse": the days done tick in one by
   one, the count runs up with them, and only then it folds.
   24 Dec 2026: "the fastes in your family screen should be there from the start of the month animation": the times stand under the month
   from the first moment, in the room it leaves. */
'use strict';

const TODAY = '2026-10-07';             // lib.js: the tests' fixed day, a Wednesday
const NOW = Date.parse(TODAY + 'T15:00:00');
const card = (name, av, s) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, daily: TODAY, dT: `${TODAY}:${s}` });
const routes = [[/\/js\/rules\.js/, async route => {
  const res = await route.fetch();
  route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' });
}]];
const me = 'test-me';
const seed = () => ({
  scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, members: {
    [me]: { ...card('Ik', '😎', 1), dT: '' }, 'test-riet': card('Riet', '🎅', 252), 'test-kees': card('Kees', '👴', 347), 'test-lot': card('Lotte', '🐢', 187),
  } } },
  myCircles: { [me]: { cfam: NOW - 5e8 } },
});
// me in a family of four, today's daily won in 4:02 with one helper
const famPhone = (t, extra = {}, opts = {}) => t.phone({ db: new (require('./lib').FakeDB)(seed()), routes, ...opts,
  state: { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, daily: { [TODAY]: 1 }, dayT: { d: TODAY, t: { 1: 212 }, h: { 1: 1 }, f: 242 }, ...extra }, init: () => { window.__familyLaunch = true; } });
// the days that show, in order, and what stands around them
const look = p => p.evaluate(() => {
  const shown = e => !!e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const days = [...document.querySelectorAll('#calGrid .cd')].filter(shown);
  return { days: days.map(e => +e.textContent), small: document.querySelector('#calCard').classList.contains('small'), title: document.querySelector('#calTitle').textContent,
    today: days.filter(e => e.classList.contains('today')).map(e => +e.textContent), sel: selDate,
    fam: shown(document.querySelector('#dayTimeBox .daytime')), more: shown(document.querySelector('#calMore')), less: shown(document.querySelector('#calLess')), prev: shown(document.querySelector('#calPrev')) };
});
const OCT = [...Array(31)].map((_, i) => i + 1), TWO = [28, 29, 30, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];   // Monday 28 Sept up to Sunday 11 Oct
const open = p => p.evaluate(() => document.querySelector('#btnCalendar').click());
const tapDay = (p, n) => p.evaluate(n => [...document.querySelectorAll('#calGrid .cd:not(.other)')].find(e => +e.textContent === n).click(), n);
/* The clear space around the weekday letters, in px of the drawing (owner, 22 Dec 2026: words keep a fixed distance from
   what can be pressed, 12 px above and under; "ma" stood 3 px under the month arrow). Measured as the eye sees it, like
   lib.js textGaps of the buttons thread: from a button's lip to the top of a capital, and from the tails of the letters to
   the day under them. { above: the nearest button over them, under: the nearest day done } */
const weekdayAir = p => p.evaluate(() => {
  const shown = e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }), k = shownScale(document.querySelector('#calCard'));
  const span = document.querySelector('#daily .cal-days span'), cs = getComputedStyle(span), pen = document.createElement('canvas').getContext('2d'), g = document.createRange();
  pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.selectNodeContents(span);
  const m = pen.measureText('H'), r = g.getClientRects()[0], z = r.height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent), base = r.top + m.fontBoundingBoxAscent * z;
  const lip = e => parseFloat(getComputedStyle(e).boxShadow.replace(/rgba?\([^)]*\)/, '').split('px')[1]) || 0;
  const over = [...document.querySelectorAll('#daily .cal-head button')].filter(shown).map(b => base - m.actualBoundingBoxAscent * z - b.getBoundingClientRect().bottom - lip(b) * k);
  const days = [...document.querySelectorAll('#calGrid .cd.done')].filter(shown).map(b => b.getBoundingClientRect().top - base - pen.measureText('g').actualBoundingBoxDescent * z);
  return { above: Math.round(Math.min(...over) / k), under: Math.round(Math.min(...days) / k) };
});

module.exports = [
  {
    name: 'daily small: the calendar opens on the whole month and folds to this week and last week',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 40 } });
      await open(p); await p.waitForFunction(() => [...document.querySelectorAll('#calGrid .cd:not(.other)')].every(e => e.checkVisibility({ opacityProperty: true })));
      let a = await look(p);
      t.eq([a.days, a.small, a.less, a.more, a.fam], [OCT, false, false, false, true], 'first the whole month, the family\'s times under it, no "Kleiner" yet');
      await sleep(1500);
      a = await look(p);
      t.eq(a.days, TWO, 'then two weeks: last week (it began in September) and this week');
      t.eq([a.small, a.today, a.sel, a.title], [true, [7], TODAY, 'oktober 2026'], 'today is marked and chosen, the month keeps its name');
      t.eq([a.more, a.less, a.prev, a.fam], [true, false, false, true], '"Hele maand" is the one button of the small calendar, the family\'s times stand under it');
      // a day of last month in the two weeks can be played
      await p.evaluate(() => [...document.querySelectorAll('#calGrid .cd.other')].find(e => +e.textContent === 30).click()); await sleep(100);
      t.eq([(await look(p)).sel, await p.evaluate(() => document.querySelector('#dailyDateLabel').textContent)], ['2026-09-30', 'Puzzel van 30 september'], 'a tap on 30 September chooses that day');
      // the whole month is one tap away, older months from there, and it folds back to today's two weeks
      await p.evaluate(() => document.querySelector('#calMore').click()); await sleep(1000);
      a = await look(p);
      t.eq([a.days, a.small, a.prev, a.fam], [OCT, false, true, true], '"Hele maand" opens the month, with the arrows; the times stay under it');
      await p.evaluate(() => document.querySelector('#calPrev').click()); await sleep(100);
      a = await look(p);
      t.eq([a.title, a.days.length, a.less], ['september 2026', 30, true], 'an older month is one more tap');
      await tapDay(p, 3); await sleep(100);
      t.eq((await look(p)).sel, '2026-09-03', 'a day of the older month is chosen');
      await p.evaluate(() => document.querySelector('#calLess').click()); await sleep(1000);
      a = await look(p);
      t.eq([a.days, a.small, a.title, a.sel], [TWO, true, 'oktober 2026', TODAY], '"Kleiner" goes back to the two weeks; a day that no longer shows gives way to today');
      // the screen opens the same way every time
      await p.evaluate(() => show('home')); await open(p); await sleep(150);
      t.eq((await look(p)).small, false, 'opened again: the whole month first');
      await p.evaluate(() => show('home')); await sleep(900);
      t.eq(await p.evaluate(() => curScreen), 'home', 'left before the fold: nothing happens on the home screen');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'daily small: the days done tick in one by one, the medals run up, and only then the calendar folds',
    async run(t, { sleep }) {
      const days = n => Object.fromEntries([...Array(n)].map((_, i) => [`2026-10-${String(i + 1).padStart(2, '0')}`, 1]));
      const ticks = p => p.evaluate(() => ({ on: document.querySelector('#calCard').classList.contains('ticking'), count: [...document.querySelectorAll('#calMedals .cal-n')].map(e => +e.lastChild.nodeValue).join(' '),
        at: [...document.querySelectorAll('#calGrid .cd.done:not(.other)')].map(e => [+e.textContent, parseFloat(e.style.getPropertyValue('--td')), getComputedStyle(e).animationName]) }));
      // seven days done, 1 to 7 October; first on three of them, second on two, third on one
      const p = await t.phone({ state: { pid: 'test-me', level: 40, daily: days(7), dayRes: { w: ['test-me'], d: { '2026-10': '1:0//,2:/0/,3://0,4:0//,5:0//,6:/0/' } } } });
      await open(p);
      let a = await ticks(p);
      t.eq([a.on, a.count], [true, '0 0 0'], 'the month opens with the medals at 0');
      t.eq(a.at, [1, 2, 3, 4, 5, 6, 7].map((d, i) => [d, 250 + i * 95, 'calTick']), 'each day done has its own moment, in the order of the days');
      await sleep(1400);
      t.eq([(await ticks(p)).count, (await look(p)).small], ['3 2 1', false], 'all seven ticked and counted, the month still stands');
      await sleep(1500);
      t.eq((await look(p)).days, TWO, 'then it folds to the two weeks');
      t.eq(await p.evaluate(() => document.querySelector('#calCard').classList.contains('ticking')), false, 'the ticking is over');
      // a tap during the ticking: the days stand at once, the count is right, and it still folds
      await p.evaluate(() => show('home')); await open(p); await sleep(60); await tapDay(p, 6); await sleep(60);
      a = await ticks(p);
      t.eq([a.on, a.count, a.at.map(x => x[2])], [false, '3 2 1', Array(7).fill('none')], 'a tap during the ticking: all days stand at once');
      await sleep(2600);
      t.eq([(await look(p)).small, (await look(p)).sel], [true, '2026-10-06'], 'and it still folds, with the tapped day chosen');
      await p.ctx.close();
      // a whole month done: all of it ticks within the same short time
      const q = await t.phone({ state: { level: 40, pid: 'test-me', daily: days(31), dayRes: { w: ['test-me'], d: { '2026-10': [...Array(30)].map((_, i) => `${i + 1}:0//`).join() } } }, day: '2026-10-31' });
      await open(q);
      a = await ticks(q);
      t.ok(a.at.length === 31 && a.at.every((x, i) => !i || x[1] >= a.at[i - 1][1]) && a.at[30][1] <= 1750, '31 days done: in order, the last within 1.75 s', a.at.map(x => x[1]));
      await sleep(3600);
      t.eq([(await look(q)).small, (await ticks(q)).count], [true, '30 0 0'], 'and it folds after them');
      t.eq([p.errors, q.errors], [[], []], 'no errors');
    },
  },
  {
    name: 'daily small: a tap during the opening works, and who switched motion off gets the small calendar at once',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 40 } });
      // a day of the two weeks: chosen, and the calendar still folds
      await open(p); await sleep(100); await tapDay(p, 6); await sleep(1500);
      let a = await look(p);
      t.eq([a.small, a.sel, a.days], [true, '2026-10-06', TWO], 'a tap on yesterday during the opening: chosen, and it folds');
      // the arrow: the player wants an older month, it stays open
      await p.evaluate(() => show('home')); await open(p); await sleep(100);
      await p.evaluate(() => document.querySelector('#calPrev').click()); await sleep(1500);
      a = await look(p);
      t.eq([a.small, a.title, a.less], [false, 'september 2026', true], 'a tap on the arrow during the opening: the older month stays open');
      // Speel during the opening starts the puzzle
      await p.evaluate(() => show('home')); await open(p); await sleep(100);
      await p.evaluate(() => document.querySelector('#btnPlayDaily').click()); await sleep(1500);
      t.eq(await p.evaluate(() => [curScreen, __mj.G.mode]), ['game', 'daily'], 'Speel during the opening starts the daily puzzle');
      await p.ctx.close();
      // later in the month, a day outside the two weeks: the player wants the month, it stays open
      const r = await t.phone({ state: { level: 40 }, day: '2026-10-21' });
      await open(r); await sleep(100); await tapDay(r, 3); await sleep(1500);
      a = await look(r);
      t.eq([a.small, a.sel, a.days, a.less], [false, '2026-10-03', OCT, true], 'a tap on a day outside the two weeks during the opening: chosen, the month stays open');
      await r.evaluate(() => document.querySelector('#calLess').click()); await sleep(1000);
      a = await look(r);
      t.eq([a.small, a.sel, a.days], [true, '2026-10-21', [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25]], 'Kleiner: the two weeks of 21 October, today chosen');
      await r.ctx.close();
      // motion switched off on the phone: no opening, the two weeks at once
      const q = await t.phone({ state: { level: 40 } });
      await q.emulateMedia({ reducedMotion: 'reduce' });
      await open(q); await sleep(60);
      a = await look(q);
      t.eq([a.small, a.days], [true, TWO], 'motion off: the small calendar at once');
      t.eq(await q.evaluate(() => document.querySelector('#calCard').classList.contains('ticking')), false, 'motion off: no ticking');
      await q.evaluate(() => document.querySelector('#calMore').click()); await sleep(60);
      t.eq((await look(q)).days, OCT, 'motion off: the month opens at once too');
      t.eq([p.errors, q.errors, r.errors], [[], [], []], 'no errors');
    },
  },
  {
    name: 'daily small: the family\'s times stand above Speel and all of it fits a low phone, Dutch and English',
    async run(t, { sleep }) {
      for (const size of [[320, 568], [392, 785]]) for (const lang of ['nl', 'en']) {
        const at = `${size.join('x')} ${lang}`;
        const p = await famPhone(t, { lang, daily: { [TODAY]: 1, '2026-10-01': 1, '2026-09-30': 1 } }, { size });   // (a day done in the first week that shows, in both views)
        await p.evaluate(() => fetchCircleRanking()); await sleep(400);
        await open(p); await sleep(2300);
        const air = await weekdayAir(p); t.ok(air.above >= 12 && air.under >= 12, `${at}: the weekday letters stand 12 px clear of "Hele maand" and of the days`, air);
        const m = await p.evaluate(() => {
          const r = s => document.querySelector(s).getBoundingClientRect(), sc = document.querySelector('#daily .scroll'), k = shownScale(sc);
          const cnt = document.querySelector('#calCount'), fam = r('#dayTimeBox .daytime'), play = r('#btnPlayDaily'), more = r('#calMore'), mid = r('#daily .cal-mid'), cal = r('#calCard');
          return { rows: document.querySelectorAll('#dayTimeBox .dt-row').length, text: document.querySelector('#dayTimeBox').innerText,
            order: [r('#daily .streak-card').bottom <= cal.top, cal.bottom <= fam.top, fam.bottom <= play.top], streak: document.querySelector('#daily .streak-card').checkVisibility(),
            playIn: play.bottom <= innerHeight, catchUp: document.querySelector('#btnCatchUp').checkVisibility() && r('#btnCatchUp').bottom <= innerHeight, scrolls: sc.scrollHeight - sc.clientHeight, countLines: Math.round(cnt.offsetHeight / parseFloat(getComputedStyle(cnt).lineHeight)),
            head: mid.right <= more.left && more.right <= cal.right && more.height / k >= 43.5, more: document.querySelector('#calMore').textContent };
        });
        t.eq(m.rows, 4, `${at}: four family times`);
        t.eq(m.order, [true, true, true], `${at}: streak, calendar, the family's times, then Speel`);
        // (Speel is as large as "Nog een keer" since 24 Dec 2026: on the smallest phone the catch-up button is a small scroll away)
        t.ok(m.streak && m.playIn && (size[0] === 320 ? m.scrolls <= 40 : m.catchUp && m.scrolls === 0), `${at}: the streak card, four times and Speel are whole on the screen, the catch-up button too or a small scroll away`, m);
        t.ok(m.countLines === 1 && m.head, `${at}: the month's count is one line beside "${m.more}", a button of 44 px`, m);
        t.eq(m.more, lang === 'nl' ? 'Hele maand' : 'Whole month', `${at}: the button's words`);
        t.ok(!/30 sec|tellen mee|Every try/.test(m.text), `${at}: no rule line under the times`, m.text);
        t.ok(/4:02/.test(m.text) && !/Jouw tijd|Your time/.test(m.text), `${at}: my time stands in my row, not once more under it`, m.text);
        // the win screen keeps the rule where it just counted: after a try with a helper, not after a clean one
        const win = await p.evaluate(() => { S.dayT.k = 1; const a = dayTimeHTML(true); S.dayT.k = 0; const b = dayTimeHTML(true); return [a, b].map(h => /\+30 sec/.test(h)); });
        t.eq(win, [true, false], `${at}: the win screen says "+30 sec" only after a helper`);
        // the whole month fits too, with the family's times in the room it leaves
        await p.evaluate(() => document.querySelector('#calMore').click()); await sleep(1100);
        const air2 = await weekdayAir(p); t.ok(air2.above >= 12 && air2.under >= 12, `${at}: the weekday letters stand 12 px clear of the month arrow and of the days, whole month`, air2);
        const mo = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), sc = document.querySelector('#daily .scroll');
          return { fam: document.querySelector('#dayTimeBox .daytime').checkVisibility({ visibilityProperty: true }), less: r('#calLess').bottom <= r('#btnPlayDaily').top, playIn: r('#btnPlayDaily').bottom <= innerHeight, kept: sc.scrollHeight - sc.scrollTop - sc.clientHeight, end: (sc.scrollTop = 1e4, r('#btnCatchUp').bottom <= innerHeight) }; });
        // emoji that are drawn higher than ours (Windows: the catch-up button was 48, not 47, and the scroll 116) make the button no higher
        const tall = await p.evaluate(() => { const c = document.querySelector('#btnCatchUp'), h = document.querySelector('#dayTimeBox .dr-tabs'), i = document.createElement('span'), was = [c.offsetHeight, h.offsetHeight]; i.style.fontSize = '1.3em'; i.textContent = 'Å'; c.prepend(i); const up = c.offsetHeight; i.remove(); return { was, up }; });
        t.eq([tall.was, tall.up], [[47, size[0] === 320 ? 38 : 42], 47], `${at}: the catch-up button is as high with emoji that are drawn higher, and the two tabs are 42 px, 38 on a low phone`, tall);
        t.eq([mo.fam, mo.less, mo.playIn, mo.end], [true, true, true, true], `${at}: the whole month, "Kleiner", the times and Speel are whole on the screen, the catch-up button at most a small scroll under it`); t.ok(mo.kept <= 125, `${at}: a small scroll, no more than that button and a row (the tabs are 18 px higher than the old heading)`, mo);
        t.eq(p.errors, [], `${at}: no errors`);
        await p.ctx.close();
      }
    },
  },
  {
    name: 'daily small: the medals never touch "Hele maand", also not while the calendar folds',
    async run(t, { sleep }) {
      // a still of 24 Dec 2026 showed them touching: it was taken halfway the fold with the button's fade switched off.
      // The button may only be seen once the count has slid out of its way (style.css calIn, features/daily/daily.js calFold).
      for (const [lang, n, size] of [['nl', 0], ['nl', 31], ['en', 0], ['en', 31], ['en', 31, [320, 568]]]) {
        const daily = Object.fromEntries([...Array(n)].map((_, i) => [`2026-10-${String(i + 1).padStart(2, '0')}`, 1]));
        const p = await t.phone({ size: size || [392, 785], state: { level: 40, pid: 'test-me', lang, daily, dayRes: { w: ['test-me'], d: { '2026-10': [...Array(n && 30)].map((_, i) => `${i + 1}:${['0//', '/0/', '//0'][i % 3]}`).join() } } }, day: '2026-10-31' });
        await p.evaluate(() => {
          window.airs = [];
          const c = document.querySelector('#calCount'), b = document.querySelector('#calMore'), g = document.createRange();
          (function frame() {
            if (b.offsetParent && +getComputedStyle(b).opacity > 0) { g.selectNodeContents(c.firstChild); airs.push((b.getBoundingClientRect().left - g.getBoundingClientRect().right) / shownScale(b)); }
            requestAnimationFrame(frame);
          })();
        });
        await open(p); await sleep(n ? 3600 : 1500);
        const airs = await p.evaluate(() => airs);
        t.ok(airs.length > 5 && Math.min(...airs) >= 10 && airs.at(-1) >= 12, `${lang}, ${n} of 31 done${size ? ', 320x568' : ''}: 12 px between the medals and the button, and never under 10 while it fades in`, { frames: airs.length, least: Math.min(...airs), end: airs.at(-1) });
        await p.ctx.close();
      }
    },
  },
  // (the win pop-up's time box has its own file: t_win_time.js)
];
