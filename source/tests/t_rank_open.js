/* The ranking opens with a run (owner, 23 Dec 2026: "The animation from when you go to the leaderboard show should start
   at the bottom of the ranking and slowly stop at your place. At the same place of the bar at the top. Not so slow as
   now", and on the first film: "it should start from the bottom and go from faster to slow untill your at you name with
   a nice animation. The same time the top animation is finished the bottom should be too"). The list stands at its
   bottom, starts its run with the bar on the week card, gets slower all the way and stops with my own row in view; the
   row lands with a pop, and that is over when the last move on the card is. Before: the list stood at the top for 2
   seconds, arrived after 2.9 and its row pulsed until 4.5. Names are invented. */
'use strict';
const D = '2026-12-21', NOW = Date.parse(D + 'T15:00:00'), ME = 'test-open';
const ON = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const card = (name, pts) => ({ name, avatar: '🌷', points: 5000, level: 50, j: 3, t: NOW - 7e6, wk: D, wkPts: pts, wkV: 2 });
const seed = place => { const members = {}; let k = 0;
  for (let i = 1; i <= 12; i++) { if (i === place) members[ME] = card('Sanne', 260 - i * 20); else members['test-o' + k] = card('Familielid ' + (++k), 260 - i * 20); }
  return { scores: { [ME]: { name: 'Sanne', avatar: '😎', level: 120, points: 12000, t: 1 } }, circles: { cfam: { name: 'De Jansens', owner: ME, kind: 'founder', cap: 24, n: 12, t: NOW - 20 * 864e5, members } }, myCircles: { [ME]: { cfam: NOW - 5e8 } } }; };
const state = { pid: ME, name: 'Sanne', avatar: '😎', theme: 'sunflower', bg: 'sunfield', econV: 2, seen: { all: 1 }, coins: 300, level: 120, circleCur: 'cfam', rankScope: 'fam', seenIntro: true };

async function open(t, FakeDB, sleep, { size = [392, 785], place = 7, calm = false }) {
  const p = await t.phone({ size, state, db: new FakeDB(seed(place)), routes: ON, day: D, init: () => { window.__familyLaunch = true; } });
  if (calm) await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.evaluate(pts => { ensureWeek().pts = pts; return fetchCircleRanking().catch(() => {}); }, 260 - place * 20);
  await sleep(300);
  // every frame of the visit: [ms since it opened, how far the list is, how far it can go, my row's top in the list, the row height]
  await p.evaluate(() => { window.__run = []; S.seatNews = 0; closeModal(); rankMode = 'week'; show('home');
    const tick = () => { const s = document.querySelector('#rankList .rl-scroll'), m = s && s.querySelector('.rrow.me');
      if (s && curScreen === 'ranking' && raceVisit.t0) __run.push([performance.now() - raceVisit.t0, s.scrollTop, s.scrollHeight - s.clientHeight, m ? (m.getBoundingClientRect().top - s.getBoundingClientRect().top) / shownScale(s) : null, m ? m.offsetHeight : 0, s.clientHeight]);
      requestAnimationFrame(tick); };
    requestAnimationFrame(tick); document.querySelector('#btnRanking').click(); });
  return p;
}

module.exports = [{
  name: 'ranking opens: the list starts at its bottom, runs up, slows down and gets slower all the way and lands on my row when the card above is done; 392x785 and 320x568',
  async run(t, { FakeDB, sleep }) {
    for (const size of [[392, 785], [320, 568]]) {
      const p = await open(t, FakeDB, sleep, { size }), tag = size.join('x');
      await p.waitForFunction(() => curScreen === 'ranking' && document.querySelector('#rankList .track > i'));
      // (read while they run: a finished one is gone) the bar's start, my row's pop, and when the last move on the card and in the list ends
      const moves = await p.evaluate(() => { const of = sel => [...document.querySelectorAll(sel)].flatMap(e => e.getAnimations()).filter(a => a.effect.getComputedTiming().iterations !== Infinity);
        const end = sel => Math.round(Math.max(0, ...of(sel).map(a => a.effect.getComputedTiming().endTime))), named = (sel, n) => of(sel).find(a => a.animationName === n)?.effect.getComputedTiming();
        return { bar: Math.round(named('#rankList .track > i', 'raceFill')?.delay ?? -1), pop: Math.round(named('#rankList .rrow.me', 'rowSpot')?.delay ?? -1), top: end('#rankList .race-tile, #rankList .race-tile *'), list: end('#rankList .rl-scroll .rrow') }; });
      await sleep(2900);
      const { run, rules } = await p.evaluate(() => ({ run: __run, rules: { spot: RACE_RULES.spotMs, glide: RACE_RULES.glideMs } }));
      const first = run[0], last = run[run.length - 1], end = rules.spot + rules.glide;
      t.ok(first && first[2] > 100, tag + ': the list is longer than its box (else there is nothing to see)', first);
      t.ok(first[1] >= first[2] - 1, tag + ': the first frame shows the bottom of the list', first);
      t.ok(run.filter(f => f[0] < rules.spot - 40).every(f => f[1] >= f[2] - 1), tag + ': it waits there until the bar starts');
      const ups = run.filter((f, i) => i && f[1] > run[i - 1][1] + 1.5).map(f => Math.round(f[0]));
      t.eq(ups, [], tag + ': it only runs up, never back down');
      t.ok(last[3] > 20 && last[3] + last[4] <= last[5] + 1, tag + ': it ends with my row whole in the box, one row from the top', last);
      const arrived = run.find(f => Math.abs(f[1] - last[1]) < 1.5);
      t.ok(arrived[0] <= 2100, tag + ': it is there within 2.1 seconds (was 2.9)', Math.round(arrived[0]));
      t.ok(Math.abs(arrived[0] - end) <= 250, tag + ': which is the end of its run', [Math.round(arrived[0]), end]);
      t.eq(moves.bar, rules.spot, tag + ': the list starts its run when the bar on the week card starts (style.css raceFill = race.js spotMs)');
      t.eq(moves.pop, end, tag + ': my row pops when the list has landed on it (style.css rowSpot = race.js spotMs + glideMs)');
      t.ok(moves.top > 0 && Math.abs(moves.top - moves.list) <= 200 && moves.list <= 2700, tag + ': the card and the list are done together, within 2.7 seconds (the list was done after 4.7)', moves);
      const way = ms => (first[1] - run.find(f => f[0] >= ms)[1]) / (first[1] - last[1]);
      const half = way(rules.spot + rules.glide / 2), late = 1 - way(rules.spot + rules.glide * .75);
      t.ok(half > .68, tag + ': it is fast first (two thirds of the way and more in the first half of the time)', Math.round(half * 100));
      t.ok(late > .03, tag + ': and the slowing down shows to the end: it still moves in the last quarter of the time', Math.round(late * 100));
      await p.ctx.close();
    }
  },
}, {
  name: 'ranking opens: last in the list it just stands at the bottom, first it ends at the top, and with reduced motion nothing runs',
  async run(t, { FakeDB, sleep }) {
    let p = await open(t, FakeDB, sleep, { place: 12 }); await sleep(2500);
    let run = await p.evaluate(() => __run);
    t.ok(run.every(f => f[1] >= f[2] - 1), 'last: the list stays at its bottom, where my row is', [run[0], run[run.length - 1]]);
    await p.ctx.close();
    p = await open(t, FakeDB, sleep, { place: 1 }); await sleep(2500);
    run = await p.evaluate(() => __run);
    t.ok(run[0][1] >= run[0][2] - 1 && run[run.length - 1][1] === 0, 'first: from the bottom all the way to the top', [run[0], run[run.length - 1]]);
    await p.ctx.close();
    p = await open(t, FakeDB, sleep, { calm: true }); await sleep(2500);
    run = await p.evaluate(() => __run);
    const stops = [...new Set(run.map(f => Math.round(f[1])))];
    t.ok(run[0][1] === 0 && stops.length <= 2, 'reduced motion: the list opens at the top and is put on my row in one step', stops);
    const end = run[run.length - 1];
    t.ok(end[3] > 20 && end[3] + end[4] <= end[5] + 1, 'reduced motion: my row is in view', end);
    await p.ctx.close();
  },
}, {
  // 🌐 Iedereen: its first scores come in a moment after the screen opened, and the run still starts at the bottom
  name: 'ranking opens: a list whose scores come in just after the screen opened still starts its run at the bottom',
  async run(t, { FakeDB, sleep }) {
    const scores = { [ME]: { name: 'Sanne', avatar: '😎', frame: 'none', level: 20, points: 1020, wk: D, wkV: 2, wkPts: 20, t: 1 } };
    for (let i = 1; i <= 45; i++) scores['pw' + i]   /* (not test-: those stay out of 🌐 Iedereen) */ = { name: 'Speler ' + i, avatar: '🌷', frame: 'none', level: i, points: 1000 + i, wk: D, wkV: 2, wkPts: i, t: 1, online: 0 };
    const p = await t.phone({ size: [392, 785], db: new FakeDB({ scores }), routes: ON, day: D, state: { ...state, level: 20, circleCur: '', rankScope: 'world' } });
    await p.evaluate(() => { window.__run = []; try { closeModal(); } catch (e) { } rankMode = 'all';
      const tick = () => { const s = document.querySelector('#rankList .rl-scroll');
        if (s && curScreen === 'ranking' && raceVisit.t0 && s.scrollHeight > s.clientHeight + 100) __run.push([performance.now() - raceVisit.t0, s.scrollTop, s.scrollHeight - s.clientHeight]);
        requestAnimationFrame(tick); };
      requestAnimationFrame(tick); show('ranking'); });
    await sleep(2900);
    const run = await p.evaluate(() => __run), first = run[0], last = run[run.length - 1];
    t.ok(first && first[0] < 400, 'the long list was there before the run started', first && Math.round(first[0]));
    t.ok(first[1] >= first[2] - 1, 'and it stands at its bottom', first);
    t.eq(run.filter((f, i) => i && f[1] > run[i - 1][1] + 1.5).length, 0, 'it only runs up');
    t.ok(last[1] > 0 && last[1] < last[2] - 100, 'and ends at my row, in the middle of the list', last);
    await p.ctx.close();
  },
}];
