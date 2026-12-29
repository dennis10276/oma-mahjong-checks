/* Self-update of the Android app: new game files arrive without reinstalling. */
'use strict';
const path = require('path');
const json = (body) => r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
const noNews = [['**/version.json*', r => r.fulfill({ status: 404, body: '' })]];   // nothing to download

module.exports = [
  {
    name: 'update: an old 1.5 app and the current app both move to a newer version',
    async run(t, { WWW, buildBundle, startLevel, solve, modal, sleep }) {
      const nb = buildBundle('99.1');
      t.eq(Object.keys(buildBundle('9.9')).sort(), ['body', 'css', 'js', 'v'], 'bundle shape');
      for (const [label, file] of [['1.5 app', path.join(__dirname, 'fixtures', 'app-1.5', 'index.html')], ['current app', path.join(WWW, 'index.html')]]) {
        const p = await t.phone({ url: 'file://' + file, clock: false, state: { level: 4 }, routes: [['**/version.json*', json({ v: '99.1' })], ['**/bundle.json*', json(nb)]] });
        const before = await p.evaluate(() => window.__mjCode);
        await p.waitForFunction(() => window.__mjCode === '99.1' && window.__mjReady, null, { timeout: 15000 }).catch(() => { });
        const after = await p.evaluate(() => ({ code: window.__mjCode, ver: APP_VERSION, level: __mj.S.level }));
        t.eq(after, { code: '99.1', ver: '99.1', level: 4 }, `${label} (was ${before}): updated, progress kept`);
        await startLevel(p, 4);
        t.ok(await solve(p), `${label}: a level can be played on the new version`);
        t.ok(await modal(p), `${label}: win screen`);
        await p.ctx.close();
      }
    },
  },
  {
    name: 'update: an installed 1.72 app starts the bundle of a newer version',
    async run(t, { buildBundle }) {
      // what a finished download leaves behind (omamj.code, fail unset) is seeded before the installed 1.72 page loads;
      // its boot loader then starts the bundle directly and never touches its built-in file list
      const nb = buildBundle('9.9');
      const p = await t.phone({ url: 'file://' + path.join(__dirname, 'fixtures', 'index-1.72.html'), clock: false, state: { level: 4 }, init: (code) => { if (/index-1\.72\.html$/.test(location.pathname)) localStorage.setItem('omamj.code', code); }, initArg: JSON.stringify(nb) });
      const after = await p.evaluate(() => ({ code: window.__mjCode, ready: !!window.__mjReady, ver: APP_VERSION, level: __mj.S.level }));
      t.eq(after, { code: '9.9', ready: true, ver: '9.9', level: 4 }, '1.72 app: started the stored bundle, progress kept');
      await p.ctx.close();
    },
  },
  {
    name: 'update: a broken update is thrown away and the app keeps working',
    async run(t, { WWW, buildBundle, sleep }) {
      const nb = buildBundle('99.2');
      const rules = nb.js.findIndex(c => /\bRULES\s*=\s*\{/.test(c));   // (fits the readable source and the shrunk game)
      t.ok(rules >= 0, 'the rules file is in the bundle');
      nb.js[rules] = 'throw new Error("a broken update");';   // the rules: nothing works without them
      const p = await t.phone({ url: 'file://' + path.join(WWW, 'index.html'), clock: false, state: { level: 6 }, routes: [['**/version.json*', json({ v: '99.2' })], ['**/bundle.json*', json(nb)]] });
      const built = await p.evaluate(() => window.__mjCode);
      // it downloads, switches, fails to start, and falls back within a few seconds
      await sleep(14000);
      await p.waitForFunction(() => window.__mjReady, null, { timeout: 10000 }).catch(() => { });
      const st = await p.evaluate(() => ({ code: window.__mjCode, ready: !!window.__mjReady, bad: localStorage.getItem('omamj.badv'), cached: !!localStorage.getItem('omamj.code'), level: __mj.S.level }));
      t.eq(st, { code: built, ready: true, bad: '99.2', cached: false, level: 6 }, 'back on the built-in version, bad version skipped');
    },
    allowErrors: true,   // the broken update throws on purpose
  },
  {
    name: 'update: a new version that did not start twice, the app closed each time before it could mend itself, makes room for the built-in one',
    async run(t, { WWW, buildBundle }) {
      const nb = buildBundle('99.3'), rules = nb.js.findIndex(c => /\bRULES\s*=\s*\{/.test(c));
      t.ok(rules >= 0, 'the rules file is in the bundle');
      nb.js[rules] = 'throw new Error("a broken update");';
      const p = await t.phone({ url: 'file://' + path.join(WWW, 'index.html'), clock: false, state: { level: 6 }, routes: noNews,
        // (the player is faster than the boot script's other net, which looks after five seconds)
        init: () => { const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => ms === 5000 ? 0 : later(f, ms, ...a); } });
      const built = await p.evaluate(() => window.__mjCode);
      await p.evaluate(code => localStorage.setItem('omamj.code', code), JSON.stringify({ ...nb, fail: 0 }));
      const start = async () => { await p.reload(); return p.evaluate(() => [window.__mjCode, !!window.__mjReady, localStorage.getItem('omamj.codefail')]); };
      t.eq([await start(), await start()], [['99.3', false, '99.3|1'], ['99.3', false, '99.3|2']], 'two starts of the new version that did not finish');
      await p.reload();
      await p.waitForFunction(() => window.__mjReady, null, { timeout: 10000 }).catch(() => { });
      t.eq(await p.evaluate(() => ({ code: window.__mjCode, ready: !!window.__mjReady, bad: localStorage.getItem('omamj.badv'), cached: !!localStorage.getItem('omamj.code'), level: window.__mjReady && __mj.S.level })),
        { code: built, ready: true, bad: '99.3', cached: false, level: 6 }, 'the third start is the built-in version, the broken one is not fetched again, progress kept');
    },
    allowErrors: true,   // the broken update throws on purpose
  },
  {
    name: 'update: a new version that starts well stays, however often the app is opened',
    async run(t, { WWW, buildBundle }) {
      const p = await t.phone({ url: 'file://' + path.join(WWW, 'index.html'), clock: false, state: { level: 6 }, routes: noNews });
      await p.evaluate(code => localStorage.setItem('omamj.code', code), JSON.stringify({ ...buildBundle('99.4'), fail: 0 }));
      const codes = [];
      for (let k = 0; k < 4; k++) {
        await p.reload(); await p.waitForFunction(() => window.__mjReady, null, { timeout: 10000 });
        // a good start takes its own count away, a moment after the first screen
        await p.waitForFunction(() => localStorage.getItem('omamj.codefail') === null, null, { timeout: 4000 }).catch(() => { });
        codes.push(await p.evaluate(() => window.__mjCode));
      }
      t.eq(codes, ['99.4', '99.4', '99.4', '99.4'], 'four starts, never back to the built-in version');
      t.eq(await p.evaluate(() => [localStorage.getItem('omamj.badv'), localStorage.getItem('omamj.codefail'), __mj.S.level]), [null, null, 6], 'not called broken, nothing counted, progress kept');
    },
  },
  {
    name: 'update: a screen that opens just before the switch is not thrown away',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 4 }, clock: false });
      const began = await p.evaluate(() => { window.__samePage = true; updateReady = true; const ok = applyUpdate(); openModal('<p>x</p>'); return ok; });
      t.eq(began, true, 'the switch began on a quiet home screen');
      await sleep(2000);
      const st = await p.evaluate(() => ({ same: !!window.__samePage, waits: typeof updateReady !== 'undefined' && updateReady })).catch(e => String(e));
      t.eq(st, { same: true, waits: true }, 'the pop-up stays, the update waits for the next quiet moment');
      await p.ctx.close();
    },
  },
];
