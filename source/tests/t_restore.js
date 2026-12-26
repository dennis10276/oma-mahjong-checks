/* A restore code from the dashboard brings an existing player's progress to a new phone (js/features/restore). */
'use strict';
const path = require('path');
const { TODAY } = require('./lib');
const NOW = new Date(TODAY + 'T15:00:00').getTime();
const PID = 'test-restore';
const weekOf = t => { const d = new Date(t); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// a player who won levels 1-3 (level 2 twice), had a gift and is now at level 4
function oldPlayer(code, t = NOW - 60000) {
  const win = (lv, st, sc, at) => ({ k: 'end', r: 'win', lv, st, sc, at, t: NOW - 9e6 + lv * 1000 + at });
  return {
    scores: { [PID]: { name: 'Roos', avatar: '🌷', frame: 'none', level: 4, points: 3500, wk: weekOf(NOW), wkPts: 900, t: NOW - 9e6 } },   // old weekly points (no wkV)
    plays: {
      [PID]: {
        a: { k: 'start', lv: 1, at: 1, t: NOW - 9e6 }, b: win(1, 3, 1000, 1),
        c: { k: 'start', lv: 2, at: 2, t: NOW - 9e6 + 1 }, d: win(2, 2, 700, 1), e: win(2, 3, 1100, 2),
        f: win(3, 1, 900, 1), g: { k: 'gift', stars: 1, t: NOW - 8e6 }, h: { k: 'end', r: 'lose', lv: 4, at: 1, t: NOW - 7e6 },
      },
    },
    restoreCodes: { [code]: { pid: PID, t } },   // (where the dashboard writes it)
  };
}
// a player of today: ev(kind, days ago, coins after it, more)
const DAY = 86400000;
const ev = (k, days, co, more = {}) => ({ k, t: NOW - days * DAY, v: '2.02.14', co, ...more });
const won = (lv, days, co, more = {}) => ev('end', days, co, { r: 'win', lv, z: 0, st: 3, sc: 400, n: 60, left: 0, dur: 90, ...more });
const line = more => ({ name: 'Roos', avatar: '🌷', frame: 'none', level: 4, points: 3000, t: NOW - 6e4, ...more });
const rebuild = (p, score, events, cfg = {}) => p.evaluate(([pid, score, events, cfg, now]) => JSON.parse(JSON.stringify(buildRestoredSave(pid, score, events, cfg, {}, new Date(now)))), [PID, score, events, cfg, NOW]);
// a database that refuses one address (what an expired sign-in or a busy server does)
function refuse(db, path) {
  const handle = db.handle.bind(db);
  db.handle = r => new URL(r.request().url()).pathname === `/${path}.json` && r.request().method() === 'GET'
    ? r.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"busy"}' }) : handle(r);
  return db;
}
const fresh = { level: 1, name: undefined, pid: undefined, stars: {}, lvlPts: {} };

async function typeCode(p, code, click, sleep) {
  await p.evaluate(() => openSettings()); await sleep(200);
  await click(p, '#mRestore'); await sleep(200);
  await p.fill('#rcIn', code);
  await click(p, '#rcGo'); await sleep(800);
}

module.exports = [
  {
    name: 'restore: Sunny Route and Steep Route keep their own progress and tries',
    async run(t) {
      const p = await t.phone();
      const got = await p.evaluate(() => {
        const score = { name: 'Player', level: 8, sun: true, points: 400 };
        const events = [
          { k: 'start', lv: 2, z: 0, at: 1 }, { k: 'start', lv: 2, z: 1, at: 3 },
          { k: 'end', r: 'win', lv: 2, z: 0, st: 3, sc: 100 },
          { k: 'end', r: 'win', lv: 2, z: 1, st: 2, sc: 50 },
          { k: 'end', r: 'win', lv: 7, z: 1, st: 1, sc: 100 },
        ];
        const s = buildRestoredSave('test-restore', score, events);
        return { level: s.level, sun: s.sun?.level, stars: s.stars, sunStars: s.sun?.stars, att: s.att, totalStars: totalStarsOf(s), bonusPts: s.bonusPts };
      });
      t.eq(got, { level: 3, sun: 8, stars: { 2: 3 }, sunStars: { 2: 2, 7: 1 }, att: { L2: 1, Z2: 3 }, totalStars: 6, bonusPts: 150 }, 'each route keeps its progress and neither route double-counts points');
    },
  },
  {
    name: 'restore: the right code brings back level, stars, points and the player',
    async run(t, { FakeDB, modal, click, sleep }) {
      const db = new FakeDB(oldPlayer('K7M2QX'));
      db.data.scores[PID].stars = 8;   // (the question is made from the score: the log opens after the yes)
      const p = await t.phone({ state: fresh, db });
      await typeCode(p, 'k7m-2qx', click, sleep);
      const m = await modal(p);
      t.ok(m && m.title.includes('Roos') && m.buttons.includes('rcYes'), 'the player is found and shown', m);
      t.ok(m && m.text.includes('level 4') && /⭐\s8\s/.test(m.text), 'level 4 with 7 level stars + 1 gift star', m && m.text);
      // (the game reloads after the takeover: wait for that page, then read it; reading during the reload can hang)
      const loaded = p.waitForEvent('load', { timeout: 8000 });
      await click(p, '#rcYes');
      await loaded;
      await p.waitForFunction(() => window.__mjReady === true && __mj.S.pid === 'test-restore', null, { timeout: 8000 });
      const s = await p.evaluate(() => ({ pid: __mj.S.pid, name: __mj.S.name, level: __mj.S.level, stars: __mj.S.stars, pts: myPoints(), att: __mj.S.att, coins: __mj.S.coins, econ: __mj.S.econV }));
      t.eq([s.pid, s.name, s.level], [PID, 'Roos', 4], 'same player, same level');
      t.eq(s.stars, { 1: 3, 2: 3, 3: 1 }, 'best stars per level');
      t.eq(s.pts, 3500, 'the all-time points on the leaderboard');
      t.eq(await p.evaluate(() => [myWeekPts(), __mj.S.wk.v]), [0, 2], 'an old-version player starts the week at 0 in the new week system');
      t.eq(s.att, { L1: 1, L2: 2 }, 'tries per level');
      t.ok(s.econ === 2 && s.coins > 0, 'coins from the migration of an old save', s);
      t.eq(db.get('restoreCodes/K7M2QX'), null, 'the code is used up');
      t.eq(db.get('scores/' + PID).points, 3500, 'leaderboard unchanged');
    },
  },
  {
    name: 'restore: a wrong or expired code changes nothing',
    async run(t, { FakeDB, modal, click, sleep }) {
      const p = await t.phone({ state: { ...fresh, level: 3 }, db: new FakeDB(oldPlayer('K7M2QX')) });
      await typeCode(p, 'AAAAAA', click, sleep);
      t.ok((await p.evaluate(() => document.querySelector('#rcMsg').textContent)).length > 5, 'wrong code: a message');
      t.eq(await p.evaluate(() => __mj.S.level), 3, 'progress untouched');
      const q = await t.phone({ state: fresh, db: new FakeDB(oldPlayer('K7M2QX', NOW - 25 * 36e5)) });
      await typeCode(q, 'K7M2QX', click, sleep);
      const m = await modal(q);
      t.ok(m && !m.buttons.includes('rcYes'), 'a code older than 24 hours is not accepted', m);
    },
  },
  {
    name: 'restore: a phone with its own progress is warned first',
    async run(t, { FakeDB, modal, click, sleep }) {
      const p = await t.phone({ state: { ...fresh, level: 3 }, db: new FakeDB(oldPlayer('K7M2QX')) });
      await typeCode(p, 'K7M2QX', click, sleep);
      const m = await modal(p);
      t.ok(m && m.text.includes('level 3'), 'says what on this phone is replaced', m && m.text);
    },
  },
  {
    name: 'restore: the dashboard makes a code in the player\'s settings and shows it',
    async run(t, { serve, FakeDB, browser, sleep, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const db = new FakeDB({ scores: { pRash: { name: 'Roos', avatar: '🌷', level: 66, points: 500, t: Date.now() } },
        plays: { pRash: { a: { k: 'open', t: Date.now() - 6e4, dev: 'ios', lv: 66 } } } });
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 1100 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      await ctx.addInitScript(() => { window.__fbKey = ''; });   // as before the database lock: no sign-in
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      try {
        await p.goto(site.url + 'dash/#pRash'); await sleep(1800);
        t.ok(await p.evaluate(() => !!document.querySelector('#cfgBox [data-restore]')), 'a code button for Roos');
        await p.evaluate(() => document.querySelector('#cfgBox [data-restore]').click()); await sleep(600);
        const ev = Object.values(db.get('plays/cfg-pRash') || {});
        const code = ev.length && ev[ev.length - 1].restore;
        t.ok(/^[A-HJ-NP-Z2-9]{6}$/.test(code || ''), 'a 6-character code in her settings', ev);
        t.ok(await p.evaluate(c => document.querySelector('#cfgBox').textContent.includes(c), code), 'the code is shown');
        t.eq(errs, [], 'no errors on the dashboard');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'restore: after the lock the signed-in dashboard puts the code in restoreCodes, not in her settings',
    async run(t, { serve, FakeDB, browser, sleep, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const db = new FakeDB({ scores: { pRash: { name: 'Roos', avatar: '🌷', level: 66, points: 500, t: Date.now() } },
        plays: { pRash: { a: { k: 'open', t: Date.now() - 6e4, dev: 'ios', lv: 66 } } } });
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 1100 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      await ctx.route(u => u.hostname === 'www.gstatic.com', r => r.abort());   // no Google sign-in in a test
      await ctx.addInitScript(() => { window.__fbKey = 'test-key'; });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      try {
        await p.goto(site.url + 'dash/#pRash'); await sleep(1800);
        await p.evaluate(() => { DashAuth.admin = () => true; });   // (as if Daan signed in with Google)
        await p.evaluate(() => document.querySelector('#cfgBox [data-restore]').click()); await sleep(600);
        const codes = db.get('restoreCodes') || {}, code = Object.keys(codes)[0];
        t.ok(/^[A-HJ-NP-Z2-9]{6}$/.test(code || '') && codes[code].pid === 'pRash', 'restoreCodes/<code> = { pid }', codes);
        t.ok(!Object.values(db.get('plays/cfg-pRash') || {}).some(e => e.restore), 'no code in her settings, which other phones can read');
        t.ok(await p.evaluate(c => document.querySelector('#cfgBox').textContent.includes(c), code), 'the code is shown');
        t.eq(errs, [], 'no errors on the dashboard');
      } finally { await ctx.close(); site.close(); }
    },
  },
  /* 22 Dec 2026: a player restored on a new phone went from 271 to 170 coins and lost four helpers and the look she wore;
     nothing she had bought would have come back either. Here one player plays, buys and earns, and the save rebuilt from
     what the phone sent is laid next to the save on that phone, field by field. */
  {
    name: 'restore: everything a player has comes back, field by field',
    async run(t, { FakeDB, startLevel, startSun, solve, closeModal, sleep }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ db, state: { pid: PID, level: 1, econV: 2, coins: 9000, giftDay: '' } });
      const home = () => p.evaluate(() => { closeModal(); __mj.show('home'); });
      await startLevel(p, 1); await solve(p, 2000); await home();
      await startLevel(p, 2); await solve(p, 2000); await home();
      await startSun(p, 1); await solve(p, 2000); await home();
      await p.evaluate(() => startDaily(todayKey())); await p.waitForFunction(() => __mj.G && __mj.G.mode === 'daily', null, { timeout: 8000 });
      await sleep(700); await closeModal(p); await solve(p, 2000); await home();
      await p.evaluate(async () => {
        claimDailyGift();
        for (const cat of Object.keys(ShopEconomy.SLOT_BY_CAT)) {
          const it = SHOP_CATALOG[cat].find(x => x.price > 0 && !x.earnOnly && !x.pass && !ShopEconomy.ownsItem(S, cat, x.id));
          if (it) ShopEconomy.buyItem(S, cat, it.id, lookHooks());
        }
        ShopEconomy.equipItem(S, 'bg', 'jade', lookHooks());
        HELPERS.undo.claim(helperHooks()); HELPERS.peek.claim(helperHooks()); HELPERS.undo.buy(helperHooks());
        S.calm = S.calmSeen = true; logEvt('calm', { on: 1 }); save();
        await pushScore(); await flushLog();
      });
      await p.waitForFunction(() => !readQ().length, null, { timeout: 8000 });
      const was = await p.evaluate(() => JSON.parse(JSON.stringify(S)));
      const now = await rebuild(p, db.get('scores/' + PID), db.plays(PID));
      t.ok(was.coins < 9000 && Object.values(was.owned).flat().length > 20 && was.undoStock > 1, 'the player has coins, items and helpers', [was.coins, was.owned, was.undoStock]);
      const same = ['pid', 'name', 'avatar', 'frame', 'title', 'coins', 'owned', 'undoStock', 'peekStock', 'theme', 'bg', 'finish', 'tray', 'winFx', 'musicTrack', 'sfxPack', 'figOn',
        'level', 'stars', 'lvlPts', 'sun', 'att', 'fails', 'bestT', 'daily', 'dayPts', 'dailyAt', 'bestStreak', 'streakRun', 'streakPaid', 'winStreak', 'bestWinStreak', 'bonusStars', 'bonusPts',
        'matches', 'bestCombo', 'giftDay', 'coinWeek', 'weekWins', 'bestWeekPts', 'calm', 'since'];
      for (const k of same) t.eq(now[k], was[k], `${k} is back as it was`);
      const sorted = o => Object.entries(o).sort();
      t.eq(sorted({ ...now.wk, prPaid: false }), sorted(was.wk), 'the week: points, cups, the wins and free helpers of this week (its record is not paid twice)');
      t.eq(Object.keys(now.trophies).sort(), Object.keys(was.trophies).sort(), 'the trophies');
      t.eq(['wins', 'coinsEarned', 'coinsSpent', 'gifts', 'tasks'].map(k => now.stats[k] || 0), ['wins', 'coinsEarned', 'coinsSpent', 'gifts', 'tasks'].map(k => was.stats[k] || 0), 'the counters');
      t.eq([now.tasks.chest, now.tasks.list.filter(x => x.done).length], [was.tasks.chest, was.tasks.list.filter(x => x.done).length], "as many of today's tasks are done");
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'restore: coins are the newest balance and everything ever bought, given or worn is back, also from months ago',
    async run(t) {
      const p = await t.phone({ state: fresh });
      const s = await rebuild(p, line({ avatar: '😊' }), [
        ev('shop_buy', 190, 400, { cat: 'finish', id: 'fin_slate', p: 60 }), ev('shop_gift_in', 100, 400, { cat: 'tray', id: 'tray_oak' }),
        won(1, 9, 700), won(2, 1, 812),
        ev('undo_use', 0.5, 812, { stock: 3 }), ev('peek_free', 0.5, 812, { stock: 2 }),
        ev('shop_equip', 0.4, 812, { cat: 'bg', id: 'ocean' }),
        won(3, 5, 640),                       // was offline: arrived last, but its balance is an old one
      ]);
      t.eq([s.coins, s.undoStock, s.peekStock], [812, 3, 2], 'coins and helpers');
      t.ok(s.owned.finish.includes('fin_slate') && s.owned.tray.includes('tray_oak') && s.owned.bg.includes('ocean'), 'bought, given and worn', s.owned);
      t.eq(s.bg, 'ocean', 'what was worn last is on');
    },
  },
  {
    name: 'restore: never more than the player had, and nothing is paid a second time',
    async run(t) {
      const p = await t.phone({ state: fresh });
      const starters = await p.evaluate(() => ShopEconomy.econDefaults().owned);
      const s = await rebuild(p, line({ level: 60, wk: weekOf(NOW), wkV: 2, wkPts: 5000, dPts: TODAY + ':300' }), [
        ...Array.from({ length: 59 }, (_, i) => won(i + 1, 3 - i / 30, 90 + i)),
        ev('gift', 0.1, 12, { coins: 10, d: 1 }), ...[1, 2, 3].map(i => ev('coin', 0.09, 12 + i, { d: 1, src: 'task' })), ev('chest', 0.08, 20, { coins: 5 }),
        ev('famgoal_chest', 0.07, 21, { coins: 1 }), ev('undo_use', 0.05, 21, { stock: 0 }),
      ]);
      t.eq([s.coins, s.undoStock, s.peekStock], [21, 0, 0], 'no first coins and no helpers on top');
      t.eq(s.owned, starters, 'no themes or backgrounds the player never had');
      t.eq([s.giftDay, s.tasks.chest, s.tasks.list.every(x => x.done), !!s.famGoalPaid], [TODAY, true, true, true], "today's gift, tasks and chest and the family's chest stay paid");
      const cups = await p.evaluate(s => WeekEconomy.awardWin(s, { mode: 'level', fresh: true }).unlockedCups.length, s);
      t.eq([s.wk.cups, cups], [await p.evaluate(() => SHOP_RULES.cups.tiers.filter(c => c.pt <= 5000).map(c => c.id)), 0], "this week's cups are not won again");
      const r = await rebuild(p, line({ level: 3 }), [won(1, 5, 5), won(2, 5, 6), won(3, 5, 7), won(4, 5, 8), ev('redo', 4, 8, { from: 3 })]);
      t.eq([r.level, r.stars], [3, { 1: 3, 2: 3 }], 'levels the player chose to do again stay open');
    },
  },
  {
    name: 'restore: a wrong code costs one read, a right one reads only that player',
    async run(t, { FakeDB, click, sleep }) {
      const start = oldPlayer('K7M2QX');
      for (let i = 0; i < 30; i++) { start.scores['test-other' + i] = { name: 'P' + i, level: 5, points: 9, t: NOW }; start.plays['test-cfg-other' + i] = { a: { k: 'cfg', t: NOW } }; }
      const db = new FakeDB(start), p = await t.phone({ state: fresh, db });
      const reads = async code => { db.log.length = 0; await typeCode(p, code, click, sleep); return db.log.filter(e => e.m === 'GET').map(e => e.p).filter(x => !/^\/(hearts|plays\/msg-)/.test(x)); };   // (hearts and postcards are asked for all the time)
      t.eq(await reads('AAAAAA'), ['/restoreCodes/AAAAAA'], 'a wrong code: one read');
      await p.evaluate(() => closeModal());
      const right = await reads('K7M2QX');
      t.ok(right.length <= 6 && !right.includes('/scores') && !right.some(x => x.includes('other')), 'a right code: nothing of other players', right);
    },
  },
  {
    name: 'restore: when the play log cannot be read nothing is replaced',
    async run(t, { FakeDB, modal, click, sleep }) {
      const db = refuse(new FakeDB(oldPlayer('K7M2QX')), 'plays/' + PID);
      const p = await t.phone({ state: { ...fresh, level: 3 }, db });
      await typeCode(p, 'K7M2QX', click, sleep);
      // (the log opens only for the owner, so it is read after the yes)
      await click(p, '#rcYes'); await sleep(800);
      const m = await modal(p);
      t.ok(m && m.buttons.includes('rcYes') && await p.evaluate(() => !document.querySelector('#rcYes').disabled && !document.querySelector('#rcNo').disabled), 'the question stays, to try again or keep the game of this phone', m);
      t.eq([await p.evaluate(() => S.level), db.get('restoreCodes/K7M2QX')?.pid], [3, PID], 'the phone and the code stay as they were');
    },
  },
  {
    name: 'restore: the code of the player who is on this phone lowers nothing',
    async run(t, { FakeDB, click, sleep }) {
      const start = oldPlayer('K7M2QX');
      start.plays[PID].d.z = start.plays[PID].e.z = 0;   // (a win counts when it says which route)
      const db = new FakeDB(start);
      const p = await t.phone({ state: { pid: PID, name: 'Roos', level: 9, stars: { 1: 3, 8: 3 }, lvlPts: { 8: 500 }, econV: 2, coins: 640, undoStock: 2, owned: { bg: ['ocean'] }, catchT: NOW }, db });
      await typeCode(p, 'K7M2QX', click, sleep);
      const loaded = p.waitForEvent('load', { timeout: 8000 });
      await click(p, '#rcYes'); await loaded;
      await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
      t.eq(await p.evaluate(() => [S.level, S.stars[8], S.stars[2], S.coins, S.undoStock, S.owned.bg.includes('ocean')]), [9, 3, 3, 640, 2, true], 'level, stars, coins, helpers and items stay; a missing level is added');
    },
  },
  {
    name: 'restore: what was still waiting to be sent on the new phone does not end up with the restored player',
    async run(t, { FakeDB, click, sleep }) {
      const db = new FakeDB(oldPlayer('K7M2QX'));
      const p = await t.phone({ state: fresh, db });
      await p.evaluate(() => logEvt('coin', { d: 1, src: 'win', lv: 1, mark: 'new-phone' }));   // (no name yet: it waits in the queue)
      await typeCode(p, 'K7M2QX', click, sleep);
      const loaded = p.waitForEvent('load', { timeout: 8000 });
      await click(p, '#rcYes'); await loaded;
      await p.waitForFunction(() => window.__mjReady === true && !readQ().length, null, { timeout: 8000 });
      const log = db.plays(PID);
      t.ok(log.some(e => e.k === 'open') && !log.some(e => e.mark), "only the player's own events", log.slice(-4));
    },
  },
  /* The restore of 21 Dec 2026 took 101 coins and four helpers from one player. The save from before it can still be on
     the same phone (the home-screen game next to the browser) and lost nothing. */
  {
    name: 'restore: what the old restore took comes back once, on the restored save only',
    async run(t, { FakeDB, sleep }) {
      const p0 = await t.phone(), g = await p0.evaluate(() => GIVE_BACK[0]);
      const me = { pid: g.pid, name: 'Roos', level: 72, econV: 2 }, day = { l1: g.from }, before = { l1: '2026-12-04' };
      const wallet = p => p.evaluate(() => [S.coins, S.undoStock, S.peekStock]);
      const phone = async more => { const db = new FakeDB({ scores: {} }); return { db, p: await t.phone({ db, state: { ...me, catchT: NOW, ...more } }) }; };
      const again = async p => { await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 }); };

      const a = await phone({ coins: 194, undoStock: 2, peekStock: 0, trophies: {} });
      t.eq(await wallet(a.p), [194 + g.coins, 3, g.peek], '101 coins and the helpers, never more than three of one kind');
      await again(a.p); await again(a.p);
      t.eq(await wallet(a.p), [194 + g.coins, 3, g.peek], 'once, also after more starts');
      await a.p.waitForFunction(() => !readQ().length, null, { timeout: 8000 });
      t.eq(a.db.plays(g.pid).filter(e => e.k === 'giveback').length, 1, 'and one line in the play log');

      const later = await a.p.evaluate(([pid, ev]) => { const s = buildRestoredSave(pid, { name: 'Roos', level: 72, points: 9 }, ev); return [s.coins, s.undoStock, s.peekStock, s.giveDone]; }, [g.pid, a.db.plays(g.pid)]);
      t.eq(later, [194 + g.coins, 3, g.peek, [g.id]], 'a later restore keeps it and does not give it again');

      const w = await phone({ coins: 0, undoStock: 0, peekStock: 0, trophies: day });
      t.eq(await wallet(w.p), [g.coins, g.undo, g.peek], 'also when the restored save won a trophy since');
      const old = await phone({ coins: 271, undoStock: 3, peekStock: 3, trophies: before });
      t.eq(await wallet(old.p), [271, 3, 3], 'the save from before the restore lost nothing and gets nothing');
      const own = await phone({ pid: await p0.evaluate(() => GIVE_BACK[1].pid), level: 350, coins: 249, undoStock: 3, peekStock: 1, trophies: before });
      await again(own.p);
      t.eq(await wallet(own.p), [2249, 3, 1], "the owner's 2,000 coins: once, and his helpers stay as they are");
      const other = await phone({ pid: 'test-other', coins: 10, undoStock: 0, peekStock: 0, trophies: {} });
      t.eq(await wallet(other.p), [10, 0, 0], 'no other player gets anything');
      t.eq([a.p.errors, w.p.errors, old.p.errors, other.p.errors].flat(), [], 'no errors');
    },
  },
  /* 22 Dec 2026: a family invite opened on a new phone, then "I already play on another phone": the game came back and the
     invite was gone without a word. */
  {
    name: 'restore: an invite opened on the new phone is offered after the restore, also with a moving code; not when already in that family',
    async run(t, { FakeDB, modal, click, sleep }) {
      const card = more => ({ ...line({ level: 9 }), wk: weekOf(NOW), wkPts: 0, wkV: 2, j: 9, ...more });
      const start = (members = {}, more = {}) => ({ ...oldPlayer('K7M2QX'), invites: { ABCD2345: { cid: 'cfam', by: 'test-mia', bn: 'Mia', t: 1 } },
        circles: { cfam: { name: 'Fam', owner: 'test-mia', kind: 'extra', cap: 8, n: 1 + Object.keys(members).length, t: 1, members: { 'test-mia': card({ name: 'Mia' }), ...members } } }, ...more });
      const restore = async (db, code) => {
        const p = await t.phone({ db, init: () => { window.__familyLaunch = true; window.__move = { on: true, home: location.origin + '/' }; }, state: { ...fresh, pid: 'test-new', name: '', moveAsked: true, inviteCode: 'ABCD2345' } });
        await p.waitForSelector('#nmRestore', { timeout: 8000 });   // (the invite asks for a name first; there she says that she already plays)
        await click(p, '#nmRestore'); await p.waitForSelector('#rcIn'); await p.fill('#rcIn', code);
        const loaded = p.waitForEvent('load', { timeout: 8000 });
        await click(p, '#rcGo');
        if (code.length === 6) { await p.waitForSelector('#rcYes', { timeout: 8000 }); await click(p, '#rcYes'); }
        await loaded;
        await p.waitForFunction(pid => window.__mjReady === true && S.pid === pid, PID, { timeout: 8000 });
        await p.evaluate(() => window.__mjBoot);
        // the invite waits for other pop-ups (the gift of today, the welcome after moving): closed here until it is there or answered
        await p.waitForFunction(() => { if (!S.inviteCode || (!modalFree() && $('#ivJoin'))) return true; if (!modalFree()) closeModal(); return false; }, null, { timeout: 15000, polling: 200 });
        return p;
      };
      const db = new FakeDB(start()), a = await restore(db, 'K7M2QX');
      t.ok(/Mia nodigt je uit voor Fam/.test((await modal(a) || {}).title || ''), 'the invite is offered to the restored player', await modal(a));
      await click(a, '#ivJoin'); await sleep(1200);
      t.eq([db.get('circles/cfam/members/' + PID)?.name, db.get('circles/cfam/members/test-new'), await a.evaluate(() => S.inviteCode)], ['Roos', null, ''], 'the restored player joins, and the invite is answered');

      const save = JSON.stringify({ pid: PID, name: 'Roos', level: 4, stars: { 1: 3 }, inviteCode: '' });
      const b = await restore(new FakeDB(start({}, { handover: { ABCDEFGH: { pid: PID, t: NOW - 60000, save } } })), 'ABCDEFGH');
      t.ok(/Mia nodigt je uit voor Fam/.test((await modal(b) || {}).title || ''), 'a moving code: offered too', await modal(b));

      const mine = new FakeDB(start({ [PID]: card() }, { myCircles: { [PID]: { cfam: { t: 1 } } } })), c = await restore(mine, 'K7M2QX');
      t.eq([await c.$('#ivJoin'), await c.evaluate(() => [S.inviteCode, S.circleCur]), mine.get('circles/cfam/n')], [null, ['', 'cfam'], 2], 'already in that family: not asked to join, and the invite is done');
      for (const p of [a, b, c]) t.eq(p.errors, [], 'no page errors');
    },
  },
];
