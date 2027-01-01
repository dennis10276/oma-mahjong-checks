/* The Android app has the whole screen (the owner, 26 December 2026: "we want [it] to be as big as possible, to have as big
   as possible tiles"). The app's own half (the bars go away, where the camera is) needs a phone: MainActivity.java setWholeScreen.
   Here an app is played: it makes the window higher and tells how far the camera reaches down, as the real one does.
   All of it stands behind RULES.wholeScreen.on, off for players: a test turns it on with window.__wholeScreen before the page starts. */
'use strict';
const BASE = { name: 'Lotte', pid: 'test-whole', level: 12, sunSeen: true, econV: 2 };
const app = () => { window.__asked = []; window.Android = { wholeScreen: on => __asked.push(on) }; window.__wholeScreen = { on: true }; };
const web = () => { window.__wholeScreen = { on: true }; };
// the Android app of today: it has no wholeScreen, keeps the clock and the line outside the game and tells nothing. What the game calls in it that it does not have is written down
const today = () => { window.__wholeScreen = { on: true }; window.__no = []; window.Android = { get wholeScreen() { __no.push('looked'); return undefined; } }; };
// the top bar of the screen shown: what stands under the camera, over each other, or too small to tap
const barLook = () => { const el = document.documentElement, cs = getComputedStyle(el), scr = document.querySelector('.screen.active'), hole = el.classList.contains('hole');
  const mid = innerWidth / 2, half = parseFloat(cs.getPropertyValue('--hole')) / 2 || 0, low = parseFloat(cs.getPropertyValue('--hole-low')) || 0;
  const words = e => { if (e.tagName !== 'H2') return e.getBoundingClientRect(); const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
  const parts = [...scr.querySelectorAll('.header > *, .home-top > *')].map(e => ({ name: e.id || e.className || e.tagName, btn: e.tagName === 'BUTTON', r: words(e) })).filter(x => x.r.width);
  let over = ''; parts.forEach((a, i) => parts.slice(i + 1).forEach(b => { if (a.r.right > b.r.left + 1 && b.r.right > a.r.left + 1 && a.r.bottom > b.r.top + 1 && b.r.bottom > a.r.top + 1) over += a.name + ' / ' + b.name + ' '; }));
  return { hole, over, under: parts.filter(x => x.r.top < low && x.r.right > mid - half && x.r.left < mid + half).map(x => x.name), first: Math.min(...parts.map(x => x.r.top)), small: parts.filter(x => x.btn && x.r.height < 44 * Math.min(1, innerWidth / 392) - 4).map(x => x.name + ' ' + Math.round(x.r.height)), bottom: scr.getBoundingClientRect().bottom }; };
const FULL_CHIPS = () => { for (const [id, text] of [['dStreak', '🔥 365'], ['lvStars', '⭐ 2345'], ['shopCoins', '🪙 12345'], ['trCount', '🏅 88/93']]) { const e = document.getElementById(id); if (e) e.textContent = text; } };   // (the widest a counter gets)
const SCREENS = ['home', 'levels', 'daily', 'shop', 'trophies', 'ranking'];

module.exports = [
  {
    // the owner, 27 December 2026: "I would just do all the work and not put it online yet". Turning it on for players is his word: this test then changes with it
    name: 'whole screen: the switch is off for players, and off nothing of it is there, in an app that knows it too',
    async run(t, { startLevel, sleep }) {
      t.ok(/wholeScreen:\s*Object\.assign\(\{\s*on:\s*(false|!1)\b/.test(require('fs').readFileSync(require('path').join(__dirname, '../www/js/rules.js'), 'utf8')), 'rules.js: wholeScreen is off');
      const p = await t.phone({ state: { ...BASE, pid: 'test-off' }, size: [392, 872], init: () => { window.__asked = []; window.Android = { wholeScreen: on => __asked.push(on) }; delete window.__wholeScreen; } });
      const now = () => p.evaluate(() => [RULES.wholeScreen.on, __asked.length, ['places', 'whole', 'hole'].filter(c => document.documentElement.classList.contains(c)).join(), document.documentElement.style.getPropertyValue('--camera') + document.documentElement.style.getPropertyValue('--line')]);
      t.eq(await now(), [false, 0, '', ''], 'at the start');
      await p.evaluate(() => { __camera(36, 186, 206, 30); __line(24); });
      for (const id of SCREENS) { await p.evaluate(i => show(i), id); await sleep(80); t.eq(await now(), [false, 0, '', ''], id + ': as it was'); }
      await startLevel(p, 60);
      t.eq(await now(), [false, 0, '', ''], 'a level: as it was');
      t.eq(await p.evaluate(() => [$('#gameTitle').children.length, $('#flowMeter').getBoundingClientRect().width > 0, rlMax()]), [0, true, 390], 'a plain title, Flow in the bar, the ranking no higher');
    },
  },
  {
    // the owner, 26 December 2026: "I want also on the main screen, the home screen, that it's full screen ... no notification for it, just do it"
    name: 'whole screen: from the start and on every screen, without a question, for a new player too',
    async run(t, { startLevel, sleep }) {
      for (const state of [BASE, { ...BASE, pid: 'test-whole2', level: 1, seenIntro: false, seenTray: false }]) {
        const p = await t.phone({ state, size: [360, 740], init: app });
        const now = () => p.evaluate(() => [[...new Set(__asked)].join(), document.documentElement.classList.contains('whole')]);
        t.eq(await now(), ['true', true], 'the start: the whole screen');
        t.ok(!await p.evaluate(() => /volledig scherm|full screen/i.test(document.body.innerText)), 'and no question about it');
        if (state === BASE) await startLevel(p, 60);
        for (const id of ['home', 'levels', 'daily', 'shop', 'trophies', 'ranking', 'home']) { await p.evaluate(i => show(i), id); await sleep(120); t.eq(await now(), ['true', true], id + ': stays whole'); }
      }
    },
  },
  {
    name: 'whole screen: the menus stay clear of the camera and of the swipe line, a level goes on under the line',
    async run(t, { startLevel, sleep }) {
      // [width, height, camera, swipe line, the hole: left, right, how low]. The second is the owner's phone; then a short one with a hole, a camera in the corner, a wide notch, the smallest
      await Promise.all([[392, 872, 36, 24], [392, 872, 36, 24, 186, 206, 30], [360, 640, 0, 0], [360, 640, 30, 0, 171, 189, 26], [360, 780, 30, 24], [392, 845, 32, 24, 10, 40, 30], [392, 845, 40, 24, 120, 272, 36], [320, 640, 28, 24, 150, 170, 26]].map(async ([w, h, cam, line, left = 0, right = 0, under = 0], n) => {
        const p = await t.phone({ state: { ...BASE, pid: 'test-line' + n, lang: n % 2 ? 'nl' : 'en' }, size: [w, h], init: app });
        await p.evaluate(([c, l, a, b, u]) => { __camera(c, a, b, u); __line(l); }, [cam, line, left, right, under]); await sleep(300);
        for (const id of SCREENS) {
          await p.evaluate(i => show(i), id); await sleep(400); await p.evaluate(FULL_CHIPS);
          const at = `${w}x${h}, camera ${cam} ${left}-${right}, ${id}: `, v = await p.evaluate(barLook);
          t.eq(v.hole, right > 0 && right - left < 30 && left > 100, at + 'beside the camera only when it is small and in the middle');
          if (v.hole) t.eq(v.under, [], at + 'nothing of the top bar stands under the camera');
          else t.ok(v.first >= Math.max(0, cam) + 4, at + 'the top bar starts under the clock or the camera: ' + v.first);
          t.ok(v.small.length === 0, at + 'no button of the bar smaller than 44: ' + v.small);
          t.ok(!v.over, at + 'nothing in the bar over each other: ' + v.over);
          t.ok(Math.abs(h - v.bottom - line) <= 1, at + 'ends ' + (h - v.bottom) + ' above the edge');
        }
        await p.evaluate(() => show('home')); await sleep(300);
        const out = await p.evaluate(l => [...document.querySelectorAll('#home button')].map(e => e.getBoundingClientRect()).filter(r => r.width && (r.bottom > innerHeight - l + 1 || r.top < 0)).length, line);
        t.eq(out, 0, w + 'x' + h + ': every button of the home screen can be tapped');
        t.eq(await p.evaluate(() => { const e = $('#home'); return e.scrollHeight - e.clientHeight; }), 0, w + 'x' + h + ': home fits without scrolling');
        await startLevel(p, 60);
        t.ok(await p.evaluate(() => innerHeight - document.querySelector('#game').getBoundingClientRect().bottom) < 1, 'a level reaches the bottom edge');
      }));
    },
  },
  {
    name: 'whole screen: a browser, an iPhone and the Android app of today get the places only: nothing asks for the full screen, the bar stands under the clock',
    async run(t, { startLevel, sleep }) {
      await Promise.all([[392, 785, 0], [392, 785, 0, 'en'], [360, 640, 0], [320, 568, 0, 'en'], [390, 844, 47], [392, 812, 0, 'nl', today], [392, 812, 0, 'en', today]].map(async ([w, h, clock, lang = 'nl', init = web], n) => {   // (an iPhone whose clock lies on the page; then the owner's phone with the app of today, 28 Dec 2026: "Wait for Google Play")
        const p = await t.phone({ state: { ...BASE, pid: 'test-web' + n, lang }, size: [w, h], init });
        if (clock) await p.evaluate(c => document.documentElement.style.setProperty('--safe-top', c + 'px'), clock);
        await p.evaluate(() => { window.__full = 0; Element.prototype.requestFullscreen = () => { __full++; return Promise.resolve(); }; });
        for (const id of SCREENS) {
          await p.evaluate(i => show(i), id); await sleep(300); await p.evaluate(FULL_CHIPS);
          const v = await p.evaluate(barLook), at = `${w}x${h} ${id}: `;
          t.ok(!v.hole && v.first >= clock + 4 && !v.over && !v.small.length, at + 'the bar under the clock, nothing over each other, no small button: ' + JSON.stringify(v));
          if (id === 'daily') {   // every day under its letter, and the last one inside the card
            const c = await p.evaluate(() => { const mid = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }, week = [...document.querySelectorAll('#daily .cal-week')].find(x => x.getBoundingClientRect().height > 20), days = [...week.children];
              return { n: days.length, off: Math.max(...[...document.querySelectorAll('#daily .cal-days span')].map((e, i) => Math.abs(mid(e) - mid(days[i])))), air: document.querySelector('#calCard').getBoundingClientRect().right - days[6].getBoundingClientRect().right }; });
            t.ok(c.n === 7 && c.off <= 1.5 && c.air >= 8, at + 'the days stand under their letters, inside the card: ' + JSON.stringify(c));
          }
          if (id === 'trophies') {
            const air = await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents($('#trophies h2')); const w = r.getBoundingClientRect(); return [w.left - $('#trophies .back').getBoundingClientRect().right, $('#trCount').getBoundingClientRect().left - w.right]; });
            t.ok(Math.min(...air) >= 5, at + 'the title has air between the button and the counter: ' + air);
          }
        }
        await p.evaluate(() => show('home')); await sleep(200);
        t.eq(await p.evaluate(() => { const e = $('#home'); return e.scrollHeight - e.clientHeight; }), 0, w + 'x' + h + ': home fits without scrolling');
        await startLevel(p, 60);
        t.eq(await p.evaluate(() => [__full, ['places', 'whole', 'hole'].filter(c => document.documentElement.classList.contains(c)).join(), $('#flowMeter').getBoundingClientRect().width > 0]), [0, 'places', false], w + 'x' + h + ': not asked, and no Flow in the bar of a level');
        if (init === today) t.eq(await p.evaluate(() => [window.__no.length > 0, wholeOn, document.documentElement.style.getPropertyValue('--camera') + document.documentElement.style.getPropertyValue('--line')]), [true, false, ''], w + 'x' + h + ': the app of today is looked at, not asked: no camera, no line');
        t.eq(p.errors, [], w + 'x' + h + ': no errors');
      }));
    },
  },
  {
    // the owner, 28 December 2026, on Speel of the daily puzzle: "that's too big. I just want you to use the same button that's in live. Don't make your own"
    name: 'whole screen: Speel of the daily puzzle is the live button, clear of the times, and a puzzle to catch up stays in sight',
    async run(t, { sleep }) {
      await Promise.all([[392, 872, [36, 186, 206, 30]], [392, 812, null], [392, 785, null], [360, 640, null]].flatMap(size => [false, true].map(async late => {
        const [w, h, cam] = size, at = `${w}x${h}${late ? ', one to catch up' : ''}: `, looks = [];
        for (const on of [true, false]) {
          const p = await t.phone({ state: { ...BASE, pid: 'test-speel', seen: { all: 1 }, daily: late ? { '2026-10-05': 1, '2026-10-03': 1 } : {} }, size: [w, h], init: on ? cam ? app : web : () => { window.__wholeScreen = { on: false }; } });
          if (cam && on) await p.evaluate(c => { __camera(...c); __line(24); }, cam);
          await p.evaluate(() => show('daily')); await p.waitForFunction(() => $('#calCard').classList.contains('small'), null, { timeout: 8000 }); await sleep(600);
          const v = await p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), b = r('#btnPlayDaily'), c = $('#btnCatchUp'), size = q => getComputedStyle(document.querySelector('#btnPlayDaily ' + q)).fontSize;
            return { same: [Math.round(b.width), Math.round(b.height), size('b'), size('small')], clear: b.top >= r('#dayTimeBox').bottom, late: !c.hidden, seen: c.hidden || c.getBoundingClientRect().bottom <= innerHeight }; });
          looks.push(v.same); if (on) t.ok(v.clear && v.seen && v.late === late, at + 'clear of the times, the catch-up button in sight', v);
          await p.ctx.close();
        }
        t.eq(looks[0], looks[1], at + 'as large as in the game of today');
      })));
    },
  },
  {
    // the owner, 28 December 2026: "I want the level 100 letters be as big on every phone if you have a notch or don't"
    name: 'whole screen: "Level" and its number are as big on every phone, with a camera or without',
    async run(t, { startLevel, sleep }) {
      await Promise.all([[392, 872, [36, 186, 206, 30]], [360, 780, [30, 171, 189, 26]], [392, 812], [360, 640], [393, 759]].map(async ([w, h, cam]) => {
        const p = await t.phone({ state: { ...BASE, pid: 'test-letters' + w + h, level: 200, sunV: 1, sun: { level: 204, stars: {}, pts: {}, careAt: {} } }, size: [w, h], init: cam ? app : web });
        if (cam) await p.evaluate(c => { __camera(...c); __line(24); }, cam);
        for (const sun of [false, true]) {
          if (sun) { await p.evaluate(() => { closeModal(); show('home'); __mj.startSun(120); }); await p.waitForFunction(() => G && G.mode === 'level' && G.o.sun && !G.introducing && !document.querySelector('#buildMsg'), null, { timeout: 30000 }); await sleep(500); }
          else await startLevel(p, 100);
          t.eq(await p.evaluate(() => [...document.querySelectorAll('.t-word, .t-more')].map(e => getComputedStyle(e).fontSize)), ['27px', '35px'], `${w}x${h}${sun ? ', main game' : ''}: the word and the number`);
        }
      }));
    },
  },
  {
    // the owner, 28 December 2026: "I want flow gone everywhere, also the +1 coin"
    name: 'whole screen: no Flow: no meter, no coin for five calm pairs, and no task that asks for it, also not one of this morning',
    async run(t, { startLevel, TODAY }) {
      const list = done => [{ id: 'flow', goal: 2, prog: done ? 2 : 0, done }, { id: 'pairs', goal: 40, prog: 7, done: false }, { id: 'daily', goal: 1, prog: 0, done: false }];
      for (const done of [false, true]) {
        const p = await t.phone({ state: { ...BASE, pid: 'test-noflow' + done, level: 24, tasks: { date: TODAY, list: list(done) } }, init: web });
        await startLevel(p, 24);
        t.eq(await p.evaluate(() => { const was = G.boardCoins; for (let i = 0; i < 6; i++) onMatch({ x: 99, y: 99 }, 1, false); return [G.boardCoins - was, S.stats.flows || 0, $('#flowMeter').getBoundingClientRect().width]; }), [0, 0, 0], 'six calm pairs: no coin, no charge, no meter');
        const got = await p.evaluate(() => { show('home'); document.querySelector('#btnTasks').click(); return S.tasks.list.map(x => [x.id, x.done]); });
        t.eq([got.length, got.filter(x => x[0] === 'flow')], [3, done ? [['flow', true]] : []], done ? 'a finished one keeps counting' : 'an unfinished one has made way for another');
        t.eq(p.errors, [], 'no errors'); await p.ctx.close();
      }
    },
  },
  {
    // the owner, 28 December 2026, on Terug, Schudden and Hint: "try and put the helpers at the bottom. Yes."
    name: 'whole screen: the helpers stand in a row under the board, big, clear of the tiles and of the swipe line',
    async run(t, { startLevel, sleep }) {
      const look = p => p.evaluate(() => { const r = e => e.getBoundingClientRect(), tools = [...document.querySelectorAll('.toolbar .tool')].filter(e => r(e).width && getComputedStyle(e).visibility === 'visible').sort((a, b) => r(a).left - r(b).left);
        return { ids: tools.map(e => e.id).join(), high: Math.min(...tools.map(e => r(e).height)), wide: Math.min(...tools.map(e => r(e).width)), low: Math.max(...tools.map(e => r(e).bottom)) + 5, top: Math.min(...tools.map(e => r(e).top)), tiles: Math.max(...[...document.querySelectorAll('#board .tile')].map(e => r(e).bottom)),
          side: Math.min(...tools.map(e => Math.min(r(e).left, innerWidth - r(e).right))), out: tools.filter(e => [...e.querySelectorAll('span, b')].some(x => r(x).left < r(e).left + 4 || r(x).right > r(e).right - 4)).map(e => e.id),
          num: r($('#gameTitle .t-more')).top + (r($('#gameTitle .t-more')).height - 35 * .72) / 2 }; });   // (num: where the figures of the title begin)
      await Promise.all([[392, 872, [36, 186, 206, 30]], [392, 812], [360, 640], [320, 568], [393, 759]].flatMap(s => ['nl', 'en'].map(async lang => {
        const [w, h, cam] = s, line = cam ? 24 : 0, at = `${w}x${h} ${lang}: `;
        const p = await t.phone({ state: { ...BASE, pid: 'test-row' + w + h + lang, lang, level: 200, sunV: 1, sun: { level: 204, stars: {}, pts: {}, careAt: {} } }, size: [w, h], init: cam ? app : web });
        if (cam) await p.evaluate(c => { __camera(...c); __line(24); }, cam);
        await p.evaluate(() => { RULES.mainHelp.on = true; });
        const good = (v, ids, what) => t.ok(v.ids === ids && v.high >= 44 && v.wide >= 90 && !v.out.length && v.side >= 8 && v.tiles <= v.top + 1 && v.low <= h - line && v.num >= 3, at + what + ': ' + JSON.stringify(v));
        await p.evaluate(() => __mj.startSun(120)); await p.waitForFunction(() => G && G.o.sun && !G.introducing && !document.querySelector('#buildMsg'), null, { timeout: 30000 }); await sleep(900);
        good(await look(p), 'btnBack,btnShuffle,btnHint', 'the main game');
        await p.evaluate(() => { closeModal(); show('home'); }); await startLevel(p, 60); await sleep(500);
        good(await look(p), 'btnUndo,btnPeek', 'a steep level keeps the two that people bought');
        t.eq(await p.evaluate(() => { G.mode = 'chal'; updateTools(); return $('.toolbar').getBoundingClientRect().height; }), 0, at + 'a challenge has none');
        t.eq(p.errors, [], at + 'no errors');
      })));
    },
  },
  {
    name: 'whole screen: the first helper of a try asks, for it costs a star; after that it helps at once, and a used one is grey',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { ...BASE, pid: 'test-ask', level: 200, sunV: 1, sun: { level: 204, stars: {}, pts: {}, careAt: {} } }, init: web });
      await p.evaluate(() => { RULES.mainHelp.on = true; __mj.startSun(60); }); await p.waitForFunction(() => G && G.o.sun && !G.introducing && !document.querySelector('#buildMsg'), null, { timeout: 30000 }); await sleep(900);
      const now = () => p.evaluate(() => [!!$('#hYes'), !!G.usedHint, !!G.usedShuffle, $('#btnHint').classList.contains('used'), $('#btnShuffle').classList.contains('used'), WinEarnings.stars(G)]), press = async id => { await p.evaluate(id => document.querySelector(id).click(), id); await sleep(400); };
      await press('#btnHint'); t.eq(await now(), [true, false, false, false, false, 3], 'it asks first, nothing used');
      await press('#hNo'); t.eq((await now()).slice(1), [false, false, false, false, 3], 'no: nothing used');
      await press('#btnHint'); await press('#hYes'); t.eq((await now()).slice(1), [true, false, true, false, 2], 'yes: a hint, one star, the button grey');
      await press('#btnHint'); t.eq((await now()).slice(1), [true, false, true, false, 2], 'a second time: only the reason');
      await press('#btnShuffle'); t.eq((await now()).slice(1), [true, true, true, true, 2], 'the next helper at once, still one star');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'whole screen: bigger tiles, clear of the camera, nothing off the screen',
    async run(t, { startLevel, sleep }) {
      // the whole screen, the bar with the clock (= as high as the camera), the bar with the buttons
      await Promise.all([[360, 780, 30, 48], [412, 915, 40, 24], [360, 640, 0, 48]].map(async ([w, h, camera, buttons]) => {
        const p = await t.phone({ state: { ...BASE, pid: 'test-whole' + h }, size: [w, h - (camera || 24) - buttons], init: app });
        const look = () => p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), tray = r('#tray');
          const tiles = [...document.querySelectorAll('#board .tile')].map(e => e.getBoundingClientRect());
          return { tw: G.tw, top: Math.min(r('#btnHome').top, r('#gameTitle').top), btn: r('#btnHome').width, out: tiles.filter(b => b.bottom > innerHeight + 1 || b.top < tray.bottom).length }; });
        for (const level of [60, 100, 120]) {
          await p.setViewportSize({ width: w, height: h - (camera || 24) - buttons });
          await p.evaluate(() => { show('home'); });
          await startLevel(p, level);
          await p.evaluate(() => document.documentElement.classList.remove('whole')); await p.evaluate(() => layoutBoard());
          const was = await look();
          await p.evaluate(() => document.documentElement.classList.add('whole'));
          await p.setViewportSize({ width: w, height: h }); await p.evaluate(c => __camera(c), camera); await sleep(400);
          const now = await look(), at = `${w}x${h} level ${level}: `;
          t.ok(now.tw >= was.tw && (level !== 100 || now.tw > was.tw * 1.04 || h > 640 && now.tw >= w * .16), at + 'tiles bigger, or six of them as wide as the screen (every level is 6 wide): ' + was.tw.toFixed(1) + ' became ' + now.tw.toFixed(1));
          t.ok(now.top >= Math.max(8, camera) - .5, at + 'the top bar starts at ' + now.top + ', the camera ends at ' + camera);
          t.ok(now.out === 0 && now.btn >= 52, at + 'no tile off the screen or under the tray, buttons ' + now.btn);
        }
      }));
    },
  },
  {
    // "Buttons never get smaller": a tall pile takes room from the tray and the air, never from home and restart
    name: 'whole screen: in a tall level home and restart stay big, whatever camera the phone has, and nothing lies over them',
    async run(t, { startLevel, sleep }) {
      const CAMS = { 'no camera': [8], 'a corner camera': [32, 10, 40, 30], 'a wide notch': [34, 110, 282, 32], 'a round camera': [36, 186, 206, 30] };
      await Promise.all([[412, 732], [360, 640]].map(async ([w, h]) => {
        const p = await t.phone({ state: { ...BASE, pid: 'test-tall' + h }, size: [w, h], init: app });
        let tall = 0;
        for (const level of [39, 45, 50]) {
          await p.evaluate(() => { show('home'); });
          await startLevel(p, level);
          for (const [what, cam] of Object.entries(CAMS)) {
            await p.evaluate(c => { __camera(...c); __line(24); layoutBoard(); }, cam); await sleep(300);
            const v = await p.evaluate(() => { const box = q => { const r = $(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, tray = box('#tray');
              return { compact: $('#game').classList.contains('compact'), home: box('#btnHome'), again: box('#btnRestart'), title: box('.title-wrap'), tray,
                out: [...document.querySelectorAll('#board .tile')].map(e => e.getBoundingClientRect()).filter(b => b.bottom > innerHeight + 1 || b.top < tray[3]).length }; });
            const at = `${w}x${h} level ${level}, ${what}: `, { home, again, title, tray } = v; tall += v.compact;
            for (const [name, b] of Object.entries({ home, again })) t.ok(b[2] - b[0] >= 52 && b[3] - b[1] >= 52, at + name + ' is ' + (b[2] - b[0]) + ' by ' + (b[3] - b[1]));
            t.ok(home[2] <= title[0] && title[2] <= again[0] && home[2] <= tray[0] && tray[2] <= again[0], at + 'the title and the tray stay between them: ' + JSON.stringify(v));
            t.eq(v.out, 0, at + 'no tile off the screen or under the tray');
          }
        }
        t.ok(tall >= 6, `${w}x${h}: these are tall levels, limited by the height: ${tall} of 12`);
      }));
    },
  },
  {
    // the owner, 26 December 2026: "where you see level 1 starts, we have an extra height bar ... move all that then up and increase board size"
    name: 'whole screen: the top bar goes up beside a small camera in the middle, nothing under the camera, and the tiles grow',
    async run(t, { startLevel, sleep }) {
      await Promise.all([[360, 780, 30, [171, 189, 26]], [412, 915, 40, [190, 222, 38]], [360, 640, 30, [171, 189, 26]], [320, 640, 28, [150, 170, 26]], [392, 845, 32, [10, 40, 30]]].map(async ([w, h, camera, hole], n) => {
        const p = await t.phone({ state: { ...BASE, pid: 'test-hole' + n }, size: [w, h], init: app }), corner = n === 4;
        await startLevel(p, 100); await sleep(1500);
        await p.evaluate(c => __camera(c || 8), camera); await sleep(300);
        const was = await p.evaluate(() => G.tw);
        await p.evaluate(a => __camera(...a), [camera, ...hole]); await sleep(400);
        for (const [what, go] of [['a level', () => clearGameMsg()], ['a challenge title', () => { setTitle('🎯 🌻 Level 1000'); fitTitle(); }],
          ['a level and two wins in a row', () => { setTitle('Level 1000'); fitTitle(); S.winStreak = 12; winsChip(); if (!$('.rows-chip')) { const c = document.createElement('span'); c.className = 'rows-chip'; c.textContent = tx('winsRow', 12); $('#gameTitle').appendChild(c); fitTitle(); } }],
          ['a long title and coins', () => { setTitle('Dagpuzzel 26 dec'); fitTitle(); G.boardCoins = 12; updatePurse(); renderFlow(3, 1); }],
          ['a cheer', () => { clearGameMsg(); praise('Nog maar een kwart, Lotte! 🚀'); }], ['a message', () => { clearGameMsg(); toast('Deze steen zit vast. Haal eerst de stenen erboven weg, dan komt hij vrij'); }]]) {
          await p.evaluate(go); await sleep(250);
          const v = await p.evaluate(() => { const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
            const chip = $('.rows-chip'), text = q => { const g = document.createRange(); g.selectNodeContents($(q)); return box(g); };
            const msg = document.querySelector('#gameMsg span');
            return { tw: G.tw, big: parseFloat(getComputedStyle($('.t-more')).fontSize), tray: box($('#tray')), home: box($('#btnHome')), beside: document.documentElement.classList.contains('hole'),
              parts: { home: box($('#btnHome')), again: box($('#btnRestart')), ...(msg ? { message: box(msg) } : { word: text('.t-word'), more: text('.t-more'), ...(chip ? { chip: box(chip) } : {}), coins: box($('#score')), bar: box($('.progress')), flow: box($('#flowMeter')) }) },
              out: [...document.querySelectorAll('#board .tile')].map(box).filter(b => b[3] > innerHeight + 1 || b[1] < $('#tray').getBoundingClientRect().bottom).length }; });
          const at = `${w}x${h}, ${what}: `;
          t.eq(v.beside, !corner && hole.length > 0, at + 'beside the camera');
          t.ok(v.tw >= was - .05 && (h !== 640 || w !== 360 || v.tw > was * 1.02), at + 'tiles ' + was.toFixed(1) + ' became ' + v.tw.toFixed(1)); t.eq(v.out, 0, at + 'no tile off the screen or under the tray');
          if (hole.length) { const [l, r, low] = hole; for (const [name, b] of Object.entries(v.parts)) if (b[2] > b[0]) t.ok(b[2] <= l || b[0] >= r || b[1] >= low - 1, at + name + ' under the camera: ' + b.map(Math.round)); }
          const { word, more, chip, coins, flow, bar, again } = v.parts, end = chip && chip[2] > chip[0] ? chip : coins && coins[2] > coins[0] ? coins : null;
          if (word && !corner) t.ok(word[0] >= v.home[2] && word[2] <= more[0] && more[2] <= again[0] && flow[2] === flow[0] && bar[2] - bar[0] >= 30 && bar[3] <= v.tray[1]
            && (!end || bar[2] <= end[0] && end[2] <= again[0] && end[3] <= v.tray[1] + 1), at + 'nothing over each other, no Flow: ' + JSON.stringify(v.parts));
          if (what === 'a level and two wins in a row' && !corner) t.ok(v.big >= 24, at + 'the number is big: ' + v.big);
        }
      }));
    },
  },
  {
    // the owner, 26 December 2026, on his own phone: "when I press spelen, level 1 is over the tray at the start"
    name: 'whole screen: no word over the tray: not at the start of a level or the daily puzzle, not a cheer, and a long tip stays off the slots',
    async run(t, { startLevel, sleep }) {
      for (const [w, h, cam] of [[392, 872, [36, 186, 206, 30]], [360, 780, [30, 171, 189, 26]]]) {
        const p = await t.phone({ state: { ...BASE, pid: 'test-whole7' }, size: [w, h], init: app });
        const low = () => p.evaluate(() => { const s = $('#gameMsg span'); return s ? Math.round(s.getBoundingClientRect().bottom - $('#tray').getBoundingClientRect().top) : null; });
        await startLevel(p, 60); await p.evaluate(c => __camera(...c), cam);
        for (const go of ['level', 'daily']) {
          await p.evaluate(g => { clearGameMsg(); show('home'); g === 'daily' ? startDaily(todayKey()) : __mj.startLevel(60); }, go);
          let said = null; const t0 = performance.now(); while (performance.now() - t0 < 900) { said ??= await low(); await sleep(60); }
          t.eq(said, null, go + ': the title says it already, no word on top of it');
        }
        for (const text of ['Gouden paar! ✨', 'Nog maar een kwart, Lotte! 🚀']) {
          await p.evaluate(x => { clearGameMsg(); praise(x); }, text); await sleep(500);
          const d = await low(); t.ok(d !== null && d <= 1, text + ' ends above the tray: ' + d);
        }
        await p.evaluate(() => { clearGameMsg(); toast('Deze steen zit vast. Haal eerst de stenen erboven weg, dan komt hij vrij'); }); await sleep(500);
        const d = await low(); t.ok(d !== null && d <= 13, 'a tip of two rows lies on the edge of the tray only: ' + d);
      }
    },
  },
];
