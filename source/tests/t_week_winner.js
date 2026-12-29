/* A won week always counts (28 Dec 2026): last week judged while the family could not be read is asked again later. */
'use strict';
const OLD = '2026-09-28', DOWN = { status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' };
const ME = { pid: 'pWinner', name: 'Sanne', level: 24, wk: { id: OLD, v: 2, pts: 350 } };
const FAM = {
  pRiet: { name: 'Oma Riet', points: 200, level: 25, prevWk: OLD, prevWkPts: 290 },
  pEls: { name: 'Tante Els', points: 100, level: 22, wk: OLD, wkV: 2, wkPts: 245 },
};
const saved = p => p.evaluate(() => [S.weekWins, S.stats.weeks]);
const popup = p => p.evaluate(() => { const b = document.querySelector('#modal:not(.hidden) #modalBox'); return !b ? '' : b.querySelector('.week-podium.won') ? 'winner' : b.querySelector('.week-podium') ? 'podium' : b.querySelector('#lwOk') ? 'summary' : 'other'; });
const ok = p => p.evaluate(() => document.querySelector('#lwOk').click());

// a phone whose first read of the scores fails; net.down = false: the internet is back
async function offlineMonday(t, FakeDB, { scores = FAM, state = {}, day } = {}) {
  const net = { down: true }, db = new FakeDB({ scores });
  const p = await t.phone({ db, day, state: { ...ME, ...state }, routes: [['**/scores.json', r => net.down ? r.fulfill(DOWN) : r.fallback()]] });
  await p.waitForSelector('#lwOk');
  t.eq(await popup(p), 'summary', 'without internet: the summary, as before');
  t.eq(await saved(p), [0, 1], 'no win yet, the week counted');
  return { p, net, db };
}
// real families: cfam on screen, cother beside it. net.no = the address the server gives no answer for
const RULES_ON = [/\/js\/rules\.js/, async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }];
const LAST = { id: OLD, v: 2, pts: 350, base: 0 };
async function families(t, FakeDB, { riet, state = {} }) {
  const net = { no: null }, T = Date.parse('2026-10-07T15:00:00'), line = (name, pts) => ({ name, avatar: '🌷', points: 900, level: 24, j: 3, t: T - 5e8, wk: '2026-10-05', wkV: 2, wkPts: 0, prevWk: OLD, prevWkPts: pts });
  const fam = (name, others) => ({ name, owner: ME.pid, kind: 'founder', cap: 8, n: 2, t: T - 20 * 864e5, members: { [ME.pid]: line('Sanne', 350), ...others } });
  const db = new FakeDB({ scores: { [ME.pid]: line('Sanne', 350) }, circles: { cfam: fam('Thuis', { pRiet: line('Oma Riet', riet) }), cother: fam('Club', { pTom: line('Tom', 100) }) }, myCircles: { [ME.pid]: { cfam: 1, cother: 2 } } });
  const p = await t.phone({ db, init: () => { window.__familyLaunch = true; }, routes: [RULES_ON, [/firebasedatabase\.app/, r => net.no && net.no.test(r.request().url()) ? r.fulfill(DOWN) : r.fallback()]],
    state: { ...ME, wk: { id: '2026-10-05', v: 2, pts: 0 }, prevWk: { id: OLD, v: 2, pts: 350 }, circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, riserPaid: OLD, stats: {}, ...state } });
  await p.waitForFunction(() => window.__mjReady); await p.waitForFunction(() => myCircleIds().length === 2, null, { timeout: 8000 });
  // Monday: the week has just ended and was not judged yet
  const monday = async (forget = false) => {
    await p.evaluate(([last, forget]) => { S.lastWeek = last; save(); if (forget) forgetFamilies(); }, [LAST, forget]);
    await p.reload(); await p.waitForFunction(() => window.__mjReady);
    await p.waitForSelector('#lwOk', { timeout: 10000 });
  };
  return { p, net, monday };
}
const again = async (p, sleep) => { await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(1500); };

module.exports = [
  {
    name: 'week winner: the first read fails, a reload with internet still counts the win, once, with one winner pop-up',
    async run(t, { FakeDB, sleep }) {
      const { p, net } = await offlineMonday(t, FakeDB);
      await again(p, sleep);
      t.eq([await saved(p), await popup(p)], [[0, 1], ''], 'still no internet: nothing new to see, nothing lost');
      net.down = false;
      await p.reload(); await p.waitForFunction(() => window.__mjReady);
      await p.waitForFunction(() => S.weekWins > 0, null, { timeout: 8000 }).catch(() => { });
      t.eq([await saved(p), await popup(p)], [[1, 1], 'winner'], 'the win counts, the week stays counted once');
      await ok(p); await sleep(1000);
      t.eq(await popup(p), 'other', 'after it the crown just won, as with any won week');
      await again(p, sleep);
      t.eq([await saved(p), await popup(p)], [[1, 1], ''], 'a next start gives nothing twice');
    },
  },
  {
    name: 'week winner: the app stays open and the internet comes back; a reload before the pop-up closes gives nothing twice',
    async run(t, { FakeDB, sleep }) {
      const { p, net } = await offlineMonday(t, FakeDB);
      await ok(p);
      net.down = false;
      await p.evaluate(() => window.dispatchEvent(new Event('online')));
      await p.waitForFunction(() => S.weekWins > 0, null, { timeout: 8000 }).catch(() => { });
      t.eq([await saved(p), await popup(p)], [[1, 1], 'winner'], 'the win counts without a new start');
      await again(p, sleep);   // (the pop-up was still open)
      t.eq([await saved(p), await popup(p)], [[1, 1], ''], 'reload halfway: counted once');
    },
  },
  {
    name: 'week winner: not first, or nobody else in the family: nothing is given and no second pop-up comes',
    async run(t, { FakeDB, sleep }) {
      await Promise.all([[{ ...FAM, pRiet: { ...FAM.pRiet, prevWkPts: 900 } }, 'second'], [{}, 'alone']].map(async ([scores, what]) => {
        const { p, net } = await offlineMonday(t, FakeDB, { scores, state: { riserPaid: OLD } });
        net.down = false; await again(p, sleep);
        t.eq([await saved(p), await popup(p), await p.evaluate(() => (S.weekAsk || []).length)], [[0, 1], '', 0], what);
      }));
    },
  },
  {
    name: 'week winner: last week\'s Stijger prize also comes after a failed first read, once',
    async run(t, { FakeDB, sleep }) {
      const { p, net } = await offlineMonday(t, FakeDB, { scores: { ...FAM, pRiet: { ...FAM.pRiet, prevWkPts: 900 } }, state: { prevWk: { id: '2026-09-21', pts: 60, v: 2 }, rkHist: { pRiet: { '2026-09-21': 890 }, pEls: { '2026-09-21': 240 } } } });
      const before = await p.evaluate(() => S.coins);
      net.down = false; await again(p, sleep);
      const prize = await p.evaluate(() => RACE_RULES.riserCoins);
      t.eq([await p.evaluate(() => S.coins) - before, await p.evaluate(() => S.riserPaid)], [prize, OLD], 'the coins are paid');
      await again(p, sleep);
      t.eq(await p.evaluate(() => S.coins) - before, prize, 'and not twice');
    },
  },
  {
    name: 'week winner: a week or longer without internet: the last finished week still counts, the one before cannot be read any more',
    async run(t, { FakeDB, sleep }) {
      const W2 = '2026-10-05', fam = { pRiet: { ...FAM.pRiet, wk: W2, wkV: 2, wkPts: 40 } };
      const { p, net, db } = await offlineMonday(t, FakeDB, { scores: fam });
      await p.evaluate(() => { S.wk.pts = 120; save(); });
      await p.clock.setFixedTime(new Date('2026-10-13T15:00:00'));
      await again(p, sleep);
      t.eq(await p.evaluate(() => [S.weekWins, S.stats.weeks, S.weekAsk.map(w => w.id)]), [0, 2, [OLD, W2]], 'the second week ended without internet too');
      // Riet played on, so her line only knows the last two weeks
      db.set('scores/pRiet', { ...FAM.pRiet, wk: '2026-10-12', wkV: 2, wkPts: 5, prevWk: W2, prevWkPts: 40 });
      net.down = false; await again(p, sleep);
      t.eq([await saved(p), await p.evaluate(() => S.lastWeekAwarded)], [[1, 2], W2], 'one win, for the week that can be judged');
      await again(p, sleep);
      t.eq(await saved(p), [1, 2], 'and it stays one');
    },
  },
  {
    name: 'week winner: a new phone that knows no families yet and cannot read which ones: the week waits, the win comes later',
    async run(t, { FakeDB, sleep }) {
      const { p, net, monday } = await families(t, FakeDB, { riet: 290 });
      net.no = /myCircles\/pWinner\.json/;
      await monday(true);
      t.eq([await popup(p), await saved(p), await p.evaluate(() => S.weekAsk?.map(w => w.id))], ['summary', [0, 1], [OLD]], 'no list of families is no answer: the week waits');
      net.no = null; await again(p, sleep);
      t.eq([await popup(p), await saved(p)], ['winner', [1, 1]], 'the win counts, once');
    },
  },
  {
    name: 'week winner: online, but one family gives no answer: the podium stays as it was, and only a whole read gives a win',
    async run(t, { FakeDB, sleep }) {
      await Promise.all([[900, 'second'], [290, 'first']].map(async ([riet, what]) => {
        const { p, net, monday } = await families(t, FakeDB, { riet });
        net.no = /circles\/cother\.json/;
        await monday();
        const names = await p.evaluate(() => [...document.querySelectorAll('#modalBox .fp b')].map(b => b.textContent));
        t.eq([await popup(p), names.includes('Oma Riet'), await saved(p)], ['podium', true, [0, 1]], what + ': the podium from the families this phone knows, nothing given yet');
        net.no = null; await again(p, sleep);
        t.eq([await popup(p), await saved(p), await p.evaluate(() => S.weekAsk?.length)], what === 'first' ? ['winner', [1, 1], 0] : ['', [0, 1], 0], what + ': judged on the whole read');
        await again(p, sleep);
        t.eq([await popup(p), await saved(p)], ['', what === 'first' ? [1, 1] : [0, 1]], what + ': nothing twice');
      }));
    },
  },
  {
    name: 'week winner: an online copy from before the win does not count the same week again',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: FAM }), state: { ...ME, wk: { id: '2026-10-05', v: 2, pts: 0 } } });
      await sleep(500);
      const got = await p.evaluate(([OLD, FAM]) => {
        S.weekWins = 1; S.lastWeekAwarded = OLD;
        const now = nowMs(), log = [{ k: 'open', t: now - 1000, v: '1.0.30', lv: 24, ...JSON.parse(JSON.stringify(keepInfo())) }];
        const built = buildRestoredSave(S.pid, { name: 'Sanne', level: 24, t: now }, log);
        const rows = Object.entries(FAM).map(([id, v]) => ({ id, ...v })), week = { id: OLD, v: 2, pts: 350 }, out = [];
        for (const wait of [{ weekAsk: [week] }, { lastWeek: week }]) {
          const next = { ...S, weekWins: 0, lastWeekAwarded: '', weekAsk: [], lastWeek: null, stats: {}, ...JSON.parse(JSON.stringify(wait)) };
          takePaid(next, built, { t: now });
          next.lastWeek = next.lastWeek || next.weekAsk[0];
          WeekEconomy.evaluateLastWeekPodium(next, rows);
          out.push(next.weekWins);
        }
        return out;
      }, [OLD, FAM]);
      t.eq(got, [1, 1], 'one win');
    },
  },
  {
    name: 'week winner: the Stijger coins that were paid after the online copy went out are not paid again on the next phone',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: FAM }), state: { ...ME, wk: { id: '2026-10-05', v: 2, pts: 0 } } });
      await sleep(500);
      const got = await p.evaluate(OLD => {
        // the old phone: the week waited, was judged after all and paid the prize
        const rows = [{ id: 'pRiet', name: 'Oma Riet', prevWk: OLD, prevWkPts: 200 }], week = { id: OLD, v: 2, pts: 350, base: 100 }, log = [];
        const real = logEvt; logEvt = (k, v) => log.push({ k, t: nowMs(), ...v });
        S.riserPaid = ''; raceLastRiser(week, rows); logEvt = real;
        const built = buildRestoredSave(S.pid, { name: 'Sanne', level: 24, t: nowMs() }, log), paid = log.filter(e => e.k === 'riser').length;
        // the new phone: the copy from before that, with the log on top
        S.riserPaid = ''; S.weekAsk = [week]; takePaid(S, built, { t: nowMs() });
        const before = S.coins; raceLastRiser(week, rows);
        return [paid, S.coins - before];
      }, OLD);
      t.eq(got, [1, 0], 'paid once on the old phone, not again on the new one');
    },
  },
  {
    name: 'week winner: flying west over Monday and back keeps Monday\'s points, judges the old week once and loses no late Sunday points',
    async run(t) {
      const p = await t.phone({ state: ME });
      const got = await p.evaluate(OLD => {
        const at = d => new Date(d), out = {}, rows = [{ id: 'pRiet', name: 'Oma Riet', prevWk: OLD, prevWkPts: 290 }];
        const s = { pid: 'pTrip', name: 'S', stats: {}, weekWins: 0, bestWeekPts: 0, wk: { id: OLD, v: 2, pts: 350, set: 350 } };
        const see = () => [s.wk.id, s.wk.pts, s.prevWk && s.prevWk.pts, !!s.lastWeek, s.weekWins, s.stats.weeks];
        WeekEconomy.ensureWeek(s, at('2026-10-05T01:00:00'), true);
        WeekEconomy.evaluateLastWeekPodium(s, rows);
        s.wk.pts = 40; WeekEconomy.ensureWeek(s, at('2026-10-05T02:00:00'), true); out.monday = see();
        WeekEconomy.ensureWeek(s, at('2026-10-04T20:00:00'), true); out.sunday = see();
        s.wk.pts += 25; WeekEconomy.ensureWeek(s, at('2026-10-04T21:00:00'), true);
        WeekEconomy.ensureWeek(s, at('2026-10-05T00:30:00'), true); out.again = see(); out.best = s.bestWeekPts;
        // the clock really was wrong (a week ahead, never confirmed by the server): that week still goes
        const w = { pid: 'pClock', stats: {}, wk: { id: OLD, v: 2, pts: 60 } };
        WeekEconomy.ensureWeek(w, at('2026-10-12T10:00:00'), false); WeekEconomy.ensureWeek(w, at('2026-10-02T10:00:00'), true);
        out.wrong = [w.wk.id, w.wk.pts, w.wkKept.length];
        return out;
      }, OLD);
      t.eq(got.monday, ['2026-10-05', 40, 350, false, 1, 1], 'Monday: the week judged, new points');
      t.eq(got.sunday.slice(0, 2), [OLD, 350], 'west: Sunday again, the old week as it was');
      t.eq(got.again, ['2026-10-05', 40, 375, false, 1, 1], 'Monday again: its points are back, no second podium, the late Sunday points count for the old week');
      t.eq(got.best, 375, 'also in the best week');
      t.eq(got.wrong, [OLD, 60, 0], 'a wrong clock works as before');
    },
  },
];
