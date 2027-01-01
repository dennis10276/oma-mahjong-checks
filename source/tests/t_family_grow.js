'use strict';
/* Families that grow (owner, 19 Dec 2026: "We need players to want to create their own families and mostly invite more
   people", then "update privacy page and ok" on the proposal): the free places in the ranking and the win box, the +2
   places told to an invited player and to the family, a full family that is no dead end, the panel's new buttons, the
   inviter hearing who joined (a row in the welcome card; Welkomstbloemen once), and the family week goal with its Monday chest
   (a row in the card too, since 24 Dec 2026: t_fewer_popups.js).
   Names are invented. */
const T = '2026-10-07', WK = '2026-10-05', LAST = '2026-09-28', NOW = Date.parse(T + 'T15:00:00');
const init = () => { window.__familyLaunch = true; };
const line = (name, wkPts, more = {}) => ({ name, avatar: '🌷', frame: 'none', points: 900, level: 40, wk: WK, wkPts, wkV: 2, t: NOW - 7200e3, ...more });
const ME = 'test-daan';
const others = { p1: line('Oma', 310), p2: line('Henk', 255), p3: line('Lisa', 190), p4: line('Tim', 95) };
const meLine = line('Daan', 160, { level: 24 });
function famDB(c = {}, more = {}) {
  const members = Object.fromEntries(Object.entries({ ...others, [ME]: meLine }).map(([pid, m], i) => [pid, { ...m, j: 1, t: NOW - 864e6 + i * 1000 }]));
  return { scores: { ...others, [ME]: meLine }, circles: { c1: { name: 'Familie Jansen', owner: ME, kind: 'founder', cap: 8, n: 5, t: NOW - 864e6, members, ...c } },
    myCircles: { [ME]: { c1: NOW - 864e6 } }, founders: { count: 14, of: { [ME]: 9 }, free: { [ME]: 'c1' } }, ...more };
}
const STATE = { name: 'Daan', pid: ME, level: 24, theme: 'sunflower', bg: 'sunfield', seen: { all: 1 }, circleCur: 'c1', rankScope: 'fam', econV: 2,
  wk: { id: WK, v: 2, pts: 160, day: T, dayWins: 1, dayPts: 25, cups: [] }, prevWk: { id: LAST, pts: 110, v: 2 } };
const ready = p => p.waitForFunction(() => Fam.loaded, null, { timeout: 10000 });
const quiet = p => p.evaluate(() => { try { closeModal(); } catch (e) { } });
const winScreen = async (p, startLevel, sleep, lv) => {
  await startLevel(p, lv);
  await p.waitForFunction(() => __mj.G && __mj.G.key && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
  await p.evaluate(() => win());
  await p.waitForSelector('#wNext', { timeout: 8000 }); await sleep(400);
};
// click through the game's own pop-ups after a win (new trophies ...) until `done` holds
const rewardsThrough = async (p, done, sleep) => {
  for (let i = 0; i < 20; i++) {
    if (await p.evaluate(done)) return true;
    const b = await p.evaluate(() => document.querySelector('#modal').classList.contains('hidden') ? '' : (document.querySelector('#modalBox #trOk, #modalBox #tlOk, #modalBox #fnLater, #modalBox #hrOk') || {}).id || '');
    if (b) await p.evaluate(id => document.getElementById(id).click(), b);
    await sleep(400);
  }
  return false;
};
const modalText = p => p.evaluate(() => document.querySelector('#modalBox').innerText.replace(/\s+/g, ' '));

module.exports = [
  {
    name: 'family grow: the ranking and the win box show the free places with an invite button (not full, not grandma, not Iedereen)',
    async run(t, { FakeDB, sleep, startLevel }) {
      const p = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: STATE });
      await ready(p); await quiet(p);
      await p.evaluate(() => show('ranking')); await sleep(900);
      const row = await p.evaluate(() => { const r = document.querySelector('#rankList .rl-scroll .empty-seats'); return r && r.innerText.replace(/\s+/g, ' '); });
      t.ok(row && /Nog 3 plekken vrij/.test(row) && /Wie mist er nog\?/.test(row), 'the dashed row: 3 of 8 places free', row);
      await p.click('#rankList #rkSeatsInvite'); await sleep(700);
      t.ok(/Uitnodigen|Stuur deze link/.test(await modalText(p)), 'its button sends the invite', await modalText(p));
      await quiet(p);
      // (the win screen's family box has no row of free places any more: the owner chose the calm win screen, 24 Dec 2026)
      await winScreen(p, startLevel, sleep, 24);
      t.eq(await p.evaluate(() => !!document.querySelector('#wFamily .fam-seat, #wSeatsInvite')), false, 'the win screen\'s family box has no row of free places');
      await p.evaluate(() => { leaveModal(); show('ranking'); }); await sleep(600);
      // Iedereen: nothing about my family's places
      await quiet(p); await p.evaluate(() => { S.rankScope = 'world'; renderRanking(); }); await sleep(400);
      t.eq(await p.evaluate(() => !!document.querySelector('#rankList .empty-seats')), false, 'not on 🌐 Iedereen');
      t.eq(p.errors, [], 'no page errors');

      // a full family: no row
      const full = await t.phone({ db: new FakeDB(famDB({ cap: 5 })), init, day: T, state: STATE });
      await ready(full); await quiet(full); await full.evaluate(() => show('ranking')); await sleep(900);
      t.eq(await full.evaluate(() => !!document.querySelector('#rankList .empty-seats')), false, 'a full family shows no free places');
      // grandma mode: no row
      const oma = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: { ...STATE, name: 'OmaTest' } });
      await ready(oma); await quiet(oma);
      t.ok(await oma.evaluate(() => careMode()), 'OmaTest plays in grandma mode');
      await oma.evaluate(() => show('ranking')); await sleep(900);
      t.eq(await oma.evaluate(() => !!document.querySelector('#rankList .empty-seats')), false, 'never in grandma mode');
    },
  },
  {
    name: 'family grow: the panel says my seat number and the +2 places, with the new buttons; leaving as owner says who takes over',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB(famDB({ cap: 10, n: 5, bonus: { p3: 'cx' }, lastBonus: 'p3' })), init, day: T, state: STATE });
      await ready(p); await quiet(p);
      await p.evaluate(() => { show('ranking'); openCircles(); }); await sleep(500);
      const txt = await modalText(p);
      t.ok(txt.includes('Jij bent speler 9 van de eerste 250') && !/Nog \d+ plekken bij de eerste 250/.test(txt), 'a player with a seat hears their number, not the places left', txt);
      t.ok(txt.includes('Lisa begon een eigen familie: +2 plekken'), 'the +2 places, short', txt);
      t.ok(txt.includes('5 van 10 plekken') || /5 .* 10/.test(txt), 'the places count includes them', txt);
      const layout = await p.evaluate(() => ({ row: [...document.querySelectorAll('#modalBox .fp-row button')].map(b => b.textContent.trim()),
        quiet: [...document.querySelectorAll('#modalBox .fp-quiet button')].map(b => b.textContent.trim()) }));
      t.eq(layout.row, ['➕ Nieuwe familie'], 'one row: only the new family; joining goes by link (owner, 31 Dec 2026)');
      t.eq(await p.evaluate(() => document.querySelector('#modalBox #ciCode').textContent.trim()), 'Ik heb een code', 'who still has a code finds one small line');
      t.eq(layout.quiet, ['🚪 Familie verlaten', 'Sluiten'], 'a quiet row: leave, close');
      const fits = await p.evaluate(() => [...document.querySelectorAll('#modalBox .fp-row button')].every(b => b.scrollWidth <= b.clientWidth + 1));
      t.ok(fits, 'the button fits on one line');
      await p.click('#ciLeave'); await sleep(400);
      t.ok((await modalText(p)).includes('Een ander uit de familie wordt dan eigenaar'), 'the owner is told someone else takes over');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'family grow: a full family is no dead end for a new player: a family of their own (regression: only "Begrepen!" before)',
    async run(t, { FakeDB, sleep }) {
      const seed = famDB({ n: 8, cap: 8 });
      seed.invites = { KX7P2QRM: { cid: 'c1', by: 'p1', bn: 'Oma', t: NOW } };
      seed.founders = { count: 14 };
      seed.myCircles = {};
      const p = await t.phone({ db: new FakeDB(seed), init, day: T, state: { name: 'Sanne', pid: 'test-sanne', level: 2, theme: 'sunflower', bg: 'sunfield', seen: { all: 1 } } });
      await p.evaluate(() => window.__mjBoot); await quiet(p);
      await p.evaluate(() => offerInvite('KX7P2QRM')); await sleep(900);
      const txt = await modalText(p);
      t.ok(/Deze familie is vol/.test(txt), 'it says the family is full', txt);
      t.ok(/Of begin je eigen familie: een jaar gratis zodra je level 85 haalt(?!\.)/.test(txt), 'and offers a family of her own, with the true free-year rule', txt);
      t.ok(!!await p.$('#ivOwn'), 'with a button for it');
      await p.click('#ivOwn'); await sleep(600);
      t.ok(!!await p.$('#ciName'), 'the button starts a new family');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'family grow: an invited player reads about the +2 places at their seat in the family screen, and once a week later after a win',
    async run(t, { FakeDB, sleep, startLevel }) {
      const SAN = 'test-sanne';
      const seed = famDB({}, { founders: { count: 15, of: { [SAN]: 15 } } });
      seed.circles.c1.owner = 'p1';
      seed.circles.c1.members[SAN] = { ...line('Sanne', 40, { level: 11 }), j: 1, t: NOW - 8 * 864e5, via: 'KX7P2QRM' };
      seed.circles.c1.n = 6;
      seed.myCircles = { [SAN]: { c1: NOW - 8 * 864e5 } };
      const st = { ...STATE, name: 'Sanne', pid: SAN, level: 11, invitedBy: { c1: 'Oma' } };
      const p = await t.phone({ db: new FakeDB(seed), init, day: T, state: st });
      await ready(p); await sleep(1500);
      t.eq(await p.evaluate(() => modalFree()), true, 'no pop-up about the seat');
      await p.evaluate(() => { show('ranking'); openCircles(); }); await sleep(500);
      const txt = await modalText(p);
      t.ok(/Jij bent speler 15 van de eerste 250/.test(txt), 'the family screen says the place', txt);
      t.ok(!/Je mag één eigen familie|2 plekken bij/.test(txt), 'and no long text under it (the owner, 24 Dec 2026: "strip this text. showing the +family sign is enough explaination")', txt);
      await quiet(p);
      // after a win: who wants to join? The invite is for the family she plays in, and nobody asks her to start one
      await winScreen(p, startLevel, sleep, 11);
      const promo = await p.evaluate(() => document.querySelector('#wFamPromo')?.innerText || '');
      t.eq(promo, 'Ken je iemand die wil meedoen?', 'the win screen asks for someone from outside the game');
      await p.evaluate(() => document.querySelector('#wFamPromo').click());
      await rewardsThrough(p, () => curScreen === 'ranking' && !modalFree() && !document.querySelector('#modalBox #trOk, #modalBox #tlOk'), sleep);
      t.eq(await p.evaluate(() => [Object.keys(Fam.list), S.circleCur]), [['c1'], 'c1'], 'the invite is for her family: no second one is made');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'family grow: the inviter reads once in the welcome card that Lisa plays now, with a heart to send; Welkomstbloemen is told by the clothes pop-up; the news says it',
    async run(t, { FakeDB, sleep }) {
      const seed = famDB();
      seed.circles.c1.members.p3 = { ...seed.circles.c1.members.p3, t: NOW - 3600e3, via: 'KX7P2QRM' };
      const st = { ...STATE, circleCodes: { c1: 'KX7P2QRM' }, wbDay: '2026-10-06', giftDay: T };   // (the welcome card is due: the news is a row in it)
      const db = new FakeDB(seed);
      const p = await t.phone({ db, init, day: T, state: st });
      await p.waitForSelector('#modalBox.welcome-card', { timeout: 8000 });
      await p.evaluate(() => { S.figSeen = S.figSeen.filter(id => id !== 'hand_welcome'); save(); });   // (the test's save has every piece as told already)
      const txt = await p.evaluate(() => document.querySelector('#modalBox .wb-joined').innerText.replace(/\s+/g, ' '));
      t.ok(txt.includes('Lisa 🎉 speelt nu mee via jouw uitnodiging') && txt.includes('💛 Hartje'), 'the row in the card, with a heart to send', txt);
      t.ok(await p.evaluate(() => figOwns(SHOP_CATALOG.fig.find(it => it.id === 'hand_welcome'))), 'Welkomstbloemen is mine now');
      await p.click('.wb-joined [data-back]'); await sleep(900);
      t.ok(await p.evaluate(() => sentToday('p3')) && /✓/.test(await p.evaluate(() => document.querySelector('.wb-joined [data-back]').textContent)), 'the heart button sends Lisa a heart');
      await p.click('#wbClose');
      await p.waitForSelector('#modal:not(.hidden) #fnLater', { timeout: 8000 }).catch(() => { });
      t.ok(/Welkomstbloemen/.test(await modalText(p)), 'the piece she earned is told by the clothes pop-up, after the card', await modalText(p));
      t.eq(await p.evaluate(() => figNewsDue()), false, 'and not a second time');
      await quiet(p);
      // the family news on the ranking: "Lisa doet mee" (she joined today)
      await p.evaluate(() => show('ranking')); await sleep(900);
      t.ok(/Lisa doet mee/.test(await p.evaluate(() => (document.querySelector('#rankList .rk-news')?.innerText || '') + JSON.stringify(S.rkNews || []))), 'the family news names the new player');
      // reload: not again
      await p.evaluate(() => { S.wbDay = ''; save(); });   // (the next day's card)
      await p.reload(); await p.waitForSelector('#modalBox.welcome-card', { timeout: 8000 });
      t.eq(await p.evaluate(() => !!document.querySelector('#modalBox .wb-joined')), false, 'only once');
      t.eq(p.errors, [], 'no page errors');

      // a join that is not through my code says nothing
      const q = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: { ...st, circleCodes: { c1: 'OTHERCOD' } } });
      await q.waitForSelector('#modalBox.welcome-card', { timeout: 8000 });
      t.eq(await q.evaluate(() => !!document.querySelector('#modalBox .wb-joined')), false, 'no row without a join through my invite');
    },
  },
  {
    name: 'family grow: five players and the row of free places fit on the leaderboard without scrolling, Deze week and All-time are the same height, also with Familiepas+',
    async run(t, { FakeDB, sleep }) {
      // (owner, 25 Dec 2026: the bar and the line under All-time made the two pages differ, and the fifth player or the free places fell off the screen)
      const look = p => p.evaluate(() => { const l = document.querySelector('#rankList'), r = s => l.querySelector(s).getBoundingClientRect(), sc = l.querySelector('.rl-scroll'), b = l.querySelector('.empty-seats b');
        return { top: Math.round(r('.rank-block').top), h: Math.round(r('.rank-block').height), end: Math.round(r('.rank-block').bottom), rows: l.querySelectorAll('.rrow.tight').length,
          scrolls: sc.scrollHeight > sc.clientHeight + 1, seats: Math.round(r('.empty-seats').bottom), oneLine: b.scrollWidth <= b.clientWidth && r('.empty-seats b').height < 26, heart: Math.round(r('.heart-btn').height) }; });
      for (const [what, c] of [['founder family', {}], ['Familiepas+', { cap: 24, pass: { until: Date.UTC(9999, 0, 1), life: 'big', by: 'play', src: 'play', orders: { k: NOW } } }]]) {
        const p = await t.phone({ db: new FakeDB(famDB(c)), init, day: T, state: STATE, size: [392, 785] });
        await ready(p); await quiet(p);
        await p.evaluate(() => { Rank.list = 'week'; show('ranking'); }); await sleep(1200);
        const week = await look(p);
        t.ok(week.rows === 5 && !week.scrolls && week.seats < week.end && week.end <= 785, what + ': five rows and the free places show, inside the screen', week);
        t.ok(week.oneLine, what + ': the free places on one line', week);
        t.ok(week.heart >= 34, what + ': the heart keeps its size', week);
        await p.click('#rkAll'); await sleep(1200);
        const all = await look(p);
        t.eq([all.top, all.h], [week.top, week.h], what + ': All-time starts and ends where Deze week does');
        t.eq(await p.evaluate(() => document.querySelectorAll('#rankList .rk-salt, #rankList .fam-goal').length), 0, what + ': nothing between or under');
        await p.close();
      }
      // (owner, 25 Dec 2026, on picture 8: "Ok 50": rows of 50 px, so the smallest phone shows five whole names, each with its line under the name)
      const s = await t.phone({ db: new FakeDB(famDB({})), init, day: T, state: STATE, size: [320, 568] });
      await ready(s); await quiet(s);
      await s.evaluate(() => { Rank.list = 'week'; show('ranking'); }); await sleep(3000);   // (the page takes its size for a small phone a moment after it opens)
      const small = await s.evaluate(() => { const l = document.querySelector('#rankList'), sc = l.querySelector('.rl-scroll').getBoundingClientRect(), rows = [...l.querySelectorAll('.rrow.tight')];
        return { whole: rows.filter(r => { const b = r.getBoundingClientRect(); return b.top >= sc.top - 1 && b.bottom <= sc.bottom + 1 && b.bottom <= innerHeight; }).length,
          lines: rows.filter(r => { const m = r.querySelector('.rn small'); return m && m.getBoundingClientRect().height > 8 && r.getBoundingClientRect().bottom >= m.getBoundingClientRect().bottom; }).length }; });
      t.eq([small.whole, small.lines], [5, 5], 'on the smallest phone five whole rows show, each with room for the line under the name', small);
      await s.close();
    },
  },
  {
    name: 'family grow: the week goal "Samen" shows nowhere; the last week that had it still gives its chest, once, and no week after',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: STATE });
      await ready(p); await quiet(p);
      await p.evaluate(() => show('ranking')); await sleep(900);
      // (the owner, 30 Dec 2026: "Just take it out of the game, at least for the player side")
      const seen = () => p.evaluate(() => /Samen|Gehaald|Together/.test(document.querySelector('#rankList').innerText + (document.querySelector('#modalBox')?.innerText || '')));
      t.eq(await seen(), false, 'not on the leaderboard');
      await p.click('#cbMore'); await sleep(700);
      t.eq([await p.evaluate(() => !!document.querySelector('#modalBox #ciInvite')), await seen()], [true, false], 'the Familie panel is open, without it');
      // the panel: a new family in colour, Sluiten white, leaving in red words; the code is one small plain line
      const look = await p.evaluate(() => { const of = id => { const e = document.getElementById(id), r = e.getBoundingClientRect(), c = getComputedStyle(e); return { top: Math.round(r.top), w: Math.round(r.width), size: parseFloat(c.fontSize), col: c.color, grad: c.backgroundImage !== 'none' }; };
        return { n: of('ciNew'), c: of('ciCode'), s: of('ciClose'), l: of('ciLeave') }; });
      t.eq([look.n.grad, look.c.grad, look.s.grad, look.l.col], [true, false, false, 'rgb(179, 38, 30)'], 'the colours', look);
      t.ok(look.c.top > look.n.top && look.c.top < look.s.top && look.c.w < look.n.w && look.c.size < look.n.size, 'the code line is small, under Nieuwe familie and above Sluiten', look);
      await p.click('#ciCode'); await sleep(500);
      t.ok(await p.evaluate(() => !!document.querySelector('#modalBox input')), 'the code line opens the box to type a code');
      await p.evaluate(() => closeModal()); await sleep(300);
      await p.click('#cbMore'); await sleep(700);
      // the same room on the All-time page, where the tile sits right on the list
      await p.evaluate(() => closeModal()); await sleep(300);
      await p.click('#rkAll'); await sleep(1200);
      const all = await p.evaluate(() => { const l = document.querySelector('#rankList'); return Math.round(l.querySelector('.rank-block').getBoundingClientRect().top - l.querySelector('.week-tile').getBoundingClientRect().bottom); });
      t.ok(all >= 12, 'All-time: room between the tile and the list', all);
      await p.click('#rkWeek'); await sleep(1200);
      t.eq(await p.evaluate(() => famGoalOf(2)), 600, 'a family of 2 aims for 600');
      t.eq(await p.evaluate(() => famGoalOf(7)), 1200, 'more than 4 counts as 4');

      // Monday after a week where the family made it: one chest
      const seed = famDB();
      for (const [pid, m] of Object.entries(seed.circles.c1.members)) if (pid !== ME) Object.assign(m, { wk: LAST, wkPts: 300 });
      // (24 Dec 2026: a row in the welcome card instead of a pop-up of its own)
      const q = await t.phone({ db: new FakeDB(seed), init, day: T, state: { ...STATE, coins: 100, wbDay: '2026-10-06', giftDay: T } });
      await q.waitForSelector('#modalBox.welcome-card', { timeout: 8000 });
      t.ok(/Weekdoel samen gehaald: \+15/.test(await q.evaluate(() => document.querySelector('#wbGoal').innerText)), 'the chest is a row in the welcome card', await modalText(q));
      await q.click('#wbGoal'); await sleep(300);
      t.eq([await q.evaluate(() => S.coins), /Samen gehaald!/.test(await q.evaluate(() => document.querySelector('#wbGoal').innerText))], [115, true], '+15 coins, like the task chest');
      await q.click('#wbClose'); await sleep(600);
      await q.evaluate(() => { S.wbDay = ''; save(); });   // (the next day's card)
      await q.reload(); await q.waitForSelector('#modalBox.welcome-card', { timeout: 8000 });
      t.eq(await q.evaluate(() => !!document.querySelector('#wbGoal')), false, 'only once a week');
      t.eq(await q.evaluate(() => S.coins), 115, 'paid once');
      // a week after the last one with a goal has no chest
      t.eq(await q.evaluate(() => { S.famGoalPaid = ''; const has = !!lastWeekGoal(); FAM_GROW.goalLast = '2026-09-21'; return [has, !!lastWeekGoal()]; }), [true, false], 'a later week has none');
      t.eq(q.errors, [], 'no page errors');
    },
  },
  {
    name: 'family grow: who joined this week gets no chest for last week, and does not raise last week\'s goal for the others',
    async run(t, { FakeDB, sleep }) {
      // 23 Dec 2026: "Samen gehaald!" and 15 coins an hour after joining, for a week the newcomer was not there
      const seed = joined => { const d = famDB(); for (const [pid, m] of Object.entries(d.circles.c1.members)) Object.assign(m, { wk: LAST, wkPts: pid === ME ? 0 : 300 }, pid === joined ? { t: NOW - 36e5 } : {}); return d; };
      const due = async joined => {
        const p = await t.phone({ db: new FakeDB(seed(joined)), init, day: T, state: { ...STATE, famGoalPaid: '' } });
        await ready(p); await p.evaluate(() => fetchCircleRanking()); await sleep(300);
        t.eq(p.errors, [], 'no page errors');
        return p.evaluate(() => { S.famGoalPaid = ''; return !!lastWeekGoal(); });
      };
      t.eq([await due(''), await due(ME)], [true, false], 'an old member: the chest; the newcomer: none');
      const p = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: STATE });
      t.eq(await p.evaluate(([LAST, ME, now]) => {      // two old members with 600 together (their goal), and one who joined an hour ago
        const m = (t, pts) => ({ name: 'x', t, wk: LAST, wkPts: pts });
        Fam.list = { c1: { name: 'F', owner: ME, kind: 'founder', cap: 8, n: 3, t: now - 864e6, members: { [ME]: m(1, 0), 'test-a': m(1, 600), 'test-b': m(now - 36e5, 0) } } };
        S.famGoalPaid = ''; return lastWeekGoal()?.cid;
      }, [LAST, ME, NOW]), 'c1', 'the newcomer does not make the goal of last week higher');
      // the last chest is for a family that saw the goal: the group every new player lands in never did (30 Dec 2026)
      t.eq(await p.evaluate(([LAST, ME]) => {
        const m = more => ({ name: 'x', t: 1, wk: LAST, wkPts: 900, ...more });
        Fam.list = { c1: { name: 'G', owner: 'test-a', kind: 'legacy', n: 2, members: { [ME]: m({ via: 'STARTP23' }), 'test-a': m() } } };
        S.famGoalPaid = ''; const group = !!lastWeekGoal();
        delete Fam.list.c1.members[ME].via; const hand = !!lastWeekGoal(); S.famGoalPaid = '';
        Fam.list.c1.members[ME].via = 'NEWP2345'; return [group, hand, !!lastWeekGoal()];
      }, [LAST, ME]), [false, true, true], 'no chest for a new player in the start group; the testers from before keep theirs, also who came by an invite of the owner');
    },
  },
];
