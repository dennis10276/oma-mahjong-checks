/* The screen Uitslagen (ranking/dayresults.js): who was first, second and third on each day's puzzle. The owner, 28 Dec 2026: "We
   also want to show in the bigger calendar when you click it for the past days. Crown is a win, and then silver, and then
   bronze for second and third", "use the metal instead of the crown on the screen below the calendar ... and we use the
   crown on the days itself where you are higher". 31 Dec 2026, on the month: "We were doing some podium with daily winners
   from the Dag puzzle every day, right?"
   Before 31 Dec 2026 every day done was gold with a crown, and nobody's place of an earlier day was kept. */
'use strict';

const { DayTime } = require('../www/js/features/ranking/daytime.js');
global.DayTime = DayTime;
const { DayResults, DAYRES } = require('../www/js/features/ranking/dayresults.js');

const TODAY = '2026-10-07', NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';   // lib.js: the tests' fixed day, a Wednesday
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const card = (name, av, s, hist) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...(s ? { daily: TODAY, dT: `${TODAY}:${s}` } : {}), ...(hist ? { dH: hist } : {}) });
/* 6 Oct: I 51, Lotte 64, Kees 188, Riet 301. 5 Oct: I made 60 a day later (none on the day), Lotte 138, Kees 240.
   4 Oct: Lotte 50, I 70. 3 Oct: Lotte 40, Kees 45, I 90. 2 Oct: four others' times but mine is last: no medal. September 28 to 30: Lotte, I, Lotte. */
const seed = () => ({
  scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, members: {
    [me]: { ...card('Ik', '😎'), t: NOW - 60 * 864e5 }, 'test-lot': card('Lotte', '🐢', 59, '1006:64,1005:138,1004:50,1003:40,1002:41,0930:50,0929:80,0928:50'),
    'test-riet': card('Riet', '🎅', 254, '1006:301,1002:42'), 'test-kees': card('Kees', '👴', 0, '1006:188,1005:240,1003:45,1002:43') } } },
  myCircles: { [me]: { cfam: NOW - 5e8 } },
});
const mine = { '2026-10-06': 51, '2026-10-05': 60, '2026-10-04': 70, '2026-10-03': 90, '2026-10-02': 300, '2026-09-30': 77, '2026-09-29': 61, '2026-09-28': 99 };
const state = (extra = {}) => ({ level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, since: '2026-08-01', streak: 3, lastDaily: TODAY, coins: 100, monSeen: '2026-09', daySeen: '2026-10-06',
  daily: { [TODAY]: 3, ...Object.fromEntries(Object.keys(mine).map(d => [d, 3])) }, dayT: { d: TODAY, f: 242, k: 0 }, dayH: mine, dayLate: { '2026-10-05': 0 }, ...extra });
const people = o => Object.entries(o).map(([id, v]) => { const [s, set = s] = [].concat(v); return { id, me: id === 'me', s, set }; });
const P = (a = [], b = [], c = []) => [a, b, c];

module.exports = [
  {
    name: 'day results: the places of a day go by the time as the day ended',
    async run(t) {
      const list = DayResults.list(people({ me: [30, 80], a: 50, b: 60, c: [20, 0] }));
      t.eq(list.map(e => [e.id, e.pl, e.s]), [['a', 1, 50], ['b', 2, 60], ['me', 3, 80], ['c', 0, 20]], 'a faster time of later changes no place; only a later time stands last, without a place');
      t.eq(DayResults.top(DayResults.list(people({ a: 50, b: 50, me: 60, c: 70 }))), P(['a', 'b'], [], ['me']), 'equal times share the first place, the next is third');
      t.eq(DayResults.top(DayResults.list(people({ me: 99 }))), P(['me']), 'alone is first');
      t.eq(DayResults.top(DayResults.list(people({ a: 1, b: 2, c: 3, d: 4 }))), P(['a'], ['b'], ['c']), 'three places are kept');
    },
  },
  {
    name: 'day results: what is kept, and what an incomplete list, a leaver, 14 days, 13 months and a wrong clock do to it',
    async run(t) {
      const all = () => true, list = o => DayResults.list(people(o)), o = { known: all, today: TODAY, sure: true };
      const one = DayResults.keep({}, { ...o, lists: { '2026-10-06': list({ a: 50, b: 60, me: 70 }), [TODAY]: list({ me: 5 }), '2026-10-05': [] } });
      t.eq(one, { '2026-10-06': P(['a'], ['b'], ['me']) }, 'a day that is over is kept; today and an empty day are not');
      t.eq(DayResults.keep(one, { ...o, lists: { '2026-10-06': list({ a: 50, me: 70 }) } }), one, 'a list in which somebody is missing replaces nothing');
      t.eq(DayResults.keep(one, { ...o, lists: { '2026-10-06': list({ a: 50, b: 60, me: 70, c: 40 }) } })['2026-10-06'], P(['c'], ['a'], ['b']), 'somebody more: worked out again');
      const left = DayResults.keep(one, { ...o, known: id => id !== 'a', lists: { '2026-10-06': list({ b: 60, me: 70 }) } });
      t.eq(left['2026-10-06'], P(['-'], ['b'], ['me']), 'who left is taken out, the others keep their place');
      t.ok(!JSON.stringify(DayResults.write(left)).includes('"a"'), 'and the id is gone from the save');
      t.eq(DayResults.keep(left, { ...o, known: id => id !== 'a', lists: { '2026-10-06': list({ b: 60, me: 70 }) } }), left, 'also at the reads after that');
      const old = { '2026-08-01': P(['a']), '2025-10-01': P(['a']), '2025-09-30': P(['a']), '2026-11-01': P(['a']) };
      t.eq(Object.keys(DayResults.keep(old, { ...o, lists: {} })).sort(), ['2025-10-01', '2026-08-01'], '13 months stay, longer ago and days ahead go');
      t.eq(Object.keys(DayResults.keep(old, { ...o, sure: false, lists: {} })).length, 4, 'with a clock that is not certain nothing goes');
      const many = {}; for (let i = 0; i < 600; i++) many[new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10)] = P(['a']);
      t.eq(Object.keys(DayResults.trim(many, TODAY, false)).length, DAYRES.loose, 'but it does not grow without end');
    },
  },
  {
    name: 'day results: the save is small, reads back the same, and survives junk; two phones give the fuller day',
    async run(t) {
      const days = {}, ids = [...Array(8)].map((_, i) => `player-id-number-${i}-abcdef`);
      for (let i = 0; i < 396; i++) days[new Date(Date.UTC(2025, 8, 1 + i)).toISOString().slice(0, 10)] = P([ids[i % 8]], [ids[(i + 1) % 8]], [ids[(i + 2) % 8]]);
      const box = DayResults.write(days);
      t.eq(DayResults.read(JSON.parse(JSON.stringify(box))), days, '13 months read back the same');
      t.ok(JSON.stringify(box).length < 5000, '13 months fit in 5 KB', JSON.stringify(box).length);
      const odd = { '2026-10-01': P(['-'], ['a', 'b'], []) };
      t.eq(DayResults.read(DayResults.write(odd)), odd, 'a shared place and an empty one too');
      t.eq([undefined, null, 5, [], { w: 1, d: 'x' }, { w: ['a'], d: { '2026-10': 7, junk: '1:0//' , '2026-09': 'x,1:,2:9//' } }].map(b => DayResults.read(b)), [{}, {}, {}, {}, {}, { '2026-09-02': P() }], 'junk gives no days');
      t.eq(DayResults.merge({ '2026-10-01': P(['a']), '2026-10-02': P(['a'], ['b']) }, { '2026-10-01': P(['b'], ['a']), '2026-10-02': P(['b']), '2026-10-03': P(['c']) }),
        { '2026-10-01': P(['b'], ['a']), '2026-10-02': P(['a'], ['b']), '2026-10-03': P(['c']) }, 'per day the one with more people');
    },
  },
  {
    name: 'day results: the month counts the medals, most golds first, and the same medals are the same place',
    async run(t) {
      const m = DayResults.month([P(['a'], ['b'], ['c']), P(['b'], ['a'], ['c']), P(['a'], ['b']), P(['b'], ['a']), P(['-'], ['d'])]);
      t.eq(m.map(e => [e.id, e.n, e.pl]), [['a', [2, 2, 0], 1], ['b', [2, 2, 0], 1], ['d', [0, 1, 0], 3], ['c', [0, 0, 2], 4]], 'first shared, then the third');
      t.eq(DayResults.ranked(m, 'b')[0].id, 'b', 'at the same place I stand first');
      t.eq([DayResults.monthBefore('2027-01'), DayResults.monthBefore('2026-10')], ['2026-12', '2026-09'], 'the month before');
    },
  },
  {
    name: 'results screen: the days in my colours, the month\'s medals, and the two tabs',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB(seed()), p = await t.phone({ db, routes, init: () => { window.__familyLaunch = true; }, state: state() });
      const read = () => p.evaluate(() => {
        const q = s => document.querySelector(s), rows = [...document.querySelectorAll('#dayTimeBox .dt-row')];
        return { title: q('#daily .header h2').textContent, tabs: [...document.querySelectorAll('#dayTimeBox [data-tab]')].map(e => e.textContent), on: q('#dayTimeBox .on').dataset.tab,
          totals: [...document.querySelectorAll('#calMedals .cal-n')].map(e => e.textContent), line: q('#dayTimeBox .dt-mine')?.textContent || '',
          rows: rows.map(e => [e.querySelector('.dt-pl').textContent, e.querySelector('.dt-nm').textContent, e.querySelector('.dt-t')?.textContent || [...e.querySelectorAll('.dr-n')].map(x => x.textContent.slice(2)).join(' ')]), me: rows.findIndex(e => e.classList.contains('me')) };
      });
      const cls = d => p.evaluate(d => { const e = document.querySelector(`#calGrid .cal-week.t [data-day="${d}"]`); return [1, 2, 3].find(n => e.classList.contains('pl' + n)) || (e.classList.contains('done') ? 'green' : ''); }, d);
      const tap = async d => { await p.evaluate(d => document.querySelector(`#calGrid .cal-week.t [data-day="${d}"]`).click(), d); await sleep(450); return read(); };
      const tab = async id => { await p.evaluate(id => document.querySelector(`#dayTimeBox [data-tab="${id}"]`).click(), id); await sleep(450); return read(); };
      await p.evaluate(() => fetchCircleRanking()); await sleep(300);
      await p.evaluate(() => show('daily')); await sleep(3600);
      const now = await read();
      t.eq([now.title, now.tabs, now.on], ['Uitslagen', ['Vandaag', 'Deze maand'], 'day'], 'the title and the tabs');
      t.eq(await Promise.all(['06', '05', '04', '03', '02', '01'].map(n => cls('2026-10-' + n))), [1, 'green', 2, 3, 'green', ''], 'gold, a later time green, silver, bronze, fourth green, not played plain');
      t.eq(await cls('2026-09-29'), 1, 'also a day of the month before');
      t.eq(now.totals, ['🥇1', '🥈2', '🥉1'], 'the month\'s medals, today counted as it stands');
      const six = await tap('2026-10-06');
      t.eq([six.tabs[0], six.rows.map(r => r.slice(0, 2)), six.me], ['di 6 okt', [['🥇', 'Jij'], ['🥈', 'Lotte'], ['🥉', 'Kees'], ['4.', 'Riet']], 0], 'the day: medals, names, me marked');
      const five = await tap('2026-10-05');
      t.eq(five.rows.map(r => r.slice(0, 2)), [['🥇', 'Lotte'], ['🥈', 'Kees'], ['', 'Jij']], 'only a later time: below, without a medal');
      const month = await tab('month');
      t.eq(month.rows, [['1', 'Lotte', '5 1 0'], ['2', 'Jij', '1 2 1'], ['3', 'Kees', '0 2 2'], ['4', 'Riet', '0 1 1']], 'the month tab');
      t.eq((await tap('2026-10-04')).on, 'day', 'a tap on a day goes back to the day tab');
      await tab('month'); await p.evaluate(() => { calStay(); calFold(false); document.querySelector('#calPrev').click(); }); await sleep(450);
      const sept = await read();
      t.eq([sept.tabs[1], sept.rows], ['September', [['1', 'Lotte', '2 1 0'], ['2', 'Jij', '1 2 0']]], 'an older month by its name');
      // three weeks on the times are gone from the cards: the kept places still show, without times
      await p.evaluate(() => { document.querySelector('#calNext').click(); const fams = Family.all(); fams.forEach(c => Object.values(c.members).forEach(m => { delete m.dH; })); S.dayH = {}; const real = DayTime.kept; DayTime.kept = () => false; window.__r = dayResults().list('2026-10-06').map(e => [e.pl, e.name, e.s || 0]); DayTime.kept = real; });
      t.eq(await p.evaluate(() => window.__r), [[1, 'Jij', 0], [2, 'Lotte', 0], [3, 'Kees', 0]], 'after 14 days medals and names without times');
      t.ok(await p.evaluate(() => { const s = JSON.stringify(S.dayRes); return s.includes('test-lot') && !/Lotte|Kees|Riet|:64|188/.test(s); }), 'the save holds ids and places, no names or times');
    },
  },
  {
    name: 'results screen: a family that could not be read changes nothing that is kept, who left is taken out',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB(seed()), p = await t.phone({ db, routes, init: () => { window.__familyLaunch = true; }, state: state() });
      await p.evaluate(() => fetchCircleRanking()); await sleep(300);
      const kept = () => p.evaluate(() => DayResults.read(S.dayRes)['2026-10-06']), was = await kept();
      t.eq(was, P([me], ['test-lot'], ['test-kees']), 'kept after the read');
      await p.evaluate(() => { const real = Family.partlyRead; Family.partlyRead = () => true; const m = Family.all()[0].members, l = m['test-lot']; delete m['test-lot']; keepDayResults(); m['test-lot'] = l; Family.partlyRead = real; });
      t.eq(await kept(), was, 'a partly read family');
      db.set('circles/cfam/members/test-lot', null);
      await p.evaluate(() => fetchCircleRanking()); await sleep(300);
      t.eq(await kept(), P([me], ['-'], ['test-kees']), 'a complete read without Lotte: that place is empty, Kees stays third');
    },
  },
  {
    name: 'day results: a month is whole only when every day of it was worked out, on this phone or on the player\'s other one',
    async run(t) {
      const at = (all, today) => DayResults.reach(all, today), dec = '2026-12';
      const late = at(null, '2027-01-01');
      t.eq([late, DayResults.whole(late, dec)], [['2026-12-19', '2026-12-31'], false], 'first read on 1 January: 19 to 31 December only');
      let all = at(null, '2026-12-14'); t.eq(all, ['2026-12-01', '2026-12-13'], 'first read on the 14th: from the 1st');
      t.eq(DayResults.whole(all, dec), false, 'but the month is not over');
      all = at(at(all, '2026-12-27'), '2027-01-01');
      t.eq([all, DayResults.whole(all, dec)], [['2026-12-01', '2026-12-31'], true], '13 days between two reads: nothing missed');
      const gap = at(at(null, '2026-12-01'), '2026-12-15');
      t.eq([gap, DayResults.whole(at(gap, '2027-01-01'), dec)], [['2026-12-02', '2026-12-14'], false], '14 days between two reads: a day was missed');
      t.eq(at(all, '2026-12-30'), ['2026-12-01', '2026-12-29'], 'a clock that ran ahead does not count days to come');
      t.eq(DayResults.join(['2026-12-01', '2026-12-18'], ['2026-12-19', '2026-12-31']), ['2026-12-01', '2026-12-31'], 'two phones that fit together');
      t.eq(DayResults.join(['2026-12-01', '2026-12-17'], ['2026-12-19', '2026-12-31']), ['2026-12-19', '2026-12-31'], 'with a day between them: the latest');
      t.eq([DayResults.join(null, all), DayResults.join(all, null), DayResults.join(null, null)], [all, all, null], 'one of them, or none');
      t.eq([undefined, 5, {}, { all: 7 }, { all: ['x', 'y'] }, { all: ['2026-12-05', '2026-12-01'] }, { all }].map(DayResults.all), [null, null, null, null, null, null, all], 'junk is no stretch');
      const back = JSON.parse(JSON.stringify(DayResults.write({ '2026-12-31': P(['a']) }, all)));
      t.eq([DayResults.all(back), DayResults.read(back)], [all, { '2026-12-31': P(['a']) }], 'it reads back with the days');
    },
  },
  {
    name: 'a code from the player\'s other phone: its fuller days come along, also when the rest of the game is the same',
    async run(t, { FakeDB, sleep }) {
      const box = (days, all) => DayResults.write(days, all), S0 = { econV: 2, pid: me, name: 'Riet', level: 31, coins: 480 };
      const mine = box({ '2026-09-10': P(['a']), '2026-09-12': P(['a'], ['b'], ['c']) }, ['2026-09-10', '2026-10-06']);
      const theirs = box({ '2026-09-01': P(['b']), '2026-09-10': P(['b'], ['a']), '2026-09-12': P(['b']) }, ['2026-09-01', '2026-09-20']);
      const db = new FakeDB({ scores: Object.fromEntries(['a', 'b', 'c'].map(id => [id, { name: id, avatar: '😊', level: 9, points: 90, t: NOW }])), handover: { ABCDEFGH: { pid: me, t: NOW - 6e4, save: JSON.stringify({ ...S0, dayRes: theirs, copy: { t: NOW - 36e5, no: 1 } }) } } });
      const p = await t.phone({ db, state: { ...S0, dayRes: mine } });
      await p.evaluate(() => { const b = document.createElement('button'), m = document.createElement('p'); return Move.typed('ABCDEFGH', m, b, null, { here: () => true, close() { } }); }); await sleep(500);
      const got = await p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => { try { return JSON.parse(localStorage[k]).pid === S.pid && JSON.parse(localStorage[k]).econV; } catch { return false; } }))).dayRes);
      t.eq(DayResults.read(got), { '2026-09-01': P(['b']), '2026-09-10': P(['b'], ['a']), '2026-09-12': P(['a'], ['b'], ['c']) }, 'per day the fuller one, saved on this phone');
      t.eq(DayResults.all(got), ['2026-09-01', '2026-10-06'], 'and together they know the whole month');
      t.eq(await p.evaluate(() => S.coins), 480, 'the rest stays');
    },
  },
  {
    name: 'the podiums: an equal place is the same block, number and height, on everybody\'s phone',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 40, pid: me, name: 'Ik' } });
      await p.emulateMedia({ reducedMotion: 'reduce' });
      const look = (size, pls) => p.evaluate(async ([size, pls]) => {
        const e = pls.map((pl, i) => ({ id: 'p' + i, name: 'N' + i, avatar: '😎', me: !i, fig: '', pl, s: 100 + pl, ms: 0, pts: 90 - pl, n: [5 - pl, 0, 0] }));
        if (size === 'day') Podium.day(e, () => {}); else if (size === 'month') Podium.month(e, '2026-09', () => {});
        else Podium.week({ result: { wonWeek: true, myRank: 1, myPts: 89, podium: e.map(({ pl, ...x }) => x) }, tier: null, family: true, award: [] }, () => {});
        await new Promise(r => setTimeout(r, 400));
        const f = [...document.querySelectorAll('#modalBox .fp:not(.none)')].sort((a, b) => a.querySelector('b').textContent < b.querySelector('b').textContent ? -1 : 1);
        const h = f.map(x => x.querySelector('.fp-blk').offsetHeight), order = [...new Set(h)].sort((a, b) => b - a);
        return [f.map(x => +x.querySelector('.fp-blk').textContent), h.map(x => order.indexOf(x) + 1), new Set(f.filter((x, i) => pls[i] === 1).map(x => x.matches('.crown'))).size];
      }, [size, pls]);
      for (const size of ['day', 'week', 'month']) {
        t.eq(await look(size, [1, 2, 3]), [[1, 2, 3], [1, 2, 3], 1], size + ': three places');
        t.eq(await look(size, [1, 1, 3]), [[1, 1, 3], [1, 1, 2], 1], size + ': two first, then the third');
        t.eq(await look(size, [1, 2, 2]), [[1, 2, 2], [1, 2, 2], 1], size + ': two second');
        t.eq(await look(size, [1, 1, 1]), [[1, 1, 1], [1, 1, 1], 1], size + ': all three first');
        t.eq(await look(size, [1, 1]), [[1, 1], [1, 1], 1], size + ': two players, both first');
      }
      // three winners of the month with a figure: smaller, or the right one holds the cup outside the screen
      const big = pls => p.evaluate(pls => {
        figOf = e => e.f || null;
        Podium.month(pls.map((pl, i) => ({ id: 'p' + i, name: 'N' + i, avatar: '😎', me: !i, f: { base: 'opa', outfit: 'sky' }, pl, n: [5 - pl, 0, 0] })), '2026-09', () => {});
        return [...document.querySelectorAll('#modalBox .fp-fig canvas')].map(c => c.offsetWidth / 200);
      }, pls);
      t.eq([await big([1, 1, 1]), await big([1, 1, 3])], [[1, 1, 1], [1.38, 1.38, 1.2]], 'the figures of three equal winners fit side by side');
    },
  },
  {
    name: 'the month\'s podium: once, on the first quiet home of a new month, not for a new player or for one person alone',
    async run(t, { FakeDB, sleep }) {
      const open = async (extra, db = seed()) => { const p = await t.phone({ db: new FakeDB(db), routes, init: () => { window.__familyLaunch = true; }, state: state(extra) }); await sleep(1500); return p; };
      const whole = DayResults.write({}, ['2026-08-20', '2026-10-01']);   // (this phone read the family all of September)
      const pop = p => p.evaluate(() => { const m = document.querySelector('.wp-title'); return m && !modalFree() && /winnaar!$/.test(m.textContent) ? [m.textContent, document.querySelector('.wp-sub b').textContent, [...document.querySelectorAll('.fig-podium .fp > b')].map(e => e.textContent), document.querySelector('#lwOk b').textContent] : null; });
      const p = await open({ monSeen: undefined, dayRes: whole });
      const seen = await pop(p);
      t.eq(seen, ['Septemberwinnaar!', 'Lotte was 2 keer eerste', ['Jij', 'Lotte', ''], 'Op naar oktober ▶'], 'who won, the podium and the button');
      t.eq(await p.evaluate(() => S.monSeen), '2026-09', 'looked at');
      await p.evaluate(() => document.querySelector('#lwOk').click()); await sleep(500);
      await p.evaluate(() => { Popups.newVisit(); Popups.next(); }); await sleep(500);
      t.ok(!(await pop(p)), 'and never again');
      const fresh = await open({ monSeen: undefined, dayRes: whole, since: '2026-10-02' });
      t.ok(!(await pop(fresh)), 'not for who began this month');
      const lone = seed(); for (const id of ['test-lot', 'test-kees', 'test-riet']) delete lone.circles.cfam.members[id];
      t.ok(!(await pop(await open({ monSeen: undefined, dayRes: whole }, lone))), 'not alone');
      const half = await open({ monSeen: undefined });
      t.ok(!(await pop(half)), 'not when this phone knows only the last days of the month: the winner could be the wrong one');
      t.eq(await half.evaluate(() => [S.monSeen, DayResults.whole(DayResults.all(S.dayRes), '2026-09')]), ['2026-09', false], 'and it does not come later either');
      const joined = seed(); joined.circles.cfam.members[me].t = NOW - 10 * 864e5;
      t.ok(!(await pop(await open({ monSeen: undefined, dayRes: whole }, joined))), 'not for who joined a family late in that month: its first days are not known here');
    },
  },
  {
    // the owner, 31 Dec 2026: "Yes, but where is the daily winner screen?"
    name: 'yesterday\'s winner: once a day, on the first quiet home; not alone, not for who began today, not after a winner of the month; the button starts today\'s puzzle',
    async run(t, { FakeDB, sleep }) {
      const open = async (extra, db = seed(), day) => { const p = await t.phone({ db: new FakeDB(db), routes, ...(day ? { day } : {}), init: () => { window.__familyLaunch = true; }, state: state({ daySeen: '2026-10-05', ...extra }) }); await sleep(1500); return p; };
      const pop = p => p.evaluate(() => { const m = document.querySelector('#modal:not(.hidden) .day-pop .wp-title, #modal:not(.hidden) .day-pop.modal-box .wp-title'); return m ? [m.textContent, document.querySelector('.wp-sub b').textContent, [...document.querySelectorAll('.fig-podium .fp > b')].map(e => e.textContent), document.querySelector('#lwOk b').textContent] : null; });
      const p = await open({});
      t.eq(await pop(p), ['Dagwinnaar!', 'Jij was gisteren het snelst', ['Lotte', 'Jij', 'Kees'], 'Verder ▶'], 'who was fastest yesterday; today is played already');
      t.eq(await p.evaluate(() => S.daySeen), '2026-10-06', 'looked at');
      await p.evaluate(() => document.querySelector('#lwOk').click()); await sleep(500);
      t.eq(await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden') && !!document.querySelector('#home:not(.hidden), #home.on, #home.active')), true, 'back on the home screen');
      await p.evaluate(() => { Popups.newVisit(); Popups.next(); }); await sleep(500);
      t.eq(await pop(p), null, 'and not again today');
      const q = await open({ lastDaily: '2026-10-06', daily: { '2026-10-06': 3 }, dayT: undefined });
      t.eq((await pop(q))?.[3], 'Speel vandaag ▶', 'today still to play: the button says so');
      await q.evaluate(() => document.querySelector('#lwOk').click()); await sleep(1500);
      t.eq(await q.evaluate(() => [document.querySelector('.day-pop') === null || document.querySelector('#modal').classList.contains('hidden'), G?.mode === 'daily' && G.date === todayKey()]), [true, true], 'and starts it');
      t.eq(await pop(await open({ since: TODAY })), null, 'not for who began today');
      const lone = seed(); for (const id of ['test-lot', 'test-kees', 'test-riet']) delete lone.circles.cfam.members[id];
      t.eq(await pop(await open({}, lone)), null, 'not alone');
      // the first of a month (1 January, just after the update): the month's winner when this phone knows the month, else the day's, never both
      const first = await open({ daySeen: '2026-09-29', monSeen: '2026-08' }, seed(), '2026-10-01');
      t.eq([(await pop(first))?.[0], await first.evaluate(() => S.monSeen)], ['Dagwinnaar!', '2026-09'], 'on the first of a month without a month\'s winner: the day\'s');
      const both = await open({ daySeen: '2026-09-29', monSeen: '2026-08', dayRes: DayResults.write({ '2026-09-02': P([me], ['test-lot']) }, ['2026-08-20', '2026-09-30']) }, seed(), '2026-10-01');
      t.eq(await both.evaluate(() => document.querySelector('.month-pop .wp-title')?.textContent), 'Septemberwinnaar!', 'with one: the month\'s');
      await both.evaluate(() => document.querySelector('#lwOk').click()); await sleep(500);
      await both.evaluate(() => { Popups.newVisit(); Popups.next(); }); await sleep(500);
      t.eq(await pop(both), null, 'and the day\'s not after it');
    },
  },
];
