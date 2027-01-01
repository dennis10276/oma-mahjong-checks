/* The tab Releases of the live dashboard (dash/live/release.js, owner's yes 2026-12-23): what it shows for everything the server can
   say (what is live, next and later, and the buttons Release, Back and Verplaats), and what a press sends. The server's side is tested in functions/test/release.test.js and t_release_run.js. */
'use strict';
const path = require('path');
const Panel = require('../site/dash/live/release.js');

const MIN = 60e3, T = Date.UTC(2026, 11, 24, 9, 0), SHA = 'a'.repeat(40);   // 10:00 on the owner's clock
const PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const ready = (over = {}) => ({ sha: SHA, v: '1.0.18', build: 214, t: T - 30 * MIN, items: [{ say: 'Nieuwe knoppen op het beginscherm', pic: 'p0' }, { say: 'Wie het spel open laat liggen, is niet meer “Online”' }], ...over });
const live = (over = {}) => ({ v: '1.0.17', t: T - 32 * 60 * MIN, back: { v: '1.0.16', num: '2.02.16', t: T - 60 * 60 * MIN }, ...over });
const run = (over = {}) => ({ id: T - 5 * MIN, what: 'release', trial: false, v: '1.0.18', state: 'check', t: T - 4 * MIN, ...over });
const plan = () => ({ t: T, versions: [{ v: '1.0.17', t: T, items: [{ say: 'The live thing' }] }, { v: '1.0.16', t: T, items: [{ say: 'Old' }] }, { v: '1.0.15', t: T, items: [] }],
  parts: [{ id: 'run', say: 'The run', to: 'next', built: true, pic: 'p0' }, { id: 'menu', say: 'The menu', to: 'next', built: true }, { id: 'bar', say: 'The rush', to: 'next', waits: 'you', waitsFor: 'The bar' },
    { id: 'err', say: 'Error reports', to: 'next', waits: 'work' }, { id: 'logo', say: 'The logo', to: 'after', waits: 'you', waitsFor: 'A, B or C' }, { id: 'fam', say: 'The family screen', to: 'play', waits: 'work' }] });
const over = (state, more = {}) => run({ state, end: T - MIN, ...more });
// what he reads (tags away), and whether the two buttons can be pressed
function see(data, rehearse) {
  const V = Panel.view(data, T, rehearse), html = Panel.html(V, { p0: PIC });
  const btn = what => { const m = new RegExp(`data-press="${what}" (disabled)?`).exec(html); return !m ? 'none' : m[1] ? 'shut' : 'open'; };
  return { kind: V.kind, html, text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), go: btn('release'), back: btn('back'), why: (html.match(/class="why"/g) || []).length };
}

module.exports = [
  {
    name: 'release panel: each state says what is going on, and a shut button always says why',
    async run(t) {
      const newer = { t: T, items: [], shut: 'nothing' };
      const L18 = live({ v: '1.0.18', t: T, back: { v: '1.0.17', num: '2.02.17', t: T } });
      const cases = [
        // name, data, kind, release, back, words
        ['ready', { ready: ready(), live: live() }, 'ready', 'open', 'open', ['Zet 1.0.18 live', '2 van 2 klaar', 'Gepland voor vr 25 dec', 'nummer 214', 'ongeveer 10 minuten', 'Terug naar 1.0.16', '1.0.17 live Sinds', 'geen open punten']],
        ['a new Android app in it', { ready: ready({ app: true }), live: live() }, 'ready', 'open', 'open', ['nieuwe Android-app', 'tot 30 minuten']],
        ['something by hand first', { ready: ready({ shut: 'first', first: 'zet de prijs in Google Play' }), live: live() }, 'ready', 'shut', 'open', ['Eerst moet dit nog gebeuren: zet de prijs in Google Play']],
        ['open points', { ready: ready({ shut: 'first', first: 'a; b', points: ['Your answer on "New sounds"', 'Your answer on <b>"The logo"'] }), live: live() }, 'ready', 'shut', 'open', ['Nog open voor 1.0.18: 2', 'Your answer on "New sounds"'.replace(/"/g, '&quot;'), 'Open wat op jou wacht', 'Gaat open zodra deze 2 punten klaar zijn']],
        ['one open point', { ready: ready({ shut: 'first', first: 'a', points: { 0: 'a' } }), live: live() }, 'ready', 'shut', 'open', ['Nog open voor 1.0.18: 1', 'Gaat open zodra dit punt klaar is']],
        ['the list is behind', { ready: ready({ shut: 'main' }), live: live() }, 'ready', 'shut', 'open', ['Binnen een uur']],
        ['nothing new', { ready: ready(newer), live: live() }, 'nothing', 'shut', 'open', ['Er zit nog niets in', 'zodra er iets nieuws klaarstaat']],
        ['the first version ever', { ready: ready(), live: live({ back: null }) }, 'ready', 'open', 'shut', ['nog geen vorige versie']],
        ['checking', { ready: ready(), live: live(), now: run() }, 'run', 'shut', 'shut', ['Versie 1.0.18 is onderweg', 'bezig sinds 09:56, ongeveer 10 minuten', 'Je mag deze pagina sluiten', 'al één onderweg']],
        ['GitHub does not begin', { ready: ready(), live: live(), now: run({ state: 'start', t: T - 11 * MIN }) }, 'run', 'shut', 'shut', ['GitHub is nog niet begonnen']],
        ['no news for 90 minutes', { ready: ready(), live: live(), now: run({ t: T - 91 * MIN }) }, 'ready', 'open', 'open', []],
        ['a trial under way', { ready: ready(), live: live(), now: run({ trial: true }) }, 'run', 'shut', 'shut', ['Proef', 'Er gaat niets live']],
        ['the trial went well', { ready: ready(), live: live(), now: over('done', { trial: true }) }, 'ready', 'open', 'open', ['De proef is gelukt', 'niets live gezet', '1.0.17 live']],
        ['red: the tests', { ready: ready(), live: live(), now: over('red', { red: [{ part: 'tests', url: 'https://github.com/x/y' }] }) }, 'red', 'shut', 'open', ['1.0.18 is niet live gegaan', '1.0.17 draait gewoon door', 'De tests vonden een fout', 'Bekijk de controle', 'zodra de reparatie erin zit']],
        ['red: a phone and progress', { ready: ready(), live: live(), now: over('red', { red: [{ part: 'phone' }, { part: 'saves', url: '' }] }) }, 'red', 'shut', 'open', ['testtelefoon', 'voortgang kwijtraken']],
        ['red, and the repair is in the list', { ready: ready({ sha: 'b'.repeat(40), t: T }), live: live(), now: over('red', { sha: SHA }) }, 'ready', 'open', 'open', ['Zet 1.0.18 live']],
        ['red, the same commit listed again', { ready: ready({ t: T }), live: live(), now: over('red', { sha: SHA }) }, 'red', 'shut', 'open', []],
        ['live, the list still tells of before', { ready: ready(), live: live(), now: over('done') }, 'live', 'shut', 'shut', ['Versie 1.0.18 is live', 'Zet 1.0.19 live', 'zodra de lijst is bijgewerkt']],
        ['live, with the new list (made in the same moment, no build number yet)', { ready: ready({ ...newer, t: T - MIN, build: null }), live: L18, now: over('done') }, 'live', 'shut', 'open', ['Versie 1.0.18 is live', 'Terug naar 1.0.17']],
        ['live, and something newer is ready', { ready: ready({ v: '1.0.19', t: T }), live: L18, now: over('done') }, 'ready', 'open', 'open', ['Zet 1.0.19 live']],
        ['going back', { ready: ready(), live: L18, now: run({ what: 'back', state: 'publish', v: '1.0.19' }) }, 'run', 'shut', 'shut', ['Het spel gaat terug']],
        ['went back', { ready: ready({ shut: 'back', t: T }), live: live({ v: '1.0.19', back: null, game: '1.0.17' }), now: over('done', { what: 'back', v: '1.0.19' }) }, 'back', 'shut', 'shut', ['Terug naar het spel van 1.0.17', 'zodra er een reparatie klaarstaat', 'Verder terug kan niet']],
        ['went back, and one version further is still there', { ready: ready({ shut: 'back', t: T }), live: live({ v: '1.0.19', game: '1.0.17', backs: [{ v: '1.0.16', num: '2.02.16', t: T }] }), now: over('done', { what: 'back', v: '1.0.19' }) }, 'back', 'shut', 'open', ['Terug naar 1.0.16']],
        ['went back, the repair is there', { ready: ready({ v: '1.0.20', t: T }), live: live({ v: '1.0.19', back: null }), now: over('done', { what: 'back', v: '1.0.19' }) }, 'ready', 'open', 'shut', ['Zet 1.0.20 live']],
        ['could not be put online', { ready: ready(), live: live(), now: over('stopped', { why: 'publish' }) }, 'ready', 'open', 'open', ['is niet gelukt', 'Spelers houden 1.0.17']],
        ['the list changed on the way', { ready: ready(), live: live(), now: over('stopped', { why: 'changed' }) }, 'ready', 'open', 'open', ['De lijst veranderde onderweg']],
        ['a trial of going back went well, with a new list', { ready: ready({ t: T }), live: live(), now: over('done', { what: 'back', trial: true, v: '1.0.18' }) }, 'ready', 'open', 'open', ['De proef is gelukt']],
        ['two days after a failed way back', { ready: ready(), live: live(), now: over('stopped', { what: 'back', why: 'publish', end: T - 2 * 1440 * MIN }) }, 'ready', 'open', 'open', ['Zet 1.0.18 live']],
        ['online, but nobody gets it', { ready: ready(), live: live(), now: over('stopped', { why: 'live' }) }, 'unseen', 'shut', 'shut', ['nog niet te zien', 'Zeg het tegen Claude']],
        ['the website failed: what is live and what is not', { ready: ready(), live: live(), now: over('stopped', { why: 'live', seen: { site: 'not', old: 'ok', website: 'failed' } }) }, 'unseen', 'shut', 'shut', ['nog niet te zien', 'omasmahjong.nl: heeft nog de vorige versie', '(github.io): heeft de nieuwe versie', 'De website bijwerken: is mislukt']],
        ['players have it, the server part failed', { ready: ready(), live: live(), now: over('stopped', { why: 'live', seen: { site: 'ok', old: 'ok', website: 'ok', deploy: 'failed' } }) }, 'unseen', 'shut', 'shut', ['niet helemaal live', 'omasmahjong.nl: heeft de nieuwe versie', 'De website bijwerken: gelukt', 'De server bijwerken: is mislukt']],
      ];
      for (const [name, data, kind, go, back, words] of cases) {
        const s = see(data);
        t.eq([s.kind, s.go, s.back], [kind, go, back], name + ': the state, Release, Back');
        t.eq(s.why, [s.go, s.back].filter(x => x === 'shut').length, name + ': one reason beside each shut button');
        t.eq(words.filter(w => !s.text.includes(w)), [], name + ': the words');
        t.ok(!/undefined|null|NaN|Invalid/.test(s.text), name + ': no holes in the text', s.text);
      }
      t.eq(Panel.view({ now: run() }, T).steps.map(s => s[0]), ['ok', 'now', 'wait', 'wait'], 'the steps while it checks');
      t.eq(Panel.view({ now: run({ what: 'back', state: 'publish' }) }, T).steps.map(s => s[1]), ['Starten', 'Live zetten', 'Nakijken of spelers hem krijgen'], 'going back has no check');
      t.eq(new Date(Panel.view({ now: run({ state: 'start', t: T }) }, T).ends).getTime() - T, 19 * MIN, 'about 19 minutes in all');
      const timed = Panel.view({ ready: ready(newer), live: L18, now: over('done', { at: { check: T - 14 * MIN, publish: T - 6 * MIN, wait: T - 3 * MIN } }) }, T);
      t.eq(timed.steps.map(s => s[2]), ['09:46', '09:54', '09:57', '09:59'], 'and when each step was done, once the server tells');
    },
  },
  {
    name: 'releases: every part stands at its version, and Release says what it still waits for',
    async run(t) {
      const D = o => Panel.view({ ready: ready({ shut: 'first', points: ['Your answer on "The bar"', 'set the price by hand'] }), live: live(), plan: plan(), ...o }, T);
      const at = V => V.D.next.map(p => p.id + ':' + p.kind).join(' '), later = V => V.D.later.map(([to, l]) => to + ':' + l.map(p => p.id)).join(' ');
      const words = V => Panel.html(V).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), buttons = V => [...Panel.html(V).matchAll(/data-(move|keep|both)="([\w-]+)"/g)].map(m => m[1] + ' ' + m[2]).join(', ');
      let V = D();
      t.eq([at(V), later(V)], ['run:done menu:done bar:you err:work', 'after:logo later: play:fam none:'], 'next and later');
      t.eq([V.D.live.map(i => i.say), V.D.past.map(p => p.v)], [['The live thing'], ['1.0.16', '1.0.15']], 'live and before');
      t.eq(V.D.points, ['set the price by hand'], 'a question about a part stands at that part, the rest on its own');
      t.ok(/Gaat open zodra alles hieronder klaar is/.test(words(V)) && /Jouw antwoord: The bar/.test(words(V)) && /2 van 4 klaar/.test(words(V)), 'why it is shut', words(V));
      t.eq(buttons(V), 'move bar, move err, move run, move menu, move logo, move fam', 'every part can move');
      V = D({ ready: ready() }); t.ok(/zodra de 2 andere klaar zijn, of naar later gaan/.test(words(V)), 'two parts are not finished', words(V));
      V = D({ ready: ready(), moves: { bar: { to: 'after', t: T, state: 'done' }, err: { to: 'none', t: T, state: 'done' }, logo: { to: 'later', t: T, state: 'done' } } });
      t.eq([at(V), later(V)], ['run:done menu:done', 'after:bar later:logo play:fam none:err'], 'what was not built moves at once');
      t.ok(/geen open punten/.test(words(V)) && !/data-press="release" disabled/.test(Panel.html(V)), 'and Release opens');
      const moved = { bar: { to: 'after', t: T, state: 'done' }, err: { to: 'after', t: T, state: 'done' } };
      t.ok(/zodra je pc de lijst heeft bijgewerkt/.test(words(D({ ready: ready({ shut: 'first', points: ['Your answer on "The bar"'] }), moves: moved }))), 'the server still has the point for a minute');
      V = D({ ready: ready(), moves: { ...moved, run: { to: 'later', t: T, state: 'asked', with: ['menu'] } } });
      t.eq(at(V), 'run:move menu:move', 'a built one stays until the PC took it out, with what goes along');
      t.ok(/Wacht op je pc/.test(words(V)) && /zodra het onderdeel eruit is Wordt/.test(words(V)) && /data-press="release" disabled/.test(Panel.html(V)), 'Release waits', words(V));
      t.ok(/keep run/.test(buttons(V)), 'he can still keep it');
      V = D({ ready: ready(), moves: { ...moved, run: { to: 'later', t: T, state: 'busy' } } });
      t.ok(!/(keep|move) run/.test(buttons(V)) && /Je pc is ermee bezig, gevraagd om 10:00/.test(words(V)), 'under way: no button');
      V = D({ ready: ready(), moves: { ...moved, run: { to: 'later', t: T, state: 'stuck', needs: ['menu'] } } });
      t.ok(/Kan er niet los uit The run Zonder dit onderdeel werkt The menu niet meer/.test(words(V)) && /Zet ze samen bij Later/.test(words(V)) && /both run, keep run/.test(buttons(V)) && /data-press="release" disabled/.test(Panel.html(V)), 'stuck: which part needs it, and two ways on', words(V));
      t.ok(!/data-(move|keep)/.test(Panel.html(D({ now: run() }))), 'no moving while a version is under way');
      V = D({ ready: ready(), moves: { ...moved, run: { to: 'later', t: T, state: 'asked', with: ['menu'] } } });
      t.eq(buttons(V).match(/keep \w+/g), ['keep run'], 'two that go together: one button, on the one that was asked');
      // built just before the PC heard that it moves: it must still come out
      V = D({ ready: ready(), moves: { ...moved, run: { to: 'after', t: T, state: 'done' } } });
      t.eq([at(V), /data-press="release" disabled/.test(Panel.html(V))], ['run:move menu:done', true], 'moved as unfinished, built since: it is on its way out');
      const soon = plan(); soon.parts[1].soon = true; V = D({ ready: ready(), plan: soon, moves: moved });
      t.ok(/1 van 1 klaar/.test(words(V)) && /komt in je volgende test-app 1 The menu/.test(words(V)) && /geen open punten/.test(words(V)), 'not in the test app yet: it does not go along, and is not counted', words(V));
      V = D({ ready: ready({ shut: 'out' }), moves: moved }); t.ok(/Er is een onderdeel uit\./.test(words(V)), 'taken out: first a new test app');
      const L18 = live({ v: '1.0.18', t: T, back: { v: '1.0.17', num: '2.02.17', t: T } }), lost = { now: over('stopped', { why: 'live' }), live: L18, ready: ready({ v: '1.0.19', t: T }) };
      V = D(lost); t.ok(V.kind === 'unseen' && !V.shut && /nog niet te zien/.test(words(V)), 'the warning stays when the new list is there, and a repair may go');
      t.eq(Panel.view({ ...lost, plan: plan() }, T + 4 * 60 * MIN).kind, 'ready', 'for three hours');
      // just released: the plan still tells of before
      V = D({ now: over('done') });
      t.eq([V.D.v, V.D.live.map(p => p.id), at(V), later(V), V.D.past.map(p => p.v)], ['1.0.19', ['run', 'menu'], 'bar:you err:work logo:you', 'after: later: play:fam none:', ['1.0.17', '1.0.16', '1.0.15']], 'what was built is live, 1.0.19 is next');
      t.eq(buttons(V), '', 'and nothing moves until the plan is new');
      V = D({ plan: null, ready: ready() }); t.eq([V.D.next.length, V.D.planned, buttons(V)], [2, false, ''], 'no plan yet: what is ready, and nothing to move');
      t.eq([T, T + 13 * 60 * MIN, T + 34 * 60 * MIN, T + 38 * 60 * MIN].map(c => Panel.view({ ready: ready(), live: live() }, c).D.evening), ['vr 25 dec', 'vr 25 dec', 'vr 25 dec', 'di 29 dec'], 'release evenings: Tuesday and Friday');
      const p = V2 => id => Panel.moveHTML(V2, V2.D.parts.find(x => x.id === id), 'after').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), ask = p(D());
      t.ok(/al ingebouwd/.test(ask('run')) && /20 minuten/.test(ask('run')) && /Haal het uit 1\.0\.18/.test(ask('run')), 'the question for a built part', ask('run'));
      t.ok(/Alleen de planning/.test(ask('bar')) && /Zet het in 1\.0\.19/.test(ask('bar')) && !/ingebouwd is/.test(ask('bar')), 'and for one that is not');
    },
  },
  {
    name: 'release panel: the question before it says what will happen; text and links from the data stay harmless',
    async run(t) {
      const V = Panel.view({ ready: ready(), live: live({ app: true }) }, T);
      t.ok(/elke speler/.test(Panel.askHTML(V, 'release')), 'every player gets it');
      const back = Panel.askHTML(V, 'back');
      t.ok(/Terug naar 1\.0\.16\?/.test(back) && /nieuwe nummer <b>1\.0\.18/.test(back) && /Alleen het spel/.test(back) && /Android-app van 1\.0\.17 blijft staan/.test(back), 'back: to which version, under which number, and what stays', back);
      t.ok(!/Android/.test(Panel.askHTML(Panel.view({ ready: ready(), live: live() }, T), 'back')), 'nothing about the app when the version had no new one');
      const three = live({ backs: [{ v: '1.0.16', num: '2.02.16', t: T }, { v: '1.0.15', num: '2.02.15', t: T, app: true }, { v: '1.0.14', num: '2.02.14', t: T }] }), W = Panel.view({ ready: ready(), live: three }, T);
      t.ok(/Terug naar een eerdere versie/.test(Panel.html(W)) && /Terug naar 1\.0\.16\?/.test(Panel.askHTML(W, 'back')), 'more versions: the button says so, and the nearest one is chosen first');
      const far = Panel.askHTML(W, 'back', '2.02.15');
      t.eq([(far.match(/data-ver="[\d.]+"/g) || []).length, /Terug naar 1\.0\.15\?/.test(far), /Android-app van 1\.0\.17 blijft staan/.test(far)], [3, true, true], 'the question is about the version he chose');
      const R = Panel.view({ ready: ready(), live: live() }, T, true);
      t.ok(/niets live/.test(Panel.askHTML(R, 'release')) && /niets echt/.test(Panel.askHTML(R, 'back')) && /Proef met 1\.0\.18/.test(Panel.html(R)), 'a rehearsal says so everywhere');
      const bad = see({ ready: ready({ items: [{ say: '<img src=x onerror=1>' }] }), live: live(), now: over('red', { red: [{ part: 'tests', url: 'javascript:alert(1)' }], sha: SHA }) });
      const list = see({ ready: ready({ items: [{ say: '<img src=x onerror=1>' }] }), live: live() });
      t.ok(!/<img src=x/.test(list.html) && !/javascript:/.test(bad.html), 'no code from a line, no odd link');
    },
  },
  {
    name: 'release panel: a press asks once, wants a fresh Google sign-in, and sends exactly what is on the page',
    async run(t, { serve, FakeDB, browser, WWW, sleep }) {
      const site = await serve(path.join(__dirname, '..', 'site'), { '/play/': WWW }), now = Date.now();
      const db = new FakeDB({ ops: { release: { ready: ready({ t: now }), live: live() }, releasePics: { p0: PIC } } });
      const ctx = await browser.newContext({ viewport: { width: 392, height: 785 } }), sent = [];
      let answer = [409, { error: 'changed' }];
      await ctx.route(u => !site.url.startsWith(u.origin), r => {
        const u = new URL(r.request().url()), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
        if (u.hostname.endsWith('firebasedatabase.app')) return db.handle(r);
        if (u.pathname !== '/release') return r.fulfill({ status: 404, headers: cors, body: '{}' });
        if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
        sent.push([r.request().headers().authorization, r.request().postDataJSON()]);
        if (answer[0] === 200 && r.request().postDataJSON().what !== 'move') db.data.ops.release.now = { id: Date.now(), what: 'release', trial: false, v: '1.0.18', state: 'start', t: Date.now() };
        return r.fulfill({ status: answer[0], headers: cors, contentType: 'application/json', body: JSON.stringify(answer[1]) });
      });
      await ctx.addInitScript(() => { window.__fbKey = 'test-key'; });
      const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
      const said = () => p.locator('#releaseOver .said').innerText();
      const press = async () => { await p.click('#releaseOver [data-yes]'); await p.waitForFunction(() => { const s = document.querySelector('#releaseOver .said'); return !s || !s.hidden; }); };
      try {
        await p.goto(site.url + 'dash/live/'); await sleep(500);
        t.ok(!(await p.isVisible('#navTabs')) && !db.log.length, 'not signed in: no tabs, nothing read');
        t.ok(!(await p.isVisible('.waiting')), 'and no button to his list');
        await p.evaluate(() => { DashAuth.admin = () => true; window.google = 'closed';
          DashAuth.fresh = async () => { if (window.google === 'closed') throw Object.assign(new Error('x'), { code: 'auth/popup-closed-by-user' }); return 'fresh-token'; }; Live.start(); });
        await p.waitForFunction(() => document.querySelector('#release').innerHTML);
        t.ok(!(await p.isVisible('#cnt-release')), 'no mark on the tab while nothing is under way');
        // the owner's list of open questions: the first thing on the page (his wish, 2026-12-23)
        const wait = await p.locator('.waiting').boundingBox(), link = await p.getAttribute('.waiting', 'href');
        t.ok(wait.y + wait.height < 260 && wait.width > 340 && wait.height >= 48, 'the button "Wacht op jou" is in sight at once on a phone', JSON.stringify(wait));
        t.ok(/^https:\/\/claude\.ai\/artifact\//.test(link), 'and opens his list', link);
        t.ok(!db.log.some(e => /releasePics/.test(e.p)), 'the pictures are not read before the panel is open');
        await p.click('[data-tab="release"]'); await p.waitForSelector('#release .shot img');
        t.ok(!(await p.isVisible('#kpis')) && !(await p.isVisible('#todo')), 'the panel stands on its own');
        t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing sticks out on a phone');
        await p.click('#release .shot'); t.ok(await p.isVisible('#releaseOver .full img'), 'a tap makes the picture big');
        await p.keyboard.press('Escape'); t.eq(await p.locator('#releaseOver .veil').count(), 0, 'and Escape puts it away');

        await p.click('#release .go'); t.eq(sent.length, 0, 'the big button only asks');
        await p.click('#releaseOver [data-no]'); t.eq([await p.locator('#releaseOver .veil').count(), sent.length], [0, 0], 'Cancel: nothing');
        await p.click('#release .go'); await press();
        t.ok(/Er is niets gebeurd/.test(await said()) && !sent.length, 'the Google window closed: nothing was sent, and it says so', await said());
        await p.evaluate(() => { window.google = 'ok'; }); await press();
        t.eq(sent, [['Bearer fresh-token', { what: 'release', sha: SHA, trial: false }]], 'one question, with the fresh sign-in, the commit on the page, for real');
        t.ok(/lijst is net veranderd/.test(await said()) && await p.isDisabled('#releaseOver [data-yes]'), 'refused: in plain words, and first look again', await said());
        await p.click('#releaseOver [data-no]');
        answer = [200, { id: 1 }]; await p.click('#release .go'); await p.click('#releaseOver [data-yes]');
        await p.waitForSelector('#release .steps'); await p.waitForFunction(() => !document.querySelector('#releaseOver .veil'));
        t.ok(await p.isDisabled('#release .go'), 'under way: the steps, and the button is shut');
        t.eq(await p.innerText('#cnt-release'), '…', 'and a mark on the tab');
        t.eq(sent.length, 2, 'one press, one question');

        db.data.ops.release.now = null; await p.click('#reload'); await p.click('[data-stop="live"]'); await p.waitForSelector('#release .live .calm:not(:disabled)');
        await p.evaluate(() => { location.hash = '#proef'; ReleasePanel.refresh(); }); await p.waitForSelector('text=Proef: terug naar 1.0.16');
        answer = [401, { error: 'signin' }]; await p.click('#release .live .calm'); await press();
        t.eq(sent[2][1], { what: 'back', sha: '2.02.16', trial: true }, 'back sends the version on the page; opened with #proef it is a trial');
        await p.click('#releaseOver [data-no]'); db.data.ops.release.live = live({ backs: [{ v: '1.0.16', num: '2.02.16', t: T }, { v: '1.0.15', num: '2.02.15', t: T }] }); await p.evaluate(() => ReleasePanel.refresh());
        await p.click('#release .live .calm'); await p.click('#releaseOver [data-ver="2.02.15"]'); t.eq(sent.length, 3, 'choosing a version sends nothing yet'); await press();
        t.eq(sent[3][1], { what: 'back', sha: '2.02.15', trial: true }, 'and a press sends the version he chose');
        await p.reload(); await p.evaluate(() => { DashAuth.admin = () => true; Live.start(); });
        await p.waitForSelector('#release .rail'); t.ok(await p.isVisible('#release'), 'a link with #proef opens the tab Releases');
        // moving a part: one question, no new sign-in, and the server's answer in plain words
        db.data.ops.release = { ready: ready({ t: now }), live: live(), plan: plan() }; sent.length = 0;
        await p.evaluate(() => { dbAuthReady = async () => { DB_AUTH = 'signed-in'; }; return ReleasePanel.refresh(); });
        t.ok(await p.isVisible('.col.next') && !(await p.isVisible('.col.later')), 'a phone shows one version at a time');
        await p.click('[data-stop="later"]'); t.ok(await p.isVisible('.col.later [data-move="logo"]') && !(await p.isVisible('.col.next')), 'a tap on the line opens another');
        await p.click('[data-stop="past"]'); t.ok(await p.isVisible('.old.on + .parts'), 'the version before is open at once');
        await p.click('[data-stop="next"]'); await p.click('[data-move="run"]');
        t.eq(await p.locator('#releaseOver [data-to]').evaluateAll(l => l.map(b => b.dataset.to)), ['after', 'later', 'play', 'none'], 'the other places');
        await p.click('#releaseOver [data-to="later"]'); t.ok(await p.isVisible('#releaseOver [data-to="later"][aria-checked="true"]') && !sent.length, 'choosing sends nothing yet');
        answer = [409, { error: 'busy' }]; await press();
        t.eq(sent, [['Bearer signed-in', { what: 'move', id: 'run', to: 'later' }]], 'one question to the server');
        t.ok(/Er is niets gebeurd/.test(await said()), 'refused: he reads it', await said());
        answer = [200, { state: 'asked' }]; db.data.ops.release.moves = { run: { to: 'later', t: now, state: 'asked' } }; await p.click('#releaseOver [data-yes]');
        await p.waitForSelector('[data-keep="run"]'); await p.waitForFunction(() => !document.querySelector('#releaseOver .veil'));
        t.ok(await p.isDisabled('#release .go'), 'on its way out: Release is shut');
        answer = [502, {}]; await p.click('[data-keep="run"]'); await p.waitForSelector('#releaseOver .ask'); t.ok(/Dat lukte niet/.test(await p.innerText('#releaseOver')), 'keeping it did not work: he hears it');
        await p.click('#releaseOver [data-no]'); db.data.ops.release.moves = { run: { to: 'later', t: now, state: 'stuck', needs: ['menu'] } }; await p.evaluate(() => ReleasePanel.refresh());
        t.eq(await p.innerText('#cnt-release'), '!', 'stuck: a mark on the tab');
        answer = [200, { state: 'asked' }]; sent.length = 0; await p.click('[data-both="run"]'); await p.waitForFunction(() => !document.querySelector('[data-both]:disabled'));
        await p.click('[data-keep="run"]'); await p.waitForFunction(() => !document.querySelector('[data-keep]:disabled'));
        t.eq(sent.map(x => x[1]), [{ what: 'move', id: 'run', to: 'later', with: ['menu'] }, { what: 'move', id: 'run', to: 'next' }], 'together, or both stay');
        t.eq(errs, [], 'no page errors');
      } finally { await ctx.close(); await site.close?.(); }
    },
  },
];
