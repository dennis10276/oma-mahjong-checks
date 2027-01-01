/* The daily puzzle without helpers and hearts. The owner, 28 Dec 2026: "On the daily puzzle, we want to remove helpers,
   and we want a link to the puzzle rankings, daily puzzle rankings, instead of those buttons. And we don't want to get
   hearts in the middle of a daily puzzle." */
'use strict';
const TODAY = '2026-10-07', NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
const card = (name, avatar, s, dH) => ({ name, avatar, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...(s ? { daily: TODAY, dT: `${TODAY}:${s}` } : {}), ...(dH ? { dH } : {}) });
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const seed = () => ({
  scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 3, t: NOW - 20 * 864e5, members: { [me]: card('Ik', '😎'), 'test-lot': card('Lotte', '🐢', 59, '1006:64'), 'test-riet': card('Riet', '🎅', 254) } } },
  myCircles: { [me]: { cfam: NOW - 5e8 } },
});
const STATE = { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, coins: 100, peekStock: 2, undoStock: 2, toolsSeen: true };
const buttons = p => p.evaluate(() => [...document.querySelectorAll('.toolbar .tool')].filter(e => e.getBoundingClientRect().width).map(e => e.id));
const daily = async (p, day, sleep) => {
  await p.evaluate(day => { closeModal(); show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(day); }, day);
  await p.waitForFunction(day => G && G.key === 'D' + day && !G.introducing && G.tStart, day, { timeout: 15000 }); await sleep(900);
};

module.exports = [
  {
    name: 'daily puzzle: no helpers, one button to the rankings of that puzzle; a level after it has its helpers again',
    async run(t, { FakeDB, startLevel, sleep }) {
      const p = await t.phone({ db: new FakeDB(seed()), routes, state: STATE, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking());
      await daily(p, TODAY, sleep);
      t.eq(await buttons(p), ['btnDayRank'], 'only the rankings');
      t.eq(await p.evaluate(() => { helperTap('peek'); helperTap('undo'); return [modalFree(), !!G.peekUsed, !!G.undoUsed, S.peekStock, S.undoStock]; }), [true, false, false, 2, 2], 'a helper cannot be used in another way, and none is lost');

      await p.click('#btnDayRank'); await sleep(400);
      const box = () => p.evaluate(() => ({ on: curScreen, sel: selDate, play: document.querySelector('#btnPlayDaily b').textContent, rows: [...document.querySelectorAll('#dayTimeBox .dt-row')].map(r => r.querySelector('.dt-nm').textContent + ' ' + r.querySelector('.dt-t').textContent) }));
      t.eq(await box(), { on: 'daily', sel: TODAY, play: 'Verder spelen', rows: ['Lotte 0:59', 'Riet 4:14'] }, 'the calendar, on the times of today');
      const clock = () => p.evaluate(() => { syncClock(); return G.elapsed; });
      const back = async (how, was) => { await (how === 'phone' ? p.evaluate(() => handleBack()) : p.click(how)); await sleep(1300); t.ok(await p.evaluate(() => modalFree() && curScreen === 'game' && G.mode === 'daily') && await clock() > was, 'back in the same puzzle, and the time runs: ' + how); };
      const a = await clock(); await sleep(1300);
      t.eq(await clock(), a, 'my time stands still while I look');
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(1300);
      t.eq(await clock(), a, 'also after the phone was locked and opened again');
      t.eq(await p.evaluate(() => { deliverHearts([{ from: 'test-riet', name: 'Riet', t: 1 }]); return [!!document.querySelector('#heartPop.on'), S.pendingHearts.map(h => h.name)]; }), [false, ['Riet']], 'a heart waits here too');
      const same = await p.evaluate(() => { window.__g = G; return true; });
      await back('#daily .back', a);
      const c = await clock(); await p.click('#btnDayRank'); await sleep(400); await back('#btnPlayDaily', c);
      const d = await clock(); await p.click('#btnDayRank'); await sleep(400); await back('phone', d);   // (the back button of an Android phone)
      t.ok(same && await p.evaluate(() => G === __g), 'it is the very same game, not dealt again');

      await p.click('#btnRestart'); await sleep(300);
      t.ok(!/Spieken|terugleggen/.test(await p.evaluate(() => document.querySelector('#modalBox').innerText)), 'start again promises no helper');
      await p.evaluate(() => closeModal());

      await daily(p, '2026-10-06', sleep);
      await p.click('#btnDayRank'); await sleep(400);
      t.eq(await box(), { on: 'daily', sel: '2026-10-06', play: 'Verder spelen', rows: ['Lotte 1:04'] }, 'an earlier puzzle: the times of that day');
      await p.click('#daily .back'); await sleep(300);

      // a puzzle of another month: its month stays open on its day, also when the calendar would fold
      await daily(p, '2026-09-10', sleep);
      await p.click('#btnDayRank'); await sleep(3000);
      t.eq(await p.evaluate(() => [selDate, calM, document.querySelector('#btnPlayDaily b').textContent, !!document.querySelector('.cd.sel')?.getBoundingClientRect().width]), ['2026-09-10', 8, 'Verder spelen', true], 'an old puzzle: the calendar stands on its day');
      await p.evaluate(() => { [...document.querySelectorAll('.cd')].find(e => e.textContent === '11' && !e.classList.contains('other')).click(); });
      t.eq(await p.evaluate(() => document.querySelector('#btnPlayDaily b').textContent), 'Speel', 'another day starts its own puzzle');
      await p.evaluate(() => { show('home'); show('daily'); });
      t.eq(await p.evaluate(() => document.querySelector('#btnPlayDaily b').textContent), 'Speel', 'from home the calendar is as it was');
      await p.click('#daily .back'); t.eq(await p.evaluate(() => curScreen), 'home', 'and its arrow goes home');

      await startLevel(p, 40);
      t.eq((await buttons(p)).sort(), ['btnPeek', 'btnUndo'], 'a level keeps both helpers');
    },
  },
  {
    name: 'daily puzzle: with the row under the board (whole screen) the rankings button stands there alone too',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ size: [360, 640], db: new FakeDB(seed()), routes, state: STATE, init: () => { window.__familyLaunch = true; window.__wholeScreen = { on: true }; } });
      await daily(p, TODAY, sleep);
      t.eq(await buttons(p), ['btnDayRank'], 'only the rankings');
      const r = await p.evaluate(() => { const q = document.querySelector('#btnDayRank').getBoundingClientRect(); return { mid: Math.round(q.left + q.width / 2), in: q.bottom <= innerHeight, h: q.height }; });
      t.ok(r.mid === 180 && r.in && r.h >= 44, 'in the middle, whole and big enough', r);
    },
  },
  {
    name: 'daily puzzle: a heart that comes in waits for home; grandma mode gives no helper after five losses',
    async run(t, { FakeDB, sleep, GRANDMA, GRANDMA_CFG }) {
      const p = await t.phone({ db: new FakeDB(seed()), routes, state: { ...STATE, wbDay: '' }, init: () => { window.__familyLaunch = true; } });
      await daily(p, TODAY, sleep);
      t.eq(await p.evaluate(() => { deliverHearts([{ from: 'test-lot', name: 'Lotte', t: 1 }]); return [!!document.querySelector('#heartPop.on'), S.pendingHearts.map(h => h.name)]; }), [false, ['Lotte']], 'not in the puzzle, and kept');
      await p.evaluate(([g, cfg]) => { S.name = g.name; S.pid = g.pid; S.cfg = cfg; }, [GRANDMA, GRANDMA_CFG]);
      t.eq(await p.evaluate(() => { S.fails[G.key] = 5; return [Player.careMode(), CoachAfterLoss.help(), S.lossGift || null, S.undoStock]; }), [true, null, null, 2], 'nothing given or pointed to');
      await p.evaluate(() => { document.querySelector('#btnHome').click(); });
      let seen = false;
      for (let i = 0; i < 24 && !seen; i++) { await sleep(500); seen = await p.evaluate(() => /Lotte/.test(document.querySelector('#modal:not(.hidden) #modalBox')?.innerText || '') || !!document.querySelector('#heartPop.on')); if (!seen) await p.evaluate(() => { if (!modalFree()) dismissModal(); }); }
      t.ok(seen, 'home shows the heart');
    },
  },
  {
    name: 'daily puzzle: the button is the calendar leaf of home: the day of the puzzle, Uitslagen, green once solved, and it fits on every phone',
    async run(t, { FakeDB, sleep }) {
      const leaf = p => p.evaluate(() => {
        const b = document.querySelector('#btnDayRank'), box = b.getBoundingClientRect();
        const parts = ['.dr-month', '.dr-day', 'b'].map(q => { const e = b.querySelector(q), r = document.createRange(); r.selectNodeContents(e); return { r: r.getBoundingClientRect(), e: e.getBoundingClientRect(), txt: e.textContent }; });
        return { txt: parts.map(x => x.txt), done: b.classList.contains('done'),
          wide: parts.every(x => x.r.left >= box.left - .5 && x.r.right <= box.right + .5), stacked: parts[0].e.bottom <= parts[1].e.top + 1 && parts[1].e.bottom <= parts[2].e.top + 1 && parts[2].e.bottom <= box.bottom + 1,
          free: (o => o.width > 0 && (o.right <= box.left || o.bottom <= box.top))(document.querySelector('#btnHome').getBoundingClientRect()),
          // (the picture of the leaf stands 2.9 px out on both sides: what the eye sees keeps 4 px from the tray, unless it has a row of its own)
          tray: (o => o.width > 0 && (o.bottom <= box.top || o.left - (box.right + 2.9) >= 4))(document.querySelector('#tray').getBoundingClientRect()), onScreen: box.left - 2.9 >= 0 };
      });
      const fits = (l, what) => t.ok(l.wide && l.stacked && l.free && l.tray && l.onScreen, 'nothing over each other, and a gap to the tray: ' + what, l);
      for (const [size, whole] of [[[392, 785], false], [[320, 568], false], [[340, 640], false], [[360, 640], false], [[360, 640], true], [[320, 568], true]]) {
        const p = await t.phone({ size, db: new FakeDB(seed()), routes, state: { ...STATE, daily: { '2026-09-30': 1 } }, init: whole ? () => { window.__familyLaunch = true; window.__wholeScreen = { on: true }; } : () => { window.__familyLaunch = true; } });
        const what = size.join('x') + (whole ? ' whole screen' : '');
        await daily(p, TODAY, sleep);
        const a = await leaf(p); fits(a, what);
        t.eq([a.txt.map(x => x.toLowerCase()), a.done], [[whole ? 'oktober' : 'okt', '7', 'uitslagen'], false], 'the day of this puzzle, red: ' + what);
        await daily(p, '2026-09-30', sleep);
        const b = await leaf(p); fits(b, what + ', the longest month');
        t.eq([b.txt.map(x => x.toLowerCase()), b.done], [[whole ? 'september' : 'sep', '30', 'uitslagen'], true], 'a solved one is green: ' + what);
      }
    },
  },
];
