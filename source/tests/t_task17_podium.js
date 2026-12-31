'use strict';

const oldWeek = '2026-09-28';
const player = { pid: 'pPodiumMe', name: 'Sanne', level: 24, wk: { id: oldWeek, v: 2, pts: 350 } };
const scores = {
  pRiet: { name: 'Oma Riet', points: 200, level: 25, prevWk: oldWeek, prevWkPts: 290 },
  pEls: { name: 'Tante Els', points: 100, level: 22, wk: oldWeek, wkV: 2, wkPts: 245 },
};

module.exports = [
  {
    name: 'Monday podium awards the winner once with rolled-over and old-week family rows',
    async run(t, { FakeDB }) {
      const db = new FakeDB({ scores });
      const p = await t.phone({ db, state: player });
      await p.waitForSelector('#lwOk');
      t.eq(await p.evaluate(() => [S.weekWins, S.lastWeekAwarded, Boolean(S.trophies.w1)]), [1, oldWeek, true], 'one saved week, crown trophy earned');
      // (from 21 Dec the three stand on the podium, also when nobody wears a figure: second, first, third)
      t.eq(await p.evaluate(() => [...document.querySelectorAll('#modalBox .fp')].map(e => e.querySelector('b').textContent + ' ' + e.querySelector('small').textContent)),
        ['Oma Riet 290 pt', 'Sanne 350 pt', 'Tante Els 245 pt'], 'personal score and both family rows');
      await p.reload();
      await p.evaluate(() => window.__mjBoot);
      t.eq(await p.evaluate(() => S.weekWins), 1, 'reopen preserves award once');
      const rec = db.get('scores/pPodiumMe');
      t.eq([rec.prevWk, rec.prevWkPts], [oldWeek, 350], 'other devices can still see the finished week');
    },
  },
  {
    name: 'Monday podium never awards a crown for solo or offline scores',
    async run(t, { FakeDB }) {
      const staleWeek = '2026-09-21';
      const cases = [
        { scores: {} },
        { scores, offline: true },
        { scores: { pRiet: { ...scores.pRiet, prevWk: staleWeek } }, oldWeek: staleWeek },
      ];
      for (const fixture of cases) {
        const p = await t.phone({
          db: new FakeDB({ scores: fixture.scores }), state: {
            ...player, wk: { ...player.wk, id: fixture.oldWeek || oldWeek },
          },
          lb: Object.entries(scores).map(([id, score]) => ({ id, ...score })),
          ...(fixture.offline ? {
            routes: [['**/scores.json', route => route.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' })]],
          } : {}),
        });
        await p.waitForSelector('#lwOk');
        t.eq(await p.evaluate(() => [S.weekWins, Boolean(S.trophies.w1)]), [0, false], 'personal summary only');
        t.eq(await p.locator('#modalBox .fp, #modalBox .week-podium').count(), 0, 'cached family points do not appear: no podium');
      }
    },
  },
  {
    // owner, 21 Dec: "Podium aan het eind van de week met de avatars ... waarom niet in de game?" The welcome card of 2.02
    // took last week's result and showed it as one line of text. The other tests start with the card already seen (lib.js wbDay).
    name: 'Monday podium: the first visit of the day shows the podium with the avatars, right after the welcome card',
    async run(t, { FakeDB, sleep }) {
      const F = require('../www/js/features/figure/figure.js');
      const figs = { ...scores, pRiet: { ...scores.pRiet, fig: F.encodeFig({ base: 'oma', outfit: 'sun', hat: 'sunhat' }) } };
      const box = p => p.evaluate(() => document.querySelector('#modal').classList.contains('hidden') ? '' : document.querySelector('#modalBox').innerText);
      for (const [pts, title, first] of [[350, /Weekwinnaar!/, 'Sanne'], [100, /Vorige week werd je #3/, 'Oma Riet']]) {
        for (const size of [[392, 785], [360, 640]]) {
          const at = `${pts} points, ${size}`;
          const p = await t.phone({ size, db: new FakeDB({ scores: figs }), state: { ...player, wbDay: '', giftDay: '', wk: { ...player.wk, pts }, figOn: true, fig: { base: 'w30', hat: 'curlers' } } });
          await p.waitForSelector('#modalBox.welcome-card');
          t.ok(!/vorige week/i.test(await box(p)), at + ': the card leaves last week to the podium', await box(p));
          await p.click('#wbClose');
          await p.waitForSelector('#modalBox .fig-podium', { timeout: 5000 });
          const pod = await p.evaluate(() => { const b = document.querySelector('#modalBox'); return [b.querySelectorAll('.fp-fig canvas').length, b.querySelector('.fp.p1 b').textContent, b.scrollHeight <= b.clientHeight + 1]; });
          t.eq(pod, [2, first, true], at + ': the avatars on the blocks, the winner in the middle, no scrolling');
          t.ok(title.test(await box(p)), at + ': the place', await box(p));
          t.ok(!await p.evaluate(() => document.querySelector('#toast').classList.contains('on')), at + ': the coins message does not lie over it');
          await p.evaluate(() => document.querySelector('#lwOk').click()); await sleep(400);   // (it pulses: Playwright's own click would wait for it to stand still)
          t.eq(await p.evaluate(() => [S.weekWins, S.lastWeek, !!document.querySelector('#modal:not(.hidden) .fig-podium')]), [pts === 350 ? 1 : 0, null, false], at + ': judged once, gone after the button');
          await p.ctx.close();
        }
      }
    },
  },
  {
    // owner, 21 Dec, on stills of "won" (short) and "second" (long, the winner's figure bigger than the others):
    // "I want all to be the same size and to be a nice animation"
    name: 'Monday podium: one size for every result, every body at the same scale, the button works during the build-up, reduced motion shows the end at once',
    async run(t, { FakeDB, sleep }) {
      const F = require('../www/js/features/figure/figure.js'), before = '2026-09-21';
      const fam = {
        pRiet: { ...scores.pRiet, fig: F.encodeFig({ base: 'oma', outfit: 'sun', hat: 'feathers', back: 'goldwings', pet: 'cat' }) },   // a tall and wide drawing
        pEls: { ...scores.pEls, fig: F.encodeFig({ base: 'opa', outfit: 'sky' }) },
      };
      const plain = { pEls: scores.pEls }, four = { ...fam, pTom: { name: 'Tom', points: 90, level: 9, prevWk: oldWeek, prevWkPts: 200 } };
      // the welcome card first: the podium opens on our tap, so what happens in its first moments can be watched
      const open = async ({ pts = 270, db = fam, size = [392, 785], state = {}, calm = false }) => {
        const p = await t.phone({ size, db: new FakeDB({ scores: db }), state: { ...player, wbDay: '', giftDay: '', wk: { ...player.wk, pts }, figOn: true, fig: { base: 'w30', hat: 'curlers' }, ...state } });
        await p.waitForSelector('#modalBox.welcome-card');
        if (calm) await p.emulateMedia({ reducedMotion: 'reduce' });
        await p.evaluate(() => { window.__did = []; for (const [o, keys] of [[FX, ['burst', 'confetti', 'emoji']], [Sound, ['star', 'unlock', 'win']]]) for (const k of keys) o[k] = () => { __did.push(k); }; });
        await p.evaluate(() => document.querySelector('#wbClose').click());
        await p.waitForSelector('#lwOk');
        if (calm) await p.evaluate(() => Promise.all(document.querySelector('#modalBox').getAnimations().map(a => a.finished)));   // (the pop-up's own way in)
        return p;
      };
      const look = p => p.evaluate(() => {
        const box = document.querySelector('#modalBox'), px = e => e.getBoundingClientRect(), shown = e => { const c = e && getComputedStyle(e); return !!c && c.opacity === '1' && c.transform === 'none'; };
        return {
          h: box.offsetHeight, fits: box.scrollHeight <= box.clientHeight + 1 && getComputedStyle(box).overflowX === 'hidden'   // (wings may stick out as far as the pop-up's edge; nobody can slide it sideways)
            && [...box.querySelectorAll('h2, .wp-sub > *, .fp > b, .fp > small, .fp-blk, .wp-note, #lwOk')].every(e => px(e).left >= px(box).left - 1 && px(e).right <= px(box).right + 1), fit: +(box.style.getPropertyValue('--fit') || 1),
          text: box.innerText.replace(/\s+/g, ' '),
          // how many pixels one unit of each figure's drawing takes, and how far its feet (335 of the 343 units down, podium.js) are from its block's edge
          scale: [...box.querySelectorAll('.fp-fig canvas')].map(g => Math.round(px(g).width / 200 * 1000) / 1000),
          feet: [...box.querySelectorAll('.fp-fig canvas')].map(g => Math.round(Math.abs(px(g).top + px(g).height * 335 / 343 - px(g.closest('.fp').querySelector('.fp-blk')).top))),
          spots: [...box.querySelectorAll('.fp-fig')].map(e => Math.round(px(e).width) + 'x' + Math.round(px(e).height)),
          blocks: [1, 2, 3].map(n => box.querySelector('.fp.p' + n + ' .fp-blk')).map(b => b ? Math.round(px(b).height) : 0),
          here: [3, 2, 1].map(n => shown(box.querySelector('.fp.p' + n + ' .fp-fig')) && shown(box.querySelector('.fp.p' + n + ' .fp-blk'))),
          note: shown(box.querySelector('.wp-note')), moving: box.getAnimations({ subtree: true }).length,
        };
      });

      // the same height whatever the result, on the owner's phone and on small ones; nothing scrolls, and a small phone shows
      // every result equally big (the whole pop-up is drawn as on the owner's phone and scaled to the phone, core/modal.js fitBox)
      // (looked at with reduced motion, so the end picture can be measured at once; below: it is as high while it builds up)
      for (const size of [[392, 785], [360, 640], [320, 568]]) {
        const seen = {};
        for (const [name, o] of Object.entries({ won: { pts: 350 }, second: {}, ...(size[0] === 392 ? {
          third: { pts: 100 }, fourth: { pts: 100, db: four }, 'two players, no figures': { db: plain, state: { figOn: false } }, 'the Stijger line': { state: { prevWk: { id: before, pts: 60, v: 2 } } },
        } : {}) })) {
          const p = await open({ ...o, size, calm: true }), v = seen[name] = await look(p);
          t.ok(v.fits, `${size} ${name}: fits without scrolling`, v);
          await p.ctx.close();
        }
        t.eq([...new Set(Object.values(seen).map(v => v.h))].length, 1, size + ': one height for every result', Object.entries(seen).map(([k, v]) => k + ' ' + v.h));
        t.eq([...new Set(Object.values(seen).map(v => v.fit))].length, 1, size + ': every result equally big', Object.entries(seen).map(([k, v]) => k + ' ' + v.fit));
        if (size[0] === 392) t.eq(seen.won.fit, 1, 'full size on the owner\'s phone');
        if (process.env.SHOW) console.log('   podium', size.join('x'), 'fit', seen.won.fit, 'figure scale', seen.won.scale[0]);
        if (size[0] !== 392) continue;
        t.ok(/Weekwinnaar!.*werd je #1/.test(seen.won.text) && /werd je #2.*punten tellen/.test(seen.second.text) && /werd je #4.*Tom 200 pt/.test(seen.fourth.text) && /Stijger/.test(seen['the Stijger line'].text),
          'each result says its own', Object.values(seen).map(v => v.text));
        // the place is in the blocks, not in the size of the people: every figure drawn at one scale, standing on its block
        const v = seen.second;
        t.eq([v.scale.length, new Set(v.scale).size, new Set(v.spots).size, Math.max(...v.feet) <= 6], [3, 1, 1, true], 'three bodies at the same scale, feet on the blocks', v);
        t.ok(v.blocks[0] - v.blocks[1] >= 15 && v.blocks[1] - v.blocks[2] >= 15, 'first clearly higher than second, second than third', v.blocks);
        t.eq([seen['two players, no figures'].scale.length, new Set(seen['two players, no figures'].spots).size], [0, 1], 'emoji players get the same spots');
      }

      // the build-up: third, second, first, and the pop-up never changes size; sounds and sparkles come with it
      let p = await open({});
      const start = await look(p);
      t.eq([start.here[2], start.note], [false, false], 'it starts with the winner and the line still to come', start);
      await p.waitForFunction(() => __did.includes('unlock') && !document.querySelector('.week-pop.busy'), null, { timeout: 15000 }); await sleep(900);
      const end = await look(p);
      t.eq([end.here, end.note, end.h], [[true, true, true], true, start.h], 'all three stand there, the line is shown, the same size as at the start', end);
      t.eq(await p.evaluate(() => __did), ['star', 'star', 'star', 'unlock', 'burst', 'confetti'], 'a bell for each, then applause for the winner');
      await p.ctx.close();
      p = await open({ pts: 350 });
      await p.waitForFunction(() => __did.includes('win'), null, { timeout: 15000 });
      t.eq(await p.evaluate(() => __did.slice(-3)), ['win', 'burst', 'confetti'], 'my own win: the win tune and confetti');
      await p.ctx.close();

      // a tap in the middle of the build-up jumps to its end: everybody stands there, the button too, and the cheer comes once
      p = await open({});
      await sleep(500);
      t.ok(!(await look(p)).here[2], 'the build-up is under way');
      await p.mouse.click(196, 300); await sleep(500);
      const jumped = await look(p);
      t.eq([jumped.here, jumped.note, await p.evaluate(() => [document.querySelector('.week-pop').classList.contains('busy'), getComputedStyle(document.querySelector('.wp-ok')).opacity])], [[true, true, true], true, [false, '1']], 'a tap shows the end', jumped);
      await sleep(3000);
      t.eq(await p.evaluate(() => __did.filter(k => k !== 'star')), ['unlock', 'burst', 'confetti'], 'one cheer');
      await p.ctx.close();

      // the button itself, pressed in the middle of the build-up (a keyboard, a screen reader), closes it, and nothing plays afterwards
      p = await open({});
      await sleep(500);
      const mid = await look(p);
      t.ok(!mid.here[2] && mid.moving > 0, 'the build-up is under way', mid);
      await p.evaluate(() => document.querySelector('#lwOk').click());
      t.eq(await p.evaluate(() => [document.querySelector('#modal').classList.contains('hidden'), S.lastWeek]), [true, null], 'closed by the tap');
      const did = await p.evaluate(() => __did.length);
      await sleep(3200);
      t.eq([await p.evaluate(() => __did.length), p.errors], [did, []], 'no sound or confetti after it closed');
      await p.ctx.close();

      // a phone that cannot keep up draws the figures with half the dots, at the same size on the screen, once; a quick one keeps them all
      p = await open({});
      const size = () => p.evaluate(() => [...document.querySelectorAll('.fp-fig canvas')].map(c => [c.width, c.offsetWidth]));
      await sleep(900);
      const full = await size();
      await p.evaluate(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 70); });
      await sleep(1500);
      const half = await size();
      t.eq(half, full.map(([dots, wide]) => [Math.round(dots / 2), wide]), 'slow: half the dots, the same size', { full, half });
      await sleep(900);
      t.eq([await size(), p.errors], [half, []], 'only once');
      await p.ctx.close();

      // reduced motion: the end picture at once
      p = await open({ calm: true });
      const calm = await look(p);
      t.eq([calm.here, calm.note, calm.moving, calm.h], [[true, true, true], true, 0, start.h], 'everything stands there right away, nothing moves', calm);
      t.eq(await p.evaluate(() => __did), ['unlock'], 'one sound, no sparkles');
    },
  },
];
