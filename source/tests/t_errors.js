/* Errors on a player's phone reach the dashboard: also a failure in code that waits (for the server, say) and that nobody
   caught. Until 22 Dec 2026 only the 'error' event was logged, so families, passes and sign-in could fail in silence.
   With line and column, at most 5 per session, nothing personal, and no internet is not an error. */
'use strict';

const path = require('path');
const errs = (p, pid) => p.db.plays(pid).filter(e => e.k === 'err');
const waitErrs = async (p, pid, n, sleep) => { for (let i = 0; i < 60 && errs(p, pid).length < n; i++) await sleep(100); return errs(p, pid); };
// code that runs as one of the game's own files, and fails while it waits
const failIn = (p, file, code) => p.evaluate(([file, code]) => { const s = document.createElement('script'); s.text = `(async () => { await 1; ${code} })();\n//# sourceURL=${location.origin}/v/9.9/js/${file}`; document.body.appendChild(s); }, [file, code]);

module.exports = [
  {
    allowErrors: true,   // (these tests throw on purpose)
    name: 'errors: a failure in waiting code that nobody caught is logged, with file, line and column',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 5, name: 'Greta', pid: 'test-err' } });
      await failIn(p, 'features/shop/screen.js', 'null.foo;');
      let ev = await waitErrs(p, 'test-err', 1, sleep);
      t.eq(ev.map(e => [e.msg, e.w, e.lv, e.scr]), [["read 'foo' of null", 'features/shop/screen.js:1:30', 5, 'home']], 'the failure, its place (with the folder: more files are called screen.js), level and screen');
      await p.evaluate(() => { Promise.reject('no error object'); });
      ev = await waitErrs(p, 'test-err', 2, sleep);
      t.eq([ev[1]?.msg, ev[1]?.w], ['no error object', 'promise'], 'a failure without a place still arrives');
      await p.evaluate(() => { const s = document.createElement('script'); s.text = 'throw new Error("plain")\n//# sourceURL=js/board.js'; document.body.appendChild(s); });
      ev = await waitErrs(p, 'test-err', 3, sleep);
      t.ok(/plain/.test(ev[2]?.msg) && /^board\.js:1:\d+$/.test(ev[2]?.w), 'an ordinary error has its column too', ev[2]);
      await p.evaluate(() => { for (let i = 0; i < 10; i++) Promise.reject(new Error('again ' + i)); });
      await waitErrs(p, 'test-err', 5, sleep); await sleep(500);
      t.eq(errs(p, 'test-err').length, 5, 'at most 5 per session, both kinds together');
    },
  },
  {
    allowErrors: true,
    name: 'errors: no internet is not an error, and does not use up the 5',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 5, name: 'Greta', pid: 'test-err' } });
      await p.evaluate(() => {
        fetch('http://127.0.0.1:9/nobody');                                   // the browser's real "no connection"
        const c = new AbortController(); fetch('/slow', { signal: c.signal }); c.abort();   // given up after waiting too long
        for (const m of ['Load failed', 'The network connection was lost.', 'The Internet connection appears to be offline.', 'NetworkError when attempting to fetch resource.', 'The request timed out.']) Promise.reject(new TypeError(m));   // Safari, Firefox
      });
      await sleep(500);
      await failIn(p, 'board.js', 'null.foo;');
      const ev = await waitErrs(p, 'test-err', 1, sleep);
      t.eq(ev.map(e => e.w), ['board.js:1:30'], 'only the real mistake');
    },
  },
  {
    name: 'errors: nothing personal in the message (names, codes, ids, addresses)',
    async run(t) {
      const p = await t.phone({ state: { level: 5, name: 'Oma Greta', pid: 'test-err' } });
      const texts = [
        ['no place for Greta here', 'no place for # here'],
        [`Unexpected token 'x', "{"name":"Wies","c":1}"... is not valid JSON`, `Unexpected token 'x', "#"... is not valid JSON`],
        ['JSON Parse error: Unexpected identifier "Wies', 'JSON Parse error: Unexpected identifier "#"'],
        ['family K7PQ2MXA or KPQRMXAB is full', 'family # or # is full'],
        ['refused circles/cmjgx2k1abcde/members/pmjgx2k1zzz9', 'refused circles/#/members/#'],
        ['GET https://x.firebasedatabase.app/a.json?auth=secret failed', 'GET url failed'],
        ['mail to wies@example.com failed', 'mail to # failed'],
        ["undefined is not an object (evaluating 'c.members')", "undefined is not an object (evaluating 'c.members')"],
        ['test: tray could not be drawn', 'test: tray could not be drawn'],
      ];
      for (const [raw, clean] of texts) t.eq(await p.evaluate(m => errText(new Error(m)), raw), clean, 'cleaned');
      t.eq(await p.evaluate(() => [errText(undefined), errText({ message: 'x' }), errText(0)]), ['undefined', 'x', '0'], 'anything can be thrown');
    },
  },
  {
    allowErrors: true,
    name: 'errors: in the app too, where the downloaded scripts are loose texts, an error says which file',
    async run(t, lib) {
      // the app starts the bundle it downloaded before; one of its files gets a function that fails while it waits
      const b = lib.buildBundle('9999.0'), i = b.js.findIndex(x => /sourceURL=js\/features\/rewards\/gift\.js\s*$/.test(x));
      if (!t.ok(i >= 0, 'every script in the bundle carries its name')) return;
      b.js[i] = b.js[i].replace(/(?=\n\/\/# sourceURL)/, '\nasync function testFails() { await 1; null.foo; }');
      const p = await t.phone({ url: 'file://' + path.join(lib.WWW, 'index.html'), clock: false, state: { level: 5, name: 'Greta', pid: 'test-err' },
        init: code => { if (/index\.html$/.test(location.pathname)) localStorage.setItem('omamj.code', code); }, initArg: JSON.stringify(b) });
      t.eq(await p.evaluate(() => { testFails(); return window.__mjCode; }), '9999.0', 'the downloaded version runs');
      const ev = await waitErrs(p, 'test-err', 1, lib.sleep);
      t.ok(ev.some(e => /^features\/rewards\/gift\.js:\d+:\d+$/.test(e.w)), 'the file of the bundle script', ev.map(e => [e.msg, e.w]));
    },
  },
];
