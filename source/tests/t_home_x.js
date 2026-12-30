'use strict';
/* The ✕ on the home buttons (features/start/home_x.js): a player with all her buttons gets a small ✕ on each; it asks
   "leave it" or "take it away". Away is gone from her own home only, and comes back at Settings. The ✕s come together with the
   full screen home (RULES.wholeScreen.on), so the phones here have that one switched on. */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const state = { level: 42, name: 'Daan', seenIntro: true, seen: { all: 1 }, theme: 'sunflower', bg: 'sunfield' };
const full = () => { window.__wholeScreen = { on: true }; };
const home = p => p.evaluate(() => show('home'));
const xs = p => p.evaluate(() => [...document.querySelectorAll('#home .hx')].filter(x => x.getClientRects().length).map(x => x.parentElement.id).sort());
const seen = (p, id) => p.evaluate(i => document.getElementById(i).getClientRects().length > 0, id);
const events = async (p, pid) => { await p.evaluate(() => flushLog()); await p.waitForFunction(() => !flushing && !readQ().length); return p.db.plays(pid).filter(e => e.k === 'home_x').map(e => [e.a, e.id].filter(Boolean).join(' ')); };
const tapX = async (p, id) => { await p.evaluate(i => document.querySelector(`#${i} .hx`).click(), id); await sleep(150); };
const settings = async p => { await p.evaluate(() => openSettings()); await sleep(100); return p.evaluate(() => [...document.querySelectorAll('#modal [data-hx]')].map(b => b.closest('.set-row').innerText.replace(/\s+/g, ' ').trim())); };

// a family with one other person in it: only then is there a button "Uitnodigen" on home
const me = 'test-home-x4', FAM_NOW = Date.parse('2026-10-07T15:00:00');
const card = name => ({ name, avatar: '😎', points: 4000, level: 40, j: 3, t: FAM_NOW - 5e8, wk: '2026-10-05', wkPts: 50, wkV: 2 });
const family = () => ({ scores: { [me]: { name: 'Daan', avatar: '😎', level: 42, points: 4000, t: 1 } }, myCircles: { [me]: { cfam: FAM_NOW - 5e8 } },
  circles: { cfam: { name: 'Familie', owner: me, kind: 'founder', cap: 8, n: 2, t: FAM_NOW - 20 * 864e5, members: { [me]: card('Daan'), 'test-riet': card('Riet') } } } });
const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];

module.exports = [
  { name: 'home ✕: take a button away, leave one, put it back at Settings; all of it in the play log', async run(t, { click }) {
    const before = await t.phone({ init: () => { window.__wholeScreen = { on: false }; }, state: { ...state, pid: 'test-home-x0' } });
    await sleep(150);
    t.eq([await xs(before), await before.evaluate(() => S.homeX), await settings(before)], [[], undefined, []], 'without the full screen home: no ✕, no row, and the two weeks have not begun');
    const pid = 'test-home-x', p = await t.phone({ init: full, state: { ...state, pid } });
    await sleep(150);
    const all = await xs(p);
    t.eq(all.filter(id => id !== 'homeTip'), ['btnCalendar', 'btnDaily', 'btnLevels', 'btnRanking', 'btnRoute', 'btnShop', 'btnTasks', 'btnTrophies', 'homeCoins', 'nextUnlock'], 'on every button, the coins and the bar; not on Spelen and the settings');
    await tapX(p, 'btnShop');
    t.eq(await p.evaluate(() => [curScreen, $('#modalBox').querySelectorAll('.hx-pick').length]), ['home', 2], 'the ✕ asks; the shop does not open');
    await click(p, '#hxAway'); await sleep(150);
    t.ok(!(await seen(p, 'btnShop')), 'the shop button is gone');
    t.ok(await p.evaluate(() => { const row = $('#btnLevels').parentElement; return [...row.children].filter(b => b.getClientRects().length).every(b => b.getBoundingClientRect().right <= row.getBoundingClientRect().right + 2); }), 'the others close up');
    await tapX(p, 'btnCalendar'); await click(p, '#hxKeep'); await sleep(150);
    t.ok(await seen(p, 'btnCalendar') && !(await xs(p)).includes('btnCalendar'), 'left alone: it stays, without its ✕');
    await tapX(p, 'homeCoins'); await click(p, '#hxAway'); await sleep(150);
    await p.evaluate(() => { S.coins += 5; renderHomeCoins(); });
    t.ok(!(await seen(p, 'homeCoins')), 'the coins are gone, also when they change');

    const rows = await settings(p);
    t.eq(rows.length, 3, 'Settings: the two that are gone and the row of the ✕', rows);
    await click(p, '#modal [data-hx="btnShop"]'); await sleep(150);
    t.ok(await seen(p, 'btnShop') && !(await xs(p)).includes('btnShop'), 'put back, and not asked again');
    await click(p, '#modal [data-hx=""]'); await sleep(150);
    t.eq(await xs(p), [], 'every ✕ taken off');
    t.ok(!(await seen(p, 'homeCoins')), 'what is gone stays gone');
    await click(p, '#modal [data-hx=""]'); await sleep(150);
    t.ok((await xs(p)).includes('btnCalendar'), 'shown again: also on the one she left, so she can change her mind');
    t.eq(await events(p, pid), ['start', 'away btnShop', 'keep btnCalendar', 'away homeCoins', 'back btnShop', 'off', 'on'], 'the play log');
    t.eq(p.db.plays(pid).filter(e => e.k === 'click' && ['btnShop', 'btnCalendar', 'homeCoins'].includes(e.id)), [], 'a tap on the ✕ does not count as using the button');
    const back = await p.evaluate(evs => HomeX.replay(evs), p.db.plays(pid));
    t.eq(back, await p.evaluate(() => S.homeX), 'a new phone gets the same from the play log');
    t.eq(p.errors, [], 'no browser errors');
  }},
  { name: 'home ✕: two weeks, not for a player who still gets new buttons; gone stays gone when it is over', async run(t) {
    const a = await t.phone({ init: full, state: { ...state, pid: 'test-home-x2', level: 2, seen: {} } });
    await home(a); await sleep(150);
    t.eq([await xs(a), await a.evaluate(() => S.homeX)], [[], undefined], 'level 2: nothing, and the two weeks have not begun');
    const p = await t.phone({ init: full, state: { ...state, pid: 'test-home-x3' } });
    await p.evaluate(() => { S.homeX = { t: nowMs() - 15 * 864e5, is: { btnShop: 'away', nextUnlock: 'away' } }; });
    await home(p); await sleep(150);
    t.eq([await xs(p), await seen(p, 'btnShop'), await seen(p, 'nextUnlock')], [[], false, false], 'after two weeks: no ✕, and what she took away stays away');
    t.eq((await settings(p)).length, 2, 'she can still put both back; the row of the ✕ is gone');
  }},
  { name: 'home ✕: the tip and both family buttons have their own; a tip that is taken away does not come back', async run(t, { click }) {
    const p = await t.phone({ db: new (require('./lib').FakeDB)(family()), routes, init: () => { window.__familyLaunch = true; window.__wholeScreen = { on: true }; }, state: { ...state, pid: me, circleCur: 'cfam', rankScope: 'fam' } });
    await p.evaluate(() => fetchCircleRanking());
    await p.evaluate(() => { if (!modalFree()) closeModal(); });
    await home(p); await p.evaluate(() => homeTip()); await p.evaluate(() => HomeX.draw()); await sleep(150);
    let l = await xs(p);
    t.ok(['homeTip', 'btnHomeFamily', 'btnHomeInvite'].every(id => l.includes(id)), 'a ✕ on each', l);
    await tapX(p, 'homeTip'); await click(p, '#hxAway'); await sleep(150);
    await p.evaluate(() => show('home')); await sleep(150);
    t.ok(!(await seen(p, 'homeTip')), 'the tip is gone');
    await tapX(p, 'btnHomeInvite'); await click(p, '#hxAway'); await sleep(150);
    t.eq([await seen(p, 'btnHomeInvite'), await seen(p, 'btnHomeFamily')], [false, true], 'only the invite button is gone');
    await tapX(p, 'btnHomeFamily'); await click(p, '#hxAway'); await sleep(150);
    t.ok(!(await seen(p, 'homeFamily')), 'both gone: no empty place left');
    await p.evaluate(() => { $('#homeTip').replaceWith(Object.assign(document.createElement('div'), { id: 'homeTip', className: 'tip-box', textContent: 'x' })); HomeX.draw(); });
    t.ok(!(await xs(p)).includes('homeTip'), 'another line in the place of the tip has no ✕');
  }},
  { name: 'home ✕: an old save without S.seen opens as always, and gets them', async run(t) {
    const { seen: _, ...old } = state;
    const p = await t.phone({ init: full, state: { ...old, pid: 'test-home-x5' } });
    await sleep(150);
    t.eq(p.errors, [], 'no browser errors at the start');
    t.ok((await xs(p)).includes('btnShop'), 'the ✕s are there');
  } },
  { name: 'home ✕: no tip about a button that she took away', async run(t) {
    const p = await t.phone({ state: { ...state, pid: 'test-home-x6', daily: { '2026-10-06': 1 } } });
    const tips = () => p.evaluate(() => homeTips().map(x => x[1]).filter(k => ['helpFree', 'daily', 'streak', 'shop'].includes(k)).sort());
    t.eq(await tips(), ['daily', 'helpFree', 'shop', 'streak'], 'all her buttons: all four');
    await p.evaluate(() => { S.homeX = { t: nowMs(), is: { btnShop: 'away' } }; });
    t.eq(await tips(), ['daily', 'streak'], 'no shop: nothing about the shop');
    await p.evaluate(() => { S.homeX = { t: nowMs(), is: { btnDaily: 'away' } }; });
    t.eq(await tips(), ['helpFree', 'shop'], 'no daily puzzle: nothing about it');
  } },
  { name: 'home ✕: every ✕ stands whole on the screen, also on the smallest phone', async run(t) {
    const app = () => { window.__wholeScreen = { on: true }; window.Android = { wholeScreen() {} }; };
    const camera = { left: 186, right: 206, bottom: 30 };
    for (const size of [[320, 568], [392, 785], [392, 872]]) {
      const hole = size[1] === 872, p = await t.phone({ init: hole ? app : full, state: { ...state, pid: 'test-home-x-edge' + size[1] }, size });
      if (hole) await p.evaluate(c => { __camera(36, c.left, c.right, c.bottom); __line(24); }, camera);
      await home(p); await sleep(200);
      if (hole) t.ok(await p.evaluate(() => document.documentElement.classList.contains('hole')), 'the phone with a camera in the middle');
      t.ok((await xs(p)).length > 8, size.join('x') + ': the ✕s are there');
      if (hole) t.eq(await p.evaluate(c => [...document.querySelectorAll('#home .hx')].filter(x => x.getClientRects().length).filter(x => {
        const r = x.getBoundingClientRect(); return r.top < c.bottom && r.right > c.left && r.left < c.right; }).map(x => x.parentElement.id), camera), [], 'no ✕ under the camera');
      t.eq(await p.evaluate(() => [...document.querySelectorAll('#home .hx')].filter(x => x.getClientRects().length).filter(x => {
        const r = x.getBoundingClientRect(); return r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight; }).map(x => x.parentElement.id)), [], size.join('x') + ': no ✕ is cut off');
    }
  } }
];
