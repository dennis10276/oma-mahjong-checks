/* A player makes the code for a new phone alone (js/features/player/move.js "Her own code"). The owner, 26 Dec 2026: "Why can't
   people get their own verhuiscode? Why do I have to give it to them? Can't they just make that themselves?" The new phone takes
   the whole game over; the old one, the Android app too, then stops: the database refuses it, so what she won there would be lost. */
'use strict';
const path = require('path');
const { locked } = require('./t_move.js');
const PID = 'test-own';
const SAVE = { pid: PID, name: 'Riet', avatar: '🌷', theme: 'sunflower', bg: 'sunfield', level: 40, econV: 2, sunSeen: true, moveAsked: true, iosTip: true, coins: 777, stars: { 1: 3, 2: 2, 39: 3 }, lvlPts: { 1: 900, 2: 700, 39: 1200 } };
function init() { window.__fbKey = 'test-key'; window.__move = { on: true, home: location.origin + '/' }; }
const APP = require('url').pathToFileURL(path.resolve(__dirname, '../www/index.html')).href;
const owned = (p, pid) => p.waitForFunction(pid => Auth.owns(pid), pid, { timeout: 8000 });
const settings = async (p, lib) => { await p.evaluate(() => { closeModal(); openSettings(); }); await lib.sleep(200); };
async function codeOf(p, lib) {
  await settings(p, lib); await lib.click(p, '#mMyCode');
  await p.waitForSelector('.own-code .mv-code', { timeout: 8000 });
  return p.evaluate(() => document.querySelector('.own-code .mv-code').innerText.trim());
}
async function typeCode(p, code, lib) {
  await p.waitForSelector('#rcIn', { timeout: 5000 }); await p.fill('#rcIn', code); await lib.click(p, '#rcGo');
}
// the old phone has stopped (what: the moment, for the message)
const stopped = (p, what) => p.waitForSelector('#mustMove[data-kind=done]', { timeout: 12000 }).catch(async () => { throw new Error(what + ': not stopped ' + JSON.stringify(await p.evaluate(() => [curScreen, modalFree(), S.movedOut, localStorage.getItem('omamj.move'), Auth.uid(), document.querySelector('#modalBox').innerText.slice(0, 200)]))); });
const plays = (p, coins) => p.waitForFunction(([pid, c]) => window.__mjReady === true && !window.__mjMoving && __mj.S.pid === pid && __mj.S.coins >= c && Auth.owns(pid), [PID, coins], { timeout: 12000 }).catch(async e => { throw new Error(JSON.stringify(await p.evaluate(() => [location.href, window.__mjReady, window.__mjMoving, S.pid, S.coins, Auth.owns(S.pid), Auth.uid(), (document.querySelector('#modal:not(.hidden)') || {}).innerText])) + e.message); });

module.exports = [
  {
    name: 'own code: made in Settings of the Android app, it brings the whole game to a new phone; the old phone stops, and gets the game back only with a code from the new one',
    async run(t, lib) {
      const { FakeDB, click, sleep } = lib, db = locked(new FakeDB({ scores: {} }));
      const old = await t.phone({ db, init, url: APP, state: SAVE });
      t.eq(await old.evaluate(() => location.protocol), 'file:', 'the old phone plays in the app');
      await old.evaluate(() => pushScore()); await owned(old, PID);
      const code = await codeOf(old, lib);
      t.ok(/^[A-Z0-9]{8}$/.test(code), 'eight characters', code);
      t.eq(await codeOf(old, lib), code, 'opened again: still the code she wrote down');
      t.ok(await old.evaluate(() => { const flat = x => x.replace(/\s+/g, ' '); return flat(document.querySelector('.own-code .mv-steps').innerText).includes(flat(tx('restoreBtn'))); }), 'the steps name the button of the new phone as Settings does');
      const fresh = await t.phone({ db, init, state: null });
      await settings(fresh, lib);
      t.eq(await fresh.evaluate(() => [!!document.querySelector('#mMyCode'), document.querySelector('#mRestore span').innerText]), [false, 'Voortgang terugzetten'], 'a phone without a game only asks for a code');
      await click(fresh, '#mRestore'); await typeCode(fresh, code, lib); await plays(fresh, 777);
      t.eq(await fresh.evaluate(() => [S.name, S.stars[39], S.movedOut]), ['Riet', 3, undefined], 'the whole game is on the new phone');
      await fresh.waitForSelector('#mvOk', { timeout: 8000 });
      t.eq(await fresh.evaluate(() => [document.querySelector('#modalBox h2').innerText, /oude telefoon stopt/.test(document.querySelector('#modalBox').innerText), S.newPhone]), ['Welkom terug, Riet!', true, undefined], 'the new phone says welcome');
      await click(fresh, '#mvOk');
      await stopped(old, 'after the move');
      t.eq(await old.evaluate(() => [document.querySelector('#mustMove').dataset.kind, document.querySelector('#mustMove h1').innerText]), ['done', 'Je spel staat op je nieuwe telefoon'], 'the old phone says where the game is');
      const before = JSON.stringify(db.get('scores/' + PID));
      await old.evaluate(async () => { S.coins = 1; S.level = 2; try { await pushScore(); } catch (e) { } }); await sleep(300);
      t.eq(JSON.stringify(db.get('scores/' + PID)), before, 'nothing of the old phone reaches the player any more');
      await old.reload(); await stopped(old, 'started again');
      // and back: the code comes from the new phone, and the screen says so; closing the code screen keeps it stopped, a code from the new phone opens it
      await click(old, '#mmBack'); await old.waitForSelector('#rcBack');
      t.ok(/van je nieuwe telefoon/.test(await old.evaluate(() => document.querySelector('#modalBox').innerText)), 'the code for the way back is on the new phone');
      await click(old, '#rcBack');
      await stopped(old, 'code screen closed');
      await fresh.evaluate(() => { S.coins = 900; save(); });
      const back = await codeOf(fresh, lib);
      await click(old, '#mmBack'); await typeCode(old, back, lib); await plays(old, 900);
      await sleep(3000);
      t.eq(await old.evaluate(() => [!!document.querySelector('#mustMove'), S.movedOut]), [false, undefined], 'she plays here again');
      await stopped(fresh, 'the other way round');
      t.eq([...old.errors, ...fresh.errors], [], 'no errors');
    },
  },
  {
    name: 'own code: the old phone was closed while the new one took the game, and learns it at its next start; no connection gives a way to try again',
    async run(t, lib) {
      const { FakeDB, click } = lib, db = locked(new FakeDB({ scores: {} }));
      const old = await t.phone({ db, init, url: APP, state: SAVE });
      await old.evaluate(() => pushScore()); await owned(old, PID);
      db.noCodes = true;
      await settings(old, lib); await click(old, '#mMyCode');
      await old.waitForSelector('#ocAgain', { timeout: 8000 }); db.noCodes = false;
      await click(old, '#ocAgain'); await old.waitForSelector('.own-code .mv-code', { timeout: 8000 });
      const code = await old.evaluate(() => document.querySelector('.own-code .mv-code').innerText.trim());
      await old.goto('about:blank');
      const fresh = await t.phone({ db, init, state: null });
      await fresh.evaluate(() => askRestore()); await typeCode(fresh, code, lib); await plays(fresh, 777);
      await old.goto(APP); await stopped(old, 'next start');
      // an app that stayed open without a connection, long after the code: it still finds out
      const db2 = locked(new FakeDB({ scores: {} })), open = await t.phone({ db: db2, init, url: APP, state: SAVE });
      await open.evaluate(() => pushScore()); await owned(open, PID);
      const late = await codeOf(open, lib);
      await open.evaluate(() => { closeModal(); window.__get = dbGet; dbGet = async () => { throw new Error('offline'); }; });
      const other = await t.phone({ db: db2, init, state: null });
      await other.evaluate(() => askRestore()); await typeCode(other, late, lib); await plays(other, 777);
      await lib.sleep(1500);
      const later = async min => { await open.evaluate(m => { const at = Date.now() + m * 60000; Date.now = () => at; }, min); await lib.sleep(4000); };
      await later(180);
      t.eq(await open.evaluate(() => !!document.querySelector('#mustMove')), false, 'no connection: nothing is said yet');
      await open.evaluate(() => { dbGet = window.__get; }); await later(11); await stopped(open, 'three hours later, connection back');
      t.eq([...old.errors, ...fresh.errors], [], 'no errors');
    },
  },
  {
    name: 'own code and Google: the old phone was saved with Google. The new phone logs in with it after or before the code: it keeps the player, and the old phone stops',
    async run(t, lib) {
      const { FakeDB, sleep } = lib;
      const TOK = ['e30', Buffer.from(JSON.stringify({ sub: 'g-own', email: 'oma@example.com' })).toString('base64url'), 'sig'].join('.');
      const google = () => { window.__fbKey = 'test-key'; window.__gClient = 'client-1.apps.googleusercontent.com'; window.__move = { on: true, home: location.origin + '/' }; };
      const login = p => p.evaluate(tok => googleFinish({ type: 'token', token: tok }), TOK);
      const saves = async (p, db, level, what) => { await p.evaluate(async lv => { S.level = lv; await pushScore(); }, level); await sleep(300); t.eq(db.get('scores/' + PID).level, level, what); };
      for (const first of ['code', 'Google']) {
        const db = locked(new FakeDB({ scores: {} }));
        const old = await t.phone({ db, init: google, url: APP, state: SAVE });
        await old.evaluate(() => pushScore()); await owned(old, PID);
        t.eq(await login(old), true, 'the old phone is saved with Google');
        const code = await codeOf(old, lib), uid = await old.evaluate(() => Auth.uid());
        await old.evaluate(() => { closeModal(); window.__get = dbGet; dbGet = async () => { throw new Error('offline'); }; });   // (it hears nothing until the new phone is done)
        const fresh = await t.phone({ db, init: google, state: null });
        if (first === 'Google') {
          fresh.evaluate(tok => { googleFinish({ type: 'token', token: tok }); }, TOK).catch(() => { });
          await fresh.waitForSelector('#gsYes', { timeout: 8000 }); const loaded = fresh.waitForEvent('load', { timeout: 8000 });
          await lib.click(fresh, '#gsYes'); await loaded; await fresh.waitForFunction(pid => window.__mjReady === true && __mj.S.pid === pid, PID, { timeout: 8000 });
          await fresh.evaluate(() => { S.stars = {}; S.level = 2; S.coins = 5; save(); });   // (less than the old phone has: that is why she types the code)
        }
        await fresh.evaluate(() => askRestore()); await typeCode(fresh, code, lib);
        await plays(fresh, 777);
        if (first === 'code') {
          t.ok(await fresh.evaluate(() => Auth.uid()) !== uid, 'the code alone: an account of its own');
          t.eq(await login(fresh), true, 'then the same Google login');
        }
        t.eq([await fresh.evaluate(() => Auth.uid()), db.get('owners/' + PID).uid, db.get('owners/' + PID).code], [uid, uid, code], `${first} first: the account of the Google login owns the player`);
        await saves(fresh, db, 45, `${first} first: what she wins on the new phone is saved`);
        t.eq(Object.keys(db.get('handover') || {}), [], 'no code stays behind');
        await old.evaluate(() => { dbGet = window.__get; }); await old.reload();
        await stopped(old, `${first} first: the old phone`);
        t.eq(await fresh.evaluate(() => S.movedOut), undefined, 'and the new phone plays on');
        t.eq([...old.errors, ...fresh.errors], [], 'no errors');
      }
    },
  },
  {
    name: 'own code: typed on the phone that made it, that phone plays on',
    async run(t, lib) {
      const db = locked(new lib.FakeDB({ scores: {} })), p = await t.phone({ db, init, url: APP, state: SAVE });
      await p.evaluate(() => pushScore()); await owned(p, PID);
      const code = await codeOf(p, lib);
      await p.evaluate(() => { closeModal(); askRestore(); }); await typeCode(p, code, lib); await lib.sleep(1500);
      await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await lib.sleep(3000);
      t.eq(await p.evaluate(() => [!!document.querySelector('#mustMove'), S.movedOut, S.coins]), [false, undefined, 777], 'not stopped');
      t.eq(p.errors, [], 'no errors');
    },
  }, {
    name: 'own code: Settings has the code and "restore progress" side by side, as high as each other, with every word inside its button',
    async run(t) {
      for (const lang of ['nl', 'en']) for (const size of [[392, 785], [320, 568]]) {
        const p = await t.phone({ state: { ...SAVE, lang }, size });
        const r = await p.evaluate(() => { closeModal(); Auth.on = () => true; openSettings();
          const [a, b] = ['#mMyCode', '#mRestore'].map(q => document.querySelector(q)), A = a.getBoundingClientRect(), B = b.getBoundingClientRect();
          const inside = x => { const X = x.getBoundingClientRect(); return [...x.children].every(c => { const C = c.getBoundingClientRect(); return C.left >= X.left + 3 && C.right <= X.right - 3 && c.scrollWidth <= c.clientWidth + 1 || c.tagName === 'I' && C.left >= X.left + 3 && C.right <= X.right - 3; }); };
          return { row: Math.abs(A.top - B.top) < 1 && A.right < B.left, same: Math.abs(A.height - B.height) < 1 && Math.abs(A.width - B.width) < 1, words: inside(a) && inside(b), says: [a.innerText, b.innerText].map(x => x.replace(/\s+/g, ' ').trim()) }; });
        t.eq(r, { row: true, same: true, words: true, says: lang === 'nl' ? ['📦 Verhuiscode', '📲 Voortgang terugzetten'] : ['📦 Moving code', '📲 Restore progress'] }, `${lang} ${size[0]} wide`);
      }
    },
  },
];
