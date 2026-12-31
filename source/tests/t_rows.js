/* Nothing drops to the next line (the owner, 22 Dec 2026, on the player card whose ✔ stood alone under its row: "These things
   can't happen!"). Every pop-up and every screen, filled with the longest values a player can have, at every phone width from
   320 to 430: no sign, picture or number alone on a line, no row of facts that breaks, no box that needs a line more than the
   one beside it, nothing cut off (lib.js brokenRows).
   t_popups.js missed that card: its players had no sunny level, few stars and no daily puzzle, and it looked at the size of a
   pop-up, not at the lines in it. */
'use strict';
const { brokenRows, spills, FakeDB, sleep, startLevel, startSun, solve } = require('./lib');
const { POPUPS, IN_LEVEL, WAIT, fill } = require('./t_popups');

const WIDTHS = [[392, 785], [320, 568], [360, 640], [375, 667], [412, 915], [430, 932]];
const NAMES = ['Mrs. Dubbeldam 🌻🌻', 'Oma Elisabeth-Marie', 'Tante Wilhelmina 💐', 'Opa van der Berg 🎩', 'Rosita', 'PIM', 'Topspeler van de dag', 'Mama', 'Blond', 'Greta', 'Papa'];
const T = '2026-10-07', WK = '2026-10-05', LAST = '2026-09-28';
const FAM = Object.fromEntries(NAMES.map((name, i) => ['pfam' + i, { name, avatar: '😊', frame: ['rainbow', 'crown', 'none'][i % 3], level: 1234 - i, stLv: 1234 - i, zLv: 1156 - i, stars: 14404 - i,
  points: 128080 + i, t: Date.parse(T), wk: WK, wkV: 2, wkPts: 25480 - i * 900, dPts: T + ':1255', daily: T, prevWk: LAST, prevWkPts: 23875, v: '2.02' }]));
const ME = { winStreak: 14, level: 1234, sun: { level: 1156, stars: {} }, name: 'Topspeler van de dag', pid: 'test-rows', avatar: '🚀', coins: 123450, seenIntro: true, giftDay: T, econV: 2, theme: 'sunflower', bg: 'sunfield', fam: 1,
  stars: Object.fromEntries(Array.from({ length: 1233 }, (_, i) => [i + 1, 3])), daily: { [T]: 3, '2026-10-06': 3, '2026-10-05': 3 },
  wk: { id: WK, v: 2, pts: 22480, day: T, dayWins: 3, dayPts: 1255 }, prevWk: { id: LAST, pts: 23875, v: 2 },
  seenSp: { gold: 1, gift: 1, joker: 1, joker2: 1, ice: 1, lock: 1, clock: 1, clockMoves: 1, trayPair: 1 } };
const MORE = {
  ...require('./popups_more'),
  'my own card': () => openRankCard(S.pid),
  'the card of someone below me': () => openRankCard('pfam8'),
  'the card of someone above me': () => { S.wk = { ...S.wk, pts: 1040 }; openRankCard('pfam0'); },
};
const LONG = 'Wat heb je dat goed gedaan vandaag, ik ben zo trots op jou! Kom je zondag weer koffie drinken met de hele familie? Dikke kus van ons allemaal hier.';

// name -> { what is wrong: the widths it happens at }
async function lookAtAll(t, lang, which, opts = {}) {
  const names = NAMES.concat(ME.name), out = {}, p = await t.phone({ state: { ...ME, lang }, db: new FakeDB({ scores: FAM }), size: WIDTHS[0] });
  await p.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
  await fill(p); await p.evaluate(([n, l]) => { window.NAMES_ = n; window.LONG_ = l; return fetchOnline(); }, [NAMES, LONG]);
  const all = { ...POPUPS, ...MORE };
  // the screens (not the pop-ups) are drawn at the phone's own width until menuScale (core/screens.js) is there: from then on
  // they are the same picture on every phone and the narrow phones count too
  const scaled = await p.evaluate(() => typeof menuScale === 'function');
  const note = async name => {
    for (const [w, h] of WIDTHS.filter(s => !opts.widths || opts.widths.includes(s[0]))) {
      if (/^(screen|game) /.test(name) && w < 392 && !scaled) continue;
      await p.setViewportSize({ width: w, height: h }); await sleep(60);
      for (const x of opts.check ? await opts.check(p) : [...await brokenRows(p, names), ...(await spills(p)).map(s => 'sticks out: ' + s.replace(/ -?\d+\.\.-?\d+/g, ''))]) ((out[name] ??= {})[x] ??= []).push(w);
      if (opts.shots) await p.screenshot({ path: `${opts.shots}/${lang}-${name.replace(/[^\w]+/g, '-')}-${w}.png` });
    }
    await p.setViewportSize({ width: WIDTHS[0][0], height: WIDTHS[0][1] });
  };
  if (which === 'play') {
    // the screen of a level and the win screen: a replay, a level for the first time with a new best, the sunny route
    await startLevel(p, 92); await sleep(1800); await p.evaluate(() => document.querySelector('#gameMsg').replaceChildren());   // (a message is made to fit when it comes, not when a test turns the phone into another one: its own test below)
    await note('game steep'); await solve(p, 3500); await note('win, a replay');
    await p.evaluate(() => { leaveModal(); S.level = 100; S.winStreak = 14; }); await startLevel(p, 100); await sleep(600); await solve(p, 3500); await note('win, a new level');
    await p.evaluate(() => { leaveModal(); S.sun.level = 13; }); await startSun(p, 13); await sleep(600); await p.evaluate(() => { taskNews.length = 0; clearGameMsg(); });   // (the task of the win before is told now: the same, no message while the phone changes)
    await note('game sunny'); await solve(p, 3500); await note('win, the sunny route');
  } else if (which === 'screens') for (const s of await p.evaluate(() => [...document.querySelectorAll('section.screen')].map(s => s.id).filter(id => id && id !== 'game'))) {
    await p.evaluate(s => { leaveModal(); show(s); }, s); await sleep(400); await note('screen ' + s);
  } else {
    const names = Object.keys(all).sort((a, b) => IN_LEVEL.includes(a) - IN_LEVEL.includes(b)), half = Math.ceil(names.length / 2);
    for (const name of which === 'one' ? names.slice(0, half) : names.slice(half)) {
      if (opts.only && !opts.only.includes(name)) continue;
      await p.evaluate(() => { leaveModal(); if (introRun) stopIntroFilm(); });
      if (IN_LEVEL.includes(name) && await p.evaluate(() => curScreen !== 'game')) { await p.evaluate(() => { __mj.startLevel(20); }); await p.waitForFunction(() => __mj.G && __mj.G.key === 'L20'); await sleep(600); }
      await p.evaluate(`const LONG = LONG_; (${all[name]})()`); await sleep(WAIT[name] || 120); await note(name);
    }
  }
  await p.ctx.close();
  return out;
}

module.exports = ['nl', 'en'].flatMap(lang => ['screens', 'one', 'two', 'play'].map(which => ({
  name: `rows: nothing drops to the next line, 320 to 430 wide, ${{ screens: 'the screens', one: 'the pop-ups (1)', two: 'the pop-ups (2)', play: 'a level and its win screen' }[which]}, ${lang}`,
  async run(t) {
    const all = await lookAtAll(t, lang, which);
    t.eq(Object.entries(all).flatMap(([name, x]) => Object.entries(x).map(([what, w]) => `${name}, ${w.join(' ')}: ${what}`)), [], 'every row stays whole');
  },
})));
module.exports.push({
  name: 'rows: a long message in the top bar of a level is never cut off, 320 to 430 wide',
  async run(t) {
    const p = await t.phone({ state: ME, db: new FakeDB({ scores: FAM }), size: [320, 568] });
    await startLevel(p, 92);
    for (const [w, h] of WIDTHS) for (const lang of ['nl', 'en']) {
      await p.setViewportSize({ width: w, height: h });
      // (looked at once the game has heard of the new size and drew it: on a busy machine that is a frame later. A message that is wrong then stays wrong)
      t.eq(await p.evaluate(async lang => { S.lang = lang; msgShown = 0; gameMsg(tx('momentumBack', 11, 110)); const m = document.querySelector('#gameMsg'), frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r))); await frame(); for (let i = 0; i < 30 && msgSpot !== `${m.clientWidth}x${m.clientHeight}`; i++) await frame(); await frame(); const s = document.querySelector('#gameMsg .msg'); return s.scrollHeight - s.clientHeight <= 1; }, lang), true, `${w} ${lang}: the whole message shows`);
    }
  },
});
module.exports.push({
  name: 'rows: a message that came while the screen changed size is whole again on the old size (31 Dec 2026)',
  async run(t) {
    const p = await t.phone({ state: ME, db: new FakeDB({ scores: FAM }), size: [320, 568] });
    await startLevel(p, 92);
    const r = await p.evaluate(async () => {
      const bar = document.querySelector('#gameMsg'), frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r))), say = () => { msgShown = 0; gameMsg(tx('momentumBack', 11, 110)); return bar.querySelector('.msg'); };
      const whole = s => s.scrollHeight - s.clientHeight <= 1;
      S.lang = 'nl'; msgShown = 0; gameMsg('Hoi'); await frame(); await frame();
      const before = msgSpot;
      bar.style.right = '-300px'; say();                 // wider, and the message comes before the observer has told so
      const told = msgSpot;
      msgShown = 0; await frame(); await frame();
      const wide = msgSpot;
      bar.style.right = ''; await frame(); await frame();
      const back = msgSpot, s = say(); await frame();
      return { early: told === before, wider: wide !== before, same: back === before, whole: whole(s) };
    });
    t.eq(r, { early: true, wider: true, same: true, whole: true }, 'the message on the old size');
  },
});
Object.assign(module.exports, { lookAtAll });
