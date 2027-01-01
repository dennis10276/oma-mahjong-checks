'use strict';
/* The tab Video's (site/dash/films.js): the owner's own win on a level as a film, to send to a player who is stuck (owner, 2026-12-24).
   The films come from his PC; here a stand-in for tools/replay-video/serve.js, which has its own test (replay_video_serve.test.js). */
const path = require('path');
module.exports = [
  {
    name: 'dashboard: a film of a level is found, fetched and saved, and a PC that is off says so',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const db = new FakeDB({ plays: {}, scores: {} });
      const ctx = await browser.newContext({ viewport: { width: 392, height: 785 }, acceptDownloads: true });
      let off = true, refuse = false, empty = false; const asked = [];
      try {
        const p = await ctx.newPage(), errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        await p.route('https://films.omajong.nl/**', r => {
          const url = new URL(r.request().url()).pathname, headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'Authorization' };
          asked.push([url, r.request().headers().authorization]);
          if (off) return r.abort();
          if (refuse) return r.fulfill({ status: 403, headers, json: {} });
          if (empty && url === '/list') return r.fulfill({ headers, json: { animals: {} } });
          return url === '/list'
            ? r.fulfill({ headers, json: { sunflower: { 62: { seconds: 186, bytes: 5 }, 285: { seconds: 73, bytes: 5 } }, animals: { 285: { seconds: 73, bytes: 5 } } } })
            : r.fulfill({ headers, contentType: 'video/mp4', body: 'MOVIE' });
        });
        await p.goto(site.url + 'dash/');
        await p.waitForFunction(() => typeof Films === 'object');
        await p.evaluate(() => { DB_AUTH = 'my-sign-in'; });
        t.eq(asked.length, 0, 'nothing is asked before the tab is opened');
        const text = () => p.evaluate(() => document.getElementById('filmsBox').innerText);
        await p.click('[data-tab="films"]');
        await p.waitForSelector('[data-again]');
        t.ok(/niet te bereiken/.test(await text()), 'the PC is off', await text());
        off = false; refuse = true;
        await p.click('[data-again]'); await p.waitForFunction(() => /Log eerst in/.test(document.getElementById('filmsBox').innerText));
        refuse = false; empty = true;
        await p.click('[data-again]'); await p.waitForFunction(() => /nog geen video/.test(document.getElementById('filmsBox').innerText));
        empty = false;
        await p.click('[data-again]'); await p.waitForSelector('[data-level="62"]');
        t.ok(asked.every(([, who]) => who === 'Bearer my-sign-in'), 'the sign-in goes along');
        t.eq(await p.$$eval('[data-set]', l => l.map(b => b.textContent)), ['Zonnebloem', 'Dieren'], 'the tile sets by their name in the shop');
        await p.fill('#filmFind', '28');
        t.eq(await p.$$eval('[data-level]', l => l.filter(b => b.offsetParent).map(b => b.dataset.level)), ['285'], 'a level is found by its number');
        await p.click('[data-level="285"]'); await p.waitForSelector('#film video');
        await p.click('[data-set="animals"]');
        await p.waitForFunction(() => /Dieren/.test(document.querySelector('#film h3')?.textContent) && document.querySelector('#film video'));
        t.eq(await p.$$eval('[data-level]', l => l.filter(b => b.offsetParent).map(b => b.dataset.level)), ['285'], 'the typed level stays with other tiles');
        t.eq(asked.at(-1)[0], '/film/animals/285', 'the film in the chosen tiles');
        const [file] = await Promise.all([p.waitForEvent('download'), p.click('#film a[download]')]);
        t.eq(file.suggestedFilename(), 'Omajong-level-285-Dieren.mp4', 'the name of the file');
        t.eq(require('fs').readFileSync(await file.path(), 'utf8'), 'MOVIE', 'the whole film');
        {
          const [again] = await Promise.all([p.waitForEvent('download'), p.click('[data-redownload]')]);
          t.eq(again.suggestedFilename(), file.suggestedFilename(), 'one click downloads the same film again');
          t.ok(asked.at(-1).includes('/film/animals/285'), 'directly from the film endpoint');
          t.eq(await p.locator('[data-redownload]').count(), 1, 'no duplicate in recent downloads');
        }
        await p.fill('#filmFind', '7'); t.ok(/geen video/.test(await text()), 'a level without a film says so');
        await p.fill('#filmFind', '');
        await p.click('[data-set="sunflower"]'); await p.click('[data-level="62"]'); await p.waitForSelector('#film video');
        await p.click('[data-set="animals"]');
        t.eq(await p.$('#film h3'), null, 'no film of the old tiles stays when the new ones do not have the level');
        off = true; await p.click('[data-level="285"]'); await p.waitForFunction(() => /niet te bereiken/.test(document.getElementById('filmsBox').innerText));
        off = false; await p.click('[data-level="285"]'); await p.waitForSelector('#film video');
        t.ok(!/niet te bereiken/.test(await text()), 'an old error goes away');
        t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits the width of the phone');
        t.eq(errs, [], 'no dashboard errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'dashboard: "Waar ging het mis?" asks the PC for a film of the chosen player and level, waits for it and shows it',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW }), now = Date.now(), H = 3600e3;
      const tries = (lv, n, ago, more = {}) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`e${lv}${more.z || ''}x${i}`, [
        { k: 'start', lv, aid: `a${lv}${more.z || ''}n${i}`, t: now - ago - (n - i) * 60e3, ...more }, { k: 'end', r: 'stuck', left: 9, dur: 30, lv, aid: `a${lv}${more.z || ''}n${i}`, t: now - ago - (n - i) * 60e3 + 30e3, ...more }]]).flatMap(([k, two]) => two.map((e, j) => [k + j, e])));
      const db = new FakeDB({
        plays: { ptest1: { o: { k: 'open', name: 'Testje', t: now - 90 * H }, ...tries(70, 65, 2 * H), ...tries(71, 2, H), ...tries(5, 1, 1000, { z: 1 }), ...tries(60, 1, 31 * 24 * H) },
          ptest2: { o: { k: 'open', name: 'Proefje', t: now - 80 * H }, ...tries(9, 1, 3 * H) }, ptest3: { o: { k: 'open', name: 'Nooit', t: now - 80 * H } } },
        scores: { ptest1: { name: 'Testje', level: 71, t: now }, ptest2: { name: 'Proefje', level: 9, t: now - H }, ptest3: { name: 'Nooit', level: 3, t: now - H } } });
      const ctx = await browser.newContext({ viewport: { width: 392, height: 785 }, acceptDownloads: true }), asked = [], errs = [];
      let answers = [], full = false;
      try {
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        await p.route('https://films.omajong.nl/**', r => {
          const q = r.request(), url = new URL(q.url()).pathname, headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'Authorization' };
          if (url === '/list') return r.fulfill({ headers, json: {} });
          asked.push([q.method(), url, q.postData(), q.headers()['content-type']]);
          if (url.endsWith('/film')) return r.fulfill({ headers, contentType: 'video/mp4', body: 'MOVIE' });
          return full ? r.fulfill({ status: 429, headers, json: {} }) : r.fulfill({ headers, json: answers.shift() });
        });
        await p.goto(site.url + 'dash/?videos=1#ptest1');
        await p.evaluate(() => { DB_AUTH = 'my-sign-in'; Films.Lost.pause = 20; });
        const text = () => p.evaluate(() => document.getElementById('lostBox').innerText), says = re => p.waitForFunction(x => new RegExp(x).test(document.getElementById('lostBox').innerText), re.source);
        await p.waitForSelector('#lostLevel');
        t.eq(await p.$$eval('#lostLevel option', l => l.map(o => o.textContent)), ['Level 71 · 2× 4 vakjes vol', 'Level 70 · 65× 4 vakjes vol'], 'steep levels of the last 30 days, the newest first');
        t.eq(await p.$$eval('#lostWho option', l => l.map(o => o.textContent + (o.selected ? '*' : ''))), ['Proefje', 'Testje*'], 'only who got stuck; the player of the dashboard is chosen');
        t.eq(asked.length, 0, 'nothing is asked before the press');
        await p.selectOption('#lostLevel', '70');
        answers = [{ state: 'waiting' }, { state: 'making' }, { state: 'ready', seconds: 41, bytes: 5 }];
        await p.click('[data-make]'); await p.waitForSelector('#lostFilm video');
        const sent = JSON.parse(asked[0][2]);
        t.eq([asked[0][0], asked[0][1], sent.pid, sent.level, sent.tries.length, sent.tries.at(-1)], ['POST', '/lost', 'ptest1', 70, 60, 'a70n64'], 'the newest 60 tries go along');
        t.ok(/^text\/plain/.test(asked[0][3]), 'plain text: the PC allows no other question from a browser', asked[0][3]);
        t.eq(asked.slice(1).map(a => a[1]), ['/lost/ptest1/70', '/lost/ptest1/70', '/lost/ptest1/70/film'], 'it waits, and then fetches');
        t.ok(/Level 70 · 0:41/.test(await text()), 'what film it is', await text());
        const [file] = await Promise.all([p.waitForEvent('download'), p.click('#lostFilm a[download]')]);
        t.eq(file.suggestedFilename(), 'Omajong-level-70-waar-ging-het-mis.mp4', 'the name of the file');
        {
          const [again] = await Promise.all([p.waitForEvent('download'), p.click('[data-redownload]')]);
          t.eq(again.suggestedFilename(), file.suggestedFilename(), 'one click downloads the same film again');
          t.ok(asked.at(-1).includes('/lost/ptest1/70/film'), 'directly from the film endpoint');
          t.eq(await p.locator('[data-redownload]').count(), 1, 'no duplicate in recent downloads');
        }
        await p.evaluate(() => { document.querySelector('#lostFilm video').mine = 1;
          for (const k of ['start', 'end']) PLAYS.ptest1['late' + k] = { k, r: 'stuck', lv: 70, aid: 'alate', t: Date.now() - 9 * 36e5 }; render(); });
        await says(/Level 70 · 66×/);
        t.ok(await p.evaluate(() => document.querySelector('#lostFilm video').mine), 'a new event of the player leaves the film alone');
        t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits the width of the phone');
        await p.selectOption('#lostLevel', '71');
        t.eq(await p.$('#lostFilm video'), null, 'the film of another level goes');
        answers = [{ state: 'none', why: 'the board was another one then' }]; await p.click('[data-make]'); await says(/veranderd sinds/);
        answers = [{ state: 'none', why: 'not sure where it was lost' }]; await p.click('[data-make]'); await says(/weet niet zeker/);
        full = true; await p.click('[data-make]'); await says(/al vijf video/); full = false;
        // another player while it is being made: nothing of the first one appears any more
        answers = Array(500).fill({ state: 'making' }); await p.click('[data-make]'); await says(/maakt de video/);
        await p.selectOption('#lostWho', 'ptest2'); await says(/Level 9 · 1×/);
        t.eq(await p.$eval('#lostFilm', el => el.innerHTML), '', 'the wait of the first player is gone');
        await p.waitForTimeout(100); const n = asked.length; await p.waitForTimeout(200);
        t.eq(asked.length, n, 'and it stops asking');
        await p.evaluate(() => { sel = 'ptest2'; render(); sel = 'ptest1'; render(); });
        t.eq(await p.$eval('#lostWho', el => el.value), 'ptest1', 'the player picked on top of the page is the one of the card');
        t.eq(errs, [], 'no dashboard errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
];
