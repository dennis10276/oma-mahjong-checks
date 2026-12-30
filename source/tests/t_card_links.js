'use strict';
/* The ranking card's bottom row (Blokkeren · Melden in plain words, then the button Sluiten on the right) stay on ONE line, on every phone size, in Dutch and
   English, with and without a figure (owner, 2026-12-20: "If people dont have a poppetje yet the bottom buttons dont
   fit"). A player without a figure gets the big emoji: the card is shorter, is not shrunk to fit, and the three links
   at full size wrapped onto two lines. */
const SIZES = [[320, 568], [360, 640], [375, 667], [392, 785], [412, 915], [430, 932]];
const FAM = { pSeb: { name: 'Sebastiaan', avatar: '🦉', frame: 'sun', perfect: true, level: 230, points: 900, t: 1, wk: '2026-10-05', wkPts: 900 } };
const ME = { name: 'Sanne', pid: 'test-cardlinks', level: 120, theme: 'sunflower', bg: 'sunfield', wk: { id: '2026-10-05', pts: 400 } };

module.exports = [{
  name: 'ranking card: Sluiten, Blokkeren and Melden stay on one line, with and without a figure',
  async run(t, { FakeDB, sleep }) {
    for (const size of SIZES) for (const lang of ['nl', 'en']) {
      const p = await t.phone({ size, state: { ...ME, lang }, db: new FakeDB({ scores: FAM }) });
      await p.evaluate(() => fetchOnline());
      for (const fig of [false, true]) {
        const at = `${size.join('x')} ${lang} ${fig ? 'with' : 'without'} a figure`;
        const r = await p.evaluate(fig => {
          const lb = JSON.parse(localStorage.getItem('omamj.lb')); lb.forEach(e => { if (fig) e.fig = '1491234524'; else delete e.fig; }); localStorage.setItem('omamj.lb', JSON.stringify(lb));
          RULES.circles.on = true; circleData = { list: { c1: { name: 'Familie', owner: 'someone', kind: 'founder', n: 2, members: {} } }, f: {} };
          S.circleCur = 'c1'; localStorage.setItem('omamj.lbc', 'c1');
          openRankCard('pSeb');
          const box = document.querySelector('#modalBox'), bs = [...box.querySelectorAll('.rc-links button')];
          // (Sluiten is a real button, higher than the plain words beside it: one line = each one starts above the first one's bottom)
          const line = bs[0].getBoundingClientRect().bottom;
          return { n: bs.length, rows: bs.some(b => b.getBoundingClientRect().top >= line - 1) ? 2 : 1, nofig: !!box.querySelector('.rc-nofig'),
            out: bs.filter(b => { const r = b.getBoundingClientRect(), o = box.getBoundingClientRect(); return r.left < o.left - 0.5 || r.right > o.right + 0.5 || r.bottom > o.bottom + 0.5; }).map(b => b.id) };
        }, fig);
        await sleep(50);
        t.eq(r.nofig, !fig, `${at}: the card is the one asked for`);
        t.eq(r.n, 3, `${at}: three links`);
        t.eq(r.rows, 1, `${at}: on one line`, r);
        t.eq(r.out, [], `${at}: inside the card`);
        await p.evaluate(() => closeModal());
      }
      await p.ctx.close();
    }
  },
},
  {
  name: 'ranking card: a family owner\'s four links and the small circles card stay inside, without a figure',
  async run(t, { FakeDB, sleep }) {
    for (const size of SIZES) for (const lang of ['nl', 'en']) {
      const p = await t.phone({ size, state: { ...ME, lang }, db: new FakeDB({ scores: FAM }) });
      await p.evaluate(() => fetchOnline());
      const at = `${size.join('x')} ${lang}`;
      const r = await p.evaluate(seb => {
        RULES.circles.on = true; circleData = { list: { c1: { name: 'Familie', owner: S.pid, kind: 'founder', n: 2, members: { [S.pid]: {}, pSeb: seb } } }, f: {} };
        S.circleCur = 'c1'; localStorage.setItem('omamj.lbc', 'c1');
        const inside = sel => { const box = document.querySelector('#modalBox'), o = box.getBoundingClientRect();
          return [...box.querySelectorAll(sel)].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.left < o.left - 0.5 || r.right > o.right + 0.5 || r.bottom > o.bottom + 0.5); }).map(b => b.id); };
        openRankCard('pSeb');
        const owner = { n: document.querySelectorAll('.rc-links button').length, out: inside('button') };
        closeModal(); openPlayer('pSeb');
        const row = [...document.querySelectorAll('#modalBox #plBlock, #modalBox #plReport')];   // (plain words in the card's own bottom row since 22 Dec 2026)
        return { owner, player: { rows: new Set(row.map(b => Math.round(b.getBoundingClientRect().top))).size, out: inside('button') } };
      }, FAM.pSeb);
      t.eq(r.owner.n, 4, `${at}: the owner's card has four links`);
      t.eq(r.owner.out, [], `${at}: the owner's card: every button inside`);
      t.eq(r.player.rows, 1, `${at}: circles card: Blokkeren and Melden side by side`);
      t.eq(r.player.out, [], `${at}: circles card: every button inside`);
      await p.ctx.close();
    }
  },
}];
