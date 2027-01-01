'use strict';
/* 2.02 part D, the first lesson (features/learning/lessons.js LESSONS.start): a new player's first level opens three tiny levels she
   plays herself instead of the text explanation (features/learning/menu.js showIntro). A hand points, one sentence at a time:
   1. six free tiles, the hand shows one pair, she takes the other two pairs alone;
   2. a tile lying on two others, tiles waiting in the slots for their twin;
   3. ten tiles with one face-down tile, alone (the hand only when she waits), ending with a cheer and "now the real game".
   "Overslaan" from the first card, the language switch on it, a lost lesson starts again, S.seenIntro when finished or
   skipped (event intro {step, skip}), replayable from Settings, never shown by itself to an existing player. */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fresh = { level: 1, name: undefined, pid: undefined, seenIntro: false, seenTray: false, seenDown: false, stars: {}, lvlPts: {}, theme: 'sunflower', bg: 'sunfield' };
const drain = async p => { await p.evaluate(() => flushLog()); await p.waitForFunction(() => !flushing && !readQ().length); };
const lesson = p => p.evaluate(() => introRun && introRun.lesson && ({ kind: introRun.lesson.kind, n: introRun.lesson.n, step: introRun.lesson.step, over: introRun.lesson.over,
  say: $('#lessonSay').textContent, sub: $('#lessonSub').textContent, title: $('#lessonTitle').textContent, go: $('#ntGo').hidden ? null : $('#ntGo').textContent.trim(),
  skip: !$('#lessonSkip').hidden, hand: document.querySelectorAll('.lesson-hand').length, tray: G.tray.length, left: G.alive.filter(Boolean).length }));
const tap = async (p, id) => {
  const c = await p.evaluate(id => { const L = LESSONS[introRun.lesson.kind][introRun.lesson.n], r = G.tiles[L.tiles.findIndex(t => t[0] === id)].el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id);
  await p.mouse.click(c[0], c[1]);
};
const play = async (p, ids) => { for (const id of ids) { await tap(p, id); await sleep(700); } };
const events = (p, pid) => p.db.plays(pid).filter(e => e.k === 'intro').map(e => [e.step, e.skip || 0, e.done || 0]);
// a fresh player taps Spelen: level 1 starts, the lesson opens over it
async function start(t, extra = {}) {
  const p = await t.phone({ state: { ...fresh, ...extra } });
  await p.click('#btnPlay');
  await p.waitForFunction(() => introRun && introRun.lesson && $('#lessonSay').textContent, null, { timeout: 8000 });
  await sleep(500);
  return p;
}

module.exports = [
  { name: 'first lesson: a new player plays three tiny lessons instead of the text, then level 1', async run(t, { click }) {
    const p = await start(t);
    let s = await lesson(p);
    t.eq([s.kind, s.title, s.n, s.step, s.hand, s.skip, s.go], ['start', 'Les 1 van 3', 0, 0, 1, true, null], 'lesson 1 of 3 with the hand; skip from the first card');
    t.ok(await p.evaluate(() => !!$('#lessonLang') && !$('#lessonLang').hidden && !document.querySelector('#mGo')), 'the language switch is on it; no text explanation');
    t.eq(await p.evaluate(() => [introRun.real.key, introRun.real.introducing, G.film.lesson]), ['L1', true, true], 'level 1 waits behind it');
    t.ok(/Tik op/.test(s.say), 'tap a tile', s.say);
    await tap(p, 'b1'); await sleep(300);
    t.eq(await p.evaluate(() => [G.tray.length, introRun.lesson.step]), [0, 0], 'another tile only shakes');
    await play(p, ['a1']);
    s = await lesson(p);
    t.eq([s.tray, s.step, s.hand], [1, 1, 1], 'the tile waits in a slot, the hand shows the same one');
    t.ok(/dezelfde/.test(s.say), 'and on the same one', s.say);
    await play(p, ['a2']);
    s = await lesson(p);
    t.eq([s.tray, s.left, s.hand, s.over], [0, 4, 0, false], 'the pair is gone; now she plays alone, no hand');
    t.ok(/links of rechts helemaal vrij/.test(s.say), 'the other two pairs alone, with the rule for a free side', s.say);
    // the owner, 29 Dec 2026: the tutorial levels show half connected tiles too. Two neighbours that touch half a side each still close it.
    t.eq(await p.evaluate(() => ['b1', 'b2'].map(id => G.tiles[LESSONS.start[0].tiles.findIndex(x => x[0] === id)].el.classList.contains('blocked'))), [true, false], 'the middle tile between two half neighbours is closed, the one with a free side is open');
    t.eq(await p.evaluate(() => LESSONS.start.map(L => L.tiles.some(a => L.tiles.some(b => a[4] === b[4] && b[2] - a[2] === 2 && Math.abs(a[3] - b[3]) === 1)))), [true, true, true], 'every practice board has half-shifted tiles');
    await play(p, ['c1', 'c2', 'b1', 'b2']);
    s = await lesson(p);
    t.eq([s.over, s.go, s.left, s.tray], [true, 'Volgende les ▶', 0, 0], 'lesson 1 done');
    await click(p, '#ntGo'); await sleep(400);
    // 2: tiles lying on others; tiles wait in the slots for their twin
    s = await lesson(p);
    t.eq([s.title, s.hand, s.skip], ['Les 2 van 3', 1, true], 'lesson 2');
    t.ok(/bovenste/.test(s.say) && /eerst/.test(s.say) && !s.sub, 'one tile lies on others: the top one first, in one sentence', [s.say, s.sub]);
    t.eq(await p.evaluate(() => { const L = LESSONS.start[1], ix = id => L.tiles.findIndex(t => t[0] === id); return ['t', 'u', 'r2'].map(id => canTake(ix(id))); }), [true, false, false], 'the tiles under it cannot be taken yet');
    await play(p, ['t']);
    s = await lesson(p);
    t.ok(/wachten/.test(s.say) && /4 vakjes/.test(s.say) && !s.sub, 'tiles wait in the slots; 4 slots, in one sentence', [s.say, s.sub]);
    await play(p, ['q']);
    t.eq((await lesson(p)).tray, 2, 'two tiles wait for their twin');
    await play(p, ['u']);
    s = await lesson(p);
    t.eq([s.tray, s.hand], [1, 0], 'its twin: gone; the rest alone');
    await play(p, ['t2', 'w', 'r', 'v', 'r2']);
    s = await lesson(p);
    t.eq([s.over, s.left, s.tray], [true, 0, 0], 'lesson 2 done');
    await click(p, '#ntGo'); await sleep(400);
    // 3: alone, one face-down tile, the hand only after a wait
    s = await lesson(p);
    t.eq([s.title, s.hand], ['Les 3 van 3', 0], 'lesson 3: alone');
    t.ok(/omgedraaid/.test(s.say) && /Tik/.test(s.say) && /zien/.test(s.say) && !s.sub, 'the face-down tile: tap to look, in one sentence', [s.say, s.sub]);
    await p.waitForFunction(() => document.querySelectorAll('.lesson-hand').length === 1, null, { timeout: 8000 });
    t.eq(await p.evaluate(() => LESSONS.start[2].tiles[introRun.lesson.at][0]), 'g', 'after a wait the hand shows a tile');
    await play(p, ['g', 'k', 'h', 'i', 'c', 'f', 'a', 'd']);
    t.eq(await p.evaluate(() => { const i = LESSONS.start[2].tiles.findIndex(t => t[0] === 'd'); return [G.alive[i], G.peek === i]; }), [1, true], 'one tap turns the face-down tile over');
    await sleep(900); s = await lesson(p);
    t.ok(/nog eens/.test(s.say) && /pakken/.test(s.say), 'turned over: the words say that a second tap takes it', s.say);
    await play(p, ['b', 'e']);
    s = await lesson(p);
    t.eq([s.over, s.go, s.left, s.tray], [true, 'Spelen ▶', 0, 0], 'lesson 3 done: on to the game');
    t.ok(/echte spel/.test(s.say), 'now the real game', s.say);
    t.eq(await p.evaluate(() => S.seenIntro), false, 'not remembered before the end');
    await click(p, '#ntGo');
    await p.waitForFunction(() => !introRun && G && !G.film);
    t.eq(await p.evaluate(() => [G.key, G.introducing, G.mv, G.tray.length, modalFree(), S.seenIntro, S.seenTray, JSON.parse(localStorage.getItem(STORE)).seenIntro]),
      ['L1', false, 0, 0, true, true, true, true], 'level 1 is there as it was, remembered');
    await sleep(600);
    t.eq(await p.evaluate(() => modalFree()), true, 'no text explanation after it');
    await p.evaluate(() => { S.name = 'Tester'; S.pid = 'test-first-lesson'; save(); });
    await drain(p);
    t.eq(events(p, 'test-first-lesson'), [[1, 0, 0], [2, 0, 0], [3, 0, 1]], 'intro events: each lesson finished, the last one says done');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'first lesson: skip from the first card; the language switch; a lost lesson starts again', async run(t, { click }) {
    const p = await start(t, { pid: 'test-first-skip', name: 'Tester' });
    await click(p, '#lessonLang'); await sleep(200);
    let s = await lesson(p);
    t.eq([await p.evaluate(() => S.lang), s.title, /Tap/.test(s.say), s.n, s.step], ['en', 'Lesson 1 of 3', true, 0, 0], 'English at once, the same step');
    await click(p, '#lessonLang'); await sleep(200);
    t.eq([await p.evaluate(() => S.lang), (await lesson(p)).title], ['nl', 'Les 1 van 3'], 'and back');
    await click(p, '#lessonSkip');
    await p.waitForFunction(() => !introRun && G && !G.film);
    t.eq(await p.evaluate(() => [G.key, S.seenIntro, S.seenTray, modalFree()]), ['L1', true, true, true], 'skipped: level 1, remembered');
    await drain(p);
    t.eq(events(p, 'test-first-skip'), [[1, 1, 0]], 'intro event: skipped at lesson 1');
    // a lost lesson starts again (lesson 3: four different tiles fill the slots)
    await p.evaluate(() => playLesson('start', { required: true, from: 2 }));
    await sleep(400);
    await play(p, ['g', 'k', 'a', 'i']);   // four different: the two on top, then a corner tile under each
    await p.waitForFunction(() => introRun.lesson.over, null, { timeout: 5000 });
    s = await lesson(p);
    t.eq([s.n, /vol/.test(s.say), s.go], [2, true, '↻ Nog een keer'], 'slots full: once more');
    await click(p, '#ntGo'); await sleep(400);
    s = await lesson(p);
    t.eq([s.n, s.over, s.left, s.tray, s.hand], [2, false, 10, 0, 1], 'the same lesson again, with the hand');
    t.eq(p.errors, [], 'no browser errors');
  }},
  // (found in the recordings, 23 Dec 2026) the only newcomer since the new start opened "Zo speel je" on the home screen first: that
  // marked the explanation as seen, so the practice boards never came and Level 1 was the first board that player ever touched
  { name: 'first lesson: a new player who opens How to play on the home screen first still gets the practice boards at level 1', async run(t, { click }) {
    const p = await t.phone({ state: { ...fresh } });
    const seen = () => p.evaluate(() => [!!S.seenIntro, !!S.seenTray]);
    await p.evaluate(() => openSettings());
    await click(p, '#mHow');
    await p.waitForFunction(() => introRun && $('#introPanel') && $('#introPanel').dataset.kind === 'start');
    t.eq(await p.evaluate(() => [!!introRun.lesson, curScreen]), [false, 'home'], 'on the home screen: the film, no lesson');
    t.eq(await seen(), [false, false], 'watching the film there is not remembered as "has had the explanation"');
    await click(p, '#mLang');   // (the language switch opens it again)
    await p.waitForFunction(() => S.lang === 'en' && introRun && $('#introPanel'));
    t.eq(await seen(), [false, false], 'nor after switching the language in it');
    await p.evaluate(() => setLang('nl'));
    await click(p, '#ntGo');
    await p.waitForFunction(() => !introRun);
    await p.evaluate(() => { closeModal(); show('home'); });
    t.eq(await seen(), [false, false], 'nor after closing it');
    await p.click('#btnPlay');
    await p.waitForFunction(() => introRun && introRun.lesson && $('#lessonSay').textContent, null, { timeout: 8000 }).catch(() => { });
    t.eq(await p.evaluate(() => introRun && introRun.lesson && [introRun.lesson.kind, introRun.lesson.n, introRun.real.key]), ['start', 0, 'L1'], 'level 1 opens with practice board 1, level 1 waits behind it');
    // the same order of taps through the tile tips: the list, the practice boards from the list, closed unplayed, and back
    const q = await t.phone({ state: { ...fresh } });
    await q.evaluate(() => openSettings());
    await click(q, '#mHow'); await click(q, '#mTileHelp'); await sleep(200);
    await q.evaluate(() => document.querySelector('#modalBox .lesson-pick[data-kind="start"]').click());
    await q.waitForFunction(() => introRun && $('#introPanel') && $('#introPanel').dataset.kind === 'start');
    await click(q, '#lessonClose');
    await q.waitForFunction(() => !introRun);
    t.eq(await q.evaluate(() => [!!S.seenIntro, !!S.seenTray]), [false, false], 'closed without playing: not remembered');
    await q.evaluate(() => { closeModal(); show('home'); });
    await q.click('#btnPlay');
    await q.waitForFunction(() => introRun && introRun.lesson && $('#lessonSay').textContent, null, { timeout: 8000 }).catch(() => { });
    t.eq(await q.evaluate(() => !!(introRun && introRun.lesson)), true, 'also after closing them in the list of tile tips');
    t.eq([p.errors, q.errors], [[], []], 'no browser errors');
  }},
  { name: 'first lesson: existing players never get it by themselves; replayable from Settings', async run(t, { click }) {
    // an existing player who has not seen the tray text yet (seenIntro true): the text as before
    const a = await t.phone({ state: { level: 1, seenTray: false, seenIntro: true } });
    await a.click('#btnPlay'); await sleep(1200);
    t.eq(await a.evaluate(() => [!!(introRun && introRun.lesson), $('#introPanel') && $('#introPanel').dataset.kind]), [false, 'start'], 'an existing player: the How to play film, no lesson');
    await a.evaluate(() => stopIntroFilm());
    const b = await t.phone({ state: { level: 5 } });
    await b.click('#btnPlay'); await sleep(1200);
    t.eq(await b.evaluate(() => [!!introRun, modalFree()]), [false, true], 'a player on level 5: nothing');
    // Settings > How to play > tile tips: the first lesson is the first one there
    await b.evaluate(() => { show('home'); openSettings(); });
    await click(b, '#mHow'); await click(b, '#mTileHelp'); await sleep(200);
    t.eq(await b.evaluate(() => [...document.querySelectorAll('#modalBox .lesson-pick')].map(x => x.dataset.kind)[0]), 'start', 'the first lesson is in the list');
    await b.evaluate(() => document.querySelector('#modalBox .lesson-pick[data-kind="start"]').click());
    await b.waitForFunction(() => introRun && $('#introPanel') && $('#introPanel').dataset.kind === 'start');
    t.eq(await b.evaluate(() => [!!introRun.lesson, !!$('#lessonClose')]), [true, true], 'replayed from the list: the practice boards, like the other tiles, closable at once');
    await click(b, '#lessonClose');
    await b.waitForFunction(() => !introRun);
    t.eq(await b.evaluate(() => !!document.querySelector('#modalBox .lesson-pick')), true, 'closing goes back to the list');
    t.eq([a.errors, b.errors], [[], []], 'no browser errors');
  }},
  // (the Checker, 22 Dec 2026) on the smallest phone the sentence card was far taller and its second line broke; the owner: every screen shows the same on every phone
  { name: 'first lesson: the words break at the same spot on every phone, in both looks; the sentence at the tiles never lies over one', async run(t) {
    const seen = {};
    for (const size of [[392, 785], [320, 568], [360, 640], [430, 932]]) {
      const p = await t.phone({ size, state: { ...fresh, seenIntro: true, level: 5 } });
      const k = size.join('x'); seen[k] = [];
      for (const tip of ['bottom', 'top']) for (const from of [0, 1, 2]) {
        await p.evaluate(o => playLesson('start', { required: true, ...o }), { tip, from });
        await p.waitForFunction(() => introRun && introRun.lesson && $('#lessonSay').textContent); await sleep(250);
        const r = await p.evaluate(() => {
          const z = parseFloat(getComputedStyle($('#introPanel')).getPropertyValue('--lz')) || 1, rows = e => Math.round(e.getBoundingClientRect().height / z / parseFloat(getComputedStyle(e).lineHeight));
          const c = document.querySelector('.lesson-coach').getBoundingClientRect(), tr = $('#tray').getBoundingClientRect(), box = $('#modalBox');
          const tiles = G.tiles.filter((x, i) => G.alive[i]).map(x => x.el.getBoundingClientRect());
          return { rows: [rows($('#lessonSay')), $('#lessonSub').textContent ? rows($('#lessonSub')) : 0], fits: box.scrollHeight <= box.clientHeight + 1 && $('#lessonSkip').getBoundingClientRect().bottom <= innerHeight,
            over: tiles.filter(x => x.top < c.bottom - 1 && x.bottom > c.top + 1).length, between: tr.bottom <= c.top + 1 && tiles.every(x => x.top >= c.bottom - 1), under: tiles.every(x => x.bottom <= c.top + 1),
            gaps: [Math.round(c.top - tr.bottom), Math.round(Math.min(...tiles.map(x => x.top)) - c.bottom)], letter: parseFloat(getComputedStyle($('#lessonSay')).fontSize),
            wide: Math.round(document.querySelector('.lesson-coach').getBoundingClientRect().width / z), tile: +(tiles[0].width / innerWidth).toFixed(3) };
        });
        t.ok(r.fits && !r.over, `${k} ${tip} lesson ${from + 1}: everything on the screen, the sentence over no tile`, r);
        t.ok(tip === 'top' ? r.between : r.under, `${k} ${tip} lesson ${from + 1}: the sentence ${tip === 'top' ? 'between the slots and the tiles' : 'under the tiles'}`, r);
        // the owner, 26 Dec 2026: "I'd like the text to be in the middle between the tray and the board ... And make the letters very clear, like maybe bigger"
        if (tip === 'top') t.ok(Math.abs(r.gaps[0] - r.gaps[1]) <= 3 && r.letter >= 28, `${k} lesson ${from + 1}: the sentence stands in the middle between the slots and the top tile, in letters of 28 or more`, r);
        seen[k].push(r.rows.join('+')); (seen.tile = seen.tile || {})[`${k} ${tip} ${from + 1}`] = r.tile;
        await p.evaluate(() => stopIntroFilm()); await sleep(80);
      }
      t.eq(p.errors, [], 'no browser errors');
      await p.ctx.close();
    }
    const tile = seen.tile; delete seen.tile;
    for (const k of Object.keys(seen).slice(1)) t.eq(seen[k], seen['392x785'], `${k}: every sentence has as many rows as on the owner's phone`);
    // (the Checker, 22 Dec 2026) the tiles filled 88% of the smallest phone's width and 72% of the owner's: they are scaled like the words (a short phone may show them smaller, never bigger)
    for (const [k, v] of Object.entries(tile)) { const own = tile[k.replace(/^\S+/, '392x785')]; t.ok(v <= own + 0.01, `${k}: a tile is no wider on the screen than on the owner's phone (${own})`, v); }
    t.ok(Object.entries(tile).filter(([k]) => /^430x932/.test(k)).every(([k, v]) => Math.abs(v - tile[k.replace(/^\S+/, '392x785')]) <= 0.01), 'and on a tall phone exactly as wide', tile);
  }},
];
