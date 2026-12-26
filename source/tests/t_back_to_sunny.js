/* A player of 70 or older who went from sunny to steep on the game's own question is asked back after two losses
   (js/features/grandma/back_to_sunny.js); the owner, 24 Dec 2026: "after she loses 2 times on steep she should get asked back to sunny". */
'use strict';
const { startLevel, startSun, sleep } = require('./lib');
const GRAN = { name: 'OmaFenny', pid: 'test-oma', oma70: true, gp: 'oma', level: 12, sunV: 1, sunSeen: true, econV: 2, lang: 'nl', sun: { level: 242, stars: {} } };
const YES = { ...GRAN, sunNudge: 225, steepTry: { n: 0 } };
const pop = p => p.evaluate(() => modalFree() ? '' : document.querySelector('#sbYes') ? 'back' : document.querySelector('#sRetry') ? 'loss' : 'other');
const tap = async (p, id) => { await p.evaluate(id => document.querySelector(id).click(), id); await sleep(1300); };
const full = async p => { await p.evaluate(() => gameOver()); await sleep(900); return pop(p); };
const again = async p => { await tap(p, '#btnRestart'); await tap(p, '#rYes'); return pop(p); };
const n = p => p.evaluate(() => S.steepTry && S.steepTry.n);

module.exports = [
  {
    name: 'back to sunny: yes to the steep route, a full tray and beginning again: asked, and back on her own sunny level',
    async run(t, { modal }) {
      const p = await t.phone({ state: { ...GRAN, level: 1 } });
      await p.evaluate(() => __mj.show('home')); await sleep(1300);
      t.ok((await modal(p))?.buttons.includes('snYes'), 'the game asks her to the steep route');
      await tap(p, '#snYes');
      t.eq(await p.evaluate(() => [G.key, S.steepTry]), ['L1', { n: 0 }], 'on the steep route, no loss yet');
      await p.evaluate(() => { S.level = 12; }); await startLevel(p, 12);
      t.eq(await full(p), 'loss', 'first loss: the ordinary pop-up');
      await tap(p, '#sRetry');
      t.eq([await n(p), await pop(p)], [1, ''], 'trying again after a loss is not a second loss');
      t.eq(await again(p), 'back', 'second loss, by beginning again: the question');
      t.eq(await p.evaluate(() => document.querySelector('#modalBox').innerText.includes('242')), true, 'names her sunny level');
      await p.evaluate(() => { S.exit = { k: 'L12', m: 'steep', lv: 12, d: todayKey() }; });
      await tap(p, '#sbYes');
      t.eq(await p.evaluate(() => [G.key, G.done, modalFree(), S.level, S.sun.level, S.steepTry, S.exit ?? null, exitBackLevel()]), ['Z242', false, true, 12, 242, null, null, 0], 'her sunny board, nothing lost, no way back on the win screen');
      const asked = await p.evaluate(() => [250, 265, 266, 276].map(l => { S.sun.level = l; return sunNudgeDue(); }));
      t.eq(asked, [0, 0, 0, 275], 'the steep route is not offered again for 25 sunny levels');
      await p.evaluate(() => flushLog()); await sleep(400);
      t.eq(p.db.plays('test-oma').filter(e => e.k === 'sunBack').map(e => [e.r, e.lv, e.zl]), [['yes', 12, 242]], 'in the play log');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'back to sunny: she stays: the same level again, and no question after the next losses',
    async run(t) {
      const p = await t.phone({ state: { ...YES, steepTry: { n: 1 } } });
      await startLevel(p, 12);
      t.eq(await full(p), 'back', 'the question in place of the loss pop-up');
      await tap(p, '#sbNo');
      t.eq(await p.evaluate(() => [G.key, G.done, G.tray.length, S.fails.L12, S.steepTry]), ['L12', false, 0, 1, null], 'a new try, counted once');
      t.eq(await full(p), 'loss', 'the next loss: the ordinary pop-up');
      await tap(p, '#sRetry');
      t.eq([await again(p), await n(p)], ['', null], 'beginning again: no question');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'back to sunny: the alarm clock counts, and the question comes in place of its sheet',
    async run(t) {
      const p = await t.phone({ state: { ...YES, level: 84, steepTry: { n: 1 } } });
      await startLevel(p, 84);
      await p.evaluate(() => { closeModal(); G.mv = G.clock.n; checkClock(); }); await sleep(1100);
      t.eq([await pop(p), await n(p)], ['back', 2], 'asked');
      t.ok(await p.evaluate(() => document.querySelector('#modalBox .loss-why').textContent.includes(tx('clockTitle'))), 'and it says the alarm went off');
    },
  },
  {
    name: 'back to sunny: the calm clock offer of this ring goes first, the question comes at the next loss; a petal is told after the answer',
    async run(t) {
      const p = await t.phone({ state: { ...YES, level: 84, steepTry: { n: 1 } } });
      await startLevel(p, 84);
      const ring = async calm => { await p.evaluate(calm => { closeModal(); if (!calm) S.ckRing = null; else S.ckRing = { k: G.key, n: RULES.clockHelp.calmAfter - 1, r: 0 }; G.mv = G.clock.n; checkClock(); }, calm); await sleep(1100); return pop(p); };
      const first = await ring(true);
      t.eq([await p.evaluate(() => calmDue()), first !== 'back', await n(p)], [true, true, 2], 'the calm clock offer');
      await p.evaluate(() => { closeModal(); restart(); }); await sleep(1300);
      t.eq(await ring(false), 'back', 'the next loss: the question');
      await p.evaluate(() => { closeModal(); S.steepTry = { n: 2 }; window.told = []; const was = toast; toast = (...a) => { told.push(a[0]); return was(...a); }; askBackToSunny('', { added: 1, petals: 2 }); });
      await tap(p, '#sbNo');
      t.eq(await p.evaluate(() => told.includes(tx('gritRestartToast', 2))), true, 'the petal');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'back to sunny: the game asked her to the steep route and she never answered: that is no yes, so not asked back at the second loss',
    async run(t, { modal }) {
      const p = await t.phone({ state: { ...GRAN } });
      await p.evaluate(() => __mj.show('home')); await sleep(1300);
      t.ok((await modal(p))?.buttons.includes('snYes'), 'the game asks her to the steep route');
      await p.evaluate(() => closeModal()); await startLevel(p, 12);
      t.eq(await full(p), 'loss', 'first loss');
      await tap(p, '#sRetry');
      t.eq(await full(p), 'loss', 'second loss');
    },
  },
  ...[
    ['70+, said yes', { sunNudge: 225, steepTry: { n: 0 } }, 'back'],
    ['a save from before this version, asked to the steep route earlier', { sunNudge: 225 }, 'back'],
    ['said no, and went to steep herself', { sunNudge: 225, steepTry: null }, 'loss'],
    ['never asked to the steep route', {}, 'loss'],
    ['losses on the sunny route', { sunNudge: 225, steepTry: { n: 0 } }, 'loss', true],
    ['younger than 70', { oma70: false, sunNudge: 225, steepTry: { n: 0 } }, 'loss'],
  ].map(([who, state, second, sun]) => ({
    name: `back to sunny: ${who}: ${second === 'back' ? 'asked' : 'not asked'} at the second loss`,
    async run(t) {
      const p = await t.phone({ state: { ...GRAN, ...state } });
      await p.evaluate(() => { S.cfg = { ...S.cfg, levels: true }; });
      await (sun ? startSun(p, 242) : startLevel(p, 12));
      t.eq(await full(p), 'loss', 'first loss');
      await tap(p, '#sRetry');
      t.eq(await full(p), second, 'second loss');
      if (sun) t.eq(await n(p), 0, 'not counted');
      t.eq(p.errors, [], 'no page errors');
    },
  })),
];
