/* Start here for a new test: copy the one of the three that looks like yours into t_<subject>.js and change it. They run, so what
   you copy works. Run yours alone: `node source/tests/run.js <word of its name>`. You do not have to read lib.js; what it has:
     t.phone({ state, db, lb, day, init, size, locale, routes })   the game on a phone, with this save (fields of S), this fake database,
                                        this family list, this day, this script before the game, 392 x 785 as [w, h], 'en-GB', refused calls
     page.evaluate(() => ...)           inside the game: S, G, RULES and every function can be used
     page.waitForFunction(() => ...)    wait for a state, never for a time
     startLevel(page, 5), startSun, solve(page), fillTray(page)     play; closeModal(page), modal(page) = the open pop-up { title, buttons, text }
     click(page, '#id'), tune(page, { ... }) other numbers of RULES, page.db.data / page.db.log = what the database holds / was asked
     t.ok(yes, 'what must be true', extra), t.eq(is, must, 'what') */
'use strict';
const { FakeDB, startLevel, solve, click, modal } = require('./lib.js');

module.exports = [
  {
    name: 'example: a level played to its win, and what the player owns after it',
    async run(t) {
      const page = await t.phone({ state: { level: 5, coins: 100, econV: 2 } });      // (econV: without it the game takes this for a save from before the coins of today, and counts them again)
      await startLevel(page, 5);
      t.ok(await solve(page), 'the level can be won');
      await page.waitForFunction(() => S.level === 6, null, { timeout: 8000 });
      t.ok((await page.evaluate(() => S.coins)) >= 100, 'a win never costs coins');
      t.eq(page.errors, [], 'no errors');
    },
  },
  {
    name: 'example: a button on home opens its pop-up',
    async run(t) {
      const page = await t.phone({ size: [392, 785], locale: 'en-GB' });
      await click(page, '#btnSettings');
      await page.waitForFunction(() => !document.querySelector('#modal').classList.contains('hidden'));
      t.ok((await modal(page)).buttons.length > 0, 'the pop-up has buttons');
      t.eq(page.errors, [], 'no errors');
    },
  },
  {
    name: 'example: what goes to the database when a heart is sent',
    async run(t) {
      const db = new FakeDB({ scores: { pMama: { name: 'Mama', points: 50 } } });
      const page = await t.phone({ db, state: { pid: 'pDaan', name: 'Daan' }, init: () => { window.__familyLaunch = true; } });
      db.log.length = 0;
      t.ok(await page.evaluate(() => doSendHeart('pMama', 'Mama', null, '', false)), 'the heart is sent');
      const sent = db.log.filter(e => e.m !== 'GET' && JSON.stringify([e.p, e.body]).includes('hearts/pMama'));
      t.ok(sent.length === 1, 'one write, to the hearts of Mama', db.log.map(e => `${e.m} ${e.p}`));
      t.eq(page.errors, [], 'no errors');
    },
  },
];
