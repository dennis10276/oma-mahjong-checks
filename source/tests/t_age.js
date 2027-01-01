/* "How old are you?" (features/player/age.js): three groups, only for a new player and before the name; nothing follows 65+.
   Nobody loses a mark or the PERFECT sign that is there already, and the group never leaves the phone. */
'use strict';
const ages = p => p.evaluate(() => [...document.querySelectorAll('#modal:not(.hidden) [data-age]')].map(b => b.innerText.trim()));
const pick = (p, sel) => p.evaluate(sel => document.querySelector('#modal:not(.hidden) ' + sel).click(), sel);
const state = p => p.evaluate(() => ({ from: S.ageFrom, yes: S.oma70, gp: S.gp, perfect: Perfect.mine(), due: Age.due() }));
const named = (id, more = {}) => ({ name: 'Riet', pid: 'test-age-' + id, level: 12, ageFrom: undefined, oma70: undefined, stars: { L1: 2 }, ...more });
const pics = p => p.evaluate(() => { const all = [...document.querySelectorAll('#modal:not(.hidden) .avatars .av:not(#avMore)')]; return { all: all.map(b => b.textContent), on: all.filter(b => b.classList.contains('on')).map(b => b.textContent) }; });
// Settings is open and says nothing about an age (the owner, 26 Dec 2026: "you can't change it as a user anymore")
const settingsAge = p => p.evaluate(() => { openSettings(); const box = document.querySelector('#modalBox'), found = [!!box.querySelector('#mHow'), /leeftijd|jaar|65|31–64|\boma\b|\bopa\b/i.test(box.innerText)]; closeModal(); return found; });
const GROUPS = ['16–30', '31–64', '65+'];

module.exports = [
  { name: 'age: a new player picks one of three groups before the name, and then comes the name: no pop-up after 65+, no mark, no PERFECT',
    async run(t, { sleep, modal }) {
      for (const from of [16, 31, 65]) {
        const p = await t.phone({ state: { name: '', pid: 'test-age-' + from, level: 2, ageFrom: undefined, oma70: undefined } });
        await sleep(1300);
        t.eq(await p.evaluate(() => modalFree()), true, 'home by itself asks nothing before there is a name');
        await p.evaluate(() => document.querySelector('#btnPlay').click()); await sleep(300);
        t.eq([await ages(p), !!await p.$('#nmIn')], [GROUPS, false], 'the three groups first, the name not yet');
        await p.evaluate(() => document.querySelector('#modal').click());   // a tap beside it
        t.eq(await ages(p), GROUPS, 'and it stays until one is picked');
        await pick(p, `[data-age="${from}"]`); await sleep(300);
        t.ok(await p.$('#modal:not(.hidden) #nmIn'), `${from}: then the name`);
        t.eq(await pics(p), { all: ['😊', '🌻', '🐱', '🐶', '🌷', '⭐', '🦋', '🍀', '🎩', '🚀'], on: ['😊'] }, 'the first name screen has no grandma or grandpa picture (owner, 26 Dec 2026)');
        await p.fill('#nmIn', 'Riet'); await pick(p, '#nmOk'); await sleep(600);
        t.eq(await state(p), { from, yes: undefined, gp: undefined, perfect: false, due: false }, `${from}: only the group is known`);
        t.ok(!/PERFECT|oma|opa/i.test((await modal(p) || { text: '' }).text), 'nothing about grandma, grandpa or PERFECT follows the name');
        t.eq(p.errors, [], 'no page errors');
      }
    } },
  { name: 'age: who has a name already is never asked; nobody can change it in Settings, and the group stays on the phone',
    async run(t, { FakeDB, sleep, modal }) {
      for (const oma70 of [undefined, false, true]) {   // never asked "70 or older?", a no, a yes from before the mark
        const p = await t.phone({ state: named('has', { oma70 }) });
        await sleep(1800);
        t.eq(await modal(p), null, `home asks nothing (70 or older: ${oma70})`);
        t.eq(await settingsAge(p), [true, false], 'Settings has no line for it');
        t.eq(p.errors, [], 'no page errors');
      }
      const db = new FakeDB({ scores: {} }), p = await t.phone({ db, state: named('set', { ageFrom: 31 }) });
      t.eq(await settingsAge(p), [true, false], 'who picked a group finds no line either');
      await p.evaluate(() => pushScore()); await sleep(400);
      const sent = JSON.stringify(db.log.filter(l => l.m !== 'GET').map(l => l.body)) + JSON.stringify(await p.evaluate(() => readQ())) + JSON.stringify(db.get('plays/test-age-set') || {});
      t.ok(!/ageFrom|oma70/.test(sent), 'the group is never uploaded or logged', sent.slice(0, 300));
      t.eq(p.errors, [], 'no page errors');
    } },
  { name: 'age: who has the grandma or grandpa mark keeps it and PERFECT; one that was switched off does not come back by 65+',
    async run(t, { FakeDB, sleep, modal }) {
      const db = new FakeDB({ scores: {} }), score = () => { const s = db.get('scores/test-age-mark') || {}; return [s.perfect, s.gp]; };
      const p = await t.phone({ db, state: named('mark', { oma70: true, gp: 'opa' }) });
      const kept = { from: undefined, yes: true, gp: 'opa', perfect: true, due: false };
      await sleep(1800);
      t.eq([await modal(p), await state(p), await p.evaluate(() => Age.group())], [null, kept, 65], 'nothing is asked, nothing is lost');
      t.ok(await p.evaluate(() => { __mj.show('ranking'); return !!document.querySelector('#rankList .rrow.me') && /👴/.test(Player.mark(ranking().find(e => e.me))); }), 'the own line in the ranking still carries the mark');
      await p.evaluate(() => { __mj.show('home'); pushScore(); }); await sleep(400);
      t.eq([await settingsAge(p), await state(p), score()], [[true, false], kept, [true, 'opa']], 'no line in Settings, and the family still sees both');

      await p.evaluate(() => { closeModal(); S.avatar = '👵'; askName(); });
      const all = await pics(p);
      t.eq([all.all.slice(0, 2), all.on], [['👵', '👴'], ['👵']], 'who wears the picture of grandma keeps it, and the profile still has both');
      t.eq(p.errors, [], 'no page errors');

      const q = await t.phone({ state: { name: '', pid: 'test-age-off', level: 2, ageFrom: undefined, oma70: false, gp: 'oma' } });
      await sleep(1300);
      await q.evaluate(() => document.querySelector('#btnPlay').click()); await sleep(300);
      await pick(q, '[data-age="65"]'); await sleep(300);
      t.eq(await state(q), { from: 65, yes: false, gp: 'oma', perfect: false, due: false }, 'a mark that was switched off stays off');
    } },
  { name: 'age: who counts as 65+, who is never asked, and what stays after a restore',
    async run(t) {
      const p = await t.phone({ state: named('who', { oma70: false, ageFrom: 31 }) });
      const senior = who => p.evaluate(who => { for (const k of ['ageFrom', 'oma70', 'gp']) delete S[k]; S.pid = 'test-age-who'; S.cfg = {}; Object.assign(S, who); return Age.senior(); }, who);
      const got = [];
      for (const who of [{ ageFrom: 65 }, { oma70: true }, { oma70: true, ageFrom: 16 }, { cfg: { super: true } }, {}, { ageFrom: 16 }, { ageFrom: 31, cfg: { super: true } }, { oma70: false, cfg: { super: true } }, { ageFrom: 70 }]) got.push(await senior(who));
      t.eq(got, [true, true, true, true, false, false, false, false, false], '65+, an old yes, or switched on on the dashboard without an answer');
      t.eq(await p.evaluate(() => { S.pid = GRANDMA.pids[0]; delete S.ageFrom; delete S.oma70; return [Age.senior(), Age.due()]; }), [true, false], 'grandma herself is never asked');
      t.eq(await p.evaluate(() => { S.pid = 'test-age-who'; Object.assign(S, { ageFrom: 65, oma70: true, gp: 'oma' }); const own = Age.kept('test-age-who'), other = Age.kept('test-age-other'); S.name = ''; const fresh = Age.kept('test-age-other'); delete S.ageFrom; return [own, other, fresh, Age.kept('test-age-who')]; }),
        [{ ageFrom: 65, oma70: true, gp: 'oma' }, {}, { ageFrom: 65, oma70: true, gp: 'oma' }, {}], 'a restore keeps the answer of the same player, or one given before a name; never that of another player on a shared tablet');
      t.eq(await p.evaluate(() => [partOn('perfect', GRANDMA.pids[0], 'x', {}), partOn('perfect', 'pX', 'OmaJans', {}), partOn('perfect', 'pX', 'OmaJans', {}, true), partOn('perfect', 'pX', 'x', { super: true }), partOn('perfect', 'pX', 'x', { perfect: false }, true), partOn('levels', 'pX', 'OmaJans', {})]),
        [true, false, true, true, false, true], 'PERFECT: grandma herself, the mark and the dashboard; not a name with Oma');
      t.eq(p.errors, [], 'no page errors');
    } },
  { name: 'age: the group stays out of everything that lies online: the copy of the save and the moving code',
    async run(t, { FakeDB }) {
      const db = new FakeDB({ scores: {} });
      const p = await t.phone({ db, state: named('copy', { ageFrom: 31, oma70: false }), init: () => { window.__fbKey = 'test-key'; window.__saveCopy = { on: true }; } });
      t.eq(await p.evaluate(() => SaveCopy.check()), true, 'a copy went out');
      const code = await p.evaluate(() => Move.makeCode());
      const online = [...Object.values(db.get('saves') || {}), (db.get('handover/' + code) || {}).save].map(text => JSON.parse(text || '{}'));
      t.eq(online.map(s => [s.name, 'ageFrom' in s]), [['Riet', false], ['Riet', false]], 'both hold the game, not the group');
      t.eq((await state(p)).from, 31, 'this phone still knows it');
      t.eq(p.errors, [], 'no page errors');
    } },
];
