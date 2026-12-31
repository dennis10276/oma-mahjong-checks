#!/usr/bin/env node
/* Runs the tests for Oma's Mahjong.

     node tests/run.js              all offline tests (a fake database, nothing is sent anywhere)
     node tests/run.js rescue       only tests whose name (or file name) contains "rescue"; several words: tests with any of them
     node tests/run.js --online     also the tests against the real database (test- players only,
                                    cleaned up afterwards)
     JOBS=1 node tests/run.js       one test at a time (default: 3 at once, each in its own browser tab)
     SHARD=2/4 node tests/run.js    only the second of four equal parts (the workflow "Tests" runs the parts side by side)
     RETRY=0 node tests/run.js      no second try for a failed test (see below)
     FULL=1 node tests/run.js       every line on the screen, as on GitHub. Otherwise the screen gets only what is wrong and
                                    one line with the totals; that line names the file that has everything
     node tests/run.js --github rescue   the public tests as GitHub has them: only what goes to the checks repo, the game
                                    shrunk, a browser without internet (it takes about a minute to build)

   A failed test gets ONE second try at the end, alone (nothing else running). Passing alone means it failed on the
   load of the other tests, not on a bug: it counts as passed but is listed as FLAKY, with its first failure, so it can
   be fixed (a fixed wait that should wait for a state). A test that fails twice fails the run.

   A test that only computes (`cpu: true`) runs in a process of its own (the part "workers" below), so that JOBS of them use
   as many cores; they go first, before the tests with a browser.

   Needs Node and Playwright with Chromium (set CHROME=/path/to/chrome if it is not found). */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const WORKER = process.env.OMA_TEST_WORKER || '';   // in a worker: the temporary folder of the run that started it
// a public test reads the game's files shrunk, as on GitHub (shrunk.js; not in the checks repo, where they are shrunk already)
const SHRUNK = path.join(__dirname, 'shrunk.js'), shrunk = fs.existsSync(SHRUNK) ? require(SHRUNK) : null;
// the code check goes with every run, whatever the filter, so that nobody has to think of it (code_check.js, a second; not in the checks repo)
const CODE = path.join(__dirname, 'code_check.js'), codeCheck = !WORKER && fs.existsSync(CODE) ? require(CODE) : null;
// Everything the tests (and their browsers) put in the temporary folder goes in one folder, and that one goes when the run
// ends: on 22 Dec 2026 the owner's PC held 3,900 of them.
// The whole output of a run, kept outside that folder for two days; a run started by a test or by --github uses the same place.
const LOGS = process.env.TEST_LOGS = process.env.TEST_LOGS || path.join(os.tmpdir(), 'oma-test-logs');
const ENV = { ...process.env };   // as it was: shrunk.js of a worker must find the same kept files
const TMP = fs.mkdtempSync(path.join(WORKER || os.tmpdir(), 'oma-tests-'));
process.env.TEMP = process.env.TMP = process.env.TMPDIR = TMP;
process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { } });
if (process.argv.includes('--github')) process.exit(require(path.join(__dirname, 'github.js'))(TMP));
// All tests with a browser share this one process. A child program started with execFileSync / execSync / spawnSync stops it: nothing in
// the tests beside it moves on, while the time limits of their waits (8 s) run out. On 21 Dec 2026 two tests that built the
// whole game that way (15 to 20 s) made t_offline and t_site_family fail in most GitHub runs. So such a build is refused,
// on a fast and a slow machine alike (use webBuild in web_build.js), and anything else that keeps the process busy for
// long is named at the end; only named, because how long it takes depends on the machine. Await promisify(execFile)
// instead, or give a test that computes in this process `cpu: true`: it then runs in a worker and may block.
const FROZE_MS = 3000, froze = [], names = new Map();   // names: the tests running now
let blocker = '', beat = Date.now();
const cp = require('child_process');
// Windows has no command `python3` (only a shortcut to the Store), there it is `python`; and Python writes UTF-8 only when told
if (process.platform === 'win32') {
  process.env.PYTHONUTF8 = '1';
  const win = f => (cmd, ...a) => f(cmd === 'python3' ? 'python' : cmd, ...a), { execFile, execFileSync, spawnSync } = cp;
  cp.execFileSync = win(execFileSync); cp.spawnSync = win(spawnSync);
  cp.execFile = Object.assign(win(execFile), { [require('util').promisify.custom]: win(require('util').promisify(execFile)) });
}
for (const name of ['execFileSync', 'execSync', 'spawnSync']) {
  const real = cp[name];
  cp[name] = (...a) => {
    if (WORKER) return real(...a);
    const at = (/\bt_\w+\.js:\d+/.exec(new Error().stack) || ['a test'])[0], what = [a[0]].concat(Array.isArray(a[1]) ? a[1] : []).join(' ');
    if (/release\.py\b.*--web-only/.test(what)) throw new Error(`${at} builds the whole game with ${name}, which freezes every test beside it: use webBuild (web_build.js)`);
    const s = Date.now();
    try { return real(...a); } finally { if (Date.now() - s >= FROZE_MS) blocker = at; }
  };
}
setInterval(() => {
  const ms = Date.now() - beat - 250;
  if (ms >= FROZE_MS && !WORKER && names.size > 1) froze.push(`${blocker || 'one of these tests: ' + [...names.values()].join(' / ')} froze the whole run for ${(ms / 1000).toFixed(1)} s`);
  blocker = ''; beat = Date.now();
}, 250).unref();
const lib = require('./lib');

const args = process.argv.slice(2);
const online = args.includes('--online');
const filters = args.filter(a => !a.startsWith('--'));
const JOBS = Math.max(1, +process.env.JOBS || 3);
const RETRY = process.env.RETRY !== '0';
const GH = !!process.env.GITHUB_ACTIONS;

// GitHub's workflow reads this output (tests.yml), so there everything is printed. Elsewhere a thread reads it, and pays for
// every line: what passed goes only to the log, and a failure longer than 400 signs is cut on the screen.
const FULL = GH || !!process.env.FULL, LOG = FULL || WORKER ? '' : path.join(LOGS, `${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}-${process.pid}.txt`);
if (LOG) try {
  fs.mkdirSync(LOGS, { recursive: true });
  for (const f of fs.readdirSync(LOGS)) if (/^\d{4}-.*\.txt$/.test(f) && Date.now() - fs.statSync(path.join(LOGS, f)).mtimeMs > 2 * 864e5) fs.rmSync(path.join(LOGS, f), { force: true });
} catch (e) { }
const note = text => { if (LOG) try { fs.appendFileSync(LOG, text + '\n'); } catch (e) { } };   // (a full disk is no failed test)
const cut = line => FULL || line.length <= 400 ? line : line.slice(0, 400) + ' … (the rest is in the log)';
const say = text => { note(text); console.log(text.split('\n').map(cut).join('\n')); };
const passed = text => FULL ? console.log(text) : note(text);

// TEST_SET=private | public: only the test files that stay with the private source, or only those that also run in
// the public checks repo (tests/checks_set.js). In the checks repo itself the private files are simply not there.
const SET = process.env.TEST_SET || '';
const inSet = SET ? new Set(require('./checks_set').split(__dirname)[SET] || []) : null;
if (SET && !['private', 'public'].includes(SET)) { console.error('TEST_SET must be private or public'); process.exit(2); }
const load = f => [].concat(require(path.join(__dirname, f))).map(t => ({ ...t, file: f }));
const tests = [];
if (!WORKER) for (const f of fs.readdirSync(__dirname).filter(f => /^t_.*\.js$/.test(f) && (!inSet || inSet.has(f))).sort()) {
  tests.push(...load(f));
}
// (in every run, also of one test: the public parts are split by name and stop at this, long after the join that brought it)
const dup = tests.filter((t, k) => tests.findIndex(x => x.name === t.name) !== k);
if (dup.length) { console.log('Two tests share a name (the parts are split by name): ' + dup.map(t => `${t.name} [${t.file}]`).join(' | ')); process.exit(1); }
let todo = tests.filter(t => (!filters.length || filters.some(f => t.name.toLowerCase().includes(f.toLowerCase()) || t.file.includes(f))) && (!t.online || online));

// seconds per test from an earlier run; a test not in it counts 3 s
let secs = {}; try { secs = JSON.parse(fs.readFileSync(path.join(__dirname, 'timings.json'), 'utf8')); } catch (e) { }
const cost = t => secs[t.name] ?? 3, longest = (a, b) => cost(b) - cost(a) || (a.name < b.name ? -1 : 1);

// SHARD=i/n: split the tests into n parts of about equal time, longest first, each into the part with the least time so far. Every part gets the same
// split, so the n parts together are exactly the whole suite.
const shard = /^(\d+)\/(\d+)$/.exec(process.env.SHARD || '');
if (shard) {
  const [i, n] = [+shard[1], +shard[2]];
  const parts = Array.from({ length: n }, () => ({ s: 0, names: new Set() }));
  for (const t of [...todo].sort(longest)) {
    const p = parts.reduce((m, x) => x.s < m.s ? x : m); p.s += cost(t); p.names.add(t.name);
  }
  todo = todo.filter(t => parts[i - 1].names.has(t.name));
  say(`part ${i} of ${n}: ${todo.length} tests, about ${Math.round(parts[i - 1].s)} s of test time`);
}

// An error nobody awaits (a page.route handler whose request failed after its test moved on) must not take the whole run
// down (2026-12-20, "route.fetch: Timeout" on the slower PC runner): it is a failure of every test running when it came,
// which then gets its second try alone; one that comes between tests fails the run.
const running = new Set(), stray = [];
process.on('unhandledRejection', e => {
  const msg = 'stray error while it ran: ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' | ') : String(e));
  if (running.size) for (const fails of running) fails.push(msg); else if (WORKER) process.send({ stray: msg }); else stray.push(msg);
});

// A browser that stops answering must not hold the whole run (25 Dec 2026: one test stood still on GitHub until the run was
// stopped, with no word on which one): over the limit it is a failure by name, and gets its second try. The longest takes a minute.
const LIMIT_S = +process.env.TEST_LIMIT_S || 240;
const within = (work, s, what) => { let id; return Promise.race([work, new Promise((_, no) => { id = setTimeout(() => no(new Error(what)), s * 1000); })]).finally(() => clearTimeout(id)); };

async function runHere(test) {
  const fails = [], pages = [];
  running.add(fails); names.set(fails, test.name);
  const t = {
    ok(cond, msg, detail) { if (!cond) fails.push(msg + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')); return !!cond; },
    eq(a, b, msg) { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails.push(`${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); return ok; },
    async phone(opts) { if (WORKER) throw new Error('a test with cpu: true has no browser'); const p = await lib.phone(opts); pages.push(p); return p; },
    log: (...a) => { if (process.env.VERBOSE) console.log('   ', ...a); },
  };
  const s = Date.now();
  try {
    // what a test computes before it waits for anything stops the tests beside it: then this is the one to name
    const run = test.run(t, lib); if (!blocker && Date.now() - s >= FROZE_MS) blocker = `"${test.name}" (it computes: cpu: true)`;
    await within(run, LIMIT_S, `no end after ${LIMIT_S} s`);
  }
  catch (e) { fails.push('crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
  for (const p of pages) {
    if (!test.allowErrors && p.errors.length) fails.push('errors on the page: ' + p.errors.slice(0, 3).join(' | '));
    try { await within(p.ctx.close(), 20, 'close'); } catch (e) { }
  }
  await new Promise(r => setTimeout(r, 1));   // what a test computes without waiting would otherwise run on into the next one, while a browser test beside them waits
  running.delete(fails); names.delete(fails);
  return { fails, secs: (Date.now() - s) / 1000 };
}

// Workers: a test that only computes keeps its process busy for up to a minute. So each goes to a copy of this program that
// loads only the test files it gets and hands back what was wrong. One that dies or never ends is a failure by name.
const cpu = t => t.file === 't_layouts.js' || t.cpu === true;
const free = [], CRASH_S = LIMIT_S * 1.25;
function runInWorker(test) {
  const w = free.pop() || cp.fork(__filename, args, { env: { ...ENV, TEST_LOGS: LOGS, OMA_TEST_WORKER: TMP } }), s = Date.now();
  return new Promise(done => {
    let why = '';
    const end = result => { clearTimeout(id); w.removeAllListeners(); done(result); };
    const id = setTimeout(() => { why = `no end after ${CRASH_S} s`; w.kill('SIGKILL'); }, CRASH_S * 1000);
    const died = what => end({ fails: ['crashed: ' + (why || what)], secs: (Date.now() - s) / 1000 });
    w.on('message', m => { if (m.stray) return stray.push(m.stray); free.push(w); end(m); });
    w.on('exit', (code, signal) => died(`its process stopped (${signal || 'code ' + code})`));
    w.on('error', e => died(e.message));
    w.send({ file: test.file, name: test.name }, () => { });   // (a worker that is gone already says so with 'exit')
  });
}

async function runOne(test, before) {   // before: the failures of its first try
  const { fails, secs } = await (cpu(test) ? runInWorker(test) : runHere(test));
  (fails.length ? say : passed)(`${fails.length ? '✗ FAIL' : '✓ ok  '}  ${test.name}  (${secs.toFixed(1)}s)`);
  if (!FULL && before && JSON.stringify(fails) === JSON.stringify(before)) say('         the same as the first time');
  else for (const f of fails) say('         ' + f);
  return { name: test.name, file: test.file, fails, secs };
}

if (WORKER) {
  process.on('disconnect', () => process.exit(0));
  process.on('message', async m => process.send(await runHere(load(m.file).find(t => t.name === m.name))));
} else (async () => {
  if (shrunk) await shrunk.warm([...new Set(todo.map(t => t.file))]);
  await lib.setup();
  const t0 = Date.now(), results = [];
  const caught = codeCheck ? codeCheck() : [];
  const pool = async (list, jobs = JOBS) => Promise.all(Array.from({ length: Math.min(jobs, list.length) }, async () => {
    while (list.length) results.push(await runOne(list.shift()));
  }));
  // the tests that only compute go first, on their own, one per core, so they never hold up a phone page of another test
  await pool(todo.filter(cpu).sort(longest), Math.min(JOBS, os.cpus().length));
  for (const w of free.splice(0)) w.disconnect();
  // then the tests that keep a browser tab busy for minutes (t.heavy: the golden boards), a few at a time: they would
  // slow down the timing of ordinary tests, but they do not mind each other much
  await pool(todo.filter(t => !cpu(t) && t.heavy).sort(longest));
  // the rest a few at the same time: most of a test is waiting for animations and timers. Longest first: one of three
  // minutes that begins last keeps the whole part waiting for it alone
  await pool(todo.filter(t => !cpu(t) && !t.heavy).sort(longest));

  // a second try, alone, for every failed test
  const flaky = [];
  let bad = results.filter(r => r.fails.length);
  if (RETRY && bad.length && bad.length <= 15) {
    say(`\n${bad.length} failed: each gets a second try on its own`);
    for (const r of bad) {
      const again = await runOne(todo.find(t => t.name === r.name), r.fails);
      if (!again.fails.length) { flaky.push(r); r.flaky = true; }
      else r.fails = again.fails;
    }
    bad = bad.filter(r => !r.flaky);
  } else if (RETRY && bad.length > 15) say(`\n${bad.length} failed: too many to be load, no second tries`);
  try { await within(lib.teardown(), 30, 'the browser did not close'); } catch (e) { say(e.message); }

  // the times of what passed at once are added to the file; only a run that knows every test may drop the names that are gone
  if (process.env.TIMINGS_OUT) {
    const file = process.env.TIMINGS_OUT, known = new Set(tests.map(t => t.name));
    let was = {}; try { was = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { }
    const all = { ...was, ...Object.fromEntries(results.filter(r => !r.fails.length && !r.flaky).map(r => [r.name, +r.secs.toFixed(1)])) };
    fs.writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(all).filter(([name]) => inSet || known.has(name))), null, 1) + '\n');
  }
  if (flaky.length) {
    say('\nFLAKY (failed with other tests running, passed alone; counted as passed, please fix the wait):');
    for (const r of flaky) {
      say(`  ⚠ ${r.name}  [${r.file}]\n      first try: ${r.fails[0]}`);
      if (GH) console.log(`::warning file=source/tests/${r.file}::FLAKY ${r.name}: ${r.fails[0]}`.replace(/\n/g, ' '));
    }
  }
  if (froze.length) say('\nFROZE (the tests beside it could not move on; see the top of run.js):\n' + froze.map(m => '  ⚠ ' + m).join('\n'));
  if (GH) for (const m of froze) console.log('::warning::' + m);
  if (stray.length) say('\nStray errors between tests:\n' + stray.map(m => '  ' + m).join('\n'));
  if (bad.length) say('\nFailed:\n' + bad.map(r => '  ✗ ' + r.name).join('\n'));
  if (caught.length) say('\nThe code check (node source/tools/lint.js) found an old bug again:\n' + caught.join('\n'));
  say(`${FULL || bad.length ? '\n' : ''}${results.length - bad.length}/${results.length} tests passed${flaky.length ? ` (${flaky.length} only on a second try)` : ''} in ${Math.round((Date.now() - t0) / 1000)}s` + (online ? '' : FULL ? ' (offline; add --online for the real-database tests)' : ' (offline)') + (LOG ? '; everything: ' + LOG.replace(/\\/g, '/') : ''));
  process.exit(bad.length || stray.length || caught.length ? 1 : 0);
})().catch(e => { say('\nThe test run itself broke (nothing counts as passed): ' + (e && e.stack || e)); process.exit(1); });
