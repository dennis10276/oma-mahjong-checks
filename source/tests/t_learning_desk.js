/* features/learning/learning.js: the front desk of "Learning" (the lessons, How to play). The table puts the old lines that stood in the
   rest of the game beside the question that took their place. */
'use strict';

// [where it stood, the old line, the new question]
const OLD = [
  ['does the first lesson still come (board)', `firstLessonDue()`, `Learning.firstDue()`],
  ['the clock lesson could not be played (coaching)', `introFailed.has('clock')`, `Learning.failed('clock')`],
  ['a lesson is on the screen (back button)', `introRun ? true : false`, `Learning.busy()`],
  ['her own level (the log)', `(introRun ? introRun.real : G)?.name ?? null`, `Learning.levelNow()?.name ?? null`],
];

module.exports = [
  {
    name: 'the front desk of the lessons: the same answer as each old line, with and without a lesson, a level and a phone that could not play it',
    async run(t) {
      const p = await t.phone({ state: { level: 3 } });
      const got = await p.evaluate(old => {
        const out = [], seen = {}, wasG = G, wasRun = introRun, wasScreen = curScreen, seenIntro = S.seenIntro; let n = 0;
        try {
          for (const run of [null, { real: { name: 'hers' } }, { real: null }]) for (const g of [null, { name: 'board' }, { name: 'small', film: {} }])
            for (const screen of ['home', 'game']) for (const had of [false, true]) for (const failed of [[], ['clock'], ['start']]) {
              introRun = run; G = g; curScreen = screen; S.seenIntro = had; introFailed.clear(); failed.forEach(k => introFailed.add(k)); n++;
              for (const [name, was, is] of old) {
                const f = src => { try { return JSON.stringify(new Function(`return (${src});`)()) ?? 'undefined'; } catch (e) { return 'threw ' + e.message; } }, a = f(was), b = f(is);
                (seen[name] ??= new Set()).add(a);
                if (a !== b || a.startsWith('threw')) out.push(`${name}: was ${a}, is ${b}`);
              }
            }
        } finally { G = wasG; introRun = wasRun; curScreen = wasScreen; S.seenIntro = seenIntro; introFailed.clear(); }
        return { out: out.slice(0, 20), n, dull: Object.keys(seen).filter(k => seen[k].size < 2) };
      }, OLD);
      t.eq(got.out, [], 'no answer changed');
      t.eq(got.dull, [], 'every question has more than one answer in this table');
      t.eq(got.n, 3 * 3 * 2 * 2 * 3, 'every case was tried');
    },
  },
  {
    name: 'the front desk of the lessons: each line goes to its own work, with what was given, also when that work was replaced later',
    async run(t) {
      const p = await t.phone({ state: { level: 3 } });
      const log = await p.evaluate(() => {
        const lines = [['showIntro', () => Learning.howToPlay('next')], ['playLesson', () => Learning.teach('gold', 'next')], ['lessonLost', () => Learning.lost('ls_ck_rang')]];
        return lines.map(([name, ask]) => { const was = window[name], calls = []; window[name] = (...v) => { calls.push(v); }; try { ask(); } finally { window[name] = was; } return [name, typeof was, calls]; });
      });
      t.eq(log, [['showIntro', 'function', [['next']]], ['playLesson', 'function', [['gold', { required: true, after: 'next' }]]], ['lessonLost', 'function', [['ls_ck_rang']]]], 'each to its own work');
    },
  },
];
