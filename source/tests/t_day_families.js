/* The daily puzzle's times are one list with everyone of all my families, each person once (ranking/list.js everyone).
   The owner, 29 Dec 2026, about a player in two families: she "didn't see the rankings of the daily puzzle on the calendar.
   Only after she went to rankings of the family and switched back to their own family [...] it shouldn't be working like
   this", and of the two ways offered he chose one list with everyone. The times followed the family on screen, and the one
   on screen had only her in it. */
'use strict';

const TODAY = '2026-10-07', NOW = Date.parse(TODAY + 'T15:00:00'), me = 'test-me';   // (lib.js: the tests' fixed day)
const card = (name, av, s, hist) => ({ name, avatar: av, points: 4000, level: 40, j: 3, t: NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2, ...(s ? { daily: TODAY, dT: `${TODAY}:${s}` } : {}), ...(hist ? { dH: hist } : {}) });
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const family = (members, extra = {}) => ({ name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 4, t: NOW - 20 * 864e5, ...extra, members: { [me]: card('Ik', '😎'), ...members } });
const seed = fams => ({ scores: { [me]: { name: 'Ik', avatar: '😎', level: 40, points: 4000, t: 1 } }, circles: fams,
  myCircles: { [me]: Object.fromEntries(Object.keys(fams).map((k, i) => [k, NOW - 5e8 + i])) } });
const STATE = { level: 40, pid: me, name: 'Ik', avatar: '😎', circleCur: 'calone', rankScope: 'fam', seen: { all: 1 }, coins: 100 };
const lotte = card('Lotte', '🐢', 59, '1007:59,1006:64'), riet = card('Riet', '🎅', 254, '1007:254,1006:301');
const phone = (t, FakeDB, fams, extra, opts = {}) => t.phone({ db: new FakeDB(seed(fams)), routes, init: () => { window.__familyLaunch = true; }, state: { ...STATE, ...extra }, ...opts });
const read = p => p.evaluate(() => fetchCircleRanking());
// what the calendar (today, or that day) and home's daily button say of the others
const look = (p, day) => p.evaluate(day => {
  const box = document.createElement('div'); const on = day || todayKey(); box.innerHTML = dayResultsHTML(on, 'day', on.slice(0, 7));
  drawHome();
  return { rows: [...box.querySelectorAll('.dt-row')].map(r => r.querySelector('.dt-nm').textContent + ' ' + (r.querySelector('.dt-t') || {}).textContent), text: box.textContent,
    fast: document.querySelector('#dailyLabel').textContent, faces: document.querySelectorAll('#dailyFaces .daily-face:not(.more)').length, chosen: curCircleId(), rank: ranking().map(e => e.name) };
}, day);

module.exports = [
  {
    /* Fails before 30 Dec 2026: the calendar said she was alone. */
    name: 'day families: the family on screen has only me, the times of my other family stand on the calendar, home and the win box',
    async run(t, { FakeDB, solve, closeModal, sleep }) {
      const p = await phone(t, FakeDB, { calone: family({}), cfam: family({ 'test-lot': lotte, 'test-riet': riet }) });
      await read(p);
      const a = await look(p), b = await look(p, '2026-10-06');
      t.eq(a.rows, ['Lotte 0:59', 'Riet 4:14'], 'the calendar: both of my other family');
      t.ok(/Lotte/.test(a.fast) && /0:59/.test(a.fast) && a.faces === 2, 'home: the fastest and two faces', a);
      t.eq(b.rows, ['Lotte 1:04', 'Riet 5:01'], 'an earlier day too');
      t.eq([a.chosen, a.rank], ['calone', ['Ik']], 'the ranking stays with the chosen family');
      await p.evaluate(() => { closeModal(); show('daily'); });
      await p.waitForFunction(() => document.querySelectorAll('#dayTimeBox .dt-row').length === 2, null, { timeout: 8000 });

      // the same at the next start without internet: from what the phone kept
      await p.evaluate(() => { fetchOnline = async () => false; fetchCircleRanking = async () => false; });
      await p.evaluate(() => { Fam.list = JSON.parse(localStorage.getItem('omamj.circles')).list; });
      t.eq((await look(p)).rows, ['Lotte 0:59', 'Riet 4:14'], 'from the families kept on the phone');

      await closeModal(p); await p.evaluate(() => { show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(todayKey()); }); await sleep(1500); await closeModal(p);
      await p.evaluate(() => { __mj.G.elapsed = 100; saveCur(); });
      await solve(p, 5000); await p.waitForSelector('#wNext', { timeout: 12000 }); await sleep(900);
      const names = () => p.evaluate(() => [...document.querySelectorAll('#modalBox .dt-row .dt-nm')].map(e => e.textContent));
      t.eq(await names(), ['Lotte', 'Jij', 'Riet'], 'the box after the win');
      await p.evaluate(() => winFamilyRefresh()); await sleep(300);
      t.eq(await names(), ['Lotte', 'Jij', 'Riet'], 'and after its refresh');
      t.eq(p.errors, [], 'no errors');
      await p.ctx.close();
    },
  },
  {
    name: 'day families: a start without internet shows the kept times of all my families',
    async run(t, { FakeDB }) {
      const fams = { calone: family({}), cfam: family({ 'test-lot': lotte }) };
      const p = await phone(t, FakeDB, fams, {}, { init: `window.__familyLaunch = true; localStorage.setItem('omamj.circles', ${JSON.stringify(JSON.stringify({ list: fams, f: { count: 0, of: 0, free: '' } }))}); window.fetch = () => Promise.reject(new TypeError('offline'));` });
      const a = await look(p);
      t.eq(a.rows, ['Lotte 0:59'], 'at once, before and without any read');
      await p.ctx.close();
    },
  },
  {
    name: 'day families: each person once with the newest card, hidden players and sleeping families not, one or no family as it was',
    async run(t, { FakeDB }) {
      // Lotte is in both; her card in the first family is of yesterday. The hidden test player and a sleeping family's Kees stay out
      const p = await phone(t, FakeDB, { calone: family({ 'test-lot': card('Lotte', '🐢', 0, '1006:70') }),
        cfam: family({ 'test-lot': lotte, 'test-riet': riet, 'test-hid': card('omajongtest', '👻', 20) }),
        csleep: family({ 'test-kees': card('Kees', '👴', 30) }, { kind: 'extra', owner: 'test-kees', trial: { start: NOW - 15 * 864e5 } }) });
      await read(p);
      const st = await p.evaluate(() => circleState(myFamily('csleep')).id);
      t.eq(st, 'sleeping', 'the third family sleeps');
      const a = await look(p), b = await look(p, '2026-10-06');
      t.eq([a.rows, a.faces], [['Lotte 0:59', 'Riet 4:14'], 2], 'today: Lotte once, with today\'s time');
      t.eq(b.rows, ['Lotte 1:04', 'Riet 5:01'], 'an earlier day: Lotte once, with her fastest');
      await p.ctx.close();

      const one = await phone(t, FakeDB, { cfam: family({ 'test-lot': lotte }) }, { circleCur: 'cfam' });
      await read(one);
      t.eq((await look(one)).rows, ['Lotte 0:59'], 'one family: as it was');
      // on purpose: a blocked player stays in the times, as in the ranking (lang.js blockText: "Jullie blijven in dezelfde ranglijst")
      await one.evaluate(() => { S.blocked = { 'test-lot': 1 }; });
      t.eq((await look(one)).rows, ['Lotte 0:59'], 'a blocked player stays in the times');
      await one.ctx.close();

      const none = await phone(t, FakeDB, {}, { circleCur: '' });
      await read(none);
      const n = await look(none);
      t.eq([n.rows, n.faces], [[], 0], 'no family: nobody');
      t.ok(await none.evaluate(() => dayResultsHTML(todayKey(), 'day', todayKey().slice(0, 7)).includes(tx('dtAlone'))), 'and the box says so as before', n.text);
      await none.ctx.close();
    },
  },
  {
    /* Fails before 30 Dec 2026: "no family" while there is one. */
    name: 'day families: with only me in the family on screen, somebody of my other family can still get a gift or a heart',
    async run(t, { FakeDB, sleep }) {
      const p = await phone(t, FakeDB, { calone: family({}), cfam: family({ 'test-lot': lotte }) });
      await read(p);
      const got = await p.evaluate(() => { const cat = ['avatar', 'frame', 'tile', 'theme', 'back'].map(c => [c, (SHOP_CATALOG[c] || []).find(i => ShopEconomy.canGiftShopItem(c, i.id))]).find(([, i]) => i);
        return { task: hasFamily(), cat: cat && [cat[0], cat[1].id], gift: cat && shopCanGift(cat[0], cat[1].id) }; });
      t.ok(got.task && got.gift, 'the heart task and the gift button', got);
      // the week reminder is about the week of the family on screen (remind.js remindFam): its switch stands there only when that one has somebody
      const remind = cid => p.evaluate(cid => { S.circleCur = cid; return Ret.weekSeen(); }, cid);
      t.eq([await remind('calone'), await remind('cfam')], [[false, false], [true, true]], 'the week reminder: a switch only where there is a week to remind of');
      await p.evaluate(() => { S.circleCur = 'calone'; });
      await p.evaluate(([c, i]) => giftPicker(c, i), got.cat); await sleep(200);
      t.eq(await p.evaluate(() => [...document.querySelectorAll('.gift-row .gn')].map(e => e.textContent)), ['Lotte'], 'and the list to give to has her');
      await p.evaluate(() => { closeModal(); postcardPicker(SHOP_CATALOG.postcard.find(c => c.price).id); }); await sleep(200);
      t.eq(await p.evaluate(() => [...document.querySelectorAll('.gift-row .gn')].map(e => e.textContent)), ['Lotte'], 'the list to send a postcard to as well');
      await p.ctx.close();
    },
  },
];
