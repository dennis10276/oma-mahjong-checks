'use strict';
/* The film of How to play (js/features/learning/film.js) and the played lessons at a first meeting (js/features/learning/lessons.js): a tiny level in a
   pop-up over the level, played by the game's own code, with one short sentence per step. The player's own level stays visible
   behind the pop-up, comes back exactly as it was, and nothing of the film or lesson is saved, logged or counted. */
const seen = { gold: 1, joker: 1, joker2: 1, ice: 1, lock: 1, clock: 1, clockMoves: 1, trayPair: 1 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const helpMessages = (p, pid) => p.db.plays(pid).filter(e => e.k === 'help_msg');
const drain = p => p.evaluate(() => flushLog()).then(() => p.waitForFunction(() => !flushing && !readQ().length));
// the player's own level, and everything kept on the phone (the play-log and replay queues are uploaded meanwhile: checked apart)
const levelOf = () => { const g = window.__realG || G; return JSON.stringify({ alive: [...g.alive], tray: g.tray, faces: g.tiles.map(t => t.face), down: [...g.down], peek: g.peek,
  ob: g.ob && { ...g.ob, locks: [...g.ob.locks] }, score: g.score, clock: g.clock, mv: g.mv, st: g.st, usedHint: g.usedHint, gold: [...g.gold] }); };
const phoneData = () => { const o = {}; for (let k = 0; k < localStorage.length; k++) { const key = localStorage.key(k); if (key !== LOGQ && !key.startsWith(REPLAY.queue)) o[key] = localStorage.getItem(key); }
  const s = JSON.parse(o[STORE]); delete s.seenSp.ice; delete s.seenSp.start; o[STORE] = JSON.stringify(s); return o; };
// what the game would do with each tap of the film (layouts.js takeable), outside the film
const takeableOutcome = () => {
  const film = INTRO_FILMS.start, ids = film.tiles.map(x => x[0]), tiles = film.tiles.map(([, , x, y, z]) => ({ x, y, z }));
  const nb = Layouts.neighbors(tiles), inb = Layouts.iceNeighbors(tiles);
  const ice = Object.fromEntries(film.tiles.filter(x => x[5]).map(x => [ids.indexOf(x[0]), x[5]]));
  const rules = { iceNb: inb, ice, locks: null, keys: [] }, alive0 = tiles.map(() => 1), alive = alive0.slice();
  return film.taps.map(([, id]) => { const i = ids.indexOf(id), ok = Layouts.takeable(i, alive, nb, rules, alive0); if (ok) alive[i] = 0; return [id, ok]; });
};
// the pop-up: the film's board and tray inside it, the player's own level visible behind it, top to bottom title, tray, board, line, button
const popupLook = () => {
  const card = $('#modalBox'), r = el => el.getBoundingClientRect(), real = introRun.real;
  const inCard = sel => document.querySelector('#modalBox ' + sel);
  const parts = ['h2', '#tray', '#boardWrap', 'p.intro-line, #lessonSay', '#ntGo'].map(s => r(inCard(s)));
  return {
    popup: !modalFree() && !!inCard('#introPanel') && !!G.film,
    filmTiles: document.querySelectorAll('#modalBox #board .tile').length === G.tiles.length && G.tiles.every(t => card.contains(t.el)),
    slots: document.querySelectorAll('#modalBox #tray .slot').length,
    // (laid out inside the film's board: its own positions, not the screen's, which move while the pop-up and the pile come in)
    inside: G.tiles.every(t => t.r.l >= 0 && t.r.t >= 0 && t.r.l + t.r.w <= $('#boardWrap').clientWidth && t.r.t + t.r.h <= $('#boardWrap').clientHeight),
    order: parts.every((b, k) => k === 0 || parts[k - 1].bottom <= b.top + 1),
    fits: r(card).bottom <= innerHeight && card.scrollHeight <= card.clientHeight + 1,
    behind: !real || (real.tiles.every(t => t.el.isConnected && !!t.el.closest('#game')) && document.querySelectorAll('#game #board .tile').length === real.tiles.length),
    tw: G.tw, levelTw: real && real.tw };
};
// every caption of the film, in the pop-up of this screen: inside the card on one line, below the board, the card does not scroll
const captionsFit = () => {
  const cap = $('#modalBox .intro-cap'); if (!cap) return ['no caption chip'];
  const b = $('#modalBox'), keep = cap.textContent, r = el => el.getBoundingClientRect();
  const out = INTRO_FILMS.start.taps.filter(x => x[2]).map(x => {
    cap.textContent = tx(x[2]);
    const c = r(cap), card = r(b), wrap = r(cap.previousElementSibling);
    const ok = { inCard: c.left >= card.left && c.right <= card.right && cap.scrollWidth <= cap.clientWidth, oneLine: c.height <= parseFloat(getComputedStyle(cap).lineHeight) * 1.5 + 16,
      belowBoard: cap.previousElementSibling.id === 'boardWrap' && c.top >= wrap.bottom - 0.5, noScroll: b.scrollHeight <= b.clientHeight + 1 && card.bottom <= innerHeight };
    return { key: x[2], bad: Object.keys(ok).filter(k => !ok[k]), w: Math.round(c.width), top: c.top, wrap: wrap.bottom };
  });
  cap.textContent = keep; return out.filter(x => x.bad.length);
};

// One play of a film, frame by frame: per tap what the game did (taken or not, the tray, the open face-down tile, the
// clock's number, the locks) and what was said.
const filmSteps = kind => new Promise(done => {
  const shownMsg = () => { const s = $('#gameMsg') && $('#gameMsg').firstChild; return s && !s.classList.contains('out') ? s.textContent : ''; };
  const film = INTRO_FILMS[kind], ids = film.tiles.map(x => x[0]), frames = [];
  playIntroFilm(kind);
  const marked = cls => [...document.querySelectorAll(`#modalBox #board .tile.${cls}`)].map(e => ids[+e.dataset.i]).filter(Boolean);
  const rec = () => {
    if (!introRun || introRun.plays > 1) {
      return done(film.taps.map(([, id, cap], k) => {
        const w = frames.filter(f => f.n === k + 1), want = cap ? tx(cap) : null, on = w.filter(f => f.text === want && f.op >= 0.95), end = w.at(-1) || {};
        return { id, cap, frames: w.length, atTap: w.length ? w[0].op : 1, before: end.op ?? 1, shown: on.length > 0, full: on.length ? on.at(-1).t - on[0].t : 0,
          other: w.some(f => f.op > 0.05 && f.text !== want), own: w.some(f => f.own), taken: end.taken, tray: end.tray, peek: end.peek, left: end.left, open: end.open,
          hint: [...new Set(w.flatMap(f => f.hint))].sort(), xray: [...new Set(w.flatMap(f => f.xray))].sort(),
          said: [...new Set(w.filter(f => f.msg && f.msg !== (frames[frames.indexOf(f) - 1] || {}).msg).map(f => f.msg))] };
      }));
    }
    const c = $('#modalBox .intro-cap'), last = introRun.log.at(-1);
    frames.push({ t: performance.now(), n: introRun.log.length, text: c.textContent, op: +getComputedStyle(c).opacity, taken: last && last[1],
      own: !!document.querySelector('#modalBox #board [class*="intro-"], #modalBox #board[class*="intro-"]'), tray: G.tray.length, peek: G.peek >= 0 ? ids[G.peek] : null,
      left: clockOn() ? clockLeft() : null, open: !!(G.ob && G.ob.unlocked), hint: marked('obhint'), xray: marked('xray'), msg: shownMsg() });
    requestAnimationFrame(rec);
  };
  rec();
});
// the sparkles of a pair (fx.js, a layer above every pop-up) show only inside the film or lesson, not over the level
const SPARKLES = () => { const l = document.querySelector('#fxl'), s = $('#modalBox .intro-stage').getBoundingClientRect(), w = $('#modalBox #boardWrap').getBoundingClientRect();
      // inset(top right bottom left), shortened like margins when sides are equal
      const m = getComputedStyle(l).clipPath.match(/^inset\(([\d.px ]+?)(?: round|\))/), v = m ? m[1].trim().split(' ').map(parseFloat) : [];
      const [top, right = top, bottom = top, left = right] = v, near = (a, b) => Math.abs(a - b) < 1;
      return { clip: m && m[0], sparkles: l.querySelectorAll('.fxp').length, inside: v.length > 0 && near(top, s.top) && near(innerWidth - right, s.right) && near(innerHeight - bottom, w.bottom) && near(left, s.left) }; };
// a played lesson, to its end, by tapping the tile under the hand
const playToEnd = async p => {
  for (let k = 0; k < 8; k++) {
    await p.waitForFunction(() => introRun.lesson.over || introRun.lesson.at != null && document.querySelector('.lesson-hand'));
    if (await p.evaluate(() => introRun.lesson.over)) return;
    const c = await p.evaluate(() => { const r = G.tiles[introRun.lesson.at].el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await p.mouse.click(c[0], c[1]); await sleep(700);
  }
};

// What the game shows for a tap on tile i that cannot be taken (board.js tapTile, specials.js obBlocked), checked
// against its own rule: the tile shakes; a frozen tile lights the tiles that thaw it, a locked tile its keys (and the
// tiles on a buried key turn see-through), any other tile gets arrows to what holds it (and what lies on it turns
// see-through). Read 0.3 s after the tap.
const hintOf = i => {
  const B = $('#board'), set = c => [...B.querySelectorAll('.tile.' + c)].map(e => +e.dataset.i).sort((a, b) => a - b), eq = (a, b) => JSON.stringify(a) === JSON.stringify([...b].sort((x, y) => x - y));
  const kind = frozen(i) ? 'ice' : lockedT(i) ? 'lock' : 'plain', keys = G.ob ? G.ob.keys.filter(k => G.alive[k]) : [];
  const over = new Set(), todo = [...keys]; while (todo.length) for (const j of G.nb.above[todo.pop()]) if (G.alive[j] && !over.has(j)) { over.add(j); todo.push(j); }
  const need = kind === 'ice' ? G.inb[i].filter(j => G.alive[j]) : kind === 'lock' ? keys : [], cover = kind === 'lock' ? [...over] : kind === 'ice' ? [] : G.nb.above[i].filter(j => G.alive[j]);
  return { kind, held: !free(i), shake: eq(set('shake'), [i]), glow: set('obhint').length > 0 && eq(set('obhint'), need) || (!need.length && !set('obhint').length),
    arrows: B.querySelectorAll('.blk-arrow').length, seeThrough: eq(set('xray'), cover), blockers: eq(set('blocker'), kind === 'plain' ? blockersOf(i).map(b => b.j) : []) };
};

module.exports = [
  { name: 'intro: no www script calls Array.prototype.at (older Android WebViews lack it)', async run(t) {
    const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'www', 'js');
    const hits = fs.readdirSync(dir, { recursive: true }).filter(f => f.endsWith('.js')).flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n')
      .map((l, k) => /\.at\(/.test(l) ? f + ':' + (k + 1) : null).filter(Boolean));
    t.eq(hits, [], 'no .at( call in source/www/js');
  }},
  { name: 'intro: a lesson that throws is not started again: the level stays playable and the lesson is not saved as seen', async run(t) {
    const p = await t.phone({ state: { name: 'Daan', pid: 'test-intro-throw', level: 35, sunSeen: true, theme: 'fruit', seenSp: { ...seen, ice: 0 } } });
    await p.evaluate(() => { window.__starts = 0; const o = playLesson; playLesson = (k, x) => { window.__starts++; return o(k, x); };
      introLevel = () => { throw new Error('lesson broke'); }; localStorage.removeItem('omamj.cur'); __mj.startLevel(35); });
    await p.waitForFunction(() => G && !G.film && !G.introducing, null, { timeout: 5000 });
    await sleep(500);
    t.eq(await p.evaluate(() => [window.__starts, !!G.film, G.introducing, !!S.seenSp.ice, !!document.querySelector('#introPanel')]), [1, false, false, false, false], 'one start, no lesson left, the level is playable, ice not saved as seen');
  }},
  { name: 'intro: every film is built like a real pile: a tile in a higher layer rests on 4 tiles or bridges 2, never a tower or on one corner', async run(t) {
    const p = await t.phone({ state: { name: 'Daan', level: 40, sunSeen: true, seenSp: seen } });
    // layouts.js buildOnce: shiftXY (on 4, half a tile both ways), shiftX / shiftY (a bridge over 2); 'stack' (towers) only in some hard levels
    const bad = await p.evaluate(() => Object.entries(INTRO_FILMS).flatMap(([kind, film]) => film.tiles.filter(([, , , , z]) => z >= 1).map(([id, , x, y, z]) => {
      const has = (dx, dy) => film.tiles.some(b => b[4] === z - 1 && b[2] === x + dx && b[3] === y + dy);
      const on4 = has(-1, -1) && has(1, -1) && has(-1, 1) && has(1, 1), bridge = (has(-1, 0) && has(1, 0)) || (has(0, -1) && has(0, 1));
      return on4 || bridge ? null : `${kind} ${id} (${x},${y},${z})`;
    })).filter(Boolean));
    t.eq(bad, [], 'every upper tile rests like a tile of a real level');
  }},
  { name: 'intro: the first ice lesson opens over the level, must be played before the button is there, and leaves the level as it was', async run(t) {
    const pid = 'test-intro-ice';
    const p = await t.phone({ state: { name: 'Daan', pid, level: 35, sunSeen: true, theme: 'fruit', seenSp: { ...seen, ice: 0 } } });
    const before = await p.evaluate(([levelOf, phoneData]) => {
      localStorage.removeItem('omamj.cur'); __mj.startLevel(35);
      window.__realG = introRun.real; window.__rp = JSON.stringify(introRun.real.rp.events); window.__el = introRun.real.elapsed;
      return [eval(levelOf)(), eval(phoneData)()];
    }, [levelOf.toString(), phoneData.toString()]);
    t.eq(await p.evaluate(() => [$('#introPanel').dataset.kind, introRun.lesson.kind, curScreen]), ['ice', 'ice', 'game'], 'the ice lesson opens over the game screen');
    t.ok(await p.locator('#ntGo').isHidden(), 'no button before the lesson is played');
    const look = await p.evaluate(popupLook);
    t.eq([look.popup, look.filmTiles, look.slots, look.inside, look.fits], [true, true, 4, true, true], 'a pop-up with the lesson\'s own board and tray inside it', look);
    t.ok(look.behind, 'the player\'s own level stays on the screen behind the pop-up');
    t.ok(look.tw >= 44, 'tiles big enough to see the ice and the faces', look.tw);
    t.ok(await p.evaluate(() => [...document.querySelectorAll('#modalBox #board .tile .face')].every(e => e.innerHTML === Tiles.boardFace(S.theme, G.tiles[+e.parentNode.dataset.i].face))), 'tiles drawn by the board in the player\'s own theme');
    t.ok(await p.evaluate(() => { const a = getComputedStyle($('#modalBox')), bez = a.animationTimingFunction.match(/cubic-bezier\(([^)]*)\)/);
      return parseFloat(a.animationDuration) >= 0.5 && !(bez && bez[1].split(',').map(parseFloat).some((v, k) => k % 2 && v > 1)); }), 'the pop-up opens calmly: slowly, without the bounce of other pop-ups');
    // back, the backdrop and taps beside it do not get around it; the level clock waits
    await p.evaluate(() => handleBack());
    await p.mouse.click(4, 4);
    t.eq(await p.evaluate(() => [!!introRun, modalFree(), introRun.real.tStart, introRun.real.introducing]), [true, false, 0, true], 'back and taps do not end it; the level clock waits');
    const sparkle = p.waitForFunction(() => !!document.querySelector('#fxl .fxp'), null, { polling: 10, timeout: 20000 }).then(() => p.evaluate(SPARKLES));
    await playToEnd(p);
    // (a lesson fills the whole screen, so its sparkles never fall over the level: nothing to clip, as in the film)
    const clip = await sparkle, box = await p.evaluate(() => { const b = $('#modalBox').getBoundingClientRect(); return [b.left <= 0, b.top <= 0, b.right >= innerWidth, b.bottom >= innerHeight]; });
    t.ok(clip.sparkles > 0, 'a pair sparkles in the lesson', clip);
    t.eq(box, [true, true, true, true], 'the lesson covers the whole screen: no sparkles over the level');
    t.ok(await p.locator('#ntGo').isVisible(), 'the button is there once the lesson is played');
    t.eq(await p.evaluate(() => JSON.stringify(introRun.real.rp.events) === window.__rp), true, 'no replay frames for the level while the lesson plays');
    await drain(p);
    const shown = helpMessages(p, pid).at(-1);
    t.eq(shown && [shown.topic, shown.why, shown.action, shown.title, shown.lv], ['ice', 'intro', 'shown', 'Bevroren stenen', 35], 'the dashboard sees the intro, with the level');
    const after = await p.evaluate(([levelOf, phoneData]) => {
      $('#ntGo').click();       // (synchronous: what comes next runs straight after the lesson has ended)
      return [eval(levelOf)(), eval(phoneData)(), G === window.__realG && G.elapsed === window.__el];
    }, [levelOf.toString(), phoneData.toString()]);
    t.ok(after[2], 'the player\'s own level is back, its clock did not run');
    t.eq(after[0], before[0], 'the level is exactly as it was: tiles, tray, ice, score, clock, moves, counters');
    t.eq(after[1], before[1], 'nothing on the phone changed but seenSp.ice');
    t.eq(await p.evaluate(() => [!!S.seenSp.ice, !!JSON.parse(localStorage.getItem(STORE)).seenSp.ice, G.introducing, !!G.tStart, !!$('#introPanel'), modalFree()]),
      [true, true, false, true, false, true], 'the button saves seenSp.ice, closes the pop-up and starts the level clock');
    t.eq(await p.evaluate(() => [$('#board') === document.querySelector('#game #board'), G.tiles.every(x => x.el.isConnected && !!x.el.closest('#game'))]), [true, true], 'the level\'s own board is the board again');
    await drain(p);
    const plays = p.db.plays(pid), start = plays.findIndex(e => e.k === 'start');
    // (the tap on the lesson's button is a dashboard tap event, not part of the level)
    t.eq(plays.slice(start + 1).filter(e => e.k !== 'click' && e.k !== 'scr').map(e => e.k + ':' + (e.action || '')), ['help_msg:shown', 'help_msg:ack'], 'the play log gains only the intro\'s help messages');
    t.eq(await p.evaluate(() => introRun), null, 'the lesson has stopped');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'intro: the film of How to play over the help menu can be closed at once, plays twice and rests, and leaves the game untouched', async run(t, { startLevel, click }) {
    const p = await t.phone({ size: [360, 640], state: { name: 'Daan', level: 40, sunSeen: true, lang: 'en', seenSp: seen } });
    await startLevel(p, 40);
    const before = await p.evaluate(([levelOf, phoneData]) => [eval(levelOf)(), eval(phoneData)()], [levelOf.toString(), phoneData.toString()]);
    await p.evaluate(() => { showLessonMenu(); playIntroFilm('start', { after: showLessonMenu }); });
    await p.waitForFunction(() => introRun && G.film);
    await p.evaluate(() => { window.__el = introRun.real.elapsed; });
    t.ok(await p.evaluate(() => $('#introPanel').dataset.kind === 'start' && curScreen === 'game'), 'the film opens over the level');
    t.ok(await p.locator('#ntGo').isEnabled(), 'seen again from the help menu: the button works at once');
    t.ok(await p.evaluate(() => S.lang === 'en' && $('#introPanel h2').textContent === tx('nt_start')), 'English title');
    const look = await p.evaluate(popupLook);
    t.eq([look.popup, look.filmTiles, look.inside, look.order, look.fits, look.behind], [true, true, true, true, true, true], 'pop-up with board, tray, line and button fits a small phone, the level behind it', look);
    t.ok(look.tw >= Math.min(40, look.levelTw - 0.5), 'tiles big enough on a small phone', look.tw);
    t.ok(look.tw <= look.levelTw + 0.5, "and no bigger than the level's own tiles", [look.tw, look.levelTw]);
    await sleep(500);
    t.eq(await p.evaluate(captionsFit), [], 'every English caption fits a 360 px phone on one line, below the board');
    // two plays, then it rests; a tap plays it again
    await p.waitForFunction(() => introRun && introRun.plays === 2, null, { timeout: 30000 });
    await p.waitForFunction(() => $('#modalBox .intro-stage').classList.contains('intro-end'), null, { timeout: 30000 });
    t.eq(await p.evaluate(() => introRun.timers.length), 0, 'after two plays the film rests');
    await click(p, '#modalBox .intro-stage');
    t.eq(await p.evaluate(() => [introRun.plays, $('#modalBox .intro-stage').classList.contains('intro-end'), [...G.alive].every(Boolean)]), [3, false, true], 'a tap plays it again from the start');
    // closed at once, even while a tile of the film is flying into the tray
    await p.waitForFunction(() => G.film && G.flights > 0, null, { timeout: 8000, polling: 10 });
    await p.evaluate(() => $('#ntGo').click());
    t.ok(await p.evaluate(() => !introRun && !document.querySelector('#modalBox #introPanel')), 'closed at once');
    // (the tile in the air lands first, then the level and the help menu come back)
    t.ok(await p.waitForFunction(() => !G.film && !modalFree() && !!$('#modalBox .lesson-pick'), null, { timeout: 3000 }).then(() => true, () => false), 'mid-film: back to the help menu');
    t.eq(await p.evaluate(() => document.querySelectorAll('.tile.flying, .tmini.ghost').length), 0, 'no flying copies left behind');
    const after = await p.evaluate(([levelOf, phoneData]) => [eval(levelOf)(), eval(phoneData)()], [levelOf.toString(), phoneData.toString()]);
    t.eq(after[0], before[0], 'the film does not touch the game');
    t.ok(await p.evaluate(() => G.elapsed === window.__el && G.tStart > 0), 'the level clock waited during the film and runs again after it');
    t.eq(after[1], before[1], 'nothing on the phone changed');
    await p.evaluate(() => { closeModal(); S.lang = 'nl'; playIntroFilm('start'); });
    t.ok(await p.evaluate(() => { const nl = tx('intro_start'), at = $('#introPanel p.intro-line').textContent; S.lang = 'en'; const en = tx('intro_start'); S.lang = 'nl'; const plain = h => { const d = document.createElement('i'); d.innerHTML = h; return d.textContent; }; return at === plain(nl) && nl !== en; }), 'Dutch line');
    t.ok(await p.evaluate(() => { const b = $('#modalBox'); return b.getBoundingClientRect().bottom <= innerHeight && b.scrollHeight <= b.clientHeight + 1; }), 'the Dutch line fits a small phone too');
    await sleep(500);
    t.eq(await p.evaluate(captionsFit), [], 'every Dutch caption fits a 360 px phone on one line, below the board');
    await click(p, '#ntGo');
    // from the home screen: the pop-up opens over home and home stays
    await p.evaluate(() => { show('home'); playIntroFilm('start'); });
    t.eq(await p.evaluate(() => [curScreen, !!G.film, modalFree()]), ['home', true, false], 'from home the film opens over home');
    await click(p, '#ntGo');
    t.eq(await p.evaluate(() => [curScreen, !!G.film, modalFree()]), ['home', false, true], 'and home stays');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'intro: the film of How to play follows the game rules: every tap does what layouts.js takeable says, and there is time to read', async run(t) {
    const p = await t.phone({ state: { name: 'Daan', level: 40, sunSeen: true, seenSp: seen } });
    t.eq(await p.evaluate(takeableOutcome), [['v', false], ['t', true], ['w', true], ['q', true], ['u', true]], 'the step table: covered, the tile on top, its twin, then a free pair');
    const f = await p.evaluate(() => ({ ms: INTRO_FILMS.start.ms, tiles: INTRO_FILMS.start.tiles.length, taps: INTRO_FILMS.start.taps.map(([at, , cap]) => [at, cap]) }));
    t.ok(f.taps[0][0] >= 1200, 'time to look at the board before the first tap', f.taps[0]);
    t.ok(f.taps.slice(1).every(([at, cap], i) => cap === f.taps[i][1] || at - f.taps[i][0] >= 1300 && at - f.taps[i][0] <= 1600), 'time to read each sentence, never a long wait', f.taps);
    t.ok(f.ms <= 7000 && f.ms >= f.taps.at(-1)[0] + 600, 'at most 7 seconds, and the last tile lands inside it', f);
    t.ok(f.tiles <= 9 && f.taps.length <= 8, 'at most 9 tiles and 8 taps', f);
  }},
  { name: 'intro: the film waits for a tile in the air, ends a lucky moment that ran out, keeps its texts to itself and survives a failing start', async run(t, { startLevel }) {
    const p = await t.phone({ state: { name: 'Daan', level: 40, sunSeen: true, seenSp: seen } });
    await startLevel(p, 40);
    // a tile of the level is still flying into the tray, and its lucky moment runs out while the film plays
    await p.evaluate(() => {
      const i = G.tiles.findIndex((_, i) => canTake(i)), j = G.tiles.findIndex((_, j) => j !== i && canTake(j));
      G.lucky = { i: j, until: Date.now() - 1 }; glow(j, 'lucky', true);     // (its 15 s ran out: the page clock stands still in the tests)
      window.__realG = G;
      onTap(i); window.__flying = G.flights;
      playIntroFilm('start');
    });
    t.eq(await p.evaluate(() => window.__flying), 1, 'a tile of the level is in the air when the film is asked for');
    await p.waitForFunction(() => introRun && G.film, null, { timeout: 3000 });
    t.eq(await p.evaluate(() => [introRun.real.flights, G.flights]), [0, 0], 'the film starts once that tile has landed');
    // the film's own texts (what the game says about a full tray, and its captions) stay inside the film
    await p.waitForFunction(() => introRun.log.length >= 5, null, { timeout: 10000 });
    const leaked = () => { const texts = [tx('stillStuck'), ...INTRO_FILMS.start.taps.map(x => tx(x[2]))];
      const msg = document.querySelector('#game #gameMsg').textContent, toastEl = [...document.querySelectorAll('#toast')].find(e => !e.closest('#modalBox'));
      return texts.filter(s => msg.includes(s) || (toastEl.classList.contains('on') && toastEl.textContent.includes(s))); };
    t.eq(await p.evaluate(leaked), [], 'while the film plays, the level\'s top bar and the toast show nothing of the film');
    await p.evaluate(() => $('#ntGo').click());
    await p.waitForFunction(() => !G.film, null, { timeout: 3000 });
    await sleep(1600);
    t.eq(await p.evaluate(leaked), [], 'after it, no text of the film shows up');
    t.eq(await p.evaluate(() => { FX.burst(100, 100); return getComputedStyle(document.querySelector('#fxl')).clipPath; }), 'none', 'after it, the sparkles of the level show everywhere again');
    t.eq(await p.evaluate(() => [G === window.__realG, G.flights, G.lucky, document.querySelectorAll('#game #board .tile.lucky').length]), [true, 0, null, 0],
      'the level\'s tile that was in the air landed in the level; the lucky moment that ran out meanwhile is over');
    // a film that fails to start puts nothing aside: the level carries on
    const failed = await p.evaluate(() => {
      const real = renderTray; window.__after = 0;
      renderTray = () => { renderTray = real; throw new Error('test: the film fails to start'); };
      playIntroFilm('start', { after: () => { window.__after = 1; } });
      return [G === window.__realG, introRun, !!document.querySelector('#introPanel'), modalFree(), window.__after, G.introducing, !!G.tStart, $('#board') === document.querySelector('#game #board')];
    });
    t.eq(failed, [true, null, false, true, 1, false, true, true], 'a failing start gives the level back and carries on');
  }},
  { name: 'intro: every step of the film says what it does: its caption comes with the result and is gone before the next one', async run(t) {
    const p = await t.phone({ state: { name: 'Daan', level: 40, sunSeen: true, seenSp: seen } });
    t.eq(await p.evaluate(() => INTRO_FILMS.start.taps.map(x => [x[1], x[2] || null])),
      [['v', 'st_stuck'], ['t', 'st_slot'], ['w', 'st_pair'], ['q', 'st_free'], ['u', 'st_free']], 'covered, a slot, a pair, then a free pair under one caption');
    t.ok(await p.evaluate(() => INTRO_FILMS.start.taps.every(x => TEXT[x[2]] && TEXT[x[2]].every(s => s && s.length <= 32))), 'short captions in Dutch and English');
    const r = await p.evaluate(filmSteps, 'start');
    r.forEach((s, k) => {
      const last = k === r.length - 1, same = !last && r[k + 1].cap === s.cap, goesOn = k > 0 && r[k - 1].cap === s.cap;   // (one caption over two taps)
      t.ok(s.frames > 10, `${s.id}: its step was seen`, s);
      if (!goesOn) t.ok(s.atTap <= 0.05, `${s.id}: nothing is said at the moment of the tap`, s);
      t.ok(s.shown, `${s.id}: its caption shows after the tap`, s);
      if (!same && !last) t.ok(s.full >= 800, `${s.id}: its caption can be read (fully shown about 0.9 s)`, s.full);
      t.ok(!s.other, `${s.id}: no other caption in its step`, s);
      // (the last one stays until the film plays again: it ends on what it was about)
      t.ok(last || same ? s.before >= 0.95 : s.before <= 0.05, `${s.id}: its caption ${last || same ? 'stays' : 'is gone before the next tap'}`, s);
      // (the owner: the film behaves like the game, no tap ring: what moves on the board is only what the game does for that tap)
      t.ok(!s.own, `${s.id}: nothing on the board but the game's own effects (no tap ring, no pulse)`, s);
    });
    t.eq(r.map(s => s.taken), [false, true, true, true, true], 'the game itself refuses the covered tile and takes the others');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'intro: a lesson opened by hand and closed half-way leaves the level and the phone as they were', async run(t, { startLevel }) {
    const pid = 'test-intro-next';
    const p = await t.phone({ state: { name: 'Daan', pid, level: 80, sunSeen: true, seenSp: seen } });
    await startLevel(p, 80); await drain(p);
    for (const kind of ['lock', 'trayPair', 'gold', 'joker', 'ice']) {
      const n = p.db.plays(pid).length, read = () => p.evaluate(([levelOf, phoneData]) => [eval(levelOf)(), eval(phoneData)()], [levelOf.toString(), phoneData.toString()]);
      const before = await read();
      await p.evaluate(kind => { window.__realG = G; playLesson(kind, {}); }, kind);
      await p.waitForFunction(() => introRun && introRun.lesson && introRun.lesson.at != null && document.querySelector('.lesson-hand'));
      const c = await p.evaluate(() => { const r = G.tiles[introRun.lesson.at].el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await p.mouse.click(c[0], c[1]); await sleep(300);      // one step played, then away
      await p.evaluate(() => $('#lessonClose').click());
      await p.waitForFunction(() => !introRun && modalFree());
      t.eq(await p.evaluate(() => G === window.__realG), true, `${kind}: the player's own level is back`);
      const after = await read();
      t.eq(after[0], before[0], `${kind}: the level is exactly as it was`);
      t.eq(after[1], before[1], `${kind}: nothing on the phone changed`);
      await drain(p);
      t.eq([...new Set(p.db.plays(pid).slice(n).map(e => e.k).filter(k => k !== 'click' && k !== 'scr'))], ['help_msg'], `${kind}: the play log gains only its help messages`);
    }
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'intro: a tap in the film that cannot be taken shows the same hint as the same tap in a real level', async run(t, { startLevel }) {
    const p = await t.phone({ state: { name: 'Daan', level: 40, sunSeen: true, seenSp: seen } });
    await startLevel(p, 40);
    const i = await p.evaluate(() => G.tiles.findIndex((_, i) => G.alive[i] && !free(i) && !frozen(i) && !lockedT(i) && blockersOf(i).length));
    t.ok(i >= 0, 'level 40 has a covered tile');
    await p.evaluate(i => { clearGameMsg(); blockedTaps = 0; onTap(i); }, i); await sleep(300);
    const real = await p.evaluate(hintOf, i);
    await sleep(1600);
    await p.evaluate(() => playIntroFilm('start'));
    await p.waitForFunction(() => introRun.log.length > 0, null, { polling: 10, timeout: 15000 }); await sleep(300);
    const film = await p.evaluate(h => { const q = INTRO_FILMS.start; return eval(h)(q.tiles.findIndex(x => x[0] === q.taps[0][1])); }, hintOf.toString());
    t.ok(real.held && real.shake && real.arrows > 0 && real.seeThrough && real.blockers, 'the real level shows the game\'s hint for it', real);
    t.eq({ ...film, arrows: film.arrows > 0 }, { ...real, arrows: real.arrows > 0 }, 'the film shows the same hint', [real, film]);
    t.eq(p.errors, [], 'no browser errors');
  }},
  // ---- round 2: the films are the game's first meeting and its How to play list ----
  { name: 'intro: the first meeting of gold, joker, ice, lock and tray pair is one short played lesson, once; who knows the tile already gets none', async run(t, { click }) {
    // (the owner, 30 Dec 2026: "make sure jokers are explained and everything is explained. Don't over explain, keep it short")
    const all = { gold: 1, joker: 1, joker2: 1, ice: 1, lock: 1, trayPair: 1, clock: 1, clockMoves: 1 };
    const look = await t.phone({ state: { name: 'Daan', level: 90, sunSeen: true, seenSp: all } });
    const levels = await look.evaluate(() => Object.fromEntries(Object.keys(NEW_TILES).map(k => [k, [...Array(80)].map((_, n) => n + 1).find(l => { clearCur(); startLevel(l); return NEW_TILES[k].has() && (!NEW_TILES[k].first || NEW_TILES[k].first()); })])));
    t.eq(Object.keys(levels).sort(), ['gold', 'ice', 'joker', 'lock', 'trayPair'], 'every special tile has a first meeting');
    for (const [kind, level] of Object.entries(levels)) {   // (the clock: three played lessons, t_lessons.js)
      const pid = 'test-meet-' + kind, others = { ...all, [kind]: 0 };
      const p = await t.phone({ size: [360, 640], state: { name: 'Daan', pid, level, sunSeen: true, seenSp: others } });
      await p.evaluate(l => startLevel(l), level);
      await p.waitForFunction(() => introRun && introRun.lesson && $('#lessonSay').textContent);
      t.eq(await p.evaluate(() => [$('#introPanel').dataset.kind, introRun.real.mv, LESSONS[introRun.lesson.kind].length, $('#ntGo').hidden]), [kind, 0, 1, true], kind + ': one lesson, no button before it is played');
      for (let k = 0; k < 8 && !(await p.evaluate(() => introRun.lesson.over)); k++) {
        await p.waitForFunction(() => introRun.lesson.over || introRun.lesson.at != null && document.querySelector('.lesson-hand'));
        const c = await p.evaluate(() => { const r = G.tiles[introRun.lesson.at].el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
        await p.mouse.click(c[0], c[1]); await new Promise(r => setTimeout(r, 700));
      }
      t.eq(await p.evaluate(k => [introRun.lesson.over, !!S.seenSp[k]], kind), [true, false], kind + ': played; nothing is remembered before the button');
      await click(p, '#ntGo');
      await p.waitForFunction(() => !introRun);
      t.eq(await p.evaluate(k => [!!S.seenSp[k], !!JSON.parse(localStorage.getItem(STORE)).seenSp[k], G.introducing, modalFree(), G.mv], kind), [true, true, false, true, 0], kind + ': the button saves it and starts the level');
      await drain(p);
      t.eq(helpMessages(p, pid).map(e => [e.topic, e.why, e.action]), [[kind, 'intro', 'shown'], [kind, 'intro', 'ack']], kind + ': the dashboard sees the lesson');
      await p.evaluate(l => { clearCur(); startLevel(l); }, level);
      t.eq(await p.evaluate(() => [modalFree(), !!$('#introPanel')]), [true, false], kind + ': not again');
      t.eq(p.errors, [], 'no browser errors');
      await p.ctx.close();
    }
    // paired golden tiles and jokers for weeks, before these lessons existed: no lesson, but under How to play
    const q = await t.phone({ state: { name: 'Daan', level: 90, sunSeen: true, stats: { gold: 3, jokers: 2 }, seenSp: { ...all, gold: 0, joker: 0 } } });
    for (const kind of ['gold', 'joker']) {
      await q.evaluate(l => { clearCur(); startLevel(l); }, levels[kind]);
      t.eq(await q.evaluate(() => [modalFree(), !!$('#introPanel')]), [true, false], kind + ': who paired one already gets no lesson');
    }
    t.ok(await q.evaluate(() => { showLessonMenu(); return ['gold', 'joker'].every(k => document.querySelector(`.lesson-pick[data-kind="${k}"]`)); }), 'and finds them under How to play');
  }},
  { name: 'intro: How to play lists the met mechanics only, opens each closable at once and comes back to the list; the clock opens its lesson too', async run(t, { click }) {
    const p = await t.phone({ size: [360, 640], state: { name: 'Daan', level: 80, sunSeen: true, seenSp: { ice: 1, clock: 1, gold: 1, joker: 1, joker2: 1 } } });
    await p.evaluate(() => startLevel(80));
    await p.evaluate(() => showLessonMenu());
    t.eq(await p.evaluate(() => [...document.querySelectorAll('.lesson-pick')].map(b => b.dataset.kind)), ['start', 'gold', 'joker', 'ice', 'clock'], 'only the met mechanics (and the first lesson, always: 2.02)');
    for (const k of ['ice', 'clock']) {   // since 30 Dec 2026 a lesson she plays herself, for every tile the same kind
      await click(p, `.lesson-pick[data-kind="${k}"]`);
      t.eq(await p.evaluate(() => [$('#introPanel').dataset.kind, !!G.film.lesson, !!$('#lessonClose')]), [k, true, true], k + ': its lesson opens and can be left at once');
      await click(p, '#lessonClose');
      await p.waitForFunction(() => !G.film && document.querySelectorAll('.lesson-pick').length === 5);
    }
    t.eq(p.errors, [], 'no browser errors');
  }},
];
