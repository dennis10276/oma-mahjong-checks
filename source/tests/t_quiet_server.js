/* Quiet towards the server (23 Dec 2026, the owner: "We need to keep this cheap"). We pay for what the database sends. An open
   game asked it 9 things every half minute, one of them the whole last hour of its own play, and got back all that it wrote.
   The clock of these tests runs 30 times as fast for everything that repeats every half minute (main.js). */
'use strict';
const ME = { name: 'Oma', pid: 'pOma', level: 12, theme: 'sunflower', bg: 'sunfield' };
// live: the stream of hearts stays open and gives its signs of life, as the real one (the fake database closes it at once)
const init = live => {
  const every = window.setInterval.bind(window), start = Date.now(), real = performance.now.bind(performance);
  window.setInterval = (f, ms, ...a) => every(f, ms === 30000 ? 1000 : ms, ...a);
  Date.now = () => start + Math.round(real() * 30);
  window.__streams = [];
  if (live) window.EventSource = class {
    constructor(url) { this.url = url; this.readyState = 1; this.on = {}; window.__streams.push(this); setTimeout(() => this.emit('put', { path: '/', data: null }), 50); this.tick = every(() => this.emit('keep-alive', null), 1000); }
    addEventListener(k, f) { this.on[k] = f; }
    emit(k, d) { if (this.on[k]) this.on[k]({ target: this, data: JSON.stringify(d) }); }
    close() { this.readyState = 2; clearInterval(this.tick); }
  };
};
const phone = (t, db, live, state = {}) => t.phone({ db, clock: false, init, initArg: live, state: { ...ME, ...state } });
const count = (db, from, re) => db.log.slice(from).filter(e => !e.stream && re.test(e.m + e.p)).length;

module.exports = [
  {
    name: 'quiet server: an open game with a working stream asks little; a heart still arrives at once',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: { pOma: { name: 'Oma', points: 1, level: 12 } } }), p = await phone(t, db, true);
      await sleep(2500);
      const a = db.log.length; await sleep(8000);   // 4 minutes of the game's own time
      const n = [count(db, a, /^GET/), count(db, a, /^PATCH\/scores/)];
      t.ok(n[0] <= 14, 'reads in 4 minutes (before: about 48)', n);
      t.ok(n[1] >= 2 && n[1] <= 5, 'online once a minute', n);
      const b = db.log.length;
      await p.evaluate(() => __streams.find(s => s.url.includes('/hearts/')).emit('put', { path: '/pTom', data: { name: 'Tom', t: 5 } })); await sleep(900);
      t.ok(count(db, b, /^GET\/hearts/) >= 1, 'a heart on the stream is read right away');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'quiet server: without a working stream the game looks every half minute, as before',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {} }), p = await phone(t, db, true);
      await sleep(1500);
      await p.evaluate(() => { for (const s of __streams) { clearInterval(s.tick); } });   // the network died without a word: open, but no sign of life
      await sleep(3500);
      const a = db.log.length; await sleep(4000);
      t.ok(count(db, a, /^GET\/hearts/) >= 3, 'looks itself', count(db, a, /^GET\/hearts/));
    },
  },
  {
    name: 'quiet server: what the game writes is not sent back',
    async run(t, { FakeDB, sleep }) {
      const urls = [], db = new FakeDB({ scores: {} }), handle = db.handle.bind(db);
      db.handle = r => { if (!/GET|OPTIONS/.test(r.request().method())) urls.push([r.request().method(), r.request().url(), r.request().headers()['content-type']]); return handle(r); };
      const p = await t.phone({ db, state: ME });
      await p.evaluate(async () => { startLevel(12); await pushScore(); await flushLog(); }); await sleep(2500);
      t.ok(urls.some(u => /replays/.test(u[1])) && urls.some(u => u[0] === 'POST') && urls.some(u => /scores/.test(u[1])), 'a recording, an event and a score went out', urls);
      t.eq(urls.filter(u => !/[?&]print=silent/.test(u[1])), [], 'all of them silent');
      t.eq(urls.filter(u => u[0] === 'POST' && !/^text\/plain/.test(u[2])), [], 'events without a question first');
    },
  },
  {
    name: 'quiet server: above a thousand players a fixed part is recorded, the first 250 always; near the budget only they',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {}, saving: { rec: 0.25, step: 0 } }), p = await t.phone({ db, state: ME });
      await p.evaluate(() => loadCfg());
      const share = () => p.evaluate(() => { const pid = S.pid, of = circleData.f.of; circleData.f.of = 0; let n = 0; for (let i = 0; i < 2000; i++) { S.pid = 'pmu' + (i * 7919).toString(36) + 'x' + i; if (replayWanted()) n++; }
        S.pid = pid; circleData.f.of = 12; const first = replayWanted(); circleData.f.of = of; return [n / 2000, first]; });
      const [part, first] = await share();
      t.ok(part > 0.2 && part < 0.3 && first, 'a quarter, and player 12', [part, first]);
      db.set('saving', { rec: 0.25, step: 1 }); await p.evaluate(() => loadCfg());
      t.eq(await share(), [0, true], 'near the budget: only the first 250');
      await p.evaluate(() => { circleData.f.of = 0; startLevel(12); }); await sleep(1500);
      t.eq([await p.evaluate(() => [!!G.rp, G.tiles.length > 0]), db.get('replays/pOma')], [[false, true], null], 'the level plays, nothing is recorded');
      db.set('saving', null); await p.evaluate(() => loadCfg());
      t.eq((await share())[0], 1, 'no word from the server: everyone, as before');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    // the owner's yes, 23 Dec 2026: from three quarters of the budget the scores of the others are read less often
    name: 'quiet server: near the spending stop a win and the ranking do not read the family again; my own score still goes out',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const play = async step => {
        const db = new FakeDB({ scores: { pTom: { name: 'Tom', points: 900, level: 9 } }, saving: { rec: 1, step } }), p = await t.phone({ db, state: ME });
        await p.evaluate(() => loadCfg()); await startLevel(p, 12); await sleep(500);
        await p.evaluate(() => { window.__asked = [0, 0]; const a = fetchOnline, w = dbRead; fetchOnline = (...x) => { __asked[0]++; return a(...x); }; dbRead = (...x) => { if (/world\/head/.test(x[0])) __asked[1]++; return w(...x); }; });
        const from = db.log.length; await solve(p, 3500); await sleep(600);
        const win = await p.evaluate(() => [__asked[0], !!document.querySelector('#wNext')]);
        // the ranking 25 seconds later, and 🌐 five hours after the last look
        await p.evaluate(() => { S.lbOnlineAt = Date.now() - 25000; __asked[0] = 0; localStorage.setItem('omamj.lbw', JSON.stringify({ n: 0, per: 50, wk: '', at: Date.now() - 5 * 3600000 })); closeModal(); show('ranking'); return fetchWorld(true); });
        await sleep(600);
        const seen = await p.evaluate(() => __asked); t.eq(p.errors, [], 'no page errors');
        return { win: win[0], shown: win[1], rank: seen[0], world: seen[1], mine: db.log.slice(from).some(e => /PATCH|PUT/.test(e.m) && /scores/.test(e.p)) };
      };
      const as = await play(1), near = await play(2);
      t.ok(as.win > 0 && as.rank > 0 && as.world > 0, 'below it as usual', as);
      t.eq(near, { win: 0, shown: true, rank: 0, world: 0, mine: true }, 'near the stop');
    },
  },
];
