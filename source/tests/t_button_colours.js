/* The colours of the buttons are the ones from before the redesign of 22 Dec 2026: the light green and orange, cream for a plain
   button with a cream lower edge, on every background, on the field and in a pop-up. The deeper green and orange and the white
   buttons with a sand edge went live in 1.0.17; the owner, 23 Dec 2026, with them on his phone: "I think I liked the old home screen
   buttons better and all the old buttons" and "Ye i think I dislike all the buttons now that I see them on the phone"; his yes on the
   pictures of before next to now, 24 Dec. Fails on 1.0.17 and 1.0.18.
   Jade (23 Dec: "I Like the shape of button B with the live green colours") has the same colours as every other background now. */
'use strict';

const look = sel => { const e = document.querySelector(sel), c = getComputedStyle(e), m = c.backgroundImage.match(/rgb\([^)]+\)/g) || [], sh = c.boxShadow.split(/,(?![^(]*\))/);
  return { top: m[0] || c.backgroundColor, low: m[1] || '', lip: ((sh.find(x => / 0px [4-9]px 0px 0px/.test(x) && !/inset/.test(x)) || '').match(/rgb\([^)]+\)/) || [''])[0], glow: sh.filter(x => / 0px 0px [1-9]/.test(x) && !/inset/.test(x)).length }; };
const GREEN = { top: 'rgb(69, 210, 138)', low: 'rgb(43, 182, 115)', lip: 'rgb(23, 138, 82)', glow: 0 }, ORANGE = { top: 'rgb(255, 168, 101)', low: 'rgb(255, 138, 61)', lip: 'rgb(217, 98, 26)', glow: 0 };
const CREAM = { top: 'rgb(255, 248, 232)', low: '', lip: 'rgb(246, 233, 200)', glow: 0 };

module.exports = [{
  name: 'button colours: the light green and orange and the cream buttons of before 22 Dec, on jade and on the sunflower field, on a screen and in a pop-up',
  async run(t, { sleep }) {
    for (const bg of ['jade', 'sunfield']) {
      const p = await t.phone({ size: [392, 785], state: { level: 40, name: 'Sanne', pid: 'test-jade', seen: { all: 1 }, theme: 'sunflower', bg, sunSeen: true } });
      await p.evaluate(() => { closeModal(); show('home'); }); await sleep(300);
      t.eq(await p.evaluate(look, '#home #btnPlay'), GREEN, `${bg}: Spelen on home, without an edge or a glow`);
      t.eq(await p.evaluate(look, '#home #btnDaily'), ORANGE, `${bg}: Dagpuzzel on home`);
      for (const id of ['#btnLevels', '#btnShop', '#btnCalendar', '#btnSettings']) t.eq(await p.evaluate(look, '#home ' + id), CREAM, `${bg}: ${id} on home is cream with a cream lower edge`);
      t.eq(await p.evaluate(() => [...document.querySelectorAll('#home .mid-badge')].filter(e => e.checkVisibility()).map(e => getComputedStyle(e).backgroundColor).filter((c, i, l) => l.indexOf(c) === i).sort()), ['rgb(255, 111, 163)', 'rgb(43, 182, 115)'].sort(), `${bg}: the badges on home are the light pink and the light green`);
      await p.evaluate(() => document.querySelector('#btnCalendar').click()); await sleep(500);
      t.eq(await p.evaluate(look, '#btnPlayDaily'), GREEN, `${bg}: Speel on the daily screen`);
      await p.evaluate(() => { show('home'); openModal('<h2>Test</h2><button class="big-btn play" id="xGo"><span class="bb-text"><b>OK</b></span></button><button class="btn2" id="xNo">Sluiten</button>'); }); await sleep(300);
      t.eq(await p.evaluate(look, '#modalBox #xGo'), GREEN, `${bg}: a green button in a pop-up`);
      t.eq(await p.evaluate(look, '#modalBox #xNo'), CREAM, `${bg}: a plain button in a pop-up is a real button, in cream`);
      await p.ctx.close();
    }
  },
}];
