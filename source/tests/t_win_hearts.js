'use strict';

const family = {
  pDen: { name: 'Daan', avatar: '😊', points: 40000, level: 27, wk: '2026-10-05', wkPts: 4000 },
  pAnna: { name: 'Anna', avatar: '🌷', points: 30000, level: 15, wk: '2026-10-05', wkPts: 3000 },
};
const bounds = p => p.locator('#modalBox').evaluate(el => [el.offsetWidth, el.offsetHeight]);
// (the same size, give or take a pixel of rounding: a busy test machine can lay out a row 1 px differently)
const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 1);
// the heart picker keeps the win popup's size, and only grows (never scrolls) when its own controls need more room
const keepsSize = (b, win, fits) => Math.abs(b[0] - win[0]) <= 1 && b[1] >= win[1] - 1 && (b[1] <= win[1] + 1 || fits);
const fitsBox = p => p.locator('#modalBox').evaluate(el => el.scrollHeight <= el.clientHeight + 1);
// the win popup is still settling for a moment after it opens (508-513 seen on the same build): measure once it holds still
// (three times the same: PERFECT grows past its height and back, so twice the same can still be on its way, 554 ... 556 ... 554, then 551)
const settled = async p => { let a = await bounds(p), same = 0; for (let k = 0; k < 30; k++) { await new Promise(r => setTimeout(r, 150)); const b = await bounds(p); same = b[0] === a[0] && b[1] === a[1] ? same + 1 : 0; if (same === 3) return b; a = b; } return a; };

module.exports = [
  {
    // the owner, 31 Dec 2026: a long message did not fit in the box you type it in
    name: 'win hearts: the typing box grows and its letters shrink, so the whole message always shows',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const typical = 'Wat heb je dat goed gedaan vandaag, ik ben zo trots op jou! Kom je zondag weer koffie drinken? Dikke kus, oma!';
      for (const size of [[392, 785], [320, 568]]) {
        const p = await t.phone({ db: new FakeDB({ scores: family }), size, state: { name: 'OmaFenny', pid: 'pOma', level: 12 } }), at = size.join('x');
        await startLevel(p, 12); await solve(p, 3500); await settled(p);
        await p.locator('#wFamily .heart-btn').first().click(); await sleep(400);
        const look = () => p.evaluate(() => {
          const i = document.querySelector('#hmMessage'), b = document.querySelector('#modalBox'), s = document.querySelector('#hmNone').getBoundingClientRect();
          return { high: i.offsetHeight, letters: parseFloat(getComputedStyle(i).fontSize), whole: i.scrollHeight <= i.clientHeight, still: b.scrollHeight <= b.clientHeight + 1, send: s.top >= 0 && s.bottom <= innerHeight };
        });
        const empty = await look();
        for (const [what, text] of [['a typical message', typical], ['the widest letters', 'W'.repeat(111)]]) {
          await p.locator('#hmMessage').fill(text); await sleep(150);
          const full = await look();
          t.ok(full.whole, `${at}, ${what}: all of it shows in the box`, full);
          t.ok(full.high > empty.high && full.letters < empty.letters && full.letters >= 15, `${at}, ${what}: a taller box, smaller letters, still readable`, { empty, full });
          t.ok(full.still && full.send, `${at}, ${what}: nothing to scroll, the send button in view`, full);
        }
        // the keyboard comes up: the pop-up keeps its size; it goes away again: everything fits
        await p.locator('#hmMessage').fill('');
        t.eq(await look(), empty, `${at}: emptied, the box is as it was`);
        await p.setViewportSize({ width: size[0], height: Math.round(size[1] * .55) }); await sleep(150);
        await p.locator('#hmMessage').fill('W'.repeat(111));
        await p.setViewportSize({ width: size[0], height: size[1] }); await sleep(250);
        const after = await look();
        t.ok(after.whole && after.still && after.send, `${at}: typed with the keyboard up, all fits once it is gone`, after);
        t.eq(p.errors, [], `${at}: no errors`);
      }
    },
  },
  {
    name: 'win hearts: every preset message shows the sent confirmation',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const db = new FakeDB({ scores: family });
      const p = await t.phone({ db, state: { name: 'OmaFenny', pid: 'pOma', level: 12 } });
      await startLevel(p, 12); await solve(p, 3500); await sleep(400);
      const size = await bounds(p), expected = ['Goed bezig! 💪', 'Dank je wel! 😊', 'Ik ben bij level 13! 🧩'];
      for (let i = 0; i < expected.length; i++) {
        await p.locator('#wFamily .heart-btn').first().click();
        await p.locator('.msg-pick .mp').nth(i).click();
        await p.waitForSelector('#hsOk');
        t.eq(await p.locator('#modalBox h2').innerText(), 'Berichtje verstuurd! 😊', `preset ${i + 1}: sent popup`);
        const confirmation = await bounds(p);
        t.eq(confirmation[0], size[0], `preset ${i + 1}: same popup width`);
        t.ok(confirmation[1] < size[1], `preset ${i + 1}: shorter confirmation box`);
        const stored = Object.values(db.get('plays/msg-pDen') || {}).at(-1);
        t.eq([stored.m0, stored.m1, stored.m2].filter(Boolean).join(''), expected[i], `preset ${i + 1}: correct message stored`);
        await p.locator('#hsOk').click();
        t.eq(await p.locator('#wNext').count(), 1, `preset ${i + 1}: dismiss returns to win`);
        await p.evaluate(() => { __mj.S.heartsSent = {}; winFamilyRefresh(); }); // fresh fake daily allowance for the next preset
      }
      await p.locator('#wFamily .heart-btn').first().click();
      await p.locator('#hmNone').click(); await p.waitForSelector('#hsOk');
      t.eq(await p.locator('#modalBox h2').innerText(), 'Hartje verstuurd!', 'heart-only confirmation stays accurate');
      t.eq(p.errors, [], 'no errors for any preset');
    },
  },
  {
    name: 'win hearts: same-size picker, custom message, cancel, return and rewards only once',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const db = new FakeDB({ scores: family });
      const p = await t.phone({ db, state: { name: 'OmaFenny', pid: 'pOma', avatar: '👵', level: 12 } });
      await startLevel(p, 12); t.ok(await solve(p, 3500), 'won the level');
      await p.waitForFunction(() => document.querySelector('#wPerfect.on'));
      await p.waitForFunction(() => document.querySelector('#wFamily:not(.climbing)'));   // the climb has played (t_week_win)
      await sleep(400);
      const now = await p.evaluate(() => Date.now());
      db.set('scores/pDen/online', now); db.set('scores/pAnna/online', now - 150001);
      await p.evaluate(async () => { await fetchOnline(); winFamilyRefresh(); });
      t.eq(await p.locator('#wFamily .heart-btn').count(), 2, 'hearts only on other real players');
      t.eq(await p.locator('#wFamily .presence-text').count(), 1, 'only fresh foreground presence is online');
      const initial = await bounds(p);
      const noControls = await p.evaluate(() => {
        const el = document.querySelector('#wFamily'), html = el.innerHTML;
        el.querySelectorAll('.heart-btn,.presence-dot,.presence-text').forEach(n => n.remove());
        // (the box keeps its win screen look, which since 24 Dec 2026 also holds its tight margins: only the hearts and the presence signs go)
        const result = document.querySelector('#modalBox').offsetHeight;
        el.innerHTML = html; winFamilyRefresh(); return result;
      });
      t.eq(initial[1], noControls, 'adding hearts preserves the existing win popup height');
      const progress = await p.evaluate(() => [__mj.S.level, __mj.myPoints(), __mj.S.stats.wins]);
      await p.locator('#wFamily .heart-btn').first().click();
      { const b = await bounds(p), fits = await fitsBox(p); t.ok(keepsSize(b, initial, fits), 'heart picker has the same width and height (or taller only to fit)', { got: b, want: initial, fits }); }
      t.eq(await p.locator('.msg-pick .mp').count(), 3, 'three quick suggestions');
      t.ok(!(await p.locator('#modalBox').innerText()).includes('Ik denk aan je'), 'removed suggestion');
      await p.locator('#hmBack').click();
      { const b = await bounds(p); t.ok(near(b, initial), 'cancel restores the win screen', { got: b, want: initial }); }
      t.eq(await p.locator('#wNext').count(), 1, 'next level still waits for the player');
      await p.locator('#wFamily .heart-btn').first().click();
      const msg = 'a🌷'.repeat(37); // maximum supported message, including surrogate pairs at piece boundaries
      await p.locator('#hmMessage').fill(msg);
      t.eq(await p.locator('#hmNone b').innerText(), 'Verstuur berichtje 💛', 'send label follows custom text');
      await p.locator('#hmNone').click();
      await p.waitForSelector('#hsOk');
      t.eq(await p.locator('#modalBox h2').innerText(), 'Berichtje verstuurd! 😊', 'success popup confirms the message was sent');
      const confirmation = await bounds(p);
      t.eq(confirmation[0], initial[0], 'success popup preserves the width');
      t.ok(confirmation[1] < initial[1], 'success popup removes unused vertical space');
      t.eq(await p.locator('#wNext').count(), 0, 'confirmation appears before returning to the win screen');
      await p.locator('#hsOk').click();
      await p.waitForSelector('#wNext');
      { const b = await bounds(p); t.ok(near(b, initial), 'successful send returns to the same-size win popup', { got: b, want: initial }); }
      t.eq(await p.locator('#wFamily .heart-btn.sent').count(), 1, 'sent checkmark on recipient');
      t.eq(await p.evaluate(() => [__mj.S.level, __mj.myPoints(), __mj.S.stats.wins]), progress, 'sending never repeats a win or starts another level');
      const records = Object.values(db.get('plays/msg-pDen') || {});
      t.eq(records.map(m => [m.m0, m.m1, m.m2].filter(Boolean).join('')), [msg], 'custom message saved intact');
      t.eq(db.log.filter(l => l.m === 'PATCH' && l.body['hearts/pDen/pOma']).length, 1, 'heart written once');
      await p.locator('#wFamily .heart-btn.sent').click();
      t.eq(await p.locator('#hmNone').count(), 0, 'the free daily limit still applies');
      t.eq(await p.locator('[data-postcard]').count(), 5, 'paid cards remain available after a free heart');
      await p.locator('#hmBack').click();
      await p.locator('#wMenu').click();
      for (let i = 0; i < 16; i++) {
        if (await p.evaluate(() => document.querySelector('#home').classList.contains('active') && document.querySelector('#modal').classList.contains('hidden'))) break;
        const b = p.locator('#modalBox button').filter({ visible: true });
        if (await b.count()) await b.first().click();
        await sleep(500);
      }
      t.ok(await p.evaluate(() => document.querySelector('#home').classList.contains('active')), 'original menu/reward continuation still works');
      t.eq(p.errors, [], 'no runtime errors');
    },
  },
  {
    name: 'win hearts: failed message stays editable and retry sends once',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const db = new FakeDB({ scores: family }); let reject = true;
      const p = await t.phone({ db, state: { name: 'OmaFenny', pid: 'pOma', level: 12 }, routes: [[/\/\.json(\?|$)/, r => reject && r.request().method() === 'PATCH' && r.request().postData().includes('hearts/pDen/pOma') ? r.fulfill({ status: 503, body: 'unavailable', headers: { 'Access-Control-Allow-Origin': '*' } }) : db.handle(r)]] });
      await startLevel(p, 12); await solve(p, 3500); await sleep(400);
      await p.locator('#wFamily .heart-btn').first().click();
      await p.locator('#hmMessage').fill('Nog even doorzetten! 💪');
      await p.locator('#hmNone').click(); await p.waitForSelector('#hmError:not([hidden])');
      t.eq(await p.locator('#hmMessage').inputValue(), 'Nog even doorzetten! 💪', 'failure preserves the message');
      t.eq(db.get('hearts/pDen/pOma'), null, 'no heart is sent without the requested message');
      reject = false;
      await p.locator('#hmNone').dblclick(); await p.waitForSelector('#hsOk');
      t.eq(await p.locator('#modalBox h2').innerText(), 'Berichtje verstuurd! 😊', 'retry shows confirmation only after success');
      await p.locator('#hsOk').click(); await p.waitForSelector('#wNext');
      t.eq(db.log.filter(l => l.m === 'PATCH' && l.body['hearts/pDen/pOma']).length, 1, 'retry and double tap send a single heart');
      t.eq(p.errors, [], 'no runtime errors on retry');
    },
  },
  {
    // The owner, 23 Dec 2026: "I keep seeying onlinge on my dash even afyer refreshing". The phone lay there with the game open.
    name: 'presence: a game that lies open untouched is not online after 5 minutes, and the next touch is',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: { ...family, pMe: { name: 'Daan', avatar: '😊', level: 12, points: 0, t: 1 } } });
      const p = await t.phone({ db, state: { name: 'Daan', pid: 'pMe', level: 12 } });
      const me = () => db.get('scores/pMe'), beats = () => db.log.filter(e => e.m === 'PATCH' && /scores\/pMe$/.test(e.p)).length;
      const at = async min => { await p.clock.setFixedTime(new Date(t0 + min * 60e3)); await p.evaluate(() => typeof presenceBeat === 'function' ? presenceBeat() : updatePresence()); await sleep(150); };
      const tap = async () => { await p.touchscreen.tap(5, 5); await sleep(250); };
      const t0 = await p.evaluate(() => Date.now());
      await tap(); await at(4);
      t.eq([me().online, me().t], [t0 + 4 * 60e3, t0 + 4 * 60e3], 'thinking for four minutes: still online');
      await at(6);
      t.eq([me().online, me().t], [0, t0], 'six minutes without a touch: away, last seen at the last touch');
      const n = beats(); await at(7); await at(80);
      t.eq(beats(), n, 'and it stops telling');
      await p.evaluate(() => pushScore()); await sleep(200);
      t.eq(me().online, 0, 'a score sent meanwhile does not say online either');
      await tap();
      t.eq(me().online, t0 + 80 * 60e3, 'the next touch: online at once');
      t.eq(p.errors, [], 'no runtime errors');
    },
  },
  {
    name: 'win hearts: small English screen and foreground presence lifecycle',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const db = new FakeDB({ scores: { ...family, pMe: { name: 'Daan', avatar: '😊', level: 12, points: 0, t: 1 } } });
      const p = await t.phone({ db, size: [360, 640], state: { name: 'Daan', pid: 'pMe', level: 12, lang: 'en' } });
      t.ok(db.get('scores/pMe/online') > 0, 'foreground heartbeat is published');
      await p.evaluate(async () => updatePresence(false));
      t.eq(db.get('scores/pMe/online'), 0, 'background clears online status');
      await p.evaluate(async () => updatePresence(true));
      t.ok(db.get('scores/pMe/online') > 0, 'returning refreshes presence');
      await startLevel(p, 12); await solve(p, 3500); await sleep(400);
      const initial = await settled(p);
      await p.locator('#wFamily .heart-btn').first().click();
      { const b = await settled(p), fits = await fitsBox(p); t.ok(keepsSize(b, initial, fits), 'English picker matches the small win popup (or taller only to fit)', { got: b, want: initial, fits }); }
      t.ok(await p.locator('#modalBox').evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1), 'all controls fit at 360 × 640');
      t.eq(await p.locator('#hmBack').innerText(), '← Back', 'localized back button');
      await p.locator('#hmMessage').fill('Hello!');
      t.eq(await p.locator('#hmNone b').innerText(), 'Send message 💛', 'localized send button');
      await p.evaluate(() => window.handleBack());
      t.eq(await p.locator('#wNext').count(), 1, 'Android back restores the win popup');
      await p.locator('#wFamily .heart-btn').first().click();
      await p.locator('#hmMessage').fill('Hello!');
      await p.locator('#hmNone').click(); await p.waitForSelector('#hsOk');
      t.eq(await p.locator('#modalBox h2').innerText(), 'Message sent! 😊', 'localized success popup');
      const confirmation = await bounds(p);
      // (give or take a pixel: a taller win popup, e.g. with the challenge button, is zoomed a hair smaller to fit the screen)
      t.ok(Math.abs(confirmation[0] - initial[0]) <= 1, 'confirmation keeps the small popup width', { got: confirmation[0], want: initial[0] });
      t.ok(confirmation[1] < initial[1], 'small confirmation is shorter than the win popup');
      await p.evaluate(() => window.handleBack());
      t.eq(await p.locator('#wNext').count(), 1, 'Android back from confirmation returns to the completed win');
      t.eq(p.errors, [], 'no runtime errors');
    },
  },
];
