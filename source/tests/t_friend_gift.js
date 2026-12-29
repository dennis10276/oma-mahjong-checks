/* Oma's Mahjong — the gift for a friend who was invited (features/circles/friend_gift.js): the sunflower crown, once, after the first
   board they win, for nobody else, and never for sale. Only for who came in from RULES.friendGift.from on. */
'use strict';

const CROWN = 'hat_friend';
const FROM = Date.UTC(2026, 11, 28, 13, 14);   // the owner's "everyone from now gets it"
// what the player has of it: owned, told and the mark; and how often the play log on the server says it was given
const look = p => p.evaluate(id => ({ owned: (S.owned.fig || []).includes(id), told: (S.figSeen || []).includes(id), mark: !!S.friendGift }), CROWN);
const NOTHING = { owned: false, told: false, mark: false };
async function logged(p, db) {
  await p.evaluate(() => flushLog()); await p.waitForFunction(() => !readQ().length, null, { timeout: 8000 });
  return db.plays('test-fg1').filter(e => e.k === 'friend_gift').map(e => e.n);
}
const player = more => ({ size: [392, 785], state: { name: 'Roos', pid: 'test-fg1', level: 1, sunny: 1, econV: 2, coins: 50, figSeen: [], ...more } });
const invited = { invitedBy: { c1: 'Ria' }, invitedAt: FROM + 1000 };

module.exports = [
  {
    name: 'friend gift: a friend who was invited gets the sunflower crown after the first win, once',
    async run(t, { FakeDB, startSun, solve }) {
      const db = new FakeDB({ scores: {} }), p = await t.phone({ ...player(invited), db });
      t.eq(await p.evaluate(() => figNewsList().map(it => it.id)), [], 'before the first win: nothing yet');
      await startSun(p, 1); await solve(p, 2000);
      const before = await p.evaluate(() => S.coins);
      // the way out of the win screen passes the pop-up of the new piece
      for (let i = 0; i < 12 && !await p.$('#fnWear'); i++) {
        await p.evaluate(() => { const b = document.querySelector('.modal-box .big-btn') || document.querySelector('.modal-box button'); if (b) b.click(); });
        await p.waitForTimeout(400);
      }
      const text = await p.evaluate(() => document.querySelector('.fn-list')?.innerText.replace(/\u00a0/g, ' ') || '');
      t.ok(/Ria/.test(text), 'the pop-up says who invited me', text);
      t.eq(await look(p), { owned: true, told: true, mark: true }, 'mine, told, marked');
      t.ok(await p.evaluate(b => S.coins - b >= 100, before), 'its coins are paid');
      await p.click('#fnWear');
      t.eq(await p.evaluate(() => myFig().hat), 'sunwreath', 'one tap puts it on');
      const again = await p.evaluate(() => { const c = S.coins; FriendGift.take(); return [figNewsTake().length, S.coins - c]; });
      t.eq([...again, await logged(p, db)], [0, 0, [100]], 'never a second time, and the play log has it once');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'friend gift: nobody else gets it, and with the switch off nobody sees it',
    async run(t) {
      const news = p => p.evaluate(() => { const n = figNewsTake().map(it => it.id); return [n.includes('hat_friend'), figOptions('hat').some(o => o.it?.id === 'hat_friend')]; });
      const off = await t.phone(player({ level: 9 }));
      await off.evaluate(more => { RULES.friendGift.on = false; Object.assign(S, more); }, invited);
      t.eq([await news(off), await look(off)], [[false, false], NOTHING], 'switch off: no gift, and not in the wardrobe');
      const alone = await t.phone(player({ level: 9 }));
      t.eq([await news(alone), await look(alone)], [[false, true], NOTHING], 'not invited: no gift, it stands grey in the wardrobe');
      t.eq(await alone.evaluate(id => { const c = S.coins = 99999; const r = ShopEconomy.buyItem(S, 'fig', id, lookHooks()); return [!!(r && r.ok), S.coins - c]; }, CROWN), [false, 0], 'and it cannot be bought');
      t.eq([...off.errors, ...alone.errors], [], 'no errors');
    },
  },
  {
    name: 'friend gift: who came through an invite before it began gets nothing, a new invite does count',
    async run(t) {
      const p = await t.phone(player({ invitedBy: { c1: 'Ria' }, level: 9 }));
      const news = () => p.evaluate(at => {
        S.circleIds = ['c1']; circleData = { list: { c1: { name: 'Zonnetjes', owner: 'pfam1', cap: 8, n: 2, t: 1, members: { [S.pid]: { name: 'Roos', via: 'KX7P2QRM', t: at }, pfam1: { name: 'Ria' } } } }, f: {} };
        const c = S.coins; return [myCircleIds().includes('c1'), FriendGift.mine(), figNewsTake().some(it => it.id === 'hat_friend'), S.coins - c];
      }, FROM - 1000);
      t.eq([await news(), await look(p)], [[true, false, false, 0], NOTHING], 'came earlier and won: no crown, no coins');
      await p.evaluate(at => { S.invitedAt = at; }, FROM + 1000);
      t.eq(await p.evaluate(() => FriendGift.mine()), true, 'came in through an invite now');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'friend gift: the family knows who came by an invite, and the crown stays when the switch goes off or the family is left',
    async run(t) {
      const p = await t.phone(player({ level: 4 }));
      const due = (own, me) => p.evaluate(([own, me]) => {
        S.circleIds = ['c1']; circleData = { list: { c1: { name: 'Zonnetjes', owner: own ? S.pid : 'pfam1', cap: 8, n: 2, t: 1, members: { [S.pid]: { name: 'Roos', ...me }, pfam1: { name: 'Ria' } } } }, f: {} };
        return [myCircleIds().includes('c1'), FriendGift.mine()];
      }, [own, me]);
      t.eq(await due(true, { via: 'KX7P2QRM', t: FROM + 1000 }), [true, false], 'my own family: nobody invited me');
      t.eq(await due(false, { t: FROM + 1000 }), [true, false], 'put in by hand: no invite');
      t.eq(await due(false, { via: 'KX7P2QRM', t: FROM + 1000 }), [true, true], 'came by a code');
      const kept = await p.evaluate(() => { figNewsTake(); RULES.friendGift.on = false; S.circleIds = []; circleData = { list: {}, f: {} }; syncEarnedFig();
        return [S.owned.fig.includes('hat_friend'), figOptions('hat').some(o => o.it?.id === 'hat_friend')]; });
      t.eq(kept, [true, true], 'given is given');
      t.eq(p.errors, [], 'no errors');
    },
  },
];
