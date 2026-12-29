/* The test runner itself (tests/run.js). A request handler of a test (page.route) that fails after its test moved on
   is an error nobody awaits. On 2026-12-20, on the slower PC runner, one such "route.fetch: Timeout" took the whole
   run down: no summary, no second try, the part simply red. Such a stray error must count as a failure of the tests
   that were running when it came (they then get their second try), and the run must go on to its summary.
   And no test may freeze the others: all tests share one process, so a blocking build of the whole game (15 to 20 s) let
   the 8 s waits of the tests beside it run out (21 Dec 2026: t_offline and t_site_family, in most runs). */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { execFile } = require('child_process');

// run.js on its own in a new folder, with these test files; tmp is that run's temporary folder
async function runWith(dir, files, jobs = 1, env = { FULL: '1' }) {
  const tmp = path.join(dir, 'tmp'); fs.mkdirSync(tmp);
  fs.copyFileSync(path.join(__dirname, 'run.js'), path.join(dir, 'run.js'));
  fs.writeFileSync(path.join(dir, 'lib.js'), 'module.exports = { setup: async () => {}, teardown: async () => {} };\n');
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text);
  return new Promise(done => execFile('node', ['run.js'], { cwd: dir, encoding: 'utf8', timeout: 20000, env: { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp, RETRY: '0', JOBS: String(jobs), GITHUB_ACTIONS: '', SHARD: '', TEST_SET: '', TIMINGS_OUT: '', ...env } },
    (err, stdout, stderr) => done({ status: err ? err.code : 0, out: stdout + stderr, tmp })));
}

module.exports = [
  {
    name: 'runner: takes the newest browser on the PC, and only a real browser folder',
    async run(t) {
      const got = require('./lib').newestFirst(['chromium-999', 'ffmpeg-1011', 'chromium-1234', 'chromium_headless_shell-1300', 'chromium-1200']);
      t.eq(got.join(' '), 'chromium-1234 chromium-1200 chromium-999');
    },
  },
  {
    name: 'runner: a stray error from a request handler fails the running test, and the run still ends with its summary',
    async run(t) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-'));
      try {
        const { status, out, tmp } = await runWith(dir, { 't_a.js': `
const wait = ms => new Promise(r => setTimeout(r, ms));
module.exports = [
  { name: 'leaves a stray error', async run(t) { setTimeout(() => Promise.reject(new Error('stray boom')), 10); await wait(100); } },
  { name: 'plain', async run(t) { t.ok(true, 'fine'); require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'mess-')); } },
];
` });
        t.ok(/1\/2 tests passed/.test(out), 'the run ends with its summary', out.slice(-600));
        t.ok(/✗ FAIL\s+leaves a stray error/.test(out) && /stray boom/.test(out), 'the stray error is a failure of the test that was running', out.slice(-600));
        t.ok(/✓ ok\s+plain/.test(out), 'the other test still runs', out.slice(-600));
        t.eq(status, 1, 'and the run is red');
        t.eq(fs.readdirSync(tmp), [], 'and it leaves nothing in the temporary folder');
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    },
  },
  {
    name: 'runner: a test that never ends fails by name after its limit, and the others still run',
    async run(t) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-'));
      try {
        const { status, out } = await runWith(dir, { 't_c.js': `
module.exports = [
  { name: 'stands still', run: () => new Promise(() => setInterval(() => {}, 1000)) },
  { name: 'plain', async run(t) { t.ok(true, 'fine'); } },
];
` }, 1, { FULL: '1', TEST_LIMIT_S: '1' });
        t.ok(/✗ FAIL\s+stands still/.test(out) && /no end after 1 s/.test(out), 'the one that stands still is named', out.slice(-600));
        t.ok(/1\/2 tests passed/.test(out), 'the run ends with its summary', out.slice(-600));
        t.eq(status, 1, 'and the run is red');
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    },
  },
  {
    name: 'runner: a test that builds the whole game with a blocking call is refused by name; one that runs alone may block',
    async run(t) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-'));
      try {
        // (one argument, not a quoted file name: this test stays with the public ones, checks_set.js)
        const build = "require('child_process').spawnSync('node', ['release.py --web-only out'])";
        const { status, out } = await runWith(dir, { 't_b.js': `
const { promisify } = require('util'), cp = require('child_process');
module.exports = [
  { name: 'builds and blocks', async run(t) { ${build}; } },
  { name: 'builds alone', cpu: true, async run(t) { ${build}; } },
  { name: 'builds and waits', async run(t) { await promisify(cp.execFile)('node', ['-e', '0', 'release.py --web-only out']); } },
  { name: 'a small blocking call', async run(t) { t.ok(cp.execFileSync('node', ['-p', '6*7'], { encoding: 'utf8' }).trim() === '42', 'its answer comes back'); } },
];
` });
        t.ok(/✗ FAIL\s+builds and blocks/.test(out) && /t_b\.js:4 builds the whole game with spawnSync, which freezes every test beside it/.test(out), 'the blocking build is red and named', out.slice(-900));
        t.ok(/✓ ok\s+builds alone/.test(out) && /✓ ok\s+builds and waits/.test(out) && /✓ ok\s+a small blocking call/.test(out), 'the others pass', out.slice(-900));
        t.eq(status, 1, 'and the run is red');
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    },
  },
  {
    name: 'runner: a test that keeps the process busy for long while another waits is named at the end, and the run stays green',
    async run(t) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-'));
      try {
        const { status, out } = await runWith(dir, { 't_c.js': `
const wait = ms => new Promise(r => setTimeout(r, ms));
const busy = require('child_process').spawnSync;
module.exports = [
  { name: 'waits', async run(t) { await wait(400); await wait(400); } },
  { name: 'keeps it busy', async run(t) { busy('node', ['-e', 'setTimeout(() => {}, 3500)']); await wait(400); } },
];
` }, 2);
        t.ok(/FROZE[^\n]*\n\s+⚠ t_c\.js:6 froze the whole run for \d/.test(out), 'the call is named with its line', out.slice(-600));
        t.ok(/2\/2 tests passed/.test(out) && status === 0, 'a warning only', out.slice(-600));
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    },
  },
  {
    // (27 Dec 2026: the short tests of the level builder ran on after each other for up to a minute; two browser tests beside them needed a second try, and those were the ones named)
    name: 'runner: tests that only compute let the others in between, and one that computes for long is named itself',
    async run(t) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-')), one = (name, ms) => `{ name: '${name}', async run(t) { const s = Date.now(); while (Date.now() - s < ${ms}); } }`;
      try {
        const first = await runWith(dir, { 't_e.js': `module.exports = [ { name: 'waits', run: t => new Promise(r => { let last = Date.now(), gap = 0; const i = setInterval(() => { gap = Math.max(gap, Date.now() - last); last = Date.now(); }, 50); setTimeout(() => { clearInterval(i); t.ok(gap < 2500, 'stood still', gap); r(); }, 5200); }) }, ${[1, 2, 3, 4, 5].map(i => one('short ' + i, 900)).join()} ];` }, 2);
        t.ok(/6\/6 tests passed/.test(first.out) && !/FROZE/.test(first.out), 'the one that waits gets on in between five short ones', first.out.slice(-600));
        fs.rmSync(path.join(dir, 'tmp'), { recursive: true, force: true });
        const { out } = await runWith(dir, { 't_e.js': `module.exports = [ { name: 'waits', run: () => new Promise(r => setTimeout(r, 4500)) }, ${one('computes for long', 3600)}, ${one('after it', 1)} ];` }, 2);
        t.ok(/⚠ "computes for long" \(it computes: cpu: true\) froze the whole run/.test(out), 'the long one is named', out.slice(-600));
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    },
  },
  {
    // (Dec 2026: every thread cut this output itself with tail or grep, and now and then cut the failure off with it)
    name: 'runner: the screen gets only what is wrong and the totals, the log has everything, and a failure stays red',
    async run(t) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-')), logs = path.join(dir, 'logs');
      const good = "{ name: 'goes well', async run(t) { t.ok(true, 'fine'); } }", files = { 't_d.js': `module.exports = [ ${good},
  { name: 'goes wrong', async run(t) { t.eq(1, 2, 'the sum'); t.ok(false, 'the long one', 'x'.repeat(3000) + 'END'); } } ];` };
      const go = async (f, env) => { fs.rmSync(path.join(dir, 'tmp'), { recursive: true, force: true }); return runWith(dir, f, 1, { FULL: '', TEST_LOGS: logs, ...env }); };
      try {
        const red = await go(files, { RETRY: '1' }), log = (/everything: (\S+\.txt)/.exec(red.out) || [])[1];
        t.eq(red.status, 1, 'a failure gives exit code 1');
        t.ok(/✗ FAIL\s+goes wrong/.test(red.out) && /the sum: expected 2, got 1/.test(red.out) && /Failed:\n\s+✗ goes wrong/.test(red.out) && /\n1\/2 tests passed/.test(red.out), 'and stands on the screen with its reason', red.out.slice(0, 900));
        t.ok(!/goes well/.test(red.out) && /the rest is in the log/.test(red.out) && red.out.length < 1200, 'without what passed, and a long line cut', red.out.length);
        t.eq((red.out.match(/the sum/g) || []).length, 1, 'the second try does not repeat the same reason');
        const whole = log && fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
        t.ok(/✓ ok\s+goes well/.test(whole) && /xEND/.test(whole) && /1\/2 tests passed/.test(whole), 'the log has all of it', log);
        const old = path.join(logs, '2026-01-01T00-00-00-1.txt'); fs.writeFileSync(old, ''); fs.utimesSync(old, 1, 1);
        const green = await go({ 't_d.js': `module.exports = [ ${good} ];` });
        t.ok(green.status === 0 && /^1\/1 tests passed[^\n]*\n$/.test(green.out), 'a green run is one line', green.out);
        t.ok(!fs.existsSync(old), 'an old log goes');
        const hub = await go(files, { GITHUB_ACTIONS: 'true' });
        t.ok(hub.status === 1 && /✓ ok\s+goes well/.test(hub.out) && /xEND/.test(hub.out) && /^1\/2 tests passed/m.test(hub.out) && !/everything:/.test(hub.out), 'on GitHub everything is printed, for the workflow that reads it', hub.out.slice(-600));
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    },
  },
  {
    // (25 Dec 2026: the night check of Dutch and English was red because the page never opened, and the reason said only "Timeout")
    name: 'runner: a page that never opens names the file it still waited for',
    async run(t) {
      const lib = require('./lib'), srv = await lib.serve(lib.WWW, {}, { hang: ['/stuck.js'] });
      const html = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'runner-')), 'index.html'); fs.writeFileSync(html, '<!doctype html><script src="/stuck.js"></script>');
      try {
        let said = 'it opened';
        try { await lib.phone({ url: srv.url, openMs: 1500, routes: [[srv.url, r => r.fulfill({ path: html, contentType: 'text/html' })]] }); } catch (e) { said = e.message; }
        t.ok(/Timeout 1500ms/.test(said) && said.includes(`still waiting for 1: ${srv.url}stuck.js`), 'the file stands in the reason', said);
      } finally { srv.close(); fs.rmSync(path.dirname(html), { recursive: true, force: true }); }
    },
  },
];
