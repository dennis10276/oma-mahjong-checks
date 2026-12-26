/* The iPhone app (window.Ios, a fake here): buying the passes through the App Store and restoring them
   (features/circles/pass_apple.js), Sign in with Apple beside Google on the same invisible account
   (features/account/account.js), and never a word about the website or another way to pay (Apple's rule 3.1.1).
   What the server makes of a signed purchase is tested in source/functions/test/apple.test.js. */
'use strict';
const { textGaps } = require('./lib');

const DAY = 864e5;
const NOW = Date.parse('2026-10-07T15:00:00');      // the tests' fixed clock (lib.js TODAY)
const LIFE = Date.UTC(9999, 0, 1);
const PLUS = 'familiepas_plus', YEAR = 'familiepas_jaar', SOLO = 'reclamevrij_jaar';
const OTHER_WAYS = /website|iDEAL|Bancontact|Mollie|creditcard|Google|omajong\.nl\/|omasmahjong\.nl/i;
const card = (name, level) => ({ name, avatar: '😊', points: level * 100, level, j: 3, t: NOW - 30 * DAY });
/* The shell (source/ios/BRIDGE.md): every call is written down; what Apple answers is set per test in Ios.says */
const SHELL = `window.Ios = { calls: [], says: {}, shellCode: () => 1, caps: () => JSON.stringify({ code: 1, caps: ['pass', 'apple', 'google'], maker: 'apple' }), installer: () => 'com.apple.AppStore',
  vibrate() {}, share() {}, copy() {},
  tell(fn, e) { if (e) setTimeout(() => window[fn](JSON.stringify(e)), 10); },
  passConnect() { this.calls.push(['connect']); this.tell('passEvent', this.says.info || { type: 'info', ready: true, prices: { ${PLUS}: '€ 19,99', ${YEAR}: '€ 19,98', ${SOLO}: '€ 4,99' } }); },
  passBuy(product, ticket) { this.calls.push(['buy', product, ticket]); this.tell('passEvent', this.says.buy || { type: 'bought', id: '71', jws: 'jws-71', product, state: 'paid' }); },
  passOwned(sync) { this.calls.push(['owned', sync]); this.tell('passEvent', { type: 'owned', sync, ok: true, list: [], ...((sync ? this.says.restore : this.says.owned) || {}) }); },
  passFinish(id) { this.calls.push(['finish', id]); },
  appleSignIn(nonce) { this.calls.push(['apple', nonce]); this.tell('appleEvent', this.says.apple ? this.says.apple(nonce) : { type: 'cancel' }); },
  googleSignIn(id) { this.calls.push(['google', id]); this.tell('googleEvent', this.says.google || { type: 'cancel' }); } };`;
const on = (rules = '', shell = SHELL) => [/\/js\/rules\.js/, async route => {
  const res = await route.fetch();
  route.fulfill({ response: res, body: (await res.text()) + `\nRULES.circles.on = true; RULES.circles.pass = true; RULES.apple.pay = true;\n${shell}\n${rules}\n` });
}];
// the server: answers per route (a value, or a function of the question); sent: every question
const server = (sent, answers) => [/cloudfunctions\.net\/passApi\//, async route => {
  const req = route.request(), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const path = new URL(req.url()).pathname.replace(/^.*passApi/, ''), body = JSON.parse(req.postData() || '{}');
  sent.push({ path, body, auth: req.headers().authorization });
  const a = typeof answers[path] === 'function' ? answers[path](body) : answers[path];
  route.fulfill({ status: a ? 200 : 503, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify(a || {}) });
}];
const dbWith = (FakeDB, count = 3, circle = {}) => new FakeDB({
  scores: { 'test-ann': { name: 'Ann', level: 40, points: 4000, t: 1 } },
  founders: { count, of: {}, free: {} },
  circles: { cbridge: { name: 'Bridgeclub', owner: 'test-ann', kind: 'extra', cap: 8, n: 2, t: NOW - 30 * DAY,
    trial: { start: NOW - 20 * DAY }, members: { 'test-ann': card('Ann', 40), 'test-bob': card('Bob', 51) }, ...circle } },
  myCircles: { 'test-ann': { cbridge: NOW - 30 * DAY } },
});
const ANN = { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' };
const TICKET = '7e3bcb47-0f9a-4a52-9f6f-0d9f3f1c2b11';
const calls = (p, k) => p.evaluate(k => window.Ios.calls.filter(c => c[0] === k), k);
const said = p => p.evaluate(() => (document.querySelector('#psMsg:not([hidden])') || {}).textContent || document.querySelector('#toast').textContent);
async function openPass(p, { sleep, click }) {
  await p.evaluate(() => fetchCircleRanking()); await sleep(300);
  await p.evaluate(() => { DB_AUTH = 'tok-u1-1'; openCircles(); });
  await click(p, '#ciPass'); await sleep(300);
}

module.exports = [
  {
    name: 'iphone pay: before player 250 the Familiepas+ goes through the App Store with our ticket, and is closed only when the server has it',
    async run(t, { FakeDB, sleep, modal, click }) {
      const db = dbWith(FakeDB), sent = [];
      const ann = await t.phone({ db, state: ANN, routes: [on(), server(sent, { '/apple/start': { state: 'ok', ticket: TICKET },
        '/apple': () => { db.set('circles/cbridge/pass', { until: LIFE, life: 'big', by: 'test-ann', src: 'apple', orders: { k: NOW } }); return { state: 'granted', product: PLUS, cid: 'cbridge', until: LIFE, life: 'big' }; } })] });
      await openPass(ann, { sleep, click });
      const m = await modal(ann);
      t.eq(m.title, 'Familiepas+', 'the pass that is on sale');
      t.ok(/€\s19,99/.test(m.text) && /24 spelers/.test(m.text) && /Eén keer betalen/.test(m.text) && !/reclame|€\s1 /.test(m.text), 'Apple\'s price, 24 players, once; no "no ads" while the iPhone app has none', m.text);
      t.ok(!OTHER_WAYS.test(m.text), 'no other way to pay, no Google', m.text);
      t.ok(m.buttons.includes('psRestore'), 'with the button Apple wants: restore purchases', m.buttons);
      await click(ann, '#psBuy'); await sleep(700);
      t.eq(sent.map(s => [s.path, s.body]), [['/apple/start', { product: PLUS, cid: 'cbridge' }], ['/apple', { jws: 'jws-71', cid: 'cbridge' }]], 'asked first, then handed over what Apple signed');
      t.ok(sent.every(s => s.auth === 'Bearer tok-u1-1'), 'signed in');
      t.eq(await calls(ann, 'buy'), [['buy', PLUS, TICKET]], 'Apple gets the product and our ticket');
      t.eq(await calls(ann, 'finish'), [['finish', '71']], 'the purchase is closed');
      t.ok(/voor altijd/.test(await said(ann)) && !/9999|januari/.test(await said(ann)), 'done, for life (no date in the year 9999)', await said(ann));
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'iphone pay: after player 250 the year is sold; the offer that changed meanwhile is shown, not sold',
    async run(t, { FakeDB, sleep, modal, click }) {
      const sent = [], db = dbWith(FakeDB, 248);   // (Ann takes 249 herself)
      const ann = await t.phone({ db, state: ANN, routes: [on(), server(sent, { '/apple/start': b => b.product === PLUS ? { state: 'changed' } : { state: 'ok', ticket: TICKET },
        '/apple': { state: 'granted', product: YEAR, cid: 'cbridge', until: NOW + 365 * DAY, life: '' } })] });
      await openPass(ann, { sleep, click });
      t.eq((await modal(ann)).title, 'Familiepas+', 'the last place');
      db.set('founders/count', 250);
      await click(ann, '#psBuy'); await sleep(700);
      const m = await modal(ann);
      t.ok(m.title === 'Familiepas' && /Het aanbod is net veranderd/.test(m.text) && /€\s19,98/.test(m.text), 'now the year, with its own price', m.text);
      t.eq(await calls(ann, 'buy'), [], 'nothing was bought');
      await click(ann, '#psBuy'); await sleep(700);
      t.eq((await calls(ann, 'buy')).map(c => c[1]), [YEAR], 'then the year');
      t.ok(/loopt tot/.test(await said(ann)), 'with its end date', await said(ann));
    },
  },
  {
    name: 'iphone pay: cancelled, waiting for a parent, no internet, and a pass this Apple account already has',
    async run(t, { FakeDB, sleep, modal, click }) {
      const sent = [], answers = { '/apple/start': { state: 'ok', ticket: TICKET } };
      const ann = await t.phone({ db: dbWith(FakeDB), state: ANN, routes: [on(), server(sent, answers)] });
      await openPass(ann, { sleep, click });
      const buy = async says => { await ann.evaluate(s => { window.Ios.says.buy = s; }, says); await click(ann, '#psBuy'); await sleep(500); };
      await buy({ type: 'cancel' });
      t.eq([await ann.evaluate(() => [document.querySelector('#psBuy').disabled, S.passWant]), sent.length], [[false, null], 1], 'cancelled: nothing happened, the button works again');
      await buy({ type: 'bought', id: '72', product: PLUS, state: 'pending' });
      t.ok(/nog niet rond/.test(await said(ann)) && !/Google/.test(await said(ann)), 'waiting: said so, without Google', await said(ann));
      await ann.evaluate(() => { document.querySelector('#psBuy').disabled = false; });
      await buy(null);
      t.ok(/konden het nog niet nakijken/.test(await said(ann)), 'paid but the server is away', await said(ann));
      t.eq(await calls(ann, 'finish'), [], 'never closed before the server has it');
      // the next start: Apple still has it, and now it goes through
      answers['/apple'] = { state: 'granted', product: PLUS, cid: 'cbridge', until: LIFE, life: 'big' };
      await ann.evaluate(() => { window.Ios.says.owned = { list: [{ id: '71', jws: 'jws-71', product: 'familiepas_plus', finished: false }, { id: '60', jws: 'jws-60', product: 'familiepas_jaar', finished: true }] }; passStart(); }); await sleep(500);
      const fin = await calls(ann, 'finish');
      t.ok(fin.length > 0 && fin.every(c => c[1] === '71'), 'handed over at the next start, only the open one', fin);
      // bought once before, on another family: Apple takes no money and gives the old purchase
      answers['/apple'] = { state: 'granted', product: PLUS, cid: 'cother', until: LIFE, life: 'big' };
      await ann.evaluate(() => { document.querySelector('#psBuy').disabled = false; });
      await buy(null);
      t.ok(/Er is niets betaald/.test(await said(ann)), 'told that nothing was paid', await said(ann));
    },
  },
  {
    name: 'iphone pay: restore purchases: back on the family, a way back in for a new phone, nothing to restore, from Settings too',
    async run(t, { FakeDB, sleep, modal, click }) {
      const sent = [], answers = {};
      const db = dbWith(FakeDB); db.set('invites/KX7P2QRM', { cid: 'cold', by: 'test-old', t: NOW });
      db.set('circles/cold', { name: 'Familie Jansen', owner: 'test-old', kind: 'founder', cap: 8, n: 1, t: NOW, members: { 'test-old': card('Oud', 20) } });
      const ann = await t.phone({ db, state: ANN, routes: [on(), server(sent, answers)] });
      await openPass(ann, { sleep, click });
      const restore = async (sel, says) => { await ann.evaluate(s => { window.Ios.says.restore = s; }, says); await click(ann, sel); await sleep(300); await ann.waitForFunction(() => !appleRestoring, null, { timeout: 5000 }); await sleep(300); };
      t.eq(await ann.evaluate(() => $('#psRestore').textContent), 'Ik heb al een pas', 'the words on the pass screen');
      await restore('#psRestore', {});
      t.ok(/geen pas die nog loopt/.test(await said(ann)), 'nothing there', await said(ann));
      const gap = (await textGaps(ann)).find(x => x.id === 'psBuy' && x.side === 'under' && /^div#psMsg/.test(x.el));
      t.ok(gap && gap.gap >= 10, 'the answer stays clear of the buy button and its edge: 12 px to the letters (as in t_text_gap.js)', gap);
      t.eq((await calls(ann, 'owned')).filter(c => c[1]).length, 1, 'only this button asks Apple to look again (iOS may ask the password)');
      await restore('#psRestore', { ok: false });
      t.ok(/lukte nu niet/.test(await said(ann)), 'Apple away or cancelled', await said(ann));
      const one = { list: [{ id: '2', jws: 'jws-2', product: PLUS, finished: true }] };
      for (const [state, text] of [['orphan', /heeft nog geen familie/], ['ahead', /heeft al een pas/], ['over', /geen pas die nog loopt/]]) {
        answers['/apple'] = { state }; await restore('#psRestore', one);
        t.ok(text.test(await said(ann)), state, await said(ann));
      }
      answers['/apple'] = { state: 'granted', product: PLUS, cid: 'cold', until: LIFE, life: 'big', name: 'Familie Jansen' };
      await restore('#psRestore', one);
      t.ok(/“Familie Jansen”. Vraag daar iemand/.test(await said(ann)), 'taken out of that family: ask someone in it', await said(ann));
      sent.length = 0;
      answers['/apple'] = b => b.jws === 'jws-1' ? { state: 'over' } : { state: 'granted', product: PLUS, cid: 'cbridge', until: LIFE, life: 'big' };
      await restore('#psRestore', { list: [{ id: '1', jws: 'jws-1', product: YEAR, finished: true }, { id: '2', jws: 'jws-2', product: PLUS, finished: true }, { id: '3', jws: 'jws-3', product: YEAR, revoked: true }] });
      t.eq(sent.filter(s => s.path === '/apple').map(s => s.body), [{ jws: 'jws-1', cid: 'cbridge', restore: true }, { jws: 'jws-2', cid: 'cbridge', restore: true }], 'every purchase but the refunded one goes to the server');
      t.ok(/Je pas staat er weer op/.test(await said(ann)), 'restored', await said(ann));
      // a new phone, a new player: the pass is on a family she is not in yet
      await ann.evaluate(() => openSettings()); await sleep(100);
      answers['/apple'] = { state: 'granted', product: PLUS, cid: 'cold', until: LIFE, life: 'big', name: 'Familie Jansen', invite: 'KX7P2QRM' };
      await restore('#mPassBack', { list: [{ id: '2', jws: 'jws-2', product: PLUS, finished: true }] });
      t.ok(/Familie Jansen/.test((await modal(ann)).text), 'says which family', await modal(ann));
      await click(ann, '#pbGo'); await sleep(500);
      t.ok(/Familie Jansen/.test((await modal(ann)).text) && (await modal(ann)).buttons.some(b => /^iv/.test(b)), 'and leads to it', await modal(ann));
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'iphone pay: the solo pass, a year without ads for one player',
    async run(t, { FakeDB, sleep, modal, click }) {
      const sent = [];
      const ann = await t.phone({ db: dbWith(FakeDB), state: ANN, routes: [on(), server(sent, { '/apple/start': { state: 'ok', ticket: TICKET }, '/apple': { state: 'granted', product: SOLO, pid: 'test-ann', until: NOW + 365 * DAY } })] });
      await ann.evaluate(() => { DB_AUTH = 'tok-u1-1'; passStart(); }); await sleep(200);
      await ann.evaluate(() => { window.__then = 0; adChoice(() => { window.__then++; }); }); await sleep(200);
      t.ok(/€\s4,99/.test((await modal(ann)).text), 'Apple\'s price', (await modal(ann)).text);
      await click(ann, '#adSolo'); await sleep(600);
      t.eq(sent[0].body, { product: SOLO }, 'no family');
      t.eq((await calls(ann, 'buy')).concat(await calls(ann, 'finish')), [['buy', SOLO, TICKET], ['finish', '71']], 'bought and closed');
      t.eq(await ann.evaluate(() => [S.ads.soloUntil, window.__then]), [NOW + 365 * DAY, 1], 'no ads for a year, and the game goes on');
    },
  },
  {
    name: 'iphone pay: as shipped (off) the iPhone app sells nothing and never names the website, also with the live sale switch on; a pass code neither',
    async run(t, { FakeDB, sleep, modal, click }) {
      const sent = [], db = dbWith(FakeDB); db.set('sale/pass', true);
      const off = await t.phone({ db, state: ANN, routes: [on('RULES.apple.pay = false; RULES.circles.pass = false; RULES.ads.web = true; RULES.ads.webTest = true; RULES.ads.client = "ca-pub-1234567890123456";'), server(sent, { '/voucher': { found: true, life: 'big' } })] });
      await off.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return null; }; return fetchCircleRanking(); }); await sleep(300);
      t.eq(await off.evaluate(() => [RULES.apple.pay, familyPass.on(), familyPass.way(), adSoloOn(), adsApp()]), [false, false, '', false, false], 'nothing for sale, no web ads');
      await off.evaluate(() => openCircles());
      t.ok(!(await modal(off)).buttons.includes('ciPass'), 'no pass button in the family');
      await off.evaluate(() => { familyPass.offer('cbridge', circleData.list.cbridge); }); await sleep(100);
      t.ok(!OTHER_WAYS.test((await modal(off)).text) && !(await modal(off)).buttons.includes('psBuy'), 'nor on the screen itself', await modal(off));
      await off.evaluate(() => { familyPass.offer(); }); await sleep(50);
      t.ok(!/binnenkort|reclame/.test((await modal(off)).text), 'no promise of something coming', (await modal(off)).text);
      await off.evaluate(() => askInviteCode()); await sleep(50);
      t.ok(!/pas/i.test((await modal(off)).text), 'asks for an invitation code, not a pass code', (await modal(off)).text);
      await off.evaluate(() => openSettings());
      t.eq((await modal(off)).buttons.filter(b => ['mPassBack', 'mGoogle'].includes(b)), [], 'nothing new in Settings');
      t.ok((await modal(off)).buttons.includes('mDelete'), 'delete my data is there (Apple 5.1.1(v))');
      await off.evaluate(() => { closeModal(); return offerInvite('PASS2345'); }); await sleep(200);
      t.ok(/Deze code werkt hier niet/.test(await said(off)) && !sent.length, 'a pass code of the website is not taken, and not looked up', await said(off));
      t.eq([await calls(off, 'connect'), await off.evaluate(() => window.__opened)], [[], []], 'the App Store is never asked, the website never opened');
      // on sale, but an app without the buying part (an older one): the same
      const old = await t.phone({ db: dbWith(FakeDB), state: ANN, routes: [on('delete window.Ios.passBuy;'), server(sent, {})] });
      t.eq(await old.evaluate(() => [familyPass.on(), familyPass.way()]), [false, ''], 'an app that cannot buy');
    },
  },
  // ---------- signing in ----------
  {
    name: 'iphone login: Apple first with Google beside it, on the same invisible account; the token is tied to our question',
    async run(t, { FakeDB, sleep, modal, click }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: { pid: 'test-apple', level: 6 }, db, routes: [on('RULES.apple.login = true; RULES.apple.googleClient = "ios-1.apps.googleusercontent.com";')], init: LOGIN });
      await p.evaluate(() => pushScore()); await sleep(400);
      await p.evaluate(() => { __mj.show('home'); maybeOfferGoogle(); }); await sleep(200);
      const m = await modal(p);
      t.eq(m.buttons, ['lApple', 'lGoogle', 'gLater'], 'Apple, Google, or not now');
      t.eq(await p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(); return Math.round(r('#lApple').width - r('#lGoogle').width) + Math.round(r('#lApple').height - r('#lGoogle').height); }), 0, 'equally big');
      t.eq(await p.evaluate(() => ['nl', 'en'].flatMap(l => { S.lang = l; askLogin(null); return [...document.querySelectorAll('.login-btn')].filter(b => { const o = b.getBoundingClientRect(), i = b.querySelector('b').getBoundingClientRect(), g = b.querySelector('svg').getBoundingClientRect(); return g.left < o.left + 12 || i.right > o.right - 12; }).map(b => l + ' ' + b.id); }).concat((S.lang = 'nl', askLogin(null), []))), [], 'logo and words stay well inside the buttons');
      await click(p, '#lApple'); await sleep(300);
      t.eq(await p.evaluate(() => [Auth.linked(), document.querySelector('#lApple').disabled]), [false, false], 'cancelled at Apple: nothing changed, and it can be tried again');
      await p.evaluate(() => { window.Ios.says.apple = window.__appleSays; });
      await click(p, '#lApple'); await sleep(800);
      t.eq(await p.evaluate(() => [Auth.uid(), Auth.linkedTo('apple'), Auth.linkedTo('google'), __mj.S.pid]), ['u1', true, false, 'test-apple'], 'same account, same player');
      t.eq(db.get('owners/test-apple').uid, 'u1', 'the player still belongs to it');
      t.eq(db.auth.nonces, [(await calls(p, 'apple')).pop()[1]], 'Firebase gets the nonce whose hash is in Apple\'s token');
      await p.evaluate(() => openSettings()); await sleep(100);
      t.ok(/Bewaard met Apple/.test((await modal(p)).text), 'Settings say so', (await modal(p)).text);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'iphone login: the same Apple account on a new phone brings the player back; without a Google client only Apple is offered',
    async run(t, { FakeDB, sleep, modal, click }) {
      const db = new FakeDB({ scores: { 'test-old': { name: 'Rosita', avatar: '🌷', frame: 'none', level: 41, points: 9000, t: NOW - 9e6 } }, plays: { 'test-old': { a: { k: 'end', r: 'win', lv: 40, st: 3, sc: 500, t: NOW - 9e6 } } },
        owners: { 'test-old': { uid: 'u9', t: NOW - 9e6 } }, pidOf: { u9: 'test-old' } });
      db.auth = { signUps: 0, refreshes: 0, fail: false, n: 0, links: { 'a-1': 'u9' } };
      const p = await t.phone({ state: { pid: 'test-new', level: 3 }, db, routes: [on('RULES.apple.login = true;')], init: LOGIN });
      await p.evaluate(() => pushScore()); await sleep(400);
      await p.evaluate(() => { window.Ios.says.apple = window.__appleSays; askLogin(null); }); await sleep(100);
      t.eq((await modal(p)).buttons, ['lApple', 'gLater'], 'without a Google client only Apple');
      await click(p, '#lApple'); await sleep(900);
      t.ok(/Rosita/.test((await modal(p)).title), 'asks to continue as that player');
      await click(p, '#gsYes');
      await p.waitForFunction(() => window.__mjReady === true && window.__mj && __mj.S.pid === 'test-old', null, { timeout: 8000 }); await sleep(300);
      t.eq(await p.evaluate(() => [Auth.uid(), Auth.owns('test-old'), Auth.linkedTo('apple')]), ['u9', true, true], 'the phone plays as that player, on its account');
    },
  },
  {
    name: 'iphone login: "delete my data" also ends the link with Apple; cancelling that keeps the request; Google alone is never offered',
    async run(t, { FakeDB, sleep, modal, click }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ state: { pid: 'test-apple', level: 6 }, db, routes: [on('RULES.apple.login = true;')], init: LOGIN });
      await p.evaluate(() => pushScore()); await sleep(400);
      await p.evaluate(() => { window.Ios.says.apple = window.__appleSays; return appleLogin(null); });
      await p.evaluate(() => confirmDeleteData()); await sleep(100);
      t.ok(/Apple vraagt hierna/.test((await modal(p)).text), 'told beforehand', (await modal(p)).text);
      await click(p, '#delYes'); await sleep(700);
      t.eq(db.auth.revoked, [{ providerId: 'apple.com', tokenType: '3', token: 'code-1', uid: 'u1' }], 'Apple\'s link is ended with the fresh code');
      t.ok(db.get('deletions/test-apple') && await p.evaluate(() => S.delAsked > 0), 'the request is sent');
      await p.evaluate(() => { delete S.delAsked; window.Ios.says.apple = null; confirmDeleteData(); }); await sleep(100);
      await click(p, '#delYes'); await sleep(500);
      t.ok(await p.evaluate(() => S.delAsked > 0) && db.auth.revoked.length === 1, 'cancelled at Apple: the request stands');
      const g = await t.phone({ state: { pid: 'test-apple', level: 6 }, db: new FakeDB({ scores: {} }), routes: [on('RULES.apple.googleClient = "ios-1.apps.googleusercontent.com";')], init: LOGIN });
      t.eq(await g.evaluate(() => [googleOn(), loginOn(), maybeOfferGoogle()]), [false, false, false], 'switch off: no Google without Apple beside it (guideline 4.8)');
    },
  },
];
// in the page: sign-in is on, and what Apple gives: a token with (a stand-in for) the SHA-256 of the nonce in it, and a code
function LOGIN() {
  window.__fbKey = 'test-key'; window.__gClient = 'client-1.apps.googleusercontent.com';
  window.__appleSays = nonce => ({ type: 'token', code: 'code-1', token: ['e30', btoa(JSON.stringify({ iss: 'https://appleid.apple.com', sub: 'a-1', nonce: 'sha256:' + nonce })).replace(/=+$/, ''), 'sig'].join('.') });
}
