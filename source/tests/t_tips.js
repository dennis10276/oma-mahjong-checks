'use strict';
/* "Wist je dat?" tips (features/welcome/tips.js): only on the home screen: the tip
   (always one that fits the player, never the same twice in a row), and no full stop after a one-sentence text. */
const keysFor = (p, st) => p.evaluate(st => { Object.assign(S, { seenSp: {}, daily: {}, stars: {} }, st); return homeTips().map(t => t[1]); }, st);
module.exports = [
  { name: 'tips: no tip in a level, none about the joker', async run(t, { startLevel }) {
    const p = await t.phone({ state: { name: 'Daan', level: 33, sunSeen: true } });
    await startLevel(p, 33);
    await p.waitForTimeout(2500);
    t.eq(await p.evaluate(() => [document.querySelectorAll('#game .tip-box').length, typeof specialTip, Object.keys(TEXT).includes('tip_joker')]), [0, 'undefined', false], 'nothing in the level');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'tips: the home tip fits the player (level, tools, what was met) and is never the same twice in a row', async run(t) {
    const p = await t.phone({ state: { name: 'Daan', level: 5, sunSeen: true } });
    t.ok(!(await keysFor(p, { level: 33 })).includes('joker'), 'no joker tip');
    t.ok(!(await keysFor(p, { level: 10 })).includes('peek'), 'no helper tip before the helpers are told about');
    const open = await keysFor(p, { level: 20 });
    t.ok(['peek', 'undo', 'helpFree'].every(k => open.includes(k)), 'helper tips (Spieken, Steen terugleggen, free on Monday) once they are open');
    const late = await keysFor(p, { level: 60 });
    t.ok(late.includes('peek') && !late.some(k => ['hint', 'shuffle', 'hintCost', 'toolsBack', 'stars'].includes(k)), 'at 50+ the same helper tips, nothing about Hint, Schudden or stars');
    t.ok((await keysFor(p, { level: 40 })).includes('shop'), 'the shop tip replaces the star tip');
    t.ok(!(await keysFor(p, { level: 40 })).some(k => ['ice', 'lock', 'trayPair', 'clock'].includes(k)), 'nothing about a tile not met yet');
    t.ok((await keysFor(p, { level: 40, seenSp: { ice: 1, clockMoves: 1 } })).filter(k => ['ice', 'clock'].includes(k)).length === 2, 'ice and clock tips after they were met');
    t.ok(!(await keysFor(p, { level: 1 })).includes('sunflower'), 'no tip about winning the sunflower theme (every player starts with it)');
    t.ok(!(await keysFor(p, { level: 40 })).includes('streak') && (await keysFor(p, { level: 40, daily: { '2026-01-01': 1 } })).includes('streak'), 'the streak tip once a daily puzzle was played');
    // shown on the home screen up to level 20: always one, a different one each time
    await p.evaluate(() => { Object.assign(S, { level: 20, seenSp: { ice: 1, lock: 1 }, lastTip: '' }); });
    const seq = [];
    for (let k = 0; k < 25; k++) seq.push(await p.evaluate(() => { renderHome(); const e = $('#homeTip'); return e.hidden ? null : e.querySelector('b').textContent; }));
    t.ok(seq.every(Boolean), 'always one tip');
    t.ok(seq.every((x, i) => !i || x !== seq[i - 1]), 'never the same twice in a row', seq);
    t.ok(new Set(seq).size > 2, 'and they vary');
    // 2.02: after level 20 only a tip this player has not seen before, then none (a calmer home)
    await p.evaluate(() => { Object.assign(S, { level: 40, tipsSeen: [], lastTip: '' }); });
    const late2 = [];
    for (let k = 0; k < 15; k++) late2.push(await p.evaluate(() => { renderHome(); const e = $('#homeTip'); return e.hidden ? null : e.querySelector('b').textContent; }));
    const shown = late2.filter(Boolean);
    t.ok(shown.length > 2 && new Set(shown).size === shown.length, 'after level 20 each tip once', late2);
    t.eq(late2.slice(-1), [null], 'and then none');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'tips: a one-sentence tip or film text has no full stop', async run(t) {
    const p = await t.phone({ state: { name: 'Daan', level: 5 } });
    const bad = await p.evaluate(() => Object.keys(TEXT).filter(k => /^(tip_|intro_|ic_|lc_|tp_|ck_)/.test(k)).flatMap(k => TEXT[k].map(s => [k, s]))
      .filter(([, s]) => typeof s === 'string' && s.trim().endsWith('.') && !/[.!?](\s|&nbsp;)+\S/.test(s.trim())).map(([k]) => k));
    t.eq(bad, [], 'no full stop after one sentence');
    // every other text of the game too (the owner, 23 Nov 2026: "Dont use . at the end of sentence if its just one sentence"); 22 Dec 2026: 50 texts still had one.
    // Left out: the pieces of a longer text (steps, the clock's lines, a second sentence that follows another one)
    const PART = ['mustStep1', 'mustStep2', 'mustStep3', 'clk_free', 'clk_within', 'clk_have', 'circleFullLife', 'worldOff', 'lossPct', 'lossBest', 'down1'];   // (lossPct, lossBest: loss.js takes the stop off when one stands alone; down1: down2 follows it)
    const more = await p.evaluate(PART => Object.keys(TEXT).filter(k => !PART.includes(k)).flatMap(k => [].concat(TEXT[k]).map(v => { try { return [k, typeof v === 'function' ? v('Anna', 3, 2) : v]; } catch (e) { return [k, '']; } }))
      .filter(([, s]) => typeof s === 'string' && /[^.]\.$/.test(s.trim()) && !/[.!?](\s|&nbsp;|<br>|<\/[a-z]+>)+\S/.test(s.trim())).map(([k, s]) => k + ': ' + s), PART);
    t.eq(more, [], 'no full stop after one sentence, all texts');
    t.eq(await p.evaluate(() => Object.keys(TEXT).filter(k => /^tip_/.test(k)).length), 10, 'the 10 tips of the pool (no gold, no joker, no sunflower prize)');
  }},
  // (the owner, 23 Dec 2026, on "Hartje verstuurd": "The tekst underneed get split terribly. Place "gezien... staan at the bottom"):
  // the line broke inside the quoted word, "gezien / 👀" staan. What belongs together stays on one line, on every phone.
  { name: 'texts: what belongs together is not split over two lines (a quoted word with its picture, a picture with its number)', async run(t) {
    const bad = [];
    for (const size of [[392, 785], [320, 568]]) for (const lang of ['nl', 'en']) {
      const p = await t.phone({ state: { name: 'Daan', level: 40, lang }, size });
      // the pieces of the open pop-up that must stand on one line; [] = the piece is not in the pop-up at all
      const rows = piece => p.evaluate(piece => {
        const w = document.createTreeWalker($('#modalBox'), NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode());) {
          const i = n.nodeValue.replace(/\u00a0/g, ' ').indexOf(piece); if (i < 0) continue;
          const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + piece.length);
          return [...new Set([...r.getClientRects()].map(q => Math.round((q.top + q.height / 2) / 8)))].length;
        }
        return 0;
      }, piece);
      const check = async (open, pieces) => { await p.evaluate(open); await p.waitForSelector('#modal:not(.hidden)'); for (const x of pieces) { const n = await rows(x); if (n !== 1) bad.push(`${size[0]} ${lang}: ${x} (${n ? 'on ' + n + ' lines' : 'not found'})`); } await p.evaluate(() => closeModal()); };
      await check(() => showHeartSent('Elisabeth-Marie'), [lang === 'nl' ? '"gezien 👀" staan' : '"seen 👀"', lang === 'nl' ? 'de app opent' : 'open the app']);
      await check(() => showHeartSent('Oma'), [lang === 'nl' ? '"gezien 👀" staan' : '"seen 👀"']);
      await check(() => confirmRestore({ name: 'Elisabeth-Marie', avatar: '🌷', level: 99, stars: { 1: 3, 2: 3 }, daily: {} }, 'ABC123'), [lang === 'nl' ? '⭐ 6 sterren' : '⭐ 6 stars']);
      await p.ctx.close();
    }
    t.eq(bad, [], 'on your phone and the smallest, Dutch and English');
  }},
];
