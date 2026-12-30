'use strict';

module.exports = [
  {
    name: 'level gate: the Steep Route opens through 400, with 401 on hold. Sunny and Daily stay available',
    async run(t, { click }) {
      const p = await t.phone({ state: { level: 401, sun: { level: 401 }, lang: 'en', theme: 'sunflower', bg: 'sunfield' } });
      await p.evaluate(() => show('home'));
      t.ok((await p.locator('#playLabel').textContent()).includes('🔒'), 'Steep shows the lock on Home at 401');
      t.ok(!(await p.locator('#routeLabel').textContent()).includes('🔒'), 'Sunny at 401 has no lock on Home');
      await click(p, '#btnPlay');
      t.eq(await p.evaluate(() => [curScreen, levelsSun, G?.key ?? null]), ['levels', false, null], 'Steep opens its level picker');
      const pickerStatus = () => p.evaluate(() => [349, 350, 399, 400, 401, 402].map(level => $('#levelGrid').children[level - 1].disabled));
      t.eq(await pickerStatus(), [false, false, false, false, true, true], 'Steep picker opens up to and including 400');
      for (const level of [401, 402]) {
        const result = await p.evaluate(level => {
          const key = 'L' + level;
          const saved = JSON.stringify({ v: CUR_V, key });
          localStorage.setItem(CUR, saved);
          const previous = G;
          startRoute(Routes.steep, level);
          return [curScreen, G === previous, S.att[key] || 0, localStorage.getItem(CUR) === saved];
        }, level);
        t.eq(result, ['levels', true, 0, true], 'held level cannot start or resume: ' + level);
      }
      if (!t.ok(await p.evaluate(() => !levelBlocked(400)), 'Steep 400 is open')) return;
      await p.locator('#levelGrid').locator('button').nth(399).click();
      await p.waitForFunction(() => curScreen === 'game' && G?.key === 'L400');
      t.eq(await p.evaluate(() => [G.tiles.length, G.clock?.n, G.tiles.filter(tile => tile.face === JOKER).length]),
        [96, 23, 1], 'level 400 loads its authored board with the live Joker');
      t.eq(await p.evaluate(() => { begin({ mode: 'level', level: 401 }, true); return [curScreen, G?.key]; }), ['levels', 'L400'], 'restart respects the hold');
      await click(p, '#lvRoute [data-sun="1"]');
      t.eq(await pickerStatus(), [false, false, false, false, false, true], 'Sunny picker only limits access by progress');
      t.eq(await p.evaluate(() => $('#levelHold').hidden), true, 'no hold message on the Sunny picker');
      await p.evaluate(() => startRoute(Routes.sunny, 401));
      await p.waitForFunction(() => curScreen === 'game' && G?.key === 'Z401');
      await p.evaluate(() => startDaily('2026-10-07'));
      t.eq(await p.evaluate(() => [curScreen, G.mode, S.level, Routes.sunny.level]), ['game', 'daily', 401, 401], 'Daily works and both route levels are preserved');
    },
  },
  {
    name: 'level gate: winning Steep 400 records the win and Next stops at the 401 hold',
    async run(t, { click }) {
      const p = await t.phone({
        state: { level: 400, lang: 'en', theme: 'sunflower', bg: 'sunfield' },
        tune: { RULES: { autoFinish: { fromLevel: 1000 } } },
      });
      // A way that wins the board of 27 December 2026, with the Joker and the face-down tiles. Another board for 400 needs other taps.
      const taps = [
        44, 74, 51, 72, 6, 53, 62, 49, 68, 58, 70, 69, 25, 45, 47, 26, 7, 60, 64, 31, 38, 73,
        37, 17, 52, 10, 94, 54, 83, 30, 66, 67, 57, 20, 81, 43, 82, 0, 0, 1, 15, 59, 65, 2,
        84, 71, 87, 93, 3, 90, 92, 79, 78, 75, 63, 4, 77, 61, 89, 14, 36, 18, 50, 5, 40, 95,
        39, 91, 42, 76, 21, 29, 41, 22, 35, 24, 13, 12, 56, 55, 46, 32, 48, 88, 11, 85, 27, 8,
        16, 34, 33, 80, 86, 19, 9, 23, 28,
      ];
      await p.clock.install();
      await p.evaluate(() => startRoute(Routes.steep, 400));
      for (const i of taps) {
        await p.evaluate(i => onTap(i), i);
        await p.clock.runFor(280);
      }
      await p.clock.runFor(1700);
      t.eq(await p.evaluate(() => [S.level, Routes.steep.stars(400), S.stats.jokers]), [401, 3, 1],
        'the route wins with three stars and uses the Joker');
      await click(p, '#wNext');
      await p.clock.runFor(2600);
      if (await p.locator('#trOk').isVisible()) await click(p, '#trOk');
      await p.waitForFunction(() => curScreen === 'levels');
      t.eq(await p.evaluate(() => [curScreen, levelsSun, $('#levelGrid').children[400].disabled, S.att.L401 || 0]),
        ['levels', false, true, 0], 'Next shows the hold and starts no try for level 401');
    },
  },
  {
    name: 'level gate: the 350–400 release retires the old live hold, including its offline cache',
    async run(t, { FakeDB }) {
      const tOld = 1797433114130;
      const path = 'plays/cfg-global';
      const db = new FakeDB({ plays: { 'cfg-global': { a: { k: 'cfg', t: tOld, blockedFrom: 350, m0: 'Old 350 hold' } } } });
      const p = await t.phone({ db, state: { level: 350 } });
      const gate = () => p.evaluate(() => [blockedFrom(), [350, 400, 401].map(n => levelBlocked(n)), blockedMessage()]);
      const open = await p.evaluate(() => tx('levelsOnHold', 401));
      await p.evaluate(() => loadCfg());
      t.eq(await gate(), [401, [false, false, true], open], 'the retired live override and its custom message give way to the new hold');

      await p.evaluate(t => localStorage.setItem('omamj.levelLock', JSON.stringify({ from: 350, message: 'Old 350 hold', t })), tOld);
      const query = '**/plays/cfg-global.json*';
      await p.ctx.route(query, r => r.abort());
      await p.reload();
      await p.waitForFunction(() => window.__mjReady === true);
      t.eq(await gate(), [401, [false, false, true], open], 'an upgraded offline phone also retires the cached 350 hold');

      await p.ctx.unroute(query);
      await p.evaluate(() => show('home'));
      t.ok(!(await p.locator('#playLabel').textContent()).includes('🔒'), 'Home shows level 350 as open');
      db.set(path + '/b', { k: 'cfg', t: tOld + 1, blockedFrom: 350, m0: 'Old 350 hold' });
      await p.evaluate(() => loadCfg());
      t.eq(await gate(), [350, [true, true, true], 'Old 350 hold'], 'a newer dashboard setting can hold the same level again');
      t.ok((await p.locator('#playLabel').textContent()).includes('🔒'), 'Home refreshes even if the new hold uses the same message');

      await p.addScriptTag({ path: require('node:path').join(__dirname, '../site/dash/level-lock.js') });
      const dashboardGate = event => p.evaluate(event => {
        window.events = () => [event];
        const { hasRemote, effectiveFrom, msg } = LevelLock.state();
        return [hasRemote, effectiveFrom, msg];
      }, event);
      const event = { k: 'cfg', t: tOld, blockedFrom: 350, m0: 'Old 350 hold' };
      t.eq(await dashboardGate(event), [false, 401, ''], 'the dashboard shows the new default for the retired hold');
      t.eq(await dashboardGate({ ...event, t: tOld + 1 }), [true, 350, 'Old 350 hold'], 'the dashboard still shows a later override');
    },
  },
  {
    name: 'level gate: the dashboard moves the steep boundary (not the sunny one), updates its message and remembers an explicit unlock offline',
    async run(t, { FakeDB, click, startLevel }) {
      const path = 'plays/cfg-global';
      const db = new FakeDB({ plays: { 'cfg-global': { a: { k: 'cfg', t: 1, blockedFrom: 348, m0: 'On hold ', m1: '<temporarily>', m2: ' 🔒' } } } });
      const p = await t.phone({ db, state: { level: 350, sun: { level: 350 }, lang: 'en' } });
      await p.evaluate(() => loadCfg());
      t.eq(await p.evaluate(() => [levelBlocked(347), levelBlocked(348), levelBlocked(348, true)]), [false, true, false], 'the steep route uses the live boundary, the sunny route none');
      await click(p, '#btnPlay');
      t.eq(await p.locator('#toast').textContent(), 'On hold <temporarily> 🔒', 'message parts reconnect as plain text in the toast');
      t.eq(await p.locator('#levelHold').textContent(), 'On hold <temporarily> 🔒', 'the levels picker keeps the custom message visible');
      await click(p, '#lvRoute [data-sun="1"]');
      t.eq(await p.evaluate(() => [levelsSun, $('#levelGrid').children[346].disabled, $('#levelGrid').children[347].disabled, $('#levelHold').hidden]), [true, false, false, true], 'the Sunny picker has no boundary and no hold message');
      await click(p, '#lvRoute [data-sun=""]');
      db.set(path + '/b', { k: 'cfg', t: 2, blockedFrom: 349, m0: 'Please wait', m1: '', m2: '' });
      await p.evaluate(() => loadCfg());
      t.eq(await p.locator('#levelHold').textContent(), 'Please wait', 'a shorter message replaces every old segment');
      db.set(path + '/c', { k: 'cfg', t: 3, blockedFrom: 0, m0: '', m1: '', m2: '' });
      await p.evaluate(() => loadCfg());
      t.eq(await p.locator('#levelHold').isVisible(), false, 'unlock hides the message');
      await p.ctx.route('**/plays/cfg-global.json*', r => r.abort());
      await p.reload();
      await p.waitForFunction(() => window.__mjReady === true);
      await startLevel(p, 401);
      t.eq(await p.evaluate(() => G.key), 'L401', 'the explicit unlock survives a reload with no dashboard connection');
    },
  },
  {
    name: 'level gate: clearing the temporary hold makes level 401 playable again',
    async run(t, { startLevel }) {
      const p = await t.phone({ state: { level: 401 }, tune: { RULES: { levels: { blockedFrom: null } } } });
      await startLevel(p, 401);
      t.eq(await p.evaluate(() => [curScreen, G.level]), ['game', 401], 'level 401 starts after reopening');
    },
  },
];
