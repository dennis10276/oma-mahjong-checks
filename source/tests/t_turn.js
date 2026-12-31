/* One at a time (the owner, 30 Dec 2026: "What she asks for goes first, then what the game grandma wants to say"): the light of a hint she asked for
   (main_help) and a tip of the coach never stand on the board together. The place: js/features/coaching/showing.js. The board: t_still.js. */
'use strict';
const { startSun } = require('./lib');
// tile 0 (fox) lies on 1 (lollipop); a lollipop (2) and a bee (3) wait; the hint is the other bee, 4. The coach's way: 0, and then 1
async function board(t) {
  const p = await t.phone({ state: { name: 'Test', oma70: true, gp: 'opa', level: 60, sunSeen: true, sun: { level: 20, stars: {} } } });
  await startSun(p, 20);
  await p.evaluate(() => {
    const at = [[0, 0, 1], [0, 0, 0], [8, 0, 0], [8, 4, 0], [4, 0, 0], [4, 4, 0], [0, 6, 0], [4, 8, 0], [8, 8, 0], [0, 10, 0]], F = [1, 2, 2, 3, 3, 1, 4, 4, 5, 5];
    G.tiles = at.map(([x, y, z], i) => ({ x, y, z, face: F[i], el: null })); G.nb = Layouts.neighbors(G.tiles);
    G.alive = Uint8Array.from([1, 1, 0, 0, 1, 1, 1, 1, 1, 1]); G.down = new Uint8Array(10); G.ob = null; G.clock = null; G.gold = new Set(); G.tray = [2, 3];
    renderBoard(); renderTray();
    RULES.mainHelp.on = true; Board.own('mainHelp').from = null; MainHelp.begun(true);
    Object.assign(RULES.still, { from: 0, lost: 0 }); CoachReading.seesMatch = () => false; CoachReading.way = () => ({ path: [0, 1], mate: 2, lost: 1, ways: [{ path: [0, 1], mate: 2 }] });
    HelpRules.hint = () => ({ tiles: [4] });
  });
  return p;
}
const seen = p => p.evaluate(() => ({ lit: G.tiles.flatMap((x, i) => G.alive[i] && x.el.classList.contains('hint') ? [i] : []), hands: document.querySelectorAll('#board .board-hand').length,
  mates: document.querySelectorAll('#tray .still-mate').length, said: document.querySelector('#gameMsg').textContent === tx('stillTip') }));
const HINT = { lit: [4], hands: 0, mates: 0, said: false }, TIP = { lit: [0, 1], hands: 1, mates: 1, said: true };

module.exports = [
  { name: 'one at a time: while the hint she asked for is lit the coach waits, and a waiting tip is looked at again after it', async run(t) {
    const p = await board(t);
    t.eq(await p.evaluate(() => MainHelp.hint().tiles), [4], 'her hint');
    await p.evaluate(() => CoachDeciding.stillTip());
    t.eq(await seen(p), HINT, 'only her hint, no hand'); t.eq(await p.evaluate(() => S.still?.n || 0), 0, 'and the tip is not counted for today');
    await p.evaluate(() => { __mj.onTap(5); }); await p.waitForFunction(() => !G.flights); await p.evaluate(() => new Promise(r => setTimeout(r, 50)));
    t.eq((await seen(p)).lit, [4], 'another tile first: her hint stays');
    await p.evaluate(() => { __mj.onTap(4); }); await p.waitForFunction(() => !G.flights); await p.waitForFunction(() => G.tray.length === 2);
    t.eq((await seen(p)).lit, [], 'taken: the light is out');
    await p.evaluate(() => { clearGameMsg(); CoachReading.way = () => null; CoachDeciding.stillTip(); });
    t.eq((await seen(p)).hands, 0, 'the tip that waited is not true any more: nothing');
    await p.evaluate(() => { CoachReading.way = () => ({ path: [0, 1], mate: 2, lost: 1 }); CoachDeciding.stillTip(); });
    t.eq(await seen(p), TIP, 'still true: now it comes'); t.eq(p.errors, [], 'no page errors');
  } },
  { name: 'one at a time: she asks for a hint while the coach shows something: hand, glow and words make room', async run(t) {
    const p = await board(t);
    await p.evaluate(() => CoachDeciding.stillTip()); t.eq(await seen(p), TIP, 'the tip');
    await p.evaluate(() => MainHelp.hint()); t.eq(await seen(p), HINT, 'her hint alone');
    await p.evaluate(() => renderBoard()); await p.evaluate(() => new Promise(r => setTimeout(r, 50)));
    t.eq(await seen(p), HINT, 'also when the phone is turned'); t.eq(p.errors, [], 'no page errors');
  } },
  { name: 'one at a time: "you can still win" after a restart leaves the hint she asked for alone', async run(t) {
    const p = await board(t);
    await p.evaluate(() => { MainHelp.hint(); Board.own('help').stillAsk = 1; document.querySelector('#btnRestart').click(); });
    t.ok(await p.evaluate(() => !!document.querySelector('#rNo')), 'the words'); t.eq((await seen(p)).lit, [4], 'and her hint behind them');
    await p.click('#rNo'); t.eq(await seen(p), HINT, 'she plays on: her hint'); t.eq(p.errors, [], 'no page errors');
  } },
  { name: 'one at a time: the hand of the clock waits for her hint, and the way to the clock she asks for goes in front of both', async run(t) {
    const p = await board(t), rest = () => p.evaluate(() => new Promise(r => setTimeout(r, 50)));
    await p.evaluate(() => { G.clock = { i: 1, n: 99 }; RULES.clockHelp.wait = 20; Player.part = () => true; S.ckRing = { k: G.key, r: 3, h: 1 };
      CoachReading.clockWay = () => [0]; CoachReading.clockRoute = () => [0, 1]; });
    const tip = () => p.evaluate(async () => { CoachDeciding.clockWait(); await new Promise(r => setTimeout(r, 120)); RULES.clockHelp.wait = 1e6; const g = Board.own('help').guide; return g ? !!g.asked : null; });
    t.eq(await tip(), false, 'she waits: the hand of the coach'); t.eq((await seen(p)).hands, 1, 'on the board');
    await p.evaluate(() => CoachNew.clockCard(false)); t.ok(await p.evaluate(() => !!document.querySelector('#ckShow')), 'she taps the clock: the button that shows the way is there, also with that hand');
    await p.click('#ckShow'); t.eq(await p.evaluate(() => [Board.own('help').guide.path, Board.own('help').guide.asked]), [[0, 1], true], 'and the way she asked for takes its place');
    await p.evaluate(() => MainHelp.hint()); t.eq(await seen(p), HINT, 'her hint, asked for last');
    await p.evaluate(() => { RULES.clockHelp.wait = 20; }); t.eq(await tip(), null, 'the coach waits'); t.eq(await seen(p), HINT, 'no hand beside her hint');
    await p.evaluate(() => Coaching.showClockWay()); t.eq(await seen(p), { ...HINT, lit: [], hands: 1 }, 'she asks for the way: that one now');
    await p.evaluate(() => { __mj.onTap(0); }); await p.waitForFunction(() => !G.flights); await rest(); t.eq([(await seen(p)).lit, (await seen(p)).hands], [[], 1], 'the way goes on');
    await p.evaluate(() => { __mj.onTap(1); }); await p.waitForFunction(() => !G.flights); await rest(); t.eq([(await seen(p)).lit, (await seen(p)).hands], [[4], 0], 'the way is over: her hint is back');
    t.eq(p.errors, [], 'no page errors');
  } },
  { name: 'one at a time: after her shuffle no hand points along a way of the old pictures', async run(t) {
    const p = await board(t);
    await p.evaluate(() => CoachDeciding.stillTip()); t.eq((await seen(p)).hands, 1, 'the tip');
    t.eq(await p.evaluate(() => MainHelp.shuffle()), { ok: true }, 'shuffled'); await p.evaluate(() => new Promise(r => setTimeout(r, 50)));
    const s = await seen(p); t.eq([s.lit, s.hands, s.mates], [[], 0, 0], 'gone'); t.eq(p.errors, [], 'no page errors');
  } },
  { name: 'one at a time: closed and opened again: her hint is still lit, and no tip comes beside it', async run(t) {
    const p = await t.phone({ state: { name: 'Test', oma70: true, gp: 'opa', level: 60, sunSeen: true, sun: { level: 20, stars: {} } } });
    await p.evaluate(() => { RULES.mainHelp.on = true; }); await startSun(p, 20);
    const tiles = await p.evaluate(() => { const h = MainHelp.hint(); saveCur(); G.done = true; return h.tiles; }); t.ok(tiles && tiles.length, 'a hint', tiles);
    await startSun(p, 20, false);   // (false: the kept board stays)
    const lit = async () => (await seen(p)).lit, want = tiles.slice().sort((a, b) => a - b); t.eq(await lit(), want, 'the same tiles');
    await p.evaluate(() => { G.tray = [0, 0]; Object.assign(RULES.still, { from: 0, lost: 0 }); CoachReading.seesMatch = () => false; CoachReading.way = () => ({ path: [0, 1], mate: 0, lost: 1 }); CoachDeciding.stillTip(); G.tray = []; });
    t.eq([await lit(), (await seen(p)).hands], [want, 0], 'and nothing beside them'); t.eq(p.errors, [], 'no page errors');
  } },
];
