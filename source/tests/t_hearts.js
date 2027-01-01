/* Hearts between family members (with a fake database shared by two phones). */
'use strict';

/* The page a heart opens on (contact/heart_window.js): it writes the message, and only then it can be closed.
   page: what it says once it is written ('' = there is none); shut: closes it the way a player does */
const page = async (p, ms = 12000) => { await p.waitForSelector('#modal:not(.hidden) #modalBox.heart-window.written', { timeout: ms }).catch(() => { }); return p.evaluate(() => document.querySelector('#modal:not(.hidden) #modalBox.heart-window.written')?.innerText || ''); };
// the button only works once the heart has arrived and its message is all there, so press it then
const shut = async p => { await p.waitForSelector('#modalBox.written #hOk', { timeout: 15000 }); await p.click('#modalBox.written #hOk'); };

module.exports = [
  {
    // a heart sent from a family news line said nothing about why
    name: 'hearts: a heart from a family news line takes its reason along as the message; the receiver reads it on the heart page right after the welcome card',
    async run(t, { FakeDB, sleep, modal, click }) {
      const line = (name, level) => ({ name, avatar: '🙂', level, points: level * 100, t: 1, wk: '2026-10-05', wkPts: 100 });
      const db = new FakeDB({ scores: { pSanne: line('Sanne', 61), pLotte: line('Lotte', 274), pKees: line('Opa Kees', 37) } });
      const news = [{ k: 'level', id: 'pLotte', n: 'Lotte', lv: 274 }, { k: 'daily', id: 'pKees', n: 'Opa Kees' }];
      const sender = async (lang, pid = 'pSanne') => {
        const p = await t.phone({ db, state: { pid, name: 'Sanne', level: 61, lang } });
        await p.evaluate(() => fetchOnline()); await sleep(400);
        await p.evaluate(items => { S.rkNews = items.map((i, n) => ({ ...i, d: raceToday(), t: 9 - n })); save(); }, news);
        return p;
      };
      const inbox = pid => Object.values(db.get('plays/msg-' + pid) || {}).map(m => [m.from, m.k, [m.m0, m.m1, m.m2].filter(Boolean).join('')]);
      // the sheet "Vandaag in de familie": one tap
      const s = await sender('nl');
      await s.evaluate(() => openRaceNews()); await sleep(400);
      const before = await s.evaluate(() => document.querySelector('#modalBox').innerText);
      await s.click('#modalBox .nw-heart[data-pid="pLotte"]'); await sleep(600);
      t.eq(inbox('pLotte'), [['pSanne', 'msg', 'Level\u00a0274, knap!']], 'the reason goes along, as an ordinary message (an older game shows it as one)');
      t.ok(db.get('hearts/pLotte/pSanne/t') > 0, 'with its heart');
      t.eq(await s.evaluate(() => document.querySelector('#modalBox').innerText.replace('❤️', '💛')), before, 'the sheet itself says nothing new');
      await s.evaluate(() => document.querySelector('#modalBox .nw-heart[data-pid="pLotte"]').click()); await sleep(400);
      t.eq(inbox('pLotte').length, 1, 'one heart a day: a second tap sends nothing');
      await s.click('#modalBox .nw-heart[data-pid="pKees"]'); await sleep(600);
      t.eq(inbox('pKees'), [['pSanne', 'msg', 'Dagpuzzel gehaald, knap!']], 'each kind of news has its own reason');
      // the receiver: right after the welcome card
      const r = await t.phone({ db, state: { pid: 'pLotte', name: 'Lotte', level: 274, wbDay: '', giftDay: '' } });
      await r.waitForSelector('#modalBox.welcome-card', { timeout: 8000 }); await sleep(300);
      t.eq(await r.evaluate(() => document.querySelectorAll('#modalBox .wb-heart').length), 0, 'the card leaves the words to the page');
      await r.evaluate(() => document.querySelector('#wbClose').click());
      const got = await page(r); t.ok(/Sanne/.test(got) && got.includes('“Level\u00a0274, knap!”'), 'on the page, where a typed message stands', got);
      // and without a card
      const k = await t.phone({ db, state: { pid: 'pKees', name: 'Opa Kees', level: 37 } });
      await page(k);
      t.ok(/Sanne/.test((await modal(k) || {}).text) && /“Dagpuzzel gehaald, knap!”/.test((await modal(k) || {}).text), 'on the page', await modal(k));
      // the news line on the ranking: its heart opens the choice of a message; "Alleen een hartje" takes the reason, a chosen message goes instead
      db.set('plays/msg-pLotte', null); db.set('hearts/pLotte', null);
      const e = await sender('en', 'pSanne2');
      await e.evaluate(() => __mj.show('ranking')); await sleep(700);
      t.eq(await e.evaluate(() => document.querySelector('#ranking .news-heart')?.dataset.why), 'Level\u00a0274, well done!', 'the line\'s heart knows its reason, in the sender\'s language');
      await e.evaluate(() => document.querySelector('#ranking .news-heart').click()); await sleep(400);
      await click(e, '#hmNone'); await sleep(700);
      t.eq(inbox('pLotte'), [['pSanne2', 'msg', 'Level\u00a0274, well done!']], '"Just a heart" from the news line sends the reason');
      const c = await sender('nl', 'pSanne3');
      await c.evaluate(() => __mj.show('ranking')); await sleep(700);
      await c.evaluate(() => document.querySelector('#ranking .news-heart').click()); await sleep(400);
      await click(c, '.msg-pick .mp'); await sleep(700);
      t.eq(inbox('pLotte').filter(m => m[0] === 'pSanne3').map(m => m[2]), ['Goed bezig! 💪'], 'a chosen message goes instead of the reason');
      // a heart from a family row has no reason
      t.eq(await c.evaluate(() => [...document.querySelectorAll('#ranking .heart-btn:not(.news-heart)')].filter(b => b.dataset.why).length), 0, 'a heart on a family row has none');
      // every kind of news has a reason in both languages, and the bad-word filter lets each through
      const all = await c.evaluate(() => {
        const items = ['daily', 'level', 'cup', 'pass', 'riser', 'join'].map(k => ({ k, id: 'pX', n: 'Lotte', lv: 274, c: 'gold', m: 'Opa Kees' })), out = {};
        for (const lang of ['nl', 'en']) { S.lang = lang; out[lang] = items.map(i => [i.k, newsWhy(i), !!TEXT['news_' + i.k], Words.refused(newsWhy(i))]); }
        S.lang = 'nl';
        return out;
      });
      for (const lang of ['nl', 'en']) {
        t.eq(all[lang].filter(x => !x[1] || !x[2] || x[3] || /\.$/.test(x[1]) || x[1].length > 40), [], `${lang}: a short reason for every kind, none refused`, all[lang]);
      }
      t.eq([all.nl[1][1], all.en[1][1], all.nl[2][1]], ['Level\u00a0274, knap!', 'Level\u00a0274, well done!', '🥇 Goud, gefeliciteerd!'], 'the words');
      t.eq([...s.errors, ...r.errors, ...e.errors, ...c.errors], [], 'no page errors');
    },
  },
  {
    name: 'hearts: send, the page right after her next win, and "gezien" for the sender',
    async run(t, { FakeDB, startLevel, solve, modal, click, sleep }) {
      const db = new FakeDB({ scores: {} });
      const oma = await t.phone({ db, state: { level: 10, pid: 'pOma', name: 'Oma Test', avatar: '👵', wk: { id: '2026-10-05', pts: 9000 }, lvlPts: { 1: 9000 } } });
      const me = await t.phone({ db, state: { level: 3, pid: 'pMe', name: 'Klein Test', avatar: '😊', wk: { id: '2026-10-05', pts: 1400 }, lvlPts: { 1: 1400 } } });
      for (const p of [oma, me]) await p.evaluate(() => __mj.pushScore());
      await sleep(500);
      // the family list comes from the database (test players are shown to test players)
      t.ok(db.get('scores/pOma/points') > 0, 'Oma\'s score in the database', db.get('scores/pOma'));
      await me.evaluate(() => fetchOnline()); await me.evaluate(() => __mj.show('ranking')); await sleep(800);
      t.ok((await me.evaluate(() => document.querySelector('#rankList').innerText)).includes('Oma Test'), 'Oma in the family box');
      await me.evaluate(() => __mj.sendHeart('pOma', 'Oma Test')); await sleep(400);
      const pick = await modal(me);
      t.ok(pick && /Hartje voor Oma Test/.test(pick.title) && /Goed bezig/.test(pick.text), 'choose a message', pick);
      await click(me, '.msg-pick .mp'); await sleep(700);
      t.eq((await modal(me) || {}).title, 'Hartje verstuurd!', 'sent pop-up');
      t.ok(db.get('hearts/pOma/pMe'), 'heart in the database');
      await click(me, '#hsOk');
      // Oma finishes a level: Volgende brings the heart, and then the next board (the owner, 30 Dec 2026: "only after a windscreen or in the main page or in the family ranking")
      await startLevel(oma, 10);
      await solve(oma, 3000);
      await oma.waitForFunction(() => S.pendingHearts.length === 1, null, { timeout: 8000 });
      await click(oma, '#wNext');
      const got = await page(oma);
      t.ok(/Klein Test/.test(got) && /Goed bezig! 💪/.test(got), 'Oma sees the heart and its message', got);
      t.eq(await oma.evaluate(() => [G.level, G.done]), [10, true], 'before the next board');
      await shut(oma);
      t.ok(await oma.waitForFunction(() => curScreen === 'game' && G.level === 11 && modalFree(), null, { timeout: 15000 }).then(() => true, () => false), 'then the next board');
      t.ok(Object.values(db.get('plays/msg-pOma') || {}).some(m => m.from === 'pMe' && m.m0 === 'Goed bezig! 💪'), 'message stored');
      await sleep(1500);
      const h = db.get('hearts/pOma/pMe');
      t.ok(h && h.t < 0, 'marked as seen in the database', h);
      await me.evaluate(() => { __mj.show('home'); }); await sleep(200);
      await me.evaluate(() => Con.lookSent()); await sleep(800);
      await me.evaluate(() => __mj.show('ranking')); await sleep(1500);
      await me.evaluate(() => document.querySelector('#rankList .rrow[data-pid="pOma"] .rn').click()); await sleep(300);   // 2.02 H: on the card
      const st = await me.evaluate(() => document.querySelector('#modalBox .rc-more')?.textContent || '');
      t.ok(/hartje is gezien/.test(st), 'sender sees "gezien" on her card', st);
    },
  },
  {
    // the owner, 30 Dec 2026: "make it that they don't pop up in levels"
    name: 'hearts: a heart that arrives during a level shows nothing there and stops nothing; it waits for home',
    async run(t, { FakeDB, startLevel, sleep }) {
      const db = new FakeDB({ scores: {} });
      const oma = await t.phone({ db, state: { level: 8, pid: 'pOma', name: 'Oma Live' } });
      await startLevel(oma, 8); await sleep(1000);
      const ht = Date.now() + 1000;
      await oma.evaluate(t => { S.heartsSeen.pMe = t; }, ht - 864e5);   // (she read the old one)
      db.set('plays/msg-pOma/-m1', { k: 'msg', t: ht, from: 'pMe', name: 'Klein', m0: 'Je kan het, oma!' });
      db.set('plays/msg-pOma/-m0', { k: 'msg', t: ht - 864e5, from: 'pMe', name: 'Klein', m0: 'Oud berichtje' });
      db.set('hearts/pOma/pMe', { name: 'Klein', t: ht });
      await oma.waitForFunction(() => S.pendingHearts.length > 0, null, { timeout: 12000 });
      await sleep(1500);
      t.eq(await oma.evaluate(() => [curScreen, __mj.G.done, modalFree(), S.pendingHearts.map(h => h.msg)]), ['game', false, true, ['Je kan het, oma!']], 'the level goes on, nothing over it, the heart waits');
      t.ok(db.get('hearts/pOma/pMe/t') > 0, 'the sender is not told yet that it was seen');
      await oma.evaluate(() => __mj.show('home'));
      const got = await page(oma);
      t.ok(/Je kan het, oma!/.test(got) && !/Oud berichtje/.test(got), 'on home, with its own message (not an old one)', got);
      await shut(oma); await sleep(300);
      t.eq([await oma.evaluate(() => S.pendingHearts.length), db.get('hearts/pOma/pMe/t') < 0, oma.errors], [0, true, []], 'told once, and the sender hears it');
    },
  },
  // the owner, 30 Dec 2026: "the message is like slowly written on screen. And you can only exit that message once it's fully done writing"
  // and "if the message is large, make the heart get smaller and smaller as the message increases"
  {
    name: 'hearts: the page writes the message and cannot be closed before it is all there; a longer message makes the heart smaller, never the buttons',
    async run(t, { FakeDB, sleep }) {
      const texts = ['Goed zo!', 'Wat goed van jou, je bent al zo ver gekomen!', 'Wat heb je dat goed gedaan vandaag, ik ben zo trots op jou! Kom je zondag weer koffie drinken met ons allemaal? Dikke kus!'];
      for (const [size, lang] of [[[392, 785], 'nl'], [[320, 568], 'en']]) {
        const p = await t.phone({ size, db: new FakeDB({ scores: {} }), state: { level: 12, pid: 'test-ann', name: 'Ann', lang } }), at = size.join('x');
        await sleep(400);
        const look = () => p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), box = document.querySelector('#modalBox');
          return { heart: Math.round(r('.hw-heart').height), top: Math.round(r('.hw-buttons').top), ok: Math.round(r('#hOk').height), fits: box.scrollHeight <= box.clientHeight + 1 && r('#modalBox').bottom <= innerHeight + 1,
            seen: document.querySelector('.hw-text span').textContent, open: !document.querySelector('#modal').classList.contains('hidden') }; });
        const ends = [];
        for (const msg of texts) {
          await p.evaluate(msg => { closeModal(); S.pendingHearts = [{ from: 'test-bob', name: 'Bob', t: 1, msg }]; RULES.hearts.arrive = { flyMs: 0, growMs: 0 }; RULES.hearts.write = { waitMs: 300, letterMs: 300, maxMs: 2500 }; HeartWindow.show([...S.pendingHearts]); }, msg);
          await sleep(500);
          const early = await look();
          await p.evaluate(() => { document.querySelector('#hOk').click(); document.querySelector('[data-heart-reply]').click(); });
          await p.mouse.click(8, 8); await p.keyboard.press('Escape'); await sleep(60);
          const still = await look();
          t.ok(still.open && still.seen.length < msg.length + 2 && early.seen.length < msg.length + 2, `${at}: half written it stays, whatever is tapped`, { early, still });
          t.eq(await p.evaluate(() => S.pendingHearts.length), 1, `${at}: and it does not count as read`);
          t.ok((await page(p)).includes(`“${msg}”`), `${at}: then every word is there`);
          t.eq(await p.evaluate(() => S.pendingHearts.length), 0, `${at}: now it is read`);
          await sleep(600);   // (the heart's last step)
          const end = await look(); ends.push(end);
          t.eq([end.fits, end.top, end.ok], [true, early.top, early.ok], `${at}: it fits, and the buttons stood in their place from the start`, { early, end });
          await shut(p); await sleep(250);
          t.ok(await p.evaluate(() => modalFree()), `${at}: now it closes`);
        }
        t.ok(ends[0].heart > ends[2].heart + 20 && ends[0].heart >= ends[1].heart && ends[1].heart > ends[2].heart && ends[2].heart >= 35, `${at}: the longer the message, the smaller the heart`, ends.map(e => e.heart));
        t.eq(p.errors, [], 'no page errors');
        await p.ctx.close();
      }
    },
  },
  // the owner, 31 Dec 2026: "I want the pink and the heart to slowly fill the screen from small and that it arrives from the side like a heart, and
  // then have full screen and start this"; and the same night: the pink "should only show up later, not while it's flying with the heart"
  {
    name: 'hearts: a yellow heart flies in small from the side, pink comes only after it has landed and fills the whole screen, and only then the page begins; the second heart and a phone with less movement skip it',
    async run(t, { FakeDB, sleep }) {
      for (const size of [[392, 785], [320, 568], [800, 1280]]) {
        const p = await t.phone({ size, db: new FakeDB({ scores: {} }), state: { level: 12, pid: 'test-ann', name: 'Ann' } }), at = size.join('x');
        await sleep(400);
        // every movement stands still at the moment asked for (ms), so a slow computer sees the same
        const look = ms => p.evaluate(ms => {
          const box = document.querySelector('#modalBox');
          document.querySelector('#modal').getAnimations({ subtree: true }).forEach(a => { if (a.effect.target.closest('.hw-pink') || a.effect.target.closest('.hw-heart') && !a.animationName) { a.pause(); a.currentTime = ms; } });
          const path = document.querySelector('.hw-pink path'), r = path?.getBoundingClientRect(), h = document.querySelector('.hw-heart .heart-big').getBoundingClientRect(), m = path?.getScreenCTM().inverse();
          const pink = (x, y) => !!path && path.isPointInFill(new DOMPoint(x, y).matrixTransform(m));
          const all = [box, box.parentElement, document.scrollingElement], slid = Math.max(...all.map(e => { e.scrollLeft = 999; const x = e.scrollLeft; e.scrollLeft = 0; return x; }));
          return { slid, left: Math.round(h.left), wide: Math.round(h.width), middle: Math.round(h.left + h.width / 2), pink: r && Math.round(r.width), corners: [[1, 1], [innerWidth / 2, 1], [innerWidth - 1, 1], [1, innerHeight - 1], [innerWidth - 1, innerHeight - 1]].map(c => pink(...c)),
            page: [...box.children].filter(e => !e.matches('.hw-heart') && getComputedStyle(e).opacity !== '0').length, behind: getComputedStyle(document.querySelector('#modal')).backgroundImage, text: document.querySelector('.hw-text span').textContent };
        }, ms);
        await p.evaluate(() => { closeModal(); RULES.hearts.arrive = { flyMs: 60000, landMs: 60000, growMs: 60000 }; S.pendingHearts = [{ from: 'test-bob', name: 'Bob', t: 1, msg: 'Goed zo!' }, { from: 'test-eva', name: 'Eva', t: 2, msg: 'Knap!' }]; HeartWindow.show([...S.pendingHearts]); });
        const [start, flying, there, landed, half, full] = [await look(0), await look(30000), await look(60000), await look(119900), await look(150000), await look(179900)];
        t.eq([start, flying, there, landed, half, full].map(l => l.slid), Array(6).fill(0), `${at}: the page can't be pushed sideways while the heart comes in`);
        t.ok(start.left >= size[0] - 1 && start.wide < 90, `${at}: the heart starts small, outside the right edge`, start);
        t.ok(Math.abs(there.middle - size[0] / 2) <= 2 && there.wide > start.wide && there.wide < size[0] / 2, `${at}: it is in its place at the end of the flight, a bit bigger`, there);
        t.eq([start, flying, there, landed].map(l => l.pink), [0, 0, 0, 0], `${at}: no pink while the heart flies and lands`);
        t.ok(half.pink > 20 && full.pink > half.pink * 2, `${at}: only then the pink comes, and it grows`, { half, full });
        t.eq(full.corners, [true, true, true, true, true], `${at}: at the end every corner is pink`);
        t.eq([start, flying, there, landed, half, full].map(l => [l.page, l.behind, l.text]), Array(6).fill([0, 'none', '']), `${at}: until then the old screen is behind it, and nothing of the page is seen or written`);
        await p.evaluate(() => { document.querySelector('#hOk').click(); }); await p.keyboard.press('Escape');
        t.eq(await p.evaluate(() => S.pendingHearts.length), 2, `${at}: a tap does not close it`);
        await p.evaluate(() => document.querySelector('#modal').getAnimations({ subtree: true }).forEach(a => { if (a.playState === 'paused') a.finish(); }));
        t.ok(/“Goed zo!”/.test(await page(p)), `${at}: then the page writes the message`);
        t.eq(await p.evaluate(() => [document.querySelectorAll('.hw-pink').length, getComputedStyle(document.querySelector('.hw-buttons')).opacity !== '0' || 'fading']), [0, true], `${at}: the pink heart is gone, the buttons are there`);
        await shut(p);
        t.eq(await p.evaluate(() => [document.querySelectorAll('.hw-pink').length, document.querySelector('#modalBox').classList.contains('arriving')]), [0, false], `${at}: the second heart comes without it`);
        await page(p); await shut(p); await sleep(250);
        await p.emulateMedia({ reducedMotion: 'reduce' });
        await p.evaluate(() => HeartWindow.show([{ from: 'test-bob', name: 'Bob', t: 3, msg: 'Hoi' }]));
        t.eq(await p.evaluate(() => document.querySelectorAll('.hw-pink').length), 0, `${at}: a phone set to less movement skips it`);
        t.eq(p.errors, [], 'no page errors');
        await p.ctx.close();
      }
    },
  },
  {
    name: 'hearts: the family ranking opens a heart that waits; a report closes back onto the heart',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: {} }), init: () => { window.__familyLaunch = true; }, state: { level: 12, pid: 'test-ann', name: 'Ann' } });
      await sleep(500);
      await p.evaluate(() => { closeModal(); show('shop'); });
      await p.evaluate(() => Con.heartsCome([{ from: 'test-bob', name: 'Bob', t: 1, msg: 'Hoi Ann' }])); await sleep(700);
      t.eq(await p.evaluate(() => [modalFree(), S.pendingHearts.length]), [true, 1], 'not in the shop');
      await p.evaluate(() => show('ranking'));
      t.ok(/“Hoi Ann”/.test(await page(p)), 'on the ranking');
      await p.evaluate(() => document.querySelector('#modalBox .msg-report').click()); await sleep(300);
      t.ok(!await p.evaluate(() => document.querySelector('#modalBox').classList.contains('heart-window')), 'the report opens');
      await p.evaluate(() => (document.querySelector('#modalBox .btn2') || document.querySelector('#modalBox button:last-of-type')).click()); await sleep(400);
      t.ok(/“Hoi Ann”/.test(await page(p)), 'closed: the heart again, written');
      await shut(p); await sleep(300);
      t.eq([await p.evaluate(() => modalFree()), p.errors], [true, []], 'and it closes');
    },
  },
  // 28 Dec 2026, the code review: the database keeps one heart per sender, so a second one hid the text of the first
  {
    name: 'hearts: two hearts from one sender, the first with a text: every text shows, after the card and without one, and only once',
    async run(t, { FakeDB, sleep }) {
      const H = 36e5, one = 'Hoe was de dokter?', two = 'Slaap lekker straks!';
      // what is in the database after a heart yesterday and one an hour ago: one heart, and the texts that went along
      const boxOf = (now, texts) => new FakeDB({ scores: {}, hearts: { 'test-oma': { 'test-riet': { name: 'Riet', t: now - H } } },
        plays: { 'test-msg-oma': Object.fromEntries(texts.map(([m0, ago], i) => ['m' + i, { k: 'msg', from: 'test-riet', name: 'Riet', t: now - ago, m0 }])) } });
      const now = await (async () => { const p = await t.phone({ db: new FakeDB({ scores: {} }) }); const n = await p.evaluate(() => Date.now()); await p.ctx.close(); return n; })();
      // every page in turn: what it says, how many hearts back it offers, if it fits; and it is closed
      const read = async p => { const out = []; while (await page(p, 12000)) { out.push(await p.evaluate(() => { const b = document.querySelector('#modalBox'); return [(b.querySelector('.hw-text')?.textContent || '').replace(/[“”]/g, ''), b.querySelectorAll('[data-heart-reply]').length,
        b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1 && b.getBoundingClientRect().right <= innerWidth + 1 && b.getBoundingClientRect().bottom <= innerHeight + 1]; })); await shut(p); await sleep(150); if (await p.evaluate(() => modalFree())) break; } return out; };
      const kept = p => p.evaluate(() => ({ left: S.pendingHearts.length, count: S.stats?.hearts, seen: S.heartsSeen['test-riet'] }));
      const cases = [['two texts', [[one, 24 * H], [two, H]], [one, two]], ['only the first has a text', [[one, 24 * H]], [one]], ['only the second has a text', [[two, H]], [two]]];
      const runs = [];
      for (const lang of ['nl', 'en']) for (const card of [true, false]) for (const c of cases) if (lang === 'nl' || c === cases[0]) runs.push([lang, card, c]);
      const run = async ([lang, card, [what, texts, want]]) => {
        const db = boxOf(now, texts), where = `${lang}, ${card ? 'after the card' : 'no card'}, ${what}`;
        const p = await t.phone({ db, size: [320, 568], state: { pid: 'test-oma', name: 'Oma', level: 12, lang, ...(card ? { wbDay: '' } : {}) } });
        if (card) {
          await p.waitForSelector('#modalBox.welcome-card', { timeout: 8000 });
          t.eq(await p.evaluate(() => [...document.querySelectorAll('#modalBox .wb-msg')].filter(e => e.textContent.includes('“')).length), 0, `${where}: no words in the card`);
          await p.evaluate(() => document.querySelector('#wbClose').click());
        }
        const pages = await read(p), got = await kept(p);
        t.eq(pages.map(x => x[0]).filter(Boolean), want, `${where}: the texts`);
        t.eq(pages.filter(x => x[1] !== 1 || !x[2]), [], `${where}: each page fits and offers one heart back`);
        t.eq([got.left, got.seen], [0, now - H], `${where}: nothing left over`);
        t.eq(got.count, texts.some(([, ago]) => ago > H) ? 2 : 1, `${where}: the count of hearts`);
        await sleep(200);
        t.eq(db.get('hearts/test-oma/test-riet/t'), -(now - H), `${where}: the sender hears it was seen`);
        await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await sleep(1200);
        const again = await kept(p);
        t.eq([await p.evaluate(() => !!document.querySelector('#modal:not(.hidden) #modalBox.heart-window')), again.left, again.count], [false, 0, got.count], `${where}: not again after a reload`);
        await p.ctx.close();
      };
      for (let i = 0; i < runs.length; i += 3) await Promise.all(runs.slice(i, i + 3).map(run));
    },
  },
  {
    name: 'hearts: a text that was read does not come back with the next heart: not on this phone, not on a second one, not after no internet',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: {} }), state: { pid: 'test-oma', name: 'Oma', level: 12 } });
      const got = await p.evaluate(async () => {
        const T = Date.now(), H = 36e5, from = 'test-riet', texts = l => l.map(h => h.msg || '');
        const real = [dbGet, Inbox.mine]; let heart, box = [], off = false;
        const msg = (m0, t) => ({ key: m0, kind: 'text', m: { k: 'msg', from, name: 'Riet', t, m0 } });
        dbGet = async path => path.startsWith('hearts/') ? { [from]: { name: 'Riet', t: heart } } : null;
        Inbox.mine = async () => { if (off) throw new Error('no internet'); return box; };
        const out = {};
        // no internet halfway: nothing counts as seen, everything comes at the next look
        box = [msg('een', T - 48 * H), msg('twee', T - 24 * H)]; heart = T - 24 * H; off = true;
        out.offline = [texts(await Con.newHearts()), S.heartsSeen[from] || 0]; off = false;
        out.first = texts(await Con.newHearts()); out.same = texts(await Con.newHearts());
        box.push(msg('drie', T - H)); heart = T - H;
        out.next = texts(await Con.newHearts());
        // a second phone that saw nothing itself, but looked after the first one read them
        S.heartsSeen = {}; heart = -(T - 24 * H); box = box.slice(0, 2);
        out.second = texts(await Con.newHearts());
        box.push(msg('drie', T - H)); heart = T - H;
        out.secondNext = texts(await Con.newHearts());
        // a text that is newer than the heart just read waits for its own heart
        S.heartsSeen = { [from]: T - 24 * H }; box.push(msg('vier', T - H / 2));
        out.early = texts(await Con.newHearts());
        // an older version: the text of the heart that was read came a few seconds after it
        S.heartsSeen = { [from]: T - 24 * H }; box = [msg('gelezen', T - 24 * H + 4000), msg('nieuw', T - H)];
        out.older = texts(await Con.newHearts());
        // the copy of the save, made while two hearts wait: on the other phone both come, and what was read before them does not
        const l = [msg('oud', T - 72 * H), msg('een', T - 48 * H), msg('twee', T - 24 * H)];
        S.heartsSeen = { [from]: T - 48 * H - 120001 }; box = l; heart = T - 24 * H;   // (as t_save_copy.js finds it in the copy)
        out.copy = texts(await Con.newHearts());
        [dbGet, Inbox.mine] = real;
        // the card has room for the first only: the sender's heart does not count as seen before the last one was
        const sent = []; const send = dbSend; dbSend = async (path, v) => { if (path.startsWith('hearts/')) sent.push(v.t); return { ok: true }; };
        const a = { from, name: 'Riet', t: T - 9, msg: 'a' }, b = { from, name: 'Riet', t: T - 5, msg: 'b' };
        S.pendingHearts = [b]; markHeartsSeen([a]); out.half = sent.length;
        S.pendingHearts = []; markHeartsSeen([b, a]); out.marked = sent.map(t => t + T); sent.length = 0;
        // the card leaves both texts to the page right after it, and neither counts as seen
        S.giftDay = ''; S.pendingHearts = [a, b]; openWelcome();
        out.room = [[...document.querySelectorAll('#modalBox .wb-msg')].map(e => e.innerText), S.pendingHearts.map(h => h.msg), sent.length];
        // a report goes with the text it stands at
        const was = [RULES.circles.on, openReport]; RULES.circles.on = true; openReport = (id, name, msg) => { (out.report ??= []).push(msg); };
        RULES.hearts.write = { waitMs: 0, letterMs: 0, maxMs: 0 }; S.pendingHearts = []; HeartWindow.show([a, b]);
        for (let i = 0; i < 2; i++) { while (!document.querySelector('#modalBox.written')) await new Promise(r => setTimeout(r, 30)); document.querySelector('#modalBox .msg-report').click(); document.querySelector('#hOk').click(); }
        [RULES.circles.on, openReport] = was; dbSend = send;
        return out;
      });
      t.eq(got, { offline: [[], 0], first: ['een', 'twee'], same: [], next: ['drie'], second: [], secondNext: ['drie'], early: ['drie'], older: ['nieuw'], copy: ['een', 'twee'], half: 0, marked: [5], room: [[], ['a', 'b'], 0], report: ['a', 'b'] }, 'each text once');
    },
  },
  // 27 Dec 2026, found by the bug hunt: the win screen came over a heart of the second before, which already counted as read
  {
    name: 'hearts: a heart that comes in after the last tile, when the tray is full or during play waits for home',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: {} }), state: { level: 12, pid: 'test-ann', name: 'Ann', wbDay: '' } });
      await sleep(500);
      const comes = when => p.evaluate(async when => {
        closeModal(); localStorage.removeItem('omamj.cur'); S.pendingHearts = []; __mj.startSun(7);
        while (!G || !G.o.sun || G.level !== 7 || document.querySelector('#buildMsg')) await new Promise(r => setTimeout(r, 50));
        if (when === 'won') win();
        if (when === 'full') { G.busy = true; G.tray = G.tiles.slice(0, SLOTS); }
        Con.heartsCome([{ from: 'test-bob', name: 'Bob', t: 1 }]);
        return [!!document.querySelector('#modal:not(.hidden) #modalBox.heart-window'), S.pendingHearts.map(h => h.name)];
      }, when);
      t.eq(await comes('playing'), [false, ['Bob']], 'during play: it waits');
      t.eq(await comes('full'), [false, ['Bob']], 'the tray is full: it waits');
      t.eq(await comes('won'), [false, ['Bob']], 'the board is won: it waits');
    },
  },
  // 27 Dec 2026, found by the bug hunt: a challenge opened over the short heart moment, and neither could be read
  {
    name: 'hearts: while a heart stands on home nothing opens over it; the challenge comes right after it, and so does a second heart',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: {} }), state: { level: 12, pid: 'test-ann', name: 'Ann', wbDay: '' } });
      await p.evaluate(() => { closeModal(); show('home'); Popups.holdFor(() => false); });
      const now = () => p.evaluate(() => [!!document.querySelector('#modal:not(.hidden) #modalBox.heart-window'), document.querySelector('#modalBox').innerText.match(/Bob|Cor/)?.[0], !modalFree()]);
      await sleep(1000); await p.evaluate(() => closeModal());
      await p.evaluate(() => { if (!Popups.may('heart')) { Popups.once('gift', () => {}); Popups.next(); } });   // (this visit had its pop-up)
      t.ok(await p.evaluate(() => Popups.may('heart')), 'the moment for a heart');
      await p.evaluate(() => {
        Con.heartsCome([{ from: 'test-bob', name: 'Bob', t: 1 }]);
        window.chalOffer = (x, then) => openModal('<h2>challenge ' + x.code + '</h2>');
        Con.asks.push({ code: 'abc' }); Con.lookedNow(); return Con.look();
      });
      t.eq(await now(), [true, 'Bob', true], 'the heart alone');
      await p.evaluate(() => Con.heartsCome([{ from: 'test-cor', name: 'Cor', t: 2 }]));
      t.eq(await now(), [true, 'Bob', true], 'a second heart waits too');
      await shut(p); await p.waitForFunction(() => /Cor/.test(document.querySelector('#modalBox').innerText) && !modalFree(), null, { timeout: 8000 }).catch(() => { });
      t.eq(await now(), [true, 'Cor', true], 'then the second one');
      await shut(p);
      await p.waitForFunction(() => /challenge abc/.test(document.querySelector('#modalBox').innerText) && !modalFree(), null, { timeout: 4000 });
      t.eq((await now())[0], false, 'and the challenge last, by itself');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  // 22 Dec 2026: one failed read of the messages showed the heart without its text, marked it as seen, and the text never came
  ...[['the connection drops', r => r.abort()], ['the server is busy (503)', r => r.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":"busy"}' })]].map(([how, fail]) => ({
    name: `hearts: a heart whose message cannot be read waits, unseen, and then shows with its text (${how})`,
    async run(t, { FakeDB, sleep }) {
      const NOW = Date.parse('2026-10-07T15:00:00'), card = name => ({ name, avatar: '🙂', points: 10, level: 9, j: 1, t: 1, online: 0, wk: '2026-10-05', wkPts: 0, wkV: 2, stars: 3 });
      const db = new FakeDB({ scores: {}, founders: { count: 9 }, myCircles: { 'test-oma': { c1: 1 } },
        circles: { c1: { name: 'Fam', owner: 'test-oma', kind: 'extra', cap: 8, n: 2, t: 1, members: { 'test-lisa': card('Lisa'), 'test-oma': card('Oma') } } } });
      let bad = true, failed = 0;
      const p = await t.phone({ db, init: () => { window.__familyLaunch = true; }, state: { pid: 'test-oma', name: 'Oma', level: 20 },
        routes: [[/\/msgs\/test-oma\.json/, r => bad && !(r.request().headers().accept || '').includes('event-stream') ? (failed++, fail(r)) : db.handle(r)]] });
      await p.evaluate(() => window.__mjBoot); await p.evaluate(() => closeModal());
      db.set('msgs/test-oma/m1', { k: 'msg', t: NOW - 6e4, from: 'test-lisa', name: 'Lisa', c: 'c1', m0: 'Ik kom morgen langs' });
      db.set('hearts/test-oma/test-lisa', { name: 'Lisa', t: NOW - 6e4 });
      await p.evaluate(() => Con.lookHearts()); await sleep(400);
      const seen = () => p.evaluate(() => modalFree() ? '' : document.querySelector('#modalBox').innerText);
      t.ok(failed > 0, 'the read of the messages failed');
      t.ok(!/Lisa/.test(await seen()), 'no heart without its text', await seen());
      t.ok(db.get('hearts/test-oma/test-lisa/t') > 0, 'and Lisa is not told that it was seen');
      bad = false;
      await p.evaluate(() => Con.lookHearts());   // (the look of every half minute, main.js)
      await page(p);
      t.ok(/Lisa/.test(await seen()) && /Ik kom morgen langs/.test(await seen()), 'the heart with its text', await seen());
      await sleep(400);
      t.ok(db.get('hearts/test-oma/test-lisa/t') < 0, 'now it is seen');
      t.eq(await p.evaluate(() => Con.newHearts()), [], 'shown once');
      t.eq(p.errors, [], 'no page errors');
    },
  })),
];
