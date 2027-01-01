'use strict';
/* site/dash/plays.js: tries, days, stuck and who counts, once for both dashboards and the nightly count (30 Dec 2026). Before, the
   same play log gave three answers: another day around midnight, another "vastgelopen", other people in the totals.
   Made-up players only. */
const path = require('path'), fs = require('fs'), vm = require('vm');
const Plays = require('../site/dash/plays.js');
const T = s => Date.parse(s);
const NOW = T('2026-12-30T11:00:00Z');
const end = (t, r, more = {}) => ({ k: 'end', t, r, lv: 5, at: 1, dur: 60, ...more });
const HOUR = 3600e3;

module.exports = [
  {
    name: 'plays: a day is a day in Amsterdam, also when the clock changes and on a computer in another country',
    async run(t) {
      t.eq(Plays.dayKey(T('2026-12-29T22:59:59Z')), '2026-12-29', 'just before midnight in winter');
      t.eq(Plays.dayKey(T('2026-12-29T23:00:00Z')), '2026-12-30', 'midnight in winter is 23:00 UTC');
      t.eq(Plays.dayKey(T('2026-07-01T22:00:00Z')), '2026-07-02', 'midnight in summer is 22:00 UTC');
      t.eq(Plays.dayStart(T('2026-03-29T12:00:00Z')), T('2026-03-28T23:00:00Z'), 'the day the clock goes forward');
      t.eq(Plays.addDays(T('2026-03-29T12:00:00Z'), 1), T('2026-03-29T22:00:00Z'), 'that day has 23 hours');
      t.eq(Plays.addDays(T('2026-10-25T12:00:00Z'), 1), T('2026-10-25T23:00:00Z'), 'the day the clock goes back has 25');
      t.eq(Plays.weekStart(NOW), T('2026-12-27T23:00:00Z'), 'the week starts on Monday');
      t.eq(Plays.weekStart(T('2026-12-27T22:00:00Z')), T('2026-12-20T23:00:00Z'), 'a Sunday evening is still the old week');
    },
  },
  {
    name: 'plays: beginning again right away is no try, later it is a try that was not won',
    async run(t) {
      const again = (left, n) => end(NOW, 'restart', { left, n });
      t.eq(Plays.counts(again(67, 72)), false, 'five tiles taken');
      t.eq(Plays.counts(again(66, 72)), true, 'six tiles taken');
      t.eq(Plays.counts(end(NOW, 'restart')), true, 'an old event without tiles counts');
      t.eq(Plays.counts(end(NOW, 'stuck', { left: 70, n: 72 })), true, 'slots full always counts');
      t.eq(Plays.counts({ k: 'start', t: NOW }), false, 'a start is no try');
    },
  },
  {
    name: 'plays: a day counts as played from the first try, won or lost; only opening is apart',
    async run(t) {
      const ev = [{ k: 'open', t: NOW - 72 * HOUR }, { k: 'open', t: NOW - 48 * HOUR }, end(NOW - 48 * HOUR, 'stuck'), { k: 'start', t: NOW - 24 * HOUR },
        end(NOW - 24 * HOUR, 'restart', { left: 72, n: 72 }), { k: 'coins', t: NOW }];
      const d = Plays.days(ev);
      t.eq([...d.played.keys()].join(), '2026-12-28', 'the lost try makes the day');
      t.eq([...d.opened].sort().join(), '2026-12-27,2026-12-29', 'opened, or begun and given up at once');
    },
  },
  {
    name: 'plays: stuck is try 8 or later, struggling is two tries in a row not won in the last 6 hours',
    async run(t) {
      const lost = (at, h, more) => end(NOW - h * HOUR, 'stuck', { at, left: 10 + at, n: 72, ...more });
      t.eq(Plays.stuck([lost(7, 1)]), null, 'try 7 is not stuck');
      t.eq(Plays.stuck([lost(7, 50), lost(8, 49)]).n, 8, 'try 8 is, also days later');
      t.eq(Plays.stuck([lost(8, 2), end(NOW, 'win', { at: 9 })]), null, 'won after all');
      t.eq(Plays.stuck([lost(8, 2), end(NOW, 'restart', { at: 9, left: 72, n: 72 })]).n, 8, 'beginning again right away changes nothing');
      t.eq(Plays.struggling([lost(1, 1)], NOW), null, 'one lost try is nothing');
      const s = Plays.struggling([lost(1, 9), lost(2, 5), end(NOW - 4 * HOUR, 'win', { z: 1 }), lost(3, 1)], NOW);
      t.eq([s.n, s.closest, s.key].join(), '3,11,L5', 'another level in between does not end the row');
      t.eq(Plays.struggling([lost(1, 8), lost(2, 7)], NOW), null, 'too long ago');
      t.eq(Plays.struggling([lost(1, 2), end(NOW, 'restart', { left: 70, n: 72 })], NOW), null, 'beginning again right away is no second try');
    },
  },
  {
    name: 'plays: a try in the main game (ml) is its own route, never a sunny or steep level',
    async run(t) {
      const main = (n, r, at = 1) => end(NOW, r, { lv: undefined, ml: n, mg: 9, at, left: 20, n: 72 });
      t.eq([main(5, 'win'), end(NOW, 'win'), end(NOW, 'win', { z: 1 }), end(NOW, 'win', { m: 'd', d: '2026-12-30' })].map(e => [Plays.route(e), Plays.levelKey(e)].join()),
        ['main,M5', 'steep,L5', 'sun,Z5', 'daily,D2026-12-30'], 'four routes, four keys');
      t.eq(Plays.levelKey(end(NOW, 'win', { ml: 5 })), 'L5', 'ml beside a lv is no level: the moves an old game had left on the clock');
      t.eq(Plays.stuck([main(5, 'stuck', 8), main(6, 'stuck', 1)]), null, 'the tries on main level 5 say nothing about 6');
      t.eq(Plays.stuck([end(NOW, 'stuck', { at: 8 }), main(5, 'win')]), null, 'and the last try decides, whatever its route');
      t.eq(Plays.struggling([end(NOW, 'stuck'), main(5, 'stuck')], NOW), null, 'steep 5 and main 5 lost is not twice the same level');
    },
  },
  {
    name: 'plays: the owner, test players and previews never count, a player without a name has no place in a list',
    async run(t) {
      const hidden = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../www/js/rules.js'), 'utf8') + ';hiddenFromRanking', { window: {} });
      const kind = Plays.who({ hidden, own: ['pmine'] });
      t.eq(kind('pmine', 'Somebody'), 'own', 'the owner');
      t.eq(kind('test-1', 'Bea'), 'test', 'a test player');
      t.eq(kind('p1', 'OmajongTEST'), 'test', 'the test account');
      t.eq(kind('pmwgzp93mvo2psl', 'Bea'), 'test', 'an old preview');
      t.eq(kind('p2', 'test 3', false), 'test', 'a preview name without a score');
      t.eq(kind('p2', 'Tester', true), 'named', 'a real player may be called so');
      t.eq(kind('p3', ''), 'nameless', 'no name');
      t.eq(kind('p3', 'p3'), 'nameless', 'the record as name is no name');
      let said = ''; try { Plays.who({ own: [] }); } catch (e) { said = e.message; }
      t.ok(/missing/.test(said), 'without the list of hidden players there is no answer');
    },
  },
  {
    name: 'plays: beginning again right away does not raise the number of a try',
    async run(t) {
      const again = (at, h) => end(NOW - h * HOUR, 'restart', { at, left: 70, n: 72 });
      const ev = [end(NOW - 30 * HOUR, 'stuck', { at: 1 }), again(2, 29), again(3, 28), end(NOW - 27 * HOUR, 'win', { at: 4 }),
        again(1, 20), end(NOW - 19 * HOUR, 'win', { lv: 6, at: 1 }), again(2, 18), end(NOW - 17 * HOUR, 'stuck', { at: 3 })];
      t.eq(ev.filter(Plays.counts).map(e => Plays.tryNumber(ev, e)), [1, 2, 1, 1], 'the quick ones are taken off, only those of this level and since the last win');
      t.eq(Plays.tryNumber([], end(NOW, 'win', { at: undefined })), 1, 'an old event without a number is a first try');
      const row = [1, 2, 3, 4, 5].map(i => again(i, 10 - i)).concat([6, 7, 8].map(at => end(NOW - (9 - at) * 60e3, 'stuck', { at })));
      t.eq(Plays.stuck(row), null, 'three real tries after five quick ones is not stuck');
      t.eq((Plays.stuck([6, 7, 8].map(at => end(NOW - (9 - at) * 60e3, 'stuck', { at }))) || {}).n, 8, 'without them it is');
    },
  },
];
