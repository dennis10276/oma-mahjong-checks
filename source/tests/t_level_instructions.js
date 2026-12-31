'use strict';
const seen = { gold: 1, joker: 1, joker2: 1, ice: 1, lock: 1, clock: 1, clockMoves: 1, trayPair: 1 };
// plays the lesson by following the hand, then presses the button that appears at the end
const finish = async p => {
  for (let k = 0; k < 8 && !(await p.evaluate(() => introRun.lesson.over)); k++) {
    await p.waitForFunction(() => introRun.lesson.over || introRun.lesson.at != null && document.querySelector('.lesson-hand'));
    if (await p.evaluate(() => introRun.lesson.over)) break;
    const [x, y] = await p.evaluate(() => { const r = G.tiles[introRun.lesson.at].el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await p.mouse.click(x, y); await new Promise(r => setTimeout(r, 700));
  }
  const kind = await p.locator('#introPanel').getAttribute('data-kind');
  await p.locator('#ntGo').click();
  await p.waitForFunction(k => !introRun || introRun.lesson && introRun.lesson.kind !== k, kind);
};
module.exports = [
  { name: 'level instructions: required ice and lock examples run in order, block play and back, survive reopening and persist only after acknowledgment', async run(t, { click, modal }) {
    const p = await t.phone({ size: [360, 640], state: { name: 'Daan', level: 45, sunSeen: true, seenSp: { ...seen, ice: 0, lock: 0 } } });
    await p.evaluate(() => startLevel(45));
    t.eq(await p.locator('#introPanel').getAttribute('data-kind'), 'lock', 'introduce a present lock first (the lock lesson)');
    t.ok(await p.locator('#ntGo').isHidden(), 'cannot acknowledge an unfinished example');
    t.ok(await p.evaluate(() => { const b = $('#modalBox'); return b.scrollHeight <= b.clientHeight + 1 && b.getBoundingClientRect().bottom <= innerHeight; }), 'required instructions fit a small phone');
    await click(p, '#ntGo');
    await p.evaluate(() => {
      handleBack(); $('#modal').click();
      const i = G.tiles.findIndex((_, i) => canTake(i)); onTap(i);
      resumeClock();
    });
    t.eq(await p.evaluate(() => [modalFree(), introRun.real.mv, !!introRun.real.tStart, !!S.seenSp.lock]), [false, 0, false, false], 'back, backdrop, early confirmation and taps cannot bypass instructions');
    await p.reload(); await p.waitForFunction(() => window.__mjReady);
    await p.evaluate(() => startLevel(45));
    t.eq(await p.locator('#introPanel').getAttribute('data-kind'), 'lock', 'unfinished instruction returns on resume');
    await finish(p);
    t.eq(await p.locator('#introPanel').getAttribute('data-kind'), 'ice', 'second new tile is explained before play (a lesson she plays, features/learning/lessons.js)');
    t.eq(await p.evaluate(() => [!!S.seenSp.lock, !!S.seenSp.ice, introRun.real.mv]), [true, false, 0], 'only the acknowledged kind is remembered');
    t.ok(await p.evaluate(() => $('#introPanel').getBoundingClientRect().bottom <= innerHeight), 'required ice explanation fits');
    await finish(p);
    t.eq(await modal(p), null, 'play starts after both instructions');
    t.eq(await p.evaluate(() => [G.introducing, !!G.tStart, !!JSON.parse(localStorage.getItem(STORE)).seenSp.ice]), [false, true, true], 'timer resumes and completion is saved');
    await p.evaluate(() => restart());
    t.eq(await modal(p), null, 'retry does not repeat completed introductions');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'level instructions: with reduced motion the lesson is still played before the button appears; manual help remains immediately dismissible', async run(t, { click, startLevel, sleep }) {
    const p = await t.phone({ size: [360, 640], state: { name: 'Daan', level: 35, sunSeen: true, lang: 'en', seenSp: { ...seen, ice: 0 } } });
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.evaluate(() => startLevel(35));
    t.ok(await p.locator('#ntGo').isHidden(), 'English introduction starts without the button');
    await sleep(1600);
    t.ok(await p.locator('#ntGo').isHidden(), 'waiting does not unlock');
    await finish(p);
    await startLevel(p, 35);
    await p.evaluate(() => playIntroFilm('start'));
    t.ok(await p.locator('#ntGo').isEnabled(), 'manual explanation can be closed immediately');
    await click(p, '#ntGo');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'level instructions: face-down tiles cannot be dismissed with back', async run(t, { click, modal }) {
    const p = await t.phone({ state: { name: 'Daan', level: 45, sunSeen: true, seenSp: { ...seen, trayPair: 0 } } });
    await p.evaluate(() => { S.seenDown = false; introFailed.add('trayPair'); startLevel(35); });   // (the lesson can't be shown: the text takes its place)
    t.ok((await modal(p)).buttons.includes('mGo'), 'face-down instructions appear before play');
    await p.evaluate(() => handleBack());
    t.eq(await p.evaluate(() => [modalFree(), S.seenDown]), [false, false], 'back cannot dismiss face-down instructions');
    await click(p, '#mGo');
    t.eq(await p.evaluate(() => [modalFree(), S.seenDown, G.introducing]), [true, true, false], 'confirmation starts the level');
  }},
  { name: 'level instructions: face-down tiles are explained once, by the lesson, before the first level that has them', async run(t, { modal }) {
    // (the owner, 30 Dec 2026: "Ook face down uitleggen en dat je nog een paar kan maken met 3 in tray met een facedown tile"; it came at Level 50 only)
    for (const mode of ['steep', 'sunny']) {
      const p = await t.phone({ state: { name: 'Daan', level: 60, sunSeen: true, seenDown: false, seenSp: { ...seen, trayPair: 0 } } });
      const start = l => p.evaluate(([l, sun]) => { clearCur(); (sun ? startSun : startLevel)(l); const g = introRun ? introRun.real : G; return [g.down.some(Boolean), introRun && introRun.lesson && $('#introPanel').dataset.kind, !!$('#mGo'), !!g.o.sun]; }, [l, mode === 'sunny']);
      let first = 0;
      for (let l = 1; l <= 50 && !first; l++) {
        const [down, lesson, , sun] = await start(l);
        t.eq(sun, mode === 'sunny', 'the route asked for');
        t.eq(lesson || null, down ? 'trayPair' : null, `${mode} level ${l}: the lesson when it has face-down tiles, else none`);
        if (down) first = l;
      }
      t.ok(first > 1 && first <= 15, `${mode}: met early (level ${first})`);
      await finish(p);
      t.eq([await modal(p), await p.evaluate(() => [G.introducing, S.seenSp.trayPair])], [null, [false, true]], mode + ': no second explanation after it');
      t.eq((await start(first)).slice(1, 3), [null, false], mode + ': not again');
      t.eq(p.errors, [], 'no browser errors');
      await p.ctx.close();
    }
    const q = await t.phone({ state: { name: 'Daan', level: 90, sunSeen: true, seenDown: true, seenSp: { ...seen, trayPair: 0 } } });
    const levels = await q.evaluate(() => [51, 52, 53, 54, 55].filter(l => { clearCur(); startLevel(l); return G.down.some(Boolean); }));
    t.ok(levels.length, 'levels with face-down tiles past Level 50');
    t.eq(await q.evaluate(l => { clearCur(); startLevel(l); return [!!introRun, modalFree()]; }, levels[0]), [false, true], 'who is past Level 50 is not bothered');
  }},
  { name: 'level instructions: no automatic tips after losses or restarts at any old reminder threshold', async run(t, { startLevel, click, modal, sleep }) {
    const p = await t.phone({ state: { name: 'Daan', level: 100, sunSeen: true, seenSp: seen } });
    for (const lv of [55, 100]) for (const losses of [3, 9, 21]) {
      await p.evaluate(([lv, losses]) => { S.fails['L' + lv] = losses; }, [lv, losses]);
      await startLevel(p, lv);
      t.eq(await modal(p), null, `no retry reminder at ${lv}/${losses}`);
      await click(p, '#btnRestart');
      await click(p, '#rYes');
      t.eq(await modal(p), null, 'confirmed restart starts directly');
      await p.evaluate(() => { G.tray = [0, 1, 2, 3]; checkStuck(); });
      await sleep(600);
      // (2.02, features/loss/loss.js: from the 3rd loss two quiet ways out, at the 5th the helper she has; never a tip or a film)
      const b = (await modal(p)).buttons;
      t.ok(b[0] === 'sRetry' && b[b.length - 1] === 'sMenu' && b.every(id => ['sRetry', 'lgUse', 'lxSun', 'lxDaily', 'sMenu'].includes(id)), 'loss has retry, menu and only the 2.02 ways out', b);
      await click(p, '#sRetry');
      t.eq(await modal(p), null, 'lost try restarts without a tip');
    }
    await startLevel(p, 81);
    await p.evaluate(() => { G.clock.n = G.mv; checkClock(); });
    await sleep(800);
    t.eq((await modal(p)).buttons, ['sRetry', 'sShow', 'sMenu'], 'clock loss keeps normal actions; the way to the clock only shows when she asks (features/clock/clock.js)');
    t.eq(await p.evaluate(() => [document.querySelectorAll('.board-hand').length, !!Board.own('help').guide]), [0, false], 'nothing points by itself');
    t.eq(p.errors, [], 'no browser errors');
  }},
];
