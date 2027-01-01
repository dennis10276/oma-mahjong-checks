/* features/contact/contact.js: the front desk of "Contact" (hearts, postcards, challenges, blocking). The table puts the old lines that
   stood in the rest of the game, word for word, beside the question that took their place, for players in every state a row can have. */
'use strict';

// [where it stood, the old line, the new question]; `pid`: the player it is about
const OLD = [
  ['had a heart from me today', `sentToday(pid)`, `Contact.heart(pid).sent`],
  ['did they see it (row)', `heartState(pid)`, `Contact.heart(pid).state`],
  ['did they see it (card)', `heartSeenShort(pid)`, `Contact.heart(pid).seenShort`],
  ['the heart button', `heartBtn({ id: pid, name: 'A "b"' })`, `Contact.heartButton({ id: pid, name: 'A "b"' })`],
  ['who can get one (win)', `heartDue([{ id: pid, name: 'x' }]) || null`, `Contact.heartDue([{ id: pid, name: 'x' }]) || null`],
  ['the last sign of life by a heart (who is online)', `Math.max(Number(S.heartsSeen?.[pid]) || 0, S.heartsOut?.[pid]?.seen ? Number(S.heartsOut?.[pid].t) || 0 : 0)`, `Contact.heartSign(pid)`],
  ['blocked', `isBlocked(pid)`, `Contact.blocked(pid)`],
  ['a postcard today', `!!postcardSentToday(pid)`, `!!Contact.postcardSent(pid)`],
  ['the hearts that wait', `S.pendingHearts`, `Contact.waiting()`],
  ['the win kept for a challenge', `S.chalPend || null`, `Contact.kept() || null`],
  ['are challenges on', `chalOn()`, `Contact.challengesOn()`],
];
const STILL = ['the cards for sale', 'are challenges on'];   // (one answer in this table)

module.exports = [
  {
    name: 'the front desk of contact: the same answer as each old line, for a heart sent, seen, old, blocked, and a postcard',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40 } });
      const got = await p.evaluate(old => {
        const pid = 'test-bob', now = Date.now(), DAY = 864e5, out = [], seen = {}; let n = 0;
        for (const sent of [null, todayKey(), '2026-01-01']) for (const heart of [null, { t: now, seen: 0, name: 'Bob' }, { t: now - DAY, seen: now, name: 'Bob' }, { t: now - 60 * DAY, seen: now, name: 'Bob' }])
          for (const theirs of [0, now - 5000, now - 90 * DAY]) for (const blocked of [false, true]) for (const more of [false, true]) {
            S.heartsSent = sent ? { [pid]: sent } : {}; S.postcardsSent = more ? { [pid]: todayKey() } : {};
            S.heartsOut = heart ? { [pid]: heart } : {}; S.heartsSeen = theirs ? { [pid]: theirs } : {};
            S.blocked = blocked ? { [pid]: 'Bob' } : {};
            S.pendingHearts = more ? [{ from: pid, name: 'Bob', t: now }] : []; S.chalPend = more ? { lv: 5, s: 90 } : null;
            n++;
            for (const [name, was, is] of old) {
              const f = src => { try { return JSON.stringify(new Function('pid', `return (${src});`)(pid)) ?? 'undefined'; } catch (e) { return 'threw ' + e.message; } }, a = f(was), b = f(is);
              (seen[name] ??= new Set()).add(a);
              if ((a !== b || a.startsWith('threw')) && out.length < 20) out.push(`${name}: was ${a}, is ${b}`);
            }
          }
        return { out, n, dull: Object.keys(seen).filter(k => seen[k].size < 2) };
      }, OLD);
      t.eq(got.out, [], 'no answer changed');
      t.eq(got.dull.filter(k => !STILL.includes(k)), [], 'every question has more than one answer in this table');
      t.eq(got.n, 3 * 4 * 3 * 2 * 2, 'every case was tried');
    },
  },
  {
    name: 'the front desk of contact: each line goes to its own work, with what was given, also when that work was replaced later',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40 } });
      const got = await p.evaluate(() => {
        const log = [], note = n => (...v) => { log.push([n, ...v.map(x => x === undefined ? '-' : x)]); return n; }, C = Contact;
        for (const n of ['sendHeart', 'doSendHeart', 'lookSentHearts', 'heartRain', 'startHeartStream', 'checkHearts', 'fetchHearts', 'heartsShown', 'openHearts', 'confirmPostcard', 'chalCheck', 'chalLook', 'chalCameBack',
          'offerChallenge', 'chalStraight', 'chalWinBtn', 'chalPick', 'chalClock', 'chalWin', 'chalLost', 'confirmBlock', 'openReport', 'openPlayer']) window[n] = note(n);
        S.chalPend = { lv: 5 };
        const back = [C.sendHeart('b', 'Bob', { ask: true, btn: 1, where: 'row', why: 'w' }), C.sendHeart('b', 'Bob', { ask: true, btn: 1, within: { height: 3 } }), C.sendHeart('b', 'Bob', { ask: true, where: 'card' }),
          C.sendHeart('b', 'Bob'), C.sendHeart('b', 'Bob', { why: 'w', where: 'sheet' }), C.sendHeart('b', 'Bob', { btn: 1 }),
          C.lookSent(8000), C.lookSent(), C.rain(), C.start(), C.lookHearts(), C.readHearts({ queue: true }), C.shown([1], 'welcome'), C.showWaiting(5), C.sendPostcard('b', 'Bob', 'pc', 't', 1, 2), C.readChallenges(), C.onHome(), C.cameBack(),
          C.offer('AB', true), C.playNow('AB'), C.winButton({ sun: 1 }), C.pickKept(), C.clock(), C.won(), C.lost('clock'), C.block('b', 'Bob'), C.report('b', 'Bob', 'x', 4), C.open('b')];
        S.pendingHearts = [{ t: 2 }]; const waiting = C.waiting().map(h => h.t); closeModal(); curScreen = 'ranking'; C.onRanking(); openModal('x'); C.onRanking(); closeModal();
        const board = C.boardOf({ lv: 7, z: 0, b: { t: [[0, 0, 0], [2, 0, 0]], f: [1, 1] } }, { key: 'T3' });
        show('trophies'); C.leave();
        return { log, back, waiting, board: [board.mode, board.level, board.key], time: C.timeText(161), at: curScreen };
      });
      t.eq(got.log, [['sendHeart', 'b', 'Bob', 1, null, 'row', 'w'], ['sendHeart', 'b', 'Bob', 1, { height: 3 }, '-', ''], ['sendHeart', 'b', 'Bob', null, null, 'card', ''],
        ['doSendHeart', 'b', 'Bob', null, '', false, '-'], ['doSendHeart', 'b', 'Bob', null, 'w', false, 'sheet'], ['doSendHeart', 'b', 'Bob', 1, '', false, '-'],
        ['lookSentHearts', 8000], ['lookSentHearts', '-'], ['heartRain'], ['startHeartStream'], ['checkHearts'], ['fetchHearts', { queue: true }], ['heartsShown', [1], 'welcome'], ['openHearts', 5], ['confirmPostcard', 'b', 'Bob', 'pc', 't', 1, 2],
        ['chalCheck'], ['chalLook'], ['chalCameBack'], ['offerChallenge', 'AB', true], ['chalStraight', 'AB'], ['chalWinBtn', { sun: 1 }], ['chalPick', { lv: 5 }], ['chalClock'], ['chalWin'], ['chalLost', 'clock'],
        ['confirmBlock', 'b', 'Bob'], ['openReport', 'b', 'Bob', 'x', 4], ['openPlayer', 'b'], ['openHearts']], 'each to its own work; on the ranking the hearts open only when nothing is in the way');
      t.eq(got.back, got.log.slice(0, -1).map(x => x[0]), 'and its answer comes back');
      t.eq(got.waiting, [2], 'the hearts that wait');
      t.eq([got.board, got.time, got.at], [['chal', 7, 'T3'], '2:41', 'home'], 'the board of a challenge, a time in words, and back to home');
    },
  },
  {
    name: 'the front desk of contact: "were mine seen?" is not asked again within the time given, and always without one',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40 } });
      t.eq(await p.evaluate(async () => {
        let n = 0; checkSentHearts = async () => { n++; return true; }; sentCheckAt = 0;
        const got = [await Contact.lookSent(8000), await Contact.lookSent(8000), await Contact.lookSent()];
        sentCheckAt = Date.now() - 8001; got.push(await Contact.lookSent(8000));
        return [...got, n];
      }), [true, false, true, true, 3]);
    },
  },
  {
    name: 'coming back to the game looks for challenges again, also within the minute',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40 } });
      const n = await p.evaluate(async () => {
        await Con.settled(); let n = 0; chalCheck = async () => { n++; return false; };
        Con.lookedNow(); await Con.look(); const before = n;
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(r => setTimeout(r, 900));
        return [before, n];
      });
      t.eq(n, [0, 1], 'not within the minute by itself, once after coming back');
    },
  },
  {
    name: 'a postcard that was still on its way when the game closed is known at the next start, at the new address and the old one',
    async run(t) {
      const day = '2026-10-07', key = `pc-test-ann-${day}`, card = path => ({ gid: 'g1', toPid: 'test-bob', cat: 'postcard', item: 'pc_sun', price: 6, path,
        payload: { k: 'msg', t: 5, gid: 'g1', from: 'test-ann', name: 'Ann', pc: 'pc_sun', day } });
      for (const [path, known] of [[`msgs/test-bob/${key}`, true], [`plays/test-msg-bob/${key}`, true], [`msgs/test-far/${key}`, false], [`scores/test-bob/${key}`, false]]) {
        const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40, econV: 2, coins: 68 } });
        const got = await p.evaluate(out => {   // (what the game does with a save while it starts: the shop reads it before the families are there)
          const raw = JSON.parse(JSON.stringify(S)); raw.pendingGiftOut = out;
          localStorage.setItem('omamj.v1', JSON.stringify(raw)); return !!localStorage.getItem('omamj.v1');
        }, card(path));
        t.ok(got, 'the save is written');
        await p.route('**/*pc-test-ann*', r => r.abort());   // (no answer yet, so it keeps waiting)
        await p.reload(); await p.waitForFunction(() => window.__mjReady === true);
        t.eq(await p.evaluate(() => S.pendingGiftOut?.path || null), known ? path : null, path);
      }
    },
  },
];
