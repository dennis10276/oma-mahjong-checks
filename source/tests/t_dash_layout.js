/* The family dashboard's layout (site/dash/layout.js, layout.css; the rework of 2026-12-20): Alle levels beside Meekijken,
   every card can be dragged and deleted (with undo), the edit mode, and what this browser remembers.
   A release copies site/dash over the published dash/: release 2.02.12 put the old layout back because the rework was
   only in dash/. These tests fail on that old layout. */
'use strict';
const path = require('path');
const SITE = path.resolve(__dirname, '..', 'site'), KEY = 'omamj.dashboard.layout.v2';
const NAMES = ['Statistieken', 'Meekijken', 'Alle levels', 'Live verloop', 'Munten en winkel', 'Ranglijst'];

async function open({ serve, FakeDB, browser, WWW }, data, viewport) {
  const site = await serve(SITE, { '/play/': WWW }), db = new FakeDB(data), ctx = await browser.newContext({ viewport });
  await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
  const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  return { url: site.url, db, p, errors, saved: () => p.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY), close: async () => { await ctx.close(); site.close(); } };
}
const box = (p, selector) => p.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, w: b.width, h: b.height }; }, selector);

module.exports = [
  {
    name: 'dashboard: Alle levels sits beside Meekijken, nothing is cut off, and a deleted card stays away until it is put back',
    async run(t, env) {
      const now = Date.now();
      const { url, p, db, errors, saved, close } = await open(env, {
        scores: { pA: { name: 'Anna', level: 39 }, pB: { name: 'Bram', level: 40 } },
        plays: { pA: { o: { k: 'open', name: 'Anna', lv: 39, t: now - 9e5 }, s: { k: 'start', lv: 39, at: 1, n: 80, t: now - 8e5 }, e: { k: 'end', r: 'stuck', lv: 39, at: 1, n: 80, left: 6, dur: 300, t: now - 5e5 } } },
      }, { width: 1920, height: 1080 });
      const ready = () => p.waitForSelector('#lvl-L39');
      const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#tbl').scrollWidth <= document.querySelector('#tbl').clientWidth + 1);
      try {
        await p.goto(url + 'dash/#pA'); await ready();
        for (const width of [1920, 1600]) {
          await p.setViewportSize({ width, height: 1080 });
          const game = await box(p, '.game-watch'), levels = await box(p, '.levels-card');
          t.ok(Math.abs(game.y - levels.y) < 2 && levels.x >= game.x + game.w, 'Alle levels is beside Meekijken at ' + width, { game, levels });
          t.ok(levels.y + 200 < 1080, 'and in view without scrolling at ' + width, levels);
          t.ok(await fits(), 'no sideways scrolling, every column of the table is visible at ' + width);
        }
        for (const width of [1440, 1280, 390]) {
          await p.setViewportSize({ width, height: 900 });
          t.ok((await box(p, '.levels-card')).y < (await box(p, '.game-watch')).y, 'on a narrower screen Alle levels comes first at ' + width);
          t.ok(await fits(), 'nothing is cut off at ' + width);
          // "Make the buttons also way bigger" (owner, 2026-12-23)
          t.eq(await p.evaluate(() => [...document.querySelectorAll('.btn, .chip, .rc-btn, .sw, select, summary, .hmsg')].filter(b => b.offsetParent && b.offsetHeight < 44).map(b => b.className + ' ' + b.offsetHeight)), [], 'every button is big enough at ' + width);
        }
        t.eq(await p.locator('#chHeat, #chClose').count(), 0, 'the two old charts are gone');

        await p.setViewportSize({ width: 1920, height: 1080 });
        const drop = p.getByRole('button', { name: 'Verwijder Live verloop blijvend', exact: true }).first();
        await drop.click();
        t.ok(await p.locator('.feed-card').isHidden(), '✕ removes a card');
        await p.getByRole('button', { name: 'Verwijderen ongedaan maken', exact: true }).click();
        t.ok(await p.locator('.feed-card').isVisible(), 'undo brings it back');
        await drop.click();
        await p.reload(); await ready();
        t.ok(await p.locator('.feed-card').isHidden(), 'a deleted card stays away after a reload');
        t.ok(await p.locator('#layoutBoard').isHidden(), 'deleting alone does not switch to the own arrangement');
        t.eq((await saved()).cards.filter(c => c.deleted).map(c => c.id), ['feed'], 'only that card is remembered as deleted');
        await p.locator('#layoutEdit').click();
        await p.getByRole('button', { name: 'Live verloop terugzetten', exact: true }).click();
        t.ok(await p.locator('.feed-card').isVisible(), 'the edit mode puts a deleted card back');
        t.eq(db.log.filter(e => e.m !== 'GET').length, 0, 'nothing is written to the database');
        t.eq(errors, [], 'no page errors');
      } finally { await close(); }
    },
  },
  {
    name: 'dashboard: dragging, resizing and hiding cards does not interrupt data or playback, and is remembered',
    async run(t, env) {
      const born = Date.now() - 3600000, aid = 'layout-attempt';
      const sample = require('./t_dash_watch').sample(aid, born);
      const finish = { ...sample.next, seq: 2, data: JSON.stringify({ events: [[100000, 'end', { r: 'stuck' }]] }) };
      const { url, p, db, errors, saved, close } = await open(env, {
        scores: { pA: { name: 'Anna', level: 39 } },
        plays: { pA: { s: { k: 'start', aid, lv: 39, at: 1, t: born }, e: { k: 'end', aid, lv: 39, r: 'stuck', at: 1, t: born + 100000 } } },
        replays: { pA: { [aid]: { createdAt: born, first: sample.first, next: sample.next, finish } } },
      }, { width: 1600, height: 2400 });
      const panel = id => p.locator(`[data-panel="${id}"]`), span = id => panel(id).evaluate(n => n.style.getPropertyValue('--panel-span'));
      const order = () => p.locator('#layoutBoard > .layout-panel').evaluateAll(nodes => nodes.map(n => n.dataset.panel));
      const ready = () => p.waitForSelector('#tbl button[data-aid]');
      try {
        await p.goto(url + 'dash/?pred=1#pA'); await ready();
        t.ok(await p.locator('#layoutBoard').isHidden(), 'the standard layout until something is moved');
        // straight from the page, without the edit mode
        await p.locator('.shop-card .card-drag').dragTo(p.locator('.game-watch > h2'));
        t.ok(await p.locator('#layoutBoard').isVisible() && await p.locator('#layoutEditor').isHidden(), 'dragging a card works outside the edit mode');
        const moved = await order();
        t.ok(moved.indexOf('shop') < moved.indexOf('game'), 'the dragged card lands before the card it was dropped on', moved);

        await p.locator('#layoutEdit').click();
        for (const name of NAMES) t.eq(await p.getByLabel('Breedte ' + name, { exact: true }).count(), 1, name + ' has its edit bar');
        await p.getByLabel('Breedte Meekijken', { exact: true }).selectOption('6');
        for (let i = (await order()).indexOf('game'); i > 0; i--) await p.getByRole('button', { name: 'Verplaats Meekijken omhoog', exact: true }).click();
        t.eq((await order())[0], 'game', 'the arrow buttons move a card to the top');
        await panel('game').locator('.layout-resize').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
        const handle = await panel('game').locator('.layout-resize').boundingBox(), unit = await p.locator('#layoutBoard').evaluate(n => (n.getBoundingClientRect().width + 12) / 12);
        await p.mouse.move(handle.x + 12, handle.y + 12); await p.mouse.down(); await p.mouse.move(handle.x + 12 + unit * 2, handle.y + 112, { steps: 8 }); await p.mouse.up();
        t.eq(await span('game'), '8', 'the corner changes the width');
        t.ok(await panel('game').locator('.layout-content').evaluate(n => parseInt(n.style.getPropertyValue('--panel-height'), 10) > 0), 'and the height');
        await panel('feed').locator('.layout-del-btn').click();
        await p.getByRole('button', { name: 'Bewerken afsluiten', exact: true }).click();
        t.ok(await p.locator('#layoutEditor').isHidden() && await panel('feed').isHidden(), 'done leaves the edit mode; the deleted card stays away');
        const cards = (await saved()).cards;
        t.eq([cards[0].id, cards[0].span, cards.find(c => c.id === 'feed').deleted], ['game', 8, true], 'place, size and deletion are saved in this browser');
        await p.waitForTimeout(350);
        t.ok(await p.evaluate(() => {
          const boxes = [...document.querySelectorAll('#layoutBoard > .layout-panel')].map(n => n.getBoundingClientRect()).filter(b => b.height > 0);
          return boxes.every((a, i) => boxes.every((b, j) => i === j || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1));
        }), 'cards never overlap');

        await p.locator('#tbl button[data-aid]').click(); await p.waitForSelector('#watchBoard .watch-tile');
        await p.locator('#watchPause').click(); await p.locator('#watchForward').click();
        t.eq(await p.locator('#watchPosition').innerText(), '0:30', 'the replay buttons still work after the move');
        db.set('scores/pA/level', 55); await p.evaluate(async () => { await loadScores(); render(); });
        t.ok((await p.locator('#ranking').innerText()).includes('55'), 'live data still reaches the moved cards');
        t.eq(await span('game'), '8', 'new data does not reset a size');

        await p.reload(); await ready();
        t.eq([(await order())[0], await span('game'), await panel('feed').isHidden()], ['game', '8', true], 'the arrangement is back after a reload');
        await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
        t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the own arrangement fits a phone');
        await p.locator('#layoutEdit').click(); await p.getByRole('button', { name: 'Oorspronkelijke indeling herstellen', exact: true }).click();
        t.ok(await p.locator('#layoutBoard').isHidden() && await p.locator('.feed-card').isVisible(), 'reset brings the standard layout and every card back');
        t.eq(await saved(), null, 'and forgets the arrangement');
        t.eq([await p.locator('.play-analysis > .game-watch').count(), await p.locator('.dashboard-side #ranking').count()], [1, 1], 'the cards are in their old places');
        await p.evaluate(key => localStorage.setItem(key, '{invalid json'), KEY); await p.reload(); await ready();
        t.ok(await p.locator('#layoutBoard').isHidden(), 'unreadable preferences give the standard layout');
        t.eq(db.log.filter(e => e.m !== 'GET').length, 0, 'nothing is written to the database');
        t.eq(errors, [], 'no page errors');
      } finally { await close(); }
    },
  },
];
