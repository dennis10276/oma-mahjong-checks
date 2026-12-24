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
async function runWith(dir, files, jobs = 1) {
  const tmp = path.join(dir, 'tmp'); fs.mkdirSync(tmp);
  fs.copyFileSync(path.join(__dirname, 'run.js'), path.join(dir, 'run.js'));
  fs.writeFileSync(path.join(dir, 'lib.js'), 'module.exports = { setup: async () => {}, teardown: async () => {} };\n');
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text);
  return new Promise(done => execFile('node', ['run.js'], { cwd: dir, encoding: 'utf8', timeout: 20000, env: { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp, RETRY: '0', JOBS: String(jobs), GITHUB_ACTIONS: '', SHARD: '', TEST_SET: '', TIMINGS_OUT: '' } },
    (err, stdout, stderr) => done({ status: err ? err.code : 0, out: stdout + stderr, tmp })));
}

module.exports = [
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
  { name: 'keeps it busy', async run(t) { await wait(100); busy('node', ['-e', 'setTimeout(() => {}, 3500)']); await wait(400); } },
];
` }, 2);
        t.ok(/FROZE[^\n]*\n\s+⚠ t_c\.js:6 froze the whole run for \d/.test(out), 'the call is named with its line', out.slice(-600));
        t.ok(/2\/2 tests passed/.test(out) && status === 0, 'a warning only', out.slice(-600));
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    },
  },
];
