/* Everything people can press looks like a real button (the owner, 21 Dec 2026). Plain words (class link-btn) are only
   for what we would rather not have pressed. Every plain one is on the list below with its reason; a new link-btn
   anywhere else fails here: make it a button (btn2, btn2 slim, btn2 gold, big-btn), or add it with a reason the owner
   agreed to. How much we want a press decides the look: style.css, ".big-btn.want". */
'use strict';
const fs = require('fs'), path = require('path');
const WWW = path.join(__dirname, '..', 'www');

const PLAIN = {
  // a "no" to something we ask or offer
  snNo: 'no to trying the steep route', remNo: 'no to reminders (owner, 29 Dec 2026, on the pictures)', anLater: 'the app later', gLater: 'no to signing in', ivNo: 'no to an invitation',
  tmNo: 'no to the terms', tgLater: 'tester gift later', ptLater: 'Play test later',
  mvLater: 'moving later', fnLater: 'new pieces later', chNo: 'no to a challenge', chClose: 'the challenge sheet before sending',
  ivClose: 'the invite sheet before sending', cnOk: 'challenge news without playing back', cpClose: 'no to challenging someone',
  // stopping, skipping the lesson (Menu after a loss is a small button: the only way out must look like one, owner 22 Dec 2026)
  clStop: 'stop the challenge', tyNo: 'no to the test levels now', tyLater: 'tell about a test level later', tyStop: 'stop the test level', lessonSkip: 'skip the first lesson',
  // rare and heavy: nobody should press these by accident
  ciLeave: 'leave the family', plRemove: 'remove someone', rcRemove: 'remove someone', rcBlock: 'block', rcReport: 'report',
  plBlock: 'block', plReport: 'report',
  mPrivacy: 'the privacy page, one small line (owner, 26 Dec 2026: "as tiny as possible")',
  ciCode: 'type a family code, one small line under the buttons (owner, 31 Dec 2026, on the pictures)',
  mDelete: 'delete my data', mAdFree: 'ads choice', mAdPrivacy: 'ads privacy choices',
  // quiet lines the owner asked to keep quiet (ranking)
  'remon=1': 'Seintjes line under the ranking (owner, 19 Dec 2026: "too prominent")',
};
// the one place that sets the class in code: the sheets' close turns from plain words into the green Klaar (core/send.js sendShown)
const IN_CODE = /(\.className ?= ?\w+ ?\? ?(['"])btn2 go\2 ?: ?\2)link-btn\2/g;   // (also as the shrunk game of the checks repo writes it)

const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : /\.(js|html)$/.test(e.name) ? [path.join(dir, e.name)] : []);

module.exports = [{
  name: 'real buttons: plain words only where we would rather not have a press',
  async run(t) {
    const seen = new Set(), bad = [];
    for (const f of files(WWW)) {
      const rel = path.relative(WWW, f).replace(/\\/g, '/');
      fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
        line = line.replace(IN_CODE, '$1');
        const all = (line.match(/link-btn/g) || []).length;
        const known = [...line.matchAll(/class="link-btn[^"]*" (?:id="([\w-]+)"|data-(\w+="\w+"))/g)].map(m => m[1] || m[2].replace(/"/g, '')).filter(k => PLAIN[k]);
        known.forEach(k => seen.add(k));
        if (all > known.length) bad.push(`${rel}:${i + 1}`);
      });
    }
    t.eq(bad, [], 'a plain link that is not on the list: make it a real button');
    t.eq(Object.keys(PLAIN).filter(k => !seen.has(k)), [], 'on the list but gone from the game: take it off the list');
  },
}, {
  // the owner, 22 Dec 2026, after the design review: no green on a yes that loses progress (save found), Blokkeren and Melden in plain words in
  // the family too, Menu after a loss is a small button, and a panel that only tells does not look like a button
  name: 'real buttons: the look follows how much we want the press',
  async run(t, { FakeDB, sleep }) {
    const FAM = { pSeb: { name: 'Sebastiaan', avatar: '🦉', level: 230, points: 900, t: 1, wk: '2026-10-05', wkPts: 900 } };
    const p = await t.phone({ state: { name: 'Sanne', pid: 'test-realbtn', level: 120, lang: 'nl', wk: { id: '2026-10-05', pts: 400 } }, db: new FakeDB({ scores: FAM }) });
    await p.evaluate(() => fetchOnline());
    const cls = ids => p.evaluate(ids => Object.fromEntries(ids.map(id => { const b = document.querySelector('#modalBox #' + id); return [id, b ? ['big-btn', 'btn2', 'link-btn'].find(c => b.classList.contains(c)) || '?' : null]; })), ids);

    await p.evaluate(() => confirmRestore({ name: 'Sanne', avatar: '🌷', level: 99, stars: {}, daily: {} }, 'ABC123'));
    t.eq(await cls(['rcYes', 'rcNo']), { rcYes: 'btn2', rcNo: 'big-btn' }, 'save found, this phone is further (120 against 99): keeping is the green one, the yes the white one');
    t.eq(await p.evaluate(() => ['rcNo', 'rcYes'].map(id => (document.querySelector('#modalBox #' + id).textContent.match(/\d+/) || [])[0])), ['120', '99'], 'each button says the level it gives: keep 120, back to 99');
    await p.evaluate(() => { closeModal(); confirmRestore({ name: 'Sanne', avatar: '🌷', level: 150, stars: {}, daily: {} }, 'ABC123'); });
    t.eq(await cls(['rcYes', 'rcNo']), { rcYes: 'big-btn', rcNo: 'btn2' }, 'save found and it is further: the yes is the green one');

    const row = await p.evaluate(seb => {
      closeModal(); RULES.circles.on = true; Fam.set({ list: { c1: { name: 'Familie', owner: S.pid, kind: 'founder', n: 2, members: { [S.pid]: { name: 'Sanne', level: 120 }, pSeb: seb } } }, f: {} });
      S.circleCur = 'c1'; localStorage.setItem('omamj.lbc', 'c1'); openPlayer('pSeb');
      const r = id => document.querySelector('#modalBox #' + id).getBoundingClientRect(), [b, m, c, x] = ['plBlock', 'plReport', 'plClose', 'plRemove'].map(r);
      return { order: b.right <= m.left && m.right <= c.left, oneLine: c.top < b.bottom && c.bottom > b.top, removeUnder: x.top >= c.bottom - 1 };
    }, FAM.pSeb);
    t.eq(await cls(['plBlock', 'plReport', 'plRemove', 'plClose']), { plBlock: 'link-btn', plReport: 'link-btn', plRemove: 'link-btn', plClose: 'btn2' }, 'a player in the family: only Sluiten is a button');
    t.eq(row, { order: true, oneLine: true, removeUnder: true }, 'a player in the family: Blokkeren, Melden, then Sluiten on the right, the removing under it (as on the ranking card)');

    const flat = await p.evaluate(() => { closeModal(); openRankCard(S.pid); const g = document.querySelector('#modalBox .rc-gap'); return g && getComputedStyle(g).boxShadow; });   // (my own card: only that one still has the panel)
    t.eq(flat, 'none', 'my own ranking card: the points panel has no button lip');

    await p.evaluate(() => { closeModal(); __mj.startLevel(92); });
    await sleep(300);
    await p.evaluate(() => document.querySelector('#btnRestart').onclick());
    t.eq(await cls(['rYes', 'rNo']), { rYes: 'big-btn', rNo: 'btn2' }, 'start over: the yes is the green one (the owner chose it over two cream ones), the no is a real button');
    await p.evaluate(() => { closeModal(); gameOver(); });
    await sleep(900);
    t.eq(await cls(['sRetry', 'sMenu']), { sRetry: 'big-btn', sMenu: 'btn2' }, 'tray full: Menu is a button, Opnieuw stays the green one');
    // no light around a button (the owner, 22 Dec 2026, on the gold line and glow around the most wanted button: "get rid of the button lighting in general. button is enough")
    const lit = () => [...document.querySelectorAll('.big-btn, .btn2')].filter(b => b.checkVisibility()).flatMap(b => ['::before', '::after'].map(ps => { const c = getComputedStyle(b, ps); return c.content !== 'none' && c.boxShadow !== 'none' ? `${b.id || b.className}${ps}: ${c.boxShadow.slice(0, 50)}` : ''; })
      .concat(getComputedStyle(b).boxShadow.split(/,(?![^(]*\))/).some(sh => { const n = (sh.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g) || []).map(parseFloat); return !/inset/.test(sh) && n[0] === 0 && n[1] === 0 && (n[2] > 0 || n[3] > 0); }) ? [`${b.id || b.className}: a glow in its own shadow`] : [])).filter(Boolean);
    t.eq(await p.evaluate(lit), [], 'tray full: no glow or gold line around the green button');
    await p.evaluate(() => { closeModal(); show('home'); }); await sleep(300);
    t.ok(await p.evaluate(() => document.querySelector('#btnPlay').classList.contains('want')), 'home: Spelen is the most wanted button');
    t.eq(await p.evaluate(lit), [], 'home: no glow or gold line around any button');
  },
}];
