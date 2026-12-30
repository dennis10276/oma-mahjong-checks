'use strict';
/* Test levels for a player the owner picks (owner, 23 Dec 2026: "Can I give a player an easy way to test 3 upcoming levels rates it
   on a few points and notes in the app? if yes but it on the dash for me to put on or off for players"): the switch on the family
   dashboard, the button and pop-up in the game, playing without touching anything of the player's own, the answers with a long
   note, also without internet, and the dashboard showing them. Names are invented. */
const path = require('path');
const WAYS = require('./fixtures/tryout_ways.json');
const PID = 'test-sanne', CFG = 'plays/test-cfg-sanne';
const cfg = (tryout, id = 5, t = id) => ({ k: 'cfg', t, tryout, ...(tryout ? { tryoutId: id } : {}) });
const STATE = { name: 'Sanne', pid: PID, level: 12, coins: 50, theme: 'sunflower', bg: 'sunfield', seen: { all: 1 }, econV: 2, seenIntro: true, seenTray: true, seenDown: true, giftDay: '2026-10-07', wbDay: '2026-10-07',
  seenSp: { gold: 1, gift: 1, joker: 1, joker2: 1, ice: 1, lock: 1, clock: 1, clockMoves: 1, trayPair: 1 } };
const booted = p => p.waitForFunction(() => typeof S !== 'undefined' && window.__mjBoot, null, { timeout: 10000 });
const look = p => p.evaluate(() => loadPlayerCfg());
const homeRow = p => p.evaluate(() => (document.querySelector('.home-try')?.innerText || '').replace(/\s+/g, ' ').trim());
const modal = p => p.evaluate(() => document.querySelector('#modal').classList.contains('hidden') ? '' : document.querySelector('#modalBox').innerText.replace(/\s+/g, ' ').trim());
const playing = (p, id) => p.waitForFunction(id => G && G.test && G.test.id === id && curScreen === 'game' && !G.introducing, id, { timeout: 15000 });
// play the known good order with real taps. A face-down tile is turned first, one tile ahead when it can be: with a full tray it
// only saves the level when its picture is already seen
const solve = (p, way) => p.evaluate(way => { way.forEach((i, k) => {
  const next = way[k + 1];
  if (G.down[i] && G.peek !== i) __mj.onTap(i);
  if (next !== undefined && G.down[next] && !G.down[i] && free(next)) __mj.onTap(next);
  __mj.onTap(i);
}); }, way);
// everything of the player's own that playing could change
const own = p => p.evaluate(() => JSON.stringify([S.level, S.sun, S.coins, S.stars, S.lvlPts, S.att, S.fails, S.winStreak, S.matches, S.bestCombo, S.stats, S.daily, (S.tasks?.list || []).map(t => [t.id, t.prog, !!t.done]), S.wk, S.best, S.ckCards, localStorage.getItem('omamj.cur') && JSON.parse(localStorage.getItem('omamj.cur')).key]));
const answer = (p, v, note = '') => p.evaluate(([v, note]) => { for (const [k, n] of Object.entries(v)) document.querySelector(`.try-row[data-k="${k}"] [data-v="${n}"]`).click(); document.querySelector('#tyNote').value = note; document.querySelector('#tySend').click(); }, [v, note]);
const sent = db => Object.values(db.get('plays/' + PID) || {}).filter(e => String(e.k).startsWith('try_'));

module.exports = [
  {
    name: 'tryout: every test level is a real pile and can be won in the game itself with the known order',
    async run(t, { FakeDB }) {
      const phones = await Promise.all([0, 1, 2].map(async n => {
        const p = await t.phone({ db: new FakeDB(), day: '2026-10-07', state: { ...STATE, pid: PID + n } });
        await booted(p); return p;
      }));
      const ids = await phones[0].evaluate(() => TRYOUT_BOARDS.map(b => b.id));
      t.eq(ids.length, new Set(ids).size, 'no id twice');
      t.eq(await phones[0].evaluate(() => ['main', 'steep'].map(s => TRYOUT_BOARDS.filter(b => b.set === s).length % 3)), [0, 0], 'each set in rounds of three');
      t.eq(await phones[0].evaluate(() => TRYOUT_BOARDS.filter(b => !chalBoardOk(b.b) || Object.values(b.b.f.reduce((n, f) => ({ ...n, [f]: (n[f] || 0) + 1 }), {})).some(n => n % 2)).map(b => b.id)), [], 'whole boards, every picture in pairs');
      await Promise.all(phones.map(async (p, n) => {
        for (const id of ids.filter((_, i) => i % 3 === n)) {
          await p.evaluate(id => { closeModal(); tryStart({ id, rid: 1, n: 1 }); }, id);
          await playing(p, id);
          t.eq(await p.evaluate(() => G.tiles.map((_, i) => i).filter(i => !Pile.restsOnPile(G, i))), [], id + ': no tile hangs in the air');
          await solve(p, WAYS[id]);
          const won = await p.waitForSelector('#tySend', { timeout: 8000 }).then(() => true, () => false);
          t.ok(won, id + ': won with the known order', won || await p.evaluate(() => [aliveCount(), G.tray.length, G.clock]));
        }
        t.eq(p.errors, [], 'no page errors');
      }));
    },
  },
  {
    name: 'tryout: switched on it stands on the home screen, asks once, and leaves my own level, coins, points and tasks as they are',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ plays: { 'test-cfg-sanne': { a: cfg('m1,s1,m2') } } });
      const p = await t.phone({ db, day: '2026-10-07', state: STATE });
      await booted(p); await look(p);
      t.ok(/^🧪?\s*3 proeflevels voor jou Speel ze als eerste/.test(await homeRow(p)), 'the button on home', await homeRow(p));
      await p.waitForSelector('#tyGo', { timeout: 8000 });   // (the one-time pop-up)
      t.ok(/Speel 3 levels/.test(await modal(p)) && /munten en punten blijven/.test(await modal(p)), 'the pop-up says what it is', await modal(p));
      await p.evaluate(() => $('#tyNo').click());
      t.eq(await p.evaluate(() => tryoutNewsDue()), false, 'and comes once');
      // half way in my own level 12
      await p.evaluate(() => __mj.startLevel(12));
      await p.waitForFunction(() => G && G.key === 'L12' && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
      await p.evaluate(() => { ensureTasks(); saveCur(); show('home'); });
      const before = await own(p);
      await p.evaluate(() => { document.querySelector('.home-try').click(); $('#tyGo').click(); });
      await playing(p, 'm1');
      t.eq(await p.evaluate(() => [$('#gameTitle').textContent, document.querySelector('.toolbar').classList.contains('gone')]), ['Proeflevel 1', true], 'its own name, no helpers of mine used');
      await solve(p, WAYS.m1);
      await p.waitForSelector('#tySend', { timeout: 8000 });
      t.eq(await own(p), before, 'nothing of my own changed by winning');
      // Later: it waits on the home screen
      await p.evaluate(() => $('#tyLater').click());
      t.eq(await p.evaluate(() => curScreen), 'home', 'later goes home');
      await p.evaluate(() => document.querySelector('.home-try').click());
      t.ok(/Vertel over proeflevel 1/.test(await modal(p)), 'won and not told yet: telling comes first', await modal(p));
      await p.evaluate(() => $('#tyGo').click());
      await p.evaluate(() => $('#tySend').click());
      t.ok(/Kies eerst iets bij alle drie/.test(await modal(p)) && !sent(db).some(e => e.k === 'try_rate'), 'nothing goes out before the three answers');
      const note = 'Heel leuk level! 😀 Alleen de onderste stenen waren lastig te zien op mijn telefoon, en de vlinder lijkt op de bij. 🐝 Mag vaker!';
      await answer(p, { fun: 4, look: 5, hard: 2 }, note);
      t.ok(/Dank je wel/.test(await modal(p)) && /1 van de 3 klaar/.test(await modal(p)) && /Speel proeflevel 2/.test(await modal(p)), 'thanks, and the next one', await modal(p));
      await sleep(600);
      const r = sent(db).find(e => e.k === 'try_rate') || {};
      t.eq([r.id, r.rid, r.fun, r.look, r.hard, r.r, r.at, r.s > 0], ['m1', 5, 4, 5, 2, 'win', 1, true], 'the answer, with how it went');
      t.ok(Object.values(r).every(v => typeof v !== 'string' || v.length <= 40), 'every field fits the database rules (40 characters)');
      t.eq([0, 1, 2, 3, 4, 5, 6].map(i => r['m' + i] || '').join(''), note, 'the whole note, in pieces');
      // the second one: lost, again, lost, and told without winning
      await p.evaluate(() => $('#tyGo').click()); await playing(p, 's1');
      await p.evaluate(() => chalLost('clock'));
      await p.evaluate(() => $('#tyAgain').click()); await playing(p, 's1');
      await p.evaluate(() => { G.blocked = ''; gameOver(); });
      await p.evaluate(() => $('#tyTell').click());
      await answer(p, { fun: 1, look: 3, hard: 3 });
      await sleep(600);
      const l = sent(db).find(e => e.k === 'try_rate' && e.id === 's1') || {};
      t.eq([l.r, l.at, l.hard, l.m0], ['tray', 2, 3, undefined], 'a lost one can be told about too, with two tries and no note');
      t.eq(await own(p), before, 'nothing of my own changed by losing');
      // left in the middle: nothing kept, my own level still waits
      await p.evaluate(() => $('#tyGo').click()); await playing(p, 'm2');
      await p.evaluate(() => { G.st.tp = 3; $('#btnHome').click(); });
      t.ok(/2 van de 3 klaar/.test(await homeRow(p)), 'home shows how far I am', await homeRow(p));
      t.eq(await own(p), before, 'and my own level still waits where it was');
      // too hard or left: she can tell about it without winning or losing it again
      await p.evaluate(() => { document.querySelector('.home-try').click(); $('#tyTell').click(); });
      await answer(p, { fun: 2, look: 2, hard: 3 }); await sleep(600);
      t.eq(sent(db).filter(e => e.k === 'try_rate' && e.id === 'm2').map(e => e.r), ['left'], 'a level left halfway can be told about from the home screen');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'tryout: off takes it away, on again starts a new round, and a gift or heart after a test level still counts',
    async run(t, { FakeDB }) {
      const db = new FakeDB({ plays: { 'test-cfg-sanne': { a: cfg('m1,m2,m3') } } });
      const p = await t.phone({ db, day: '2026-10-07', state: STATE });
      await booted(p); await look(p);
      t.ok(await homeRow(p), 'on');
      db.set(CFG + '/b', cfg('', 0, 6)); await look(p);
      t.eq(await homeRow(p), '', 'off: gone from the home screen');
      db.set(CFG + '/c', cfg('m4,zzz', 7)); await look(p);
      t.ok(/^🧪?\s*1 proeflevel voor jou/.test(await homeRow(p)), 'a new round; a board this version does not know is left out', await homeRow(p));
      await p.evaluate(() => { closeModal(); tryStart({ id: 'm4', rid: 7, n: 1 }); }); await playing(p, 'm4');
      t.eq(await p.evaluate(() => { const n = S.stats.gifts || 0; bumpStat('gifts'); bumpStat('flips'); return [S.stats.gifts - n, S.stats.flips || 0]; }), [1, 0], 'only what playing would count is not counted');
      const quiet = await p.evaluate(() => { const pick = Pile.pickSafeLuckyTile; Pile.pickSafeLuckyTile = () => 0; maybeLucky(); Pile.pickSafeLuckyTile = pick; return !G.lucky; });
      t.ok(quiet, 'no lucky tile, that would count for my prizes');
      await p.evaluate(() => { G.tStart = performance.now() - 40000; chalWin(); });   // (the clock still runs at the last tap)
      const tried = await p.evaluate(() => tryState(7).res.m4.s);
      t.ok(tried >= 40 && tried <= 60, 'the time I really played is kept', tried);
      await answer(p, { fun: 5, look: 5, hard: 1 });
      t.ok(/Dank je wel/.test(await modal(p)) && !/Speel proeflevel/.test(await modal(p)), 'the last one: only thanks', await modal(p));
      await p.evaluate(() => $('#tyGo').click());
      t.eq([await p.evaluate(() => curScreen), await homeRow(p)], ['home', ''], 'and the button is gone');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'tryout: an answer given without internet still arrives, also when a lot is waiting',
    async run(t, { FakeDB }) {
      const db = new FakeDB({ plays: { 'test-cfg-sanne': { a: cfg('m1,m2,m3') } } });
      const p = await t.phone({ db, day: '2026-10-07', state: STATE });
      await booted(p); await look(p);
      await p.ctx.setOffline(true);
      const q = await p.evaluate(() => { closeModal(); openTryRate({ id: 'm1', rid: 5, n: 1 }); for (const k of ['fun', 'look', 'hard']) document.querySelector(`.try-row[data-k="${k}"] button`).click(); $('#tySend').click(); for (let i = 0; i < LOG.max + 20; i++) logEvt('click', { i }); return readQ().filter(e => e.k === 'try_rate').length; });
      t.eq(q, 1, 'it waits on the phone and is not pushed out');
      await p.evaluate(() => writeQ(readQ().filter(e => e.k === 'try_rate')));   // (only the answer: sending 500 taps takes long)
      await p.ctx.setOffline(false);
      await p.evaluate(() => flushLog());
      await p.waitForFunction(() => !readQ().length, null, { timeout: 40000 });
      t.eq(sent(db).filter(e => e.k === 'try_rate').map(e => e.id), ['m1'], 'and arrives once when the internet is back');
    },
  },
  {
    name: 'tryout: a player who follows grandma\'s settings has test levels of their own',
    async run(t, { FakeDB }) {
      const p = await t.phone({ db: new FakeDB(), day: '2026-10-07', state: STATE });
      t.eq(await p.evaluate(() => [withOwnSolo({ super: true, tryout: 'm1', tryoutId: 1 }, {}), withOwnSolo({ super: true }, { tryout: 'm2', tryoutId: 2 })]), [{ super: true }, { super: true, tryout: 'm2', tryoutId: 2 }], 'grandma\'s are not theirs, theirs are kept');
    },
  },
  {
    name: 'tryout: the dashboard switches it on and off for one player, gives the next three, and shows the answers',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW }), now = Date.now(), H = 36e5;
      const rate = (id, more) => ({ k: 'try_rate', t: now - H, id, rid: 1, fun: 4, look: 2, hard: 3, r: 'tray', s: 95, at: 2, ...more });
      const db = new FakeDB({ scores: { pSanne: { name: 'Sanne', level: 12, t: now }, pDaan: { name: 'Daan', level: 30, t: now - H } },
        plays: { pSanne: { a: { k: 'open', t: now - 2 * H, name: 'Sanne' }, b: rate('m1', { m0: 'Mooi <b>bord</b>, ', m1: 'maar lastig' }), c: rate('m2', { r: 'win', hard: 1 }) }, pDaan: { a: { k: 'open', t: now - H, name: 'Daan' } } } });
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
      await ctx.addInitScript(() => { window.__fbKey = ''; localStorage.setItem('dash.tryoutOpen', 'true'); });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
      const box = () => p.locator('#tryoutBox').innerText().then(s => s.replace(/\s+/g, ' '));
      const written = pid => Object.values(db.get('plays/cfg-' + pid) || {}).sort((a, b) => a.t - b.t);
      try {
        await p.goto(site.url + 'dash/?instellingen=1#pSanne');
        await p.waitForSelector('.ty-a', { timeout: 15000 });
        const s = await box();
        t.ok(s.includes('“Mooi <b>bord</b>, maar lastig”') || s.includes('Mooi <b>bord</b>, maar lastig'), 'the note in one piece, as plain text', s);
        t.ok(/Leuk ★★★★☆ · Mooi ★★☆☆☆ · Moeilijk: te moeilijk/.test(s) && /niet gehaald \(bakje vol\) · 2× geprobeerd/.test(s) && /gehaald in 1:35/.test(s), 'the points and how it went', s);
        t.eq(await p.locator('.ty-a .ty-pic').count(), 2, 'with a picture of the board');
        t.eq(await p.evaluate(() => TRYOUT_BOARDS.filter(b => Tryout.boardName(b.id) === b.id).map(b => b.id)), [], 'every board has a name');
        await p.selectOption('#tyWho', 'pSanne');
        await p.click('#tyOn');
        await p.waitForSelector('[data-ty-off="pSanne"]');
        t.eq(written('pSanne').map(e => [e.k, e.tryout, e.tryoutId > 0]), [['cfg', 'm3,m4,m5', true]], 'the next three she has not told about');
        t.eq(written('pDaan'), [], 'and nobody else');
        t.ok(/nog niet begonnen/.test(await box()), 'she stands under "Staat aan"');
        t.eq(await p.locator('#tyOn').innerText(), 'Vervang door deze', 'switching on again replaces them');
        t.eq(await p.evaluate(() => Tryout.next('pSanne', 'main')), ['m6', 'm7', 'm8'], 'replacing gives other boards than the ones she has now');
        // she plays one: the count follows
        const rid = written('pSanne')[0].tryoutId;
        await p.evaluate(e => { PLAYS.pSanne.z = e; Tryout.render(true); }, rate('m3', { t: now, rid }));
        t.ok(/1 van 3 beoordeeld/.test(await box()), 'how far she is', await box());
        await p.selectOption('#tyWho', 'pDaan'); await p.selectOption('#tySet', 'steep'); await p.click('#tyOn');
        await p.waitForSelector('[data-ty-off="pDaan"]');
        t.eq(written('pDaan')[0].tryout, 's1,s2,s3', 'steep boards for another');
        await p.click('[data-ty-off="pSanne"]');
        await p.waitForFunction(() => !document.querySelector('[data-ty-off="pSanne"]'));
        t.eq(written('pSanne').pop().tryout, '', 'off');
        t.ok(await p.evaluate(() => !!document.querySelector('[data-ty-off="pDaan"]')), 'the other stays on');
        await p.setViewportSize({ width: 390, height: 844 });
        t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits a phone');
        if (process.env.SHOTS) { await p.locator('#tryoutBox').screenshot({ path: process.env.SHOTS + '/dash-phone.png' }); await p.setViewportSize({ width: 1280, height: 1000 }); await p.locator('#tryoutBox').screenshot({ path: process.env.SHOTS + '/dash.png' }); }
        t.eq(errors, [], 'no page errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'tryout: only the owner sees the switch on the dashboard',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW }), now = Date.now();
      const db = new FakeDB({ scores: { pSanne: { name: 'Sanne', level: 12, t: now } }, plays: { pSanne: { a: { k: 'open', t: now - 6e4, name: 'Sanne' } } } });
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
      await ctx.addInitScript(() => { window.__fbKey = 'test-key'; });   // (with the login on, as on the real page)
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      await ctx.route(u => u.hostname === 'www.gstatic.com', r => r.abort());
      const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
      const look = admin => p.evaluate(a => { DashAuth.admin = () => a; Tryout.render(true); const el = document.querySelector('#tryoutBox'); return [el.checkVisibility(), !!el.querySelector('#tyOn')]; }, admin);
      try {
        await p.goto(site.url + 'dash/?instellingen=1#pSanne');
        await p.waitForFunction(() => typeof Tryout !== 'undefined' && players().length > 0, null, { timeout: 15000 });
        t.eq(await look(false), [false, false], 'a visitor sees nothing of it');
        t.eq(await look(true), [true, true], 'the owner sees the switch');
        t.eq((await look(false))[0], false, 'gone again without the login');
        t.eq(errors, [], 'no errors on the dashboard');
      } finally { await ctx.close(); site.close(); }
    },
  },
];
