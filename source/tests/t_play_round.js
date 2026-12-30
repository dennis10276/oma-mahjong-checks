/* What a round of playing every level by hand and by machine brought up (23 Dec 2026), one test per bug. */
'use strict';
const DAAN = { name: 'Daan', pid: 'test-daan', level: 60, toolsSeen: true, sunSeen: true };
const left = p => p.evaluate(() => [G.alive.reduce((a, b) => a + b, 0), G.tray.length, G.elapsed > 0]);
// plays the board until `keep` tiles are left (the solver's own way; a face-down tile takes two taps)
const playTo = (p, keep) => p.evaluate(keep => {
  const path = __mj.solveNow(80000);
  for (const [k, i] of path.entries()) {
    if (aliveCount() <= keep) break;
    if (!G.alive[i]) continue;
    onTap(i);
    const twinNext = path[k + 1] !== undefined && faceOf(path[k + 1]) === faceOf(i) && G.tray.length >= 3 && G.peek === i;
    if (G.alive[i] && !twinNext) onTap(i);
  }
  return aliveCount();
}, keep);

module.exports = [
  {
    name: 'daily time: one helper from its own button counts once (30 seconds), not twice',
    async run(t, { modal, click, solve, sleep }) {
      const p = await t.phone({ state: { ...DAAN, peekStock: 2, undoStock: 2, econV: 2 } });
      await p.evaluate(() => __mj.startDaily(todayKey())); await sleep(1300);
      await p.evaluate(() => { G.elapsed = 100; });
      await p.evaluate(() => $('#btnPeek').click()); await sleep(300);
      t.ok((await modal(p)).buttons.includes('hYes'), 'Spieken asks first');
      await click(p, '#hYes'); await sleep(300);
      t.eq(await p.evaluate(() => [G.peekUsed, G.undoUsed | 0, G.rescued]), [1, 0, true], 'one helper used');
      await sleep(5000);
      await solve(p, 4000);
      const r = await p.evaluate(() => ({ k: S.dayT.k, f: S.dayT.f, el: G.elapsed }));
      t.ok(r.k === 1 && Math.abs(r.f - r.el - 30) <= .011, 'one helper, 30 seconds (the time is cut to hundredths)', r);
    },
  },
  {
    name: 'leaving in the second between the last pair and the win pop-up never costs the win',
    async run(t, { startLevel, modal, sleep }) {
      for (const how of ['back', 'home']) {
        const p = await t.phone({ state: { ...DAAN, level: 40 } });   // (below 50: she takes the last pair herself)
        await startLevel(p, 40);
        await playTo(p, 1);
        await sleep(400);
        await p.evaluate(how => {
          const path = __mj.solveNow(80000); for (const i of path) { onTap(i); if (G.alive[i]) onTap(i); }
          if (how === 'back') handleBack(); else $('#btnHome').click();
          $('#btnRestart').click();
        }, how);
        t.eq(await p.evaluate(() => [aliveCount(), G.tray.length, curScreen, modalFree()]), [0, 0, 'game', true], how + ': the board is empty, she stays until the pop-up');
        await sleep(2600);
        t.eq(await p.evaluate(() => [curScreen, S.level, S.stars[40] > 0]), ['game', 41, true], how + ': the level is won');
        t.ok((await modal(p)).buttons.includes('wNext'), how + ': and its pop-up stands on the board');
      }
    },
  },
  {
    name: 'leaving right after the 4th tile: the loss pop-up never opens on the home screen, and nobody is locked in',
    async run(t, { startLevel, modal, click, sleep }) {
      const p = await t.phone({ state: DAAN });
      await startLevel(p, 60);
      await p.evaluate(() => {
        for (let n = 0; n < 40 && G.tray.length < 4; n++) { const i = G.tiles.findIndex((x, k) => canTake(k) && x.face !== JOKER && !trayHas(faceOf(k)) && !(G.peek >= 0 && G.peek !== k && faceOf(G.peek) === faceOf(k))); if (i < 0) break; onTap(i); }
        handleBack(); $('#btnHome').click();
      });
      t.eq(await p.evaluate(() => [G.tray.length, curScreen]), [4, 'game'], 'the tray is full, she stays');
      await sleep(1500);
      t.ok((await modal(p)).buttons.includes('sRetry'), 'the pop-up stands on the board');
      await click(p, '#sMenu'); await sleep(500);
      t.eq(await p.evaluate(() => curScreen), 'home', 'Menu goes home');
      // a board whose pop-up never comes: the buttons work again after a moment
      await startLevel(p, 60);
      await p.evaluate(() => { G.overShown = true; handleBack(); });
      t.eq(await p.evaluate(() => curScreen), 'game', 'first she waits');
      await sleep(3200);
      await p.evaluate(() => handleBack());
      t.eq(await p.evaluate(() => curScreen), 'home', 'then Back works again');
    },
  },
  {
    name: 'a half-played board waits for her, also when the browser bar made the screen higher or lower',
    async run(t, { sleep }) {
      for (const [start, what] of [['__mj.startSun(30)', 'sunny 30'], ['__mj.startLevel(20)', 'steep 20']]) for (const [a, b] of [[785, 729], [664, 745]]) {
        const p = await t.phone({ size: [392, a], state: { ...DAAN, sun: { level: 30, stars: {}, pts: {}, careAt: {} } } });
        await p.evaluate(start); await sleep(1300);
        const all = await p.evaluate(() => G.tiles.length);
        await playTo(p, all - 20); await sleep(700);
        const was = await left(p);
        t.ok(was[0] <= all - 20, `${what}: twenty tiles gone`, was);
        await p.setViewportSize({ width: 392, height: b });
        await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await sleep(300);
        await p.evaluate(start); await sleep(1300);
        t.eq(await left(p), was, `${what}, ${a} to ${b} high: she goes on where she was`);
        const out = await p.evaluate(() => { const w = $('#boardWrap').getBoundingClientRect(); return G.tiles.filter((x, i) => G.alive[i]).filter(x => { const r = x.el.getBoundingClientRect(); return r.left < w.left - 1 || r.right > w.right + 1 || r.top < w.top - 1 || r.bottom > w.bottom + 1; }).length; });
        t.eq(out, 0, `${what}, ${a} to ${b} high: every tile inside the board area`);
      }
    },
  },
  {
    name: 'the joker takes a tile that is still flying to the tray (two quick taps), both ways round',
    async run(t, { startLevel, sleep }) {
      const p = await t.phone({ state: { ...DAAN, level: 45 } });
      const pair = () => p.evaluate(() => { const j = G.tiles.findIndex((x, i) => x.face === JOKER && canTake(i)), o = G.tiles.findIndex((x, i) => x.face !== JOKER && canTake(i) && !G.down[i]); return j < 0 || o < 0 ? null : [j, o]; });
      let lv = 0;
      for (let k = 30; k < 50 && !lv; k++) { await startLevel(p, k); if (await pair()) lv = k; }
      if (!t.ok(lv, 'a level with an open joker')) return;
      for (const jokerFirst of [false, true]) {
        await p.evaluate(() => restart()); await sleep(900);
        const [j, o] = await pair(), n = (await left(p))[0];
        await p.evaluate(([a, b]) => { onTap(a); onTap(b); }, jokerFirst ? [j, o] : [o, j]);
        await sleep(900);
        t.eq((await left(p)).slice(0, 2), [n - 3, 0], `${jokerFirst ? 'joker first' : 'tile first'}: the joker, the tile and its twin are gone, the tray is empty`);
      }
    },
  },
  {
    name: '"show me where to start" never fills the tray: with 3 waiting it turns the face-down twin first (levels 250, 364, 367, 380, 381, 393)',
    async run(t, { startLevel, sleep }) {
      const p = await t.phone({ state: { ...DAAN, level: 400 } });
      let pairs = 0;
      for (const lv of [250, 364, 367, 380, 381, 393]) {
        await startLevel(p, lv);
        const r = await p.evaluate(async () => {
          let pair = 0; const was = G;
          CoachDeciding.clockGuide();
          for (let k = 0; k < 90 && Board.own('help').guide; k++) {
            const i = Board.own('help').handAt;
            if (G.tray.length >= 3 && G.down[i] && G.peek !== i && !trayHas(faceOf(i))) pair++;
            onTap(i);
            await new Promise(r => setTimeout(r, 60));
          }
          return { pair, lost: G !== was || !!G.overShown || G.tray.length >= 4, clock: !clockOn(), guide: !!Board.own('help').guide };
        });
        t.eq([r.lost, r.clock, r.guide], [false, true, false], `level ${lv}: tapping where the hand is catches the clock, the try goes on`);
        pairs += r.pair;
      }
      t.ok(pairs >= 4, 'levels where the way needs a face-down twin with 3 waiting are in it', pairs);
    },
  },
];
