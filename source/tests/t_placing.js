/* Where a player starts in the main game, and the easier start for who played little (features/placing). Invented players only.
   The module is asked as the game does: next (which board), begun, count (a try is over), replay (a new phone). */
'use strict';
const DAY = 864e5, NOW = 1.8e12;
const NextBoard = require('../www/js/features/next_board/next_board.js');
const Placing = require('../www/js/features/placing/placing.js');
const ladder = level => Array.from({ length: 15 }, (_, i) => ({ id: `${level}-${i + 1}`, level, step: i + 1, first: level < 4 && i === 4 }));
// one invented player: strength as in that player's settings; days: how long ago each earlier board ended
function player({ strength, days = [], known = 30, on = true, quiet = true } = {}) {
  global.RULES = { ...global.RULES, nextBoard: { on: true, few: 5, hard: 11, calm: .05 }, placing: { on, quiet, start: 2, days: 7, boards: [20, 10] } };
  global.NextBoard = NextBoard;
  let now = NOW; global.nowMs = () => now; global.save = () => { };
  global.S = { cfg: strength === undefined ? {} : { strength }, ...(known === null ? {} : { place: { from: NOW - known * DAY, last: days.map(d => NOW - d * DAY).sort((a, b) => a - b), me: {} } }) };
  return {
    step(level) { const c = Placing.next(level, ladder(level)); return c && c.board.step; },
    play(level, how, o = {}) { const c = Placing.next(level, ladder(level)); Placing.begun(level, c); Placing.count({ level, step: c.board.step, how, left: how === 'win' ? 0 : 80, n: 100, ...o }); return c.board.step; },
    other(o = {}) { Placing.count({ how: 'win', left: 0, n: 60, ...o }); },
    later(d) { now += d * DAY; },
  };
}
const many = Array.from({ length: 20 }, (_, i) => 1 + i / 10);
module.exports = [
  { name: 'placing: everyone starts on the medium board of their own strength', cpu: true, run(t) {
    for (const [s, step] of [[1, 2], [2, 5], [3, 8], [4, 11], [5, 14]]) t.eq(player({ strength: s, days: many }).step(30), step, 'strength ' + s);
    for (const s of [undefined, 0, 6, 2.5, 'x', null]) t.eq(player({ strength: s, days: many }).step(30), 5, `no good strength (${s}): as a new player`);
    t.eq(player({ strength: 5, days: many }).step(2), 5, 'Levels 1 to 3 are the same for all');
    t.eq(player({ strength: 5, on: false }).step(30), null, 'off: no board');
  } },
  { name: 'placing: who played little starts lower, never below the easiest, never in the first week', cpu: true, run(t) {
    const at = (n, o = {}) => player({ strength: 4, days: many.slice(0, n), ...o }).step(30);
    t.eq([at(20), at(19), at(10), at(9), at(0)], [11, 8, 8, 5, 5], 'boards in the last seven days');
    t.eq(player({ strength: 4, days: many.map(d => d + 7) }).step(30), 5, 'older boards do not count');
    t.eq(player({ strength: 4, days: many.map(d => -d) }).step(30), 5, 'nor boards from a clock that stood wrong');
    t.eq([1, 2].map(s => player({ strength: s }).step(30)), [1, 1], 'never below step 1');
    t.eq([at(0, { known: 6.9 }), at(0, { known: null })], [11, 11], 'not before a full week was counted');
    t.eq(at(0, { quiet: false }), 11, 'its own switch is off: everybody normal');
  } },
  { name: 'placing: a board in play never changes, and after a loss the ladder goes on from it', cpu: true, run(t) {
    const p = player({ strength: 4, days: many.slice(0, 19) });
    t.eq(p.play(30, 'restart', { left: 95 }), 8, 'begun one strength lower');
    t.eq(S.place.last.length, 19, 'five tiles and again: no board played');
    p.other(); p.other();
    t.eq(p.step(30), 8, 'twenty boards by now: this level stays');
    t.eq([p.play(30, 'stuck'), p.play(30, 'stuck'), p.play(30, 'win')], [8, 7, 6], 'lost: down from there');
    t.eq(p.step(31), 11, 'the next level: own strength again');
    const q = player({ strength: 4, days: many });
    q.play(30, 'win'); q.later(9); t.eq(q.step(30), 11, 'a level that was won is the same board later');
    q.play(31, 'stuck'); q.later(9); t.eq(q.step(31), 4, 'lost on a lowered board, away for days: one down, not lowered twice');
  } },
  { name: 'placing: a hard board only after an easy win on an ordinary board', cpu: true, run(t) {
    const p = player({ strength: 3, days: many });
    p.play(30, 'win'); t.eq(p.play(31, 'win'), 9, 'easy win: hard'); t.eq(p.step(32), 8, 'never twice in a row');
    for (const o of [{ help: true }, { tight: .2 }]) { const q = player({ strength: 3, days: many }); q.play(30, 'win', o); t.eq(q.step(31), 8, 'not easy: ' + JSON.stringify(o)); }
    const low = player({ strength: 3, days: many.slice(0, 19) });
    t.eq(low.play(30, 'win'), 5, 'lowered'); t.eq(low.step(31), 8, 'twenty now, but that win was on a lowered board');
    const quiet = player({ strength: 3, days: many }); quiet.play(30, 'win'); quiet.later(6.5);
    t.eq(quiet.step(31), 2, 'played little since: lower, not hard');
  } },
  { name: 'placing: a new phone reads the same back from the play log, and two phones add up', cpu: true, run(t) {
    const p = player({ strength: 4, known: null }), log = [], line = e => log.push({ e, t: nowMs() });
    const did = (level, how, left = 0) => { const step = p.play(level, how, { left }); line({ k: 'start', ml: level }); line({ k: 'end', ml: level, mg: step, r: how, left, n: 100 }); p.later(.01); };
    did(30, 'win'); did(31, 'stuck', 80); did(31, 'stuck', 20); did(31, 'restart', 97);
    line({ k: 'end', d: 1, r: 'win', left: 0, n: 60 }); p.other();
    const back = Placing.replay(log), next = p.step(31), was = S.place;
    t.eq([back.last, back.from], [was.last, was.from], 'the boards counted');
    S.place = back; t.eq(p.step(31), next, 'and the next board');
    t.eq(next, 11, 'hard (12) after the easy win, one down after the first loss, the same again after the one with little left');
    t.eq(Placing.replay([{ e: { k: 'start', ml: 1 }, t: NOW }]), undefined, 'nothing for who finished no board');
    const at = h => NOW - h * 36e5, both = Placing.both({ from: at(5), last: [at(5), at(2)], me: { level: 2 } }, { from: at(6), last: [at(6), at(2), at(1)], me: { level: 4 } });
    t.eq([both.from, both.last, both.me.level], [at(6), [6, 5, 2, 1].map(at), 4], 'both phones, each board once');
    t.eq([Placing.both(undefined, undefined), Placing.both(was, undefined)], [undefined, was], 'one or none');
  } },
  { name: 'placing: switched off, nothing is written, and after that counting begins anew', cpu: true, run(t) {
    const end = { e: { k: 'end', ml: 30, mg: 5, r: 'win', n: 60 }, t: NOW - 20 * DAY };
    player({ known: null, on: false });
    Placing.count({ how: 'win', left: 0, n: 60 });
    t.eq([S.place, Placing.replay([end]), Placing.both(undefined, { from: 1, last: [1] })], [undefined, undefined, undefined], 'off: no boards kept, also not on a new phone');
    const p = player({ strength: 4 }); RULES.placing.on = false; p.other(); RULES.placing.on = true;
    t.eq(p.step(30), 11, 'off for a while: those boards were not counted, so nobody starts lower for them');
  } },
  { name: 'placing: off for everybody but on for one player, that player keeps a place, also on a new phone and from two phones', cpu: true, run(t) {
    const p = player({ strength: 4, known: null, on: false }), cfg = { strength: 4, mainGame: '90' }, log = [{ e: { k: 'end', ml: 90, mg: 11, r: 'stuck', left: 80, n: 100 }, t: NOW - DAY }];
    t.eq([Placing.first(), p.step(90), Placing.replay(log), Placing.both({ last: [1], from: 1 }, undefined)], [0, null, undefined, undefined], 'not switched on: nothing');
    const back = Placing.replay(log, {}, cfg);   // (the save on this phone is still somebody else's)
    t.eq([back.at, back.last], [{ level: 90, step: 11, low: false }, [NOW - DAY]], 'a new phone, asked with the settings of the player who comes back');
    t.eq(Placing.both(back, { from: NOW, last: [NOW] }, cfg).last, [NOW - DAY, NOW], 'two phones together');
    S.cfg = cfg; p.play(90, 'stuck'); p.other();
    t.eq([S.place.at.level, S.place.last.length, !!S.place.from], [90, 1, true], 'and every board counts');
  } },
  { name: 'placing: one board counts once, and a clock that stood ahead counts for nothing', cpu: true, run(t) {
    const p = player({ strength: 4, days: many }), near = S.place.last.map(x => ({ e: { k: 'end', d: 1, r: 'win', n: 60 }, t: x + 3 }));
    const own = S.place.last;
    t.eq(Placing.both(S.place, Placing.replay(near)).last.length, 20, 'the phone and its log, 3 ms apart');
    t.eq(Placing.replay(near, S.place).last, own, 'the same when the log is read at a start');
    player({ strength: 4, days: many.slice(0, 19).concat(-30) }).other();
    t.eq([S.place.last.length, S.place.last[19]], [20, NOW], 'a board from next month makes room');
    t.eq(Placing.both({ from: NOW, last: [NOW] }, { from: NOW + DAY, last: [NOW + DAY] }).last, [NOW], 'nor from another phone');
    t.eq(p && Placing.replay([{ e: { k: 'end', d: 1, r: 'win', n: 60 }, t: 0 }]), undefined, 'nor a board without a time');
  } },
  { name: 'placing: an older copy of the save takes the missed boards from the log, and nothing twice', cpu: true, run(t) {
    const p = player({ strength: 4, known: null }), log = []; let old;
    for (const [lv, how] of [[30, 'win'], [31, 'stuck'], [31, 'stuck'], [31, 'win'], [32, 'stuck']]) {
      const step = p.play(lv, how); log.push({ e: { k: 'end', ml: lv, mg: step, r: how, left: how === 'win' ? 0 : 80, n: 100 }, t: nowMs() + 2 }); p.later(.01);
      if (log.length === 2) old = JSON.parse(JSON.stringify(S.place));
    }
    const now = S.place, step = p.step(32), back = Placing.replay(log, old);
    t.eq(back.last.length, 5, 'all five boards');
    S.place = back; t.eq(p.step(32), step, 'and the same next board');
    t.eq(Placing.replay(log, now), now, 'a phone that missed nothing keeps what it has');
  } },
  { name: 'placing: a board left half-way keeps how full the tray was, and a start reads the missed boards', async run(t) {
    const p = await t.phone({ state: { name: 'Daan', level: 12 } });
    await p.evaluate(() => { closeModal(); __mj.startLevel(12); });
    await p.waitForFunction(() => G && G.level === 12 && !G.done && !G.introducing && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
    const r = await p.evaluate(() => {
      const own = () => Board.own('placing'), again = () => { const c = JSON.parse(JSON.stringify(packBoard())); G.own = {}; unpackBoard(c); return { ...own() }; };
      Object.assign(own(), { moves: 10, tight: 4 });
      const off = again(); RULES.placing.on = true; Object.assign(own(), { moves: 10, tight: 4 });
      const on = again(), s = JSON.parse(JSON.stringify(S)); catchUpSave(s, [{ k: 'end', lv: 9, z: 0, r: 'win', n: 60, t: nowMs() - 6e4 }, { k: 'end', lv: 9, z: 0, r: 'win', n: 60, t: nowMs() + 9e8 }]);
      return { off, on, missed: s.place?.last?.length };
    });
    t.eq(r, { off: {}, on: { moves: 10, tight: 4 }, missed: 1 }, 'counts and missed boards');
  } },
];
