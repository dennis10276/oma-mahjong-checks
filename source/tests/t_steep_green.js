/* Every button that carries the mountain of the steep route is green, always; the owner, 25 Dec 2026, on the question back to sunny
   (its "⛰️ Nee, ik blijf hier" was cream): "the buttons containing steep route mountain should always be green". Gold is sunny, green is steep.
   Not meant: a piece in the wardrobe (.fig-cell), a picture card whose small label only says at which level it is earned. */
'use strict';
const { startLevel, sleep } = require('./lib');
const { lookAtAll } = require('./t_rows');
// what can be pressed, shows, has the mountain on it and is not the green of the home screen's steep button
const notGreen = p => p.evaluate(() => {
  const probe = document.body.appendChild(Object.assign(document.createElement('button'), { className: 'route-btn steep' })), green = getComputedStyle(probe).backgroundImage;
  probe.remove();
  const all = [...document.querySelectorAll('button, a, [role="button"]')].filter(b => b.textContent.includes('⛰') && b.checkVisibility() && !b.matches('.fig-cell'));
  window.steepSeen = all.length;
  return all.filter(b => !/gradient/.test(green) || getComputedStyle(b).backgroundImage !== green).map(b => `${b.id || b.className || b.parentElement.id}: ${b.textContent.trim().slice(0, 40)}`);
});
const ME = { name: 'Oma Test', pid: 'test-steepgreen', gp: 'oma', oma70: true, level: 40, sunV: 1, sunSeen: true, econV: 2, lang: 'nl' };

module.exports = [{
  name: 'steep is green: home, the two routes above the levels, the wardrobe, the question back to sunny, back to a steep level after a win',
  async run(t, { solve }) {
    const p = await t.phone({ state: { ...ME, sun: { level: 242, stars: {} }, sunNudge: 225, steepTry: { n: 1 } } });
    const look = async (what, n) => t.eq([await notGreen(p), await p.evaluate(() => steepSeen)], [[], n], what);
    await p.evaluate(() => show('home')); await sleep(400); await look('home, sunny first: the steep button', 1);
    await p.evaluate(() => show('levels')); await sleep(400); await look('the levels, sunny chosen', 1);
    await p.evaluate(() => document.querySelector('#lvRoute [data-sun=""]').click()); await sleep(200); await look('the levels, steep chosen', 1);
    await p.evaluate(() => { shopTab = 'fig'; show('shop'); }); await sleep(600); await look('the wardrobe: the next steep piece', 1);
    await startLevel(p, 40); await p.evaluate(() => gameOver()); await sleep(900); await look('the question back to sunny', 1);
    await p.evaluate(() => { closeModal(); S.exit = { k: 'L40', m: 'steep', lv: 40, d: todayKey() }; startSun(242); }); await sleep(1500);
    await solve(p, 5000); await p.waitForSelector('#wBack', { timeout: 12000 }); await look('a sunny win: back to level 40', 1);
    t.eq(p.errors, [], 'no page errors');
  },
}, ...['screens', 'one', 'two', 'play'].map(which => ({
  name: `steep is green: every button with the mountain, ${{ screens: 'all screens', one: 'all pop-ups (1)', two: 'all pop-ups (2)', play: 'a level and its win screen' }[which]}`,
  async run(t) {
    const all = await lookAtAll(t, 'nl', which, { widths: [392], check: notGreen });
    t.eq(Object.entries(all).flatMap(([name, x]) => Object.keys(x).map(what => `${name}: ${what}`)), [], 'not green');
  },
}))];
