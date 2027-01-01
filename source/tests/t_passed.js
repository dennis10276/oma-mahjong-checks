/* Overtaken by family: told the next time you open the app, with who and where they are now. */
'use strict';
module.exports = [
  {
    name: 'passed: a family member who overtakes you is announced the next time you open the app, with their level',
    async run(t, { FakeDB, sleep, modal }) {
      const db = new FakeDB({ scores: {
        pDoubt: { name: 'Mrs. Dubbeldam', avatar: '🧓', level: 85, points: 90000, t: 1 },
        pMama: { name: 'Mama', avatar: '🌷', level: 95, points: 99000, t: 1 },
      } });
      const p = await t.phone({ db, state: { name: 'Daan', pid: 'test-daan', level: 90, lvlPts: { 1: 80000 } } });
      await sleep(1500);
      const m0 = await modal(p); t.ok(!m0 || !/ingehaald/i.test(m0.text), 'first time: nothing to tell, the order is remembered', m0 && m0.text);
      t.eq(await p.evaluate(() => __mj.S.famBelow), ['pDoubt'], 'remembered who is below');
      // while the app is closed, Mrs. Dubbeldam climbs past
      db.set('scores/pDoubt/level', 92);
      await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(2500);
      const m = await modal(p);
      t.ok(m && /Mrs\. Dubbeldam haalde je in/.test(m.text) && /level 92/.test(m.text) && !/Mama/.test(m.text), 'told who passed and where she is now', m && m.text);
      t.ok(m && /3e in de familie/.test(m.text), 'and where you stand', m && m.text);
      await p.evaluate(() => document.querySelector('#psOk, #rcClose').click()); await sleep(300);
      t.ok(Object.values(p.db.get('plays/test-daan') || {}).some(e => e.k === 'passed'), 'logged for the dashboard');
      await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(2000);
      const m2 = await modal(p); t.ok(!m2 || !/haalde je in/i.test(m2.text), 'only once', m2 && m2.text);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'passed: with families the news names the family and the ranking (a player can be in several)',
    async run(t, { FakeDB, sleep, modal }) {
      // (owner, 2026-12-19: "Passed you in weekly ranking or all time ranking for family x. You can have more familys")
      const card = (name, level) => ({ name, avatar: '🧓', level, points: level * 1000, t: 1, j: 1, online: 0 });
      const members = { pDaan: card('Daan', 90), pDoubt: card('Mrs. Dubbeldam', 85) };
      const db = new FakeDB({ scores: { pDaan: card('Daan', 90), pDoubt: card('Mrs. Dubbeldam', 85) }, circles: { cjans: { name: 'De Jansens', owner: 'pDaan', kind: 'legacy', n: 2, t: 1, members } }, myCircles: { pDaan: { cjans: 1 } } });
      const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
      const p = await t.phone({ db, routes, state: { name: 'Daan', pid: 'pDaan', level: 90, lvlPts: { 1: 80000 } } });
      await sleep(1500);
      t.eq(await p.evaluate(() => __mj.S.famBelow), ['pDoubt'], 'remembered who is below');
      db.set('circles/cjans/members/pDoubt/level', 92);
      await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(2500);
      const m = await modal(p);
      t.ok(m && /Mrs\. Dubbeldam haalde je in/.test(m.text), 'told who passed', m && m.text);
      t.ok(m && /2e in 🏆 All-time van De Jansens/.test(m.text), 'and in which ranking of which family', m && m.text);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    /* The server's "someone passed you" functions start on a card's stars only (functions/lib/places.js, 22 Dec 2026), so every
       win that can pass somebody must add a star in the same write, and saying "I am online" must leave the stars alone. */
    name: 'passed: every win adds a star to the score line and the family card, in the same write as its level and week points; the online beat never does',
    async run(t, { FakeDB, sleep, startLevel, startSun, solve }) {
      const card = { name: 'Daan', avatar: '🧓', level: 5, points: 5000, stars: 0, t: 1, j: 1, online: 0 };
      const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
      const play = { steep: p => startLevel(p, 5), sunny: p => startSun(p, 3), daily: p => p.evaluate(() => __mj.startDaily(todayKey())).then(() => sleep(1200)) };
      await Promise.all(Object.entries(play).map(async ([kind, start]) => {
        const db = new FakeDB({ scores: { pDaan: card }, circles: { cj: { name: 'Fam', owner: 'pDaan', kind: 'legacy', n: 1, t: 1, members: { pDaan: card } } }, myCircles: { pDaan: { cj: 1 } } });
        const p = await t.phone({ db, routes, state: { name: 'Daan', pid: 'pDaan', level: 5, sun: { level: 3, stars: { 1: 3, 2: 3 }, pts: { 1: 100, 2: 100 } } } });
        await p.evaluate(() => pushScore()); await sleep(500);
        const lines = () => [db.get('scores/pDaan'), db.get('circles/cj/members/pDaan')].map(x => ({ ...x })), before = lines(), n = db.log.length;
        await p.evaluate(() => updatePresence()); await sleep(400);
        const beat = db.log.slice(n).filter(e => e.m !== 'GET' && /^\/(scores\/|$)/.test(e.p));
        t.ok(beat.length >= 2 && !/stars|world/.test(JSON.stringify(beat.map(e => e.body))), kind + ': the beat writes only that she is here', beat.map(e => e.body));
        await start(p); await sleep(300);
        t.ok(await solve(p), kind + ': won');
        lines().forEach((x, i) => {
          t.ok(x.stars > before[i].stars, `${kind}: ${i ? 'family card' : 'score line'} has more stars`, [before[i].stars, x.stars]);
          t.ok(x.wkPts > before[i].wkPts, kind + ': and more week points', [before[i].wkPts, x.wkPts]);
        });
        const wins = db.log.slice(n).filter(e => e.body && JSON.stringify(e.body).includes('wkPts'));
        t.ok(wins.every(e => /stars/.test(JSON.stringify(e.body))), kind + ': stars and week points go together');
        t.eq(p.errors, [], 'no errors');
      }));
    },
  },
  {
    name: 'passed: the green button opens the level it names, with the main game switched on and off',
    async run(t, { FakeDB, sleep, modal }) {
      for (const [cfg, sun, level, key] of [['90', 1, 90, 'M90'], ['', 1, 40, 'L40'], ['', 60, 60, 'Z60']]) {
        const db = new FakeDB({ scores: { pDoubt: { name: 'Mrs. Dubbeldam', avatar: '🧓', level: 35, points: 30000, t: 1 } }, plays: { 'test-cfg-daan': { a: { k: 'cfg', t: 5, mainGame: cfg, strength: 4 } } } });
        const p = await t.phone({ db, state: { name: 'Daan', pid: 'test-daan', level: 40, lvlPts: { 1: 40000 }, sunV: 1, sunSeen: true, econV: 2, seen: { all: 1 }, sun: { level: sun, stars: {}, pts: {}, careAt: {} } } });
        await sleep(1500); db.set('scores/pDoubt/level', 92);
        await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(2500);
        const m = await modal(p), says = await p.evaluate(() => document.querySelector('#psOk b')?.textContent);
        t.eq(says, `Speel level ${level}`, 'the button, switch ' + (cfg || 'off')); if (!says) { t.ok(false, 'the pop-up is there', m); continue; }
        await p.evaluate(() => document.querySelector('#psOk').click());
        await p.waitForFunction(() => G && !G.done && curScreen === 'game' && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
        t.eq([await p.evaluate(() => G.key), p.errors], [key, []], 'and what it opens');
      }
    },
  },
];
