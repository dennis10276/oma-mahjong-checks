/* features/paying/paying.js: the front desk of "Paying". The table below puts the old lines that stood in the families, the shop and the win screen,
   word for word, beside the question that took their place: for every kind of family, holder or not, places left or not, the sale on
   or off, grandma mode, and in a browser, the app of Google Play and the iPhone app. The same answer everywhere, or somebody would
   be asked to pay again, or could not pay at all. */
'use strict';

// [where it stood, the old line, the new question]. c, cid: the family it is about
const OLD = [
  ['the button on the family screen (circles/screen)', `!!(c && familyPass.on() && c.kind !== 'legacy' && !['ahead', 'life'].includes(passOption(c).id))`, `Paying.canOffer(c)`],
  ['"with the Familiepas+" on that button', `!!(c && familyPass.on() && c.kind !== 'legacy' && !['ahead', 'life'].includes(passOption(c).id)) && plusOnSale()`, `Paying.canOffer(c) && Paying.plusPlacesLeft()`],
  ['room in a full family (circles/screen)', `c.kind !== 'legacy' && !hasPlus() && familyPass.on() && plusOnSale() && !['ahead', 'life'].includes(passOption(c).id)`, `!hasPlus() && Paying.plusPlacesLeft() && Paying.canOffer(c)`],
  ['a new family waits for the sale (circles/screen)', `!familyPass.available()`, `!Paying.onSale()`],
  ['"a Familiepas+ makes room" (circles/screen)', `passSale()`, `Paying.saleSwitchOn()`],
  ['the Familiepas+ on the home button and after a win', `plusPromoFamily()`, `Paying.plusFor()`],
  ['the looks of the pass (shop, wardrobe)', `hasPass()`, `Paying.hasPass()`],
];

module.exports = [
  {
    name: 'the front desk of paying: the same answer as each old line, for every kind of family, holder, sale and app',
    async run(t) {
      // the iPhone app is known once, when the page opens: so a phone of its own, with window.Ios there from the start
      const all = [];
      for (const iphone of [false, true]) {
      const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40 }, ...(iphone && { init: () => { window.Ios = { vibrate() { } }; } }) });
      all.push(await p.evaluate(([old, iphone]) => {
        if (IPHONE_APP !== iphone) throw new Error('not the phone we asked for');
        const DAY = 864e5, now = Date.now(), off = () => { }, out = [], seen = {}, life = Date.UTC(9999, 0, 1);
        const passes = { none: undefined, ended: { until: now - DAY }, 'ends soon': { until: now + 20 * DAY }, 'a year': { until: now + 300 * DAY }, 'for life': { until: life } };
        const apps = iphone ? { iphone: { Ios: { passBuy: off, passOwned: off } }, 'iphone, not for sale yet': { Ios: { passBuy: off, passOwned: off } }, 'old iphone': { Ios: {} } } : { browser: {}, play: { Android: { installer: () => 'com.android.vending', passBuy: off, passBuyPlus: off } }, 'old play': { Android: { installer: () => 'com.android.vending' } } };
        // what else this player has: nothing, a family with a Familiepas+, a Familiepas+ without a family yet
        const also = { nothing: [{}, 0], 'a family with a Familiepas+': [{ c2: { name: 'B', owner: 'test-ann', kind: 'extra', cap: 24, n: 1, t: 2, pass: { until: life } } }, 0], 'a saved Familiepas+': [{}, 1] };
        const had = [window.Android, window.Ios]; let n = 0;
        RULES.circles.on = true;
        for (const [app, on] of Object.entries(apps)) for (const sale of ['off', 'rule', 'switch']) for (const grandma of [false, true]) for (const count of [3, 250, null])
          for (const [has, [more, credits]] of Object.entries(also)) for (const kind of ['extra', 'founder', 'launch', 'legacy']) for (const owner of ['test-ann', 'test-bob']) for (const [pass, value] of Object.entries(passes)) {
            delete window.Android; delete window.Ios; Object.assign(window, on);
            RULES.circles.pass = sale === 'rule'; RULES.apple = { ...RULES.apple, pay: app !== 'iphone, not for sale yet' };
            S.cfg = { ...S.cfg, super: grandma }; S.circleCur = 'c1'; Fam.countKnown = count !== null;
            const c = { name: 'A', owner, kind, cap: 8, n: 2, t: 1, members: { 'test-ann': { level: 40 }, 'test-bob': { level: 9 } }, ...(value && { pass: value }) }, cid = 'c1';
            Fam.set({ list: { c1: c, ...more }, f: { count: count ?? 0, of: 0, free: '' }, credits, sale: sale === 'switch' });
            n++;
            for (const [what, was, is] of old) {
              const f = src => new Function('c', 'cid', `return (${src});`)(c, cid);
              const a = f(was), b = f(is);
              (seen[what] = seen[what] || new Set()).add(!!a);
              if (a !== b && out.length < 20) out.push(`${what} [${app}, sale ${sale}, grandma ${grandma}, count ${count}, ${kind} of ${owner}, pass ${pass}, has ${has}]: was ${a}, is ${b}`);
            }
          }
        [window.Android, window.Ios] = had; if (!had[0]) delete window.Android; if (!had[1]) delete window.Ios;
        return { out, n, dull: Object.keys(seen).filter(k => seen[k].size < 2).map(k => k + (iphone ? ', iPhone' : '')), none: [Paying.canOffer(null), Paying.canOffer(undefined)] };
      }, [OLD, iphone]));
      }
      for (const got of all) {
      t.eq(got.out, [], 'no answer changed');
      t.eq(got.dull, [], 'every question has a yes and a no in this table');
      t.eq(got.none, [false, false], 'no family: nothing to offer');
      t.eq(got.n, 3 * 3 * 2 * 3 * 3 * 4 * 2 * 5, 'every case was tried');
      }
    },
  },
  {
    name: 'the front desk of paying: each question goes to its own work, with what was given',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-ann', name: 'Ann', level: 40 } });
      const got = await p.evaluate(async () => {
        const log = [], note = n => (...v) => { log.push([n, ...v]); return n; };
        familyPass.offer = note('offer');
        for (const n of ['passUseLife', 'passCheckCode', 'offerPassCode', 'passRedeem', 'adWin', 'adNoteHTML', 'adBeforeNext', 'openPlusPromo']) window[n] = note(n);
        const back = [Paying.offer('c1', 7), Paying.putSavedPass('c1'), Paying.checkCode('AB'), Paying.offerCode('AB', 1), Paying.redeem('AB', 'c1'), Paying.levelWon(), Paying.adNote(), Paying.beforeNext('win', 2), Paying.offerPlus('home')];
        return { log, back };
      });
      t.eq(got.log, [['offer', 'c1', 7], ['passUseLife', 'c1'], ['passCheckCode', 'AB'], ['offerPassCode', 'AB', 1], ['passRedeem', 'AB', 'c1'], ['adWin'], ['adNoteHTML'], ['adBeforeNext', 'win', 2], ['openPlusPromo', 'home']], 'the right one, nothing lost');
      t.eq(got.back, got.log.map(x => x[0]), 'and its answer comes back');
    },
  },
];
