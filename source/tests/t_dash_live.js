/* The live dashboard (dash/live/): its numbers (site/dash/live/stats.js) and the page itself (admin only). */
'use strict';
const path = require('path');
const fs = require('fs'), vm = require('vm');
// the game's rules (who is hidden from rankings), as the page loads them before stats.js
global.hiddenFromRanking = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../www/js/rules.js'), 'utf8') + ';hiddenFromRanking', { window: {} });
const LiveStats = require('../site/dash/live/stats.js');

const H = 36e5, D = 864e5;
function sample(now) {
  return {
    liveV: '1.99',
    scores: {
      pA: { name: 'Ann', level: 40, t: now - 20e3, online: now - 30e3 },     // online now
      pB: { name: 'Bob', level: 12, t: now - 3 * H },                       // today (unless just after midnight)
      pC: { name: 'Cas', level: 7, t: now - 3 * D },                        // this week
      pD: { name: 'Dirk', level: 3, t: now - 20 * D },                      // this month
      pE: { name: 'Eve', level: 2, t: now - 90 * D },
      'test-x': { name: 'Test', level: 1, t: now },
      pmuxw2uqkzcnbgx: { name: 'omajongtest', level: 9, t: now },            // hidden test account
    },
    owners: { pA: { uid: 'uA', t: 1 }, pB: { uid: 'uB', t: 1 } },
    last: {
      pA: { k: 'end', v: '1.99', dev: 'android', t: now - 60e3 },
      pB: { k: 'open', v: '1.98', dev: 'ios', t: now - 3 * H },
      pC: { k: 'open', v: '1.99', dev: 'web', t: now - 3 * D },
      pmuxw2uqkzcnbgx: { k: 'open', v: '1.90', dev: 'web', t: now },
    },
    ends: {
      pA: [{ k: 'end', lv: 39, at: 12, r: 'stuck', t: now - 2 * H }, { k: 'end', lv: 39, at: 13, r: 'win', t: now - H }],                                   // many tries, but won
      pC: [{ k: 'end', lv: 7, at: 8, r: 'stuck', ck: 1, t: now - 3 * D - H }, { k: 'end', lv: 7, at: 9, r: 'stuck', t: now - 3 * D }],                     // stuck, still playing
      pD: [{ k: 'end', lv: 82, at: 25, r: 'stuck', ck: 1, t: now - 21 * D }, { k: 'end', lv: 82, at: 26, r: 'restart', t: now - 20 * D - H }, { k: 'end', lv: 82, at: 27, r: 'stuck', ck: 1, t: now - 20 * D }],   // gave up on the clock
      pB: [{ k: 'end', lv: 12, at: 3, r: 'stuck', t: now - 3 * H }],                                                                              // an ordinary lost try
      'test-x': [{ k: 'end', lv: 1, at: 30, r: 'stuck', t: now }],
    },
    tried: { pA: now - H, pB: now - 3 * H, pC: now - 3 * D, pD: now - 20 * D, 'test-x': now },   // the newest finished try of each
    recent: {
      pA: { a: { k: 'open', v: '1.99', t: now - 2 * H }, b: { k: 'end', v: '1.99', t: now - H }, c: { k: 'err', v: '1.99', dev: 'android', msg: 'x is undefined', t: now - 50 * 60e3 }, old: { k: 'err', v: '1.98', t: now - 2 * D } },
      pB: { a: { k: 'open', v: '1.98', t: now - 3 * H }, b: { k: 'pass_error', v: '1.98', t: now - 3 * H } },
    },
    look: { pA: { k: 'start', th: 'sunflower', bg: 'sunfield', mu: 'mus_sunflower', mx: 1, t: now - H }, pB: { k: 'open', th: 'classic', bg: 'jade', mu: 'off', t: now - 3 * H } },
    founders: { count: 123 },
    circles: {
      cfamily: { name: 'Familie', owner: 'pA', kind: 'legacy', cap: 8, t: 1, members: { pA: {}, pB: {}, pC: {} } },
      c1: { name: 'Oma club', owner: 'pA', kind: 'founder', cap: 8, t: now - 5 * D, members: { pA: {}, pB: {}, x1: {}, x2: {}, x3: {}, x4: {}, x5: {}, x6: {} } },
      c2: { name: 'Buren', owner: 'pB', kind: 'extra', cap: 8, t: now - 2 * D, members: { pB: {}, pC: {} }, pass: { until: now + 10 * D } },
      c3: { name: 'Tennis', owner: 'pC', kind: 'extra', cap: 8, t: now - D, members: { pC: {} }, trial: { start: now - 2 * D } },
      c4: { name: 'Slaap', owner: 'pD', kind: 'extra', cap: 8, t: now - 30 * D, members: { pD: {} }, trial: { start: now - 20 * D } },
    },
    reports: { r1: { by: 'pA', about: 'pB', what: 'name', t: now - H }, r2: { by: 'pA', about: 'pC', what: 'avatar', t: now - 2 * H, done: true } },
    blocks: { pA: { pB: 1, pC: 2 }, pB: { pC: 3 } },
    deletions: { pZ: now - 5 * D, pDone: { t: now - 9 * D, ok: now - 8 * D, done: now - 8 * D } },   // (an approved one is not waiting)
    passOrders: {
      o1: { cid: 'c2', src: 'play', order: 'GPA.1', state: 'granted', t: now - 2 * D },
      o2: { cid: 'c2', src: 'mollie', order: 'tr_1', state: 'granted', t: now - 40 * D },
      o3: { cid: 'c3', src: 'mollie', order: 'tr_2', state: 'refunded', t: now - 10 * D },
      o4: { cid: 'c3', src: 'play', order: 'GPA.2', state: 'granting', t: now - 2 * H },
      o5: { cid: 'gone', src: 'play', order: 'GPA.3', state: 'orphan', t: now - 3 * D },
    },
    passPending: { k1: { token: 't', t: now - 2 * D }, k2: { token: 't', t: now - H } },
    passCheckout: { r1: { cid: 'c2', pay: 'tr_1', t: now - 2 * H }, r2: { cid: 'c3', pay: 'tr_9', t: now - H } },
    ops: { archive: { t: now - 40 * H, ok: true, n: 12, run: '123' } },
    passApi: { up: false, ms: 8000 },
  };
}

// who brought whom: Oma (family) -> Ann -> Bob, Cas -> Dea; Ed via a deleted code
function netSample(now) {
  const sc = (name, level) => ({ name, level, t: now });
  const card = (name, extra = {}) => ({ name, avatar: '🙂', points: 1, level: 5, t: now, ...extra });
  return {
    scores: { pOma: sc('Oma', 200), pAnn: sc('Ann', 30), pBob: sc('Bob', 12), pCas: sc('Cas', 4), pDea: sc('Dea', 2), pEd: sc('Ed', 1) },
    circles: {
      cfamily: { name: 'Familie', owner: 'pOma', kind: 'legacy', members: { pOma: card('Oma') } },
      // Oma (family) invites Ann; Ann starts her own circle and invites Bob and Cas; Bob starts one and invites Dea
      c1: { name: 'Oma club', owner: 'pOma', kind: 'founder', t: 1, members: { pOma: card('Oma', { t: 1 }), pAnn: card('Ann', { t: 2, via: 'INVOMA11' }) } },
      c2: { name: 'Ann haar kring', owner: 'pAnn', kind: 'extra', from: 'c1', t: 3, members: { pAnn: card('Ann', { t: 3 }), pBob: card('Bob', { t: 4, via: 'INVANN22' }), pCas: card('Cas', { t: 5, via: 'INVANN22' }) } },
      c3: { name: 'Bob zijn kring', owner: 'pBob', kind: 'extra', from: 'c2', t: 6, members: { pBob: card('Bob', { t: 6 }), pDea: card('Dea', { t: 7, via: 'INVBOB33' }) } },
      // Ed joined with a code that no longer exists: the circle's owner counts as the one who brought him
      c4: { name: 'Losse code', owner: 'pCas', kind: 'extra', t: 8, members: { pCas: card('Cas', { t: 8 }), pEd: card('Ed', { t: 9, via: 'GONE0000' }) } },
    },
    invites: { INVOMA11: { cid: 'c1', by: 'pOma', t: 1 }, INVANN22: { cid: 'c2', by: 'pAnn', t: 3 }, INVBOB33: { cid: 'c3', by: 'pBob', t: 6 } },
  };
}

module.exports = [
  {
    name: 'live dashboard: who brought whom (new players, own circles, invites, generations, tree)',
    async run(t) {
      const now = Date.now(), d = netSample(now);
      const N = LiveStats.summarize(d, now).network;
      t.eq([N.fresh, N.invited, N.ownCircle, N.inviter], [5, 5, 3, 3], 'new players (not in the family circle), invited, own circle, invited someone');
      t.eq(Math.round(N.k * 100) / 100, 0.8, 'new players brought in per invited new player: (Ann 2 + Bob 1 + Cas 1) / 5');
      t.eq(N.gens.map(g => [g.g, g.n]), [[1, 1], [2, 2], [3, 2]], 'generations: Ann; Bob and Cas; Dea and Ed');
      t.eq(N.top.slice(0, 2).map(r => [r.name, r.n, r.further]), [['Ann', 2, 2], ['Bob', 1, 0]], 'who brings the most, and how many of them went on');
      const tree = N.tree[0];
      t.eq([tree.name, tree.kids.map(k => k.name), tree.kids[0].kids.map(k => k.name)], ['Oma', ['Ann'], ['Bob', 'Cas']], 'the tree starts at Oma');
      t.eq(tree.kids[0].owns.map(c => c.name), ['Ann haar kring'], 'with each player\'s own circles');
      const c2 = N.circles.find(c => c.cid === 'c2');
      t.eq([c2.ownerName, c2.from, c2.members.map(m => [m.name, m.by])], ['Ann', 'Oma club', [['Ann', ''], ['Bob', 'Ann'], ['Cas', 'Ann']]], 'whose circle, started from where, members and who brought them');
      t.ok(!N.circles.some(c => c.kind === 'legacy'), 'the family circle is not in the list');
    },
  },
  {
    name: 'live dashboard: a free, a 4.99 and a 19.99 pass give the real sum, a pass without a family is income',
    run(t) {
      const now = Date.UTC(2026, 11, 27, 12), pays = (passOrders, more = {}) => LiveStats.summarize({ passOrders, ...more }, now);
      const family = { cid: 'c1', src: 'mollie', order: 'tr_1', t: now - D, state: 'granted' }, solo = { pid: 'p1', src: 'play', order: 'GPA.1', t: now - D, state: 'granted' };
      const free = { cid: 'c1', src: 'tester', life: 'big', order: 'p2', by: 'tester', t: now - D, state: 'granted' };
      const M = pays({ family, solo, free }).payments;
      t.eq([M.gross, M.paid, M.week, M.month], [24.98, 2, 2, 2], 'one family pass and one solo pass; the pass a tester got is no sale');
      t.eq(M.sold, [[19.99, 1], [4.99, 1]], 'how many of each price');
      t.eq(pays({ free, half: { ...free, state: 'granting' }, gone: { ...free, state: 'orphan' }, back: { ...free, state: 'refunded' } }).payments,
        pays({}).payments, 'free passes alone: nothing sold, stuck, lost or paid back');
      t.eq(pays({ family, back: { ...solo, state: 'refunded' } }).payments.gross, 19.99, 'a solo pass that was paid back is no income');
      const many = pays(Object.fromEntries(Array.from({ length: 300 }, (_, i) => ['s' + i, { ...solo, order: 'GPA.' + i }]))).payments;
      t.eq(many.gross, 1497, '300 solo passes: to the cent');
      // bought on the website by somebody without a family: a pass code, for as long as nobody uses it
      const voucher = { voucher: 'ABCD2345', life: 'big', src: 'mollie', order: 'tr_2', t: now - 3 * D, state: 'voucher' };
      const V = pays({ voucher }, { passCheckout: { x: { voucher: true, pay: 'tr_2', t: now - 3 * D, mailed: 1 } } });
      t.eq([V.payments.stuck, V.payments.paid, V.payments.gross, V.payments.src.mollie.paid, V.payments.week], [0, 1, 19.99, 1, 1], 'a pass code is income and not stuck');
      t.ok(!V.todo.some(x => /half verwerkt/.test(x[1])), 'and nothing to look at', V.todo);
      t.eq(pays({ voucher: { ...voucher, cid: 'c1', state: 'granted' } }).payments.gross, 19.99, 'used on a family: still one sale');
      t.eq(pays({ voucher: { ...voucher, state: 'refunded' } }).payments.gross, 0, 'paid back: no income');
      t.eq(pays({ family: { ...family, state: 'granting' } }).payments.stuck, 1, 'a payment that hangs halfway is still stuck');
    },
  },
  {
    name: 'live dashboard: the average family counts the launch families, and every coin source has a name',
    run(t) {
      const now = Date.UTC(2026, 11, 27, 12), c = (kind, n) => ({ name: kind, owner: 'p0', kind, cap: 8, t: now - D, members: Object.fromEntries(Array.from({ length: n }, (_, i) => ['p' + i, { t: i }])) });
      const C = circles => LiveStats.summarize({ circles }, now).circles;
      t.eq([C({ a: c('extra', 2), b: c('launch', 6) }).avg, C({ b: c('launch', 6) }).avg], [4, 6], 'members per family, launch families too');
      t.eq(C({ a: c('extra', 2), b: c('founder', 4), l: c('legacy', 50) }).avg, 3, 'the old family circle stays out');
      t.eq(C({}).avg, 0, 'no families');
      for (const src of ['win', 'task', 'chest', 'gift', 'cup', 'bloom', 'refund', 'buy', 'helper', 'gift_out', 'postcard', 'streak', 'prize', 'mompair', 'famgoal', 'riser', 'giveback', 'gone']) {
        const said = LiveStats.describeEvent({ k: 'coin', d: 5, src }).detail;
        t.ok(said && said !== src, `coins from ${src} have a name`, said);
      }
    },
  },
  {
    name: 'live dashboard: days follow the calendar when the clock changes',
    run(t) {
      const days = iso => { const now = Date.parse(iso); return LiveStats.summarize({ site: { day: {} } }, now).site.perDay.map(x => x.day).slice(-4); };
      t.eq(days('2026-10-25T22:30:00Z'), ['2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25'], 'late on the day of 25 hours: no day twice');
      t.eq(days('2026-10-26T22:30:00Z'), ['2026-10-23', '2026-10-24', '2026-10-25', '2026-10-26'], 'and the evening after it');
      t.eq(days('2027-03-28T22:30:00Z'), ['2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29'], 'just after the day of 23 hours: no day skipped');
      t.eq(days('2027-01-01T11:00:00Z'), ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'], 'over the new year');
      // seven days hold exactly seven
      const day = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`2026-10-${String(i + 1).padStart(2, '0')}`, { visits: 1 }]));
      t.eq([LiveStats.summarize({ site: { day } }, Date.parse('2026-10-25T22:30:00Z')).site.d7.visits, LiveStats.summarize({ site: { day } }, Date.parse('2026-10-28T22:30:00Z')).site.d7.visits], [7, 7], 'the last 7 days');
      t.eq([0, 1].map(n => LiveStats.dayBack(Date.parse('2026-10-25T22:30:00Z'), n)), ['2026-10-25', '2026-10-24'], 'today and yesterday, as the page itself asks for them');
    },
  },
  {
    name: 'live dashboard: players, versions, circles, payments, reports and archive add up',
    async run(t) {
      const now = new Date(2026, 11, 14, 20, 0).getTime();   // 20:00, so "3 hours ago" is still today
      const s = LiveStats.summarize(sample(now), now);
      const P = s.players;
      t.eq([P.total, P.online, P.today, P.week, P.month], [5, 1, { played: 2, nameless: 0, opened: 0 }, { played: 3, nameless: 0, opened: 0 }, 4], 'players: total, online, today, 7 and 30 days (test accounts left out)');
      t.eq([P.signedWeek, P.unsignedWeek], [2, ['Cas']], 'phones signed in this week, and who is missing');
      t.eq(P.founders, { count: 123, of: 250, left: 127 }, 'the first-250 counter');
      t.eq(s.stuck.map(r => [r.name, r.level, r.tries, r.clock, r.of, r.gone, r.quiet]), [['Dirk', 82, 27, 2, 2, true, 20], ['Cas', 7, 9, 1, 2, false, 3]], 'stuck players: who stopped first, then the most tries; a win, a few tries and test accounts are left out');
      const A = s.app;
      t.eq([A.live, A.n, A.current], ['1.99', 3, 2], 'two of three players this week run the live version');
      t.eq(A.versions.map(v => [v.v, v.n, v.live]), [['1.99', 2, true], ['1.98', 1, false]], 'versions, newest first');
      t.eq(A.behind.map(b => b.name), ['Bob'], 'who is behind');
      t.eq([A.day.opens, A.day.ends, A.day.errors, A.day.passErrors], [2, 1, 1, 1], 'the last 24 hours (an older error is left out)');
      t.eq(A.errors[0].msg, 'x is undefined', 'the error text');
      t.eq(LiveStats.verCmp('1.100', '1.99') > 0, true, 'versions compare as numbers');
      const L = s.looks;
      t.eq([L.n, L.unknown], [2, 1], 'what two players of this week have on; one not known yet');
      t.eq(L.players.map(p => [p.name, p.bg, p.mu, p.mx]), [['Ann', 'sunfield', 'mus_sunflower', true], ['Bob', 'jade', 'off', false]], 'per player');
      t.eq(L.counts.bg, [['jade', 1], ['sunfield', 1]], 'backgrounds in use');
      const C = s.circles;
      t.eq([C.total, C.kinds.legacy, C.kinds.founder, C.kinds.extra], [5, 1, 1, 3], 'circles per kind');
      t.eq([C.members, C.full, C.biggest], [12, 1, 8], 'members outside the family circle, full circles, the biggest');
      t.eq([C.states.free, C.states.pass, C.states.trial, C.states.sleeping], [2, 1, 1, 1], 'circle states as in the game');
      t.eq(C.expiring.map(c => c.name), ['Buren'], 'a pass that ends within 30 days');
      const M = s.payments;
      t.eq([M.paid, M.refunded, M.week, M.month, M.stuck, M.orphan], [3, 1, 2, 2, 1, 1], 'payments: paid, refunded, this week, 30 days, stuck, orphan');
      const withApple = sample(now);
      Object.assign(withApple.passOrders, { a1: { cid: 'c2', src: 'apple', order: '2000001', state: 'granted', t: now }, a2: { cid: 'c2', src: 'apple', order: 'sandbox-2000002', state: 'granted', t: now } });
      const MA = LiveStats.summarize(withApple, now).payments;
      t.eq([MA.src.apple, MA.paid, MA.gross], [{ paid: 1, refunded: 0, test: 1 }, 4, 79.96], 'the App Store counts too, its play money does not');
      t.eq([M.src.play.paid, M.src.mollie.paid, M.src.mollie.refunded], [2, 1, 1], 'per payment route');
      t.eq(M.gross, 59.97, 'gross: paid passes times the price');
      t.eq([M.pending, M.pendingLate, M.checkouts, M.open, M.unmailed], [2, 1, 2, 1, 1], 'Play purchases waiting, website checkouts, missing confirmation mail');
      const K = s.care;
      t.eq([K.reports.length, K.blockPairs, K.blockers, K.deletions.length], [1, 3, 2, 1], 'open reports, blocks, deletion requests');
      t.eq([s.archive.known, s.archive.ok, s.archive.late, s.archive.n], [true, true, true, 12], 'the archive ran, but too long ago');
      const todo = s.todo.map(([lv, txt]) => lv + ': ' + txt).join('\n');
      for (const want of ['betaalserver', 'half verwerkt', 'Google Play', 'bevestigingsmail', 'niet meer bestaat', 'melding', 'wissen', 'replay-archief', 'in de app', 'Dirk (level 82, 27 pogingen, wekker)'])
        t.ok(todo.includes(want), 'the to-do list names: ' + want, todo);
      t.eq(s.todo[0][0], 'bad', 'the urgent things come first');
      t.eq(s.todo.filter(([, , go]) => !go).map(x => x[1]), [], 'and every line says where it is solved');
      t.eq(s.todo.filter(([, txt]) => /\((en|s|sen)\)|\.$/.test(txt)), [], 'in plain words, without "(en)" or a full stop');
      const empty = LiveStats.summarize({}, now);
      t.eq([empty.players.total, empty.circles.total, empty.payments.paid, empty.archive.known, empty.todo.length], [0, 0, 0, false, 0], 'an empty database gives zeros, not errors');
    },
  },
  {
    // dash/live rework (2026-12-20): who is who, IP links, the 24-hour feed, and the app's screen/click events
    name: 'live dashboard: people, IP addresses, the activity feed and click events add up',
    async run(t) {
      const now = new Date(2026, 11, 14, 20, 0).getTime();
      const d = sample(now);
      d.site = { playerIp: { pA: { ip: '10.0.0.1', app: true, t: now - H }, pB: { ip: '10.0.0.0', t: now - 2 * H }, pC: { ip: '10.0.2.2', app: true, t: now - D } } };
      d.recent.pA.s1 = { k: 'scr', to: 'shop', from: 'home', t: now - 30 * 60e3 };
      d.recent.pA.s2 = { k: 'click', scr: 'figure', id: 'ftab', val: 'hat', t: now - 20 * 60e3 };
      d.recent.pA.s3 = { k: 'shop_equip', cat: 'title', id: '', t: now - 10 * 60e3 };
      d.recent.pA.s4 = { k: 'card', w: 'up', pid: 'pB', name: 'Bob', src: 'ranking', t: now - 5 * 60e3 };
      d.scores.pA.stLv = 40; d.scores.pA.zLv = 12;                       // both routes known from the scores line
      d.recent.pB.z = { k: 'open', lv: 12, zl: 5, t: now - 2 * H };         // Bob's sunny level only from his last open
      const s = LiveStats.summarize(d, now);
      t.eq(s.people.map(p => p.name).sort(), ['Ann', 'Bob', 'Cas', 'Dirk', 'Eve'], 'people: every real player, test accounts left out');
      const ann = s.people.find(p => p.name === 'Ann');
      t.eq([ann.online, ann.signedIn, ann.ips.map(i => i.ip), ann.circles.length > 0], [true, true, ['10.0.0.0'], true], 'Ann: online, signed in, her address, her circles');
      t.eq([ann.dayCounts.clicks, ann.dayCounts.avatar], [1, 2], 'her day: a screen switch is a click; a wardrobe tab and taking a title off are dress-up');
      const home = s.ipDirectory.find(r => r.ip === '10.0.0.0');
      t.eq(home.players.map(p => p.name), ['Ann', 'Bob'], 'one address, two players: a shared household');
      t.eq(s.ipDirectory.find(r => r.ip === '10.0.2.0').players.map(p => p.name), ['Cas'], 'and an address of one');
      const kinds = s.activity.events.map(e => e.k);
      t.ok(['scr', 'click', 'shop_equip'].every(k => kinds.includes(k)), 'the 24-hour feed holds the new events', kinds);
      t.ok(!kinds.includes('err') || s.activity.events.every(e => now - e.t <= D), 'nothing older than a day', kinds);
      t.eq(s.activity.catCounts.total, s.activity.events.length, 'the category counts cover the feed');
      t.eq([LiveStats.classifyEvent({ k: 'scr' }), LiveStats.classifyEvent({ k: 'click', id: 'shop_tab', val: 'music' }), LiveStats.classifyEvent({ k: 'click', id: 'ftab', val: 'hat' }),
        LiveStats.classifyEvent({ k: 'shop_equip', cat: 'title' }), LiveStats.classifyEvent({ k: 'shop_buy', cat: 'music' }), LiveStats.classifyEvent({ k: 'end' }), LiveStats.classifyEvent(null)],
        ['click', 'click', 'avatar', 'avatar', 'shop', 'game', 'system'], 'classifyEvent: screens and clicks, wardrobe clicks and titles, other shop, game, nonsense');
      const scr = LiveStats.describeEvent({ k: 'scr', to: 'shop', from: 'home' });
      t.ok(/Scherm/.test(scr.title) && /vanuit/.test(scr.detail), 'describeEvent: a screen switch names where from', scr);
      const click = LiveStats.describeEvent({ k: 'click', scr: 'shop', id: 'shop_tab', val: 'music' });
      t.ok(/Geklikt: shop tab \(music\)/.test(click.title) && /^op /.test(click.detail), 'describeEvent: a click names the button, its value and the screen', click);
      t.eq(LiveStats.describeEvent({ k: 'shop_equip', cat: 'title', id: '' }).cat, 'avatar', 'describeEvent: taking a title off shows with the dress-up');
      t.eq(LiveStats.describeEvent(null).title, 'Onbekend', 'describeEvent: nonsense gives a plain line, not an error');
      // the log said "Lid geworden van kring · cfamily · door pm…": codes, no names (owner, 29 Dec 2026)
      LiveStats.setNames(netSample(now));
      const line = e => { const l = LiveStats.describeEvent(e); return l.title + ' | ' + l.detail; };
      t.eq(line({ k: 'circle_join', cid: 'c1', by: 'pOma' }), 'Lid geworden van familie Oma club | uitgenodigd door Oma', 'a new member: which family and who invited, by name');
      t.eq([{ k: 'circle_new', cid: 'c1', kind: 'founder' }, { k: 'circle_leave', cid: 'c1' }, { k: 'invite', cid: 'c1' }, { k: 'rank_scope', scope: 'fam', cid: 'c1' }, { k: 'block', who: 'pAnn' }, { k: 'report', what: 'name', who: 'pAnn' }].map(line),
        ['Nieuwe familie gestart: Oma club | gratis jaar', 'Familie verlaten: Oma club | ', 'Uitnodiging geopend | familie Oma club', 'Ranglijst gewisseld naar Oma club | ', 'Speler geblokkeerd | Ann', 'Melding gedaan (name) | Ann'], 'the other family lines name the family or the player too');
      t.eq(line({ k: 'circle_join', cid: 'gone', by: 'pGone' }), 'Lid geworden van familie gone | uitgenodigd door pGone', 'a family or player that is gone keeps its code: better than nothing');
      // three bugs the first still showed (2026-12-20), each with its own check
      t.eq(LiveStats.describeEvent({ k: 'click', scr: 'home', id: 'btnPlay', v: '2.02.11' }).title, 'Geklikt: btnPlay', 'a tap without a value does not show the app version as its value');
      t.eq([LiveStats.classifyEvent({ k: 'click', id: 'back' }), LiveStats.classifyEvent({ k: 'click', id: 'btnChat' }), LiveStats.classifyEvent({ k: 'click', id: 'shop_tab', val: 'avatars' }), LiveStats.classifyEvent({ k: 'click', id: 'shop_item', val: 'fig:hat_crown' }), LiveStats.classifyEvent({ k: 'click', id: 'fig_locked', val: 'x' })],
        ['click', 'click', 'avatar', 'avatar', 'avatar'], 'the back button and a word with "hat" in it are plain taps; wardrobe taps are dress-up');
      const title = s.activity.events.find(e => e.k === 'shop_equip');
      t.eq([title.cat, title._cat, LiveStats.describeEvent(title).title], ['title', 'avatar', 'Bijnaam uitgezet'], 'the feed keeps the shop category of an event (it showed "Emoji-avatar uitgezet")');
      // f2a8f7db: the feed keeps an event's own name/pid next to who did it
      const card = s.activity.events.find(e => e.k === 'card');
      t.eq([card.pid, card.name, card._pid, card._name], ['pB', 'Bob', 'pA', 'Ann'], 'a player card keeps whose card it was (pid, name) and who opened it');
      t.eq(LiveStats.describeEvent(card).title, 'Spelerskaart geopend: Bob', 'and the feed names the card');
      // both routes: steep and sunny level per person
      const bob = s.people.find(p => p.name === 'Bob');
      t.eq([ann.steepLv, ann.sunLv, bob.steepLv, bob.sunLv], [40, 12, 12, 5], 'steep and sunny level: from the scores line, else from the last open');
      // errors apart from system lines
      t.eq([LiveStats.classifyEvent({ k: 'err' }), LiveStats.classifyEvent({ k: 'pass_error' }), LiveStats.classifyEvent({ k: 'terms' }), LiveStats.describeEvent({ k: 'ad_fail', at: 'win' }).cat],
        ['error', 'error', 'system', 'error'], 'errors are their own kind, not system');
      t.eq(ann.dayCounts.errors, 1, 'Ann: one error today (the one of two days ago does not count)');
      // the server keeps short addresses since 26 Dec 2026: an older full one (Ann's) and a short one (Bob's) are the same network
      t.eq(['84.104.12.77', '84.104.12.0', '2a02:a46:1234:5678::1', '2A02:0a46:1234::', '2a02:a46::1', '84.104.x.x', '', null].map(LiveStats.shortIp),
        ['84.104.12.0', '84.104.12.0', '2a02:a46:1234::', '2a02:a46:1234::', '2a02:a46:0::', '84.104.x.x', '', ''], 'addresses as the server shortens them');
      // two homes with the same short address: the server's code behind it keeps them apart (26 Dec 2026)
      t.eq([LiveStats.shortIp(' 84.104.12.0#3FA9'), LiveStats.shortIp('2a02:a46:1234::#00aa'), LiveStats.netOf('84.104.12.0#3fa9'), LiveStats.netOf('')], ['84.104.12.0#3fa9', '2a02:a46:1234::#00aa', '84.104.12.0', ''], 'the code of a home stays with its address');
      const dHomes = sample(now);
      dHomes.site = { playerIp: { pA: { ip: '84.104.12.0#3fa9', t: now - H }, pB: { ip: '84.104.12.0#77c1', t: now - H } } };
      t.eq(LiveStats.summarize(dHomes, now).ipDirectory.filter(r => r.ip.startsWith('84.')).map(r => [r.ip, r.players.map(p => p.name)]).sort(), [['84.104.12.0#3fa9', ['Ann']], ['84.104.12.0#77c1', ['Bob']]], 'so two neighbours are no shared household');
      t.eq(LiveStats.codeLabels({ '84.104.12.0': 1, '77.161.5.0': 2, '9.9.9.0': 3 }, ['84.104.12.0#3fa9', '84.104.12.0#77c1', '77.161.5.0#0b0b', '77.161.5.0#0b0b']),
        { '84.104.12.0': 1, '9.9.9.0': 3, '77.161.5.0#0b0b': 2 }, 'an older label goes to the one home in its network, and to nobody when there are two');
      t.eq(LiveStats.bestGuessForIp('84.104.12.0#1234', [{ ip: '84.104.12.0#1234', t: 0 }], [{ pid: 'pA', name: 'Ann', ips: [{ ip: '84.104.99.0#3fa9' }] }],
        { '84.104.12.0': { city: 'Zwolle', isp: 'Ziggo' }, '84.104.99.0': { city: 'Zwolle', isp: 'Ziggo' } }, {}, now).confidence, 'gemiddeld', 'the place is looked up without the code');
      t.ok(LiveStats.bestGuessForIp('192.168.5.5', [], s.people, {}, {}, now).kind !== 'player', 'an address on no known network is not a player guess');
      // emoji ↔ figure switches, also when only an open shows it
      const tr = LiveStats.inferAvatarTransitions([{ k: 'fig', slot: 'pic', v: 'emo', t: 1 }, { k: 'fig', slot: 'hat', v: 'cap', t: 2 }, { k: 'open', fg: '', t: 3 }, { k: 'fig', slot: 'pic', v: 'fig', via: 'toggle', t: 4 }]);
      t.eq(tr.map(x => [x.from, x.to, x.inferred]), [[null, 'emo', false], ['emo', 'fig', false], ['fig', 'emo', true], ['emo', 'fig', false]], 'avatar switches: picked, a piece put on, seen at an open, toggled');
      // c6ab0a88: someone who plays with an emoji again was still shown with the figure of an earlier open
      const d3 = sample(now);
      d3.scores.pA.fig = 'cap';
      d3.look = { pA: { fg: 'old', t: now }, pB: { fg: 'hat', t: now } };
      d3.recent.pC = { o1: { k: 'open', fg: 'first', t: now - 3 * H }, o2: { k: 'open', fg: 'scarf', t: now - 2 * H }, o3: { k: 'open', fg: '', t: now - H } };
      const S3 = LiveStats.summarize(d3, now), pic = Object.fromEntries(S3.people.map(p => [p.name, [p.fig, p.lastFig, p.look.fg]]));
      t.eq(pic.Ann, ['cap', '', 'cap'], 'a figure on the scores line is the picture now');
      t.eq([pic.Bob, pic.Cas, pic.Dirk], [['', 'hat', ''], ['', 'scarf', ''], ['', '', '']], 'without one it is the emoji; the last figure worn is only named as such');
      // 3a793f01: the ranking screen, every event the app sends (TASK-1) in the Ranglijst sub-tab and the feed
      const RK = [
        { k: 'rank_open', mode: 'week', scope: 'fam', cid: 'c1', cname: 'De Jansens', from: 'home' },
        { k: 'rank_tab', to: 'all', from: 'week', s: 4, how: 'swipe' },
        { k: 'rank_scope', scope: 'world', s: 6 },
        { k: 'rank_scroll', mode: 'all', pct: 80, pastMe: 1 },
        { k: 'card', w: 'up', pid: 'pB', name: 'Bob', src: 'track', rk: 2 },
        { k: 'piece_open', pid: 'pB', name: 'Bob', id: 'x', slot: 'hat', mine: 0 },
        { k: 'card_close', pid: 'pB', name: 'Bob', s: 9, pieces: 1, act: 'heart' },
        { k: 'heart_out', to: 'Bob', where: 'card' },
        { k: 'rank_news', n: 2, s: 5, hearts: 1 },
        { k: 'rank_perfect', pid: 'pB', name: 'Bob', mine: 0, replay: 1 },
        { k: 'rank_goal', say: 'Samen 5000 punten' },
        { k: 'rank_play', missing: 1 },
        { k: 'world_toggle', on: 0 },
        { k: 'rank_close', s: 40, mode: 'all', tabs: 'week,all', scopes: 'De Jansens,world', cards: 1, hearts: 1, scrollPct: 80, to: 'levels' },
      ];
      const d2 = sample(now);
      RK.forEach((e, i) => { d2.recent.pA['rk' + i] = { ...e, t: now - (30 - i) * 60e3 }; });
      const R = LiveStats.summarize(d2, now).activity.ranking;
      t.eq([R.opens, R.closes, R.avgS, R.maxScrollPct, R.cards, R.pieces, R.newsOpens, R.perfectTaps], [1, 1, 40, 80, 1, 1, 1, 1], 'the Ranglijst sub-tab adds the visit up');
      t.eq(R.topClicked[0], ['Bob', 1], 'and names the card looked at');
      const lines = RK.map(e => LiveStats.describeEvent(e));
      t.ok(lines.every(l => l.cat === 'family' && l.title && !/undefined/.test(l.title + l.detail)), 'every ranking event has its own line', lines.map(l => l.title));
      t.ok(/veeg/.test(lines[1].detail) && /Iedereen/.test(lines[2].title) && /voorbij eigen plek/.test(lines[3].detail) && /#2/.test(lines[4].detail) && /racebaan/.test(lines[4].detail) && /kaart/.test(lines[7].detail) && /herhaal/.test(lines[9].detail) && /families: De Jansens,Iedereen/.test(lines[13].detail),
        'the lines say how, where and what', lines.map(l => l.title + ' | ' + l.detail));
    },
  },
  {
    name: 'live dashboard: who has no name counts but stands in no list, only opening is no playing, and the owner is left out',
    async run(t) {
      const now = Date.UTC(2026, 11, 14, 19), d = sample(now), lost = at => ({ k: 'end', lv: 9, at, r: 'stuck', t: now - H });
      d.scores.pOwn = { name: 'Baas', level: 9, t: now };
      d.tried = { ...d.tried, pOwn: now, pNew: now - H, pOwn2: now, pB: now - 5 * D };   // (Bob opened the game today, his last try was five days ago)
      d.nameless = { pNew: now - H, pLook: now - 2 * H, pOwn2: now };
      d.ends = { ...d.ends, pNew: [lost(8), lost(9)], pOwn: [lost(8), lost(9)] };
      d.ops.own = { t: now, ids: { pOwn: true, pOwn2: true } };
      const s = LiveStats.summarize(d, now), P = s.players;
      t.eq([P.today, P.week], [{ played: 2, nameless: 1, opened: 2 }, { played: 4, nameless: 1, opened: 1 }], 'today and this week: played, how many of them without a name, only opened');
      t.eq([P.total, P.nameless], [7, 2], 'the total holds who has no name, never the owner');
      t.eq(s.stuck.map(r => r.name), ['Dirk', 'Cas'], 'the list of stuck players holds no owner and nobody without a name');
      t.ok(!/Baas|pOwn|pNew|pLook/.test(JSON.stringify(s)), 'and they are in no other list either');
      // a test run without a score is only known by the name in its play log
      d.nameless.pTry = now; d.tried.pTry = now; d.namelessAs = { pTry: 'omatest' };
      t.eq(LiveStats.summarize(d, now).players.today.played, 2, 'a test without a score does not count');
      t.ok(LiveStats.summarize(d, now).ownerKnown, 'the page knows who the owner is');
      delete d.nameless.pTry; delete d.ops.own;
      t.ok(!LiveStats.summarize(d, now).ownerKnown, 'without the note of the night it knows that it does not');
      t.eq(LiveStats.summarize(d, now).players.today.played, 4, 'without the note of the night the owner counts, so this test sees the difference');
    },
  },
  {
    name: 'live dashboard: a visitor sees only the sign-in; the admin sees every panel',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now(), d = sample(now);
      const plays = {};
      for (const [pid, e] of Object.entries(d.last)) plays[pid] = { ...(d.recent[pid] || {}), '~last': e };
      plays.pD = Object.fromEntries(d.ends.pD.map((e, i) => ['-e' + i, { k: 'end', v: '1.99', ...e }]));   // (went quiet 20 days ago, after 27 tries on level 82)
      plays.pC = { ...Object.fromEntries(d.ends.pC.map((e, i) => ['-e' + i, { k: 'end', v: '1.99', ...e }])), ...plays.pC };
      plays.pA['~0look'] = { k: 'start', v: '1.99', dev: 'android', t: now - 2 * 60e3, th: 'sunflower', bg: 'sunfield', mu: 'mus_sunflower' };
      // somebody without a name: twelve tries, three of them today (so read twice), the last one lost
      const NEW = 'pnieuweling01', key = at => '-' + String(at).padStart(15, '0');
      plays[NEW] = Object.fromEntries(Array.from({ length: 12 }, (_, i) => { const at = now - (i < 9 ? 3 * D - i * 60e3 : (13 - i) * 60e3); return [key(at), { k: 'end', v: '1.99', lv: 9, at: i + 1, r: 'stuck', t: at }]; }));
      plays[NEW][key(3 * D + 1)] = { k: 'end', v: '1.99', ml: 4, at: 77, r: 'stuck', t: now - 3 * D + 30e3 };   // a try in the main game: not among the levels
      const db = new FakeDB({ scores: d.scores, owners: d.owners, plays, founders: d.founders, circles: { ...d.circles, ...netSample(now).circles }, invites: netSample(now).invites, reports: d.reports, blocks: d.blocks,
        deletions: d.deletions, passOrders: d.passOrders, passPending: d.passPending, passCheckout: d.passCheckout, ops: d.ops });
      // the nightly numbers of "Komen ze terug?", with one player who used the ✕s on home
      // (ready-made: the job that counts them is not in the public repository; its own test is in t_a_return.js)
      const none = { n: 0, back: 0 }, nil = { n: 0, win: 0, loss: 0, restart: 0 }, tries = { steep: 0, sun: 0, daily: 0 }, cas = [{ name: 'Cas', use: 1 }];
      const part = (id, o) => ({ id, away: [], back: [], keep: [], none: [], ...o });
      db.data.ops = { ...db.data.ops, back: { t: now - H, ok: true, data: JSON.stringify({ v: 1, players: 1, head: { d1: none, wk: none, win: { n: 0, win: 0 } }, cohorts: [], ends: { d7: nil, d30: nil, per: [] },
        dry: { d7: 0, d30: 0, list: [] }, routes: { d7: tries, d30: tries }, daily: [], streaks: [], helpers: [], c202: { d7: {}, d30: {} },
        homeX: { seen: 1, off: [], parts: [part('homeCoins', { none: cas }), part('btnShop', { away: cas }), part('btnDaily', { keep: cas })] } }) } };
      const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      await ctx.route(u => u.hostname === 'www.gstatic.com', r => r.abort());   // no Google sign-in in a test
      await ctx.route(u => u.pathname.startsWith('/oma-mahjong-status/'), r => r.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ workflow_runs: [{ name: 'APK', status: 'completed', conclusion: 'success', head_branch: 'main', updated_at: new Date(now - H).toISOString(), html_url: 'https://github.com/x' },
          { name: 'Website', status: 'completed', conclusion: 'failure', head_branch: 'main', updated_at: new Date(now - 2 * H).toISOString(), html_url: 'https://github.com/y' }] }) }));
      await ctx.route(u => u.hostname.endsWith('.github.io'), r => r.fulfill({ status: 404, body: '' }));   // (no public runs file yet)
      await ctx.route(/\/play\/version\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"v":"1.99"}' }));
      await ctx.addInitScript(() => { window.__fbKey = 'test-key'; });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      try {
        await p.goto(site.url + 'dash/live/'); await sleep(1200);
        t.ok(await p.isVisible('#gate'), 'not signed in: only the sign-in note');
        t.ok(!(await p.isVisible('#players')), 'no panels');
        t.eq(db.log.filter(e => e.m === 'GET').length, 0, 'and nothing is read from the database');
        await p.evaluate(() => { const real = LiveStats.summarize; LiveStats.summarize = (data, at) => { window.__read = data; return real(data, at); }; });
        await p.evaluate(() => { DashAuth.admin = () => true; Live.start(); });   // (as if the admin signed in with Google)
        await p.waitForFunction(() => document.querySelector('#kpis .kpi-card'));
        await sleep(300);
        const order = () => p.evaluate(id => (window.__read.ends[id] || []).map(e => e.at), NEW), twelve = Array.from({ length: 12 }, (_, i) => i + 1);
        t.eq(await order(), twelve, 'somebody without a name: every try once, in order');
        t.ok(/nog niet weggelaten/.test(await p.textContent('#todo')), 'no note of the night: the page says that the owner still counts');
        // five tabs, and Spelers has four buttons of its own (the owner's order of 2026-12-23): read them all
        t.ok(await p.isVisible('#todo') && await p.isVisible('.waiting') && !(await p.isVisible('#people')), 'it opens on Vandaag');
        const TABS = [['today'], ['people', 'who'], ['people', 'did'], ['people', 'back'], ['people', 'looks'], ['family'], ['site'], ['release']];
        const go = async ([tab, sub]) => { await p.click(`#navTabs [data-tab="${tab}"]`); if (sub) await p.click(`#subTabs [data-sub="${sub}"]`); await sleep(100); };
        let text = '';
        for (const tab of TABS) { await go(tab); text += '\n' + await p.locator('main').innerText(); }
        for (const want of ['1.99', 'Nu online', '123', 'Familiepas', '€ 59,97', 'Open meldingen', 'Eerste 250', 'Telefoons aangemeld', 'Per apparaat', 'x is undefined', 'gelukt', 'failure', 'Cas', 'Per speler (deze week)', 'Zonnebloem', 'wie bracht wie', 'Bob zijn kring', 'Zit vast', 'gestopt, 20 d', 'speelt'])
          t.ok(text.includes(want), 'the page shows ' + want);
        t.ok(/Winkel\s+Cas 1×/.test(text), 'the ✕s on home: who took the shop away, and how often that player used it');
        if (process.env.LIVE_SHOT) await p.locator('#network').locator('..').screenshot({ path: process.env.LIVE_SHOT });
        t.ok(!(await p.isVisible('#gate')), 'the sign-in note is gone');
        // also on a phone or computer whose own letters are wide: the tabs keep letters of a known width (24 Dec 2026: 13 px too wide on Linux)
        for (const own of ['', 'Verdana, "DejaVu Sans"']) {
          await p.evaluate(f => { document.body.style.fontFamily = f; }, own);
          for (const width of [392, 320]) for (const tab of TABS) {
            await p.setViewportSize({ width, height: 785 }); await go(tab);
            t.eq(await p.evaluate(() => [document.documentElement.scrollWidth, document.querySelector('#navTabs').scrollWidth]), [width, width], `on a phone the tab ${tab} is as wide as the screen, and all five tabs are in sight${own && ', with wide letters'}`);
            // "Make the buttons also way bigger" (owner, 2026-12-23)
            t.eq(await p.evaluate(() => [...document.querySelectorAll('.btn, .chip-btn, .nav-tab, .tag-btn, .top > a, .waiting, select, input[type=search]')].filter(b => b.offsetParent && b.offsetHeight < 44).map(b => b.className + ' ' + b.offsetHeight)), [], `every button on the tab ${tab} is big enough`);
          }
        }
        await p.evaluate(() => { document.body.style.fontFamily = ''; });
        const reads = db.log.filter(e => e.m === 'GET').map(e => e.p);
        t.eq(db.log.filter(e => e.m === 'GET' && e.p === '/plays' && !e.shallow).length, 0, 'never all of plays/: only its list of ids');
        t.ok(!reads.some(p => /plays\/pE$/.test(p)), 'no history of a player who left long ago', reads);
        t.eq(reads.filter(p => /plays\/pD$/.test(p)).length, 1, 'a player who went quiet in the last six weeks: one read (the last events only)', reads);
        db.data.scores[NEW] = { name: 'Nina', level: 9, t: now - 2 * D };   // the newcomer chose a name while the page was open
        await p.evaluate(() => Live.refresh()); await sleep(600);
        t.eq(await order(), twelve, 'who gets a name keeps the tries');
        t.eq(db.log.filter(e => e.m === 'GET' && /plays\/pD$/.test(e.p)).length, 1, 'and not again at the next refresh', reads);
        // a line of "Aandacht nodig" has a button to the place where it is solved
        const line = text => p.locator('#todo li', { hasText: text }).locator('.btn');
        await go(['today']); t.eq(await p.locator('#todo li').count(), await p.locator('#todo li .btn').count(), 'every line has its button');
        t.eq([await line('melding van een speler').getAttribute('href'), await line('om gegevens te wissen').getAttribute('href')], ['../?beheer=1', '../?beheer=1'], 'reports and requests: Beheer on the other dashboard');
        await line('bevestigingsmail').click(); t.ok(await p.isVisible('#payments'), 'a payment: the tab Families');
        await go(['today']); await line('Gestopt na veel pogingen').click(); t.ok((await p.locator('#dossier').innerText()).includes('Dirk'), 'a stuck player: the page of that player');
        await p.click('#dossierClose');
        // on a phone the filters are one pick list, on a computer a row of buttons
        await go(['people', 'who']); t.ok(!(await p.isVisible('[data-pf="online"]')), 'a phone: no row of ten filter buttons');
        await p.selectOption('[data-pick="pf"]', 'online'); t.eq(await p.locator('.pcard').count(), 1, 'the pick list filters');
        await p.setViewportSize({ width: 1280, height: 900 }); t.ok(!(await p.isVisible('[data-pick="pf"]')), 'a computer: the buttons');
        await p.click('[data-pf="all"]'); t.ok(await p.locator('.pcard').count() > 1, 'and they filter too');
        t.eq(db.log.filter(e => e.m !== 'GET').length, 0, 'the live dashboard writes nothing');
        t.eq(errs, [], 'no errors on the page');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    // 23 Dec 2026, found by testing everything around the game: the tile "Betaalserver" said "nog niet aan" while the pass was
    // on sale (it looked only at the rule in the release, not at the live switch sale/pass), so a dead payment server gave no
    // warning; plays that could not be read showed as "Geen fouten"; and on a phone a long error stood one letter per line.
    name: 'live dashboard: the payment server is watched once the pass is on sale, what was not read is said, and an error is readable on a phone',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW }), now = Date.now();
      const msg = 'TypeError: Cannot read properties of null (reading "classList") at https://omasmahjong.nl/play/v/2.02.18/app.js:1:22222';
      const open = async ({ sale, fail, up }) => {
        const db = new FakeDB({ sale: { pass: sale }, scores: { pA: { name: 'Ann', level: 4, t: now - H } }, plays: { pA: { e: { k: 'err', v: '2.02.18', msg, t: now - H } } } });
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
        await ctx.route(u => !site.url.startsWith(u.origin), r => {
          const u = new URL(r.request().url());
          if (u.hostname.endsWith('cloudfunctions.net') && up) return r.fulfill({ status: 404, headers: { 'Access-Control-Allow-Origin': '*' }, json: { state: 'unknown' } });
          if (!u.hostname.endsWith('firebasedatabase.app')) return r.abort();
          return fail && fail.test(u.pathname) ? r.fulfill({ status: 500, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' }) : db.handle(r);
        });
        await ctx.addInitScript(() => { window.__fbKey = 'test-key'; });
        const p = await ctx.newPage();
        await p.goto(site.url + 'dash/live/');
        await p.evaluate(() => { DashAuth.admin = () => true; Live.start(); });
        await p.waitForFunction(() => document.querySelector('#kpis .kpi-card'));
        const read = async sel => (await p.locator(sel).textContent()).replace(/\s+/g, ' ');
        return { p, read, ctx };
      };
      try {
        const down = await open({ sale: true });
        t.ok(/betaalserver antwoordt niet/.test(await down.read('#todo')), 'on sale and no answer: a line under Aandacht nodig', await down.read('#todo'));
        const box = await down.p.locator('#errors td.err').boundingBox();
        t.ok(box.width > 250 && box.height < 80, 'a long error has the width of the phone', box);
        await down.ctx.close();
        const fine = await open({ sale: true, up: true });
        t.ok(!/betaalserver/.test(await fine.read('#todo')) && /Betaalserver ?werkt/.test(await fine.read('#payments')), 'on sale and answering: it works', await fine.read('#payments'));
        await fine.ctx.close();
        const off = await open({ sale: null });
        t.ok(!/betaalserver/.test(await off.read('#todo')) && /nog niet aan/.test(await off.read('#payments')), 'not on sale: not asked');
        await off.ctx.close();
        const lost = await open({ sale: null, fail: /\/plays\// });
        t.ok(/Niet gelezen: plays \(wat spelers deden\)\./.test(await lost.read('#todo')), 'plays that could not be read are named', await lost.read('#todo'));
        t.ok(!/Niets dat nu aandacht/.test(await lost.read('#todo')) && !/Geen fouten/.test(await lost.read('#errors')) && !/Niemand zit/.test(await lost.read('#stuck')), 'and nothing says that all is well', await lost.read('#errors'));
        await lost.ctx.close();
        const none = await open({ sale: null, fail: /./ });
        t.ok(/Nu online ?–/.test(await none.read('#kpis')), 'no players read: a dash, never 0', await none.read('#kpis'));
        await none.ctx.close();
      } finally { site.close(); }
    },
  },
  {
    name: 'live dashboard: how far new players come before a name, also who only did the practice boards (owner, 28 Dec 2026)',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const now = Date.now(), day = n => LiveStats.amsDay(now - n * D);
      const steps = (open, start, win, ask, name, more) => ({ open, start, win, ask, name, ...more }), same = (got, want, why) => t.eq(Object.entries(got).sort(), Object.entries(want).sort(), why);
      const old = { visits: 1, new: { all: steps(10, 8, 5, 4, 2), web: steps(10, 8, 5, 4, 2) } };   // before the practice was counted
      const late = { visits: 1, new: { all: steps(9, 8, 3, 3, 1, { lesson: 4, skip: 1 }), web: steps(3, 3, 1, 1, 1, { lesson: 1 }), android: steps(6, 5, 2, 2, 0, { lesson: 3, skip: 1 }), link: steps(2, 1, 0, 0, 0) } };
      const count = d => LiveStats.summarize({ ...sample(now), site: { day: d } }, now).site.beforeName;
      t.eq(count({ [day(0)]: { visits: 3 } }).known, false, 'no counts yet: no table');
      const before = count({ [day(3)]: old });
      same(before.time[2], { ...steps(10, 8, 5, 4, 2), lesson: null, skip: null, noName: 8, inPractice: null, onlyPractice: null }, 'the practice not counted yet: unknown, not 0');
      const both = count({ [day(3)]: old, [day(0)]: late, [day(40)]: old });
      same(both.time[0], { ...steps(9, 8, 3, 3, 1), lesson: 4, skip: 1, noName: 8, inPractice: 3, onlyPractice: 2 }, 'today');
      same(both.time[1], { ...steps(19, 16, 8, 7, 3), lesson: 4, skip: 1, noName: 16, inPractice: 3, onlyPractice: 2 }, 'a week: what hangs on the practice only looks at the days since it is counted');
      t.eq(both.time[2], both.time[1], 'a day of 40 days ago is not in it');
      t.eq(both.on.map(x => x.open), [13, 6, 0, 2], 'browser, Android, iPhone, through a link');

      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 }, deviceScaleFactor: 2 });
      try {
        const d = sample(now), db = new FakeDB({ scores: d.scores, owners: d.owners, ops: { ...d.ops, site: { day: { [day(3)]: old, [day(0)]: late } } } });
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        await ctx.route(u => u.hostname === 'www.gstatic.com', r => r.abort());
        await ctx.route(u => u.pathname.startsWith('/oma-mahjong-status/'), r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"workflow_runs":[]}' }));
        const p = await ctx.newPage(), errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await p.goto(site.url + 'dash/live/');
        await p.evaluate(() => { DashAuth.admin = () => true; Live.start(); });
        await p.waitForSelector('#firstSteps', { state: 'attached' });
        await p.click('#navTabs [data-tab="site"]');
        const row = (id, name) => p.locator(`#${id} tr`, { hasText: name }).locator('td.num').allInnerTexts();
        t.eq(await row('firstSteps', 'Gestopt in de oefening'), ['3', '3', '3'], 'on the tab Website: stopped in the practice');
        t.eq(await row('firstSteps', 'Alleen de oefening'), ['2', '2', '2'], 'only the practice');
        t.eq(await row('firstStepsOn', 'Spel geopend'), ['13', '6', '0', '2'], 'per kind of phone');
        t.ok(!(await p.locator('#site').innerText()).includes('stuurt het spel niets op'), 'and the page no longer says that nothing is sent before a name');
        for (const width of [1300, 392, 320]) {
          await p.setViewportSize({ width, height: 900 });
          t.eq(await p.evaluate(() => ['firstSteps', 'firstStepsOn'].map(id => { const e = document.getElementById(id), box = document.getElementById('site'); return e.getBoundingClientRect().right <= box.getBoundingClientRect().right && document.documentElement.scrollWidth <= innerWidth; })), [true, true], `both tables fit at ${width} wide`);
          if (process.env.STEPS_SHOT) await p.locator('#site').screenshot({ path: `${process.env.STEPS_SHOT}-${width}.png` });
        }
        t.eq(errs, [], 'no errors on the page');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    // 17-22 Dec 2026: a player's phone could not save any more after the move to the new address. The game said every hour that
    // it was played, the dashboard showed five days of silence.
    name: 'live dashboard: it warns when a player plays on but nothing is saved, and not after a visit to the website',
    async run(t) {
      const now = Date.UTC(2026, 11, 22, 20, 0), play = (ago, app = 1) => ({ ip: '10.0.0.1', ips: ['10.0.0.1'], t: now - ago, ...(app ? { app } : {}) });
      const old = name => ({ name, level: 9, t: now - 5 * D });
      const s = LiveStats.summarize({
        scores: { pStuck: old('Vera'), pSite: old('Wim'), pLong: old('Xena'), pWeb: old('Yara'), pFine: { name: 'Zoe', level: 9, t: now - 2 * H } },
        ops: {}, home: { pStuck: 1, pLong: 0 }, devs: { pStuck: 'ios', pSite: 'android', pLong: 'web', pFine: 'web' },
        last: { pStuck: { k: 'start', lv: 11, dev: 'ios', t: now - 5 * D }, pFine: { k: 'start', lv: 3, dev: 'web', t: now - 2 * H } },
        ends: { pStuck: [{ k: 'end', lv: 10, at: 1, r: 'stuck' }, { k: 'end', lv: 10, at: 2, r: 'win' }, { k: 'end', lv: 11, at: 1, r: 'stuck' }] },
        site: {
          playerIp: { pStuck: play(H), pSite: play(H), pLong: play(3 * D), pWeb: play(H, 0), pFine: play(H) },
          trail: { [LiveStats.amsDay(now)]: { v1: { t: now - 2 * H, d: 'ios', l: 'nl', src: 'direct', pid: 'pSite', known: 1, ip: '10.0.0.1', s: '0 v home\n60 c menu' } } },
        },
      }, now);
      t.eq(s.people.filter(p => p.unsaved).map(p => [p.name, p.unsaved]), [['Vera', now - H]], 'only the one who played without a visit that explains it');
      t.eq(s.webPlayers.map(p => [p.name, p.level, p.played]), [['Vera', 11, now - H], ['Zoe', 9, now - 2 * H], ['Xena', 9, now - 5 * D]], 'who plays in a browser: newest play first, the level played on, no Android app');
      t.eq(s.webPlayers.map(p => p.home), [1, undefined, 0], 'opened from the home screen, not known, in a browser tab');
      t.eq(s.webPlayers[0].steps, [{ lv: 10, z: false, won: true, tries: 2 }, { lv: 11, z: false, won: false, tries: 1 }], 'with the last levels: won or not, and in how many tries');
      const lines = s.todo.filter(x => /niets bewaard/.test(x[1]));
      t.eq([lines.length, lines[0] && lines[0][0]], [1, 'bad'], 'one urgent line in the to-do list', s.todo);
      t.ok(/^Vera speelt, maar sinds 17 december/.test(lines[0][1]), 'with the name and the day', lines);
    },
  },
  {
    name: 'live dashboard: "niet bewaard" also for a phone that the database refuses, and when the score goes on without a play log',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const now = Date.now(), score = (name, ago) => ({ name, level: 9, t: now - ago }), last = ago => ({ k: 'end', lv: 9, dev: 'web', t: now - ago });
      const row = (pid, ago, since) => ({ pid, t: now - ago, lv: 12, st: 30, ...(since ? { since: now - since } : {}) });
      const world = {
        scores: { pRef: score('Vera', 5 * D), pOwn: score('Wim', H), pOk: score('Xena', H), pOld: score('Yara', 6 * D), pGap: score('Zoe', H), pNear: score('Una', H) },
        owners: { pRef: { uid: 'other' }, pOwn: { uid: 'mine' } },
        last: { pRef: last(5 * D), pOwn: last(H), pOk: last(H), pOld: last(6 * D), pGap: last(4 * H), pNear: last(2.9 * H) },
      };
      const saveInfo = { 'pRef~a': row('pRef', 2 * H, 5 * D), 'pRef~b': row('pRef', 3 * D, 4 * D), 'pOwn~mine': row('pOwn', H, 2 * D), 'pOk~c': row('pOk', H), 'pOld~d': row('pOld', 40 * D, 50 * D), 'pGone~e': row('pGone', H, D) };
      const who = d => LiveStats.summarize({ ops: {}, ...world, ...d }, now).people.filter(p => p.unsaved).map(p => [p.name, p.unsaved, p.unsavedFrom]).sort();
      t.eq(who({ saveInfo }), [['Vera', now - 2 * H, now - 5 * D], ['Zoe', now - H, now - 4 * H]], 'the refused phone (its last copy) and the silent log; not the owner itself, a month of silence, or a player who is gone');
      t.eq(who({ saveInfo, owners: { ...world.owners, pRef: { uid: 'new-phone', t: now - H } } }).map(x => x[0]), ['Zoe'], 'given back on another phone after that copy: no more alarm');
      for (const none of [undefined, null, {}]) t.eq(who({ saveInfo: none }).map(x => x[0]), ['Zoe'], 'without copies nothing else changes');

      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      try {
        for (const refuse of [false, true]) {
          const db = new FakeDB({ scores: { pRef: score('Vera', 5 * D) }, owners: world.owners, plays: { pRef: { e: last(5 * D) } }, saveInfo });
          const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } });
          await ctx.route(u => !site.url.startsWith(u.origin), r => {
            const u = new URL(r.request().url());
            if (!u.hostname.endsWith('firebasedatabase.app')) return r.abort();
            return refuse && u.pathname.startsWith('/saveInfo') ? r.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"Permission denied"}' }) : db.handle(r);
          });
          await ctx.addInitScript(() => { window.__fbKey = 'test-key'; });
          const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
          await p.goto(site.url + 'dash/live/');
          await p.evaluate(() => { DashAuth.admin = () => true; Live.start(); });
          await p.waitForFunction(() => document.querySelector('#kpis .kpi-card'));
          const todo = await p.locator('#todo').textContent();
          if (refuse) t.ok(!/niets bewaard|Niet gelezen/.test(todo), 'rules that do not know the place: no line and no error', todo);
          else {
            t.ok(/Vera speelt, maar sinds .* niets bewaard/.test(todo), 'a refused phone stands under Aandacht nodig', todo);
            t.eq(db.log.filter(x => x.p.startsWith('/save')).map(x => [x.p, x.by, x.from]), [['/saveInfo', '"since"', '1']], 'one small read, never the saves');
          }
          t.eq(errs, [], 'no errors on the page');
          await ctx.close();
        }
      } finally { site.close(); }
    },
  },
  {
    // The privacy page says of visitors' and players' addresses: "we give it to no one". Until 22 Dec 2026 this page asked
    // ipwho.is for the city and provider of every one of them, and each address was a link to ipinfo.io. Now our own server
    // (functions/ipplace) answers, the owner's choice of that day.
    name: 'live dashboard: city, flag and provider come from our own server, a cloud bot is hidden, and no address goes to another site',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const OWN = 'https://europe-west1-oma-mahjong.cloudfunctions.net/ipPlace';
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now(), d = sample(now), visitor = '84.104.12.0', cloud = '52.94.236.0', robot = '54.37.10.0', player = '77.161.5.0', IPS = [visitor, cloud, robot, player];
      const FULL = { [cloud]: '52.94.236.24', [player]: '77.161.5.9' }, stored = ip => FULL[ip] || ip + '#3fa9';   // some lines are from before the addresses got short and a code
      const visit = (ip, t) => ({ t, d: 'desktop', l: 'nl', src: 'facebook', ip: stored(ip), s: '0 v home' });
      const db = new FakeDB({ scores: d.scores, owners: d.owners, ops: { ...d.ops, site: { playerIp: { pA: { ip: stored(player), ips: [stored(player), player], t: now - H, app: 1 }, pRobot: { ip: robot, ips: [robot], t: now - D, app: 1 } },
        day: { [LiveStats.amsDay(now)]: { visits: 3, views: 3 } }, trail: { [LiveStats.amsDay(now)]: { v1: visit(visitor, now - 60e3), v2: visit(cloud, now - 90e3),
          v3: { ...visit(robot, now - 95e3), pid: 'pRobot', known: 1 } } } } } });   // a robot that once opened the game: an id, never a name
      const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } }), sent = [], asked = [];
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' };
      let up = false;
      await ctx.route(u => !site.url.startsWith(u.origin), r => {
        const q = r.request();
        if (new URL(q.url()).hostname.endsWith('firebasedatabase.app')) return db.handle(r);
        if (q.url() === OWN) {
          if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
          asked.push({ ips: q.postDataJSON().ips.slice().sort(), auth: q.headers().authorization });
          if (!up) return r.fulfill({ status: 500, headers: cors, body: '' });
          return r.fulfill({ headers: cors, json: { places: { [visitor]: { cc: 'NL', city: 'Zwolle', org: 'Ziggo', asn: 33915 }, [cloud]: { cc: 'US', city: 'Ashburn', org: 'Amazon.com, Inc.', asn: 16509 }, [robot]: { cc: 'GB', city: 'London', org: 'OVH SAS', asn: 16276 }, [player]: null } } });
        }
        sent.push(decodeURIComponent(q.url()) + ' ' + (q.postData() || '')); return r.abort();
      });
      await ctx.addInitScript(() => { window.__fbKey = 'test-key'; });
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(8000);
      const open = async () => {
        await p.goto(site.url + 'dash/live/');
        await p.evaluate(() => { DashAuth.admin = () => true; dbAuthReady = async () => { DB_AUTH = 'admin-token'; }; Live.start(); });
        await p.waitForFunction(() => document.querySelector('#kpis .kpi-card'));
        await p.click('[data-tab="site"]');
      };
      const trails = p.locator('#siteTrails');
      try {
        await open();
        for (let i = 0; i < 40 && !asked.length; i++) await p.waitForTimeout(50);
        t.ok((await trails.innerText()).includes(cloud) && (await trails.innerText()).includes(visitor), 'our server does not answer: the visits show without a place');
        up = true; await open();
        await p.waitForFunction(() => /Zwolle/.test(document.querySelector('#siteTrails').innerText));
        t.ok(/Wie speelt in de browser/i.test(await p.locator('#site').innerText()), 'the list of who plays in a browser stands on the Website tab');
        const text = await trails.innerText();
        t.ok(text.includes(visitor) && /Zwolle · Ziggo/.test(text), 'the visit shows its city and provider', text);
        t.ok(!text.includes(cloud), 'a visit from a cloud provider is hidden by itself');
        t.ok(!text.includes(robot) && !text.includes('pRobot'), 'also when that computer once opened the game: an id without a name is no player', text);
        t.eq(asked, [0, 1].map(() => ({ ips: IPS.slice().sort(), auth: 'Bearer admin-token' })), 'one question per opening, with the admin\'s sign-in');
        await open(); await p.waitForTimeout(300);
        t.eq(asked.length, 2, 'what is known is not asked again, nor what the server does not know');
        const links = [];
        for (const tab of ['today', 'people', 'family', 'release', 'site']) {
          await p.click(`[data-tab="${tab}"]`); await p.waitForTimeout(200);
          links.push(...await p.locator('a[href]').evaluateAll(els => els.map(e => e.href)));
        }
        t.eq(sent.filter(s => [...IPS, ...Object.values(FULL)].some(ip => s.includes(ip))), [], 'no address is sent to another site');
        t.eq(links.filter(h => [...IPS, ...Object.values(FULL)].some(ip => decodeURIComponent(h).includes(ip))), [], 'and none is in a link');
        t.ok(links.includes('https://db-ip.com/'), 'the credit line that the licence of the place data asks for');
        await p.click('#toggleHidden');
        t.ok((await trails.innerText()).includes(cloud), 'the hidden visit can be shown');
        await trails.locator('[data-hide-bot]').first().click();
        t.ok(/bot · (Ziggo|Amazon)/.test(await trails.innerText()), 'hiding a visit as a bot by hand still works');
        t.eq(errs, [], 'no errors on the page');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    // The game repo goes private (owner, 2026-12-19): GitHub then answers the dashboard's question about the builds
    // with "not found". The workflow "Runs" keeps the same few facts in a public file; the card reads that instead.
    name: 'live dashboard: with a private repo the build card reads the public runs file',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now(), d = sample(now);
      const db = new FakeDB({ scores: d.scores, owners: d.owners, ops: d.ops });
      const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      await ctx.route(u => u.hostname === 'www.gstatic.com', r => r.abort());
      const asked = [];
      await ctx.route(u => u.pathname.startsWith('/oma-mahjong-status/'), r => { asked.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ workflow_runs: [{ name: 'AAB', status: 'completed', conclusion: 'success', head_branch: 'main', updated_at: new Date(now - H).toISOString(), html_url: 'https://github.com/a' },
          { name: 'Functions', status: 'in_progress', conclusion: null, head_branch: 'main', updated_at: new Date(now - 60e3).toISOString(), html_url: 'https://github.com/f' }] }) }); });
      await ctx.route(/\/play\/version\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"v":"1.99"}' }));
      await ctx.addInitScript(() => { window.__fbKey = 'test-key'; });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      try {
        await p.goto(site.url + 'dash/live/'); await sleep(600);
        await p.evaluate(() => { DashAuth.admin = () => true; Live.start(); });
        await p.waitForFunction(() => document.querySelector('#app table'));
        await p.click('[data-tab="release"]');   // the builds are in the tab Releases
        await sleep(300);
        const rows = await p.evaluate(() => [...document.querySelectorAll('#app tr')].map(r => r.innerText.replace(/\s+/g, ' ').trim()).filter(x => /^(APK|AAB|Website|Functions)\b/.test(x)));
        t.ok(rows.some(r => /^AAB gelukt main/.test(r)), 'the AAB build from the public file is shown', rows);
        t.ok(rows.some(r => /^Functions bezig main/.test(r)), 'and a build that is still running', rows);
        t.ok(rows.some(r => /^APK –/.test(r)), 'a build the file does not know stays a dash', rows);
        t.ok(asked.length && asked.every(u => new URL(u).pathname === '/oma-mahjong-status/runs.json'), 'read from the status folder beside the dashboard', asked);
        t.eq(errs, [], 'no errors on the page');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'family dashboard: the admin removes a player, only after typing the name (owner, 2026-12-15)',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now();
      const db = new FakeDB({
        scores: { pGone: { name: 'Dubbel', avatar: '🙂', level: 3, points: 1, t: now }, pAnn: { name: 'Ann', avatar: '🌷', level: 40, points: 9, t: now } },
        plays: { pGone: { a: { k: 'open', t: now - 6e4, lv: 3 } }, 'cfg-pGone': { c: { k: 'cfg', t: now } }, pAnn: { a: { k: 'open', t: now - 6e4, lv: 40 } }, 'msg-pAnn': { m: { from: 'pGone', k: 'msg', t: now } } },
        hearts: { pAnn: { pGone: { name: 'Dubbel', t: now } } }, owners: { pGone: { uid: 'u1', t: 1 } }, pidOf: { u1: 'pGone' },
      });
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 1000 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      await ctx.route(u => u.hostname === 'www.gstatic.com', r => r.abort());
      await ctx.addInitScript(() => { window.__fbKey = 'test-key'; });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      const answers = ['dubbel', 'Dubbel'];   // first a wrong name, then the right one
      p.on('dialog', d => d.type() === 'prompt' ? d.accept(answers.shift()) : d.accept());
      try {
        await p.goto(site.url + 'dash/#pGone'); await sleep(1800);
        t.ok(!(await p.$('[data-remove]')), 'no remove button without the admin sign-in');
        await p.evaluate(() => { DashAuth.admin = () => true; const el = document.querySelector('#cfgBox'); el.dataset.html = ''; renderCfg(); });
        await p.evaluate(() => document.querySelector('#cfgBox [data-remove]').click()); await sleep(600);
        t.ok(db.get('scores/pGone'), 'a wrong name removes nothing');
        await p.evaluate(() => document.querySelector('#cfgBox [data-remove]').click()); await sleep(1500);
        t.eq([db.get('scores/pGone'), db.get('plays/pGone'), db.get('plays/cfg-pGone'), db.get('hearts/pAnn/pGone'), db.get('plays/msg-pAnn/m'), db.get('owners/pGone'), db.get('pidOf/u1')],
          [null, null, null, null, null, null, null], 'everything of the player is gone');
        t.ok(db.get('deletions/pGone/ok') > 0 && db.get('deletions/pGone/t') > 0, 'approved at once: the nightly job is told (archive recordings)', db.get('deletions/pGone'));
        t.ok(db.get('scores/pAnn') && db.get('plays/pAnn'), 'the others stay');
        t.eq(errs, [], 'no errors on the dashboard');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'live dashboard: the period buttons of "Meer cijfers" change every count in it, and the choice stays',
    async run(t, { serve, FakeDB, browser, WWW }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW }), now = Date.now(), day = n => LiveStats.amsDay(now - n * D);
      // one busy day in each period: today 1, 5 days ago 10, 10 days ago 100, 20 days ago 1000
      const busy = n => ({ visits: n, views: n, v: { home: n }, c: { play: n }, src: { direct: n }, dev: { ios: n }, lang: { nl: n }, uv: { pass: n }, ug: { game: n }, ue: { newplayer: n, challenge: n, paid: n } });
      const data = { scores: { pA: { name: 'Speler A', level: 4, t: now - H } }, ops: { site: { day: { [day(0)]: busy(1), [day(5)]: busy(10), [day(10)]: busy(100), [day(20)]: busy(1000) } } } };
      await Promise.all([1300, 320].map(async width => {   // (both widths at the same time)
        const db = new FakeDB(data), ctx = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 500 });
        await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
        await ctx.route(u => u.hostname === 'www.gstatic.com', r => r.abort());
        await ctx.route(u => u.pathname.startsWith('/oma-mahjong-status/'), r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"workflow_runs":[]}' }));
        const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(8000);
        const open = async () => {
          await p.goto(site.url + 'dash/live/');
          await p.evaluate(() => { DashAuth.admin = () => true; Live.start(); });
          await p.waitForSelector('#siteMoreBody table', { state: 'attached' });
          await p.click('#navTabs [data-tab="site"]'); await p.click('#siteMore > summary');
        };
        const button = days => p.getByRole('group', { name: 'Periode van Meer cijfers' }).getByRole('button', { name: days + ' dagen', exact: true });
        const press = days => width < 500 ? button(days).tap() : button(days).click();
        const state = () => p.evaluate(() => { const box = document.querySelector('#siteMoreBody'), tables = [...box.querySelectorAll('table')], first = x => (x.querySelector('td.num') || {}).textContent; return {
          on: [...document.querySelectorAll('#sitePeriod [aria-pressed="true"]')].map(b => b.textContent).join(), days: tables[0].querySelectorAll('tr').length - 1,
          said: [...new Set(box.innerHTML.match(/\d+ dagen/g))].join(), chal: [...box.querySelectorAll('#siteChal td.num')].map(x => x.textContent), counts: [...new Set(tables.filter(x => x.id !== 'siteChal').slice(1).map(first))] }; });
        const is = (days, n) => ({ on: String(days), days, said: days + ' dagen', chal: ['1', String(n)], counts: [String(n)] });
        try {
          await open();
          t.eq(await state(), is(30, 1111), `${width}: 30 days at the start`);
          t.eq(await p.locator('#sitePeriod button').allInnerTexts(), ['7', '14', '30'], `${width}: no longer period than the page has read`);
          const sizes = await p.locator('#sitePeriod button').evaluateAll(l => l.map(b => { const r = b.getBoundingClientRect(); return [r.height >= 44 && r.width >= 44, getComputedStyle(b).fontSize, r.top === l[0].getBoundingClientRect().top]; }));
          t.eq(sizes, Array(3).fill([true, '15px', true]), `${width}: the same big buttons in one row as on the other page`);
          for (const [days, n] of [[7, 11], [14, 111]]) {
            const asked = db.log.length;
            await press(days);
            t.eq(db.log.length, asked, `${width}: ${days} days: a press reads nothing new`);
            t.eq(await state(), is(days, n), `${width}: ${days} days: the days, every list and every heading`);
            t.eq(await p.evaluate(() => [document.activeElement.getAttribute('aria-label'), document.querySelector('#siteMore').open, document.documentElement.scrollWidth]), [`${days} dagen`, true, width], `${width}: the focus stays, the block stays open, it fits`);
          }
          await open();
          t.eq(await state(), is(14, 111), `${width}: remembered after opening the page again`);
          t.eq(errs, [], `${width}: no errors on the page`);
        } finally { await ctx.close(); }
      }));
      site.close();
    },
  },
];
