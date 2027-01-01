'use strict';
/* Daag iemand uit (owner, 19 Dec 2026, idea 1 of "how do we get players to invite people", then "if i make it in less or
   more ... or later does Daan know? He should", then "Capture the level of that player and let it be the challenge"):
   the win-screen button once a day on any level (steep or 🌻 sunny, also one made for the sender's screen or eased after
   losses), the board exactly as the sender played it written to challenges/<code>, the receiver playing that same board
   on another screen without touching their own progress, a win reported (a loss never), the family offer after it, and
   the sender hearing every result, also later. Names are invented. */
const T = '2026-10-07', WK = '2026-10-05', NOW = Date.parse(T + 'T15:00:00');
const init = () => { window.__familyLaunch = true; };
const line = (name, more = {}) => ({ name, avatar: '🌷', frame: 'none', points: 900, level: 40, wk: WK, wkPts: 100, wkV: 2, t: NOW - 7200e3, ...more });
const DAAN = 'test-daan', LISA = 'test-lisa', CODE = 'KX7P2QRM', IC = 'FAM2CDE3', SUN = 25;
function famDB(more = {}) {
  const others = { p1: line('Oma'), p2: line('Henk') };
  const members = Object.fromEntries(Object.entries({ ...others, [DAAN]: line('Daan') }).map(([pid, m], i) => [pid, { ...m, j: 1, t: NOW - 864e6 + i * 1000 }]));
  return { scores: { ...others, [DAAN]: line('Daan', { level: 61 }) }, circles: { c1: { name: 'Familie Jansen', owner: DAAN, kind: 'founder', cap: 8, n: 3, t: NOW - 864e6, members } },
    myCircles: { [DAAN]: { c1: NOW - 864e6 } }, founders: { count: 14, of: { [DAAN]: 9 }, free: { [DAAN]: 'c1' } }, ...more };
}
// Daan plays the sunny route on a small phone: his sunny boards are made for his screen and his play
const DAAN_STATE = { name: 'Daan', pid: DAAN, level: 61, theme: 'sunflower', bg: 'sunfield', seen: { all: 1 }, circleCur: 'c1', econV: 2, circleCodes: { c1: IC }, askJoin: NOW,   // (the weekly "Ken je iemand die wil meedoen?" was shown already: on that one win it takes the challenge's place)
  sun: { level: 30, stars: {}, pts: {}, careAt: {} } };
const DAAN_SIZE = [360, 640];
const LISA_STATE = { name: 'Lisa', pid: LISA, level: 12, coins: 50, theme: 'sunflower', bg: 'sunfield', seen: { all: 1 }, econV: 2 };
const ready = p => p.waitForFunction(() => Fam.loaded, null, { timeout: 10000 });
const quiet = p => p.evaluate(() => { try { closeModal(); } catch (e) { } });
const modalText = p => p.evaluate(() => (document.querySelector('#modalBox')?.innerText || '').replace(/\s+/g, ' '));
const boardNow = p => p.evaluate(() => JSON.stringify(G.b0));
const sunStart = async (p, lv) => {
  await p.evaluate(lv => { localStorage.removeItem('omamj.cur'); __mj.startSun(lv); }, lv);
  await p.waitForFunction(lv => __mj.G && __mj.G.o.sun && __mj.G.level === lv && !document.querySelector('#buildMsg'), lv, { timeout: 30000 });
};
const winNow = async (p, sleep, secs = 161) => {
  await p.evaluate(s => { G.elapsed = s; G.tStart = 0; win(); }, secs);
  await p.waitForSelector('#wNext', { timeout: 8000 }); await sleep(400);
};
const rewardsThrough = async (p, done, sleep) => {
  for (let i = 0; i < 20; i++) {
    if (await p.evaluate(done)) return true;
    const b = await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden') ? '' : (document.querySelector('#modalBox #trOk, #modalBox #tlOk, #modalBox #fnLater, #modalBox #hrOk') || {}).id || '');
    if (b) await p.evaluate(id => document.getElementById(id).click(), b);
    await sleep(400);
  }
  return false;
};
// Daan's sunny level as it was dealt on his phone (the board a challenge of his carries)
let daanBoard = null;
async function sunnyBoard(t) {
  if (daanBoard) return daanBoard;
  const p = await t.phone({ init, day: T, state: DAAN_STATE, size: DAAN_SIZE });
  await p.waitForFunction(() => typeof S !== 'undefined' && window.__mjBoot, null, { timeout: 10000 }); await quiet(p);
  await sunStart(p, SUN);
  daanBoard = await boardNow(p);
  return daanBoard;
}
const chalSeed = (b, r = {}) => ({ [CODE]: { by: DAAN, bn: 'Daan', lv: SUN, z: 1, b, s: 161, t: NOW - 2 * 864e5, ic: IC, ...(Object.keys(r).length ? { r } : {}) } });

const SOMEBODY_NEW = () => { window.__familyLaunch = true; window.__fbKey = 'test-key'; };
// the short lessons about this board's own new tiles (golden pair, joker, ...), played as she plays them: tap where the hand
// points, then "Verder". It ends on the challenge itself; a lesson that does not let her through fails here
async function playOwnLessons(p, click) {
  let shut = 0;   // (looked twice: between two lessons there is a moment without one)
  const kinds = [], open = () => p.evaluate(() => { const m = document.querySelector('#modal:not(.hidden) #introPanel.lesson'); return m ? m.dataset.kind : ''; });
  for (let i = 0; i < 40; i++) {
    const k = await open();
    shut = !k && await p.evaluate(() => __mj.G?.mode === 'chal') ? shut + 1 : 0;
    if (shut > 1) return kinds;
    if (!k) { await p.waitForTimeout(400); continue; }
    if (k && !kinds.includes(k)) kinds.push(k);
    if (await p.evaluate(() => { const g = document.querySelector('#ntGo'); return !!g && !g.hidden && g.offsetHeight > 0; })) await click(p, '#ntGo');
    else {
      const at = await p.evaluate(() => { const r = document.querySelector('.lesson-hand')?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2]; });
      if (at) await p.mouse.click(...at);
    }
    await p.waitForTimeout(400);
  }
  throw new Error('still in the lesson: ' + kinds.join(', '));
}
// from the link to the board itself: past the practice and the lessons about this board's own tiles
async function toTheBoard(p, click) {
  await p.waitForFunction(() => window.__mj?.G?.chal || document.querySelector('#lessonSkip'), null, { timeout: 20000 });
  await p.waitForSelector('#lessonSkip', { timeout: 8000 }); await click(p, '#lessonSkip');
  await p.waitForFunction(() => !document.querySelector('#introPanel.lesson[data-kind="start"]'), null, { timeout: 8000 });
  await playOwnLessons(p, click);
}

module.exports = [
  {
    name: 'challenge: the weekly "Ken je iemand die wil meedoen?" takes the button\'s place on one win only, the next win has it',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: { ...DAAN_STATE, askJoin: 0 }, size: DAAN_SIZE });
      await ready(p); await quiet(p);
      const seen = async () => { await sunStart(p, SUN); await winNow(p, sleep); return p.evaluate(() => ['#wFamPromo.ask-join', '#wChal'].map(s => !!document.querySelector(s))); };
      t.eq(await seen(), [true, false], 'the first win: the invite');
      t.eq(await seen(), [false, true], 'the next win: the challenge, not lost for the day');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'challenge: the win screen offers "Daag iemand uit" once a day on any level, also a sunny one made for my phone; it carries my board as dealt',
    async run(t, { FakeDB, sleep, startLevel }) {
      const db = new FakeDB(famDB({ invites: { [IC]: { cid: 'c1', by: DAAN, bn: 'Daan', t: NOW } } }));
      const p = await t.phone({ db, init, day: T, state: DAAN_STATE, size: DAAN_SIZE });
      await ready(p); await quiet(p);
      await sunStart(p, SUN);
      const dealt = await boardNow(p);
      t.ok(JSON.parse(dealt).t.length >= 20 && JSON.parse(dealt).a > 0, 'the board as dealt is kept (piles, pictures, screen shape)');
      // never after helpers, never for the daily puzzle; an eased deal or a level made for this screen is fine
      const offers = await p.evaluate(() => {
        const one = f => { const keep = { pu: G.peekUsed, ez: G.ez, h: G.usedHint, s: G.usedShuffle, c: G.clock }; f(); const b = chalWinBtn({ stars: 3, sun: true, daily: false }); G.peekUsed = keep.pu; G.ez = keep.ez; G.usedHint = keep.h; G.usedShuffle = keep.s; G.clock = keep.c; S.chalDay = ''; S.chalPend = null; return !!b; };
        return { peek: one(() => { G.peekUsed = 1; }), hint: one(() => { G.usedHint = true; G.clock = { i: 0, n: 9 }; }), shuffle: one(() => { G.usedShuffle = true; G.clock = { i: 0, n: 9 }; }), eased: one(() => { G.ez = 1; }), daily: !!chalWinBtn({ stars: 3, sun: false, daily: true }) };
      });
      t.eq(offers, { peek: false, hint: false, shuffle: false, eased: true, daily: false }, 'not after a helper, not the daily puzzle; an eased deal goes along as it is');
      t.eq(await p.evaluate(() => S.chalDay || ''), '', 'and the day is not used up by those checks');
      // the sunny win: the button, in place of the family line
      await winNow(p, sleep);
      const btn = await p.evaluate(() => document.querySelector('#wChal')?.innerText.replace(/\s+/g, ' ') || '');
      t.ok(/Uitdagen/.test(btn), 'the small button "Uitdagen" beside Menu (the owner chose the calm win screen, 24 Dec 2026)', btn);
      t.ok(/Uitdagen jouw tijd 2:41$/.test(btn), 'with my time of this level under it', btn);
      t.eq(await p.evaluate(() => !!document.querySelector('#wFamPromo')), false, 'and no second promo line under it');
      await p.evaluate(() => document.querySelector('#wChal').click());
      t.ok(await rewardsThrough(p, () => !!document.querySelector('#cpOut'), sleep), 'first: whom, in the app or outside it');
      await p.click('#cpOut');
      t.ok(await rewardsThrough(p, () => !!document.querySelector('#chSend'), sleep), 'the challenge sheet opens');
      const sheet = await modalText(p);
      t.ok(new RegExp(`🌻 level ${SUN}`, "i").test(sheet) && /2:41/.test(sheet), 'the message names the sunny level and my time', sheet);
      const codes = Object.keys(db.get('challenges') || {});
      t.eq(codes.length, 1, 'one challenge in the database');
      const ch = db.get('challenges/' + codes[0]);
      t.ok(ch && ch.by === DAAN && ch.bn === 'Daan' && ch.lv === SUN && ch.z === 1 && ch.s === 161 && ch.ic === IC && ch.t > 0, 'by, name, level, sunny, time and my family\'s invite code', JSON.stringify({ ...ch, b: '...' }));
      t.eq(ch && ch.b, dealt, 'the board exactly as it was dealt to me');
      t.ok(sheet.includes(`u=1&lv=${SUN}&s=161&z=1`) && sheet.includes('c=' + codes[0]), 'the link carries the code, level, time and the sunflower for the website', sheet);
      t.ok(await p.evaluate(c => !!(S.chalSent && S.chalSent[c] && S.chalSent[c].z === 1 && S.chalSent[c].b && S.chalSent[c].b.t.length), codes[0]), 'kept on my phone, with the board, to hear the results and try again');
      t.ok(await p.evaluate(() => !!document.querySelector('.chal-pic img')), 'with the picture of the puzzle');
      await p.evaluate(() => document.querySelector('#chClose').click()); await sleep(500);
      t.eq(await p.evaluate(() => curScreen), 'home', 'closing goes home');
      // the same day: not again, also not on a steep level
      await startLevel(p, 60);
      await p.waitForFunction(() => __mj.G && __mj.G.key === 'L60' && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
      await winNow(p, sleep);
      t.eq(await p.evaluate(() => !!document.querySelector('#wChal')), false, 'once a day');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'challenge: the receiver plays the sender\'s very board on another screen, without touching their own progress; a lost try is no result, a win is, then the family',
    async run(t, { FakeDB, sleep }) {
      const b = await sunnyBoard(t);
      const db = new FakeDB(famDB({ challenges: chalSeed(b), invites: { [IC]: { cid: 'c1', by: DAAN, bn: 'Daan', t: NOW } } }));
      const p = await t.phone({ db, init, day: T, state: LISA_STATE });
      await p.waitForFunction(() => typeof S !== 'undefined' && window.__mjBoot, null, { timeout: 10000 }); await quiet(p);
      // half way through my own level 12
      await p.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startLevel(12); });
      await p.waitForFunction(() => __mj.G && __mj.G.key === 'L12', null, { timeout: 20000 });
      const before = await p.evaluate(() => ({ level: S.level, coins: S.coins, att: JSON.stringify(S.att || {}), stars: JSON.stringify(S.stars || {}), sun: JSON.stringify(S.sun || {}) }));
      await p.evaluate(c => offerInvite(c), CODE); await sleep(800);
      const offer = await modalText(p);
      t.ok(/Daan daagt je uit/.test(offer) && new RegExp(`🌻 Level ${SUN}`).test(offer) && /2:41/.test(offer), 'who, which level, the time to beat', offer);
      t.ok(/Daan ziet je naam, je tijd en of het lukte/.test(offer), 'told up front what Daan will see', offer);
      await p.click('#chGo');
      await p.waitForFunction(lv => __mj.G && __mj.G.mode === 'chal' && __mj.G.level === lv, SUN, { timeout: 20000 });
      t.ok(await p.evaluate(() => document.querySelector('.toolbar').classList.contains('gone')), 'no helpers in a challenge (the times compare)');
      t.eq(await boardNow(p), b, 'exactly Daan\'s board: piles, pictures, face-down tiles, gold, ice, locks and clock');
      t.eq(await p.evaluate(() => ({ faces: JSON.stringify(G.tiles.map(x => x.face)), n: G.tiles.length, title: document.querySelector('#gameTitle, .g-title, #title')?.textContent || G.title })),
        { faces: JSON.stringify(JSON.parse(b).f), n: JSON.parse(b).t.length, title: `🎯 🌻 Level ${SUN}`.replace(process.env.WHOLE === '1' ? '🎯 ' : '', process.env.WHOLE === '1' ? '🎯' : '') }, 'the same pictures on the same tiles, under the sunny title');
      t.ok(await p.evaluate(() => innerWidth !== 360), 'on a screen of another size than Daan\'s');
      // lost: nothing written
      await p.evaluate(() => gameOver()); await sleep(600);
      t.ok(/Net niet|Bijna|niet gelukt/i.test(await modalText(p)) && !!await p.$('#clAgain'), 'a lost try: try again', await modalText(p));
      t.eq(db.get(`challenges/${CODE}/r`), null, 'a lost try is no result');
      await p.click('#clAgain');
      await p.waitForFunction(() => __mj.G && __mj.G.mode === 'chal' && !__mj.G.done, null, { timeout: 20000 });
      t.eq(await boardNow(p), b, 'another try: the same board again');
      // won in 1:35
      await p.evaluate(() => { G.elapsed = 95; G.tStart = 0; win(); }); await sleep(1500);
      const res = await modalText(p);
      t.ok(/Je hebt Daan verslagen/.test(res) && /1:35/.test(res) && /2:41/.test(res), 'my time against Daan\'s', res);
      const r = db.get(`challenges/${CODE}/r/${LISA}`);
      t.ok(r && r.n === 'Lisa' && r.s === 95 && r.t > 0, 'my win is written for Daan', JSON.stringify(r));
      t.ok(/Familie Jansen/.test(res) && !!await p.$('#wFamPromo'), 'then: play along in Daan\'s family', res);
      const after = await p.evaluate(() => ({ level: S.level, coins: S.coins, att: JSON.stringify(S.att || {}), stars: JSON.stringify(S.stars || {}), sun: JSON.stringify(S.sun || {}) }));
      t.eq(after, before, 'my own level, sunny route, coins, tries and stars are untouched');
      t.eq(await p.evaluate(() => (JSON.parse(localStorage.getItem('omamj.cur') || 'null') || {}).key), 'L12', 'my own level 12 is still saved');
      await p.evaluate(() => { closeModal(); __mj.startLevel(12); }); await p.waitForFunction(() => __mj.G && __mj.G.key === 'L12', null, { timeout: 20000 });
      t.ok(await p.evaluate(() => !document.querySelector('.toolbar').classList.contains('gone') && G.mode === 'level'), 'my own level 12 again, with its helpers');
      await p.evaluate(c => offerInvite(c), CODE); await sleep(800); await p.click('#chGo');
      await p.waitForFunction(() => __mj.G && __mj.G.mode === 'chal', null, { timeout: 20000 });
      await p.evaluate(() => { G.elapsed = 99; G.tStart = 0; win(); }); await sleep(1500);
      t.eq(db.get(`challenges/${CODE}/r/${LISA}/s`), 95, 'a slower second win does not replace my best');
      await p.click('#wFamPromo'); await sleep(1200);
      t.ok(/Familie Jansen/.test(await modalText(p)), 'the family\'s join card', await modalText(p));
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'challenge: the sender hears every result on the next start, also days later, and again only when someone gets faster; trying again plays their own board',
    async run(t, { FakeDB, sleep }) {
      const b = await sunnyBoard(t);
      const db = new FakeDB(famDB({ challenges: chalSeed(b, { [LISA]: { n: 'Lisa', s: 95, t: NOW - 864e5 }, 'test-tim': { n: 'Tim', s: 200, t: NOW - 3600e3 } }) }));
      const st = { ...DAAN_STATE, chalSent: { [CODE]: { lv: SUN, z: 1, b: JSON.parse(b), s: 161, t: NOW - 2 * 864e5, seen: {} } } };
      const p = await t.phone({ db, init, day: T, state: st });
      await ready(p);
      await p.waitForFunction(() => /uitdaging is gespeeld/.test(document.querySelector('#modalBox')?.innerText || ''), null, { timeout: 10000 }).catch(() => { });
      const txt = await modalText(p);
      t.ok(/Je uitdaging is gespeeld!/.test(txt), 'the pop-up', txt);
      t.ok(/Lisa/.test(txt) && /1:35/.test(txt) && /1:06/.test(txt), 'Lisa: faster, by how much', txt);
      t.ok(/Tim/.test(txt) && /3:20/.test(txt), 'Tim: also there, calmly', txt);
      t.ok(new RegExp(`🌻 Level ${SUN}\\s+L\\s+Lisa\\s+gisteren · 1:06 sneller`).test(txt) && /Tim\s+vandaag · /.test(txt), 'which level, each with its own day, the quickest on top', txt);
      t.ok(!!await p.$('#cnAgain'), 'I can try to beat Lisa\'s time');
      await p.click('#cnOk'); await sleep(400);
      t.eq(await p.evaluate(() => Con.check()), false, 'told once');
      // Lisa gets faster: told again
      db.set(`challenges/${CODE}/r/${LISA}`, { n: 'Lisa', s: 80, t: NOW });
      t.eq(await p.evaluate(() => Con.check()), true, 'a better time is news again');
      // my own try again: my own board, on this other screen too; it lowers my time
      await p.evaluate(() => showChalNews()); await sleep(300);
      await p.click('#cnAgain');
      await p.waitForFunction(lv => __mj.G && __mj.G.mode === 'chal' && __mj.G.level === lv, SUN, { timeout: 20000 });
      t.eq(await boardNow(p), b, 'the board I sent');
      await p.evaluate(() => { G.elapsed = 70; G.tStart = 0; win(); }); await sleep(1200);
      t.ok(/1:10/.test(await modalText(p)), 'my new time', await modalText(p));
      t.eq(db.get(`challenges/${CODE}/s`), 70, 'my time in the challenge is lowered');
      t.eq(db.get(`challenges/${CODE}/r/${DAAN}`), null, 'and not written as a result of my own');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  // 22 Dec 2026: one of its seven reads failing said "Deze code klopt niet (meer)" and threw the code away
  {
    name: 'challenge: a link that cannot be read is kept and offered later; only a code that really does not exist is turned down',
    async run(t, { FakeDB, sleep }) {
      const b = await sunnyBoard(t), db = new FakeDB(famDB({ challenges: chalSeed(b) })), cors = { 'Access-Control-Allow-Origin': '*' };
      let bad = null;
      const p = await t.phone({ db, init, day: T, state: LISA_STATE, routes: [
        [/cloudfunctions/, r => r.fulfill({ status: r.request().method() === 'OPTIONS' ? 204 : 200, headers: { ...cors, 'Access-Control-Allow-Headers': '*', 'Content-Type': 'application/json' }, body: '{"found":false}' })],
        [/\/challenges\/.*\/b\.json/, r => bad ? bad(r) : db.handle(r)]] });
      await p.evaluate(() => window.__mjBoot); await quiet(p);
      const open = c => p.evaluate(c => { S.inviteCode = c; save(); return offerInvite(c); }, c), kept = () => p.evaluate(() => S.inviteCode);
      const toast = () => p.evaluate(() => document.querySelector('#toast')?.textContent || '');
      for (const [how, f] of [['the connection drops', r => r.abort()], ['503', r => r.fulfill({ status: 503, headers: cors, body: '{}' })]]) {
        bad = f; await open(CODE); await sleep(300);
        t.eq([await kept(), /klopt niet/.test(await toast())], [CODE, false], `${how}: the code is kept, and not called wrong`);
      }
      bad = null;
      await p.evaluate(() => dispatchEvent(new Event('online')));
      await p.waitForSelector('#chGo', { timeout: 6000 }).catch(() => { });
      t.ok(/Daan daagt je uit/.test(await modalText(p)), 'the internet is back: the challenge', await modalText(p));
      t.eq(await kept(), '', 'answered: the code is done');
      await quiet(p); await open('ZZZZ2345'); await sleep(300);
      t.eq([await kept(), /klopt niet/.test(await toast())], ['', true], 'a code that does not exist');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  // 22 Dec 2026: "Daan ziet je tijd", but a time won without internet was never sent
  {
    name: 'challenge: a time won without internet is sent later, once, also after a restart; so is my own lower time',
    async run(t, { FakeDB, sleep }) {
      const b = await sunnyBoard(t), db = new FakeDB(famDB({ challenges: chalSeed(b) })); let dead = false;
      const net = [[/firebasedatabase\.app\//, r => dead ? r.abort() : db.handle(r)]];
      const p = await t.phone({ db, init, day: T, state: LISA_STATE, routes: net });
      const winIn = async (page, s) => {
        await page.evaluate(() => { try { closeModal(); } catch (e) { } });
        await page.evaluate(([c, b, by]) => chalStart({ code: c, by, bn: 'Daan', lv: 25, z: 1, b: JSON.parse(b), s: 161, ic: '' }), [CODE, b, DAAN]);
        await page.waitForFunction(() => __mj.G && __mj.G.mode === 'chal' && !__mj.G.done, null, { timeout: 20000 });
        await page.evaluate(s => { G.elapsed = s; G.tStart = 0; win(); }, s); await page.waitForSelector('#cwOn', { timeout: 8000 });
      };
      const sent = path => db.log.filter(e => e.m === 'PUT' && e.p === `/challenges/${CODE}/${path}`).map(e => e.body.s || e.body);
      const back = async page => { dead = false; await page.evaluate(() => dispatchEvent(new Event('online'))); await sleep(600); };
      await p.evaluate(() => window.__mjBoot); await quiet(p);
      dead = true; await winIn(p, 95); await winIn(p, 99); await winIn(p, 90);
      t.eq(db.get(`challenges/${CODE}/r`), null, 'no internet: nothing arrived yet');
      await p.reload(); dead = false; await p.reload(); await p.waitForFunction(() => window.__mjReady === true);
      for (let i = 0; i < 60 && !db.get(`challenges/${CODE}/r`); i++) await sleep(100);
      const r = db.get(`challenges/${CODE}/r/${LISA}`);
      t.eq([r && r.n, r && r.s], ['Lisa', 90], 'after a restart Daan gets my best time');
      await sleep(300); await back(p); await p.evaluate(() => Con.check());
      t.eq(sent('r/' + LISA), [90], 'sent once');
      t.eq(await p.evaluate(() => Object.keys(S.chalDue || {})), [], 'nothing left to send');
      // Daan lowers his own time, also without internet
      const d = await t.phone({ db, init, day: T, state: { ...DAAN_STATE, chalSent: { [CODE]: { lv: SUN, z: 1, b: JSON.parse(b), s: 161, t: NOW, seen: { [LISA]: 90 } } } }, size: DAAN_SIZE, routes: net });
      await d.evaluate(() => window.__mjBoot);
      dead = true; await winIn(d, 70);
      t.eq([db.get(`challenges/${CODE}/s`), await d.evaluate(c => S.chalSent[c].s, CODE)], [161, 70], 'his phone knows it already');
      await back(d);
      t.eq([db.get(`challenges/${CODE}/s`), sent('s')], [70, [70]], 'and now the challenge too, once');
      t.eq([p.errors, d.errors], [[], []], 'no page errors');
    },
  },
  {
    name: 'challenge: a time the rules refuse (the challenge is gone) is given up after three tries',
    async run(t, { FakeDB }) {
      const db = new FakeDB(famDB()); let tries = 0;
      const p = await t.phone({ db, init: () => { window.__familyLaunch = true; window.__fbKey = 'test-key'; }, day: T, state: LISA_STATE,
        routes: [[/\/challenges\/.*\/r\//, r => { if (r.request().method() === 'OPTIONS') return db.handle(r); tries++; return r.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"Permission denied"}' }); }]] });
      await p.evaluate(() => window.__mjBoot);
      await p.evaluate(async c => { chalReport(c, 95); for (let i = 0; i < 60 && Con.sending; i++) await new Promise(r => setTimeout(r, 50)); for (let i = 0; i < 5; i++) await Con.sendDue(); }, CODE);
      t.eq([tries, await p.evaluate(() => Object.keys(S.chalDue))], [3, []], 'three tries, then it is let go');
    },
  },
  {
    name: 'challenge: back and forth on a simple level: both times on screen while playing, both hear it when the other was quicker and play again from there',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB(famDB({ invites: { [IC]: { cid: 'c1', by: DAAN, bn: 'Daan', t: NOW } } }));
      const [d, l] = await Promise.all([[DAAN_STATE, DAAN_SIZE], [LISA_STATE, [392, 785]]].map(async ([state, size]) => {
        const p = await t.phone({ db, init, day: T, state, size });
        await p.waitForFunction(() => typeof S !== 'undefined' && window.__mjBoot, null, { timeout: 10000 }); await p.evaluate(() => window.__mjBoot); await quiet(p);
        return p;
      }));
      const clock = p => p.evaluate(() => { const b = document.querySelector('#chalClock'); return b.hidden ? null : [...b.querySelectorAll('.cc')].map(c => c.innerText.replace(/\s+/g, ' ')); });
      const playing = p => p.waitForFunction(() => __mj.G && __mj.G.mode === 'chal' && !__mj.G.done && !__mj.G.preview, null, { timeout: 20000 });
      const winIn = async (p, secs) => { await p.evaluate(s => { G.elapsed = s; G.tStart = 0; win(); }, secs); await p.waitForSelector('#cwOn', { timeout: 8000 }); return modalText(p); };
      // (what my challenge did is one of the pop-ups of which home shows one per visit, features/welcome: the player comes back after a while)
      const later = async p => { const hide = on => p.evaluate(on => { Object.defineProperty(document, 'hidden', { configurable: true, value: on }); document.dispatchEvent(new Event('visibilitychange')); }, on);
        await hide(true); await p.clock.setFixedTime(new Date(await p.evaluate(() => Date.now()) + 11 * 60000)); await hide(false); };
      const news = async p => { await p.evaluate(() => { document.querySelector('#cwOn, #chClose')?.click(); show('home'); }); await later(p); await p.evaluate(() => Con.lookAgain()); await p.waitForSelector('#cnAgain', { timeout: 8000 }); return modalText(p); };
      // Daan sends his level 5
      await d.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startLevel(5); });
      await d.waitForFunction(() => __mj.G && __mj.G.key === 'L5' && __mj.G.b0, null, { timeout: 30000 });
      t.eq(await clock(d), null, 'no times on a level of my own');
      await d.evaluate(() => chalSend({ lv: 5, z: 0, b: G.b0, s: 161 }));
      await d.waitForSelector('#chSend', { timeout: 15000 });
      t.eq(await clock(d), null, 'nor behind the sheet with the picture');
      const code = Object.keys(db.get('challenges'))[0];
      // Lisa plays it: both times, hers running and turning when she is past his
      await l.evaluate(c => offerInvite(c), code); await l.waitForSelector('#chGo'); await l.click('#chGo'); await playing(l);
      t.ok(/^Jij 0:0\d$/.test((await clock(l))[0]) && (await clock(l))[1] === 'Daan 2:41', 'my time and Daan\'s', await clock(l));
      await l.waitForFunction(() => __mj.G.tStart > 0, null, { timeout: 8000 });
      const s0 = await l.evaluate(() => document.querySelector('#ccMe').textContent);
      await l.waitForFunction(s => document.querySelector('#ccMe').textContent !== s, s0, { timeout: 5000 });
      await l.evaluate(() => { G.elapsed = 165; }); await sleep(400);
      t.ok(await l.evaluate(() => /^2:4\d$/.test(document.querySelector('#ccMe').textContent) && document.querySelector('.cc').classList.contains('late')), 'past his time: my card turns');
      const spot = await l.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), tr = r('#tray'), [a, b] = [...document.querySelectorAll('.cc')].map(e => e.getBoundingClientRect()); return a.left >= 0 && a.right <= tr.left && b.left >= tr.right && b.right <= innerWidth && a.top >= r('#btnHome').bottom - 1; });
      t.ok(spot, 'beside the tray, not over it or the buttons');
      t.ok(/krijgt bericht/.test(await winIn(l, 95)), 'told that Daan hears it');
      // Daan hears it on his home screen, in the same session, and plays back against her time
      const n1 = await news(d);
      t.ok(/uitdaging is gespeeld/.test(n1) && /Lisa\s+1:35/.test(n1) && /Lisa was 1:06 sneller/.test(n1), 'Daan hears it', n1);
      await d.click('#cnAgain'); await playing(d);
      t.eq((await clock(d))[1], 'Lisa 1:35', 'against Lisa\'s time');
      t.ok(/verslagen/.test(await winIn(d, 80)), 'he beat her');
      t.eq(db.get(`challenges/${code}/s`), 80, 'his time is lowered');
      // Lisa hears that, and plays back
      const n2 = await news(l);
      t.ok(/Daan speelde terug!/.test(n2) && /Daan\s+1:20\s+Daan was 15 sec sneller/.test(n2), 'Lisa hears it too', n2);
      await l.click('#cnAgain'); await playing(l);
      t.eq((await clock(l))[1], 'Daan 1:20', 'against his new time');
      await winIn(l, 70);
      t.eq(db.get(`challenges/${code}/r/${LISA}/s`), 70, 'her better time is written');
      t.ok(/Lisa\s+1:10\s+Lisa was 10 sec sneller/.test(await news(d)), 'and Daan hears it again');
      await d.click('#cnOk'); await sleep(300);
      t.eq(await d.evaluate(() => Con.check()), false, 'told once');
      await l.evaluate(() => { closeModal(); __mj.startLevel(12); }); await l.waitForFunction(() => __mj.G && __mj.G.key === 'L12', null, { timeout: 20000 });
      t.eq(await clock(l), null, 'a level of my own again: the times are gone');
      t.eq([d.errors, l.errors], [[], []], 'no page errors');
    },
  },
  /* 29 Dec 2026, live in 1.0.30 (the owner: "Bug?"): three players each had 0:01 on one challenge. The time was read before the running
     clock was added to it. The other tests stop the clock themselves, so here it runs on into the win. */
  {
    name: 'challenge: a win kept as 1 second goes from the database and the phone, and a real time counts again',
    async run(t, { FakeDB, sleep }) {
      const b = await sunnyBoard(t), won = { n: 'Lisa', s: 1, t: NOW - 864e5 };
      const db = new FakeDB(famDB({ challenges: chalSeed(b, { [LISA]: won, 'test-tim': { n: 'Tim', s: 200, t: NOW - 3600e3 } }) }));
      // Daan's phone, first: Lisa's phone still has the old game. He was told 0:01 before; Tim is told, she is not
      const d = await t.phone({ db, init, day: T, size: DAAN_SIZE, state: { ...DAAN_STATE, chalSent: { [CODE]: { lv: SUN, z: 1, b: JSON.parse(b), s: 161, t: NOW, seen: {} } } } });
      await ready(d); await d.evaluate(() => Con.check());
      const heard = await d.evaluate(() => { const l = Con.news.map(x => x.n); return l.length ? l : [document.querySelector('#modalBox').innerText]; });
      t.ok(/Tim/.test(heard.join()) && !/Lisa/.test(heard.join()), 'the sender does not hear a win of 1 second', heard.join());
      // Lisa's phone with the new game
      const p = await t.phone({ db, init, day: T, state: { ...LISA_STATE, chalDone: { [CODE]: 1, KX7P2QRN: 88 }, chalOff: { [CODE]: NOW }, chalGot: { [CODE]: { pid: DAAN, n: 'Daan', lv: SUN, z: 1, s: 1, seen: 161, t: NOW - 864e5 } } } });
      await p.waitForFunction(() => typeof S !== 'undefined' && window.__mjBoot, null, { timeout: 10000 });
      await p.evaluate(() => Con.sendDue());
      await p.waitForFunction(c => !(S.chalDone || {})[c], CODE, { timeout: 10000 }).catch(() => { });
      t.eq(db.get(`challenges/${CODE}/r/${LISA}`), null, 'gone from the database');
      t.eq(db.get(`challenges/${CODE}/r/test-tim/s`), 200, 'the time of somebody else stays');
      t.eq(await p.evaluate(c => [S.chalDone, !!S.chalGot[c], ChalWait.has(c)], CODE), [{ KX7P2QRN: 88 }, false, true], 'gone from the phone, a right time stays, and the challenge waits on the home screen');
      // she wins it for real
      await p.evaluate(async c => { chalStart(await chalRead(c)); }, CODE);
      await p.waitForFunction(() => __mj.G && __mj.G.mode === 'chal', null, { timeout: 20000 });
      await p.evaluate(() => { G.elapsed = 95; G.tStart = 0; win(); }); await sleep(1200);
      t.eq(db.get(`challenges/${CODE}/r/${LISA}/s`), 95, 'the real time is written');
      await d.evaluate(([c, l]) => { S.chalSent[c].seen = { ...S.chalSent[c].seen, [l]: 1 }; }, [CODE, LISA]);
      await d.evaluate(() => Con.check());
      t.ok(await d.evaluate(() => Con.news.some(x => x.n === 'Lisa' && x.s === 95)), 'and Daan hears it, although he was told 0:01 before');
    },
  },
  {
    name: 'challenge: the time I really played goes to the other side, with the clock still running at the last tap',
    async run(t, { FakeDB }) {
      const code = 'ABCDEFGH', mine = 'ABCDEFGJ', db = new FakeDB(famDB({}));
      const p = await t.phone({ db, init, day: T, state: LISA_STATE });
      await p.waitForFunction(() => typeof S !== 'undefined' && window.__mjBoot, null, { timeout: 10000 }); await p.evaluate(() => window.__mjBoot); await quiet(p);
      await p.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startLevel(5); });
      await p.waitForFunction(() => __mj.G && __mj.G.key === 'L5' && __mj.G.b0, null, { timeout: 30000 });
      const b = await p.evaluate(() => G.b0);
      for (const [c, by, bn] of [[code, DAAN, 'Daan'], [mine, LISA, 'Lisa']]) db.set(`challenges/${c}`, { by, bn, lv: 5, s: 161, t: NOW, b: JSON.stringify(b) });
      const play = async (c, by, bn, secs) => {
        await p.evaluate(ch => { closeModal(); chalStart(ch); }, { code: c, by, bn, lv: 5, z: 0, b, s: 161 });
        await p.waitForFunction(() => __mj.G && __mj.G.mode === 'chal' && __mj.G.tStart, null, { timeout: 20000 });
        await p.evaluate(s => { G.tStart -= s * 1000; win(); }, secs);   // (begun so many seconds ago, and still running)
        await p.waitForSelector('#cwOn', { timeout: 8000 });
        await p.waitForFunction(() => !Object.keys(S.chalDue || {}).length, null, { timeout: 8000 });
      };
      const near = (got, want) => got >= want && got <= want + 5;
      await play(code, DAAN, 'Daan', 68);
      const r = db.get(`challenges/${code}/r/${LISA}/s`);
      t.ok(near(r, 68), 'Daan hears my real time', r);
      await play(mine, LISA, 'Lisa', 53);
      const s = db.get(`challenges/${mine}/s`);
      t.ok(near(s, 53), 'and my own challenge goes down to my real time', s);
      t.eq(p.errors, [], 'no page errors');
    },
  },
  /* 25 Dec 2026, live in 1.0.23 (the owner: "the minute I tick it to select it, it already challenged that person in the app. And I
     also can't untick it. And people with emoticons don't show right. I just see them in a small emoticon") */
  {
    name: 'challenge whom: a tick only picks and comes off again, one button sends to all who are ticked, once; who it did not reach stays ticked; an emoji fills its circle',
    async run(t, { FakeDB, sleep }) {
      const m = famDB({}); m.circles.c1.members[LISA] = { ...line('Lisa'), j: 1 }; m.circles.c1.n = 4;
      const db = new FakeDB(m); let off = '';
      const d = await t.phone({ db, init, day: T, state: DAAN_STATE, size: [392, 785], routes: [[/\/\.json|\/msgs\//, r => off && (r.request().postData() || '').includes(off) ? r.abort() : db.handle(r)]] });
      await ready(d); await d.evaluate(() => window.__mjBoot); await quiet(d);
      await d.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startLevel(5); });
      await d.waitForFunction(() => __mj.G && __mj.G.key === 'L5' && __mj.G.b0, null, { timeout: 30000 });
      await d.evaluate(() => chalPick({ lv: 5, z: 0, b: G.b0, s: 161 })); await d.waitForSelector('.cp');
      const faces = await d.evaluate(() => [...document.querySelectorAll('.cp .cp-pic')].map(e => [e.offsetWidth, Math.round(parseFloat(getComputedStyle(e).fontSize))]));
      t.ok(faces.length === 3 && faces.every(([w, f]) => w >= 44 && f >= w * .6), 'every emoji fills its circle [width, letters]', faces);
      const tap = n => d.evaluate(n => [...document.querySelectorAll('.cp')].find(b => b.innerText.includes(n)).click(), n);
      const now = () => d.evaluate(() => [['.on', '.sent'].map(c => [...document.querySelectorAll('.cp' + c + ' b')].map(b => b.textContent).sort().join()), document.querySelector('#cpSend')?.innerText.trim(), document.querySelector('#cpSend')?.disabled].flat());
      const boxes = () => Object.entries(db.get('msgs') || {}).filter(([, b]) => Object.keys(b || {}).some(k => k.startsWith('chal-'))).map(([id]) => id).sort();
      t.eq(await now(), ['', '', 'Kies wie je uitdaagt', true], 'nobody ticked: nothing to send');
      await tap('Lisa'); await tap('Oma'); await sleep(500);
      t.eq([await now(), db.get('challenges'), boxes()], [['Lisa,Oma', '', '🎯 Daag 2 spelers uit', false], null, []], 'ticked: nothing went out');
      if (process.env.SHOTS) await d.screenshot({ path: process.env.SHOTS + '/whom.png' });
      await tap('Oma'); t.eq(await now(), ['Lisa', '', '🎯 Daag 1 speler uit', false], 'and off again');
      await d.evaluate(() => { const b = document.querySelector('#cpSend'); b.click(); b.click(); }); await d.waitForSelector('.cp.sent'); await sleep(300);
      t.eq([await now(), boxes(), Object.keys(db.get('challenges')).length], [['', 'Lisa', 'Klaar', false], [LISA], 1], 'only Lisa, once');
      off = 'p1'; await tap('Lisa'); await tap('Oma'); await d.click('#cpSend'); await d.waitForFunction(() => !document.querySelector('#cpSend').disabled); off = '';
      t.eq([await now(), boxes()], [['Oma', 'Lisa', '🎯 Daag 1 speler uit', false], [LISA]], 'not reached: Oma stays ticked');
      await d.click('#cpSend'); await d.waitForFunction(() => document.querySelectorAll('.cp.sent').length === 2);
      t.eq([boxes(), Object.keys(db.get('challenges')).length], [['p1', LISA].sort(), 1], 'and again: the same challenge');
      await d.click('#cpSend'); await sleep(400); t.ok(await d.evaluate(() => modalFree()), 'Klaar closes');
      t.eq(boxes(), ['p1', LISA].sort(), 'and sends nothing more');
      t.eq(d.errors, [], 'no page errors');
    },
  },
  /* 25 Dec 2026, the owner: "if you challenge someone, then the level rebuilds. I think that looks weird. So don't change the
     background when we press daag iemand uit" */
  {
    name: 'challenge by link: what lies behind the list stays the same while the picture is made, after a win and from home; closing the list on the way opens nothing',
    async run(t, { FakeDB, sleep }) {
      const d = await t.phone({ db: new FakeDB(famDB({})), init, day: T, state: DAAN_STATE, size: [392, 785] });
      await ready(d); await d.evaluate(() => window.__mjBoot); await quiet(d);
      await d.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startLevel(5); });
      await d.waitForFunction(() => __mj.G && __mj.G.key === 'L5' && __mj.G.b0, null, { timeout: 30000 });
      await d.evaluate(() => { window.__p = { lv: 5, z: 0, b: G.b0, s: 161 }; G.done = true; document.querySelectorAll('#game .tile').forEach(e => e.remove()); });   // (won: the board is empty)
      // every screen that can be seen, with how many tiles are on it; looked at every frame (they are see-through: one under the other counts)
      const watch = () => d.evaluate(() => { window.__seen = new Set(); const look = () => { document.querySelectorAll('.screen').forEach(e => { const c = getComputedStyle(e); if (c.display !== 'none' && c.opacity > 0) __seen.add(e.id + ' ' + e.querySelectorAll('.tile').length); }); window.__raf = requestAnimationFrame(look); }; look(); });
      const seen = () => d.evaluate(() => { cancelAnimationFrame(__raf); return [...__seen]; });
      const link = async () => { await d.evaluate(() => chalPick({ ...__p })); await d.waitForSelector('#cpOut'); await sleep(300); await watch(); await d.click('#cpOut'); };
      await link(); await d.waitForSelector('#chSend', { timeout: 15000 }); await sleep(300);
      t.eq(await seen(), ['game 0'], 'after a win: the empty board stays, no level is built in sight');
      t.ok(await d.evaluate(() => document.querySelector('.chal-pic img')?.src.length > 20000), 'and the picture is there');
      t.ok(await d.evaluate(() => { const e = document.querySelector('.screen-still'), r = e.getBoundingClientRect(), g = document.querySelector('#game').getBoundingClientRect(); return getComputedStyle(e).display === 'flex' && +getComputedStyle(e).zIndex > 0 && r.width === g.width && r.height === g.height; }), 'the still covers the whole board');
      await d.click('#chClose'); await sleep(400);
      t.eq(await d.evaluate(() => [curScreen, document.querySelectorAll('.screen-still').length]), ['home', 0], 'closed: home, nothing left over it');
      await quiet(d); await link(); await d.waitForSelector('#chSend', { timeout: 15000 });
      t.eq((await seen()).map(s => s.split(' ')[0]), ['home'], 'from home: home stays');
      await d.click('#chClose'); await sleep(300); await quiet(d);
      await link(); await sleep(150); await d.click('#cpClose'); await sleep(2500);
      t.eq(await d.evaluate(() => [curScreen, !!document.querySelector('#chSend') && !modalFree(), document.querySelectorAll('.screen-still').length]), ['home', false, 0], 'the list closed on the way: no link sheet');
      t.eq(d.errors, [], 'no page errors');
    },
  },
  {
    name: 'challenge: someone in the app gets it as a message in the game: asked, later when she likes, played from there; nobody in the app = straight to the link',
    async run(t, { FakeDB, sleep }) {
      const LISA2 = { ...LISA_STATE, circleCur: 'c1' }, m = famDB({ invites: { [IC]: { cid: 'c1', by: DAAN, bn: 'Daan', t: NOW } } });
      m.circles.c1.members[LISA] = { ...line('Lisa'), j: 1 }; m.circles.c1.n = 4; m.myCircles[LISA] = { c1: NOW };
      const db = new FakeDB(m);
      const [d, l] = await Promise.all([[DAAN_STATE, DAAN_SIZE], [LISA2, [392, 785]]].map(async ([state, size]) => { const p = await t.phone({ db, init, day: T, state, size }); await ready(p); await p.evaluate(() => window.__mjBoot); await quiet(p); return p; }));
      // (a look of the game's own that began before the message was there is shared with whoever asks during it: let it end first)
      // (and when the game asked by itself already, that is the question: closing it here would be her "later", and it is not asked again)
      const look = p => p.evaluate(async () => { await Con.settled(); if (document.querySelector('#chGo, #cnAgain') && !modalFree()) return; closeModal(); show('home'); return Con.lookAgain(); });
      await d.evaluate(() => { localStorage.removeItem('omamj.cur'); __mj.startLevel(5); });
      await d.waitForFunction(() => __mj.G && __mj.G.key === 'L5' && __mj.G.b0, null, { timeout: 30000 });
      await d.evaluate(() => chalPick({ lv: 5, z: 0, b: G.b0, s: 161 }));
      const names = await d.evaluate(() => [...document.querySelectorAll('.cp b')].map(b => b.textContent).sort());
      t.eq(names, ['Henk', 'Lisa', 'Oma'], 'my family, without me');
      t.ok(await d.evaluate(() => !!document.querySelector('#cpOut')), 'and outside the app');
      t.eq(db.get('challenges'), null, 'nothing made before a choice');
      const tap = n => d.evaluate(n => [...document.querySelectorAll('.cp')].find(b => b.innerText.includes(n)).click(), n);
      await tap('Lisa'); await tap('Oma'); await d.click('#cpSend'); await d.waitForFunction(() => document.querySelectorAll('.cp.sent').length === 2, null, { timeout: 5000 });
      const codes = Object.keys(db.get('challenges')), key = 'chal-' + codes[0];
      t.eq(codes.length, 1, 'one challenge for both');
      const got = db.get(`msgs/${LISA}/${key}`);
      t.eq([got && got.k, got && got.from, got && got.c, !!db.get(`msgs/p1/${key}`)], ['msg', DAAN, 'c1', true], 'in both inboxes, through our family (what the database rules ask)');
      t.eq(await d.evaluate(() => [document.querySelector('#cpSend').innerText.trim(), document.querySelector('#cpSend').disabled, document.querySelector('#cpClose').offsetWidth]), ['Klaar', false, 0], 'done: the green button says Klaar, nothing else to close with');
      // Lisa: asked on her home screen; not now, so once more another day
      await look(l); await l.waitForSelector('#chGo', { timeout: 8000 });
      t.ok(/Daan daagt je uit/.test(await modalText(l)) && /2:41/.test(await modalText(l)), 'Lisa is asked in the game', await modalText(l));
      await l.click('#chLater'); await sleep(300); await look(l); await sleep(500);
      t.eq(await l.evaluate(() => !!document.querySelector('#chGo') && !modalFree()), false, 'later: not asked again, it waits on her home screen (t_chal_wait.js)');
      await l.click('#btnChalWait'); await l.waitForSelector('#chGo', { timeout: 8000 }); await l.click('#chGo');
      await l.waitForFunction(() => __mj.G && __mj.G.mode === 'chal' && !__mj.G.done, null, { timeout: 20000 });
      await l.evaluate(() => { G.elapsed = 95; G.tStart = 0; win(); }); await l.waitForSelector('#cwOn', { timeout: 8000 }); await sleep(300);
      t.eq(db.get(`msgs/${LISA}/${key}`), null, 'played: the message is gone');
      t.ok(/nog iemand uit/.test(await modalText(l)), 'Daan hears it by himself; the next one to challenge is somebody else', await modalText(l));
      await l.evaluate(() => document.querySelector('#cwMore').click()); await l.waitForSelector('#cpOut');
      t.eq(await l.evaluate(() => [...document.querySelectorAll('.cp b')].map(b => b.textContent).sort()), ['Henk', 'Oma'], 'without Daan');
      await look(d); await d.waitForSelector('#cnAgain', { timeout: 8000 });
      t.ok(/Lisa\s+1:35/.test(await modalText(d)), 'Daan hears the result');
      // nobody in the app: the picture and link at once
      await d.evaluate(() => { closeModal(); Fam.list = {}; }); await d.evaluate(() => { __mj.startLevel(5); });
      await d.waitForFunction(() => __mj.G && __mj.G.key === 'L5' && __mj.G.b0, null, { timeout: 30000 });
      await d.evaluate(() => chalPick({ lv: 5, z: 0, b: G.b0, s: 161 })); await d.waitForSelector('#chSend', { timeout: 15000 });
      t.eq([d.errors, l.errors], [[], []], 'no page errors');
    },
  },
  // 22 Dec 2026: a challenge message that could not be read was deleted
  {
    name: 'challenge: one sent to me in the game that cannot be read stays and is offered at the next look',
    async run(t, { FakeDB }) {
      const b = await sunnyBoard(t), db = new FakeDB(famDB({ challenges: chalSeed(b), msgs: { [LISA]: { ['chal-' + CODE]: { k: 'msg', t: NOW - 6e4, from: DAAN, name: 'Daan', c: 'c1' } } } })); let bad = true;
      const p = await t.phone({ db, init, day: T, state: LISA_STATE, routes: [[/\/challenges\/.*\/b\.json/, r => bad ? r.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' }) : db.handle(r)]] });
      await p.evaluate(() => window.__mjBoot);
      t.eq([await p.evaluate(() => Con.check()), !!db.get(`msgs/${LISA}/chal-${CODE}`)], [false, true], 'not read: nothing shown, and the message stays');
      bad = false;
      t.eq(await p.evaluate(() => Con.check()), true, 'the next look has it');
    },
  },
  // 25 Dec 2026: a message box that could not be read counted as "no challenges", so a waiting one went off the home screen
  {
    name: 'challenge: when the message box cannot be read, a waiting challenge stays, and home looks again at once',
    async run(t, { FakeDB, sleep }) {
      const b = await sunnyBoard(t), db = new FakeDB(famDB({ challenges: chalSeed(b) }));
      let bad = false, failed = 0;
      const p = await t.phone({ db, init, day: T, state: LISA_STATE, routes: [[/\/msgs\/[^/]*\.json/, r => bad && !(r.request().headers().accept || '').includes('event-stream') ? (failed++, r.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' })) : db.handle(r)]] });
      await p.evaluate(() => window.__mjBoot); await quiet(p);
      db.set(`msgs/${LISA}/chal-${CODE}`, { k: 'msg', t: NOW - 6e4, from: DAAN, name: 'Daan', c: 'c1' });
      t.eq(await p.evaluate(async () => { await Con.check(); return Con.asks.length; }), 1, 'it waits');
      bad = true;
      t.eq([await p.evaluate(async () => { await Con.check(); return Con.asks.length; }), failed > 0], [1, true], 'not read: it still waits');
      await p.evaluate(() => { Con.asks = []; closeModal(); show('home'); return Con.lookAgain(); });
      await sleep(300); bad = false;
      await p.evaluate(() => Con.look()); await sleep(300);
      t.eq(await p.evaluate(() => !!document.querySelector('#chGo') && !modalFree()), true, 'read again at the very next look, not after the usual wait');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  // 22 Dec 2026: two looks at once (home's own and the one on coming back) asked again right after "Niet nu"
  {
    name: 'challenge: two looks at once ask once, and a look that was busy during "Niet nu" does not ask again',
    async run(t, { FakeDB, sleep }) {
      const b = await sunnyBoard(t), db = new FakeDB(famDB({ challenges: chalSeed(b) }));
      let hold = null, held = 0;
      const p = await t.phone({ db, init, day: T, state: LISA_STATE, routes: [[/\/challenges\/.*\/b\.json/, async r => { if (hold) { held++; await hold; } return db.handle(r); }]] });
      await p.evaluate(() => window.__mjBoot); await quiet(p);
      // (the message comes in while the game is open: at the start the game would ask by itself, and closing that is her "Niet nu")
      db.set(`msgs/${LISA}/chal-${CODE}`, { k: 'msg', t: NOW - 6e4, from: DAAN, name: 'Daan', c: 'c1' });
      t.eq(await p.evaluate(async () => { await Promise.all([Con.check(), Con.check()]); return Con.asks.length; }), 1, 'two at once: one question');
      await p.evaluate(() => { closeModal(); show('home'); return Con.look(); }); await p.waitForSelector('#chGo', { timeout: 8000 });
      // (a look home began by itself: a new one would only wait along with it. And that look may have read the question again while it
      // stands there: with one waiting the game reads nothing, and the read that is held is never reached. So: none waiting)
      await p.evaluate(async () => { await Con.settled(); Con.asks = []; });
      let go; hold = new Promise(r => { go = r; });
      await p.evaluate(() => { window.__look = Con.lookAgain(); });
      for (let i = 0; i < 50 && !held; i++) await sleep(100);
      await p.click('#chNo'); await sleep(300); hold = null; go();
      await p.evaluate(() => window.__look); await sleep(300);
      t.eq([held > 0, await p.evaluate(() => !!document.querySelector('#chGo') && !modalFree())], [true, false], 'not now = not now');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    // 27 Dec 2026: somebody new who tapped "Play the challenge" got questions about age and name first, and most stopped there
    name: 'challenge link: somebody new plays Daan\'s board at once; the name is asked after it, and then Daan hears the time',
    async run(t, { FakeDB, sleep, click, server }) {
      const b = await sunnyBoard(t), db = new FakeDB(famDB({ challenges: chalSeed(b) }));
      const p = await t.phone({ db, init: SOMEBODY_NEW, day: T, state: null, url: `${server.url}?kring=${CODE}&u=1` });
      // (read in one go: the practice opens at the same moment, and until it closes G is the practice board)
      const saw = await p.waitForFunction(() => {
        const g = window.__mj && __mj.G;
        if (g && g.mode === 'chal') return { at: [g.mode, g.level, S.name || ''], clock: document.querySelector('#chalClock').innerText };
        return document.querySelector('#modalBox input') && { at: [null, null, S.name || ''] };
      }, null, { timeout: 20000 }).then(h => h.jsonValue(), () => ({ at: [null, null, ''] }));
      t.eq(saw.at, ['chal', SUN, ''], 'the board is there, nothing was asked');
      t.ok(/Daan/.test(saw.clock), 'Daan\'s name and time stand beside mine', saw.clock);
      t.ok(!db.log.some(e => e.m !== 'GET'), 'nothing was written', db.log.filter(e => e.m !== 'GET'));
      // somebody who never played learns the game first, can skip that, and only then hears about this board's own tiles
      await p.waitForSelector('#modal:not(.hidden)', { timeout: 8000 });
      t.ok(await p.evaluate(() => !!document.querySelector('#introPanel.lesson')), 'the practice comes first', await modalText(p));
      await click(p, '#lessonSkip');
      // (since 30 Dec 2026 the golden pair on this board has a short lesson of its own, before the card about the face-down tiles)
      await p.waitForFunction(() => !document.querySelector('#introPanel.lesson[data-kind="start"]'), null, { timeout: 8000 });
      t.eq(await playOwnLessons(p, click), ['gold'], 'one short lesson about this board, and then the board');
      await p.waitForFunction(() => /omgedraaid/i.test(document.querySelector('#modal:not(.hidden) #modalBox')?.innerText || ''), null, { timeout: 8000 });
      t.eq(await p.evaluate(() => [G.mode, G.tStart, Math.floor(G.elapsed)]), ['chal', 0, 0], 'back on the challenge, and its clock stands still behind the card');
      t.eq(await boardNow(p), b, 'exactly Daan\'s board');
      // made: the time waits on this phone until there is a name
      await p.evaluate(() => { G.elapsed = 95; G.tStart = 0; win(); });
      await p.waitForSelector('#cwTell', { timeout: 5000 });
      t.ok(/Daan ziet je naam/.test(await modalText(p)), 'told what Daan will see before anything is sent', await modalText(p));
      t.eq(db.get(`challenges/${CODE}/r`), null, 'no name yet: nothing sent');
      await click(p, '#cwTell');
      await p.waitForFunction(() => !!document.querySelector('#modal:not(.hidden) [data-age="31"]'), null, { timeout: 8000 });
      await p.evaluate(() => document.querySelector('#modal [data-age="31"]').click());
      await p.waitForFunction(() => !!document.querySelector('#modal:not(.hidden) #nmIn'), null, { timeout: 8000 });
      await p.fill('#nmIn', 'Riet'); await click(p, '#nmOk');
      for (let i = 0; i < 60 && !Object.keys(db.get(`challenges/${CODE}/r`) || {}).length; i++) await sleep(100);
      t.eq(Object.values(db.get(`challenges/${CODE}/r`) || {}).map(r => [r.n, r.s]), [['Riet', 95]], 'after the name Daan gets the time');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'challenge link, no name yet: home and back works, and a win is kept after Verder and after closing the game',
    async run(t, { FakeDB, sleep, click, server }) {
      const b = await sunnyBoard(t), db = new FakeDB(famDB({ challenges: chalSeed(b) }));
      const p = await t.phone({ db, init: SOMEBODY_NEW, day: T, state: null, url: `${server.url}?kring=${CODE}&u=1` });
      await toTheBoard(p, click);
      await p.evaluate(() => { closeModal(); show('home'); });
      await p.waitForSelector('#btnChalWait:not([hidden])', { timeout: 5000 });
      await p.waitForFunction(() => modalFree(), null, { timeout: 5000 });
      await click(p, '#btnChalWait');
      await p.waitForSelector('#chGo', { timeout: 5000 });
      t.ok(!/ziet je naam/.test(await modalText(p)), 'no name, so Daan sees nothing yet', await modalText(p));
      await click(p, '#chGo');
      await p.waitForFunction(() => __mj.G?.mode === 'chal' && curScreen === 'game', null, { timeout: 8000 });
      await p.evaluate(() => { closeModal(); G.elapsed = 95; G.tStart = 0; win(); });
      await p.waitForSelector('#cwTell', { timeout: 5000 });
      await click(p, '#cwOn');
      const kept = () => p.evaluate(code => [S.chalDone?.[code], Object.keys(S.chalWait || {}).length, Object.keys(S.chalDue || {}).length], CODE);
      t.eq(await kept(), [95, 0, 0], 'made: kept, off the home screen, and nothing waits to be sent');
      await p.reload(); await p.waitForFunction(() => window.__mj && typeof S === 'object' && S, null, { timeout: 15000 });
      t.eq(await kept(), [95, 0, 0], 'the same after closing the game');
      await p.evaluate(() => { S.name = 'Riet'; save(); return Con.sendDue(); });
      await sleep(300);
      t.eq(db.get(`challenges/${CODE}/r`), null, 'Verder was no yes: also with a name Daan is told nothing');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'challenge link, no name yet: "tell Daan" is kept when the game closes at the questions, and sends the best time',
    async run(t, { FakeDB, sleep, click, server }) {
      const b = await sunnyBoard(t), db = new FakeDB(famDB({ challenges: chalSeed(b) }));
      const p = await t.phone({ db, init: SOMEBODY_NEW, day: T, state: null, url: `${server.url}?kring=${CODE}&u=1` });
      await toTheBoard(p, click);
      for (const secs of [95, 120]) {   // (the second go is slower: the first one counts)
        await p.evaluate(secs => { closeModal(); if (G.done) begin(G.o, true); closeModal(); G.elapsed = secs; G.tStart = 0; win(); }, secs);
        await p.waitForSelector('#cwTell', { timeout: 5000 });
      }
      await click(p, '#cwTell');
      await p.waitForSelector('#modal:not(.hidden) [data-age="31"]', { timeout: 8000 });
      t.ok(!db.log.some(e => e.m !== 'GET'), 'nothing goes out without a name', db.log.filter(e => e.m !== 'GET'));
      await p.reload(); await p.waitForFunction(() => window.__mj && typeof S === 'object' && S, null, { timeout: 15000 });
      await p.evaluate(() => { S.name = 'Riet'; save(); return Con.sendDue(); });
      for (let i = 0; i < 60 && !Object.keys(db.get(`challenges/${CODE}/r`) || {}).length; i++) await sleep(100);
      t.eq(Object.values(db.get(`challenges/${CODE}/r`) || {}).map(r => [r.n, r.s]), [['Riet', 95]], 'with a name Daan hears the best time');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'challenge link, no name yet: gone or no internet says so, asks nothing, and opens the board once there is internet',
    async run(t, { FakeDB, sleep, server }) {
      const asked = p => p.evaluate(() => !!document.querySelector('#modal:not(.hidden) [data-age], #modal:not(.hidden) #nmIn'));
      const said = (p, re) => p.waitForFunction(src => new RegExp(src).test(document.querySelector('#toast')?.innerText || ''), re, { timeout: 15000 }).then(() => true, () => false);
      const b = await sunnyBoard(t), open = (db, routes) => t.phone({ db, init: SOMEBODY_NEW, day: T, state: null, routes, url: `${server.url}?kring=${CODE}&u=1` });
      const gone = await open(new FakeDB(famDB({})));
      t.ok(await said(gone, 'niet meer'), 'told that it is gone');
      await sleep(1000);
      t.eq([await asked(gone), await gone.evaluate(() => S.inviteCode || '')], [false, ''], 'no question first, and the link is done with');
      const db = new FakeDB(famDB({ challenges: chalSeed(b) }));
      let bad = true;
      const p = await open(db, [[/\/challenges\//, r => bad ? r.abort() : db.handle(r)]]);
      t.ok(await said(p, 'internet'), 'told that it did not work');
      await sleep(1000);
      t.eq([await asked(p), await p.evaluate(() => S.inviteCode)], [false, CODE], 'no question first, and the link waits');
      bad = false;
      await p.evaluate(() => { closeModal(); dispatchEvent(new Event('online')); });
      t.ok(await p.waitForFunction(() => __mj.G?.mode === 'chal', null, { timeout: 10000 }).then(() => true, () => false), 'internet is back: Daan\'s board opens');
      t.eq([...gone.errors, ...p.errors.filter(e => !/Failed to load|ERR_FAILED/.test(e))], [], 'no page errors');
    },
  },
];
