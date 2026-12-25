/* 2.02 part C (features/welcome, rewards/streak, family/ranking, rewards/tasks): one welcome card on the first home visit
   of the day instead of a row of pop-ups; at most one other start-up pop-up per app open; the streak on home, the
   calendar and the daily win screen; someone to beat when alone; the task chip says what it is. */
'use strict';

const TODAY = '2026-10-07';             // lib.js: the tests' fixed day (a Wednesday)
const day = n => { const d = new Date(2026, 9, 7 - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const daily = (...ns) => Object.fromEntries(ns.map(n => [day(n), 3]));
// a player whose card is due today (lib.js sets wbDay to today, so every other test skips the card)
const due = (extra = {}) => ({ name: 'Wiebe', pid: 'test-wb', level: 12, wbDay: '', giftDay: '', ...extra });
const cardOpen = p => p.waitForSelector('#modalBox.welcome-card', { timeout: 8000 }).then(() => true, () => false);
const events = (p, k) => Object.values(p.db.get('plays/test-wb') || {}).filter(e => e.k === k);
// on how many of 20 days the three tasks hold "Stuur een hartje"
async function heartDays(p) {
  let n = 0;
  for (let d = 1; d <= 20; d++) {
    await p.clock.setFixedTime(new Date(2026, 10, d, 15));
    n += await p.evaluate(() => { S.tasks = null; return ensureTasks().list.some(x => x.id === 'heart') ? 1 : 0; });
  }
  await p.clock.setFixedTime(new Date(TODAY + 'T15:00:00'));
  return n;
}
const flush = p => p.evaluate(() => flushLog && flushLog());

module.exports = [
  {
    // (owner 22 Dec: the card was "a wall of text") a long message shows two lines; "Lees meer" or a tap on the words opens it in full
    name: 'welcome C: a long heart message shows two lines with "Lees meer"; a tap shows every word and the card still fits',
    async run(t, { sleep, FakeDB }) {
      const long = 'Wat heb je dat goed gedaan vandaag, ik ben zo trots op jou! Kom je zondag weer koffie drinken met de hele familie? Dikke kus van ons allemaal hier.';
      const looks = {};
      for (const size of [[392, 785], [320, 568]]) {
        const p = await t.phone({ size, state: { name: 'Wiebe', pid: 'test-wb', level: 12 }, db: new FakeDB({ scores: {} }) });
        await p.evaluate(msg => { S.giftDay = ''; S.pendingHearts = [{ from: 'p1', name: 'Oma', t: 1, msg }, { from: 'p2', name: 'Opa', t: 2, msg: 'Goed zo!' }]; openWelcome(); }, long);
        await sleep(200);
        const read = () => p.evaluate(() => { const box = document.querySelector('#modalBox'); return { fits: box.scrollHeight <= box.clientHeight + 1,
          msgs: [...box.querySelectorAll('.wb-msg')].map(m => ({ lines: Math.round(m.getBoundingClientRect().height / parseFloat(getComputedStyle(m).lineHeight) / (parseFloat(getComputedStyle(box).zoom) || 1)), cut: m.scrollHeight > m.clientHeight + 1, more: !!m.parentNode.querySelector('.wb-read') })) }; });
        const shut = await read();
        t.eq(shut.msgs.map(m => [m.cut, m.more]), [[true, true], [false, false]], `${size.join('x')}: only the long one is shortened and gets the button`, shut);
        t.eq(await p.evaluate(() => { const r = document.querySelector('#modalBox .wb-read'), cs = getComputedStyle(r); return [r.tagName, cs.backgroundColor !== 'rgba(0, 0, 0, 0)', cs.boxShadow !== 'none', r.textContent]; }), ['BUTTON', true, true, 'Lees meer'], 'a real button');
        // (it lay full width over the heart back: both stand on the balloon's edge, "Lees meer" left and the heart back right)
        t.ok(await p.evaluate(() => { const a = document.querySelector('#modalBox .wb-read').getBoundingClientRect(), b = document.querySelector('#modalBox .wb-bub.has-more [data-back]').getBoundingClientRect(); return a.right + 4 <= b.left && Math.abs(a.bottom - b.bottom) < 3; }), `${size.join('x')}: "Lees meer" stands left of the heart back, not over it`);
        await p.click('#modalBox .wb-read'); await sleep(250);
        const open = await read();
        t.eq([open.msgs[0].cut, open.msgs[0].more, open.fits], [false, false, true], `${size.join('x')}: after the tap every word shows, the button is gone, the card fits`, open);
        t.ok(await p.evaluate(msg => document.querySelector('#modalBox .wb-msg').textContent.includes(msg), long), 'the whole message is there');
        looks[size.join('x')] = shut.msgs.map(m => m.cut);
        await p.ctx.close();
      }
      t.eq(looks['320x568'], looks['392x785'], 'the same on the smallest phone');
    },
  },
  {
    // the card held 3 hearts on a tall phone and 2 on a short one (it read the screen height): not the same on every phone
    name: 'welcome C: the card holds the same hearts on every phone size, the others follow in their own pop-up',
    async run(t, { FakeDB }) {
      const seen = {};
      for (const size of [[320, 568], [392, 785], [430, 932]]) {
        const p = await t.phone({ size, state: { name: 'Wiebe', pid: 'test-wb', level: 12 }, db: new FakeDB({ scores: {} }) });
        seen[size.join('x')] = await p.evaluate(() => {
          S.giftDay = ''; S.pendingHearts = [1, 2, 3, 4].map(i => ({ from: 'p' + i, name: 'Oma ' + i, t: i, msg: 'Goed bezig!' }));
          openWelcome();
          return { hearts: document.querySelectorAll('#modalBox .wb-heart').length, more: (document.querySelector('#modalBox .wb-more') || {}).textContent || '', later: S.pendingHearts.length };
        });
        await p.ctx.close();
      }
      const first = seen['392x785'];
      t.eq(first.hearts, 2, 'two hearts in the card on the owner\'s phone', first);
      t.ok(/2/.test(first.more) && first.later === 2, 'the other two are announced and wait for their own pop-up', first);
      t.eq([seen['320x568'], seen['430x932']], [first, first], 'the smallest and the biggest phone show exactly the same');
    },
  },
  {
    name: 'welcome C: a solo player gets one short card a day: greeting, gift by streak day, daily; nothing else pops up',
    async run(t, { sleep, FakeDB }) {
      const p = await t.phone({ state: due({ daily: daily(1, 2, 3), coins: 100 }), db: new FakeDB({ scores: {} }) });
      t.ok(await cardOpen(p), 'the card opens');
      const text = await p.evaluate(() => document.querySelector('#modalBox').innerText);
      t.ok(/Wiebe!/.test(text), 'greets by name', text);
      t.ok(/Dag 4/.test(text), 'the gift says which day of the streak it is', text);
      t.eq(await p.evaluate(() => [...document.querySelectorAll('#modalBox .wb-tile')].map(e => e.innerText.replace(/\s+/g, ' ').trim())), ['🔥 3 dagen op rij'], 'one tile: the streak (today\'s puzzle is the button under it)');
      t.eq(await p.evaluate(() => [document.querySelectorAll('#modalBox .wb-row').length, document.querySelectorAll('#modalBox .wb-heart').length]), [1, 0], 'only the gift above it: no empty sections');
      t.ok(await p.evaluate(() => !!document.querySelector('#wbPlay') && !!document.querySelector('#wbDaily')), 'two buttons: play and daily');
      const c0 = await p.evaluate(() => S.coins);
      await p.click('#wbGift'); await sleep(300);
      t.eq(await p.evaluate(c => S.coins - c, c0), 6, 'day 4 of the streak gives 6 coins');
      t.ok(/\+6 munten/.test(await p.evaluate(() => document.querySelector('#wbGift').innerText)), 'and the card says so');
      await p.click('#wbClose'); await sleep(1800);
      t.eq(await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden')), true, 'no gift pop-up after the card');
      t.eq(await p.evaluate(() => S.wbDay), TODAY, 'remembered for today');
      await flush(p); await sleep(300);
      t.eq(events(p, 'welcome').map(e => e.tap), ['close'], 'logged welcome {tap}');
      t.eq(events(p, 'gift').map(e => e.coins), [6], 'the gift is logged once');
      await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(2500);
      t.eq(await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden')), true, 'the same day: no card again');
    },
  },
  {
    name: 'welcome C: a gift left unopened is not lost; Spelen starts the level; level 1 and before the intro: no card',
    async run(t, { sleep, FakeDB }) {
      const p = await t.phone({ state: due({ coins: 50 }), db: new FakeDB({ scores: {} }) });
      t.ok(await cardOpen(p), 'the card opens');
      const c0 = await p.evaluate(() => S.coins);
      await p.click('#wbPlay'); await sleep(1200);
      t.eq(await p.evaluate(c => [S.coins - c, S.giftDay, __mj.G && __mj.G.key], c0), [5, TODAY, 'L12'], 'gift added (no streak: 5), level 12 started');
      for (const st of [{ level: 1 }, { seenIntro: false }]) {
        const q = await t.phone({ state: due(st), db: new FakeDB({ scores: {} }) });
        await q.waitForTimeout(3000);
        t.eq(await q.evaluate(() => !!document.querySelector('#modalBox.welcome-card') && !document.querySelector('#modal').classList.contains('hidden')), false, 'no card: ' + JSON.stringify(st));
        await q.ctx.close();
      }
    },
  },
  {
    name: 'welcome C: hearts and who passed you are in the card and their own pop-ups stay away; the week podium follows the card',
    async run(t, { sleep, FakeDB }) {
      const oldWeek = '2026-09-28';
      const db = new FakeDB({
        scores: {
          pMama: { name: 'Mama', avatar: '🌷', level: 30, points: 9000, t: 1, prevWk: oldWeek, prevWkPts: 200 },
          pOpa: { name: 'Opa', avatar: '🧓', level: 8, points: 100, t: 1, prevWk: oldWeek, prevWkPts: 50 },
        },
        hearts: { 'test-wb': { pMama: { name: 'Mama', t: Date.parse('2026-10-07T09:00:00') } } },
      });
      const p = await t.phone({ db, size: [360, 640], state: due({ name: 'Elisabeth-Marie', famBelow: ['pMama', 'pOpa'], wk: { id: oldWeek, v: 2, pts: 350 } }) });
      t.ok(await cardOpen(p), 'the card opens');
      await sleep(400);
      const text = await p.evaluate(() => document.querySelector('#modalBox').innerText);
      const flat = s => s.replace(/\s+/g, ' ').trim();
      t.eq(await p.evaluate(() => [...document.querySelectorAll('#modalBox .wb-heart')].map(e => [!!e.querySelector('.wb-face'), e.querySelector('.wb-bub b').textContent.trim(), e.querySelector('.wb-msg').textContent, !!e.querySelector('.wb-read')])),
        [[true, 'Mama 💛', 'stuurde je een hartje', false]], 'the heart: her face and a balloon with her name; a short text needs no "read more"');
      t.eq(flat(await p.evaluate(() => document.querySelector('#modalBox .wb-passed').innerText)), '🌷 Mama haalde je in met level 30 jij bent nu 2e', 'who passed you: her face, her level and your place');
      t.ok(await p.evaluate(() => !!document.querySelector('#modalBox .wb-passed .wb-face')), 'with her face');
      t.ok(!/vorige week/i.test(text), 'last week is for the podium', text);
      t.eq(await p.evaluate(() => [...document.querySelectorAll('#modalBox .wb-txt b, #modalBox .wb-txt small, #modalBox .wb-hi, #modalBox .wb-bub b, #modalBox .wb-msg, #modalBox .wb-tile b, #modalBox .wb-tile small, #modalBox .wb-go b')]
        .filter(e => { const cs = getComputedStyle(e); return cs.textOverflow === 'ellipsis' || e.scrollWidth > e.clientWidth + 1 || (cs.overflow !== 'visible' && e.scrollHeight > e.clientHeight + 1); }).map(e => e.textContent)), [], 'nothing cut off at 360 px with a long name');
      t.eq(await p.evaluate(() => [S.passedNews, S.lastWeek, S.pendingHearts.length]), [null, null, 0], 'taken by the card');
      await p.click('#modalBox [data-back="pMama"]'); await sleep(600);
      t.ok(!!db.get('hearts/pMama/test-wb'), 'a heart back is sent');
      t.ok(await p.evaluate(() => document.querySelector('[data-back="pMama"]').disabled), 'once');
      await p.click('#wbClose'); await sleep(800);
      // the week was won: the podium, then its trophy, then nothing else of these
      t.ok(/Weekwinnaar/.test(await p.evaluate(() => document.querySelector('#modalBox .week-podium') ? document.querySelector('#modalBox').innerText : '')), 'the podium right after the card');
      await p.evaluate(() => document.querySelector('#lwOk').click()); await sleep(400);   // (it pulses: Playwright's own click would wait for it to stand still)
      const m = await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden') ? '' : document.querySelector('#modalBox').innerText);
      t.ok(!/hartje voor jou|haalde je in|Vorige week/i.test(m), 'no hearts, passed or second podium pop-up', m);
      await p.evaluate(() => { while (!document.querySelector('#modal').classList.contains('hidden')) document.querySelector('#modalBox button:last-of-type').click(); });
      await sleep(2500);
      t.eq(await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden')), true, 'and none later');
      await flush(p); await sleep(300);
      t.eq(events(p, 'heart_back').length, 1, 'logged heart_back');
    },
  },
  {
    name: 'welcome C: at most one other start-up pop-up per app open, after the card; the rest waits for the next open',
    async run(t, { sleep, FakeDB }) {
      // the seat number and "70 or older?" are both due
      const p = await t.phone({ state: due({ seatNews: 42, oma70: undefined }), db: new FakeDB({ scores: {} }) });
      t.ok(await cardOpen(p), 'the card first');
      await p.click('#wbClose'); await sleep(1500);
      t.ok(/speler 42/i.test(await p.evaluate(() => document.querySelector('#modalBox').innerText)), 'then the seat number (first in order)');
      await p.click('#stLater'); await sleep(2500);
      t.eq(await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden')), true, 'not the question as well');
      await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(2500);
      t.ok(/70/.test(await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden') ? '' : document.querySelector('#modalBox').innerText)), 'the next open: the question');
    },
  },
  {
    name: 'streak C: the daily win notes the day, pays the day-3 milestone once, home and calendar show the streak',
    async run(t, { sleep, solve, FakeDB }) {
      const p = await t.phone({ state: { name: 'Wiebe', pid: 'test-wb', level: 12, daily: daily(1, 2), coins: 0 }, db: new FakeDB({ scores: {} }) });
      t.ok(/🔥\s*2\s+vandaag nog open/.test(await p.evaluate(() => document.querySelector('#btnDaily').innerText.replace(/Dagpuzzel/, ''))), 'home: the streak in its corner, today still open on the second line');
      await p.evaluate(d => __mj.startDaily(d), TODAY);
      await p.waitForFunction(d => __mj.G && __mj.G.key === 'D' + d, TODAY); await sleep(700);
      await solve(p, 4000);
      t.eq(await p.evaluate(d => S.dailyAt[d], TODAY), TODAY, 'played on the day itself');
      const mile = await p.evaluate(() => document.querySelector('#wStreakMile') && document.querySelector('#wStreakMile').innerText);
      t.ok(/3 dagen op rij! \+10/.test(mile || ''), 'the milestone line on the win screen', mile);
      t.eq(await p.evaluate(() => [S.streakPaid, S.streakRun]), [3, day(2)], 'paid 3 in this run');
      await p.click('#wMenu'); await sleep(1500);
      await p.evaluate(() => { while (!document.querySelector('#modal').classList.contains('hidden')) document.querySelector('#modalBox button').click(); });
      t.ok(/🔥 3/.test(await p.evaluate(() => document.querySelector('#btnDaily').innerText)), 'home: 🔥 3');   // (in the corner of the button since 22 Dec 2026: t_daily_row.js)
      // play it again: no second milestone
      const coins = await p.evaluate(() => S.coins);
      await p.evaluate(d => __mj.startDaily(d), TODAY);
      await p.waitForFunction(d => __mj.G && __mj.G.key === 'D' + d && !__mj.G.done, TODAY); await sleep(700);
      await solve(p, 4000);
      t.eq(await p.evaluate(() => !!document.querySelector('#wStreakMile')), false, 'a second win pays no milestone');
      await flush(p); await sleep(300);
      t.eq(events(p, 'streak').map(e => [e.n, e.coins]), [[3, 10]], 'logged streak {n, coins} once');
      t.ok(await p.evaluate(c => S.coins - c < 10, coins), 'no second 10 coins');
    },
  },
  {
    name: 'streak C: a missed day shows as "nog in te halen" and can be caught up; the 7-day milestone gives a title',
    async run(t, { sleep, solve, FakeDB }) {
      const p = await t.phone({ state: { name: 'Wiebe', pid: 'test-wb', level: 12, daily: daily(0, 2, 3, 4, 5, 6), streakPaid: 3, streakRun: day(6) }, db: new FakeDB({ scores: {} }) });
      await p.evaluate(() => __mj.show('daily')); await sleep(300);
      const cal = await p.evaluate(() => ({ catchDays: [...document.querySelectorAll('.cd.catch')].map(e => +e.textContent), btn: document.querySelector('#btnCatchUp').hidden ? '' : document.querySelector('#btnCatchUp').textContent, streak: document.querySelector('#dStreak').textContent }));
      t.eq(cal, { catchDays: [6], btn: '🔥 Haal gisteren in', streak: '🔥 6' }, 'yesterday open, the streak keeps 6');
      await p.click('#btnCatchUp');
      await p.waitForFunction(d => __mj.G && __mj.G.key === 'D' + d, day(1)); await sleep(700);
      await solve(p, 4000);
      t.eq(await p.evaluate(d => S.dailyAt[d], day(1)), TODAY, 'caught up today');
      t.ok(/7 dagen op rij! \+25/.test(await p.evaluate(() => document.querySelector('#wStreakMile')?.innerText || '')), '7 days: +25');
      t.ok(/Volhouder/.test(await p.evaluate(() => document.querySelector('#wStreakMile')?.innerText || '')), 'and the title');
      t.ok(await p.evaluate(() => S.owned.title.includes('ttl_streak7')), 'the title is owned');
      t.eq(await p.evaluate(() => ShopEconomy.buyItem ? ShopEconomy.buyItem(S, 'title', 'ttl_streak30').reason : 'earn_only'), 'earn_only', 'streak titles cannot be bought');
    },
  },
  {
    name: 'rival C: alone, a shadow row of last week; the record flag; no rank badge; with family the badge and no shadow',
    async run(t, { sleep, FakeDB }) {
      const p = await t.phone({ state: { name: 'Wiebe', pid: 'test-wb', level: 12, wk: { id: '2026-10-05', v: 2, pts: 120 }, prevWk: { id: '2026-09-28', v: 2, pts: 300 }, bestWeekPts: 400 }, db: new FakeDB({ scores: {} }) });
      t.eq(await p.evaluate(() => document.querySelector('#rankBadge').hidden), true, 'home: no "#1" when alone');
      await p.evaluate(() => __mj.show('ranking')); await sleep(500);
      const r = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#rankList .rrow')].map(e => e.classList.contains('ghost') ? 'ghost:' + e.querySelector('.rp').textContent + ':' + e.querySelector('.rk').textContent : 'me'), flag: !!document.querySelector('#rankList .prmark'), heart: !!document.querySelector('#rankList .ghost .heart-btn') }));
      t.eq(r, { rows: ['ghost:300:', 'me'], flag: true, heart: false }, 'last week above me, no place, no heart; the record flag on the track');
      t.ok(/Jij, vorige week/.test(await p.evaluate(() => document.querySelector('#rankList .rrow.ghost').innerText)), 'named as my own shadow');
      // near the record: the record is the goal
      await p.evaluate(() => { S.wk.pts = 380; renderRanking(); }); await sleep(300);
      t.ok(/Nog 21 pt\s+tot je record/.test(await p.evaluate(() => document.querySelector('#rankList .week-tile').innerText)), 'record nearer than the next cup (2.02 F: 21 beats a record of 400)');
      const q = await t.phone({ state: { name: 'Wiebe', pid: 'test-wb', level: 12, wk: { id: '2026-10-05', v: 2, pts: 120 }, prevWk: { id: '2026-09-28', v: 2, pts: 300 } },
        db: new FakeDB({ scores: { pMama: { name: 'Mama', avatar: '🌷', level: 30, points: 9000, t: 1, wk: '2026-10-05', wkV: 2, wkPts: 80 } } }) });
      await q.evaluate(() => fetchOnline()); await q.evaluate(() => renderHome()); await sleep(300);
      t.eq(await q.evaluate(() => document.querySelector('#rankBadge').hidden), false, 'with family: the badge');
      await q.evaluate(() => __mj.show('ranking')); await sleep(500);
      t.eq(await q.evaluate(() => document.querySelectorAll('#rankList .ghost').length), 0, 'no shadow when someone else played');
    },
  },
  {
    name: 'tasks C: the chip says "Taken 1/3", the heart task only with family, sending a heart does it',
    async run(t, { sleep, FakeDB }) {
      const p = await t.phone({ state: { name: 'Wiebe', pid: 'test-wb', level: 12 }, db: new FakeDB({ scores: {} }) });
      t.eq(await p.evaluate(() => document.querySelector('#taskDots').textContent), 'Taken 0/3', 'a label, not dots');
      await p.evaluate(() => { const T = __mj.ensureTasks(); __mj.taskProgress(T.list[0].id, T.list[0].goal); renderTaskChip(); });
      t.eq(await p.evaluate(() => document.querySelector('#taskDots').textContent), 'Taken 1/3', 'one done');
      // the heart task: over many days never for a player alone, sometimes with family
      const alone = await heartDays(p);
      t.eq(alone, 0, 'never alone');
      const lb = [{ id: 'pMama', name: 'Mama', avatar: '🌷', level: 30, points: 9000, t: 1 }];
      const q = await t.phone({ state: { name: 'Wiebe', pid: 'test-wb', level: 12 }, lb, db: new FakeDB({ scores: { pMama: lb[0] } }) });
      const fam = await heartDays(q);
      t.ok(fam > 3 && fam < 18, 'with family on some days', fam);
      await q.evaluate(() => { S.tasks = { date: todayKey(), chest: false, list: [{ id: 'pairs', goal: 20, prog: 0, done: false }, { id: 'levels', goal: 2, prog: 0, done: false }, { id: 'heart', goal: 1, prog: 0, done: false }] }; save(); });
      await q.evaluate(() => doSendHeart('pMama', 'Mama', null, '', false)); await sleep(300);
      t.eq(await q.evaluate(() => S.tasks.list[2].done), true, 'sending a heart does the task');
      t.ok(/Stuur een hartje/.test(await q.evaluate(() => { openTasks(); return document.querySelector('#modalBox').innerText; })), 'the task text');
    },
  },
  {
    name: 'welcome C: last week alone stays in the card, with its points as the target, and no podium follows',
    async run(t, { sleep, FakeDB }) {
      const p = await t.phone({ size: [360, 640], db: new FakeDB({ scores: {} }), state: due({ wk: { id: '2026-09-28', v: 2, pts: 350 } }) });
      t.ok(await cardOpen(p), 'the card opens');
      const text = await p.evaluate(() => document.querySelector('#modalBox').innerText);
      t.eq(await p.evaluate(() => document.querySelector('#modalBox .wb-week').innerText.replace(/\s+/g, ' ').trim().replace(/^\S+ /, '')), '350 punten vorige week Haal je dat weer?', 'points and the target, in full', text);
      await p.click('#wbClose'); await sleep(800);
      t.ok(!await p.evaluate(() => !!document.querySelector('#modal:not(.hidden) #lwOk')), 'no podium');
    },
  },
];
