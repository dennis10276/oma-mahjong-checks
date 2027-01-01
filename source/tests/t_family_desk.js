/* features/circles/family.js: the front desk of "Family". The table below puts the old lines that stood in the rest of the game,
   word for word, beside the question that took their place: for no family, one, several, somebody else's, one that sleeps, families
   switched off, all 250 places given away, and a count that is not known. The same answer everywhere. */
'use strict';

// [where it stood, the old line, the new question]
const OLD = [
  ['is the family part on', `circlesOn()`, `Family.on()`],
  ['a family of mine (ads)', `myFamilies().some(c => Circles.passUntil(c) > Date.now())`, `Family.all().some(c => Circles.passUntil(c) > Date.now())`],
  ['my families, in order', `myCircleIds()`, `Family.ids()`],
  ['those I made', `ownFamilies()`, `Family.own()`],
  ['the one on screen (ranking)', `curCircle() ? { cid: String(curCircleId() || ''), cname: String(curCircle().name || '') } : null`, `Family.current() ? { cid: String(Family.currentId() || ''), cname: String(Family.current().name || '') } : null`],
  ['are we in a family together (card, heart)', `[sharedCircle('test-bob'), sharedCircle('test-far')]`, `[Family.sharedWith('test-bob'), Family.sharedWith('test-far')]`],
  ['does it sleep (challenge)', `circleState(myFamily('c1') || {}).id`, `Circles.state(Family.one('c1') || {}).id`],
  ['places left for the Familiepas+ (pass)', `founderCountFresh && Circles.placesLeft(mySeat()) > 0`, `Family.seat().known && Family.seat().left > 0`],
  ['how many places (pass)', `Circles.placesLeft(mySeat())`, `Family.seat().left`],
  ['the count for the ads', `mySeat().count`, `Family.seat().count`],
  ['my own place (log)', `typeof mySeat === 'undefined' ? 0 : mySeat().of`, `typeof Family === 'undefined' ? 0 : Family.seat().mine`],
  ['read less than a minute ago (pass)', `!founderCountFresh || Date.now() - (familiesAt()) > 60000`, `!Family.seat().known || Date.now() - Family.readAt() > 60000`],
  ['has the pass (pass)', `(typeof myFamilies !== 'undefined' && typeof circlesOn === 'function' && circlesOn() && lifeLeft() > 0)`, `(typeof Family !== 'undefined' && Family.on() && Family.savedPasses() > 0)`],
  ['has a Familiepas+', `hasPlus()`, `Family.holdsPlus()`],
  ['the live switch of the sale', `passSwitch()`, `Family.saleSwitch()`],
  ['a link waits (start)', `!!(S.inviteCode || famDoor)`, `Family.linkWaits()`],
  ['the family button of a growing home', `!!(S.inviteCode || (typeof famDoor === 'string' && famDoor) || (typeof myCircleIds === 'function' && myCircleIds().length))`, `typeof Family === 'object' && (Family.linkWaits() || Family.ids().length > 0)`],
  ['the door that travels along (move)', `typeof famDoor === 'string' ? famDoor : ''`, `typeof Family === 'object' ? Family.door() : ''`],
  ['the players of a family (ranking)', `myCircleIds().flatMap(familyList)`, `Family.ids().flatMap(Family.list)`],
  ['the list to show now (ranking)', `circleListNow()`, `Family.listNow()`],
  ['the families above the ranking', `circleBarHTML()`, `Family.barHTML()`],
  ['the free places', `seatsRowHTML()`, `Family.seatsHTML()`],
  ['a coin line for the crown', `[FriendGift.mine(), FriendGift.coins(), FriendGift.why()]`, `[Family.crownMine(), Family.crownCoins(), Family.crownWhy()]`],
];

module.exports = [
  {
    name: 'the front desk of the families: the same answer as each old line, for no family, one, more, places left or not, and links',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40 } });
      const got = await p.evaluate(old => {
        const DAY = 864e5, now = Date.now(), life = Date.UTC(9999, 0, 1), out = [], seen = {}; let n = 0;
        const fam = (name, owner, kind, more = {}) => ({ name, owner, kind, cap: 8, n: 2, t: 1, members: { 'test-ann': { name: 'Ann', level: 40, t: now }, 'test-bob': { name: 'Bob', level: 9, t: now } }, ...more });
        const has = {
          none: {}, mine: { c1: fam('A', 'test-ann', 'founder', { pass: { until: now + 300 * DAY } }) }, theirs: { c1: fam('B', 'test-bob', 'extra', { pass: { until: now + DAY } }) },
          'it sleeps': { c1: fam('C', 'test-ann', 'extra', { trial: { start: now - 90 * DAY } }) }, 'for life': { c1: fam('D', 'test-ann', 'extra', { pass: { until: life } }) },
          several: { c1: fam('E', 'test-bob', 'extra', { t: 5 }), c2: fam('F', 'test-ann', 'founder', { t: 3 }), c3: fam('G', 'test-bob', 'legacy', { t: 9 }) },
        };
        for (const on of [true, false]) for (const [what, list] of Object.entries(has)) for (const count of [3, 250, null]) for (const at of [now, now - 90000, 0]) for (const credits of [0, 1])
          for (const cur of ['', 'c1', 'c2', 'gone']) for (const [code, door] of [['', ''], ['ABCD2345', ''], ['', 'nieuw']]) {
            RULES.circles.on = on; S.circleCur = cur; Fam.countKnown = count !== null;
            Fam.set({ list, f: { count, of: count === 3 ? 2 : 0, free: '' }, credits, sale: credits === 1, at });
            S.inviteCode = ''; S.inviteChal = ''; famDoor = '';
            Family.linkOpened({ code, chal: credits === 1, door });
            const link = [S.inviteCode, S.inviteChal, famDoor], want = [code, code && credits ? code : '', door];
            if (link.join() !== want.join()) out.push(`link ${link} not ${want}`);
            n++;
            for (const [name, was, is] of old) {
              const f = src => { try { return JSON.stringify(new Function(`return (${src});`)()) ?? 'undefined'; } catch (e) { return 'threw ' + e.message; } }, a = f(was), b = f(is);
              (seen[name] ??= new Set()).add(a);
              if ((a !== b || a.startsWith('threw')) && out.length < 20) out.push(`${name} [on ${on}, ${what}, count ${count}, screen ${cur}]: was ${a}, is ${b}`);
            }
          }
        return { out, n, dull: Object.keys(seen).filter(k => seen[k].size < 2) };
      }, OLD);
      t.eq(got.out, [], 'no answer changed');
      t.eq(got.dull, ['a coin line for the crown'], 'every question has more than one answer in this table (the crown: t_friend_gift.js)');
      t.eq(got.n, 2 * 6 * 3 * 3 * 2 * 4 * 3, 'every case was tried');
    },
  },
  {
    name: 'the front desk of the families: each line goes to its own work, with what was given, also when that work was replaced later',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40 } });
      const got = await p.evaluate(() => {
        const log = [], note = n => (...v) => { log.push([n, ...v]); return n; }, F = Family;
        for (const n of ['syncCircles', 'fetchCircleRanking', 'circleRead', 'putFamily', 'forgetFamilies', 'outOfFamily', 'pushCircleCards', 'openCircles', 'startCircle', 'confirmRemove', 'inviteCode', 'offerInvite',
          'maybeOfferInvite', 'renderHomeFamily', 'bindCircleBar', 'bindSeats', 'familyWinPromo', 'joinedNews', 'takeJoinNews', 'circleJoinNews', 'claimFamGoal']) window[n] = note(n);
        const back = [F.sync(true), F.refresh(true), F.read('c1'), F.keep('c1', 7), F.forget(), F.leave('c1', 7, 'x'), F.sendCards({ online: 1 }), F.open(), F.start('AB'), F.askRemove('x', 'Bob', 'c1', 7), F.inviteCode('c1'), F.invited('AB'),
          F.answerLink(), F.drawHome(), F.bindBar(1), F.bindSeats(2), F.winPromo(), F.joined(), F.takeJoined(), F.joinedToday('d'), F.claimGoal()];
        return { log, back };
      });
      t.eq(got.log, [['syncCircles', true], ['fetchCircleRanking', true], ['circleRead', 'c1'], ['putFamily', 'c1', 7], ['forgetFamilies'], ['outOfFamily', 'c1', 7, 'x'], ['pushCircleCards', { online: 1 }], ['openCircles'], ['startCircle', 'AB'],
        ['confirmRemove', 'x', 'Bob', 'c1', 7], ['inviteCode', 'c1'], ['offerInvite', 'AB'], ['maybeOfferInvite'], ['renderHomeFamily'], ['bindCircleBar', 1], ['bindSeats', 2], ['familyWinPromo'], ['joinedNews'], ['takeJoinNews'], ['circleJoinNews', 'd'], ['claimFamGoal']], 'the right one, nothing lost');
      t.eq(got.back, got.log.map(x => x[0]), 'and its answer comes back');
    },
  },
];
