/* The dashboard's coins and shop panel (owner, 2026-12-03), and the gold star coin on the dashboard. */
'use strict';
const path = require('path');

module.exports = [
  {
    name: 'dashboard shop: balance card, coin chart, earned/spent, visits, purchases, too expensive, feed lines',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now(), H = 36e5, D = 864e5;
      const base = { v: '1.90', dev: 'android', ses: 's1' };
      const rows = [
        { k: 'open', t: now - 5 * D, co: 40, lv: 30, name: 'Greta' },
        { k: 'coin', t: now - 5 * D + 1000, co: 45, d: 5, src: 'win', lv: 30 },
        { k: 'coin', t: now - 3 * D, co: 47, d: 2, src: 'task', lv: 31 },
        { k: 'coin', t: now - 2 * D, co: 162, d: 115, src: 'chest', lv: 31 },
        { k: 'shop_open', t: now - 2 * H, co: 162, tab: 'bord', from: 'home' },
        { k: 'shop_short', t: now - 2 * H + 5000, co: 162, cat: 'tiles', id: 'tiles_kitchen', p: 200, need: 38 },
        { k: 'coin', t: now - 2 * H + 9000, co: 42, d: -120, src: 'buy', lv: 31 },
        { k: 'shop_buy', t: now - 2 * H + 9000, co: 42, cat: 'tiles', id: 'tiles_dutch', p: 120 },
        { k: 'shop_close', t: now - 2 * H + 95000, co: 42, s: 95, tabs: 'bord,muziek', buy: 1, sp: 120, short: 1, why: 'home' },
        { k: 'end', t: now - 90 * 60e3, co: 42, r: 'win', lv: 31 },
        { k: 'coin', t: now - 90 * 60e3 + 20000, co: 36, d: -6, src: 'postcard', lv: 32 },
        { k: 'shop_postcard_out', t: now - 90 * 60e3 + 20000, co: 36, id: 'pc_bouquet', p: 6, to: 'pAl' },
        { k: 'start', t: now - 80 * 60e3, co: 36, lv: 32 },
        { k: 'peek_free', t: now - 79 * 60e3, co: 36, stock: 1 },
        { k: 'shop_open', t: now - H, co: 42, tab: 'hulpen', from: 'home' },
        { k: 'shop_close', t: now - H + 30000, co: 42, s: 30, tabs: 'hulpen', buy: 0, sp: 0, why: 'hide' },
      ];
      const plays = { pGer: Object.fromEntries(rows.map((e, i) => ['-e' + i, { ...base, ...e }])) };
      const scores = { pGer: { name: 'Greta', avatar: '👵', level: 31, points: 1, t: now } };
      const ctx = await browser.newContext({ viewport: { width: 1600, height: 1200 } });
      const db = new FakeDB({ scores, plays });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage();
      const errors = []; p.on('pageerror', e => errors.push(String(e)));
      try {
        await p.goto(site.url + 'dash/#pGer');
        await p.waitForFunction(() => !!PLAYS.pGer && document.querySelector('#shopStats .shop-head'));
        await sleep(300);
        await p.evaluate(() => { document.getElementById('kpiAll').open = true; });   // the totals stand behind the button "Alle totalen"
        const kpi = await p.evaluate(() => [...document.querySelectorAll('#kpis .kpi')].map(c => c.innerText).find(x => x.startsWith('Munten')) || '');
        t.ok(/42/.test(kpi) && /\+122 verdiend · −126 uitgegeven/.test(kpi), 'Munten card: balance and last 7 days', kpi);
        const panel = await p.evaluate(() => document.querySelector('#shopStats').innerText);
        t.ok(/Nu 42 munten/.test(panel), 'balance now', panel.slice(0, 80));
        t.ok(await p.evaluate(() => document.querySelectorAll('#shopStats .coin-chart polyline').length === 1), 'balance line drawn');
        t.ok(/Verdiend\s+\+122[\s\S]*Schatkist\s+115[\s\S]*Uitgegeven\s+−126[\s\S]*Winkel\s+120/.test(panel), 'earned and spent by source', panel);
        t.ok(/2×\s*bezoeken/.test(panel) && /2:05\s*totaal/.test(panel) && /1×\s*niets gekocht/.test(panel) && /1×\s*te duur getikt/.test(panel), 'visit numbers', panel);
        t.ok(/Hollands\s+Winkel\s+120\s+42/.test(panel), 'purchase with where, price and coins left', panel);
        t.ok(/Bloemetje[^\n]*kaart\s+Hartjes, na een level\s+6\s+36/.test(panel), 'a postcard sent from the hearts after a level', panel);
        t.ok(/Spieken gratis\s+In een level\s+gratis\s+36/.test(panel), 'a free helper taken during a level', panel);
        const order = panel.indexOf('Spieken gratis') < panel.indexOf('Bloemetje') && panel.indexOf('Bloemetje') < panel.indexOf('Hollands');
        t.ok(order, 'newest first');
        t.ok(/Gezellige Keuken\s+200\s+162\s+1×/.test(panel), 'too expensive: price, what they had, taps', panel);
        const feed = await p.evaluate(() => document.querySelector('#feed').innerText);
        t.ok(/Winkel bekeken 1:35 \(Bord, Muziek\) · 1 gekocht voor 120 munten · 1× te duur/.test(feed), 'feed: a finished visit', feed);
        t.ok(/Wilde Gezellige Keuken kopen \(200 munten\), had 38 te weinig/.test(feed), 'feed: too expensive');
        t.ok(!/•\s*coin|•\s*shop_open/.test(feed), 'coin and shop_open events stay out of the feed');
        if (process.env.SHOT) await p.locator('#shopStats').locator('xpath=ancestor::section[1]').screenshot({ path: process.env.SHOT + '/dash-shop.png' });
        t.eq(errors, [], 'no page errors');
      } finally { await ctx.close(); }
    },
  },
  {
    name: 'dashboard shop: a player on an older app shows "unknown", not 0',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now();
      const plays = { pOld: { a: { k: 'open', t: now - 60000, v: '1.88', name: 'Oud' }, b: { k: 'shop_buy', t: now - 5000, v: '1.88', cat: 'title', id: 'ttl_couch', p: 340 } } };
      const ctx = await browser.newContext({ viewport: { width: 1600, height: 1200 } });
      const db = new FakeDB({ scores: { pOld: { name: 'Oud', level: 3, points: 1, t: now } }, plays });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage();
      try {
        await p.goto(site.url + 'dash/#pOld');
        await p.waitForFunction(() => !!PLAYS.pOld && document.querySelector('#shopStats .shop-head'));
        const panel = await p.evaluate(() => document.querySelector('#shopStats').innerText);
        t.ok(/Munten nog onbekend/.test(panel) && /Nog geen bezoeken gemeten/.test(panel), 'unknown balance and visits', panel);
        t.ok(/340\s+–/.test(panel), 'old purchase still listed, coins left unknown', panel);
      } finally { await ctx.close(); }
    },
  },
  {
    name: 'dashboard shop: the period buttons change every number that hangs on them, and the choice stays',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const NOW = new Date(2026, 11, 17, 15).getTime(), D = 864e5, base = { v: '1.90', dev: 'android', ses: 's1' };
      // the same small visit 3, 10, 20 and 60 days ago: 10, 100, 1000 and 5000 coins earned
      const rows = [[60, 5000], [20, 1000], [10, 100], [3, 10]].flatMap(([ago, d], i) => { const at = NOW - ago * D, co = 9000 + i; return [
        { k: 'coin', t: at, co, d, src: 'win', lv: 30 },
        { k: 'shop_open', t: at + 1000, co }, { k: 'shop_short', t: at + 2000, co, cat: 'tiles', id: 'tiles_kitchen', p: 200, need: 38 },
        { k: 'shop_buy', t: at + 3000, co, cat: 'tiles', id: 'tiles_dutch', p: 120 + i }, { k: 'shop_close', t: at + 60000, co, s: 60, tabs: 'bord', buy: 1, sp: 120, short: 1 }]; });
      const old = [{ k: 'coin', t: NOW - 50 * D, co: 70, d: 5, src: 'win' }, { k: 'shop_close', t: NOW - 50 * D + 1000, co: 70, s: 5, tabs: 'bord', buy: 0 }];
      const log = list => Object.fromEntries(list.map((r, i) => ['-e' + String(i).padStart(4, '0'), { ...base, ...r }]));
      const db = new FakeDB({ scores: { pA: { name: 'Speler A', level: 31, t: NOW }, pB: { name: 'Speler B', level: 9, t: NOW } }, plays: { pA: log(rows), pB: log(old) } });
      await Promise.all([1400, 320].map(async width => {   // (both widths at the same time)
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 500 });
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.clock.setFixedTime(new Date(NOW));
        const ready = () => p.waitForFunction(() => /laatste \d+ dagen/.test((document.querySelector('#shopStats') || {}).textContent) && document.querySelector('#shopStats polyline'));
        const group = p.getByRole('group', { name: 'Periode van Munten en winkel' }), button = days => group.getByRole('button', { name: days + ' dagen', exact: true });
        const press = days => width < 500 ? button(days).tap() : button(days).click();
        const state = () => p.evaluate(() => { const el = document.querySelector('#shopStats'), text = el.textContent; return {
          on: [...el.querySelectorAll('[aria-pressed="true"]')].map(b => b.textContent).join(), chart: el.querySelector('polyline').getAttribute('points').split(' ').length,
          earned: el.querySelector('.shop-money th.num').textContent, visits: el.querySelector('.shop-nums b').textContent, taps: [...el.querySelectorAll('table')].pop().querySelector('td:last-child').textContent,
          periods: [...new Set(text.match(/laatste \d+ dagen/g))].join(), bought: (text.match(/Hollands/g) || []).length, plain: /altijd de laatste 12 keer, welke periode je ook kiest/.test(text) }; });
        const is = (days, earned, n, chart = days) => ({ on: String(days), chart, earned: '+' + earned, visits: n + '×', taps: n + '×', periods: `laatste ${days} dagen`, bought: 4, plain: true });
        try {
          await p.goto(site.url + 'dash/#pA'); await ready();
          t.eq(await state(), is(30, '1.110', 3), `${width}: 30 days at the start`);
          for (const [days, earned, n, chart] of [[7, '10', 1], [14, '110', 2], [90, '6.110', 4, 61]]) {
            await press(days);
            t.eq(await state(), is(days, earned, n, chart), `${width}: ${days} days: the graph, the coins, the visits and the taps; the purchases say that they stay`);
            t.eq(await p.evaluate(() => { const el = document.querySelector('#shopStats'), top = s => el.querySelector(s).getBoundingClientRect(); return [document.documentElement.scrollWidth, getComputedStyle(el.querySelector('rect[data-tip]')).stroke, getComputedStyle(el.querySelector('.axis text')).stroke, top('.period-row').top - top('.shop-head').bottom >= 8]; }), [width, 'none', 'none', true], `${width}: ${days} days fit, no line around every day of the graph, the buttons free of the balance`);
          }
          await press(14); await button(14).focus(); await p.evaluate(() => render());
          t.eq([(await state()).on, await p.evaluate(() => document.activeElement.getAttribute('aria-label'))], ['14', '14 dagen'], `${width}: new events keep the period, and the focus on its button`);
          await p.reload(); await ready();
          t.eq(await state(), is(14, '110', 2), `${width}: remembered after opening the page again`);
          t.eq(await p.locator('#playtime [aria-pressed="true"]').innerText(), '30', `${width}: the card Speeltijd per dag keeps its own choice`);
          await p.evaluate(() => selectPlayer('pB'));
          await p.waitForFunction(() => /Nu 70 munten/.test(document.querySelector('#shopStats').textContent));
          const quiet = await p.innerText('#shopStats');
          t.ok(/Niets verdiend of uitgegeven in de laatste 14 dagen/.test(quiet) && /Geen bezoek in de laatste 14 dagen/.test(quiet), `${width}: nothing in the period says so, with the period`, quiet);
          t.eq(errs, [], `${width}: no dashboard errors`);
        } finally { await ctx.close(); }
      }));
      site.close();
    },
  },
];
