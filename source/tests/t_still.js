/* "You can still win this" (js/features/coaching): the owner, 24 Dec 2026, about sunny 278: "When she restarted it was still
   possible". A small board of our own: a fox lies over a lollipop, and a lollipop waits. */
'use strict';
const { startSun, startLevel, sleep } = require('./lib');
const GRAN = 'pmuy4wmdp17hbws';   // GRANDMA.pids (js/rules.js): she is never asked the 70 question
// faces: 1 fox, 2 lollipop, 3 bee, 4.. others. Tile 0 (fox) lies on 1 (lollipop); 2 and 3 wait
async function board(t, { sun = true, lost = false, main = false } = {}) {
  const p = await t.phone({ state: { name: 'Test', oma70: true, gp: 'opa', level: 60, sunSeen: true, sun: { level: 20, stars: {} } } });
  await (sun ? startSun(p, 20) : startLevel(p, 30));
  await p.evaluate(lost => {
    const at = [[0, 0, 1], [0, 0, 0], [8, 0, 0], [8, 4, 0], [4, 0, 0], [4, 4, 0], [0, 6, 0], [4, 8, 0], [8, 8, 0], [0, 10, 0]], F = [1, 2, 2, 3, 3, 1, 4, 4, 5, 5];
    if (lost) { at[8] = [8, 8, 1]; at[4] = [8, 8, 0]; at[9] = [0, 10, 1]; at[6] = [0, 10, 0]; }   // (three wait, their twins all lie under another tile: every tap fills the tray)
    G.tiles = at.map(([x, y, z], i) => ({ x, y, z, face: F[i], el: null })); G.nb = Layouts.neighbors(G.tiles);
    G.alive = Uint8Array.from([1, 1, 0, 0, 1, 1, 1, 1, 1, 1]); G.down = new Uint8Array(10); G.ob = null; G.clock = null; G.gold = new Set(); G.tray = [2, 3]; if (lost) { G.alive[7] = 0; G.tray.push(7); }
    renderBoard(); renderTray();
  }, lost);
  if (main) await p.evaluate(() => { const { sun, ...o } = G.o; G.o = { ...o, key: 'M90', track: 'main', placed: '90-11', main: 11 }; });   // (the same tiles, as a board of the main game)
  return p;
}
const look = p => p.evaluate(() => ({ open: !modalFree(), title: document.querySelector('#modalBox h2')?.textContent, hint: G.tiles.flatMap((x, i) => x.el.classList.contains('hint') ? [i] : []),
  mate: [...document.querySelector('#tray').children].map(s => +s.classList.contains('still-mate')), hand: Board.own('help').handAt, hands: document.querySelectorAll('#board .board-hand').length, guide: !!Board.own('help').guide }));
const again = p => p.evaluate(() => document.querySelector('#btnRestart').click());
module.exports = [
  { name: 'still: a board that can be won, but by no short way that may be shown, still says so', async run(t) {
    const p = await board(t);
    await p.evaluate(() => { RULES.still.from = 0; Board.own('help').stillAsk = 1; G.down[7] = 1; const make = Ways.create;
      Ways.create = o => { const w = make(o); return { ...w, look: (...a) => { const x = w.look(...a), all = x.good.concat(x.bad); return { ...x, win: true, unsure: [], good: [6, 7], bad: all.filter(i => i !== 6 && i !== 7), twin: { 6: 7, 7: 6 } }; } }; };
      document.querySelector('#btnRestart').click(); });
    let s = await look(p); t.eq([s.title, s.hint, s.hand], ['Je kunt nog winnen!', [7], [7]], 'the words, and the tap that wins, without telling what lies there');
    await p.click('#rNo'); s = await look(p); t.eq([s.open, p.errors], [false, []], 'and she plays on');
  } },
  { name: 'still: starting again: first only the words, the second time in a try every tap that still wins, and the hand walks on from the one she takes', async run(t) {
    const p = await board(t);
    // (fox 0 lies on lollipop 1; one lollipop waits; 5 is the other fox; 6, 7 and 8, 9 are pairs)
    await p.evaluate(() => { RULES.still.from = 0; RULES.still.hands = 9; G.alive[4] = 0; G.tray = [2]; });
    const good = await p.evaluate(() => CoachReading.way().ways.map(w => w.path[0]));
    t.ok(good.length > 1 && good.includes(0), 'more than one tap wins, the fox among them', good);
    await again(p); let s = await look(p);
    t.eq([s.open, s.title, s.hint, s.mate, s.hands], [true, 'Goed kijken, je\u00a0kunt nog winnen!', [], [0, 0, 0, 0], 0], 'the first time: the words only');
    await p.click('#rNo'); s = await look(p);
    t.eq([s.open, s.hint, s.hands, s.guide], [false, [], 0, false], 'and she plays on without help');
    await p.evaluate(() => { const c = JSON.parse(localStorage.getItem('omamj.cur')); window.saved = c.sa; });
    t.eq(await p.evaluate(() => saved), 1, 'kept with the level: the same try after the game was closed');
    await again(p); s = await look(p);
    t.ok(good.every(i => s.hint.includes(i)), 'the second time every tap that wins glows', [good, s.hint]);
    t.eq([s.title, s.hand, s.hands], ['Je kunt nog winnen!', good, good.length], 'with a hand on each');
    await p.click('#rNo'); s = await look(p);
    t.eq([s.open, s.hand, s.guide], [false, good, true], 'playing on: they stay');
    await p.evaluate(() => onTap(0)); await sleep(100); s = await look(p);
    t.eq([s.hand, s.hint, s.mate], [1, [1], [1, 0, 0, 0]], 'she took the fox: the hand points at the lollipop');
    await p.evaluate(() => onTap(1)); await sleep(600); s = await look(p);
    t.eq([s.hand, s.guide, s.hint, s.mate], [-1, false, [], [0, 0, 0, 0]], 'the match is made: all of it is gone');
    t.eq(p.errors, [], 'no errors'); await p.ctx.close();
    const q = await board(t);
    await q.evaluate(() => { RULES.still.from = 0; RULES.still.hands = 0; G.alive[4] = 0; G.tray = [2]; Board.own('help').stillAsk = 1; }); await again(q); s = await look(q);
    t.ok(!s.hands && good.every(i => s.hint.includes(i)), 'too many for a hand on each: they only glow', s);
    await q.click('#rYes'); await sleep(300);
    t.eq([await q.evaluate(() => Board.own('help').stillAsk | 0), q.errors], [0, []], 'a new try starts with the words only again');
  } },
  { name: 'still: the first time it says "oma" to a grandma only', async run(t) {
    const p = await board(t);
    const says = (who, lang = 'nl') => p.evaluate(([who, lang]) => { RULES.still.from = 0; G.alive[4] = 0; G.tray = [2]; Board.own('help').stillAsk = 0; delete S.oma70; delete S.gp; delete S.ageFrom; S.pid = 'test-still'; S.cfg = {}; Object.assign(S, who, { lang });
      document.querySelector('#btnRestart').click(); const h = document.querySelector('#modalBox h2').textContent; closeModal(); return h; }, [who, lang]);
    const oma = 'Goed kijken oma, je\u00a0kunt nog winnen!', all = 'Goed kijken, je\u00a0kunt nog winnen!';
    t.eq([await says({ name: 'Test', oma70: true, gp: 'oma' }), await says({ name: 'Hanny', pid: GRAN }), await says({ name: 'Oma Test', cfg: { super: true } }), await says({ name: 'Test', oma70: true, gp: 'opa' }), await says({ name: 'Oma Test', oma70: true, gp: 'opa' }), await says({ name: 'Test', cfg: { super: true } })],
      [oma, oma, oma, all, all, all], 'what she said herself, or the game knows her as grandma; not a grandpa');
    t.eq([await says({ name: 'Test', oma70: true, gp: 'oma' }, 'en'), await says({ name: 'Test', oma70: true, gp: 'opa' }, 'en')], ['Look closely grandma, you can still win!', 'Look closely, you can still win!'], 'in English');
    t.eq(p.errors, [], 'no errors');
  } },
  { name: 'still: only for players of 65 and older; everybody else keeps the ordinary question and gets no hand', async run(t) {
    const p = await board(t);
    const both = who => p.evaluate(who => {
      Object.assign(RULES.still, { from: 0, lost: 0 }); CoachReading.seesMatch = () => false; S.still = null; Board.own('help').guide = null; Board.own('help').stillAsk = 0; G.alive[4] = 1; G.tray = [2, 3];
      delete S.oma70; delete S.gp; delete S.ageFrom; S.pid = 'test-still'; S.cfg = {}; Object.assign(S, who);
      const way = CoachReading.way; CoachReading.way = () => ({ path: [0, 1], mate: 2, lost: 1 }); CoachDeciding.stillTip(); CoachReading.way = way;   // (the bee is no match under a tile: the way is ours)
      const hand = !!Board.own('help').guide; if (Board.own('help').guide) { Board.own('help').guide.off(); Board.own('help').guide = null; } CoachShowing.noHand();
      G.alive[4] = 0; G.tray = [2]; const h = [];
      for (let i = 0; i < 2; i++) { document.querySelector('#btnRestart').click(); h.push(document.querySelector('#modalBox h2').textContent === tx('restartTitle') ? 'ordinary' : 'still'); closeModal(); }
      return [hand, ...h];
    }, who);
    for (const [who, s] of [['said oma', { oma70: true, gp: 'oma' }], ['said opa', { oma70: true, gp: 'opa' }], ['a yes from before the mark', { oma70: true }],
      ['grandma herself, never asked', { pid: GRAN }], ['switched on on the dashboard', { cfg: { super: true } }]]) t.eq(await both({ name: 'Test', ...s }), [true, 'still', 'still'], who);
    for (const [who, s] of [['said no', { oma70: false }], ['said no, and switched on on the dashboard', { oma70: false, cfg: { super: true } }], ['never asked', {}], ['only a name with Oma', { name: 'Oma Test' }], ['Omajong', { name: 'Omajong' }], ['switched off on the dashboard', { cfg: { super: false } }]])
      t.eq(await both({ name: 'Test', ...s }), [false, 'ordinary', 'ordinary'], who);
    t.eq(p.errors, [], 'no errors');
  } },
  { name: 'still: the glow stays with Spieken and when the phone is turned, in the question and while she plays on', async run(t) {
    const p = await board(t);
    await p.evaluate(() => { RULES.still.from = 0; RULES.still.hands = 0; G.alive[4] = 0; G.tray = [2]; Board.own('help').stillAsk = 1; }); await again(p);
    const good = (await look(p)).hint; t.ok(good.length > 0, 'they glow');
    await p.evaluate(() => renderBoard()); await sleep(50); t.eq((await look(p)).hint, good, 'turned while the question is open');
    await p.click('#rNo'); await p.evaluate(() => renderBoard()); await sleep(50); t.eq((await look(p)).hint, good, 'turned while she plays on');
    await p.evaluate(() => { G.down[7] = 1; S.coins = 999; startPeek(); }); await sleep(50);
    t.eq([await p.evaluate(() => peekTiles), (await look(p)).hint], [[7], good], 'Spieken');
    await p.evaluate(() => stopPeek()); await sleep(450); await again(p); await sleep(450); await p.click('#rYes');   // (the waits: screens.js TAP_TWICE)
    await sleep(300); await p.evaluate(() => renderBoard()); await sleep(50);
    t.eq([(await look(p)).hint, p.errors], [[], []], 'a new try: gone');
  } },
  { name: 'still: every tap that wins and no losing one, a face-down pair by the tile to turn over first', async run(t) {
    const p = await board(t);
    const r = await p.evaluate(() => { RULES.still.from = 0; const make = Ways.create, out = [];
      Ways.create = o => { const w = make(o); return { ...w, look: (...a) => { const x = w.look(...a); return { ...x, win: true, unsure: [], good: [0, 6, 7], bad: x.good.concat(x.bad).filter(i => ![0, 6, 7].includes(i)), twin: { 6: 7, 7: 6 } }; } }; };
      G.down[7] = 1; const taps = () => CoachReading.way().ways.map(w => w.path[0]);
      out.push(taps()); G.peek = 7; out.push(taps()); return out; });
    t.eq(r, [[0, 7], [0, 6]], 'first the face-down one, and once that is open its twin');
  } },
  { name: 'still: no way within the looks that are allowed: only the taps, so a slow phone never stands still', async run(t) {
    const p = await board(t);
    const r = await p.evaluate(() => { Object.assign(RULES.still, { from: 0, hands: 9, lost: 0 }); G.alive[4] = 0; G.tray = [2]; const make = Ways.create; let n = 0;
      Ways.create = o => { const w = make(o); return { ...w, look: (...a) => { n++; return w.look(...a); } }; };
      const far = CoachReading.way('ways').ways.some(w => w.path.length > 1), all = n; RULES.still.looks = 2; n = 0; const near = CoachReading.way('ways').ways;
      return [far, all > 3, n, near.length > 1, near.slice(1).every(w => w.path.length === 1 && w.mate === -1), CoachReading.way('words').ways]; });
    t.eq(r, [true, true, 3, true, true, []], 'the first look and two more');
  } },
  { name: 'still: a losing tap after the help, and hand and glow are gone', async run(t) {
    const p = await board(t);
    await p.evaluate(() => { RULES.still.from = 0; G.alive[4] = 0; G.tray = [2]; Board.own('help').stillAsk = 1; document.querySelector('#btnRestart').click(); document.querySelector('#rNo').click();
      Board.own('help').guide.off(); CoachShowing.pick([{ path: [0, 1], mate: 2 }]); onTap(6); });
    await sleep(100); const s = await look(p);
    t.eq([s.hand, s.guide, s.hint, s.mate], [-1, false, [], [0, 0, 0, 0]], 'nothing left');
  } },
  { name: 'still: lost, just begun or steep: the ordinary question', async run(t) {
    for (const [o, from] of [[{ lost: true }, 0], [{}, .9], [{ sun: false }, 0]]) {
      const p = await board(t, o);
      await p.evaluate(from => { RULES.still.from = from; document.querySelector('#btnRestart').click(); }, from);
      t.eq((await look(p)).title, 'Opnieuw beginnen?', JSON.stringify(o)); await p.ctx.close();
    }
  } },
  { name: 'still: the hand after a long stop comes only without a match in sight, and at most now and then', async run(t) {
    const p = await board(t);
    const r = await p.evaluate(() => {
      Object.assign(RULES.still, { from: 0, lost: 0 }); const out = [];
      CoachDeciding.stillTip(); out.push(!!Board.own('help').guide);                                    // the bee matches: she sees it herself
      G.alive[4] = 0; G.alive[5] = 1; G.tiles[5].face = 3; G.tiles[4].face = 1; G.tiles[7].face = 5; G.tiles[9].face = 4; return out;
    });
    t.eq(r, [false], 'a match in sight: nothing');
    const real = await p.evaluate(() => {
      CoachReading.seesMatch = () => false; G.tiles[5].face = 1; G.tiles[7].face = 4; G.tiles[9].face = 5; G.tiles[4].face = 3; G.alive[4] = 1;
      CoachReading.way = () => ({ path: [0, 1], mate: 2, lost: 1 });
      const go = lv => { Board.own('help').guide = null; G.level = lv; CoachDeciding.stillTip(); return !!Board.own('help').guide; };
      const out = [go(20), go(21), go(23), go(26), go(29), S.still.n];
      S.still = null; CoachReading.way = () => ({ path: [4, 1], mate: 2, lost: 1 }); out.push(go(20));   // (1 does not lie under 4)
      CoachReading.way = () => ({ path: [0, 1], mate: 2, lost: 1 }); undoWait = true; out.push(go(20)); undoWait = false;
      peekTiles = [1]; out.push(go(20)); peekTiles = []; out.push(go(20)); return out;
    });
    t.eq(real, [true, false, true, true, false, 3, false, false, false, true], 'three levels apart, three a day; not when the next tile lies elsewhere, nor during Terug or Spieken');
  } },
  { name: 'still: on a board of the main game too, at starting again and after a long stop', async run(t) {
    const p = await board(t, { main: true });
    await p.evaluate(() => { Object.assign(RULES.still, { from: 0, lost: 0, waitMin: 50, waitMax: 50 }); Board.own('help').stillAsk = 0; });
    await again(p); t.eq((await look(p)).title, 'Goed kijken, je\u00a0kunt nog winnen!', 'starting again'); await p.click('#rNo');
    await p.evaluate(() => { CoachReading.seesMatch = () => false; CoachReading.way = () => ({ path: [0, 1], mate: 2, lost: 1 }); CoachDeciding.stillWait(); }); await sleep(400);
    t.eq([(await look(p)).guide, p.errors], [true, []], 'after a long stop: the hand');
  } },
];
