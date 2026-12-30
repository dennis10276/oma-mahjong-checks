/* Real-player ranking regressions. All data uses the local fake database. */
'use strict';
module.exports = [{
  name: 'real rankings: a climb in the week ranking on the win screen has no 📅 (that is the daily puzzle\'s)',
  async run(t, { FakeDB, startLevel, solve }) {
    const p = await t.phone({ state: { name: 'Oma', pid: 'oma', level: 12, toolsSeen: true, sunSeen: true }, db: new FakeDB({ scores: {
      greta: { name: 'Greta', points: 90000, level: 40, stars: 99, wk: '2026-10-05', wkV: 2, wkPts: 5 }
    } }) });
    await startLevel(p, 12); await solve(p, 3800);
    const line = await p.evaluate(() => { const l = document.querySelector('.win-rank-up'); return l ? l.textContent : ''; });   // (the line waits for the climb: textContent)
    t.ok(/#2 → #1/.test(line) && !/📅/.test(line), 'the week climb line without a calendar', line);
    const week = await p.evaluate(() => [tx('winWeek'), tx('chase', 2, 10, 'x'), tx('climbWeek')].join(' | '));
    t.ok(!/📅/.test(week), 'the other week lines of the win screen and the climb pop-up neither', week);
  }
}, {
  /* The owner, 25 Dec 2026, on the film of the family box: "I want new and make it as easy scrollable as possible". Before that day
     only a finger on the rows moved the list; on the title or the pink edge it did nothing. */
  name: 'real rankings: a finger anywhere on the pink family box of the win screen moves its list',
  async run(t, { FakeDB, startLevel, solve, sleep }) {
    const scores = Object.fromEntries(Array.from({ length: 23 }, (_, i) => ['fam' + i, { name: 'Family ' + i, points: 50000, level: 25, wk: '2026-10-05', wkPts: 10000 + i }]));
    const p = await t.phone({ size: [392, 785], state: { name: 'Oma', pid: 'oma', level: 12, toolsSeen: true }, db: new FakeDB({ scores }) });
    await startLevel(p, 12); await solve(p, 3800);
    await p.waitForFunction(() => document.querySelector('#wFamily .fam-scroll')?.dataset.rows === '4'); await sleep(1500);
    await p.evaluate(() => { document.querySelector('#wFamily .fam-scroll').scrollTop = 10 * 38; }); await sleep(600);
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, x, y, timestamp) => cdp.send('Input.dispatchTouchEvent', { type, timestamp, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const swipe = async (x, y0, y1, ms, hold = 0) => {   // (every touch carries its own time: the finger's speed is what the test says)
      const n = Math.max(2, Math.round(ms / 16)), t0 = Date.now() / 1000;
      await touch('touchStart', x, y0, t0);
      for (let i = 1; i <= n; i++) { await sleep(ms / n); await touch('touchMove', x, y0 + (y1 - y0) * i / n, t0 + i * ms / n / 1000); }
      if (hold) await sleep(hold);
      const held = await p.evaluate(() => document.querySelector('#wFamily .fam-scroll').scrollTop);
      await touch('touchEnd', 0, 0, t0 + (ms + hold) / 1000);
      return held;
    };
    const at = () => p.evaluate(() => { const sc = document.querySelector('#wFamily .fam-scroll'); return { top: sc.scrollTop, row: sc.querySelector('.fam-row').offsetHeight, max: sc.scrollHeight - sc.clientHeight }; });
    const spot = sel => p.evaluate(sel => { const b = document.querySelector(sel).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, left: b.left, top: b.top, bottom: b.bottom }; }, sel);
    const title = await spot('#wFamily .fam-title'), start = await at();
    // slowly, and held still before lifting: the list goes with the finger, one to one
    const held = await swipe(title.x, title.y, title.y + 60, 300, 250); await sleep(900);
    t.ok(Math.abs(start.top - held - 60) <= 3, 'a finger on the title pulled 60 px down: the list went 60 px with it', { start, held });
    const slow = await at();
    t.ok(slow.top % slow.row < 1 || slow.row - slow.top % slow.row < 1, 'let go, it rests on a whole row', slow);
    t.eq(await p.evaluate(() => curScreen), 'game', 'and that drag did not open the ranking');
    // a quick flick: the list runs on after the finger is gone
    const flicked = await swipe(title.x, title.y + 60, title.y - 20, 80); await sleep(1500);
    const fast = await at();
    t.ok(fast.top - flicked > 2 * fast.row, 'a flick up on the title: the list runs on by itself', { flicked, fast });
    t.ok(fast.top % fast.row < 1 || fast.row - fast.top % fast.row < 1 || fast.top >= fast.max - 1, 'and rests on a whole row again', fast);
    // the pink edge beside the rows works too
    const box = await spot('#wFamily .fam-box'), edge = await at();
    const edged = await swipe(box.left + 3, box.bottom - 40, box.bottom - 90, 300, 250); await sleep(700);
    t.ok(Math.abs(edged - edge.top - 50) <= 3 || edged >= edge.max - 1, 'a finger on the pink edge moves the list as well', { edge, edged });
    // fresh standings wait while a finger is on the box
    await touch('touchStart', box.left + 3, box.bottom - 40, Date.now() / 1000);
    const mark = await p.evaluate(() => { const sc = document.querySelector('#wFamily .fam-scroll'); sc.dataset.mark = '1'; winFamilyRefresh(); return document.querySelector('#wFamily .fam-scroll').dataset.mark; });
    t.eq(mark, '1', 'fresh standings do not replace the list under a finger');
    await touch('touchEnd', 0, 0, Date.now() / 1000); await sleep(400);
    // a plain tap on the title still opens the ranking
    await p.tap('#wFamily .fam-title'); await sleep(600);
    t.eq(await p.evaluate(() => curScreen), 'ranking', 'a tap on the title opens the ranking, as before');
    t.eq(p.errors, [], 'no page errors');
  }
}, {
  /* The Checker, 25 Dec 2026: on a phone other than the owner's the pop-up is drawn smaller, and the last step to a whole row
     was measured on the screen but taken in the list's own pixels: too short, so the list came to rest in two or three nudges. */
  name: 'real rankings: on a smaller phone the family box of the win screen comes to rest on a whole row in one step',
  async run(t, { FakeDB, startLevel, solve, sleep }) {
    const scores = Object.fromEntries(Array.from({ length: 23 }, (_, i) => ['fam' + i, { name: 'Family ' + i, points: 50000, level: 25, wk: '2026-10-05', wkPts: 10000 + i }]));
    const p = await t.phone({ size: [320, 568], state: { name: 'Oma', pid: 'oma', level: 12, toolsSeen: true }, db: new FakeDB({ scores }) });
    await p.emulateMedia({ reducedMotion: 'reduce' });   // (the step at once, so that the steps can be counted)
    await startLevel(p, 12); await solve(p, 3800);
    await p.waitForFunction(() => +document.querySelector('#wFamily .fam-scroll')?.dataset.rows >= 2); await sleep(1500);
    const was = await p.evaluate(() => {
      const sc = document.querySelector('#wFamily .fam-scroll'), to = sc.scrollTo.bind(sc);
      window.__steps = []; sc.scrollTo = o => { window.__steps.push(o.top); to(o); };
      const row = sc.querySelector('.fam-row').offsetHeight;
      sc.scrollTop = 8 * row + 15;
      return { row, scale: sc.getBoundingClientRect().height / sc.offsetHeight };
    });
    t.ok(was.scale < 0.95, 'this phone draws the pop-up smaller', was);
    await sleep(1500);
    const now = await p.evaluate(() => ({ top: document.querySelector('#wFamily .fam-scroll').scrollTop, steps: window.__steps }));
    t.eq(now.steps.length, 1, 'one step to rest', now);
    t.ok(Math.abs(now.top - 8 * was.row) < 1, 'on a whole row, the nearest', { ...now, ...was });
    t.eq(p.errors, [], 'no page errors');
  }
}, {
  name: 'real rankings: overtaking stays inside the win screen and next level needs no rank popup',
  async run(t, { FakeDB, startLevel, solve, sleep }) {
    const p = await t.phone({ state: { name: 'Oma', pid: 'oma', level: 12, toolsSeen: true, sunSeen: true }, db: new FakeDB({ scores: {
      greta: { name: 'Greta', points: 1000, level: 12, stars: 33, wk: '2026-10-05', wkPts: 100 }
    } }) });
    await startLevel(p, 12); await solve(p, 3800);
    t.ok(await p.locator('.win-rank-up').count() === 1, 'rank-up displayed within win');
    t.ok((await p.locator('.win-rank-up').innerText()).includes('Greta'), 'real overtaken player named');
    t.eq(await p.locator('#wFamily .fam-row').count(), 2, 'real family and self only');
    await p.evaluate(() => document.querySelector('#wNext').click()); await sleep(800);
    t.eq(await p.locator('#clOk').count(), 0, 'no separate ranking popup');
  }
}, {
  name: 'real rankings: larger groups show nearby real players with full leaderboard access',
  async run(t, { FakeDB, startLevel, solve }) {
    const scores = Object.fromEntries(Array.from({ length: 9 }, (_, i) => ['fam' + i, { name: 'Family ' + i, points: 50000, level: 25, wk: '2026-10-05', wkPts: 10000 + i }]));
    const p = await t.phone({ size: [375, 560], state: { name: 'Oma', pid: 'oma', level: 12, toolsSeen: true }, db: new FakeDB({ scores }) });
    await startLevel(p, 12); await solve(p, 3800);
    /* The owner, 24 Dec 2026: "show 4 rows including you and that you can scroll in the block to other places if the ranking just as
       in leaderboard but smaller". Before that day the box held three rows and no more. Everyone is in the box now; it shows four
       rows at once, on a phone too low for that fewer (the buttons stay big), and scrolls inside itself. */
    const box = () => p.evaluate(() => { const sc = document.querySelector('#wFamily .fam-scroll'), v = sc.getBoundingClientRect(), all = [...sc.querySelectorAll('.fam-row')];
      const seen = all.filter(r => { const q = r.getBoundingClientRect(); return q.top >= v.top - 2 && q.bottom <= v.bottom + 2; });
      const modal = document.querySelector('#modalBox'), next = document.querySelector('#wNext');
      return { all: all.length, seen: seen.length, me: seen.findIndex(r => r.classList.contains('me')), rows: +sc.dataset.rows, scrolls: sc.scrollHeight > sc.clientHeight + 1, top: sc.scrollTop,
        fit: Number(modal.style.getPropertyValue('--fit')) || 1, scale: popScale(modal), next: next.offsetHeight, flow: getComputedStyle(sc).overflowY }; });
    const low = await box();
    t.ok(low.all === 10 && low.seen === low.rows && low.seen >= 2 && low.seen < 4 && low.me >= 0 && low.scrolls && low.flow === 'auto', 'a low phone: the whole family is in the box, fewer than four rows show at once, mine among them, the rest a scroll away', low);
    t.eq(low.next, 109, 'and Volgende keeps its full size there', low);
    t.eq(await p.locator('#wFamily .me').count(), 1, 'own row once');
    t.eq(await p.locator('#wFamily .fam-title.go').count(), 1, 'full leaderboard reachable through the family box (2.02: no separate link under it)');
    await p.setViewportSize({ width: 390, height: 820 });
    await p.waitForFunction(() => document.querySelector('#wFamily .fam-scroll')?.dataset.rows === '4');
    const high = await box();
    t.ok(high.seen === 4 && high.me >= 0 && high.me <= 1 && high.scrolls && Math.abs(high.fit - high.scale) < 0.002, 'a phone with room: four rows, mine first or right under who is just above me; drawn at full size', high);
    // scrolling in the box reaches the other places, and fresh standings leave the box where the player scrolled it
    const moved = await p.evaluate(() => { const sc = document.querySelector('#wFamily .fam-scroll'); sc.scrollTop = sc.scrollHeight; return sc.scrollTop > 100 && sc.querySelector('.fam-row:last-child').getBoundingClientRect().bottom <= sc.getBoundingClientRect().bottom + 2; });
    t.ok(moved, 'scrolled to the end: the last place is in view');
    await p.waitForFunction(() => +document.querySelector('#wFamily').dataset.at > 100);   // (the scroll is noted when the browser tells of it, a frame later)
    // easy to scroll (the owner, 25 Dec 2026: "make it nice and easy to scroll in it"): a bar shows where the list stands, and the list rests on a whole row
    const bar = () => p.evaluate(() => { const b = document.querySelector('#wFamily .fam-where').getBoundingClientRect(), v = document.querySelector('#wFamily .fam-scroll').getBoundingClientRect(); return { up: Math.round(b.top - v.top), down: Math.round(v.bottom - b.bottom), high: Math.round(b.height), box: Math.round(v.height) }; });
    const barEnd = await bar();
    t.ok(barEnd.down <= 2 && barEnd.up > 20 && barEnd.high > 20 && barEnd.high < barEnd.box, 'at the end of the list the bar stands at the foot of the box', barEnd);
    /* Fresh standings put a new list in the box, by themselves every 15 seconds (main.js): the list is looked up again after the wait.
       Holding on to the old one made this red on 29 Dec 2026, on a machine just slow enough. So it is done on purpose here. */
    const rest = await p.evaluate(async () => { const list = () => document.querySelector('#wFamily .fam-scroll'), old = list(), row = old.querySelector('.fam-row').offsetHeight; old.scrollTop = row + 12;
      await new Promise(r => setTimeout(r, 500)); winFamilyRefresh(); await new Promise(r => setTimeout(r, 1200));
      const at = list().scrollTop, fresh = list() !== old; list().scrollTop = list().scrollHeight; return { at, row, fresh }; });
    t.ok(rest.fresh && Math.abs(rest.at - rest.row) < 1, 'let go between two rows, the list comes to rest on a whole row, also with fresh standings in between', rest);   // (to the part of a pixel: the pop-up is drawn with zoom)
    await p.waitForFunction(() => +document.querySelector('#wFamily').dataset.at > 100);
    await new Promise(r => setTimeout(r, 300));   // (the list is still: fresh standings wait for that)
    const highBox = await p.evaluate(() => document.querySelector('#wFamily .fam-scroll').offsetHeight);
    // (a heart takes the pop-up out and puts it back, keepModal: the Checker saw the box jump to places 1 to 4 after every heart)
    await p.evaluate(() => { const resume = keepModal(); resume(); winFamilyRefresh(); });
    t.eq(await p.evaluate(() => document.querySelector('#wFamily .fam-scroll').offsetHeight), highBox, 'and the box is as high as it was');
    const kept = await box();
    t.ok(kept.top > 100 && kept.rows === 4 && kept.all === 10, 'fresh standings: the same four rows, still where it was scrolled to', kept);
    /* The owner, 24 Dec 2026: first "not a fan of the double line if your at the bottom of the table" (my row had the ranking's pink line
       around it, right on the box's edge), then, on the look before that: "make the familie deze week like this". So the rows have no
       cards and no line around mine: dashed lines between them, my row soft white. The box itself has the ranking block's pink. */
    const rowLook = await p.evaluate(() => { const me = getComputedStyle(document.querySelector('#wFamily .fam-row.me')), other = document.querySelector('#wFamily .fam-row:not(.me) + .fam-row:not(.me)'), o = getComputedStyle(other);
      const box = getComputedStyle(document.querySelector('#wFamily .fam-box')), probe = document.createElement('div'); probe.style.border = '1px solid var(--fam-line)'; document.body.appendChild(probe); const line = getComputedStyle(probe).borderTopColor; probe.remove();
      return { meShadow: me.boxShadow, otherShadow: o.boxShadow, otherBg: o.backgroundColor, dashed: o.borderTopStyle, boxLine: box.borderTopColor === line }; });
    t.eq(rowLook, { meShadow: 'none', otherShadow: 'none', otherBg: 'rgba(0, 0, 0, 0)', dashed: 'dashed', boxLine: true }, 'rows without cards or a line around mine, dashed lines between them; the box takes its pink from the ranking block\'s place');
  }
}];
