/* Screens and taps for the live dashboard (owner, 2026-12-20, TASK-1): 'scr' for every screen switch (with the seconds
   on the screen left), 'click' for meaningful buttons, never the board tiles (the recordings hold those), never twice
   for one quick double tap. Their own events: the emoji/figure switch (fig pic, with how), shop tabs and how far a tab
   was scrolled, wardrobe tabs and taps, the ranking visit, a player card and the pieces looked at on it. */
'use strict';

const evs = (p, k) => p.db.plays('test-tap').filter(e => e.k === k);
const short = p => p.db.plays('test-tap').every(e => Object.values(e).every(v => typeof v !== 'string' || v.length <= 40));
const ON = [[/\/js\/rules\.js/, async route => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()) + '\nRULES.circles.on = true;\n' }); }]];
const FAM = { pSeb: { name: 'Sebastiaan', avatar: '🦉', fig: '1491234524', level: 230, points: 900, t: 1, wk: '2026-10-05', wkPts: 900 } };

module.exports = [
  {
    name: 'click log: the emoji/figure switch, shop and wardrobe tabs, scroll depth, buy pop-up, preview and profile reach the database',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 30, name: 'Tine', pid: 'test-tap', figOn: false }, clock: false });
      await p.evaluate(() => show('home'));
      await sleep(1100);
      await p.evaluate(() => { shopTab = 'avatars'; show('shop'); });
      await sleep(400);
      const toShop = evs(p, 'scr').find(e => e.to === 'shop');
      t.ok(toShop && toShop.from === 'home' && toShop.s >= 1, 'home → shop is one scr event, with the seconds on home', evs(p, 'scr'));
      // the wardrobe: a tab, a locked piece, a piece put on while the emoji shows, the picture switch
      await p.click('[data-ftab="hat"]'); await sleep(300);
      t.ok(evs(p, 'fig_tab').some(e => e.slot === 'hat' && e.prev === 'base' && typeof e.s === 'number'), 'the wardrobe tab: fig_tab hat, from base', evs(p, 'fig_tab'));
      t.ok(!evs(p, 'click').some(e => e.id === 'ftab'), 'and no plain click for it');
      const locked = await p.evaluate(() => { const it = SHOP_CATALOG.fig.find(x => !figOwns(x) && !x.price); figTap({ dataset: { fid: it.id, fslot: it.slot, fval: it.piece } }); return it.id; });
      await sleep(300);
      t.ok(evs(p, 'fig_tap').some(e => e.a === 'locked' && e.id === locked), 'a locked piece: fig_tap locked', evs(p, 'fig_tap'));
      await p.evaluate(() => figTap({ dataset: { fslot: 'hat', fval: '' } })); await sleep(300);
      t.ok(evs(p, 'fig').some(e => e.slot === 'pic' && e.v === 'fig' && e.via === 'piece'), 'putting a piece on while the emoji shows: fig pic via piece', evs(p, 'fig'));
      await p.evaluate(() => figTap({ dataset: { figpic: 'emo' } })); await sleep(300);
      t.ok(evs(p, 'fig').some(e => e.slot === 'pic' && e.v === 'emo' && e.via === 'toggle'), 'the picture switch: fig pic via toggle');
      // the shop: a figure piece bought while the emoji shows switches the figure on
      const bought = await p.evaluate(() => { S.coins = 5000; const it = SHOP_CATALOG.fig.find(x => x.price && !figOwns(x)); return ShopEconomy.buyItem(S, 'fig', it.id, lookHooks()).ok && it.id; });
      await sleep(300);
      t.ok(bought && evs(p, 'fig').some(e => e.slot === 'pic' && e.v === 'fig' && e.via === 'shop'), 'a bought piece: fig pic via shop', evs(p, 'fig'));
      // the buy pop-up, opened and cancelled
      const priced = await p.evaluate(() => { const it = SHOP_CATALOG.fig.find(x => x.price && !figOwns(x)); buyPopup('fig', it.id); return it.id; });
      await sleep(200);
      await p.click('#buyNo'); await sleep(300);
      t.ok(evs(p, 'fig_tap').some(e => e.a === 'buy_open' && e.id === priced && e.cat === 'fig'), 'buy_open', evs(p, 'fig_tap'));
      t.ok(evs(p, 'fig_tap').some(e => e.a === 'buy_cancel' && e.id === priced), 'buy_cancel');
      t.ok(!evs(p, 'click').some(e => e.id === 'buyNo'), 'and no plain click for Cancel');
      // scrolling: nothing per scroll, one shop_scroll when the tab is left
      await p.evaluate(async () => { const pg = document.querySelector('#shopView .scroll[data-tab="avatars"]'); for (const f of [0.3, 0.7, 0.5]) { pg.scrollTop = f * (pg.scrollHeight - pg.clientHeight); await new Promise(r => setTimeout(r, 60)); } });
      await sleep(300);
      t.eq(evs(p, 'shop_scroll').length, 0, 'no shop_scroll while scrolling');
      await p.click('#shopTabs [data-tab="muziek"]'); await sleep(800);
      const tab = evs(p, 'shop_tab');
      t.eq(tab.length, 1, 'the shop tab, once', tab);
      t.ok(tab[0] && tab[0].to === 'muziek' && tab[0].from === 'avatars' && tab[0].s >= 1, 'shop_tab: to, from and the seconds on the tab left', tab);
      const sc = evs(p, 'shop_scroll');
      t.ok(sc.length === 1 && sc[0].tab === 'avatars' && sc[0].pct >= 65 && sc[0].pct <= 75 && sc[0].sec.length > 0, 'shop_scroll on leaving the tab: the deepest point and the sections seen', sc);
      // music preview, emoji style
      const song = await p.evaluate(() => document.querySelector('#shopView .scroll[data-tab="muziek"] [data-play]').dataset.play);
      await p.click(`#shopView .scroll[data-tab="muziek"] [data-play="${song}"]`); await sleep(300);
      t.ok(evs(p, 'fig_tap').some(e => e.a === 'preview' && e.id === song && e.cat === 'music'), 'the music preview: fig_tap preview', evs(p, 'fig_tap'));
      await p.evaluate(() => setEmoji('')); await sleep(300);
      t.ok(evs(p, 'click').some(e => e.id === 'emoji_style' && e.val === 'own'), 'the emoji style', evs(p, 'click'));
      // taking a title off; leaving the shop: no shop_scroll for the music tab (not scrolled)
      await p.evaluate(() => ShopEconomy.equipItem(S, 'title', '', lookHooks())); await sleep(300);
      t.ok(evs(p, 'shop_equip').some(e => e.cat === 'title' && !e.id), 'taking the title off is a shop_equip');
      await p.evaluate(() => show('home')); await sleep(300);
      t.ok(evs(p, 'scr').some(e => e.to === 'home' && e.from === 'shop' && e.s >= 1), 'and back home');
      t.eq(evs(p, 'shop_scroll').length, 1, 'a tab not scrolled logs no shop_scroll');
      // the profile: a new emoji saved
      await p.evaluate(() => askName()); await sleep(200);
      await p.evaluate(() => [...document.querySelectorAll('.av:not(.av-more)')].find(b => b.textContent !== S.avatar).click());
      await p.click('#nmOk'); await sleep(300);
      const pe = evs(p, 'profile_edit');
      t.ok(pe.length === 1 && pe[0].av && pe[0].figOn === 1, 'profile_edit with the new emoji (the figure is on since the buy), once', pe);
      t.ok(short(p), 'every text at most 40 characters (the database rule)');
      t.eq(p.errors, [], 'no errors on the page');
    },
  },
  {
    name: 'click log: the ranking visit, a player card and a piece looked at on it',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ state: { name: 'Sanne', pid: 'test-tap', level: 120, wk: { id: '2026-10-05', pts: 400 } }, db: new FakeDB({ scores: FAM }), clock: false });
      await p.evaluate(() => fetchOnline());
      await p.evaluate(() => show('home')); await sleep(300);
      await p.evaluate(() => show('ranking')); await sleep(600);
      const open = evs(p, 'rank_open');
      t.ok(open.length === 1 && open[0].mode === 'week' && open[0].from === 'home' && open[0].scope === 'fam', 'rank_open: mode, family or world, from where', open);
      await p.evaluate(() => openRankCard('pSeb')); await sleep(300);
      t.ok(evs(p, 'card').some(e => e.pid === 'pSeb' && e.name === 'Sebastiaan' && e.src === 'row' && e.rk === 2), 'card: whose card, with the name, from a row, his place', evs(p, 'card'));
      const piece = await p.evaluate(() => { const b = document.querySelector('#modalBox [data-figpiece]'); if (!b) return ''; b.click(); return b.dataset.figpiece; });
      await sleep(300);
      t.ok(piece && evs(p, 'piece_open').some(e => e.id === piece && e.pid === 'pSeb' && e.name === 'Sebastiaan' && e.mine === 0), 'piece_open: the piece, whose figure', evs(p, 'piece_open'));
      await p.evaluate(() => closePiece());
      await p.click('#rcClose'); await sleep(300);
      const cc = evs(p, 'card_close');
      t.ok(cc.length === 1 && cc[0].pid === 'pSeb' && cc[0].pieces === 1 && cc[0].act === 'close' && typeof cc[0].s === 'number', 'card_close: how long, pieces looked at, what was done', cc);
      await p.click('#rkAll'); await sleep(900);
      t.ok(evs(p, 'rank_tab').some(e => e.to === 'all' && e.from === 'week' && e.how === 'tap'), 'rank_tab: to, from, a tap', evs(p, 'rank_tab'));
      t.eq(evs(p, 'click').filter(e => ['rkAll', 'rcClose'].includes(e.id)).length, 0, 'no plain clicks for those');
      await p.evaluate(() => show('home')); await sleep(300);
      const close = evs(p, 'rank_close');
      t.ok(close.length === 1 && close[0].cards === 1 && close[0].mode === 'all' && close[0].tabs === 'week,all' && close[0].to === 'home' && typeof close[0].s === 'number', 'rank_close: seconds, tabs, cards, where to', close);
      t.ok(short(p), 'every text at most 40 characters');
      t.eq(p.errors, [], 'no errors on the page');
    },
  },
  {
    name: 'click log: the ranking extras: family and 🌐 chips, scroll depth, tap or swipe, PERFECT, Speel, the week goal, the news and where a heart came from',
    async run(t, { FakeDB, sleep }) {
      const score = (name, level, more = {}) => ({ name, avatar: '🌷', frame: 'none', level, points: 1000 + level, wk: '2026-10-05', wkV: 2, wkPts: level * 10, t: 1, online: 0, world: true, ...more });
      const names = 'Tom Ina Bas Cor Dirk Eva Fien Gijs Hans Iris Jan Kim'.split(' ');
      const fam = Object.fromEntries(names.map((n, i) => ['p' + n, score(n, 20 + i, i === 0 ? { perfect: true } : {})]));
      const members = Object.fromEntries([['test-tap', { ...score('Oma', 99), j: 1 }], ...Object.entries(fam).map(([k, v]) => [k, { ...v, j: 1 }])]);
      const db = new FakeDB({ scores: { 'test-tap': score('Oma', 99), ...fam }, circles: { cfam: { name: 'De Jansens', owner: 'test-tap', kind: 'legacy', n: names.length + 1, t: 1, members } }, myCircles: { 'test-tap': { cfam: 1 } } });
      const p = await t.phone({ db, routes: ON, size: [392, 785], clock: false, state: { name: 'Oma', pid: 'test-tap', level: 99, circleCur: 'cfam', rankScope: 'fam', world: true, econV: 2, wk: { id: '2026-10-05', pts: 990 } } });
      await p.evaluate(() => { try { closeModal(); } catch (e) { } show('home'); }); await sleep(300);
      await p.evaluate(() => show('ranking')); await sleep(1200);
      const open = evs(p, 'rank_open')[0];
      t.ok(open && open.scope === 'fam' && open.cid === 'cfam' && open.cname === 'De Jansens', 'rank_open: the family by name', open);
      // the list glides to my row by itself: that is no scroll of hers
      await sleep(600);
      // scrolled by hand, down past my own row (I am on top)
      const scrolled = await p.evaluate(async () => {
        const el = document.querySelector('#rankList .rl-scroll');
        el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 400 }));
        el.scrollTop = el.scrollHeight; await new Promise(r => setTimeout(r, 200));
        return el.scrollHeight > el.clientHeight;
      });
      t.ok(scrolled, 'the list is long enough to scroll');
      await p.evaluate(() => document.querySelector('#cbWorld').click()); await sleep(900);
      const sc1 = evs(p, 'rank_scroll');
      t.ok(sc1.length === 1 && sc1[0].mode === 'week' && sc1[0].pct === 100 && sc1[0].pastMe === 1, 'rank_scroll on leaving the family list: all the way, past my row', sc1);
      t.ok(evs(p, 'rank_scope').some(e => e.scope === 'world' && typeof e.s === 'number'), 'rank_scope: to 🌐', evs(p, 'rank_scope'));
      await p.evaluate(() => document.querySelector('#circleBar .cb-chip[data-cid]').click()); await sleep(900);
      t.ok(evs(p, 'rank_scope').some(e => e.scope === 'fam' && e.cname === 'De Jansens'), 'rank_scope: back to the family', evs(p, 'rank_scope'));
      t.eq(evs(p, 'rank_scroll').length, 1, 'no scroll event for a list not scrolled by hand');
      // the week goal
      const say = await p.evaluate(() => { document.querySelector('#cbMore').click(); const b = document.querySelector('#modalBox .fam-goal[data-say]'); if (!b) return ''; b.click(); const say = b.dataset.say; closeModal(); return say; });
      await sleep(400);
      t.ok(say && evs(p, 'rank_goal').some(e => e.say === say.slice(0, 40)), 'rank_goal: the text she read', evs(p, 'rank_goal'));
      // a swipe to Alles, a tap back to Week
      const cdp = await p.context().newCDPSession(p);
      const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const box = await p.evaluate(() => { const r = document.querySelector('#rankViewport').getBoundingClientRect(); return { x: r.left + r.width * .7, y: r.top + 60 }; });
      await touch('touchStart', box.x, box.y);
      for (let s = 1; s <= 6; s++) { await touch('touchMove', box.x - 30 * s, box.y + 2); await sleep(20); }
      await touch('touchEnd'); await sleep(900);
      t.ok(evs(p, 'rank_tab').some(e => e.to === 'all' && e.from === 'week' && e.how === 'swipe'), 'rank_tab: a swipe to Alles', evs(p, 'rank_tab'));
      // PERFECT on Tom's picture (the all-time page)
      const pf = await p.evaluate(() => { const b = document.querySelector('#rankList [data-perfect]'); if (!b) return ''; b.click(); return b.dataset.perfect; });
      await sleep(300);
      t.ok(pf === 'pTom' && evs(p, 'rank_perfect').some(e => e.pid === 'pTom' && e.name === 'Tom' && e.mine === 0), 'rank_perfect: whose badge', evs(p, 'rank_perfect'));
      await p.evaluate(() => closeModal()); await sleep(300);
      await p.waitForFunction(() => !document.querySelector('#rankViewport').classList.contains('rank-moving'));   // (a tap while the pages still glide is ignored)
      await p.click('#rkWeek'); await sleep(900);
      t.ok(evs(p, 'rank_tab').some(e => e.to === 'week' && e.from === 'all' && e.how === 'tap'), 'rank_tab: a tap back to Week', evs(p, 'rank_tab'));
      // the news sheet: one heart from it
      await p.evaluate(() => { S.rkNews = [['daily'], ['level', { lv: 31 }]].map(([k, more], i) => ({ d: raceToday(), k, id: ['pIna', 'pBas'][i], n: ['Ina', 'Bas'][i], t: 10 - i, ...(more || {}) })); openRaceNews(); });
      await sleep(300);
      await p.evaluate(() => document.querySelector('#modalBox .nw-heart[data-pid="pIna"]').click()); await sleep(500);
      await p.evaluate(() => document.querySelector('#nwClose').click()); await sleep(300);
      t.ok(evs(p, 'heart_out').some(e => e.to === 'Ina' && e.where === 'sheet'), 'a heart from the news sheet', evs(p, 'heart_out'));
      const news = evs(p, 'rank_news');
      t.ok(news.length === 1 && news[0].n === 2 && news[0].hearts === 1 && typeof news[0].s === 'number', 'rank_news: items, seconds, hearts', news);
      // a heart from a row, one from a card; a figure on the race track opens its card
      await p.evaluate(() => { renderRanking(); }); await sleep(300);
      await p.evaluate(() => document.querySelector('#rankList .heart-btn[data-pid="pCor"]:not(.news-heart)').click()); await sleep(300);
      await p.evaluate(() => document.querySelector('#hmNone').click()); await sleep(600);
      await p.evaluate(() => closeModal()); await sleep(200);
      t.ok(evs(p, 'heart_out').some(e => e.to === 'Cor' && e.where === 'row'), 'a heart from a row', evs(p, 'heart_out'));
      await p.evaluate(() => openRankCard('pDirk')); await sleep(300);
      await p.evaluate(() => document.querySelector('#rcHeart').click()); await sleep(300);
      await p.evaluate(() => document.querySelector('#hmNone').click()); await sleep(600);
      await p.evaluate(() => closeModal()); await sleep(200);
      t.ok(evs(p, 'heart_out').some(e => e.to === 'Dirk' && e.where === 'card'), 'a heart from a card', evs(p, 'heart_out'));
      const fig = await p.evaluate(() => { const b = document.querySelector('#rankList .rfig[data-pid]:not(.me)'); if (!b) return ''; b.click(); return b.dataset.pid; });
      await sleep(300);
      t.ok(fig && evs(p, 'card').some(e => e.pid === fig && e.src === 'track' && e.rk >= 1), 'card: from the race track, with the place', evs(p, 'card'));
      await p.evaluate(() => closeModal());
      // Speel ends the visit
      const played = await p.evaluate(() => { const b = document.querySelector('#rankList #rkPlay'); if (!b) return false; b.click(); return true; });
      await sleep(400);
      if (played) t.ok(evs(p, 'rank_play').length === 1 && [0, 1].includes(evs(p, 'rank_play')[0].missing), 'rank_play: missing stars or not', evs(p, 'rank_play'));
      else await p.evaluate(() => show('home'));
      await sleep(200);
      const close = evs(p, 'rank_close');
      t.ok(close.length === 1 && close[0].scopes === 'De Jansens,world' && close[0].tabs === 'week,all' && close[0].scrollPct === 100 && close[0].hearts === 3 && close[0].cards >= 2 && close[0].to, 'rank_close: lists and tabs seen, scroll, hearts, cards, where to', close);
      t.eq(evs(p, 'click').filter(e => ['cbWorld', 'rkWeek', 'rkPlay', 'famGoal', 'nwClose'].includes(e.id) && e.id !== 'nwClose').length, 0, 'no plain clicks for the ones with their own event', evs(p, 'click'));
      t.ok(short(p), 'every text at most 40 characters');
      t.eq(p.errors, [], 'no errors on the page');
    },
  },
  {
    name: 'click log: board tiles and typing fields are not logged, a quick double tap counts once',
    async run(t, { startLevel, sleep }) {
      const taps = p => evs(p, 'click');
      const p = await t.phone({ state: { level: 5, name: 'Tine', pid: 'test-tap' }, clock: false });
      await startLevel(p, 5); await sleep(600);
      const before = taps(p).length;
      const tapped = await p.evaluate(() => { const tiles = [...document.querySelectorAll('#board .tile')].slice(0, 6); for (const el of tiles) el.click(); document.querySelector('#board').click(); return tiles.length; });
      t.eq(tapped, 6, 'six tiles tapped');
      await sleep(400);
      t.eq(taps(p).length, before, 'tapping tiles and the board logs no click');
      await p.evaluate(() => { const i = document.createElement('input'); i.type = 'text'; i.id = 'typeHere'; document.body.appendChild(i); i.click(); i.remove(); });
      await p.evaluate(() => show('home')); await sleep(300);
      const n0 = taps(p).length;
      await p.evaluate(() => { const b = document.querySelector('#home button[id]'); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
      await sleep(400);
      const after = taps(p);
      t.eq(after.length - n0, 1, 'two taps on one button within 400 ms: one event', after.slice(n0));
      t.ok(!after.some(e => e.id === 'typeHere'), 'a text field is never logged');
      const id = after[after.length - 1].id;
      await sleep(450);
      await p.evaluate(sel => document.querySelector(sel).dispatchEvent(new MouseEvent('click', { bubbles: true })), '#' + id);
      await sleep(400);
      t.eq(taps(p).length - n0, 2, 'the same button again after 400 ms counts again');
    },
  },
  {
    name: 'click log: nothing is logged for a player without a name, nor once 300 events wait unsent',
    async run(t, { sleep }) {
      const p = await t.phone({ state: { level: 1, name: undefined }, clock: false });
      await p.evaluate(() => { show('shop'); show('home'); });
      await sleep(300);
      const q = await p.evaluate(() => JSON.parse(localStorage.getItem('omamj.logq') || '[]'));
      t.ok(!q.some(e => e.k === 'scr' || e.k === 'click'), 'no screen or tap events before the name', q.map(e => e.k));
      const p2 = await t.phone({ state: { level: 5, name: 'Tine', pid: 'test-tap' }, clock: false });
      const n = await p2.evaluate(() => {
        flushing = true;   // (as if a send is under way: nothing leaves, the queue only grows)
        localStorage.setItem('omamj.logq', JSON.stringify(Array.from({ length: 300 }, (_, i) => ({ k: 'end', t: i }))));
        show('shop'); show('home');
        return JSON.parse(localStorage.getItem('omamj.logq')).filter(e => e.k === 'scr' || e.k === 'click').length;
      });
      t.eq(n, 0, 'a full queue keeps room for level results: no screen or tap events are added');
    },
  },
];
