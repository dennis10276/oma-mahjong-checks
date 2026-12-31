/* The pop-ups that only open in a rare situation (a code, a move to a new phone, an answer from the database): t_popups.js did
   not open them, so nobody checked how they look (the owner, 22 Dec 2026, pinned text on a button in one of them).
   name -> what opens it, run in the game page. A database answer is played by a stand-in for that one moment. */
'use strict';
const fam = "RULES.circles.on = true; Fam.set({ list: { c1: { name: 'Familie van Elisabeth-Marie', owner: S.pid, kind: 'extra', cap: 10, n: 9, t: 1, members: { [S.pid]: { name: S.name } } } }, f: {} }); S.circleCur = 'c1';";
const home = "if (curScreen !== 'home') show('home'); document.querySelector('#modal').classList.add('hidden');";
const answers = (map, then) => `const get = dbGet; dbGet = async k => { const a = ${map}; const hit = Object.keys(a).find(x => k.startsWith(x)); return hit ? a[hit] : null; }; try { ${then} } finally { dbGet = get; }`;
const other = "{ pid: 'pother', name: 'Elisabeth-Marie', avatar: '🌷', level: 99, stars: { 1: 3, 2: 3 }, daily: {}, sun: { level: 1, stars: {} } }";
const wait = 'await new Promise(r => setTimeout(r, 400));';
// the game at its own web address: what the move (features/move) asks there
const atHome = then => `async () => { ${home} const was = [RULES.move.on, RULES.move.home]; RULES.move.on = true; RULES.move.home = location.origin + '/'; try { ${then} } finally { [RULES.move.on, RULES.move.home] = was; } }`;
// the first free helper of a try asks before it costs a star (features/main_help), on a stand-in board
const helper = kind => `async () => { const g = G, on = RULES.mainHelp.on, end = Play.end; RULES.mainHelp.on = true; Play.end = () => false; G = { mode: 'level', o: { sun: true }, key: 'S60', level: 60 }; Board.own('mainHelp').from = {}; try { MainHelp.tap('${kind}'); } finally { G = g; RULES.mainHelp.on = on; Play.end = end; } }`;
const myCode = ok => `async () => { ${home} const k = [Auth.on, Auth.ready, Auth.owns, dbSend, S.name]; Auth.on = Auth.owns = () => true; Auth.ready = async () => {}; dbSend = async () => ({ ok: ${ok} }); S.name = S.name || 'Riet'; try { Move.myCode(); await new Promise(r => setTimeout(r, 700)); } finally { [Auth.on, Auth.ready, Auth.owns, dbSend, S.name] = k; } }`;

module.exports = {
  'moved here: welcome': atHome(`S.movedIn = { code: '', t: Date.now() }; await Move.boot(); await new Promise(r => setTimeout(r, 700)); delete S.movedIn;`),
  'moved here: a wrong code': atHome(`const at = location.href; history.replaceState(null, '', '?overzetten=ZZZZ2345'); await Move.boot(); history.replaceState(null, '', at);`),
  'moving: replace what you played here': atHome(`const at = location.href; history.replaceState(null, '', location.pathname + '#verhuis=' + btoa(unescape(encodeURIComponent(JSON.stringify(${other})))).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=/g, '')); await Move.boot(); history.replaceState(null, '', at);`),
  'google: that account already plays': `async () => { const rr = readRestore; readRestore = async () => (${other}); gSwitch({ pid: 'pother', acct: { tok: 'x' } }); ${wait} readRestore = rr; }`,
  'sunny nudge': `async () => { ${home} const f = sunNudgeDue; sunNudgeDue = () => 1; maybeSunNudge(); sunNudgeDue = f; }`,
  'a new app': `async () => { ${home} const f = appNudgeDue; appNudgeDue = () => true; appNudge(); appNudgeDue = f; }`,
  'ads or a pass': `async () => { adChoice(() => {}); }`,
  'a pass code': `async () => { ${fam} offerPassCode('KX7P2QRM', { found: true }); }`,
  'a pass code for a family forever': `async () => { ${fam} offerPassCode('KX7P2QRM', { found: true, life: true }); }`,
  'invited to a family': `async () => { ${fam} ${answers("{ 'invites/': { cid: 'c9', bn: 'Elisabeth-Marie' }, 'circles/c9/name': 'Familie van Hans en Mrs. Dubbeldam', 'circles/c9/n': 4, 'circles/c9/cap': 10, 'circles/c9/kind': 'extra' }", "await offerInvite('ABCD2345');")} }`,
  'invited to a full family': `async () => { ${fam} ${answers("{ 'invites/': { cid: 'c9', bn: 'Elisabeth-Marie' }, 'circles/c9/name': 'Familie van Hans en Mrs. Dubbeldam', 'circles/c9/n': 10, 'circles/c9/cap': 10, 'circles/c9/kind': 'extra' }", "await offerInvite('ABCD2345');")} }`,
  'reported': `async () => { ${fam} const send = dbSend; dbSend = async () => ({ ok: true }); openReport('pfam1', 'Elisabeth-Marie', LONG); document.querySelector('#modalBox [data-r="message"]').click(); ${wait} dbSend = send; }`,
  'my data is deleted': `async () => { S.delAsked = Date.now(); const k = [removeOwnData, wipeLocal]; removeOwnData = async () => {}; wipeLocal = () => {}; ${answers("{ 'deletions/': { ok: true } }", 'await checkDeletion();')} [removeOwnData, wipeLocal] = k; delete S.delAsked; }`,
  'thank you, testers': `async () => { ${home} RULES.circles.on = true; delete S.testerThanks; Fam.set({ list: { l1: { name: 'Familie', owner: 'pfam1', kind: 'legacy', n: 13, members: {} } }, f: {}, credits: 1 }); maybeTesterThanks(); }`,
  'the test family on Google Play': `async () => { ${home} RULES.circles.on = true; const on = RULES.playTest.on; RULES.playTest.on = true; delete S.playTest; Fam.set({ list: { l1: { name: 'Familie', owner: 'pfam1', kind: 'legacy', n: 13, members: {} } }, f: {} }); window.Android = {}; maybePlayTest(); delete window.Android; RULES.playTest.on = on; }`,
  'invite someone': `async () => { ${fam} const f = inviteCode; inviteCode = async () => 'KX7P2QRM'; await shareInvite('c1'); inviteCode = f; }`,
  'postcard sent': `async () => { const f = ShopEconomy.sendPostcard, c = S.coins; S.coins = 9999; ShopEconomy.sendPostcard = async () => ({ ok: true }); confirmPostcard('pfam1', 'Elisabeth-Marie', paidPostcards()[0].id, LONG, () => {}, () => {}); document.querySelector('#pcSend').click(); ${wait} ShopEconomy.sendPostcard = f; S.coins = c; }`,
  'send a challenge': `async () => { RULES.circles.on = true; const p = chalPicture; chalPicture = async () => ''; await chalSend({ lv: 160, z: 1, b: { t: [[0, 0, 0], [2, 0, 0]], f: [0, 0] }, made: Promise.resolve({ code: 'KX7P2QRM', rec: { s: 161 } }) }); chalPicture = p; }`,
  'my own challenge, a better time': `async () => { const g = G; S.chalSent = {}; G = { ...(g || {}), mode: 'chal', level: 160, elapsed: 95, chal: { code: 'KX7P2QRM', by: S.pid, bn: S.name, lv: 160, z: 1, s: 161 } }; chalWin(); G = g; }`,
  'challenge won, no name yet': `async () => { const g = G, nm = S.name; S.name = ''; S.chalDone = {}; G = { ...(g || {}), mode: 'chal', level: 160, elapsed: 95, chal: { code: 'KX7P2QRM', by: 'pfam1', bn: 'Wilhelmina-Jo', lv: 160, z: 1, s: 161 } }; chalWin(); G = g; S.name = nm; }`,
  'challenge made slower, no name yet': `async () => { const g = G, nm = S.name; S.name = ''; S.chalDone = {}; G = { ...(g || {}), mode: 'chal', level: 160, elapsed: 240, chal: { code: 'KX7P2QRM', by: 'pfam1', bn: 'Wilhelmina-Jo', lv: 160, z: 1, s: 161 } }; chalWin(); G = g; S.name = nm; }`,
  'last month, the podium, I won': `async () => { const e = [{ id: 'test-lot', name: 'Lotte', avatar: '🐲' }, { id: 'test-riet', name: 'Oma Riet', avatar: '🎅' }]; Podium.month([{ id: S.pid, me: true, name: tx('dtYou'), avatar: '😎', n: [9, 6, 5], pl: 1 }, { ...e[0], me: false, n: [8, 4, 2], pl: 2 }, { ...e[1], me: false, n: [5, 6, 5], pl: 3 }], '2026-12'); }`,
  'last month, the podium, two first': `async () => { const e = [{ id: 'test-lot', name: 'Lotte', avatar: '🐲' }, { id: 'test-riet', name: 'Oma Riet', avatar: '🎅' }]; Podium.month(e.map(x => ({ ...x, n: [12, 10, 9], pl: 1 })), '2026-09'); }`,
  'yesterday, the podium, I won': `async () => { Podium.day([{ id: S.pid, me: true, name: tx('dtYou'), avatar: '😎', s: 161, ms: 0, pl: 1 }, { id: 'test-lot', name: 'Lotte', avatar: '🐲', s: 196, ms: 0, pl: 2 }, { id: 'test-riet', name: 'Oma Riet', avatar: '🎅', s: 231, ms: 0, pl: 3 }], () => {}); }`,
  'last week, the podium': `async () => { const e = onlineEntries('all').slice(0, 3); Podium.week({ result: { wonWeek: false, myRank: 5, myPts: 15000, podium: e }, tier: null, family: true, award: null }, () => {}); }`,
  // a new phone: her own moving code (Settings, "Verhuiscode"), made and not made
  'my own moving code': myCode('true'),
  'my own moving code: could not be made': myCode('false'),
  'a free helper asks: undo': helper('back'),
  'a free helper asks: shuffle': helper('shuffle'),
  'a free helper asks: hint': helper('hint'),
  // the iPhone app (move.js takeOver, paying/pass_apple.js appleRestored)
  'iPhone app: my game comes over': `async () => { ${home} const get = dbGet; dbGet = () => new Promise(() => {}); try { Move.takeOver('ZZZZ2345'); await new Promise(r => setTimeout(r, 50)); } finally { dbGet = get; } }`,
  'iPhone: the new icon works': `() => Move.iconWelcome()`,
  'iPhone: the new icon came too late for its code': `() => HomeIcon.late('ZZZZ2345')`,
  'iPhone: the pass is back': `async () => { ${fam} const k = [appleHand, fetchCircleRanking]; appleHand = async () => ({ state: 'granted', cid: 'c9', name: 'Familie van Elisabeth-Marie', invite: 'ABCD2345' }); fetchCircleRanking = async () => false; appleRestoring = { cid: 'c1' }; try { await appleRestored({ ok: true, list: [{}] }); } finally { [appleHand, fetchCircleRanking] = k; } }`,
};
