/* core/recording.js: the front desk of the recordings (`Recording`): what a practice board and a pop-up may do with a recording that is
   not of the board being played, and that nothing of one player waits here for the next. */
'use strict';
const PLAYER = { level: 16, name: 'Daan' };

module.exports = [
  {
    name: 'recordings: another player on this phone finds an empty log and no recordings',
    async run(t, { startLevel, sleep }) {
      for (const way of ['a new player', 'a restored player', 'the same player with a code']) {
        const p = await t.phone({ state: { ...PLAYER, pid: 'test-rec-first' } });
        await startLevel(p, 16); await sleep(300); await p.ctx.setOffline(true);
        const got = await p.evaluate(way => {
          const waits = () => [readQ().length > 0, Object.keys(localStorage).some(k => k.startsWith('omamj.replayq.')), (JSON.parse(localStorage.getItem('omamj.replayq') || '[]')).length > 0];
          logEvt('open'); Recording.mark('test'); Recording.send();
          const before = waits();
          if (way === 'a new player') emptySave({}); else swapSave({ ...S, pid: way === 'a restored player' ? 'test-rec-second' : S.pid });
          return { before, after: waits() };
        }, way);
        t.eq(got.before, [true, true, true], way + ': before, both wait');
        t.eq(got.after, way === 'the same player with a code' ? [true, true, true] : [false, false, false], way + ': after');
      }
    },
  },
  {
    name: 'recordings: one beside the board stops silently when it is full; one that is over still hears that its pop-up closed',
    async run(t, { startLevel, sleep }) {
      const p = await t.phone({ state: { ...PLAYER, pid: 'test-rec-beside' } });
      await startLevel(p, 16); await sleep(300);
      const got = await p.evaluate(() => {
        const out = {}, sum = rp => rp.events.map(e => e[1]), max = REPLAY.pending;
        // full: nothing is added and nothing says so (a try says 'truncated')
        const own = Recording.start({ lesson: 'test' }); REPLAY.pending = 2;
        for (const w of ['a', 'b', 'c', 'd']) Recording.add(own, 1, w);
        out.beside = [sum(own), own.cut];
        const real = G.rp; REPLAY.pending = real.events.length; Recording.mark('one too many'); out.mine = [real.events.at(-1)[1], real.cut];
        REPLAY.pending = max; real.cut = false;
        // the pop-up closes: in this try it is marked; in one that is over it is added at its last time and sent on, full or not
        Recording.late(real, 'pop'); out.now = real.events.at(-1).slice(1);
        const over = Recording.start({ lesson: 'test' }); over.lastMs = 77; over.chars = REPLAY.attemptChars;
        Recording.late(over, 'pop'); out.over = [over.events.length, over.seq, JSON.parse(localStorage.getItem('omamj.replayq')).filter(e => e.aid === over.id).length];
        Recording.close(over); Recording.late(over, 'pop'); Recording.add(over, 1, 'x'); out.closed = [over.closed, over.events.length];
        // the same recording, equally far
        const twin = { id: real.id, last: JSON.parse(JSON.stringify(real.last)) };
        out.same = [Recording.same(real, twin), Recording.same(real, { ...twin, last: null }), Recording.same(real, { ...twin, id: 'x' }), Recording.same(null, real), Recording.same(real, undefined)];
        return out;
      });
      t.eq(got.beside, [['a', 'b'], true], 'a practice board: full, and silent');
      t.eq(got.mine, ['truncated', true], 'a try says that it was cut');
      t.eq(got.now, ['pop', null], 'this try');
      t.eq(got.over, [0, 1, 1], 'one that is over: sent on at once');
      t.eq(got.closed, [true, 0], 'closed: nothing is added any more');
      t.eq(got.same, [true, false, false, false, false], 'the same');
    },
  },
  {
    name: 'recordings: who is not recorded has a practice board without one, and the log still has its line',
    async run(t) {
      const p = await t.phone({ state: { ...PLAYER, pid: 'test-rec-not' } });
      const got = await p.evaluate(() => {
        RULES.playNotes.on = true; S.saving = { rec: 0, step: 3 }; const real = logEvt, heard = [];
        logEvt = (k, d) => { heard.push([k, JSON.stringify(d)]); };
        try { const none = Recording.start({ lesson: 'x' }), l = PlayNotes.lesson('test'); l.part(0, 1); l.tap('a', true); l.end(false); return { none, heard }; } finally { logEvt = real; }
      });
      t.eq(got.none, null, 'no recording');
      t.eq(got.heard, [['practice', '{"what":"test"}']], 'one line');
    },
  },
];
