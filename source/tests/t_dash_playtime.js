'use strict';
/* The average play time per day on the page of one player (the owner, 2026-12-29: "I want a line graph that shows me average
   playtime a day. On my volgen dashboard"). site/dash/playtime.js; made-up players only. */
const path = require('path');
const DashPlaytime = require('../site/dash/playtime.js');

const NOW = new Date(2026, 11, 17, 15, 0, 0).getTime();
const at = (back, hour = 10) => new Date(2026, 11, 17 - back, hour).getTime();   // so many days back, in the clock of this machine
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
      // midnight in the clock of the device
      const edge = build([[end(new Date(2026, 11, 15, 23, 59).getTime(), 60), end(new Date(2026, 11, 16, 0, 1).getTime(), 120)]], []);
      t.eq([day(edge, 2).avg, day(edge, 1).avg], [60, 120], 'a day ends at midnight');
      const spring = DashPlaytime.build([[end(new Date(2026, 2, 28, 12).getTime(), 60), end(new Date(2026, 2, 30, 0, 30).getTime(), 120)]], [], { now: new Date(2026, 3, 2, 12).getTime(), noTime });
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
      t.eq(say([], outside, 3), 'niemand uit de ranglijst gespeeld · Speler A: 20 min', 'the chosen player is not in the ranking and played alone');
      t.eq(say([], outside, 2), 'niemand uit de ranglijst gespeeld · Speler A: wel gespeeld, tijd onbekend', 'the same with an unknown time');
      t.eq(say([], outside, 1), 'niemand uit de ranglijst gespeeld · Speler A: 0 min', 'nobody at all');
      t.eq(say([[end(at(5), 600)]], outside, 5), 'gemiddeld 10 min, 1 speler · Speler A: nog niet begonnen', 'before the first day of the player nothing is unknown');
      t.eq(say([], [], 5), 'niemand uit de ranglijst gespeeld · Speler A: nog niet begonnen', 'a player without any events');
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
          await p.waitForFunction(() => /van \d+ dagen/.test((document.querySelector('.pt-head') || {}).textContent) && document.querySelector('.pt-plot svg'));
          t.eq(await p.innerText('#ptTitle'), 'Speeltijd per dag', `${width}: the card`);
          t.ok(/^Gemiddeld \d+ min per speler: het gemiddelde van 28 dagen, elke dag telt even zwaar$/.test(await p.innerText('.pt-head')) && /vandaag telt nog niet mee/.test(await p.innerText('.pt-note')), `${width}: the average in words, and which average it is`, await p.innerText('.pt-card'));
          const [head, btn, feed, other] = await p.evaluate(() => ['.pt-head', '.pt-card .card-ctrl', '.feed-card', innerWidth >= 1560 ? '.shop-card' : '.game-watch'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width }; }));
          if (width < 500) t.ok(head.top >= btn.bottom, `${width}: the words do not run under the buttons of the card`, { head, btn });
          else t.ok(Math.abs(feed.top - other.top) < 2, `${width}: the card does not part the cards that stand side by side`, { feed, other });
          const key = await p.innerText('.pt-key');
          t.ok(/dikke lijn: gemiddelde per speler/.test(key) && /dunne lijn: Speler <A>/.test(key) && /vandaag, nog bezig/.test(key), `${width}: both lines have a name, as text`, key);
          t.eq(await p.evaluate(() => ['.pt-avg:not(.pt-now)', '.pt-mine:not(.pt-now)', '.pt-avg.pt-now'].map(s => document.querySelectorAll('.pt-plot polyline' + s).length)), [2, 1, 1], `${width}: a gap in the average where nobody played, none for the player, dashes to today`);
          const box = await p.locator('.pt-plot svg').boundingBox();
          const px = back => box.x + 34 + (box.width - 44) * (29 - back) / 29;
          const press = async back => { if (width < 500) await p.touchscreen.tap(px(back), box.y + 90); else await p.mouse.move(px(back), box.y + 90); return p.innerText('.pt-read'); };
          await p.locator('.pt-plot svg').scrollIntoViewIfNeeded(); Object.assign(box, await p.locator('.pt-plot svg').boundingBox());
          t.eq(await press(1), 'wo 16 dec: gemiddeld 15 min, 2 spelers · Speler <A>: 10 min', `${width}: a day is read exactly; test players and nameless visitors (10 hours that day) do not count`);
          t.eq(await press(12), 'za 5 dec: niemand uit de ranglijst gespeeld · Speler <A>: 0 min', `${width}: the day nobody played`);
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
