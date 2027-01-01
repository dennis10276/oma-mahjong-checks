'use strict';
/* The main game opens its boards (features/main_game), for a player it is switched on for: mainGame in that player's own settings.
   Off for everybody else. Asked at its door, startRoute(Routes.mainGame), as the game will. Invented players only. */
const { FakeDB, sleep, closeModal, fillTray } = require('./lib.js');
const STATE = { name: 'Daan', pid: 'test-main-game', level: 40, sunV: 1, sunSeen: true, econV: 2, sun: { level: 204, stars: {}, pts: {}, careAt: {} }, seen: { all: 1 } };
const ON = { mainGame: '90', strength: 4 };
const phone = async (t, cfg = null, more = {}) => {
  const p = await t.phone({ db: new FakeDB(cfg ? { plays: { 'test-cfg-main-game': { a: { k: 'cfg', t: 5, ...cfg } } } } : {}), state: { ...STATE, ...more } });
  await p.evaluate(() => { NEW_BOARDS.splice(NEW_BOARDS.findIndex(b => b.l === 161), 1); return loadPlayerCfg(); }); return p;   // (here Level 161 has no board, so that the rules for such a level stay tested)
};
const ready = async (p, attempt) => {
  await p.waitForFunction(a => G && !G.done && curScreen === 'game' && !document.querySelector('#buildMsg') && (!a || G.attempt === a), attempt, { timeout: 30000 });
  await sleep(400); await closeModal(p);
};
// the door: with a level, or the one the player is at. What lies on the table then: key, step, step for the count, version, whole board as text
const go = async (p, level) => {
  await p.evaluate(l => { closeModal(); if (curScreen !== 'home') show('home'); l ? startRoute(Routes.mainGame, l) : startRoute(Routes.mainGame); }, level);
  await sleep(500);
  if (await p.evaluate(() => curScreen === 'home')) return null;
  await ready(p); return table(p);
};
const table = p => p.evaluate(() => [G.key, G.o.main ?? null, boardVer(G.o)]);
const look = p => p.evaluate(() => JSON.stringify([G.tiles.map(t => [t.x, t.y, t.z, t.face]), [...G.alive], G.tray, [...G.down]]));
const take = (p, n) => p.evaluate(n => { for (let i = 0, k = 0; i < G.tiles.length && k < n; i++) if (canTake(i) && G.alive[i]) { takeOff(i); k++; } saveCur(); }, n);
const again = async p => { const a = await p.evaluate(() => { const a = G.attempt; restart(); return a; }); await sleep(300); await ready(p, a + 1); return table(p); };
const win = p => p.evaluate(() => {
  window.remindAfterWin = () => null; Object.assign(G, { boardCoins: 0, score: 1000, elapsed: 60, usedHint: false, usedShuffle: false, rescued: false });
  const was = S.coins; win(); return { level: Routes.mainGame.level, stars: Routes.mainGame.stars(G.level), paid: S.coins > was };
});
const others = p => p.evaluate(() => JSON.stringify([S.level, S.stars, S.lvlPts, S.sun, S.nb, myPoints(), myWeekPts()]));

module.exports = [
  {
    name: 'main game: switched off nothing opens and nothing is kept',
    async run(t) {
      for (const [cfg, what] of [[null, 'no settings'], [{ mainGame: '' }, 'empty'], [{ mainGame: 'x' }, 'no number'], [{ mainGame: '0' }, 'nought']]) {
        const p = await phone(t, cfg);
        const was = await others(p);
        t.eq([await go(p), await go(p, 90), await go(p, 1)], [null, null, null], what + ': home');
        t.eq(await p.evaluate(() => [MainGame.on(), S.mainGame, S.place, Object.keys(S.att || {})]), [false, undefined, undefined, []], what + ': nothing kept');
        t.eq([await others(p), p.errors], [was, []], what + ': the rest as it was');
      }
      // the general switches of the placing alone open nothing either
      const q = await phone(t); await q.evaluate(() => { RULES.placing.on = true; });
      t.eq(await go(q, 90), null, 'only this player\'s own switch opens it');
      t.eq(await q.evaluate(() => { RULES.placing.on = false; return Placing.next(90, [{ step: 7 }]); }), null, 'the placing stays off for everybody else');
    },
  },
  {
    name: 'main game: switched on the first level opens on a step that fits, and moves nothing of steep, sunny or the new boards',
    async run(t) {
      const p = await phone(t, ON), was = await others(p);
      t.eq(await go(p, 91), null, 'a level the player is not at stays shut');
      t.eq(await go(p, 60), null, 'and one without a board');
      t.eq(await go(p), ['M90', 11, 'm90-11'], 'level 90, strength 4: step 11');
      t.eq(await p.evaluate(() => [Routes.of(G.o).letter, G.o.mode, G.o.track, G.level, document.querySelector('#gameTitle').textContent, !!G.o.fresh, G.ptsScale > 0, S.place.at.step]),
        ['M', 'level', 'main', 90, await p.evaluate(() => tx('levelN', 90)), false, true, 11], 'a main game board, with points');
      const made = await p.evaluate(() => { const i = NEW_BOARDS.findIndex(b => b.l === 90), a = NewBoards.spec({ i, s: 11 }, { tiles: { length: 1 }, ptsScale: 1 }).made; return [a.faces.join() === G.tiles.map(t => t.face).join(), !!a.clock === !!G.clock]; });
      t.eq(made, [true, true], 'the tiles of that step, and a clock only when the board has one');
      t.eq(await others(p), was, 'steep, sunny and the new boards stay');
      const q = await phone(t, { mainGame: '100' });
      t.eq(await go(q), ['M100', 7, 'm100-7'], 'another first level; a step under the lowest there is: the gentlest');
      const r = await phone(t, ON, { mainGame: { level: 120, stars: { 119: 2 }, pts: { 119: 9 } } });
      t.eq((await go(r))[0], 'M120', 'who was further goes on there');
      // a step that is not in the file: the nearest, the easier one first, and that is the one kept
      const s = await phone(t, ON); await s.evaluate(() => { delete NEW_BOARDS.find(b => b.l === 90).b[11]; });
      t.eq([await go(s), await s.evaluate(() => S.place.at.step)], [['M90', 10, 'm90-10'], 10], 'step 11 is not there: 10');
      t.eq([...p.errors, ...q.errors, ...r.errors, ...s.errors], [], 'no page errors');
    },
  },
  {
    name: 'main game: after a loss the same level is as hard or easier, and beginning again at once is the same board',
    async run(t) {
      const p = await phone(t, ON), step = v => +v[2].split('-')[1];
      let at = await go(p); const first = await look(p);
      t.eq([await again(p), await look(p)], [at, first], 'nothing taken yet: the very same board');
      for (let k = 0; k < 4; k++) {
        await fillTray(p); await p.evaluate(() => { if (!G.done) restart(); }); await sleep(300);
        if (await p.evaluate(() => !!G.done)) await p.evaluate(() => { closeModal(); begin(G.o, true); });
        await ready(p);
        const now = await table(p);
        t.ok(now[0] === 'M90' && step(now) <= step(at) && now[1] === step(now), `loss ${k + 1}: ${at[2]} then ${now[2]}`);
        t.eq(await p.evaluate(() => S.place.at.step), step(now), 'the step on the table is the one kept');
        at = now;
      }
      t.ok(step(at) < 11, 'lost over and over with nearly all tiles left: easier than it began, ' + at[2]);
      t.eq([await p.evaluate(() => [Routes.mainGame.level, S.mainGame]), p.errors], [[1, undefined], []], 'and nothing won');
    },
  },
  {
    name: 'main game: a win pays, goes on to the next level with a board, and a level without one never locks the player',
    async run(t) {
      const p = await phone(t, ON), was = JSON.parse(await others(p));
      await go(p);
      t.eq(await win(p), { level: 91, stars: 3, paid: true }, 'level 90 won: the first win of the main game counts and pays');
      await p.waitForSelector('#wNext', { timeout: 20000 });
      t.ok(/Level 91/.test(await p.evaluate(() => document.querySelector('#wNext').textContent)), 'the button says 91');
      t.ok(!/[⛰🌻]/u.test(await p.evaluate(() => document.querySelector('#wNext').textContent)), 'without a mountain or a sunflower');
      await p.evaluate(() => document.querySelector('#wNext').click()); await sleep(700); await ready(p);
      t.eq((await table(p))[0], 'M91', 'and opens it');
      const pts = await p.evaluate(() => Routes.mainGame.points()), total = was[5]; was[5] += pts; was[6] += 25;
      t.eq(JSON.parse(await others(p)), was, 'steep and sunny stay; her total grows by the points of the main game, and the week race by the first win of the day');
      t.eq(await p.evaluate(() => { const line = ScoreCard.make('line'); return [line.points, line.level, line.stars, line.wkPts, myEntry().stars, worldPlace('all') % 1e6, totalStars()]; }), [total + pts, was[3].level, 3, 25, 3, 3, 0],
        'the line others see: the total, the stars and the week points with them, and the level of sunny, as 91 is below her 204; her own row and her place count the same stars, and the stars that open backgrounds stay');
      t.ok(pts > 0, 'the win gave points');
      // won long ago: the same level can be played, moves no step and no level
      const place = await p.evaluate(() => JSON.stringify([S.place.at, S.place.me]));
      const old = await go(p, 90); t.eq([old[0], old[1]], ['M90', null], 'played again, not counted in the steps');
      t.eq((await win(p)).level, 91, 'the level stays');
      t.eq(await p.evaluate(() => JSON.stringify([S.place.at, S.place.me])), place, 'and so does the step');

      const q = await phone(t, ON, { mainGame: { level: 160, stars: {}, pts: {} } });
      await go(q); await win(q); await q.waitForSelector('#wNext', { timeout: 20000 });
      t.ok(/Level 162/.test(await q.evaluate(() => document.querySelector('#wNext').textContent)), '161 has no board: 162 is next');
      t.eq([await q.evaluate(() => Routes.mainGame.level), (await go(q))[0]], [161, 'M162'], 'also when it is asked where the player is');
      t.eq(await win(q), { level: 163, stars: 3, paid: true }, 'and winning it goes on, with coins');
      t.eq(await go(q, 161), null, 'the empty one does not open');
      // the end of the boards
      const end = Math.max(...require('../www/js/features/new_boards/boards.js').map(x => x.l)) + 1;
      const r = await phone(t, ON, { mainGame: { level: end, stars: {}, pts: {} } });
      t.eq([await go(r), await r.evaluate(() => [Routes.mainGame.level, S.att, S.place])], [null, [end, {}, undefined]], 'no boards left: home, nothing counted');
      t.eq([...p.errors, ...q.errors, ...r.errors], [], 'no page errors');
    },
  },
  {
    name: 'main game: after the last board, and when it was switched off meanwhile, the win button leads home and promises no level',
    async run(t) {
      const end = Math.max(...require('../www/js/features/new_boards/boards.js').map(x => x.l));
      const over = async (p, what) => {
        await win(p); await p.waitForSelector('#wNext', { timeout: 20000 });
        t.eq(await p.evaluate(() => [document.querySelector('#wNext').textContent.trim() === tx('winMenuBtn'), /\d/.test(document.querySelector('#wNext').textContent), !!document.querySelector('#wMenu')]),
          [true, false, false], what + ': the button says Menu, no level, and there is no second one');
        await p.evaluate(() => document.querySelector('#wNext').click()); await p.waitForFunction(() => curScreen === 'home', null, { timeout: 10000 });
      };
      const p = await phone(t, ON, { mainGame: { level: end, stars: {}, pts: {} } });
      t.eq((await go(p))[0], 'M' + end, 'the last board'); await over(p, 'the last board won');
      t.eq(await p.evaluate(() => Routes.mainGame.stars(Routes.mainGame.level - 1)), 3, 'and the win counts');
      const q = await phone(t, ON); await go(q); await q.evaluate(() => { S.cfg = {}; }); await over(q, 'switched off while it was played');
      t.eq([...p.errors, ...q.errors], [], 'no page errors');
    },
  },
  {
    name: 'main game: the helpers of level 50 and on ask 3 stars only on the main game levels she won',
    async run(t) {
      const p = await phone(t, ON, { level: 60, stars: {} }), gone = (stars, level) => p.evaluate(([stars, level]) => { S.mainGame = { level, stars, pts: {} }; return [toolsGoneFor({ mode: 'level', level, key: 'M' + level }), toolsMissing(level, Routes.mainGame)]; }, [stars, level]);
      const up = (from, to, more = {}) => ({ ...Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, 3])), ...more });
      t.eq(await gone({}, 90), [false, []], 'her first level, 90: nothing before it can be missing');
      t.eq(await gone(up(90, 96, { 92: 2 }), 97), [true, [92]], 'a level she won with 2 stars is');
      t.eq(await gone(up(90, 164, { 161: undefined }), 165), [false, []], '161 has no board: nobody can win it');
      t.eq(await p.evaluate(() => [toolsGoneFor({ mode: 'level', level: 60, key: 'L60' }), toolsMissing(60).length, toolsGoneFor({ mode: 'level', level: 60, key: 'Z60', sun: true })]), [true, 59, true], 'steep and sunny ask what they asked');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'main game: a half-played board comes back exactly, also when another step would be chosen or the switch went off',
    async run(t) {
      const p = await phone(t, ON);
      const at = await go(p); await take(p, 6); const was = await look(p);
      t.eq([await go(p), await look(p)], [at, was], 'left half-way: the same tiles');
      await p.evaluate(() => { saveCur(); show('home'); S.place = { from: 1, at: { level: 90, step: 8, low: false }, me: {} }; });
      t.eq([await go(p), await look(p)], [at, was], 'another step by now: still the board that was begun');
      await p.evaluate(() => { saveCur(); show('home'); S.cfg = {}; });
      t.eq([await go(p), await look(p)], [at, was], 'switched off: it can be finished');
      t.eq([await go(p, 90), await look(p)], [at, was], 'also asked by its number');
      t.eq(await again(p), at, 'and begun again');
      await p.evaluate(() => { win(); }); await sleep(500);
      t.eq([await p.evaluate(() => Routes.mainGame.level), await go(p)], [91, null], 'won: the next one does not open');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'main game: with the switch on, steep, sunny and the new boards open as before',
    async run(t) {
      const seen = [];
      for (const cfg of [{ newBoards: '10/204' }, { newBoards: '10/204', ...ON }, { mainGame: '90' }]) {
        const p = await phone(t, cfg), out = [];
        for (const open of ['startSun(204)', 'startLevel(40)']) {
          await p.evaluate(open => { closeModal(); show('home'); (0, eval)(open); }, open); await sleep(400); await ready(p);
          out.push(await p.evaluate(() => [G.key, G.o.main ?? null, boardVer(G.o), G.tiles.map(t => t.face).join()]));
        }
        seen.push(out); t.eq(p.errors, [], 'no page errors');
      }
      t.eq(seen[1], seen[0], 'the new boards on the sunny route: the same boards, the same steps');
      t.eq([seen[2][0][2][0], seen[2][1]], ['z', seen[0][1]], 'without them: the ordinary sunny board, and steep the same');
    },
  },
  {
    name: 'main game: the big Spelen button on home opens the level the player is at, and switched off it stays the button it was',
    async run(t) {
      const home = p => p.evaluate(() => { closeModal(); show('home'); const b = document.querySelector('#btnPlay'), r = document.querySelector('#btnRoute');
        return [document.querySelector('#playLabel').textContent, b.classList.contains('sun'), r.className, r.textContent.replace(/\s+/g, ' ').trim(), r.getAttribute('aria-label')]; });
      const tap = async (p, id = '#btnPlay') => { await p.evaluate(id => document.querySelector(id).click(), id); await sleep(500); await ready(p); return p.evaluate(() => G.key); };
      const off = await phone(t), was = await home(off);
      t.eq([was.slice(0, 2), await off.evaluate(() => MainGame.level()), await tap(off)], [['🌻 Level 204', true], 0, 'Z204'], 'off: the sunny level, as ever');
      const p = await phone(t, ON), now = await home(p);
      t.eq([now.slice(0, 2), await p.evaluate(() => MainGame.level())], [['Level 90', false], 90], 'on: the first level of the main game, without a sunflower');
      t.eq(now.slice(2), was.slice(2), 'the button beside it stays');
      t.eq(await tap(p), 'M90', 'a tap opens it'); await take(p, 6);
      t.eq((await home(p))[0], await p.evaluate(() => TEXT.continueLevel[0](90).replace(/<[^>]+>/g, '')), 'half-played: it says go on, as on the other routes');
      t.eq(await tap(p, '#btnRoute'), 'L40', 'the one beside it opens what it did');
      const q = await phone(t, ON, { mainGame: { level: 161, stars: {}, pts: {} } });
      t.eq([(await home(q))[0], await tap(q)], ['Level 162', 'M162'], 'a level without a board is passed over');
      const last = await phone(t, ON, { mainGame: { level: 211, stars: {}, pts: {} } });
      t.eq([await home(last), await tap(last)], [was, 'Z204'], 'past the last board: the button it was, never a button that does nothing');
      t.eq([...off.errors, ...p.errors, ...q.errors, ...last.errors], [], 'no page errors');
    },
  },
  {
    name: 'main game: after the daily puzzle the button goes to the main game, without a mountain or a sunflower; switched off it is as it was',
    async run(t) {
      const day = async (cfg, more, left) => {
        const p = await phone(t, cfg, more);
        await p.evaluate(left => { closeModal(); show('home'); if (left) S.exit = { k: 'L' + left, m: 'steep', lv: left, d: todayKey() }; startDaily(todayKey()); }, left); await sleep(500); await ready(p); await win(p);
        await p.waitForSelector('#wNext', { timeout: 20000 });
        const text = await p.evaluate(() => { const b = document.querySelector('#wNext'); return [b.textContent.replace(/\s+/g, ' ').trim(), b.classList.contains('sun'), b.classList.contains('want'), !!document.querySelector('#wBack')]; });
        await p.evaluate(() => document.querySelector('#wNext').click());
        await p.waitForFunction(() => G.mode === 'level', null, { timeout: 20000 }); await ready(p);
        return [...text, await p.evaluate(() => G.key), p.errors.length];
      };
      const OMA = { oma70: true, gp: 'oma', level: 90, sun: { level: 8, stars: {}, pts: {}, careAt: {} } };
      t.eq(await day(ON, { level: 205 }), ['▶ Level 90', false, false, false, 'M90', 0], 'on: the small button');
      t.eq(await day(ON, OMA), ['Volgende ▶Level 90', false, true, false, 'M90', 0], 'on, for a grandma: the large one');
      t.eq(await day(ON, OMA, 90), ['Volgende ▶Level 90', false, false, true, 'M90', 0], 'on, come from steep level 90: the way back there stays, it is another level 90');
      t.eq(await day(null, { level: 205 }), ['⛰️ ▶ Level 205', false, false, false, 'L205', 0], 'off: the small button');
      t.eq(await day(null, OMA), ['⛰️Level 90 ▶Steile route', false, true, false, 'L90', 0], 'off, for a grandma');
    },
  },  {
    name: 'main game: the levels page shows its levels beside the two old routes, each with its own stars; switched off it is the page it was',
    async run(t) {
      const MINE = { level: 40, stars: { 1: 3, 39: 2 }, sun: { level: 204, stars: { 203: 1 }, pts: {}, careAt: {} } };
      // the switch above the levels, the stars in the header, and the levels: the open ones, the one the player is on, how many
      const page = p => p.evaluate(() => { const cells = [...document.querySelectorAll('#levelGrid > *')], nr = c => c.textContent.replace(/^🔒/u, '').match(/^\d+/)[0];
        const bar = document.querySelector('#lvRoute'), open = cells.filter(c => !c.disabled), cur = document.querySelector('#levelGrid .current');
        return { tabs: bar.hidden ? null : [...bar.children].map(b => (b.classList.contains('on') ? '*' : '') + b.textContent.trim()), html: bar.innerHTML, stars: document.querySelector('#lvStars').textContent,
          all: cells.map(c => +nr(c)), open: open.map(c => +nr(c)), cur: cur && nr(cur), filter: !document.querySelector('#levelsFilter').hidden,
          fits: [...bar.children].every(b => b.scrollWidth <= b.clientWidth + 1 && b.offsetHeight < 50) && bar.scrollWidth <= bar.clientWidth + 1 }; });
      const show = p => p.evaluate(() => { closeModal(); show('home'); document.querySelector('#btnLevels').click(); }).then(() => page(p));
      const tab = (p, word) => p.evaluate(w => [...document.querySelectorAll('#lvRoute button')].find(b => b.textContent.includes(w)).click(), word).then(() => page(p));
      const press = async (p, n) => { await p.evaluate(n => [...document.querySelectorAll('#levelGrid > *')].find(c => c.textContent.match(/\d+/)[0].startsWith(String(n))).click(), n); await sleep(500); await ready(p); return p.evaluate(() => G.key); };

      // on the screen: is the list scrolled, are the buttons in one row above it, is the current level in sight, and which buttons have a white ring and full colour
      const bar = p => p.evaluate(() => { const box = e => e.getBoundingClientRect(), list = document.querySelector('#levels .scroll'), all = [...document.querySelectorAll('#lvRoute button')], cur = box(document.querySelector('#levelGrid .current'));
        const head = box(document.querySelector('#levels .header')), low = Math.max(...all.map(b => box(b).bottom));
        return { scrolled: list.scrollTop > 0, row: new Set(all.map(b => Math.round(box(b).top))).size === 1, above: all.every(b => box(b).top >= head.bottom - 1 && b.contains(document.elementFromPoint(box(b).left + box(b).width / 2, box(b).top + box(b).height / 2))),
          current: cur.top >= low && cur.bottom <= innerHeight, ringed: all.filter(b => / 0px 0px 0px 4px/.test(getComputedStyle(b).boxShadow) && getComputedStyle(b).opacity === '1').map(b => b.textContent.trim()) }; });

      const off = await phone(t, null, MINE), was = await show(off);
      t.eq([was.tabs, was.cur, was.stars], [['⛰️ Steile route', '*🌻 Zonnige route'], '204', '⭐ 6'], 'off: two routes, all stars together');
      const fresh = await phone(t, ON, { level: 5, sun: { level: 1, stars: {}, pts: {}, careAt: {} } });
      t.eq((await show(fresh)).tabs, ['*Spelen', '⛰️ Steil', '🌻 Zonnig'], 'on: all three, also for who never played the sunny route');

      const p = await phone(t, ON, { ...MINE, mainGame: { level: 161, stars: { 90: 3, 160: 1 }, pts: {} } }), main = await show(p);
      t.eq([main.tabs, main.cur, main.stars, main.filter, main.fits], [['*Spelen', '⛰️ Steil', '🌻 Zonnig'], '162', '⭐ 4', false, true], 'on: it opens with the route of Spelen, its own stars and its own place');
      t.eq([main.open[0], main.open.at(-1), main.all.includes(161), main.all.length > main.open.length, main.all.every(l => l >= 90)], [90, 162, false, true, true], 'open up to where the player is, and no level without a board');
      for (const [width, height] of [[392, 785], [320, 568]]) {
        await p.setViewportSize({ width, height }); await sleep(400);
        await p.evaluate(() => { document.querySelector('#levels .scroll').scrollTop = 0; });
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/levels-${width}.png` });
        t.eq((await page(p)).fits, true, 'the three fit on a phone of ' + width);
        // opened again, the list stands at Level 162: the three buttons are above it, and only the chosen one has the ring
        await show(p); await sleep(300);
        const seen = await bar(p); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/levels-at-${width}.png` });
        t.eq(seen, { scrolled: true, row: true, above: true, current: true, ringed: ['Spelen'] }, 'the buttons stay in sight, the chosen one is clear: ' + width);
        for (const word of ['Steil', 'Zonnig', 'Spelen']) {
          await tab(p, word); await sleep(300); const now = await bar(p); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/levels-${word}-${width}.png` });
          t.eq([now.ringed.join().includes(word), now.ringed.length, now.row, now.above, now.current], [true, 1, true, true, true], word + ' chosen: ' + width);
        }
      }
      const steep = await tab(p, 'Steil'); t.eq([steep.cur, steep.stars, steep.filter, steep.all[0]], ['40', '⭐ 5', true, 1], 'steep: its own');
      const sunny = await tab(p, 'Zonnig'); t.eq([sunny.cur, sunny.stars, sunny.filter], ['204', '⭐ 1', false], 'sunny: its own');
      t.eq(await press(p, 204), 'Z204', 'the sunny route opens from here');
      await show(p); await tab(p, 'Spelen'); t.eq(await press(p, 162), 'M162', 'and the level the player is on');
      await show(p); t.eq(await press(p, 90), 'M90', 'and one that was won');
      // the steep levels without three stars, asked for from somewhere else, are never the main game's
      await p.evaluate(() => { closeModal(); show('levels', { missingStars: true }); });
      t.eq((await page(p)).tabs[1], '*⛰️ Steil', 'levels without 3 stars: the steep route');
      t.eq((await tab(p, 'Spelen')).cur, '162', 'and a tap goes back');

      const first = await show(await phone(t, { mainGame: '100' })); t.eq([first.all[0], first.open], [100, [100]], 'begun at 100: nothing before it, one open');
      const last = await show(await phone(t, ON, { mainGame: { level: 211, stars: {}, pts: {} } })); t.eq([last.tabs[2], last.cur], ['*🌻 Zonnig', '204'], 'past the last board: where Spelen goes');
      await p.evaluate(() => { S.cfg = {}; }); t.eq((await show(p)).html, was.html, 'switched off again: the page it was');
      const look = p => p.evaluate(() => [document.querySelector('#levels .scroll').firstElementChild.id, document.querySelector('#lvRoute').className, ...[...document.querySelectorAll('#lvRoute button')].map(b => { const c = getComputedStyle(b); return [c.backgroundImage, c.backgroundColor, c.color, c.boxShadow, c.opacity].join('|'); })]);
      t.eq((await look(off)).slice(0, 2), ['lvRoute', 'lv-route'], 'off: the buttons move with the list'); t.eq(await look(p), await look(off), 'and look the same');
      t.eq([...off.errors, ...fresh.errors, ...p.errors], [], 'no page errors');
    },
  },
  {
    name: 'main game: the dashboard switches it on and off for one player with a strength, and that is what the game reads',
    async run(t, { serve, browser, WWW }) {
      const site = await serve(require('path').join(__dirname, '..', 'site'), { '/play/': WWW }), now = Date.now();
      const db = new FakeDB({ scores: { 'test-main-game': { name: 'Daan', level: 12, t: now } }, plays: { 'test-main-game': { a: { k: 'open', t: now - 9e6, name: 'Daan' } } } });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.addInitScript(() => { window.__fbKey = ''; localStorage.setItem('dash.tryoutOpen', 'true'); });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const d = await ctx.newPage(), errors = []; d.on('pageerror', e => errors.push(e.message));
      const written = () => Object.values(db.get('plays/test-cfg-main-game') || {}).sort((a, b) => a.t - b.t).map(({ k, t, ...e }) => e);
      const game = async cfg => { const p = await phone(t, cfg); return p.evaluate(() => [MainGame.on(), MainGame.level(), S.cfg.strength ?? null]); };
      try {
        // next to the published rules of a game from before the main game
        const old = await ctx.newPage(); await old.addInitScript(() => addEventListener('DOMContentLoaded', () => { delete RULES.placing; }));
        await old.goto(site.url + 'dash/?instellingen=1#test-main-game'); const there = await old.waitForSelector('#tyStrength', { timeout: 8000 }).then(() => true, () => false);
        t.eq([there, await old.evaluate(() => 'placing' in RULES), there && await old.inputValue('#tyStrength')], [true, false, '2'], 'older rules: the box is there, with strength 2'); await old.close();
        await d.goto(site.url + 'dash/?instellingen=1#test-main-game'); await d.waitForSelector('#tyNew', { timeout: 15000 });
        t.eq(await d.locator('#tyMain').count(), 1, 'there is a switch for it');
        const says = what => d.waitForFunction(w => document.querySelector('#tyMain').innerText === w, what, { timeout: 15000 });
        await says('Zet aan'); t.eq(await d.inputValue('#tyStrength'), '2', 'the strength a player has without one');
        await d.selectOption('#tyStrength', '4'); t.eq(written(), [], 'choosing alone sends nothing');
        await d.click('#tyMain'); await says('Zet uit');
        t.eq(written(), [{ mainGame: '90', strength: 4 }], 'on'); t.eq(await game(written()[0]), [true, 90, 4], 'the game: on, at level 90, with that strength');
        t.eq(await d.evaluate(() => [document.querySelector('#tyStrength').value, document.documentElement.scrollWidth <= innerWidth]), ['4', true], 'it says so, and fits a phone');
        if (process.env.SHOTS) await d.locator('#tryoutBox').screenshot({ path: process.env.SHOTS + '/dash-main.png' });
        await d.selectOption('#tyStrength', '5'); await sleep(700);
        t.eq(written()[1], { mainGame: '90', strength: 5 }, 'another strength while it is on: sent at once');
        await d.click('#tyMain'); await says('Zet aan');
        t.eq(written().at(-1), { mainGame: '', strength: 5 }, 'and off'); t.eq((await game(written().at(-1))).slice(0, 2), [false, 0], 'the game: off');
        t.eq(errors, [], 'no page errors');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'main game: others see the highest level of all three routes, in the list, in the line and on the card',
    async run(t) {
      const sun = level => ({ level, stars: {}, pts: {}, careAt: {} }), main = level => ({ mainGame: { level, stars: {}, pts: {} } });
      const kim = { name: 'Kim', points: 10, level: 60, stars: 1, t: 1 };
      const scores = { pKim: kim, pOnly: { ...kim, name: 'Only', level: 75, stLv: 1, zLv: 1 }, pBoth: { ...kim, name: 'Both', level: 30, stLv: 30, zLv: 12 }, pSun: { ...kim, name: 'Sun', level: 20, sun: true } };
      const say = async more => {
        const p = await t.phone({ db: new FakeDB({ scores }), state: { ...STATE, ...more } });
        await p.evaluate(() => fetchOnline());
        const r = await p.evaluate(() => {
          const { level, sun, stLv, zLv } = ScoreCard.make('line'), me = myEntry();
          const card = e => { const d = document.createElement('div'); d.innerHTML = cardAllHTML(e, e); return d.querySelector('.rc-facts').textContent.split(' · ⭐')[0]; };
          const list = ranking(undefined, 'all');
          return { line: [level, sun, stLv, zLv], row: [me.level, levelText(me)], place: Math.floor(worldPlace('all') / 1e6), order: list.map(e => e.me ? 'me' : e.name), cards: Object.fromEntries(list.map(e => [e.me ? 'me' : e.name, card(e)])),
            own: [Routes.top(), Routes.main().level], save: [S.level, S.sun.level] };
        });
        t.eq(p.errors, [], 'no page errors'); return r;
      };
      const only = await say({ level: 1, sun: sun(1), ...main(91) });
      t.eq(only.line, [91, undefined, 1, 1], 'only the main game: her real level, no sunflower, and the other two as they are');
      t.eq([only.row, only.place], [[91, 'level 91'], 91], 'her own row and her place in the whole list the same');
      t.eq(only.order, ['me', 'Only', 'Kim', 'Both', 'Sun'], 'all time in the order of those levels');
      t.eq([only.cards.me, only.cards.Only], ['level 91', 'level 75'], 'the card names no steep or sunny level 1');
      t.eq([only.cards.Kim, only.cards.Both, only.cards.Sun], ['⛰️ level 60', '⛰️ level 30 · 🌻 level 12', '🌻 level 20'], 'the others as before');
      t.eq([only.own, only.save], [[1, 1], [1, 1]], 'her own routes, and what they open, do not move');
      // the main game below, or as far as, another route: what was sent without it
      const without = await say({ level: 40, sun: sun(65) });
      t.eq([without.line, without.order], [[65, true, 40, 65], ['Only', 'me', 'Kim', 'Both', 'Sun']], 'no main game: as always');
      for (const at of [12, 50, 65]) t.eq(await say({ level: 40, sun: sun(65), ...main(at) }), without, `main game at ${at}: nothing else is seen`);
      t.eq((await say({ level: 40, sun: sun(65), ...main(66) })).line, [66, undefined, 40, 65], 'one past the other two: that one');
    },
  },
  {
    name: 'main game: its level on somebody else gives no steep piece and no wrong word about PERFECT',
    async run(t) {
      const p = await phone(t);
      const r = await p.evaluate(() => {
        const it = SHOP_CATALOG.fig.find(x => x.steep && x.earnOnly && !x.dev), fig = Figure.encodeFig({ ...myFig(), [it.slot]: it.piece });
        const other = { id: 'test-else', name: 'Else', stars: 9, level: 400, stLv: 2, zLv: 1 }, steep = { id: 'test-else', name: 'Else', stars: 9, level: 2 };
        const shown = e => { closeModal(); Perfect.open(e); const s = document.querySelector('.perfect-plaque p').textContent; closeModal(); return s; };
        return { piece: !!fig, same: JSON.stringify(figOf({ ...other, fig })) === JSON.stringify(figOf({ ...steep, fig })), plaque: shown(other) === shown(steep), box: figShowcase(other).includes('⛰') };
      });
      t.eq([r, p.errors], [{ piece: true, same: true, plaque: true, box: false }, []], 'as for a player at steep level 2; the level in the showcase has no mountain');
    },
  },
];
