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
];
