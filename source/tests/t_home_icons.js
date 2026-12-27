'use strict';
/* The cream buttons on home (the owner, 25 Dec 2026): bigger icons in buttons of the same size, the calendar icon close to
   its word, and a tag ("Gratis", #4) that keeps clear of the word under it. In px of the 392 wide picture every phone draws. */
module.exports = [
  { name: 'home buttons: same size with every set of emoji, words inside, tags clear of the words', async run(t) {
    for (const size of [[392, 785], [320, 568]]) for (const lang of ['nl', 'en']) for (const emo of ['', 'android']) {
      const p = await t.phone({ size, state: { theme: 'sunflower', bg: 'sunfield', level: 120, name: 'Daan', sunSeen: true, lang, emo } });
      await p.evaluate(() => show('home')); await p.waitForTimeout(400);
      const m = await p.evaluate(() => {
        const free = document.querySelector('#shopFree'); free.hidden = false;
        const k = document.querySelector('#btnLevels').getBoundingClientRect().width / document.querySelector('#btnLevels').offsetWidth;
        const r = e => e.getBoundingClientRect();
        // the words themselves, not their box
        const words = e => { const g = document.createRange(); g.selectNodeContents(e); return r(g); };
        return [...document.querySelectorAll('#btnCalendar, #home .row2 .mid-btn')].map(e => {
          const b = e.querySelector('b'), w = words(b), tag = e.querySelector('.mid-badge'), box = r(e);
          return { id: e.id, h: Math.round(box.height / k), side: Math.min(w.left - box.left, box.right - w.right) / k,
            icon: parseFloat(getComputedStyle(e.querySelector('span')).fontSize),
            gap: (w.top - r(e.querySelector('span')).bottom) / k,
            tag: tag && r(tag).height ? (w.top - r(tag).bottom) / k : null };
        });
      });
      const at = `${size.join('x')} ${lang} ${emo || 'own emoji'}`;
      for (const x of m) {
        const cal = x.id === 'btnCalendar';
        t.eq(x.h, cal ? 83 : 56, `${at} ${x.id}: the button keeps its height`);
        t.ok(x.icon >= (cal ? 40 : 33), `${at} ${x.id}: a big icon`, x);
        t.ok(x.side >= 5, `${at} ${x.id}: the word stands inside the button`, x);
        if (cal) t.ok(x.gap <= 4, `${at}: the calendar icon stands close to its word`, x);
        if (x.tag !== null) t.ok(x.tag >= 2, `${at} ${x.id}: the tag keeps clear of the word`, x);
      }
      t.ok(m.find(x => x.id === 'btnShop').tag !== null, `${at}: the tag of the shop is measured`, m);
      t.eq(p.errors, [], `${at}: no browser errors`);
      await p.ctx.close();
    }
  }},
];
