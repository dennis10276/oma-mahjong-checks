/* Every pop-up fits on a phone: nothing has to be scrolled to reach a button (owner, 2026-12-07: "Every popup
   should fit on a phone. No scroll to get the full page"). Each pop-up is opened with a lot in it (a big family,
   long names and messages, every frame), in Dutch and English, on small and big phones. */
'use strict';

// the owner's app, the reference phone, a common small Android, iPhone in Safari, iPhone SE, the smallest
const { spills, arrangement, sameArrangement } = require('./lib');
// the same arrangement on every phone: each pop-up is compared with the owner's phone (the first size) on these
const SAME = [[392, 785], [320, 568], [320, 693], [338, 654], [360, 640], [360, 705], [360, 780], [375, 667], [375, 812], [390, 820], [412, 915], [430, 932]];
const SIZES = [[392, 785], [392, 730], [360, 640], [390, 664], [375, 560], [320, 568]];
const NAMES = ['Greta', 'Elisabeth-Marie', 'Rosita', 'Mrs. Dubbeldam', 'PIM', 'Blond', 'Topspeler', 'Tante Wilhelmina', 'Opa', 'Mama', 'Papa'];
const FAM = Object.fromEntries(NAMES.map((name, i) => ['pfam' + i, { name, avatar: '😊', frame: ['rainbow', 'crown', 'none'][i % 3], level: 18 + i * 9, points: 28080 + i, t: 1, wk: '2026-10-05', wkPts: 15000 - i * 900 }]));
const PLAYER = { winStreak: 4, level: 112, name: 'Topspeler', pid: 'test-popups', avatar: '🚀', coins: 900, stars: { 1: 3, 2: 3, 3: 2 }, wk: { id: '2026-10-05', pts: 5000 },
  seenSp: { gold: 1, gift: 1, joker: 1, joker2: 1, ice: 1, lock: 1, clock: 1, clockMoves: 1, trayPair: 1 } };
const LONG = 'Wat heb je dat goed gedaan vandaag, ik ben zo trots op jou! Kom je zondag weer koffie drinken met de hele familie? Dikke kus van ons allemaal hier.';

// name -> what opens it (runs in the game page, where every script shares one scope)
const POPUPS = {
  profile: () => askName(),
  'first name': () => { const n = S.name; S.name = ''; askName(); S.name = n; },
  settings: () => openSettings(),
  'the ✕ on a home button': () => HomeX.ask('btnCalendar'),
  'emoji picker': () => openEmojiPicker(),
  'how to play': () => showIntro(),
  'tile help menu': () => showLessonMenu(),
  'face-down tip': () => showDownTip(),
  tasks: () => openTasks(),
  chest: () => { ensureTasks().chest = false; openChest(); },
  'daily gift': () => { S.giftDay = ''; Ret.gift(); },
  // 2.02 the welcome card (features/welcome) with everything in it: gift, four hearts without words (those with words come on the page after it), six passed, last week
  'welcome card': () => { S.giftDay = ''; S.oldChest = null; S.daily = { '2026-10-06': 3, '2026-10-05': 3, '2026-10-04': 3 };
    S.pendingHearts = [1, 2, 3, 4].map(i => ({ from: 'pfam' + i, name: NAMES_[i], t: i, msg: '' }));
    S.passedNews = { by: onlineEntries('all').slice(0, 6), rank: 9 };
    S.lastWeek = { id: '2026-09-28', pts: 15000, v: 2 }; Rank.lastWeek = { id: '2026-09-28', ready: true, rows: onlineEntries('all') };
    openWelcome(); },
  // the same card on an ordinary day: two hearts, one who passed, the streak
  'welcome card, an ordinary day': () => { S.giftDay = ''; S.oldChest = null; S.daily = { '2026-10-06': 3, '2026-10-05': 3, '2026-10-04': 3 };
    S.pendingHearts = [{ from: 'pfam1', name: NAMES_[1], t: 1, msg: '' }, { from: 'pfam2', name: NAMES_[2], t: 2, msg: '' }];
    S.passedNews = { by: onlineEntries('all').slice(0, 1), rank: 4 }; S.lastWeek = null;
    openWelcome(); },
  // the same day with a chest of yesterday, earned and not opened: a row between the hearts and the tiles
  'welcome card, yesterday\'s chest': () => { S.giftDay = ''; S.daily = { '2026-10-06': 3, '2026-10-05': 3, '2026-10-04': 3 }; S.oldChest = { date: '2026-10-06', coins: 15 };
    S.pendingHearts = [{ from: 'pfam1', name: NAMES_[1], t: 1, msg: '' }, { from: 'pfam2', name: NAMES_[2], t: 2, msg: '' }];
    S.passedNews = { by: onlineEntries('all').slice(0, 1), rank: 4 }; S.lastWeek = null;
    openWelcome(); },
  // a week or more away: the short card (the gift, two hearts, a chest of last time, one main button)
  'welcome card, a week away': () => { S.giftDay = ''; S.wbDay = '2026-09-20'; S.oldChest = { date: '2026-09-20', coins: 15 };
    S.pendingHearts = [{ from: 'pfam1', name: NAMES_[1], t: 1, msg: LONG_ }, { from: 'pfam2', name: NAMES_[2], t: 2, msg: '' }];
    openWelcome(); },
  // 2.02 F the family news sheet (ranking/race.js): five items with the longest names
  'family news': () => { S.rkNews = [['daily'], ['level', { lv: 312 }], ['cup', { c: 'diamond' }], ['pass', { m: NAMES_[7] }], ['riser']].map(([k, more], i) => ({ d: todayKey(), k, id: 'pfam' + (i + 1), n: NAMES_[i + 1], t: 10 - i, ...(more || {}) })); openRaceNews(); },
  // and last week's Stijger beside the top three (the welcome card with everything in it, plus that line)
  'welcome card with Stijger': () => { S.giftDay = ''; S.oldChest = null; S.pendingHearts = [1, 2, 3].map(i => ({ from: 'pfam' + i, name: NAMES_[i], t: i, msg: '' }));
    S.lastWeek = { id: '2026-09-28', pts: 15000, v: 2, base: 1 }; Rank.lastWeek = { id: '2026-09-28', ready: true, rows: onlineEntries('all') };
    openWelcome(); },
  // no heart in it (hearts with words come after the card): the news lies right under the gift
  'welcome card, no hearts': () => { S.giftDay = ''; S.oldChest = null; S.pendingHearts = []; S.passedNews = null; S.lastWeek = null; S.daily = { '2026-10-06': 3, '2026-10-05': 3, '2026-10-04': 3 }; openWelcome(); },
  'tools unlocked': () => showToolsUnlock(() => {}),
  'one prize': () => showTrophies(TROPHIES.slice(0, 1), () => {}),
  'six prizes': () => showTrophies(TROPHIES.slice(0, 6), () => {}),
  'the steps of a prize row (the longest: Levels)': () => openPrizeRow(PRIZE_ROWS[0]),
  'perfect plaque': () => Perfect.open({ name: 'Elisabeth-Marie', level: 113 }),
  'passed by one': () => { S.passedNews = { by: onlineEntries('all').slice(0, 1), rank: 4 }; showPassed(); },
  'passed by one with a figure': () => { S.passedNews = { by: onlineEntries('all').slice(0, 1).map(e => ({ ...e, fig: '1491234524', title: 'ttl_cookie' })), rank: 4 }; showPassed(); },
  'passed by six': () => { S.passedNews = { by: onlineEntries('all').slice(0, 6), rank: 9 }; showPassed(); },
  // with the one-tap "Zeg het me meteen" (Android app, seintjes not on yet; retention/remind.js remindEasyOn)
  'passed by six, seintjes button': () => { window.Android = { remindSupported: () => true, remindAllowed: () => false }; S.passedNews = { by: onlineEntries('all').slice(0, 6), rank: 9 }; showPassed(); delete window.Android; },
  'send a heart': () => sendHeart('pfam1', 'Elisabeth-Marie', null),
  'heart sent': () => showHeartSent('Elisabeth-Marie'),
  'heart received': () => HeartWindow.show([{ from: 'pfam1', name: 'Elisabeth-Marie', t: 1, msg: LONG }], () => {}),
  'three hearts received': () => HeartWindow.show([1, 2, 3].map(i => ({ from: 'pfam' + i, name: NAMES_[i], t: i, msg: LONG_ })), () => {}),
  'postcard received': () => HeartWindow.show([{ from: 'pfam1', name: 'Elisabeth-Marie', t: 1, msg: LONG_, pc: paidPostcards()[0].id }], () => {}),
  'postcard confirm': () => confirmPostcard('pfam1', 'Elisabeth-Marie', paidPostcards()[0].id, LONG_, () => {}, () => {}),
  'postcard family list': () => postcardPicker(paidPostcards()[0].id),
  'gift family list': () => giftPicker('frame', SHOP_CATALOG.frame.find(x => ShopEconomy.canGiftShopItem('frame', x.id)).id),
  // (a gift from a family member, on home: wrapped, a new thing, something I had)
  'gift from the family': () => { S.pendingGifts = [{ cat: 'tiles', id: 'tiles_dutch', from: 'Elisabeth-Marie', coins: 0 }]; showNextGift(); },
  'gift unwrapped': () => { S.pendingGifts = [{ cat: 'tiles', id: 'tiles_dutch', from: 'Elisabeth-Marie', coins: 0 }]; showNextGift(); document.querySelector('#sgOpen').click(); },
  'gift I had already': () => { S.pendingGifts = [{ cat: 'frame', id: SHOP_CATALOG.frame.find(x => x.price).id, from: 'Elisabeth-Marie', coins: 240 }]; showNextGift(); document.querySelector('#sgOpen').click(); },
  'buy tiles': () => buyPopup('tiles', SHOP_CATALOG.tiles.find(x => x.price).id),
  'buy a background': () => buyPopup('bg', SHOP_CATALOG.bg.find(x => x.price).id),
  'buy a frame': () => buyPopup('frame', SHOP_CATALOG.frame.find(x => x.price).id),
  'restore code': () => askRestore(),
  'moving (browser)': () => Move.oldScreen('K7M2QXAB', false),
  'to the iPhone app (offer)': () => { RULES.app.iosStore = 'https://apps.apple.com/app/id0'; S.level = 40; drawAppOffer(); $('#apMove b').textContent = tx('apMove'); $('#apCode').innerHTML = tx('apCode', 'K7M2QXAB', '15:40'); },
  'to the iPhone app (done)': () => appOfferDone(),
  'iPhone app: did you play before?': () => askInApp(),
  'restore found': () => confirmRestore({ name: 'Elisabeth-Marie', avatar: '🌷', level: 99, stars: {}, daily: {} }, 'ABC123'),
  climb: () => showClimb(3000, 30000, () => {}, 'week'),
  'film how to play': () => playIntroFilm('start'),
  'lesson ice': () => playLesson('ice'),
  'lesson lock': () => playLesson('lock'),
  'lesson joker': () => playLesson('joker'),
  'lesson gold': () => playLesson('gold'),
  'lesson clock': () => playLesson('clock'),
  'first lesson': () => playLesson('start', { required: true }),   // (the new player's own: skip and the language under it)
  'first lesson, the sentence at the tiles': () => playLesson('start', { required: true, tip: 'top' }),   // (the second look: LESSON_TIP)
  'first lesson 2, the sentence at the tiles': () => playLesson('start', { required: true, tip: 'top', from: 1 }),
  'first lesson 3, the sentence at the tiles': () => playLesson('start', { required: true, tip: 'top', from: 2 }),
  'first lesson 2': () => playLesson('start', { required: true, from: 1 }),
  'first lesson 3': () => playLesson('start', { required: true, from: 2 }),
  'lesson pair': () => playLesson('trayPair'),
  'helper used up': () => helperOut('peek', true),
  'helper question': () => askHelper('undo'),
  'start over': () => document.querySelector('#btnRestart').onclick(),
  'can still win': () => { const was = [CoachReading.way, Age.senior, RULES.still.from, G.o], i = G.tiles.findIndex((x, k) => G.alive[k] && canTake(k)); Board.own('help').stillAsk = 1; Age.senior = () => true; RULES.still.from = 0; G.o = { ...G.o, sun: true, key: 'Z20' }; CoachReading.way = () => ({ path: [i], mate: -1, lost: 1, ways: [{ path: [i], mate: -1 }] }); try { CoachDeciding.stillRestart(); } finally { [CoachReading.way, Age.senior, RULES.still.from, G.o] = was; } },
  'can still win, first time': () => { const was = [CoachReading.way, Age.senior, RULES.still.from, G.o], i = G.tiles.findIndex((x, k) => G.alive[k] && canTake(k)); const mark = Player.markOf; Player.markOf = () => 'oma'; Board.own('help').stillAsk = 0; Age.senior = () => true; RULES.still.from = 0; G.o = { ...G.o, sun: true, key: 'Z20' }; CoachReading.way = () => ({ path: [i], mate: -1, lost: 1, ways: [{ path: [i], mate: -1 }] }); try { CoachDeciding.stillRestart(); } finally { [CoachReading.way, Age.senior, RULES.still.from, G.o] = was; Player.markOf = mark; } },
  // (70+, second loss on the steep route: retention/back_to_sunny.js; high level numbers, the longest line on top)
  'back to sunny': () => { const was = [S.oma70, S.steepTry, S.sun, G.o.sun]; S.oma70 = true; S.steepTry = { n: 2 }; S.sun = { ...S.sun, level: 1242 }; G.o.sun = false; try { Ret.sunny(tx('lossBlocked'), null); } finally { [S.oma70, S.steepTry, S.sun, G.o.sun] = was; } },
  'tray full': () => gameOver(),
  // 2.02 (features/loss/loss.js): the fullest loss pop-ups: on the steep route her best and both ways out, on the sunny
  // route her best and the Terug she has (the helper at the 5th loss is sunny-only)
  'tray full, fifth loss': () => { S.fails[G.key] = 4; S.undoStock = 2; delete S.lossGift; S.best = { [G.key]: 0.5 }; S.daily = {}; gameOver(); },
  // circles (features/circles/screen.js): a full circle on screen, a long circle name
  // (the family fixtures below keep the saved ranking list of pfam0.. as the family's own list: omamj.lbc = 'c1', circles/screen.js)
  'my circles': () => { RULES.circles.on = true; Fam.set({ list: { c1: { name: 'Familie van Elisabeth-Marie', owner: S.pid, kind: 'extra', cap: 10, n: 9, t: 1, trial: { start: Date.now() }, members: { [S.pid]: { name: S.name } } } }, f: { count: 241, of: 0 } }); S.circleCur = 'c1'; localStorage.setItem('omamj.lbc', 'c1'); openCircles(); },
  // a place among the first 250 that is not used yet: the family screen says what it gives (it was the pop-up "Jij bent speler N!"), with the +2 places for the family that invited me
  'my circles, a place among the first 250 to use': () => { RULES.circles.on = true; S.invitedBy = { c1: 'Elisabeth-Marie' };
    Fam.set({ list: { c1: { name: 'Familie van Elisabeth-Marie', owner: 'pfam1', kind: 'extra', cap: 10, n: 9, t: 1, members: { [S.pid]: { name: S.name, via: 'KX7P2QRM', t: 1 }, pfam1: { name: 'Elisabeth-Marie' } } } }, f: { count: 241, of: 242, free: '' } }); S.circleCur = 'c1'; localStorage.setItem('omamj.lbc', 'c1'); openCircles(); },
  'new circle': () => { RULES.circles.on = true; RULES.circles.extraBeforePass = true; startCircle(); },
  // the line under a refused name or message (core/words.js)
  'name refused': () => { askName(); REFUSED_('#nmErr', 'nameNotOk'); },
  'family name refused': () => { RULES.circles.on = true; RULES.circles.extraBeforePass = true; startCircle(); REFUSED_('#ciErr', 'nameNotOk'); },
  'message refused': () => { sendHeart('pfam1', 'Elisabeth-Marie', null); REFUSED_('#hmError', 'msgNotOk'); },
  'family pass soon': () => familyPass.offer(),
  // the pass screen (features/paying/pass.js): a long circle name, a pass that runs out soon, the website note (browser)
  'family pass': () => { RULES.circles.on = true; RULES.circles.pass = true; const c = { name: 'Familie van Elisabeth-Marie', owner: S.pid, kind: 'extra', cap: 10, n: 9, t: 1, pass: { until: Date.now() + 20 * 864e5 }, members: { [S.pid]: { name: S.name } } }; Fam.set({ list: { c1: c }, f: {} }); familyPass.offer('c1', c); },
  'enter a code': () => askInviteCode(),
  // 2.02 H the card behind a tap on a ranking row (ranking/card.js): a long name, a figure, PERFECT, everything on it
  'a ranking card': () => { const lb = JSON.parse(localStorage.getItem('omamj.lb')); lb.forEach(e => { e.fig = '1491234524'; e.perfect = true; e.title = 'ttl_cookie'; e.avatar = '🦄'; e.daily = todayKey(); e.dPts = todayKey() + ':55'; e.online = Date.now(); }); localStorage.setItem('omamj.lb', JSON.stringify(lb)); S.heartsOut = { pfam1: { t: Date.now(), seen: Date.now() } }; openRankCard('pfam1'); },
  'a ranking card of someone above': () => { S.wk = { ...S.wk, pts: 10 }; openRankCard('pfam0'); },
  'my own card': () => { S.daily = { [todayKey()]: 3 }; S.dailyAt = {}; S.figOn = true; S.fig = { base: 'w30', hat: 'curlers' }; openRankCard(S.pid); },
  'a ranking card in a circle': () => { RULES.circles.on = true; Fam.set({ list: { c1: { name: 'Familie', owner: S.pid, kind: 'founder', n: 2, members: {} } }, f: {} }); S.circleCur = 'c1'; localStorage.setItem('omamj.lbc', 'c1'); openRankCard('pfam1'); },
  'a figure in a circle': () => { const lb = JSON.parse(localStorage.getItem('omamj.lb')); lb.forEach(e => { e.fig = '1000000000'; }); localStorage.setItem('omamj.lb', JSON.stringify(lb)); RULES.circles.on = true; Fam.set({ list: { c1: { name: 'Familie', owner: S.pid, kind: 'founder', n: 2, members: {} } }, f: {} }); S.circleCur = 'c1'; localStorage.setItem('omamj.lbc', 'c1'); openPlayer('pfam1'); },
  'a player in a circle': () => { RULES.circles.on = true; Fam.set({ list: { c1: { name: 'Familie', owner: S.pid, kind: 'founder', n: 2, members: {} } }, f: {} }); S.circleCur = 'c1'; localStorage.setItem('omamj.lbc', 'c1'); openPlayer('pfam1'); },
  'block a player': () => confirmBlock('pfam1', 'Elisabeth-Marie'),
  'report a player': () => openReport('pfam1', 'Elisabeth-Marie', LONG),
  'report a player with a long name': () => openReport('pfam1', 'Wilhelmina-Elisabeth', LONG),   // (22 Dec 2026: the heading broke differently per phone)
  // 🌐 Iedereen (2026-12-22, everyone is in it): a stranger's small card, with and without a figure, and Melden from there
  'a stranger in the list of everyone': () => { RULES.circles.on = true; localStorage.setItem('omamj.lbw', JSON.stringify([{ id: 'pfar', name: 'Wilhelmina-Elisabeth van O', avatar: '🦄', level: 412, points: 5, fig: '1491234524', sun: true }])); openFarCard('pfar'); },
  'a stranger without a figure': () => { RULES.circles.on = true; localStorage.setItem('omamj.lbw', JSON.stringify([{ id: 'pfar', name: 'Wilhelmina-Elisabeth van O', avatar: '🦄', level: 412, points: 5 }])); openFarCard('pfar'); },
  'report a stranger': () => openReport('pfar', 'Wilhelmina-Elisabeth', '', { name: 'Wilhelmina-Elisabeth', avatar: '🦄' }),   // (a name of 20 letters, the most the name box takes)
  'terms of use': () => { RULES.circles.on = true; S.termsOk = 0; needTerms(() => {}); },
  'take someone out of the family': () => confirmRemove('pfam1', 'Elisabeth-Marie', 'c1', {}),
  'invite for a full family': () => openFullFamily('c1', { name: 'Familie van Elisabeth-Marie', kind: 'founder', cap: 8, n: 8, members: {} }),
  'leave a circle': () => confirmLeave('c1', { name: 'Familie van Elisabeth-Marie' }),
  'delete my data': () => confirmDeleteData(),
  'delete my data: requested (settings)': () => { RULES.circles.on = true; S.delAsked = Date.now(); openSettings(); },
  // the iPhone app (paying/pass_apple.js, player/account.js): the pass with "Restore purchases", the login with Apple and Google
  'family pass on iPhone': () => { const n = () => {}; window.Ios = { passBuy: n, passOwned: n, passConnect: n, appleSignIn: n, googleSignIn: n }; RULES.apple = { pay: true, login: true, googleClient: 'x' }; RULES.circles.on = true; RULES.circles.pass = true;
    Fam.countKnown = true; appleInfo = { ready: true, prices: { familiepas_plus: '€ 19,99', familiepas_jaar: '€ 19,99' } }; const c = { name: 'Familie van Elisabeth-Marie', owner: S.pid, kind: 'extra', cap: 8, n: 9, t: 1, pass: { until: Date.now() + 20 * 864e5 }, members: {} };
    Fam.set({ list: { c1: c }, f: { count: 200 } }); passOpen = 'c1'; passScreen('c1', c, tx('passOnOther', c.name)); delete window.Ios; },
  'login on iPhone': () => { const n = () => {}; window.Ios = { appleSignIn: n, googleSignIn: n }; RULES.apple = { pay: true, login: true, googleClient: 'x' }; askLogin(); delete window.Ios; },
  'settings on iPhone': () => { const n = () => {}; window.Ios = { passBuy: n, passOwned: n, appleSignIn: n, googleSignIn: n }; RULES.apple = { pay: true, login: true, googleClient: 'x' }; RULES.circles.on = true; RULES.circles.pass = true; openSettings(); delete window.Ios; },
  'google login': () => askGoogle(null, false),
  'google login needed': () => askGoogle(null, true),
  // families that grow (circles/invite.js, contact/challenge.js, 19 Dec 2026)
  // the fullest card since 24 Dec 2026: the gift, a heart (one less, so it fits), yesterday's chest, who joined through my invite, the chest of the
  // family's week goal, the tiles (the two rows took the place of two pop-ups)
  'welcome card, who joined and the week goal chest': () => { S.giftDay = ''; S.daily = { '2026-10-06': 3, '2026-10-05': 3, '2026-10-04': 3 }; S.oldChest = { date: '2026-10-06', coins: 15 };
    S.pendingHearts = [1, 2, 3].map(i => ({ from: 'pfam' + i, name: NAMES_[i], t: i, msg: LONG_ }));
    RULES.circles.on = true; delete S.invJoined; S.joinTold = {}; S.circleCodes = { c1: 'KX7P2QRM' }; S.famGoalPaid = '';
    Fam.set({ list: { c1: { name: 'Familie van Elisabeth-Marie', owner: S.pid, kind: 'founder', cap: 8, n: 2, t: 1, members: { [S.pid]: { name: S.name }, pfam1: { name: 'Elisabeth-Marie', t: Date.now(), via: 'KX7P2QRM' } } } }, f: {} });
    const f = lastWeekGoal; lastWeekGoal = () => ({ cid: 'c1', name: 'Familie van Elisabeth-Marie', week: '2026-09-28' }); openWelcome(); lastWeekGoal = f; },
  'challenge results': () => { S.chalSent = { KX7P2QRM: { lv: 160, s: 161, t: Date.now(), seen: {} } }; chalNews = [[1, 95], [2, 200], [3, 140], [4, 300]].map(([i, s]) => ({ code: 'KX7P2QRM', pid: 'pfam' + i, n: NAMES_[i], s, t: Date.now() - i * 864e5, lv: 160, mine: 161 })); showChalNews(); },
  'challenge whom': () => { RULES.circles.on = true; Fam.set({ list: { c1: { name: 'Familie', owner: S.pid, kind: 'founder', cap: 20, n: 13, t: 1, members: Object.fromEntries([[S.pid, { name: S.name }], ...Array.from({ length: 12 }, (_, i) => ['pfam' + i, { name: 'Elisabeth-Marie', avatar: '🌷', t: i }])]) } }, f: { count: 0, of: 0, free: '' } }); chalPick({ lv: 160, z: 1, b: (G && G.b0) || { t: [[0, 0, 0], [1, 0, 0]], f: [1, 1] }, s: 161 }); },
  'challenge played back': () => { S.chalGot = { KX7P2QRM: { pid: 'pfam1', n: NAMES_[1], lv: 160, z: 1, s: 95, seen: 161, t: Date.now() } }; chalNews = [{ code: 'KX7P2QRM', pid: 'pfam1', n: NAMES_[1], s: 80, t: Date.now(), lv: 160, z: 1, mine: 95, got: 1 }]; showChalNews(); },
  'challenge offer': () => chalOffer({ code: 'KX7P2QRM', by: 'pfam1', bn: NAMES_[1], lv: 160, z: 1, s: 161 }),
  'challenges that wait': () => { S.chalWait = Object.fromEntries([1, 2, 3].map(i => ['KX7P2QR' + i, { pid: 'pfam' + i, n: NAMES_[i], lv: 160, z: i % 2, s: 95 + i, t: Date.now() }])); show('home'); $('#btnChalWait').click(); },
  'challenge won': () => { const g = G; S.chalDone = { KX7P2QRM: 1 }; G = { ...(g || {}), mode: 'chal', level: 160, elapsed: 95, chal: { code: 'KX7P2QRM', by: 'pfam1', bn: NAMES_[1], lv: 160, z: 1, s: 161 } }; chalWin(); G = g; },
  // test levels (tryout/tryout.js)
  'test levels': () => { S.cfg = { tryout: 'm1,m2,m3', tryoutId: 1 }; S.tryout = null; openTryout(); S.cfg = {}; },
  'test levels, one told': () => { S.cfg = { tryout: 'm1,m2,m3', tryoutId: 1 }; S.tryout = { id: 1, at: {}, res: {}, done: { m1: 1 } }; openTryout(true); S.cfg = {}; },
  'test levels, tried and not told': () => { S.cfg = { tryout: 'm1,m2,m3', tryoutId: 1 }; S.tryout = { id: 1, at: { m1: 1 }, res: {}, done: {} }; openTryout(); S.cfg = {}; },
  'test levels, all told': () => { S.cfg = {}; openTryout(true); },
  'test level: what did you think': () => openTryRate({ id: 'm1', rid: 1, n: 1 }),
  'test level: an answer missing': () => { openTryRate({ id: 'm1', rid: 1, n: 1 }); document.querySelector('.try-star').click(); document.querySelector('#tySend').click(); },
  'test level lost': () => { const g = G; G = { ...G, mode: 'chal', test: { id: 'm1', rid: 1, n: 1 } }; tryEnd('tray'); G = g; },
  'challenge lost': () => { const m = G.mode; G.mode = 'chal'; chalLost('clock'); G.mode = m; G.logged = false; },
  // the figure (features/figure/news.js): a piece with the longest name, three at once, and the one catch-up pop-up with everything
  'figure: a new piece': () => showFigNews([findCatalogItem('fig', 'hat_sunpin')], () => {}),
  'figure: the gift for an invited friend': () => { S.invitedBy = { c1: NAMES_[1] }; RULES.friendGift.on = true; RULES.friendGift.coins = 100; showFigNews([findCatalogItem('fig', 'hat_friend')], () => {}); },
  'figure: four new pieces': () => showFigNews(['hat_flamecrown', 'outfit_flame', 'back_dragonwings', 'pet_dragon'].map(id => findCatalogItem('fig', id)), () => {}),   // (four at once, e.g. after a restore)
  'figure: all I earned before': () => showFigNews(SHOP_CATALOG.fig.filter(it => it.earnOnly), () => {}),
  // the clock on the level (features/clock/clock.js): a level with a clock, the ring message with the Grit flower
  'clock start card': () => { __mj.startLevel(92); CoachNew.clockCard(true); },
  'clock rang': () => { __mj.startLevel(92); ringSheet({ petals: 3 }); },
  // one tile left that only the joker could match (levels 350, 400), with both ways out
  'one tile left': () => { S.fails[G.key] = 4; delete S.lossGift; S.daily = {}; G.tray = [0]; G.blocked = 'lone'; gameOver(); },
  'clock rang, fifth loss': () => { __mj.startLevel(92); S.fails.L92 = 5; S.undoStock = 0; delete S.lossGift; S.daily = {}; Board.own('loss').last = { pct: 74, prev: 81, record: false, n: 5 }; ringSheet({ petals: 3 }); },
  // (31 Dec 2026: a really big retry and a small Menu, features/loss/loss.js)
  'daily lost': () => { __mj.startDaily('2026-06-15'); gameOver(); },
  'calm clock offer': () => { __mj.startLevel(92); calmOffer(null); },
  'age question': () => Age.ask(),
  'settings with oma': () => { S.oma70 = true; S.gp = 'oma'; openSettings(); S.oma70 = false; delete S.gp; },
  // reminders (features/retention/remind.js, 2.02): the question after a daily win, Settings with every reminder row (a fake Android bridge)
  'reminder question': () => { window.Android = { remindSupported: () => true }; Ret.ask(); delete window.Android; },
  // (the third and last time, about the streak; and the step to the phone's settings after a yes)
  'reminder question, last time': () => { window.Android = { remindSupported: () => true }; S.remind = { asked: true, asks: 2, askDay: '2026-01-01' }; Ret.ask(); delete window.Android; delete S.remind; },
  'reminder step': () => { window.Android = { remindSupported: () => true }; Ret.step(); delete window.Android; },
  'settings with reminders': () => { window.Android = { remindSupported: () => true }; openSettings(); delete window.Android; },
  'reminder settings': () => { window.Android = { remindSupported: () => true, remindAllowed: () => false, remindSet() {}, remindClear() {} }; S.remind = { asked: true, on: true, daily: true, week: true }; Ret.settings(); delete window.Android; delete S.remind; },
  'calm clock back': () => { __mj.startLevel(92); S.calm = true; S.calmWins = 12; G.clock.calm = 1; calmNudge(); S.calm = false; S.calmWins = 0; },
  // (last: it leaves a sunny level on the screen)
  'tray full, fifth loss on the sunny route': () => { __mj.startSun(1); S.fails[G.key] = 4; S.undoStock = 2; delete S.lossGift; S.best = { [G.key]: 0.5 }; gameOver(); },
};
{ const last = 'tray full, fifth loss on the sunny route', f = POPUPS[last]; delete POPUPS[last]; POPUPS[last] = f; }   // (that one stays last)
const IN_LEVEL = ['challenge lost', 'test level lost', 'helper used up', 'helper question', 'start over', 'can still win', 'can still win, first time', 'back to sunny', 'tray full', 'tray full, fifth loss', 'one tile left', 'clock start card', 'clock rang', 'clock rang, fifth loss', 'daily lost', 'calm clock offer', 'calm clock back', 'tray full, fifth loss on the sunny route'];   // these belong to the game screen
// SHOTS=<folder>: a still of every pop-up, in the sunflower tiles on the sunflower field (what the owner looks at)
const STILL = process.env.SHOTS ? { theme: 'sunflower', bg: 'sunfield' } : {};
const WAIT = { climb: 4500, 'tray full': 600, 'daily lost': 600, 'tray full, fifth loss': 600, 'one tile left': 600, 'tray full, fifth loss on the sunny route': 900 };

// what does not fit: everything that scrolls in the pop-up, and what sticks out of the screen
const look = p => p.evaluate(() => {
  const box = document.querySelector('#modalBox');
  if (document.querySelector('#modal').classList.contains('hidden')) return { closed: true };
  const r = box.getBoundingClientRect(), off = [];
  for (const el of [box, ...box.querySelectorAll('*')]) {
    if (el.matches('textarea, input, .fam-scroll')) continue;   // (the win screen's family box scrolls on purpose, to the other places: the owner, 24 Dec 2026)
    if (/auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) off.push(`${el.id || el.className} scrolls ${el.scrollHeight - el.clientHeight}px`);
  }
  if (r.top < -0.5 || r.bottom > innerHeight + 0.5) off.push(`sticks out ${Math.round(r.top)}..${Math.round(r.bottom)} of ${innerHeight}`);
  if (box.scrollWidth > box.clientWidth + 1) off.push(`too wide ${box.scrollWidth - box.clientWidth}px`);
  const b = [...box.querySelectorAll('button')].filter(x => !x.closest('.fam-scroll')).map(x => x.getBoundingClientRect()).filter(x => x.width);   // (not the hearts in rows a scroll away)
  if (b.some(x => x.bottom > r.bottom + 0.5 || x.left < r.left - 0.5 || x.right > r.right + 0.5)) off.push('a button is cut off');
  // every button is at least 44 px high as drawn, or has a tap area of 44 px (style.css "the small buttons join the family";
  // the welcome card's small heart buttons included: they keep their size and get the tap area).
  // One exception, the owner's own choice (31 Dec 2026): Menu on the lost daily puzzle is very small, so that nobody presses it by accident
  // (t_daily_retry.js guards its size and its place)
  const tap = x => Math.max(x.offsetHeight, ...['::after', '::before'].map(ps => { const c = getComputedStyle(x, ps); return c.content !== 'none' && c.position === 'absolute' ? parseFloat(c.height) || 0 : 0; }));
  const low = [...box.querySelectorAll('button')].filter(x => x.checkVisibility() && x.offsetHeight && !x.matches('.daily-lost #sMenu') && tap(x) < 43.5);
  if (low.length) off.push('low button: ' + [...new Set(low.map(x => `${x.id || x.className || x.textContent.trim().slice(0, 12)} ${Math.round(tap(x))}px`))].join(', '));
  return { off, fit: +(box.style.getPropertyValue('--fit') || 1), h: Math.round(r.height) };
});

// what the openers above use in the game page (t_rows.js and t_text_gap.js open the same list with the same help)
const fill = p => p.evaluate(([n, l]) => { window.NAMES_ = n; window.LONG_ = l; window.REFUSED_ = (id, key) => { const e = document.querySelector(id); e.textContent = tx(key); e.hidden = false; fitModal(); }; }, [NAMES, LONG]);

async function eachPopup(t, sleep, FakeDB, size, lang, names = Object.keys(POPUPS), same = false, before = null) {
  const p = await t.phone({ state: { ...PLAYER, lang, ...STILL }, db: new FakeDB({ scores: FAM }), size, scale: process.env.SHOTS ? 2 : 1 });
  await p.addStyleTag({ content: '#modalBox, #modalBox * { animation: none !important; transition: none !important; }' });
  await fill(p);
  if (before) await before(p);   // (t_long_words.js: the same pop-ups with longer words)
  await p.evaluate(() => fetchOnline());
  const out = {};
  for (const name of names.sort((a, b) => IN_LEVEL.includes(a) - IN_LEVEL.includes(b))) {
    await p.evaluate(() => { leaveModal(); RULES.hearts.write = { waitMs: 0, letterMs: 0, maxMs: 0 }; RULES.hearts.arrive = { flyMs: 0, landMs: 0, growMs: 0 }; if (introRun) stopIntroFilm(); });
    if (IN_LEVEL.includes(name) && await p.evaluate(() => curScreen !== 'game')) { await p.evaluate(() => { __mj.startLevel(20); }); await p.waitForFunction(() => __mj.G && __mj.G.key === 'L20'); await sleep(600); }
    await p.evaluate(`const LONG = LONG_; (${POPUPS[name]})()`);
    await sleep(WAIT[name] || 120);
    out[name] = await look(p);
    if (!out[name].closed) out[name].off.push(...await spills(p));   // no text runs out of its own box (lib.js)
    if (same && !out[name].closed) {   // the same pop-up on the other phone sizes
      out[name].diff = [];
      // (a pop-up too tall for a phone gets the tight look there or is made smaller and wider inside, so it stays readable: the tests above)
      const fits = () => p.evaluate(() => { const b = document.querySelector('#modalBox'); return (!drawnAlike(b) || Math.abs(+(b.style.getPropertyValue('--fit') || 1) - popScale(b)) < 0.002) && (b.classList.contains('snug') ? 'tight' : 'full'); });
      const look0 = await fits(), ref = look0 && await arrangement(p);
      for (const [w, h] of ref ? SAME.slice(1) : []) { await p.setViewportSize({ width: w, height: h }); await sleep(60); if (await fits() === look0) out[name].diff.push(...sameArrangement(ref, await arrangement(p)).map(d => `${w}x${h} ${d}`)); else out[name].small = (out[name].small || 0) + 1; }
      await p.setViewportSize({ width: size[0], height: size[1] }); await sleep(60);
    }
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${size.join('x')}-${lang}-${name.replace(/[^\w()]+/g, '-')}.png` });
  }
  await p.ctx.close();
  return out;
}

module.exports = SIZES.flatMap(size => ['nl', 'en'].map(lang => ({
  name: `popups: every pop-up fits without scrolling, ${size.join('x')} ${lang}`,
  async run(t, { FakeDB, sleep }) {
    const all = await eachPopup(t, sleep, FakeDB, size, lang);
    for (const [name, r] of Object.entries(all)) {
      if (process.env.SHOW) console.log('   ', size.join('x'), lang, name.padEnd(24), r.closed ? 'NOT OPEN' : `h ${r.h} fit ${r.fit} ${r.off.join('; ')}`);
      t.ok(!r.closed, `${name}: opens`);
      if (!r.closed) t.eq(r.off, [], name);
      if (!r.closed) t.ok(r.fit >= 0.6, `${name}: still big enough to read`, r.fit);
    }
    for (const name of size[1] >= 730 ? ['profile', 'settings', 'how to play'] : []) t.eq(all[name].fit, 1, `${name}: full size on a normal phone`);
  },
}))).concat(['nl', 'en'].map(lang => ({
  name: `popups: every pop-up has the same arrangement on every phone as on the owner's phone, ${lang}`,
  async run(t, { FakeDB, sleep }) {
    const all = await eachPopup(t, sleep, FakeDB, SAME[0], lang, Object.keys(POPUPS), true);
    for (const [name, r] of Object.entries(all)) if (!r.closed) t.eq(r.diff, [], name);
    if (process.env.SHOW) for (const [name, r] of Object.entries(all)) if (r.small) console.log('   ', lang, name.padEnd(28), 'too tall, made smaller on', r.small, 'of', SAME.length - 1, 'phones');
  },
}))).concat([
  {
    name: 'popups: the caption of a film that fades in does not count as another arrangement',
    async run(t, { sleep }) {
      const p = await t.phone({ state: PLAYER, size: [392, 785] });
      await p.evaluate(() => { playIntroFilm('start'); introRun.timers.forEach(clearTimeout); });
      await p.waitForSelector('#modalBox .intro-stage'); await sleep(400);   // the pop-up itself has come up
      const caps = on => p.evaluate(o => { for (const c of document.querySelectorAll('.intro-cap')) { c.style.transition = 'none'; c.classList.toggle('on', o); } }, on);
      await caps(false); const off = await arrangement(p);
      await caps(true);
      t.ok(Object.keys(off).some(k => k.includes('intro-stage')), 'the film is looked at', off);
      t.eq(sameArrangement(off, await arrangement(p)), [], 'with and without the caption');
    },
  },
  {
    name: 'popups: the profile shows 12 frames in two rows, with the name of the one you tap',
    async run(t) {
      const p = await t.phone({ state: { ...PLAYER, stats: { hearts: 3 } }, size: [392, 785] });
      await p.evaluate(() => askName());
      t.eq(await p.evaluate(() => new Set([...document.querySelectorAll('.frm')].map(b => Math.round(b.getBoundingClientRect().top))).size), 2, 'two rows');
      await p.locator('.frm[data-f="heart"]').click();
      t.eq(await p.locator('#frNote').textContent(), 'Hartjes', 'a frame you have: its name');
      await p.locator('.frm[data-f="crown"]').click();
      t.eq(await p.locator('#frNote').textContent(), '🔒 Kroon: win een week', 'a locked frame: how to get it');
      t.eq(await p.evaluate(() => document.querySelector('.frm.on').dataset.f), 'heart', 'and it is not put on');
      await p.locator('#nmOk').click();
      t.eq(await p.evaluate(() => S.frame), 'heart', 'the frame is saved');
    },
  },
  {
    name: 'popups: grows along with its text, and keeps its size while the keyboard is open',
    async run(t, { sleep }) {
      const p = await t.phone({ state: PLAYER, size: [360, 640] });
      await p.evaluate(() => { askHelper('peek'); document.querySelector('#modalBox p').innerHTML = 'Een lange uitleg. '.repeat(60); });
      await sleep(100);
      t.eq((await look(p)).off, [], 'a text that gets longer later still fits');
      await p.evaluate(() => { closeModal(); askName(); document.querySelector('#nmIn').focus(); });
      const was = await p.evaluate(() => [$('#modalBox').className, $('#modalBox').style.getPropertyValue('--fit')]);
      await p.setViewportSize({ width: 360, height: 340 }); await sleep(150);   // the keyboard comes up
      t.eq(await p.evaluate(() => [$('#modalBox').className, $('#modalBox').style.getPropertyValue('--fit')]), was, 'same size with the keyboard open');
      await p.setViewportSize({ width: 360, height: 640 }); await sleep(150);
      t.eq((await look(p)).off, [], 'fits again after it');
    },
  },
  {
    name: 'popups: a 3-star win fits too, after PERFECT has come up',
    async run(t, { FakeDB, startLevel, solve, sleep }) {
      for (const size of [[375, 560], [320, 568], [360, 640], [392, 785]]) {
        const p = await t.phone({ state: { ...PLAYER, level: 12 }, db: new FakeDB({ scores: FAM }), size });
        await startLevel(p, 12); await solve(p, 1000);
        await p.waitForSelector('#wPerfect.on', { timeout: 10000 }); await sleep(1200);
        t.eq((await look(p)).off, [], `${size.join('x')}: the win screen`);
        await p.ctx.close();
      }
    },
  },
  {
    name: 'a coin never stands alone on the next line: "+15 🪙" after a loss, the prices in the shop',
    async run(t, { FakeDB, sleep }) {
      // 22 Dec 2026: "Nog 2 blaadjes voor +15" with the coin under it at 392 px, and every price in the shop at 320 px
      const alone = p => p.evaluate(() => [...document.querySelectorAll('.coin')].filter(c => {
        const n = c.previousSibling; if (!c.getBoundingClientRect().width || !n || n.nodeType !== 3 || !/\d\s*$/.test(n.nodeValue)) return false;
        const r = document.createRange(); r.selectNodeContents(n); const last = [...r.getClientRects()].pop();
        return last && c.getBoundingClientRect().top > last.bottom - 4;
      }).map(c => c.parentElement.innerText));
      for (const size of [[392, 785], [320, 568]]) for (const lang of ['nl', 'en']) {
        const p = await t.phone({ state: { ...PLAYER, lang }, db: new FakeDB({ scores: FAM }), size });
        await p.evaluate(() => __mj.show('shop')); await sleep(400);
        t.eq(await alone(p), [], `${size.join('x')} ${lang}: the shop`);
        await p.evaluate(() => { __mj.startLevel(92); }); await sleep(600);
        await p.evaluate(`(${POPUPS['clock rang']})()`); await sleep(300);
        t.ok(await p.evaluate(() => /\+15/.test(document.querySelector('#modalBox').innerText)), 'the petals line is there');
        t.eq(await alone(p), [], `${size.join('x')} ${lang}: the pop-up after the clock rang`);
        await p.ctx.close();
      }
    },
  },
]);
Object.assign(module.exports, { POPUPS, IN_LEVEL, WAIT, fill, eachPopup });   // (t_rows.js opens the same list)
