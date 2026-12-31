'use strict';
/* Played lessons (js/features/learning/lessons.js, from 2.01): the first time a player meets the alarm clock she plays three
   tiny levels herself on the whole screen, in her own tiles. A hand points at the next tile, one sentence shows at a
   time, nothing moves until she taps; only the tile under the hand answers. The third lesson she plays alone, with
   the hand only when she waits. A lost lesson starts again. The player's own level waits behind it and comes back
   exactly as it was; nothing of a lesson is saved, logged or counted. */
const seenBut = { gold: 1, joker: 1, joker2: 1, ice: 1, lock: 1, trayPair: 1 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const drain = async p => { await p.evaluate(() => flushLog()); await p.waitForFunction(() => !flushing && !readQ().length); };
const state = p => p.evaluate(() => ({ n: introRun.lesson.n, step: introRun.lesson.step, over: introRun.lesson.over, at: introRun.lesson.at, left: clockLeft(),
  say: $('#lessonSay').textContent, sub: $('#lessonSub').textContent, title: $('#lessonTitle').textContent, go: $('#ntGo').hidden ? null : $('#ntGo').textContent.trim(),
  hand: document.querySelectorAll('.lesson-hand').length, tray: G.tray.length, rim: G.tiles.filter(t => t.el.classList.contains('on-clock')).length }));
// a finger on a tile of the lesson, by its name in LESSONS (the real pointer event, not the game's function)
const tap = async (p, id) => {
  const c = await p.evaluate(id => { const L = LESSONS[introRun.lesson.kind][introRun.lesson.n], r = G.tiles[L.tiles.findIndex(t => t[0] === id)].el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id);
  await p.mouse.click(c[0], c[1]);
};
const tapHand = async p => { const id = await p.evaluate(() => LESSONS[introRun.lesson.kind][introRun.lesson.n].tiles[introRun.lesson.at][0]); await tap(p, id); return id; };
const levelOf = () => JSON.stringify({ alive: [...G.alive], down: [...G.down], tray: G.tray, mv: G.mv, clock: G.clock, score: G.score, st: G.st, ob: G.ob && { ...G.ob, locks: [...G.ob.locks] } });

module.exports = [
  { name: 'lessons: on every lesson board a tile on top rests wholly on two or more tiles (no floating tile, no tower)', async run(t) {
    // the owner, 2026-12-17: "a tile always lies on another, and no towers". A tile is 2 by 2; one on top lies half over its carriers.
    const p = await t.phone({ state: { name: 'Daan', level: 5 } });
    const bad = await p.evaluate(() => {
      const out = [];
      for (const [kind, list] of Object.entries(LESSONS)) list.forEach((L, n) => {
        const at = (x, y, z) => L.tiles.find(u => u[4] === z && x >= u[2] && x < u[2] + 2 && y >= u[3] && y < u[3] + 2);
        for (const u of L.tiles) {
          if (!u[4]) continue;
          const under = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([dx, dy]) => at(u[2] + dx, u[3] + dy, u[4] - 1));
          if (under.some(c => !c)) out.push(`${kind} ${n + 1}: ${u[0]} floats`);
          else if (new Set(under).size < 2) out.push(`${kind} ${n + 1}: ${u[0]} is a tower`);
        }
      });
      return out;
    });
    t.eq(bad, [], 'every tile on top is carried over its whole face, by two or more tiles');
    await p.ctx.close();
  } },
  { name: 'lessons: the first clock level opens three played clock lessons; only the tile under the hand answers and each sentence comes with its step', async run(t, { click }) {
    const pid = 'test-lesson-clock';
    const p = await t.phone({ size: [360, 640], state: { name: 'Daan', pid, level: 81, sunSeen: true, theme: 'sunflower', bg: 'sunfield', seenSp: { ...seenBut } } });
    await p.evaluate(() => startLevel(81));
    await p.waitForFunction(() => introRun && introRun.lesson && $('#lessonSay').textContent);
    let s = await state(p);
    t.eq([s.title, s.n, s.step, s.left, s.hand, s.go], ['Wekkerles 1 van 3', 0, 0, 6, 1, null], 'lesson 1 of 3, the hand is out, no button yet');
    t.eq(await p.evaluate(() => [!!G.film.lesson, introRun.real.introducing, introRun.real.tStart, !!$('#lessonClose'), $('#lessonSkip').hidden]), [true, true, 0, false, true], 'the level waits behind it; a first meeting has no close button and no skip');
    await sleep(600);   // (it opens with a short fade and zoom)
    t.ok(await p.evaluate(() => { const b = $('#modalBox').getBoundingClientRect(); return b.width === innerWidth && b.height === innerHeight && $('#modalBox').scrollHeight <= $('#modalBox').clientHeight + 1; }), 'the lesson fills the screen and nothing scrolls');
    // a tap beside the hand: nothing is taken
    await tap(p, 'a2'); await sleep(200);
    t.eq(await p.evaluate(() => [G.mv, G.tray.length, introRun.lesson.step, introRun.lesson.wrong]), [0, 0, 0, 1], 'another tile only shakes');
    // lesson 1: look at the clock tile, a pair counts 6 -> 4, the clock tile in time, its twin
    const walked = [];
    for (let k = 0; k < 5; k++) { s = await state(p); walked.push([await tapHand(p), s.left]); await sleep(750); }
    t.eq(walked, [['ck', 6], ['a1', 6], ['a2', 5], ['ck', 4], ['k2', 3]], 'the hand walks: the clock tile (a look costs nothing), a pair, the clock tile, its twin');
    s = await state(p);
    t.eq([s.over, s.go, s.hand, s.tray], [true, 'Volgende les ▶', 0, 0], 'lesson 1 done: the button to the next lesson');
    t.eq(await p.evaluate(() => !!S.seenSp.clock), false, 'nothing is remembered before the last lesson');
    await click(p, '#ntGo'); await sleep(300);
    // lesson 2: the tile on the clock has the orange rim and goes first
    s = await state(p);
    t.eq([s.title, s.rim, s.left], ['Wekkerles 2 van 3', 1, 4], 'lesson 2: one tile lies on the clock, with a rim');
    t.ok(/oranje rand/.test(s.sub), 'the small line says what the rim means');
    const walked2 = [];
    for (let k = 0; k < 4; k++) { walked2.push(await tapHand(p)); await sleep(750); }
    t.eq(walked2, ['t', 'p', 'ck', 'k2'], 'first the tile on the clock, its twin, then the clock tile and its twin');
    await click(p, '#ntGo'); await sleep(300);
    // lesson 3: alone; the hand comes only after a wait
    s = await state(p);
    t.eq([s.title, s.rim, s.left, s.hand], ['Wekkerles 3 van 3', 2, 7, 0], 'lesson 3: two tiles on the clock, no hand');
    t.ok(await p.evaluate(() => { const c = G.tiles[G.clock.i], n = G.tiles.filter((u, j) => G.alive[j] && u.z > c.z && Math.abs(u.x - c.x) < 2 && Math.abs(u.y - c.y) < 2); const open = [[0, 0], [1, 0], [0, 1], [1, 1]].filter(([dx, dy]) => !n.some(u => c.x + dx >= u.x && c.x + dx < u.x + 2 && c.y + dy >= u.y && c.y + dy < u.y + 2)); return n.length === 2 && open.length >= 1; }), 'a corner of the clock tile stays in view under them');
    await p.waitForFunction(() => document.querySelectorAll('.lesson-hand').length === 1, null, { timeout: 8000 });
    t.eq(await p.evaluate(() => LESSONS.clock[2].tiles[introRun.lesson.at][0]), 't1', 'after a wait the hand shows the first tile on the clock');
    for (const id of ['t1', 'p1', 't2', 'p2', 'ck', 'k2']) { await tap(p, id); await sleep(750); }
    s = await state(p);
    t.eq([s.over, s.go], [true, 'Begrepen, verder!'], 'lesson 3 done: on to the level');
    await click(p, '#ntGo');
    await p.waitForFunction(() => !G.film && !introRun);
    t.eq(await p.evaluate(() => [!!S.seenSp.clock, !!S.seenSp.clockMoves, !!JSON.parse(localStorage.getItem(STORE)).seenSp.clock, G.introducing, modalFree(), G.level, G.mv, G.tray.length]), [true, true, true, false, true, 81, 0, 0], 'saved after the last lesson; the level starts untouched');
    await drain(p);
    t.eq(p.db.plays(pid).filter(e => e.k === 'help_msg').map(e => [e.topic, e.why, e.action]), [['clock', 'intro', 'shown'], ['clock', 'intro', 'ack']], 'the dashboard sees the lesson');
    t.eq(p.db.plays(pid).filter(e => ['win', 'lose', 'stuck', 'clock', 'coin'].includes(e.k)).length, 0, 'nothing of the lessons is logged as play');
    await p.evaluate(() => { clearCur(); startLevel(81); });
    t.eq(await p.evaluate(() => [modalFree(), !!$('#introPanel')]), [true, false], 'not again');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'lessons: a player who only had the old clock text and gets the clock help from the dashboard plays the three lessons once, on a first steep clock level, also on a board she left halfway', async run(t, { click, startLevel }) {
    const { FakeDB, cfgEvents, cfgPath } = require('./lib.js');
    const old = { ...seenBut, clock: 1, clockMoves: 1 };
    const open = (pid, cfg, extra = {}) => t.phone({ db: new FakeDB({ plays: { [cfgPath(pid)]: cfgEvents(cfg) } }), state: { name: 'Daan', pid, level: 83, sunSeen: true, seenDown: true, ckCards: 9, cfg, seenSp: old, ...extra } });
    const lesson = p => p.evaluate(() => introRun && introRun.lesson ? introRun.lesson.kind : null);
    const p = await open('test-lesson-again', { clock: true });
    // the board she left halfway
    await p.evaluate(() => { S.seenSp.clockPlayed = true; startLevel(83); }); await sleep(900);
    await p.evaluate(() => { onTap(G.tiles.findIndex((_, i) => G.alive[i] && canTake(i))); }); await sleep(600);
    const before = await p.evaluate(`(${levelOf})()`);
    await p.evaluate(() => { saveCur(); delete S.seenSp.clockPlayed; startLevel(83); }); await sleep(900);
    t.eq(await lesson(p), 'clock', 'the lessons start on level 83');
    for (let n = 0; n < 3; n++) {
      for (let k = 0; k < 12 && !(await state(p)).over; k++) {
        await p.waitForFunction(() => introRun.lesson.over || document.querySelectorAll('.lesson-hand').length === 1, null, { timeout: 8000 });
        if (!(await state(p)).over) await tapHand(p);
        await sleep(750);
      }
      await click(p, '#ntGo'); await sleep(300);
    }
    await p.waitForFunction(() => !G.film && !introRun);
    t.eq(await p.evaluate(`(${levelOf})()`), before, 'her board is as she left it');
    t.eq(await p.evaluate(() => !!JSON.parse(localStorage.getItem(STORE)).seenSp.clockPlayed), true, 'remembered');
    await p.evaluate(() => { clearCur(); startLevel(84); }); await sleep(500);
    t.eq(await lesson(p), null, 'not a second time');
    t.eq(p.errors, [], 'no browser errors');
    for (const [who, cfg, extra, start] of [['without the switch', {}, {}, () => startLevel(83)], ['only the oma/opa sign', {}, { oma70: true, gp: 'oma' }, () => startLevel(83)],
      ['past the first clock levels', { clock: true }, { level: 95 }, () => startLevel(92)]]) {
      const q = await open('test-lesson-none', cfg, extra);
      await q.evaluate(start); await sleep(900);
      t.eq([await q.evaluate(() => !!G.clock), await lesson(q)], [true, null], who + ': no lessons');
    }
  }},
  { name: 'lessons: a lost lesson starts again with the hand; skip shows after two lost tries; the level behind it is exactly as it was', async run(t, { click, startLevel }) {
    const p = await t.phone({ state: { name: 'Daan', pid: 'test-lesson-lost', level: 81, sunSeen: true, seenSp: { ...seenBut, clock: 1, clockMoves: 1 } } });
    await startLevel(p, 81);
    await p.evaluate(() => { const i = G.tiles.findIndex((_, i) => G.alive[i] && canTake(i)); onTap(i); }); await sleep(600);
    const before = await p.evaluate(`(${levelOf})()`);
    const lost = () => p.evaluate(() => [S.losses, JSON.stringify(S.fails), JSON.stringify(S.att)].join('|'));
    const counted = await lost();
    // straight to lesson 3, lost once before (the hand is out at once)
    await p.evaluate(() => playLesson('clock', { required: true, from: 2 }));
    await p.evaluate(() => introRun.lesson.lost('ls_ck_rang'));
    await click(p, '#ntGo'); await sleep(300);
    await p.evaluate(() => { introRun.lesson.lostN = 0; });
    t.eq(await p.evaluate(() => [introRun.lesson.n, introRun.lesson.over, clockLeft(), document.querySelectorAll('.lesson-hand').length]), [2, false, 7, 1], 'lesson 3 starts, with the hand after a lost try');
    // every other tile first: the alarm goes off in the lesson
    for (const id of ['p1', 'p2', 'k2', 't1', 't2', 'u', 'u2']) { await tap(p, id); await sleep(650); }
    await p.waitForFunction(() => introRun.lesson.over, null, { timeout: 5000 });
    t.eq(await p.evaluate(() => [/wekker ging af/.test($('#lessonSay').textContent), $('#ntGo').textContent.trim(), $('#lessonSkip').hidden, modalFree(), !!document.querySelector('#sRetry')]), [true, '↻ Nog een keer', true, false, false], 'the lesson says so itself: no lost-level window');
    await click(p, '#ntGo'); await sleep(300);
    // four different tiles: the slots are full
    for (const id of ['t1', 't2', 'ck', 'u']) { await tap(p, id); await sleep(650); }
    await p.waitForFunction(() => introRun.lesson.over, null, { timeout: 5000 });
    t.eq(await p.evaluate(() => [/vakjes zijn vol/.test($('#lessonSay').textContent), $('#lessonSkip').hidden]), [true, false], 'slots full: once more, and after two lost tries she may skip');
    await click(p, '#lessonSkip');
    await p.waitForFunction(() => !G.film && !introRun);
    t.eq(await p.evaluate(`(${levelOf})()`), before, 'the level is exactly as it was: tiles, tray, moves, clock');
    t.eq(await lost(), counted, 'lost lessons count for nothing');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'lessons: every lesson can be finished by following only the hand, in Dutch and English, on a small and a large screen', async run(t, { click }) {
    for (const [lang, size] of [['nl', [320, 568]], ['en', [768, 1004]]]) {
      const p = await t.phone({ size, state: { name: 'Daan', lang, level: 30, sunSeen: true, seenSp: {} } });
      for (const kind of await p.evaluate(() => Object.keys(LESSONS))) {
        await p.evaluate(k => playLesson(k, { required: true }), kind);
        const n = await p.evaluate(k => LESSONS[k].length, kind);
        for (let l = 0; l < n; l++) {
          for (let k = 0; k < 30 && !(await p.evaluate(() => introRun.lesson.over)); k++) {
            if (await p.evaluate(() => LESSONS[introRun.lesson.kind][introRun.lesson.n].free && !introRun.lesson.hint)) await p.evaluate(() => { introRun.timers.forEach(clearTimeout); introRun.timers = []; introRun.lesson.hint = true; });   // (the robot does not wait 4 s: it asks for the hand)
            if (!(await p.evaluate(() => document.querySelectorAll('.lesson-hand').length))) await p.evaluate(() => { const L = introRun.lesson, s = LESSONS[L.kind][L.n]; L.at = s.route.map(id => s.tiles.findIndex(x => x[0] === id)).find(i => G.alive[i] && canTake(i)); });
            t.ok(await p.evaluate(() => { const b = $('#modalBox'), c = document.querySelector('.lesson-coach').getBoundingClientRect(), w = $('#boardWrap').getBoundingClientRect(); return b.scrollHeight <= b.clientHeight + 1 && c.bottom <= innerHeight && w.height > 120 && G.tiles.every((x, i) => { const r = x.el.getBoundingClientRect(); return !G.alive[i] || r.bottom <= c.top + 1 || r.top >= c.bottom - 1; }); }), `${kind} ${l + 1} (${lang}, ${size[0]} px): the sentence fits on the screen and covers no tile (under the board, or between the tray and the tiles in lesson B)`);
            await tapHand(p); await sleep(700);
          }
          // (a tile that waited in the slots from the start stays there: the lesson about a full tray has three of them)
          t.eq(await p.evaluate(() => [introRun.lesson.over, G.clock ? G.alive[G.clock.i] : 0, G.tray.length - (LESSONS[introRun.lesson.kind][introRun.lesson.n].tray || []).length]), [true, 0, 0], `${kind} ${l + 1} (${lang}): finished by following the hand`);
          await click(p, '#ntGo'); await sleep(250);
        }
        await p.waitForFunction(() => !introRun);
        t.eq(await p.evaluate(k => !!S.seenSp[k], kind), true, kind + ': remembered');
      }
      t.eq(p.errors, [], 'no browser errors');
    }
  }},
  { name: 'lessons: the first lesson fits a small window too (the game in a page of the site), and is measured again when that window grows', async run(t) {
    // found 30 Dec 2026: at 370 x 460 its tiles were 14 px wide, at 370 x 385 there were none, and a window made bigger kept them small
    const p = await t.phone({ size: [370, 460], state: { name: 'Daan', level: 1, seenSp: {} } });
    const look = () => p.evaluate(() => {
      const box = e => e.getBoundingClientRect(), tiles = G.tiles.filter(x => x.r).map(x => box(x.el)), say = box($('#lessonSay')), foot = box(document.querySelector('.lesson-links')), tray = box($('#introPanel #tray'));
      return { tw: Math.round(tiles[0]?.width || 0), clear: say.top >= tray.bottom && Math.min(...tiles.map(r => r.top)) >= say.bottom && Math.max(...tiles.map(r => r.bottom)) <= foot.top, inside: foot.bottom <= innerHeight };
    });
    // found 30 Dec 2026 too: the title was written after the board was measured, and pushed the lowest tile over the language button
    // the tiles glide to their place: measured once they stand still for 900 ms: on a busy computer a glide can start late
    const steady = async () => { let was = '', now, same = 0; for (let i = 0; i < 30 && same < 3; i++) { await sleep(300); now = await look(); same = now.tw && was === JSON.stringify(now) ? same + 1 : 0; was = JSON.stringify(now); } return now; };
    const open = async size => { await p.setViewportSize({ width: size[0], height: size[1] }); await sleep(300); /* the resize is over: opening the lesson has to measure right by itself */ await p.evaluate(() => { if (introRun) stopIntroFilm(); playLesson('start', { required: true }); }); return steady(); };
    for (const [size, least] of [[[370, 385], 34], [[370, 460], 44], [[320, 480], 40], [[1280, 650], 60]]) {
      const s = await open(size);
      t.ok(s.tw >= least && s.clear && s.inside, `${size.join(' x ')}: tiles of at least ${least} px, between the words and the buttons (${JSON.stringify(s)})`);
    }
    await open([370, 385]);
    await p.evaluate(() => toast(tx('trayFull'))); await sleep(450);
    const msg = await p.evaluate(() => { const box = s => document.querySelector(`#introPanel ${s}`).getBoundingClientRect(), m = box('#gameMsg span'), strip = box('#gameMsg'), tray = box('#tray'); return { h: m.height, strip: strip.height, top: m.top, over: m.bottom - tray.top }; });
    t.ok(msg.h >= 15 && msg.h <= msg.strip && msg.top >= 0 && msg.over <= 4, `a message is whole there and stays off the tray (${JSON.stringify(msg)})`);
    await open([370, 460]); await p.setViewportSize({ width: 1280, height: 650 });
    const grown = await steady();
    t.eq(grown, await open([1280, 650]), 'a window that grew shows the same as one that opened at that size');
    t.eq(p.errors, [], 'no browser errors');
  }},
];
