/* On the daily screen Speel keeps one distance to the family's times and glides with them; on the win pop-up the buttons stay where they are when times come in, and the level button after a daily win is
   the big button of home. The owner, 24 Dec 2026, on the level button of that pop-up: "This button should be sign of steep and
   green button or sunny and orange homescreen button depending on which is highest for them rest looks good as long as the button
   stays on the same spot when the rankning fills". */
'use strict';
const { TODAY } = require('./lib');
const NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
const card = (name, s) => ({ name, avatar: '🐢', points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...(s ? { daily: TODAY, dT: `${TODAY}:${s}` } : {}) });
const NAMES = ['Riet', 'Kees', 'Lot', 'Bep', 'Wim', 'Ans', 'Jo'];
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
// others: how many more there are in the family; played: how many of them have a time today
const member = (i, played) => card(NAMES[i], i < played ? 40 + i * 7 : 0);
const seed = (others, played) => ({ scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } }, myCircles: { [me]: { cfam: NOW - 5e8 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: others + 1, t: NOW - 20 * 864e5,
    members: { [me]: card('Ik'), ...Object.fromEntries(NAMES.slice(0, others).map((n, i) => ['test-' + i, member(i, played)])) } } } });
const open = async (t, sleep, { size = [392, 785], others = 0, played = 0, state = {} } = {}) => { const { FakeDB } = require('./lib');
  const p = await t.phone({ size, ...(others ? { db: new FakeDB(seed(others, played)), routes, init: () => { window.__familyLaunch = true; } } : {}),
    state: { level: 40, pid: me, name: 'Ik', avatar: '😎', seen: { all: 1 }, ...(others ? { circleCur: 'cfam', rankScope: 'fam' } : {}), ...state } });
  if (others) { await p.evaluate(() => fetchCircleRanking()); await sleep(300); }
  await p.evaluate(cfg => { if (cfg) S.cfg = cfg; closeModal(); show('home'); }, state.cfg);   // (the switches: a start reads them from the database, which has none here)
  return p; };
const top = (p, q) => p.evaluate(q => Math.round(document.querySelector(q).getBoundingClientRect().top * 10) / 10, q);
// how far Speel stands under the family's times, and whether it is whole on the screen
const gap = p => p.evaluate(() => { const b = document.querySelector('#btnPlayDaily'), r = b.getBoundingClientRect(); return [Math.round((r.top - document.querySelector('#dayTimeBox .daytime').getBoundingClientRect().bottom) / shownScale(b)), r.bottom <= innerHeight]; });
const names = (p, at) => p.evaluate(at => document.querySelectorAll(at + ' .dt-nm').length, at);
// the daily screen with its calendar folded to two weeks and nothing moving any more
const daily = async (p, sleep) => { await p.evaluate(() => show('daily')); await p.waitForFunction(() => document.querySelector('#calCard').classList.contains('small'), null, { timeout: 8000 }); await sleep(450); };
const winDaily = async (p, { solve, closeModal, sleep }, sec = 90) => {
  await p.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
  await p.evaluate(sec => { __mj.G.elapsed = sec; }, sec); await solve(p, 5000); await p.waitForSelector('#wAgain', { timeout: 12000 }); await sleep(2500); };

module.exports = [
  {
    /* The owner, 25 Dec 2026: "the play button can come a bit up to the Fastest in the Family Today card, and then keep that same distance also after the
       month goes in. So then the play button moves up when the month collapses". Fails before that day: the room of a full list stood between them. */
    name: 'daily spot: Speel stands right under the family\'s times and moves up with them as the month folds, one distance in every frame',
    async run(t, { sleep }) {
      const watch = (p, what, ms) => p.evaluate(async ([what, ms]) => {
        const out = [], r = q => document.querySelector(q).getBoundingClientRect();
        if (what === 'open') { show('home'); show('daily'); } else if (what) document.querySelector(what).click();
        for (let end = performance.now() + ms; performance.now() < end;) {
          await new Promise(requestAnimationFrame);
          const b = r('#dayTimeBox .daytime'), play = r('#btnPlayDaily');
          out.push({ gap: +((play.top - b.bottom) / shownScale(document.querySelector('#btnPlayDaily'))).toFixed(1), play: Math.round(play.top), small: document.querySelector('#calCard').classList.contains('small'), in: play.bottom <= innerHeight });
        }
        return out;
      }, [what, ms]);
      const steady = (a, up) => { let far = a[0].play; return a.every(f => { const ok = up ? f.play <= far + 1 : f.play >= far - 1; far = up ? Math.min(far, f.play) : Math.max(far, f.play); return ok; }); };   // (against the furthest point so far, not the frame before: on a fast phone a drop of 7 px comes in steps of 1)
      await Promise.all([[392, 785], [320, 568]].map(async size => { for (const others of [0, 2, 7]) {
        const at = `${size.join('x')}, ${others ? 'a family of ' + (others + 1) : 'no family'}`, p = await open(t, sleep, { size, others, played: others, state: { daily: { '2026-10-05': 1, '2026-10-03': 1 } } });
        const fold = await watch(p, 'open', 2800), month = fold.filter(f => !f.small), wide = await watch(p, '#calMore', 700), back = await watch(p, '#calLess', 700), all = [...fold, ...wide, ...back];
        const gaps = fold.map(f => f.gap), lo = Math.min(...gaps), hi = Math.max(...gaps);
        t.ok(month.length > 10 && fold.at(-1).small, `${at}: the month stood and folded`);
        t.ok(hi - lo <= 1 && lo >= 10 && hi <= 12, `${at}: one distance between the card and Speel, before, during and after the fold`, { lo, hi, month: month[0], end: fold.at(-1) });
        // (opened by hand the month has "Kleiner" too: the smallest phone then has no room for a row of times, and Speel stays in view over them)
        if (size[0] === 392) t.ok([...wide, ...back].every(f => f.gap >= 4 && f.gap <= 12), `${at}: opened and closed by hand Speel stays clear of the card too`, [wide.at(-1), back[0], back.at(-1)]);
        t.ok(all.every(f => f.in), `${at}: Speel is whole on the screen in every frame`);
        t.eq([...new Set(month.map(f => f.play))].length, 1, `${at}: Speel stands still while the whole month stands`);
        t.ok(steady(fold, true) && steady(back, true) && steady(wide, false), `${at}: it glides one way, no step back`, [fold, wide, back].map(x => x.map(f => f.play).filter((y, i, a) => y !== a[i - 1])));
        if (others < 7) t.ok(fold.at(-1).play < month[0].play - 30, `${at}: Speel went up with the fold`, [month[0].play, fold.at(-1).play]);
        t.eq(p.errors, [], `${at}: no errors`); await p.ctx.close();
      } }));
    },
  },
  {
    /* The owner, 24 Dec 2026: "the fastes in your family screen should be there from the start of the month animation". Fails before that
       day: the times were folded away until the calendar folded. Every frame of the opening is looked at. */
    name: 'daily spot: the family\'s times stand under the month from its first frame, whole rows above Speel; a fresh time only fills the box',
    async run(t, { sleep }) {
      const daily = { '2026-10-05': 1, '2026-10-03': 1 };   // (yesterday can be caught up: that button under Speel takes room too)
      for (const size of [[392, 785], [320, 568]]) for (const others of [2, 7]) {
        const at = `${size.join('x')}, a family of ${others + 1}`, p = await open(t, sleep, { size, others, played: 1, state: { daily } });
        p.db.set('circles/cfam/members/test-1', member(1, 2));   // (Kees played since: his time comes in while the month stands)
        const seen = await p.evaluate(async () => {
          const out = [], r = q => document.querySelector(q).getBoundingClientRect(), all = q => [...document.querySelectorAll(q)];
          show('daily'); fetchOnline().then(renderDayTimes);
          for (let end = 0; !end || performance.now() < end;) {
            const small = document.querySelector('#calCard').classList.contains('small'), box = document.querySelector('#dayTimeBox .daytime'), b = box.getBoundingClientRect(), play = r('#btnPlayDaily');
            const rows = all('#dayTimeBox .dt-row').map(e => [e.querySelector('.dt-nm').textContent, e.getBoundingClientRect()]).filter(([, x]) => x.left < b.right - 1 && x.top < b.bottom);
            out.push({ small, seen: box.checkVisibility({ visibilityProperty: true }), names: rows.map(x => x[0]), whole: rows.every(([, x]) => x.bottom <= b.bottom + 1), air: Math.round((b.bottom - Math.max(...rows.map(([, x]) => x.bottom))) / shownScale(box)),
              under: b.top >= r('#calCard').bottom, above: b.bottom + 1 <= play.top, stray: all('#dayTimeBox .daytime > *, #dayTimeBox .dt-row, #dayTimeBox .dt-mine').some(e => { const x = e.getBoundingClientRect(); return x.width && x.left > b.left + b.width / 2 && x.left < b.right; }), in: play.bottom <= innerHeight, play: Math.round(play.top) });
            if (small && !end) end = performance.now() + 500;
            await new Promise(requestAnimationFrame);
          }
          return out;
        });
        const month = seen.filter(f => !f.small), wrong = seen.filter(f => !(f.seen && f.names[0] === 'Riet' && f.under && f.above && f.in));
        t.ok(month.length > 10 && !wrong.length, `${at}: Riet's time stands between the calendar and Speel in every frame, everything on the screen`, wrong.slice(0, 2));
        t.ok(month.every(f => f.whole), `${at}: no row is cut off while the month stands`, month.find(f => !f.whole));
        t.ok(!seen.some(f => f.stray), `${at}: what does not fit stands wholly out of sight, no letters of it at the card's right edge`);
        t.ok([...month, seen.at(-1)].every(f => f.air <= 9), `${at}: the card ends right under its last row (owner: "only be as big as the ranking")`, [month[0], month.at(-1), seen.at(-1)]);
        t.eq([...new Set(month.map(f => f.play))].length, 1, `${at}: Speel does not move when the fresh time comes in`);
        t.ok(seen.at(-1).names.includes('Kees'), `${at}: the fresh time stands there too`, seen.at(-1));
        t.eq(p.errors, [], `${at}: no errors`); await p.ctx.close();
      }
    },
  },
  {
    /* The card is as high as its list, and Speel stands 11 px under it (owner, 25 Dec 2026: "keep that same distance"): a row more moves it a row, gliding. */
    name: 'daily spot: Speel keeps its distance from an empty list to a full one, also while the screen is open, and never jumps',
    async run(t, { sleep }) {
      await Promise.all([[392, 785], [320, 568]].map(async size => { for (const others of [2, 7]) {
        const at = `${size.join('x')}, a family of ${others + 1}`, p = await open(t, sleep, { size, others });
        await daily(p, sleep);
        const was = await top(p, '#btnPlayDaily'), seen = []; t.eq(await gap(p), [11, true], `${at}: nobody played yet`);
        for (let n = 1; n <= others; n++) {
          p.db.set(`circles/cfam/members/test-${n - 1}`, member(n - 1, n));
          await p.evaluate(() => fetchOnline().then(renderDayTimes)); const at0 = await top(p, '#btnPlayDaily'); await sleep(420); seen.push([await names(p, '#dayTimeBox'), await gap(p)]);
          if (n === 2 && size[0] === 392) { const y = await top(p, '#btnPlayDaily'); t.ok(y > was && at0 < y, `${at}: Speel glides down with the new row, it does not jump`, [was, at0, y]); }
        }
        t.eq(seen, seen.map((_, i) => [i + 1, [11, true]]), `${at}: a row more for each time, Speel at one distance`);
        // my own time, the slowest: a row and the line under it
        await p.evaluate(d => { S.daily[d] = 3; S.dayT = { d, f: 283, k: 1 }; renderDaily(); }, TODAY); await sleep(420);
        t.eq([await names(p, '#dayTimeBox'), await gap(p)], [others + 1, [11, true]], `${at}: my own time too`);
        // the screen opened again, now with everything in it
        await p.evaluate(() => show('home')); await daily(p, sleep);
        t.eq(await gap(p), [11, true], `${at}: opened again with a full list`);
        // motion off: folded at once, nothing glides, the same distance
        await p.emulateMedia({ reducedMotion: 'reduce' });
        const calm = await p.evaluate(() => { show('home'); show('daily'); const at = document.querySelector('#dayTimeBox'); return [document.querySelector('#calCard').classList.contains('small'), at.getAnimations().length]; });
        t.eq([calm, await gap(p)], [[true, 0], [11, true]], `${at}: motion off`);
        t.eq(p.errors, [], `${at}: no errors`); await p.ctx.close();
      } }));
    },
  },
  {
    name: 'daily spot: without a family Speel keeps its distance before and after playing',
    async run(t, { sleep }) {
      const p = await open(t, sleep); await daily(p, sleep);
      t.eq(await gap(p), [11, true], 'before playing');
      await p.evaluate(d => { S.daily[d] = 3; S.dayT = { d, f: 83, k: 1 }; renderDaily(); }, TODAY); await sleep(420);
      t.eq([await names(p, '#dayTimeBox'), await gap(p)], [1, [11, true]], 'played with a helper');
      await p.evaluate(() => show('home')); await daily(p, sleep);
      t.eq(await gap(p), [11, true], 'opened again'); t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'daily spot: on the win pop-up the buttons stand on one spot: no family, nobody played, one time, a full list, and a time that comes in',
    async run(t, h) {
      const { sleep } = h, spots = p => p.evaluate(() => ['#wAgain', '#wNext', '#wCalendar', '#wMenu'].map(q => Math.round(document.querySelector(q).getBoundingClientRect().top)));
      let first = null;
      for (const [what, others, played] of [['no family', 0, 0], ['nobody played', 7, 0], ['one time', 7, 1], ['a full list', 7, 7]]) {
        const p = await open(t, sleep, { others, played }); await winDaily(p, h, 300);
        const s = await spots(p); first ||= s;
        t.eq(s, first, `${what}: the same spot`);
        if (others && !played) {
          for (let n = 1; n <= 3; n++) { p.db.set(`circles/cfam/members/test-${n - 1}`, member(n - 1, n)); await p.evaluate(() => fetchOnline().then(winFamilyRefresh)); await sleep(150); }
          t.ok(await names(p, '#modalBox') > 0, `${what}: a time came in while it was open`);
          t.eq(await spots(p), first, `${what}, then times come in: the same spot`);
        }
        t.eq(p.errors, [], `${what}: no errors`); await p.ctx.close();
      }
    },
  },
  {
    /* Fails before 24 Dec 2026: the level button was a plain one, and led a player of the sunny route to a steep level. */
    name: 'daily spot: the level button after a daily win has the sign, the colour and the level of home\'s big button, and opens that route',
    async run(t, h) {
      const { sleep, closeModal } = h;
      const look = (p, q) => p.evaluate(q => { const c = getComputedStyle(document.querySelector(q)); return [c.backgroundImage, c.color]; }, q);
      for (const [what, state, sign, level, key] of [['steep highest', { level: 40, sun: { level: 12 } }, '⛰️', 40, 'L40'], ['sunny highest', { level: 12, sun: { level: 40 } }, '🌻', 40, 'Z40'],
        ['grandma mode, steep higher', { level: 30, sun: { level: 8 }, cfg: { levels: true } }, '🌻', 8, 'Z8']]) {
        const p = await open(t, sleep, { state });
        const home = await look(p, '#btnPlay'); await winDaily(p, h);
        t.eq(await p.evaluate(() => ['.wl-i', '.wl-w'].map(q => document.querySelector('#wNext ' + q).textContent)), [`${sign}\u00a0▶`, `Level ${level}`], `${what}: the play mark, its sign and level`);
        t.eq(await look(p, '#wNext'), home, `${what}: the colours of home's big button`);
        await p.evaluate(() => document.querySelector('#wNext').click());
        for (let i = 0; i < 12 && await p.evaluate(() => __mj.G.mode === 'daily'); i++) { await sleep(500); await p.evaluate(() => { const b = !document.querySelector('#modal').classList.contains('hidden') && !document.querySelector('#wNext') && document.querySelector('#modalBox .big-btn, #modalBox .btn2'); if (b) b.click(); }); }
        t.eq(await p.evaluate(() => __mj.G.key), key, `${what}: a tap opens that level`);
        t.eq(p.errors, [], `${what}: no errors`); await closeModal(p); await p.ctx.close();
      }
    },
  },
  {
    /* The owner, 24 Dec 2026, on "Nog een keer" on the smallest phone: "This button should be way bigger. just show 1.2.3 and your place on
       the list after making the. Show the full only in the kalendaer menu". Fails before: 71 high, and the one just above me stood there too. */
    name: 'daily spot: after a win a high "Nog een keer", the first three and me; the daily screen shows the whole family',
    async run(t, h) {
      const { sleep, closeModal } = h, places = (p, at) => p.evaluate(at => [...document.querySelectorAll(at + ' .dt-row')].map(r => r.querySelector('.dt-pl').textContent + ' ' + r.querySelector('.dt-nm').textContent), at);
      const three = ['🥇 Riet', '🥈 Kees', '🥉 Lot'];
      for (const size of [[392, 785], [320, 568]]) for (const [what, sec, own] of [['seventh', 78, ['7. Jij']], ['last', 300, ['8. Jij']]]) {
        const at = `${size.join('x')}, ${what}`, p = await open(t, sleep, { size, others: 7, played: 7 }); await winDaily(p, h, sec);
        t.eq(await places(p, '#modalBox'), [...three, ...own], `${at}: 1, 2, 3 and me`);
        const b = await p.evaluate(() => { const m = document.querySelector('#modalBox'), a = m.querySelector('#wAgain'); return { h: a.offsetHeight, phone: a.getBoundingClientRect().height / innerWidth, shrunk: +(m.getBoundingClientRect().width / m.offsetWidth).toFixed(2), scroll: m.scrollHeight - m.clientHeight }; });
        t.ok(b.h >= 100 && b.phone >= .24 && b.scroll <= 1, `${at}: "Nog een keer" is 100 px or higher, a quarter of the phone's width, and nothing scrolls`, b);
        if (what === 'seventh') { await closeModal(p); await p.evaluate(() => { leaveModal(); }); await daily(p, sleep);
          const all = await places(p, '#dayTimeBox'); t.eq([all.length, all[6], all[7]], [8, '7. Jij', '8. Jo'], `${at}: the whole family on the daily screen`); }
        t.eq(p.errors, [], `${at}: no errors`); await p.ctx.close();
      }
    },
  },
];
