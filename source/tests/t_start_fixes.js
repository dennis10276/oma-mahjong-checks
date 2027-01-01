/* What testing the start, the progress and the settings of 1.0.18 like a player turned up (23 Dec 2026). Every test here
   fails on the game of that day. */
'use strict';
const { TODAY } = require('./lib');
const NOW = new Date(TODAY + 'T15:00:00').getTime();
const PID = 'test-start-fixes';
const jwt = o => ['e30', Buffer.from(JSON.stringify(o)).toString('base64url'), 'sig'].join('.');
const heading = p => p.evaluate(() => { const h = document.querySelector('#modal:not(.hidden) #modalBox h2'); return h ? h.textContent : ''; });
// the pop-up's green button and the white one under it: [id, words]
const buttons = p => p.evaluate(() => ['.big-btn.play', '.btn2'].map(s => { const b = document.querySelector('#modalBox ' + s); return b && [b.id, b.textContent.trim()]; }));
const SUNNY = { level: 1, stars: {}, lvlPts: {}, sun: { level: 40, stars: { 1: 3, 39: 3 }, pts: { 39: 20 }, careAt: {} } };

module.exports = [
  {
    name: 'start fixes: levels won on another phone or tab come back with the coins of the last win too',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const db = new FakeDB({ scores: {} }), state = { pid: PID, name: 'Truus', level: 5, stars: { 1: 3, 2: 3, 3: 3, 4: 3 }, coins: 100, econV: 2, catchT: NOW - 3600000 };
      const a = await t.phone({ state, db });
      for (const lv of [5, 6]) { await startLevel(a, lv); await solve(a, 3000); }
      const won = await a.evaluate(async () => { await flushLog(); return [S.level, S.coins]; }); await sleep(300);
      t.ok(won[0] === 7 && won[1] > 100, 'two levels won', won);
      const b = await t.phone({ state, db });   // (the save from before: Android's backup, a second phone, another tab)
      await b.waitForFunction(() => S.level === 7, null, { timeout: 5000 });
      t.eq(await b.evaluate(() => [S.level, S.coins]), won, 'the same level and the same coins');
      const kept = await b.evaluate(now => { const s = { level: 5, stars: { 4: 2 }, coins: 10 }, at = (k, i, more) => ({ k, t: now + i, ...more });
        catchUpSave(s, [at('end', 1, { r: 'win', lv: 5, z: 0, st: 3, sc: 9, co: 50 }), at('coin', 2, { src: 'win', d: 5, co: 55 }), at('coin', 3, { src: 'gift', d: 20, co: 75 }),
          at('end', 4, { r: 'win', lv: 4, z: 0, st: 1, sc: 0, co: 75 }), at('coin', 5, { src: 'win', d: 5, co: 80 })]); return s.coins; }, NOW);
      t.eq(kept, 55, 'only the coins of a win that brought something: no gift, and no win this save had already');
    },
  },
  {
    name: 'start fixes: who plays the sunny route is asked to play that level on after being passed, and tells that level',
    async run(t, { click, sleep }) {
      const p = await t.phone({ state: { ...SUNNY, pid: PID, name: 'Oma Roos', level: 2 } });
      await p.evaluate(() => { closeModal(); S.passedNews = { by: [{ id: 'x1', name: 'Kees', avatar: '😊', level: 41, points: 90 }], rank: 2 }; showPassed(); }); await sleep(400);
      t.eq(await p.evaluate(() => document.querySelector('#psOk').textContent.trim()), 'Speel level 40', 'the button names her sunny level');
      await click(p, '#psOk'); await sleep(900);
      t.eq(await p.evaluate(() => __mj.G && __mj.G.key), 'Z40', 'and starts it');
      await p.evaluate(() => { closeModal(); show('home'); sendHeart('x1', 'Kees'); }); await sleep(400);
      t.ok((await p.evaluate(() => document.querySelector('.msg-pick').textContent)).includes('level 40'), 'the ready-made message too');
    },
  },
  {
    name: 'start fixes: a player who only has sunny levels counts as someone with progress when the game moves',
    async run(t) {
      const p = await t.phone({ state: { ...SUNNY, pid: PID, name: 'Riet' } });
      t.eq(await p.evaluate(() => [Move.played(S), Move.played({ level: 1, stars: {}, daily: {} })]), [true, false], 'her progress goes along; a new player has none');
      await p.evaluate(() => { S.movedIn = { code: '', t: Date.now(), how: 'link' }; save(); });
      t.ok(await p.evaluate(() => /level/.test(tx('mvWelcomeText', Routes.top())) && tx('mvWelcomeText', Routes.top()).includes('40')), 'and the welcome says level 40');
    },
  },
  {
    name: 'start fixes: Google or a moving code of a lower level: the green button keeps the levels of this phone',
    async run(t, { FakeDB, sleep, click }) {
      const TOK = jwt({ sub: 'g-111', email: 'oma@example.com' });
      const save = JSON.stringify({ pid: 'test-low', name: 'Truus', level: 7, stars: { 1: 3 }, econV: 2, coins: 5 });
      const db = new FakeDB({ scores: { 'test-low': { name: 'Truus', avatar: '🌷', level: 7, points: 500, t: NOW - 1e6 } }, owners: { 'test-low': { uid: 'u9' } }, pidOf: { u9: 'test-low' }, handover: { ABCD2345: { pid: 'test-low', t: NOW - 60000, save } } });
      db.auth = { signUps: 0, refreshes: 0, fail: false, n: 0, links: { 'g-111': 'u9' } };
      const p = await t.phone({ db, initArg: TOK, state: { pid: PID, name: 'Kees', level: 40, coins: 900, econV: 2 }, init: tok => { window.__fbKey = 'test-key'; window.__gClient = 'client-1.apps.googleusercontent.com'; window.__move = { on: true, home: location.origin + '/' };
        window.Android = { vibrate() { }, passConnect() { }, passOwned() { }, passBuy() { }, googleSignIn() { setTimeout(() => window.googleEvent(JSON.stringify({ type: 'token', token: tok })), 20); } }; } });
      await sleep(500);
      await p.evaluate(() => { closeModal(); googleLogin(); }); await p.waitForSelector('#gsYes', { timeout: 6000 });
      t.eq(await buttons(p), [['gsNo', 'Level 40 houden'], ['gsYes', 'Terug naar level 7']], 'Google');
      t.ok(await p.evaluate(() => /level 7.*level 40/.test(document.querySelector('#modalBox').textContent)), 'both levels are named');
      await click(p, '#gsNo'); await sleep(300);
      t.eq(await p.evaluate(() => [S.pid, S.level]), [PID, 40], 'green keeps everything');
      await p.evaluate(() => askRestore()); await p.fill('#rcIn', 'ABCD2345'); await click(p, '#rcGo'); await p.waitForSelector('#mvYes', { timeout: 6000 });
      t.eq(await buttons(p), [['mvNo', 'Level 40 houden'], ['mvYes', 'Terug naar level 7']], 'a moving code');
    },
  },
  {
    name: 'start fixes: Enter on the phone\'s keyboard does what the green button does',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ state: { pid: PID, name: '', level: 2 }, db: new FakeDB({ scores: {} }) });
      await p.evaluate(() => { closeModal(); askName(); }); await p.focus('#nmIn'); await p.keyboard.type('Truus'); await p.keyboard.press('Enter'); await sleep(300);
      t.eq(await p.evaluate(() => [S.name, modalFree()]), ['Truus', true], 'the name is saved and the pop-up is gone');
      await p.evaluate(() => askRestore()); await p.focus('#rcIn'); await p.keyboard.type('abc'); await p.keyboard.press('Enter'); await sleep(200);
      t.ok(await p.evaluate(() => document.querySelector('#rcMsg').textContent.length > 5), 'the code box answers');
    },
  },
  {
    name: 'start fixes: a name keeps its quotes, an emoji is never cut in half, and a name nobody can see is no name',
    async run(t, { FakeDB, click, sleep }) {
      const p = await t.phone({ state: { pid: PID, name: 'Jan "de Kat"', level: 3 }, db: new FakeDB({ scores: {} }) });
      await p.evaluate(() => { closeModal(); askName(); }); t.eq(await p.inputValue('#nmIn'), 'Jan "de Kat"', 'the box shows the name as it is');
      await click(p, '#nmOk'); await sleep(200); t.eq(await p.evaluate(() => S.name), 'Jan "de Kat"', 'and saving changes nothing');
      for (const blank of ['\u200b\u200b', '\u3164', '\u2800 \u2800']) {
        await p.evaluate(() => askName()); await p.fill('#nmIn', blank); await click(p, '#nmOk'); await sleep(100);
        t.eq([await p.evaluate(() => S.name), await heading(p)], ['Jan "de Kat"', 'Mijn profiel'], 'an invisible name is not taken: ' + escape(blank));
      }
      t.eq(await p.evaluate(() => ['Oma 👵🏻', '👩‍👧 Mia', 'x'.repeat(19) + '🌻', ' <b>Jo '].map(cleanPlayerName)), ['Oma 👵🏻', '👩‍👧 Mia', 'x'.repeat(19), 'bJo'], 'emoji stay whole');
    },
  },
  {
    name: 'start fixes: the tip about the shop waits until the shop is on the home screen',
    async run(t) {
      const keys = st => p.evaluate(st => { Object.assign(S, st); return homeTips().map(x => x[1]).includes('shop'); }, st);
      const p = await t.phone({ state: { pid: PID, name: 'Truus', level: 2, seenIntro: false } });
      t.eq([await keys({ level: 2, seen: {} }), await keys({ level: 3, seen: {} }), await keys({ level: 2, seen: { all: 1 } })], [false, true, true], 'level 2, level 3, and a player who has the whole home screen');
    },
  },
];
