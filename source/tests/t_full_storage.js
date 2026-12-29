/* A phone whose storage is full (review of 28 Dec 2026): a win that cannot be stored used to be lost together with its board when there
   was no internet either. Now the board stays until the win is stored (core/half_board.js keepWon), and the win counts once. */
'use strict';
const STATE = { name: 'Riet', level: 16, sun: { level: 12 } };
const today = p => p.evaluate(() => 'D' + todayKey());
// the storage of this phone: 'save' = the save itself is refused, 'early' = the board being played too (so an earlier position of it is kept),
// 'bare' = the save, and a won board with its recording; a number = room for that many characters in all, '' = it works again
const init = () => {
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    const full = this === localStorage && sessionStorage.getItem('full');
    if (/^[a-z]/.test(full || '') && k === 'omamj.v1' || full === 'early' && k === 'omamj.cur' || full === 'bare' && /won/.test(k) && /"rp":\{/.test(v)) throw new DOMException('full', 'QuotaExceededError');
    if (Number(full) && Object.entries({ ...localStorage, [k]: String(v) }).reduce((n, [a, b]) => n + a.length + b.length, 0) > Number(full)) throw new DOMException('full', 'QuotaExceededError');
    return set.call(this, k, v);
  };
};
const storage = (p, how) => p.evaluate(h => sessionStorage.setItem('full', h), how);
const FAR = /firebasedatabase\.app/, cut = r => r.abort();
const offline = p => p.ctx.route(FAR, cut), online = p => p.ctx.unroute(FAR, cut);
const reload = async p => { await p.reload(); await p.waitForFunction(() => window.__mjReady === true); };
async function open(p, key, { sleep, closeModal }) {
  await p.evaluate(k => {
    if (curScreen !== 'home') show('home');
    if (k[0] === 'D') __mj.startDaily(k.slice(1)); else if (k[0] === 'Z') __mj.startSun(+k.slice(1)); else __mj.startLevel(+k.slice(1));
  }, key);
  await p.waitForFunction(k => !document.querySelector('#buildMsg') && G && G.key === k, key, { timeout: 30000 });
  await sleep(700); await closeModal(p);
}
// play the board on screen to its win (a kept board can be so far that it ends by itself)
async function win(p, { solve }) {
  if (await p.evaluate(() => !G.done && G.alive.some(Boolean))) await solve(p, 0);
  await p.waitForFunction(() => G.logged, null, { timeout: 8000 });
}
const won = (p, key) => p.evaluate(k => k[0] === 'D' ? !!S.daily[k.slice(1)] : k[0] === 'Z' ? S.sun.level > +k.slice(1) : S.level > +k.slice(1), key);
const half = (p, key) => p.evaluate(k => !!savedBoard(k), key);
const purse = p => p.evaluate(() => ({ coins: S.coins, wins: S.stats.wins || 0 }));
// everything a win brings: coins, week points, today's tasks, the count of wins. Without the coins of medals: those look at what the save
// has at the next win (100 pairs, the first daily puzzle), so they can come a win later
const got = p => p.evaluate(() => ({ coins: S.coins - TROPHIES.filter(x => S.trophies[x.id]).reduce((n, x) => n + x.coins, 0), week: WeekEconomy.ensureWeek(S).pts || 0, tasks: ensureTasks().list.map(t => `${t.id} ${t.prog}/${t.goal}`), paid: S.stats.tasks || 0, wins: S.stats.wins || 0 }));
// three tasks of today that these wins do
const tasks = p => p.evaluate(() => { S.tasks = { date: todayKey(), chest: false, list: [['levels', 1], ['daily', 1], ['stars3', 5]].map(([id, goal]) => ({ id, goal, prog: 0, done: false })) }; save(); });
// the internet is back: the phone sends what it had, and reads the play log
async function readLog(p) {
  await p.waitForFunction(() => { flushLog(); return !readQ().length; }, null, { timeout: 15000, polling: 300 });
  await p.evaluate(async () => { S.catchT = 0; await catchUp(); });
}
const begin = async (t, pid, more = {}) => { const p = await t.phone({ state: { ...STATE, pid }, init, ...more }); await offline(p); return p; };

module.exports = [
  ...['L16', 'Z12', 'D'].map(k => ({
    name: `full storage: a win on ${k === 'D' ? 'the daily puzzle' : k} that cannot be stored leaves its board, and is paid once`,
    async run(t, lib) {
      const p = await begin(t, 'test-full-' + k[0].toLowerCase()), key = k === 'D' ? await today(p) : k;
      await open(p, key, lib);
      const start = await purse(p);
      await storage(p, 'save'); await win(p, lib);
      const first = await purse(p);
      t.eq([await won(p, key), await half(p, key)], [true, false], 'won on screen, and its board is not offered while the game is open');
      await reload(p);
      t.eq([await won(p, key), await half(p, key)], [false, true], 'opened again without internet: the win is not there, the board is');
      t.eq(await purse(p), start, 'and nothing of the win was paid');
      // still full: won again, closed again, the board is there again
      await open(p, key, lib); await win(p, lib); await reload(p);
      t.eq([await won(p, key), await half(p, key)], [false, true], 'the same a second time');
      await storage(p, ''); await open(p, key, lib); await win(p, lib);
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('omamj.v1')).stats.wins === 1);
      const again = await purse(p);
      t.ok(again.wins === 1 && again.coins > start.coins && again.coins <= first.coins, 'the storage works: one win, paid once', [start, first, again]);
      await reload(p);
      t.eq([await won(p, key), await half(p, key), await purse(p)], [true, false, again], 'stored, and the board is gone');
      t.eq(await p.evaluate(() => Object.keys(localStorage).filter(k => /^omamj\.cur/.test(k))), [], 'nothing stays behind');
      t.eq(p.errors, [], 'no page errors');
    },
  })),
  {
    name: 'full storage: the storage works again a moment later: the win is stored once, its board never comes back',
    async run(t, lib) {
      const p = await begin(t, 'test-full-later'), D = await today(p);
      await open(p, D, lib); await storage(p, 'save'); await win(p, lib);
      const paid = await purse(p);
      await storage(p, ''); await p.evaluate(() => save());
      await reload(p);   // (halfway: the win is stored, nobody cleared the board yet)
      t.eq([await won(p, D), await half(p, D), await purse(p)], [true, false, paid], 'the win is there, the board is not offered');
      await open(p, D, lib);
      t.eq(await p.evaluate(() => [G.mv, G.alive.every(Boolean)]), [0, true], 'the puzzle again is a whole board');
      t.eq(await p.evaluate(() => Object.keys(localStorage).filter(k => /won/.test(k))), [], 'the kept board is gone');
      t.eq(await purse(p), paid, 'nothing paid twice');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'full storage: playing on after a win that was not stored keeps the board of the first one',
    async run(t, lib) {
      const p = await begin(t, 'test-full-on'), D = await today(p);
      await open(p, 'L16', lib); await storage(p, 'save'); await win(p, lib);
      const left = await p.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /^omamj\.cur\.L\.won/.test(k))) || '{}').mv);
      t.ok(left > 0, 'the board as it stood', left);
      await open(p, 'L17', lib);
      await open(p, D, lib); await open(p, 'L17', lib);
      await win(p, lib); await open(p, 'L16', lib);   // (an earlier level again)
      await reload(p);
      t.eq(await p.evaluate(() => [S.level, savedBoard('L16')?.mv]), [16, left], 'level 16, with its board as it stood');
      await storage(p, ''); await open(p, 'L16', lib); await win(p, lib);
      t.eq(await p.evaluate(() => [S.level, S.stats.wins]), [17, 1], 'won once');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  ...['L16', 'Z12', 'D'].flatMap(k => [['before it is opened', false], ['while it is on screen', true]].map(([when, open1]) => ({
    name: `full storage: the internet is back ${when}: ${k === 'D' ? 'the daily puzzle' : k} brings all it brought, once`,
    async run(t, lib) {
      const p = await begin(t, `test-full-net${k.toLowerCase()}${Number(open1)}`), key = k === 'D' ? await today(p) : k;
      await tasks(p); await open(p, key, lib);
      await p.evaluate(() => saveCur()); await storage(p, 'early'); await win(p, lib);
      const first = await got(p);
      t.ok(first.week > 0 && first.paid === 1, 'the win brought week points and a task', first);
      await reload(p); t.eq(await half(p, key), true, 'the board is kept');
      if (open1) { await open(p, key, lib); t.ok(await p.evaluate(() => !G.done && G.alive.filter(Boolean).length > 4), 'and stands on the screen, not finished'); }
      await storage(p, ''); await online(p);
      if (!open1) await reload(p);
      await readLog(p);
      if (!open1) { t.eq(await half(p, key), true, 'the board still waits: it gives the win, not the log'); await open(p, key, lib); }
      await win(p, lib);
      t.eq(await got(p), first, 'played to its end: the same coins, week points and tasks as the first time');
      await readLog(p); await reload(p); await readLog(p);
      t.eq([await won(p, key), await half(p, key), await got(p)], [true, false, first], 'and the log adds nothing to it');
      t.eq(p.errors, [], 'no page errors');
    },
  }))),
  {
    name: 'full storage: three wins that were not stored: each board waits, and all of it comes back once',
    async run(t, lib) {
      const p = await begin(t, 'test-full-three'), D = await today(p), keys = ['L16', 'L17', D];
      await tasks(p); await storage(p, 'save');
      for (const k of keys) { await open(p, k, lib); await win(p, lib); }
      const first = await got(p);
      await reload(p); await storage(p, ''); await online(p); await reload(p); await readLog(p);   // (closed first: an open game stores its wins as soon as there is room)
      for (const k of keys) { t.eq(await half(p, k), true, `the board of ${k} waits`); await open(p, k, lib); await win(p, lib); await readLog(p); }
      t.eq([await got(p), await p.evaluate(() => S.level)], [first, 18], 'everything as it was');
      t.eq(await p.evaluate(() => Object.keys(localStorage).filter(k => /^omamj\.cur/.test(k))), [], 'nothing stays behind');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'full storage: a daily puzzle nobody opened again comes from the log the next day, with its week points',
    async run(t, lib) {
      const p = await begin(t, 'test-full-next'), D = await today(p);
      await tasks(p); await open(p, D, lib); await storage(p, 'save'); await win(p, lib);
      const first = await got(p);
      await reload(p); await storage(p, ''); await online(p);
      await p.clock.setFixedTime(new Date(new Date(D.slice(1) + 'T15:00:00').getTime() + 864e5));
      await reload(p); await readLog(p);
      const look = async () => { const g = await got(p); return [await won(p, D), await half(p, D), g.coins, g.week]; };
      t.eq(await look(), [true, false, first.coins, first.week], 'the win, its coins and its week points');
      await readLog(p); await reload(p); await readLog(p);
      t.eq(await look(), [true, false, first.coins, first.week], 'once');
      t.eq(await p.evaluate(() => !!S.trophies.d1), false, 'its medal is not there yet');
      await open(p, 'L16', lib); await win(p, lib);
      t.eq([await p.evaluate(() => !!S.trophies.d1), await half(p, D)], [true, false], 'the next win brings it');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'full storage: a second phone that has the win from the log, and the board won again on the first: paid once on both',
    async run(t, lib) {
      const a = await begin(t, 'test-full-two');
      await tasks(a); await open(a, 'L16', lib); await storage(a, 'save'); await win(a, lib);
      const first = await got(a);
      await reload(a); await storage(a, ''); await online(a); await reload(a); await readLog(a);
      const b = await t.phone({ state: { ...STATE, pid: 'test-full-two' }, init, db: a.db });
      await readLog(b);
      t.eq([await won(b, 'L16'), (await got(b)).coins], [true, first.coins], 'the second phone has the win and its coins');
      await open(a, 'L16', lib); await win(a, lib); await readLog(a); await readLog(b); await readLog(a);
      t.eq(await got(a), first, 'the first phone: all of it, once');
      t.eq([await b.evaluate(() => S.level), (await got(b)).coins], [17, first.coins], 'the second phone: not a coin more');
      t.eq([...a.errors, ...b.errors], [], 'no page errors');
    },
  },
  {
    name: 'full storage: the win comes back another way while its board is on screen: the board pays no task or coin again',
    async run(t, lib) {
      const p = await begin(t, 'test-full-other');
      await tasks(p); await open(p, 'L16', lib); await p.evaluate(() => saveCur()); await storage(p, 'early'); await win(p, lib);
      const first = await got(p);
      await reload(p); await open(p, 'L16', lib); await storage(p, '');
      t.ok(await p.evaluate(() => !G.done && G.alive.filter(Boolean).length > 4), 'the board is not finished');
      await p.evaluate(() => { catchUpSave(S, readQ()); save(); });   // (as the log does on another phone, whose save this one then takes)
      t.eq([await won(p, 'L16'), (await got(p)).coins], [true, first.coins], 'the win is there');
      await win(p, lib);
      const g = await got(p);
      t.eq([g.coins, g.paid], [first.coins, 0], 'nothing more is paid');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'full storage: a board kept without its recording is still one win for a game rebuilt from the log',
    async run(t, lib) {
      const p = await begin(t, 'test-full-bare');
      await open(p, 'L16', lib); await p.evaluate(() => saveCur()); await storage(p, 'bare'); await win(p, lib);
      t.eq(await p.evaluate(() => { const k = Object.keys(localStorage).find(k => /won/.test(k)); return k && !!JSON.parse(localStorage.getItem(k)).rp; }), false, 'kept, without its recording');
      await reload(p); await storage(p, ''); await open(p, 'L16', lib); await win(p, lib);
      t.eq(await p.evaluate(() => { const ev = readQ(); return [ev.filter(e => e.k === 'end' && e.r === 'win').length, buildRestoredSave(S.pid, { name: 'Riet', level: 17 }, ev, {}, {}).stats.wins]; }), [2, 1], 'two win events, one win');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'full storage: a game rebuilt from the play log counts a board that was won twice as one win',
    async run(t) {
      const p = await t.phone({ state: STATE });
      const wins = await p.evaluate(() => ['a', 'a', 'b'].map((aid, i) => ({ k: 'end', r: 'win', lv: i === 2 ? 2 : 1, z: 0, st: 3, sc: 10, dur: 60, n: 20, left: 0, at: 1, aid, t: Date.now() - 9e6 + i * 1000 })));
      t.eq(await p.evaluate(w => { const s = buildRestoredSave('px', { name: 'Riet', level: 3 }, w, {}, {}); return [s.stats.wins, s.stats.playSec, s.level]; }, wins), [2, 120, 3], 'two wins');
    },
  },
  {
    name: 'full storage: when the room of the finished board is enough, the win is stored at once',
    async run(t, lib) {
      const p = await begin(t, 'test-full-room');
      await open(p, 'L16', lib);
      await p.evaluate(() => { saveCur(); sessionStorage.setItem('full', String(Object.entries({ ...localStorage }).reduce((n, [a, b]) => n + a.length + b.length, 0))); });
      await win(p, lib);
      const paid = await purse(p);
      await reload(p);
      t.eq([await won(p, 'L16'), await half(p, 'L16'), await purse(p)], [true, false, paid], 'the win is stored, the board is gone');
      t.eq(p.errors, [], 'no page errors');
    },
  },
];
