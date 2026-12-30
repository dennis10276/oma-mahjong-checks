'use strict';
/* The prize cabinet (features/trophies): rows with steps, every step one prize. Two tabs: Prijzen (the nearest prize on
   top, every row a tile on a shelf with its bar, a tap shows the steps) and Statistieken (a letter with the numbers).
   The prizes from before the rows keep their id; the steps a player already passed are given once without a pop-up and
   without coins. A step won from then on pays 5 to 30 coins. The old 'In de flow' is no prize any more; the rainbow frame it gave is not earned any more
   (who has it keeps it, it stays in the shop). The prize frames come at 10, 25 and 40 prizes. */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OLD = 'l1 l5 l10 l20 l30 l50 l100 l150 l200 l250 l300 l350 p5 p20 s50 d1 d10 r3 r7 m100 m500 k5 h3 w1 cup_d early night'.split(' ');
const base = { name: 'Roos', theme: 'sunflower', bg: 'sunfield', seenIntro: true, seenTray: true };
// a player of some months: the old prizes she earned are in her save, the new steps are not
const oldSave = { ...base, level: 121, matches: 2600, bestStreak: 15, bestWinStreak: 6, weekWins: 1, since: '2026-08-01',
  trophies: { l1: '2026-08-01', l5: '2026-08-02', l10: '2026-08-03', l20: '2026-08-05', l30: '2026-08-09', l50: '2026-08-20', l100: '2026-09-20', m100: '2026-08-02', m500: '2026-08-10', r3: '2026-08-04', r7: '2026-08-08', w1: '2026-09-01' },
  stats: { hearts: 4, heartsSent: 30, chests: 2, cups: 5, playSec: 90000 } };
const openPrizes = async p => { await p.evaluate(() => { document.querySelector('#modal').classList.add('hidden'); show('trophies'); }); await sleep(250); };
const screen = p => p.evaluate(() => ({
  count: $('#trCount').textContent, tabs: [...document.querySelectorAll('#trophies .pz-tabs button')].map(b => b.textContent.trim().replace(/^\S+\s/, '')),
  top: ($('#trophies .prow .pr-top b') || {}).textContent, cups: [...document.querySelectorAll('#trophies .cup')].map(c => c.dataset.row),
  text: $('#trophies').textContent, wide: document.documentElement.scrollWidth > innerWidth,
  cut: [...document.querySelectorAll('#trophies .cup > b, #trophies .pr-top b, #trophies .pz-tabs button')].filter(b => b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth).map(b => b.textContent),
}));

module.exports = {
  name: 'Prizes: rows with steps, the old prizes kept, two tabs, steps pop-up, the letter, Dutch and English',
  async run(t) {
    // ---- the list itself
    let p = await t.phone({ state: { ...base, level: 1 } });
    const list = await p.evaluate(() => ({ ids: TROPHIES.map(x => x.id), pay: PRIZE_ROWS[0].steps.map((n, i) => TROPHIES[i].coins),
      feast: ['2026-12-25', '2026-04-05', '2026-04-06', '2026-05-14', '2026-05-24', '2026-07-01', '2027-03-28'].filter(isFeastDay), months: (S.daily = Object.fromEntries([...Array(28)].map((_, i) => ['2026-02-' + String(i + 1).padStart(2, '0'), 1]).concat([['2026-03-01', 3]])), fullMonths()), wear: (S.daily = {}, PRIZE_ROWS.find(r => r.id === 'wear').val()),
      texts: ['nl', 'en'].flatMap(l => { S.lang = l; return TROPHIES.filter(x => !x.name || !x.desc || /^(pz_|tr_)/.test(x.name + x.desc) || /undefined|NaN/.test(x.name + x.desc)).map(x => l + ' ' + x.id); }),
      rows: (S.lang = 'nl', PRIZE_ROWS.map(r => r.id)), rising: PRIZE_ROWS.every(r => r.steps.every((n, i) => !i || n > r.steps[i - 1])) }));
    t.eq(OLD.filter(id => !list.ids.includes(id)), [], 'every old prize (but In de flow) is still a prize under its own id');
    t.eq(list.pay, [5, 10, 15, 20, 25, 30, 30, 30, 30, 30, 30, 30, 30], 'coins per step: 5 more each step, up to 30');
    t.eq(list.feast, ['2026-12-25', '2026-04-05', '2026-04-06', '2026-05-14', '2026-05-24', '2027-03-28'], 'holidays: the fixed days and Easter with what follows from it');
    t.eq(list.months, 1, 'Hele maand: February with all its 28 days is one month, one day of March is none');
    t.ok(list.wear < 10, 'Kledingkast: a new player has not won its first step yet', list.wear);
    t.eq(new Set(list.ids).size, list.ids.length, 'no id twice');
    t.eq(list.texts, [], 'every prize has a name and an ask in Dutch and English');
    t.ok(list.rising, 'the steps of a row rise');

    // ---- a new player: 18 rows (no In de flow), nothing won, a short letter
    await openPrizes(p);
    let s = await screen(p);
    t.eq(s.tabs, ['Prijzen', 'Statistieken'], 'two tabs');
    t.eq(s.cups.length, 18, 'a new player sees 18 rows');
    t.ok(!s.cups.includes('c'), 'In de flow is no row');
    t.ok(/^🏅 0\/\d+$/.test(s.count), 'nothing won yet', s.count);
    t.ok(!/🪙/.test(s.text), 'the cabinet itself shows no coins');
    await p.evaluate(() => document.querySelector('#trophies .pz-tabs button[data-tab="stats"]').click()); await sleep(400);
    let letter = await p.evaluate(() => ({ text: $('#trophies .nl-letter').textContent, lines: document.querySelectorAll('#trophies .nl-letter p:not(.since)').length }));
    t.ok(letter.text.includes('Lieve Roos,'), 'the letter greets by name', letter.text);
    t.eq(letter.lines, 0, 'a new player gets no lines with a zero in them');
    await p.close();

    // ---- an old save: the passed new steps come without a pop-up, the old ones keep theirs
    for (const size of [[392, 785], [320, 568]]) {
      p = await t.phone({ state: oldSave, size });
      await p.evaluate(() => show('home')); await sleep(200);
      const got = await p.evaluate(() => ({ v: S.prizeV, won: Object.keys(S.trophies), home: $('#trophyCount').textContent, coins: S.coins }));
      t.ok(got.v === 1 && ['m2000', 'r14', 'run3', 'run5', 'give5', 'give25', 'h3'].every(id => got.won.includes(id)), 'every passed step is given once, without a pop-up', got.won.join(' '));
      t.eq(got.coins, await p.evaluate(() => S.coins), 'passed steps pay nothing');
      const fresh = await p.evaluate(() => { const c = S.coins; const out = newTrophies().map(x => x.id); return { out, paid: S.coins - c }; });
      t.eq([fresh.out, fresh.paid], [[], 0], 'the next win shows none of them and pays nothing');
      // 26 hearts where the open step asks 25: the prize comes after the next win, until then the bar is full and not past its step
      await p.evaluate(() => { S.stats.hearts = 26; }); await openPrizes(p);
      t.eq(await p.evaluate(() => $('#trophies .cup[data-row="h"] .bar b').textContent), '25 / 25', 'a bar never shows more than its step asks');
      const paid = await p.evaluate(() => { const c = S.coins; const out = newTrophies().map(x => x.id + ' ' + x.name); return { out, paid: S.coins - c }; });
      t.eq(paid, { out: ['h25 Hartjes'], paid: 10 }, 'a step won now pays its coins once (the second step: 10), under the name of its row');
      t.eq(await p.evaluate(() => newTrophies().length), 0, 'and nothing twice');
      await openPrizes(p);
      s = await screen(p);
      t.eq(s.count, await p.evaluate(() => `🏅 ${trophyCount()}/${trophyTotal()}`), 'the count on top');
      t.eq(got.home.split('/')[1], s.count.split('/')[1], 'home and the cabinet count the same prizes');
      t.ok(s.top && s.cups.length === 18, 'the nearest prize stands on top, 18 rows under it', s.top);
      t.ok(!s.wide && !s.cut.length, `nothing is cut off at ${size[0]} wide`, s.cut);
      t.ok(!/🪙/.test(s.text), 'no coins on the screen');
      // the nearest: the row furthest towards its next step
      const near = await p.evaluate(() => { const all = PRIZE_ROWS.map(r => [r, rowState(r)]).filter(x => x[1].next).sort((a, b) => b[1].part - a[1].part); return tx('pz_' + all[0][0].id); });
      t.eq(s.top, near, 'the top row is the nearest prize');
      // a tap on a tile: its steps
      await p.evaluate(() => document.querySelector('#trophies .cup[data-row="m"]').click()); await sleep(300);
      const steps = await p.evaluate(() => ({ n: document.querySelectorAll('#modalBox .pr-step').length, won: document.querySelectorAll('#modalBox .pr-step.won').length, now: ($('#modalBox .pr-step.now') || {}).textContent,
        text: $('#modalBox').textContent, fits: $('#modalBox').getBoundingClientRect().bottom <= innerHeight + 1 && $('#modalBox').scrollWidth <= $('#modalBox').clientWidth + 1, btn: getComputedStyle($('#prClose')).backgroundColor }));
      t.eq([steps.n, steps.won], [6, 3], 'six steps of Paren, three won');
      t.ok(/5\.000/.test(steps.now) && /2\.600/.test(steps.now), 'the step she is on shows how far', steps.now);
      t.ok(/5\.000 paren\s*2\.600 \/ 5\.000\+20 🪙/.test(steps.text.replace(/\u00a0/g, ' ')) && (steps.text.match(/🪙/g) || []).length === 3 && steps.fits, 'the three open steps show their coins, the won ones do not, and it fits', steps.text);
      await p.evaluate(() => $('#prClose').click()); await sleep(200);
      t.ok(await p.evaluate(() => $('#modal').classList.contains('hidden')), 'Sluiten closes it');
      // Statistieken: the letter, no time played, no chests
      await p.evaluate(() => document.querySelector('#trophies .pz-tabs button[data-tab="stats"]').click()); await sleep(400);
      letter = await p.evaluate(() => ({ text: $('#trophies .nl-letter').textContent, wide: document.documentElement.scrollWidth > innerWidth, nums: [...document.querySelectorAll('#trophies .nl-letter p b')].map(b => b.textContent) }));
      t.ok(/Je speelde 120 levels uit/.test(letter.text) && /2\.600 paren/.test(letter.text) && /1 augustus 2026/.test(letter.text), 'the letter tells the numbers', letter.text);
      t.ok(!letter.nums.includes('0') && !/schatkist|\buur\b|\bmin\b/i.test(letter.text) && !letter.wide, 'no zeros, no chests, no time played', letter.text);
      await p.evaluate(() => { S.lang = 'en'; renderTrophies('stats'); }); await sleep(100);
      const en = await p.evaluate(() => $('#trophies').textContent);
      t.ok(/Dear Roos,/.test(en) && /You finished 120 levels/.test(en) && /Statistics/.test(en) && /August 1, 2026|1 August 2026/.test(en), 'English too', en);
      await p.evaluate(() => { document.querySelector('#trophies .pz-tabs button[data-tab="prizes"]').click(); }); await sleep(400);
      s = await screen(p);
      t.ok(!s.wide && !s.cut.length, `English fits at ${size[0]} wide`, s.cut);
      // a player without a name gets a greeting without a hole in it
      t.ok(await p.evaluate(() => { S.name = ''; renderTrophies('stats'); return $('#trophies .nl-letter h3').textContent; }) === 'Hello,', 'no name: Hello,');
      // the cabinet always opens on Prijzen ("Bekijk de prijzenkast" after a win must show the prize, not the letter)
      await p.evaluate(() => { show('home'); show('trophies'); }); await sleep(200);
      t.eq(await p.evaluate(() => $('#trophies .pz-tabs button.on').dataset.tab), 'prizes', 'the cabinet opens on Prijzen again');
      // ---- the owner 25 Dec: "in the trophy cabinet I can move it to the right a small bit. I want that not to happen": with many prizes
      // (the shine of gold and diamant) nothing on the screen can be dragged sideways, and no other screen either
      await p.evaluate(() => { TROPHIES.slice(0, 65).forEach(x => { S.trophies[x.id] = '2026-12-01'; }); S.name = 'Roos'; S.lang = 'nl'; });
      const loose = await p.evaluate(() => [...document.querySelectorAll('section.screen')].map(x => x.id).filter(id => id !== 'game').flatMap(id => { show(id);
        return [...document.querySelectorAll('#' + id + ', #' + id + ' *')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1).map(e => id + ' ' + (e.id || e.className) + ' ' + e.scrollWidth + '>' + e.clientWidth); }));
      t.eq(loose, [], `no screen can be dragged sideways at ${size[0]} wide`);
      await openPrizes(p);
      // the shine is the tile's own (no rays turning behind it), by material: diamant 100, goud 70, zilver 50, brons 30, hout none
      const shine = await p.evaluate(() => { const e = document.querySelector('#trophies .cup .ptile'), on = n => { e.className = e.className.replace(/tier\d/, 'tier' + n); };
        return { rays: document.querySelectorAll('#trophies .pz-rays').length,
          glow: [0, 1, 2, 3, 4].map(n => { on(n); return +getComputedStyle(e).getPropertyValue('--sh') || 0; }),
          glint: [0, 1, 2, 3, 4].map(n => { on(n); const a = getComputedStyle(e.querySelector('i')); return a.display === 'none' ? 0 : +a.opacity; }) }; });
      t.eq(shine, { rays: 0, glow: [0, 0.3, 0.5, 0.7, 1], glint: [0, 0, 0, 0.4, 1] }, 'the shine: only the tile; glow hout 0, brons 30, zilver 50, goud 70, diamant 100; the sliding glint only on diamant, faint on goud');
      // a swipe goes to Statistieken (the right tab: the finger moves left) and back; a swipe up and down is the list's own
      const onTab = () => p.evaluate(() => [$('#trophies .pz-tabs button.on').dataset.tab, Math.round($('#trophyGrid').getBoundingClientRect().left), Math.round($('#pzLetter').getBoundingClientRect().left)]);
      const swipe = async (dx, dy) => { const x = size[0] / 2, y = size[1] * .6; await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(x + dx * i / 6, y + dy * i / 6); await p.mouse.up(); await sleep(450); };
      const pad = (await onTab())[1];
      await swipe(-90, 6);
      t.eq(await onTab(), ['stats', pad - size[0], pad], 'a swipe to the left shows Statistieken, the prizes are off the screen');
      t.ok(await p.evaluate(() => $('#modal').classList.contains('hidden')), 'a swipe opens no steps');
      await swipe(-90, 0);
      t.eq((await onTab())[0], 'stats', 'there is nothing past Statistieken');
      await swipe(90, -6);
      t.eq(await onTab(), ['prizes', pad, pad + size[0]], 'a swipe to the right comes back to Prijzen');
      await swipe(8, 120);
      t.eq(await onTab(), ['prizes', pad, pad + size[0]], 'a swipe up or down changes no tab');
      // left in the middle of a slide and opened again: it stays on Prijzen
      await p.evaluate(() => { document.querySelector('#trophies .pz-tabs button[data-tab="stats"]').click(); show('home'); show('trophies'); }); await sleep(450);
      t.eq(await onTab(), ['prizes', pad, pad + size[0]], 'opened again in the middle of a slide: still on Prijzen');
      await swipe(14, 0);
      t.eq(await onTab(), ['prizes', pad, pad + size[0]], 'a short pull springs back: the screen never rests half way');
      await p.close();
    }

    // ---- In de flow: no prize any more, also for who had it; the rainbow frame is not earned any more (owner 25 Dec)
    p = await t.phone({ state: { ...oldSave, trophies: { ...oldSave.trophies, c5: '2026-09-07' } } });
    await openPrizes(p);
    s = await screen(p);
    t.ok(s.cups.length === 18 && !s.cups.includes('c') && !/In de flow/.test(s.text), 'who had In de flow sees no row for it');
    t.eq(await p.evaluate(() => { S.owned.frame = S.owned.frame.filter(id => id !== 'rainbow'); S.stats.flows = 9; S.bestCombo = 7; syncEarnedFrames(); const no = frameOk('rainbow'); S.owned.frame.push('rainbow'); return [no, frameOk('rainbow')]; }), [false, true], 'the rainbow frame is not earned with pairs in a row any more; who has it keeps it');
    t.eq(await p.evaluate(() => { const all = TROPHIES.map(t => t.id), at = n => { S.trophies = Object.fromEntries(all.slice(0, n).map(id => [id, '2026-12-01'])); return ['bronze', 'silver', 'gold', 'diamond'].map(id => FRAMES.find(f => f.id === id).earned()); }; return [at(9), at(10), at(24), at(25), at(39), at(40), at(64), at(65)].map(r => r.filter(Boolean).length); }), [0, 1, 1, 2, 2, 3, 3, 4], 'the prize frames come at 10, 25, 40 and (Diamant) 65 prizes');
    // the rainbow frame is gone (owner 25 Dec: "who has it keeps it fine, but don't put it in a shop"): its owner sees and wears it, nobody else sees or buys it
    t.eq(await p.evaluate(() => { const pick = () => { askName(); const has = !!document.querySelector('#modalBox .frm[data-f="rainbow"]'); closeModal(); return has; };
      S.owned.frame = S.owned.frame.filter(id => id !== 'rainbow'); S.coins = 9999; const without = [pick(), ShopEconomy.buyItem(S, 'frame', 'rainbow', {}).ok, ShopEconomy.canGiftShopItem('frame', 'rainbow')];
      S.owned.frame.push('rainbow'); return [...without, pick(), ShopEconomy.equipItem(S, 'frame', 'rainbow', {}).ok !== false && ShopEconomy.resolveEquippedItem(S, 'frame')]; }), [false, false, false, true, 'rainbow'], 'the rainbow frame: not shown, sold or given to who lacks it; its owner picks and wears it');
    t.ok(await p.evaluate(() => trophyCount() <= trophyTotal()), 'never more won than there are');

    // ---- Doorzetter: a level won after five lost tries
    await p.evaluate(() => __mj.startLevel(92));
    await p.waitForFunction(() => __mj.G && __mj.G.level === 92 && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
    const grit = await p.evaluate(() => { S.fails[G.key] = 5; G.elapsed = 100; G.tStart = 0; win(); return { n: S.stats.gritWins, won: !!S.trophies.grit1, left: S.fails[G.key], feast: (S.stats.feasts || 0) === (isFeastDay(todayKey()) ? 1 : 0) }; });
    t.eq(grit, { n: 1, won: true, left: undefined, feast: true }, 'a win after five losses counts for Doorzetter, a win on a holiday for Feestdagen');
    await p.close();
  },
};
