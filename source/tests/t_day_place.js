/* Week points for the place on the daily puzzle (ranking/dayplace.js). The owner, 26 Dec 2026: "I want people to win weak
   points by placing a certain place on the daily puzzle, and also a small amount if you surpass someone or get to first
   for the time being", "always first" about 700 a week, and on the win screen only the points, small, beside my own time.
   It begins on Monday 4 January 2027 (shop/catalog.js week.day), so every other test, on 7 October 2026, has the old numbers. */
'use strict';

const DAY = '2027-01-06', YESTERDAY = '2027-01-05', WK = '2027-01-04', me = 'test-me';   // a Wednesday
const NOW = Date.parse(DAY + 'T15:00:00');
const card = (name, av, s, hist) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: WK, wkPts: 50, wkV: 2, ...(s ? { daily: DAY, dT: `${DAY}:${s}` } : {}), ...(hist ? { dH: hist } : {}) });
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const family = (members, extra = {}) => ({ name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, ...extra, members: { [me]: card('Ik', '😎'), ...members } });
const seed = (fams) => ({ scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } }, circles: fams,
  myCircles: { [me]: Object.fromEntries(Object.keys(fams).map((k, i) => [k, NOW - 5e8 + i])) } });
const state = (extra = {}) => ({ level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, coins: 100, dayPl: '2027-01-04', ...extra });
const phone = (t, FakeDB, fams, extra, opts = {}) => t.phone({ day: DAY, db: new FakeDB(seed(fams)), routes, init: () => { window.__familyLaunch = true; }, state: state(extra), ...opts });
const week = p => p.evaluate(() => [S.wk?.pts || 0, S.wk?.dayPts || 0]);

module.exports = [
  {
    name: 'day place: a save that moves to another phone does not get the same place twice',
    async run(t, { FakeDB }) {
      const p = await phone(t, FakeDB, { cfam: family({}) }, { wbDay: DAY });
      const got = await p.evaluate(now => { const to = pl => { const n = { ...S, dayPl: pl }; takePaid(n, { ...S }, { t: now }); return n.dayPl; }; return [to('2027-01-03'), to('2027-01-05'), to('2027-01-06')]; }, NOW);
      t.eq(got, ['2027-01-05', '2027-01-05', '2027-01-06'], 'the other phone was in use today, so yesterday is paid; never set back');
      await p.ctx.close();
    },
  },
  {
    name: 'day place: who a win passed, first place once a day, at most three small ones',
    async run(t) {
      const { DayPlace } = require('../www/js/features/ranking/dayplace.js'), { DayTime } = require('../www/js/features/ranking/daytime.js');
      const { SHOP_RULES } = require('../www/js/features/shop/catalog.js'), R = SHOP_RULES.week.day;
      const list = (mine, others) => DayTime.order([...Object.entries(others).map(([id, s]) => ({ id, s })), { id: 'me', me: true, s: mine }]);
      const win = (was, now, others, rec = {}) => DayPlace.passed([{ was: list(was, others), now: list(now, others) }], rec, R);
      const six = { a: 50.5, b: 60.5, c: 70.5, d: 80.5, e: 90.5, f: 99.5 };
      t.eq([win(0, 55.5, six).pt, win(0, 65.5, six).pt, win(0, 95.5, six).pt, win(0, 120.5, six).pt], [3, 3, 1, 0], 'a first win counts for everybody slower, at most three; last gives nothing');
      t.eq([win(0, 40.5, six).pt, win(0, 40.5, { a: 50.5 }).pt, win(0, 40.5, {}).pt], [13, 10, 0], 'first place: ten in place of the one, and nothing with nobody to pass');
      const one = win(0, 55.5, { a: 50.5, b: 60.5 }), two = win(55.5, 45.5, { a: 50.5, b: 60.5 }, one.rec), three = win(45.5, 41.5, { a: 43.5, b: 60.5 }, two.rec);
      t.eq([one.pt, two.pt, three.pt], [1, 10, 0], 'a person counts once a day, also when they passed me back, and first place too');
      t.eq([win(55.5, 50.6, { a: 50 }).pt, win(0, 50.6, { a: 51 }).pt, win(0, 50.5, { a: 50.5 }).pt], [0, 0, 0], 'the same time, or a second of which the hundredths are not known, is not passing');
      const both = DayPlace.passed([{ was: list(0, { a: 50.5 }), now: list(40.5, { a: 50.5 }) }, { was: list(0, { a: 50.5, b: 60.5 }), now: list(40.5, { a: 50.5, b: 60.5 }) }], {}, R);
      t.eq(both.pt, 11, 'somebody in two of my families counts once, first place in both counts once');
      t.eq([DayPlace.best([list(60, { a: 50 }), list(60, { b: 70 })]), DayPlace.best([list(60, {})]), DayPlace.best([list(0, { a: 50, b: 60 })])], [1, 0, 0], 'the best place over my families; alone or without a time there is none');
      t.eq([7 * (R.pt + R.place[0]), 7 * (R.pt + R.place[1]), 7 * R.pt], [700, 490, 280], 'a week of every day first, second, and without a place');
      t.eq(new Date(R.from + 'T12:00:00').getDay(), 1, 'it begins on a Monday');
    },
  },
  {
    name: 'day place: a time made on a later day goes along with a mark, and an older version still reads the fastest',
    async run(t) {
      const { DayTime } = require('../www/js/features/ranking/daytime.js');
      const code = DayTime.histCode({ '2027-01-06': 50.25, '2027-01-05': 53.2, '2027-01-04': 61 }, DAY, { '2027-01-05': 71.55, '2027-01-04': 0 });
      t.eq(code, '0106:50.25,0105:53.20:71.55,0104:61:0', 'the time on the day itself stands behind it, 0 when there was none');
      t.eq([DayTime.hist(code, DAY), DayTime.histLate(code, DAY)], [{ '2027-01-06': 50.25, '2027-01-05': 53.2, '2027-01-04': 61 }, { '2027-01-05': 71.55, '2027-01-04': 0 }], 'read back');
      t.eq(['2027-01-06', '2027-01-05', '2027-01-04', '2027-01-03'].map(d => DayTime.settledOn({ dH: code }, d, DAY)), [50.25, 71.55, 0, 0], 'the times as each day ended');
      const all = v => Object.fromEntries(DayTime.days(DAY).map(d => [d, v]));
      for (const [f, l] of [[99999, 99999], [1234.56, 2345.67], [59.12, 0]]) {
        const c = DayTime.histCode(all(f), DAY, all(l));
        t.ok(c.length <= 160 && !/NaN/.test(c) && Object.keys(DayTime.hist(c, DAY)).length === 14, 'fourteen days fit the field (160) and none is lost', c);
        t.ok(DayTime.histLate(c, DAY)[DAY] !== undefined, 'what does not fit goes from the oldest day first', c);
      }
    },
  },
  {
    name: 'day place: before its first Monday the daily puzzle gives 20 and no places, from then 40',
    async run(t, { FakeDB }) {
      for (const [day, pt, places] of [['2027-01-03', 20, 0], ['2027-01-04', 40, 3]]) {
        const p = await phone(t, FakeDB, { cfam: family({ 'test-lot': { ...card('Lotte', '🐢'), dT: `${day}:59` }, 'test-riet': { ...card('Riet', '🎅'), dT: `${day}:254` }, 'test-kees': { ...card('Kees', '👴'), dT: `${day}:300` }, 'test-jan': { ...card('Jan', '🐻'), dT: `${day}:400` } }) }, {}, { day });
        await p.evaluate(async () => { await fetchCircleRanking(); show('daily'); });
        const got = await p.evaluate(() => ({ label: document.querySelector('#dailyDateLabel').textContent, rows: [...document.querySelectorAll('#dayTimeBox .dt-row')].map(r => r.querySelector('.dt-gap')?.textContent || '') }));
        t.ok(got.label.includes(`+${pt} pt`), `${day}: the button says +${pt} pt`, got.label);
        t.eq(got.rows, places ? ['+60 pt', '+30 pt', '+5 pt', ''] : ['', '', '', ''], `${day}: what the first three win`);
        await p.ctx.close();
      }
    },
  },
  {
    /* The times are one list of all my families, the points go per family: 2:50 is second in the list and first beside Kees,
       so a "+30 pt" at the second row would name the wrong prize. */
    name: 'day place: with people in two families the one list names no points per place, with people in one it does',
    async run(t, { FakeDB }) {
      const rows = async fams => {
        const p = await phone(t, FakeDB, fams);
        await p.evaluate(async () => { await fetchCircleRanking(); show('daily'); });
        const got = await p.evaluate(() => [...document.querySelectorAll('#dayTimeBox .dt-row')].map(r => r.querySelector('.dt-nm').textContent + ' ' + (r.querySelector('.dt-gap')?.textContent || '')));
        await p.ctx.close();
        return got;
      };
      const cfam = family({ 'test-lot': card('Lotte', '🐢', 59), 'test-riet': card('Riet', '🎅', 254) });
      t.eq(await rows({ cfam, ctwo: family({ 'test-kees': card('Kees', '👴', 188) }) }), ['Lotte ', 'Kees ', 'Riet '], 'two families with people: only the times');
      t.eq(await rows({ cfam, calone: family({}) }), ['Lotte +60 pt', 'Riet +30 pt'], 'the other family has only me: one ranking, so its points');
    },
  },
  {
    name: 'day place: taking first place shows +10 pt beside my time only, once, and nothing about the week race',
    async run(t, { FakeDB, solve, closeModal, sleep }) {
      for (const lang of ['nl', 'en']) {
        const p = await phone(t, FakeDB, { cfam: family({ 'test-lot': card('Lotte', '🐢', 200), 'test-riet': card('Riet', '🎅', 254) }) }, { lang, wk: { id: WK, v: 2, pts: 45, day: DAY, dayPts: 0, dayWins: 0, cups: [] } });
        const play = async sec => {
          await closeModal(p); await p.evaluate(d => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(d); }, DAY); await sleep(1500); await closeModal(p);
          await p.evaluate(s => { __mj.G.elapsed = s; saveCur(); }, sec);
          await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(1500);
          return p.evaluate(() => { const b = document.querySelector('#modalBox'); return { pt: b.querySelector('.dt-pt')?.textContent || '', rows: [...b.querySelectorAll('.dt-row')].map(r => r.textContent).join(' '), stand: b.querySelector('#wStanding').textContent, pay: b.querySelector('.win-payout')?.textContent || '' }; });
        };
        const a = await play(230), wa = await week(p), b = await play(100), wb = await week(p), c = await play(60), wc = await week(p);
        t.eq([a.pt, wa], ['+1 pt', [86, 41]], `${lang}: second: 40 for the puzzle and 1 for who I passed`);
        t.ok(a.pay.includes('+40 pt'), 'the puzzle itself: +40 pt', a.pay);
        t.eq([b.pt, wb], ['+10 pt', [96, 51]], `${lang}: a faster try takes first place: 10`);
        t.eq([c.pt, wc], ['', [96, 51]], `${lang}: faster still gives nothing more`);
        t.ok(![a, b, c].some(x => / pt/.test(x.rows) || x.stand), 'no points in the ranking, and no line about the week race', [a, b, c]);
        await p.evaluate(() => { closeModal(); show('daily'); }); await sleep(700);
        t.ok(!await p.evaluate(() => / pt/.test(document.querySelector('#dayTimeBox').textContent)), 'the daily screen names no points beside the names once I played it');
        const sent = p.db.get(`circles/cfam/members/${me}`);
        t.eq(sent.wkPts, 96, 'my family sees the points');
        await p.ctx.close();
      }
    },
  },
  {
    name: 'day place: the next day the welcome card tells my place once, by the times made on the day itself',
    async run(t, { FakeDB, sleep }) {
      // Lotte was second with 1:20 and beat me only today; Riet played it today for the first time
      const fams = { cfam: family({ 'test-lot': card('Lotte', '🐢', 0, '0105:40.10:80.20'), 'test-riet': card('Riet', '🎅', 0, '0105:30:0'), 'test-kees': card('Kees', '👴', 0, '0105:188,0104:200') }),
        ctwo: family({ 'test-jan': card('Jan', '🐻', 0, '0105:20') }, { name: 'Twee' }) };
      const old = { dayH: { [YESTERDAY]: 60.5 }, dayT: { d: YESTERDAY, f: 60.5, k: 0 }, daily: { [YESTERDAY]: 3 }, wbDay: YESTERDAY, giftDay: '' };
      for (const [lang, words] of [['nl', 'Gisteren 1e: +60 pt'], ['en', 'Yesterday 1st: +60 pt']]) {
        const p = await phone(t, FakeDB, fams, { ...old, lang });
        await p.waitForSelector('#modalBox.welcome-card', { timeout: 9000 });
        t.eq(await p.evaluate(() => document.querySelector('.wb-news').firstElementChild.querySelector('b').textContent), words, `${lang}: the first line of news on the card`);
        t.eq(await week(p), [60, 60], 'the best of two families, paid once, into this week');
        await p.evaluate(() => { closeModal(); }); await sleep(300);
        await p.evaluate(async () => { show('home'); await checkDayPlace(); S.wbDay = ''; openWelcome(); });
        t.eq([await week(p), await p.evaluate(() => document.querySelectorAll('.wb-place').length)], [[60, 60], 0], 'not a second time');
        await p.ctx.close();
      }
      // the card was there already: a toast
      const p = await phone(t, FakeDB, { cfam: fams.cfam }, { ...old, wbDay: DAY });
      const told = () => p.waitForFunction(() => { if (!modalFree()) closeModal(); return /60 pt/.test(document.querySelector('#toast')?.textContent || ''); }, null, { timeout: 20000, polling: 300 });
      await told();
      t.eq(await week(p), [60, 60], 'without the card a toast says it');
      // another pop-up stands on home: it is told when that one is closed, not only the next time home opens
      await p.evaluate(d => { document.querySelector('#toast').textContent = ''; document.querySelector('#toast').classList.remove('on'); openModal('<p>x</p>'); S.dayWon = { d, pl: 1, pt: 60 }; checkDayPlace(); }, YESTERDAY);
      await sleep(1800);
      t.eq(await p.evaluate(() => [!!S.dayWon, document.querySelector('#toast').textContent]), [true, ''], 'not over a pop-up');
      await told();
      await p.ctx.close();
      // no answer from the family list: nothing is decided yet
      const q = await phone(t, FakeDB, { cfam: fams.cfam }, { ...old, wbDay: DAY, dayPl: YESTERDAY });
      await sleep(800);
      const held = await q.evaluate(async y => { const real = window.fetchCircleRanking; fetchCircleRanking = async () => false; S.dayPl = '2027-01-04'; await checkDayPlace(); const a = [S.wk?.pts || 0, S.dayPl]; fetchCircleRanking = real; return a; }, YESTERDAY);
      t.eq(held, [0, '2027-01-04'], 'without the newest times it waits');
      // the list came, but one family could not be read: a faster time may be missing
      await q.evaluate(() => { const now = Date.now; Date.now = () => now() + 120000; window.realRead = circleRead; circleRead = async () => undefined; });
      t.eq(await q.evaluate(async () => { await checkDayPlace(); return [S.wk?.pts || 0, S.dayPl]; }), [0, '2027-01-04'], 'nor with a family it could not read');
      // two days at once, after a day without internet: both paid, told together; home is drawn again with the points
      const both = await q.evaluate(async () => { circleRead = window.realRead; const now = Date.now; Date.now = () => now() + 120000; S.dayPl = '2027-01-03'; S.dayH = { ...S.dayH, '2027-01-04': 90 };
        let drawn = 0; const real = renderHome; renderHome = (...a) => { drawn++; return real(...a); }; await checkDayPlace(); renderHome = real; return [S.wk?.pts || 0, S.dayPl, takeDayPlace()?.big, drawn > 0]; });
      t.eq(both, [120, '2027-01-05', '+120 pt', true], 'two days are paid and told together, and home shows it');
      await q.ctx.close();
    },
  },
  {
    name: 'day place: my faster time of a later day leaves the place of its own day alone',
    async run(t, { FakeDB, solve, closeModal, sleep }) {
      const p = await phone(t, FakeDB, { cfam: family({ 'test-lot': card('Lotte', '🐢', 0, '0105:50') }) }, { dayPl: YESTERDAY, dayH: { [YESTERDAY]: 60.5 }, dayT: { d: YESTERDAY, f: 60.5, k: 0 }, daily: { [YESTERDAY]: 3 } });
      await closeModal(p); await p.evaluate(d => { __mj.startDaily(d); }, YESTERDAY); await sleep(1500); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 30; saveCur(); });
      await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(1200);
      const got = await p.evaluate(d => ({ mine: Math.floor(dayTimeMine(d)), then: dayTimeSettled(d), pt: !!document.querySelector('.dt-pt'), late: S.dayLate }), YESTERDAY);
      t.eq([got.mine < 40, got.then, got.pt], [true, 60.5, false], 'the list has my new time, the place keeps the time of that day, and passing on an earlier day gives nothing', got);
      t.ok(/^0105:3\d\.\d\d:60\.50$/.test(p.db.get(`circles/cfam/members/${me}`).dH), 'my family gets both', p.db.get(`circles/cfam/members/${me}`).dH);
      await p.ctx.close();
    },
  },
  {
    name: 'day place: a clock that ran ahead blocks no later place, and no day pays twice',
    async run(t, { FakeDB, closeModal }) {
      const at = d => Date.parse(d + 'T15:00:00'), lotte = family({ 'test-lot': card('Lotte', '🐢', 0, '0107:90,0106:80,0105:70,0104:70') });
      const old = { dayH: { [YESTERDAY]: 60.5 }, dayT: { d: YESTERDAY, f: 60.5, k: 0 }, daily: { [YESTERDAY]: 3 }, wbDay: DAY };
      const look = p => p.evaluate(async () => { await checkDayPlace(); while (dayPlaceBusy()) await new Promise(r => setTimeout(r, 20)); ensureWeek(); save(); return [S.wk.pts, S.dayPl]; });
      const open = async (p, d) => { await p.clock.setFixedTime(at(d)); await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 }); return look(p); };
      const played = (p, d, s) => p.evaluate(([d, s]) => { S.dayH = { ...S.dayH, [d]: s }; save(); }, [d, s]);

      // a save of before the repair: the day looked at stands in the future
      const p = await phone(t, FakeDB, { cfam: lotte }, { ...old, dayPl: '2027-01-31' });
      t.eq(await look(p), [60, YESTERDAY], 'the clock is right again: the place of yesterday gives its points');
      // paid; then the clock runs ahead, without and with internet, and is put right
      await p.ctx.setOffline(true);
      await p.evaluate(() => { Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); });
      await p.clock.setFixedTime(at('2027-02-01')); t.eq((await look(p))[1], '2027-01-31', 'offline the clock ahead looks past every day');
      await p.ctx.setOffline(false);
      t.eq(await open(p, DAY), [60, YESTERDAY], 'the clock right again: a day that was paid does not pay again');
      await open(p, '2027-01-20'); t.eq(await open(p, DAY), [60, YESTERDAY], 'nor after a second time');
      await played(p, DAY, 65.5);
      // today is paid too early, by a clock one day ahead; the real next day gives nothing more
      t.eq(await open(p, '2027-01-07'), [120, DAY], 'the next day pays the next place');
      t.eq(await open(p, DAY), [120, YESTERDAY], 'that was the clock: the points stay');
      t.eq(await open(p, '2027-01-07'), [120, DAY], 'and the real next day does not pay them again');
      await played(p, '2027-01-07', 70.5);
      t.eq(await open(p, '2027-01-08'), [180, '2027-01-07'], 'and the day after that pays as always');
      // a clock that runs behind
      await open(p, '2027-01-05'); t.eq(await open(p, '2027-01-08'), [180, '2027-01-07'], 'a clock that ran behind pays nothing again');
      await p.ctx.close();

      // halfway: the family's times are asked for and the game is opened again before they are in
      const q = await phone(t, FakeDB, { cfam: lotte }, { ...old, dayPl: '2027-01-31' });
      await q.evaluate(d => { const n = Date.now; Date.now = () => n() + 120000; S.wk.pts = 0; S.dayPl = '2027-01-31'; delete S.dayPd; fetchCircleRanking = () => new Promise(() => { }); checkDayPlace(); save(); });
      t.eq(await open(q, DAY), [60, YESTERDAY], 'a reload halfway: paid once'); t.eq(await open(q, DAY), [60, YESTERDAY], 'and not again');
      await q.ctx.close();

      // a second phone: what the first one paid stays paid here, also after the clock ran ahead on either of them
      const r = await phone(t, FakeDB, { cfam: lotte }, { ...old, dayPl: '2027-01-03', wk: { id: WK, v: 2, pts: 0, day: DAY, dayPts: 0, dayWins: 0, cups: [] } }, { init: () => { window.__familyLaunch = true; Object.defineProperty(navigator, 'onLine', { get: () => !!window.__net, configurable: true }); } });
      const moved = await r.evaluate(([now, far]) => { const to = t => { const n = { ...S, dayPl: '2027-01-03' }; takePaid(n, { ...S }, { t }); return n; }; const a = to(now), b = to(far); Object.assign(S, a); S.dayPl = '2027-01-31'; save(); return [a.dayPl, b.dayPl]; }, [NOW, at('2027-02-01')]);
      t.eq(moved, [YESTERDAY, YESTERDAY], 'the clock of the other phone ran ahead: no day after yesterday counts as looked at');
      const paid = await r.evaluate(async () => { window.__net = true; const n = Date.now; Date.now = () => n() + 240000; await checkDayPlace(); return [S.wk.pts, S.dayPl]; });
      t.eq(paid, [0, YESTERDAY], 'the first phone was paid for yesterday: nothing here after this clock ran ahead');
      // the server tells the time: what was looked at is certain from then on, and a certain day to come is put right
      const sure = await r.evaluate(async () => { const see = []; Auth.clockSure = () => true; S.dayH = {}; S.dayT = null; const look = async (pl, pd) => { S.dayPl = pl; S.dayPd = pd; await checkDayPlace(); see.push([S.dayPl, S.dayPd.to]); };
        await look('2027-01-05', { to: '2027-01-03', d: ['2027-01-04'] }); see.push(S.dayPd.d.length); await look('2027-01-31', { to: '2027-01-31', d: [] }); return see; });
      t.eq(sure, [[YESTERDAY, YESTERDAY], 0, [YESTERDAY, YESTERDAY]], 'with the server\'s time');
      const kept = await r.evaluate(now => { const n = { ...S, dayPl: '2027-01-05' }; delete n.dayPd; takePaid(n, { ...S }, { t: now }); return n.dayPd.to; }, at('2027-01-03'));
      t.eq(kept, YESTERDAY, 'an older line of the other phone never sets the certain day back');
      await r.ctx.close();
    },
  },
  {
    name: 'day place: a daily won on a wrong day does not make passing pay again today',
    async run(t, { FakeDB }) {
      const p = await phone(t, FakeDB, { cfam: family({ 'test-lot': card('Lotte', '🐢', 200) }) }, { dayT: { d: DAY, f: 100, k: 0 }, wbDay: DAY });
      const win = (was, now) => p.evaluate(async ([was, now]) => { await fetchCircleRanking(); S.dayT = { d: todayKey(), f: now, k: 0 }; const w = { was, now }; dayPassed(w, todayKey()); return w.pt || 0; }, [was, now]);
      t.eq(await win(0, 100), 10, 'first place taken');
      await p.clock.setFixedTime(Date.parse('2027-02-01T15:00:00')); t.eq(await win(0, 90), 0, 'the clock ahead: nobody to pass');
      await p.clock.setFixedTime(NOW); t.eq(await win(0, 80), 0, 'the clock right again: who counted today does not count again');
      await p.ctx.close();
    },
  },
  {
    name: 'day place: a daily won with the clock weeks off keeps the times of the real days',
    async run(t, { FakeDB, closeModal }) {
      for (const off of ['2027-02-01', '2026-12-01']) {
        const p = await phone(t, FakeDB, { cfam: family({ 'test-lot': card('Lotte', '🐢', 0, '0106:80') }) }, { dayPl: YESTERDAY, wbDay: DAY, dayT: { d: DAY, f: 65.5, k: 0 }, dayH: { [DAY]: 65.5, [YESTERDAY]: 60.5, '2027-01-04': 50.5 }, dayLate: { '2027-01-04': 90.5 }, daily: { [DAY]: 3 } });
        const win = sec => p.evaluate(sec => { closeModal(); __mj.startDaily(todayKey()); __mj.G.elapsed = sec; const w = dayTimeWon(); save(); return [w.was, myDayHist()]; }, sec);
        const real = () => p.evaluate(() => [dayTimeMine('2027-01-06'), dayTimeMine('2027-01-05'), dayTimeMine('2027-01-04'), dayTimeSettled('2027-01-04'), myDayHist()]);
        const right = [65.5, 60.5, 50.5, 90.5, '0106:65.50,0105:60.50,0104:50.50:90.50'];
        await p.clock.setFixedTime(Date.parse(off + 'T15:00:00'));
        t.eq(await win(40.5), [0, off.slice(5).replace('-', '') + ':40.50'], off + ': a time of that day, and only its own two weeks go along');
        await p.clock.setFixedTime(NOW);
        t.eq(await real(), right, off + ': the clock right again: every real day has its time, also today');
        t.eq((await win(99.5))[0], 65.5, off + ': a slower win of today is a replay');
        t.eq(await real(), right, off + ': and changes nothing');
        // the next day the place of the real day still pays
        await p.clock.setFixedTime(Date.parse('2027-01-07T15:00:00')); await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
        t.eq(await p.evaluate(async () => { await checkDayPlace(); while (dayPlaceBusy()) await new Promise(r => setTimeout(r, 20)); return S.wk.pts; }), 60, off + ': the place of that day gives its points');
        // what is kept stays small, and with the server's time only the last two weeks stay
        const many = await p.evaluate(() => { for (let i = 1; i <= 100; i++) S.dayH[StreakCalc.addDays('2026-08-01', i)] = 70; S.dayLate = { ...S.dayH }; __mj.startDaily(todayKey()); __mj.G.elapsed = 80; dayTimeWon();
          const a = [Object.keys(S.dayH).length <= 42, Object.keys(S.dayLate).length <= 42, dayTimeMine('2027-01-06')]; Auth.clockSure = () => true; dayTimeWon(); return [...a, Object.keys(S.dayH).sort()]; });
        t.eq(many, [true, true, 65.5, ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']], off + ': never more than six weeks, two when the time is certain');
        t.eq(await p.evaluate(() => { S.dayH['2026-12-20'] = 70; return dayTimeList('2026-12-20').length; }), 0, off + ': the calendar shows no time of more than two weeks ago, as before');
        await p.ctx.close();
      }
    },
  },
];
