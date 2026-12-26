/* The ranking list under a finger (owner, 2026-12-22: "make the scrolling on in the rankings screen be very easy. Make
   sure you dont introduce bugs while doing that"). Real touches through the browser, on the owner's phone size and the
   smallest, with a long list of strangers and with a family. What was hard before, and fails on the game of before:
   a flick went no further than the finger (the rows snapped), fresh scores cut a drag off (a new list came under the
   finger), and a finger on the gold card did nothing. What must keep working: the list rests on a whole row, a tap on
   a row opens its card, a tap and a sideways swipe on the gold card, the glide to my own row. Names are invented. */
'use strict';
const score = (name, level, more = {}) => ({ name, avatar: '🌷', frame: 'none', level, points: 1000 + level, wk: '2026-10-05', wkV: 2, wkPts: level, t: 1, online: 0, ...more });
const ON = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const ME = { name: 'Oma', pid: 'pOma', level: 20, theme: 'sunflower', bg: 'sunfield', coins: 900, econV: 2 };
const SIZES = [[392, 785], [320, 568]];
const many = (n = 45) => { const s = {}; for (let i = 1; i <= n; i++) s['p' + i] = score('Speler ' + i, i); return s; };   // Oma (level 20) is in the middle
const family = () => { const s = {}; for (let i = 1; i <= 12; i++) s['p' + i] = { ...score('Familie ' + i, i * 3), j: 1 }; return s; };

async function open(t, FakeDB, sleep, { size, fam = false, mode = 'all', n = 45 }) {
  const scores = { pOma: score('Oma', 20), ...(fam ? family() : many(n)) };
  const circles = fam ? { circles: { cfam: { name: 'De Jansens', owner: 'pOma', kind: 'legacy', n: 13, t: 1, members: { ...family(), pOma: { ...scores.pOma, j: 1 } } } }, myCircles: { pOma: { cfam: 1 } } } : {};
  const p = await t.phone({ db: new FakeDB({ scores, ...circles }), routes: ON, size, state: { ...ME, rankScope: fam ? 'fam' : 'world', ...(fam ? { circleCur: 'cfam' } : {}) } });
  await p.evaluate(m => { try { closeModal(); } catch (e) { } rankMode = m; show('ranking'); }, mode);
  await sleep(3600);   // the opening moves are over: the list glided to my own row (family/race.js)
  const cdp = await p.context().newCDPSession(p);
  // every touch carries its own time: the finger's speed is what the test says, however busy the page is (without it a
  // late answer from a busy page reads as a finger that stood still before lifting, and no flick follows)
  const touch = (type, x, y, timestamp) => cdp.send('Input.dispatchTouchEvent', { type, timestamp, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  p.swipe = async (x0, y0, x1, y1, ms, mid) => {
    const n = Math.max(2, Math.round(ms / 16)), t0 = Date.now(), at = i => (t0 + i * ms / n) / 1000;
    await touch('touchStart', x0, y0, at(0));
    for (let i = 1; i <= n; i++) {
      const wait = t0 + i * ms / n - Date.now();
      if (wait > 0) await sleep(wait);
      await touch('touchMove', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, at(i));
      if (mid && i === (n >> 1)) await mid();
    }
    await touch('touchEnd', 0, 0, at(n) + .004);
  };
  p.touch = touch;
  p.tap = async (x, y) => { const t0 = Date.now() / 1000; await touch('touchStart', x, y, t0); await sleep(40); await touch('touchEnd', 0, 0, t0 + .04); };
  // where things are: the list (its middle, height, how far it is, whether a row sits exactly on its top edge), the gold card
  p.at = () => p.evaluate(() => {
    const s = document.querySelector('#rankList .rl-scroll'), b = s.getBoundingClientRect(), c = document.querySelector('#rankList .week-tile').getBoundingClientRect();
    const off = Math.min(...[...s.children].map(r => Math.abs(r.getBoundingClientRect().top - b.top)));
    return { top: Math.round(s.scrollTop), max: s.scrollHeight - s.clientHeight, y: Math.round(b.top + b.height / 2), h: Math.round(b.height), whole: off < 1.5 || s.scrollTop >= s.scrollHeight - s.clientHeight - 1, card: { top: Math.round(c.top), h: Math.round(c.height) }, mode: rankMode, k: shownScale(s) };
  });
  return p;
}

module.exports = [
  {
    // fails on the game of before 22 Dec 2026: a flick moved the list as far as the finger went and no further
    name: 'rank scroll: a slow drag follows the finger, a flick carries the list on; both come to rest on a whole row (the owner\'s phone and the smallest, strangers and family)',
    async run(t, { FakeDB, sleep }) {
      for (const size of SIZES) for (const fam of [false, true]) {
        const who = size.join('x') + (fam ? ' family' : ' everyone');
        let p = await open(t, FakeDB, sleep, { size, fam });
        let a = await p.at();
        t.ok(a.max > a.h, who + ': the list is longer than the block', a);
        const d = Math.round(a.h * .4), x = size[0] / 2, dir = a.top > a.max / 2 ? -1 : 1;   // toward the far end
        await p.swipe(x, a.y + d * dir, x, a.y - d * dir, 600); await sleep(1500);
        let b = await p.at();
        t.ok(Math.abs(Math.abs(b.top - a.top) - 2 * d) <= 70, who + ': a slow drag of ' + 2 * d + ' px moved the list about as far — ' + (b.top - a.top));
        t.ok(b.whole, who + ': it rests on a whole row after the drag', b);
        await p.close();
        p = await open(t, FakeDB, sleep, { size, fam });
        a = await p.at();
        await p.swipe(x, a.y + d * dir, x, a.y - d * dir, 80); await sleep(2500);
        b = await p.at();
        const far = Math.abs(b.top - a.top), room = dir > 0 ? a.max - a.top : a.top;
        t.ok(far >= Math.min(room - 1, 2 * d * (size[0] > 350 ? 1.6 : 1.25)), who + ': a flick of ' + 2 * d + ' px carried the list on — ' + far + ' px (room ' + room + ')');
        t.ok(b.whole, who + ': it rests on a whole row after the flick', b);
        t.eq(p.errors, [], who + ': no page errors');
        await p.close();
      }
    },
  },
  {
    // fails on the game of before: the redraw put a new list under the finger and the drag stopped half way
    name: 'rank scroll: fresh scores while a finger moves the list do not cut the drag off; they show once the list is still; another page is drawn right away',
    async run(t, { FakeDB, sleep }) {
      for (const size of SIZES) {
        const who = size.join('x'), p = await open(t, FakeDB, sleep, { size });
        const a = await p.at(), d = Math.round(a.h * .4), x = size[0] / 2, dir = a.top > a.max / 2 ? -1 : 1;
        await p.swipe(x, a.y + d * dir, x, a.y - d * dir, 600, () => p.evaluate(() => { document.querySelector('#rankList .rl-scroll').dataset.old = '1'; renderRanking(); }));
        const up = await p.at(), still = await p.evaluate(() => !!document.querySelector('#rankList .rl-scroll[data-old]'));
        t.ok(Math.abs(Math.abs(up.top - a.top) * a.k - 2 * d) <= 30, who + ': the list followed the finger to the end — ' + Math.round((up.top - a.top) * a.k) + ' of ' + 2 * d);   // (in the finger's px: the smallest phone shows the list scaled, 211 px of list under 180 px of finger read as too far)
        t.ok(still, who + ': the list under the finger was not replaced');
        await sleep(1500);
        const b = await p.at();
        t.eq(await p.evaluate(() => !!document.querySelector('#rankList .rl-scroll[data-old]')), false, who + ': drawn again once it was still');
        t.ok(b.whole && Math.abs(b.top - up.top) <= 47, who + ': and it stayed where she left it', { up: up.top, rest: b.top });
        // a finger down, and she asked for the other page (a tab): that one is not held back
        const week = await p.evaluate(() => { rankHand.down = true; rankMode = 'week'; renderRanking(); const w = !!document.querySelector('#rankList .race-tile'); rankHand.down = false; return w; });
        t.ok(week, who + ': the week page is drawn at once');
        t.eq(p.errors, [], who + ': no page errors');
        await p.close();
      }
    },
  },
  {
    // fails on the game of before: only the pink block answered a finger (324 px of the owner's screen, 136 on the smallest)
    name: 'rank scroll: a finger on the gold card moves the list too (drag and flick); a tap on the card and a sideways swipe on it still work',
    async run(t, { FakeDB, sleep }) {
      for (const size of SIZES) for (const mode of ['all', 'week']) {
        const who = size.join('x') + ' ' + mode;
        let p = await open(t, FakeDB, sleep, { size, mode });
        let a = await p.at();
        const x = size[0] / 2, dir = a.top > a.max / 2 ? -1 : 1, y0 = a.card.top + (dir > 0 ? a.card.h - 12 : 12), y1 = a.card.top + (dir > 0 ? 12 : a.card.h - 12), d = Math.abs(y1 - y0);
        // (the smallest phone: the page itself still scrolls there, so a finger on the card moves the page and the list stays)
        const pageScrolls = await p.evaluate(() => { const g = document.querySelector('#ranking > .scroll'); return g.scrollHeight > g.clientHeight + 1; });
        if (size[0] > 350) t.eq(pageScrolls, false, who + ': the page itself does not scroll on the owner\'s phone');
        await p.swipe(x, y0, x, y1, 600); await sleep(1500);
        let b = await p.at();
        if (pageScrolls) { t.eq(b.top, a.top, who + ': the page scrolls itself: the list stays'); t.eq(p.errors, [], who + ': no page errors'); await p.close(); continue; }
        t.ok(Math.abs(Math.abs(b.top - a.top) - d) <= 70 && Math.sign(b.top - a.top) === dir, who + ': a drag of ' + d + ' px on the card moved the list about as far — ' + (b.top - a.top));
        t.ok(b.whole, who + ': it rests on a whole row', b);
        t.eq(b.mode, mode, who + ': the page did not turn');
        t.eq(await p.evaluate(() => !document.querySelector('#modal').classList.contains('hidden') && !!document.querySelector('#modalBox').innerText.trim()), false, who + ': nothing opened');
        await p.close();
        p = await open(t, FakeDB, sleep, { size, mode });
        a = await p.at();
        await p.swipe(x, y0, x, y1, 80); await sleep(2500);
        b = await p.at();
        const far = Math.abs(b.top - a.top), room = dir > 0 ? a.max - a.top : a.top;
        t.ok(far >= Math.min(room - 1, d * 1.4), who + ': a flick on the card carried the list on — ' + far + ' px for ' + d + ' (room ' + room + ')');
        t.ok(b.whole, who + ': it rests on a whole row after the flick', b);
        // a finger on the list right after stops it and takes over
        t.eq(await p.evaluate(() => rankHand.raf), 0, who + ': the run after the flick is over');
        // a sideways swipe on the card still turns the page
        await p.swipe(dir && mode === 'all' ? 60 : size[0] - 60, a.card.top + 40, mode === 'all' ? size[0] - 60 : 60, a.card.top + 44, 220); await sleep(900);
        t.eq((await p.at()).mode, mode === 'all' ? 'week' : 'all', who + ': a sideways swipe on the card turns the page');
        t.eq(p.errors, [], who + ': no page errors');
        await p.close();
      }
      // a tap on my own picture on the week card still opens my card
      const p = await open(t, FakeDB, sleep, { size: SIZES[0], mode: 'week', fam: true });
      const me = await p.evaluate(() => { const r = document.querySelector('#rankList .race-tile .rfig.me').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await p.tap(...me); await sleep(600);
      t.ok(await p.evaluate(() => !!document.querySelector('#modalBox .rank-card')), 'a tap on my picture on the card opens my card');
      await p.close();
    },
  },
  {
    name: 'rank scroll: after a flick a tap on a row opens that row\'s card (a stranger and a family member), and a finger stops the glide to my own row',
    async run(t, { FakeDB, sleep }) {
      for (const size of SIZES) for (const fam of [false, true]) {
        const who = size.join('x') + (fam ? ' family' : ' everyone'), p = await open(t, FakeDB, sleep, { size, fam });
        const a = await p.at(), d = Math.round(a.h * .4), x = size[0] / 2, dir = a.top > a.max / 2 ? -1 : 1;
        await p.swipe(x, a.y + d * dir, x, a.y - d * dir, 80); await sleep(2500);
        const row = await p.evaluate(() => {
          const s = document.querySelector('#rankList .rl-scroll'), b = s.getBoundingClientRect();
          const r = [...s.querySelectorAll('.rrow:not(.me):not(.gap)')].find(q => { const c = q.getBoundingClientRect(); return c.top >= b.top - 1 && c.bottom <= b.bottom + 1; });
          const c = r.querySelector('.nmt').getBoundingClientRect();
          return { name: r.querySelector('.nmt').textContent, x: c.left + 10, y: c.top + c.height / 2 };
        });
        await p.tap(row.x, row.y); await sleep(600);
        const card = await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden') ? '' : document.querySelector('#modalBox').innerText.replace(/\s+/g, ' '));
        t.ok(card.includes(row.name), who + ': a tap on ' + row.name + ' opens that card', card.slice(0, 80));
        t.eq(p.errors, [], who + ': no page errors');
        await p.close();
      }
      // the list runs to my own row by itself on opening, from its bottom (owner, 23 Dec 2026; here I am the first, so it
      // has the whole list to go); a finger on it stops the run where it is
      const db = new FakeDB({ scores: { pOma: score('Oma', 100), ...many() } });
      const p = await t.phone({ db, routes: ON, size: SIZES[0], state: { ...ME, level: 100, rankScope: 'world' } });
      await p.evaluate(() => { try { closeModal(); } catch (e) { } rankMode = 'all'; show('ranking'); });
      const cdp = await p.context().newCDPSession(p);
      await p.waitForFunction(() => { const s = document.querySelector('#rankList .rl-scroll'); return s && s.scrollTop > 300 && s.scrollTop < s.scrollHeight - s.clientHeight - 40; }, null, { timeout: 8000 });   // the run is on its way
      const box = await p.evaluate(() => { const b = document.querySelector('#rankList .rl-scroll').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box[0], y: box[1] }] });
      const held = await p.evaluate(() => document.querySelector('#rankList .rl-scroll').scrollTop); await sleep(700);
      const later = await p.evaluate(() => document.querySelector('#rankList .rl-scroll').scrollTop);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(900);
      const end = await p.evaluate(() => { const s = document.querySelector('#rankList .rl-scroll'); return { top: s.scrollTop, max: s.scrollHeight - s.clientHeight }; });
      t.ok(Math.abs(later - held) <= 20 && end.top > 100, 'a finger on the list stops the run', { held, later, end });
      t.eq(await p.evaluate(() => !document.querySelector('#modal').classList.contains('hidden') && !!document.querySelector('#modalBox .far-card')), false, 'holding the list still is not a tap on a row');
      await p.close();
    },
  },
  {
    // found by the fresh look of 22 Dec 2026, before it reached anyone
    name: 'rank scroll: after a page swipe a redraw still waits; a new list frees the finger; the tap that stops a run on the card presses nothing; no dead stretch at an end; never at rest on the "···"; a page that scrolls itself keeps the card for itself',
    async run(t, { FakeDB, sleep }) {
      const size = SIZES[0], x = size[0] / 2;
      // 1. she swiped to the other page: fresh scores still wait for a still list
      let p = await open(t, FakeDB, sleep, { size, mode: 'week' });
      let a = await p.at();
      await p.swipe(size[0] - 60, a.card.top + 40, 60, a.card.top + 44, 220); await sleep(1200);
      a = await p.at();
      t.eq(a.mode, 'all', 'swiped to All-time');
      await p.evaluate(() => { document.querySelector('#rankList .rl-scroll').scrollTop = 470; }); await sleep(700);
      a = await p.at();
      const d = Math.round(a.h * .4);
      await p.swipe(x, a.y + d, x, a.y - d, 600, () => p.evaluate(() => { document.querySelector('#rankList .rl-scroll').dataset.old = '1'; renderRanking(); }));
      const up = await p.at();
      t.ok(await p.evaluate(() => !!document.querySelector('#rankList .rl-scroll[data-old]')), 'after a page swipe the list under the finger is not replaced');
      t.ok(Math.abs(up.top - a.top - 2 * d) <= 30, 'and it followed the finger to the end', { from: a.top, to: up.top, d });
      await sleep(1500);
      t.eq(await p.evaluate(() => !!document.querySelector('#rankList .rl-scroll[data-old]')), false, 'drawn again once it was still');
      // a new list while a finger is down (another page): the finger is not "down" for ever
      t.eq(await p.evaluate(() => { rankHand.down = true; rankMode = 'week'; renderRanking(); return rankHand.down; }), false, 'a new list frees the finger');
      await p.close();
      // 2. a flick on the card, then a tap on a row while the list still runs: the list stops, no card opens
      p = await open(t, FakeDB, sleep, { size });
      a = await p.at();
      const dir = a.top > a.max / 2 ? -1 : 1, y0 = a.card.top + (dir > 0 ? a.card.h - 12 : 12), y1 = a.card.top + (dir > 0 ? 12 : a.card.h - 12);
      await p.swipe(x, y0, x, y1, 80); await sleep(120);
      t.ok(await p.evaluate(() => rankHand.raf !== 0), 'the list runs on after the flick on the card');
      await p.tap(x - 60, a.y); await sleep(700);
      const s1 = (await p.at()).top; await sleep(400);
      t.eq(await p.evaluate(() => !document.querySelector('#modal').classList.contains('hidden') && !!document.querySelector('#modalBox').innerText.trim()), false, 'the tap that stops the list opens nothing');
      t.ok(Math.abs((await p.at()).top - s1) <= 47, 'and the list stopped', s1);
      await p.tap(x - 60, a.y); await sleep(600);
      t.ok(await p.evaluate(() => !document.querySelector('#modal').classList.contains('hidden') && !!document.querySelector('#modalBox').innerText.trim()), 'the next tap on a row opens its card');
      await p.close();
      // 4. at the top: down on the card (nothing to move), then back up without lifting: it follows at once
      p = await open(t, FakeDB, sleep, { size });
      await p.evaluate(() => { raceVisit.touched = true; document.querySelector('#rankList .rl-scroll').scrollTop = 0; }); await sleep(600);
      a = await p.at();
      const cy = a.card.top + 30, t0 = Date.now(), pts = [];
      for (let i = 1; i <= 10; i++) pts.push(cy + 8 * i);            // 80 px down
      for (let i = 1; i <= 20; i++) pts.push(cy + 80 - 7 * i);       // 140 px back up
      await p.touch('touchStart', x, cy, t0 / 1000);
      for (let i = 0; i < pts.length; i++) { await sleep(20); await p.touch('touchMove', x, pts[i], (t0 + (i + 1) * 20) / 1000); }
      const held = (await p.at()).top;
      await sleep(200); await p.touch('touchEnd', 0, 0, (Date.now() + 300) / 1000); await sleep(900);
      t.ok(held >= 110, 'the list follows as soon as the finger turns back (140 px up after 80 px down at the top) — ' + held);
      await p.close();
      // 5. a long list of everyone: never at rest with the "···" on the top edge
      p = await open(t, FakeDB, sleep, { size, n: 90 });
      const gapAt = await p.evaluate(() => { const s = document.querySelector('#rankList .rl-scroll'), g = s.querySelector('.rrow.gap'); raceVisit.touched = true; const y = g ? Math.round(g.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop) : -1; if (g) s.scrollTop = y + 2; return y; });
      t.ok(gapAt > 0, 'the list has a "···"', gapAt);
      await sleep(1500);
      const rest = await p.evaluate(() => { const s = document.querySelector('#rankList .rl-scroll'), b = s.getBoundingClientRect().top; const c = [...s.children].find(r => Math.abs(r.getBoundingClientRect().top - b) < 1.5); return c ? c.className : 'none'; });
      t.ok(rest !== 'none' && !/\bgap\b/.test(rest), 'it rests on a row, not on the "···"', rest);
      await p.close();
      // 3. the smallest phone, family week page: when the page itself scrolls, a finger on the card moves the page, not the list as well
      p = await open(t, FakeDB, sleep, { size: SIZES[1], fam: true, mode: 'week' });
      const pageScrolls = await p.evaluate(() => { const g = document.querySelector('#ranking > .scroll'); return g.scrollHeight > g.clientHeight + 1; });
      a = await p.at();
      // (where every phone draws the owner's picture the page does not scroll and the list stands at its end, at my own row: the finger then goes down, so the list has somewhere to go)
      if (pageScrolls || !a.top) await p.swipe(160, a.card.top + a.card.h - 12, 160, a.card.top + 12, 600); else await p.swipe(160, a.card.top + 12, 160, a.card.top + a.card.h - 12, 600);
      await sleep(1200);
      const b = await p.at();
      if (pageScrolls) t.eq(b.top, a.top, 'the page scrolls itself here: the list stays');
      else t.ok(b.top !== a.top, 'the page does not scroll here: the card moves the list', { a: a.top, b: b.top });
      t.eq(p.errors, [], 'no page errors');
      await p.close();
    },
  },
];
