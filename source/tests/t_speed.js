/* Speed, 22 Dec 2026 (owner: "the game feels slower", on small phones). What was slow then, and the limits that keep it from coming back.
   Every limit counts WORK (steps, writes, layouts), never milliseconds, so a busy test machine can't make a test fail by chance.
   To measure times: tests/perf_probe.js. The numbers of 22 Dec: analysis/speed-22dec.md. */
'use strict';
const fs = require('fs'), path = require('path');

module.exports = [
  {
    name: 'speed 22 Dec: home and the win screen deal the next boards in small steps, never in one long go',
    async run(t, { sleep, solve }) {
      const p = await t.phone({ state: { level: 30, sun: { level: 20 } } });
      await p.evaluate(() => {
        // a clock that counts 1 ms per look, so the size of a slice does not depend on the machine
        const w = window.__sp = { whole: 0, steps: 0, slice: 0, max: 0, slices: 0, clock: 0 };
        const deal = Layouts.makeDeal, steps = Layouts.makeDealSteps, ric = window.requestIdleCallback.bind(window), now = performance.now.bind(performance);
        Layouts.makeDeal = function (...a) { w.whole++; return deal.apply(this, a); };
        Layouts.makeDealSteps = function (...a) {
          const it = steps.apply(this, a);
          return { next() { w.steps++; w.slice++; return it.next(); } };
        };
        window.requestIdleCallback = (f, o) => ric(d => {
          w.slice = 0; w.clock = now();
          performance.now = () => ++w.clock;
          try { f(d); } finally { performance.now = now; }
          if (w.slice) { w.slices++; w.max = Math.max(w.max, w.slice); }
        }, o);
        startRoute(Routes.sunny, 20); closeModal(); localStorage.removeItem('omamj.dprep'); show('home'); localStorage.removeItem('omamj.cur');
      });
      const has = keys => p.waitForFunction(ks => { const l = JSON.parse(localStorage.getItem('omamj.dprep') || '[]'); return ks.every(k => l.some(c => c.k === k)); }, keys, { timeout: 15000 }).then(() => true, () => false);
      t.ok(await has(['Z20']), 'home dealt sunny level 20 beforehand (steep boards are ready-made)');
      const home = await p.evaluate(() => ({ ...__sp }));
      t.ok(home.steps > 60, `the dealing is cut in small steps (${home.steps})`);
      t.ok(home.max <= 12, `a slice stops after its few ms (most steps in one slice: ${home.max}, in ${home.slices} slices)`);
      t.ok(home.slices >= 8, `so taps come in between (${home.slices} slices)`);
      await p.evaluate(() => { __sp.whole = __sp.max = __sp.slices = 0; startRoute(Routes.sunny, 20); });
      await solve(p, 3500);
      t.ok(await has(['Z21']), 'the win screen dealt sunny level 21 beforehand');
      const win = await p.evaluate(() => ({ ...__sp }));
      t.eq(win.whole, 0, 'the win screen makes no deal in one go');
      t.ok(win.slices >= 2 && win.max <= 12, `sunny level 21 came in small slices too (${win.slices} slices, at most ${win.max} steps)`);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 22 Dec: a tap while that board is being dealt goes on with it (same board), and a deal that was kept is not looked up again',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 30, sun: { level: 20 } } });
      const r = await p.evaluate(() => {
        startRoute(Routes.sunny, 20);
        const fresh = __mj.G.tiles.map(x => x.face);
        closeModal(); show('home'); localStorage.removeItem('omamj.cur'); localStorage.removeItem('omamj.dprep');
        let whole = 0, piles = 0; const deal = Layouts.makeDeal, lv = Layouts.forLevel;
        Layouts.makeDeal = function (...a) { whole++; return deal.apply(this, a); };
        prepRun = null;
        const began = dealPrep(2), half = prepWork(0);     // one step done, the rest still to do
        document.querySelector('#btnRoute').click();
        const same = JSON.stringify(__mj.G.tiles.map(x => x.face)) === JSON.stringify(fresh);
        closeModal(); show('home'); localStorage.removeItem('omamj.cur');
        Layouts.forLevel = function (...a) { piles++; return lv.apply(this, a); };
        const again = dealPrep(2);
        return { began, half, same, whole, again, piles, run: !!prepRun };
      });
      t.eq(r, { began: true, half: false, same: true, whole: 0, again: false, piles: 0, run: false }, 'the tap finished the deal that was under way; asked again, not even the pile is built');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    // Until 30 Dec 2026 only today's daily was dealt beforehand: Spelen on an older day dealt the whole board after the tap (up to 1.5 s at 4x slower).
    name: 'speed 30 Dec: the calendar deals the day it shows and the day to catch up beforehand, and today\'s and tomorrow\'s deal stay',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 30 } });
      await p.evaluate(() => { startLevel(30); closeModal(); show('home'); localStorage.removeItem('omamj.cur'); localStorage.removeItem('omamj.dprep'); });
      const day = n => p.evaluate(n => StreakCalc.addDays(todayKey(), n), n);
      const today = await day(0), tomorrow = await day(1), older = await day(-3), other = await day(-5);
      const kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('omamj.dprep') || '[]').map(c => c.k));
      const has = keys => p.waitForFunction(ks => { const l = JSON.parse(localStorage.getItem('omamj.dprep') || '[]'); return ks.every(k => l.some(c => c.k === k)); }, keys, { timeout: 15000 }).then(() => true, () => false);
      await p.evaluate(() => { dealPrepSoon(); });
      t.ok(await has(['D' + today, 'D' + tomorrow]), 'home dealt today\'s puzzle and tomorrow\'s (the first start after midnight)');
      const fresh = await p.evaluate(k => { const L = __mj.Layouts, spec = L.ease(L.forDate(dnum(k), sameShape(''), 1, ''), 0); return L.makeDeal(spec, 24, true).faces; }, other);
      await p.evaluate(() => { window.__whole = 0; const deal = Layouts.makeDeal; Layouts.makeDeal = function (...a) { __whole++; return deal.apply(this, a); }; });
      // a second day is tapped while the first is still being dealt: the calendar goes on with the newest
      await p.evaluate(k => { selDate = k; show('daily'); }, older);
      await sleep(300);
      await p.evaluate(k => { selDate = k; renderDaily(); }, other);
      t.ok(await has(['D' + other]), 'the day tapped last is dealt while the calendar is open');
      const keys = await kept();
      t.ok(keys.includes('D' + today) && keys.includes('D' + tomorrow), `today's and tomorrow's deal are still there (${keys})`);
      const r = await p.evaluate(() => { document.querySelector('#btnPlayDaily').click(); return { key: __mj.G.key, whole: __whole, faces: __mj.G.tiles.map(x => x.face) }; });
      t.eq([r.key, r.whole], ['D' + other, 0], 'a tap on Spelen deals nothing');
      t.eq(r.faces, fresh, 'the same board as without the deal made beforehand');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    // One slice of 6 ms per free moment left most of that moment unused: a heavy day was half dealt when Spelen was tapped a second later.
    name: 'speed 30 Dec: dealing beforehand uses the whole free moment of the phone, and stops as soon as a finger waits',
    async run(t) {
      const p = await t.phone({ state: { level: 30 } });
      await p.evaluate(() => { startLevel(30); closeModal(); show('home'); localStorage.removeItem('omamj.cur'); });
      await p.waitForFunction(() => prepDone === prepState(), null, { timeout: 15000 });
      // how many free moments one round takes, when each has room for everything (finger: somebody touches the screen)
      const moments = finger => p.evaluate(async finger => {
        localStorage.removeItem('omamj.dprep'); prepDone = prepFor = ''; prepRun = null;
        const deal = Layouts.makeDealSteps; let steps = 0, calls = 0;
        // (a deal of 60 steps of 1 ms, so that the count is the same on every computer)
        Layouts.makeDealSteps = function* (spec) { for (let i = 0; i < 60; i++) { steps++; const t = performance.now(); while (performance.now() - t < 1); yield; } return { faces: spec.tiles.map(() => 0), down: [] }; };
        window.requestIdleCallback = f => { calls++; return setTimeout(() => f({ timeRemaining: () => 40 }), 0); };
        Object.defineProperty(navigator, 'scheduling', { configurable: true, value: { isInputPending: () => finger } });
        dealPrepSoon(0);
        while (prepDone !== prepState()) await new Promise(r => setTimeout(r, 20));
        Layouts.makeDealSteps = deal;
        return { deals: steps / 60, calls };
      }, finger);
      const free = await moments(false), touched = await moments(true);
      t.ok(free.deals >= 2 && touched.deals === free.deals, `the same boards were dealt (${free.deals} and ${touched.deals})`);
      t.ok(free.calls <= free.deals * 2 + 2, `a deal fits in one free moment (${free.calls} moments for ${free.deals} deals)`);
      t.ok(touched.calls >= touched.deals * 6, `with a finger waiting it gives way after every slice (${touched.calls} moments)`);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 22 Dec: starting a downloaded version does not unpack it twice or write it back, and one that fails twice is still thrown away',
    async run(t, { WWW, buildBundle, sleep }) {
      const app = path.join(WWW, 'index.html'), code = o => { const b = buildBundle('99.1'); return JSON.stringify({ v: b.v, css: b.css, body: b.body, js: b.js, fail: 0, ...o }); };
      // counts the big reads and writes of every start
      const init = code => {
        if (!localStorage.getItem('omamj.t')) { localStorage.setItem('omamj.t', '1'); localStorage.setItem('omamj.code', code); }
        const w = window.__sp = { parse: 0, write: 0 }, parse = JSON.parse, set = Storage.prototype.setItem;
        JSON.parse = function (s, ...a) { if (s && s.length > 3e5) w.parse++; return parse.call(this, s, ...a); };
        Storage.prototype.setItem = function (k, v) { if (String(v).length > 3e5) w.write++; return set.call(this, k, v); };
      };
      const state = p => p.evaluate(() => ({ code: window.__mjCode, ready: !!window.__mjReady, ...__sp, fail: JSON.parse(localStorage.getItem('omamj.code') || '{}').fail, count: localStorage.getItem('omamj.codefail') }));
      const calm = [['**/version.json*', r => r.fulfill({ status: 404, body: '' })]];
      // this app
      const p = await t.phone({ url: 'file://' + app, clock: false, state: { level: 4 }, routes: calm, init, initArg: code({}) });
      await sleep(900);
      t.eq(await state(p), { code: '99.1', ready: true, parse: 1, write: 0, fail: 0, count: null }, 'unpacked once, nothing big written, the count is gone again');
      // two starts that did not finish: the built-in version, and that one is remembered as bad
      await p.evaluate(() => localStorage.setItem('omamj.codefail', '99.1|2'));
      await p.reload(); await p.waitForFunction(() => window.__mjReady, null, { timeout: 10000 });
      t.eq(await p.evaluate(() => [window.__mjCode !== '99.1', localStorage.getItem('omamj.badv'), !!localStorage.getItem('omamj.code')]), [true, '99.1', false], 'after two failed starts the built-in version comes back');
      // a count that belongs to another version means nothing
      await p.evaluate(() => { localStorage.removeItem('omamj.badv'); localStorage.removeItem('omamj.t'); localStorage.setItem('omamj.codefail', '98.0|2'); });
      await p.reload(); await p.waitForFunction(() => window.__mjReady, null, { timeout: 10000 });
      t.eq(await p.evaluate(() => window.__mjCode), '99.1', 'a count of another version is ignored');
      await p.ctx.close();
      // an app installed before: its own start still writes the count into the bundle, the game puts it back without unpacking
      const q = await t.phone({ url: 'file://' + path.join(__dirname, 'fixtures', 'index-1.72.html'), clock: false, state: { level: 4 }, routes: calm, init, initArg: code({}) });
      await sleep(900);
      t.eq(await state(q), { code: '99.1', ready: true, parse: 1, write: 2, fail: 0, count: null }, 'an older app: the count in the bundle is back to 0');
      t.eq(await q.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('omamj.code')))), ['v', 'css', 'body', 'js', 'fail'], 'and the stored version is whole');
      t.eq([...p.errors, ...q.errors], [], 'no errors');
    },
  },
  {
    name: 'speed 22 Dec: endless moves change only transform and opacity (style.css), so a screen that stands still costs the phone nothing',
    async run(t, { WWW }) {
      const css = fs.readFileSync(path.join(WWW, 'style.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
      const frames = {};
      for (const m of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) frames[m[1]] = m[2];
      const endless = new Set();
      for (const m of css.matchAll(/animation:([^;}]*)/g)) for (const part of m[1].split(/,(?![^(]*\))/)) if (/\binfinite\b/.test(part)) for (const w of part.trim().split(/\s+/)) if (frames[w]) endless.add(w);
      // the graphics chip plays these by itself; anything else makes the phone redraw the screen 60 times a second
      const free = new Set(['transform', 'opacity', 'translate', 'scale', 'rotate', 'animation-timing-function']);
      // only seen for a moment, or in a pop-up that does not stay open; a new one is better made with transform and opacity
      const short = new Set(['hintGlow', 'chipPulse', 'rcGold']);
      const dear = [...endless].filter(n => !short.has(n)).map(n => [n, [...frames[n].matchAll(/[{;]\s*([\w-]+)\s*:/g)].map(m => m[1]).filter(x => !free.has(x))]).filter(x => x[1].length);
      t.ok(endless.size > 15 && endless.has('raceRival') && endless.has('pfShine'), `the endless moves were found (${endless.size})`);
      t.eq(dear, [], 'no endless move that changes a shadow, a filter, a place or a size');
    },
  },
  {
    name: 'speed 22 Dec: home (the chest waits), both ranking pages and a level stand still without the phone redrawing them',
    async run(t, { sleep, FakeDB }) {
      const T = '2026-10-07', WK = '2026-10-05', LAST = '2026-09-28', perfect = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, 3]));
      const line = (name, avatar, wkPts, more = {}) => ({ name, avatar, frame: 'none', points: 5000, level: 10, wk: WK, wkPts, wkV: 2, t: 1, prevWk: LAST, prevWkPts: 0, ...more });
      const p = await t.phone({ size: [360, 640], db: new FakeDB({ scores: { pRiet: line('Riet', '👵', 95), pMarjan: line('Marjan', '🌷', 140), pTom: line('Tom', '🐱', 60) } }),
        state: { name: 'Ik', pid: 'test-speed', level: 12, stars: perfect, econV: 2, coins: 100, wk: { id: WK, v: 2, pts: 125, day: T, dayWins: 1, dayPts: 40, dailyDone: '', cups: ['bronze'], postDiamond: 0, prPaid: false }, prevWk: { id: LAST, pts: 110, v: 2 } } });
      const cdp = await p.ctx.newCDPSession(p); await cdp.send('Performance.enable');
      const redraws = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'RecalcStyleCount').value;
      // opening a screen moves things for a while; after that there must come a second without redrawing (an endless move: 60 each second)
      const still = async what => {
        let n = 99;
        for (let k = 0; k < 14 && n > 10; k++) { const a = await redraws(); await sleep(1000); n = await redraws() - a; }
        t.ok(n <= 10, `${what} never stands still: ${n} redraws a second`);
      };
      await p.evaluate(() => { ensureTasks().list.forEach(x => { x.done = true; }); S.tasks.chest = false; renderTaskChip(); });
      t.ok(await p.evaluate(() => document.querySelector('#btnTasks').classList.contains('ready')), 'the chest waits on home');
      await still('home');
      await p.evaluate(() => fetchOnline()); await p.evaluate(() => __mj.show('ranking'));
      t.ok(await p.waitForSelector('#rankList .race-tile .rfig.rival', { timeout: 5000 }).then(() => true, () => false), 'the week page marks the one I chase');
      await still('the week ranking');
      await p.click('#rkAll'); await p.waitForFunction(() => Rank.list === 'all' && !document.querySelector('#rankViewport').classList.contains('rank-moving'), null, { timeout: 5000 });
      await still('the ranking of all time');
      await p.evaluate(() => { __mj.show('home'); __mj.startLevel(12); closeModal(); });
      await still('a level');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 22 Dec: opening home, the prize cabinet and Settings in English does not lay out the screen again for every text',
    async run(t, { sleep }) {
      const p = await t.phone({ size: [360, 640], state: { level: 60, lang: 'en', coins: 500, name: 'Riet' } });
      const cdp = await p.ctx.newCDPSession(p); await cdp.send('Performance.enable');
      const count = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'LayoutCount').value;
      const opens = async f => { await p.evaluate(() => { closeModal(); show('levels'); }); await sleep(600); const a = await count(); await p.evaluate(f); return await count() - a; };
      const texts = await p.evaluate(() => [document.documentElement.lang, document.querySelectorAll('#home .fx').length]);
      t.ok(texts[0] === 'en' && texts[1] > 5, 'home is in English and has fitted texts', texts);
      // (on 22 Dec, before: home 50, cabinet 138, Settings 46; after: 6, 26, 22)
      const n = [await opens(() => show('home')), await opens(() => show('trophies')), await opens(() => openSettings())];
      t.ok(n[0] <= 20 && n[1] <= 60 && n[2] <= 35, `layouts for home, the cabinet and Settings: ${n.join(', ')} (at most 20, 60, 35)`);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 22 Dec: three tiles waiting, a lucky tile and a helper that waits for a tap cost the phone nothing while the player thinks',
    async run(t, { sleep }) {
      const p = await t.phone({ size: [392, 785], state: { level: 60 } });
      await p.evaluate(() => { startLevel(60); closeModal(); G.introducing = false; G.clock = null; });
      const cdp = await p.ctx.newCDPSession(p); await cdp.send('Performance.enable');
      const redraws = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'RecalcStyleCount').value;
      const still = async what => {
        let n = 99;
        for (let k = 0; k < 10 && n > 10; k++) { const a = await redraws(); await sleep(1000); n = await redraws() - a; }
        t.ok(n <= 10, `${what}: ${n} redraws a second`);
      };
      await p.evaluate(() => {   // three tiles without a partner wait in the tray
        const seen = new Set(); G.tray = [];
        G.tiles.forEach((x, i) => { if (G.tray.length < 3 && !seen.has(x.face) && x.face !== JOKER) { seen.add(x.face); G.tray.push(i); takeOff(i); } });
        renderTray();
      });
      const names = () => p.evaluate(() => document.getAnimations().filter(a => a.effect.getTiming().iterations === Infinity).length);
      t.ok(await p.evaluate(() => document.querySelector('#tray').classList.contains('full')) && await names(), 'the tray beats');
      await still('three tiles in the tray');
      await p.evaluate(() => { G.tray = []; renderTray(); G.tiles[G.tiles.findIndex((x, i) => G.alive[i] && free(i))].el.classList.add('lucky'); });
      t.ok(await names(), 'the lucky tile glows');
      await still('the lucky tile');
      await p.evaluate(() => { document.querySelector('.tile.lucky').classList.remove('lucky'); document.querySelector('.tool').classList.add('armed'); });
      await still('an armed helper');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 30 Dec: the red clock number that beats with few moves left costs the phone nothing while the player thinks',
    async run(t, { sleep }) {
      const p = await t.phone({ size: [392, 785], state: { level: 360 } });
      await p.evaluate(() => { startLevel(360); closeModal(); G.introducing = false; });
      await sleep(1500);
      const cdp = await p.ctx.newCDPSession(p); await cdp.send('Performance.enable');
      const redraws = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'RecalcStyleCount').value;
      // the move that leaves five: the number hops (one move used) and starts to beat, both on the same badge
      await p.evaluate(() => { G.clock.n -= clockLeft() - 6; clockBadge(); G.clock.n--; clockBadge(); });
      t.ok(await p.evaluate(() => document.querySelector('#clockBadge.urgent').getAnimations().length) > 1, 'the number hops and beats');
      await sleep(600);
      let n = 99;
      for (let k = 0; k < 10 && n > 10; k++) { const a = await redraws(); await sleep(1000); n = await redraws() - a; }
      t.ok(await p.evaluate(() => document.querySelector('#clockBadge').getAnimations().length) === 1, 'it still beats');
      t.ok(n <= 10, `the beating clock number: ${n} redraws a second`);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 22 Dec: a tapped tile is on its way in the very next picture',
    async run(t) {
      const p = await t.phone({ size: [392, 785], state: { level: 60 } });
      const r = await p.evaluate(async () => {
        startLevel(60); closeModal(); G.introducing = false; G.clock = null;
        await new Promise(r => setTimeout(r, 1700));
        onTap(G.tiles.findIndex((x, i) => G.alive[i] && free(i) && !G.down[i] && !frozen(i) && !lockedT(i)));
        const fly = document.querySelector('.tile.flying');
        return { fly: !!fly, moves: fly ? fly.getAnimations().length : 0 };
      });
      t.eq(r, { fly: true, moves: 1 }, 'its flight is handed over with the tap itself, not two pictures later');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 22 Dec: the sparkles of a pair are cheap: fixed sizes, no cut-out shapes, and a puff leaves the page in one go',
    async run(t, { sleep }) {
      const p = await t.phone({ size: [392, 785], state: { level: 60 } });
      const r = await p.evaluate(async () => {
        startLevel(60); closeModal(); G.introducing = false; G.clock = null;
        await new Promise(r => setTimeout(r, 1500));
        const w = { sizes: new Set(), cut: 0, seen: 0, most: 0, adds: 0, leaves: 0 };
        new MutationObserver(list => {
          let left = 0;
          for (const m of list) {
            const els = [...m.addedNodes].flatMap(n => n.nodeType !== 1 ? [] : n.matches('.fxp') ? [n] : [...n.querySelectorAll('.fxp')]);
            if (els.length) { w.adds++; w.most = Math.max(w.most, els.length); w.seen += els.length; }
            for (const e of els) { const c = getComputedStyle(e); w.sizes.add(c.width + ' ' + c.fontSize); if (c.clipPath !== 'none') w.cut++; }
            left += [...m.removedNodes].filter(n => n.nodeType === 1 && (n.matches('.fxp') || n.querySelector('.fxp'))).length;
          }
          if (left) w.leaves++;
        }).observe(document.body, { childList: true, subtree: true });
        FX.burst(200, 300, 12, true); FX.emoji(200, 300, ['🌻', '🐝'], 8);
        await new Promise(r => setTimeout(r, 2200));
        return { ...w, sizes: [...w.sizes], rest: document.querySelectorAll('.fxp').length };
      });
      t.eq([r.seen, r.rest], [20, 0], 'all sparkles flew and left');
      t.ok(r.sizes.length <= 3, 'three fixed sizes (the flight scales them), not one per sparkle', r.sizes);
      t.eq(r.cut, 0, 'no star is a cut-out shape (clip-path)');
      t.ok(r.most <= 8, `at most a few new sparkles per picture (${r.most})`);
      t.ok(r.leaves <= 5, `they leave together: ${r.leaves} times the page changed, not once per sparkle`);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 28 Dec: with fast pairs no flying tile disappears on the way: it pops with its twin, or lands on its own place in the tray',
    async run(t, { sleep }) {
      const p = await t.phone({ size: [360, 640], clock: false, state: { level: 60 } });
      await p.evaluate(() => { startLevel(60); closeModal(); G.introducing = false; G.clock = null; });
      await sleep(1500);
      const r = await p.evaluate(async () => {
        const out = { copies: 0, popped: 0, lost: [] }, remove = Element.prototype.remove;
        Element.prototype.remove = function () {
          if (this.classList.contains('flying')) {
            out.copies++;
            if (this.classList.contains('popout')) out.popped++;
            else {   // where it was going, not where this computer had drawn it so far
              this.getAnimations().forEach(a => a.finish());
              const at = this.getBoundingClientRect(), face = this.querySelector('.face').innerHTML;
              const home = [...document.querySelectorAll('#tray .tmini')].some(m => {
                m.getAnimations().forEach(a => a.finish());
                const b = m.getBoundingClientRect();
                return Math.hypot(b.left - at.left, b.top - at.top) < 9 && m.innerHTML.includes(face);
              });
              if (!home) out.lost.push([Math.round(at.left), Math.round(at.top)]);
            }
          }
          return remove.call(this);
        };
        for (const i of __mj.solveNow(80000)) {
          for (let k = 0; k < 2 && G.alive[i] && !G.ending; k++) { onTap(i); await new Promise(r => setTimeout(r, 90)); }
          if (G.ending || out.copies > 60) break;
        }
        await new Promise(r => setTimeout(r, 500));
        Element.prototype.remove = remove;
        return out;
      });
      t.ok(r.copies > 30 && r.popped > 20, 'enough tiles flew: ' + JSON.stringify({ copies: r.copies, popped: r.popped }));
      t.eq(r.lost, [], 'no tile vanished on its way');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 28 Dec: when a pair leaves the tray, the tiles behind it slide over instead of jumping',
    async run(t, { sleep }) {
      const p = await t.phone({ size: [360, 640], clock: false, state: { level: 60 } });
      await p.evaluate(() => { startLevel(60); closeModal(); G.introducing = false; G.clock = null; });
      await sleep(1500);
      const r = await p.evaluate(async () => {
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const open = G.tiles.map((x, i) => i).filter(i => G.alive[i] && free(i) && !G.down[i] && !frozen(i) && !lockedT(i) && G.tiles[i].face !== JOKER);
        const a = open.find(i => open.some(j => j !== i && faceOf(j) === faceOf(i))), twin = open.find(j => j !== a && faceOf(j) === faceOf(a));
        const b = open.find(i => faceOf(i) !== faceOf(a));
        onTap(a); await wait(500); onTap(b); await wait(500);
        const second = document.querySelectorAll('#tray .tmini')[1].getBoundingClientRect().left;
        onTap(twin);
        const tile = document.querySelector('#tray .tmini'), slides = tile.getAnimations();
        slides.forEach(s => { s.pause(); s.currentTime = 0; });
        return { tray: G.tray.length, slides: slides.length, jump: Math.abs(tile.getBoundingClientRect().left - second) < 2 ? 'none' : 'jumps' };
      });
      t.eq(r, { tray: 1, slides: 1, jump: 'none' }, 'the tile starts its slide where it lay');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 22 Dec: a tap asks for every place before it changes the page (no layout in the middle), also when ice cracks',
    async run(t, { sleep }) {
      for (const level of [60, 345]) {
        const p = await t.phone({ size: [392, 785], state: { level } });
        await p.evaluate(l => { startLevel(l); closeModal(); G.introducing = false; G.clock = null; }, level);
        await sleep(1700);
        const r = await p.evaluate(async () => {
          const asked = [], ok = i => G.alive[i] && free(i) && !G.down[i] && !frozen(i) && !lockedT(i) && G.tiles[i].face !== JOKER;
          let changed = false, tap = false;
          const ask = Element.prototype.getBoundingClientRect;
          Element.prototype.getBoundingClientRect = function () { if (tap && changed) asked.push(this.className || this.id); return ask.call(this); };
          for (const [o, k] of [[DOMTokenList.prototype, 'add'], [DOMTokenList.prototype, 'remove'], [Node.prototype, 'appendChild']]) {
            const f = o[k]; o[k] = function (...a) { if (tap) changed = true; return f.apply(this, a); };
          }
          // (the first frozen tile feels every tile that goes, so its ice cracks on the way)
          const ice = G.ob ? G.tiles.findIndex((x, i) => frozen(i)) : -1;
          if (ice >= 0) G.inb[ice] = G.tiles.map((x, i) => i).filter(i => i !== ice);
          let taps = 0;
          const next = () => {   // one for the tray's tile, else the first of a free pair
            const open = G.tiles.map((x, i) => i).filter(ok);
            const pair = i => open.some(j => j !== i && faceOf(j) === faceOf(i));
            return open.find(i => trayHas(faceOf(i))) ?? open.find(pair) ?? (G.tray.length < 2 ? open[0] : undefined);
          };
          for (let i; taps < 14 && (i = next()) !== undefined;) {
            changed = false; tap = true; try { onTap(i); } finally { tap = false; }
            taps++; await new Promise(r => setTimeout(r, 420));
          }
          return { taps, asked, cracked: ice >= 0 && !frozen(ice) };
        });
        t.ok(r.taps >= 5, `level ${level}: ${r.taps} tiles tapped`);
        if (level === 345) t.ok(r.cracked, 'and ice cracked on the way');
        t.eq(r.asked, [], `level ${level}: nothing measured after a change`);
        t.eq(p.errors, [], 'no errors');
      }
    },
  },
  {
    name: 'speed 22 Dec: with sound and music off the first tap sets up no sound; switching one on in Settings does',
    async run(t) {
      const p = await t.phone({ state: { level: 30, sfx: false, music: false } });
      const r = await p.evaluate(() => {
        let made = 0; const AC = window.AudioContext || window.webkitAudioContext;
        window.AudioContext = class extends AC { constructor(...a) { super(...a); made++; } };
        startLevel(30); closeModal(); G.introducing = false;
        onTap(G.tiles.findIndex((x, i) => G.alive[i] && free(i))); Sound.init();
        const off = made;
        openSettings(); document.querySelector('#modalBox .tog[data-k="sfx"]').click();
        return { off, on: made };
      });
      t.eq(r, { off: 0, on: 1 }, 'nothing while off, once when switched on');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 23 Dec: ice on several tiles gives way with one tap: one message, and the flash does not cut the pile in two',
    async run(t, { sleep }) {
      const p = await t.phone({ size: [392, 785], state: { level: 370 } });
      const r = await p.evaluate(async () => {
        startLevel(370); closeModal(); G.introducing = false; G.clock = null;
        await new Promise(r => setTimeout(r, 1700));
        const said = [], inPile = [], say = gameMsg; let flakes = 0;
        gameMsg = (...a) => { said.push(a[0]); return say(...a); };
        new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => {
          if (n.nodeType !== 1) return;
          if (m.target.closest('#board')) inPile.push(n.className);
          flakes += n.matches('.fxp.emo') ? 1 : n.querySelectorAll('.fxp.emo').length;
        }))).observe(document.body, { childList: true, subtree: true });
        // three frozen tiles with nothing on top thaw with the same tap
        const T = G.tiles.findIndex((x, i) => canTake(i) && !G.down[i]);
        const ice = Object.keys(G.ob.need).map(Number).filter(i => !G.nb.above[i].some(j => G.alive[j])).slice(0, 3);
        Object.keys(G.ob.need).forEach(i => { G.inb[i] = []; });
        ice.forEach(i => { G.inb[i] = [T]; G.ob.need[i] = G.ob.left[i] = 1; decorate(i); });
        inPile.length = 0;
        onTap(T);
        const early = said.length;
        await new Promise(r => setTimeout(r, 1500));
        return { ice: ice.length, melted: ice.every(i => !frozen(i)), early, said: said.length, inPile, some: flakes > 0 };
      });
      t.eq(r, { ice: 3, melted: true, early: 0, said: 1, inPile: [], some: true }, 'three tiles thawed, one message, nothing new inside the pile');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 23 Dec: a phone that is slow right now (battery saver) gets fewer sparkles and a message without a pop; a quick one keeps them all',
    async run(t) {
      const p = await t.phone({ size: [392, 785], state: { level: 370 } });
      const r = await p.evaluate(async () => {
        RULES.slowPhone.on = 25; FX.tapped = () => { };   // (the test says how slow the phone is, not the machine it runs on)
        startLevel(370); closeModal(); G.introducing = false; G.clock = null;
        const count = async () => {
          clearGameMsg(); FX.clear();
          let n = 0;
          const o = new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(e => { if (e.nodeType === 1 && e.parentNode === document.querySelector('#fxl')) n += e.querySelectorAll('.fxp').length; })));
          o.observe(document.body, { childList: true, subtree: true });
          FX.burst(200, 300, 12); FX.emoji(200, 300, ['🌻', '✨'], 5); praise('Goed!');
          await new Promise(r => setTimeout(r, 400)); o.disconnect();
          const pop = getComputedStyle(document.querySelector('#gameMsg span')).animationName;
          return [FX.slow(), n, pop !== 'none'];
        };
        const pace = ms => { for (let k = 0; k < 5; k++) FX.pace(ms); };
        FX.burst(1, 1, 1); pace(18); const usual = await count();
        pace(30); const saver = await count();
        // pairs made really fast: the sparkles of the earlier pairs still fly, the next ones share the room
        FX.clear(); let most = 0;
        for (let k = 0; k < 6; k++) { FX.burst(200, 300, 12); FX.emoji(200, 300, ['🌻', '✨'], 5); await new Promise(r => setTimeout(r, 120)); most = Math.max(most, document.querySelectorAll('.fxp').length); }
        pace(20); const between = FX.slow();
        pace(8); const again = await count();
        return { usual, saver, fast: most > 0 && most <= 10, between, again };
      });
      t.eq(r, { usual: [false, 17, true], saver: [true, 7, false], fast: true, between: true, again: [false, 17, true] }, 'full, calm, still calm in between, full again');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 28 Dec: pairs made very fast do not pile up their sparkles; one pair or combo alone and the flash on ice stay whole',
    async run(t) {
      const p = await t.phone({ size: [392, 785], state: { level: 60 } });
      const r = await p.evaluate(async () => {
        FX.tapped = () => { };   // (the test says how fast the phone is, not the machine it runs on)
        startLevel(60); closeModal(); G.introducing = false;
        const wait = ms => new Promise(r => setTimeout(r, ms)), all = () => document.querySelectorAll('.fxp').length;
        // (counted by what comes on the page, so a slow test machine does not miss any)
        const came = async (go, ms = 500) => {
          let n = 0; const o = new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(e => { if (e.nodeType === 1 && e.parentNode === document.querySelector('#fxl')) n += e.querySelectorAll('.fxp').length; })));
          o.observe(document.body, { childList: true, subtree: true }); await go(); await wait(ms); o.disconnect(); return n;
        };
        const pair = () => { FX.burst(200, 300, 12); FX.emoji(200, 300, ['🌻', '✨'], 5); };
        const rest = async () => { FX.clear(); while (all()) await wait(50); };
        for (let k = 0; k < 5; k++) FX.pace(8);
        await rest(); const alone = await came(pair);
        await rest(); let most = 0; const eight = await came(async () => { for (let k = 0; k < 8; k++) { pair(); await wait(120); most = Math.max(most, all()); } }, 0);
        const flash = await came(() => FX.glint({ left: 10, top: 10, width: 50, height: 60 }), 100);
        const big = () => FX.burst(200, 300, 46, true);
        await rest(); const combo = await came(big);
        await rest(); pair(); await wait(120); const amid = await came(big, 100);   // (a combo in the middle of fast pairs)
        return { alone, most, few: most <= 30, each: eight >= 24, flash, combo, amid };
      });
      t.eq([r.alone, r.few, r.each, r.flash, r.combo, r.amid], [17, true, true, 1, 46, 18], 'alone whole, few at once when fast, ice flash whole, a combo smaller only amid fast pairs: ' + JSON.stringify(r));
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 30 Dec: the big confetti is cheap to draw, and after a slow picture it is where the clock says, not in slow motion',
    async run(t) {
      const p = await t.phone({ state: { level: 30 }, scale: 3 });
      const r = await p.evaluate(() => {
        // the test hands out the pictures: a phone of 60 a second, and a slow one of 24
        const P = CanvasRenderingContext2D.prototype, raf = window.requestAnimationFrame, rnd = Math.random, seen = { saves: 0, at: [] };
        const { fillRect, save } = P;
        let next = null;
        const fall = ms => {
          let n = 0; Math.random = () => (n = (n * 16807 + 7) % 2147483647) / 2147483647;
          FX.clear(); if (next) next(0); FX.confetti();
          for (let at = 1000; at <= 2500 && next; at += ms) { seen.at = []; const f = next; next = null; f(at); }
          return seen.at;
        };
        window.requestAnimationFrame = f => { next = f; return 1; };
        P.save = function () { seen.saves++; return save.call(this); };
        P.fillRect = function (...a) { const m = this.getTransform(); seen.at.push(m.f); return fillRect.apply(this, a); };
        try {
          const quick = fall(1000 / 60), slow = fall(1000 / 24), mid = l => l.reduce((a, b) => a + b, 0) / l.length, c = document.querySelector('#fx');
          return { papers: quick.length, saves: seen.saves, quick: mid(quick) / c.height, slow: mid(slow) / c.height, sharp: c.width / innerWidth };
        } finally { FX.clear(); if (next) next(9999); window.requestAnimationFrame = raf; Math.random = rnd; P.save = save; P.fillRect = fillRect; }
      });
      t.ok(r.papers > 60, `the papers are falling (${r.papers} in the last picture)`);
      t.eq(r.saves, 0, 'one step of the pen per paper, nothing saved and put back');
      t.ok(r.sharp <= 1.5, `the sheet is no sharper than falling paper needs (${r.sharp} dots per point)`);
      t.ok(Math.abs(r.quick - r.slow) < 0.04, `after 1.5 seconds the papers are equally far on a slow phone (middle at ${r.quick.toFixed(2)} and ${r.slow.toFixed(2)} of the screen)`);
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 30 Dec: a pop-up asks for its scale while it is still empty, so its content is not laid out once more for that',
    async run(t) {
      const p = await t.phone({ state: { level: 30 } });
      const r = await p.evaluate(() => {
        const m = document.querySelector('#modal'), box = document.querySelector('#modalBox'), style = window.getComputedStyle;
        const own = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth'), seen = { empty: 0, full: 0 };
        const look = () => { seen[box.childElementCount ? 'full' : 'empty']++; };
        window.getComputedStyle = (e, ...a) => { if (e === m) look(); return style(e, ...a); };
        Object.defineProperty(m, 'clientWidth', { configurable: true, get() { look(); return own.get.call(m); } });
        try { closeModal(); openModal('<h2>Goed zo</h2><p>Test</p>', true, null, 'compact'); }
        finally { window.getComputedStyle = style; delete m.clientWidth; }
        return { asked: seen.empty > 0, full: seen.full, there: box.textContent };
      });
      t.eq(r, { asked: true, full: 0, there: 'Goed zoTest' }, 'asked once it is empty, never when it is full');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 30 Dec: a tap on a board with a clock does not ask the size of the clock number again',
    async run(t, { sleep }) {
      const p = await t.phone({ size: [392, 785], state: { level: 360 } });
      await p.evaluate(() => { startLevel(360); closeModal(); G.introducing = false; });
      await sleep(1500);
      const r = await p.evaluate(() => {
        let asked = 0; const own = {};
        for (const k of ['offsetWidth', 'offsetHeight']) own[k] = [HTMLElement.prototype, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)];
        for (const k of ['clientWidth', 'clientHeight']) own[k] = [Element.prototype, Object.getOwnPropertyDescriptor(Element.prototype, k)];
        for (const k in own) Object.defineProperty(own[k][0], k, { configurable: true, get() { asked++; return own[k][1].get.call(this); } });
        const move = left => { G.clock.n -= clockLeft() - left; asked = 0; clockBadge(); return asked; };
        const spot = () => { const c = document.querySelector('#clockBadge'); return [c.style.left, c.style.top, c.offsetWidth, c.querySelector('b').textContent].join(' '); };
        const fresh = () => { document.querySelector('#clockBadge').remove(); clockBadge(); return spot(); };
        try {
          move(14); const usual = move(13), a = spot(), b = fresh();
          const digit = move(9), c = spot(), d = fresh();
          layoutBoard(); asked = 0; G.clock.n--; clockBadge(); const after = asked;
          return { usual, digit: digit > 0, after, move: a === b, short: c === d };
        } finally { for (const k in own) Object.defineProperty(own[k][0], k, own[k][1]); }
      });
      t.eq(r, { usual: 0, digit: true, after: 0, move: true, short: true }, 'asked only when the number gets shorter, and always on its right spot');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'speed 30 Dec: a message shown before fits at once, without trying letter sizes again',
    async run(t, { sleep }) {
      const p = await t.phone({ size: [320, 568], state: { level: 360 } });
      await p.evaluate(() => { startLevel(360); closeModal(); G.introducing = false; });
      await sleep(1500);
      const r = await p.evaluate(async () => {
        let asked = 0; const own = {};
        for (const k of ['scrollWidth', 'scrollHeight', 'clientWidth', 'clientHeight']) {
          own[k] = Object.getOwnPropertyDescriptor(Element.prototype, k);
          Object.defineProperty(Element.prototype, k, { configurable: true, get() { if (this.closest('#gameMsg')) asked++; return own[k].get.call(this); } });
        }
        const out = [];
        const show = (text, big) => { clearGameMsg(); asked = 0; gameMsg(text, 1200, big); const s = document.querySelector('#gameMsg span'); return [asked, s.className + s.style.cssText]; };
        try {
          for (const [text, big] of [[tx('iceCrack'), false], ['Een heel erg lang bericht dat nooit op deze kleine telefoon past, ook niet op drie rijen', false], ['Nog maar een kwart, lieve Grootmoeder! 🚀', true]]) {
            show(text, big); await new Promise(r => setTimeout(r, 150));
            const one = show(text, big), two = show(text, big);
            out.push([two[0], one[1] === two[1]]);
          }
          const game = document.querySelector('#gameMsg'); game.style.right = '60px'; await new Promise(r => setTimeout(r, 150));
          out.push(show(tx('iceCrack'), false)[0] > 0);
        } finally { for (const k in own) Object.defineProperty(Element.prototype, k, own[k]); }
        return out;
      });
      t.eq(r, [[0, true], [0, true], [0, true], true], 'measured once per text, again when the spot changes size');
      t.eq(p.errors, [], 'no errors');
    },
  },
];
