/* A button under a button stands at one fixed distance in every pop-up (the owner, 22 Dec 2026, on the loss pop-up with the extra ways out:
   "Same spacing between button and menu as the normal one"). The distance is --stack in style.css: from the lower edge of the one to the
   top of the next. Before this test the pop-ups had 3, 5, 7 or 10 px, each from its own margin. */
'use strict';
const { lookAtAll } = require('./t_rows.js');
const OFF = 1.5;
// pairs that are not one stack: the lower button belongs to another part of the pop-up. Each with its reason; a new line needs one too
const OWN = [
  [/^settings|^delete my data/, /mClose -> mPrivacy/, 'the privacy row is the foot of Settings, not the next button'],
  [/^my circles/, /ciInvite -> ciNew|ciCode -> ciClose/, 'a dashed line parts them'],
  [/^reminder settings/, /remSys -> remDone/, 'the switch of the phone is a part of its own'],
];
// every pair of stacked buttons in the open pop-up with nothing to read between them: "gap  upper -> lower"
const stacks = () => { const root = document.querySelector('#modal:not(.hidden) #modalBox'); if (!root) return [];
  const want = parseFloat(getComputedStyle(root).getPropertyValue('--stack'));
  const lip = cs => Math.max(0, ...cs.boxShadow.split(/,(?![^(]*\))/).map(x => { const n = (x.replace(/rgba?\([^)]*\)|color\([^)]*\)/, '').match(/-?[\d.]+px/g) || []).map(parseFloat); return /inset/.test(x) || n.length < 3 || n[2] > 2 ? 0 : n[1] + (n[3] || 0); }));
  const bs = [...root.querySelectorAll('button.big-btn, button.btn2, a.btn2')].filter(b => b.checkVisibility() && b.offsetHeight).map(b => { const r = b.getBoundingClientRect(), k = r.height / b.offsetHeight || 1; return { b, k, l: r.left, r: r.right, t: r.top, d: r.bottom + lip(getComputedStyle(b)) * k, w: r.width }; });
  const out = [];
  for (const x of bs) { const under = bs.filter(o => o !== x && o.t >= x.d - 4 && Math.min(o.r, x.r) - Math.max(o.l, x.l) > Math.min(o.w, x.w) * .6).sort((a, c) => a.t - c.t)[0]; if (!under) continue;
    const gap = (under.t - x.d) / x.k; if (gap > 40) continue;
    const mid = (x.d + under.t) / 2, between = [...root.querySelectorAll('*')].some(e => !e.contains(x.b) && !e.contains(under.b) && !x.b.contains(e) && !under.b.contains(e) && e.checkVisibility() && [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()) && (r => r.top < mid && r.bottom > mid && r.height < 60)(e.getBoundingClientRect()));
    if (!between) out.push(`${gap.toFixed(1)}|${want}|${x.b.id || x.b.className} -> ${under.b.id || under.b.className}`); }
  return out; };

module.exports = [{
  name: 'button stack: a button under a button stands --stack apart in every pop-up, the loss pop-up with extra ways out as the plain one',
  async run(t) {
    const bad = [], seen = {};
    for (const which of ['one', 'two']) {
      const all = await lookAtAll(t, 'nl', which, { widths: [392], check: p => p.evaluate(stacks) });
      for (const [name, x] of Object.entries(all)) for (const line of Object.keys(x)) { const [gap, want, pair] = line.split('|'); seen[name] = (seen[name] || 0) + 1;
        if (Math.abs(gap - want) > OFF && !OWN.some(([n, q]) => n.test(name) && q.test(pair))) bad.push(`${name}: ${pair} ${gap} px, not ${want}`); }
    }
    t.ok(Object.keys(seen).length > 40, 'the check saw the pop-ups with stacked buttons', Object.keys(seen).length);
    t.ok(seen['tray full'] && seen['tray full, fifth loss'] >= 3, 'the plain loss pop-up and the one with the extra ways out are among them', [seen['tray full'], seen['tray full, fifth loss']]);
    t.eq(bad, [], 'stacked buttons at another distance than --stack (style.css, "a button under a button"); a part of its own goes on the list OWN with its reason');
  },
}];
