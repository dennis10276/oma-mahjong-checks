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
const BLUE = { top: 'rgb(233, 246, 255)', low: 'rgb(207, 232, 251)', lip: 'rgb(127, 176, 216)', glow: 0 };   // (the challenge button: its own light blue and dark words, with the thick lower edge and the shadow of the big buttons; the owner, 24 Dec 2026: "what if you keep the current colour but just do the parts around like with current big buttons?")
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
      await p.evaluate(() => openModal('<h2>Test</h2><button class="fam-promo chal" id="xChal"><span class="fp-text"><b>Proeflevels</b></span></button><div class="win-links"><button class="btn2 win-link" id="wChal">Uitdagen</button><button class="btn2 win-link" id="wMenu">Menu</button></div>')); await sleep(300);
      t.eq(await p.evaluate(look, '#modalBox #wChal'), BLUE, `${bg}: the blue Uitdagen button beside Menu`);
      t.eq(await p.evaluate(() => getComputedStyle(document.querySelector('#wChal')).color), 'rgb(21, 58, 90)', `${bg}: with dark blue words`);
      t.ok(/ 0px 7px 0px 0px.* 0px 10px 18px 0px/.test(await p.evaluate(() => getComputedStyle(document.querySelector('#wChal')).boxShadow)), `${bg}: a lower edge of 7 and the shadow of the big buttons`);
      t.eq(await p.evaluate(look, '#modalBox #xChal'), BLUE, `${bg}: the blue row has the same face and the same thick edge`);
      t.ok(/ 0px 7px 0px 0px.* 0px 10px 18px 0px/.test(await p.evaluate(() => getComputedStyle(document.querySelector('#xChal')).boxShadow)), `${bg}: the row's lower edge is 7 too`);
      await p.ctx.close();
    }
  },
}];
