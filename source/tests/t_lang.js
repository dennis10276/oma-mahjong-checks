/* English: every text has both languages, the switch in the settings works, and Mama starts in
   English with grandma's extra help. */
'use strict';
const fs = require('fs'), path = require('path');
const MAMA = 'pmv13884fc9vndv';      // in START_ENGLISH (js/rules.js); the database is fake here
const homeTexts = p => p.evaluate(() => ['#btnPlay b', '#btnLevels b', '#btnShop b', '#btnRanking b'].map(s => document.querySelector(s).textContent));
const windLetters = p => p.evaluate(() => [27, 28, 29, 30].map(k => (Tiles.faceHTML('classic', k).match(/class="cn"[^>]*>(\w)</) || [])[1]).join(''));

module.exports = [
  {
    name: 'lang: the Dutch greeting says "oma" only to grandma, not to the rest of the family',
    async run(t) {
      const p = await t.phone({ state: { level: 6 } });
      const greet = () => p.evaluate(() => { renderHome(); return document.querySelector('#greet').textContent; });
      t.ok(!/oma/i.test(await greet()), 'a family player is greeted without "oma"');
      t.ok(/^Goede(nacht|morgen|middag|navond)!/.test(await greet()), 'still a Dutch greeting');
      await p.evaluate(() => { S.cfg = { ...(S.cfg || {}), super: true }; });
      t.ok(/, oma!/.test(await greet()), 'grandma (grandma mode) is greeted with "oma"');
    },
  },
  {
    name: 'lang: every text used in the game exists in every language of LANGS',
    async run(t, { WWW }) {
      const p = await t.phone({});
      const keys = await p.evaluate(() => Object.fromEntries(Object.entries(TEXT).map(([k, v]) => [k, Array.isArray(v) && v.length === Object.keys(LANGS).length && v.every(x => x !== '' && x != null && typeof x === typeof v[0])])));
      const bad = Object.entries(keys).filter(([, ok]) => !ok).map(([k]) => k);
      t.eq(bad, [], 'every text has one version per language of LANGS, of the same kind');
      const src = [path.join(WWW, 'index.html'), path.join(WWW, 'tiles.js'), ...fs.readdirSync(path.join(WWW, 'js'), { recursive: true }).map(f => path.join(WWW, 'js', f)).filter(f => f.endsWith('.js'))].map(f => fs.readFileSync(f, 'utf8')).join('\n');
      const used = new Set([...src.matchAll(/\btx\('(\w+)'[,)]/g), ...src.matchAll(/data-t(?:-label)?="(\w+)"/g)].map(m => m[1]));
      const missing = [...used].filter(k => !(k in keys) && k !== 'key');
      t.eq(missing, [], 'no text is missing');
    },
  },
  {
    name: 'lang: only the free helpers of the main game are named Hint and Schudden, and a refused buy has a text for every reason',
    async run(t) {
      const p = await t.phone({});
      const all = await p.evaluate(() => Object.entries(TEXT).flatMap(([k, v]) => v.flatMap(x => typeof x === 'function' ? [x(1, 2, 3), x('not_enough_coins'), x('week_limit')] : Array.isArray(x) ? x : [x]).map(s => [k, String(s)])));
      t.eq(all.filter(([k, s]) => !/^(shuffleBtn|hintBtn|mh[A-Z])/.test(k) && /Hint|Schudden|Shuffle|💡|🔀/.test(s)).map(([k]) => k), [], 'Spieken and Steen terugleggen are the helpers now');
      const reasons = ['not_enough_coins', 'week_limit', 'stock_full', 'gift_pending', 'already_owned', 'already_claimed', 'whatever'];
      const msgs = await p.evaluate(rs => [0, 1].map(i => rs.map(r => TEXT.shopBuyFail[i](r))), reasons);
      for (const l of msgs) t.eq(new Set(l).size, reasons.length, 'a different text for each reason');
      t.eq(msgs[0][3], 'Je cadeau wordt nog verstuurd', 'gift_pending says the gift is still being sent');
    },
  },
  {
    name: 'lang: switching to English in the settings changes the whole game, and back',
    async run(t, { startLevel, click, sleep }) {
      const p = await t.phone({ state: { level: 6, theme: 'classic' } });
      t.eq(await homeTexts(p), ['Spelen', 'Levels', 'Winkel', 'Ranglijst'], 'Dutch to start with');
      t.eq(await windLetters(p), 'OZWN', 'Dutch wind letters');
      await click(p, '#btnSettings'); await sleep(250);
      await click(p, '.lp[data-lang="en"]'); await sleep(250);
      t.ok((await p.evaluate(() => document.querySelector('#modalBox').innerText)).includes('Language'), 'the settings are in English right away');
      await p.evaluate(() => document.querySelector('#modal').classList.add('hidden'));
      t.eq(await homeTexts(p), ['Play', 'Levels', 'Shop', 'Rankings'], 'home screen in English');
      t.eq(await p.evaluate(() => document.documentElement.lang), 'en', 'page language');
      t.eq(await windLetters(p), 'ESWN', 'English wind letters');
      // it stays English after closing the app
      await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(300);
      t.eq(await homeTexts(p), ['Play', 'Levels', 'Shop', 'Rankings'], 'still English after reopening');
      await startLevel(p, 6);
      t.eq(await p.evaluate(() => [document.querySelector('#gameTitle').textContent, document.querySelector('#btnPeek b').textContent, document.querySelector('#btnUndo b').textContent]), ['Level 6', 'Peek', 'Undo'], 'game screen in English');
      // and back to Dutch
      await p.evaluate(() => { __mj.show('home'); setLang('nl'); }); await sleep(250);
      t.eq(await homeTexts(p), ['Spelen', 'Levels', 'Winkel', 'Ranglijst'], 'back to Dutch');
    },
  },
  {
    name: 'lang: a third language can join: its own words where it has them, English for the rest, never Dutch',
    async run(t, { click, sleep }) {
      const p = await t.phone({ state: { level: 12, name: 'Tester', theme: 'classic', lang: 'xx' } });
      t.eq(await homeTexts(p), ['Play', 'Levels', 'Shop', 'Rankings'], 'a save in a language this version does not know: English');
      await p.evaluate(() => { LANGS.xx = { name: 'Xxish', flag: '🏳️', locale: 'de-DE' }; TEXT.shop[2] = 'Xshop'; applyLang(); __mj.show('home'); });
      t.eq(await homeTexts(p), ['Play', 'Levels', 'Xshop', 'Rankings'], 'its own word, and English for what it lacks');
      t.eq(await p.evaluate(() => [langNow(), document.documentElement.lang, locale()]), ['xx', 'xx', 'de-DE'], 'the game, the page, the dates');
      t.eq(await windLetters(p), 'ESWN', 'the winds without letters of their own are the English ones');
      // everything with a name of its own outside TEXT: not one falls back to the Dutch name where there is an English one
      t.eq(await p.evaluate(() => Object.values(SHOP_CATALOG).flat().filter(it => it.nl).flatMap(it => [[shopName(it), it.en ?? it.nl], [shopSub(it), it.subEn]]).filter(([a, b]) => a !== b).length), 0, 'the shop');
      t.ok(await p.evaluate(() => Remind.plan({ remind: { on: true, asked: true, daily: true, hour: 12 }, lang: 'xx', done: {}, streak: 0, fam: null }, Date.now())
        .map(n => n.title + n.text + n.go).every((x, i, all) => all.length > 1 && !/puzzel|klaar|spelen/i.test(x))), 'the reminders');
      // the settings offer it; the button of the lessons walks through all of them and comes back
      await click(p, '#btnSettings'); await sleep(250);
      t.eq(await p.evaluate(() => [...document.querySelectorAll('.lp[data-lang]')].map(b => b.textContent.trim())), ['Nederlands', 'English', 'Xxish'], 'the settings');
      t.eq(await p.evaluate(() => [0, 1, 2].map(() => { const ask = nextLangAsk(); S.lang = nextLang(); return ask + S.lang; })),
        ['🇳🇱 Nederlands?nl', '🇬🇧 English?en', '🏳️ Xxish?xx'], 'the button to the next language');
      t.eq(p.errors, [], 'no errors');
    },
  },
  {
    name: 'lang: a new player starts in English, on a phone set to Dutch in Dutch; who already plays keeps their language',
    async run(t, { click, sleep }) {
      const isLang = p => p.evaluate(() => [langNow(), document.documentElement.lang, JSON.parse(localStorage.getItem('omamj.v1')).lang]);
      for (const [locale, want, title] of [['de-DE', 'en', 'Lesson 1 of 3'], ['en-US', 'en', 'Lesson 1 of 3'], ['nl-NL', 'nl', 'Les 1 van 3'], ['nl-BE', 'nl', 'Les 1 van 3']]) {
        const p = await t.phone({ state: null, locale });
        t.eq(await isLang(p), [want, want, want], locale + ': the game, the page and the save');
        t.eq((await homeTexts(p))[0], want === 'en' ? 'Play' : 'Spelen', locale + ': the home screen');
        await click(p, '#btnPlay');
        await p.waitForFunction(() => document.querySelector('#lessonTitle'), null, { timeout: 8000 });
        t.eq(await p.evaluate(() => document.querySelector('#lessonTitle').textContent), title, locale + ': the first lesson');
        if (locale === 'de-DE') {   // their own choice wins, also after closing the app
          await click(p, '#lessonLang'); await sleep(200);
          await p.reload(); await p.waitForFunction(() => window.__mjReady); await sleep(300);
          t.eq(await isLang(p), ['nl', 'nl', 'nl'], 'picked Dutch in the lesson: it stays Dutch');
        }
        t.eq(p.errors, [], 'no errors');
        await p.ctx.close();
      }
      // who already plays: an old save without a language is Dutch, whatever the phone says; a picked language stays
      const old = await t.phone({ state: { level: 12 }, locale: 'en-US' });
      t.eq(await old.evaluate(() => [langNow(), S.lang]), ['nl', undefined], 'an old player on an English phone stays Dutch');
      const picked = await t.phone({ state: { level: 12, lang: 'en' }, locale: 'nl-NL' });
      t.ok(await picked.evaluate(() => langNow() === 'en'), 'an English player on a Dutch phone stays English');
      // a language picked on the website (same address) goes along into the game
      const site = await t.phone({ state: null, locale: 'nl-NL', init: () => localStorage.setItem('lang', 'en') });
      t.eq(await site.evaluate(() => [S.lang, S.langAuto]), ['en', undefined], 'English picked on the website');
    },
  },
  {
    name: 'lang: when a file does not load, the bar that says so is in the language of the game',
    async run(t, { browser, server }) {
      for (const [locale, save, site, want] of [['en-US', null, '', 'en'], ['nl-NL', null, '', 'nl'], ['nl-NL', null, 'en', 'en'],
        ['en-US', { level: 12 }, '', 'nl'], ['nl-NL', { level: 12, lang: 'en' }, '', 'en']]) {
        const ctx = await browser.newContext({ locale });
        await ctx.route(/firebasedatabase\.app|googleapis\.com/, r => r.abort());
        await ctx.route(/\/js\/lang\.js/, r => r.abort());   // the file with the texts itself is missing
        await ctx.addInitScript(([save, site]) => { if (save) localStorage.setItem('omamj.v1', JSON.stringify(save)); if (site) localStorage.setItem('lang', site); }, [save, site]);
        const p = await ctx.newPage();
        await p.goto(server.url);
        await p.waitForSelector('#loadErr', { timeout: 8000 });
        const text = await p.evaluate(() => document.querySelector('#loadErr').textContent);
        t.ok(want === 'nl' ? /^Er ging iets mis/.test(text) : /^Something went wrong while loading/.test(text), `${locale}, ${save ? 'plays already' : 'new'}${site ? ', picked ' + site + ' on the website' : ''}: ${want}`, text);
        // the next start, with every file there, is in that language too
        await ctx.unroute(/\/js\/lang\.js/); await p.reload(); await p.waitForFunction(() => window.__mjReady === true, null, { timeout: 8000 });
        t.eq(await p.evaluate(() => langNow()), want, `${locale}: the next start`);
        await ctx.close();
      }
    },
  },
  {
    name: 'lang: a player who comes back on a new phone gets their own language back, unless they picked one here',
    async run(t) {
      const p = await t.phone({ state: null, locale: 'en-US' });
      const back = (keep, events) => p.evaluate(([keep, events]) => langOf(buildRestoredSave('test-back', { name: 'Tester', level: 5 }, events, {}, keep)), [keep, events]);
      const told = lang => ({ k: 'help_msg', t: 1, lang });
      t.eq(await back({ lang: 'en', langAuto: 1 }, []), 'nl', 'from before the English start: Dutch, as always');
      t.eq(await back({ lang: 'en', langAuto: 1 }, [told('en'), told('nl')]), 'nl', 'played in Dutch last');
      t.eq(await back({ lang: 'nl', langAuto: 1 }, [told('en')]), 'en', 'played in English');
      t.eq(await back({ lang: 'en' }, [told('nl')]), 'en', 'picked on this phone: that wins');
    },
  },
  {
    name: 'lang: Mama starts in English (not in grandma mode); grandma stays Dutch',
    async run(t) {
      const p = await t.phone({ state: { name: 'Mama', pid: MAMA, level: 12 } });
      t.ok(await p.evaluate(() => langNow() === 'en' && !careMode()), 'English, normal game');
      t.eq(await homeTexts(p), ['Play', 'Levels', 'Shop', 'Rankings'], 'home screen in English');
      await p.evaluate(() => { setLang('nl'); __mj.show('home'); });
      t.eq((await homeTexts(p))[0], 'Spelen', 'her own choice wins');
      const q = await t.phone({ state: { name: 'OmaFenny', pid: 'test-oma' } });
      t.ok(await q.evaluate(() => careMode() && langNow() === 'nl'), 'grandma: care mode, Dutch');
    },
  },
  {
    name: 'lang: Dutch and English have exactly the same layout (home, settings, prizes, how-to-play, tasks), on small and big phones',
    async run(t, { sleep }) {
      const measure = async (lang, size) => {
        const p = await t.phone({ state: { name: 'Daan', pid: 'test-daan', level: 12, lang }, size, init: () => { Math.random = () => .5; } });   // (the same home tip in both languages: a longer one by chance wraps differently)
        await p.evaluate(() => __mj.show('home')); await sleep(400);
        const home = await p.evaluate(() => ['#btnPlay', '#btnDaily', '#btnLevels', '#btnShop', '#btnTrophies', '#btnRanking', '#nextUnlock'].map(s => { const e = document.querySelector(s); return [e.offsetTop, e.offsetHeight, e.offsetWidth]; }));   // (offset*: not moved by the pulse animation)
        const fits = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.row2 .mid-btn b')].every(b => b.scrollWidth <= b.clientWidth + 1));
        await p.evaluate(() => document.querySelector('#btnSettings').click()); await sleep(500);
        const rows = await p.evaluate(() => [...document.querySelectorAll('#modalBox .set-row')].map(r => r.offsetHeight));
        const more = {};
        await p.evaluate(() => { document.querySelector('#modal').classList.add('hidden'); __mj.show('trophies'); }); await sleep(300);
        more.trophies = await p.evaluate(() => [...document.querySelectorAll('#trophies .prow, #trophies .cup')].map(c => c.offsetHeight).join());
        for (const [k, js] of [['intro', 'showIntro()'], ['tasks', "__mj.show('home'); document.querySelector('#btnTasks').click()"]]) {
          await p.evaluate(js); await sleep(500);
          more[k] = await p.evaluate(() => [...document.querySelectorAll('#modalBox > *')].map(e => e.offsetHeight).join());
          await p.evaluate(() => document.querySelector('#modal').classList.add('hidden'));
        }
        await p.ctx.close();
        return { home, rows, fits, more };
      };
      for (const size of [[390, 760], [360, 640]]) {
        const nl = await measure('nl', size), en = await measure('en', size);
        t.eq(en.home, nl.home, `${size[0]}px: home screen buttons in the same place and size`);
        t.eq(en.rows, nl.rows, `${size[0]}px: settings rows the same height`);
        t.ok(nl.fits && en.fits, `${size[0]}px: nothing sticks out of the screen or its button`, { nl: nl.fits, en: en.fits });
        t.eq(en.more, nl.more, `${size[0]}px: prizes, how-to-play and tasks the same`);
      }
    },
  },
];
