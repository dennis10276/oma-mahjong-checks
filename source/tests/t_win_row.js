'use strict';
/* The win screen's top row: the yellow pill with what she earned and, on a personal best, the white pill with her time.
   21 Dec 2026 (owner, a 360 wide phone): "+0 🪙 · +0 pt" touched the edge of its pill and "Tijd 0:55 · persoonlijk
   record" ran out of its pill: the pills were squeezed narrower than their text whenever the pop-up needed no shrinking.
   The owner, same day: the two pills stay side by side, at the same spot on every phone (never one above the other).
   So: always one line, a pill is never narrower than its text, and when the two are too wide for the pop-up the letters
   of the whole row get a little smaller (.fit-row, lang.js fitTexts). */
const WIDTHS = [320, 340, 360, 375, 392, 412, 430], HEIGHTS = [568, 640, 700, 740, 785, 915];
const VALUES = [[0, 0, 55], [99, 100, 3599]];   // the owner's screenshot, and about the longest a win with a best time can show (a replayed level pays a few coins)
const BASE = { name: 'Lotte', pid: 'test-winrow', level: 13, stars: { 12: 2 }, bestT: { L12: 9999 }, econV: 2, sunSeen: true, theme: 'sunflower', bg: 'sunfield' };

// what is untidy about the row: text outside its pill, a pill outside the pop-up, pills touching or not side by side, the row not centred
const untidy = p => p.evaluate(() => {
  const row = document.querySelector('.win-stats'), box = document.querySelector('#modalBox').getBoundingClientRect(), bad = [];
  const pills = [...row.children].map(d => { const g = document.createRange(); g.selectNodeContents(d); return { d, r: d.getBoundingClientRect(), t: g.getBoundingClientRect() }; });
  const R = Math.round;
  for (const { d, r, t } of pills) {
    const name = d.className;
    if (t.left < r.left + 3 || t.right > r.right - 3) bad.push(`${name}: text ${R(t.left)}..${R(t.right)} outside its pill ${R(r.left)}..${R(r.right)}`);
    if (d.scrollWidth > d.clientWidth) bad.push(`${name}: ${d.scrollWidth - d.clientWidth}px too narrow for its text`);
    if (r.left < box.left + 8 || r.right > box.right - 8) bad.push(`${name}: pill ${R(r.left)}..${R(r.right)} outside the pop-up ${R(box.left)}..${R(box.right)}`);
  }
  const [a, b] = pills.map(x => x.r);
  if (b && Math.abs((a.top + a.bottom) - (b.top + b.bottom)) > 4) bad.push(`pills not side by side: tops ${R(a.top)} and ${R(b.top)}`);
  if (b && a.right > b.left - 2) bad.push(`pills touch: ${R(a.right)} and ${R(b.left)}`);
  const mid = (box.left + box.right) / 2, m = (a.left + (b || a).right) / 2;
  if (Math.abs(m - mid) > 2) bad.push(`row not in the middle: ${R(m)} vs ${R(mid)}`);
  if (b && Math.abs(a.height - b.height) > 1) bad.push(`pills not equally high: ${R(a.height)} and ${R(b.height)}`);
  return bad;
});

// the line about the week race under it: one line, inside the pop-up, on every phone (owner, 21 Dec 2026, on a still where
// his own phone showed it on two lines and the smaller phones on one: "this should be on 1 row on every phone")
const chaseLine = p => p.evaluate(() => {
  const s = document.querySelector('#modalBox .chase .fit-row'), box = document.querySelector('#modalBox').getBoundingClientRect(), r = s.getBoundingClientRect(), cs = getComputedStyle(s);
  const z = +(document.querySelector('#modalBox').style.getPropertyValue('--fit') || 1), bad = [];
  if (r.height > parseFloat(getComputedStyle(s.parentElement).fontSize) * z * 2) bad.push('more than one line');
  if (r.left < box.left || r.right > box.right) bad.push('outside the pop-up');
  if (s.scrollWidth > s.clientWidth + 1 && parseFloat(cs.fontSize) > parseFloat(getComputedStyle(s.parentElement).fontSize) * .8 + .3) bad.push('cut off while the letters could still get smaller');
  return { bad, px: parseFloat(cs.fontSize), cut: s.scrollWidth - s.clientWidth };   // cut: how much of a too long line ends in "…"
});

module.exports = [
  {
    name: 'win row: the earned pill and the time pill sit side by side and never spill, on every phone size, Dutch and English, short and long values',
    async run(t, { startLevel, solve, sleep }) {
      const p = await t.phone({ size: [360, 700], state: BASE });
      await startLevel(p, 12); await solve(p, 3500);
      t.ok(await p.evaluate(() => /persoonlijk record/.test(document.querySelector('.win-time')?.innerText || '')), 'a faster replay: the time pill is there');
      t.eq(await untidy(p), [], '360x700 (the owner\'s screenshot), the real win screen: the row is tidy');
      for (const w of WIDTHS) for (const h of HEIGHTS) {
        await p.setViewportSize({ width: w, height: h });
        for (const lang of ['nl', 'en']) for (const [coins, pts, secs] of VALUES) {
          await p.evaluate(([lang, coins, pts, secs]) => { S.lang = lang; document.querySelector('.win-stats').outerHTML = winStatsHTML(coins, pts, secs);
            document.querySelector('#modalBox .chase')?.remove();   // (a short one as in the owner's still, and a long one)
            document.querySelector('.win-stats').insertAdjacentHTML('afterend', chaseHTML(tx('chase', 3, coins ? '1.234' : '26', '<span class="ra">🎭</span> ' + (coins ? 'Tante Wilhelmina' : 'Blond'))));
            fitModal(); }, [lang, coins, pts, secs]);
          await sleep(30);
          t.eq(await untidy(p), [], `${w}x${h} ${lang} +${coins}/+${pts}/${secs}s: the row is tidy`);
          const chase = await chaseLine(p);
          t.eq(chase.bad, [], `${w}x${h} ${lang} ${coins ? 'a long' : 'a short'} week race line: one line, inside the pop-up`);
          t.ok(chase.px >= 11 && (coins || chase.px >= 12 && chase.cut <= 1), `${w}x${h} ${lang}: letters of 11 px or more, and the short line whole at 12 px or more`, chase);
          // an ordinary win stays readable: the small letters at least 11.5 px on a 360 wide phone, 10 px on the smallest
          if (!coins) { const px = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.win-time')).fontSize)); t.ok(px >= (w >= 360 ? 11.5 : 10), `${w}x${h} ${lang}: letters big enough to read`, px); }
        }
      }
      // without a best time there is only the earned pill, in the middle
      await p.setViewportSize({ width: 360, height: 700 });
      await p.evaluate(() => { document.querySelector('.win-stats').outerHTML = winStatsHTML(40, 20, null); fitModal(); });
      t.eq(await p.evaluate(() => document.querySelectorAll('.win-stats > div').length), 1, 'no best time: one pill');
      t.eq(await untidy(p), [], 'one pill: tidy');
      t.eq(await p.evaluate(() => winStatsHTML(0, 0, 59.6).match(/<b>([\d:]+)<\/b>/)[1]), '1:00', 'a time is never shown as 0:60');
    },
  },
  {
    // the real line, drawn again when the family's points come in (that redraw skipped the fitting: on the owner's phone and
    // on a big phone the line ran out of the pop-up on the right)
    name: 'win row: the week race line under it stays one line inside the pop-up, also after the family ranking came in',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      const NOW = Date.parse('2026-12-21T15:00:00'), me = 'test-winrow';
      const card = (name, pts, avatar) => ({ name, avatar, points: 35000, level: 350, j: 3, t: NOW - 7e6, wk: '2026-12-21', wkPts: pts, wkV: 2 });
      const db = () => new FakeDB({ scores: { [me]: { name: 'Lotte', avatar: '😎', level: 13, points: 1300, t: 1 } },
        circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 3, n: 3, t: NOW - 20 * 864e5, members: { [me]: card('Lotte', 0, '😎'), b: card('Tante Wilhelmina', 1250, '🐲'), c: card('Tommybeer🐻', 2400, '🎅') } } },
        myCircles: { [me]: { cfam: NOW - 5e8 } } });
      const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
      for (const size of [[392, 785], [430, 932], [360, 705], [320, 568]]) for (const lang of ['nl', 'en']) {
        const p = await t.phone({ db: db(), routes, size, day: '2026-12-21', state: { ...BASE, lang, circleCur: 'cfam', rankScope: 'fam', seen: { all: 1 }, testerThanks: 1 }, init: () => { window.__familyLaunch = true; } });
        await p.evaluate(() => fetchCircleRanking()); await sleep(400);
        await p.evaluate(() => { closeModal(); show('home'); });
        await startLevel(p, 12); await solve(p, 5000); await sleep(600);
        const line = await p.evaluate(() => document.querySelector('#modalBox .chase')?.innerText || '');
        t.ok(/Tante Wilhelmina/.test(line), `${size} ${lang}: the line names the player ahead`, line);
        const c = line && await chaseLine(p);
        if (line) t.ok(!c.bad.length && c.px >= 11, `${size} ${lang}: one line, inside the pop-up, letters of 11 px or more`, c);
        await p.ctx.close();
      }
    },
  },
  {
    // 24 Dec 2026, the new win screen: "Je bent Henk voorb…" was cut off beside a heart button. In the win screen the owner chose (B) the
    // one heart for who you passed stands in their row of the family box, and the line is whole; only without that box (after a daily puzzle)
    // the heart stands on the line, which then goes without ⬆ and 🎉
    name: 'win row: the place line is never cut off and the one heart for who I passed stands in their row, on the all-time list and in the week, Dutch and English',
    async run(t, { FakeDB, startLevel, sleep }) {
      const NOW = Date.parse('2026-10-07T15:00:00'), WK = '2026-10-05', me = 'test-winrow';
      const line = (name, level, wkPts) => ({ name, avatar: '🌷', frame: 'none', points: 900, level, wk: WK, wkPts, wkV: 2, j: 1, t: NOW - 7200e3 });
      // all: I am at level 25, Henk at 26, so this win passes him on the all-time list. week: 5 points behind Henk, so it passes him in the week
      const KINDS = { all: [{ p1: line('Riet', 20, 310), p2: line('Henk', 26, 0) }, 20, /All-time · #2 → #1 ⬆ · (Je bent Henk voorbij!|You passed Henk!) 🎉$/],
        week: [{ p1: line('Riet', 20, 310), p2: line('Henk', 20, 165) }, 160, /^#3 → #2 ⬆ · (Je bent Henk voorbij!|You passed Henk!) 🎉$/] };
      for (const [kind, [others, myPts, words]] of Object.entries(KINDS)) for (const size of [[392, 785], [320, 568]]) for (const lang of ['nl', 'en']) {
        const mine = line('Daan', 25, myPts), at = `${kind} ${size.join('x')} ${lang}`;
        const p = await t.phone({ size, day: '2026-10-07', init: () => { window.__familyLaunch = true; }, db: new FakeDB({ scores: { ...others, [me]: mine },
          circles: { c1: { name: 'Familie Jansen', owner: me, kind: 'founder', cap: 8, n: 3, t: NOW - 20 * 864e5, members: { ...others, [me]: mine } } }, myCircles: { [me]: { c1: NOW - 20 * 864e5 } }, founders: { count: 14, of: { [me]: 12 }, free: { [me]: 'c1' } } }),
          state: { ...BASE, name: 'Daan', level: 25, lang, seen: { all: 1 }, circleCur: 'c1', rankScope: 'fam', testerThanks: 1, wk: { id: WK, v: 2, pts: myPts, day: '2026-10-07', dayWins: 1, dayPts: 25, cups: [] } } });
        await p.waitForFunction(() => typeof circleData !== 'undefined' && circleData.at > 0, null, { timeout: 10000 });
        await p.evaluate(() => { closeModal(); });
        await startLevel(p, 25);
        await p.waitForFunction(() => __mj.G && __mj.G.key && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
        await p.evaluate(() => win());
        await p.waitForSelector('#wNext', { timeout: 8000 });
        await p.waitForFunction(() => !document.querySelector('#wStanding').classList.contains('wait') && document.querySelector('#wStanding .fit-row'), null, { timeout: 8000 }); await sleep(300);
        const look = await p.evaluate(() => { const st = document.querySelector('#wStanding'), s = st.querySelector('.fit-row'), b = st.querySelector('#wHeartBtn'), box = document.querySelector('#modalBox').getBoundingClientRect();
          const z = box.width / document.querySelector('#modalBox').offsetWidth, r = b && b.getBoundingClientRect();
          return { text: s.innerText.trim(), heart: !!b, rows: [...document.querySelectorAll('#wFamily .heart-btn')].map(h => h.dataset.name), cut: s.scrollWidth - s.clientWidth, px: Math.round(parseFloat(getComputedStyle(s).fontSize) * 10) / 10, inside: !r || (r.right <= box.right && r.left >= box.left), lines: Math.round(s.getBoundingClientRect().height / z / parseFloat(getComputedStyle(s).fontSize) / 1.1) }; });
        t.eq([look.heart, look.rows.filter(n => n === 'Henk').length], [false, 1], `${at}: one heart button for Henk, in his row of the family box and not on the line`, look);
        t.ok(words.test(look.text), `${at}: the line says the new place and who was passed`, look.text);
        t.ok(look.cut <= 0 && look.lines <= 1 && look.inside && look.px >= 12, `${at}: one line, nothing cut off, the heart inside the pop-up, letters of 12 px or more`, look);
        t.eq(p.errors, [], `${at}: no page errors`);
        await p.ctx.close();
      }
    },
  },
];
