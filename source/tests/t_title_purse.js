'use strict';

// The coins of the board stand at the right of the title in the top bar. A long title ("Dagpuzzel 30 okt") ran under them, and so did "✨ 3 op rij".
module.exports = [
  {
    name: 'top bar: the coins of the board never lie over the title, and a short title stays in the middle',
    async run(t, { startLevel }) {
      for (const size of [[392, 785], [320, 568]]) for (const lang of ['nl', 'en']) {
        const p = await t.phone({ size, state: { level: 352, lang, winStreak: 12 } });
        await startLevel(p, 352);
        const seen = await p.evaluate(() => {
          const title = document.querySelector('#gameTitle'), chip = document.querySelector('#score');
          const words = () => { const r = document.createRange(); r.selectNodeContents(title); return r.getBoundingClientRect(); };
          const mid = r => (r.left + r.right) / 2, out = [];
          const titles = [tx('dailyTitle', 7, monthName(9).slice(0, 3)), tx('dailyTitle', 30, monthName(4).slice(0, 3)), tx('levelN', 352), tx('sunLevelN', 1352), tx('chalTitle', chalLvName(352, false)), tx('chalTitle', chalLvName(352, true)), ...(RULES.wholeScreen.on ? [] : ['row'])];   // (the full screen's wins chip stands elsewhere: t_whole_screen.js)
          for (const name of titles) for (const coins of [0, 3, 25]) {
            title.textContent = name === 'row' ? tx('levelN', 352) : name; if (name === 'row') winsChip(); G.boardCoins = coins; updatePurse();
            const w = words(), c = chip.getBoundingClientRect(), home = document.querySelector('#btnHome').getBoundingClientRect();
            out.push({ name, coins, gap: coins ? Math.round(c.left - w.right) : null, under: Math.round(c.top - w.bottom), left: Math.round(w.left - home.right), high: Math.round(w.height), off: Math.round(mid(w) - mid(title.parentNode.getBoundingClientRect())), chip: Math.round(c.width) });
          }
          return out;
        });
        if (process.env.SHOW) console.log(size[0], lang, seen.map(s => JSON.stringify(s)).join('\n'));
        for (const s of seen) {
          const at = `${size[0]} ${lang} "${s.name}" with ${s.coins} coins`;
          if (s.coins) t.ok(s.gap >= 3 || s.under >= 0, `${at}: the coins stand free of the title`, s);
          else t.ok(Math.abs(s.off) <= 1, `${at}: the title is in the middle`, s);
          t.ok(s.left >= 0 && s.high <= 30, `${at}: on one line, clear of the home button`, s);
        }
        t.ok(seen.filter(s => s.name === 'Level 352').every(s => Math.abs(s.off) <= 1), `${size[0]} ${lang}: a short title does not move for the coins`, seen);
      }
    },
  },
];
