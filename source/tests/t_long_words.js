/* Room for a language with longer words (German comes first): every word of four letters or more in the game's own texts gets a
   third longer, and every pop-up still fits, without scrolling and without a text outside its button. Names of players and
   their messages keep their length: those are at their longest already in t_popups.js. */
'use strict';
const { POPUPS, eachPopup } = require('./t_popups.js');

// every word of 4 letters or more 35% longer, with its own letters; tags, signs and what is filled in stay as they are
const longer = p => p.evaluate(() => {
  const word = w => w + w.slice(-Math.round(w.length * 0.35)).toLowerCase();
  const text = (s, keep) => s.split(keep.length ? new RegExp('(<[^>]*>|&[#\\w]+;|' + keep.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')') : /(<[^>]*>|&[#\w]+;)/)
    .map((part, i) => i % 2 ? part : part.replace(/\p{L}{4,}/gu, word)).join('');
  const at = Object.keys(LANGS).indexOf(langNow());
  for (const v of Object.values(TEXT)) {
    if (!Array.isArray(v)) continue;
    const was = v[at];
    if (typeof was === 'string') v[at] = text(was, []);
    else if (typeof was === 'function') v[at] = (...a) => { const s = was(...a); return typeof s === 'string' ? text(s, a.filter(x => typeof x === 'string' && x)) : s; };
  }
});

module.exports = [[392, 785], [320, 568]].map(size => ({
  name: `long words: every pop-up fits with words a third longer, ${size.join('x')}`,
  async run(t, { FakeDB, sleep }) {
    const all = await eachPopup(t, sleep, FakeDB, size, 'en', Object.keys(POPUPS), false, longer);
    for (const [name, r] of Object.entries(all)) {
      t.ok(!r.closed, `${name}: opens`);
      if (!r.closed) t.eq(r.off, [], name);
      if (!r.closed) t.ok(r.fit >= 0.6, `${name}: still big enough to read`, r.fit);
    }
  },
}));
