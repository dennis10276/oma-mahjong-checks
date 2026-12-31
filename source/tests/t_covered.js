/* Nothing lies over words or a button, and no words are cut off (the owner, 24 Dec 2026, on the coins that lay over the end of
   "Dagpuzzel 7 okt": "good find check if we have overlapping more"). Every screen, every pop-up, a level and its win screen,
   with the longest names and numbers, in both languages, on an ordinary and on the smallest phone. How it is measured:
   lib.js covered. The words that come by for a moment in the top bar of a level are measured one by one below. */
'use strict';
const { covered, startLevel, sleep } = require('./lib');
const { lookAtAll } = require('./t_rows');
const STILL = '*, *::before, *::after { animation: none !important; transition: none !important; }';
const NAME = 'Topspeler van de dag';   // (20 letters: the longest a name can be)
const NAMES = ['Mrs. Dubbeldam', 'Oma Elisabeth-Marie', 'Tante Wilhelmina', 'Opa van der Berg', NAME];   // (a player's name may be shortened, nothing else)
// On purpose, or being rebuilt elsewhere: a line per place, with its reason. Take it out when the place is repaired.
const OPEN = [
  /lies under .*\bra\b/,             // the round faces of the week race stand half over each other
];
module.exports = ['nl', 'en'].flatMap(lang => ['screens', 'one', 'two', 'play'].map(which => ({
  name: `covered: nothing lies over words or a button, ${{ screens: 'the screens', one: 'the pop-ups (1)', two: 'the pop-ups (2)', play: 'a level and its win screen' }[which]}, ${lang}`,
  async run(t) {
    const all = await lookAtAll(t, lang, which, { widths: [392, 320], check: p => covered(p, NAMES) });
    t.eq(Object.entries(all).flatMap(([name, x]) => Object.entries(x).map(([what, w]) => `${name}, ${w.join(' ')}: ${what}`)).filter(line => !OPEN.some(o => o.test(line))), [], 'no words or button under something else or cut off');
  },
})));
module.exports.push({
  name: 'covered: the check sees words under something else and words that are cut off',
  async run(t) {
    const p = await t.phone({});
    await p.addStyleTag({ content: STILL });
    const at = async html => { await p.evaluate(h => { openModal(h); }, html); return covered(p); };
    const lid = (left, more = '') => `<div style="position:relative"><p style="margin:0;text-align:left">Dagpuzzel 7 oktober</p><i style="position:absolute;left:${left}px;top:0;width:60px;height:40px;${more}"></i></div>`;
    t.eq(await at(lid(400, 'background:red')), [], 'something beside the words');
    t.ok((await at(lid(40, 'background:red')))[0]?.includes('lies under i'), 'something over the words');
    t.eq(await at(lid(40)), [], 'something you can look through');
    t.ok((await at('<p style="width:60px;overflow:hidden;white-space:nowrap">Dagpuzzel 7 oktober</p>'))[0]?.includes('is cut off'), 'words wider than their box');
    t.ok((await at('<button class="big-btn play" style="width:120px;white-space:nowrap">Dagpuzzel 7 oktober</button>'))[0]?.includes('runs out of its button'), 'words wider than their button');
    t.ok((await at('<input class="name-in" style="width:120px" placeholder="For example: Grandma Rose">'))[0]?.includes('example'), 'an example wider than its field');
    t.eq(await at('<input class="name-in" placeholder="Oma">'), [], 'an example that fits');
    t.ok((await at('<div style="position:relative"><button class="big-btn play">Ja</button><i style="position:absolute;inset:0 50% 0 0;background:red"></i></div>')).some(x => x.startsWith('button')), 'something over half a button');
    await p.ctx.close();
  },
});
module.exports.push({
  // "Nog maar een kwart, Lotte! 🚀" ran out of the top bar on both sides
  name: 'covered: every cheer and message in the top bar of a level fits, with a short and with the longest name',
  async run(t) {
    const p = await t.phone({ state: { level: 1234, name: NAME } }), bad = [];
    await p.addStyleTag({ content: STILL });
    await startLevel(p, 352); await sleep(600);
    for (const [width, height] of [[392, 785], [320, 568]]) {
      await p.setViewportSize({ width, height }); await sleep(150);
      for (const lang of ['nl', 'en']) bad.push(...(await p.evaluate(([lang, name]) => {
        S.lang = lang;
        const out = [], bar = document.querySelector('#gameMsg'), show = (text, big) => {
          msgShown = 0; gameMsg(text, 9000, big);
          const s = bar.firstChild, g = document.createRange(); g.selectNodeContents(s);
          const r = g.getBoundingClientRect(), b = bar.getBoundingClientRect(), px = parseFloat(getComputedStyle(s).fontSize);
          const wrong = r.width > b.width + .5 ? 'too wide' : (big ? s.offsetHeight > px * 2.5 : s.scrollHeight > s.clientHeight + 1) || s.offsetHeight > b.height ? 'too high' : px < (big ? 14 : 10) ? `letters of ${px} px` : '';
          if (wrong) out.push(`${text}: ${wrong}`);
        };
        const cheers = [...tx('praiseList'), ...Object.values(tx('miles'))].filter(Boolean);
        const fixed = ['againPraise', 'dailyPraise', 'lastPair', 'almostDone', 'clockSaved', 'bestPassed', 'goldPair', 'twoJokers', 'joker', 'locksOpen', 'iceMelted'].map(k => tx(k));
        for (const x of [...cheers, ...fixed, tx('luckyGot', 25), tx('jokerFinale', 25)]) show(x, true);
        for (const n of ['Lotte', 'Elisabeth', name]) for (const c of cheers) show(/!/.test(c) ? c.replace(/!(?=[^!]*$)/, `, ${n}!`) : `${c}, ${n}!`, true);
        for (const k of ['allTasksDone', 'clockHurry', 'gritBloom', 'gritRestartToast', 'helperNoSpot', 'helperOutGot', 'helperPick', 'iceCrack', 'lockedTap', 'lossUndoReady', 'momentumBack', 'stillStuck', 'tasksFirst', 'trayFull'].filter(k => TEXT[k])) { const x = tx(k, 25, 25); if (typeof x === 'string') show(x, false); }
        return out;
      }, [lang, NAME])).map(x => `${width} ${lang} ${x}`));
    }
    t.eq(bad, [], 'every cheer and message is whole');
    await p.ctx.close();
  },
});
module.exports.push({
  // The crown lay over "🌻 Level 160 · today". How tall an emoji is differs per computer, so `covered` saw it on one and not on another: this measures the room
  name: 'covered: the crown of who is quicker has room under the line above it, whatever emoji the phone has',
  async run(t) {
    const p = await t.phone({ size: [360, 640] });
    await p.addStyleTag({ content: STILL });
    const news = s => `Con.news = [{ code: 'KX7P2QRM', pid: 'p1', n: 'Lisa', s: ${s}, t: Date.now(), lv: 160, z: 1, mine: 95 }]; showChalNews();`;
    for (const [name, open] of Object.entries({ 'an offer': "chalOffer({ code: 'KX7P2QRM', by: 'p1', bn: 'Lisa', lv: 160, z: 1, s: 161 });", 'they are quicker': news(80), 'I am quicker': news(200) })) {
      const room = await p.evaluate(open => {
        closeModal(); (0, eval)(open);
        const lead = document.querySelector('.chal-card .du.lead'), g = document.createRange(); g.selectNodeContents(document.querySelector('.chal-card .vs-top'));
        const crown = getComputedStyle(lead, '::after');
        return lead.getBoundingClientRect().top + parseFloat(crown.top) - g.getBoundingClientRect().bottom;
      }, open);
      t.ok(room >= 4, `${name}: the crown stays 4 px clear of the line above it (${room})`);   // (4: it stands askew, and some phones draw it taller)
    }
    await p.ctx.close();
  },
});
