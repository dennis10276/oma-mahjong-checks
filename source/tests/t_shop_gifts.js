/* A shop gift from a family member arrives (found 22 Dec 2026: it was paid for, but no phone ever took it in): once, however late
   the receiver opens the game and on however many phones, and it is unwrapped on the home screen (shop/screen.js checkGifts). */
'use strict';
const { TODAY } = require('./lib');
const NOW = new Date(TODAY + 'T15:00:00').getTime();
const ME = 'pels1', BOX = 'plays/gift-pels1', PRICE = 120;
const gift = (gid, x = {}) => ({ k: 'shop_gift', t: NOW - 40 * 864e5, gid, from: 'pdaan1', name: 'Daan', cat: 'tiles', item: 'tiles_dutch', ...x });
const els = (x = {}) => ({ name: 'Els', pid: ME, level: 12, sunSeen: true, econV: 2, coins: 50, ...x });
// the database takes a mark (got-...) once, as its rules do (lock_rules_emulator.js); gate can change what happens to it
const once = (db, gate = () => '') => [['**/' + BOX + '/got-*', async r => {
  const req = r.request(), path = new URL(req.url()).pathname.replace(/\.json$/, '');
  if (req.method() !== 'PUT') return db.handle(r);
  const g = gate();
  if (g === 'offline') return r.abort();
  if (db.get(path)) return r.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"Permission denied"}' });
  if (g === 'lost') { await db.handle({ request: () => req, fulfill: () => { } }); return r.abort(); }   // it arrives, the answer does not
  return db.handle(r);
}]];
const has = p => p.evaluate(() => [S.owned.tiles.filter(x => x === 'tiles_dutch').length, S.coins, S.pendingGifts.length]);
const boot = p => p.evaluate(() => window.__mjBoot);
const again = async p => { await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 }); await boot(p); };

module.exports = [
  {
    name: 'gifts: sent on one phone, unwrapped on the other, weeks later too; the item is there once',
    async run(t, { FakeDB, click, sleep }) {
      const db = new FakeDB({ scores: { [ME]: { name: 'Els', avatar: '🐱', frame: 'none', level: 12, points: 500 } } });
      const a = await t.phone({ db, state: { name: 'Daan', pid: 'pdaan1', level: 12, sunSeen: true, econV: 2, coins: 320 } });
      await boot(a);
      await a.evaluate(() => { giftPicker('tiles', 'tiles_dutch'); document.querySelector('#modalBox .gbtn').click(); });
      await a.waitForFunction(() => S.coins === 200, null, { timeout: 5000 });
      const p = await t.phone({ db, state: els(), routes: once(db) });
      await p.clock.setFixedTime(NOW + 20 * 864e5);
      await p.evaluate(() => { S.wbDay = todayKey(); S.giftDay = todayKey(); save(); });   // (the welcome card and the daily gift had their turn)
      await again(p);
      await p.waitForSelector('#sgOpen', { timeout: 5000 });
      t.ok(/Daan/.test(await p.evaluate(() => document.querySelector('#modalBox').textContent)), 'the present says who gave it');
      await click(p, '#sgOpen'); await p.waitForSelector('#sgUse');
      t.ok(/Hollands/.test(await p.evaluate(() => document.querySelector('#modalBox').textContent)), 'and what it is');
      await click(p, '#sgUse'); await sleep(200);
      t.eq(await p.evaluate(() => [S.theme, S.owned.tiles.filter(x => x === 'tiles_dutch').length, S.coins, S.pendingGifts.length]), ['tiles_dutch', 1, 50, 0], 'in use, owned once, no coins changed');
      await again(p); await sleep(700);
      t.eq([...await has(p), await p.evaluate(() => !!document.querySelector('#sgOpen'))], [1, 50, 0, false], 'the next start brings nothing again');
      t.eq(db.plays(ME).filter(e => e.k === 'shop_gift_in').length, 1, 'one line in the play log');
      t.eq([...a.errors, ...p.errors], [], 'no errors');
    },
  },
  {
    name: 'gifts: owned already = its price in coins, once, also with two phones or a connection that drops',
    async run(t, { FakeDB, sleep }) {
      const owned = els({ owned: { tiles: ['tiles_dutch'] }, wbDay: TODAY });
      const db = new FakeDB({ scores: {} });
      db.set(BOX + '/g1', gift('g1'));
      // two phones of the same player open at the same moment
      const [p, q] = await Promise.all([t.phone({ db, state: owned, routes: once(db) }), t.phone({ db, state: owned, routes: once(db) })]);
      await Promise.all([boot(p), boot(q)]); await sleep(300);
      t.eq((await has(p))[1] + (await has(q))[1], 100 + PRICE, 'one of the two got the coins');
      await again(p); await again(q);
      t.eq((await has(p))[1] + (await has(q))[1], 100 + PRICE, 'and nothing at the next start');
      // no connection for the mark: nothing yet. The mark arrives but its answer does not: once, at the next start
      let mode = 'offline';
      const db2 = new FakeDB({ scores: {} });
      db2.set(BOX + '/g2', gift('g2'));
      const r = await t.phone({ db: db2, state: owned, routes: once(db2, () => mode) });
      await boot(r);
      t.eq(await has(r), [1, 50, 0], 'no connection: not yet');
      mode = 'lost'; await again(r);
      t.eq(await has(r), [1, 50, 0], 'the answer got lost: not yet');
      mode = ''; await again(r);
      t.eq(await has(r), [1, 50 + PRICE, 1], 'the next start goes on with it');
      await again(r);
      t.eq(await has(r), [1, 50 + PRICE, 1], 'once');
    },
  },
  {
    // (22 Dec 2026: this went wrong once in 35 runs of the test above, whenever the log happened to come first)
    name: 'gifts: the second phone pays nothing, whether it reads the play log or the gift box first',
    async run(t, { FakeDB }) {
      for (const [had, first] of [[true, 'log'], [true, 'box'], [false, 'log'], [false, 'box']]) {
        const db = new FakeDB({ scores: {} });
        db.set(BOX + '/g1', gift('g1'));
        const me = coins => els({ coins, wbDay: TODAY, ...(had ? { owned: { tiles: ['tiles_dutch'] } } : {}) });
        const p = await t.phone({ db, state: me(300), routes: once(db) });
        await boot(p);
        await p.waitForFunction(() => { flushLog(); return !readQ().length; }, null, { timeout: 8000, polling: 100 });
        let open; const gate = new Promise(r => open = r);
        if (first === 'box') open();
        const q = await t.phone({ db, state: me(50), routes: [...once(db), ['**/' + BOX + '.json*', async r => { await gate; return db.handle(r); }]] });
        if (first === 'log') { await q.evaluate(() => catchUp()); await q.waitForFunction(() => S.catchT, null, { timeout: 8000 }); open(); }
        await boot(q); await q.evaluate(() => catchUp());
        const say = `${had ? 'owned already' : 'new'}, ${first} first: `;
        t.eq((await has(p)).slice(0, 2), [1, had ? 300 + PRICE : 300], say + 'the phone that took it in');
        t.eq((await has(q)).slice(0, 2), [1, 50], say + 'the second phone has the item and its own coins');
        t.eq(db.plays(ME).filter(e => e.k === 'shop_gift_in').length, 1, say + 'taken in once');
        await p.ctx.close(); await q.ctx.close();
      }
    },
  },
  {
    name: 'gifts: a new phone and an old backup get no gift twice',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: { [ME]: { name: 'Els', avatar: '🐱', frame: 'none', level: 12, points: 500 } } });
      db.set(BOX + '/g1', gift('g1')); db.set(BOX + '/g2', gift('g2', { t: NOW - 1000 }));   // the second one is owned by then: coins
      const p = await t.phone({ db, state: els({ wbDay: TODAY }), routes: once(db) });
      const backup = await p.evaluate(() => JSON.stringify(S));
      await boot(p); await sleep(300);
      t.eq((await has(p)).slice(0, 2), [1, 50 + PRICE], 'the item, and coins for the second one');
      await p.waitForFunction(() => { flushLog(); return !readQ().length; }, null, { timeout: 8000, polling: 100 });
      // rebuilt from the play log
      const next = await p.evaluate(async pid => { const mine = S.pid; S.pid = 'pother'; const n = await readRestore(pid, path => dbGet(path)); S.pid = mine; return { own: n.owned.tiles.filter(x => x === 'tiles_dutch').length, coins: n.coins, seen: Object.keys(n.giftsSeen).sort(), save: JSON.stringify(n) }; }, ME);
      t.eq([next.own, next.coins, next.seen], [1, 50 + PRICE, ['gid:g1', 'gid:g2']], 'a restore knows both gifts');
      const q = await t.phone({ db, state: { ...JSON.parse(next.save), wbDay: TODAY }, routes: once(db) });
      await boot(q); await sleep(300);
      t.eq((await has(q)).slice(0, 2), [1, 50 + PRICE], 'the new phone pays nothing again');
      // Android puts back a save from before the gifts: the play log brings them, once (the purse comes with the next win in it)
      await p.evaluate(() => logEvt('end', { r: 'win', m: 'l', lv: 12, z: 0, st: 3, sc: 100 }));
      await p.waitForFunction(() => { flushLog(); return !readQ().length; }, null, { timeout: 8000, polling: 100 });
      const b = await t.phone({ db, state: { ...JSON.parse(backup), wbDay: TODAY }, routes: once(db) });
      await boot(b); await b.evaluate(() => catchUp()); await b.evaluate(() => checkGifts()); await sleep(300);
      t.eq((await has(b)).slice(0, 2), [1, 50 + PRICE], 'an old backup ends up the same');
      // a save copied to a second phone after a gift: the next gift still pays on one of the two
      const copy = { ...JSON.parse(await p.evaluate(() => JSON.stringify(S))), wbDay: TODAY };
      const c = await t.phone({ db, state: copy, routes: once(db) });
      await boot(c);
      db.set(BOX + '/g3', gift('g3', { t: NOW }));
      await Promise.all([p, c].map(x => x.evaluate(() => checkGifts())));
      t.eq((await has(p))[1] + (await has(c))[1], 2 * (50 + PRICE) + PRICE, 'a copied save: the next gift pays once');
    },
  },
  {
    name: 'gifts: only real gifts count (no pass or prize pieces, nothing from someone I blocked)',
    async run(t, { FakeDB }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ db, state: els({ wbDay: TODAY, blocked: { 'prude': 1 } }), routes: once(db) });
      await boot(p);
      const prize = await p.evaluate(() => { const f = SHOP_CATALOG.fig.find(x => x.earnOnly); return f.id; });
      db.set(BOX + '/a', gift('a', { cat: 'fig', item: prize })); db.set(BOX + '/b', gift('b', { from: 'prude' })); db.set(BOX + '/c', gift('c', { item: 'nothing' })); db.set(BOX + '/d', gift('d', { cat: 'helper', item: 'undo' }));
      await p.evaluate(() => checkGifts());
      t.eq([await has(p), Object.keys(db.get(BOX)).sort()], [[0, 50, 0], ['a', 'b', 'c', 'd']], 'nothing taken in');
      t.eq(p.errors, [], 'no errors');
    },
  },
];
