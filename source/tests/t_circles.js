/* Circles (features/circles): a seat among the first 500, starting a circle, an invite link, only circle mates in the
   ranking, a typed message after the terms, block, report and "delete my data". With a fake database shared by
   the phones; the database rules themselves are tested on the real emulator (circles_rules_emulator.js). */
'use strict';

const score = (name, level) => ({ name, avatar: '😊', points: level * 100, level, t: 1, wk: '2026-10-05', wkPts: 100, wkV: 2 });
const scoresOf = names => Object.fromEntries(Object.entries(names).map(([pid, [name, level]]) => [pid, score(name, level)]));
// circles are switched on in the game's rules before any script runs (fetchOnline at start-up reads them)
const routes = [[/\/js\/rules\.js/, async route => {
  const res = await route.fetch();
  route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' });
}]];

// the family Fam of Mia with the invite ABCD2345, for the tests of a bad connection (22 Dec 2026)
const CORS = { 'Access-Control-Allow-Origin': '*' };
const invited = (members = {}, more = {}) => {
  const all = { 'test-mia': { ...score('Mia', 9), j: 9 }, ...members };
  return { scores: {}, invites: { ABCD2345: { cid: 'cfam', by: 'test-mia', bn: 'Mia', t: 1 } },
    circles: { cfam: { name: 'Fam', owner: 'test-mia', kind: 'extra', cap: 8, n: Object.keys(all).length, t: 1, members: all } }, ...more };
};

module.exports = [
  {
    // before 23 Dec 2026 the loser waited for the next start of the game, and in a rush the 250 places could be gone by then
    name: 'circles: two players want the same place: the one who is refused takes the next one right away',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: {}, founders: { count: 240 } }), handle = db.handle.bind(db); let refused = 0;
      // the rules: only the next place, and here somebody else is always just ahead, three times
      db.handle = route => {
        const r = route.request(), b = r.method() === 'PATCH' && r.postData() ? JSON.parse(r.postData()) : {};
        if (!('founders/count' in b)) return handle(route);
        if (refused < 3) { refused++; db.set('founders/count', db.get('founders/count') + 1); }
        if (b['founders/count'] === db.get('founders/count') + 1) return handle(route);
        return route.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"Permission denied"}' });
      };
      const p = await t.phone({ db, routes, state: { level: 86, pid: 'test-rush', name: 'Rush' } });
      await sleep(1500);
      t.eq([refused, db.get('founders/count'), db.get('founders/of/test-rush')], [3, 244, 244], 'three times too late, then place 244');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'circles: seat 1, start a circle, invite link, join, only circle mates, message after the terms',
    async run(t, { FakeDB, sleep, modal, click }) {
      const db = new FakeDB({ scores: scoresOf({ 'test-ann': ['Ann', 12], 'test-eve': ['Eve', 40] }) });
      const ann = await t.phone({ db, routes, state: { level: 86, pid: 'test-ann', name: 'Ann' } });
      await ann.evaluate(() => window.__mjBoot); await sleep(300);
      t.eq(db.get('founders/count'), 1, 'Ann took the first seat');
      t.eq(db.get('founders/of/test-ann'), 1, 'her seat number');
      // (24 Dec 2026: no pop-up "Jij bent speler 1!" any more; the family screen says her place, and nothing more:
      //  the owner, 24 Dec 2026, on the long offer there: "strip this text. showing the +family sign is enough explaination")
      t.eq(await modal(ann), null, 'no pop-up about it at home');
      await ann.evaluate(() => { show('ranking'); openCircles(); }); await sleep(500);
      const told = (await modal(ann) || {}).text || '';
      t.ok(/Jij bent speler 1 van de eerste 250\n/.test(told), 'the family screen tells her her place', told);
      t.ok(!/Je mag één eigen familie|jaar gratis/.test(told), 'and not the long offer: the button "Nieuwe familie" is enough', told);
      await click(ann, '#ciNew'); await sleep(500);
      t.ok(/Speler 1: deze familie krijgt een jaar gratis de Familiepas/.test((await modal(ann) || {}).text || ''), 'a free circle: a year of the Familiepas (owner, 17 Dec 2026)', await modal(ann));
      await ann.fill('#ciName', 'Familie');
      await click(ann, '#ciMake'); await sleep(900);
      const cid = await ann.evaluate(() => S.circleCur), code = await ann.evaluate(() => S.circleCodes[S.circleCur]);
      const c = db.get('circles/' + cid);
      t.ok(c && c.kind === 'founder' && c.owner === 'test-ann' && c.n === 1 && c.members['test-ann'], 'the circle in the database', c);
      const yr = await ann.evaluate(c => { const now = Date.now(), st = Circles.state(c, now), later = Circles.state(c, c.t + 366 * 864e5);
        return { id: st.id, pass: st.pass, free: st.freeYear, days: Math.round((st.until - c.t) / 864e5), ads: adPassCircle(), later: later.id }; }, c);
      t.eq(yr, { id: 'free', pass: true, free: true, days: 365, ads: true, later: 'sleeping' }, 'a normal Familiepas for a year (no ads), then it sleeps until someone takes the pass');
      t.eq(db.get('invites/' + code + '/cid'), cid, 'its invite');
      t.eq(db.get('founders/free/test-ann'), cid, 'her free circle is used');
      const share = await modal(ann);
      t.ok(share && share.text.includes('?kring=' + code), 'the invite link is shown', share);
      await click(ann, '#ivClose');

      // Bob opens the link
      const bob = await t.phone({ db, routes, url: undefined, state: { level: 3, pid: 'test-bob', name: 'Bob' } });
      await bob.goto(new URL('?kring=' + code, bob.url()).href); await bob.waitForFunction(() => window.__mjReady === true);
      await bob.evaluate(() => window.__mjBoot); await sleep(700);
      const offer = await modal(bob);
      t.ok(offer && /Ann nodigt je uit voor Familie/.test(offer.title), 'Bob sees who invites him', offer);
      t.ok(!/kring=/.test(await bob.evaluate(() => location.search)), 'the code is taken out of the address');
      await click(bob, '#ivJoin'); await sleep(1200);
      const c2 = db.get('circles/' + cid);
      t.ok(c2.n === 2 && c2.members['test-bob'] && c2.members['test-bob'].via === code && c2.members['test-bob'].j === 3, 'Bob joined with the code', c2);
      t.ok(db.get('myCircles/test-bob/' + cid), 'in his list of circles');
      t.ok(await bob.evaluate(() => Date.now() - S.invitedAt < 60000), 'his phone knows when he said yes (circles/friend_gift.js)');
      const rows = await bob.evaluate(() => document.querySelector('#rankList').innerText);
      t.ok(rows.includes('Ann') && !rows.includes('Eve'), 'Bob sees Ann, not Eve (no shared circle)', rows);
      t.ok((await bob.evaluate(() => document.querySelector('#circleBar').innerText)).includes('Familie'), 'the circle button');

      // a typed message: the terms first, then it goes to Ann's private inbox with the circle
      await bob.evaluate(() => __mj.sendHeart('test-ann', 'Ann')); await sleep(400);
      await bob.fill('#hmMessage', 'Goed gedaan Ann');
      await click(bob, '#hmNone'); await sleep(400);
      t.eq((await modal(bob) || {}).title, 'Even afspreken', 'the terms before the first typed message');
      await click(bob, '#tmOk'); await sleep(900);
      const inbox = Object.values(db.get('msgs/test-ann') || {});
      t.ok(inbox.some(m => m.from === 'test-bob' && m.c === cid && m.m0), 'message in msgs/<ann> with the circle', inbox);
      t.ok(!db.get('plays/test-msg-ann'), 'not in the public play log');
      t.ok(await bob.evaluate(() => S.termsOk > 0), 'terms remembered');

      // Bob's score reaches the circle when he plays
      await bob.evaluate(() => { S.level = 4; return __mj.pushScore(); }); await sleep(400);
      t.eq(db.get(`circles/${cid}/members/test-bob/level`), 4, 'Bob\'s level in the circle');
      t.eq(db.get(`circles/${cid}/members/test-bob/t`), c2.members['test-bob'].t, 'his join time stays');
    },
  },
  {
    name: 'circles: block, report and delete my data',
    async run(t, { FakeDB, sleep, modal, click }) {
      const now = Date.now();
      const card = (name, level, extra = {}) => ({ name, avatar: '😊', points: level * 100, level, j: level, t: now, ...extra });
      const db = new FakeDB({
        scores: scoresOf({ 'test-ann': ['Ann', 12], 'test-bob': ['Bob', 6] }),
        founders: { count: 1, of: { 'test-ann': 1 }, free: { 'test-ann': 'cfam' } },
        circles: { cfam: { name: 'Familie', owner: 'test-ann', kind: 'founder', cap: 8, n: 2, t: now,
          members: { 'test-ann': card('Ann', 12), 'test-bob': card('Bob', 6, { via: 'ABCD2345' }) } } },
        myCircles: { 'test-ann': { cfam: now }, 'test-bob': { cfam: now } },
        msgs: { 'test-ann': { m1: { k: 'msg', t: now, from: 'test-bob', name: 'Bob', c: 'cfam', m0: 'iets lelijks' } } },
        hearts: { 'test-ann': { 'test-bob': { name: 'Bob', t: now } } },
      });
      const ann = await t.phone({ db, routes, state: { level: 86, pid: 'test-ann', name: 'Ann' } });
      await ann.evaluate(() => window.__mjBoot); await sleep(600);
      // the heart and message pop up at home, written letter by letter; she reports the message from there
      await ann.waitForSelector('#modalBox.written', { timeout: 10000 }).catch(() => {});
      const pop = await modal(ann);
      t.ok(pop && /iets lelijks/.test(pop.text), 'the message pops up', pop);
      await click(ann, '.msg-report'); await sleep(300);
      t.ok(/Bob melden/.test((await modal(ann) || {}).title || ''), 'report a message');
      await click(ann, '[data-r="message"]'); await sleep(600);
      const reports = Object.values(db.get('reports') || {});
      t.ok(reports.length === 1 && reports[0].about === 'test-bob' && reports[0].what === 'message' && reports[0].text === 'iets lelijks' && reports[0].by === 'test-ann', 'the report with a copy', reports);
      await click(ann, '#rpBlock'); await sleep(300);
      await click(ann, '#bkYes'); await sleep(500);
      t.ok(db.get('blocks/test-ann/test-bob'), 'Bob blocked in the database');
      await ann.evaluate(() => __mj.show('ranking')); await sleep(800);
      t.ok(!(await ann.evaluate(() => !!document.querySelector('.rrow[data-pid="test-bob"] .heart-btn'))), 'no heart button for Bob');
      t.ok((await ann.evaluate(() => document.querySelector('#rankList').innerText)).includes('Bob'), 'Bob stays in the ranking');

      // Bob asks to delete his data: a request only, nothing goes before the owner's click (owner, 18 Dec 2026)
      const bob = await t.phone({ db, routes, state: { level: 6, pid: 'test-bob', name: 'Bob' } });
      await bob.evaluate(() => window.__mjBoot); await sleep(500);
      await bob.evaluate(() => { closeModal(); openSettings(); }); await sleep(300);
      await click(bob, '#mDelete'); await sleep(300);
      t.eq((await modal(bob) || {}).title, 'Al je gegevens wissen?', 'asked first');
      await click(bob, '#delYes'); await sleep(1500);
      t.ok(typeof db.get('deletions/test-bob') === 'number', 'a request waits for the owner', db.get('deletions/test-bob'));
      t.ok(db.get('circles/cfam/members/test-bob') && db.get('scores/test-bob') && db.get('myCircles/test-bob'), 'regression: nothing is deleted before the owner clicks');
      t.eq(await bob.evaluate(() => [S.level, S.name, S.pid]), [6, 'Bob', 'test-bob'], 'the phone plays on as before');
      await bob.evaluate(() => openSettings()); await sleep(300);
      t.ok(/Wissen aangevraagd op/.test((await modal(bob) || {}).text || '') && !(await bob.$('#mDelete')), 'settings say it was asked (no second button)', await modal(bob));
      // the owner approves on the dashboard: everything online goes ({ t, ok }); Bob's phone wipes itself when the game opens
      const asked = db.get('deletions/test-bob');
      db.set('deletions/test-bob', { t: asked, ok: Date.now() });
      await bob.reload(); await bob.waitForFunction(() => window.__mjReady); await bob.evaluate(() => window.__mjBoot); await sleep(1500);
      t.ok(/zoals je vroeg/.test((await modal(bob) || {}).text || ''), 'Bob is told', await modal(bob));
      const c = db.get('circles/cfam');
      t.ok(c && c.n === 1 && !c.members['test-bob'] && c.gone === 'test-bob', 'Bob left the circle', c);
      for (const p of ['scores/test-bob', 'myCircles/test-bob', 'hearts/test-bob', 'blocks/test-bob', 'msgs/test-bob']) t.eq(db.get(p), null, p + ' deleted');
      const st = await bob.evaluate(() => ({ level: S.level, name: S.name || '', pid: S.pid, asked: S.delAsked }));
      t.ok(st.level === 1 && !st.name && st.pid !== 'test-bob' && !st.asked, 'the phone starts over', st);
      t.eq(db.get('founders/count'), 1, 'the counter stays');
      // the owner turns a request down (removes it): nothing goes, the button comes back
      const eve = await t.phone({ db, routes, state: { level: 9, pid: 'test-eve', name: 'Eve' } });
      await eve.evaluate(() => window.__mjBoot); await sleep(400);
      await eve.evaluate(() => { closeModal(); confirmDeleteData(); }); await sleep(300);
      await click(eve, '#delYes'); await sleep(1000);
      t.ok(typeof db.get('deletions/test-eve') === 'number', 'Eve asked');
      db.set('deletions/test-eve', null);
      await eve.reload(); await eve.waitForFunction(() => window.__mjReady); await eve.evaluate(() => window.__mjBoot); await sleep(800);
      await eve.evaluate(() => { closeModal(); openSettings(); }); await sleep(300);
      t.ok(await eve.$('#mDelete'), 'turned down: the button is back');
      t.eq(await eve.evaluate(() => [S.level, S.pid, !!S.delAsked]), [9, 'test-eve', false], 'and Eve keeps everything');
    },
  },
  {
    name: 'circles: the counter, a full circle and the legacy family circle',
    async run(t, { FakeDB, sleep, modal }) {
      const now = Date.now();
      const members = Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['test-p' + i, { name: 'P' + i, avatar: '😊', points: 1, level: 5, j: 5, t: now }]));
      const db = new FakeDB({ scores: {}, founders: { count: 241 }, circles: { cfull: { name: 'Vol', owner: 'test-p0', kind: 'extra', cap: 8, n: 8, t: now, members } },
        invites: { FULLKAAS: { cid: 'cfull', by: 'test-p0', bn: 'P0', t: now } } });
      const cas = await t.phone({ db, routes, state: { level: 4, pid: 'test-cas', name: 'Cas' } });
      await cas.evaluate(() => window.__mjBoot); await sleep(300);
      t.eq(db.get('founders/count'), 241, 'no seat before level 85 is won');
      await cas.evaluate(() => openCircles()); await sleep(300);
      t.ok(/Win level 85 voor je plek\. Nog 9 plekken/.test((await modal(cas) || {}).text || ''), 'the counter and how to get a place', await modal(cas));
      await cas.evaluate(() => offerInvite('FULLKAAS')); await sleep(600);
      t.ok(/vol/.test((await modal(cas) || {}).text || ''), 'a full circle says so', await modal(cas));
      t.eq(db.get('circles/cfull/n'), 8, 'nobody joined');
      // pure logic: the big test family has room for invited players up to a ceiling; the bonus stops at 20 places
      const r = await cas.evaluate(() => ({
        legacyFull: [8, 40, 99, 100].map(n => Circles.isFull({ kind: 'legacy', cap: 8, n })),
        bonus: Circles.bonusWrite({ from: { kind: 'extra', cap: 20, owner: 'x', members: { me: { via: 'C' } } }, fromCid: 'cx', pid: 'me', cid: 'cn' }),
        trial: [Circles.trialDue({ kind: 'extra', members: { a: { j: 1, level: 50 } } }), Circles.trialDue({ kind: 'extra', members: { a: { j: 1, level: 20 }, b: { j: 2, level: 19 } } }), Circles.trialDue({ kind: 'extra', members: { a: { j: 80, level: 300 } } })],
        wait: [[85, 240], [86, 240], [85, 250]].map(([level, count]) => Circles.trialDue({ kind: 'extra', owner: 'o', members: { o: { j: 80, level }, a: { j: 1, level: 50 } } }, { count })),
        seated: ['o', 'a'].map(me => Circles.trialDue({ kind: 'extra', owner: 'o', members: { o: { j: 80, level: 40 }, a: { j: 1, level: 50 } } }, { count: 17, of: 4 }, me)),
        mainGame: [[1, 1], [1, 15], [1, 50]].map(([j, stLv]) => Circles.trialDue({ kind: 'extra', members: { a: { j, level: 91, stLv, zLv: 1 } } })),
        joined: [{ level: 91, stLv: 3, zLv: 1 }, { level: 4 }].map(score => Object.values(Circles.joinWrite({ cid: 'cx', c: { members: {} }, pid: 'me', score, code: 'C' }))[0].j),
        year: [{ t: 1 }, { t: 1, freeAt: Date.now() }].map(c => Circles.state({ kind: 'founder', ...c }).id),
      }));
      t.eq(r.legacyFull, [false, false, false, true], 'the big test family takes players by link up to 100');
      t.ok(!('circles/cx/cap' in r.bonus) && r.bonus['circles/cx/bonus/me'] === 'cn', 'at 20 places the bonus is recorded but adds none', r.bonus);
      t.eq([r.mainGame, r.joined], [[false, false, true], [3, 4]], 'the level of the main game, which the others see, starts no free week and makes nobody an old player: steep and sunny do');
      t.eq(r.wait, [false, true, true], 'the free week waits while its owner can still win a place at level 85');
      t.eq(r.seated, [true, false], 'an owner who has a place cannot win another: their phone starts the week, not a member with a place');
      t.eq(r.year, ['sleeping', 'free'], 'the free year counts from the moment the place is won, also for a family made long before');
      t.eq(r.trial, [true, false, false], 'the free week: one new player at 50, or all new players at 20; old hands do not count');
      // the first 250 get the gifts; seats go on past them, counting players for the ads at 500 (owner, 17 Dec 2026)
      const late = await cas.evaluate(() => [Circles.canTakeSeat(85, { count: 9 }), Circles.canTakeSeat(86, { count: 260 }), Circles.giftSeat({ of: 261 }), Circles.giftSeat({ of: 250 }),
        Circles.startOption(S, { of: 261, count: 261 }).kind, Circles.startOption(S, { of: 250, count: 261 }).kind, Circles.placesLeft({ count: 261 })]);
      t.eq(late, [false, true, 0, 250, 'extra', 'founder', 0], 'seat 261 counts but gets no free family; seat 250 does');
    },
  },
  {
    name: 'circles: the dashboard counts a new family member from what the database holds at that moment',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const path = require('path'), now = Date.now(), member = name => ({ ...score(name, 20), j: 20, t: now });
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const scores = { pDen: { ...score('Topspeler', 300), t: now }, pNew: { ...score('Nieuw', 2), t: now }, pTwo: { ...score('Twee', 2), t: now } };
      const db = new FakeDB({ scores, plays: {}, founders: { count: 7, seats: { 7: 'pDen' }, of: { pDen: 7 } },
        circles: { cfamily: { name: 'Familie', owner: 'pDen', kind: 'legacy', cap: 8, n: 2, t: now, members: { pDen: member('Topspeler'), pOud: member('Oud') } } } });
      // a phone takes the next seat, as the game writes it
      const phone = pid => { const n = db.get('founders/count') + 1; db.set('founders/count', n); db.set('founders/seats/' + n, pid); db.set('founders/of/' + pid, n); };
      let between = null, refuse = false;
      const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => {
        const q = r.request();
        if (q.method() === 'PUT' && /founders\/count/.test(q.url()) && between) { const f = between; between = null; f(); }
        if (q.method() === 'PATCH' && refuse) return r.fulfill({ status: 401, headers: CORS, body: '{}' });
        return db.handle(r);
      });
      const p = await ctx.newPage(), said = [];
      p.on('dialog', d => { said.push(d.message()); d.accept(); });
      const add = async pid => { await p.selectOption('#caAdd', pid); await p.click('#caAddGo'); await sleep(900); };
      try {
        await p.goto(site.url + 'dash/?kringen=1#pDen');
        await p.waitForSelector('#circlesAdmin:not([hidden]) #caAdd', { state: 'attached' }); await sleep(300);
        // the page is open; meanwhile a phone takes seat 8 and somebody else comes into the family
        phone('pX'); db.set('circles/cfamily/members/pErbij', member('Erbij')); db.set('circles/cfamily/n', 3);
        between = () => phone('pY');   // and one more at the very moment of the write
        await add('pNew');
        t.eq([db.get('founders/count'), db.get('founders/seats')], [10, { 7: 'pDen', 8: 'pX', 9: 'pY', 10: 'pNew' }], 'the next free seat, and nobody loses theirs');
        t.eq([db.get('founders/of/pNew'), db.get('circles/cfamily/n'), Object.keys(db.get('circles/cfamily/members')).length], [10, 4, 4], 'n is the number of members');
        // somebody leaves while the page is open, then the owner takes a player out
        db.set('circles/cfamily/members/pOud', null); db.set('circles/cfamily/n', 3);
        await p.click('[data-out="pNew"]'); await sleep(900);
        t.eq([db.get('circles/cfamily/n'), Object.keys(db.get('circles/cfamily/members')).length], [2, 2], 'taken out: n is right again');
        // the database says no: no place is lost
        refuse = true; await add('pTwo'); refuse = false;
        t.eq([db.get('founders/count'), db.get('founders/seats/11'), db.get('circles/cfamily/n'), said.some(x => /Opslaan lukte niet/.test(x))], [10, null, 2, true], 'refused: said so, and the count is back');
        // the last of the 250 goes to a phone just before
        db.set('founders/count', 249); between = () => phone('pLast');
        await add('pTwo');
        t.eq([db.get('founders/count'), db.get('founders/seats/250'), db.get('founders/of/pTwo'), !!db.get('circles/cfamily/members/pTwo'), db.get('circles/cfamily/n')], [250, 'pLast', null, true, 3], 'no seat left: in the family, without one');
        // two quick presses, or a second dashboard that added the same player already
        db.set('circles/cfamily/members/pNew', member('Nieuw')); db.set('circles/cfamily/n', 4);
        await add('pNew');
        t.eq([db.get('circles/cfamily/n'), db.get('founders/count')], [4, 250], 'in it already: counted once');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'circles: the dashboard makes the family circle once, puts players in and out, and lists reports',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const path = require('path');
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now();
      const scores = { pDen: { ...score('Topspeler', 300), t: now }, pOma: { ...score('OmaFenny', 160), t: now }, pNew: { ...score('Nieuw', 91), stLv: 3, zLv: 1, t: now } };   // (91: a level of the main game)
      const plays = { pOma: { a: { k: 'open', t: now - 9e8 } }, pDen: { a: { k: 'open', t: now - 5e8 } } };
      const db = new FakeDB({ scores, plays, reports: { r1: { by: 'pOma', about: 'pNew', what: 'name', text: 'Nieuw', cid: 'cfamily', t: now } } });
      const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage();
      const answers = ['Topspeler'];
      p.on('dialog', d => d.type() === 'prompt' ? d.accept(answers.shift()) : d.accept());
      try {
        await p.goto(site.url + 'dash/?kringen=1#pDen');
        await p.waitForSelector('#circlesAdmin:not([hidden]) #caMake');
        t.ok((await p.locator('#circlesAdmin').innerText()).includes('Nieuw'), 'the report is listed');
        await p.click('#caMake'); await sleep(800);
        const c = db.get('circles/cfamily');
        t.ok(c && c.kind === 'legacy' && c.owner === 'pDen' && c.n === 3 && Object.keys(c.members).length === 3, 'family circle with today\'s players', c);
        t.eq([db.get('founders/seats/1'), db.get('founders/seats/2'), db.get('founders/seats/3'), db.get('founders/count')], ['pOma', 'pDen', 'pNew', 3], 'seats by first game');
        const levels = () => { const m = db.get('circles/cfamily/members/pNew'); return [m.level, m.stLv, m.zLv, m.j]; };
        t.eq(levels(), [91, 3, 1, 3], 'a level of the main game keeps steep and sunny beside it, and joined at is the further one of those');
        await p.click('[data-out="pNew"]'); await sleep(800);
        t.ok(!db.get('circles/cfamily/members/pNew') && db.get('circles/cfamily/n') === 2 && !db.get('myCircles/pNew/cfamily'), 'The owner takes a player out');
        await p.selectOption('#caAdd', 'pNew'); await p.click('#caAddGo'); await sleep(800);
        t.ok(db.get('circles/cfamily/members/pNew') && db.get('circles/cfamily/n') === 3, 'and puts him back in');
        t.eq(levels(), [91, 3, 1, 3], 'and when he is put in by hand');
        t.eq([db.get('founders/of/pNew'), db.get('founders/count')], [3, 3], 'a player who has a seat keeps it (no second one)');
        // a tester added later without a seat gets the next one, whatever their level
        await p.click('[data-out="pNew"]'); await sleep(800);
        db.set('founders/seats/3', null); db.set('founders/of/pNew', null); db.set('founders/count', 2);
        await p.click('#caRefresh'); await sleep(800);
        await p.selectOption('#caAdd', 'pNew'); await p.click('#caAddGo'); await sleep(800);
        t.eq([db.get('founders/seats/3'), db.get('founders/of/pNew'), db.get('founders/count')], ['pNew', 3, 3], 'a late tester gets a founder seat');
        // the admin renames a family
        answers.push('  Familie   Klaassen  ');
        await p.click('[data-rename-c="cfamily"]'); await sleep(800);
        t.eq(db.get('circles/cfamily/name'), 'Familie Klaassen', 'the admin renames the family (spaces tidied)');
        t.ok((await p.locator('#circlesAdmin').innerText()).includes('Familie Klaassen'), 'the new name is shown');
        await p.click('[data-done="r1"]'); await sleep(600);
        t.eq(db.get('reports/r1/done'), true, 'a report marked as handled');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    // regression (owner, 18 Dec 2026: "Mijn gegevens wissen ... would need a click from me the developer")
    name: 'circles: the dashboard lists "delete my data" requests; Wissen approves and removes, Afwijzen removes nothing',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const path = require('path');
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW });
      const now = Date.now();
      const db = new FakeDB({
        scores: { pGo: { ...score('Weg', 40), t: now }, pStay: { ...score('Blijf', 20), t: now } },
        plays: { pGo: { a: { k: 'open', t: now } }, pStay: { a: { k: 'open', t: now } } },
        owners: { pGo: { uid: 'uGo' }, pStay: { uid: 'uStay' } }, pidOf: { uGo: 'pGo', uStay: 'pStay' },
        hearts: { pStay: { pGo: { name: 'Weg', t: 1 } } },
        deletions: { pGo: now - 2 * 864e5, pStay: now - 864e5 },
      });
      const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
      await ctx.route(u => u.hostname.endsWith('firebasedatabase.app'), r => db.handle(r));
      const p = await ctx.newPage();
      const asked = [];
      p.on('dialog', d => { asked.push(d.message()); d.accept(); });
      try {
        await p.goto(site.url + 'dash/?kringen=1');
        await p.waitForSelector('#circlesAdmin:not([hidden]) [data-del-ok="pGo"]');
        const text = await p.locator('#circlesAdmin').innerText();
        t.ok(/Gegevens wissen\s*2/.test(text) && text.includes('Weg') && text.includes('Blijf'), 'both requests listed with a count', text.slice(-400));
        t.eq([db.get('scores/pGo/name'), db.get('owners/pGo/uid')], ['Weg', 'uGo'], 'nothing removed before a click');
        await p.click('[data-del-ok="pGo"]'); await sleep(1500);
        t.ok(/Alles van Weg wissen/.test(asked[0] || ''), 'asked once more first', asked);
        const v = db.get('deletions/pGo');
        t.ok(v && v.t === now - 2 * 864e5 && v.ok > 0, 'approved: { t, ok } (the phone and the nightly job read it)', v);
        t.eq([db.get('scores/pGo'), db.get('owners/pGo'), db.get('pidOf/uGo'), db.get('plays/pGo'), db.get('hearts/pStay/pGo')], [null, null, null, null, null], 'Weg is removed online, also the heart Weg sent');
        await p.click('[data-del-no="pStay"]'); await sleep(900);
        t.eq([db.get('deletions/pStay'), db.get('scores/pStay/name'), db.get('owners/pStay/uid')], [null, 'Blijf', 'uStay'], 'turned down: the request goes, nothing else');
        t.ok(!(await p.$('[data-del-ok]')), 'no request left');
      } finally { await ctx.close(); site.close(); }
    },
  },
  {
    name: 'circles: the owner of the big test family invites a new player with a link, other members do not (28 Dec 2026)',
    async run(t, { FakeDB, sleep, modal, click }) {
      const legacy = { name: 'Familie', owner: 'test-ann', kind: 'legacy', cap: 8, n: 12, t: 1, members: { 'test-ann': { ...score('Ann', 12), j: 1 }, 'test-eve': { ...score('Eve', 40), j: 1 } } };
      const db = new FakeDB({ scores: scoresOf({ 'test-ann': ['Ann', 12], 'test-eve': ['Eve', 40] }), circles: { cfamily: legacy }, myCircles: { 'test-ann': { cfamily: 1 }, 'test-eve': { cfamily: 1 } } });
      const open = async (pid, name, level) => {
        const p = await t.phone({ db, routes, state: { level, pid, name } });
        await p.evaluate(() => window.__mjBoot); await sleep(300);
        await p.evaluate(async () => { await syncCircles(); S.circleCur = 'cfamily'; show('ranking'); openCircles(); }); await sleep(400);
        return p;
      };
      const eve = await open('test-eve', 'Eve', 40);
      t.ok(!(await eve.$('#ciInvite')), 'a member who is not the owner has no invite button');

      const ann = await open('test-ann', 'Ann', 12);
      t.ok(await ann.$('#ciInvite'), 'the owner has the button');
      await click(ann, '#ciInvite'); await sleep(900);
      const code = await ann.evaluate(() => (S.circleCodes || {}).cfamily);
      t.eq([db.get('invites/' + code + '/cid'), db.get('invites/' + code + '/by')], ['cfamily', 'test-ann'], 'her invite is in the database');
      t.ok(((await modal(ann) || {}).text || '').includes(code), 'the invite sheet shows the code', await modal(ann));

      const bob = await t.phone({ db, routes, state: { level: 3, pid: 'test-bob', name: 'Bob' } });
      await bob.goto(new URL('?kring=' + code, bob.url()).href); await bob.waitForFunction(() => window.__mjReady === true);
      await bob.evaluate(() => window.__mjBoot); await sleep(700);
      t.ok(/Ann nodigt je uit voor Familie/.test((await modal(bob) || {}).title || ''), 'Bob sees who invites him', await modal(bob));
      await click(bob, '#ivJoin'); await sleep(1200);
      const c = db.get('circles/cfamily');
      t.ok(c.n === 13 && c.members['test-bob'] && c.members['test-bob'].via === code, 'Bob is in, past the stored 8 places', c);
      t.eq(await bob.evaluate(() => [giftTester(), freeSeats(), bonusFrom()]), [false, 0, null], 'he is not told that a pass is a gift, and no places are counted');
      t.ok(!(await bob.evaluate(() => { window.Android = window.Android || {}; return playTestDue(); })), 'on Android he gets no card about moving to the Play app: that one is for who played before');
      // Bob is also in an ordinary family by its link, and starts his own: that family gets the 2 extra places, the test family changes nothing
      await bob.evaluate(async () => { closeModal(); });
      db.data.circles.cother = { name: 'De Buren', owner: 'test-dan', kind: 'extra', cap: 8, n: 2, t: 2, members: { 'test-dan': { ...score('Dan', 20), j: 1 }, 'test-bob': { ...score('Bob', 3), j: 2, via: 'ABCD2345' } } };
      db.data.myCircles['test-bob'].cother = 1;
      await bob.evaluate(async () => { await syncCircles(true); startCircle(); document.querySelector('#ciName').value = 'Zondag'; document.querySelector('#ciMake').click(); }); await sleep(1500);
      const own = Object.values(db.get('circles')).find(x => x.name === 'Zondag') || {};
      t.eq([own.from, db.get('circles/cother/cap')], ['cother', 10], 'the ordinary family that invited him gets its 2 extra places');

      const news = await ann.evaluate(async () => { await syncCircles(true); return joinedNews().map(j => [j.pid, j.cid]); });
      t.eq(news, [['test-bob', 'cfamily']], 'Ann hears that Bob joined');
    },
  },
  {
    name: 'circles: a family read that fails (no sign-in yet, the network) keeps the family; a family that is gone leaves the list',
    async run(t, { FakeDB, sleep }) {
      const legacy = { name: 'Familie', owner: 'test-ann', kind: 'legacy', n: 2, t: 1, members: { 'test-ann': { ...score('Ann', 12), j: 1 }, 'test-eve': { ...score('Eve', 40), j: 1 } } };
      const db = new FakeDB({ scores: scoresOf({ 'test-ann': ['Ann', 12], 'test-eve': ['Eve', 40] }), circles: { cfamily: legacy }, myCircles: { 'test-ann': { cfamily: 1 } } });
      let fail = 0;
      const failing = [/circles\/cfamily\.json/, route => fail ? route.fulfill({ status: fail, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"x"}' }) : route.fallback()];
      const ann = await t.phone({ db, routes: [...routes, failing], state: { level: 86, pid: 'test-ann', name: 'Ann' } });
      await ann.evaluate(() => window.__mjBoot); await sleep(300);
      const sync = () => ann.evaluate(async () => { await syncCircles(); return Object.keys(Fam.list); });
      t.eq(await sync(), ['cfamily'], 'the family is there');
      for (const status of [500, 401]) {
        fail = status;
        t.eq(await sync(), ['cfamily'], `a failed read (${status}, not signed in) keeps the family`);
        t.ok(db.get('myCircles/test-ann/cfamily'), `and its place in my list (${status})`);
      }
      fail = 0;
      db.set ? db.set('circles/cfamily', null) : delete db.data.circles.cfamily;
      t.eq(await sync(), [], 'a family that is really gone leaves');
      await sleep(300);
      t.ok(!db.get('myCircles/test-ann/cfamily'), 'and leaves my list in the database');
    },
  },
  {
    name: 'circles: a refused read of my list of families (server trouble, a sign-in that ran out) keeps them all, and a win still reaches the family',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB(invited({ 'test-ann': { ...score('Ann', 12), j: 1 } }, { myCircles: { 'test-ann': { cfam: 1 } } }));
      let fail = 0;
      const refuse = route => fail ? route.fulfill({ status: fail, headers: CORS, body: '{"error":"x"}' }) : route.fallback();
      const ann = await t.phone({ db, routes: [...routes, [/myCircles\/test-ann\.json/, refuse], [/circles\/cfam\.json/, r => fail === 401 ? refuse(r) : r.fallback()]], state: { level: 86, pid: 'test-ann', name: 'Ann' } });
      await ann.evaluate(() => window.__mjBoot); await sleep(300);
      const sync = () => ann.evaluate(async () => { await syncCircles(); return [Object.keys(Fam.list), Object.keys(JSON.parse(localStorage.getItem('omamj.circles')).list)]; });
      t.eq(await sync(), [['cfam'], ['cfam']], 'the family is there');
      await ann.evaluate(() => { DB_AUTH = 'old'; Auth.owns = () => true; });   // signed in as the owner of this player, with a sign-in the database no longer takes
      for (const status of [503, 401]) {
        fail = status;
        t.eq(await sync(), [['cfam'], ['cfam']], `refused with ${status}: the family stays, on screen and saved`);
        t.ok(db.get('myCircles/test-ann/cfam'), `and in the database (${status})`);
      }
      const from = db.log.length;
      await ann.evaluate(() => pushScore()); await sleep(300);
      t.ok(db.log.slice(from).some(e => e.m === 'PATCH' && e.body && Object.keys(e.body).some(k => k.startsWith('circles/cfam/members/test-ann/'))), 'the score goes to the family card too', db.log.slice(from).map(e => e.m + e.p));
      fail = 0;
      db.set('myCircles/test-ann', null);
      t.eq(await sync(), [[], []], 'a list that is really empty empties the phone');
    },
  },
  /* 22 Dec 2026: the welcome after moving came on a timer, over an invite that was open; and an invite that was still being
     read opened over the pop-up that came meanwhile (that one was then never seen: it counts as shown). */
  {
    name: 'circles: an invite and the welcome after moving wait for each other, whichever comes first; a challenge link waits too',
    async run(t, { FakeDB, sleep, modal, click }) {
      const open = async (pid, hold) => {
        let go, asked; const free = new Promise(r => { go = r; }), reading = new Promise(r => { asked = r; });
        const db = new FakeDB({ ...invited(), ...(hold === 'challenges' ? { invites: {}, challenges: { ABCD2345: { by: 'test-mia', bn: 'Mia', lv: 30, z: 0, b: JSON.stringify({ t: [[0, 0, 0], [1, 0, 0]], f: [1, 1] }), s: 40, t: 1 } } } : {}) });
        const slow = [new RegExp(`firebasedatabase\\.app/${hold}/ABCD2345`), async route => { asked(); await free; return route.fallback(); }];
        const p = await t.phone({ db, routes: [...routes, ...(hold ? [slow] : [])], init: () => { window.__move = { on: true, home: location.origin + '/' }; }, state: { level: 3, pid, name: 'Bob', inviteCode: 'ABCD2345' } });
        return { p, go, reading };
      };
      const welcome = p => p.evaluate(() => { S.movedIn = { code: '', t: Date.now(), how: 'typed' }; Move.boot(); });   // (as at the start after a move)
      const title = async p => (await modal(p) || {}).title || '';

      const a = (await open('test-ann')).p;
      await a.waitForSelector('#ivJoin', { timeout: 8000 });
      await welcome(a); await sleep(1300);
      t.ok(/Mia nodigt je uit voor Fam/.test(await title(a)), 'the invite was first: it stays', await title(a));
      await click(a, '#ivNo');
      await a.waitForSelector('#mvOk', { timeout: 5000 }).catch(() => t.ok(false, 'the welcome comes after it'));

      for (const [hold, sel, what] of [['invites', '#ivJoin', 'invite'], ['challenges', '#chGo', 'challenge']]) {
        const { p, go, reading } = await open('test-' + hold, hold);
        await reading; await welcome(p); await p.waitForSelector('#mvOk', { timeout: 5000 });
        go(); await sleep(1300);
        t.ok(/Welkom/.test(await title(p)), `the welcome came while the ${what} was read: it stays`, await title(p));
        if (await p.$('#mvOk')) await click(p, '#mvOk');
        await p.waitForSelector(sel, { timeout: 5000 }).catch(() => t.ok(false, `the ${what} comes after it`));
        t.eq(p.errors, [], 'no page errors');
      }
    },
  },
  {
    name: 'circles: an invite opened without internet waits: offered when the internet is back or at the next start, until it is answered',
    async run(t, { FakeDB, sleep, modal, click }) {
      let down = true;
      const net = [/firebasedatabase\.app\/(invites|circles)\/|cloudfunctions\.net/, route => down ? route.abort() : /cloudfunctions/.test(route.request().url()) ? route.fulfill({ status: 404, headers: CORS, body: '{}' }) : route.fallback()];
      const open = async pid => {
        const p = await t.phone({ db: new FakeDB(invited()), routes: [...routes, net], state: { level: 3, pid, name: 'Bob' } });
        await p.goto(new URL('?kring=ABCD2345', p.url()).href); await p.waitForFunction(() => window.__mjReady === true);
        await p.evaluate(() => window.__mjBoot); await sleep(500);
        return p;
      };
      const start = async p => { await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await p.evaluate(() => window.__mjBoot); await sleep(700); };
      const bob = await open('test-bob');
      t.eq([await modal(bob), await bob.evaluate(() => S.inviteCode)], [null, 'ABCD2345'], 'it could not be read: kept');
      down = false;
      await bob.evaluate(() => dispatchEvent(new Event('online')));
      await bob.waitForSelector('#ivJoin', { timeout: 5000 });
      t.ok(/Mia nodigt je uit voor Fam/.test((await modal(bob)).title), 'the internet is back: offered without a restart');
      await click(bob, '#ivNo'); await start(bob);
      t.eq([await modal(bob), await bob.evaluate(() => S.inviteCode)], [null, ''], '"Not now" is an answer: never asked again');

      down = true;
      const cas = await open('test-cas');
      down = false; await start(cas);
      t.ok(!!await cas.$('#ivJoin'), 'offered at the next start');
      await start(cas);
      t.ok(!!await cas.$('#ivJoin'), 'the game closed without an answer: offered again');
      await click(cas, '#ivJoin'); await sleep(900); await start(cas);
      t.eq([await modal(cas), await cas.evaluate(() => [S.inviteCode, Object.keys(Fam.list)])], [null, ['', ['cfam']]], 'joined: not asked again');

      // a typed code: the same, and it says so there; a code that does not exist does not stay
      const eva = await t.phone({ db: new FakeDB(invited()), routes: [...routes, net], state: { level: 3, pid: 'test-eva', name: 'Eva' } });
      await eva.evaluate(() => window.__mjBoot); await sleep(300);
      const type = async code => { await eva.evaluate(() => askInviteCode()); await eva.fill('#ivCode', code); await eva.click('#ivGo'); await sleep(600); };
      down = true; await type('ABCD2345');
      t.ok(/lukte niet/.test(await eva.evaluate(() => $('#ivErr').hidden ? '' : $('#ivErr').textContent)), 'typed without internet: told');
      down = false; await eva.click('#ivGo'); await eva.waitForSelector('#ivJoin', { timeout: 5000 });
      await click(eva, '#ivNo');
      await type('WXYZ2345');
      t.eq(await eva.evaluate(() => S.inviteCode), '', 'a code that does not exist is let go');
      for (const p of [bob, cas, eva]) t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'circles: joining while others join: the count is read again, a full family says so, and a join without an answer is not lost',
    async run(t, { FakeDB, sleep, modal, click }) {
      const phone = async (pid, answer = {}) => {
        const db = new FakeDB(invited());
        // the rules on joining (firebase/rules.json circles/n): exactly one more than now, and only for someone who is not in it yet
        const rule = async route => {
          const req = route.request(), b = req.method() === 'PATCH' ? req.postDataJSON() || {} : {}, n = b['circles/cfam/n'];
          if (n === undefined) return route.fallback();
          if (answer.down) return route.abort();
          if (n !== db.get('circles/cfam/n') + 1 || db.get('circles/cfam/members/' + pid)) return route.fulfill({ status: 401, headers: CORS, body: '{"error":"Permission denied"}' });
          if (answer.lost) { answer.lost = false; for (const [k, v] of Object.entries(FakeDB.sv(b))) db.set(k, v); return route.abort(); }
          return route.fallback();
        };
        const p = await t.phone({ db, routes: [...routes, [/firebasedatabase\.app\/\.json/, rule]], state: { level: 3, pid, name: 'Bob' } });
        await p.evaluate(() => window.__mjBoot); await sleep(300);
        await p.evaluate(() => joinInvite('ABCD2345')); await p.waitForSelector('#ivJoin', { timeout: 5000 });
        return p;
      };
      const others = (db, k) => { for (let i = 0; i < k; i++) { db.set('circles/cfam/members/test-o' + i, { ...score('O' + i, 3), j: 3 }); db.set('circles/cfam/n', db.get('circles/cfam/n') + 1); } };
      const err = p => p.evaluate(() => { const e = $('#ivErr'); return !modalFree() && e && !e.hidden ? e.textContent : ''; });

      const bob = await phone('test-bob');
      others(bob.db, 1);
      await click(bob, '#ivJoin'); await sleep(900);
      t.eq([await err(bob), bob.db.get('circles/cfam/n'), !!bob.db.get('circles/cfam/members/test-bob')], ['', 3, true], 'someone joined while the pop-up was open: one tap still joins');

      const cas = await phone('test-cas');
      others(cas.db, 7);
      await click(cas, '#ivJoin'); await sleep(900);
      t.ok(/vol/.test((await modal(cas) || {}).text || ''), 'the last place just went: it says the family is full, not that the internet is gone', await modal(cas));
      t.eq(cas.db.get('circles/cfam/n'), 8, 'nobody was added');

      const eva = await phone('test-eva', { lost: true });
      await click(eva, '#ivJoin'); await eva.waitForFunction(() => modalFree(), null, { timeout: 5000 }).catch(() => { });
      t.eq([await err(eva), eva.db.get('circles/cfam/n'), await eva.evaluate(() => curCircleId())], ['', 2, 'cfam'], 'the answer got lost: the game looks, she is in, counted once (before 23 Dec 2026: "Dat lukte niet")');

      const net = { down: true }, tim = await phone('test-tim', net);
      await click(tim, '#ivJoin'); await tim.waitForFunction(() => !$('#ivErr').hidden, null, { timeout: 5000 }).catch(() => { });
      t.ok(/lukte niet/.test(await err(tim)), 'no internet: told');
      await click(tim, '#ivNo');
      t.eq(await tim.evaluate(() => S.inviteCode), 'ABCD2345', 'closed after a try that never arrived: the invite stays');
      net.down = false;
      await tim.evaluate(() => dispatchEvent(new Event('online'))); await tim.waitForSelector('#ivJoin', { timeout: 5000 });
      await click(tim, '#ivJoin'); await sleep(900);
      t.eq([!!tim.db.get('circles/cfam/members/test-tim'), await tim.evaluate(() => S.inviteCode)], [true, ''], 'and joins once the internet is back');
      for (const p of [bob, cas, eva, tim]) t.eq(p.errors, [], 'no page errors');
    },
  },
];
