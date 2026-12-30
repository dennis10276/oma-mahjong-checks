/* Hearts between family members (with a fake database shared by two phones). */
'use strict';

module.exports = [
  {
    // a heart sent from a family news line said nothing about why
    name: 'hearts: a heart from a family news line takes its reason along as the message; the receiver reads it in the welcome card',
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
      // the receiver: the welcome card's balloon
      const r = await t.phone({ db, state: { pid: 'pLotte', name: 'Lotte', level: 274, wbDay: '', giftDay: '' } });
      await r.waitForSelector('#modalBox.welcome-card', { timeout: 8000 }); await sleep(300);
      t.eq(await r.evaluate(() => [...document.querySelectorAll('#modalBox .wb-heart')].map(e => [e.querySelector('.wb-bub b').textContent.trim(), e.querySelector('.wb-msg').textContent])), [['Sanne 💛', '“Level\u00a0274, knap!”']], 'in the balloon, where a typed message stands');
      // and the hearts pop-up
      const k = await t.phone({ db, state: { pid: 'pKees', name: 'Opa Kees', level: 37 } });
      await k.waitForFunction(() => /Dagpuzzel gehaald, knap!/.test(document.querySelector('#modalBox')?.innerText || ''), null, { timeout: 8000 }).catch(() => { });
      t.ok(/Sanne/.test((await modal(k) || {}).text) && /“Dagpuzzel gehaald, knap!”/.test((await modal(k) || {}).text), 'in the hearts pop-up', await modal(k));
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
    name: 'hearts: send, pop up on home after her level, and "gezien" for the sender',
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
      // remember what Oma's screen shows when a heart arrives (it may come at home or during the level)
      await oma.evaluate(() => { for (const n of ['showHearts', 'heartPop']) { const f = window[n]; window[n] = function (...a) { const r = f.apply(this, a); setTimeout(() => { window.__heartTexts = (window.__heartTexts || []).concat(document.querySelector(n === 'showHearts' ? '#modalBox' : '#heartPop').innerText); }, 50); return r; }; } });
      await me.evaluate(() => __mj.sendHeart('pOma', 'Oma Test')); await sleep(400);
      const pick = await modal(me);
      t.ok(pick && /Hartje voor Oma Test/.test(pick.title) && /Goed bezig/.test(pick.text), 'choose a message', pick);
      await click(me, '.msg-pick .mp'); await sleep(700);
      t.eq((await modal(me) || {}).title, 'Hartje verstuurd!', 'sent pop-up');
      t.ok(db.get('hearts/pOma/pMe'), 'heart in the database');
      await click(me, '#hsOk');
      // Oma finishes a level: Volgende opens the next board, the heart is not put between the two (24 Dec 2026: fewer pop-ups); she sees it on home
      await startLevel(oma, 10);
      await solve(oma, 3000);
      await click(oma, '#wNext'); await sleep(2500);
      t.eq(await oma.evaluate(() => [curScreen, G.level, modalFree()]), ['game', 11, true], 'the next board at once, no pop-up between');   // (the heart came as the short moment during the level, or waits for home)
      await oma.evaluate(() => __mj.show('home')); await sleep(1500);
      let seen = false, msgSeen = false;
      const steps = [];
      for (let i = 0; i < 8 && !seen; i++) {
        const m = await modal(oma); steps.push(m && m.title);
        if (m && /hartje/i.test(m.text)) { seen = true; msgSeen = /Goed bezig! 💪/.test(m.text) && /Klein Test/.test(m.text); }
        else if (await oma.evaluate(() => !!document.querySelector('#heartPop.on'))) { seen = true; msgSeen = /Goed bezig! 💪/.test(await oma.evaluate(() => document.querySelector('#heartPop').innerText)); }
        else if (m && m.buttons.length) { await click(oma, '#' + (m.buttons.find(b => b !== 'trSee' && b !== 'wMenu') || m.buttons[0])); await sleep(1200); }
        else await sleep(800);
      }
      t.log(steps);
      const texts = await oma.evaluate(() => window.__heartTexts || []);
      if (texts.length) { seen = true; msgSeen = msgSeen || texts.some(x => /Goed bezig! 💪/.test(x) && /Klein Test/.test(x)); }
      const popped = seen || await oma.evaluate(() => !!document.querySelector('#heartPop.on'));
      t.ok(popped, 'Oma sees the heart', steps);
      t.ok(msgSeen, 'and the message with it');
      t.ok(Object.values(db.get('plays/msg-pOma') || {}).some(m => m.from === 'pMe' && m.m0 === 'Goed bezig! 💪'), 'message stored');
      await sleep(1500);
      const h = db.get('hearts/pOma/pMe');
      t.ok(h && h.t < 0, 'marked as seen in the database', h);
      await me.evaluate(() => { __mj.show('home'); }); await sleep(200);
      await me.evaluate(() => checkSentHearts()); await sleep(800);
      await me.evaluate(() => __mj.show('ranking')); await sleep(1500);
      await me.evaluate(() => document.querySelector('#rankList .rrow[data-pid="pOma"] .rn').click()); await sleep(300);   // 2.02 H: on the card
      const st = await me.evaluate(() => document.querySelector('#modalBox .rc-more')?.textContent || '');
      t.ok(/hartje is gezien/.test(st), 'sender sees "gezien" on her card', st);
    },
  },
  {
    name: 'hearts: a heart arrives during a level without stopping the game',
    async run(t, { FakeDB, startLevel, sleep }) {
      const db = new FakeDB({ scores: {} });
      const oma = await t.phone({ db, state: { level: 8, pid: 'pOma', name: 'Oma Live' } });
      await startLevel(oma, 8); await sleep(1000);
      const ht = Date.now() + 1000;
      await oma.evaluate(t => { S.heartsSeen.pMe = t; }, ht - 864e5);   // (she read the old one)
      db.set('plays/msg-pOma/-m1', { k: 'msg', t: ht, from: 'pMe', name: 'Klein', m0: 'Je kan het, oma!' });
      db.set('plays/msg-pOma/-m0', { k: 'msg', t: ht - 864e5, from: 'pMe', name: 'Klein', m0: 'Oud berichtje' });
      db.set('hearts/pOma/pMe', { name: 'Klein', t: ht });
      let shown = false;
      for (let i = 0; i < 40 && !shown; i++) { await sleep(250); shown = await oma.evaluate(() => !!document.querySelector('#heartPop.on')); }
      t.ok(shown, 'heart pops up in the level');
      const pop = await oma.evaluate(() => document.querySelector('#heartPop').innerText);
      t.ok(/Je kan het, oma!/.test(pop) && !/Oud berichtje/.test(pop), 'with its own message (not an old one)', pop);
      if (shown) { await oma.evaluate(() => document.querySelector('#heartPop').click()); await sleep(300); }
      t.ok(await oma.evaluate(() => !__mj.G.done), 'level still going');
    },
  },
  // 28 Dec 2026, the code review: the database keeps one heart per sender, so a second one hid the text of the first
  {
    name: 'hearts: two hearts from one sender, the first with a text: every text shows, on the card and in the pop-up, and only once',
    async run(t, { FakeDB, sleep }) {
      const H = 36e5, one = 'Hoe was de dokter?', two = 'Slaap lekker straks!';
      // what is in the database after a heart yesterday and one an hour ago: one heart, and the texts that went along
      const boxOf = (now, texts) => new FakeDB({ scores: {}, hearts: { 'test-oma': { 'test-riet': { name: 'Riet', t: now - H } } },
        plays: { 'test-msg-oma': Object.fromEntries(texts.map(([m0, ago], i) => ['m' + i, { k: 'msg', from: 'test-riet', name: 'Riet', t: now - ago, m0 }])) } });
      const now = await (async () => { const p = await t.phone({ db: new FakeDB({ scores: {} }) }); const n = await p.evaluate(() => Date.now()); await p.ctx.close(); return n; })();
      const look = p => p.evaluate(() => ({ texts: [...document.querySelectorAll('#modalBox .wb-msg, #modalBox .heart-msg')].map(e => e.innerText.split('”')[0].replace('“', '').trim()),
        backs: document.querySelectorAll('#modalBox [data-back], #modalBox [data-heart-reply]').length, left: S.pendingHearts.length, count: S.stats?.hearts, seen: S.heartsSeen['test-riet'],
        fits: (b => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= innerWidth && b.getBoundingClientRect().bottom <= innerHeight + 1)(document.querySelector('#modalBox')) }));
      const cases = [['two texts', [[one, 24 * H], [two, H]], [one, two]], ['only the first has a text', [[one, 24 * H]], [one]], ['only the second has a text', [[two, H]], [two]]];
      const runs = [];
      for (const lang of ['nl', 'en']) for (const card of [true, false]) for (const c of cases) if (lang === 'nl' || c === cases[0]) runs.push([lang, card, c]);
      const run = async ([lang, card, [what, texts, want]]) => {
        const db = boxOf(now, texts), where = `${lang}, ${card ? 'card' : 'pop-up'}, ${what}`;
        const p = await t.phone({ db, size: [320, 568], state: { pid: 'test-oma', name: 'Oma', level: 12, lang, ...(card ? { wbDay: '' } : {}) } });
        for (let i = 0; i < 40 && !(await look(p)).texts.length; i++) await sleep(150);
        const got = await look(p);
        t.eq(got.texts, want, `${where}: the texts`);
        t.eq([got.backs, got.left, got.seen, got.fits], [1, 0, now - H, true], `${where}: one heart back, nothing left over, it fits`);
        t.eq(got.count, texts.some(([, ago]) => ago > H) ? 2 : 1, `${where}: the count of hearts`);
        await sleep(200);
        t.eq(db.get('hearts/test-oma/test-riet/t'), -(now - H), `${where}: the sender hears it was seen`);
        await p.reload(); await p.waitForFunction(() => window.__mjReady === true); await sleep(1200);
        const again = await look(p);
        t.eq([again.texts, again.count], [[], got.count], `${where}: not again after a reload`);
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
        out.offline = [texts(await fetchHearts()), S.heartsSeen[from] || 0]; off = false;
        out.first = texts(await fetchHearts()); out.same = texts(await fetchHearts());
        box.push(msg('drie', T - H)); heart = T - H;
        out.next = texts(await fetchHearts());
        // a second phone that saw nothing itself, but looked after the first one read them
        S.heartsSeen = {}; heart = -(T - 24 * H); box = box.slice(0, 2);
        out.second = texts(await fetchHearts());
        box.push(msg('drie', T - H)); heart = T - H;
        out.secondNext = texts(await fetchHearts());
        // a text that is newer than the heart just read waits for its own heart
        S.heartsSeen = { [from]: T - 24 * H }; box.push(msg('vier', T - H / 2));
        out.early = texts(await fetchHearts());
        // an older version: the text of the heart that was read came a few seconds after it
        S.heartsSeen = { [from]: T - 24 * H }; box = [msg('gelezen', T - 24 * H + 4000), msg('nieuw', T - H)];
        out.older = texts(await fetchHearts());
        // the copy of the save, made while two hearts wait: on the other phone both come, and what was read before them does not
        const l = [msg('oud', T - 72 * H), msg('een', T - 48 * H), msg('twee', T - 24 * H)];
        S.heartsSeen = { [from]: T - 48 * H - 120001 }; box = l; heart = T - 24 * H;   // (as t_save_copy.js finds it in the copy)
        out.copy = texts(await fetchHearts());
        [dbGet, Inbox.mine] = real;
        // the card has room for the first only: the sender's heart does not count as seen before the last one was
        const sent = []; const send = dbSend; dbSend = async (path, v) => { if (path.startsWith('hearts/')) sent.push(v.t); return { ok: true }; };
        const a = { from, name: 'Riet', t: T - 9, msg: 'a' }, b = { from, name: 'Riet', t: T - 5, msg: 'b' };
        S.pendingHearts = [b]; markHeartsSeen([a]); out.half = sent.length;
        S.pendingHearts = []; markHeartsSeen([b, a]); out.marked = sent.map(t => t + T); sent.length = 0;
        // with the gift on the card there is room for one balloon: the second text waits for the pop-up right after it
        S.giftDay = ''; S.pendingHearts = [a, b]; openWelcome();
        out.room = [[...document.querySelectorAll('#modalBox .wb-msg')].map(e => e.innerText), S.pendingHearts.map(h => h.msg), sent.length];
        // a report goes with the text it stands at
        const was = [RULES.circles.on, openReport]; RULES.circles.on = true; openReport = (id, name, msg) => { (out.report ??= []).push(msg); };
        S.pendingHearts = []; showHearts([a, b]); document.querySelectorAll('#modalBox .msg-report').forEach(x => x.click());
        [RULES.circles.on, openReport] = was; dbSend = send;
        return out;
      });
      t.eq(got, { offline: [[], 0], first: ['een', 'twee'], same: [], next: ['drie'], second: [], secondNext: ['drie'], early: ['drie'], older: ['nieuw'], copy: ['een', 'twee'], half: 0, marked: [5], room: [['“a”'], ['b'], 0], report: ['a', 'b'] }, 'each text once');
    },
  },
  // 27 Dec 2026, found by the bug hunt: the win screen came over a heart of the second before, which already counted as read
  {
    name: 'hearts: a heart that comes in after the last tile, or when the tray is full, waits for home; during play it is there at once',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: {} }), state: { level: 12, pid: 'test-ann', name: 'Ann', wbDay: '' } });
      await sleep(500);
      const comes = when => p.evaluate(async when => {
        closeModal(); localStorage.removeItem('omamj.cur'); S.pendingHearts = []; document.querySelector('#heartPop.on')?.click(); __mj.startSun(7);
        while (!G || !G.o.sun || G.level !== 7 || document.querySelector('#buildMsg')) await new Promise(r => setTimeout(r, 50));
        if (when === 'won') win();
        if (when === 'full') { G.busy = true; G.tray = G.tiles.slice(0, SLOTS); }
        deliverHearts([{ from: 'test-bob', name: 'Bob', t: 1 }]);
        return [!!document.querySelector('#heartPop.on'), S.pendingHearts.map(h => h.name)];
      }, when);
      t.eq(await comes('playing'), [true, []], 'during play: at once');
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
      const now = () => p.evaluate(() => [!!document.querySelector('#heartPop.on'), document.querySelector('#heartPop').innerText.match(/Bob|Cor/)?.[0], !modalFree()]);
      await sleep(1000); await p.evaluate(() => closeModal());
      await p.evaluate(() => { if (!Popups.may('heart')) { Popups.once('gift', () => {}); Popups.next(); } });   // (this visit had its pop-up)
      t.ok(await p.evaluate(() => Popups.may('heart')), 'the moment for the short heart');
      await p.evaluate(() => {
        deliverHearts([{ from: 'test-bob', name: 'Bob', t: 1 }]);
        window.chalOffer = (x, then) => openModal('<h2>challenge ' + x.code + '</h2>');
        chalAsks.push({ code: 'abc' }); chalLookAt = Date.now(); return chalLook();
      });
      t.eq(await now(), [true, 'Bob', false], 'the heart alone');
      await p.evaluate(() => deliverHearts([{ from: 'test-cor', name: 'Cor', t: 2 }]));
      t.eq(await now(), [true, 'Bob', false], 'a second heart waits too');
      await p.evaluate(() => document.querySelector('#heartPop').click());
      t.eq(await now(), [true, 'Cor', false], 'then the second one');
      await p.evaluate(() => document.querySelector('#heartPop').click());
      await p.waitForFunction(() => /challenge abc/.test(document.querySelector('#modalBox').innerText) && !modalFree(), null, { timeout: 4000 });
      t.eq((await now())[0], false, 'and the challenge last, by itself');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  // 28 Dec 2026, found by the bug hunt: a pop-up that opened while the heart stood there lay over it, and the heart already counted as read
  {
    name: 'hearts: a pop-up that opens while a heart shows waits behind it; the first tap closes the heart, the pop-up stays',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB({ scores: {} }), state: { level: 12, pid: 'test-ann', name: 'Ann', wbDay: '' } });
      await sleep(500);
      await p.evaluate(() => { closeModal(); show('ranking'); Popups.holdFor(() => false); heartPop([{ from: 'test-bob', name: 'Bob', t: 1 }]); openModal('<h2>later</h2><button class="big" id="laterGo">Go</button>'); });
      await sleep(700);
      const top = () => p.evaluate(() => {
        const at = sel => { const r = document.querySelector(sel).getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); };
        const heart = document.querySelector('#heartPop.on .hp-card');
        return [!!heart && heart.contains(at('#heartPop .hp-card')), at('#laterGo')?.id === 'laterGo', !modalFree()];
      });
      t.eq(await top(), [true, false, true], 'the heart lies on top, the pop-up waits behind it');
      await p.mouse.click(12, 12); await sleep(700);
      t.eq(await top(), [false, true, true], 'one tap: the heart is gone, the pop-up is still there');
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
      await p.evaluate(() => checkHearts()); await sleep(400);
      const seen = () => p.evaluate(() => (modalFree() ? '' : document.querySelector('#modalBox').innerText) + (document.querySelector('#heartPop.on')?.innerText || ''));
      t.ok(failed > 0, 'the read of the messages failed');
      t.ok(!/Lisa/.test(await seen()), 'no heart without its text', await seen());
      t.ok(db.get('hearts/test-oma/test-lisa/t') > 0, 'and Lisa is not told that it was seen');
      bad = false;
      await p.evaluate(() => checkHearts());   // (the look of every half minute, main.js)
      await p.waitForFunction(() => /Ik kom morgen langs/.test(document.querySelector('#modalBox')?.innerText || ''), null, { timeout: 6000 }).catch(() => { });
      t.ok(/Lisa/.test(await seen()) && /Ik kom morgen langs/.test(await seen()), 'the heart with its text', await seen());
      await sleep(400);
      t.ok(db.get('hearts/test-oma/test-lisa/t') < 0, 'now it is seen');
      t.eq(await p.evaluate(() => fetchHearts()), [], 'shown once');
      t.eq(p.errors, [], 'no page errors');
    },
  })),
];
