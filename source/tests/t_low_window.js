/* An iPhone's home-screen game can get a lower window while it is open (WebKit bug 313800; seen on a player's iPhone on
   26 December 2026: 874 high at the start, 812 later). No resize told the game: the confetti was wiped by the new height on a
   canvas of the old one, and a band of it stayed along the bottom for good. */
'use strict';
const BASE = { name: 'Lotte', pid: 'test-low', level: 12, sunSeen: true, econV: 2 };
const LOW = { width: 402, height: 812 };
// the phone's own resize never reaches the game; one that the game sends itself does
const deaf = () => addEventListener('resize', e => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
const iphone = t => t.phone({ state: BASE, size: [402, 874], init: deaf });
// dots of the confetti canvas that are painted
const painted = p => p.evaluate(() => { const c = document.querySelector('#fx'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
const canvas = p => p.evaluate(() => { const c = document.querySelector('#fx'), k = Math.min(2, devicePixelRatio || 1); return [c.width / k, c.height / k]; });

// an iPhone's home-screen game: the screen is w x h, whatever the window is
const homeOn = (w, h) => `Object.defineProperty(navigator, 'standalone', { value: true }); Object.defineProperty(screen, 'width', { value: ${w} }); Object.defineProperty(screen, 'height', { value: ${h} });`;

module.exports = [
  {
    name: 'low window: the window gets lower while confetti falls and nobody says so, no confetti stays behind',
    async run(t, { sleep }) {
      const p = await iphone(t);
      t.eq(await canvas(p), [402, 874], 'the canvas is as high as the window at the start');
      // the canvas must keep itself clean on its own: the resize the game sends is held back here too
      await p.evaluate(() => addEventListener('resize', e => e.stopImmediatePropagation(), true));
      await p.evaluate(() => { FX.confetti(); });
      await sleep(1200);
      t.ok(await painted(p) > 0, 'confetti is falling');
      await p.setViewportSize(LOW);
      await p.waitForFunction(() => innerHeight === 812);
      await sleep(3000);   // long enough to fall to the bottom of the old height
      await p.evaluate(() => FX.clear());
      await sleep(400);
      t.eq(await painted(p), 0, 'the whole canvas is empty again');
      await p.evaluate(() => FX.confetti()); await sleep(1000);
      t.eq(await canvas(p), [402, 812], 'new confetti is drawn on a canvas as high as the window');
      await p.evaluate(() => FX.clear()); await sleep(400);
      t.eq(await painted(p), 0, 'and leaves nothing behind either');
    },
  },
  {
    name: 'low window: the board and everything else that listens hears of the new height, once',
    async run(t, { startLevel, sleep }) {
      const p = await iphone(t);
      await startLevel(p, 12);
      await p.evaluate(() => { window.__heard = 0; addEventListener('resize', () => __heard++); });
      await p.setViewportSize(LOW);
      await p.waitForFunction(() => innerHeight === 812); await sleep(500);
      t.eq(await p.evaluate(() => __heard), 1, 'one resize, sent by the game');
      const low = await p.evaluate(() => { const w = document.querySelector('#boardWrap').getBoundingClientRect().bottom;
        return [...document.querySelectorAll('#board .tile')].filter(e => e.getBoundingClientRect().bottom > w + 1).length; });
      t.eq(low, 0, 'no tile hangs below the board');
      t.eq(await canvas(p), [402, 812], 'the confetti canvas too');
    },
  },
  {
    name: 'low window: a phone that does say so gets no second resize',
    async run(t, { sleep }) {
      const p = await t.phone({ state: BASE, size: [402, 874] });
      await p.evaluate(() => { window.__own = 0; addEventListener('resize', e => { if (!e.isTrusted) __own++; }); });
      await p.setViewportSize(LOW);
      await p.waitForFunction(() => innerHeight === 812); await sleep(500);
      t.eq(await p.evaluate(() => __own), 0, 'nothing sent by the game itself');
    },
  },
  {
    // what iOS does with a page that is high enough cannot be made here: only that the page asks for it, where it should
    name: 'low window: an iPhone\'s home-screen game asks for the whole screen, and nobody else does',
    async run(t, { startLevel, sleep }) {
      const home = () => { Object.defineProperty(navigator, 'standalone', { value: true }); Object.defineProperty(screen, 'height', { value: 874 }); Object.defineProperty(screen, 'width', { value: 402 }); };
      const safe = p => p.addStyleTag({ content: ':root { --safe-top: 62px; --safe-bot: 34px; }' });
      const look = p => p.evaluate(() => { const d = document.documentElement; return { cls: d.className.split(' ').filter(c => /^tall/.test(c)).join(' '), min: getComputedStyle(d).minHeight }; });
      let p = await t.phone({ state: BASE, size: [402, 812], init: home });
      await safe(p); await sleep(300);
      t.ok((await look(p)).cls.includes('tall'), 'a low window: the page asks to be as high as the screen');
      await sleep(1900);
      t.eq((await look(p)).cls, 'tall tall-open', 'still low: the second step');
      // iOS gives the height back: the board and the confetti follow, and nothing can be scrolled
      await startLevel(p, 12);
      const board = () => p.evaluate(() => document.querySelector('#boardWrap').getBoundingClientRect().bottom);
      const before = await board();
      await p.setViewportSize({ width: 402, height: 874 });
      await p.waitForFunction(() => innerHeight === 874); await sleep(500);
      t.ok(await board() > before + 20, 'the board uses the height that came back: ' + before + ' became ' + await board());
      t.eq(await canvas(p), [402, 874], 'the confetti too');
      t.eq(await p.evaluate(() => { scrollTo(0, 500); return [scrollY, document.documentElement.scrollHeight - innerHeight]; }), [0, 0], 'nothing to scroll');
      p = await t.phone({ state: BASE, size: [402, 874], init: home });
      await safe(p); await sleep(2100);
      t.eq((await look(p)).cls, 'tall', 'a full window: no second step');
      t.eq(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0, 'and nothing to scroll');
      p = await t.phone({ state: BASE, size: [402, 812] });
      await sleep(2100);
      t.eq((await look(p)).cls, '', 'every other phone, and Safari itself: nothing');
    },
  },
  {
    // the player's iPhone of 26 December 2026: 874 at the start, 812 later. The page was as high as the screen all along, so iOS saw
    // nothing change and was never asked again. What iOS sees is what stands in a drawn frame: the page has to be low in one, then high
    name: 'low window: the window gets lower while the game is open, the page asks for the whole screen again, a few times',
    async run(t, { startLevel, sleep }) {
      // every frame: how high the page is, and whether it asks
      const open = async pid => {
        const p = await t.phone({ state: { ...BASE, pid }, size: [402, 874], init: homeOn(402, 874) });
        await p.addStyleTag({ content: ':root { --safe-top: 62px; --safe-bot: 34px; }' });
        await startLevel(p, 12); await sleep(300);
        await p.evaluate(() => { window.__seen = []; const d = document.documentElement;
          const look = () => { const now = (d.classList.contains('tall') ? 'asks ' : 'rests ') + d.offsetHeight; if (__seen.at(-1) !== now) __seen.push(now); requestAnimationFrame(look); }; look(); });
        return { p, seen: () => p.evaluate(() => __seen.splice(0, __seen.length - 1)), spare: () => p.evaluate(() => document.documentElement.scrollHeight - innerHeight),
          to: async h => { await p.setViewportSize({ width: 402, height: h }); await p.waitForFunction(x => innerHeight === x, h); } };
      };
      await Promise.all([(async () => {
        const { seen, spare, to } = await open('test-low-back');
        await to(812); await sleep(900);
        const first = await seen();
        t.ok(first.some(x => x.startsWith('rests')), 'at once: one frame low, then it asks: ' + first);
        await sleep(4500);
        const more = await seen();
        t.ok(more.includes('asks 874') && more.filter(x => x.startsWith('rests')).length >= 2, 'and again, as high as the screen: ' + more);
        await to(874); await sleep(400); await seen();   // iOS gives it back
        await sleep(5000);
        t.eq(await seen(), [], 'the whole window is back: the page leaves it alone');
        t.eq(await spare(), 0, 'nothing to scroll');
      })(), (async () => {
        const { p, seen, spare, to } = await open('test-low-never');
        await to(812); await sleep(3000);   // on its side in the middle of asking: never higher than the window
        await p.setViewportSize({ width: 874, height: 402 }); await sleep(500);
        t.eq(await spare(), 0, 'on its side: nothing to scroll');
        await to(812); await sleep(11000); await seen();
        await sleep(3000);
        t.eq(await seen(), [], 'no use: it stops asking');
        t.eq(await p.evaluate(() => { scrollTo(0, 500); return scrollY; }), 0, 'and nothing can be scrolled');
      })()]);
    },
  },
  {
    name: 'low window: an iPhone that keeps taking the height away is not asked without end',
    async run(t, { sleep }) {
      const p = await t.phone({ state: BASE, size: [402, 874], init: homeOn(402, 874) });
      await p.evaluate(() => { window.__asked = 0; let on = true; new MutationObserver(() => { const now = document.documentElement.classList.contains('tall'); if (now && !on) __asked++; on = now; })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); });
      for (let i = 0; i < 12; i++) for (const height of [812, 874]) { await p.setViewportSize({ width: 402, height }); await sleep(150); }
      const n = await p.evaluate(() => __asked);
      t.ok(n >= 2 && n <= 6, 'asked ' + n + ' times for 12 drops');
      // back in the game after another app: a new chance
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await p.setViewportSize(LOW); await sleep(500);
      t.ok(await p.evaluate(() => __asked) > n, 'after a return to the game it asks again');
    },
  },
  {
    // seen on a player's iPhone, 26 December 2026, at most openings: "ResizeObserver loop completed with undelivered notifications".
    // The game told of the new height from inside the observer, and what listens changed the size that was being observed
    name: 'low window: the height comes and goes without the browser complaining, and the game still follows',
    async run(t, { startLevel, sleep }) {
      const p = await t.phone({ state: { ...BASE, pid: 'test-low-loop' }, size: [402, 812],
        init: `${homeOn(402, 874)} (${deaf})(); window.__loop = []; addEventListener('error', e => __loop.push(e.message));` });
      await p.addStyleTag({ content: ':root { --safe-top: 62px; --safe-bot: 34px; }' });
      const to = async h => { await p.setViewportSize({ width: 402, height: h }); await p.waitForFunction(x => innerHeight === x, h); await sleep(400);
        const at = await p.evaluate(() => ({ low: document.documentElement.classList.contains('low'), loop: __loop.splice(0) }));
        t.eq(at, { low: h === 812, loop: [] }, 'window ' + h); };
      await sleep(300);
      await to(874); await to(812);   // on the home screen
      await startLevel(p, 12);
      await to(874); await to(812);   // in a level
      t.eq(await canvas(p), [402, 812], 'the confetti canvas has the last height');
    },
  },
  {
    // the strip itself cannot be made here (only an iPhone has it): the page's own colour is what shows in it
    name: 'low window: the strip under the game has the colour of the lowest line of every background',
    async run(t, { sleep }) {
      const p = await iphone(t);
      const page = () => p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor.match(/[\d.]+/g).map(Number));
      const far = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
      await p.addStyleTag({ content: 'body > *:not(#bg) { visibility: hidden !important; } #bg { transition: none !important; }' });
      const ids = await p.evaluate(() => SHOP_CATALOG.bg.map(b => b.id));
      for (const id of ids) {
        await p.evaluate(id => { S.owned.bg = [...new Set([...S.owned.bg, id])]; S.bg = id; applyBg(); }, id);
        t.eq(await p.evaluate(() => document.documentElement.dataset.bg), id, id + ' is on');
        await sleep(80);
        // the middle value of each colour along the lowest line (the sunflower stems stand in it too)
        const drawn = await p.evaluate(async src => { const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode();
          const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
          const d = g.getImageData(0, i.height - 4, i.width, 4).data;
          return [0, 1, 2].map(j => { const v = []; for (let k = j; k < d.length; k += 4) v.push(d[k]); return v.sort((a, b) => a - b)[v.length >> 1]; }); }, (await p.screenshot()).toString('base64'));
        const strip = await page();
        t.ok(far(strip, drawn) <= 8, id + ': the strip ' + strip + ' is the lowest line ' + drawn);
      }
      const open = await page();
      await p.evaluate(() => document.querySelector('#modal').classList.remove('hidden'));
      const dim = await p.evaluate(() => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(document.documentElement).backgroundColor; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); });
      const want = open.map((v, i) => v * .4 + [10, 20, 15][i] * .6);
      t.ok(far(dim, want) <= 3, 'behind a pop-up it goes dark along: ' + dim + ' is ' + want.map(Math.round));
    },
  },
  {
    // the owner, 26 December 2026: "It's very important to keep tiles the intended size"
    name: 'low window: the tiles keep the size of the full window, on every iPhone, and the buttons stay big enough',
    async run(t, { startLevel, sleep }) {
      // screen, and the top bar that iOS takes off the window
      await Promise.all([[375, 667, 20], [375, 812, 50], [390, 844, 47], [393, 852, 59], [402, 874, 62], [414, 896, 48], [420, 912, 68], [430, 932, 59], [440, 956, 62]].map(async ([w, h, top]) => {
        const p = await t.phone({ state: { ...BASE, pid: 'test-low' + w }, size: [w, h], init: homeOn(w, h) });
        await p.addStyleTag({ content: `:root { --safe-top: ${top}px; --safe-bot: ${top > 20 ? 34 : 0}px; }` });
        const to = async height => { await p.setViewportSize({ width: w, height }); await p.waitForFunction(x => innerHeight === x, height); await sleep(400); };
        const look = () => p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), wrap = r('#boardWrap'), tray = r('#tray');
          const tiles = [...document.querySelectorAll('#board .tile')].map(e => e.getBoundingClientRect()), btn = ['#btnHome', '#btnRestart'].map(q => r(q));
          return { tw: G.tw, low: document.documentElement.classList.contains('low'), out: tiles.filter(b => b.bottom > innerHeight + 1 || b.top < tray.bottom).length,
            btn: Math.min(...btn.map(b => Math.min(b.width, b.height))), top: Math.min(...btn.map(b => b.top)), over: r('.toolbar .tool').top - btn[0].bottom }; });
        for (const level of [12, 60, 150]) {
          await startLevel(p, level); await sleep(200);
          const full = await look();
          await to(h - top); const low = await look();
          await to(h); const back = await look();
          const at = `${w}x${h} level ${level}: `;
          t.ok(!full.low && low.low && !back.low, at + 'marked only while the window is low');
          t.ok(low.tw >= full.tw * (process.env.WHOLE === '1' ? .97 : .995), at + 'tiles ' + full.tw.toFixed(1) + ' stay ' + low.tw.toFixed(1));
          t.eq(back.tw, full.tw, at + 'and the same when the height is back');
          t.eq(low.out, 0, at + 'no tile off the screen or under the tray');
          t.ok(low.btn >= 44 && low.top >= top - 10 && low.over >= 0, at + 'home and restart: ' + JSON.stringify(low));
        }
      }));
    },
  },
];
