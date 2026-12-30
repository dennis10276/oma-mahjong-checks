/* Switching the family on screen shows that family at once. The owner, 19 Dec 2026 (1.0.6): "When I have another family
   then the invite is for selected it shows that family ranking in the message and when I click sluiten. That's a bug."
   The ranking reads its players from one saved list (LB_CACHE), which held the family that was on screen before; the
   invite sheet switched the family but not the list (it never read it again), so the message's place, the ranking under
   the sheet and the screen after Sluiten were the other family's. The family chips had the same mix-up until their read
   came back. Every path that changes S.circleCur goes through renderRanking/ranking(), so the last test covers them all. */
'use strict';

const NOW = Date.parse('2026-10-07T15:00:00'), wk = '2026-10-05';
const card = (name, level, pts) => ({ name, avatar: '😊', points: level * 100, level, j: 3, t: NOW - 5e8, wk, wkPts: pts, wkV: 2 });
const routes = [[/\/js\/rules\.js/, async route => {
  const res = await route.fetch();
  route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' });
}]];
// Testers: me (80 points) and five others above me, so I am 6th. Game life: me and Kim (300), so I am 2nd.
function seed() {
  const fam = { 'test-dan': card('Daan', 40, 80) };
  ['Ann', 'Bob', 'Cas', 'Eva', 'Gus'].forEach((n, i) => { fam['test-' + n.toLowerCase()] = card(n, 30 + i, 200 - i * 20); });
  return {
    scores: { 'test-dan': { name: 'Daan', avatar: '😎', level: 40, points: 4000, t: 1 } },
    founders: { count: 3, of: { 'test-dan': 2 }, free: { 'test-dan': 'cgame' } },
    circles: {
      cfamily: { name: 'Testers', owner: 'admin', kind: 'legacy', cap: 8, n: 6, t: NOW - 9e8, members: fam },
      cgame: { name: 'Game life', owner: 'test-dan', kind: 'founder', cap: 8, n: 2, t: NOW - 5e8,
        members: { 'test-dan': card('Daan', 40, 80), 'test-kim': card('Kim', 50, 300) } },
    },
    myCircles: { 'test-dan': { cfamily: NOW - 9e8, cgame: NOW - 5e8 } },
  };
}
const STATE = { level: 40, pid: 'test-dan', name: 'Daan', circleCur: 'cfamily', rankScope: 'fam', theme: 'sunflower', bg: 'sunfield', seen: { all: 1 } };
const rows = () => [...document.querySelectorAll('#rankList .rrow, #rankList .fam-row')].map(r => r.textContent);
const names = list => ['Ann', 'Kim'].filter(n => list.some(r => r.includes(n)));

async function onTesters(t, FakeDB, sleep) {
  const p = await t.phone({ db: new FakeDB(seed()), routes, size: [393, 800], state: STATE, init: () => { window.__familyLaunch = true; } });
  await p.evaluate(() => fetchCircleRanking()); await sleep(300);
  await p.evaluate(() => { closeModal(); rankMode = 'week'; show('ranking'); }); await sleep(500);
  t.eq(names(await p.evaluate(rows)), ['Ann'], 'start: the Testers family is on screen');
  return p;
}

module.exports = [
  {
    name: 'family switch: an invite for the family that is not on screen shows that family (message, ranking, after Sluiten)',
    async run(t, { FakeDB, sleep }) {
      const p = await onTesters(t, FakeDB, sleep);
      await p.evaluate(() => { shareInvite('cgame', circleData.list.cgame); });
      await p.waitForSelector('#ivText'); await sleep(300);
      const sheet = await p.evaluate(() => ({ text: $('#ivText').textContent, rows: [...document.querySelectorAll('#rankList .rrow, #rankList .fam-row')].map(r => r.textContent) }));
      t.ok(/\b2e\b|\b2nd\b/.test(sheet.text) && !/\b6e\b/.test(sheet.text), 'the message has my place in Game life (2nd), not in Testers (6th)', sheet.text);
      t.eq(names(sheet.rows), ['Kim'], 'the ranking under the sheet is Game life');
      await p.click('#ivClose'); await sleep(400);
      const after = await p.evaluate(() => ({ cur: curCircleId(), rows: [...document.querySelectorAll('#rankList .rrow, #rankList .fam-row')].map(r => r.textContent) }));
      t.eq(after.cur, 'cgame', 'Game life is the family on screen after Sluiten');
      t.eq(names(after.rows), ['Kim'], 'and its own players are the ones shown');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'family switch: tapping a family chip shows that family at once (not the last one until the read comes back)',
    async run(t, { FakeDB, sleep }) {
      const p = await onTesters(t, FakeDB, sleep);
      // the rows right after the tap, before any read can come back
      const now = await p.evaluate(() => { document.querySelector('.cb-chip[data-cid="cgame"]').click(); return [...document.querySelectorAll('#rankList .rrow, #rankList .fam-row')].map(r => r.textContent); });
      t.eq(names(now), ['Kim'], 'Game life right away');
      await sleep(600);
      t.eq(names(await p.evaluate(rows)), ['Kim'], 'and still Game life after the read');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'family switch: any change of the chosen family (home button, family panel, a join, a leave) ranks that family',
    async run(t, { FakeDB, sleep }) {
      const p = await onTesters(t, FakeDB, sleep);
      const r = await p.evaluate(() => {
        S.circleCur = 'cgame'; renderRanking();
        const a = { place: myRank(undefined, 'week'), rows: [...document.querySelectorAll('#rankList .rrow, #rankList .fam-row')].map(r => r.textContent) };
        S.circleCur = 'cfamily'; renderRanking();
        return { a, b: { place: myRank(undefined, 'week'), rows: [...document.querySelectorAll('#rankList .rrow, #rankList .fam-row')].map(r => r.textContent) } };
      });
      t.eq([r.a.place, names(r.a.rows)], [2, ['Kim']], 'Game life: 2nd, with Kim');
      t.eq([r.b.place, names(r.b.rows)], [6, ['Ann']], 'back to Testers: 6th, with Ann');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'family switch: on Iedereen the people of my other family are family too: heart, card and the right family for a message',
    async run(t, { FakeDB, sleep }) {
      // 23 Dec 2026: only the family on screen counted, so someone from my second family looked like a stranger there
      const data = seed(), kim = data.circles.cgame.members['test-kim'];
      data.scores['test-kim'] = { ...kim }; data.scores['test-zoe'] = card('Zoe', 20, 150);
      const db = new FakeDB(data), p = await t.phone({ db, routes, size: [393, 800], state: STATE, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(300);
      const got = await p.evaluate(([kim, zoe]) => {
        closeModal(); worldRows = () => ({ rows: [{ id: 'test-kim', ...kim }, { id: 'test-zoe', ...zoe }], first: 50, mine: 0, per: 50, gap: 0, here: true });
        S.rankScope = 'world'; const list = ranking(undefined, 'week', 'world'), of = id => list.find(e => e.id === id);
        openRankCard('test-kim');
        return { kim: !!of('test-kim').far, zoe: !!of('test-zoe').far, heart: !!$('#rcHeart'), name: $('#modalBox h2').textContent, pts: $('#modalBox .rc-grid b').textContent, remove: !!$('#rcRemove') };
      }, [kim, data.scores['test-zoe']]);
      t.eq(got, { kim: false, zoe: true, heart: true, name: 'Kim', pts: '300 pt', remove: true }, 'Kim is family with a full card (I own Game life), Zoe is a stranger');
      await p.evaluate(() => $('#rcRemove').click()); await sleep(100);
      await p.evaluate(() => $('#rmYes').click()); await sleep(600);
      t.eq([Object.keys(db.get('circles/cgame/members')), db.get('circles/cfamily/n')], [['test-dan'], 6], 'taken out of the family we share, not of the one on screen');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'family switch: 🌐 Iedereen with a sleeping family on screen: someone who is also in my other family has a card, and was last seen',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB(seed()), p = await t.phone({ db, routes, size: [393, 800], state: STATE, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(300);
      const got = await p.evaluate(() => {
        closeModal(); const game = circleData.list.cgame, kim = game.members['test-kim'], here = curCircleId(), hour = Date.now() - 36e5;
        worldRows = () => ({ rows: [{ id: 'test-kim', ...kim, online: 0, t: hour }], first: 50, mine: 0, per: 50, gap: 0, here: true });
        for (const k in seenOf) delete seenOf[k];
        S.rankScope = 'world'; const row = onlineEntries('all', undefined, 'world').find(e => e.id === 'test-kim'), awake = cardPerson('test-kim'), seen = (openRankCard('test-kim'), $('#modalBox .rc-more')?.textContent); closeModal();
        circleData.list[here] = { name: 'Slaapt', kind: 'founder', owner: 'test-kim', cap: 8, n: 2, members: { ...circleData.list[here].members, 'test-kim': kim } };   // its free year is over
        openRankCard('test-kim');
        return { other: here !== 'cgame', row: row.t === hour, card: awake?.e.t === hour, seen, open: $('#modalBox h2')?.textContent, shared: sharedCircle('test-kim') };
      });
      t.eq(got, { other: true, row: true, card: true, seen: '🕒 Laatst gezien: 1u geleden', open: 'Kim', shared: 'cgame' }, 'the family that is awake counts');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'full family: who has a Familiepas+ is not asked to buy one; a family of my own takes the one I have left',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB(seed()), p = await t.phone({ db, routes, size: [393, 800], state: STATE, init: () => { window.__familyLaunch = true; } });
      await p.evaluate(() => fetchCircleRanking()); await sleep(300);
      const got = await p.evaluate(() => {
        closeModal(); familyPass.on = () => true; founderCountFresh = true; circleData.f.count = 10; circleData.credits = 0;
        const c = owner => ({ name: 'Vol', kind: 'founder', owner, cap: 8, n: 8, members: {} }), see = owner => { openFullFamily('cx', c(owner)); return ['ffPass', 'ffLife'].filter(id => document.getElementById(id)).join(); };
        const none = see(S.pid); circleData.list.clife = { ...c(S.pid), pass: { until: Date.UTC(9999, 0, 1) } }; const holder = see('test-x'); delete circleData.list.clife; circleData.credits = 1;
        return { none, holder, other: see('test-x'), mine: see(S.pid) };
      });
      t.eq(got, { none: 'ffPass', holder: '', other: '', mine: 'ffLife' }, 'the gold button');
      t.eq(p.errors, [], 'no errors');
    },
  },
];
