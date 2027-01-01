/* Words never touch a button and always keep the same distance from it (the owner, 22 Dec 2026, on a still where a line of text
   lay against the button above it: "We need a check on things that prevent tekst from touching buttons and there is a fixed
   distance"). The distance is the design's: --air (above and under a button) and --air-side (beside it) in style.css.
   Every screen, every pop-up, a level and its win screen, with the longest names and numbers, in both languages. How it is
   measured: lib.js textGaps. Above and under it is exact for words and a button that stand right after each other (lib.js textGaps: next); more than FAR px away
   is another part of the screen. Too close counts everywhere. */
'use strict';
const { textGaps, sleep } = require('./lib');
const { lookAtAll } = require('./t_rows');
// (these lie over the whole screen, not in the pop-up box: lib.js textGaps looks there first)
const IPHONE = {
  'the question for the home screen': "() => { const o = [Move.canHome, Move.offerWay, Auth.on]; Move.canHome = Auth.on = () => true; Move.offerWay = () => 'ios'; delete S.homeAsk; S.level = 40; HomeIcon.offer('moved'); [Move.canHome, Move.offerWay, Auth.on] = o; }",
  'how to put the game on the home screen': "() => Move.mustShow('ios', 'ABCD2345', true)",
};
const OFF = 2, WIDE = 4, FAR = 30, WIDTHS = [392, 320, 430];   // (OFF: a pop-up drawn smaller or bigger for a phone lands on whole pixels; WIDE: too far may be 2 px more, because GitHub's machines draw a line with a picture in it up to 3 px taller than a phone or Windows)
// Known and being repaired: a line per place, with its owner. Take it out when the place is repaired.
const OPEN = [];

const wrong = async p => {
  const [air, side] = await p.evaluate(() => ['--air', '--air-side'].map(n => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(n))));
  if (!air || !side) return ['style.css has no --air and --air-side'];
  return [...new Set((await textGaps(p)).filter(x => x.side === 'beside' ? x.gap < side - OFF : x.gap < air - OFF || (x.next && x.gap > air + WIDE && x.gap < FAR))
    .map(x => `"${x.text}" ${x.side} [${x.button}]: ${x.gap < 0 ? 'on the button' : `${Math.round(x.gap)} px`}, not ${x.side === 'beside' ? side : air}`))];
};
module.exports = ['nl', 'en'].flatMap(lang => ['screens', 'one', 'two', 'play'].map(which => ({
  name: `text gap: words keep the same distance from every button, ${{ screens: 'the screens', one: 'the pop-ups (1)', two: 'the pop-ups (2)', play: 'a level and its win screen' }[which]}, ${lang}`,
  async run(t) {
    const all = await lookAtAll(t, lang, which, { widths: WIDTHS, check: wrong });
    t.eq(Object.entries(all).flatMap(([name, x]) => Object.entries(x).map(([what, w]) => `${name}, ${w.join(' ')}: ${what}`)).filter(line => !OPEN.some(o => o.test(line))), [], 'no words too close to a button or too far from it');
  },
})));
module.exports.push({
  // the check itself: a line of text pushed against a button is found, one at the right distance is not
  name: 'text gap: the check sees words that touch a button',
  async run(t) {
    const p = await t.phone({});
    await p.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
    const at = m => p.evaluate(m => { openModal(`<p style="margin:0">Hoi</p><button class="big-btn play" id="x" style="margin:40px 0 0">Ja</button><p id="y" style="margin:0">Onder</p>`); const y = document.querySelector('#y'); y.style.marginTop = m + 'px'; }, m).then(() => textGaps(p)).then(g => g.find(x => x.side === 'under'));
    const a = await at(0), b = await at(20);
    t.ok(a && a.gap < 12, 'words right under a button', a); t.ok(b && Math.abs(b.gap - a.gap - 20) < 1, '20 px more is measured as 20 px more', [a, b]);
    // which words and buttons belong together, so that a distance can also be too big
    const next = async html => { await p.evaluate(h => { openModal(h); }, html); return (await textGaps(p)).filter(x => x.side === 'above').map(x => x.next); };
    const btn = '<button class="big-btn play" style="margin-top:20px">Ja</button>', pic = '<img alt="" src="icons/icon192.png" style="width:60px;height:60px">';
    t.eq(await next(`<p>Hoi</p>${btn}`), [true], 'words and the button after them');
    t.eq(await next(`<div><p>Hoi</p></div><div class="btn-row">${btn}</div>`), [true], 'the same in a block and a row of buttons');
    t.eq(await next(`<div style="display:flex;align-items:center">${pic}<span>Hoi</span></div>${btn}`), [false], 'a picture beside the words, taller than they are');
    t.eq((await next(`<div style="display:flex"><span>Hoi</span><button class="btn2 small">Aan</button></div>${btn}`)).includes(true), false, 'a button beside the words');
    t.eq(await next(`<p>Hoi</p><div style="display:flex"><span>Muziek</span>${btn}</div>`), [false], 'a row with words of its own');
    t.eq(await next(`<p style="background:#eee">Hoi</p>${btn}`), [], 'words in their own box are not loose words');
    await p.ctx.close();
  },
});
module.exports.push({
  name: 'text gap: the home-screen pop-up for an iPhone on the website, 320 to 430 wide',   // (the question for a fresh player went on 23 Dec 2026: nobody is asked any more)
  async run(t) {
    const bad = [];
    for (const lang of ['nl', 'en']) {
      const p = await t.phone({ ios: true, state: { lang, level: 3 } });
      await p.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
      for (const [name, open] of Object.entries(IPHONE)) {
        await p.evaluate(() => { document.querySelector('#modal').classList.add('hidden'); document.querySelector('#mustMove')?.remove(); });
        await p.evaluate(`(${open})()`); await p.waitForSelector('#mustMove button');
        for (const w of WIDTHS) { await p.setViewportSize({ width: w, height: w === 320 ? 568 : 785 }); await sleep(60); bad.push(...(await wrong(p)).map(x => `${name}, ${lang} ${w}: ${x}`)); }
      }
      await p.ctx.close();
    }
    t.eq(bad, [], 'no words too close to a button or too far from it');
  },
});
module.exports.push({
  name: 'text gap: under the podium of last month and of yesterday the line stand the full distance above the button',   // (1 Jan 2027: 10.9 px on Windows, 10 on another machine, where the check above went red)
  async run(t) {
    const MORE = require('./popups_more'), air = 12, bad = [];
    const p = await t.phone({ state: { lang: 'nl', level: 40 }, reducedMotion: 'reduce' });
    await p.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
    for (const name of ['last month, the podium, I won', 'last month, the podium, two first', 'yesterday, the podium, I won']) for (const w of WIDTHS) {
      await p.setViewportSize({ width: w, height: w === 320 ? 568 : 785 }); await p.evaluate(`(${MORE[name]})()`); await sleep(300);
      const gaps = (await textGaps(p)).filter(x => x.side === 'above').map(x => x.gap);
      if (!gaps.length || Math.min(...gaps) < air - .5) bad.push(`${name}, ${w}: ${gaps}`);
    }
    t.eq(bad, [], 'the whole distance, so that another font does not bring it under the limit');
  },
});
