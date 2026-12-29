/* The first picture of a cold start (js/core/first_picture.js; the owner, 28 Dec 2026: "when I close the process and I start it, it shows
   a green screen like for 1 second"). A downloaded version ran all its scripts before the phone could paint anything.
   Counted, never timed: what is on the page at the moment the phone paints for the first time. */
'use strict';
const path = require('path');

/* Notes in window.__seen what stands on home at every frame before the game is ready. A frame's own work comes before its paint, so the
   first note is what the phone paints first. (In the page before anything of the game.) */
const watch = () => {
  // the two ways out for a phone that does not paint (2 s here, 5 s in the boot script) wait a minute: a busy test machine is not such a phone
  const later = window.setTimeout; window.setTimeout = (f, ms, ...rest) => later(f, ms === 2000 || ms === 5000 ? 60000 : ms, ...rest);
  const seen = window.__seen = [];
  // every part of home that is there, with its size and the size of its title (offset sizes: the daily button breathes)
  const parts = () => ['homeCoins', 'btnTasks', 'homeTip', 'btnPlay', 'btnRoute', 'btnDaily', 'btnCalendar', 'btnLevels', 'btnShop', 'btnTrophies', 'btnRanking', 'nextUnlock'].map(id => {
    const el = document.getElementById(id), b = el && el.querySelector('b');
    return el && el.offsetWidth ? [id, el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight, b ? getComputedStyle(b).fontSize : ''].join(' ') : id + ' -';
  });
  const look = () => {
    const home = document.getElementById('home'), play = document.getElementById('playLabel');
    if (home && play && window.__mjCode === '99.7' && getComputedStyle(home).visibility === 'visible') {
      const r = document.getElementById('btnPlay').getBoundingClientRect(), word = document.querySelector('#playLabel .fx') || play, w = word.getBoundingClientRect();
      seen.push({ ready: !!window.__mjReady, code: typeof RULES !== 'undefined', play: play.textContent, coins: document.getElementById('homeCoins').textContent, box: [r.left, r.top, r.width, r.height, w.left, w.width].map(Math.round), tip: document.getElementById('homeTip').textContent, greet: document.getElementById('greet').textContent, there: parts(), coin: getComputedStyle(document.querySelector('#homeCoins .coin') || home).width, shown: getComputedStyle(home).opacity, bg: document.getElementById('bg').style.background });
    }
    if (seen.length < 400) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const ME = { level: 37, coins: 512, theme: 'sunflower', bg: 'sunfield', pid: 'test-first', lang: 'nl' };
const url = lib => 'file://' + path.join(lib.WWW, 'index.html');
async function downloaded(t, lib, opts = {}) {
  const p = await t.phone({ url: url(lib), clock: false, init: watch, state: ME, routes: [['**/version.json*', r => r.fulfill({ status: 404, body: '' })]], ...opts });
  await p.evaluate(code => localStorage.setItem('omamj.code', code), JSON.stringify({ ...lib.buildBundle('99.7'), fail: 0 }));
  return p;
}
const start = async p => { await p.reload(); await p.waitForFunction(() => window.__mjReady === true && window.__seen.some(s => s.ready), null, { timeout: 30000 }); await p.waitForTimeout(400); return p.evaluate(() => window.__seen); };

module.exports = [
  {
    name: 'first picture: a downloaded version shows my own home screen before its code runs, and nothing jumps',
    async run(t, lib) {
      for (const [w, h, lang] of [[392, 785, 'nl'], [360, 640, 'nl'], [800, 1280, 'nl'], [392, 785, 'en'], [320, 568, 'en']]) {
        const p = await downloaded(t, lib, { size: [w, h], state: { ...ME, lang } });
        await start(p);                      // the first start of this version keeps the picture when it goes away
        const seen = await start(p), first = seen[0], last = seen.at(-1);
        t.ok(!first.code && !first.ready, `${w}x${h}: painted before the code of the game ran`);
        t.eq([first.play, first.coins, first.shown], [last.play, last.coins, '1'], `${w}x${h}: my own level and coins, there at once`);
        t.ok(/37/.test(first.play) && first.coins === '🪙 ' + await p.evaluate(() => S.coins), `${w}x${h}: ${first.play}, ${first.coins}`);
        t.eq([first.box, first.coin, first.tip], [last.box, last.coin, last.tip], `${w}x${h}: the play button and its words stand where they stay, with the drawn coin and the same tip`);
        t.eq(first.there, last.there, `${w}x${h} ${lang}: every button and its title has the size and the place it keeps`);
        t.ok(first.bg && first.bg === last.bg, `${w}x${h}: on my own background`);
        t.ok(!seen.some(s => /Level 1$/.test(s.play)), `${w}x${h}: never "Level 1"`);
        await p.ctx.close();
      }
    },
  },
  {
    name: 'first picture: the game starts on a clean page, and a tap on the real home works',
    async run(t, lib) {
      const p = await downloaded(t, lib); await start(p); await start(p);
      t.eq(await p.evaluate(() => [Object.prototype.hasOwnProperty.call(document.body, 'appendChild'), document.querySelectorAll('#home').length, document.querySelectorAll('#btnPlay').length]), [false, 1, 1], 'nothing of the picture is left');
      await lib.click(p, '#btnLevels');
      t.eq(await p.evaluate(() => curScreen), 'levels', 'the levels open');
    },
  },
  {
    name: 'first picture: closed on another screen, home shows what is true by then',
    async run(t, lib) {
      const p = await downloaded(t, lib); await start(p);
      await p.evaluate(() => { show('levels'); S.level = 41; S.coins = 777; save(); FirstPicture.keep(); });
      const first = (await start(p))[0];
      t.ok(/41/.test(first.play) && /777/.test(first.coins) && !first.code, `level 41 and 777 coins: ${first.play}, ${first.coins}`);
    },
  },
  {
    name: 'first picture: a new player who closes right after a win never sees home without the button she just reached',
    async run(t, lib) {
      const p = await downloaded(t, lib, { state: { ...ME, level: 1, seen: {} } }); await start(p);
      for (const level of [2, 3, 4, 5]) {
        await p.evaluate(level => { show('levels'); S.level = level; save(); FirstPicture.keep(); }, level);
        t.eq(await p.evaluate(() => localStorage.getItem('omamj.first')), null, `level ${level}: no picture of a home that is about to grow`);
        await start(p);                    // (as it always went; the visit home puts the button there, and the picture is kept again)
        const seen = await start(p);
        t.ok(!seen[0].code, `level ${level}: after a visit home there is a picture again`);
        t.eq(seen[0].there, seen.at(-1).there, `level ${level}: with every button in its place`);
      }
    },
  },
  {
    name: 'first picture: kept in the evening, opened in the morning: the greeting of now',
    async run(t, lib) {
      const p = await downloaded(t, lib); await start(p);
      await p.evaluate(() => { document.getElementById('greet').innerHTML = 'Hallo van gisteren'; FirstPicture.keep(); });
      const seen = await start(p);
      t.ok(!seen[0].code && seen[0].greet === seen.at(-1).greet, `the greeting: ${seen[0].greet}, then ${seen.at(-1).greet}`);
    },
  },
  {
    name: 'first picture: one that does not fit is not shown, and the game starts as before',
    async run(t, lib) {
      const p = await downloaded(t, lib); await start(p);
      const spoil = { 'another build': 'o.mark = 1', 'another width': 'o.w = 300', 'another player': 'o.pid = "test-other"', 'broken': 'o = 7' };
      for (const [what, code] of Object.entries(spoil)) {
        await p.evaluate(code => {
          FirstPicture.keep();
          const o = new Function('o', code + '; return o')(JSON.parse(localStorage.getItem('omamj.first')));
          localStorage.setItem('omamj.first', JSON.stringify(o));
          const set = Storage.prototype.setItem;   // (the page keeps its picture again when it goes: not this time)
          Storage.prototype.setItem = function (k, v) { if (k !== 'omamj.first') set.call(this, k, v); };
        }, code);
        const seen = await start(p);
        t.ok(seen[0].code && /37/.test(seen[0].play), `${what}: home comes with the game itself`);
      }
    },
  },
];
