'use strict';
/* The average play time per day on the page of one player (the owner, 2026-12-29: "I want a line graph that shows me average
   playtime a day. On my volgen dashboard"). site/dash/playtime.js; made-up players only. */
const path = require('path');
const DashPlaytime = require('../site/dash/playtime.js');

const NOW = Date.UTC(2026, 11, 17, 14);   // three in the afternoon in the Netherlands: the dashboards count in Dutch days, whatever the clock of the machine says
const at = (back, hour = 10) => Date.UTC(2026, 11, 17 - back, hour - 1);   // so many days back, Dutch time
const end = (t, dur, more = {}) => ({ k: 'end', t, r: 'win', lv: 5, at: 1, dur, st: 3, ...more });
const noTime = e => e.k === 'end' && !e.dur && !e.tp;
const build = (all, mine) => DashPlaytime.build(all, mine, { now: NOW, noTime });
const day = (p, back) => p.days[p.days.length - 1 - back];

module.exports = [
  {
    name: 'dashboard play time: a day is the average of who played, and today does not count in the period',
    async run(t) {
      const a = [end(at(2), 600), end(at(2, 20), 600), end(at(1), 300), end(at(0), 6000)], b = [end(at(2), 600)], c = [{ k: 'open', t: at(2) }];
      const p = build([a, b, c], a);
      t.eq(p.days.length, 30, 'thirty days');
      t.eq([day(p, 2).avg, day(p, 2).players], [900, 2], '20 and 10 minutes: 15 on average; who only opened the game does not count');
      t.eq([day(p, 1).avg, day(p, 1).players], [300, 1], 'the next day one player');
      t.eq([day(p, 3).avg, day(p, 3).players], [null, 0], 'nobody played: no average, not 0');
      t.eq([day(p, 0).today, day(p, 0).avg, day(p, 1).today], [true, 6000, false], 'today is there and marked');
      t.eq([p.avg, p.over], [600, 2], 'the period: the two whole days with play, without today');
      const none = build([], []);
      t.eq([none.avg, none.over, none.days.every(d => d.avg === null && d.mine === null)], [null, 0, true], 'no play at all: no made-up number');
    },
  },
  {
    name: 'dashboard play time: unknown times are no 0 minutes, and the chosen player has 0 only from the first day on',
    async run(t) {
      const a = [end(at(5), 600)], b = [end(at(5), 0), end(at(4), 0), end(at(3), 0), end(at(3), 240)];
      const p = build([a, b], b);
      t.eq([day(p, 5).avg, day(p, 5).players], [600, 1], 'a player with only an unknown time does not pull the average down');
      t.eq(day(p, 4).avg, null, 'only unknown times: no average');
      t.eq([day(p, 6).mine, day(p, 5).mine, day(p, 3).mine, day(p, 2).mine], [null, null, 240, 0], 'before the first day and unknown: a gap; a day without play: 0');
      const old = build([], [end(at(60), 600)]);
      t.eq(old.days.every(d => d.mine === 0), true, 'someone who played before the period and not since: 0 every day');
      // midnight in the Netherlands (winter: 23:00 UTC, summer: 22:00)
      const edge = build([[end(Date.UTC(2026, 11, 15, 22, 59), 60), end(Date.UTC(2026, 11, 15, 23, 1), 120)]], []);
      t.eq([day(edge, 2).avg, day(edge, 1).avg], [60, 120], 'a day ends at midnight');
      const spring = DashPlaytime.build([[end(Date.UTC(2026, 2, 28, 11), 60), end(Date.UTC(2026, 2, 29, 22, 30), 120)]], [], { now: Date.UTC(2026, 3, 2, 10), noTime });
      t.eq([spring.days[24].avg, spring.days[25].avg, spring.days[26].avg], [60, null, 120], 'the night the clock moves takes no day away');
    },
  },
  {
    name: 'dashboard play time: the words of a day say why there is no number, and never contradict each other',
    async run(t) {
      const say = (all, mine, back) => DashPlaytime.dayText(day(build(all, mine), back), 'Speler A').replace(/^[^:]+: /, '');
      const unknown = [end(at(9), 60), end(at(3), 0)];
      t.eq(say([unknown], unknown, 3), 'wel gespeeld, tijd onbekend · Speler A: wel gespeeld, tijd onbekend', 'only unknown times: somebody did play');
      t.eq(say([unknown, [end(at(3), 600)]], unknown, 3), 'gemiddeld 10 min, 1 speler, en 1 met onbekende tijd · Speler A: wel gespeeld, tijd onbekend', 'one known and one unknown time: both players are named');
      const outside = [end(at(3), 1200), end(at(2), 0)];
      t.eq(say([], outside, 3), 'niemand gespeeld · Speler A: 20 min', 'the chosen player is not in the ranking and played alone');
      t.eq(say([], outside, 2), 'niemand gespeeld · Speler A: wel gespeeld, tijd onbekend', 'the same with an unknown time');
      t.eq(say([], outside, 1), 'niemand gespeeld · Speler A: 0 min', 'nobody at all');
      t.eq(say([[end(at(5), 600)]], outside, 5), 'gemiddeld 10 min, 1 speler · Speler A: nog niet begonnen', 'before the first day of the player nothing is unknown');
      t.eq(say([], [], 5), 'niemand gespeeld · Speler A: nog niet begonnen', 'a player without any events');
    },
  },
  {
    name: 'dashboard play time: the words above the graph are true for a short period, for few days of play and for none',
    async run(t) {
      const say = (all, days) => { const w = DashPlaytime.words(DashPlaytime.build(all, [], { now: NOW, noTime, days })); return [w.head.replace(/<[^>]+>/g, ''), w.note]; };
      const each = n => [Array.from({ length: n }, (_, i) => end(at(i), 600))];
      t.eq(say(each(40), 7), ['Gemiddeld 10 min per speler per dag', 'Laatste 7 dagen, vandaag telt nog niet mee'], 'play on every day');
      t.eq(say([[end(at(1), 600), end(at(3), 1200), end(at(9), 6000)]], 7), ['Gemiddeld 15 min per speler per dag', 'Laatste 7 dagen, vandaag telt nog niet mee · 2 dagen met speeltijd'], 'few days: how many; a day before the period does not count');
      t.eq(say([[end(at(2), 600)]], 14), ['Gemiddeld 10 min per speler per dag', 'Laatste 14 dagen, vandaag telt nog niet mee · 1 dag met speeltijd'], 'one day');
      for (const [all, what] of [[[], 'nobody ever'], [[[end(at(20), 600)]], 'only longer ago'], [[[end(at(0), 600)]], 'only today'], [[[end(at(2), 0)]], 'only unknown times']])
        t.eq(say(all, 7), ['Geen hele dag met bekende speeltijd in deze periode', 'Laatste 7 dagen, vandaag telt nog niet mee'], what + ': no number');
    },
  },
  {
    name: 'dashboard play time: the period buttons change the graph and the words, and the choice stays',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      let n = 0;
      // 10 minutes a day in the last week, 20 before it, 40 longer than 30 days ago
      const plays = Object.fromEntries(['pA', 'pB'].map(id => [id, Object.fromEntries(Array.from({ length: 100 }, (_, i) =>
        ['-e' + String(++n).padStart(4, '0'), { v: '2.03', dev: 'android', ses: 's1', ...end(at(99 - i), 99 - i < 7 ? 600 : 99 - i < 30 ? 1200 : 2400) }]))]));
      const db = new FakeDB({ plays, scores: { pA: { name: 'Speler A', level: 30, t: NOW }, pB: { name: 'Speler B', level: 20, t: NOW } } });
      for (const width of [1400, 320]) {
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 500 });
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.clock.setFixedTime(new Date(NOW));
        const ready = () => p.waitForFunction(() => /per speler per dag/.test((document.querySelector('.pt-head') || {}).textContent) && document.querySelector('.pt-plot svg'));
        const button = days => p.getByRole('group', { name: 'Periode van Speeltijd per dag' }).getByRole('button', { name: days + ' dagen', exact: true });
        const press = days => width < 500 ? button(days).tap() : button(days).click();
        const state = () => p.evaluate(() => ({ on: [...document.querySelectorAll('.pt-card [aria-pressed="true"]')].map(b => b.textContent).join(), head: document.querySelector('.pt-head').textContent,
          note: document.querySelector('.pt-note').textContent, points: document.querySelector('.pt-plot polyline.pt-avg:not(.pt-now)').getAttribute('points').split(' ').length }));
        const is = (days, min) => ({ on: String(days), head: `Gemiddeld ${min} min per speler per dag`, note: `Laatste ${days} dagen, vandaag telt nog niet mee`, points: days - 1 });
        // the dates under the graph do not touch each other, and nothing makes the page wide
        const fits = days => p.evaluate(days => {
          for (const e of document.querySelectorAll('.pt-plot .axis text')) e.style.fontFamily = '"Courier New", "Liberation Mono", monospace';   // letters as wide as on a phone or on Linux, on every machine
          const r = [...document.querySelectorAll('.pt-plot .axis text[y="184"]')].map(e => { const b = e.getBoundingClientRect(); return { left: b.left, right: b.right, text: e.textContent }; }).sort((a, b) => a.left - b.left);
          const now = new Date(), first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
          const plot = document.querySelector('.pt-plot').getBoundingClientRect();
          return { dates: r.length > 2 && r[0].left >= plot.left, first: r[0].text === first, apart: r.every((b, i) => !i || b.left - r[i - 1].right >= 4), wide: document.documentElement.scrollWidth };
        }, days);
        try {
          await p.goto(site.url + 'dash/#pA'); await ready();
          t.eq(await state(), is(30, 18), `${width}: 30 days at the start`);
          const sizes = await p.locator('#playtime .period-row .chip').evaluateAll(l => l.map(b => { const r = b.getBoundingClientRect(); return [r.height >= 44 && r.width >= 44, getComputedStyle(b).fontSize, r.top === l[0].getBoundingClientRect().top]; }));
          t.eq(sizes, Array(4).fill([true, '15px', true]), `${width}: four big buttons in one row`);
          t.ok((await p.locator('#playtime .period-row').boundingBox()).height < 50, `${width}: with the word behind them`);
          t.eq(await fits(30), { dates: true, first: true, apart: true, wide: width }, `${width}: 30 days fit, with the first date`);
          for (const [days, min] of [[14, 15], [90, 33], [7, 10]]) {
            await press(days);
            t.eq(await state(), is(days, min), `${width}: ${days} days, at once`);
            t.eq(await fits(days), { dates: true, first: true, apart: true, wide: width }, `${width}: ${days} days fit, with the first date`);
            if (days === 90) {   // a finger on the narrow graph: the day under it is read, a day far back and one near today
              await p.locator('.pt-plot svg').scrollIntoViewIfNeeded();
              const b = await p.locator('.pt-plot svg').boundingBox();
              for (const [back, text] of [[60, 'gemiddeld 40 min, 2 spelers · Speler A: 40 min'], [20, 'gemiddeld 20 min, 2 spelers · Speler A: 20 min'], [3, 'gemiddeld 10 min, 2 spelers · Speler A: 10 min']]) {
                const x = b.x + 34 + (b.width - 44) * (89 - back) / 89;
                if (width < 500) await p.touchscreen.tap(x, b.y + 90); else await p.mouse.move(x, b.y + 90);
                const day = await p.evaluate(back => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() - back).toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' }); }, back);
                t.eq(await p.innerText('.pt-read'), `${day}: ${text}`, `${width}: 90 days, the day ${back} days ago is read exactly`);
              }
            }
          }
          const focus = () => p.evaluate(() => document.activeElement.getAttribute('aria-label'));
          await button(7).focus(); await p.evaluate(() => render());
          t.eq([await state(), await focus()], [is(7, 10), '7 dagen'], `${width}: new events keep the period, and the focus on its button`);
          await p.evaluate(() => selectPlayer('pB'));
          await p.waitForFunction(() => /dunne lijn: Speler B/.test(document.querySelector('.pt-key').textContent));
          t.eq(await state(), is(7, 10), `${width}: another player, the same period`);
          await p.reload(); await ready();
          t.eq(await state(), is(7, 10), `${width}: remembered after opening the page again`);
          await p.evaluate(() => localStorage.setItem('dash.playtimeDays', '12')); await p.reload(); await ready();
          t.eq(await state(), is(30, 18), `${width}: a period that does not exist is the start again`);
          // the control by itself, as another card would use it
          t.eq(await p.evaluate(() => {
            const el = document.body.appendChild(document.createElement('div')), got = [];
            const show = () => DashPeriod.show(el, { key: 'dash.testDays', periods: [1, 5], start: 5, label: 'Proef', onChange: d => got.push(d) });
            const first = show(); el.querySelector('[data-period="1"]').click(); el.querySelector('[data-period="1"]').click();
            return [first, show(), got, el.querySelectorAll('button').length, localStorage.getItem('dash.testDays')];
          }), [5, 1, [1], 2, '1'], `${width}: other periods, another key, one call for a change`);
          t.eq(errs, [], `${width}: no dashboard errors`);
        } finally { await ctx.close(); }
      }
      site.close();
    },
  },
  {
    name: 'dashboard play time: the card draws both lines, reads a day on a tap, and counts the players of the ranking',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      let n = 0;
      const recs = ev => Object.fromEntries(ev.map(e => ['-e' + String(++n).padStart(4, '0'), { v: '2.03', dev: 'android', ses: 's1', ...e }]));
      const pA = [], pB = [];
      for (let i = 29; i >= 0; i--) { if (i !== 12) pA.push(end(at(i), 600 + i * 20)); if (i !== 12 && i % 3) pB.push(end(at(i), 1200)); }
      const plays = { pA: recs(pA), pB: recs(pB), pX: recs([end(at(1), 36000)]), 'test-1': recs([end(at(1), 36000)]) };
      const db = new FakeDB({ plays, scores: { pA: { name: 'Speler <A>', level: 30, t: NOW }, pB: { name: 'Speler B', level: 20, t: NOW }, 'test-1': { name: 'Proef', level: 9, t: NOW } } });
      for (const [width, scheme] of [[1600, 'light'], [1400, 'light'], [392, 'dark']]) {
        const ctx = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: scheme, hasTouch: width < 500 });
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
        await p.clock.setFixedTime(new Date(NOW));
        try {
          await p.goto(site.url + 'dash/#pA');
          await p.waitForFunction(() => /per speler per dag/.test((document.querySelector('.pt-head') || {}).textContent) && document.querySelector('.pt-plot svg'));
          t.eq(await p.innerText('#ptTitle'), 'Speeltijd per dag', `${width}: the card`);
          t.ok(/^Gemiddeld \d+ min per speler per dag$/.test(await p.innerText('.pt-head')), `${width}: the average in words`, await p.innerText('.pt-card'));
          t.eq(await p.innerText('.pt-note'), 'Laatste 30 dagen, vandaag telt nog niet mee · 28 dagen met speeltijd', `${width}: over which days`);
          const [head, btn, feed, other] = await p.evaluate(() => ['.pt-head', '.pt-card .card-ctrl', '.feed-card', innerWidth >= 1560 ? '.shop-card' : '.game-watch'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width }; }));
          if (width < 500) t.ok(head.top >= btn.bottom, `${width}: the words do not run under the buttons of the card`, { head, btn });
          else t.ok(Math.abs(feed.top - other.top) < 2, `${width}: the card does not part the cards that stand side by side`, { feed, other });
          const key = await p.innerText('.pt-key');
          t.ok(/dikke lijn: gemiddelde van wie die dag speelde/.test(key) && /dunne lijn: Speler <A>/.test(key) && /vandaag, nog bezig/.test(key), `${width}: both lines have a name, as text`, key);
          t.eq(await p.evaluate(() => ['.pt-avg:not(.pt-now)', '.pt-mine:not(.pt-now)', '.pt-avg.pt-now'].map(s => document.querySelectorAll('.pt-plot polyline' + s).length)), [2, 1, 1], `${width}: a gap in the average where nobody played, none for the player, dashes to today`);
          const box = await p.locator('.pt-plot svg').boundingBox();
          const px = back => box.x + 34 + (box.width - 44) * (29 - back) / 29;
          const press = async back => { if (width < 500) await p.touchscreen.tap(px(back), box.y + 90); else await p.mouse.move(px(back), box.y + 90); return p.innerText('.pt-read'); };
          await p.locator('.pt-plot svg').scrollIntoViewIfNeeded(); Object.assign(box, await p.locator('.pt-plot svg').boundingBox());
          t.eq(await press(1), 'wo 16 dec: gemiddeld 210 min, 3 spelers · Speler <A>: 10 min', `${width}: a day is read exactly; who has no name (10 hours that day) counts, test players do not`);
          t.eq(await press(12), 'za 5 dec: niemand gespeeld · Speler <A>: 0 min', `${width}: the day nobody played`);
          t.ok(/^vandaag, nog bezig: /.test(await press(0)), `${width}: today says that it is not over`);
          await p.evaluate(() => render());
          t.ok(/^vandaag, nog bezig: /.test(await p.innerText('.pt-read')), `${width}: the day stays when new events draw the page again`);
          await p.setViewportSize({ width: 320, height: 800 });
          await p.waitForFunction(() => document.querySelector('.pt-plot svg').getBoundingClientRect().width <= 320, null, { timeout: 5000 }).catch(() => { });
          t.eq(await p.evaluate(() => [document.documentElement.scrollWidth, Math.round(document.querySelector('.pt-plot svg').getBoundingClientRect().width - document.querySelector('.pt-plot').clientWidth)]), [320, 0], `${width}: a screen that gets smaller takes the graph along`);
          t.eq(errs, [], `${width}: no dashboard errors`);
        } finally { await ctx.close(); }
      }
      site.close();
    },
  },
];
