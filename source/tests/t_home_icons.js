'use strict';
/* The cream buttons on home (the owner, 25 Dec 2026): bigger icons in buttons of the same size, the calendar icon close to
   its word, and a tag ("Gratis", #4) that keeps clear of the word under it. In px of the 392 wide picture every phone draws. */
/* Today's home only: the full screen home (html.places) has its own buttons, see the last test. */
const today = () => { window.__wholeScreen = { on: false }; };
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
            letters: parseFloat(getComputedStyle(b).fontSize),
            // from the thick edge under the tag (2) to the top of the tall letters: 27% under the top of the line in Nunito
            tag: tag && r(tag).height ? (w.top - r(tag).bottom) / k + parseFloat(getComputedStyle(b).fontSize) * .27 - 2 : null };
        });
      });
      const whole = await p.evaluate(() => RULES.wholeScreen.on);
      const at = `${size.join('x')} ${lang} ${emo || 'own emoji'}`;
      for (const x of m) {
        const cal = x.id === 'btnCalendar';
        t.eq(x.h, whole ? (cal ? 93 : 64) : cal ? 83 : 56, `${at} ${x.id}: the button keeps its height`);   // (bigger on the full screen home)
        t.ok(x.icon >= (cal ? 40 : whole ? 33 : 38), `${at} ${x.id}: a big icon`, x);
        t.ok(x.side >= 5, `${at} ${x.id}: the word stands inside the button`, x);
        if (cal) t.ok(x.gap <= 4, `${at}: the calendar icon stands close to its word`, x);
        if (!cal && !whole) t.ok(x.letters >= 22, `${at} ${x.id}: big letters (the owner, 26 Dec 2026: "still too small")`, x);
        if (x.tag !== null) t.ok(x.tag >= 5, `${at} ${x.id}: the tag keeps clear of the word`, x);
      }
      t.ok(m.find(x => x.id === 'btnShop').tag !== null, `${at}: the tag of the shop is measured`, m);
      t.eq(p.errors, [], `${at}: no browser errors`);
      await p.ctx.close();
    }
  }},
  { name: 'home: a tag (Gratis, 11/93, #4) never touches the button above it', async run(t) {
    // his phone, the smallest, and low ones: the space between the buttons is smaller there
    for (const size of [[392, 785], [392, 700], [392, 660], [392, 630], [320, 568]]) for (const lang of ['nl', 'en']) {
      const p = await t.phone({ size, state: { theme: 'sunflower', bg: 'sunfield', level: 120, name: 'Daan', sunSeen: true, lang, emo: 'android' }, init: today });
      await p.evaluate(() => show('home')); await p.waitForTimeout(400);
      const m = await p.evaluate(() => {
        const $1 = q => document.querySelector(q), k = $1('#btnLevels').getBoundingClientRect().width / $1('#btnLevels').offsetWidth;
        for (const id of ['shopFree', 'trophyCount', 'rankBadge']) $1('#' + id).hidden = false;
        // the thick edge under a button is a shadow: it counts as button
        const edge = e => Math.max(0, ...[...getComputedStyle(e).boxShadow.matchAll(/ 0px (\d+)px 0px 0px(?! inset)/g)].map(x => +x[1]));
        return [['shopFree', 'btnCalendar'], ['trophyCount', 'btnLevels'], ['rankBadge', 'btnShop']].map(([tag, above]) => {
          const a = $1('#' + tag).getBoundingClientRect(), b = $1('#' + above);
          return { tag, h: a.height / k, edge: edge(b), free: (a.top - b.getBoundingClientRect().bottom) / k - edge(b) };
        });
      });
      for (const x of m) t.ok(x.h > 10 && x.edge >= 4 && x.free >= 3.5, `${size.join('x')} ${lang} ${x.tag}: clear of the button above`, x);
      // the room for the tags may not cost the three tiles above the name (they go by themselves when they get too small)
      if (size[0] === 320 || size[1] >= 700) t.ok(await p.evaluate(() => document.querySelector('.logo-tiles .lt').offsetWidth > 0), `${size.join('x')} ${lang}: the three tiles are still there`);
      t.eq(p.errors, [], `${size.join('x')} ${lang}: no browser errors`);
      await p.ctx.close();
    }
  }},
  { name: 'the four buttons at the bottom of home: icons straight under each other, words centred on one line', async run(t) {
    for (const size of [[392, 785], [320, 568]]) for (const lang of ['nl', 'en', 'long']) for (const emo of ['', 'android']) {
      const p = await t.phone({ size, state: { theme: 'sunflower', bg: 'sunfield', level: 120, name: 'Daan', sunSeen: true, lang: lang === 'long' ? 'nl' : lang, emo }, init: today });
      await p.evaluate(() => show('home')); await p.waitForTimeout(400);
      const m = await p.evaluate(long => {
        // a language that is not there yet: one very short and one very long word in each column
        if (long) { ['Go', 'Einkaufsladen', 'Auszeichnungen', 'Top'].forEach((w, i) => { const b = document.querySelectorAll('#home .row2 .mid-btn b')[i]; (b.querySelector('.fx') || b).textContent = w; }); fitTexts(document.querySelector('#home')); }
        const mid = n => { const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); return { x: (r.left + r.right) / 2, l: r.left, r: r.right }; };
        return Object.fromEntries([...document.querySelectorAll('#home .row2 .mid-btn')].map(e => {
          const box = e.getBoundingClientRect(), k = box.width / e.offsetWidth, i = mid(e.querySelector('span')), w = mid(e.querySelector('b'));
          return [e.id, { icon: (i.x - box.left) / k, word: (w.x - box.left) / k, apart: (w.l - i.r) / k, left: (i.l - box.left) / k, right: (box.right - w.r) / k }];
        }));
      }, lang === 'long');
      const at = `${size.join('x')} ${lang} ${emo || 'own emoji'}`, ids = Object.keys(m);
      t.eq(ids, ['btnLevels', 'btnShop', 'btnTrophies', 'btnRanking'], `${at}: all four are there`);
      for (const id of ids) {
        t.ok(Math.abs(m[id].icon - m.btnLevels.icon) < .6, `${at} ${id}: the icon stands at the shared place`, m);
        t.ok(Math.abs(m[id].word - m.btnLevels.word) < (lang === 'long' ? 1.2 : .6),   /* (fitTexts leaves a made smaller word up to a px or two too wide) */ `${at} ${id}: the word is centred on the shared line`, m);
        t.ok(m[id].apart >= 0 && m[id].left >= 5 && m[id].right >= 5, `${at} ${id}: icon and word stand apart, inside the button`, m[id]);
      }
      t.eq(p.errors, [], `${at}: no browser errors`);
      await p.ctx.close();
    }
  }},
  { name: 'the full screen home keeps its own buttons: the bigger letters of today\'s home stay out of it', async run(t) {
    // the owner, 29 Dec 2026: "As long as it doesn't intervene with the rework of the home screen."
    for (const size of [[392, 785], [392, 660], [320, 568]]) {
      const look = async on => {
        const p = await t.phone({ size, state: { theme: 'sunflower', bg: 'sunfield', level: 120, name: 'Daan', sunSeen: true, lang: 'nl' }, initArg: on, init: x => { window.__wholeScreen = { on: x }; } });
        await p.evaluate(() => show('home')); await p.waitForTimeout(400);
        const m = await p.evaluate(() => { const e = document.querySelector('#btnShop'), b = getComputedStyle(e.querySelector('b')); return { places: document.documentElement.classList.contains('places'), display: getComputedStyle(e).display, word: b.position, line: b.lineHeight }; });
        await p.ctx.close(); return m;
      };
      const now = await look(false), full = await look(true);
      t.ok(!now.places && now.display === 'grid' && now.word === 'relative', `${size.join('x')}: today's home has them`, now);
      t.ok(full.places && full.display === 'flex' && full.word === 'static' && full.line !== now.line, `${size.join('x')}: the full screen home does not`, full);
    }
  }},
];
