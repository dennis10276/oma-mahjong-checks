/* What the play log and the recordings hold beside the moves (core/play_notes): switched off until the new main game. Off: nothing is noted and
   nothing is recorded without a name, as before. On: tips, pop-ups, how a try began and ended, practice boards. FakeDB only, made-up players. */
'use strict';
const { FakeDB, sleep, closeModal } = require('./lib.js');

const PID = 'test-play-notes', NAMELESS = { level: 1, name: undefined, pid: undefined };
const board = async (t, on, state = { name: 'Daan', pid: PID }) => {
  const db = new FakeDB(), p = Object.assign(await t.phone({ db, state: { level: 16, econV: 2, ...state } }), { db }), level = state.level || 16;   // (without a name only Level 1 opens)
  await p.evaluate(on => { RULES.playNotes.on = on; }, on);
  await p.evaluate(n => { closeModal(); if (curScreen !== 'home') show('home'); __mj.startLevel(n); }, level);
  await p.waitForFunction(n => !document.querySelector('#buildMsg') && G && G.level === n && !G.done && !G.introducing, level, { timeout: 30000 });
  await sleep(500); await closeModal(p);
  return p;
};
// two tips: one that is followed, one that is not; then one held back, one about no tile, a pop-up, and the board is put away and taken up again
const visit = p => p.evaluate(async () => {
  const free = () => G.tiles.map((x, i) => i).filter(i => G.alive[i] && canTake(i)), wait = () => new Promise(r => { const k = setInterval(() => { if (!G.flights) { clearInterval(k); r(); } }, 50); });
  const [a, b] = free();
  PlayNotes.tip('hint', a); __mj.onTap(a); await wait();
  PlayNotes.tip('hint', b); __mj.onTap(free().find(i => i !== b)); await wait();
  PlayNotes.tip('two', b, false); PlayNotes.tip('talk');
  openModal('<h2 id="testPop">x</h2>'); closeModal();
  return { marks: G.rp.events.filter(e => e[1] === 'tip' || e[1] === 'pop').map(e => e[1] === 'pop' ? e[2] : [e[2].w, e[2].r]), a, b, end: (({ tn, tf, tb, tg, fd } = {}) => ({ tn, tf, tb, tg, fd }))(PlayNotes.end()) };
});

module.exports = [
  {
    name: 'play notes: switched off, nothing is noted',
    async run(t) {
      const p = await board(t, false), r = await visit(p);
      t.eq([r.marks, r.end, await p.evaluate(() => [PlayNotes.waits(), PlayNotes.start({ fresh: { n: 3 } }), PlayNotes.kept()])], [[], { tn: undefined, tf: undefined, tb: undefined, tg: undefined, fd: undefined }, [false, undefined, undefined]], 'no tip, no pop-up, no counts');
    },
  },
  {
    name: 'play notes: tips shown, followed and held back, pop-ups, and why this board',
    async run(t) {
      const p = await board(t, true), r = await visit(p);
      t.eq(r.marks, [['hint', 'shown'], ['hint', 'did'], ['hint', 'shown'], ['hint', 'other'], ['two', 'held'], ['talk', 'shown'], 'testPop', null], 'in the recording, in order');
      t.eq(r.end, { tn: 2, tf: 1, tb: 1, tg: 1, fd: undefined }, 'and counted for the log; one about no tile apart, it could not be followed');
      t.eq(await p.evaluate(() => PlayNotes.start({ fresh: { n: 4, why: 'lost1', w: 62 } })), { ps: 4, wy: 'lost1', ws: 62, fd: undefined }, 'strength, reason and expected chance');
      t.eq(await p.evaluate(() => { PlayNotes.fresh(); return [PlayNotes.start({}).fd, PlayNotes.start({}).fd]; }), [1, 1], 'a pile dealt again, for the whole try');
    },
  },
  {
    name: 'play notes: a half played board keeps its counts, and the log gets them at its end',
    async run(t) {
      const p = await board(t, true); await visit(p);
      await p.evaluate(() => { saveCur(); }); await p.reload(); await p.waitForFunction(() => window.__mjReady);
      await p.evaluate(() => { RULES.playNotes.on = true; closeModal(); __mj.startLevel(16, false); });
      await p.waitForFunction(() => G && G.level === 16 && !G.introducing, null, { timeout: 30000 });
      t.eq(await p.evaluate(() => { const { tc, ...rest } = PlayNotes.kept(); return rest; }), { tn: 2, tf: 1, tb: 1, tg: 1 }, 'back after a reload');
      const sent = await p.evaluate(() => { const out = [], put = window.logEvt; window.logEvt = (k, d) => { out.push([k, d]); return put(k, d); }; try { restart(); } catch (e) { out.push(String(e)); } window.logEvt = put; return out; });
      t.eq(sent.filter(e => e[0] === 'end').map(e => [e[1].tn, e[1].tf, e[1].tb, e[1].tg]), [[2, 1, 1, 1]], 'in the end of the log', sent);
    },
  },
  {
    name: 'play notes: without a name a recording waits on the phone, and goes along after the name',
    async run(t) {
      const off = await board(t, false, NAMELESS); t.eq(await off.evaluate(() => (G.rp || null)), null, 'off: no recording without a name');
      const p = await board(t, true, NAMELESS);
      const { pid, aid } = await p.evaluate(async () => { Recording.send(); PlayNotes.lesson('test').end(false); await Recording.test.flush(); return { pid: S.pid, aid: G.rp && G.rp.id }; });
      t.ok(!!aid, 'on: there is a recording'); await sleep(300);
      t.eq([p.db.get('replays'), p.db.get('plays')].map(x => x || null), [null, null], 'nothing has left the phone');
      await p.evaluate(async () => { S.name = 'Daan'; save(); await Recording.test.flush(); }); await sleep(500);
      t.ok(!!p.db.get(`replays/${pid}/${aid}`), 'sent after the name');
    },
  },
  {
    name: 'play notes: a pop-up closes in the recording it opened in, and nowhere else',
    async run(t) {
      const p = await board(t, true);
      t.eq(await p.evaluate(() => {
        // all of one recording: what waits to be sent, and what it still holds
        const all = rp => Object.keys(localStorage).filter(k => k.startsWith(REPLAY.queue + '.')).map(k => JSON.parse(localStorage.getItem(k)))
          .filter(c => c.aid === rp.id).sort((a, b) => a.seq - b.seq).flatMap(c => JSON.parse(c.data).events);
        const pops = rp => [...all(rp), ...rp.events].filter(e => e[1] === 'pop').map(e => e[2]), old = G.rp;
        openModal('<h2 id="onOld">x</h2>'); begin(G.o, true); const fresh = G.rp; closeModal();
        const film = Object.assign({}, G); G.rp = null; openModal('<h2 id="onNone">x</h2>'); G.rp = film.rp; closeModal();
        return [old === fresh, pops(old), pops(fresh), old.events.length];
      }), [false, ['onOld', null], [], 0], 'opened before the board began again, or while nothing was recorded');
    },
  },
  {
    name: 'play notes: tips with more than one good tile, and compliments',
    async run(t) {
      const p = await board(t, true), r = await p.evaluate(async () => {
        const free = G.tiles.map((x, i) => i).filter(i => G.alive[i] && canTake(i)), before = PlayNotes.end();
        PlayNotes.tip('two', [free[0], free[1]]); PlayNotes.tapped(free[1]);
        PlayNotes.tip('two', [free[0], free[1]]); PlayNotes.tapped(free[2]);
        praise('x');
        const now = PlayNotes.end();
        return { shown: now.tn - (before.tn || 0), followed: now.tf, more: now.tc - (before.tc || 0), text: JSON.stringify(G.rp.events.filter(e => e[1] === 'praise').pop()?.slice(1)) };
      });
      t.eq(r, { shown: 2, followed: 1, more: 1, text: '["praise",null]' }, 'either tile counts; a compliment is counted apart, without its words');
    },
  },
  {
    name: 'play notes: "dealt again" belongs to one board, not to the next one that opens',
    async run(t) {
      const p = await board(t, true);
      t.eq(await p.evaluate(async () => { PlayNotes.fresh(); const o = G.o; G.o = { ...o, key: 'other' }; const a = PlayNotes.start({}).fd; G.o = o; return [a, PlayNotes.start({}).fd]; }), [undefined, undefined], 'another board came first');
    },
  },
  {
    name: 'play notes: whose play is not recorded gets no recording of a practice board either',
    async run(t) {
      const p = await board(t, true);
      t.eq(await p.evaluate(() => {
        let e; const put = window.logEvt; window.logEvt = (k, d) => { if (k === 'practice') e = d; }; S.saving = { step: 1 };
        const wanted = recorded(), l = PlayNotes.lesson('start'); l.part(0, 1); l.tap('a', true); l.end(false); window.logEvt = put; return [wanted, e.what, e.aid];
      }), [false, 'start', undefined], 'only the line in the log');
    },
  },
  {
    name: 'play notes: a practice board has a recording of its own',
    async run(t) {
      const p = await board(t, true);
      const aid = await p.evaluate(async () => {
        let aid; const put = window.logEvt; window.logEvt = (k, d) => { if (k === 'practice') aid = d.aid; return put(k, d); };
        const l = PlayNotes.lesson('start'); window.logEvt = put;
        l.part(0, 1); l.tap('b1', false); l.tap('a1', true); l.lost('full'); l.end(true); l.end(true); l.tap('zz9', true);
        await Recording.test.flush(); return aid;
      }); await sleep(500);
      const parts = Object.entries(p.db.get(`replays/${PID}/${aid}`) || {}).filter(([k]) => k !== 'createdAt').map(([, v]) => typeof v === 'string' ? JSON.parse(v) : v);
      const all = JSON.stringify(parts);
      for (const x of ['"part"', '["b1",0]', '["a1",1]', '"full"', '{"skip":1}']) t.ok(all.includes(x) || all.replace(/\\/g, '').includes(x), 'holds ' + x, all.slice(0, 600));
      t.ok(!all.includes('zz9'), 'nothing after its end');
    },
  },
];
