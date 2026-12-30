/* Grandma keeps one thing: her own, easier levels. Since 2026-12-15 they are the sunny route, which anyone can play;
   grandma mode makes it her big Spelen button. Everything else she used to get is gone. */
'use strict';
const OMA = { name: 'OmaFenny', pid: 'test-oma', level: 12, sunV: undefined };   // (her levels move to her sunny route on start)
const DAAN = { name: 'Daan', pid: 'test-daan', level: 12 };

module.exports = [
  {
    name: 'grandma: a first name such as Omar is not an oma',
    async run(t) {
      const p = await t.phone({ state: { name: 'Omar', pid: 'test-omar', level: 12 } });
      const omas = names => p.evaluate(list => list.filter(n => isGrandma('test-x', n) || isCarePlayer('test-x', n) || partOn('clock', 'test-x', n, {})), names);
      t.eq(await omas(['Omar', 'OMAR', 'omar', 'Omar B.', 'Omar-Ali', 'Omar123', 'Omari', 'Omara', 'Omarion', 'Omaro', 'Omaira', 'Omaïra', 'Omayra', 'Omayma', 'Omaima']), [], 'first names');
      const real = ['Oma', 'oma', 'OMA', 'Oma Riet', 'Oma R', 'Oma R.', 'OmaRiet', 'omariet', 'Oma Omar', 'OmaRia', 'OmaTest', 'Omaatje', 'Oma-Truus', 'Oma👵', 'Oma1'];
      t.eq(await omas(real), real, 'every oma stays an oma');
      t.eq(await p.evaluate(() => careMode()), false, 'the game of Omar is the normal one');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'grandma: old switches for deleted parts are ignored',
    async run(t, { FakeDB, startSun, fillTray, modal, click, sleep }) {
      const db = new FakeDB({ scores: {}, plays: { 'test-cfg-oma': {
        a: { k: 'cfg', t: 1, news: false }, b: { k: 'cfg', t: 2, nudge: false }, c: { k: 'cfg', t: 3, pro: false }, d: { k: 'cfg', t: 4, rescue: true },
        e: { k: 'cfg', t: 5, adapt: true }, f: { k: 'cfg', t: 6, gentle: true }, g: { k: 'cfg', t: 7, retry: true } } } });
      const p = await t.phone({ state: OMA, db });
      await p.evaluate(async () => { await loadCfg(); });
      t.ok(await p.evaluate(() => careMode()), 'grandma is recognised');
      t.eq(await p.evaluate(() => [__mj.S.level, __mj.S.sun.level]), [1, 12], 'her levels became her sunny route; the steep route starts at 1');
      await startSun(p, 12);
      t.eq(await p.evaluate(() => [__mj.G.o.track, __mj.G.ez]), ['care', 0], 'her own levels, no gentler deal on top');
      t.eq(await fillTray(p), 4, 'tray full');
      const m = await modal(p);
      t.ok(m && m.buttons.includes('sRetry') && !m.buttons.includes('rsBack') && !m.buttons.includes('rsRetry'), 'a full tray ends the level, as for others', m);
      t.eq(await p.evaluate(() => __mj.S.fails.Z12), 1, 'one failed try counted (on the sunny route)');
      for (let k = 0; k < 3; k++) { await click(p, '#sRetry'); await sleep(900); t.eq(await p.evaluate(() => __mj.G.ez), 0, 'retries stay as they were'); await fillTray(p); }
      t.eq(await p.evaluate(() => [Object.keys(help()).sort().join(), help().lucky.fromLevel, help().toolsGoneFrom]), ['comboMs,jokersGoneFrom,lucky,toolsGoneFrom', 10, 50], 'she gets the help everyone gets');
      t.eq(await p.evaluate(() => [PARTS.filter(x => !x.solo).map(x => x.id), PARTS.filter(x => x.solo).map(x => x.id), partOn('dev', __mj.S.pid, __mj.S.name, { super: true })]), [['levels', 'perfect', 'clock'], ['dev'], false],
        'three parts: her route, always PERFECT, and the clock help; the developer switch stands alone and never comes with Super-omamodus');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'others: a full tray simply ends the level, retries stay the same',
    async run(t, { startLevel, fillTray, modal, click, sleep }) {
      const p = await t.phone({ state: DAAN });
      t.ok(!(await p.evaluate(() => careMode())), 'Daan is not in grandma mode');
      await startLevel(p, 12);
      const faces0 = await p.evaluate(() => __mj.G.tiles.map(t => t.face).join());
      t.eq(await fillTray(p), 4, 'tray full');
      const m = await modal(p);
      t.ok(m && m.buttons.includes('sRetry') && !m.buttons.includes('rsBack'), 'game over', m);
      for (let k = 0; k < 3; k++) {
        await click(p, '#sRetry'); await sleep(900);
        t.eq(await p.evaluate(() => __mj.G.ez), 0, 'no easier retry');
        t.eq(await p.evaluate(() => __mj.G.tiles.map(t => t.face).join()), faces0, '"Opnieuw" gives the same deal');
        await fillTray(p);
      }
    },
  },
  {
    name: 'sunny route: gentler levels with the same points, for grandma and anyone else; the steep route stays the normal one',
    async run(t, { startLevel, startSun, solve, sleep }) {
      const p = await t.phone({ state: { ...OMA, level: 40 } });
      await startSun(p, 35);
      const g = await p.evaluate(() => { const G = __mj.G; return { track: G.o.track, down: G.down.reduce((a, b) => a + b, 0), n: G.tiles.length, scale: G.ptsScale }; });
      t.eq(g.track, 'care', 'her own set of levels');
      t.ok(g.down <= 3, 'at most 3 face-down tiles at level 35', g);
      t.ok(g.scale > 1 && Math.abs(g.scale * g.n - 86) <= 6, 'her smaller pile scores like the normal one', g);
      t.ok(p.db.plays('test-oma').some(e => e.k === 'start' && e.lv === 35 && e.tk === 'care' && e.z === 1), 'logged for the dashboard (z: sunny route)');
      t.eq(await p.evaluate(() => __mj.G.clock), null, 'no alarm clock on the sunny route');
      t.ok(await p.evaluate(() => !!__mj.G.ob), 'ice at level 35, like everyone');
      const q = await t.phone({ state: { ...DAAN, level: 40 } });
      await startLevel(q, 35);
      t.eq(await q.evaluate(() => [__mj.G.o.track || '', __mj.G.down.reduce((a, b) => a + b, 0) > 10]), ['', true], 'Daan: the normal levels');
      // Daan's saved steep level 35 is not resumed as sunny level 35
      await startSun(q, 35, false);
      t.eq(await q.evaluate(() => [__mj.G.o.track, __mj.G.key]), ['care', 'Z35'], 'the sunny level 35: its own deal, not the saved steep one');
      t.ok(await solve(q), 'and it can be cleared');
      await sleep(1500);
      t.eq(await q.evaluate(() => [__mj.S.level, __mj.S.sun.stars[35] > 0, !!__mj.S.stars[35], __mj.S.sun.pts[35] > 0]), [40, true, false, true], 'a sunny win: sunny stars and points, the steep route untouched');
    },
  },
  {
    name: 'grandma levels from 101: the climb follows her tries and stays the same for every try of a level',
    async run(t, { startSun, sleep }) {
      const att = { L157: 40, L158: 2, L159: 2, L160: 2 };
      const p = await t.phone({ state: { ...OMA, level: 161, att } });
      t.eq(await p.evaluate(() => [__mj.S.att.Z157, __mj.S.att.L157]), [40, undefined], 'her tries moved to the sunny route');
      await startSun(p, 161);
      const want = await p.evaluate(() => Layouts.careFit(161, { L157: 40, L158: 2, L159: 2, L160: 2 }));
      t.eq(await p.evaluate(() => [__mj.G.o.track, __mj.G.o.careAt, __mj.S.sun.careAt[161]]), ['care', want, want], 'her place on the climb is worked out and kept');
      t.ok(p.db.plays('test-oma').some(e => e.k === 'start' && e.lv === 161 && e.cp === want), 'logged for the dashboard (cp)');
      const faces0 = await p.evaluate(() => __mj.G.tiles.map(t => t.face).join());
      await p.evaluate(() => { __mj.S.att.Z158 = 9; });   // even if an earlier level is played again
      await p.evaluate(() => restart()); await sleep(900);
      t.eq(await p.evaluate(() => [__mj.G.o.careAt, __mj.G.tiles.map(t => t.face).join()]), [want, faces0], 'the next try: the same board');
      await startSun(p, 161, false);
      t.eq(await p.evaluate(() => [__mj.G.o.careAt, __mj.G.tiles.map(t => t.face).join()]), [want, faces0], 'opened again later: still the same board');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'sunny climb in the game: no ceiling when the steep route is ahead, and on from the last stored place',
    async run(t, { startSun }) {
      const z = (from, list) => Object.fromEntries(list.map((v, i) => ['Z' + (from + i), v]));
      // a strong player: steep level 300, sunny 131, every sunny level from 101 won at the first try
      const p = await t.phone({ state: { name: 'Daan', pid: 'test-sun-open', level: 300, sunV: 1,
        sun: { level: 131, stars: {}, pts: {}, careAt: {} }, att: z(101, Array(30).fill(1)) } });
      await startSun(p, 131);
      const [got, open, shut] = await p.evaluate(() => {
        const a = {}; for (let n = 101; n <= 130; n++) a[n] = 1;
        return [__mj.S.sun.careAt[131], Layouts.careFit(131, a, { open: true, steep: 300 }), Layouts.careFit(131, a)];
      });
      t.eq(got, open, 'steep ahead: the open climb');
      t.ok(got > shut, 'further than the "20 ahead" limit allows', [got, shut]);
      t.eq(await p.evaluate(() => __mj.G.o.careAt), got, 'the board is dealt with that place');
      // a half-played sunny board from the build with the tile-size rule only (board version z2) starts again: the climb changed it
      await p.evaluate(() => { __mj.G.mv = 2; saveCur(); const c = JSON.parse(localStorage.getItem(CUR)); c.hv = 'z2'; localStorage.setItem(CUR, JSON.stringify(c)); });
      await startSun(p, 131, false);
      t.eq(await p.evaluate(() => __mj.G.mv), 0, 'a z2 save starts the level again');
      await p.evaluate(() => { __mj.G.mv = 2; saveCur(); });
      await startSun(p, 131, false);
      t.eq(await p.evaluate(() => __mj.G.mv), 2, 'a save made now resumes');
      // a head start when the climb begins: steep 300 starts sunny 101 at the family level (half the gap)
      const h = await t.phone({ state: { name: 'Daan', pid: 'test-sun-head', level: 300, sunV: 1, sun: { level: 101, stars: {}, pts: {}, careAt: {} } } });
      await startSun(h, 101);
      t.eq(await h.evaluate(() => [__mj.S.sun.careAt[101], __mj.G.o.careAt]), [100, 100], 'steep 300: sunny 101 starts at place 100');
      // grandma's case: steep level 1, a place stored for 175 by the old climb; 180 goes on from there
      const g = await t.phone({ state: { name: 'Riet', pid: 'test-sun-anchor', level: 1, sunV: 1,
        sun: { level: 180, stars: {}, pts: {}, careAt: { 175: 30 } }, att: z(175, [2, 2, 2, 2, 2]) } });
      await startSun(g, 180);
      t.eq(await g.evaluate(() => [__mj.S.sun.careAt[180], __mj.G.o.careAt]), [35, 35], 'on from her last stored place, not 56 higher');
      // the start event says whether the steep route was ahead (dashboard: "steile route voor")
      const startOf = async (q, pid, lv) => { await q.waitForFunction(() => !JSON.parse(localStorage.getItem(LOGQ) || '[]').some(e => e.k === 'start')); return q.db.plays(pid).filter(e => e.k === 'start' && e.lv === lv && e.z === 1).pop(); };
      t.eq(await startOf(h, 'test-sun-head', 101).then(e => e && [e.cp, e.sa]), [100, 1], 'steep ahead: cp and sa in the start event');
      t.eq(await startOf(g, 'test-sun-anchor', 180).then(e => e && [e.cp, e.sa]), [35, undefined], 'steep not ahead: no sa');
      t.eq(p.errors.concat(g.errors, h.errors), [], 'no page errors');
    },
  },
  // owner, 2026-12-18, on 1.0.3: "I cannot wear the 999 stuff as developer in the new update": the game read the settings of a
  // player who follows grandma (GRANDMA.like, the test account) from grandma's record only, so its own "Ontwikkelaar" never arrived
  { name: 'developer switch: the test account that follows grandma\'s settings reads its OWN "Ontwikkelaar"; grandma\'s switch is not its',
    async run(t, { FakeDB, sleep, cfgEvents }) {
      const LIKE = 'pmuxw2uqkzcnbgx', GM = 'pmuy4wmdp17hbws';
      const db = new FakeDB({ plays: { ['cfg-' + GM]: cfgEvents({ levels: true, dev: true }) } });
      const p = await t.phone({ db, state: { name: 'OmajongTEST', pid: LIKE, level: 350, econV: 2, figOn: true, figSeen: [], fig: { base: 'boy' } } });
      for (let i = 0; i < 30 && !(await p.evaluate(() => !!(S.cfg && 'levels' in S.cfg))); i++) await sleep(100);
      const now = () => p.evaluate(() => [S.cfg.levels, S.cfg.dev === true, figOwns(findCatalogItem('fig', 'outfit_master')), figOwns(findCatalogItem('fig', 'outfit_galaxy'))]);
      t.eq(await now(), [true, false, false, false], 'grandma\'s parts are followed, her developer switch is not: no 999 set');
      db.set(`plays/cfg-${LIKE}/own1`, { k: 'cfg', t: 2000, dev: true });
      await p.evaluate(() => loadCfg());
      t.eq(await now(), [true, true, true, false], 'its own switch on: the 999 set is the test account\'s, grandma\'s parts still followed');
      db.set(`plays/cfg-${LIKE}/own2`, { k: 'cfg', t: 3000, dev: false });
      await p.evaluate(() => loadCfg());
      t.eq(await now(), [true, false, false, false], 'and off again with the switch');
      // an ordinary player: one record, as before
      const q = await t.phone({ db: new FakeDB({ plays: { 'test-cfg-dv9': cfgEvents({ dev: true }) } }), state: { name: 'Daan', pid: 'test-dv9', level: 350, econV: 2 } });
      for (let i = 0; i < 30 && !(await q.evaluate(() => !!(S.cfg && S.cfg.dev))); i++) await sleep(100);
      t.eq(await q.evaluate(() => [S.cfg.dev, figOwns(findCatalogItem('fig', 'outfit_master'))]), [true, true], 'a player of their own: the switch in their own record');
      t.eq([p.errors, q.errors], [[], []], 'no page errors');
    } },
  // 22 Dec 2026: a refused read of the settings (the sign-in being renewed, server trouble) switched grandma mode off for up to half a minute
  { name: 'grandma: a refused read of her settings keeps grandma mode as it was',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {}, plays: { 'test-cfg-riet': { e0: { k: 'cfg', t: 1000, care: true, on: true, levels: true, gentle: true, nudge: true } } } });
      let status = 0, refused = 0;
      const p = await t.phone({ db, state: { pid: 'test-riet', name: 'Riet', level: 3, sun: { level: 20 } },
        routes: [[/test-cfg-riet/, r => status ? (refused++, r.fulfill({ status, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"no"}' })) : db.handle(r)]] });
      for (let i = 0; i < 40 && !(await p.evaluate(() => part('levels'))); i++) await sleep(100);
      const now = () => p.evaluate(() => [part('levels'), careMode(), S.cfg.gentle]), was = await now();
      t.ok(was[0], 'her sunny route is the big button');
      for (status of [503, 401]) {
        const n = refused;
        await p.evaluate(() => loadCfg());
        t.ok(refused > n, `refused (${status})`);
        t.eq(await now(), was, `after a ${status} everything is as it was`);
      }
      status = 0; db.set('plays/test-cfg-riet/e1', { k: 'cfg', t: 2000, levels: false });
      await p.evaluate(() => loadCfg());
      t.eq(await p.evaluate(() => part('levels')), false, 'a real change on the dashboard still arrives');
      t.eq(p.errors, [], 'no page errors');
    } },
];
