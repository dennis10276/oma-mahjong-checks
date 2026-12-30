'use strict';
/* The page of one player lays today and this week next to that player's own normal, and shows the weeks one under the
   other (the owner, 2026-12-24: "Show me on the dash in the week and today numbers a colour of if its higher or lower
   than normal and analyse their week by week progression"). Normal is the average of ALL the weeks and days they played,
   not only the last few ("Normaal should be the average play time per week so far not compared to only last week but
   to all"), and two small graphs show it ("Show me nice small graphs as well"). site/dash/progress.js; made-up players only. */
const path = require('path');
const DashProgress = require('../site/dash/progress.js');

const DAY = 864e5, MIN = 60e3;
// a Thursday at 15:00 in the clock of this machine; the weeks before it are counted back from its Monday
const NOW = new Date(2026, 11, 17, 15, 0, 0).getTime(), MONDAY = new Date(2026, 11, 14).getTime();
const at = (weeksBack, day, hour) => MONDAY - weeksBack * 7 * DAY + day * DAY + hour * 60 * MIN;
// `n` tries of `dur` seconds from that moment on, one a minute apart; `wins` of them won, the rest stuck
const tries = (t, n, wins, dur, more = {}) => Array.from({ length: n }, (_, i) =>
  ({ k: 'end', t: t + i * MIN, r: i < wins ? 'win' : 'stuck', lv: 100 + i, at: 1, dur, st: 3, ...more }));
const cellOf = (week, id) => week.cells.find(c => c.id === id);

module.exports = [
  {
    name: 'dashboard progress: today and this week are higher, lower or normal against the same moment before',
    async run(t) {
      // four earlier weeks: Monday to Thursday, every day 10 tries of 60 s at 10:00 and 10 at 20:00 (so 10 minutes by 15:00)
      const steady = [3, 2, 1, 0].flatMap(w => [0, 1, 2, 3].filter(d => w || d < 3).flatMap(d => [...tries(at(w, d, 10), 10, 6, 60), ...tries(at(w, d, 20), 10, 6, 60)]));
      const build = today => DashProgress.build([...steady, ...today].sort((a, b) => a.t - b.t), { now: NOW });

      const same = build(tries(at(0, 3, 10), 10, 6, 60));
      t.eq(same.today.normal, 600, 'normal today: what was played by 15:00 on earlier play days, not their evening');
      t.eq([same.today.dir, same.week.dir], ['same', 'same'], 'as much as always: normal');
      const more = build(tries(at(0, 3, 10), 20, 12, 60));
      t.eq([more.today.sec, more.today.dir], [1200, 'up'], 'twice as much by now: higher');
      t.eq(more.week.dir, 'same', 'one long morning does not make the week higher');
      const none = build([]);
      t.eq([none.today.sec, none.today.dir, none.week.dir], [0, 'down', 'same'], 'nothing yet at 15:00 where 10 minutes is normal: lower');
      // the running week is laid next to the same part of earlier weeks, never next to whole weeks
      t.eq(same.week.normal, 600 * 2 * 3 + 600, 'normal for the week: Monday to Thursday 15:00 of the weeks before');
      t.eq(cellOf(same.weeks[0], 'sec').tone, 'same', 'a week that is half over is not "lower" for that reason');
      t.eq(cellOf(same.weeks[1], 'sec').tone, 'same', 'a steady full week: no colour');

      const young = DashProgress.build(tries(at(0, 3, 10), 10, 6, 60), { now: NOW });
      t.eq([young.today.normal, young.today.dir, young.week.dir], [null, null, null], 'a new player: nothing to compare with, so no colour');
      t.eq(DashProgress.build([], { now: NOW }), null, 'no events: nothing drawn');
    },
  },
  {
    name: 'dashboard progress: the weeks show better and worse per number, and the reading says it in words',
    async run(t) {
      // winning more often every week (2, 4, 6, 8 of 10), with less help; a week without play in between is a row too
      const ev = [[5, 2, true], [4, 4, true], [2, 6, false], [1, 8, false]].flatMap(([w, wins, help]) =>
        tries(at(w, 1, 10), 10, wins, 60, help ? { h: 1 } : {}));
      const p = DashProgress.build(ev.sort((a, b) => a.t - b.t), { now: NOW });
      t.eq(p.weeks.map(w => w.full.n), [0, 10, 10, 0, 10, 10], 'every week from the first one, newest first');
      const last = p.weeks[1];
      t.eq([cellOf(last, 'chance').val, cellOf(last, 'chance').dir, cellOf(last, 'chance').tone], [.8, 'up', 'good'], 'winning more often: up and good');
      t.eq([cellOf(last, 'stuck').dir, cellOf(last, 'stuck').tone], ['down', 'good'], 'stuck less often: down, and that is good');
      t.eq([cellOf(last, 'help').dir, cellOf(last, 'help').tone], ['down', 'good'], 'less help: down and good');
      t.eq(cellOf(last, 'chance').over, 4, 'normal comes from the weeks with play: the week without play is skipped');
      t.eq(Math.round(cellOf(last, 'chance').normal * 100), 50, 'one normal for every row: the average of all four played weeks');
      t.eq([cellOf(p.weeks[5], 'chance').dir, cellOf(p.weeks[5], 'chance').tone], ['down', 'bad'], 'the first week stands next to that same average');
      t.eq(cellOf(last, 'sec').over, 3, 'a first week that began on Tuesday is no normal for play time');
      t.eq([cellOf(p.weeks[5], 'sec').val, cellOf(p.weeks[5], 'sec').dir, p.lateStart], [600, null, true], 'and that short first week is not "lower" than whole weeks: no colour');
      t.eq([cellOf(p.weeks[3], 'sec').val, cellOf(p.weeks[3], 'sec').dir], [null, null], 'a week without play has no numbers: never a red 0:00');
      t.eq([cellOf(p.weeks[0], 'sec').val, cellOf(p.weeks[0], 'sec').dir], [0, 'down'], 'the running week does: nothing played yet where 10 minutes is normal');
      // tries without a known time (dur 0) are no week and no day of 0 minutes
      const blind = DashProgress.build([...[6, 5, 4].flatMap(w => tries(at(w, 0, 10), 10, 6, 0)), ...[3, 2, 1].flatMap(w => tries(at(w, 0, 10), 10, 6, 60))].sort((a, b) => a.t - b.t), { now: NOW });
      t.eq([blind.normal.sec.full, blind.normal.sec.over, blind.today.normal, blind.today.over], [600, 3, 600, 3], 'weeks and days without a known time do not pull normal down');
      t.eq(cellOf(p.weeks[0], 'chance').val, null, 'no tries this week: no share, never 0%');
      const read = Object.fromEntries(p.reading.lines.map(l => [l.id, [l.dir, l.tone]]));
      t.eq(read.chance, ['up', 'good'], 'the reading: wins more often');
      t.eq(read.help, ['down', 'good'], 'the reading: uses less help');
      t.eq(read.sec, ['down', 'bad'], 'the reading: plays less this week than normal');
      const one = DashProgress.build(tries(at(1, 1, 10), 10, 5, 60), { now: NOW });
      t.eq([cellOf(one.weeks[1], 'chance').normal, cellOf(one.weeks[1], 'chance').dir], [null, null], 'no normal from fewer than 2 weeks: no colour');
      const few = DashProgress.build(tries(at(1, 1, 10), 4, 4, 60), { now: NOW });
      t.eq(cellOf(few.weeks[1], 'chance').val, null, 'under 5 tries in a week: no share that looks like a fact');
    },
  },
  {
    name: 'dashboard progress: normal is the average of all weeks and all play days so far, not only the last few',
    async run(t) {
      // ten weeks of 10 minutes on Monday morning, then four of 30 minutes: "the last 4 weeks" would say 30 minutes is normal
      const week = (w, n) => tries(at(w, 0, 10), n, Math.round(n * .6), 60);
      const old = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5].flatMap(w => week(w, 10)), late = [4, 3, 2, 1].flatMap(w => week(w, 30));
      const p = DashProgress.build([...old, ...late, ...week(0, 30)].sort((a, b) => a.t - b.t), { now: NOW });
      const all = (10 * 600 + 4 * 1800) / 14;
      t.eq(Math.round(p.week.normal), Math.round(all), 'this week: next to the average of all 14 weeks before');
      t.eq([p.week.over, p.week.dir], [14, 'up'], '30 minutes where the average of all weeks is under 16: higher');
      t.eq([p.normal.sec.over, Math.round(p.normal.sec.full)], [14, Math.round(all)], 'the line in the graph is that same average');
      t.eq(p.weeks.length, 12, 'the table keeps its 12 rows');
      t.eq([cellOf(p.weeks[1], 'sec').dir, cellOf(p.weeks[11], 'sec').dir], ['up', 'down'], 'a late week is above it, an early week under it');
      t.eq(p.weeks.every(w => w.current || cellOf(w, 'sec').normal === p.normal.sec.full), true, 'the running week is not part of normal, and every row has the same one');
      // today: every earlier play day counts, also those of 3 months ago and the Monday of this week
      t.eq([p.today.over, Math.round(p.today.normal)], [15, (10 * 600 + 5 * 1800) / 15], 'today: the average of all 15 play days, at this time of day');
      // the reading lays the last two full weeks next to all the weeks before them
      const q = DashProgress.build([...[9, 8, 7, 6, 5, 4, 3].flatMap(w => tries(at(w, 0, 10), 10, 3, 60)), ...[2, 1].flatMap(w => tries(at(w, 0, 10), 10, 8, 60))].sort((a, b) => a.t - b.t), { now: NOW });
      const line = q.reading.lines.find(l => l.id === 'chance');
      t.eq([line.dir, line.val, Math.round(line.normal * 100)], ['up', .8, 30], 'wins more often: 80% in the last two weeks, 30% in all seven before');
    },
  },
  {
    name: 'dashboard progress: the page shows the colour with an arrow or a word, and the totals behind their button',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      let n = 0;
      const rec = e => ['-e' + String(++n).padStart(4, '0'), { v: '2.03', dev: 'android', ses: 's1', ...e }];
      // three earlier weeks, winning more often each week; this week the same days, and three times as much this morning
      const ev = [[3, 2], [2, 5], [1, 8], [0, 8]].flatMap(([w, wins]) => [0, 1, 2, 3].filter(d => w || d < 3).flatMap(d => tries(at(w, d, 10), 10, wins, 60)))
        .concat(tries(at(0, 3, 10), 30, 20, 60)).sort((a, b) => a.t - b.t).map(rec);
      const db = new FakeDB({ plays: { pA: Object.fromEntries(ev) }, scores: { pA: { name: 'Speler A', level: 130, t: NOW } } });
      for (const [width, scheme] of [[1400, 'light'], [392, 'dark']]) {
        const ctx = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: scheme });
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.clock.setFixedTime(new Date(NOW));   // the page's clock stands on that Thursday at 15:00
        try {
          await p.goto(site.url + 'dash/#pA');
          await p.waitForFunction(() => document.querySelector('#progress .pg-tbl'));
          const tops = await p.evaluate(() => [...document.querySelectorAll('#progress .pg-top')].map(c => [c.querySelector('.lbl').textContent, (c.querySelector('.pg-mark') || {}).textContent, c.className.match(/pg-is-\w+/)[0]]));
          t.eq(tops, [['Vandaag gespeeld', '▲ hoger dan normaal', 'pg-is-good'], ['Deze week', '▲ hoger dan normaal', 'pg-is-good'], ['Vorige week', 'normaal', 'pg-is-same']], `${width}: both cards say it in words, with the colour`);
          const coloured = await p.evaluate(() => [...document.querySelectorAll('.pg-tbl td.pg-good, .pg-tbl td.pg-bad')].map(td => !!td.querySelector('.pg-arrow') && /[▲▼]/.test(td.textContent)));
          t.ok(coloured.length >= 3 && coloured.every(Boolean), `${width}: every coloured cell has its arrow`, coloured);
          t.ok(/Wint vaker/.test(await p.innerText('.pg-read')), `${width}: the reading in words`, await p.innerText('.pg-read'));
          t.ok(/gemiddelde van alle 3 weken tot nu/.test(await p.innerText('.pg-top:last-child')) && /Normaal is het gemiddelde van alle weken waarin gespeeld is, sinds \d+ \w+ 2026/.test(await p.innerText('.pg-key')), `${width}: the page says what normal is`);
          // the two small graphs: a bar per week, the average as a line, the running week striped, a colour never without its arrow
          const g = await p.evaluate(() => [...document.querySelectorAll('#progress .pg-chart')].map(c => {
            const plot = c.querySelector('.pg-plot').getBoundingClientRect(), avg = c.querySelector('.pg-avg'), bars = [...c.querySelectorAll('.pg-bar')];
            return { id: c.dataset.chart, cols: c.querySelectorAll('.pg-col').length, bars: bars.length, avg: !!avg && avg.getBoundingClientRect().top > plot.top && avg.getBoundingClientRect().top < plot.bottom,
              said: /gemiddelde week/.test(c.querySelector('figcaption').textContent), heard: c.querySelector('.pg-plot').getAttribute('aria-label'),
              now: getComputedStyle(c.querySelector('.pg-col-now .pg-bar')).backgroundImage !== 'none' && getComputedStyle(bars[0]).backgroundImage === 'none',
              arrows: bars.filter(b => /pg-(good|bad)/.test(b.className)).map(b => /[▲▼]/.test(b.textContent)), high: bars.map(b => Math.round(b.getBoundingClientRect().height)),
              inside: bars.every(b => b.getBoundingClientRect().top >= plot.top - 1), wide: bars.every(b => b.getBoundingClientRect().width >= 12),
              label: c.querySelector('.pg-x').getBoundingClientRect().right <= innerWidth && [...c.querySelectorAll('.pg-x span')].every(s => s.scrollWidth <= s.clientWidth + 1) };
          }));
          t.eq(g.map(c => [c.id, c.cols, c.bars, c.avg, c.said, c.now, c.inside, c.wide, c.label]), [['sec', 4, 4, true, true, true, true, true, true], ['chance', 4, 4, true, true, true, true, true, true]], `${width}: two graphs, a bar per week, the average line inside, the running week striped, all readable`);
          t.ok(g.every(c => c.arrows.length >= 1 && c.arrows.every(Boolean)), `${width}: every coloured bar has its arrow`, g.map(c => c.arrows));
          t.ok(g[1].high[0] < g[1].high[1] && g[1].high[1] < g[1].high[2], `${width}: winning more often every week: the bars grow`, g[1].high);
          t.ok(/Speeltijd per week\. week van 23 nov.*deze week tot nu: .*Gemiddelde week: /.test(g[0].heard), `${width}: a screen reader gets the numbers of the graph`, g[0].heard);
          t.ok(await p.isVisible('.pg-col-now .pg-sofar'), `${width}: the running week shows what is normal by now`);
          t.eq(await p.locator('.pg-chart-key span').count(), 3, `${width}: the key under the graphs names the line, the stripes and the mark`);
          t.ok(!(await p.isVisible('#kpiGrid')), `${width}: the totals are out of the way`);
          const btn = await p.locator('#kpiAll > summary').boundingBox();
          t.ok(btn.height >= 50, `${width}: "Alle totalen" is a real button (${btn.height} px high)`);
          await p.click('#kpiAll > summary');
          t.ok(/Totaal gespeeld/.test(await p.innerText('#kpiGrid')), `${width}: a press shows them`);
          t.eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width}: the page is not wider than the screen`);
          t.eq(errs, [], `${width}: no dashboard errors`);
        } finally { await ctx.close(); }
      }
      site.close();
    },
  },
  {
    name: 'dashboard ranking: today and this week next to each player, above or below their own normal and by how much',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const text = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const weeks = n => [3, 2, 1].flatMap(w => tries(at(w, 3, 10), n, 5, 60));   // three earlier Thursdays of n minutes
      const say = ev => { const b = DashProgress.brief(ev.sort((a, b) => a.t - b.t), { now: NOW }); return [text(b.today), text(b.week)]; };
      const lastly = (ev, now = NOW) => text(DashProgress.brief(ev.sort((a, b) => a.t - b.t), { now }).last), monday = at(-1, 0, 0) + 12 * 60e3;   // a new week, 12 minutes old
      t.eq(lastly([...weeks(10), ...tries(at(0, 3, 10), 35, 20, 60)], monday), '▲ 17 min meer 35 min gespeeld', 'Monday 00:12: this week is empty, last week still stands there (next to the same normal as in the table)');
      t.eq(lastly(weeks(80), monday), 'niet gespeeld', 'a last week without play says so');
      t.eq(lastly(tries(at(0, 3, 10), 10, 5, 60)), '–', 'a new player has no last week');
      t.eq(say([...weeks(10), ...tries(at(0, 3, 10), 35, 20, 60)]), ['▲ 25 min meer 35 min gespeeld', '▲ 25 min meer 35 min gespeeld'], 'more than normal, and how much');
      t.eq(say(weeks(80)), ['▼ 1u 20m minder 0 min gespeeld', '▼ 1u 20m minder 0 min gespeeld'], 'nothing yet: the whole normal less');
      t.eq(say([...weeks(10), ...tries(at(0, 3, 10), 11, 5, 60)]), ['1 min meer 11 min gespeeld', '1 min meer 11 min gespeeld'], 'close to normal: no arrow, still how much');
      t.eq(say([...weeks(10), ...tries(at(0, 3, 10), 10, 5, 60)])[0], 'normaal 10 min gespeeld', 'exactly normal');
      t.eq(say(tries(at(0, 3, 10), 10, 5, 60)), ['te weinig dagen 10 min gespeeld', 'te weinig weken 10 min gespeeld'], 'a new player: no made-up normal');
      t.eq(DashProgress.brief([], { now: NOW }), { today: '–', week: '–', last: '–' }, 'no events at all');

      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const rec = list => Object.fromEntries(list.sort((a, b) => a.t - b.t).map((e, i) => ['-e' + String(i).padStart(4, '0'), { v: '2.03', dev: 'android', ses: 's1', ...e }]));
      const db = new FakeDB({ plays: { pA: rec([...weeks(10), ...tries(at(0, 3, 10), 35, 20, 60)]), pB: rec(weeks(80)) },
        scores: { pA: { name: 'Speler A', level: 130, t: NOW }, pB: { name: 'Speler B met een lange naam', level: 90, t: NOW } } });
      // Speler B played the higher levels, so Speler B stands first
      for (const [width, scheme, columns] of [[2300, 'light', true], [1920, 'dark', false], [1400, 'light', false], [360, 'dark', false]]) {
        const ctx = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: scheme });
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.clock.setFixedTime(new Date(NOW));
        try {
          await p.goto(site.url + 'dash/#pA');
          await p.waitForFunction(() => document.querySelectorAll('#ranking .pg-diff').length === 6 && document.querySelector('#ranking .pg-bad'));
          await p.addStyleTag({ content: '#ranking .pg-diff { letter-spacing: .09em }' });   // wider letters, as on Linux and some phones: the full check of 1.0.28 was red on it
          const got = await p.evaluate(() => {
            const box = document.querySelector('#ranking'), wide = box.getBoundingClientRect();
            const rows = [...box.querySelectorAll('tbody tr')].map(r => [...r.querySelectorAll('.ranking-play')]);
            return { said: rows.map(r => r.map(c => c.querySelector('.pg-diff').textContent)), tones: rows.map(r => /pg-(good|bad)/.exec(r[0].innerHTML)[1]),
              columns: getComputedStyle(box.querySelector('th.ranking-play')).display !== 'none',
              fits: box.scrollWidth <= box.clientWidth && [...box.querySelectorAll('.pg-diff')].every(b => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().right <= wide.right),
              page: document.documentElement.scrollWidth <= innerWidth };
          });
          t.eq(got, { said: [['▼ 1u 20m minder', '▼ 1u 20m minder', 'normaal'], ['▲ 25 min meer', '▲ 25 min meer', 'normaal']], tones: ['bad', 'good'], columns, fits: true, page: true }, `${width}: the ranking`);
          t.eq(errs, [], `${width}: no dashboard errors`);
        } finally { await ctx.close(); }
      }
      site.close();
    },
  },
  {
    name: 'dashboard progress: the week buttons change the rows and the bars, never what is normal, and the choice stays',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      let n = 0;
      const log = list => Object.fromEntries(list.sort((a, b) => a.t - b.t).map(e => ['-e' + String(++n).padStart(4, '0'), { v: '2.03', dev: 'android', ses: 's1', ...e }]));
      // 30 weeks: the first ones much longer than the last ones, so an average of only the weeks shown would be another number
      const weeks = (from, dur) => Array.from({ length: from + 1 }, (_, w) => tries(at(w, 0, 10), 10, 6, dur(w))).flat();
      const db = new FakeDB({ plays: { pA: log(weeks(29, w => w > 12 ? 600 : 60)), pB: log(weeks(2, () => 60)) }, scores: { pA: { name: 'Speler A', level: 130, t: NOW }, pB: { name: 'Speler B', level: 20, t: NOW } } });
      await Promise.all([1400, 320].map(async width => {   // (both widths at the same time)
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 500 });
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.clock.setFixedTime(new Date(NOW));
        const ready = () => p.waitForFunction(() => document.querySelector('#progress .pg-tbl'));
        const button = w => p.getByRole('group', { name: 'Weken van Verloop per week' }).getByRole('button', { name: w + ' weken', exact: true });
        const press = w => width < 500 ? button(w).tap() : button(w).click();
        const state = () => p.evaluate(() => { const q = s => [...document.querySelectorAll('#progress ' + s)], key = document.querySelector('#progress .pg-key').textContent; return {
          on: q('[aria-pressed="true"]').map(b => b.textContent).join(), rows: q('.pg-tbl tbody tr').length, bars: q('.pg-chart').map(c => c.querySelectorAll('.pg-bar').length), says: (key.match(/De laatste \d+ weken staan er; normaal telt ook de weken daarvoor|Er zijn pas \d+ weken/) || [''])[0] }; });
        const normal = () => p.evaluate(() => [...document.querySelectorAll('#progress .pg-avg-key b, #progress .pg-top, #progress .pg-read, #progress .pg-read-none, #progress .pg-tbl tbody tr:nth-child(-n+4)')].map(e => e.textContent));
        const is = (on, rows, says = `De laatste ${rows} weken staan er; normaal telt ook de weken daarvoor`) => ({ on: String(on), rows, bars: [rows, rows], says });
        // the dates under the bars do not run into each other, no bar is lost, nothing makes the page wide
        const fits = () => p.evaluate(() => ({ wide: document.documentElement.scrollWidth, bars: [...document.querySelectorAll('#progress .pg-chart .pg-bar')].every(b => b.getBoundingClientRect().width >= 6),
          dates: [...document.querySelectorAll('#progress .pg-x')].map(x => { const r = [...x.children].filter(s => s.textContent).map(s => { const g = document.createRange(); g.selectNodeContents(s); return g.getBoundingClientRect(); }); return r.length >= 4 && r.length <= 12 && r.every((b, i) => !i || b.left >= r[i - 1].right); }) }));
        try {
          await p.goto(site.url + 'dash/#pA'); await ready();
          t.eq(await state(), is(12, 12), `${width}: 12 weeks at the start`);
          const was = await normal();
          t.ok(was.includes('1u 02m'), `${width}: the average week is that of all 29 weeks before, not of the 12 on the page`, was);
          for (const [w, rows, says] of [[4, 4], [8, 8], ['alle', 30, '']]) {
            await press(w);
            t.eq(await state(), is(w, rows, says), `${width}: ${w} weeks: so many rows and bars`);
            t.eq(await normal(), was, `${width}: ${w} weeks: the average week, the reading, the cards above and the newest rows stay what they were`);
            t.eq(await fits(), { wide: width, bars: true, dates: [true, true] }, `${width}: ${w} weeks fit`);
          }
          t.ok(/geen pijlen, boven of onder de streep is hoger of lager/.test(await p.innerText('.pg-chart-key')), `${width}: so many bars have no arrow, and the key says how to read them`);
          await button('alle').focus(); await p.evaluate(() => render());
          t.eq([(await state()).on, await p.evaluate(() => document.activeElement.getAttribute('aria-label'))], ['alle', 'alle weken'], `${width}: new events keep the choice, and the focus on its button`);
          await p.reload(); await ready();
          t.eq(await state(), is('alle', 30, ''), `${width}: remembered after opening the page again`);
          await press(8); await p.evaluate(() => selectPlayer('pB'));
          await p.waitForFunction(() => document.querySelectorAll('#progress .pg-tbl tbody tr').length === 3);
          t.eq(await state(), is(8, 3, 'Er zijn pas 3 weken'), `${width}: a player of 3 weeks: it says why there are no more`);
          t.eq(errs, [], `${width}: no dashboard errors`);
        } finally { await ctx.close(); }
      }));
      site.close();
    },
  },
];
