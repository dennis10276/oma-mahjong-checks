/* A new version that waits while somebody plays opens when they leave the win screen (features/win/onward.js), the same way as on
   the home screen (core/update.js openNewVersion). On the web that is the address with ?v=<new>: without it the page keeper
   (www/sw.js) answers with the kept page and the old version starts again.
   Fails before 28 Dec 2026: the win screen used a plain reload (found in the review of the whole code, job 8). */
'use strict';
const path = require('path');
const json = body => r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });

// a phone that writes down every address the game page was opened at
async function phone(t, opts) {
  const opened = [];
  const p = await t.phone({ ...opts, onRequest: r => { if (r.isNavigationRequest() && !/__blank__/.test(r.url())) opened.push(r.url().replace(/^https?:\/\/[^/]+/, '')); } });
  opened.length = 0;
  return { p, opened };
}
const waiting = p => p.evaluate(() => { window.__old = true; webTarget = '99.1'; updateReady = true; });
const switched = p => p.waitForFunction(() => !window.__old && window.__mjReady === true && typeof S !== 'undefined' && !S.afterUpdate, null, { timeout: 15000 });
// what the win still owes (new helpers, prizes) comes first: close those until the page goes
async function through(p, sleep, opened) {
  for (let i = 0; i < 16 && !opened.length; i++) {
    await p.evaluate(() => { const b = document.querySelector('#modalBox #tlOk, #modalBox #trOk, #modalBox .big-btn'); if (b && !document.querySelector('#modal').classList.contains('hidden') && !document.querySelector('#wNext')) b.click(); }).catch(() => { });
    await sleep(300);
  }
}

module.exports = [
  {
    name: 'update after a win: the web game opens the address of the new version and goes on with the next level, coins kept',
    async run(t, { startLevel, solve, sleep }) {
      const { p, opened } = await phone(t, { state: { level: 4, coins: 100 } });
      await startLevel(p, 4); await solve(p); await p.waitForSelector('#wNext', { timeout: 12000 });
      const purse = () => p.evaluate(() => [S.coins, S.level, S.points, S.stars && S.stars[4]]);
      const before = await purse();
      await waiting(p);
      await p.evaluate(() => document.querySelector('#wNext').click());
      await through(p, sleep, opened);
      await switched(p);
      t.eq(opened.map(u => u.replace(/^.*\?/, '?')), ['?v=99.1'], 'opened once, at the address of the new version');
      await p.waitForFunction(() => __mj.G && __mj.G.level === 5, null, { timeout: 15000 });
      t.eq(await purse(), before, 'coins, level, points and stars are what the win made them');
      t.eq(await p.evaluate(() => location.search), '', 'the address is plain again');
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true);
      t.eq(await purse(), before, 'one more reload pays nothing twice');
      await p.ctx.close();
    },
  },
  {
    name: 'update after a win: every way out of the win screen comes back where it was going, and nothing else in the address does',
    async run(t, { sleep }) {
      const { p, opened } = await phone(t, { state: { level: 40, seen: { all: 1 } } });
      const pend = { lv: 39, z: 0, b: 0, s: 60 };
      for (const [where, won, want] of [
        ['next', { next: { level: 40 } }, { screen: 'game', level: 40, sun: false }],
        ['next', { next: { level: 3, sun: true } }, { screen: 'game', level: 3, sun: true }],
        ['back', { backLv: 12 }, { screen: 'game', level: 12, sun: false }],
        ['again', { againDay: '2026-10-05' }, { screen: 'game', day: '2026-10-05' }],
        ['calendar', {}, { screen: 'daily' }], ['ranking', {}, { screen: 'ranking' }], ['menu', {}, { screen: 'home' }],
        ['chal', {}, { chal: pend }],
      ]) {
        opened.length = 0;
        await p.evaluate(pend => { localStorage.removeItem('omamj.cur'); closeModal(); S.chalPend = pend; save(); history.replaceState(null, '', location.pathname + '?kring=ABCD2345&u=1#x'); }, where === 'chal' ? pend : null);
        await waiting(p);
        await p.evaluate(([won, where]) => WinOnward.go({ first: [], next: null, ...won }, where), [won, where]);
        await switched(p); await sleep(900);
        t.eq(opened.map(u => u.replace(/^.*\?/, '?')), ['?v=99.1'], `${where}: only the new version in the address`);
        const got = await p.evaluate(() => ({ screen: curScreen, level: __mj.G && __mj.G.level, sun: !!(__mj.G && __mj.G.sun), day: __mj.G && __mj.G.date, chal: S.chalPend || null }));
        t.eq(Object.fromEntries(Object.keys(want).map(k => [k, got[k]])), want, `${where}: there`, got);
      }
      await p.ctx.close();
    },
  },
  {
    name: 'update after a win: the name question and an ad come first, then the switch',
    async run(t, { startLevel, sleep }) {
      const { p, opened } = await phone(t, { state: { level: 1, name: '' } });
      await startLevel(p, 1);
      await p.evaluate(() => { S.level = 2; save(); });   // (level 1 is won)
      await waiting(p);
      await p.evaluate(() => {
        window.adBeforeNext = (where, then) => { window.__ad = true; window.__adDone = then; };
        WinOnward.go({ first: [], next: { level: 2 } }, 'next');
      });
      await p.waitForSelector('#nmIn'); await sleep(1200);
      t.eq(opened, [], 'nothing opens under the name question');
      await p.evaluate(() => { document.querySelector('#nmIn').value = 'Truus'; document.querySelector('#nmOk').click(); });
      await p.waitForFunction(() => window.__ad === true); await sleep(1200);
      t.eq(opened, [], 'nor under the ad');
      await p.evaluate(() => window.__adDone());
      await switched(p);
      await p.waitForFunction(() => __mj.G && __mj.G.level === 2, null, { timeout: 15000 });
      t.eq([opened.map(u => u.replace(/^.*\?/, '?')), await p.evaluate(() => S.name)], [['?v=99.1'], 'Truus'], 'then the new version, with the name');
      await p.ctx.close();
    },
  },
  {
    name: 'update after a win: the Android app starts the game files it fetched, at the next level',
    async run(t, { WWW, buildBundle, startLevel, solve, sleep }) {
      const nb = buildBundle('99.1');
      let site = '0.1';
      const { p, opened } = await phone(t, { url: 'file://' + path.join(WWW, 'index.html'), state: { level: 4 }, routes: [['**/version.json*', r => json({ v: site })(r)], ['**/bundle.json*', json(nb)]] });
      await startLevel(p, 4); site = '99.1';
      await p.evaluate(() => { lastUpdateCheck = 0; return checkUpdate(); });
      t.eq([opened.length, await p.evaluate(() => updateReady)], [0, true], 'fetched during the level, nothing opens');
      await solve(p); await p.waitForSelector('#wNext', { timeout: 12000 });
      await p.evaluate(() => document.querySelector('#wNext').click());
      await through(p, sleep, opened);
      await p.waitForFunction(() => window.__mjCode === '99.1' && window.__mjReady && __mj.G && __mj.G.level === 5, null, { timeout: 15000 });
      t.eq(opened.map(u => u.replace(/^.*\/index\.html/, '')), [''], 'one plain reload');
      await p.ctx.close();
    },
  },
  {
    name: 'update: a site that still gives the old version is not opened again and again',
    async run(t, { startLevel, sleep }) {
      const { p, opened } = await phone(t, { state: { level: 40, seen: { all: 1 } }, routes: [['**/version.json*', json({ v: '99.1' })]] });
      // the check that runs by itself on https, 2.5 s after every start (main.js); the test's site has no https
      const check = async () => { await p.waitForFunction(() => window.__mjReady === true); await p.evaluate(() => { closeModal(); show('home'); closeModal(); return checkWebUpdate(); }).catch(() => { }); await sleep(2500); };
      for (let i = 0; i < 4; i++) await check();
      t.eq(opened.map(u => u.replace(/^.*\?/, '?')), ['?v=99.1'], 'home: tried once');
      opened.length = 0;
      await startLevel(p, 40);
      await p.evaluate(() => { window.__old = true; WinOnward.go({ first: [], next: null }, 'menu'); });
      await switched(p);
      for (let i = 0; i < 3; i++) await check();
      t.eq(opened.map(u => u.replace(/^.*\?/, '?')), ['?v=99.1'], 'leaving a win screen tries once more, and home after it does not');
      await p.ctx.close();
    },
  },
];
