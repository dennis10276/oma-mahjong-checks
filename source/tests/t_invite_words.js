/* The invite sheet: the sender can change the words, and the family's code stands nowhere to read (only inside the link).
   The owner, 31 Dec 2026: "I think we drop code and do link via the app" and, on changing the words before sending:
   "Yes, okay, I'll agree. Especially the changing words part." */
'use strict';

const NOW = Date.parse('2026-10-07T15:00:00'), wk = '2026-10-05';
const card = (name, level, pts) => ({ name, avatar: '😊', points: level * 100, level, j: 3, t: NOW - 5e8, wk, wkPts: pts, wkV: 2 });
const routes = [[/\/js\/rules\.js/, async route => {
  const res = await route.fetch();
  route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' });
}]];
const seed = () => ({
  scores: { 'test-dan': { name: 'Daan', avatar: '😎', level: 40, points: 4000, t: 1 } },
  founders: { count: 3, of: { 'test-dan': 2 }, free: { 'test-dan': 'cjan' } },
  circles: { cjan: { name: 'Jansen', owner: 'test-dan', kind: 'founder', cap: 8, n: 2, t: NOW - 5e8, members: { 'test-dan': card('Daan', 40, 80), 'test-kim': card('Kim', 50, 300) } } },
  myCircles: { 'test-dan': { cjan: NOW - 5e8 } },
});
const STATE = { level: 40, pid: 'test-dan', name: 'Daan', circleCur: 'cjan', rankScope: 'fam', theme: 'sunflower', bg: 'sunfield', seen: { all: 1 }, invFor: 'family' };

module.exports = [{
  name: 'invite words: the sender changes the words, they go out with the link, and no code is shown outside the link',
  async run(t, { FakeDB, sleep }) {
    const db = new FakeDB(seed());
    const p = await t.phone({ db, routes, size: [393, 800], state: STATE, init: () => { window.__familyLaunch = true; } });
    await p.evaluate(() => fetchCircleRanking()); await sleep(300);
    await p.evaluate(() => { closeModal(); window.__copied = []; window.copyText = s => { window.__copied.push(s); }; shareInvite('cjan', Fam.list.cjan); });
    await p.waitForSelector('#ivText'); await sleep(300);
    const code = Object.keys(db.get('invites') || {})[0];
    t.ok(!!code, 'an invite code was made');
    const first = await p.evaluate(() => ({ text: $('#ivText').innerText, link: $('#ivLink').innerText, box: $('#modalBox').innerText }));
    t.ok(first.link.includes(code), 'the link carries the code', first.link);
    t.ok(!first.box.replace(first.link, '').includes(code), 'the code stands nowhere else on the sheet', first.box);
    // the sender types their own words
    await p.click('#ivText'); await p.keyboard.press('Control+A'); await p.keyboard.type('Hoi tante Bep, doe je mee?');
    await p.click('#ivCopy');
    t.eq(await p.evaluate(() => window.__copied.pop()), `Hoi tante Bep, doe je mee? ${first.link}`, 'the copied message is the sender\'s words and the link');
    // another choice has its own words; coming back, the sender's words are still there
    await p.click('.pick-row button[data-who="club"]'); await sleep(100);
    t.ok(!(await p.evaluate(() => $('#ivText').innerText)).includes('tante Bep'), 'Club shows its own words');
    await p.click('.pick-row button[data-who="family"]'); await sleep(100);
    t.eq(await p.evaluate(() => $('#ivText').innerText), 'Hoi tante Bep, doe je mee?', 'the changed words are kept for Familie');
    t.ok(!/code/i.test(await p.evaluate(() => tx('invFoot'))), 'the bottom line of the picture names no code');
    // the keyboard opens while the sender types: the sheet keeps its size (it shrank, and Versturen with it)
    const high = () => p.evaluate(() => Math.round($('#ivSend').getBoundingClientRect().height));
    await p.click('#ivText'); const before = await high();
    await p.setViewportSize({ width: 393, height: 480 }); await p.evaluate(() => window.dispatchEvent(new Event('resize'))); await sleep(400);
    t.eq(await high(), before, 'Versturen stays as big while the keyboard is up');
    await p.setViewportSize({ width: 393, height: 800 }); await sleep(300);
    t.eq(p.errors, [], 'no errors');
  },
}];
