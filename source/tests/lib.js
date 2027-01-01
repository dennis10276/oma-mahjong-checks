/* Test helpers for Oma's Mahjong: a small web server for www/, a fake database (so tests never
   touch the real one), and shortcuts for setting up a player and playing a level. */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const WWW = path.join(ROOT, 'www');
// CHROME, else the browser of the cloud, else the newest one playwright put on this Windows PC (none: playwright looks itself).
const PC_BROWSERS = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
// newest first, compared as numbers: as text "999" comes after "1234"
const newestFirst = names => names.filter(n => /^chromium-\d+$/.test(n)).sort((a, b) => b.slice(9) - a.slice(9));
const onPc = () => !process.env.LOCALAPPDATA || !fs.existsSync(PC_BROWSERS) ? [] : newestFirst(fs.readdirSync(PC_BROWSERS)).map(n => path.join(PC_BROWSERS, n, 'chrome-win64', 'chrome.exe'));
const CHROME = process.env.CHROME || ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', ...onPc()].find(f => fs.existsSync(f));
const TODAY = '2026-10-07';
const FIG_TOLD = require(path.join(WWW, 'js/features/shop/catalog.js')).SHOP_CATALOG.fig.filter(it => it.earnOnly || it.pass).map(it => it.id);
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const realToday = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BLANK = path.join(require('os').tmpdir(), 'omamj-blank.html');
fs.writeFileSync(BLANK, '<!doctype html><title>blank</title>');

// ---------- a static web server ----------
// It runs in its own thread: the engine tests (t_layouts) keep this process busy for many seconds,
// and a page loading in another test at that moment would otherwise time out.
// mounts: { '/play/': WWW } serves that url prefix from another folder (the dashboard loads ../play/js/rules.js)
const SERVER_CODE = `
const http = require('http'), fs = require('fs'), path = require('path'), { parentPort, workerData } = require('worker_threads');
const { dir, mounts, types, hang } = workerData;
const srv = http.createServer((req, res) => {
  if (hang.includes(req.url)) return;
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const m = Object.keys(mounts).find(pre => p.startsWith(pre));
  const base = m ? mounts[m] : dir, f = path.join(base, m ? p.slice(m.length) : p);
  if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
srv.listen(0, '127.0.0.1', () => parentPort.postMessage(srv.address().port));`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
function serve(dir, mounts = {}, { hang = [] } = {}) {
  const { Worker } = require('worker_threads');
  return new Promise(resolve => {
    const w = new Worker(SERVER_CODE, { eval: true, workerData: { dir, mounts, types: TYPES, hang } });
    w.once('message', port => resolve({ url: `http://127.0.0.1:${port}/`, close: () => w.terminate() }));
  });
}

// ---------- a fake Firebase Realtime Database (REST + a one-shot event stream) ----------
class FakeDB {
  constructor(data = {}) { this.data = JSON.parse(JSON.stringify(data)); this.log = []; this.n = 0; }
  parts(p) { return p.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean); }
  get(p) { let v = this.data; for (const k of this.parts(p)) { if (v == null || typeof v !== 'object') return null; v = v[k]; } return v === undefined ? null : v; }
  set(p, val) {
    if (val && val['.sv'] && val['.sv'].increment) val = (Number(this.get(p)) || 0) + val['.sv'].increment;   // (counted by the database itself)
    const ks = this.parts(p); if (!ks.length) { this.data = val || {}; return; }
    let o = this.data; for (const k of ks.slice(0, -1)) { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; }
    if (val === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = val;
  }
  tag(p) { return require('crypto').createHash('sha1').update(JSON.stringify(this.get(p))).digest('base64'); }   // a place's ETag, for a write "only if nobody changed it" (if-match)
  async handle(route) {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    const p = u.pathname.replace(/\.json$/, '');
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,PUT,POST,PATCH,DELETE' };
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    let body = null;
    try { body = req.postData() ? JSON.parse(req.postData()) : null; } catch (e) { }
    const entry = { m, p, body, auth: u.searchParams.get('auth') || '', shallow: !!u.searchParams.get('shallow'), from: u.searchParams.get('startAt'), to: u.searchParams.get('endAt'), by: u.searchParams.get('orderBy'), eq: u.searchParams.get('equalTo'), stream: (req.headers()['accept'] || '').includes('text/event-stream'), bytes: 0 };   // bytes: what this read sent back
    this.log.push(entry);
    // ?orderBy="$key"&startAt="-P8...": only the children whose key is that or later
    // ?orderBy="world"&equalTo=true: only the children with that value in that field
    // ?orderBy="since"&startAt=1: only the children whose number in that field is that or more; endAt: the last key that counts
    const read = () => {
      const all = this.get(p), from = entry.from && JSON.parse(entry.from), to = entry.to && JSON.parse(entry.to);
      const v = entry.eq && all && typeof all === 'object' ? Object.fromEntries(Object.entries(all).filter(([, x]) => x && x[JSON.parse(entry.by)] === JSON.parse(entry.eq))) : from && all && typeof all === 'object' ? Object.fromEntries(Object.entries(all).filter(([k, x]) => typeof from === 'number' ? x && x[JSON.parse(entry.by)] >= from : k >= from && (!to || k <= to))) : all;
      entry.bytes = JSON.stringify(v).length;
      return v;
    };
    if (entry.stream) {
      return route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'text/event-stream' }, body: `event: put\ndata: ${JSON.stringify({ path: '/', data: read() })}\n\n` });
    }
    let out = null;
    if (m === 'GET') {
      if (p.startsWith('/world/') && !this.data.world) return route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify(await this.world(p, req)) });
      out = read();
      if (u.searchParams.get('shallow') && out && typeof out === 'object') out = Object.fromEntries(Object.keys(out).map(k => [k, true]));
      entry.bytes = JSON.stringify(out).length;
    } else if (m === 'PUT' && req.headers()['if-match'] && req.headers()['if-match'] !== this.tag(p)) {
      return route.fulfill({ status: 412, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify(this.get(p)) });
    } else if (m === 'PUT') { body = FakeDB.sv(body); this.set(p, body); out = body; }
    // PATCH: every key is written on its own; a key with slashes is a deeper place (a multi-path update)
    else if (m === 'PATCH') { body = FakeDB.sv(body); for (const [k, v] of Object.entries(body || {})) this.set(p + '/' + k, v); out = body; }
    else if (m === 'POST') { const id = '-t' + String(++this.n).padStart(6, '0'); this.set(p + '/' + id, FakeDB.sv(body)); out = { name: id }; }
    else if (m === 'DELETE') { this.set(p, null); }
    const tag = req.headers()['x-firebase-etag'] ? { ETag: this.tag(p), 'Access-Control-Expose-Headers': 'ETag' } : {};
    return route.fulfill({ status: 200, headers: { ...cors, ...tag, 'Content-Type': 'application/json' }, body: JSON.stringify(out) });
  }
  // { '.sv': 'timestamp' } becomes the time now, as in Firebase
  // (one write has one time)
  static sv(v, now = Date.now()) {
    if (!v || typeof v !== 'object') return v;
    if (v['.sv'] === 'timestamp') return now;
    return Array.isArray(v) ? v.map(x => FakeDB.sv(x, now)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, FakeDB.sv(x, now)]));
  }
  /* The pages of 🌐 Iedereen, made here and not by the server's own code: this file goes to the public checks repo, the server's
     code does not (t_checks.js). t_world.js holds the two next to each other. */
  static pages(scores, now, PER = 50) {
    const KEEP = ['name', 'avatar', 'frame', 'points', 'level', 'stars', 'wk', 'wkPts', 'wkV', 'title', 'perfect', 'sun', 'fig', 'gp', 'stLv', 'zLv'];
    const day = new Date(new Date(now).toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' }) + 'T12:00:00Z');
    day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);   // the Monday of this week
    const wk = day.toISOString().slice(0, 10), at = { all: c => (Number(c.level) || 1) * 1e6 + Math.min(999999, Number(c.stars) || 0), week: c => c.wk === wk && c.wkV === 2 ? Number(c.wkPts) || 0 : 0 };
    const list = Object.entries(scores).filter(([id, c]) => c && typeof c.points === 'number' && !id.startsWith('test-') && !/^(test-.*|omajongtest)$/i.test(String(c.name || '').trim()));
    const out = { head: { t: now, n: list.length, read: Object.keys(scores).length, per: PER, wk } };
    for (const mode of ['all', 'week']) {
      const rows = list.map(([id, c]) => ({ at: at[mode](c), row: { id, ...Object.fromEntries(KEEP.filter(k => c[k] != null).map(k => [k, c[k]])) } })).sort((a, b) => b.at - a.at);
      out.head[mode] = rows.filter((r, i) => i % PER === 0).map(r => r.at);
      out[mode] = out.head[mode].map((x, i) => rows.slice(i * PER, (i + 1) * PER).map(r => r.row));
    }
    return out;
  }
  // 🌐 Iedereen as the server's clock makes it, from the scores of this moment. A test that sets world itself gets its own.
  async world(p, req) {
    if (!this.data.scores || !Object.keys(this.data.scores).length) return null;
    const now = await req.frame().evaluate(() => Date.now()).catch(() => Date.now());
    const { head, all, week } = FakeDB.pages(this.data.scores, now);
    const v = this.parts(p).slice(1).reduce((o, k) => o == null ? null : o[k], { head, all, week });
    return v === undefined ? null : v;
  }
  plays(pid) { return Object.values(this.get('plays/' + pid) || {}).sort((a, b) => a.t - b.t); }
}

// ---------- a fake Firebase Authentication (anonymous accounts) ----------
// db.auth: { signUps, refreshes, fail } — set fail = true to make Google refuse; now = the server's time (ms): the tokens then
// say when they were made, as Google's do (iat), and the game knows whether the phone's clock is right
function fakeAuth(route, db) {
  const a = db.auth = db.auth || { signUps: 0, refreshes: 0, fail: false, n: 0 };
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' };
  const req = route.request();
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  if (a.fail) return route.fulfill({ status: 503, headers: { ...cors, 'Content-Type': 'application/json' }, body: '{"error":{"message":"UNAVAILABLE"}}' });
  const json = o => route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  const made = tok => a.now ? `${tok}.${Buffer.from(JSON.stringify({ iat: Math.floor(a.now / 1000) })).toString('base64')}.x` : tok;
  // Google login (Auth.google): a fake Google ID token is a JWT whose payload has { sub, email, nonce }; a.links = { sub: uid }
  if (req.url().includes('accounts:signInWithIdp')) {
    const b = JSON.parse(req.postData() || '{}'), gt = b.pendingToken ? String(b.pendingToken).replace(/^pending-/, '') : new URLSearchParams(b.postBody || '').get('id_token') || '';
    let g = {}; try { g = JSON.parse(Buffer.from(gt.split('.')[1], 'base64url').toString()); } catch (e) { }
    a.links = a.links || {}; a.idp = (a.idp || 0) + 1;
    const bad = msg => route.fulfill({ status: 400, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ error: { message: msg } }) });
    if (!g.sub) return bad('INVALID_IDP_RESPONSE');
    const post = new URLSearchParams(b.postBody || ''), prov = post.get('providerId') || g.prov || 'google.com';
    // Sign in with Apple (t_iphone_pay.js): Apple's token holds the hash of the nonce, Firebase wants the nonce itself
    if (prov === 'apple.com' && !b.pendingToken) { if (g.nonce !== 'sha256:' + post.get('nonce')) return bad('MISSING_OR_INVALID_NONCE'); (a.nonces = a.nonces || []).push(post.get('nonce')); }
    const me = b.idToken ? String(b.idToken).replace(/^tok-/, '').replace(/-[^-]+$/, '') : '';
    if (me && a.links[g.sub] && a.links[g.sub] !== me) {
      // as Firebase does it: asked for the credential back, it answers 200 with errorMessage and no idToken (22 Dec 2026: the
      // fake answered 400 here, so a login that never worked on a new phone looked fine in the tests)
      return b.returnIdpCredential ? json({ errorMessage: 'FEDERATED_USER_ID_ALREADY_LINKED', oauthIdToken: gt, ...(a.pending === false ? {} : { pendingToken: 'pending-' + gt }), email: g.email || '', providerId: 'google.com' }) : bad('FEDERATED_USER_ID_ALREADY_LINKED');
    }
    const uid = me || a.links[g.sub] || 'u' + (++a.n);
    a.links[g.sub] = uid;
    return json({ idToken: 'tok-' + uid + '-g' + a.idp, refreshToken: 'ref-' + uid, expiresIn: '3600', localId: uid, email: g.email || '', federatedId: (prov === 'apple.com' ? '' : 'https://accounts.google.com/') + g.sub, providerId: prov });
  }
  if (req.url().includes('accounts:revokeToken')) {
    const b = JSON.parse(req.postData() || '{}'), { idToken, ...rest } = b; a.revoked = (a.revoked || []).concat({ ...rest, uid: String(idToken || '').replace(/^tok-/, '').replace(/-[^-]+$/, '') });
    return json({});
  }
  if (req.url().includes('accounts:delete')) {
    const b = JSON.parse(req.postData() || '{}'); a.deleted = (a.deleted || []).concat(String(b.idToken || '').replace(/^tok-/, '').replace(/-[^-]+$/, ''));
    return json({});
  }
  if (req.url().includes('accounts:signUp')) {
    const uid = 'u' + (++a.n); a.signUps++;
    return json({ idToken: made('tok-' + uid + '-1'), refreshToken: 'ref-' + uid, expiresIn: '3600', localId: uid });
  }
  const uid = String(new URLSearchParams(req.postData() || '').get('refresh_token') || '').replace(/^ref-/, ''); a.refreshes++;
  return json({ id_token: made('tok-' + uid + '-' + (a.refreshes + 1)), refresh_token: 'ref-' + uid, expires_in: '3600', user_id: uid });
}

// ---------- browser + pages ----------
let browser = null, server = null;
// CHROME_ARGS comes from run.js --github. No graphics card, unless heavy.js --gpu started this job: four browsers with 3D at once made the
// card of the owner's PC drop out of Windows (28 Dec 2026).
const browserArgs = () => [...(process.env.CHROME_ARGS || '').split('|').filter(Boolean), ...(process.env.OMA_GPU_JOB ? [] : ['--disable-gpu'])];
async function setup() {
  browser = await chromium.launch({ executablePath: CHROME, args: browserArgs() });
  server = await serve(WWW);
  return { browser, server };
}
async function teardown() { if (browser) await browser.close(); if (server) server.close(); }

// opens a page; if it never gets ready, the error names the files it still waited for. (25 Dec 2026: in one night eight tests on the
// owner's PC said only "Timeout 30000ms", and nobody could tell the test's server, the browser and the game apart)
async function openPage(page, url, ms) {
  const waiting = new Set(), add = r => waiting.add(r), done = r => waiting.delete(r);
  page.on('request', add); page.on('requestfinished', done); page.on('requestfailed', done);
  try { await page.goto(url, ms ? { timeout: ms } : {}); }
  catch (e) {
    const left = [...waiting].map(r => r.url());
    throw new Error(`${e.message.split('\n')[0]} Opening ${url}, still waiting for ${left.length ? `${left.length}: ${left.slice(0, 5).join(', ')}` : 'nothing, every file had come in'}`);
  } finally { page.off('request', add); page.off('requestfinished', done); page.off('requestfailed', done); }
}

// runs in the page: hands an error inside a timer to the window, as a browser without a fixed clock does
function tellTimerErrors() {
  for (const name of ['setTimeout', 'setInterval', 'requestAnimationFrame']) {
    const start = window[name];
    window[name] = (work, ...rest) => start(typeof work !== 'function' ? work : (...args) => {
      try { return work(...args); } catch (e) { reportError(e); }
    }, ...rest);
  }
}
/* A phone-sized page with a fresh player.
   state: saved progress (merged over sensible test defaults), db: FakeDB (a new one if omitted),
   lb: cached leaderboard entries, size: [w, h], ios: iPhone user agent, url: other start page,
   locale: the phone's language (default nl-NL; a new player on another one starts in English),
   realDb: talk to the real database (online tests only, test- players only),
   tune: { RULES: {...}, HELP: {...} } changes the game's rules (js/rules.js) for this page,
   (a player has a name by default: from 1.83 a player past level 1 without one is asked before every level)
   onRequest: a function that is told every request, beacons included (t_quiet_start.js),
   timerErrors: false = page.errors misses the errors inside setTimeout, setInterval and requestAnimationFrame (the fixed
     clock keeps those to itself, so every test gets them handed over),
   openMs: how long the page may take to open (default: Playwright's 30 s),
   news: the news file grandma's phone gets ({ updated, items }; default: up to date and empty) */
/* What a test may say about the families this phone knows. The only place in the tests that knows how the game keeps them
   (js/features/circles/families.js): when that changes, only these lines change. In the page: Fam.set({ list, f, credits, sale }) puts
   them all, Fam.list = { id: family }, Fam.seat = my place among the first 250, Fam.loaded = they were read from the server. */
function famCommands() {
  window.Fam = {
    set(all) { circleData = all; },
    get list() { return circleData.list; }, set list(l) { circleData.list = l; },
    get seat() { return circleData.f; },
    get credits() { return circleData.credits; }, set credits(n) { circleData.credits = n; },
    set countKnown(yes) { founderCountFresh = yes; },
    get loaded() { return typeof circleData !== 'undefined' && circleData.at > 0; },
  };
}
/* The same for hearts and challenges (js/features/contact): what a test asks or writes inside there, in the page as Con.
     Con.look()       look for challenges as the game does (not again within a minute); Con.lookAgain() looks whatever the time
     Con.check()      only read them: true = there is news. Con.settled() waits for a look that is on its way
     Con.asks, Con.news   the challenges that wait to be shown: sent to me, and mine that were played. Con.sendDue() sends my results
     Con.newHearts()  read the hearts that came in; Con.lookHearts() shows them too; Con.lookSent(): were mine seen? */
function contactCommands() {
  window.Con = {
    look: () => chalLook(),
    lookAgain() { chalLookAt = 0; return chalLook(); },
    lookedNow() { chalLookAt = Date.now(); },
    check: () => chalCheck(),
    async settled() { while (chalChecking) await chalChecking.catch(() => 0); },
    get asks() { return chalAsks; }, set asks(l) { chalAsks = l; },
    get news() { return chalNews; }, set news(l) { chalNews = l; },
    sendDue: () => chalSendDue(), get sending() { return chalSending; },
    newHearts: () => fetchHearts(), heartsCome: list => deliverHearts(list),
    lookHearts: () => checkHearts(), lookSent: () => checkSentHearts(),
    sendHeart: (pid, name, text = '') => doSendHeart(pid, name, null, text, false),
  };
}
/* The same for the ranking (js/features/ranking), in the page as Rank.
     Rank.list       which list stands there, 'week' or 'all'. Rank.openedFor: ms since this visit began (0 = not open yet)
     Rank.touched()  as if the player moved the list; Rank.hand: the finger on it (down, raf)
     Rank.lastWeek   what the server said about last week. Rank.kept: the rows this phone saved
     Rank.beat()     tells now that I am here, and waits for it. Rank.missed: a score that did not arrive */
function rankCommands() {
  window.Rank = {
    get list() { return rankMode; }, set list(m) { rankMode = m; },
    get openedFor() { return raceVisit.t0 ? performance.now() - raceVisit.t0 : 0; }, longOpen() { raceVisit.t0 = -1e9; },
    touched() { raceVisit.touched = true; },
    get hand() { return rankHand; },
    set lastWeek(w) { lastWeekRead = w; },
    get kept() { return JSON.parse(localStorage.getItem(LB_CACHE) || '[]'); }, set kept(rows) { localStorage.setItem(LB_CACHE, JSON.stringify(rows)); },
    async beat() { beatAt = 0; await presenceBeat(); await scoreQueue; },
    get missed() { return scoreMissed; },
  };
}
/* The same for what brings a player back (js/features/retention): reminders, the daily gift and the steep route, in the page as Ret.
     Ret.settings() opens the Seintjes pop-up; Ret.ask(), Ret.step() the question and "one more step"
     Ret.address()  sends the phone's push address. Ret.look() sends the look of a reminder; Ret.dayPic(at, go) draws its day
     Ret.weekSeen() is there a family week to tell about? Ret.gift() shows the daily gift, Ret.giftCoins() what is in it
     Ret.chaser()   who is right behind me. Ret.dayWon(date, first) a daily puzzle won: the milestones it paid
     Ret.dare()     the sunny level at which she is asked to the steep route (0: not now); Ret.sunny(why, grit) asks her back */
function retentionCommands() {
  window.Ret = {
    settings: back => openRemindSettings(back),
    ask: () => askRemind(() => {}), step: () => remindStep(() => {}),
    address: () => pushSync(), look: () => remindLookSync(), dayPic: (at, go) => remindDayPng(at, go),
    weekSeen: () => [inFamily(), !!remindFam()],
    chaser: () => remindChaser(), chaserSig: () => remindChaserSig(remindChaser()),
    gift: () => maybeDailyGift(), giftWaits: () => giftDue(), giftCoins: () => giftCoinsNow(), takeGift: () => claimDailyGift(),
    dayWon: (date, first) => streakOnDailyWin(date, first),
    dare: () => sunNudgeDue(), sunny: (why, grit) => askBackToSunny(why, grit),
  };
}
async function phone(opts = {}) {
  if (opts.realDb && !String(opts.state?.pid).startsWith('test-')) throw new Error('realDb: true needs a state with a test- pid, or players see this test in the rankings');
  const [w, h] = opts.size || [390, 820];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: opts.scale || 1, hasTouch: true, isMobile: true, locale: opts.locale || 'nl-NL', ...(opts.ios ? { userAgent: IPHONE_UA } : {}) });
  const db = opts.db || new FakeDB({ scores: {} });
  if (!opts.realDb) await ctx.route(/^https:\/\/[^/]*firebasedatabase\.app\//, r => db.handle(r));
  // sign-in (js/core/auth.js) never reaches Google from a test: a fake that hands out numbered accounts
  if (!opts.realDb) await ctx.route(/^https:\/\/(identitytoolkit|securetoken)\.googleapis\.com\//, r => fakeAuth(r, db));   // a pattern, not a function: the browser then only asks this (sometimes busy) process about database requests
  // the live website never decides a test: without a route of its own a test meets a site that has no new Android app yet
  // (with the internet there, the real apk.json put the must-update screen over an old app)
  await ctx.route(/\/\/(www\.)?oma(s?mah)?jong\.nl\/apk\.json/, r => r.fulfill({ status: 404, body: '' }));
  await ctx.route(/cloudfunctions\.net\//, r => r.abort());   // nor do the real server functions hear from a test
  // an address without its question mark (**/scores.json) also means the one with (?print=silent, ?auth=): on 23 Dec 2026 the
  // game's writes got one, and a test that made the server refuse a write no longer did
  if (opts.routes) for (const [pat, fn] of opts.routes) for (const x of typeof pat === 'string' && pat.endsWith('.json') ? [pat, pat + '?*'] : [pat]) await ctx.route(x, fn);
  // sign-in (js/core/auth.js) is off in tests unless a test turns it on (t_auth.js sets window.__fbKey itself):
  // many tests match database addresses exactly, without the ?auth= token
  await ctx.addInitScript(() => { if (typeof window.__fbKey !== 'string') window.__fbKey = ''; if (typeof window.__gClient !== 'string') window.__gClient = ''; if (!window.__move) window.__move = { on: false }; });   // the move (2.01 ships it on) only where a test switches it on
  // a busy test machine must not make the game choose its look for slow phones (core/fx.js pace): only a test that asks for it.
  // Done by the page itself the moment it is ready: a game that comes in with a moving code opens itself once more right then
  // (features/player/move.js adopt), and a question from outside that landed in between crashed the test (24 Dec 2026)
  await ctx.addInitScript(() => {
    let ready;
    Object.defineProperty(window, '__mjReady', { configurable: true, get: () => ready, set(v) { ready = v; if (v && typeof RULES !== 'undefined' && RULES.slowPhone) RULES.slowPhone.on = Infinity; } });
  });
  await ctx.addInitScript(famCommands);
  await ctx.addInitScript(contactCommands);
  await ctx.addInitScript(rankCommands);
  await ctx.addInitScript(retentionCommands);
  if (process.env.WHOLE === '1') await ctx.addInitScript(() => { window.__wholeScreen = { on: true }; });   // WHOLE=1 node source/tests/run.js <word>: the same tests with the full screen's places on (RULES.wholeScreen, off for players)
  if (opts.init) await ctx.addInitScript(opts.init, opts.initArg);   // runs before every page script, on every page of the context
  if (opts.onRequest) ctx.on('request', opts.onRequest);   // sees every request of this phone from the very first one
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  // opts.day: another day than TODAY (e.g. a Thursday or a Sunday), also the default gift and welcome-card day
  const DAY = opts.day || TODAY;
  if (opts.clock !== false) await page.clock.setFixedTime(new Date(DAY + 'T15:00:00'));
  if (opts.timerErrors !== false) await page.addInitScript(tellTimerErrors);
  const url = opts.url || server.url;
  if (opts.state !== null) {
    // write the saved progress from an empty page of the same site first: if the game itself
    // were open, it could save its own state over ours while reloading
    await openPage(page, url.startsWith('file:') ? 'file://' + BLANK : new URL('__blank__', url).href, opts.openMs);
    // (sunV: 1 = the one-time move of a grandma's levels to her sunny route is done; tests of that move leave it out)
    // (figSeen: every earned piece of the figure was told already, so "Nieuw voor je poppetje!" stays away; its own tests set figSeen)
    const st = Object.assign({ name: 'Tester', figSeen: FIG_TOLD, sunV: 1, seenIntro: true, seenTray: true, seenDown: true, toolsSeen: true, ckCards: 99, oma70: false, ageFrom: 31, sfx: false, music: false, vibrate: false, level: 5, since: TODAY, iosTip: true, giftDay: opts.clock === false ? realToday() : DAY, wbDay: opts.clock === false ? realToday() : DAY, seenSp: { gold: 1, gift: 1, joker: 1, joker2: 1, ice: 1, lock: 1, clock: 1, clockMoves: 1, trayPair: 1 } }, opts.state || {});
    await page.evaluate(([st, lb, today]) => {
      localStorage.clear(); localStorage.setItem('omamj.reset', today);
      localStorage.setItem('omamj.v1', JSON.stringify(st));
      if (lb) localStorage.setItem('omamj.lb', JSON.stringify(lb));
    }, [st, opts.lb || null, DAY]);
  }
  await openPage(page, url, opts.openMs);
  await page.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
  if (opts.tune) await tune(page, opts.tune);
  await sleep(300);
  page.db = db; page.ctx = ctx;
  return page;
}
// change the rules of a running game, e.g. tune(p, { HELP: { care: { nudge: { downS: 1 } } } })
function tune(page, changes) {
  return page.evaluate(ch => {
    const merge = (a, b) => { for (const k of Object.keys(b)) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; } };
    const roots = { RULES, HELP };
    for (const [name, c] of Object.entries(ch)) merge(roots[name], c);
  }, changes);
}

// ---------- a grandma player (name starts with "Oma": every part of grandma mode is on unless switched off) ----------
// Her dashboard settings (cfg events in the fake database) turn off every part except her own levels, so a test sees her
// levels and nothing else changing the deal. t_golden_boards.js and t_saves.js share this.
const PARTS_OFF = ['gentle', 'adapt', 'retry', 'rescue', 'nudge', 'shuffleLater', 'lucky', 'keepTools', 'pro', 'news'];   // every PARTS id except levels
const GRANDMA = { name: 'OmaTest', pid: 'test-oma' };
const GRANDMA_CFG = Object.fromEntries(PARTS_OFF.map(p => [p, false]));
// dashboard settings {part: bool} as the events the game reads from plays/<cfg key> (a test- player's key is test-cfg-...)
const cfgEvents = cfg => Object.fromEntries(Object.entries(cfg).map(([k, v], i) => ['e' + i, { k: 'cfg', t: 1000 + i, [k]: v }]));
const cfgPath = pid => pid.startsWith('test-') ? 'test-cfg-' + pid.slice(5) : 'cfg-' + pid;

// ---------- playing ----------
const G = (page, fn, arg) => page.evaluate(fn, arg);
async function startLevel(page, L, fresh = true) {
  await page.evaluate(([L, fresh]) => { if (fresh) localStorage.removeItem('omamj.cur'); __mj.startLevel(L); }, [L, fresh]);
  // (a designed level, hard.js, may first be built: wait for it)
  await page.waitForFunction(L => !document.querySelector('#buildMsg') && __mj.G && __mj.G.key === 'L' + L, L, { timeout: 30000 });
  await sleep(700);
  await closeModal(page);
}
// a level of the sunny route (core/routes.js): saved as 'Z<level>'
async function startSun(page, L, fresh = true) {
  await page.evaluate(([L, fresh]) => { if (fresh) localStorage.removeItem('omamj.cur'); __mj.startSun(L); }, [L, fresh]);
  await page.waitForFunction(L => __mj.G && __mj.G.key === 'Z' + L, L, { timeout: 30000 });
  await sleep(700);
  await closeModal(page);
}
async function closeModal(page) { await page.evaluate(() => { const m = document.querySelector('#modal'); if (m && !m.classList.contains('hidden') && document.querySelector('#mGo')) document.querySelector('#mGo').click(); }); }
/* Solve the current level with the built-in solver, tapping as fast as possible. */
async function solve(page, waitAfter = 3500) {
  // a face-down tile is turned over by the first tap and taken by the second; in a peek pair (3 waiting, the
  // solver writes the face-down tile first and its twin next) the twin's tap takes both. A joker tapped while tiles wait takes one
  // of them with its twin (specials.js jokerPlay), so after a joker the way is asked again
  for (let round = 0; round < 6; round++) {
    const p = await page.evaluate(() => __mj.solveNow(80000));
    if (!p) return false;
    const again = await page.evaluate(p => {
      for (const [k, m] of p.entries()) {
        const G = __mj.G; if (!G.alive[m]) continue;
        const joker = G.tiles[m].face === 101; __mj.onTap(m);
        const twinNext = p[k + 1] !== undefined && G.tiles[p[k + 1]].face === G.tiles[m].face && G.tray.length >= 3 && G.peek === m;
        if (G.alive[m] && !twinNext) __mj.onTap(m);
        if (joker && G.alive.some(Boolean)) return true;
      }
      return false;
    }, p);
    if (!again) break;
  }
  await sleep(waitAfter);
  return true;
}
/* Tap free tiles whose picture is not in the tray and has no free twin, until the tray is full. */
async function fillTray(page) {
  for (let k = 0; k < 8; k++) {
    const r = await page.evaluate(() => {
      const G = __mj.G, L = __mj.Layouts;
      if (G.tray.length >= 4 || G.busy) return 'full';
      const tf = new Set(G.tray.map(t => G.tiles[t].face));
      const fr = G.tiles.map((t, i) => i).filter(i => G.alive[i] && !G.down[i] && L.isFree(i, G.alive, G.nb));
      const twin = i => fr.some(j => j !== i && G.tiles[j].face === G.tiles[i].face);
      const i = fr.find(i => !tf.has(G.tiles[i].face) && !twin(i)) ?? fr.find(i => !tf.has(G.tiles[i].face));
      if (i === undefined) return 'none';
      __mj.onTap(i); return G.tray.length;
    });
    await sleep(320);
    if (r === 'full' || r === 'none') break;
  }
  await sleep(900);
  return page.evaluate(() => __mj.G.tray.length);
}
const modal = page => page.evaluate(() => {
  const m = document.querySelector('#modal');
  if (!m || m.classList.contains('hidden')) return null;
  const h = document.querySelector('#modalBox h2');
  return { title: h ? h.textContent : '', buttons: [...document.querySelectorAll('#modalBox button')].map(b => b.id).filter(Boolean), text: document.querySelector('#modalBox').innerText };
});
const click = (page, sel) => page.evaluate(sel => { const e = document.querySelector(sel); if (!e) throw new Error('no element ' + sel); e.click(); }, sel);

/* The update bundle exactly as a release builds it (body, css, scripts in load order). */
function buildBundle(v) {
  const html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
  const files = [...html.match(/FILES = \[([^\]]*)\]/)[1].matchAll(/'([^'?]+)'/g)].map(m => m[1]);
  const body = html.split('<body>')[1].split('<script id="boot">')[0];
  // (the pattern fits the readable source and the shrunk game, which writes const APP_VERSION="2.02.5")
  const js = files.map(f => fs.readFileSync(path.join(WWW, f), 'utf8').replace(/\bAPP_VERSION\s*=\s*(['"])[^'"]*\1/, `APP_VERSION='${v}'`) + `\n//# sourceURL=${f}`);
  return { v, css: fs.readFileSync(path.join(WWW, 'style.css'), 'utf8'), body, js };
}

/* No text runs out of its own coloured box (a pill, a button, a card): the owner 21 Dec 2026, the win screen's time pill
   on a 360 wide phone (t_win_row.js). For every piece of text on the open pop-up or screen: the nearest box around it with a colour of its own must
   hold it. A badge placed on purpose (position absolute), text cut off by its box (overflow hidden) and a lone emoji (a
   picture: its glyph box is wider than what is drawn) do not count. */
const spills = page => page.evaluate(() => {
  const root = document.querySelector('#modal:not(.hidden)') || document.querySelector('section.active'), bad = [];
  const painted = cs => (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none';
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    if (!/[\p{L}\p{N}]/u.test(n.nodeValue) || !n.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const g = document.createRange(); g.selectNodeContents(n);
    const t = g.getBoundingClientRect(); if (!t.width) continue;
    for (let a = n.parentElement; a && a !== root; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX !== 'visible' || cs.position === 'absolute' || cs.position === 'fixed') break;
      if (cs.display === 'inline' || !painted(cs)) continue;
      const r = a.getBoundingClientRect();
      if (t.left < r.left - 1 || t.right > r.right + 1) bad.push(`"${n.nodeValue.trim().slice(0, 30)}" ${Math.round(t.left)}..${Math.round(t.right)} outside ${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''}${typeof a.className === 'string' && a.className ? '.' + a.className.trim().split(/\s+/).join('.') : ''} ${Math.round(r.left)}..${Math.round(r.right)}`);
      break;
    }
  }
  return bad.slice(0, 5);
});
/* Rows that must stay whole (the owner, 22 Dec 2026, his own player card with the ✔ alone on the next line: "The check is on
   the next row. These things can't happen!"). On the open pop-up or screen, whatever the text says:
     alone    a line of a text with only a sign, a picture or a number on it
     dot      a row of facts ("level 350 · ⭐ 1.404") that breaks: a line that starts or ends with ·
     uneven   things side by side (the same kind of box or button) of which one needs more lines than its neighbour
     cut off  a text that ends in … or is clipped. `names`: a player's name may be shortened, nothing else
   A line break the code writes itself (<br>) is meant so. */
const brokenRows = (page, names = []) => page.evaluate(names => {
  const root = document.querySelector('#modal:not(.hidden) #modalBox') || document.querySelector('section.active'), bad = new Set();
  const short = s => s.replace(/\s+/g, ' ').trim().slice(0, 60), blocks = new Map(), scaleOf = e => e.offsetHeight ? e.getBoundingClientRect().height / e.offsetHeight || 1 : 1;
  const blockOf = n => { let b = n.nodeType === 3 ? n.parentElement : n.parentElement; while (b !== root && getComputedStyle(b).display === 'inline') b = b.parentElement; return b; };
  // every word and every picture in a text, in order, with where it stands
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n; (n = walk.nextNode());) {
    const el = n.nodeType === 1;
    if (el && n.nodeName === 'BR') { const b = blocks.get(blockOf(n)); if (b) b.push({ br: 1 }); continue; }
    if (el) {
      const d = getComputedStyle(n).display;
      if (!(/^(IMG|SVG)$/i.test(n.nodeName) && d.startsWith('inline')) && !(d.startsWith('inline-') && !/\p{L}/u.test(n.textContent))) continue;
      const r = n.getBoundingClientRect(); if (!r.width || !n.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || getComputedStyle(n).position === 'absolute') continue;
      const b = blockOf(n); if (!blocks.has(b)) blocks.set(b, []); blocks.get(b).push({ t: '◆', r }); continue;
    }
    if (!n.nodeValue.trim() || !n.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const b = blockOf(n); if (!blocks.has(b)) blocks.set(b, []);
    for (const m of n.nodeValue.matchAll(/\S+/g)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); let y = null; for (const r of g.getClientRects()) if (r.width && (y === null || r.top > y + r.height / 2)) { blocks.get(b).push({ t: y === null ? m[0] : 'rest', r }); y = r.top; } }
  }
  const lineCount = new Map();
  for (const [b, words] of blocks) {
    const lines = []; let forced = false, last = null;
    for (const w of words) {
      if (w.br) { forced = true; continue; }
      const mid = (w.r.top + w.r.bottom) / 2;
      if (!last || (mid > last.bottom && w.r.left < last.right)) { lines.push({ t: [w.t], forced, bottom: w.r.bottom }); last = { bottom: w.r.bottom, right: w.r.right }; }
      else { lines[lines.length - 1].t.push(w.t); last = { bottom: Math.max(last.bottom, w.r.bottom), right: w.r.right }; }
      forced = false;
    }
    const all = short(words.map(w => w.t || '').join(' ')); lineCount.set(b, lines.length);
    lines.forEach((l, i) => {
      const t = l.t.join(' '), before = l.forced || i === 0, after = i === lines.length - 1 || lines[i + 1].forced;
      if (lines.length > 1 && !(before && after) && !/\p{L}/u.test(t)) bad.add(`alone on a line: "${t}" of "${all}"`);
      if ((!before && /^·/.test(t)) || (!after && /·$/.test(t))) bad.add(`a row breaks at a dot: "${all}"`);
    });
    const cs = getComputedStyle(b), named = names.some(x => (b.textContent || '').includes(x)) || !/\p{L}/u.test(all);
    if (!named && /hidden|clip/.test(cs.overflowX) && b.scrollWidth > b.clientWidth + 1) bad.add(`cut off: "${all}"`);
    if (!named && cs.textOverflow === 'ellipsis' && cs.overflowX === 'hidden') {   // ("…" already comes at half a pixel too much, which scrollWidth does not tell)
      const old = b.style.cssText, w = b.getBoundingClientRect().width; b.style.position = 'absolute'; b.style.width = 'max-content'; b.style.maxWidth = 'none';
      const full = b.getBoundingClientRect().width; b.style.cssText = old; if (full > w + 0.1) bad.add(`cut off: "${all}"`);
    }
    const more = [...b.parentElement.querySelectorAll('button')].some(x => /^(Lees meer|Read more)$/.test(x.innerText.trim()));   // (a long message with its own button to read all of it)
    if (!named && !more && cs.webkitLineClamp !== 'none' && b.scrollHeight > b.clientHeight + 2) bad.add(`cut off: "${all}"`);
  }
  // side by side: children of one row, of the same kind
  const texts = e => [...lineCount].filter(([b]) => e.contains(b)).map(([, n]) => n);
  // (names in the shop may take two lines: the space for two is kept, so what is under them stays level)
  const spots = e => [...blocks.keys()].filter(b => e.contains(b)).map(b => { const r = b.getBoundingClientRect(), at = e.getBoundingClientRect(); return [r.top - at.top, r.height]; }).flat();
  const level = (k, o) => { const p = spots(k), q = spots(o); return p.every((v, i) => Math.abs(v - q[i]) < 2); };
  for (const row of [root, ...root.querySelectorAll('*')]) {
    if (!/flex|grid/.test(getComputedStyle(row).display)) continue;
    const kids = [...row.children].filter(k => k.getBoundingClientRect().width && k.innerText && k.innerText.trim());
    kids.forEach((k, i) => { const o = kids[i + 1]; if (!o || o.tagName !== k.tagName || o.classList[0] !== k.classList[0]) return;
      const a = k.getBoundingClientRect(), c = o.getBoundingClientRect(); if (Math.abs(a.top - c.top) > 6 * scaleOf(k) || c.left < a.right - 2) return;
      const x = texts(k), y = texts(o); if ([k, o].some(e => e.innerText.split('\n').some(l => /\S+\s\S+\s\S+\s\S/.test(l)))) return;   // (a description may take the lines it needs)
      if (x.length && x.length === y.length && x.join() !== y.join() && !level(k, o) && !names.some(q => (k.innerText + o.innerText).includes(q))) bad.add(`uneven side by side: "${short(k.innerText)}" and "${short(o.innerText)}"`); });
  }
  return [...bad];
}, names);
/* Nothing lies over words or a button, and no words are cut off by their box (the owner, 24 Dec 2026, on the coins that lay over
   the end of "Dagpuzzel 7 okt": "good find check if we have overlapping more"). On the open pop-up or screen: what is drawn on
   top of each piece of text and each button, asked point by point. A screen that scrolls is looked at in steps, and a
   thing counts only when it is covered at every step it is seen in. `names`: a player's name may be shortened, nothing else.
   All of it out of sight is not a fault (a part of the shop that is folded in); sparkles, the tray's glow and the message at the bottom go by themselves.
   A point on the corner of a letter is not enough: MIN is the part of the text's width that must be hidden. */
const covered = (page, names = []) => page.evaluate(names => {
  const MIN = 0.04, STEP = 3, bad = new Map(), clean = new Set(), cs = new Map(), style = e => cs.get(e) || (cs.set(e, getComputedStyle(e)), cs.get(e));
  const root = document.querySelector('#modal:not(.hidden) #modalBox') || document.querySelector('section.active');
  const all = document.createElement('style'); all.textContent = '*, *::before, *::after { pointer-events: auto !important; scroll-behavior: auto !important; } #fx, #fxl, #flash, .bee, #toast { display: none !important; } #tray::after { pointer-events: none !important; }'; document.head.append(all);
  const seen = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const label = e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : ''}`;
  const short = s => s.replace(/\s+/g, ' ').trim().slice(0, 50), alpha = c => { const m = c.match(/[\d.]+/g) || []; return c === 'transparent' ? 0 : m.length > 3 ? +m[3] : 1; };
  const clear = e => { let o = 1; for (let a = e; a; a = a.parentElement) o *= +style(a).opacity; return o < 0.15; };
  const lines = n => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()].filter(r => r.width > 1 && r.height > 1); };
  // does this element draw something at this point: a colour, a picture or letters of its own
  const draws = (e, x, y) => !clear(e) && (alpha(style(e).backgroundColor) > 0.3 || style(e).backgroundImage !== 'none' || /^(img|canvas|svg|path|circle|rect|ellipse|polygon)$/i.test(e.tagName)
    || [...e.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim() && lines(c).some(r => x > r.left && x < r.right && y > r.top + r.height * .25 && y < r.bottom - r.height * .25)));
  // the box that cuts off what sticks out of it (overflow hidden, …)
  const cutBy = (own, x, y) => { for (let a = own; a && a !== document.body; a = a.parentElement) { const o = style(a); if (o.display !== 'inline' && (/hidden|clip/.test(o.overflowX) || /hidden|clip/.test(o.overflowY))) { const b = a.getBoundingClientRect(); if (x < b.left || x > b.right || y < b.top || y > b.bottom) return true; } if (o.position === 'fixed') break; } return false; };
  const over = (own, x, y) => { if (cutBy(own, x, y)) return 'cut'; for (const e of document.elementsFromPoint(x, y)) { if (e === own || e.contains(own)) return null; if (!own.contains(e) && draws(e, x, y)) return e; if (own.contains(e) && style(e).position === 'absolute' && draws(e, x, y)) return e; } return null; };
  // out of sight in something that scrolls: not cut off, only not there yet
  const away = (e, r) => { for (let a = e; a && a !== document.documentElement; a = a.parentElement) { const s = style(a), b = a.getBoundingClientRect();
    if (/auto|scroll/.test(s.overflowY) && a.scrollHeight > a.clientHeight + 1 && (r.top < b.top || r.bottom > b.bottom)) return true;
    if (/auto|scroll/.test(s.overflowX) && a.scrollWidth > a.clientWidth + 1 && (r.left < b.left || r.right > b.right)) return true; } return false; };
  const more = e => style(e).webkitLineClamp !== 'none' && [...e.parentElement.querySelectorAll('button')].some(x => /^(Lees meer|Read more)$/.test(x.innerText.trim()));   // (a long message with its own button to read all of it)
  const note = (own, key, what) => { if (!what) { clean.add(key); bad.delete(key); } else if (!clean.has(key)) bad.set(key, what); };
  const look = () => {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      const own = n.parentElement; if (!/[\p{L}\p{N}]/u.test(n.nodeValue) || !seen(own) || clear(own) || own.closest('#board')) continue;
      const rs = lines(n); if (!rs.length || rs.some(r => away(own, r))) continue;
      // (a button with a colour of its own; a badge or sticker may hang over its corner)
      let btn = own.closest('button, .big-btn, .btn2'); if (btn && !alpha(style(btn).backgroundColor) && style(btn).backgroundImage === 'none') btn = null;
      for (let a = own; btn && a !== btn; a = a.parentElement) if (style(a).position === 'absolute') btn = null;
      const box = btn && !names.some(x => n.nodeValue.includes(x)) && btn.getBoundingClientRect();
      if (box && rs.some(r => r.left < box.left + 2 || r.right > box.right - 2)) { note(own, n, `"${short(n.nodeValue)}" (${label(own)}) runs out of its button`); continue; }
      const hit = new Map(); let points = 0;
      for (const r of rs) for (let x = r.left + 1.5; x < r.right - 1; x += STEP) {
        points++; const by = [.35, .5, .65].map(k => over(own, x, r.top + r.height * k)), first = by.filter(Boolean); if (first.length > 1) hit.set(first[0], (hit.get(first[0]) || 0) + 1);
      }
      const [who, count] = [...hit].sort((a, b) => b[1] - a[1])[0] || [null, 0], named = names.some(x => n.nodeValue.includes(x));
      const part = count / points; note(own, n, part > MIN && !(who === 'cut' && (named || part > .98 || more(own))) && `"${short(n.nodeValue)}" (${label(own)}) ${who === 'cut' ? 'is cut off' : 'lies under ' + label(who)}, ${Math.round(part * 100)}%`);
    }
    // the grey example in an empty field ("For example: Rose"): its own letters, on the one row a field has
    for (const i of root.querySelectorAll('input[placeholder]')) {
      const c = style(i), ph = getComputedStyle(i, '::placeholder'), g = document.createElement('canvas').getContext('2d'); if (!seen(i) || !i.clientWidth) continue;
      g.font = `${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`; const gap = parseFloat(ph.letterSpacing) || 0;
      const w = g.measureText(i.placeholder).width + gap * i.placeholder.length, room = i.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
      note(i, i.placeholder, w > room + .5 && `example "${i.placeholder}" (${label(i)}) is cut off, ${Math.round(w)} px in ${Math.round(room)}`);
    }
    for (const b of root.querySelectorAll('button, [role="button"], input, a')) {
      const r = b.getBoundingClientRect(); if (!r.width || !seen(b) || clear(b) || b.closest('#board') || away(b, r) || style(b).display === 'inline') continue;
      const hit = new Map(); let points = 0;
      for (let i = 1; i < 10; i++) for (let j = 1; j < 6; j++) { points++; const o = over(b, r.left + r.width * i / 10, r.top + r.height * j / 6); if (o && !(o !== 'cut' && b.contains(o))) hit.set(o, (hit.get(o) || 0) + 1); }
      const [who, count] = [...hit].sort((a, c) => c[1] - a[1])[0] || [null, 0];
      note(b, b, count / points > 0.1 && !(who === 'cut' && count === points) && `button "${short(b.innerText || b.id || '')}" (${label(b)}) ${who === 'cut' ? 'is cut off' : 'lies under ' + label(who)}, ${Math.round(count / points * 100)}%`);
    }
  };
  const roll = [root, ...root.querySelectorAll('*')].filter(e => /auto|scroll/.test(style(e).overflowY) && e.scrollHeight > e.clientHeight + 1 && e.clientHeight > 80).sort((a, b) => b.clientHeight - a.clientHeight)[0];
  if (!roll) look(); else { const was = roll.scrollTop; for (let y = 0, last = -1; y < 9000; y += roll.clientHeight * .6) { roll.scrollTop = y; if (roll.scrollTop === last) break; last = roll.scrollTop; look(); } roll.scrollTop = was; }
  all.remove();
  return [...new Set(bad.values())];
}, names);
/* The space between words and buttons (the owner, 22 Dec 2026, on a still where a line of text touched the lip of the green
   button above it: "We need a check on things that prevent tekst from touching buttons and there is a fixed distance").
   For every painted button on the open pop-up or screen: the nearest words above it, under it and beside it, in the same box.
   Measured as the eye sees it: from the button with its lip (the hard edge under it) to the letters themselves (the top of a
   capital under a button; above it the tails of g, j and p, so the clear space is the same on both sides; beside: where the words end), in the px of the drawing (a pop-up made smaller for a small phone counts as before that).
   Words in a painted box of their own (a chip, a sand box) are no loose words: the eye measures from that box.
   next: the words and the button stand right after each other in one block, with no other words or picture in the button's row and
   nothing beside the words (a row is measured from the row). Only then can the words be too far away; too close they can always be.
   [{ side: 'above' | 'under' | 'beside', gap, next, text, button }]; a gap under 0 = the words lie on the button. */
const textGaps = page => page.evaluate(() => {
  const root = document.querySelector('#mustMove .mu-box') || document.querySelector('#modal:not(.hidden) #modalBox') || document.querySelector('section.active');
  const seen = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), short = s => s.replace(/\s+/g, ' ').trim().slice(0, 40);
  const lip = cs => Math.max(0, ...cs.boxShadow.split(/,(?![^(]*\))/).map(x => { const n = (x.replace(/rgba?\([^)]*\)|color\([^)]*\)/, '').match(/-?[\d.]+px/g) || []).map(parseFloat); return /inset/.test(x) || n.length < 3 || n[2] > 2 || /, 0\)|\/ 0\)/.test(x) ? 0 : n[1] + (n[3] || 0); }));
  const paint = e => { const cs = getComputedStyle(e); return (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none' || (lip(cs) > 0 && cs.boxShadow !== 'none') || parseFloat(cs.borderTopWidth) > 0; };
  const boxOf = (e, a = e.parentElement) => { while (a && a !== root && !paint(a)) a = a.parentElement; return a; };
  // what a scrolling or clipping box leaves of a rectangle; words and buttons in different scrolling boxes slide past each other
  const clip = (e, r) => { const c = { l: r.left, r: r.right, t: r.top, d: r.bottom }; for (let a = e; a && a !== root.parentElement; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.display === 'inline' || (cs.overflowX === 'visible' && cs.overflowY === 'visible')) continue; const q = a.getBoundingClientRect(); c.l = Math.max(c.l, q.left); c.r = Math.min(c.r, q.right); c.t = Math.max(c.t, q.top); c.d = Math.min(c.d, q.bottom); } return c.r - c.l > 1 && c.d - c.t > 1 ? c : null; };
  const slide = e => { while (e && e !== root && !/auto|scroll/.test(getComputedStyle(e).overflowY + getComputedStyle(e).overflowX)) e = e.parentElement; return e; };
  const buttons = [...root.querySelectorAll('button, [role="button"], a')].filter(b => b.offsetHeight && seen(b) && paint(b) && clip(b.parentElement, b.getBoundingClientRect())).map(b => { const r = b.getBoundingClientRect(), k = r.height / b.offsetHeight || 1; return { b, k, l: r.left, r: r.right, t: r.top, d: r.bottom + lip(getComputedStyle(b)) * k, box: boxOf(b), slide: slide(b.parentElement), name: short(b.innerText || b.getAttribute('aria-label') || b.id) }; });
  const pen = document.createElement('canvas').getContext('2d'), lines = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement; if (!/[\p{L}\p{N}]/u.test(n.nodeValue) || !seen(e) || e.closest('button, [role="button"]') || buttons.some(x => x.b.contains(e))) continue;
    const cs = getComputedStyle(e), g = document.createRange(); g.selectNodeContents(n);
    pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const m = pen.measureText('H'), full = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent; const tail = pen.measureText('g').actualBoundingBoxDescent;   // (above a button the distance counts from the tails of g, j and p: the clear space is what the eye sees)
    for (const r of g.getClientRects()) { const c = r.width > 1 && clip(e, r); if (!c || c.d - c.t < r.height * .6) continue; const k = r.height / full, base = r.top + m.fontBoundingBoxAscent * k; lines.push({ e, n, slide: slide(e), l: c.l, r: c.r, t: base - m.actualBoundingBoxAscent * k, d: base, low: base + tail * k, box: boxOf(e, e), text: short(n.nodeValue) }); }
  }
  const shown = n => n.nodeType === 3 ? /\S/.test(n.nodeValue) : n.nodeType === 1 && n.getClientRects().length > 0 && seen(n) && !/absolute|fixed/.test(getComputedStyle(n).position);
  const things = [...root.querySelectorAll('img, svg, canvas, input, textarea, select, button, [role="button"]')].filter(e => e.getClientRects().length && seen(e));
  const nextTo = (w, x, side) => {
    let top = x.b.parentElement; while (!top.contains(w.n)) top = top.parentElement;
    const kid = n => { while (n.parentNode !== top) n = n.parentNode; return n; }, a = kid(w.n), b = kid(x.b), step = side === 'above' ? 'nextSibling' : 'previousSibling';
    let s = a[step]; while (s && s !== b && !shown(s)) s = s[step];
    if (s !== b) return false;
    if (b !== x.b && (lines.some(l => b.contains(l.n)) || things.some(e => b.contains(e) && !e.closest('button, [role="button"], a')))) return false;
    // something beside the words (a flower, a button): a row, and the eye measures from the row
    let own = w.e; while (own !== a && getComputedStyle(own).display.startsWith('inline')) own = own.parentElement;
    const q = own.getBoundingClientRect();
    // (a sticker or a picture among the words makes their last line taller)
    if (side === 'above' && [...own.querySelectorAll('*')].some(e => !e.contains(w.n) && shown(e) && (e.matches('img, svg') || paint(e)) && e.getBoundingClientRect().bottom > w.low + 2)) return false;
    return a.nodeType === 3 || ![...a.querySelectorAll('*')].some(e => !own.contains(e) && !e.contains(own) && shown(e) && (r => r.width > 1 && r.top < q.bottom - 2 && r.bottom > q.top + 2)(e.getBoundingClientRect()));
  };
  const out = [];
  for (const x of buttons) {
    const near = {};
    for (const w of lines) {
      if (w.slide !== x.slide) continue;
      if (w.box !== x.box && !(w.l < x.r && w.r > x.l && w.t < x.d && w.d > x.t && !w.e.closest('button') && w.box === root)) continue;
      const over = Math.min(w.r, x.r) - Math.max(w.l, x.l) > 1, side = over ? (w.t + w.d < x.t + x.d ? 'above' : 'under') : Math.min(w.d, x.d) - Math.max(w.t, x.t) > 1 ? 'beside' : '';
      if (!side) continue;
      const gap = (side === 'above' ? x.t - w.low : side === 'under' ? w.t - x.d : Math.max(w.l - x.r, x.l - w.r)) / x.k;
      // another button in between: those words belong to that one
      const between = buttons.some(o => o !== x && Math.min(o.r, x.r, w.r) - Math.max(o.l, x.l, w.l) > 1 && (side === 'above' ? o.t >= w.d - 2 && o.d <= x.t + 2 : side === 'under' && o.t >= x.d - 2 && o.d <= w.t + 2));
      if (!between && (!near[side] || gap < near[side].gap)) near[side] = { side, gap: Math.round(gap * 10) / 10, next: side !== 'beside' && nextTo(w, x, side), text: w.text, button: x.name, id: x.b.id || x.b.className, el: [w.e, w.e.parentElement].map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].map(c => '.' + c).join('')).join(' < ') + ((c, tag) => ` (margin ${parseFloat(c.marginTop)} ${parseFloat(c.marginBottom)}; after ${tag(w.e.previousElementSibling)}, before ${tag(w.e.nextElementSibling)})`)(getComputedStyle(w.e), e => e ? e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].map(c => '.' + c).join('') : 'nothing') };   // (el: where the words are, their own margins above and under and their neighbours, for whoever repairs it)
    }
    out.push(...Object.values(near));
  }
  return out;
});
/* The arrangement of the open pop-up or screen, to compare between phone sizes (the owner, 21 Dec 2026: "every screen is
   shown the same on every phone"; the win screen's two pills sat side by side on one phone and one above the other on
   another). Two things are written down:
     rows   for every row or grid of things (a flex or grid box with two or more parts): how many parts sit on each line,
            e.g. "2" (side by side) or "1+1" (one above the other);
     lines  for every heading and every button: on how many lines its words stand.
   Running text (a paragraph) is left out: it may break at another word on a wider phone.
   sameArrangement(a, b) lists what differs between two phones. */
const arrangement = page => page.evaluate(() => {
  const root = document.querySelector('#modal:not(.hidden)') || document.querySelector('section.active');
  const seen = {}, out = {};
  const key = e => { const k = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).filter(c => !/^(on|go|pulse|snug|wait|active|sel|cur|me|new|done)$/.test(c)).sort().join('.') : '');
    seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? k + ' (' + seen[k] + ')' : k; };
  const shown = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
  // rects sorted from the top, grouped into lines: a rect whose middle lies inside the line so far belongs to it
  const lineCounts = rects => { const ls = []; for (const r of rects.sort((a, b) => a.top - b.top)) { const m = (r.top + r.bottom) / 2, l = ls[ls.length - 1];
    if (l && m < l.bottom && m > l.top) { l.n++; l.bottom = Math.max(l.bottom, r.bottom); } else ls.push({ top: r.top, bottom: r.bottom, n: 1 }); } return ls.map(l => l.n); };
  for (const e of root.querySelectorAll('*')) {
    if (!shown(e)) continue;
    const cs = getComputedStyle(e), k = key(e);
    if (/flex|grid/.test(cs.display)) {
      // (a film's caption fades in and out but always keeps its place: it counts, seen or not)
      const kids = [...e.children].filter(c => (shown(c) || c.matches('.intro-cap')) && !/absolute|fixed/.test(getComputedStyle(c).position));
      if (kids.length > 1 && !/auto|scroll/.test(cs.overflowX)) out['row ' + k] = lineCounts(kids.map(c => c.getBoundingClientRect())).join('+');
    }
    if (/^(H1|H2|H3|BUTTON)$/.test(e.tagName) && e.innerText.trim()) {
      const g = document.createRange(); g.selectNodeContents(e);
      out['lines ' + k] = String(lineCounts([...g.getClientRects()].filter(r => r.width > 1)).length);
    }
  }
  return out;
});
const sameArrangement = (ref, got) => Object.keys(ref).filter(k => k in got && got[k] !== ref[k]).map(k => `${k}: ${got[k]} (on the owner's phone ${ref[k]})`);
module.exports = { PARTS_OFF, GRANDMA, GRANDMA_CFG, cfgEvents, cfgPath, ROOT, WWW, CHROME, browserArgs, newestFirst, TODAY, IPHONE_UA, sleep, serve, FakeDB, fakeAuth, setup, teardown, phone, tune, startLevel, startSun, closeModal, solve, spills, brokenRows, covered, textGaps, arrangement, sameArrangement, fillTray, modal, click, buildBundle, get browser() { return browser; }, get server() { return server; } };
