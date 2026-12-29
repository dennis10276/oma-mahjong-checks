/* After a daily puzzle a grandma, a grandpa and who has "Hulp bij de wekker" get their own level as the large button, with the sign
   of its route and the level large; "Opnieuw" is a small one. The owner, 27 Dec 2026, on a grandma who plays the steep route: "she did a
   daily puzzle and then just got to click on again. But we don't want that for her", "Give them the highest level", and on the
   mountain and the level: "I'd like you to show it more because I think it's cool". Everybody else keeps the large "Nog een keer"
   (t_day_again.js). Pictures of it: SHOTS=<folder>. */
'use strict';
const { TODAY } = require('./lib');
const NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const card = (name, s) => ({ name, avatar: '🐢', points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, daily: s ? TODAY : '', dT: s ? `${TODAY}:${s}` : '' });
const seed = () => ({ scores: { [me]: { name: 'Ik', avatar: '👵', level: 40, points: 4000, t: 1 } }, myCircles: { [me]: { cfam: NOW - 5e8 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 3, t: NOW - 20 * 864e5, members: { [me]: card('Ik'), 'test-a': card('Lotte', 187), 'test-b': card('Henk', 301) } } } });

async function won(t, { FakeDB, solve, closeModal, sleep }, { size = [392, 785], fam = false, cfg, exit, ...state }) {
  const p = await t.phone({ size, ...(fam ? { db: new FakeDB(seed()), routes, init: () => { window.__familyLaunch = true; } } : {}),
    state: { level: 82, pid: me, name: 'Ik', avatar: '👵', seen: { all: 1 }, streak: 2, lastDaily: '2026-10-06', daily: { '2026-10-06': 3, '2026-10-05': 3 }, ...(fam ? { circleCur: 'cfam', rankScope: 'fam' } : {}), ...state } });
  if (fam) { await p.evaluate(() => fetchCircleRanking()); await sleep(300); }
  // (the switches: a start reads them from the database, which has none here)
  await p.evaluate(([cfg, exit, day]) => { if (cfg) S.cfg = cfg; if (exit) S.exit = { k: 'L' + exit, m: 'steep', lv: exit, d: day }; closeModal(); show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); }, [cfg, exit, TODAY]);
  await sleep(1500); await closeModal(p);
  await p.evaluate(() => { __mj.G.elapsed = 253; }); await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(2600);
  return p;
}
const look = p => p.evaluate(() => {
  const m = document.querySelector('#modalBox'), z = m.getBoundingClientRect().width / m.offsetWidth, n = m.querySelector('#wNext'), r = n.getBoundingClientRect(), sign = n.querySelector('.wv-sign'), b = n.querySelector('b'), s = n.querySelector('small');
  const box = e => e && e.getBoundingClientRect(), i = box(sign), w = box(b), lines = e => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].filter(x => x.width > 1).map(x => Math.round(x.top))).size; };
  return { want: [...m.querySelectorAll('.want')].map(e => e.id), links: [...m.querySelectorAll('.win-links > *')].map(e => e.id), again: m.querySelector('#wAgain').textContent.replace(/\s+/g, ' ').trim(),
    sign: sign && sign.textContent, level: b && b.textContent.replace(/\s+/g, ' '), route: s && s.textContent, sun: n.classList.contains('sun'),
    signPx: i && Math.round(i.height / z), levelPx: b && parseFloat(getComputedStyle(b).fontSize), h: n.offsetHeight, bottom: Math.round(r.bottom),
    whole: !!i && i.left >= r.left + 4 && i.right <= w.left && w.right <= r.right - 4 && b.scrollWidth <= b.clientWidth + 1 && lines(s) === 1,
    linksWhole: [...m.querySelectorAll('.win-links .wl-w')].every(e => { const a = box(e), o = box(e.parentElement); return a.left >= o.left && a.right <= o.right; }),
    fits: m.scrollHeight <= m.clientHeight + 1 && box(m).top >= 0 && box(m).bottom <= innerHeight + 1 };
});
const shot = async (p, name) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const OMA = { oma70: true, gp: 'oma' };

module.exports = [{
  name: 'day level: who gets the own level as the large button after a daily puzzle, and which level',
  async run(t, h) {
    const big = async (what, state, sign, level, route) => { const p = await won(t, h, state), a = await look(p);
      t.eq([a.want, a.sign, a.level, a.route, a.sun, a.links, a.again], [['wNext'], sign, `Level ${level} ▶`, route, sign === '🌻', ['wAgain', 'wCalendar', 'wMenu'], '↻ Opnieuw'], `${what}: the own level is the large button, "Opnieuw" a small one`);
      return p; };
    await Promise.all([
      (async () => { const p = await big('a grandma on the steep route', OMA, '⛰️', 82, 'Steile route');
        await shot(p, 'steep82');
        await p.evaluate(() => document.querySelector('#wNext').click());
        for (let i = 0; i < 12 && await p.evaluate(() => __mj.G.mode === 'daily'); i++) { await h.sleep(500); await p.evaluate(() => { const b = !document.querySelector('#modal').classList.contains('hidden') && !document.querySelector('#wNext') && document.querySelector('#modalBox .big-btn, #modalBox .btn2'); if (b) b.click(); }); }
        t.eq(await p.evaluate(() => __mj.G.key), 'L82', 'a tap opens that level'); t.eq(p.errors, [], 'no errors'); await p.ctx.close(); })(),
      (async () => { const p = await big('a grandpa', { oma70: true, gp: 'opa' }, '⛰️', 82, 'Steile route');
        await p.evaluate(() => document.querySelector('#wAgain').click());
        for (let i = 0; i < 12 && await p.evaluate(() => __mj.G.done); i++) { await h.sleep(500); await p.evaluate(() => { const b = !document.querySelector('#modal').classList.contains('hidden') && !document.querySelector('#wAgain') && document.querySelector('#modalBox .big-btn, #modalBox .btn2'); if (b) b.click(); }); }
        t.eq(await p.evaluate(() => [__mj.G.mode, __mj.G.date]), ['daily', TODAY], 'the small "Opnieuw" starts the same puzzle'); await p.ctx.close(); })(),
    ]);
    await Promise.all([
      (async () => { const p = await big('"Hulp bij de wekker" on', { cfg: { clock: true } }, '⛰️', 82, 'Steile route'); await p.ctx.close(); })(),
      (async () => { const p = await big('a name with Oma, home on the sunny route, furthest on the steep one', { name: 'Oma Riet', sun: { level: 8 } }, '⛰️', 82, 'Steile route'); await p.ctx.close(); })(),
    ]);
    await Promise.all([
      (async () => { const p = await big('a grandma furthest on the sunny route', { ...OMA, level: 12, sun: { level: 40 } }, '🌻', 40, 'Zonnige route'); await shot(p, 'sunny'); await p.ctx.close(); })(),
      (async () => { const p = await won(t, h, {}), a = await look(p); t.eq([a.want, a.links[0]], [['wAgain'], 'wNext'], 'everyone else keeps the large "Nog een keer"'); await p.ctx.close(); })(),
      (async () => { const p = await won(t, h, { ...OMA, size: [320, 568], exit: 60 }), a = await look(p); t.ok(a.want.join() === 'wBack' && a.sign === '⛰️' && a.whole && a.fits, 'with "Terug naar level 60" above it that one is the wanted one, and all fits on the smallest phone', a); await shot(p, 'back'); await p.ctx.close(); })(),
      (async () => { const p = await won(t, h, { ...OMA, exit: 82 }), a = await look(p); t.eq([a.want, await p.evaluate(() => !!document.querySelector('#wBack'))], [['wNext'], false], 'she came here from level 82 itself: one button to it, not two'); await p.ctx.close(); })(),
    ]);
  },
}, {
  name: 'day level: the own level is as high and on the same spot as "Nog een keer", whole on the smallest phone, up to level 1000, Dutch and English',
  async run(t, h) {
    for (const size of [[392, 785], [320, 568]]) for (const [lang, fam] of [['nl', true], ['en', false]]) {
      const at = `${size.join('x')} ${lang} ${fam ? 'with a family' : 'alone'}`;
      const [a, b, other] = await Promise.all([[OMA, 482], [OMA, 1000], [{}, 482]].map(async ([who, level]) => { const p = await won(t, h, { size, lang, fam, ...who, level }), m = await look(p);
        m.bigBottom = await p.evaluate(() => Math.round(document.querySelector('#modalBox .want').getBoundingClientRect().bottom)); m.bigH = await p.evaluate(() => document.querySelector('#modalBox .want').offsetHeight);
        await shot(p, `${size[0]}-${lang}-${fam ? 'fam' : 'alone'}-${who.gp || 'other'}-${level}`); await p.ctx.close(); return m; }));
      for (const [m, level] of [[a, 482], [b, 1000]]) {
        t.ok(m.whole && m.linksWhole && m.fits, `${at}, level ${level}: sign and words whole inside the buttons, the pop-up on the screen`, m);
        t.ok(m.signPx >= (level > 999 ? 44 : 58) && m.levelPx >= 34, `${at}, level ${level}: the sign and the level are large`, m);
        t.ok(Math.abs(m.bigH - other.bigH) <= 1 && Math.abs(m.bigBottom - other.bigBottom) <= 1, `${at}, level ${level}: as high as "Nog een keer" and on its spot`, [m.bigH, other.bigH, m.bigBottom, other.bigBottom]);
      }
      t.eq([a.level, a.route], ['Level 482 ▶', lang === 'nl' ? 'Steile route' : 'Steep route'], `${at}: the words`);
    }
  },
}];
