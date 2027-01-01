/* The family dashboard (site/dash): stuck alert, heart from the PC, new events, the filters of Alle levels and Live verloop. */
'use strict';
const path = require('path');

function fixture() {
  const now = Date.now(), min = 60e3;
  let n = 0;
  const ev = (pid, mAgo, e) => [pid, '-e' + String(++n).padStart(4, '0'), { t: now - mAgo * min, v: '1.14', dev: 'android', ses: 's1', ...e }];
  const rows = [
    ev('pOma', 300, { k: 'open', lv: 11, name: 'OmaFenny' }),
    ev('pOma', 299, { k: 'start', lv: 11, at: 1, n: 72 }),
    ev('pOma', 290, { k: 'end', r: 'win', lv: 11, at: 1, n: 72, left: 0, dur: 0, tp: 0, st: 3, sc: 1200 }),   // the old 0-second bug
    ev('pOma', 60, { k: 'start', lv: 12, at: 1, n: 72 }),
    ev('pOma', 55, { k: 'rescue', lv: 12, at: 1, s: 180, left: 30 }),
    ev('pOma', 50, { k: 'end', r: 'stuck', lv: 12, at: 1, n: 72, left: 6, dur: 420, tp: 80, rb: 1, tm: 4 }),
    ev('pOma', 45, { k: 'adapt', from: 0, to: 1, rate: 40, n: 10, lv: 12 }),
    ev('pOma', 40, { k: 'start', lv: 12, at: 2, n: 72, ez: 1.5, ad: 1 }),
    ev('pOma', 30, { k: 'err', msg: 'test error', w: 'board.js:12', lv: 12 }),
    ev('pOma', 20, { k: 'end', r: 'stuck', lv: 12, at: 2, n: 72, left: 20, dur: 300, tp: 60, tm: 4 }),
    ev('pDen', 100, { k: 'open', lv: 26, name: 'Daan' }),
    ev('pDen', 99, { k: 'start', lv: 26, at: 1, n: 80 }),
    ev('pDen', 90, { k: 'end', r: 'win', lv: 26, at: 1, n: 80, left: 0, dur: 170, tp: 100, st: 3, sc: 1500 }),
    ev('pDen', 600, { k: 'start', lv: 27, at: 1, n: 84 }),                 // started in the morning, paused,
    ev('pDen', 598, { k: 'pause', lv: 27, at: 1, left: 68, s: 82 }),
    ev('pDen', 30, { k: 'start', lv: 27, at: 1, n: 84, res: true }),       // and continued in the evening
  ];
  const plays = {};
  for (const [pid, id, e] of rows) (plays[pid] = plays[pid] || {})[id] = e;
  return { plays, scores: { pOma: { name: 'OmaFenny', avatar: '👵', level: 12, points: 12000, t: now }, pDen: { name: 'Daan', avatar: '😊', level: 27, points: 40000, t: now } } };
}

module.exports = [
  {
    name: 'dashboard: leaderboard shows online and last seen, respects hiding and expires heartbeats',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now(), minute = 60000;
      const scores = {
        pOnline: { name: 'Online speler', level: 10, online: now, t: now - 10 * minute },
        pLegacy: { name: 'Oudere app', level: 9 },
        pOffline: { name: 'Weggegaan', level: 8, online: 0 },
        pStale: { name: 'Verlopen', level: 7, online: now - 90000 },
        pHidden: { name: 'Verborgen', level: 6, online: now - 2000 },
        pUnknown: { name: 'Onbekend', level: 5 },
        pScore: { name: 'Alleen score', level: 4, t: now - minute },
        pOldHidden: { name: 'Oud verborgen', level: 3 },
      };
      const plays = {
        pOnline: { a: { k: 'open', t: now - 10 * minute } },
        pLegacy: { a: { k: 'start', t: now - minute } },
        pOffline: { a: { k: 'start', t: now - minute } },
        pStale: { a: { k: 'start', t: now - minute } },
        pHidden: { a: { k: 'open', t: now - 2 * minute }, b: { k: 'hide', t: now - 1000 } },
        pOldHidden: { a: { k: 'open', t: now - 2 * minute }, b: { k: 'hide', t: now - minute }, c: { k: 'err', t: now - 1000 } },
      };
      const ctx = await browser.newContext({ viewport: { width: 2048, height: 1000 } });
      await ctx.addInitScript(value => { window.__presenceNow = value; Date.now = () => window.__presenceNow; }, now);
      const db = new FakeDB({ scores, plays });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage();
      const status = name => p.locator(`#ranking a[href="#${Object.keys(scores).find(id => scores[id].name === name)}"]`).locator('..').locator('.ranking-status');
      try {
        await p.goto(site.url + 'dash/#pOnline');
        await p.waitForFunction(() => !!PLAYS.pLegacy);
        t.eq(await status('Online speler').innerText(), 'Online', 'fresh heartbeat is online despite an older play log');
        t.eq(await status('Oudere app').innerText(), 'Online', 'recent foreground activity supports older apps');
        for (const name of ['Weggegaan', 'Verlopen', 'Verborgen', 'Alleen score', 'Oud verborgen']) {
          t.ok((await status(name).innerText()).startsWith('Laatst gezien '), name + ' is offline');
          t.eq(await status(name).evaluate(el => el.classList.contains('online')), false, name + ' has no green online label');
        }
        t.eq(await status('Onbekend').innerText(), 'Laatst gezien onbekend', 'missing activity does not invent a last-seen time');
        t.eq(await p.locator('#live').evaluate(el => el.classList.contains('on')), true, 'selected player header agrees with online status');
        await p.evaluate(() => { window.__presenceNow += 90000; render(); });
        t.ok((await status('Online speler').innerText()).startsWith('Laatst gezien '), 'heartbeat expires at ninety seconds');
        t.eq(await p.locator('#live').evaluate(el => el.classList.contains('on')), false, 'header also goes offline');
        await p.evaluate(() => { SCORES.pOffline.online = Date.now(); renderRanking(); });
        t.eq(await status('Weggegaan').innerText(), 'Online', 'a new foreground heartbeat restores online status');
        await p.setViewportSize({ width: 390, height: 844 });
        t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'status wraps without making mobile page wider');
        t.eq(db.log.filter(e => e.m !== 'GET').length, 0, 'viewing presence writes nothing to the database');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'dashboard: compact leaderboard ranks by level, shares ties and follows live progress',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const f = fixture();
      f.scores.pOma.points = 999999;
      f.scores.pAnna = { name: 'Anna <3', avatar: '🌷', level: 27, points: 1 };
      f.scores['test-hidden'] = { name: 'Test', level: 999, points: 9999999 };
      f.scores.pmuxw2uqkzcnbgx = { name: 'Renamed test account', level: 999, points: 9999999 };
      f.scores.pNamedTest = { name: 'omajongTest', level: 999, points: 9999999 };
      f.plays.pLog = { a: { k: 'open', name: 'Logspeler', lv: 15, t: Date.now() }, b: { k: 'start', m: 'd', lv: 999, t: Date.now() + 1 } };
      f.plays.pPreview = { a: { k: 'open', name: 'X', lv: 999, t: Date.now() } };
      f.plays['msg-pOma'] = { a: { k: 'msg', name: 'Message', lv: 999, t: Date.now() } };
      f.plays['cfg-pOma'] = { a: { k: 'cfg', name: 'Settings', lv: 999, t: Date.now() } };
      f.plays['gift-pOma'] = { a: { k: 'shop_gift', name: 'Gift', lv: 999, t: Date.now() } };
      f.plays['test-gift-pOma'] = { a: { k: 'shop_gift', name: 'TestGift', lv: 999, t: Date.now() } };
      const db = new FakeDB(f);
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      const rows = () => p.locator('#ranking tbody tr').evaluateAll(rs => rs.map(r => [...r.cells].slice(0, 3).map(c => (c.querySelector('a') || c).textContent.trim())));
      try {
        await p.goto(site.url + 'dash/#pOma');
        await p.waitForFunction(() => [...document.querySelectorAll('#ranking tbody tr')].some(r => r.textContent.includes('Logspeler')));
        t.eq(await p.locator('#fcScore, #fcTitle').count(), 0, 'retired forecast scorecard is absent');
        t.eq(db.log.filter(e => e.p === 'forecasts').length, 0, 'dashboard does not request the retired scorecard feed');
        t.eq(await p.locator('#who option[value="pPreview"]').count(), 0, 'leaked X preview is hidden from the picker');
        t.eq(await p.locator('#who option[value="gift-pOma"], #who option[value="test-gift-pOma"]').count(), 0, 'gift queues are excluded from the picker');
        t.eq(await rows(), [['1', '🌷 Anna <3', '27'], ['1', '😊 Daan', '27'], ['3', '🙂 Logspeler', '15'], ['4', '👵 OmaFenny', '12']], 'levels rank above points, ties share places, logs work without scores and daily/message/settings/gift/test entries are excluded');
        await p.locator('#ranking a').filter({ hasText: 'Anna <3' }).click();
        t.eq(await p.locator('#name').textContent(), 'Anna <3', 'click opens that player');
        t.eq(await p.locator('#who').inputValue(), 'pAnna', 'picker follows the clicked player');
        t.eq(await p.locator('#ranking .selected a').getAttribute('aria-current'), 'true', 'selected player highlighted accessibly');
        t.ok(await p.locator('#ranking').evaluate(el => el.scrollWidth <= el.clientWidth), 'compact ranking fits mobile width');
        db.set('plays/pOma/-rankWin', { k: 'end', r: 'win', lv: 30, t: Date.now() + 2 });
        await p.waitForFunction(() => document.querySelector('#ranking tbody tr').textContent.includes('OmaFenny'), null, { timeout: 10000 });
        t.eq((await rows())[0], ['1', '👵 OmaFenny', '31'], 'live win updates ranking before score refresh');
        db.set('scores/pAnna/level', 40);
        await p.evaluate(async () => { await loadScores(); render(); });
        t.eq((await rows())[0], ['1', '🌷 Anna <3', '40'], 'score refresh updates ranking');
        await p.evaluate(() => { PLAYS = {}; SCORES = {}; sel = null; render(); });
        t.eq(await p.locator('#ranking').innerText(), 'Nog geen spelers', 'empty leaderboard renders without a selected player');
        t.eq(errs, [], 'no dashboard errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'dashboard: signed out it says so and that nothing is gone, and a lost connection stays a lost connection',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const db = new FakeDB(fixture()); let answer = 401;
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await ctx.route(u => u.hostname === 'www.gstatic.com', r => r.abort());
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => !answer ? db.handle(r)
        : r.fulfill({ status: answer, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"error":"Permission denied"}' }));
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      const says = async () => [await p.locator('#liveTxt').innerText(), await p.locator('#notice').innerText()];
      const settled = () => p.waitForFunction(() => !/verbinden/.test(document.querySelector('#liveTxt').textContent));
      try {
        await p.goto(site.url + 'dash/#pOma'); await settled();
        let [state, note] = await says();
        t.eq([state, await p.locator('#name').innerText()], ['niet ingelogd', 'Log eerst in'], 'refused by the database: it says signed out, not connection lost');
        t.ok(/Er is niets kwijt/.test(note) && /Inloggen met Google/.test(note), 'nothing is gone, and what to press', note);
        await p.evaluate(() => render());
        t.eq((await says())[1], note, 'and it stays when the page draws itself again');
        answer = 0; await p.evaluate(() => tick()); await p.waitForFunction(() => /OmaFenny/.test(document.querySelector('#ranking').innerText));
        t.ok(!/niet ingelogd/.test((await says()).join(' ')), 'signed in: the note is gone', (await says()).join(' | '));
        answer = 503; await p.evaluate(() => catchUp()); [state, note] = await says();
        t.eq([state, /ingelogd/.test(note)], ['verbinding kwijt, opnieuw…', false], 'a database that is down is still a lost connection');
        t.eq(errs, [], 'no dashboard errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'dashboard: stuck alert, heart from the PC and new events',
    async run(t, { serve, FakeDB, browser, sleep, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });   // the dashboard uses the game's rules.js
      const db = new FakeDB(fixture());
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
      await ctx.addInitScript(() => {
        window.__notes = [];
        window.Notification = class { constructor(title, o) { window.__notes.push(title); } close() { } static requestPermission() { return Promise.resolve('granted'); } };
        window.Notification.permission = 'granted';
      });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      try {
        await p.goto(site.url + 'dash/'); await p.waitForFunction(() => /OmaFenny/.test((document.querySelector('#alerts') || {}).innerText), null, { timeout: 30000 }); await sleep(500);
        const txt = s => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', s);
        const alert = await txt('#alerts');
        t.ok(/OmaFenny/.test(alert) && /level 12/.test(alert) && /2× niet gelukt/.test(alert) && /nog 6 stenen/.test(alert), 'stuck alert', alert);
        t.ok(!/makkelijker/.test(alert), 'no promise of an easier next try any more', alert);
        t.ok(!/Daan/.test(alert), 'no alert for Daan');
        t.eq(await p.locator('#alerts :is(button, input, select)').count(), 0, 'the message about who is stuck sends nothing');
        t.ok(await p.evaluate(() => document.querySelector('#heartTop').getBoundingClientRect().bottom <= document.querySelector('#alerts').getBoundingClientRect().top), 'it stands under Hartje sturen');
        await p.locator('#alerts a', { hasText: 'OmaFenny' }).click();
        t.eq(await p.evaluate(() => sel), 'pOma', 'her name opens her page');
        t.ok((await p.evaluate(() => document.title)).startsWith('(1) '), 'tab title shows it');
        t.eq(await p.evaluate(() => window.__notes.length), 0, 'no notification for what was already there');
        await p.evaluate(() => { document.getElementById('kpiAll').open = true; });   // the totals stand behind the button "Alle totalen"
        const kpi = await txt('#kpis');
        t.ok(/4 vakjes vol\s*67%/.test(kpi), 'stuck rate KPI', kpi);
        t.ok(/Tijd per level\s*–/.test(kpi), 'the 0-second win does not count as a time', kpi);
        t.ok(/Totaal gespeeld\s*12:00/.test(kpi) && /per speeldag/.test(kpi), 'all-time play time (420 s + 300 s of tries)', kpi);
        t.ok(!/Moeilijkheid/.test(kpi), 'no difficulty step tile any more', kpi);
        const tbl = await txt('#tbl'), feed = await txt('#feed');
        // a sunny-route level (z: 1, its own numbers from 1) is named apart from the steep level with the same number
        const sun = await p.evaluate(() => ({ z: lvlName({ lv: 3, z: 1 }), l: lvlName({ lv: 3 }), same: Plays.levelKey({ lv: 3, z: 1 }) === Plays.levelKey({ lv: 3 }) }));
        t.ok(sun.z === 'Zonnig level 3' && sun.l === 'Level 3' && !sun.same, 'sunny levels are marked on the dashboard', sun);
        // a try in the main game (ml, no lv): counts for the day, stands in no list of levels
        const main = await p.evaluate(() => { const x = { t: Date.now(), ml: 7 }, a = analyse([{ k: 'start', ...x }, { k: 'hint', ...x }, { k: 'end', r: 'win', dur: 60, st: 3, ...x }]); return [a.levels.length, [...a.days.values()][0].wins, lvlName(x), lvlName({ k: 'clock', lv: 85, z: 0, ml: 5 })]; });
        t.eq(main, [0, 1, 'Hoofdspel 7', 'Level 85'], 'the main game is no sunny or steep level, and ml beside a lv is what an old game had left on the clock');
        t.ok(await p.evaluate(() => !document.querySelector('#circlesAdmin').hidden), 'the families panel is there for the tab Beheer');
        const when = await p.evaluate(() => { const l = analyse(events('pDen')).levels; return { order: l.sort((a, b) => b.last - a.last).map(x => x.lv), ago: Math.round((Date.now() - l.find(x => x.lv === 27).last) / 60e3) }; });
        t.ok(when.order[0] === 27 && when.ago >= 29 && when.ago <= 32, 'a level continued later shows when it was last played (not when it was first started)', when);
        t.ok(/«/.test(tbl) && /6 over/.test(tbl), 'table shows the rescue and the closest try', tbl.slice(0, 300));
        t.ok(/Stenen teruggelegd/.test(feed) && /tijd onbekend/.test(feed) && /Foutje in de app: test error/.test(feed), 'feed shows the new events', feed.slice(0, 600));
        // send a heart from the PC as a player
        await p.evaluate(() => { const s = document.querySelector('#heartTop select'); s.value = 'pDen'; s.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('#heartTop .hmsg').value = 'Goed bezig oma, wie haalt level 13 eerst? 😉'; document.querySelector('#heartTop [data-heart]').click(); });
        await sleep(800);
        const h = db.get('hearts/pOma/pDen');
        t.ok(h && h.name === 'Daan' && h.t > 0, 'heart written to the database', h);
        t.ok(/verstuurd/.test(await txt('#heartTop')), 'shows it was sent');
        const msgs = Object.values(db.get('plays/msg-pOma') || {});
        t.ok(msgs.length === 1 && msgs[0].from === 'pDen' && msgs[0].t === h.t && [msgs[0].m0, msgs[0].m1, msgs[0].m2].join('') === 'Goed bezig oma, wie haalt level 13 eerst? 😉' && [msgs[0].m0, msgs[0].m1].every(x => x.length <= 40), 'message stored in pieces of at most 40', msgs);
        t.ok(/met berichtje/.test(await txt('#heartTop')), 'says it went with a message');
        await sleep(5000);
        t.ok(/Bericht van Daan: “Goed bezig oma/.test(await txt('#feed')), 'message in her feed');
        t.ok(!(await p.evaluate(() => [...document.querySelectorAll('#who option')].map(o => o.value))).some(v => v.startsWith('msg-')), 'the messages are not a player in the list');
        db.set('hearts/pOma/pDen', { name: 'Daan', t: -h.t });       // Oma's app marks it seen
        await p.evaluate(() => checkHeartsSeen()); await sleep(500);
        t.ok(/gezien/.test(await txt('#heartTop')), 'shows it was seen');
        // that player fails twice too: a new alert, with a notification
        const now = Date.now();
        db.set('plays/pDen/-x1', { k: 'end', r: 'stuck', lv: 27, at: 1, n: 80, left: 10, dur: 100, tp: 50, t: now, v: '1.14' });
        db.set('plays/pDen/-x2', { k: 'end', r: 'restart', lv: 27, at: 2, n: 80, left: 70, dur: 20, tp: 5, t: now + 1, v: '1.14' });
        // and Oma wins her level: her alert goes away
        db.set('plays/pOma/-x3', { k: 'end', r: 'win', lv: 12, at: 3, n: 72, left: 0, dur: 250, tp: 70, st: 3, sc: 1100, t: now + 2, v: '1.14' });
        await sleep(5000);   // the live stream reconnects and brings the new data
        const a2 = await txt('#alerts');
        t.ok(/Daan · level 27/.test(a2) && !/OmaFenny/.test(a2), 'alerts follow the live data', a2);
        t.ok((await p.evaluate(() => window.__notes)).some(n => /Daan heeft het moeilijk/.test(n)), 'notification for the new alert');
        db.set('plays/pDen/-x4', { k: 'end', r: 'win', lv: 27, at: 3, n: 80, left: 0, dur: 90, tp: 40, st: 3, t: now + 3, v: '1.14' });
        await p.waitForFunction(() => !document.querySelector('#alerts').innerText, null, { timeout: 15000 });
        t.ok(await p.locator('#alerts').isHidden(), 'nobody stuck: no empty box');
        t.eq(errs, [], 'no errors on the dashboard');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'dashboard: Alle levels and Live verloop can be filtered and searched; a level link still finds a filtered-out level',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW }), f = fixture(), now = Date.now();
      Object.assign(f.plays.pOma, {
        z1: { k: 'start', lv: 5, z: 1, at: 1, n: 48, t: now - 9e5 }, z2: { k: 'end', r: 'win', lv: 5, z: 1, at: 1, n: 48, left: 0, dur: 90, st: 3, t: now - 8e5 },
        h1: { k: 'hint', lv: 11, at: 1, t: now - 295 * 6e4 },
      });
      const db = new FakeDB(f), ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const rows = () => p.locator('#tbl tbody tr').evaluateAll(els => els.map(e => e.id.slice(4)).sort());
      const feed = () => p.locator('#feed').innerText(), count = () => p.locator('#levelsCount').innerText();
      try {
        await p.goto(site.url + 'dash/#pOma'); await p.waitForSelector('#lvl-Z5');
        t.eq([await rows(), await count()], [['L11', 'L12', 'Z5'], '3'], 'every level without a filter');
        for (const [filter, want] of [['sun', ['Z5']], ['stuck', ['L12']], ['help', ['L11', 'L12']]]) {
          await p.locator(`[data-lv-filter="${filter}"]`).click();
          t.eq([await rows(), await count()], [want, want.length + ' / 3'], 'the filter ' + filter);
        }
        await p.locator('[data-lv-filter="all"]').click(); await p.locator('#levelSearch').fill('12');
        t.eq(await rows(), ['L12'], 'search on a number');
        await p.evaluate(() => { document.getElementById('kpiAll').open = true; });   // the totals stand behind the button "Alle totalen"
        await p.locator('#kpis a[data-lvl="L11"]').click();
        t.ok(await p.locator('#lvl-L11').evaluate(e => e.classList.contains('flash')), 'a level under Hulp gebruikt opens its row, also when the search had hidden it');
        t.eq([await rows(), await p.locator('#levelSearch').inputValue()], [['L11', 'L12', 'Z5'], ''], 'and the search is cleared');
        t.ok(/Stenen teruggelegd/.test(await feed()) && /App geopend/.test(await feed()), 'the feed shows everything', await feed());
        await p.locator('[data-feed-filter="help"]').click();
        t.ok(/Stenen teruggelegd/.test(await feed()) && !/App geopend/.test(await feed()), 'only help and shop', await feed());
        await p.locator('[data-feed-filter="msg"]').click();
        t.ok(/Nog niets gebeurd/.test(await feed()), 'a filter without lines says so', await feed());
        t.eq(errs, [], 'no page errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    // the owner's order of 2026-12-23: Spelen and Instellingen are about one player, Beheer about everyone
    name: 'dashboard: three tabs; Beheer counts what waits, links open the right tab, and what must be seen is on every tab',
    async run(t, { serve, FakeDB, browser, sleep, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW }), f = fixture(), now = Date.now();
      Object.assign(f, { reports: { r1: { by: 'pOma', about: 'pDen', what: 'name', t: now }, r2: { by: 'pOma', about: 'pDen', what: 'name', t: now, done: true } }, deletions: { pDen: now - 864e5 } });
      f.scores.pQuiet = { name: 'Stil', avatar: '🌷', level: 2, t: now };
      const db = new FakeDB(f), ctx = await browser.newContext({ viewport: { width: 392, height: 785 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      await ctx.addInitScript(() => { window.__fbKey = ''; });   // (no sign-in here: the admin's boxes show)
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      const seen = () => p.evaluate(() => ['#kpis', '#ranking', '#layoutEdit', '#cfgBox', '#tryoutBox', '#levelLockBox', '#circlesAdmin', '#who'].filter(x => document.querySelector(x).checkVisibility()));
      const PLAY = ['#kpis', '#ranking', '#layoutEdit', '#who'], SET = ['#cfgBox', '#tryoutBox', '#who'], ADMIN = ['#levelLockBox', '#circlesAdmin'];
      try {
        await p.goto(site.url + 'dash/#pQuiet'); await p.waitForSelector('#cnt-admin:not([hidden])', { state: 'visible' }); await sleep(500);
        t.eq([await seen(), await p.innerText('#cnt-admin')], [PLAY, '2'], 'it opens on Spelen; Beheer counts one open report and one request');
        for (const [tab, want] of [['settings', SET], ['admin', ADMIN], ['play', PLAY]]) {
          await p.click(`#tabs [data-tab="${tab}"]`); t.eq(await seen(), want, 'the tab ' + tab);
          t.ok(await p.isVisible('#notice .warnbox'), 'a message about missing data is on the tab ' + tab);
          for (const width of [1280, 392, 320]) { await p.setViewportSize({ width, height: 785 });
            t.eq(await p.evaluate(() => [document.documentElement.scrollWidth, ...[...document.querySelectorAll('button, select, summary, .btn')].filter(b => b.checkVisibility() && b.offsetHeight < 44).map(b => b.className + b.offsetHeight)]), [width], `${tab} at ${width}: as wide as the screen, every button big enough`); }
        }
        for (const [q, want] of [['?kringen=1', ADMIN], ['?beheer=1', ADMIN], ['?instellingen=1', SET]]) { await p.goto(site.url + 'dash/' + q + '#pDen'); await sleep(900); t.eq(await seen(), want, 'the link ' + q); }
        t.ok((await p.innerText('#cfgBox h2')).includes('Daan'), 'with the player of the link');
        // an own arrangement from before: Kringen was a card that could be taken away
        await p.evaluate(() => localStorage.setItem('omamj.dashboard.layout.v2', JSON.stringify({ version: 2, custom: true, cards: [{ id: 'circles', span: 12, height: 0, deleted: true }, { id: 'ranking', span: 6, height: 0, deleted: false }] })));
        await p.goto(site.url + 'dash/?beheer=1'); await p.reload(); await sleep(900); t.eq(await seen(), ADMIN, 'an old arrangement without Kringen does not empty Beheer');
        await p.click('#tabs [data-tab="play"]'); t.eq(await seen(), PLAY, 'and Spelen keeps its own arrangement');
        t.eq(await p.evaluate(() => /[?]/.test(location.href)), false, 'the address follows the tab');
        t.eq(errs, [], 'no page errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    // owner, 2026-12-30: "Exact sending should be able to be seen"
    name: 'dashboard: the admin sees under a player when every reminder was sent, to the second, and nobody else does',
    async run(t, { serve, FakeDB, browser, sleep, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW }), f = fixture();
      f.pushLog = { pDen: [{ t: Date.UTC(2026, 11, 30, 7, 33, 9), k: 'day', r: 'wait' }, { t: Date.UTC(2026, 11, 30, 8, 0, 4), k: 'day', r: 'ok' }] };
      const db = new FakeDB(f), ctx = await browser.newContext({ viewport: { width: 392, height: 785 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const rows = () => p.evaluate(() => [...document.querySelectorAll('#cfgBox .cfg')].map(x => x.innerText).filter(x => /dagpuzzel · /.test(x)));
      try {
        await p.goto(site.url + 'dash/?instellingen=1#pDen'); await p.waitForSelector('#cfgBox .sw', { state: 'attached', timeout: 30000 }); await sleep(400);
        t.eq([await rows(), db.log.some(l => /pushLog/.test(l.p))], [[], false], 'not the admin: nothing shown and nothing asked');
        await p.evaluate(() => { DashAuth.admin = () => true; renderCfg(); }); await sleep(600);
        const got = await rows();
        t.eq(got.length, 2, 'both moments', got);
        t.ok(/09:00:04/.test(got[0]) && /dagpuzzel · verstuurd/.test(got[0]), 'the newest first: sent, in our own time and to the second', got);
        t.ok(/08:33:09/.test(got[1]) && /bewaard/.test(got[1]), 'and that it was kept first', got);
        t.eq(await p.evaluate(() => document.documentElement.scrollWidth), 392, 'nothing sticks out on a phone');
        if (process.env.SHOT) await p.locator('#cfgBox').screenshot({ path: process.env.SHOT });
        // again with another answer of the database
        const again = async list => {
          await p.route(u => /\/pushLog\//.test(u.pathname), r => list === null ? r.fulfill({ status: 401, body: '{"error":"Permission denied"}' }) : r.fulfill({ json: list }));
          await p.evaluate(() => { for (const k of Object.keys(NOTICES)) delete NOTICES[k]; renderCfg(); }); await sleep(600);
          const text = await p.locator('#cfgBox').innerText(); await p.unrouteAll(); return text;
        };
        t.ok(/nog geen seintjes/i.test(await again([])), 'nothing sent yet: it says so');
        t.ok(/niet te lezen/i.test(await again(null)), 'the list could not be read: that is not the same as nothing sent');
        await again(Array.from({ length: 60 }, (_, i) => ({ t: Date.UTC(2026, 11, 30, 8, i), k: 'day', r: 'ok', ...(i === 59 ? { r: 'over', n: 3 } : {}) })));
        const all = await rows();
        t.eq(all.length, 60, 'everything the server keeps is shown'); t.ok(/3 keer/.test(all[0]), 'and how many it was about', all[0]);
        t.eq(errs, [], 'no page errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'dashboard: her own levels and always-PERFECT are the switches per player; old settings of deleted parts do not break it',
    async run(t, { serve, FakeDB, browser, sleep, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const f = fixture();
      f.plays['cfg-pDen'] = { a: { k: 'cfg', t: 1, adapt: true, rescue: true, nudge: true, gentle: true, retry: true, super: false } };   // a player with old settings of deleted parts only
      f.scores.pRash = { name: 'Rosita', avatar: '🌷', level: 5, points: 500, t: Date.now() };   // nothing switched on
      const db = new FakeDB(f);
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 1100 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      try {
        await p.goto(site.url + 'dash/#pOma'); await p.waitForSelector('#cfgBox .sw', { state: 'attached', timeout: 30000 }); await sleep(500);
        const sw = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#cfgBox .sw')].map(b => [b.dataset.k, b.textContent])));
        t.eq(await p.evaluate(() => document.querySelector('#cfgBox details').open), true, 'grandma: settings open');
        const oma = await sw();
        t.eq(oma, { levels: 'Aan', perfect: 'Uit', clock: 'Aan', dev: 'Uit' }, 'a player called Oma: her own levels on by her name; always PERFECT is not given by a name (grandma herself and a 70+ player have it); the developer switch is off for everyone until it is set');
        t.ok(await p.evaluate(() => document.querySelector('#cfgBox').innerText.includes('Zonnige route als hoofdknop')), 'with its label');
        t.ok(!(await p.evaluate(() => [...document.querySelectorAll('#who option')].some(o => o.value.startsWith('cfg-')))), 'settings are not a player in the list');
        await p.evaluate(() => document.querySelector('#cfgBox .sw[data-k="levels"]').click()); await sleep(400);
        const post = db.log.find(l => l.m === 'POST' && /plays\/cfg-pOma/.test(l.p));
        t.ok(post && post.body.k === 'cfg' && post.body.levels === false && Object.keys(post.body).length === 3, 'switched off for her: only that is saved', post);
        await p.evaluate(() => document.querySelector('#cfgBox .sw[data-k="perfect"]').click()); await sleep(400);
        const post2 = db.log.filter(l => l.m === 'POST' && /plays\/cfg-pOma/.test(l.p)).pop();
        t.ok(post2 && post2.body.perfect === true && Object.keys(post2.body).length === 3, 'always PERFECT switched on for her by hand: only that is saved', post2);
        t.eq(await p.evaluate(() => [partOn('perfect', GRANDMA.pids[0], '', {}), partOn('perfect', GRANDMA.pids[0], '', { perfect: false })]), [true, false], 'grandma herself has it, and it can be switched off for a grandma who wants to earn it');
        await p.evaluate(() => { document.querySelector('#who').value = 'pDen'; document.querySelector('#who').dispatchEvent(new Event('change')); }); await sleep(400);
        t.eq(await sw(), { levels: 'Uit', perfect: 'Uit', clock: 'Uit', dev: 'Uit' }, 'Daan: old part settings are ignored, all switches off');
        // the developer switch (the level 999 set for the figure) is set per player only, and saves only itself
        await p.evaluate(() => document.querySelector('#cfgBox .sw[data-k="dev"]').click()); await sleep(400);
        const post3 = db.log.filter(l => l.m === 'POST' && /plays\/cfg-pDen/.test(l.p)).pop();
        t.ok(post3 && post3.body.dev === true, 'Ontwikkelaar switched on for this player', post3);
        t.eq(await p.evaluate(() => [partOn('dev', 'pDen', 'Daan', { dev: true }), partOn('dev', 'pDen', 'Daan', {}), partOn('dev', GRANDMA.pids[0], 'Oma', {})]), [true, false, false], 'on only by a player\'s own setting, never by a name or for grandma');
        // the settings are the whole tab: open for everyone, also with nothing switched on
        await p.evaluate(() => { document.querySelector('#who').value = 'pRash'; document.querySelector('#who').dispatchEvent(new Event('change')); }); await sleep(400);
        t.eq(await p.evaluate(() => [document.querySelector('#cfgBox details').open, document.querySelector('#cfgBox summary').innerText.includes('alles uit')]), [true, true], 'nothing switched on: open too');
        await p.evaluate(() => document.querySelector('#cfgBox summary').click()); await sleep(200);
        await p.evaluate(() => { render(); }); await sleep(200);
        t.eq(await p.evaluate(() => document.querySelector('#cfgBox details').open), false, 'closed by hand: new data does not open it again');
        t.eq(errs, [], 'no errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    // owner, 2026-12-18, on 1.0.3: "I cannot wear the 999 stuff as developer in the new update". The test account follows
    // grandma's settings (GRANDMA.like): all its switches were greyed out and saved into grandma's record, so "Ontwikkelaar"
    // could not be set for it (and grandma's would have counted for it)
    name: 'dashboard: the developer switch is each player\'s own, also for the test account that follows grandma\'s settings',
    async run(t, { serve, FakeDB, browser, sleep, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const f = fixture(), LIKE = 'pmuxw2uqkzcnbgx', GM = 'pmuy4wmdp17hbws';
      f.scores[LIKE] = { name: 'OmajongTEST', avatar: '🧪', level: 350, points: 10, t: Date.now() };
      f.scores[GM] = { name: 'Oma', avatar: '👵', level: 40, points: 20, t: Date.now() };
      f.plays['cfg-' + GM] = { a: { k: 'cfg', t: 1, dev: true } };   // grandma's own switch: never the follower's
      const db = new FakeDB(f);
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 1100 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      try {
        await p.goto(site.url + 'dash/#' + LIKE); await p.waitForSelector('#cfgBox .sw', { state: 'attached', timeout: 30000 }); await sleep(500);
        const sw = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#cfgBox .sw')].map(b => [b.dataset.k, b.textContent + (b.disabled ? ' vast' : '')])));
        t.eq(await sw(), { levels: 'Aan vast', perfect: 'Aan vast', clock: 'Aan vast', dev: 'Uit' }, 'the test account: grandma\'s parts are hers to switch (greyed out here); Ontwikkelaar is its own, free to switch and not on because grandma\'s is');
        await p.evaluate(() => document.querySelector('#cfgBox .sw[data-k="dev"]').click()); await sleep(600);
        const posts = db.log.filter(l => l.m === 'POST' && /plays\/cfg-/.test(l.p));
        t.eq(posts.map(l => [l.p.replace(/^.*plays\//, '').replace(/\.json.*$/, ''), l.body.dev]), [['cfg-' + LIKE, true]], 'switched on: saved in the test account\'s own record, not in grandma\'s');
        await p.evaluate(() => render()); await sleep(300);
        t.eq((await sw()).dev, 'Aan', 'and it shows as on');
        await p.evaluate(gm => { document.querySelector('#who').value = gm; document.querySelector('#who').dispatchEvent(new Event('change')); }, GM); await sleep(500);
        t.eq(await sw(), { levels: 'Aan', perfect: 'Aan', clock: 'Aan', dev: 'Aan' }, 'grandma: her own switches, all free');
        t.eq(errs, [], 'no errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'dashboard: skips gift queues and formats legacy events, Prep A events and textless postcards',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const f = fixture();
      const now = Date.now(), min = 60e3;
      Object.assign(f.plays.pOma, {
        '-g01': { k: 'end', r: 'win', lv: 11, at: 2, n: 72, left: 0, dur: 140, st: 3, sc: 1500, t: now - 15 * min, v: '1.79' },
        '-g02': { k: 'chest', pts: 400, t: now - 14 * min, v: '1.79' },
        '-g03': { k: 'gift', stars: 2, t: now - 13 * min, v: '1.79' },
        '-g04': { k: 'end', r: 'win', lv: 12, at: 1, n: 72, left: 0, dur: 160, st: 3, sc: 0, cn: 6, pt: 25, t: now - 12 * min, v: '1.80' },
        '-g05': { k: 'chest', coins: 15, t: now - 11 * min, v: '1.80' },
        '-g06': { k: 'gift', coins: 8, t: now - 10 * min, v: '1.80' },
        '-g07': { k: 'grit_bloom', coins: 15, via: 'stuck', t: now - 9 * min, v: '1.80' },
        '-g08': { k: 'shop_buy', cat: 'tiles', id: 'tiles_dutch', p: 480, t: now - 8 * min, v: '1.80' },
        '-g09': { k: 'shop_buy', cat: 'helper', id: 'undo', p: 600, t: now - 7 * min, v: '1.80' },
        '-g10': { k: 'shop_gift_out', to: 'pDen', cat: 'bg', id: 'surf_linen', p: 340, t: now - 6 * min, v: '1.80' },
        '-g11': { k: 'shop_gift_in', from: 'pDen', cat: 'frame', id: 'frm_velvet', t: now - 5 * min, v: '1.80' },
        '-g12': { k: 'undo_free', stock: 1, t: now - 4 * min, v: '1.80' },
        '-g13': { k: 'undo_use', lv: 12, stock: 0, t: now - 3 * min, v: '1.80' },
        '-g14': { k: 'peek_free', stock: 1, t: now - 2 * min, v: '1.80' },
        '-g15': { k: 'peek_use', lv: 12, stock: 0, t: now - 1 * min, v: '1.80' },
      });
      f.plays['msg-pOma'] = {
        '-m01': { k: 'msg', from: 'pDen', name: 'Daan', m0: 'Veel plezier!', t: now - 14.5 * min },
        '-m02': { k: 'msg', from: 'pDen', name: 'Daan', pc: 'pc_sun', t: now - 1.5 * min },
        '-m03': { k: 'msg', from: 'pDen', name: 'Daan', pc: 'pc_coffee', m0: 'Even pauze!', t: now - 0.5 * min },
      };
      f.plays['gift-pOma'] = {
        '-gf01': { k: 'shop_gift', from: 'pDen', name: 'GiftQueue', cat: 'tiles', item: 'tiles_dutch', lv: 999, t: now },
      };
      f.plays['test-gift-pOma'] = {
        '-gf02': { k: 'shop_gift', from: 'test-pDen', name: 'TestGiftQueue', cat: 'bg', item: 'surf_linen', lv: 999, t: now },
      };
      const db = new FakeDB(f);
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      try {
        await p.goto(site.url + 'dash/#pOma');
        await p.waitForFunction(() => document.querySelector('#feed').innerText.includes('Spieken gebruikt'));
        const summaryValues = await p.evaluate(() => ({
          picker: [...document.querySelectorAll('#who option')].map(o => o.value),
          ranking: document.querySelector('#ranking').innerText,
          alerts: document.querySelector('#alerts').innerText,
          senders: [...document.querySelectorAll('#heartTop select option, #alerts select option')].map(o => o.value),
        }));
        t.ok(!summaryValues.picker.includes('gift-pOma') && !summaryValues.picker.includes('test-gift-pOma'), 'gift queues skipped in picker', summaryValues.picker);
        t.ok(!summaryValues.ranking.includes('GiftQueue') && !summaryValues.ranking.includes('TestGiftQueue'), 'gift queues skipped in ranking');
        t.ok(!summaryValues.alerts.includes('GiftQueue') && !summaryValues.alerts.includes('TestGiftQueue'), 'gift queues skipped in alerts');
        t.ok(!summaryValues.senders.includes('gift-pOma') && !summaryValues.senders.includes('test-gift-pOma'), 'gift queues skipped in heart sender list');
        const feed = await p.locator('#feed').innerText();
        t.ok(!feed.includes('undefined'), 'no undefined units in feed', feed);
        t.ok(feed.includes('1500 punten') && feed.includes('Schatkist geopend (+400 punten)') && feed.includes('Dagcadeau geopend: +2 ★') && feed.includes('Bericht van Daan: “Veel plezier!”'), 'legacy reward and message events keep legacy units');
        t.ok(feed.includes('6 munten · 25 pt') && feed.includes('Schatkist geopend (+15 munten)') && feed.includes('Dagcadeau geopend: +8 munten') && feed.includes('Bijna-bloem vol (+15 munten)'), 'Prep A reward events render coin and point units');
        t.ok(feed.includes('Gekocht in winkel: stenen: tiles_dutch (480 munten)') && feed.includes('Gekocht in winkel: Steen terugleggen (600 munten)') && feed.includes('Cadeau gestuurd naar Daan: tafel: surf_linen (340 munten)') && feed.includes('Cadeau ontvangen van Daan: lijstje: frm_velvet'), 'shop and gift events render cleanly');
        t.ok(feed.includes('Gratis steen terugleggen gepakt (voorraad 1)') && feed.includes('Steen teruggelegd in level 12 (nog 0 op voorraad)') && feed.includes('Gratis spieken gepakt (voorraad 1)') && feed.includes('Spieken gebruikt in level 12 (nog 0 op voorraad)'), 'helper events render cleanly');
        t.ok(feed.includes('Hartjeskaart van Daan (Zonnebloem)') && !feed.includes('(Zonnebloem): “”') && feed.includes('Hartjeskaart van Daan (Kopje koffie): “Even pauze!”'), 'textless and text postcards render cleanly');
        t.eq(errs, [], 'no page errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'dashboard: Hulp gebruikt lists per helper the levels, and whether a helped win was later redone with 3 stars',
    async run(t, { serve, FakeDB, browser, sleep, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now(), min = 60e3; let n = 0;
      const ev = (mAgo, e) => ['-h' + String(++n).padStart(4, '0'), { t: now - mAgo * min, v: '1.89', dev: 'android', ses: 's1', ...e }];
      const rows = [
        ev(100, { k: 'start', lv: 4, at: 1, n: 62 }), ev(99, { k: 'end', r: 'stuck', lv: 4, at: 1, n: 62, left: 10, dur: 60 }),
        ev(98, { k: 'start', lv: 4, at: 2, n: 62 }), ev(97, { k: 'undo_use', lv: 4, stock: 0 }),
        ev(96, { k: 'end', r: 'win', lv: 4, at: 2, n: 62, left: 0, dur: 80, st: 2, rb: 1 }),           // won with Terug: 2 stars
        ev(90, { k: 'start', lv: 19, at: 1, n: 78 }), ev(89, { k: 'undo_use', lv: 19, stock: 0 }),
        ev(88, { k: 'end', r: 'win', lv: 19, at: 1, n: 78, left: 0, dur: 200, st: 2, rb: 1 }),
        ev(80, { k: 'start', lv: 4, at: 3, n: 62 }), ev(79, { k: 'end', r: 'win', lv: 4, at: 3, n: 62, left: 0, dur: 50, st: 3 }),   // redone without help
        ev(70, { k: 'start', lv: 20, at: 1, n: 78 }), ev(69, { k: 'peek_use', lv: 20, stock: 0 }),
        ev(68, { k: 'end', r: 'stuck', lv: 20, at: 1, n: 78, left: 9, dur: 90, rb: 1 }),
        ev(60, { k: 'start', lv: 20, at: 2, n: 78 }), ev(59, { k: 'end', r: 'win', lv: 20, at: 2, n: 78, left: 0, dur: 90, st: 3 }),
        ev(50, { k: 'start', lv: 82, at: 1, n: 78 }), ev(49, { k: 'end', r: 'win', lv: 82, at: 1, n: 78, left: 0, dur: 90, st: 2, cm: 1 }),   // won with the calm clock
      ];
      const db = new FakeDB({ plays: { pB: Object.fromEntries(rows) }, scores: { pB: { name: 'Blond', level: 21, t: now } } });
      const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      try {
        await p.goto(site.url + 'dash/#pB'); await p.waitForFunction(() => /Hulp gebruikt/.test((document.querySelector('#kpis') || {}).innerText), null, { timeout: 30000 }); await sleep(500);
        await p.evaluate(() => { document.getElementById('kpiAll').open = true; });   // the totals stand behind the button "Alle totalen"
        const kpi = await p.evaluate(() => [...document.querySelectorAll('#kpis .kpi')].find(k => /Hulp gebruikt/.test(k.innerText)).innerText);
        t.ok(/60%/.test(kpi) && /1× spieken · 2× terugleggen · 1× rustige wekker/.test(kpi) && !/hint|schudden/.test(kpi), 'only the helpers that were used, no old hint/shuffle', kpi);
        const chips = await p.evaluate(() => [...document.querySelectorAll('#kpis a.help-lv')].map(a => [a.textContent, a.className]));
        t.eq(chips, [['L20✗', 'help-lv help-lost'], ['L4✓', 'help-lv help-redo'], ['L19★', 'help-lv help-kept'], ['L82★', 'help-lv help-kept']], 'per helper the levels, newest first: lost, redone, kept');
        t.ok(/1× later ★★★ zonder hulp/.test(kpi) && /2× hulp-winst blijft staan/.test(kpi), 'summary of redone and kept', kpi);
        const cell = lv => p.evaluate(lv => { const r = document.getElementById('lvl-L' + lv); return r ? r.cells[6].innerText : null; }, lv);
        const c4 = await cell(4);
        t.ok(/poging 2/.test(c4) && /✓ 2★/.test(c4) && /later opnieuw ★★★ zonder hulp/.test(c4), 'level 4: Terug in try 2, later 3 stars without help', c4);
        t.ok(/gehaald met hulp, niet opnieuw/.test(await cell(19)), 'level 19 kept its helped win');
        t.ok(/spieken/.test(await cell(20)) && /met hulp niet gehaald/.test(await cell(20)), 'level 20: Spieken in a lost try');
        t.ok(/^–/.test(await cell(19 + 2) || '–'), 'a level without help shows a dash');
        await p.click('#kpis a[data-lvl="L4"]'); await sleep(300);
        t.ok(await p.evaluate(() => document.getElementById('lvl-L4').classList.contains('flash')), 'a level in the card jumps to its row');
        t.eq(errs, [], 'no dashboard errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
];
module.exports.fixture = fixture;   // also used to make screenshots of the dashboard
