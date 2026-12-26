/* Two of the family on the same second of the daily puzzle (the owner, 24 Dec 2026, on two times of 56 seconds: "show
   millisecond if same time?"). Then both show hundredths, and order, place and distance follow those; every other time
   stays in whole seconds. A time of a version before this one has no hundredths: on the same second they share the place. */
'use strict';
const TODAY = '2026-10-07', NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const card = (name, avatar, dT, dH) => ({ name, avatar, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...(dT ? { daily: TODAY, dT: `${TODAY}:${dT}` } : {}), ...(dH ? { dH } : {}) });
const seed = first => ({ scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, members: { [me]: card('Ik', '😎'),
    'test-a': first, 'test-b': card('Draakje', '🐲', 80, '1007:80.41'), 'test-c': card('Oma Riet', '👵', 121, '1007:121.00') } } }, myCircles: { [me]: { cfam: NOW - 5e8 } } });
const LONG = 'Elisabeth-Marie van den H';
const faster = card(LONG, '🐢', 56, '1007:55.72,1006:60.25');   // (55.72 rounds to 56, as every version shows it)

module.exports = [{
  name: 'same second: hundredths only where two times show the same second, and order, place and field agree',
  async run(t) {
    const { DayTime } = require('../www/js/features/family/daytime.js');
    const rank = (...times) => DayTime.rank(times.map((s, i) => (i ? { name: 'p' + i, dT: DayTime.code(TODAY, s), dH: DayTime.histCode({ [TODAY]: s }, TODAY) } : { name: 'me', me: true, s })), TODAY)
      .map(e => `${e.pl} ${e.name} ${DayTime.fmt(e.s, e.ms)}`);
    t.eq(rank(55.72, 55.54, 80.4), ['1 p1 0:55.54', '2 me 0:55.72', '3 p2 1:20'], 'the faster one stands first, also above me; the third stays whole');
    t.eq(rank(56.2, 57.9), ['1 me 0:56', '2 p1 0:58'], 'different seconds: as it was');
    t.eq(rank(56, 55.72, 80.4), ['1 me 0:56', '1 p1 0:56', '3 p2 1:20'], 'one time without hundredths: whole, and the place is shared');
    t.eq(rank(56.2, 56.2, 60.1), ['1 me 0:56.20', '1 p1 0:56.20', '3 p2 1:00'], 'equal to the hundredth: the place is shared');
    t.eq(rank(55.6, 56.2, 55.4), ['1 p2 0:55.40', '2 me 0:55.60', '3 p1 0:56.20'], 'a 0:55 beside a 0:55.60 gets hundredths too');
    const rec = {}; DayTime.win(rec, 55.7294, 0); t.eq(rec.f, 55.72, 'a win keeps its hundredths');
    const won = s => { const r = {}; DayTime.win(r, s, 0); return r.f; };
    t.eq([won(55.996), won(55.4999), won(55.55), won(55.07)], [55.99, 55.49, 55.55, 55.07], 'cut, not rounded: never on to the next second, and a time of two decimals stays itself');
    t.eq(rank(won(55.729), won(55.721), 60.1), ['1 me 0:55.72', '1 p1 0:55.72', '3 p2 1:00'], 'the same two decimals: the place is shared');
    const even = {}; DayTime.win(even, 56, 1); t.eq(even.f, 86.01, 'never a whole number, that would say: not known');
    // the field: fourteen long days stay within what the database takes, today keeps its hundredths, and an older version (it rounds) reads the seconds it always did
    const days = DayTime.days(TODAY), code = DayTime.histCode(Object.fromEntries(days.map(d => [d, 754.32])), TODAY);
    t.ok(code.length <= 160 && code.startsWith('1007:754.32,') && code.split(',').length === 14 && code.endsWith(':754'), 'fourteen days fit, the oldest ones without hundredths', code);
    const late = DayTime.histCode(Object.fromEntries(days.map(d => [d, 155.99])), TODAY);
    t.ok(late.endsWith(':156'), 'a day that loses its hundredths is rounded, as it was always shown, and does not get a second faster', late);
    t.ok(DayTime.code(TODAY, 55.72) === TODAY + ':56' && Math.round(Number(code.split(',')[0].split(':')[1])) === 754, 'older versions read whole seconds');
    // a whole time of an older version, and the exact one that was filled in on the card later (25 Dec 2026)
    t.eq([[52, 52.28], [52.28, 52], [56, 55.72], [52, 51.3], [52, 53.1], [51.9, 52.28], [0, 52.28], [52], []].map(x => DayTime.best(x)), [52.28, 52.28, 55.72, 51.3, 52, 51.9, 52.28, 52, 0], 'on the same second the time with hundredths wins from the whole one; else the fastest');
    t.eq(DayTime.secsOn({ dT: TODAY + ':44', dH: '1007:55.72' }, TODAY, TODAY), 44, 'the day\'s own field wins when the two are of different tries');
  },
}, {
  name: 'same second: home, the family list and the win screen show it alike, whole on the smallest phone',
  async run(t, { FakeDB, solve, closeModal, sleep }) {
    await Promise.all([[392, 785, 'nl'], [320, 568, 'nl'], [320, 568, 'en']].map(async ([w, h, lang]) => {
      const p = await t.phone({ size: [w, h], db: new FakeDB(seed(faster)), routes, init: () => { window.__familyLaunch = true; },
        state: { level: 352, lang, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, daily: { [TODAY]: 3 }, dayT: { d: TODAY, f: 55.99, k: 0 } } });
      const at = `${w} ${lang}`;
      // every time and name on one line, no time cut, name and time apart
      const read = (sel, parts) => p.evaluate(([sel, parts]) => { const b = document.querySelector(sel), r = e => e.getBoundingClientRect(), all = [...b.querySelectorAll(parts)];
        const lines = e => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top / 4))).size; };
        return { text: b.innerText.replace(/\s+/g, ' '), whole: all.length > 0 && all.every(e => lines(e) === 1 && e.scrollWidth <= e.clientWidth + 1 && r(e).left >= r(b).left && r(e).right <= r(b).right + .5),
          rows: [...b.querySelectorAll('.dt-row')].map(e => ['.dt-pl', '.dt-nm', '.dt-t', '.dt-gap'].map(q => (e.querySelector(q) || {}).textContent || '').join('|')),
          apart: [...b.querySelectorAll('.dt-row')].every(e => r(e.querySelector('.dt-nm')).right <= r(e.querySelector('.dt-r')).left && r(e.querySelector('.dt-nm')).width > 50) }; }, [sel, parts]);
      await p.evaluate(() => fetchCircleRanking()); await sleep(400); await p.evaluate(() => { closeModal(); show('home'); }); await sleep(400);
      const home = await read('#btnDaily', '.dl-time, .dl-mine');
      t.ok(home.whole && home.text.includes(`0:55.72`) && home.text.includes('#2'), `${at}: home has the faster time with hundredths, and I am second`, home);
      await p.evaluate(() => show('daily')); await sleep(3600);
      const list = await read('#dayTimeBox', '.dt-t, .dt-mine'), you = lang === 'nl' ? 'Jij' : 'You';
      const rows = [`🥇|${LONG.slice(0, 24)}|0:55.72`, `🥈|${you}|0:55.99`, '🥉|Draakje|1:20', '4.|Oma Riet|2:01'];
      t.eq(list.rows.map(x => x.replace(/\|$/, '')), rows, `${at}: the family list`);
      t.ok(list.whole && list.apart && list.text.includes(`: 0:55.99`), `${at}: nothing wraps or is cut, and my own line says the same`, list);
      // the win screen, on the second of the two others; the clock runs on while the last pairs are played, so it is set at the end
      await p.evaluate(() => { show('home'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 300; saveCur(); });
      await solve(p, 5000); await p.waitForSelector('#modalBox .daytime .dt-big', { timeout: 12000 }); await sleep(2000);
      const win = await read('#modalBox', '.dt-t, .dt-gap, .dt-big, #wAgain small');
      t.ok(win.rows[0] === `🥇|${LONG.slice(0, 24)}|0:55.72|-0.27` && win.rows[1] === `🥈|${you}|0:55.99|` && /^🥉\|Draakje\|1:20\|\+2\ds$/.test(win.rows[2]), `${at}: the win screen's list says by how much`, win.rows);
      t.ok(win.whole && win.apart, `${at}: the win screen: nothing wraps or is cut`, win);
      t.eq(await p.evaluate(() => [document.querySelector('.dt-big').textContent, document.querySelector('#wAgain small').textContent.match(/[\d:.,]+/)[0]]), [`0:55.99`, `0:55.99`], `${at}: my large time and the button under it are the list's`);
      // played again on my own second, slower: that try is told apart from my best
      t.ok(await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = dayTimeHTML({ now: 56.31, k: 0, was: 55.99 }); return d.querySelector('.dt-hero small').textContent.includes(`0:56.31`); }), `${at}: this time, on the same second as my best`);
      // what goes to the family: whole seconds for older versions, hundredths beside them
      t.eq(await p.evaluate(() => [myDayCode(), myDayHist().split(',')[0]]), [`${TODAY}:56`, '1007:55.99'], `${at}: what is sent`);
      // a whole time of an older version on this phone, and that try with its hundredths on my card (filled in from the recording): the phone takes it over and sends it on, today's and yesterday's
      t.eq(await p.evaluate(([today, me]) => { S.dayT = { d: today, f: 56, k: 1 }; S.dayH = { [today]: 56, '2026-10-06': 61 }; const c = circleData.list.cfam.members[me]; c.dT = today + ':56'; c.dH = '1007:56.28,1006:61.07';
        return [myDayCode(), myDayHist(), S.dayT.f, S.dayT.k]; }, [TODAY, me]), [`${TODAY}:56`, '1007:56.28,1006:61.07', 56.28, 1], `${at}: hundredths filled in on my card are not written over by this phone's whole seconds`);
      await p.ctx.close();
    }));
  },
}];
