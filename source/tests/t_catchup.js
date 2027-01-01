/* A phone whose save is older than its own play log catches up at start (features/player/restore.js, catchUp).
   Regression (owner, 2026-12-20): he removed the Android app at level 350 and installed it again; Android put back its
   own backup of the app's data from a few days earlier (allowBackup), so the game came back at level 349 with his old
   name. The 349 win was still in plays/<pid>. */
'use strict';
const { TODAY } = require('./lib');
const NOW = new Date(TODAY + 'T15:00:00').getTime(), H = 3600000;
const PID = 'test-bak';

// the save as the backup had it: level 349, 348 won, 50 coins, the starter backgrounds only
const stale = { pid: PID, name: 'Opaisdebeste', level: 349, stars: { 348: 3 }, lvlPts: { 348: 400 }, coins: 50, econV: 2 };   // (econV: no first-version coin migration)
const win = (lv, z, st, sc, t, co) => ({ k: 'end', r: 'win', lv, z, st, sc, t, co });

// the key the database gives a line of that time
const key = t => { const C = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'; let s = ''; for (let i = 0; i < 8; i++) { s = C[t % 64] + s; t = Math.floor(t / 64); } return s + 'aaaaaaaaaaaa'; };

module.exports = [
  {
    name: 'catch-up: after a backup came back the newer wins, buys and coins in the play log return (350 → 349 bug)',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({
        scores: { [PID]: { name: 'Opaisdebeste', avatar: '😊', level: 349, points: 100, t: NOW - H } },   // (the stale phone already pushed its 349)
        plays: { [PID]: {
          a: win(349, 0, 3, 500, NOW - 40 * H, 80),                                  // won on the old phone after the backup
          b: win(5, 1, 2, 40, NOW - 30 * H, 90),                                     // a sunny level
          c: { k: 'shop_buy', cat: 'bg', id: 'ocean', p: 70, t: NOW - 29 * H, co: 20 },
          n: { k: 'open', name: 'Opa', t: NOW - 21 * H },                          // he renamed himself after the backup
          o: { k: 'open', name: 'Opaisdebeste', t: NOW - H },                     // the first start of the old save
          d: { k: 'end', r: 'win', m: 'd', d: '2026-10-06', lv: 350, st: 3, sc: 70, t: NOW - 20 * H, co: 120 },
          e: { k: 'end', r: 'win', lv: 400, st: 3, sc: 9, t: NOW - 20 * H },          // no route (an old version): not trusted
          f: win(300, 0, 3, 9, NOW - 40 * 24 * H, 5),                                // older than the first look back: ignored
        } },
      });
      const p = await t.phone({ state: stale, db });
      await p.waitForFunction(() => !!__mj.S.catchT, null, { timeout: 8000 });
      await sleep(400);
      const s = await p.evaluate(() => ({ level: __mj.S.level, st: __mj.S.stars[349], pts: __mj.S.lvlPts[349], sun: __mj.S.sun.level,
        sunSt: __mj.S.sun.stars[5], daily: __mj.S.daily['2026-10-06'], dayPts: __mj.S.dayPts['2026-10-06'], coins: __mj.S.coins,
        ocean: __mj.S.owned.bg.includes('ocean'), name: __mj.S.name }));
      t.eq(s, { level: 350, st: 3, pts: 500, sun: 6, sunSt: 2, daily: 3, dayPts: 70, coins: 120, ocean: true, name: 'Opa' },
        'steep 350 with its stars, the sunny level, the daily, the background bought, the newest coin balance and name');
      t.eq(db.get('scores/' + PID).level, 350, 'the ranking shows 350 again');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'catch-up: never takes anything away and does not undo a "redo from level n" of the dashboard',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({
        scores: { [PID]: { name: 'P', avatar: '😊', level: 341, points: 1, t: NOW - H } },
        plays: {
          [PID]: {
            a: win(345, 0, 3, 9, NOW - 3 * H, 10),     // before the redo: wiped by it
            b: win(340, 0, 2, 9, NOW - H / 2, 10),     // after the redo: counts
            c: win(3, 0, 1, 1, NOW - H / 3, 1),        // a lower level again: changes nothing
          },
          'test-cfg-bak': { r: { k: 'cfg', t: NOW - 2 * H, redo: 340, redoId: 'r1' } },
        },
      });
      const p = await t.phone({ state: { pid: PID, name: 'P', level: 341, stars: { 3: 3, 340: 2 }, coins: 500, econV: 2, redoDone: 'r1' }, db });
      await p.waitForFunction(() => !!__mj.S.catchT, null, { timeout: 8000 });
      await sleep(400);
      const s = await p.evaluate(() => ({ level: __mj.S.level, s345: __mj.S.stars[345] || 0, s3: __mj.S.stars[3], coins: __mj.S.coins }));
      t.eq(s, { level: 341, s345: 0, s3: 3, coins: 500 }, 'level 341 stays, 345 stays wiped, stars and coins are not lowered');
    },
  },
  {
    name: 'catch-up: the main game comes back from the play log, whatever was redone on the steep route',
    async run(t, { FakeDB, sleep }) {
      const main = (ml, st, sc, t) => ({ k: 'end', r: 'win', ml, mg: 9, st, sc, t, co: 10 });
      const db = new FakeDB({ scores: {}, plays: {
        [PID]: { a: main(345, 2, 9, NOW - 3 * H), b: main(2, 1, 50, NOW - 2 * H), c: { ...main(346, 0, 0, NOW - H), r: 'stuck' } },
        'test-cfg-bak': { r: { k: 'cfg', t: NOW - 2 * H, redo: 340, redoId: 'r1' } },
      } });
      const p = await t.phone({ state: { pid: PID, name: 'P', level: 341, stars: { 340: 2 }, coins: 500, econV: 2, redoDone: 'r1', mainGame: { level: 3, stars: { 2: 3 }, pts: { 2: 40 } } }, db });
      await p.waitForFunction(() => !!__mj.S.catchT, null, { timeout: 8000 }); await sleep(400);
      const s = await p.evaluate(() => [S.level, S.stars, S.sun.level, S.mainGame]);
      t.eq(s, [341, { 340: 2 }, 1, { level: 346, stars: { 2: 3, 345: 2 }, pts: { 2: 50, 345: 9 } }], 'raised, never lowered, and the two routes did not move');
    },
  },
  {
    name: 'catch-up: main game wins an older app looked past come back after its update, once, and only for who has the main game',
    async run(t, { FakeDB, sleep }) {
      const main = (ml, ago, co) => ({ k: 'end', r: 'win', ml, mg: 9, st: 2, sc: 40, t: NOW - ago, co });
      const look = async (cfg, more = {}) => {
        const db = new FakeDB({ scores: {}, plays: {
          [PID]: { [key(NOW - 51 * H)]: { k: 'open', name: 'Old name', t: NOW - 51 * H }, [key(NOW - 50 * H)]: main(90, 50 * H, 510), [key(NOW - 50 * H + 9)]: { k: 'coin', src: 'win', t: NOW - 50 * H + 9, co: 520 }, [key(NOW - 49 * H)]: { ...win(12, 0, 3, 9, NOW - 49 * H, 900) } },
          'test-cfg-bak': { r: { k: 'cfg', t: NOW - 60 * H, ...cfg } },
        } });
        const p = await t.phone({ state: { pid: PID, name: 'P', level: 9, coins: 500, econV: 2, catchT: NOW - 2 * H, ...more }, db });
        await p.waitForFunction(() => S.catchT === Date.now(), null, { timeout: 8000 }); await sleep(200);
        await p.evaluate(() => catchUp());
        const from = db.log.filter(e => e.m === 'GET' && e.p === '/plays/' + PID).map(e => JSON.parse(e.from) < key(NOW - 50 * H));
        return [from, ...await p.evaluate(() => [S.mainGame?.level, S.level, S.coins, S.name])];
      };
      t.eq(await look({ mainGame: '90' }), [[true, false], 91, 9, 520, 'P'], 'back with its coins; only the main game looks back, the name stays, and the next look is a short one');
      t.eq(await look({}), [[false, false], undefined, 9, 500, 'P'], 'an ordinary player reads nothing extra');
      t.eq(await look({ mainGame: '90' }, { mainT: NOW - 2 * H }), [[false, false], undefined, 9, 500, 'P'], 'nor does a phone whose last look knew the main game');
    },
  },
  {
    name: 'catch-up: a later start reads only the play log since its last look',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {}, plays: { [PID]: { a: win(4, 0, 3, 9, NOW - 2 * H, 1) } } });
      const p = await t.phone({ state: { pid: PID, name: 'P', level: 9, catchT: NOW - H }, db });
      await p.waitForFunction(() => __mj.S.catchT === Date.now(), null, { timeout: 8000 });
      const reads = db.log.filter(e => e.m === 'GET' && e.p === '/plays/' + PID);
      t.ok(reads.length === 1 && reads[0].from, 'one read of the play log, from a key', reads);
      t.eq(await p.evaluate(() => __mj.S.level), 9, 'nothing changes');
    },
  },
  {
    name: 'catch-up: waits when the dashboard\'s "redo" cannot be read, so an undone level does not come back',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {}, plays: { [PID]: { a: win(345, 0, 3, 9, NOW - 3 * H, 10) }, 'test-cfg-bak': { r: { k: 'cfg', t: NOW - 2 * H, redo: 340, redoId: 'r1' } } } });
      let busy = true, reads = 0;
      const p = await t.phone({ state: { pid: PID, name: 'P', level: 341, stars: { 340: 2 }, coins: 500, econV: 2, redoDone: 'r1' }, db,
        routes: [[/test-cfg-bak/, r => busy ? (reads++, r.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' })) : db.handle(r)]] });
      await p.evaluate(() => loadCfg()); await sleep(300);
      t.eq([reads > 0, await p.evaluate(() => S.level)], [true, 341], 'still level 341');
      busy = false; await p.evaluate(() => loadCfg());
      t.eq(await p.evaluate(() => [S.level, S.stars[345] || 0, !!S.catchT]), [341, 0, true], 'caught up the next time, with the redo in mind');
    },
  },
];
