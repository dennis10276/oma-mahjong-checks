'use strict';
/* Phone sizes: the main screens, the board and the pop-ups on a small set of real phone sizes, in Dutch and English,
   so a layout that breaks on a small or big phone is caught before a release (the owner 19 Dec 2026).
   The app is portrait only (AndroidManifest), so no landscape here; t_screens.js keeps one landscape check for the site.
   Sizes are what the game gets in CSS pixels, after the phone's bars:
     320x568  small phone, or a normal phone with "display size: large" (many grandmas)
     360x640  small Android          375x667  iPhone SE          392x785  the owner's phone in the app
     412x915  big Android            430x932  big iPhone         768x1024 tablet
   Kept small on purpose: the suite also runs on the owner's PC. */
const SIZES = [[320, 568], [360, 640], [375, 667], [392, 785], [412, 915], [430, 932], [768, 1024]];
const ios = ([w]) => w === 375 || w === 430;
const ST = { level: 120, theme: 'sunflower', bg: 'sunfield', sunSeen: true, name: 'Daan', winStreak: 3, stars: { 1: 3, 2: 3 }, lvlPts: { 1: 900 } };
const { spills, arrangement, sameArrangement } = require('./lib');   // no text runs out of its own box; the same arrangement on every phone
const MIN_TILE = 30;   // px: the smallest tile a finger can still hit (320 wide gives about 33 today)

/* Everything on the open screen (or the open pop-up) stays inside the screen's width. An element clipped away by a
   parent (a page of a side-scrolling list, a bar that slides in) does not count: only the part a player can see. */
const outside = p => p.evaluate(() => {
  const vw = innerWidth, bad = [];
  const root = document.querySelector('#modal:not(.hidden)') || document.querySelector('section.active');
  for (const e of root.querySelectorAll('*')) {
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    let [l, rt] = [r.left, r.right];
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflowX === 'visible') continue;
      const ar = a.getBoundingClientRect(); l = Math.max(l, ar.left); rt = Math.min(rt, ar.right);
    }
    if (rt - l < 1) continue;   // clipped away
    if (l < -3 || rt > vw + 3) bad.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''} ${Math.round(l)}..${Math.round(rt)}`);
  }
  return bad.slice(0, 5);
});
// a button the player needs is on the screen (scrolling a pop-up to it is fine)
const reachable = (p, sel) => p.evaluate(sel => {
  const b = document.querySelector(sel); if (!b) return { missing: sel };
  b.scrollIntoView({ block: 'nearest' });
  const r = b.getBoundingClientRect();
  return { ok: r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1, r: [r.left, r.top, r.right, r.bottom].map(Math.round), vw: innerWidth, vh: innerHeight };
}, sel);

module.exports = [
  {
    // on a tablet the buttons were as wide as the screen, with small letters in them ("It's totally not in proportion", the owner 25 Dec 2026)
    name: 'phone sizes: home on a tablet or a computer fills the screen with bigger buttons, not stretched ones',
    async run(t, { sleep }) {
      for (const lang of ['nl', 'en']) for (const chal of [false, true]) await Promise.all([[600, 960], [768, 1004], [800, 1202], [1000, 960], [1024, 748], [1024, 1366], [1280, 720], [1920, 1080]].map(async size => {
        const p = await t.phone({ size, state: { ...ST, lang } }), at = `${size.join('x')} ${lang}${chal ? ', a challenge waits' : ''}`;
        await p.evaluate(chal => { show('home'); if (chal) { $('#chalWaitWho').textContent = 'Lotte'; $('#chalWaitWhat').textContent = 'Level 12'; $('#btnChalWait').hidden = false; } }, chal); await sleep(400);
        const m = await p.evaluate(() => {
          const home = document.querySelector('#home'), box = s => { const e = home.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
          const h = home.getBoundingClientRect(), b = Object.fromEntries(['#btnPlay', '#btnRoute', '#btnSunny', '#btnSteep', '#btnDaily', '#btnCalendar', '#btnLevels', '#btnShop', '#btnTrophies', '#btnRanking', '.logo h1', '.home-top', '.home-buttons', '#btnChalWait'].map(s => [s, box(s)]));
          const text = [...home.querySelectorAll('button b, button small')].filter(e => e.offsetWidth && !e.classList.contains('fit-row')).filter(e => { const r = e.getBoundingClientRect(), q = e.closest('button').getBoundingClientRect(); return r.left < q.left || r.right > q.right || r.bottom > q.bottom; }).map(e => e.textContent);
          const lv = home.querySelector('#btnLevels'), above = lv.querySelector('span').getBoundingClientRect().bottom <= lv.querySelector('b').getBoundingClientRect().top + 4;
          const streak = home.querySelector('#dailyHomeReward').getBoundingClientRect();
          return { b, text, above, streak: !streak.width || streak.right <= b['#btnDaily'].r, w: h.width / innerWidth, h: h.height / innerHeight, middle: Math.abs(h.left + h.width / 2 - innerWidth / 2), letters: parseFloat(getComputedStyle(home.querySelector('#btnPlay b')).fontSize) * h.width / home.offsetWidth, fits: home.scrollHeight <= home.clientHeight + 1 };
        });
        await p.ctx.close();
        const b = m.b, places = process.env.WHOLE === '1', wide = size[0] > size[1], near = (x, y) => Math.abs(x - y) < 2;
        t.ok(b['#btnPlay'].w / b['#btnPlay'].h < (b['#btnSteep'] ? 5.4 : 4.6), `${at}: Play is not stretched`, b['#btnPlay']);
        if (!wide && !places) t.ok(m.above, `${at}: upright, the picture stands above its word (the bigger letters of a phone pushed it beside it, 29 Dec 2026)`);
        t.ok(m.letters >= 30, `${at}: bigger letters than on a phone`, m.letters);
        t.ok(m.w > .8 && m.w <= 1.001 && m.h > .99 && m.middle < 1, `${at}: fills the screen, in the middle`, m);
        t.ok(m.fits && m.streak && !m.text.length, `${at}: nothing cut off or out of its button`, m);
        const fresh = !!b['#btnSteep'];   // (the home that comes with the full screen: Sunny and Steep under Play)
        if (fresh) t.ok(b['#btnSunny'].t >= b['#btnPlay'].b && near(b['#btnSunny'].t, b['#btnSteep'].t) && b['#btnSunny'].r <= b['#btnSteep'].l, `${at}: Sunny and Steep side by side under Play`, b);
        else t.ok(near(b['#btnRoute'].w, b['#btnCalendar'].w) && near(b['#btnRoute'].l, b['#btnCalendar'].l), `${at}: Sunny and Calendar under each other, as wide`, b);
        if (wide) t.ok(b['.logo h1'].r < b['.home-buttons'].l && b['.home-top'].b <= b['#btnPlay'].t, `${at}: the name left, the buttons right`, b);
        else if (places) t.ok(near(b['#btnLevels'].t, b['#btnShop'].t) && near(b['#btnTrophies'].t, b['#btnRanking'].t) && b['#btnTrophies'].t >= b['#btnLevels'].b, `${at}: the four small buttons two by two, their pictures beside the words`, b);
        else t.ok(near(b['#btnLevels'].t, b['#btnRanking'].t) && near(b['#btnRanking'].w, b['#btnRoute'].w) && b['.logo h1'].b < b['#btnPlay'].t, `${at}: the four small buttons in one row, Sunny as wide as Ranking`, b);
        if (chal) t.ok(b['#btnChalWait'].b <= b['#btnPlay'].t, `${at}: the waiting challenge stands above Play`, b);
      }));
    },
  },
  {
    name: 'phone sizes: the menus fit the width on every phone size, Dutch and English',
    async run(t, { FakeDB, sleep }) {
      const seen = {};   // the arrangement of each menu on each phone (the same-arrangement test below reads it)
      for (const size of SIZES) for (const lang of ['nl', 'en']) {
        const at = `${size.join('x')} ${lang}`;
        const p = await t.phone({ size, ios: ios(size), state: { ...ST, lang }, db: new FakeDB({ scores: {} }) });
        for (const s of ['home', 'levels', 'daily', 'shop', 'trophies', 'ranking']) {
          await p.evaluate(s => __mj.show(s), s); await sleep(250);
          t.eq(await outside(p), [], `${at} ${s}: nothing sticks out at the sides`);
          t.eq(await spills(p), [], `${at} ${s}: no text runs out of its box`);
          (seen[`${lang} ${s}`] = seen[`${lang} ${s}`] || {})[size.join('x')] = await arrangement(p);
          t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${at} ${s}: no sideways scrolling`);
        }
        await p.evaluate(() => __mj.show('home')); await sleep(250);
        for (const b of ['#btnPlay', '#btnSettings', '#btnRanking']) { const r = await reachable(p, b); t.ok(r.ok, `${at} home: ${b} on the screen`, r); }
        await p.evaluate(() => openSettings()); await sleep(300);
        t.eq(await outside(p), [], `${at} settings pop-up: nothing sticks out`);
        t.eq(await spills(p), [], `${at} settings pop-up: no text runs out of its box`);
        await p.ctx.close();
      }
      // the same arrangement on every phone as on the owner's: the menus are drawn at his phone's width and scaled to the
      // phone (style.css .screen, core/screens.js menuScale; a tablet has its own, wider look), like the pop-ups (t_popups.js)
      for (const [menu, by] of Object.entries(seen)) for (const [size, a] of Object.entries(by)) {
        if (size !== '392x785' && +size.split('x')[0] < 600) t.eq(sameArrangement(by['392x785'], a), [], `${menu} ${size}: the same arrangement as on the owner's phone`);
      }
    },
  },
  {
    // a scaled menu still scrolls to the right place (the spot is measured on screen, the scroll is in drawn pixels: util.js shownScale)
    name: 'phone sizes: the levels screen opens at the current level on every phone size',
    async run(t, { sleep }) {
      for (const size of [[320, 568], [360, 640], [392, 785], [430, 932]]) {
        const p = await t.phone({ size, state: { level: 120, name: 'Oma', seen: { all: 1 }, testerThanks: 1 } });
        await p.evaluate(() => show('levels')); await sleep(900);
        const v = await p.evaluate(() => { const c = document.querySelector('#levelGrid .current').getBoundingClientRect(), a = document.querySelector('#levels .scroll').getBoundingClientRect();
          return { top: Math.round(c.top - a.top), bottom: Math.round(a.bottom - c.bottom) }; });
        t.ok(v.top >= 0 && v.bottom >= 0, `${size}: level 120 is in view`, v);
        await p.ctx.close();
      }
    },
  },
  {
    // The owner, 21 Dec 2026: "We want every screen to show the same on every phone" (docs/screens.md).
    // A rule that changes the look below some width makes phones differ again, so this list may only get shorter.
    name: 'phone sizes: no new rule for narrow phones in style.css (every screen shows the same on every phone)',
    async run(t) {
      const css = require('fs').readFileSync(require('path').join(__dirname, '../www/style.css'), 'utf8');
      const found = [...css.matchAll(/@media[^{]*\b(?:max|min)-width[^{]*/g)].map(m => m[0].trim()).sort();
      const KNOWN = [
        '@media (max-width: 359px)',   // the game screen's score chip
        '@media (max-width: 360px)',   // a little more room beside a pop-up
        '@media (max-height: 740px), (max-width: 500px) and (max-height: 800px)',   // a short screen
        '@media (min-width: 600px)',   // a tablet has its own, wider ranking
        '@media (min-width: 600px)',   // a tablet: the two clocks of a challenge stand beside its narrower tray
      ].sort();
      const extra = [...found]; for (const k of KNOWN) { const i = extra.indexOf(k); if (i >= 0) extra.splice(i, 1); }
      t.eq(extra, [], 'no width rule beyond the known ones: draw it for the owner\'s phone, the game scales it (docs/screens.md)');
    },
  },
  {
    name: 'phone sizes: the board fits, tiles are big enough to tap, helpers reachable',
    async run(t, { startLevel }) {
      for (const size of SIZES) {
        const p = await t.phone({ size, ios: ios(size), state: ST });
        for (const L of [30, 120]) {
          await startLevel(p, L);
          const at = `${size.join('x')} level ${L}`;
          const m = await p.evaluate(() => {
            const vw = innerWidth, vh = innerHeight, b = s => document.querySelector(s).getBoundingClientRect();
            const ts = [...document.querySelectorAll('#board .tile')].map(t => t.getBoundingClientRect());
            const top = b('.traybar').bottom;
            return { n: ts.length, off: ts.filter(r => r.left < -1 || r.right > vw + 1 || r.bottom > vh + 1).length,
              underBar: ts.filter(r => r.top < top - 1).length, minW: Math.round(Math.min(...ts.map(r => r.width))) };
          });
          t.ok(m.n > 0, `${at}: tiles drawn`, m);
          t.eq(m.off, 0, `${at}: every tile on the screen`);
          t.eq(m.underBar, 0, `${at}: no tile under the tray bar`);
          t.ok(m.minW >= MIN_TILE, `${at}: tiles at least ${MIN_TILE} px wide`, m);
          for (const s of ['#btnHome', '#btnRestart', '#btnPeek', '#btnUndo']) { const r = await reachable(p, s); t.ok(r.ok, `${at}: ${s} on the screen`, r); }
          t.eq(await outside(p), [], `${at}: nothing sticks out at the sides`);
          t.eq(await spills(p), [], `${at}: no text runs out of its box`);
        }
        await p.ctx.close();
      }
    },
  },
  {
    name: 'phone sizes: the loss pop-up fits and its buttons are reachable',
    async run(t, { startLevel, fillTray, sleep }) {
      for (const size of SIZES) {
        const p = await t.phone({ size, ios: ios(size), state: ST });
        await startLevel(p, 30);
        await fillTray(p);
        await p.waitForFunction(() => !document.querySelector('#modal').classList.contains('hidden'), null, { timeout: 8000 }).catch(() => {});
        await sleep(600);
        const at = size.join('x');
        const btns = await p.evaluate(() => [...document.querySelectorAll('#modal:not(.hidden) #modalBox button')].filter(b => b.offsetParent).map(b => '#' + b.id).filter(s => s !== '#'));
        t.ok(btns.length > 0, `${at}: the loss pop-up is open with buttons`, btns);
        for (const s of btns) { const r = await reachable(p, s); t.ok(r.ok, `${at} loss pop-up: ${s} reachable`, r); }
        t.eq(await outside(p), [], `${at} loss pop-up: nothing sticks out`);
        t.eq(await spills(p), [], `${at} loss pop-up: no text runs out of its box`);
        await p.ctx.close();
      }
    },
  },
];
