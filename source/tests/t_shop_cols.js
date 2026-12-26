/* The shop's tiles stand in two equal columns. A name kept on one row ("Gezellige Keuken", "Koninklijk Fluweel") widened
   its own column, so the tiles were 187 and 159 px wide where the released game has 173 and 173. Found by the size
   comparison with the released game (labs sizes.js), 23 Dec 2026, after the owner's "Why do I have to spot thos 1 px differences?" */
'use strict';

module.exports = [{
  name: 'shop: the tiles of every two-column list are equally wide and no name runs out of its tile, 320 to 430 wide, Dutch and English',
  async run(t, { sleep }) {
    for (const w of [320, 392, 430]) for (const lang of ['nl', 'en']) {
      const p = await t.phone({ size: [w, 785], state: { level: 120, lang, name: 'Sanne', pid: 'test-shop-cols', seen: { all: 1 }, coins: 300 } });
      await p.evaluate(() => { closeModal(); show('home'); document.querySelector('#btnShop').click(); }); await sleep(500);
      const lists = await p.evaluate(() => [...document.querySelectorAll('#shopView .theme-list, #shopView .bg-list')].map(l => { const ws = [...l.children].filter(e => e.classList.contains('th')).map(e => e.getBoundingClientRect().width);
        const out = [...l.querySelectorAll('.th .nm')].filter(n => n.scrollWidth > n.clientWidth + 1 || n.getBoundingClientRect().right > n.closest('.th').getBoundingClientRect().right + 0.5).map(n => n.textContent);
        return { n: ws.length, spread: ws.length ? Math.round((Math.max(...ws) - Math.min(...ws)) * 10) / 10 : 0, out }; }));
      t.ok(lists.filter(l => l.n >= 2).length >= 4, `${w} ${lang}: the shop has its two-column lists`, lists);
      t.ok(lists.every(l => l.spread <= 1), `${w} ${lang}: every tile of a list is equally wide`, lists);
      t.ok(lists.every(l => !l.out.length), `${w} ${lang}: no name runs out of its tile`, lists);
      await p.ctx.close();
    }
  },
}];
