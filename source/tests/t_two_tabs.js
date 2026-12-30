/* The game open in two tabs of one browser (found in the review of 28 Dec 2026): each tab kept the whole save in memory and wrote all of
   it, so an old tab wrote over what the newer one had earned. Now a tab takes over what another tab stored (core/save.js takeNewer) and
   does not lay an old board over a newer one (core/half_board.js saveCur). In the apps there is one window: nothing to take over there. */
'use strict';
const PLACES = ['omamj.cur', 'omamj.cur.L', 'omamj.cur.Z', 'omamj.cur.D'];
const STATE = { name: 'Daan', level: 16, sun: { level: 12 }, coins: 500, econV: 2 };

// a second tab of the same browser: the same save, the same clock
async function secondTab(p) {
  const b = await p.ctx.newPage();
  b.errors = []; b.on('pageerror', e => b.errors.push(e.message));
  await b.clock.setFixedTime(await p.evaluate(() => Date.now()));
  await b.goto(p.url()); await b.waitForFunction(() => window.__mjReady === true);
  b.db = p.db; b.ctx = p.ctx;
  return b;
}
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('omamj.v1')));
const earn = (p, n) => p.evaluate(n => { ShopEconomy.addCoins(S, n, { src: 'test' }); save(); }, n);
// the browser tells the other tab in its own time (on a busy PC half a second): until p knows what `from` stored. The old game never does
const arrive = (p, from) => from.evaluate(() => localStorage.getItem('omamj.v1')).then(text => p.waitForFunction(s => localStorage.getItem('omamj.v1') === s && JSON.stringify(S.coins) === JSON.stringify(JSON.parse(s).coins), text, { timeout: 15000, polling: 50 })).catch(() => { });
const setting = (p, on) => p.evaluate(on => { S.vibrate = on; save(); }, on);
// (the board in CUR counts before an older one of that level in the place of its route, as in savedBoard)
const kept = p => p.evaluate(ps => Object.fromEntries(ps.map(k => JSON.parse(localStorage.getItem(k) || 'null')).filter(Boolean).map(c => [c.key, c.mv])), [...PLACES].reverse());
// the boards that lie in the browser, as every tab sees them
async function keeps(t, p, want, say) {
  const sorted = o => JSON.stringify(Object.entries(o).sort());
  let got; for (let i = 0; i < 150; i++) { got = await kept(p); if (sorted(got) === sorted(want)) break; await new Promise(r => setTimeout(r, 100)); }
  t.eq(Object.entries(got).sort(), Object.entries(want).sort(), say);
}
async function open(p, key, { sleep, closeModal }) {
  await p.bringToFront();
  await p.evaluate(k => { if (curScreen !== 'home') show('home'); if (k[0] === 'Z') __mj.startSun(+k.slice(1)); else __mj.startLevel(+k.slice(1)); }, key);
  await p.waitForFunction(k => !document.querySelector('#buildMsg') && G && G.key === k, key, { timeout: 30000 });
  await sleep(700); await closeModal(p);
}
async function take(p, n) {
  await p.bringToFront();   // (she plays in the tab she sees; the one behind is hardly drawn)
  for (let k = 0; k < n; k++) {
    await p.evaluate(() => {
      const free = G.tiles.map((_, i) => i).filter(i => G.alive[i] && !G.down[i] && canTake(i));
      // (pairs, so the tray does not fill up: that would end the level)
      __mj.onTap(free.find(i => trayHas(faceOf(i))) ?? free.find(i => free.some(j => j !== i && faceOf(j) === faceOf(i))) ?? free[0]);
    });
    await p.waitForFunction(() => G.flights === 0, null, { timeout: 20000, polling: 50 });
  }
}
// solved, and the win is in the save (it is written after the last tiles have flown)
const win = async (p, lib) => (await p.bringToFront(), await lib.solve(p)) && p.waitForFunction(() => G.done && G.logged, null, { timeout: 60000, polling: 50 }).then(() => true, () => false);
const board = p => p.evaluate(() => ({ key: G.key, alive: [...G.alive], faces: G.tiles.map(t => t.face), tray: [...G.tray], mv: G.mv }));

module.exports = [
  {
    name: 'two tabs: coins earned in one stay when the other changes a setting, and the setting stays too',
    async run(t, { sleep }) {
      const a = await t.phone({ state: { ...STATE, pid: 'test-tabs-1', vibrate: false } }), b = await secondTab(a), had = (await stored(b)).coins;
      await earn(b, 40); await arrive(a, b);
      await setting(a, true);
      t.eq([(await stored(a)).coins, (await stored(a)).vibrate], [had + 40, true], 'coins and setting are stored');
      t.eq(await a.evaluate(() => document.querySelector('#homeCoins').textContent), '🪙 ' + (had + 40), 'the old tab shows the coins');
      await arrive(b, a); await earn(a, 5); await arrive(b, a); await earn(b, 7); await arrive(a, b);
      t.eq([await a.evaluate(() => S.coins), await b.evaluate(() => S.coins), (await stored(a)).coins], [had + 52, had + 52, had + 52], 'earned by turns: each once, the same in both');
      t.eq([a.errors, b.errors], [[], []], 'no page errors');
    },
  },
  {
    name: 'two tabs: what one buys is paid once and stays bought',
    async run(t, { sleep }) {
      const a = await t.phone({ state: { ...STATE, pid: 'test-tabs-2' } }), b = await secondTab(a), had = (await stored(b)).coins;
      const it = await b.evaluate(() => { const [cat, x] = ['tiles', 'bg', 'finish', 'tray'].flatMap(c => (SHOP_CATALOG[c] || []).map(x => [c, x])).find(([c, x]) => x.price > 0 && x.price <= 400 && !x.earnOnly && !x.pass && !x.gone && !ShopEconomy.ownsItem(S, c, x.id)); return { cat, id: x.id, price: x.price, ok: ShopEconomy.buyItem(S, cat, x.id, { save }).ok }; });
      t.ok(it.ok, 'bought', it); await arrive(a, b);
      await setting(a, true);
      const s = await stored(a);
      t.eq([s.coins, s.owned[it.cat].includes(it.id)], [had - it.price, true], 'paid, and owned');
      t.ok(!(await a.evaluate(([c, i]) => ShopEconomy.buyItem(S, c, i, { save }).ok, [it.cat, it.id])), 'the other tab cannot buy it again');
      t.eq((await stored(a)).coins, had - it.price, 'paid once');
    },
  },
  {
    name: 'two tabs: a tab that slept through it (no message came) takes the newer save when it comes back',
    async run(t, { sleep }) {
      const deaf = () => addEventListener('storage', e => { if (window.__deaf) e.stopImmediatePropagation(); }, true);
      const a = await t.phone({ state: { ...STATE, pid: 'test-tabs-3' }, init: deaf }), b = await secondTab(a), had = (await stored(b)).coins;
      for (const p of [a, b]) await p.waitForFunction(() => S.catchT > 0, null, { timeout: 30000, polling: 50 });   // (what the start itself stores is done)
      for (const [type, on] of [['visibilitychange', 'document'], ['pageshow', 'window'], ['focus', 'window'], ['resume', 'document'], ['click', 'body'], ['answer', '']]) {
        await a.evaluate(() => { window.__deaf = true; });
        const was = (await stored(b)).coins;
        await earn(b, 10); await a.waitForFunction(c => JSON.parse(localStorage.getItem('omamj.v1')).coins === c, was + 10, { timeout: 20000, polling: 50 }); await sleep(100);
        await a.evaluate(async ([type, on]) => { if (on) (document[on] || window[on]).dispatchEvent(new Event(type)); else await dbGet('saving'); S.vibrate = !S.vibrate; save(); }, [type, on]); await arrive(b, a);
        await a.evaluate(() => { window.__deaf = false; });
        t.eq([await a.evaluate(() => S.coins), (await stored(a)).coins], [was + 10, was + 10], type);
      }
      t.eq((await stored(b)).coins, had + 60, 'six times, nothing lost');
    },
  },
  {
    name: 'two tabs: a level won in one stays won and is not paid again in the other, which was halfway that level',
    async run(t, lib) {
      const a = await t.phone({ state: { ...STATE, pid: 'test-tabs-4' } });
      await open(a, 'L16', lib); await take(a, 3); const half = await board(a);
      const b = await secondTab(a);
      await open(b, 'L16', lib); t.eq(await board(b), half, 'the other tab goes on with the same board');
      t.ok(await win(b, lib), 'won there');
      const won = await stored(b); await arrive(a, b);
      t.ok(won.level === 17 && won.stars[16] > 0, 'stored', [won.level, won.stars[16]]);
      t.eq(await board(a), half, 'the board on screen in the first tab is untouched');
      await open(b, 'L17', lib); await take(b, 3); const next = (await board(b)).mv; await arrive(a, b);
      await setting(a, true);
      t.eq([(await stored(a)).level, (await stored(a)).coins, (await stored(a)).stars[16]], [17, won.coins, won.stars[16]], 'level, coins and stars stay');
      t.ok(await win(a, lib), 'the same level won in the first tab as well');
      const again = await stored(a), up = again.stars[16] > won.stars[16] && again.stars[16] === 3;
      t.eq([again.level, again.stats.wins], [17, won.stats.wins + 1], 'no level further');
      const task = await a.evaluate(() => SHOP_RULES.coins.task) * ((again.stats.tasks || 0) - (won.stats.tasks || 0));   // (a daily task of two wins pays its own coins)
      t.ok(again.coins - won.coins - task <= (up ? await a.evaluate(() => SHOP_RULES.coins.upgrade3Star) : 0), 'not paid twice', [won.coins, again.coins]);
      await b.evaluate(() => dispatchEvent(new Event('pagehide')));
      await keeps(t, a, { L17: next }, 'the next level, halfway in the other tab, is kept');
      t.eq([a.errors, b.errors], [[], []], 'no page errors');
    },
  },
  {
    name: 'two tabs: a board halfway in each is kept, also when the old tab closes last',
    async run(t, lib) {
      const a = await t.phone({ state: { ...STATE, pid: 'test-tabs-5' } });
      await open(a, 'L16', lib); await take(a, 3);
      t.eq(await a.evaluate(() => JSON.stringify(S)), await a.evaluate(() => localStorage.getItem('omamj.v1')), 'halfway a board everything is stored: the newer save can be taken whole');
      const b = await secondTab(a);
      await open(b, 'Z12', lib); await take(b, 5); await earn(b, 5); await arrive(a, b); await keeps(t, a, { L16: 3, Z12: 5 }, 'each its own place');
      await a.evaluate(() => dispatchEvent(new Event('pagehide')));
      await keeps(t, b, { L16: 3, Z12: 5 }, 'the old tab closes: both boards are there');
      await take(a, 1); await keeps(t, b, { L16: 4, Z12: 5 }, 'the old tab plays on: both are there');
      await take(b, 1); await keeps(t, b, { L16: 4, Z12: 6 }, 'and the other way round');
      // the same level further in the new tab: closing the old one does not bring the older board back
      await open(b, 'L16', lib); await take(b, 3); await b.waitForFunction(() => G.flights === 0 && !G.busy, null, { timeout: 20000 }); const far = await board(b);
      await a.waitForFunction(mv => JSON.parse(localStorage.getItem('omamj.cur')).mv === mv, far.mv, { timeout: 15000, polling: 50 }).catch(() => { });
      await a.evaluate(() => dispatchEvent(new Event('pagehide')));
      t.eq((await kept(b)).L16, far.mv, 'the board that is further stays');
      const c = await secondTab(b); await open(c, 'L16', lib); t.eq(await board(c), far, 'and opens as it was left');
      t.eq((await stored(c)).coins >= STATE.coins + 5, true, 'the coins stay');
      t.eq([a.errors, b.errors, c.errors], [[], [], []], 'no page errors');
    },
  },
  {
    name: 'two tabs: a new game in one is not undone by the other',
    async run(t, lib) {
      const a = await t.phone({ state: { ...STATE, pid: 'test-tabs-6' } });
      await open(a, 'L16', lib); await take(a, 3);
      const b = await secondTab(a);
      await b.evaluate(() => emptySave({ lang: 'nl', seenIntro: true })); await a.waitForFunction(() => !G, null, { timeout: 15000, polling: 50 }).catch(() => { });
      t.eq(await a.evaluate(() => [G, curScreen]), [null, 'home'], 'the old board is gone from the screen');
      await setting(a, true); await a.evaluate(() => dispatchEvent(new Event('pagehide')));
      const s = await stored(a);
      t.eq([s.pid || '', Object.keys(s.stars || {}).length, await kept(a)], ['', 0, {}], 'what was deleted stays deleted');
      t.eq(a.errors, [], 'no page errors');
    },
  },
  {
    name: 'two tabs: a gift on its way in one and settled in the other is paid once, also without internet halfway',
    async run(t, { sleep }) {
      const a = await t.phone({ state: { ...STATE, pid: 'test-tabs-7' } }), b = await secondTab(a), had = (await stored(b)).coins;
      const price = await a.evaluate(() => {
        const x = SHOP_CATALOG.tiles.find(x => x.price > 0 && x.price <= 400 && !x.earnOnly && !x.pass && !x.gone);
        window.__box = {}; const send = (path, body) => { window.__box.rec = body; return new Promise(ok => { window.__answer = () => ok({ ok: true }); }); };
        window.__sent = ShopEconomy.sendShopGift(S, 'tiles', x.id, 'test-other', { save, send, from: S.pid, name: S.name });
        return x.price;
      });
      await arrive(b, a); await b.waitForFunction(() => S.pendingGiftOut, null, { timeout: 4000, polling: 50 }).catch(() => { });
      const rec = await a.evaluate(() => window.__box.rec);
      t.ok(rec && (await stored(b)).pendingGiftOut, 'on its way', rec);
      const r = await b.evaluate(rec => ShopEconomy.resumePendingGift(S, { save, send: async () => ({ ok: true }), read: async () => rec }), rec);
      await arrive(a, b);
      await a.evaluate(() => { window.__answer(); return window.__sent; }); await sleep(200);
      t.eq([(await stored(a)).coins, (await stored(a)).pendingGiftOut || null], [had - price, null], 'paid once ' + JSON.stringify(r));
    },
  },
];
