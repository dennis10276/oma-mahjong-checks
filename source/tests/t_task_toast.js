/* "Task done: ... (+2 coin)": the reward never stands alone on a line. Found by the distance check, 22 Dec 2026: in English
   on the win screen of a level played again, 360 and 375 wide, "(+2 coin)" stood alone under the message. */
'use strict';

module.exports = [{
  name: 'task done: the reward stays on the line of the word before it, every task, Dutch and English, 320 to 430 wide',
  async run(t, { sleep }) {
    for (const w of [320, 360, 375, 392, 430]) for (const lang of ['nl', 'en']) {
      const p = await t.phone({ size: [w, 720], state: { level: 40, lang, name: 'Sanne', pid: 'test-toast', seen: { all: 1 } } });
      // on a menu screen the message is the dark strip at the top; in a level (and on its win screen) it stands in the top bar's title spot
      for (const where of ['home', 'level']) {
      if (where === 'home') await p.evaluate(() => show('home')); else { await p.evaluate(() => __mj.startLevel(20)); await p.waitForFunction(() => __mj.G && __mj.G.key === 'L20'); }
      await sleep(400);
      const bad = await p.evaluate(async where => { const out = [], el = document.querySelector(where === 'home' ? '#toast' : '#gameMsg');
        const ids = Object.keys(TEXT).filter(k => /^task_/.test(k)).map(k => k.slice(5));
        for (const id of ids) for (const goal of [1, 3, 20, 400]) {
          msgShown = 0; toast(tx('taskDone', tx('task_' + id, goal), 2), 600, { top: true }); await new Promise(r => setTimeout(r, 60));
          const words = []; const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n; (n = walk.nextNode());) for (const m of n.nodeValue.matchAll(/[^\s\u00a0]+/g)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const r = g.getBoundingClientRect(); if (r.width) words.push({ w: m[0], y: Math.round((r.top + r.bottom) / 2) }); }
          const i = words.findIndex(x => x.w.startsWith('(+'));
          if (i < 1 || Math.abs(words[i].y - words[i - 1].y) > 6) out.push(el.textContent);
          const r = el.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth) out.push('wider than the screen: ' + el.textContent);
        }
        return out; }, where);
      t.eq(bad, [], `${w} ${lang}, ${where}: no message with the reward alone on a line`);
      }
      await p.context().close();
    }
  },
}, {
  // found 28 Dec 2026: "Task done" lay over the title of the win screen, and of two tasks finished by one win only the last was seen
  name: 'task done by a win: never over the win screen, and on the next board every message comes, one after the other',
  async run(t, { sleep, solve }) {
    const p = await t.phone({ size: [360, 640], state: { level: 21, lang: 'en', name: 'Sanne', pid: 'test-toast', seen: { all: 1 } } });
    await p.evaluate(() => __mj.startLevel(20)); await p.waitForFunction(() => __mj.G && __mj.G.key === 'L20');
    await p.evaluate(() => {
      const task = (id, goal) => ({ id, goal, prog: goal - 1, done: false });
      S.tasks = { date: todayKey(), chest: false, list: [task('levels', 3), task('stars3', 1), { id: 'pairs', goal: 1, prog: 1, done: true }] };
      window.said = []; const real = toast;
      window.toast = toast = (msg, ...rest) => { if (/task/i.test(msg)) said.push({ msg, won: !!G.winSettled && curScreen === 'game' }); return real(msg, ...rest); };
    });
    t.ok(await solve(p, 5000), 'the board is won');
    t.eq(await p.evaluate(() => S.tasks.list.filter(x => x.done).length), 3, 'the win finished both tasks');
    t.eq(await p.evaluate(() => said.filter(x => x.won)), [], 'nothing is said while the win screen stands');
    await p.evaluate(() => { closeModal(); __mj.startLevel(21); });
    await p.waitForFunction(() => said.length >= 3, null, { timeout: 15000 }).catch(() => 0);
    const said = await p.evaluate(() => said.map(x => x.msg));
    t.eq(said.map(x => /^(🎉|✅)?\s*Task done/i.test(x)), [true, true, false], 'both tasks, then the chest: ' + said.join(' | '));
    await p.context().close();
  },
}];
