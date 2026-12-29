/* Against the real database (only with --online): two phones play the game in the test app's own corner (test/, rules.js
   IS_TEST_APP), signed in like a real phone, with test- players only, and take their scores, family, messages and play log away again
   (what stays, only in that corner: who owns the two player ids and their places among the first players). Until 25 Dec 2026 this
   test wrote in the live corner without signing in, which the database has refused since the lock. */
'use strict';
const { sleep } = require('./lib');
const init = () => {
  delete window.__fbKey; Object.defineProperty(window, '__fbKey', { configurable: true, get: () => undefined, set() { } });
  const ua = navigator.userAgent + ' OmaTestApp'; Object.defineProperty(navigator, 'userAgent', { get: () => ua });
};
const get = (p, where) => p.evaluate(async w => { await dbAuthReady(); const r = await fetch(dbUrl(w), { cache: 'no-store' }); return r.json(); }, where);
const until = async (f, n = 40) => { let v; for (let i = 0; i < n; i++) { v = await f(); if (v) return v; await sleep(500); } return v; };
const board = p => p.evaluate(() => ({ key: G.key, alive: [...G.alive], down: [...G.down], faces: G.tiles.map(t => t.face), tray: [...G.tray], mv: G.mv }));

module.exports = [
  {
    name: 'online: a half-played level, a family, its points, a heart and a postcard between two phones',
    online: true,
    async run(t, { startLevel, solve, modal, click }) {
      const x = Date.now().toString(36), A = 'test-a' + x, B = 'test-b' + x; let a, b, cid, code;
      try {
        a = await t.phone({ realDb: true, clock: false, init, state: { level: 12, pid: A, name: 'test-Anna', coins: 60 } });
        t.ok(await a.evaluate(() => IS_TEST_APP && /\/test$/.test(DB_URL)), 'plays in the test corner of the real database');
        const own = await until(() => get(a, `owners/${A}/uid`)); t.ok(own, 'signed in and player claimed');
        // 1. a half-played level, closed and opened again
        await startLevel(a, 12);
        for (let k = 0; k < 6; k++) { await a.evaluate(() => { const f = G.tiles.map((_, i) => i).filter(i => G.alive[i] && !G.down[i] && canTake(i)); __mj.onTap(G.tray.length >= 2 ? f.find(i => trayHas(faceOf(i))) ?? f[0] : f[0]); }); await a.waitForFunction(() => G.flights === 0); }
        const was = await board(a);
        await a.reload(); await a.waitForFunction(() => window.__mjReady === true); await sleep(1500);
        t.ok(await a.evaluate(() => S.level === 12 && S.name === 'test-Anna' && S.coins >= 60), 'saved: name, level and coins are there after opening again', await a.evaluate(() => [S.level, S.name, S.coins]));
        await a.evaluate(() => { closeModal(); __mj.startLevel(12); }); await a.waitForFunction(() => __mj.G && __mj.G.key === 'L12', null, { timeout: 30000 }); await sleep(800);
        const now = await board(a); t.ok(was.mv > 0 && JSON.stringify(now) === JSON.stringify(was), 'the half-played level comes back as it was', { was: was.mv, now: now.mv });
        // 2. a family
        await a.evaluate(() => { closeModal(); show('ranking'); openCircles(); }); await sleep(1500);
        await click(a, '#ciNew'); await sleep(800);
        if (await a.$('#ciName')) { await a.fill('#ciName', 'Testfamilie'); await click(a, '#ciMake'); }
        cid = await until(() => a.evaluate(() => S.circleCur && S.circleCodes && S.circleCodes[S.circleCur] ? S.circleCur : ''));
        t.ok(cid, 'family made', await modal(a)); if (!cid) return;
        code = await a.evaluate(c => S.circleCodes[c], cid);
        b = await t.phone({ realDb: true, clock: false, init, state: { level: 5, pid: B, name: 'test-Bob' } });
        await until(() => get(b, `owners/${B}/uid`));
        await b.goto(new URL('?kring=' + code, b.url()).href); await b.waitForFunction(() => window.__mjReady === true);
        t.ok(await until(() => b.$('#ivJoin')), 'the invite shows', await modal(b));
        await click(b, '#ivJoin');
        t.ok(await until(async () => ((await get(b, `circles/${cid}`)) || {}).n === 2), 'the second player is in the family', await modal(b));
        // 3. finish the half-played level: the points
        const p0 = await get(a, `circles/${cid}/members/${A}`);
        await a.evaluate(() => { closeModal(); __mj.startLevel(12); }); await a.waitForFunction(() => __mj.G && __mj.G.key === 'L12' && !document.querySelector('#buildMsg')); await sleep(900);
        t.ok(await solve(a, 4000), 'the level can be finished');
        const mine = await a.evaluate(() => [S.level, S.points]);
        t.ok(mine[0] === 13, 'level 13 is next', mine);
        const p1 = await until(async () => { const m = await get(b, `circles/${cid}/members/${A}`); return m && m.level === 13 && m; });
        t.ok(p1 && p1.wkPts > (p0.wkPts || 0) && p1.points > p0.points, 'the points are in the family card', { p0, p1 });
        await sleep(21000);   // (a screen that opens reads the family again after 20 s: presence.js onlineDue)
        await b.evaluate(() => { closeModal(); show('home'); show('ranking'); }); await sleep(4000);
        const row = await b.evaluate(id => (document.querySelector(`.rrow[data-pid="${id}"]`) || {}).innerText || document.querySelector('#rankList').innerText, A);
        t.ok(p1 && /test-Anna/.test(row) && row.replace(/\D/g, ' ').split(/\s+/).includes(String(p1.wkPts)), 'the other phone shows her points', { row, wk: p1 && p1.wkPts });
        // 4. a heart with a message, a postcard
        t.ok(await b.evaluate(id => doSendHeart(id, 'test-Anna', null, 'Goed bezig!', false), A), 'heart sent');
        t.ok(await until(async () => await a.evaluate(() => !!document.querySelector('#heartPop.on') || (S.pendingHearts || []).length > 0 || /Goed bezig/.test((document.querySelector('#modal') || {}).innerText || ''))
          || await a.evaluate(async () => (await fetchHearts()).some(h => /Goed bezig/.test(h.msg || ''))), 60), 'the heart arrives with its text');
        const coins = await a.evaluate(() => S.coins);
        const pc = await a.evaluate(to => ShopEconomy.sendPostcard(S, 'pc_sun', to, msgParts('Dag Bob'), giftHooks()), B);
        t.ok(pc.ok && await a.evaluate(() => S.coins) === coins - pc.spent, 'postcard sent and paid once', pc);
        const inb = Object.keys(await get(b, `msgs/${B}`) || {}); t.ok(inb.some(k => /^pc-/.test(k)), 'the postcard is in the other inbox', inb);
        await b.reload(); await b.waitForFunction(() => window.__mjReady === true); await sleep(5000);
        t.ok(/Dag Bob/.test(((await modal(b)) || {}).text || '') || await b.evaluate(() => JSON.stringify(S).includes('Dag Bob')), 'and shows on the other phone', await modal(b));
        t.ok(!a.errors.length && !b.errors.length, 'no errors on either phone', [a.errors, b.errors]);
      } finally {
        const left = [];
        for (const [p, id] of [[b, B], [a, A]]) if (p) {
          left.push(...await p.evaluate(async ([id, cid, code]) => {
            const no = [], del = async w => { const r = await fetch(dbUrl(w), { method: 'DELETE' }); if (!r.ok) no.push(w + ' ' + r.status); };
            await dbAuthReady();
            if (cid) { const c = await (await fetch(dbUrl('circles/' + cid))).json(); if (c && c.members && c.members[id] && !await patchRoot(Circles.leaveWrite({ cid, c, pid: id }))) no.push('leave'); }
            for (const w of ['scores/', 'plays/', 'hearts/', 'msgs/'].map(k => k + id)) await del(w);
            await del('plays/test-msg-' + id.slice(5));
            if (code) await del('invites/' + code);
            return no;
          }, [id, id === A || cid ? cid : '', id === A ? code : '']).catch(e => ['clean-up ' + e.message]));
          await p.ctx.close();
        }
        t.eq(left, [], 'everything is removed again');
      }
    },
  },
];
