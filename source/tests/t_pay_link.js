/* "Laat iemand anders betalen" (features/paying/pass.js passGift; the owner, 31 Dec 2026: the gift goes by link, nobody
   passes a code on). The button sends the link of the pay page with the family in it. Pressing it turns nothing on: the pass
   comes only when the server sees a payment as paid (source/functions/test/flow.test.js). Only where paying goes by the
   website: a store app may not point to paying outside the store. */
'use strict';

const DAY = 864e5;
const NOW = Date.parse('2026-10-07T15:00:00');      // the tests' fixed clock (lib.js TODAY)
const card = (name, level) => ({ name, avatar: '😊', points: level * 100, level, j: 3, t: NOW - 30 * DAY });
const on = (extra = '') => [[/\/js\/rules\.js/, async route => {
  const res = await route.fetch();
  route.fulfill({ response: res, body: (await res.text()) + `\nRULES.circles.on = true; RULES.circles.pass = true;\n${extra}\n` });
}]];
const PLAY = `window.Android = { calls: [], vibrate() {},
  passConnect() { setTimeout(() => window.passEvent(JSON.stringify({ type: 'info', ready: true, price: '€ 21,49' })), 10); },
  passBuy() {}, passOwned() {}, installer() { return 'com.android.vending'; } };`;
const dbWith = (FakeDB, name = 'Bridgeclub') => new FakeDB({
  scores: { 'test-ann': { name: 'Ann', level: 40, points: 4000, t: 1 } },
  founders: { count: 3, of: {}, free: {} },
  circles: { cbridge: { name, owner: 'test-ann', kind: 'extra', cap: 8, n: 2, t: NOW - 30 * DAY,
    trial: { start: NOW - 20 * DAY }, members: { 'test-ann': card('Ann', 40), 'test-bob': card('Bob', 51) } } },
  myCircles: { 'test-ann': { cbridge: NOW - 30 * DAY } },
});
const passScreenOf = async (t, { sleep, click }, db, extra, size) => {
  const ann = await t.phone({ db, routes: on(extra), ...(size ? { size } : {}), state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cbridge' } });
  await ann.evaluate(() => fetchCircleRanking()); await sleep(300);
  await ann.evaluate(() => { window.shared = []; window.opened = []; window.open = u => { window.opened.push(u); return {}; };
    navigator.share = async d => { window.shared.push(d); }; openCircles(); });
  await click(ann, '#ciPass'); await ann.waitForSelector('#psClose'); await sleep(300);
  return ann;
};

module.exports = [
  {
    name: 'pay link: "Laat iemand anders betalen" sends the pay page of this family, and turns nothing on',
    async run(t, h) {
      const db = dbWith(h.FakeDB), ann = await passScreenOf(t, h, db);
      const before = await ann.evaluate(() => JSON.stringify([S.passWebAt || 0, S.passTokens || {}]));
      t.ok(await ann.evaluate(() => /Laat iemand anders betalen/.test(document.querySelector('#psGift')?.innerText || '')), 'the button stands under the buy button');
      await h.click(ann, '#psGift'); await h.sleep(600);
      const sent = await ann.evaluate(() => window.shared);
      t.eq(sent.length, 1, 'one message goes to the share sheet', sent);
      const code = (/[?&]c=([^&]+)/.exec(sent[0].url) || [])[1];
      t.ok(/^https:\/\/omasmahjong\.nl\/familiepas\/\?c=/.test(sent[0].url) && code, 'the link is the pay page with the family in it', sent[0].url);
      t.eq((db.get(`invites/${code}`) || {}).cid, 'cbridge', 'the code in the link is this family\'s');
      t.ok(/Bridgeclub/.test(sent[0].text) && !new RegExp(code).test(sent[0].text), 'the words name the family, never the code', sent[0].text);
      t.eq(await ann.evaluate(() => window.opened), [], 'the sender is not sent to the pay page');
      t.eq(db.get('circles/cbridge/pass') || null, null, 'pressing the button gives no pass: only a payment does');
      t.eq(await ann.evaluate(() => JSON.stringify([S.passWebAt || 0, S.passTokens || {}])), before, 'and nothing is noted as bought on this phone');
      t.ok(await ann.evaluate(() => !!document.querySelector('#psBuy')), 'the buy button still stands');
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    name: 'pay link: not in the app from Google Play, where paying goes through the store',
    async run(t, h) {
      const ann = await passScreenOf(t, h, dbWith(h.FakeDB), PLAY);
      t.ok(await ann.evaluate(() => !document.querySelector('#psGift')), 'no button that points outside the store');
      t.ok(!/omasmahjong\.nl|website/i.test((await h.modal(ann)).text), 'and no word about the website', (await h.modal(ann)).text);
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    // the family the game makes by itself is called "Familie van Ann": the message must not say "familie Familie van Ann"
    name: 'pay link: the message reads well for a family called "Familie van …"',
    async run(t, h) {
      const ann = await passScreenOf(t, h, dbWith(h.FakeDB, 'Familie van Ann'));
      await h.click(ann, '#psGift'); await h.sleep(600);
      const text = ((await ann.evaluate(() => window.shared))[0] || {}).text || '';
      t.ok(/Familie van Ann/.test(text), 'the words name the family', text);
      t.ok(!/famil(ie|y) “?Familie/i.test(text), 'and say "familie" once', text);
      const en = await ann.evaluate(() => [0, 1].map(i => TEXT.passGiftMsg[i]("Ann's family")));
      t.ok(en.every(s => !/famil(ie|y) “?Ann's family/i.test(s)), 'also for "Ann\'s family"', en);
      t.eq(ann.errors, [], 'no errors');
    },
  },
  {
    // docs/screens.md: a button in a pop-up is the same on every phone, only its words may get smaller letters
    name: 'pay link: the button is as high on the smallest phone as on a big one, on one line',
    async run(t, h) {
      const seen = [];
      for (const size of [[392, 785], [320, 568]]) {
        const ann = await passScreenOf(t, h, dbWith(h.FakeDB), '', size);
        seen.push(await ann.evaluate(() => { const b = document.querySelector('#psGift'), r = document.createRange(); r.selectNodeContents(b);
          return { high: b.offsetHeight, lines: new Set([...r.getClientRects()].map(q => Math.round(q.top))).size, wide: b.scrollWidth <= b.clientWidth }; }));
        t.eq(ann.errors, [], 'no errors');
      }
      t.ok(seen[0].high >= 44, 'a real button', seen);
      t.eq(seen[1].high, seen[0].high, 'the same height on both phones', seen);
      t.ok(seen.every(s => s.lines === 1 && s.wide), 'one line that fits, on both', seen);
    },
  },
];
