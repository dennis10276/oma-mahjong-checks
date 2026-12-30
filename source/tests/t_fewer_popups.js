'use strict';
/* Fewer pop-ups (the owner, 24 Dec 2026, on the list of everything that pops up): between two boards only what that very win
   gave; no "Jij bent speler N!" any more, the family screen holds its offer; who joined through my invite and the chest of the
   family's week goal are rows in the welcome card; on home one pop-up per visit beside the card, in a fixed order, the rest at
   later visits; the questions together at most one a week. Names are invented. */
const T = '2026-10-07', WK = '2026-10-05', LAST = '2026-09-28', NOW = Date.parse(T + 'T15:00:00'), YESTERDAY = '2026-10-06';
const init = () => { window.__familyLaunch = true; };
const ME = 'test-daan';
const line = (name, wkPts, more = {}) => ({ name, avatar: '🌷', frame: 'none', points: 900, level: 20, wk: WK, wkPts, wkV: 2, t: NOW - 7200e3, ...more });
const others = { p1: line('Riet', 310), p2: line('Henk', 255), p3: line('Kees', 190) };
const meLine = line('Daan', 160, { level: 24 });
// my family; `free`: my free family is made (false: my place among the first is not used yet, the family is somebody else's)
function famDB({ free = true, seat = 12, joined = '', goal = false, more = {} } = {}) {
  const members = Object.fromEntries(Object.entries({ ...others, [ME]: meLine }).map(([pid, m], i) => [pid, { ...m, j: 1, t: NOW - 20 * 864e5 + i * 1000 }]));
  if (joined) members[joined] = { ...members[joined], t: NOW - 3600e3, via: 'KX7P2QRM' };
  if (goal) for (const [pid, m] of Object.entries(members)) if (pid !== ME && pid !== joined) Object.assign(m, { wk: LAST, wkPts: 400 });
  return { scores: { ...others, [ME]: meLine }, circles: { c1: { name: 'Familie Jansen', owner: free ? ME : 'p1', kind: free ? 'founder' : 'extra', cap: 8, n: 4, t: NOW - 20 * 864e5, members } },
    myCircles: { [ME]: { c1: NOW - 20 * 864e5 } }, founders: { count: 14, ...(seat ? { of: { [ME]: seat } } : {}), ...(free ? { free: { [ME]: 'c1' } } : {}) }, ...more };
}
const STATE = { name: 'Daan', pid: ME, level: 24, theme: 'sunflower', bg: 'sunfield', seen: { all: 1 }, circleCur: 'c1', rankScope: 'fam', econV: 2, coins: 100,
  wk: { id: WK, v: 2, pts: 160, day: T, dayWins: 1, dayPts: 25, cups: [] }, prevWk: { id: LAST, pts: 110, v: 2 }, famGoalPaid: LAST };
const heart = (from, name, msg = '') => ({ from, name, t: NOW - 3600e3, msg });
const tasksDone = { date: YESTERDAY, chest: false, list: [['pairs', 20], ['levels', 2], ['heart', 1]].map(([id, goal]) => ({ id, goal, prog: goal, done: true })) };
// everything a card can hold: the gift, hearts of three, yesterday's chest, Kees who joined through my invite, the week goal reached
const FULL = { wbDay: YESTERDAY, giftDay: YESTERDAY, tasks: tasksDone, pendingHearts: [heart('p1', 'Riet', 'Goed bezig! 💪'), heart('p2', 'Henk'), heart('p3', 'Kees')],
  circleCodes: { c1: 'KX7P2QRM' }, famGoalPaid: '', daily: { [YESTERDAY]: 3, '2026-10-05': 3 } };
const ready = p => p.waitForFunction(() => typeof circleData !== 'undefined' && circleData.at > 0, null, { timeout: 10000 }).then(() => p.evaluate(() => window.__mjBoot.then(() => { })));
const cardOpen = p => p.waitForSelector('#modalBox.welcome-card', { timeout: 8000 }).then(() => true, () => false);
// which pop-up is open, by what only it has ('' = none)
const KINDS = { card: '.welcome-card', podium: '#lwOk', gift: '#sgOpen', hearts: '#hOk', passed: '#psMenu', chal: '#cnOk', prizes: '#trOk', clothes: '#fnLater', tester: '#tgGo', sun: '#snNo', tryout: '#tyGo', playtest: '#ptLater', remind: '#remNo', seat: '#stGo' };
const open = p => p.evaluate(kinds => { if (document.querySelector('#modal').classList.contains('hidden')) return ''; const box = document.querySelector('#modalBox');
  return (Object.entries(kinds).find(([, sel]) => box.matches(sel) || box.querySelector(sel)) || ['?: ' + box.innerText.slice(0, 60)])[0]; }, KINDS);
// wait for the pop-up of this visit (at most `ms`), then say which
const comes = async (p, sleep, ms = 3500) => { for (let i = 0; i < ms / 250; i++) { const k = await open(p); if (k) return k; await sleep(250); } return ''; };
// close it the way a player would
const CLOSE = { card: ['#wbClose'], podium: ['#lwOk'], gift: ['#sgOpen', '#sgOk'], hearts: ['#hOk'], passed: ['#psMenu'], chal: ['#cnOk'], prizes: ['#trOk'], clothes: ['#fnLater'], tester: ['#tgLater'], sun: ['#snNo'], tryout: ['#tyNo'], playtest: ['#ptLater'], remind: ['#remNo'] };
const close = async (p, kind, sleep) => { for (const sel of CLOSE[kind]) { await p.evaluate(sel => document.querySelector(sel).click(), sel); await sleep(350); } };
// away for some minutes and back: the phone kept the game in memory
// (p.now: this phone's clock; since: counted from the start of the test instead of from the last time)
const away = async (p, minutes, sleep, since = false) => {
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  p.now = (since ? NOW : p.now || NOW) + minutes * 60000; await p.clock.setFixedTime(new Date(p.now));
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(300);
};
// a new day brings the welcome card (and on a new week the podium), which stand beside the one pop-up: past them, then which pop-up comes
const pastCard = async (p, sleep) => { for (let i = 0; i < 3; i++) { const k = await comes(p, sleep, 3000); if (k !== 'card' && k !== 'podium') return k; await close(p, k, sleep); } return '?'; };
const winScreen = async (p, startLevel, sleep, lv) => {
  await startLevel(p, lv);
  await p.waitForFunction(() => __mj.G && __mj.G.key && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
  await p.evaluate(() => win());
  await p.waitForSelector('#wNext', { timeout: 8000 }); await sleep(400);
};
const onBoard = (p, lv) => p.waitForFunction(lv => curScreen === 'game' && __mj.G && __mj.G.key === 'L' + lv && document.querySelector('#modal').classList.contains('hidden'), lv, { timeout: 15000 }).then(() => true, () => false);
const cardLook = p => p.evaluate(() => { const box = document.querySelector('#modalBox'), r = box.getBoundingClientRect();
  return { rows: [...box.querySelector('.wb-list').children].map(c => c.id || c.className.split(' ').slice(0, 2).join('.').replace('wb-heart.has-back', 'wb-heart').replace(/\.$/, '')),
    fits: box.scrollHeight <= box.clientHeight + 1 && r.bottom <= innerHeight && r.top >= 0, fit: Number(getComputedStyle(box).getPropertyValue('--fit')) || 1, snug: box.classList.contains('snug'), h: Math.round(r.height),
    cut: [...box.querySelectorAll('.wb-hi, .wb-txt b, .wb-txt small, .wb-go b, .wb-bub b')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent),
    scale: popScale(box), play: Math.round(box.querySelector('#wbPlay').offsetHeight), shut: Math.round(box.querySelector('#wbClose').offsetHeight),
    boxed: [...box.querySelectorAll('.wb-news > *')].filter(e => { const cs = getComputedStyle(e); return cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0; }).length,
    more: !!box.querySelector('.wb-more') || /En nog \d|And \d more/.test(box.innerText), text: box.innerText.replace(/\s+/g, ' ') }; });

module.exports = [
  {
    name: 'fewer popups: after a win with hearts in and a place among the first, Volgende opens the next board at once; a win that gives clothes shows them first',
    async run(t, { FakeDB, sleep, startLevel }) {
      // (seatNews: a save from before 24 Dec 2026, when the win told the player number)
      const p = await t.phone({ db: new FakeDB(famDB({ free: false })), init, day: T, state: { ...STATE, seatNews: 12 } });
      await ready(p); await sleep(900);
      t.eq(await open(p), '', 'an old save with the player number still to tell opens without a pop-up');
      await winScreen(p, startLevel, sleep, 24);
      await p.evaluate(() => { S.pendingHearts = [{ from: 'p1', name: 'Riet', t: Date.now(), msg: 'Knap!' }]; save(); });   // (a heart came in during the win screen)
      await p.click('#wNext');
      t.ok(await onBoard(p, 25), 'Volgende: the next board, nothing between');
      t.eq(await p.evaluate(() => [S.pendingHearts.length, S.seatNews]), [1, 12], 'the heart waits for home, the old field is left alone');
      // a win that gives clothes: the clothes, then the board (the owner: "keep that after a board that gives the clothing")
      // (level 25 gives the first hat of the steep route; the test's save has every piece as told already)
      t.eq(await p.evaluate(() => { const it = SHOP_CATALOG.fig.find(it => it.steep === 25); S.figSeen = S.figSeen.filter(id => id !== it.id); const had = figOwns(it); win(); return [had, figOwns(it)]; }), [false, true], 'this win earns a piece for the figure');
      await p.waitForSelector('#wNext', { timeout: 8000 }); await sleep(400);
      await p.click('#wNext'); await sleep(600);
      t.eq(await open(p), 'clothes', 'the clothes of this win come right after it');
      await close(p, 'clothes', sleep);
      t.ok(await onBoard(p, 26), 'then the board');
      t.eq(await p.evaluate(() => S.pendingHearts.length), 1, 'and still no hearts pop-up between two boards');
      // home: the heart is this visit's pop-up
      await p.evaluate(() => show('home'));
      t.eq(await comes(p, sleep), 'hearts', 'on home the heart is told');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'fewer popups: everything due at once gives one pop-up per visit, in order, none lost and none twice; back within 10 minutes is no new visit',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB(famDB());
      const passedNews = { t: NOW, rank: 2, fam: 'Familie Jansen', mine: 24, by: [{ id: 'p2', name: 'Henk', avatar: '🌷', level: 26 }] };
      const p = await t.phone({ db, init, day: T, state: { ...STATE, trWait: ['l20'], passedNews,
        pendingGifts: [{ cat: 'tiles', id: 'tiles_dutch', from: 'Riet', coins: 0 }], pendingHearts: [heart('p1', 'Riet', 'Goed bezig!')] } });
      await ready(p);
      await p.evaluate(() => { Popups.once('remind', () => askRemind(() => { })); });   // (a daily win of this session asked for the reminder question)
      const seen = [];
      for (const want of ['gift', 'hearts', 'passed', 'prizes', 'remind']) {
        const got = await comes(p, sleep);
        seen.push(got);
        t.eq(got, want, `visit ${seen.length}: ${want}`);
        if (!CLOSE[got]) break;
        await close(p, got, sleep); await sleep(1800);
        t.eq(await open(p), '', `visit ${seen.length}: nothing after it`);
        if (seen.length === 1) {   // five minutes away is the same visit
          await away(p, 5, sleep); await sleep(1800);
          t.eq(await open(p), '', 'back after 5 minutes: still the same visit, no second pop-up');
        }
        await away(p, 11, sleep);
      }
      await sleep(2500);
      t.eq(await open(p), '', 'a visit later: nothing is left');
      t.eq(await p.evaluate(() => [S.pendingGifts.length, S.pendingHearts.length, S.passedNews, S.trWait || null]), [0, 0, null, null], 'each was told once and is gone');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    /* The Checker, 25 Dec 2026: the welcome after a move goes before the one pop-up of a visit, but in the Android app that
       welcome never comes (nothing moves there). A save taken over there (a family link, a code in "Voortgang terugzetten") kept
       the mark "not welcomed yet" for ever, and no pop-up of a visit would ever open again. */
    name: 'fewer popups: where the welcome of a move never shows (the Android app, an address that is not the game\'s own) a save taken over holds no pop-up back',
    async run(t, { FakeDB, WWW, sleep }) {
      const movedIn = { code: '', t: NOW, how: 'link' }, noUpdate = [['**/version.json*', r => r.fulfill({ status: 404, body: '' })]];
      const app = () => { window.__familyLaunch = true; window.Android = { vibrate() { }, installer() { return ''; }, shellCode() { return 123; } }; };
      const a = await t.phone({ url: 'file://' + require('path').join(WWW, 'index.html'), db: new FakeDB(famDB()), init: app, day: T, routes: noUpdate, state: { ...STATE, trWait: ['l20'], movedIn } });
      await ready(a);
      t.eq(await comes(a, sleep, 6000), 'prizes', 'the Android app: the prizes that waited open');
      const w = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: { ...STATE, trWait: ['l20'], movedIn } });
      await ready(w);
      t.eq(await comes(w, sleep, 6000), 'prizes', 'another address: the prizes open too');
      t.eq([...a.errors, ...w.errors], [], 'no page errors');   // (at the game's own address the welcome goes first: t_move.js)
    },
  },
  {
    name: 'fewer popups: the welcome card first, then one pop-up; prizes of a win of this visit still come on home after it',
    async run(t, { FakeDB, sleep, startLevel }) {
      const p = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: { ...STATE, wbDay: YESTERDAY, giftDay: YESTERDAY, trWait: ['l20'] } });
      t.ok(await cardOpen(p), 'the card first');
      await p.evaluate(() => { Popups.once('remind', () => askRemind(() => { })); });   // (a daily win asked for the reminder question)
      await close(p, 'card', sleep);
      t.eq(await comes(p, sleep), 'prizes', 'then the first that is due: the prizes of an earlier visit');
      await close(p, 'prizes', sleep); await sleep(1800);
      t.eq(await open(p), '', 'the question waits for the next visit');
      // a win of this visit earns a prize: it is told when home opens, also after this visit's pop-up
      await winScreen(p, startLevel, sleep, 24);
      await p.evaluate(() => { S.trWait = ['l30']; save(); Popups.earned('prizes'); });   // (as win() does for a new prize)
      await p.click('#wMenu');
      t.eq(await comes(p, sleep), 'prizes', 'the prize of this win shows on home');
      await close(p, 'prizes', sleep); await sleep(1800);
      t.eq(await open(p), '', 'and still not the question');
      await away(p, 11, sleep);
      t.eq(await comes(p, sleep), 'remind', 'the next visit: the question');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'fewer popups: two questions due give one now and the next not within 7 days',
    async run(t, { FakeDB, sleep }) {
      // a member of the test family on Android (the Google Play test), who also got test levels switched on
      const card = (name, level) => ({ name, avatar: '😊', points: level * 100, level, j: 3, t: NOW - 30 * 864e5 });
      const legacy = { name: 'De testfamilie', owner: 'admin', kind: 'legacy', t: NOW - 90 * 864e5, members: { 'test-ann': card('Ann', 40), 'test-bo': card('Bo', 30) } };
      const db = new FakeDB({ founders: { count: 40, of: { 'test-ann': 3 } }, scores: {}, circles: { cfamily: legacy }, myCircles: { 'test-ann': { cfamily: NOW } },
        plays: { 'test-cfg-ann': { a: { k: 'cfg', t: 5, tryout: 'm1,s1,m2', tryoutId: 5 } } } });
      const routes = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true; RULES.playTest.on = true;\n' }); }]];
      const p = await t.phone({ db, routes, init: () => { window.Android = { vibrate() { }, installer() { return ''; } }; }, day: T,
        state: { level: 40, pid: 'test-ann', name: 'Ann', circleCur: 'cfamily', testerThanks: 1 } });
      await p.evaluate(() => window.__mjBoot); await p.evaluate(() => loadPlayerCfg()); await p.evaluate(() => renderHome());
      t.eq(await comes(p, sleep), 'tryout', 'the first question: the test levels');
      t.eq(await p.evaluate(() => S.askT), NOW, 'the day of the question is kept');
      await close(p, 'tryout', sleep);
      for (const days of [1, 3, 6.9]) {
        await away(p, days * 1440, sleep, true);
        t.eq([await pastCard(p, sleep), await p.evaluate(() => playTestDue())], ['', true], `${days} days later: the other question is due and waits`);
      }
      await away(p, 7 * 1440 + 1, sleep, true);
      t.eq(await pastCard(p, sleep), 'playtest', 'after 7 days: the next question');
      t.eq(await p.evaluate(() => [POPUPS.askDays, POPUPS.visitMin]), [7, 10], 'the days and the minutes are rules');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'fewer popups: "X haalde je in" is told to a player who never opened the ranking',
    async run(t, { FakeDB, sleep }) {
      const db = new FakeDB({ scores: { pHenk: { name: 'Henk', avatar: '🧓', level: 85, points: 90000, t: 1 }, pRiet: { name: 'Riet', avatar: '🌷', level: 95, points: 99000, t: 1 } } });
      const p = await t.phone({ db, state: { name: 'Daan', pid: 'test-daan', level: 90, lvlPts: { 1: 80000 } } });
      await sleep(1500);
      t.eq(await p.evaluate(() => [S.famBelow, Object.keys(S).filter(k => /^rank(Seen|Open|Visit)/.test(k))]), [['pHenk'], []], 'who is below is remembered; the ranking was never opened');
      db.set('scores/pHenk/level', 92);
      await away(p, 11, sleep);
      t.eq(await comes(p, sleep), 'passed', 'back after a while: told');
      t.ok(/Henk haalde je in/.test(await p.evaluate(() => document.querySelector('#modalBox').innerText)), 'with who it was');
      await close(p, 'passed', sleep);
      await away(p, 11, sleep); await sleep(1800);
      t.eq(await open(p), '', 'once');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'fewer popups: no "Jij bent speler N!" anywhere; the family screen says only the place',
    async run(t, { FakeDB, sleep, startLevel }) {
      const panel = async p => { await p.evaluate(() => { show('ranking'); openCircles(); }); await sleep(500); return p.evaluate(() => (document.querySelector('#modalBox .founders-line').innerText + ' | ' + (document.querySelector('#modalBox .bonus-line') || { innerText: '' }).innerText).replace(/\s+/g, ' ')); };
      // level 10 is won now: the place among the first is taken at this win
      const seed = famDB({ free: false, seat: 0 });
      seed.circles.c1.members[ME] = { ...seed.circles.c1.members[ME], via: 'KX7P2QRM' };
      const p = await t.phone({ db: new FakeDB(seed), init, day: T, state: { ...STATE, level: 10, invitedBy: { c1: 'Riet' } } });
      await ready(p);
      await winScreen(p, startLevel, sleep, 10);
      await p.waitForFunction(() => circleData.f.of > 0, null, { timeout: 10000 }).catch(() => { });
      t.eq(await p.evaluate(() => [circleData.f.of, S.seatNews === undefined]), [15, true], 'the win took place 15; nothing is kept to tell');
      await p.click('#wNext');
      t.ok(await onBoard(p, 11), 'Volgende: the next board, no player number');
      await p.evaluate(() => show('home'));
      const home = await comes(p, sleep, 2500);   // (the prize for level 10 may come; a player number may not)
      t.ok(['', 'prizes'].includes(home) && !/Jij bent speler/.test(await p.evaluate(() => document.querySelector('#modalBox').innerText)), 'nor on home', home);
      if (home) await close(p, home, sleep);
      const offer = await panel(p);
      // only the place, as in the game before (the owner, 24 Dec 2026: "strip this text. showing the +family sign is enough explaination")
      t.ok(/^Jij bent speler 15 van de eerste 250 \|\s*$/.test(offer), 'the family screen says only the place', offer);
      t.ok(await p.evaluate(() => { const b = document.querySelector('#modalBox #ciNew'); return !!b && b.offsetParent !== null; }), 'and has the button for a new family');
      const en = await t.phone({ db: new FakeDB(famDB({ free: false, seat: 15 })), init, day: T, state: { ...STATE, lang: 'en' } });
      await ready(en);
      t.ok(/^You are player 15 of the first 250 \|\s*$/.test(await panel(en)), 'English', await panel(en));
      const used = en, plus = en;
      t.eq(await p.evaluate(() => [typeof showSeatNews, typeof passOnSeatLine, 'seatTitle' in TEXT, 'seatText' in TEXT, 'seatOffer' in TEXT, 'passOnSeat' in TEXT]), ['undefined', 'undefined', false, false, false, false], 'the pop-up and its texts are gone');
      t.eq([...p.errors, ...en.errors, ...used.errors, ...plus.errors], [], 'no page errors');
    },
  },
  {
    /* The owner, 24 Dec 2026, on the fullest card drawn at 88% (his phone) and 64% (the smallest): "Buttons need to stay big. its rule
       from now on. The Henk and fire boxes have no reason to be a box. doesnt look slick. Skip the texts En nog 1/2 hartje." */
    name: 'fewer popups: the welcome card is never drawn smaller to fit: a full card shows fewer rows and the rest waits, nothing lost or paid twice; no boxes around the news, no "En nog 2 hartjes"',
    async run(t, { FakeDB, sleep }) {
      const cards = {}, passedNews = { t: NOW, rank: 2, fam: 'Familie Jansen', mine: 24, by: [{ id: 'p2', name: 'Henk', avatar: '🌷', level: 26 }] };
      const big = (c, at) => {
        t.eq([c.fit, c.snug, c.fits, c.cut], [Number(c.scale.toFixed(3)), false, true, []], `${at}: drawn at the phone's full size, not the tight look, nothing scrolls or is cut off`, c);
        t.eq([c.boxed, c.more], [0, false], `${at}: the news is no box and has no line between, no line about more hearts`, c);
      };
      for (const size of [[392, 785], [320, 568]]) for (const lang of ['nl', 'en']) {
        const p = await t.phone({ size, db: new FakeDB(famDB({ joined: 'p3', goal: true })), init, day: T, state: { ...STATE, ...FULL, passedNews, lang } });
        t.ok(await cardOpen(p), 'the card opens'); await sleep(500);
        const c = await cardLook(p), at = `${size.join('x')} ${lang}`;
        t.eq(c.rows, ['wbGift', 'wb-heart.wb-joined', 'wb-news'], `${at}: with everything due the card shows the gift, who joined and the news`, c);
        big(c, at);
        cards[at] = c;
        await p.ctx.close();
      }
      t.ok(Math.abs(cards['320x568 nl'].play - cards['392x785 nl'].play) <= 1 && Math.abs(cards['320x568 nl'].shut - cards['392x785 nl'].shut) <= 1, 'the buttons are drawn as high on the smallest phone as on the owner\'s (each at its phone\'s full size)', cards);
      t.ok(cards['392x785 nl'].play >= 60 && cards['392x785 nl'].shut >= 44, 'and they are big', cards['392x785 nl']);
      // the other full cards: two hearts, a long message, three rows to tap, yesterday to catch up in the streak tile
      const long = 'Wat goed van jou zeg, je bent al zo ver gekomen deze week! Ga zo door 💪';
      const FULLS = {
        'two hearts': [{ ...FULL, giftDay: T, tasks: undefined }, {}, ['wb-heart', 'wb-heart', 'wb-news']],
        'a long message': [{ ...FULL, pendingHearts: [heart('p1', 'Riet', long), heart('p2', 'Henk', long)] }, {}, ['wbGift', 'wb-heart', 'wb-news']],
        'two hearts, the second long': [{ ...FULL, giftDay: T, tasks: undefined, pendingHearts: [heart('p1', 'Riet'), heart('p2', 'Henk', long)] }, {}, ['wb-heart', 'wb-heart', 'wb-news']],
        'two long messages': [{ ...FULL, giftDay: T, tasks: undefined, pendingHearts: [heart('p1', 'Riet', long), heart('p2', 'Henk', long)] }, {}, ['wb-heart', 'wb-news']],
        'three rows to tap': [{ ...FULL, pendingHearts: [] }, { goal: true }, ['wbGift', 'wbChest', 'wbGoal', 'wb-news']],
        'who joined': [{ ...FULL, pendingHearts: [] }, { joined: 'p3', goal: true }, ['wbGift', 'wb-heart.wb-joined', 'wb-news']],
        'yesterday to catch up': [{ ...FULL, daily: { '2026-10-05': 3, '2026-10-04': 3, '2026-10-03': 3 } }, {}, ['wbGift', 'wb-heart', 'wbChest', 'wb-news']],
      };
      for (const [name, [state, fam, rows]] of Object.entries(FULLS)) for (const [size, lang] of [[[320, 568], 'nl'], [[320, 568], 'en'], [[392, 785], 'nl']]) {
        const p = await t.phone({ size, db: new FakeDB(famDB(fam)), init, day: T, state: { ...STATE, ...state, passedNews, lang } });
        t.ok(await cardOpen(p), `${name}: the card opens`); await sleep(500);
        const c = await cardLook(p), at = `${name}, ${size.join('x')} ${lang}`;
        t.eq(c.rows, rows, `${at}: its rows`, c);
        const words = { 'three rows to tap nl': /Weekdoel samen gehaald: \+15 Tik om te openen/, 'three rows to tap en': /Week goal done together: \+15 Tap to open/, 'who joined nl': /Kees 🎉 speelt nu mee via jouw uitnodiging 💛 Hartje/, 'who joined en': /Kees 🎉 joined through your invite 💛 Heart/ }[`${name} ${lang}`];
        if (words) t.ok(words.test(c.text), `${at}: the row's words`, c.text);
        big(c, at);
        await p.ctx.close();
      }
      // what the count of rows cannot know (the Checker, 24 Dec 2026): a name of 20 letters in the greeting, a long sender name, a short
      // message of wide letters, "Lees meer" opened. The card then lets its last row wait; it is never drawn smaller, the buttons stay big
      const wide = 'WWWWW MMMMM WWWWW MMM';
      const TIGHT = {
        'a name of 20 letters': { name: 'Wilhelmina Margareta', ...FULL },
        'a name of 20 letters, two hearts': { name: 'Wilhelmina Margareta', ...FULL, giftDay: T, tasks: undefined },
        'a long sender name': { ...FULL, giftDay: T, tasks: undefined, pendingHearts: [heart('p1', 'Oma Wilhelmina van D'), heart('p2', 'Opa Bartholomeus Jan')] },
        'wide letters': { ...FULL, giftDay: T, tasks: undefined, pendingHearts: [heart('p1', 'Riet', wide), heart('p2', 'Henk', wide)] },
        'all of it': { name: 'Wilhelmina Margareta', ...FULL, pendingHearts: [heart('p1', 'Oma Wilhelmina van D', wide), heart('p2', 'Opa Bartholomeus Jan', wide)] },
      };
      const pendingGifts = [{ cat: 'tiles', id: 'tiles_dutch', from: 'Riet', coins: 0 }];
      for (const [name, state] of Object.entries(TIGHT)) for (const [size, lang] of [[[320, 568], 'nl'], [[320, 568], 'en'], [[392, 785], 'nl']]) {
        const p = await t.phone({ size, db: new FakeDB(famDB()), init, day: T, state: { ...STATE, ...state, passedNews, pendingGifts, lang } });
        t.ok(await cardOpen(p), `${name}: the card opens`); await sleep(500);
        const c = await cardLook(p), at = `${name}, ${size.join('x')} ${lang}`, due = new Set(state.pendingHearts.map(h => h.from)).size, shown = c.rows.filter(r => r === 'wb-heart').length;
        big(c, at);
        t.ok(c.rows.includes('wb-news') && c.rows.length >= 2, `${at}: the news stays, with a row above them`, c.rows);
        const kept = await p.evaluate(() => ({ waiting: new Set(S.pendingHearts.map(h => h.from)).size, chest: Welcome.chest, old: oldChestCoins() }));
        t.eq(kept.waiting, due - shown, `${at}: every heart that is not in the card waits`, { kept, rows: c.rows });
        t.eq(kept.chest, c.rows.includes('wbChest'), `${at}: the old chest is paid with this card only when its row is there`, { kept, rows: c.rows });
        if (due > shown && at.endsWith('320x568 nl')) { await close(p, 'card', sleep); t.eq(await comes(p, sleep), 'hearts', `${at}: they come right after the card, before a present`); }
        await p.ctx.close();
      }
      // "Lees meer" opened: the message is read in full, and what no longer fits under it waits
      const longest = (long + ' ' + long).slice(0, 111);   // (the longest a message can be: MSG in rules.js)
      for (const [state, fam] of [[{ ...FULL, giftDay: T, tasks: undefined, pendingHearts: [heart('p1', 'Riet'), heart('p2', 'Henk', longest)] }, {}], [{ ...FULL, pendingHearts: [heart('p1', 'Riet', longest)] }, {}]]) {
        const p = await t.phone({ size: [320, 568], db: new FakeDB(famDB(fam)), init, day: T, state: { ...STATE, ...state, passedNews, pendingGifts } });
        t.ok(await cardOpen(p), 'Lees meer: the card opens'); await sleep(500);
        const before = (await cardLook(p)).rows, coins = await p.evaluate(() => S.coins);
        t.ok(await p.evaluate(() => { const b = document.querySelector('#modalBox .wb-read'); if (b) b.click(); return !!b; }), 'a long message has "Lees meer"', before); await sleep(400);
        const c = await cardLook(p);
        big(c, 'Lees meer opened, 320x568');
        t.ok(await p.evaluate(() => !!document.querySelector('#modalBox .wb-msg.all')) && c.rows.includes('wb-heart') && c.rows.includes('wb-news'), 'the opened message and the news are there', c.rows);
        const kept = await p.evaluate(() => ({ waiting: [...new Set(S.pendingHearts.map(h => h.name))], chest: Welcome.chest }));
        t.eq(kept.waiting.length, before.filter(r => r === 'wb-heart').length - c.rows.filter(r => r === 'wb-heart').length, 'a heart that made room waits', { before, rows: c.rows, kept });
        t.eq(kept.chest, c.rows.includes('wbChest'), 'a chest that made room is not paid with this card', { before, rows: c.rows, kept });
        await close(p, 'card', sleep); await sleep(700);
        if (before.includes('wbChest') && !c.rows.includes('wbChest')) t.eq(await p.evaluate(() => oldChestCoins()), 15, 'and it waits for the next card');
        if (kept.waiting.length) t.eq(await comes(p, sleep), 'hearts', 'the heart comes in its pop-up right after the card, before a present');
        t.eq(p.errors, [], 'no page errors');
        await p.ctx.close();
      }
      // what had no room waits for the next card: not told, not paid; then told and paid once
      const wp = await t.phone({ db: new FakeDB(famDB({ joined: 'p3', goal: true })), init, day: T, state: { ...STATE, ...FULL, pendingHearts: [heart('p1', 'Riet', 'Goed bezig! 💪')] } });
      t.ok(await cardOpen(wp), 'the full card'); await sleep(500);
      await close(wp, 'card', sleep); await sleep(600);
      const first = await wp.evaluate(() => ({ chest: oldChestCoins(), told: Object.keys(S.joinTold || {}), paid: S.famGoalPaid, inv: S.invJoined || 0, gift: S.giftDay }));
      t.eq(first, { chest: 15, told: ['p3'], paid: '', inv: 1, gift: T }, 'after the first card: the gift is in and who joined is told; both chests wait', first);
      const coins1 = await wp.evaluate(() => S.coins);
      const seen = [];
      for (let day = 1; day <= 2; day++) {
        while (await open(wp)) { await wp.evaluate(() => closeModal()); await sleep(400); }
        await away(wp, 24 * 60, sleep);
        t.ok(await cardOpen(wp), `day ${day + 1}: the card`); await sleep(500);
        seen.push((await cardLook(wp)).rows);
        await close(wp, 'card', sleep); await sleep(600);
      }
      t.eq(seen, [['wbGift', 'wbChest', 'wbGoal', 'wb-news'], ['wbGift', 'wb-news']], 'the next card brings both chests, the one after it has nothing left of them', seen);
      const last = await wp.evaluate(() => ({ chest: oldChestCoins(), told: Object.keys(S.joinTold || {}), paid: S.famGoalPaid, inv: S.invJoined || 0 }));
      t.eq(last, { chest: 0, told: ['p3'], paid: LAST, inv: 1 }, 'all three are told and paid', last);
      const gifts = await wp.evaluate(() => S.coins) - coins1;
      t.ok(gifts >= 30 && gifts < 30 + 2 * 60, 'both chests paid once (15 each) beside two daily gifts', gifts);
      // news that lapses goes before a heart (the Checker, 24 Dec 2026: with a heart every day "Kees plays now" was never told and the goal chest never paid)
      t.eq(await wp.evaluate(() => [welcomeFit({ gift: true, hearts: ['', ''], chest: true, joined: true, goal: true }), welcomeFit({ gift: true, hearts: ['een lang bericht van meer dan twee regels'], chest: true, joined: false, goal: true })]),
        [{ gift: true, joined: true, goal: false, hearts: 0, chest: false }, { gift: true, joined: false, goal: true, hearts: 0, chest: true }], 'who joined and the goal chest get their room before hearts and the old chest');
      t.eq(wp.errors, [], 'no page errors');

      // hearts that had no room in the card come right after it, also when a present waits
      const hp = await t.phone({ db: new FakeDB(famDB({ joined: 'p3', goal: true })), init, day: T, state: { ...STATE, ...FULL, pendingGifts: [{ cat: 'tiles', id: 'tiles_dutch', from: 'Riet', coins: 0 }] } });
      t.ok(await cardOpen(hp), 'the card with a present waiting too'); await sleep(500);
      t.eq((await cardLook(hp)).more, false, 'the card has no line about the other two hearts');
      await close(hp, 'card', sleep);
      t.eq(await comes(hp, sleep), 'hearts', 'the hearts that had no room come right after it, before the present');
      t.ok(/Riet/.test(await hp.evaluate(() => document.querySelector('#modalBox').innerText)) && /Henk/.test(await hp.evaluate(() => document.querySelector('#modalBox').innerText)) && /Kees/.test(await hp.evaluate(() => document.querySelector('#modalBox').innerText)), 'all three of them');
      await close(hp, 'hearts', sleep); await sleep(1800);
      t.eq(await open(hp), '', 'the present waits for the next visit');
      await away(hp, 11, sleep);
      t.eq(await comes(hp, sleep), 'gift', 'the next visit: the present');
      t.eq(hp.errors, [], 'no page errors');

      // the rows work: a heart for the newcomer, the chest pays once with a tap
      const db = new FakeDB(famDB({ joined: 'p3', goal: true }));
      const p = await t.phone({ db, init, day: T, state: { ...STATE, wbDay: YESTERDAY, giftDay: T, circleCodes: { c1: 'KX7P2QRM' }, famGoalPaid: '' } });
      t.ok(await cardOpen(p), 'the card opens'); await sleep(400);
      await p.evaluate(() => { S.figSeen = S.figSeen.filter(id => id !== 'hand_welcome'); save(); });   // (the test's save has every piece as told already)
      t.eq((await cardLook(p)).rows, ['wb-heart.wb-joined', 'wbGoal', 'wb-news'], 'only these two rows and the news');
      await p.click('#wbGoal'); await sleep(300);
      t.eq([await p.evaluate(() => S.coins), await p.evaluate(() => document.querySelector('#wbGoal').innerText.replace(/\s+/g, ' ').trim())], [115, '🪙 +15 munten Samen gehaald!'], 'a tap opens the chest: +15, and the row says so');
      await p.evaluate(() => document.querySelector('#wbGoal').click()); await sleep(200);
      t.eq(await p.evaluate(() => S.coins), 115, 'a second tap pays nothing');
      await p.click('.wb-joined [data-back]'); await sleep(900);
      t.ok(Object.values(db.get('hearts/p3') || {}).length === 1 || await p.evaluate(() => sentToday('p3')), 'the heart button sends Kees a heart');
      t.eq(await p.evaluate(() => document.querySelector('.wb-joined [data-back]').textContent), '💛✓', 'and says so');
      await close(p, 'card', sleep); await sleep(1200);
      t.eq(await p.evaluate(() => [S.coins, S.famGoalPaid, S.joinTold.p3 > 0, S.invJoined]), [115, LAST, true, 1], 'closing the card pays nothing more; both are told');
      // the piece for the figure that the first newcomer brings is told by the clothes pop-up, not by the row
      t.eq(await comes(p, sleep), 'clothes', 'Welkomstbloemen: the clothes pop-up, as this visit\'s one');
      t.ok(/Welkomstbloemen/.test(await p.evaluate(() => document.querySelector('#modalBox').innerText)), 'it names the piece');
      await close(p, 'clothes', sleep);
      await p.reload(); await ready(p); await sleep(2500);
      t.eq([await open(p), await p.evaluate(() => S.coins)], ['', 115], 'the next start: neither again, no pop-up for them');

      // the card closed without a tap on the chest: the coins come anyway, once
      const q = await t.phone({ db: new FakeDB(famDB({ goal: true })), init, day: T, state: { ...STATE, wbDay: YESTERDAY, giftDay: T, famGoalPaid: '' } });
      t.ok(await cardOpen(q), 'the card opens'); await sleep(400);
      t.eq((await cardLook(q)).rows, ['wbGoal', 'wb-news'], 'the chest row');
      await close(q, 'card', sleep); await sleep(900);
      t.eq(await q.evaluate(() => [S.coins, S.famGoalPaid]), [115, LAST], 'closed untapped: +15');
      await q.reload(); await ready(q); await sleep(2000);
      t.eq([await open(q), await q.evaluate(() => S.coins)], ['', 115], 'and never again');

      // both wait for the next card: no pop-up on a day the card was already shown
      const w = await t.phone({ db: new FakeDB(famDB({ joined: 'p3', goal: true })), init, day: T, state: { ...STATE, circleCodes: { c1: 'KX7P2QRM' }, famGoalPaid: '' } });
      await ready(w); await sleep(2500);
      t.eq([await open(w), await w.evaluate(() => [S.coins, !!(S.joinTold || {}).p3, famGoalChestDue(), joinedNews().length])], ['', [100, false, true, 1]], 'the card showed today: both wait, untold and unpaid');
      t.eq([...p.errors, ...q.errors, ...w.errors], [], 'no page errors');
    },
  },
  {
    // the large green button after a win keeps its words on one line (24 Dec 2026: "Volgende: 🌻 level 14 ▶" stood on two lines after a
    // sunny level, because the style that spreads two lines evenly also let a one-line row break)
    // One size (the owner, 24 Dec 2026, on the win screens after a steep level, a sunny level and the daily puzzle: "Keep all 3 same size popup")
    name: 'fewer popups: the win screen is one size after a steep level, a sunny level and the daily puzzle, the large button one line and on one spot, 320 and 392 wide, nl and en',
    async run(t, { FakeDB, sleep, startLevel, startSun }) {
      for (const size of [[392, 785], [320, 568]]) for (const lang of ['nl', 'en']) {
        const p = await t.phone({ size, db: new FakeDB(famDB()), init, day: T, state: { ...STATE, wbDay: T, giftDay: T, lang } }), high = {}, sizes = {};
        for (const route of ['steep', 'sunny']) {
          await p.evaluate(() => { leaveModal(); S.sun.level = 13;
            // the pop-up's drawn height and where the foot of its large button stands on the phone, in px
            window.size = () => { const box = document.querySelector('#modalBox'), r = box.getBoundingClientRect(), b = document.querySelector('#wAgain, #modalBox .big-btn.want').getBoundingClientRect(); return { box: Math.round(r.height), foot: Math.round(b.bottom), fit: Number(box.style.getPropertyValue('--fit')) || 1, scale: popScale(box) }; }; });
          if (route === 'sunny') await startSun(p, 13); else await startLevel(p, 24);
          await p.waitForFunction(() => __mj.G && __mj.G.key && !document.querySelector('#buildMsg'), null, { timeout: 30000 }); await sleep(500);
          await p.evaluate(() => win()); await p.waitForSelector('#wNext', { timeout: 8000 }); await sleep(2600);
          const b = await p.evaluate(() => { const b = document.querySelector('#wNext b'), cs = getComputedStyle(b); return { text: b.textContent, lines: Math.round(b.offsetHeight / parseFloat(cs.lineHeight)), cut: b.scrollWidth > b.clientWidth + 1, high: document.querySelector('#wNext').offsetHeight, ...size() }; });
          t.eq([b.lines, b.cut], [1, false], `${size[0]} ${lang}, ${route}: "${b.text}" is one whole line`, b);
          high[route] = b.high; sizes[route] = [b.box, b.foot];
          // a phone or PC whose own emoji are drawn higher than ours (Windows: the button was 111, not 109) keeps the button's height:
          // here the sunflower's line is filled with a letter a third bigger, as such a font does
          const tall = await p.evaluate(() => { const s = document.querySelector('#wNext small'), i = document.createElement('span'); i.style.fontSize = '1.3em'; i.textContent = 'Å'; s.prepend(i); const h = document.querySelector('#wNext').offsetHeight; i.remove(); return h; });
          t.eq(tall, b.high, `${size[0]} ${lang}, ${route}: the button is as high with emoji that are drawn higher`, { tall, high: b.high });
          t.ok(Math.abs(b.fit - b.scale) < 0.002, `${size[0]} ${lang}, ${route}: drawn at the phone's full size`, b);
        }
        // the daily puzzle, without and with a line that PERFECT does not get (a helper used)
        for (const helped of [false, true]) {
          await p.evaluate(([day, helped]) => { leaveModal(); show('home'); localStorage.removeItem('omamj.cur'); __mj.startDaily(day); window.__helped = helped; }, [T, helped]);
          await p.waitForFunction(() => __mj.G && __mj.G.mode === 'daily' && !document.querySelector('#buildMsg'), null, { timeout: 30000 }); await sleep(700);
          await p.evaluate(() => { leaveModal(); if (window.__helped) __mj.G.usedHint = true; win(); }); await p.waitForSelector('#wAgain', { timeout: 8000 }); await sleep(2600);
          const d = await p.evaluate(() => ({ ...size(), perfect: !!document.querySelector('#wPerfect').textContent }));
          sizes[helped ? 'daily, no PERFECT' : 'daily'] = [d.box, d.foot];
          t.eq(d.perfect, !helped, `${size[0]} ${lang}: the daily puzzle ${helped ? 'with a helper has no' : 'has'} PERFECT`, d);
        }
        const all = Object.values(sizes);
        t.ok(all.every(s => Math.abs(s[0] - all[0][0]) <= 1 && Math.abs(s[1] - all[0][1]) <= 1), `${size[0]} ${lang}: every win screen is as high, the foot of its large button on one spot`, sizes);
        t.eq(high.sunny, high.steep, `${size[0]} ${lang}: the button is as high after a sunny level`, high);
        t.eq(p.errors, [], 'no page errors');
        await p.ctx.close();
      }
    },
  },
];
