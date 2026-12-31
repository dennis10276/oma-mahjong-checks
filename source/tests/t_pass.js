/* The Familiepas (features/paying/pass.js): in a browser it goes to the website with the circle's invite code; in the
   Android app it goes through Google Play (a fake window.Android here) and never mentions the website; the server's
   answer puts the pass on the circle; grandma never sees it. The server itself is tested in source/functions/test. */
'use strict';

const DAY = 864e5;
const NOW = Date.parse('2026-10-07T15:00:00');      // the tests' fixed clock (lib.js TODAY)
const card = (name, level) => ({ name, avatar: '😊', points: level * 100, level, j: 3, t: NOW - 30 * DAY });
// circles and the pass switched on before any script runs
const on = (extra = '') => [[/\/js\/rules\.js/, async route => {
  const res = await route.fetch();
  route.fulfill({ response: res, body: (await res.text()) + `\nRULES.circles.on = true; RULES.circles.pass = true;\n${extra}\n` });
}]];
// a fake Play Billing bridge, as MainActivity/PassBilling give it to the game
const fakeAndroid = `window.Android = { calls: [],
  vibrate() {},
  passConnect() { this.calls.push(['connect']); setTimeout(() => window.passEvent(JSON.stringify({ type: 'info', ready: true, price: '€ 21,49' })), 10); },
  passBuy(cid, account) { this.calls.push(['buy', cid, account]); setTimeout(() => window.passEvent(JSON.stringify({ type: 'bought', token: 'tok-play-1', state: 'paid', cid })), 10); },
  passOwned() { this.calls.push(['owned']); }, installer() { return 'com.android.vending'; } };`;
const dbWith = (FakeDB, circle) => new FakeDB({
  scores: { 'test-ann': { name: 'Ann', level: 40, points: 4000, t: 1 } },
  founders: { count: 3, of: {}, free: {} },
  circles: { cbridge: { name: 'Bridgeclub', owner: 'test-ann', kind: 'extra', cap: 8, n: 2, t: NOW - 30 * DAY,
    trial: { start: NOW - 20 * DAY }, members: { 'test-ann': card('Ann', 40), 'test-bob': card('Bob', 51) }, ...circle } },
  myCircles: { 'test-ann': { cbridge: NOW - 30 * DAY } },
});

// the server's /play: `how(n)` says what happens to request n: 'hang' (no answer ever), 'drop' (no connection), a status, or 'ok'
const playServer = (db, how) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }, sent = [];
  const route = [/cloudfunctions\.net\/passApi\/play/, async route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    sent.push(JSON.parse(req.postData()));
    const h = how(sent.length);
    if (h === 'hang') return;
    if (h === 'drop') return route.abort();
    if (h !== 'ok') return route.fulfill({ status: h, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ state: h === 401 ? 'signed-out' : 'error' }) });
    const { cid } = sent[sent.length - 1], until = NOW + 365 * DAY, solo = cid === 'test-ann';
    db.set(solo ? `adFree/${cid}` : `circles/${cid}/pass`, { until, by: 'test-ann', src: 'play', orders: { k1: NOW } });
    route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ state: 'granted', [solo ? 'pid' : 'cid']: cid, until }) });
  }];
  return { sent, route };
};
const buyPass = async (ann, { sleep, click }) => {
  await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
  await ann.evaluate(() => { DB_AUTH = 'tok-u1-1'; LOG.requestMs = 400; openCircles(); });
  await click(ann, '#ciPass'); await ann.waitForSelector('#psBuy');
  await click(ann, '#psBuy');
  await ann.waitForFunction(() => /Betaald, maar we konden het nog niet nakijken/.test(document.querySelector('#psMsg')?.innerText || ''), null, { timeout: 5000 });
};
const passGone = ann => ann.waitForFunction(() => !Object.keys(S.passTokens || {}).length, null, { timeout: 5000 });
const comeBack = ann => ann.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

module.exports = [
  {
    name: 'family pass: in a browser it opens the website with the circle\'s invite code',
    async run(t, { FakeDB, sleep, modal, click }) {
      const db = dbWith(FakeDB, {});
      const ann = await t.phone({ db, routes: on(), state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
      await ann.evaluate(() => { window.__opened = []; window.open = (u, n) => { window.__opened.push(u); return null; }; openCircles(); });
      t.ok((await modal(ann)).buttons.includes('ciPass'), 'a sleeping extra circle offers the pass', await modal(ann));
      await click(ann, '#ciPass'); await sleep(200);
      const m = await modal(ann);
      t.eq(m.title, 'Familiepas+', 'the pass screen: the Familiepas+ while places among the first 500 are left');
      t.ok(/€\s19,99/.test(m.text) && /iDEAL/.test(m.text) && /Geen abonnement/.test(m.text), 'price, website payment, not a subscription', m.text);
      await click(ann, '#psBuy'); await sleep(500);
      const opened = await ann.evaluate(() => window.__opened);
      const code = await ann.evaluate(() => S.circleCodes && S.circleCodes.cbridge);
      t.ok(code && db.get('invites/' + code + '/cid') === 'cbridge', 'an invite code for the circle', code);
      t.eq(opened[0], `https://omasmahjong.nl/familiepas/?c=${code}`, 'the website opens with that code');
      t.eq(db.get('circles/cbridge/pass'), null, 'the phone never writes the pass itself');
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family pass: in the Android app it goes through Google Play, the server\'s answer shows, no website anywhere',
    async run(t, { FakeDB, sleep, modal, click }) {
      const db = dbWith(FakeDB, {});
      const sent = [];
      const routes = [...on(fakeAndroid), [/cloudfunctions\.net\/passApi\/play/, async route => {
        const req = route.request();
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
        sent.push({ body: JSON.parse(req.postData()), auth: req.headers().authorization });
        // what the server does: a year on the circle
        db.set('circles/cbridge/pass', { until: NOW + 365 * DAY, by: 'test-ann', src: 'play', orders: { k1: NOW } });
        route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ state: 'granted', cid: 'cbridge', until: NOW + 365 * DAY }) });
      }]];
      const ann = await t.phone({ db, routes, state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
      await ann.evaluate(() => { DB_AUTH = 'tok-u1-1'; openCircles(); });
      await click(ann, '#ciPass'); await sleep(300);
      const m = await modal(ann);
      t.ok(/€\s21,49/.test(m.text), 'Play\'s own price', m.text);
      t.ok(!/iDEAL|website|omajong\.nl\/familiepas|Mollie|iPhone/i.test(m.text), 'no other way to pay is mentioned in the app', m.text);
      await click(ann, '#psBuy'); await sleep(900);
      const calls = await ann.evaluate(() => window.Android.calls.filter(c => c[0] === 'buy'));
      t.ok(calls.length === 1 && calls[0][1] === 'cbridge' && /^p[0-9a-z]+$/.test(calls[0][2]), 'Play is asked for this circle, with a stand-in for the player id', calls);
      t.ok(sent.length === 1 && sent[0].body.token === 'tok-play-1' && sent[0].body.cid === 'cbridge' && sent[0].auth === 'Bearer tok-u1-1', 'the purchase goes to the server, signed in', sent);
      t.ok(/Gelukt! De Familiepas loopt tot/.test((await modal(ann)).text), 'done', (await modal(ann)).text);
      // the price from Play comes in late (a slow phone): the screen is drawn again and must keep saying it (23 Dec 2026)
      await ann.evaluate(() => window.passEvent(JSON.stringify({ type: 'info', ready: true, price: '€ 21,49' })));
      t.ok(/Gelukt! De Familiepas loopt tot/.test((await modal(ann)).text), 'still says so after a late price', (await modal(ann)).text);
      t.eq(await ann.evaluate(() => Object.keys(S.passTokens || {}).length), 0, 'nothing left to hand over');
      t.eq(await ann.evaluate(() => Circles.state(Fam.list.cbridge).id), 'free', 'the circle has its ranking back');
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family pass: an unfinished Play purchase is handed over at the next start; the server down keeps it',
    async run(t, { FakeDB, sleep }) {
      const db = dbWith(FakeDB, {});
      let up = false, posts = 0;
      const routes = [...on(fakeAndroid.replace("passOwned() { this.calls.push(['owned']); }",
        "passOwned() { this.calls.push(['owned']); setTimeout(() => window.passEvent(JSON.stringify({ type: 'owned', list: [{ token: 'tok-late', state: 'paid', acked: false, cid: 'cbridge' }] })), 10); }")),
      [/cloudfunctions\.net\/passApi\/play/, async route => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
        posts++;
        if (!up) return route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: '' });
        route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ state: 'granted', cid: 'cbridge', until: NOW + 365 * DAY }) });
      }]];
      const ann = await t.phone({ db, routes, state: { level: 40, pid: 'test-ann', name: 'Ann', passTokens: { 'tok-late': { cid: 'cbridge', t: NOW - 60000 } } } });
      await ann.evaluate(() => { DB_AUTH = 'tok-u1-1'; passStart(); }); await sleep(800);
      t.ok(posts >= 1, 'handed over at start', posts);
      t.ok(await ann.evaluate(() => !!S.passTokens['tok-late']), 'kept while the server cannot be reached');
      up = true;
      await ann.evaluate(() => passStart());
      await ann.waitForFunction(() => !Object.keys(S.passTokens).length, null, { timeout: 15000 }).catch(() => { });   // (0.8 s was too short on a busy PC)
      t.eq(await ann.evaluate(() => Object.keys(S.passTokens).length), 0, 'gone once the server has it');
    },
  },
  {
    name: 'family pass: paid and the server never answers: the player is told, and the next try by itself brings the pass',
    async run(t, h) {
      // 22 Dec 2026: the request had no time limit, so nothing was said and no new try was made until a restart
      const db = dbWith(h.FakeDB, {});
      const srv = playServer(db, n => n === 1 ? 'hang' : n === 2 ? 401 : 'ok');
      const ann = await t.phone({ db, routes: [...on(fakeAndroid), srv.route], state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => { passAgainMs = 1000; });
      await buyPass(ann, h);
      t.eq(await ann.evaluate(() => [Object.keys(S.passTokens), document.querySelector('#psBuy').disabled]), [['tok-play-1'], true], 'the purchase is kept, and nobody can pay twice');
      await passGone(ann);
      await ann.waitForFunction(() => /Gelukt! De Familiepas loopt tot/.test(document.querySelector('#modalBox').innerText), null, { timeout: 5000 });
      t.eq(srv.sent.map(x => x.token + ' ' + x.cid), Array(3).fill('tok-play-1 cbridge'), 'three tries of the same purchase: no answer, sign-in run out, done');
      t.ok(await ann.evaluate(() => !!Fam.list.cbridge.pass), 'the family has its pass');
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family pass: paid and the internet drops: a new try when the internet or the game comes back, without a restart',
    async run(t, h) {
      const phone = async () => {
        const db = dbWith(h.FakeDB, {}), st = { how: 'drop' }, srv = playServer(db, () => st.how);
        const ann = await t.phone({ db, routes: [...on(fakeAndroid), srv.route], state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
        await buyPass(ann, h);
        return { ann, st, srv };
      };
      const a = await phone();
      await a.ann.evaluate(() => dispatchEvent(new Event('online'))); await h.sleep(500);
      t.ok(a.srv.sent.length === 2 && await a.ann.evaluate(() => !!S.passTokens['tok-play-1']), 'still no connection: tried, and kept', a.srv.sent.length);
      a.st.how = 'ok';
      await a.ann.evaluate(() => dispatchEvent(new Event('online')));
      await passGone(a.ann);
      await a.ann.waitForFunction(() => /Gelukt! De Familiepas loopt tot/.test(document.querySelector('#modalBox').innerText), null, { timeout: 5000 });
      t.eq(a.ann.errors, [], 'no errors');
      // the pass screen is closed and the game was put away; an ad-free pass that is still waiting comes along
      const b = await phone();
      b.st.how = 'ok';
      await b.ann.evaluate(() => { document.querySelector('#psClose').click(); S.passTokens['tok-solo'] = { cid: S.pid, t: Date.now() }; });
      await comeBack(b.ann);
      await passGone(b.ann);
      await b.ann.waitForFunction(() => !!Fam.list.cbridge.pass && S.ads && S.ads.soloUntil > Date.now(), null, { timeout: 5000 });
      await comeBack(b.ann); await h.sleep(400);
      t.eq(b.srv.sent.slice(1).map(x => x.token).sort(), ['tok-play-1', 'tok-solo'], 'each once, and nothing more is sent afterwards');
      t.eq(b.ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family pass: the app was closed while paying: Google is asked at every start, also when the phone knows nothing of it',
    async run(t, { FakeDB }) {
      const google = fakeAndroid.replace("passOwned() { this.calls.push(['owned']); }",
        "passOwned() { this.calls.push(['owned']); setTimeout(() => window.passEvent(JSON.stringify({ type: 'owned', list: [{ product: 'familiepas', token: 'tok-lost', state: 'paid', acked: false, cid: 'cbridge' }] })), 10); }");
      for (const passWant of [{ cid: 'cbridge', t: NOW - 60000 }, null]) {
        const db = dbWith(FakeDB, {}), srv = playServer(db, () => 'ok');
        const ann = await t.phone({ db, routes: [...on(google), srv.route], state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge', passWant } });
        await ann.evaluate(() => { DB_AUTH = 'tok-u1-1'; passStart(); });
        await ann.waitForFunction(() => Fam.list.cbridge && !!Fam.list.cbridge.pass, null, { timeout: 8000 });
        t.ok(srv.sent.length && srv.sent.every(x => x.token === 'tok-lost' && x.cid === 'cbridge'), 'the purchase reaches the server', srv.sent);
        t.eq(ann.errors, [], 'no errors');
      }
    },
  },
  {
    name: 'family pass: free circles, a pass that runs long, an old app and grandma',
    async run(t, { FakeDB, sleep }) {
      const db = dbWith(FakeDB, { pass: { until: NOW + 200 * DAY, by: 'web', src: 'mollie', orders: { k: NOW } } });
      const ann = await t.phone({ db, routes: on(), state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
      const r = await ann.evaluate(() => ({
        long: passOption(Fam.list.cbridge).id,
        founder: passOption({ kind: 'founder' }).id, legacy: passOption({ kind: 'legacy' }).id,
        life: passOption({ kind: 'founder', pass: { until: Date.UTC(9999, 0, 1) } }).id,
        soon: passOption({ kind: 'extra', pass: { until: Date.now() + 30 * 864e5 } }).id,
        none: passOption({ kind: 'extra' }).id,
      }));
      t.eq(r, { long: 'ahead', founder: 'buy', legacy: 'free', life: 'life', soon: 'renew', none: 'buy' }, 'what each circle can buy (a free family can take the pass too)');
      await ann.evaluate(() => openCircles());
      t.ok(!(await ann.evaluate(() => !!document.querySelector('#ciPass'))), 'no pass button when it runs another 200 days');
      // a Play app from before the pass (window.Android without passBuy): never the website
      const old = await t.phone({ db: dbWith(FakeDB, {}), routes: on("window.Android = { vibrate() {}, installer() { return 'com.android.vending'; } };"), state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await old.evaluate(() => fetchCircleRanking()); await sleep(300);
      await old.evaluate(() => familyPass.offer('cbridge', Fam.list.cbridge));
      const txt = await old.evaluate(() => document.querySelector('#modalBox').innerText);
      const buy = await old.evaluate(() => !!document.querySelector('#psBuy'));
      t.ok(/Werk de app bij/.test(txt) && !/iDEAL|website/i.test(txt) && !buy, 'an old app asks for an update, no website', txt);
      // grandma: no pass anywhere
      const oma = await t.phone({ db: dbWith(FakeDB, {}), routes: on(), state: { level: 40, pid: 'test-ann', name: 'Oma', cfg: { super: true }, circleCur: 'cbridge' } });
      t.eq(await oma.evaluate(() => familyPass.on()), false, 'grandma mode never offers the pass');
    },
  },
  {
    name: 'family pass: the live switch, the APK from the website pays on the website, a free family can take it for life',
    async run(t, { FakeDB, sleep, modal, click }) {
      // RULES.circles.pass stays off: only the database switch sale/pass (admin only) puts the pass on sale
      const db = dbWith(FakeDB, { kind: 'founder' });
      db.set('sale/pass', true);
      const offRules = [[/\/js\/rules\.js/, async route => {
        const res = await route.fetch();
        route.fulfill({ response: res, body: (await res.text()) + "\nRULES.circles.on = true; RULES.circles.pass = false;\nwindow.Android = { vibrate() {}, passConnect() {}, passBuy() {}, passOwned() {}, installer() { return 'com.google.android.packageinstaller'; } };\n" });
      }]];
      const ann = await t.phone({ db, routes: offRules, state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
      t.eq(await ann.evaluate(() => familyPass.on()), true, 'on sale by the live switch');
      t.eq(await ann.evaluate(() => familyPass.way()), 'web', 'the APK from the website pays on the website');
      await ann.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return null; }; openCircles(); });
      t.ok((await modal(ann)).buttons.includes('ciPass'), 'a free (founder) family offers the pass too', await modal(ann));
      await click(ann, '#ciPass'); await sleep(200);
      const m = await modal(ann);
      t.ok(/voor altijd/.test(m.text) && /Familiepas\+/.test(m.text) && /familie van 24/.test(m.text) && !/drie families/.test(m.text), 'before player 500: for life, Familiepas+, one family of 24 (31 Dec 2026: no choice of three families of 8 any more)', m.text);
      t.ok(!/na een jaar stopt/.test(m.text), 'no "stops after a year" before player 500', m.text);
      await click(ann, '#psBuy'); await sleep(500);
      t.ok(/^https:\/\/omasmahjong\.nl\/familiepas\/\?c=[A-Z0-9]{8}$/.test((await ann.evaluate(() => window.__opened))[0] || ''), 'the website opens', await ann.evaluate(() => window.__opened));
      // switch off again: not on sale, no button
      db.set('sale/pass', null);
      await ann.evaluate(() => { closeModal(); return fetchCircleRanking(); }); await sleep(200);
      t.eq(await ann.evaluate(() => familyPass.on()), false, 'off with the switch');
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family pass: room for 24 with a lifetime big pass, a lifetime family, and the 2 more families of a lifetime pass',
    async run(t, { FakeDB, sleep, modal, click }) {
      const LIFE = Date.UTC(9999, 0, 1);
      const eight = Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['test-m' + i, card('M' + i, 10)]));
      const r = await (await t.phone({ db: dbWith(FakeDB, {}), routes: on(), state: { level: 40, pid: 'test-ann', name: 'Ann' } })).evaluate(({ eight, LIFE }) => {
        const c = { kind: 'founder', cap: 8, n: 8, members: eight };
        return {
          full: Circles.isFull(c), pass: Circles.isFull({ ...c, pass: { until: LIFE, life: 'big' } }),
          cap: Circles.capOf({ ...c, pass: { until: LIFE, life: 'big' } }), year: Circles.capOf({ ...c, pass: { until: Date.now() + 864e5 } }), lapsed: Circles.capOf({ ...c, pass: { until: Date.now() - 1 } }),
          more: Circles.capOf({ ...c, pass: { until: LIFE, life: 'more', room: 8 } }), life: Circles.isLife({ pass: { until: LIFE } }),
          founderPass: Circles.state({ kind: 'founder', pass: { until: LIFE } }).pass, legacy: Circles.capOf({ kind: 'legacy', pass: { until: LIFE } }),
        };
      }, { eight, LIFE });
      t.eq(r, { full: true, pass: false, cap: 24, year: 8, lapsed: 8, more: 8, life: true, founderPass: true, legacy: null }, 'places: 24 only with a lifetime big pass; a yearly pass stays at 8 (owner, 16 Dec)');

      // Ann bought "2 more families": her own second family gets one right away when she makes it
      const db = dbWith(FakeDB, { kind: 'founder', pass: { until: LIFE, life: 'more', room: 8 } });
      db.set('founders/of/test-ann', 3); db.set('founders/free/test-ann', 'cbridge'); db.set('lifeCredits/test-ann', { left: 2 });
      const asked = [];
      const routes = [...on(), [/cloudfunctions\.net\/passApi\/life/, async route => {
        const req = route.request();
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
        const cid = JSON.parse(req.postData()).cid; asked.push(cid);
        db.set(`circles/${cid}/pass`, { until: LIFE, life: 'credit', room: 8 }); db.set('lifeCredits/test-ann/left', 1);
        route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ state: 'granted', cid, until: LIFE }) });
      }]];
      const ann = await t.phone({ db, routes, state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
      await ann.evaluate(() => { DB_AUTH = 'tok-u1-1'; openCircles(); });
      const panel = await modal(ann);
      t.ok(/Familiepas\+ voor altijd/.test(panel.text) && !panel.buttons.includes('ciPass'), 'the lifetime family says so and offers nothing to buy', panel);
      await click(ann, '#ciNew'); await sleep(200);
      t.ok(/nog 2 families/.test((await modal(ann)).text), 'starting a family: it will be one of her 2', (await modal(ann)).text);
      await ann.fill('#ciName', 'Bridge');
      await click(ann, '#ciMake'); await sleep(1200);
      const cid = await ann.evaluate(() => S.circleCur);
      t.ok(cid !== 'cbridge' && asked[0] === cid, 'the new family is handed to the server', { cid, asked });
      t.eq(await ann.evaluate(c => Fam.credits, cid), 1, 'one left');
      t.eq(db.get(`circles/${cid}/kind`), 'extra', 'still an extra family, with a lifetime pass');
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    // a lifetime pass ends in the year 9999, and its buyer read "Gelukt! De Familiepas loopt tot 1 januari."
    name: 'family pass: whoever buys the lifetime pass in the app reads that it is for life, not an end date',
    async run(t, h) {
      const LIFE = Date.UTC(9999, 0, 1), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
      for (const [lang, want] of [['nl', 'Gelukt! De Familiepas+ is voor altijd'], ['en', 'Done! The Family Pass+ is for life']]) {
        const db = dbWith(h.FakeDB, {});
        const ann = await t.phone({ db, routes: [...on(fakeAndroid), [/cloudfunctions\.net\/passApi\/play/, route => {
          if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
          db.set('circles/cbridge/pass', { until: LIFE, life: 'big', by: 'test-ann', src: 'play' });
          route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ state: 'granted', cid: 'cbridge', until: LIFE }) });
        }]], state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge', lang } });
        await ann.evaluate(() => fetchCircleRanking()); await h.sleep(300);
        await ann.evaluate(() => { DB_AUTH = 'tok-u1-1'; openCircles(); });
        await h.click(ann, '#ciPass'); await ann.waitForSelector('#psBuy');
        await h.click(ann, '#psBuy'); await h.sleep(900);
        const m = await h.modal(ann);
        t.ok(m.text.includes(want) && !/1 januari|January/.test(m.text), lang + ': for life', m.text);
        t.eq(ann.errors, [], 'no errors');
      }
    },
  },
  {
    // the owner, 22 Dec 2026: "As long as the familiepass+ buyers get lifetime and familiepass buyers get yearly"
    name: 'family pass: in the app the Familiepas+ is its own Play product, and the yearly one is only sold after player 250',
    async run(t, { FakeDB, sleep, modal, click }) {
      const LIFE = Date.UTC(9999, 0, 1), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
      const android = fakeAndroid.replace("price: '€ 21,49' }", "price: '€ 21,49', plusReady: true, plusPrice: '€ 19,99' }")
        .replace('passOwned()', `passBuyPlus(cid, account) { this.calls.push(['plus', cid, account]);
          setTimeout(() => window.passEvent(JSON.stringify(window.__owned ? { type: 'error', code: 7 } : { type: 'bought', product: 'familiepasplus', token: 'tok-plus-1', state: 'paid', cid })), 10); },
          passOwned()`);
      const phone = async (count, extra = {}) => {
        const db = dbWith(FakeDB, {}), sent = [];
        db.set('founders/count', count);
        const p = await t.phone({ db, routes: [...on(extra.android || android), [/cloudfunctions\.net\/passApi\/play/, route => {
          const req = route.request();
          if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
          const b = JSON.parse(req.postData()); sent.push(b);
          if (extra.down && sent.length === 1) return route.abort();
          const pass = b.product === 'familiepasplus' ? { until: LIFE, life: 'big' } : { until: NOW + 365 * DAY };
          db.set('circles/cbridge/pass', { ...pass, by: 'test-ann', src: 'play' });
          route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ state: 'granted', cid: 'cbridge', until: pass.until }) });
        }]], state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
        await p.evaluate(() => fetchCircleRanking()); await sleep(300);
        await p.evaluate(() => { DB_AUTH = 'tok-u1-1'; openCircles(); });
        await click(p, '#ciPass'); await sleep(300);
        return { p, sent, calls: () => p.evaluate(() => window.Android.calls.filter(c => c[0] === 'buy' || c[0] === 'plus').map(c => c[0] + ' ' + c[1])) };
      };
      const a = await phone(120);
      let m = await modal(a.p);
      t.ok(/Familiepas\+/.test(m.text) && /19,99/.test(m.text) && !/21,49/.test(m.text), 'the Familiepas+ at its own price', m.text);
      await click(a.p, '#psBuy'); await sleep(700);
      t.eq(await a.calls(), ['plus cbridge'], 'Play opens the Familiepas+');
      t.eq(a.sent, [{ token: 'tok-plus-1', cid: 'cbridge', product: 'familiepasplus' }], 'the server hears which product');
      t.ok(/De Familiepas\+ is voor altijd/.test((await modal(a.p)).text), 'for life', (await modal(a.p)).text);
      // the connection drops: the next try still says which product it was
      const d = await phone(120, { down: true });
      await click(d.p, '#psBuy'); await sleep(500);
      await d.p.evaluate(() => dispatchEvent(new Event('online'))); await sleep(700);
      t.eq(d.sent.map(x => x.product), ['familiepasplus', 'familiepasplus'], 'also at the next try');
      // paid before and not taken in yet: Google says "you own this", so the game asks Google for it
      const o = await phone(120);
      await o.p.evaluate(() => { window.__owned = true; window.Android.calls = []; });
      await click(o.p, '#psBuy'); await sleep(300);
      m = await modal(o.p);
      t.ok(await o.p.evaluate(() => window.Android.calls.some(c => c[0] === 'owned')) && /Betaald, maar/.test(m.text) && !/tweede jaar/.test(m.text), 'the waiting purchase is fetched', m.text);
      // after player 250: the Familiepas, a year
      const y = await phone(250);
      m = await modal(y.p);
      t.ok(!/Familiepas\+/.test(m.text) && !/voor altijd/i.test(m.text) && /21,49/.test(m.text), 'the yearly Familiepas at its own price', m.text);
      await click(y.p, '#psBuy'); await sleep(700);
      t.eq(await y.calls(), ['buy cbridge'], 'Play opens the yearly product');
      t.ok(/loopt tot 7 oktober/.test((await modal(y.p)).text), 'a year', (await modal(y.p)).text);
      // the count of the first 250 is not known: nothing is sold, because the game cannot say which of the two it is
      const u = await phone(120);
      await u.p.evaluate(() => { Fam.countKnown = false; passScreen('cbridge', Fam.list.cbridge); });
      t.ok(!(await modal(u.p)).buttons.includes('psBuy'), 'nothing is sold while the count is unknown');
      // the Familiepas+ is not in Google Play (yet): the yearly one is never sold under its name
      const n = await phone(120, { android: android.replace("plusReady: true, plusPrice: '€ 19,99'", "plusReady: false, plusPrice: ''") });
      t.ok(!(await modal(n.p)).buttons.includes('psBuy'), 'no Familiepas+ in Play: not sold', await modal(n.p));
      for (const x of [a, d, o, y, u, n]) t.eq(x.p.errors.filter(e => !/ERR_FAILED/.test(e)), [], 'no errors');
    },
  },
  {
    name: 'family pass: making a family is quick: the invite sheet comes at once, the slow pass server follows behind',
    async run(t, { FakeDB, sleep, click }) {
      // the owner, 19 Dec 2026 (1.0.5): "Making a family felt a bit slow when making the name before I got to the invite
      // screen". The button waited for the pass server (seconds when it wakes up) and two rounds of reads.
      const LIFE = NOW + 100 * 365 * DAY;
      const db = dbWith(FakeDB, { kind: 'founder', pass: { until: LIFE, life: 'more', room: 8 } });
      db.set('founders/of/test-ann', 3); db.set('founders/free/test-ann', 'cbridge'); db.set('lifeCredits/test-ann', { left: 2 });
      const asked = [];
      const routes = [...on(), [/cloudfunctions\.net\/passApi\/life/, async route => {
        const req = route.request();
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
        const cid = JSON.parse(req.postData()).cid; asked.push(cid);
        await new Promise(r => setTimeout(r, 4000));   // a cold server
        db.set(`circles/${cid}/pass`, { until: LIFE, life: 'credit', room: 8 }); db.set('lifeCredits/test-ann/left', 1);
        route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ state: 'granted', cid, until: LIFE }) });
      }]];
      const ann = await t.phone({ db, routes, state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
      await ann.evaluate(() => { DB_AUTH = 'tok-u1-1'; openCircles(); });
      await click(ann, '#ciNew'); await sleep(200);
      await ann.fill('#ciName', 'Game life');
      const t0 = Date.now();
      await click(ann, '#ciMake');
      const said = await ann.evaluate(() => $('#ciMake') ? $('#ciMake').textContent.trim() : '(sheet already)');
      t.ok(/Familie maken…|sheet already/.test(said), 'the button says at once that it is busy', said);
      await ann.waitForSelector('#ivSend', { timeout: 2500 });
      const took = Date.now() - t0;
      t.ok(took < 2000, 'the invite sheet is there before the pass server answers', took);
      const now = await ann.evaluate(() => ({ cid: S.circleCur, name: Fam.list[S.circleCur]?.name, n: Fam.list[S.circleCur]?.n,
        me: !!Fam.list[S.circleCur]?.members?.['test-ann'], rows: Rank.kept.map(e => e.id) }));
      t.ok(now.cid !== 'cbridge' && now.name === 'Game life' && now.n === 1 && now.me, 'the new family is on the phone at once', now);
      t.eq(now.rows, ['test-ann'], 'its ranking (under the sheet, for the picture) is me alone');
      await ann.waitForFunction(() => Fam.credits === 1 && Fam.list[S.circleCur]?.pass?.life === 'credit', null, { timeout: 8000 });
      t.ok(asked[0] === now.cid, 'the pass still went on the new family', asked);
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family: a family started before level 85 becomes the free one when the seat comes',
    async run(t, { FakeDB, sleep }) {
      const db = dbWith(FakeDB, {});   // Ann (level 40 in scores) started cbridge as an extra family, and has no seat yet
      db.set('founders/count', 3);
      const ann = await t.phone({ db, routes: on(), state: { level: 86, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(400);
      t.eq(db.get('founders/of/test-ann'), 4, 'she took seat 4');
      t.eq(db.get('circles/cbridge/kind'), 'founder', 'her family is now free for life');
      t.eq(db.get('founders/free/test-ann'), 'cbridge', 'and counts as her free one');
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family pass: a pass code bought on the website without a family goes on a new family typed under Enter code',
    async run(t, { FakeDB, sleep, modal, click }) {
      const LIFE = Date.UTC(9999, 0, 1);
      const db = dbWith(FakeDB, {});
      db.set('founders/of/test-ann', 3); db.set('founders/free/test-ann', 'cbridge');
      const asked = [];
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
      const routes = [...on(), [/cloudfunctions\.net\/passApi\/voucher/, route => route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ found: true, used: false, life: 'big' }) })],
        [/cloudfunctions\.net\/passApi\/redeem/, async route => {
          const req = route.request();
          if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
          const b = JSON.parse(req.postData()); asked.push(b);
          db.set(`circles/${b.cid}/pass`, { until: LIFE, life: 'big' });
          route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ state: 'granted', until: LIFE, life: 'big' }) });
        }]];
      const ann = await t.phone({ db, routes, state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
      await ann.evaluate(() => { DB_AUTH = 'tok-u1-1'; askInviteCode(); });
      await ann.fill('#ivCode', 'PASS2345'); await click(ann, '#ivGo'); await sleep(500);
      const m = await modal(ann);
      t.ok(/Je Familiepas/.test(m.title || '') && /plek voor 24/.test(m.text), 'the code is recognised as a Family Pass', m);
      await click(ann, '#vcNew'); await sleep(200);
      t.ok(/De Familiepas gaat er meteen op/.test((await modal(ann)).text), 'make a family for it');
      await ann.fill('#ciName', 'Kleinkinderen');
      await click(ann, '#ciMake'); await sleep(1200);
      const cid = await ann.evaluate(() => S.circleCur);
      t.ok(cid !== 'cbridge' && asked[0] && asked[0].cid === cid && asked[0].code === 'PASS2345', 'the new family gets the pass code', { cid, asked });
      t.eq(db.get(`circles/${cid}/pass/life`), 'big', 'for life');
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family pass: a tester (the test family) is told once about the free Familiepas+, on their own family or for their first',
    async run(t, { FakeDB, sleep, modal, click }) {
      const LIFE = Date.UTC(9999, 0, 1);
      const legacy = { name: 'De testfamilie', owner: 'admin', kind: 'legacy', t: NOW - 90 * DAY, members: { 'test-ann': card('Ann', 40), 'test-bo': card('Bo', 30) } };
      const dbA = new FakeDB({ founders: { count: 40, of: { 'test-ann': 3 } }, scores: {},
        circles: { cfamily: legacy, cown: { name: 'Familie Jansen', owner: 'test-ann', kind: 'founder', cap: 8, n: 1, t: NOW - 5 * DAY,
          pass: { until: LIFE, life: 'big', by: 'tester', src: 'tester' }, members: { 'test-ann': card('Ann', 40) } } },
        myCircles: { 'test-ann': { cfamily: NOW, cown: NOW } } });
      const ann = await t.phone({ db: dbA, routes: on(), state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cfamily' } });
      await ann.evaluate(() => window.__mjBoot); await sleep(400);
      let m = await modal(ann);
      t.ok(/Cadeau voor de testers/.test(m.title || '') && /Familiepas\+ gratis, voor altijd/.test(m.text) && /Familie Jansen/.test(m.text), 'the thank-you names her family', m);
      await click(ann, '#tgGo'); await sleep(500);
      m = await modal(ann);
      t.ok(m.title === 'Familie Jansen' && /Als tester heb je de Familiepas\+ gratis/.test(m.text), 'her family panel says so', m);
      await ann.evaluate(() => { closeModal(); maybeTesterThanks(); }); await sleep(200);
      t.ok(!(await modal(ann)), 'only once', await modal(ann));
      t.eq(ann.errors, [], 'no errors');
      // no family of his own yet, a lifetime credit waits; no gift yet (the tool has not run): no pop-up
      const dbB = new FakeDB({ founders: { count: 40, of: { 'test-bo': 4 } }, scores: {}, lifeCredits: { 'test-bo': { left: 1, big: 1, tester: NOW } },
        circles: { cfamily: legacy }, myCircles: { 'test-bo': { cfamily: NOW } } });
      const bo = await t.phone({ db: dbB, routes: on(), state: { level: 30, pid: 'test-bo', name: 'Bo', circleCur: 'cfamily' } });
      await bo.evaluate(() => window.__mjBoot); await sleep(400);
      m = await modal(bo);
      t.ok(/Maak je eigen familie, dan gaat hij er meteen op/.test(m.text) && m.buttons.includes('tgGo'), 'make a family for it', m);
      const dbC = new FakeDB({ founders: { count: 40, of: { 'test-bo': 4 } }, scores: {}, circles: { cfamily: legacy }, myCircles: { 'test-bo': { cfamily: NOW } } });
      const bo2 = await t.phone({ db: dbC, routes: on(), state: { level: 30, pid: 'test-bo', name: 'Bo', circleCur: 'cfamily' } });
      await bo2.evaluate(() => window.__mjBoot); await sleep(400);
      t.ok(!/testers/.test(JSON.stringify(await modal(bo2))), 'nothing before the gift is really there', await modal(bo2));
    },
  },
  {
    name: 'family pass: back from paying on the website, the open pass screen says so and sells nothing any more',
    async run(t, { FakeDB, sleep, modal, click }) {
      // 23 Dec 2026: only the ranking behind it was drawn again, the buy button of € 19,99 stood there as before
      const LIFE = Date.UTC(9999, 0, 1), db = dbWith(FakeDB, {});
      const ann = await t.phone({ db, routes: on(), state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
      await ann.evaluate(() => { window.open = () => ({}); openCircles(); });
      await click(ann, '#ciPass'); await ann.waitForSelector('#psBuy');
      await click(ann, '#psBuy'); await sleep(100);
      await comeBack(ann); await sleep(400);
      t.ok(await ann.evaluate(() => !!document.querySelector('#psBuy')), 'came back without paying: the button is still there');
      db.set('circles/cbridge/pass', { until: LIFE, life: 'big', by: 'web', src: 'mollie' });
      await comeBack(ann); await sleep(500);
      t.ok(!(await ann.evaluate(() => !!document.querySelector('#psBuy'))) && /Gelukt/.test((await modal(ann)).text), 'paid: it says so, no buy button', (await modal(ann)).text);
      await click(ann, '#psClose'); await comeBack(ann); await sleep(400);
      t.ok(await ann.evaluate(() => modalFree()), 'a closed pass screen stays closed');
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family pass: someone else in the family bought it meanwhile: Google Play is not opened a second time',
    async run(t, { FakeDB, sleep, modal, click }) {
      const LIFE = Date.UTC(9999, 0, 1), db = dbWith(FakeDB, {});
      const ann = await t.phone({ db, routes: on(fakeAndroid), state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
      await ann.evaluate(() => openCircles());
      await click(ann, '#ciPass'); await ann.waitForSelector('#psBuy');
      db.set('circles/cbridge/pass', { until: LIFE, life: 'big', by: 'test-bob', src: 'play' });
      await click(ann, '#psBuy'); await sleep(500);
      t.eq(await ann.evaluate(() => Android.calls.filter(c => /buy|plus/.test(c[0]))), [], 'the shop is not opened, nobody pays for nothing');
      t.ok(!(await ann.evaluate(() => !!document.querySelector('#psBuy'))) && !/Gelukt/.test((await modal(ann)).text), 'the screen shows the pass the family has', (await modal(ann)).text);
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'family pass: an end date in another year shows its year',
    async run(t, { FakeDB, sleep, modal, click }) {
      // bought today it runs to this same day next year: "Familiepas tot 7 oktober" read as if it ended today (23 Dec 2026)
      for (const [lang, want] of [['nl', '7 oktober 2027'], ['en', '7 October 2027']]) {
        const ann = await t.phone({ db: dbWith(FakeDB, { pass: { until: NOW + 365 * DAY, by: 'test-ann', src: 'play' } }), routes: on(), state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge', lang } });
        await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
        await ann.evaluate(() => openCircles());
        t.ok((await modal(ann)).text.includes(want), lang + ': the family screen', (await modal(ann)).text);
        await ann.evaluate(() => familyPass.offer(curCircleId(), curCircle())); await sleep(200);
        t.ok((await modal(ann)).text.includes(want), lang + ': the pass screen', (await modal(ann)).text);
        t.eq(ann.errors, [], 'no errors');
      }
      const soon = await t.phone({ db: dbWith(FakeDB, { pass: { until: NOW + 30 * DAY, by: 'test-ann', src: 'play' } }), routes: on(), state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
      await soon.evaluate(() => fetchCircleRanking()); await sleep(300);
      await soon.evaluate(() => openCircles());
      t.ok(!/2026/.test((await modal(soon)).text), 'this year: no year', (await modal(soon)).text);
    },
  },
];
