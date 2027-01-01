/* The time box of the daily puzzle's win pop-up (ranking/daytime.js dayTimeHTML(win)). The owner, 22 Dec 2026: "I want to
   know my time after the dagpuzzel and how far away from the family". His own day showed why: he had won today's puzzle
   before the times were in the game, played it again and the pop-up showed the family's times and nothing of him.
   My own time leads, large; every other row says how far it is from mine. The daily screen's own box stays as it was.
   Later that day, on a replay of 0:53 that beat the family's 0:59 and said "Does not count": "It's should keep counting
   even if you replay it". Every win of today's puzzle counts now and my fastest is my time (second test). And on tries
   that were stopped before a win: "This we want winning trys count people can keep replaying. They can conquer a day":
   a win's time is that one try with its helpers, nothing of the tries before it. */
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
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, members: {} } },
  myCircles: { [me]: { cfam: NOW - 5e8 } },
});

module.exports = [
  {
    name: 'daily win: my own time stands large, and every other row says how far it is from mine',
    async run(t, { FakeDB, solve, closeModal, sleep }) {
      const LONGNAME = 'Elisabeth-Marie van den Heuvel';
      const fam = (members, extra = {}, opts = {}) => { const d = seed(); d.circles.cfam.members = { [me]: { ...card('Ik', '😎', 1), dT: '' }, ...members }; d.circles.cfam.n = Object.keys(members).length + 1;
        return t.phone({ db: new FakeDB(d), routes, ...opts, init: () => { window.__familyLaunch = true; },
          state: { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, daily: { [TODAY]: 1 }, dayT: { d: TODAY, f: 242, k: 1 }, ...extra } }); };
      const box = (p, win = true) => p.evaluate(win => { const d = document.createElement('div'); d.innerHTML = dayTimeHTML(win); const q = s => [...d.querySelectorAll(s)].map(e => e.textContent);
        return { names: q('.dt-nm'), places: q('.dt-pl'), big: q('.dt-big')[0], label: q('.dt-hero > b')[0], parts: q('.dt-hero small')[0], rows: q('.dt-row').map(x => x.replace(/\s+/g, ' ')), gaps: [...d.querySelectorAll('.dt-row')].map(r => (r.querySelector('.dt-gap') || {}).textContent || ''), mine: q('.dt-mine')[0] || '', head: q('.dt-head').length }; }, win);
      // the real thing first: today's daily won with one helper, between a faster and two slower ones, one with a long name
      const p = await fam({ 'test-lot': card(LONGNAME, '🐢', 187), 'test-riet': card('Riet', '🎅', 252), 'test-kees': card('Kees', '👴', 347) }, { daily: { '2026-10-06': 1 }, dayT: undefined, streak: 5, lastDaily: '2026-10-06' });
      await p.evaluate(() => fetchCircleRanking()); await sleep(300);
      await p.evaluate(() => { show('home'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 212; __mj.G.peekUsed = 1; saveCur(); });
      await solve(p, 5000); await p.waitForSelector('#modalBox .daytime .dt-big', { timeout: 12000 }); await sleep(2600);
      const m = await p.evaluate(() => { const b = document.querySelector('#modalBox'), r = e => e.getBoundingClientRect(), rows = [...b.querySelectorAll('.dt-row')];
        const lines = e => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top))).size; };
        return { big: b.querySelector('.dt-big').textContent, bigPx: Math.round(parseFloat(getComputedStyle(b.querySelector('.dt-big')).fontSize)), rowPx: Math.round(parseFloat(getComputedStyle(b.querySelector('.dt-t')).fontSize)),
          parts: b.querySelector('.dt-hero small').textContent, rows: rows.map(x => [x.querySelector('.dt-nm').textContent, x.querySelector('.dt-t').textContent, (x.querySelector('.dt-gap') || {}).textContent || '', x.classList.contains('me')]),
          oneLine: [...b.querySelectorAll('.dt-hero > *, .dt-nm, .dt-t, .dt-gap')].every(e => lines(e) <= 1), apart: rows.every(x => r(x.querySelector('.dt-nm')).right <= r(x.querySelector('.dt-r')).left), mine: Math.round(S.dayT.f), helpers: S.dayT.k,
          lefts: new Set([b.querySelector('.dt-hero > b'), b.querySelector('.dt-hero small')].map(e => Math.round(r(e).left))).size, timesRight: new Set([...rows.map(x => x.querySelector('.dt-t')), b.querySelector('.dt-big')].map(e => Math.round(r(e).right))).size, heroFirst: r(b.querySelector('.dt-hero')).bottom <= r(rows[0]).top,
          inBox: rows.every(x => r(x).right <= r(b.querySelector('.daytime')).right + 0.5), scrolls: b.scrollHeight - b.clientHeight, text: b.querySelector('.daytime').textContent }; });
      const fmt = x => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`, far = x => { const d = Math.abs(x - m.mine); return (x < m.mine ? '-' : '+') + (d < 60 ? d + 's' : fmt(d)); };   // (the clock ran on a few seconds while the last pairs were played)
      t.ok(m.mine >= 242 && m.mine < 252 && m.helpers === 1, 'my time: the try and 30 seconds for the helper', m);
      t.eq([m.big, m.parts], [fmt(m.mine), '1 hulpje (+30 sec)'], 'my own time, and the helper in it with its seconds; no word about tries');
      t.ok(m.bigPx >= 36 && m.bigPx >= 2 * m.rowPx && m.heroFirst, 'it stands large, above the family\'s rows', [m.bigPx, m.rowPx]);
      t.eq(m.rows, [[LONGNAME.slice(0, 24), '3:07', far(187), false], ['Jij', fmt(m.mine), '', true], ['Riet', '4:12', far(252), false]], 'the first three, and every other row says how far it is from mine');
      t.ok(m.oneLine && m.apart && m.timesRight === 1 && m.lefts === 1 && m.inBox, 'fixed places: nothing breaks onto a second line, the longest name keeps clear of the times, all times end in one column, the words start at one edge', m);
      t.ok(m.scrolls <= 1 && !/tellen mee|Jouw tijd: |Snelste van de familie/.test(m.text), 'the pop-up does not scroll; the old small line, the rule line and the heading over the family (owner: "The ranking is clear already") are gone from it', m);
      // after a win later that day: a new best says what it was, a slower one how long it took and that my fastest counts
      const best = await box(p, { now: m.mine, k: 1, was: 300 }), slow = await box(p, { now: 400, k: 0, was: m.mine }), slow2 = await box(p, { now: 754, k: 2, was: m.mine });
      t.eq([best.label, best.big, best.parts], ['⏱️ Nieuwe snelste tijd', fmt(m.mine), '1 hulpje (+30 sec)'], 'played again and faster: headed a new best time, with its helper');
      t.eq([slow.label, slow.big, slow.parts, slow2.parts], ['⏱️ Jouw tijd', fmt(m.mine), 'Deze keer: 6:40 · je snelste tijd telt', 'Deze keer: 12:34 · 2 hulpjes (+60 sec)'], 'played again and slower: this play\'s time under my fastest, and its helpers when it had them');
      // the longest of those lines keep their places in the real pop-up
      const fits = await p.evaluate(sec => { const b = document.querySelector('#modalBox .daytime'), d = document.createElement('div'), r = e => e.getBoundingClientRect(); const out = [];
        for (const w of [{ now: sec, k: 1, was: 4000 }, { now: 754, k: 2, was: sec }]) { d.innerHTML = dayTimeHTML(w); b.querySelector('.dt-hero').replaceWith(d.querySelector('.dt-hero'));
          fitTexts(b);   // (as every pop-up does when it opens)
          const h = b.querySelector('.dt-hero'), [lab, big, small] = h.children; out.push(r(lab).right <= r(big).left && lab.scrollWidth <= lab.clientWidth && small.scrollWidth <= small.clientWidth && r(small).right <= r(b).right); }
        return out; }, m.mine);
      t.eq(fits, [true, true], 'the new best heading keeps clear of the time, and the longest line under it is not cut');
      t.ok(!/Telt niet mee|Does not count/.test(await p.evaluate(() => JSON.stringify(Object.values(TEXT).flat().map(String)))), '"does not count" is gone from the game\'s texts');
      // first, and the same time as someone
      t.eq((await p.evaluate(() => { S.dayT.f = 30; return 0; }), (await box(p)).gaps), ['', '+2:37', '+3:42'], 'the fastest: how far the others are behind');
      t.eq((await p.evaluate(() => { S.dayT.f = 187; return 0; }), (await box(p)).gaps.slice(0, 2)), ['', 'even snel'], 'the same time: I stand above, the other says so');
      await p.ctx.close();
      // English
      const en = await fam({ 'test-lot': card('Lotte', '🐢', 187), 'test-riet': card('Riet', '🎅', 252) }, { lang: 'en' });
      await en.evaluate(() => fetchCircleRanking()); await sleep(300);
      const e = await box(en);
      t.eq([e.label, e.big, e.parts, e.gaps], ['⏱️ Your time', '4:02', '1 helper (+30 sec)', ['-55s', '', '+10s']], 'English');
      t.eq([(await box(en, { now: 242, k: 1, was: 300 })).label, (await box(en, { now: 400, k: 0, was: 242 })).parts, (await box(en, { now: 754, k: 2, was: 242 })).parts], ['⏱️ New best time', 'This time: 6:40 · your fastest time counts', 'This time: 12:34 · 2 helpers (+60 sec)'], 'English, played again');
      await en.ctx.close();
      // the family's first today, and nobody around at all
      const first = await fam({ 'test-lot': card('Lotte', '🐢', 0), 'test-riet': card('Riet', '🎅', 0) }, { dayT: { d: TODAY, f: 195, k: 0 } });
      await first.evaluate(() => fetchCircleRanking()); await sleep(300);
      const a = await box(first);
      t.eq([a.big, a.parts, a.rows, a.head, a.mine], ['3:15', '', [], 0, 'Jij bent vandaag de eerste van de familie'], 'nobody else played yet: my time, and that I am the family\'s first');
      await first.ctx.close();
      const alone = await t.phone({ state: { level: 40, daily: { [TODAY]: 1 }, dayT: { d: TODAY, f: 242, k: 0 } } });
      const b = await box(alone);
      t.eq([b.big, b.parts, b.rows, b.head, b.mine], ['4:02', '', [], 0, ''], 'no family: my time alone');
      await alone.ctx.close();
      // seventh of eight: the fastest three, the one just above me, and me
      const eight = await fam(Object.fromEntries([59, 120, 150, 180, 200, 230, 520].map((s2, n) => ['test-f' + n, card('Fam' + (n + 1), '🙂', s2)])));
      await eight.evaluate(() => fetchCircleRanking()); await sleep(300);
      const g = await box(eight);
      t.eq([g.places, g.names], [['🥇', '🥈', '🥉', '7.'], ['Fam1', 'Fam2', 'Fam3', 'Jij']], 'seventh: the fastest three and me');
      const day = await eight.evaluate(() => { const d = document.createElement('div'); d.innerHTML = dayResultsHTML(todayKey(), 'day', todayKey().slice(0, 7)); const q = s => [...d.querySelectorAll(s)].map(e => e.textContent);
        return [q('.dt-pl'), q('.dt-nm'), q('.dt-gap, .dt-hero').length, q('.dt-mine')[0], q('.dt-rule')[0]]; });
      t.eq(day, [['🥇', '🥈', '🥉', '4.', '5.', '6.', '7.', '8.'], ['Fam1', 'Fam2', 'Fam3', 'Fam4', 'Fam5', 'Fam6', 'Jij', 'Fam7'], 0, undefined, undefined], 'the screen Uitslagen: the whole family and no line under it; the rule line is gone (the owner: "remove the text at the bottom")');
      t.eq([p.errors, en.errors, first.errors, alone.errors, eight.errors], [[], [], [], [], []], 'no errors');
      await eight.ctx.close();
    },
  },
  {
    /* Fails on the rule of 20 Dec ("playing it again after the win changes nothing") and on the rule that added up every try before a win. */
    name: 'daily replay: every win of today\'s puzzle counts by its own try, my fastest is my time, on my phone and for the family',
    async run(t, { FakeDB, solve, closeModal, sleep }) {
      const fam = (members, extra = {}) => { const d = seed(); d.circles.cfam.members = { [me]: { ...card('Ik', '😎', 1), dT: '' }, ...members }; d.circles.cfam.n = Object.keys(members).length + 1;
        return t.phone({ db: new FakeDB(d), routes, init: () => { window.__familyLaunch = true; },
          state: { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, streak: 5, lastDaily: TODAY, ...extra } }); };
      const fmt = f => { const x = Math.round(f); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`; };
      const cloud = p => [p.db.get('scores/test-me/dT'), p.db.get('circles/cfam/members/test-me/dT')];
      // one play of today's puzzle: the clock stands at sec when the last pairs go
      const play = async (p, sec, helper) => {
        // every prize is won already: a prize step reached in a replay pays coins of its own, and these tests are about the replay
        await closeModal(p); await p.evaluate(() => { TROPHIES.forEach(t => { S.trophies[t.id] = S.trophies[t.id] || '2026-01-01'; }); show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
        await p.evaluate(([sec, helper]) => { __mj.G.elapsed = sec; if (helper) __mj.G.peekUsed = 1; saveCur(); }, [sec, helper]);
        await solve(p, 5000); await p.waitForSelector('#modalBox .daytime .dt-big', { timeout: 12000 }); await sleep(900);
        return p.evaluate(() => { const b = document.querySelector('#modalBox'), q = s => [...b.querySelectorAll(s)].map(e => e.textContent);
          return { big: q('.dt-big')[0], small: q('.dt-hero small')[0], label: q('.dt-hero > b')[0], names: q('.dt-nm'), gaps: [...b.querySelectorAll('.dt-row')].map(r => (r.querySelector('.dt-gap') || {}).textContent || ''),
            f: S.dayT.f, k: S.dayT.k, coins: S.coins - SHOP_RULES.coins.task * (S.stats.tasks || 0),   // (a daily task that a replay happens to finish pays its own coins)
            wk: S.wk.pts, stars: S.daily[todayKey()] }; });
      };
      // the owner's own day: today's puzzle was won before the times were in the game, the family's best is 0:59
      const p = await fam({ 'test-tim': card('Tommybeer', '🧸', 59), 'test-riet': card('Riet', '🎅', 254) }, { daily: { [TODAY]: 3 } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(300);
      const a = await play(p, 46);
      t.ok(a.f >= 46 && a.f < 56 && a.label === '⏱️ Jouw tijd' && a.big === fmt(a.f) && a.small === '', 'a replay with no time yet: it is my time (' + a.big + ')', a);
      t.eq([a.names, a.gaps[0], /^\+\d/.test(a.gaps[1]), /^\+\d/.test(a.gaps[2])], [['Jij', 'Tommybeer', 'Riet'], '', true, true], 'and I stand above the family\'s 0:59');
      t.eq(cloud(p), [`${TODAY}:${Math.round(a.f)}`, `${TODAY}:${Math.round(a.f)}`], 'my score line and my family card carry it');
      // slower, with a helper: nothing changes, the box says how long it took
      const b = await play(p, 100, true);
      t.ok(b.f === a.f && b.big === a.big && b.label === '⏱️ Jouw tijd' && /^Deze keer: 2:1\d · 1 hulpje \(\+30 sec\)$/.test(b.small) && !b.k, 'a slower replay (1:40 and a helper) changes nothing, and the box says the helper in it', b);
      t.eq(cloud(p), [`${TODAY}:${Math.round(a.f)}`, `${TODAY}:${Math.round(a.f)}`], 'the family still sees my fastest');
      // faster: the new best is my time, everywhere
      const c = await play(p, 20);
      t.ok(c.f >= 20 && c.f < 30 && c.f < a.f && c.big === fmt(c.f) && c.label === '⏱️ Nieuwe snelste tijd' && c.small === '', 'a faster replay is my new time, and the box is headed so', c);
      t.eq(cloud(p), [`${TODAY}:${Math.round(c.f)}`, `${TODAY}:${Math.round(c.f)}`], 'my score line and my family card follow');
      t.eq([c.coins, c.wk, c.stars], [a.coins, a.wk, 3], 'coins, points and stars stay once a day');
      await closeModal(p); await p.evaluate(() => show('home')); await sleep(600);
      const home = await p.evaluate(() => { const e = document.querySelector('#btnDaily .dl-fast'); return e ? [e.classList.contains('me'), e.querySelector('.dl-time').textContent] : null; });
      t.eq(home, [true, fmt(c.f)], 'the Dagpuzzel button shows me as the fastest, with the new time');
      // only the winning try counts (the owner: "This we want winning trys count people can keep replaying"): a try thrown
      // away with "Opnieuw" at 0:15 and the fresh one left alone add nothing to the win after them
      await p.evaluate(() => { __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 15; restart(); }); await sleep(1000);
      const d = await play(p, 8);
      t.ok(d.f >= 8 && d.f < 15 && d.f < c.f && d.big === fmt(d.f) && d.label === '⏱️ Nieuwe snelste tijd', 'a win in 0:08 after a thrown-away 0:15 is a time of its own (' + d.big + '), not their sum', d);
      // but a try keeps its own clock and its helper when it is left and picked up again: no free fast time
      await closeModal(p); await p.evaluate(() => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 300; __mj.G.peekUsed = 1; saveCur(); show('home'); }); await sleep(600);
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 }); await sleep(800);
      await p.evaluate(() => { __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
      const back = await p.evaluate(() => [Math.floor(__mj.G.elapsed), __mj.G.peekUsed]);
      t.ok(back[0] >= 300 && back[0] < 310 && back[1] === 1, 'left at 5:00 with a helper used, the app closed and opened: the try goes on at 5:00, the helper still counts', back);
      await solve(p, 5000); await p.waitForSelector('#modalBox .daytime .dt-big', { timeout: 12000 }); await sleep(900);
      const e2 = await p.evaluate(() => [document.querySelector('#modalBox .dt-hero small').textContent, S.dayT.f]);
      t.ok(/^Deze keer: 5:3\d · 1 hulpje \(\+30 sec\)$/.test(e2[0]) && e2[1] === d.f, 'and its win is a 5:30, so my ' + d.big + ' stands', e2);
      t.eq(p.errors, [], 'no errors');
      await p.ctx.close();
      // another phone of mine made 0:40 today: this phone has no time, or a slower one, and must not send that over it
      const mineElsewhere = { [me]: { ...card('Ik', '😎', 40) }, 'test-tim': card('Tommybeer', '🧸', 59) };
      const two = async (extra, what) => { const d = seed(); d.circles.cfam.members = mineElsewhere; d.circles.cfam.n = 2; d.scores[me].dT = TODAY + ':40';
        const q = await t.phone({ db: new FakeDB(d), routes, init: () => { window.__familyLaunch = true; },
          state: { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, streak: 5, lastDaily: TODAY, daily: { [TODAY]: 3 }, ...extra } });
        await q.evaluate(() => fetchCircleRanking()); await sleep(300);
        t.eq(await q.evaluate(() => [myDayCode(), dayTimeList().map(e => [e.name, e.s])]), [TODAY + ':40', [['Jij', 40], ['Tommybeer', 59]]], what + ': this phone takes my 0:40 over');
        await q.evaluate(() => pushScore()); await sleep(500);
        t.eq(cloud(q), [TODAY + ':40', TODAY + ':40'], what + ': it sends my 0:40, not its own');
        return q; };
      const q1 = await two({}, 'a phone without a time');
      const s1 = await play(q1, 70);
      t.ok(s1.f === 40 && s1.big === '0:40' && /^Deze keer: 1:1\d · je snelste tijd telt$/.test(s1.small), 'a slower win on this phone keeps the 0:40', s1);
      t.eq(cloud(q1), [TODAY + ':40', TODAY + ':40'], 'and the family still sees 0:40');
      const s2 = await play(q1, 20);
      t.ok(s2.f < 30 && s2.label === '⏱️ Nieuwe snelste tijd', 'a faster win on this phone is my new time', s2);
      t.eq(cloud(q1), [`${TODAY}:${Math.round(s2.f)}`, `${TODAY}:${Math.round(s2.f)}`], 'and goes to the family');
      const q2 = await two({ dayT: { d: TODAY, f: 242, k: 1 } }, 'a phone with a slower time');
      t.eq(await q2.evaluate(() => { const d = document.createElement('div'); d.innerHTML = dayResultsHTML(todayKey(), 'day', todayKey().slice(0, 7)); return d.querySelector('.dt-row.me .dt-t').textContent; }), '0:40', 'the daily screen shows it');
      t.eq([q1.errors, q2.errors], [[], []], 'no errors');
      await q1.ctx.close(); await q2.ctx.close();
    },
  },
];
