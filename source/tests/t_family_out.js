/* Out of a family, and into one, when the phone does not know the latest (found 23 Dec 2026 by playing with several phones on
   the real database rules). The rules want n (the number of players) exactly one lower for a leave and refuse a second free
   family; the fake database here refuses the same writes, so the game's own answer to a refusal is tested:
     - someone joined since this phone read the family: leaving it, or taking somebody out, was refused at every try;
     - a double tap on those buttons: the second write was refused and the player read "Dat lukte niet" after it had worked;
     - making a family when only the answer got lost: every new try was refused, while the family was there;
     - taken out of one family: the one write for all my families was refused, so my new points reached no family at all. */
'use strict';

const NOW = Date.parse('2026-10-07T15:00:00'), wk = '2026-10-05', T0 = NOW - 9e8;
const card = (name, level = 30) => ({ name, avatar: '😊', points: level * 100, level, j: 3, t: T0, wk, wkPts: 100, wkV: 2 });
const init = () => { window.__familyLaunch = true; };
const seed = () => ({
  scores: { 'test-ann': card('Ann'), 'test-bob': card('Bob'), 'test-cas': card('Cas') },
  founders: { count: 3, of: { 'test-ann': 1, 'test-bob': 2 }, free: { 'test-ann': 'c1' } },
  circles: {
    c1: { name: 'Buren', owner: 'test-ann', kind: 'founder', cap: 8, n: 2, t: T0, members: { 'test-ann': card('Ann'), 'test-bob': card('Bob') } },
    c2: { name: 'Club', owner: 'test-cas', kind: 'founder', cap: 8, n: 2, t: T0 + 1, members: { 'test-cas': card('Cas'), 'test-bob': card('Bob') } },
  },
  myCircles: { 'test-ann': { c1: T0 }, 'test-bob': { c1: T0, c2: T0 }, 'test-cas': { c2: T0 } },
});
// the fake database with the rules this is about (firebase/rules_circles.js); refused = what it said no to
const rulesDB = FakeDB => class extends FakeDB {
  constructor(d) { super(d); this.refused = []; this.loseAnswer = null; }
  allows(w) {
    for (const [k, v] of Object.entries(w)) {
      const [top, cid, field, pid] = k.split('/');
      if (top !== 'circles') { if (/^founders\/free\//.test(k) && v && this.get(k)) return false; continue; }
      const c = this.get('circles/' + cid);
      if (field === undefined && v === null && c && c.n !== 1) return false;
      if (field === 'n' && c && v !== c.n - 1 && v !== c.n + 1) return false;
      if (field === 'members' && v !== null && pid && !k.endsWith(pid) && !(c && c.members && c.members[pid])) return false;   // a field on the card of somebody who is out
      if (field === 'members' && v === null && !(c && c.members && c.members[pid])) return false;
    }
    return true;
  }
  async handle(route) {
    const req = route.request(), root = req.method() === 'PATCH' && new URL(req.url()).pathname === '/.json', w = root ? JSON.parse(req.postData()) : null;
    if (w && !this.allows(w)) { this.refused.push(w); return route.fulfill({ status: 401, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"Permission denied"}' }); }
    if (w && this.loseAnswer && this.loseAnswer(w)) { this.loseAnswer = null; for (const [k, v] of Object.entries(FakeDB.sv(w))) this.set(k, v); return route.abort(); }
    return super.handle(route);
  }
};
const joins = db => { db.set('circles/c1/members/test-cas', card('Cas')); db.set('circles/c1/n', 3); };
const said = p => p.evaluate(() => { const e = document.querySelector('#toast'); return e && e.classList.contains('on') ? e.innerText : ''; });
const open = async (t, db, sleep, who, name) => {
  const p = await t.phone({ db, init, state: { pid: who, name, level: 30, circleCur: 'c1', rankScope: 'fam' } });
  await p.evaluate(() => fetchCircleRanking()); await sleep(200);
  await p.evaluate(() => { closeModal(); show('ranking'); }); await sleep(300);
  return p;
};

module.exports = [
  {
    name: 'family out: leaving works when somebody joined since this phone read the family, also with a double tap',
    async run(t, { FakeDB, sleep, click }) {
      const db = new (rulesDB(FakeDB))(seed());
      const p = await open(t, db, sleep, 'test-bob', 'Bob');
      joins(db);
      await p.evaluate(() => confirmLeave('c1', circleData.list.c1));
      await p.evaluate(() => { const b = document.querySelector('#lvYes'); b.click(); b.click(); }); await sleep(900);
      t.eq([Object.keys(db.get('circles/c1/members')), db.get('circles/c1/n')], [['test-ann', 'test-cas'], 2], 'Bob is out, the count is right');
      t.eq(await said(p), '', 'nothing says that it failed');
      t.eq(await p.evaluate(() => [Object.keys(circleData.list), modalFree()]), [['c2'], true], 'gone from the phone, the pop-up closed');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'family out: the owner takes somebody out with an old count and a double tap',
    async run(t, { FakeDB, sleep }) {
      const db = new (rulesDB(FakeDB))(seed());
      const p = await open(t, db, sleep, 'test-ann', 'Ann');
      joins(db);
      await p.evaluate(() => { openRankCard('test-bob'); const b = document.querySelector('#rcRemove'); b.click(); b.click(); }); await sleep(900);
      t.eq([Object.keys(db.get('circles/c1/members')), db.get('circles/c1/n')], [['test-ann', 'test-cas'], 2], 'Bob is out, once');
      t.eq([await said(p), await p.evaluate(() => modalFree())], ['', true], 'no failure is shown, the card is closed');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'family out: a family whose "made" answer got lost is there, not a failure',
    async run(t, { FakeDB, sleep }) {
      const data = seed(); delete data.circles.c1; delete data.myCircles['test-ann']; data.founders.free = {};
      const db = new (rulesDB(FakeDB))(data);
      const p = await open(t, db, sleep, 'test-ann', 'Ann');
      db.loseAnswer = w => Object.keys(w).some(k => /^circles\/[^/]+\/name$/.test(k));
      await p.evaluate(() => { startCircle(); document.querySelector('#ciName').value = 'Zondag'; document.querySelector('#ciMake').click(); }); await sleep(1500);
      const mine = () => Object.values(db.get('circles')).filter(c => c.owner === 'test-ann').map(c => c.name);
      t.eq(mine(), ['Zondag'], 'made once');
      t.ok(await p.evaluate(() => curCircle()?.name === 'Zondag' && !document.querySelector('#ciMake')), 'and on screen, with the invite sheet');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'family out: taken out of one family, my new points still reach the other one',
    async run(t, { FakeDB, sleep }) {
      const db = new (rulesDB(FakeDB))(seed());
      const p = await open(t, db, sleep, 'test-bob', 'Bob');
      db.set('circles/c1/members/test-bob', null); db.set('circles/c1/n', 1); db.refused.length = 0;
      await p.evaluate(() => { S.wk.pts = 175; return pushCircleCards(); }); await sleep(300);
      t.eq(db.get('circles/c2/members/test-bob/wkPts'), 175, 'the other family has my points');
      t.eq([db.get('circles/c1/members/test-bob'), await p.evaluate(() => Object.keys(circleData.list))], [null, ['c2']], 'and the phone knows it is out of the first');
      t.eq(p.errors, [], 'no errors');
    },
  },
];
