'use strict';
/* The tab Video's (site/dash/films.js): who of the owner's own family plays with which tiles (owner, 2026-12-25). The films themselves: t_dash_films.js. */
const path = require('path');
module.exports = [
  {
    name: 'dashboard: under each tile set stands who of the owner\'s own family plays with it, and nobody is missing',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now(), day = 864e5; let n = 0;
      const start = (ago, th) => ['-e' + String(++n).padStart(4, '0'), { t: now - ago * day, v: '2.03', dev: 'android', ses: 's1', k: 'start', lv: 300, at: 1, ...(th ? { th } : {}) }];
      const plays = { pA: [start(3, 'fruit'), start(1, 'animals')], pB: [start(1, 'animals')], pC: [start(20, 'sunflower')], pD: [start(1, 'classic')], pE: [start(40)], pX: [start(1, 'sunflower')] };
      const names = { pA: 'Anna', pB: 'Bram<b>', pC: 'Cor', pD: 'Dirk', pE: 'Els', pX: 'Vreemde' };
      const member = pid => [pid, { name: names[pid], j: now }];
      const db = new FakeDB({
        plays: Object.fromEntries(Object.entries(plays).map(([pid, l]) => [pid, Object.fromEntries(l)])),
        scores: Object.fromEntries(Object.entries(names).map(([pid, name]) => [pid, { name, level: 300, t: now }])),
        circles: { c1: { name: 'Thuis', kind: 'legacy', members: Object.fromEntries(['pA', 'pB', 'pC', 'pD', 'pE'].map(member)) }, c2: { name: 'Anderen', members: Object.fromEntries(['pX'].map(member)) } },
      });
      const ctx = await browser.newContext({ viewport: { width: 392, height: 785 } });
      try {
        const p = await ctx.newPage(), errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        const film = { 285: { seconds: 73, bytes: 5 } };
        await p.route('https://films.omajong.nl/**', r => r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'Authorization' }, json: { sunflower: film, animals: film, fruit: film, tiles_dutch: film, tiles_kitchen: film } }));
        await p.goto(site.url + 'dash/');
        await p.evaluate(() => { DB_AUTH = 'my-sign-in'; });
        await p.click('[data-tab="films"]');
        await p.waitForFunction(() => document.querySelector('[data-who="animals"]')?.textContent);
        const at = set => p.textContent(`[data-who="${set}"]`);
        t.eq(await at('animals'), 'Anna, Bram<b>', 'the newest choice counts, and a name is text');
        t.eq(await at('fruit'), 'niemand', 'nobody plays with these now');
        t.ok(/^Cor \(\d+\s\S+\)$/.test(await at('sunflower')), 'an old choice has its date, and only the own family is there', await at('sunflower'));
        const others = await p.textContent('#filmOthers');
        t.ok(/Klassiek \(geen video's\): Dirk/.test(others) && /niet bekend: Els/.test(others), 'tiles without films, and a member without a known choice', others);
        await p.click('[data-set="animals"]');
        t.eq(await at('animals'), 'Anna, Bram<b>', 'the names stay after a press');
        t.eq(await p.$$eval('[data-set]', l => new Set(l.map(b => b.offsetHeight + 'x' + b.offsetWidth)).size), 1, 'all buttons are the same size');
        t.ok(await p.$$eval('[data-set]', l => l.every(b => b.offsetHeight >= 44)), 'the buttons stay big');
        t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'fits the width of the phone');
        t.eq(errs, [], 'no dashboard errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
];
