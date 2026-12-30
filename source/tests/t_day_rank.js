/* Earlier days keep their ranking on the daily puzzle (family/daytime.js). The owner, 22 Dec 2026: "I played a previous
   daypuzzel and didnt get the time or rankings. that would be nice as well. then you can click on the kalendar on the day
   and see its ranknings", and on the trial of the new daily screen: "I dont see different rankings when i klik on the
   different days in the kalendar. should be those days ranknings".
   Everyone's fastest time of the last 14 days goes along on the score line and the family card (dH); the list under the
   calendar follows the chosen day; a puzzle of an earlier day that is played now counts for its own day. */
'use strict';

const TODAY = '2026-10-07';             // lib.js: the tests' fixed day (a Wednesday)
const NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
const card = (name, av, s, hist) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...(s ? { daily: TODAY, dT: `${TODAY}:${s}` } : {}), ...(hist ? { dH: hist } : {}) });
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
// the family: Lotte played every day, Riet two of them, Kees not today; the 1st nobody
const seed = mine => ({
  scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, members: {
    [me]: { ...card('Ik', '😎'), ...mine }, 'test-lot': card('Lotte', '🐢', 59, '1006:64,1005:138,1002:79'), 'test-riet': card('Riet', '🎅', 254, '1006:301'), 'test-kees': card('Kees', '👴', 0, '1006:188,1005:240') } } },
  myCircles: { [me]: { cfam: NOW - 5e8 } },
});
const refuse = { status: 401, body: '{"error":"Permission denied"}', headers: { 'Access-Control-Allow-Origin': '*' } };

module.exports = [
  {
    name: 'day rankings: the kept days as a short code, read back by day, also over New Year',
    async run(t) {
      const { DayTime } = require('../www/js/features/family/daytime.js');
      const day = '2027-01-03', code = DayTime.histCode({ '2027-01-03': 53, '2026-12-31': 61.4, '2026-12-21': 700, '2026-12-10': 9, '2026-12-25': 0 }, day);
      t.eq(code, '0103:53,1231:61.40,1221:700', 'the last 14 days, newest first; an older day and a day without a time are left out');
      t.eq(DayTime.hist(code, day), { '2027-01-03': 53, '2026-12-31': 61.4, '2026-12-21': 700 }, 'read back with the right year');
      t.eq([DayTime.histSecs(code, '2026-12-31', day), DayTime.histSecs(code, '2026-12-30', day), DayTime.histSecs('junk,1221:x,:5,12210:4', '2026-12-21', day), DayTime.histSecs(undefined, day, day)], [61.4, 0, 0, 0], 'a day\'s seconds, 0 for a day without and for nonsense');
      t.eq([DayTime.secsOn({ dT: '2026-12-31:44', dH: code }, '2026-12-31', day), DayTime.secsOn({ dT: '2026-12-31:44' }, '2026-12-31', day), DayTime.secsOn({ dH: code }, '2026-12-10', day)], [44, 44, 0],
        'a card\'s own day field counts for its day (so a card of an older version still shows its last day), nothing for a day too long ago');
      t.ok(DayTime.histCode(Object.fromEntries(DayTime.days(day).map(d => [d, 99999])), day).length <= 160, 'fourteen days of the longest time fit the field (160)');
    },
  },
  {
    /* Fails before 23 Dec 2026: the list was always today's, and an earlier day's puzzle gave no time. */
    name: 'day rankings: a tap on a day shows that day\'s ranking, and an earlier day\'s puzzle counts for its own day',
    async run(t, { FakeDB, solve, closeModal, sleep }) {
      const phone = (extra = {}, mine = {}) => t.phone({ db: new FakeDB(seed(mine)), routes, init: () => { window.__familyLaunch = true; },
        state: { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, streak: 3, lastDaily: TODAY, coins: 100,
          daily: { [TODAY]: 3, '2026-10-06': 3, '2026-10-05': 3, '2026-10-01': 3 }, dayT: { d: TODAY, f: 242, k: 1 }, dayH: { '2026-10-06': 51, '2026-10-05': 87 }, ...extra } });
      // the daily screen with the two weeks; a tap on day n of this month, and what the box then says
      const open = async p => { await p.evaluate(() => fetchCircleRanking()); await sleep(300); await p.evaluate(() => { closeModal(); show('daily'); }); await sleep(3600); };
      const tap = async (p, n) => { await p.evaluate(n => [...document.querySelectorAll('#calGrid .cal-week.t .cd:not(.other)')].find(e => e.textContent === String(n)).click(), n); await sleep(420);
        return p.evaluate(() => { const b = document.querySelector('#dayTimeBox .daytime'), q = s => [...b.querySelectorAll(s)].map(e => e.textContent);
          return { head: q('.dt-head')[0], rows: [...b.querySelectorAll('.dt-row')].map(r => r.querySelector('.dt-nm').textContent + ' ' + r.querySelector('.dt-t').textContent), mine: q('.dt-mine')[0] || '',
            h: Math.round(b.getBoundingClientRect().height), play: Math.round(document.querySelector('#btnPlayDaily').getBoundingClientRect().top - b.getBoundingClientRect().bottom), label: document.querySelector('#dailyDateLabel').textContent }; }); };
      const p = await phone();
      await p.evaluate(() => TROPHIES.forEach(t => { S.trophies[t.id] = S.trophies[t.id] || '2026-01-01'; }));   // every prize is won already: a prize step reached in a replay pays coins of its own, and this test is about the replay
      await open(p);
      const d7 = await tap(p, 7), d1 = await tap(p, 1), d6 = await tap(p, 6), d5 = await tap(p, 5), d2 = await tap(p, 2), d1b = await tap(p, 1);
      t.eq([d7.head, d7.rows, d7.mine], ['⏱️ Snelste van de familie vandaag', ['Lotte 0:59', 'Jij 4:02', 'Riet 4:14'], 'Jouw tijd: 4:02 · 1 hulpje'], 'today: as it was');
      t.eq([d6.head, d6.rows, d6.mine], ['⏱️ Snelste van de familie · 6 oktober', ['Jij 0:51', 'Lotte 1:04', 'Kees 3:08', 'Riet 5:01'], 'Jouw tijd: 0:51'], 'a tap on yesterday: that day\'s ranking, named by its day, with my own time of that day');
      t.eq([d5.head, d5.rows], ['⏱️ Snelste van de familie · 5 oktober', ['Jij 1:27', 'Lotte 2:18', 'Kees 4:00']], 'another day: only who played it');
      t.eq([d2.rows, d2.mine, d2.label], [['Lotte 1:19'], '', 'Puzzel van 2 oktober'], 'a day I did not play: the others\' times, and Speel offers that day\'s puzzle');
      t.eq([d1.head, d1.rows, d1.mine], ['⏱️ Snelste van de familie · 1 oktober', [], 'Nog geen tijden van deze dag'], 'a day without times says so (also one I played before the times were kept)');
      t.ok([d1, d6, d5, d2, d1b].every(d => d.play === d7.play) && d1.h < d5.h && d5.h < d6.h, 'the card is as high as that day\'s list (owner, 24 Dec 2026: "only be as big as the ranking"), and Speel stands at one distance under it (25 Dec)', [d7, d1, d6, d5, d2, d1b].map(x => [x.h, x.play]));
      await p.evaluate(() => setLang('en')); await sleep(300);
      const en = await tap(p, 6), en1 = await tap(p, 1);
      t.eq([en.head, en.label, en.mine, en1.mine], ['⏱️ Fastest in the family · October 6', 'Puzzle of October 6 · again', 'Your time: 0:51', 'No times for this day yet'], 'English, the date in the order of the play button');
      await p.evaluate(() => setLang('nl'));

      // an earlier day's puzzle, played now, counts for its own day
      const play = async (day, sec, helper) => {
        await closeModal(p); await p.evaluate(day => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(day); }, day); await sleep(1500); await closeModal(p);
        await p.evaluate(([sec, helper]) => { __mj.G.elapsed = sec; if (helper) __mj.G.peekUsed = 1; saveCur(); }, [sec, helper]);
        await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(900);
        return p.evaluate(() => { const b = document.querySelector('#modalBox'), q = s => [...b.querySelectorAll(s)].map(e => e.textContent);
          return { box: !!b.querySelector('.daytime'), label: q('.dt-hero > b')[0], big: q('.dt-big')[0], small: q('.dt-hero small')[0], head: q('.dt-head')[0], rows: [...b.querySelectorAll('.dt-row')].map(r => r.querySelector('.dt-nm').textContent + ' ' + r.querySelector('.dt-t').textContent + ' ' + ((r.querySelector('.dt-gap') || {}).textContent || '')).map(x => x.trim()),
            kept: S.dayH, today: S.dayT, coins: S.coins, wk: S.wk.pts, streak: streak(), fits: b.scrollHeight <= b.clientHeight + 1 }; });
      };
      const before = await p.evaluate(() => ({ coins: S.coins, wk: S.wk.pts, streak: streak() }));
      const a = await play('2026-10-02', 58, true);
      t.ok(a.box && a.label === '⏱️ Jouw tijd' && /^1:(2[89]|3\d)$/.test(a.big) && a.small === '1 hulpje (+30 sec)' && a.head === '⏱️ Snelste van de familie · 2 oktober', 'the 2nd, played today: its win pop-up shows my time (the try and 30 s for the helper) and names the day', a);
      t.ok(a.rows.length === 2 && /^Lotte 1:19 -\d+s$/.test(a.rows[0]) && /^Jij 1:/.test(a.rows[1]) && a.fits, 'with that day\'s ranking and how far Lotte is from me', a.rows);
      t.ok(a.kept['2026-10-02'] >= 88 && a.kept['2026-10-02'] < 100 && a.today.f === 242 && a.kept[TODAY] === undefined, 'it is kept for the 2nd; today\'s time is not touched', [a.kept, a.today]);
      const b = await play('2026-10-06', 40), c = await play('2026-10-06', 200);
      t.ok(b.label === '⏱️ Nieuwe snelste tijd' && /^0:4\d$/.test(b.big) && b.rows[0].startsWith('Jij 0:4') && b.kept['2026-10-06'] < 51, 'yesterday\'s again and faster than my 0:51: a new best time for yesterday', b);
      t.ok(c.label === '⏱️ Jouw tijd' && c.big === b.big && /^Deze keer: 3:2\d · je snelste tijd telt$/.test(c.small) && c.kept['2026-10-06'] === b.kept['2026-10-06'], 'and once more, slower: my fastest stands', c);
      t.eq([c.coins - b.coins, c.wk - b.wk, c.streak], [0, 0, before.streak], 'a replay of a day already won gives no coins or points again, and the streak stays');
      // the family sees it: my score line and my family card carry the kept days, beside today's
      await p.evaluate(() => pushScore()); await sleep(600);
      const sent = [p.db.get('scores/test-me/dH'), p.db.get('circles/cfam/members/test-me/dH'), p.db.get('scores/test-me/dT'), p.db.get('circles/cfam/members/test-me/dT')];
      t.ok(/^1007:242,1006:4\d\.\d{2}:51,1005:87,1002:(8|9)\d\.\d{2}:0$/.test(sent[0]) && sent[1] === sent[0] && sent[2] === TODAY + ':242' && sent[3] === sent[2], 'score line and family card: the kept days with today (dH, a day whose time came later with the time of the day itself behind it), and today in its own field for older versions (dT)', sent);
      // a puzzle of longer ago than the kept days has no time, as before
      const old = await play('2026-09-20', 30);
      t.ok(!old.box && old.kept['2026-09-20'] === undefined, 'a puzzle of 17 days ago: no time box, nothing kept', old.kept);
      t.eq(p.errors, [], 'no errors');
      await p.ctx.close();

      // the day's own record of before this version is not lost when a new day starts
      const q = await phone({ dayT: { d: '2026-10-06', f: 77, k: 0 }, dayH: undefined, daily: { '2026-10-06': 3 }, lastDaily: '2026-10-06' });
      await open(q);
      t.eq((await tap(q, 6)).rows[0], 'Lotte 1:04', 'yesterday was won on the version before: its time stands in yesterday\'s ranking');
      t.eq((await tap(q, 6)).rows[1], 'Jij 1:17', 'in its place');
      await q.evaluate(() => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(q);
      await solve(q, 5000); await q.waitForSelector('#wNext', { timeout: 12000 }); await sleep(600);
      t.ok(await q.evaluate(() => S.dayT.d === todayKey() && S.dayH['2026-10-06'] === 77 && S.dayH[todayKey()] === S.dayT.f), 'and after today\'s win it is among the kept days, with today\'s', await q.evaluate(() => [S.dayT, S.dayH]));
      await q.ctx.close();

      // another phone of mine made a faster time on the 5th: this phone shows it and never sends a slower one over it
      const two = await phone({}, { dH: '1005:30,1003:45' });
      await open(two);
      t.eq((await tap(two, 5)).rows[0], 'Jij 0:30', 'my other phone\'s faster time of the 5th stands on this phone too');
      t.eq(await two.evaluate(() => myDayHist()), '1007:242,1006:51,1005:30,1003:45', 'and this phone sends every kept day at my fastest, also a day only the other phone played');
      // database rules from before this field refuse it: the rest of the score line and of the card still arrive
      await two.ctx.route(/\/scores\/test-me\.json/, route => route.request().method() === 'PUT' && (route.request().postData() || '').includes('"dH"') ? route.fulfill(refuse) : route.fallback());
      await two.ctx.route(/firebasedatabase\.app\/\.json/, route => route.request().method() === 'PATCH' && (route.request().postData() || '').includes('dH') ? route.fulfill(refuse) : route.fallback());
      await two.evaluate(() => { S.wk.pts = 77; return pushScore(); }); await sleep(800);
      const o = [two.db.get('scores/test-me/dT'), two.db.get('scores/test-me/dH'), two.db.get('circles/cfam/members/test-me/wkPts'), two.db.get('circles/cfam/members/test-me/dT'), two.db.get('circles/cfam/members/test-me/dH')];
      t.eq(o, [TODAY + ':242', null, 77, TODAY + ':242', '1005:30,1003:45'], 'older rules: score line and card are written without the kept days (week points and today\'s time arrive; the card keeps what stood there)');
      t.eq(two.errors, [], 'no errors');
      // a restore on a new phone brings the kept days back from the score line
      const back = await two.evaluate(([pid, now, today]) => { const s = buildRestoredSave(pid, { name: 'Ik', avatar: '😎', frame: 'none', level: 40, points: 4000, t: now - 6e4, dT: today + ':100', dH: '1006:51,1001:70,0101:5' }, [], {}, {}, new Date(now)); return [s.dayT, s.dayH]; }, [me, NOW, TODAY]);
      t.eq(back, [{ d: TODAY, f: 100, k: 0 }, { '2026-10-06': 51, '2026-10-01': 70 }], 'restore: today\'s time and the kept days come back');
      await two.ctx.close();
    },
  },
];
