'use strict';
/* The lock and key signs, and a tap on a key that cannot be taken yet (owner, 2026-12-23: "Pressing an untakable key should
   show the lock and other keys as well as the normal animation it would now do. And the lock and keys emoticon of the card
   should show on the visible corner").
   Before: the lock sign always stood bottom right and the key sign top left, also when a tile lay on that corner (285 signs
   on 177 of the steep levels were hidden while their tile showed), and a tap on a covered key only showed what lay on it. */
const board = (p, tiles, obst) => p.evaluate(({ tiles, obst }) => {
  localStorage.removeItem('omamj.cur');
  begin({ mode: 'level', level: 5, key: 'L5', title: 'Lock and key signs',
    makeSpec: () => ({ seed: 13, tiles: tiles.map(([x, y, z]) => ({ x, y, z })), made: { faces: tiles.map((_, i) => i >> 1), down: [], gold: [], obst } }) }, true);
  blockedTaps = 0;
}, { tiles, obst });
// Where each sign stands (read from the page's own styles) and whether the sign shows whole: nothing lies on any part of it.
const signs = (p, list) => p.evaluate(list => list.map(i => {
  const el = G.tiles[i].el, o = el.querySelector('.ob');
  if (!o) return null;
  const cs = getComputedStyle(o, o.dataset.marker ? '::before' : '::after'), n = v => v === 'auto' ? 1e9 : parseFloat(v);
  const at = (n(cs.top) < n(cs.bottom) ? 't' : 'b') + (n(cs.left) < n(cs.right) ? 'l' : 'r'), r = el.getBoundingClientRect();
  const w = n(cs.width), h = n(cs.height), x = r.left + (at[1] === 'l' ? n(cs.left) : r.width - n(cs.right) - w), y = r.top + (at[0] === 't' ? n(cs.top) : r.height - n(cs.bottom) - h);
  const mine = (fx, fy) => { const hit = document.elementFromPoint(x + w * fx, y + h * fy); return !!hit && hit.closest('.tile') === el; };
  return [at, mine(.3, .3) && mine(.7, .3) && mine(.3, .7) && mine(.7, .7)];
}), list);
const lit = p => p.evaluate(() => { const set = c => G.tiles.flatMap((t, i) => t.el.classList.contains(c) ? [i] : []); return { shake: set('shake'), hint: set('obhint'), xray: set('xray'), blocker: set('blocker'), arrows: document.querySelectorAll('#board .blk-arrow').length }; });
const state = p => p.evaluate(() => JSON.stringify([Array.from(G.alive), obState(), G.mv, G.tray]));
// a block of four with one tile on its middle: that tile hides one quarter of each
const BLOCK = [[0, 0, 0], [2, 0, 0], [0, 2, 0], [2, 2, 0], [1, 1, 1], [6, 0, 0], [6, 2, 0], [8, 0, 0]];

module.exports = [
  { name: 'key signs: a lock or key sign stands on a corner of its tile that shows, and stays there', async run(t, { sleep }) {
    const p = await t.phone({ size: [392, 785], state: { name: 'Daan', theme: 'sunflower', bg: 'sunfield', level: 5 } });
    await board(p, BLOCK, { locks: [0, 1], keys: [2, 3] });
    await sleep(900);
    t.eq(await signs(p, [0, 1, 2, 3]), [['tr', true], ['br', true], ['tl', true], ['br', true]],
      'the tile on the middle hides the first lock\'s bottom right and the second key\'s top left: the lock moved to a corner where it shows whole, the key to the bottom before the top, the other two kept their own');
    // the tile on top is taken: no sign jumps (the clock's number does not either)
    await p.evaluate(() => { G.alive[4] = 0; G.tiles[4].el.classList.add('hidden'); updateObstacles(); G.tiles.forEach((_, i) => decorate(i)); });
    t.eq((await signs(p, [0, 1, 2, 3])).map(s => s[0]), ['tr', 'br', 'tl', 'br'], 'the tile on top is gone: every sign stays where it stood');
    await p.evaluate(() => renderBoard(false));
    t.eq((await signs(p, [0, 1, 2, 3])).map(s => s[0]), ['tr', 'br', 'tl', 'br'], 'and after the board is drawn again');
    // a tile comes on a sign's corner later: the sign still does not move, it keeps its place the whole game (the owner, 24 Dec)
    const back = () => p.evaluate(() => { G.alive[4] = 1; G.tiles[4].el.classList.remove('hidden'); G.tiles[4].x = 3; G.tiles[4].y = 1; G.nb = Layouts.neighbors(G.tiles); renderBoard(false); updateObstacles(); });
    await back();
    t.eq((await signs(p, [0, 1, 2, 3])).map(s => s[0]), ['tr', 'br', 'tl', 'br'], 'a tile laid on the second lock\'s bottom right: no sign changes place during the game');
    // a tile one layer up, just below a lock, is drawn a little over the lock's bottom edge: the sign goes where it shows whole
    await board(p, [[0, 0, 0], [0, 2, 0], [2, 2, 0], [0, 2, 1], [6, 0, 0], [6, 2, 0], [8, 0, 0], [8, 2, 0]], { locks: [0], keys: [4, 6] });
    await sleep(900);
    t.eq(await signs(p, [0]), [['tr', true]], 'a higher tile right below the lock would cut a sign on the bottom edge: the lock stands top right, whole');
    // only the left half of a lock shows: bottom left, its own side first
    await board(p, [[0, 0, 0], [2, 0, 0], [0, 2, 0], [2, 2, 0], [1, 1, 1], [1, -1, 1], [0, -2, 0], [2, -2, 0]], { locks: [0], keys: [6, 7] });
    await sleep(900);
    t.eq((await signs(p, [0]))[0][0], 'bl', 'a lock with its whole right half covered: the sign stands bottom left');
    await board(p, BLOCK, { locks: [0, 1], keys: [2, 3] });
    await sleep(900);
    await back();
    // the lock springs open where its sign stood
    await p.evaluate(() => unlockAll());   // (it springs open once the tapped tile has left)
    await p.waitForFunction(() => [0, 1].every(i => G.tiles[i].el.querySelector('.ob-open')));
    const open = await p.evaluate(() => [0, 1].map(i => { const o = G.tiles[i].el.querySelector('.ob-open'), cs = getComputedStyle(o); return (parseFloat(cs.top) < parseFloat(cs.bottom) ? 't' : 'b') + (parseFloat(cs.left) < parseFloat(cs.right) ? 'l' : 'r'); }));
    t.eq(open, ['tr', 'br'], 'the open lock shows on the corner where the lock stood');
    t.eq(await p.locator('#board .ob').count(), 0, 'unlocked: no signs left');
    t.eq(p.errors, [], 'no page errors');
  } },
  { name: 'key signs: a frozen lock or key keeps its sign beside the snowflakes, on a corner that shows', async run(t, { sleep }) {
    const p = await t.phone({ size: [392, 785], state: { name: 'Daan', theme: 'sunflower', bg: 'sunfield', level: 5 } });
    await board(p, BLOCK, { ice: { 0: 1, 3: 2 }, locks: [0, 1], keys: [2, 3] });
    await sleep(900);
    t.eq(await signs(p, [0, 3]), [['tl', true], ['br', true]], 'frozen lock: top left as before; frozen key with its top left hidden: bottom right, above the snowflake');
    t.ok(await p.evaluate(() => [0, 3].every(i => /❄/.test(getComputedStyle(G.tiles[i].el.querySelector('.ob'), '::after').content))), 'the snowflakes are still there');
    // only the bottom right quarter shows: the sign stands above the snowflakes, inside that quarter
    await board(p, [[0, 0, 0], [2, 0, 0], [0, 2, 0], [2, 2, 0], [1, 1, 1], [3, 1, 1], [1, 3, 1], [6, 0, 0]], { ice: { 3: 1 }, locks: [0], keys: [3, 7] });
    await sleep(900);
    const s = await p.evaluate(() => { const el = G.tiles[3].el, o = el.querySelector('.ob'), b = getComputedStyle(o, '::before'), a = getComputedStyle(o, '::after'), r = el.getBoundingClientRect(), n = parseFloat;
      return { c: o.dataset.c, right: n(b.right) < r.width * .1, above: n(b.bottom) >= n(a.bottom) + n(a.height) * .8, inQuarter: n(b.bottom) + n(b.height) <= r.height * .62 }; });
    t.eq(s, { c: 'br', right: true, above: true, inQuarter: true }, 'frozen key with only its bottom right showing: the key stands above the snowflake, not on it');
  } },
  { name: 'key signs: a tap on a key that cannot be taken shows its locks and the other key, besides what holds it (regression)', async run(t, { sleep }) {
    const p = await t.phone({ size: [392, 785], state: { name: 'Daan', theme: 'sunflower', bg: 'sunfield', level: 5 } });
    // 0 key under tile 1 (half on it) · 2 the other key, free · 3 a free lock · 4 a lock wholly under tile 5 · 6-7 plain
    const T = [[0, 0, 0], [1, 0, 1], [6, 0, 0], [10, 0, 0], [0, 4, 0], [0, 4, 1], [6, 4, 0], [10, 4, 0]], OB = { locks: [3, 4], keys: [0, 2] };
    await board(p, T, OB);
    await sleep(900);
    t.eq(await p.evaluate(() => [free(0), canTake(2), lockedT(3), G.nb.above[4]]), [false, true, true, [5]], 'the board: a covered key, a free key, a free lock, a buried lock');
    const before = await state(p);
    await p.evaluate(() => onTap(0)); await sleep(250);
    const a = await lit(p);
    t.eq([a.shake, a.blocker, a.arrows > 0], [[0], [1], true], 'the tap still does what it did: the key shakes, an arrow points at the tile on it', a);
    t.eq(a.hint, [2, 3, 4], 'new: both locks and the other key light up (not the tapped key itself)', a);
    t.eq(a.xray, [1, 5], 'the tile on the tapped key and the tile on the buried lock turn see-through', a);
    t.eq(await state(p), before, 'the tap changes nothing on the board');
    await sleep(1900);
    t.eq([await p.locator('#board .obhint').count(), await p.locator('#board .xray').count()], [0, 0], 'it all goes away again');
    // a tap on a lock is what it was: only the keys
    await p.evaluate(() => { blockedTaps = 0; onTap(3); }); await sleep(250);
    const b = await lit(p);
    t.eq([b.hint, b.xray, b.arrows], [[0, 2], [1], 0], 'a tap on a lock still shows the two keys only, see-through on the covered one', b);
    // (and a lock that itself lies on a key still turns see-through when tapped, so the key under it shows: as before)
    await board(p, [[0, 0, 0], [1, 0, 1], [6, 0, 0], [10, 0, 0], [0, 4, 0], [6, 4, 0], [10, 4, 0], [14, 0, 0]], { locks: [1, 3], keys: [0, 2] });
    await sleep(900);
    await p.evaluate(() => onTap(1)); await sleep(250);
    const b2 = await lit(p);
    t.eq([b2.hint, b2.xray], [[0, 2], [1]], 'a tapped lock lying on a key: see-through, as it was', b2);
    await sleep(1700);
    // a key that is free but frozen: what thaws it lights up as before, and now its locks and the other key too
    await board(p, [[0, 0, 0], [2, 0, 0], [6, 0, 0], [10, 0, 0], [0, 2, 0], [14, 0, 0], [6, 4, 0], [10, 4, 0]], { ice: { 0: 2 }, locks: [3, 5], keys: [0, 2] });
    await sleep(900);
    t.eq(await p.evaluate(() => [free(0), frozen(0), G.inb[0].slice().sort((x, y) => x - y)]), [true, true, [1, 4]], 'a free, frozen key between two tiles that thaw it');
    await p.evaluate(() => onTap(0)); await sleep(250);
    const c = await lit(p);
    t.eq([c.shake, c.hint], [[0], [1, 2, 3, 4, 5]], 'frozen key: the tiles that thaw it, its locks and the other key', c);
    // a lock lying on a key: the lock that is shown stays solid
    await board(p, [[0, 0, 0], [1, 0, 1], [6, 0, 0], [6, 0, 1], [10, 0, 0], [10, 4, 0], [0, 4, 0], [6, 4, 0]], { locks: [3, 4], keys: [0, 2] });
    await sleep(900);
    await p.evaluate(() => onTap(0)); await sleep(250);
    const d = await lit(p);
    t.eq([d.hint, d.xray], [[2, 3, 4], [1]], 'a lock that lies on the other key lights up and is not see-through itself', d);
    // the other key lies on the tapped key (27 steep levels at the deal): it is shown, so it stays solid
    await board(p, [[0, 0, 0], [1, 0, 1], [6, 0, 0], [10, 0, 0], [0, 4, 0], [6, 4, 0], [10, 4, 0], [14, 0, 0]], { locks: [2, 3], keys: [0, 1] });
    await sleep(900);
    await p.evaluate(() => onTap(0)); await sleep(250);
    const f = await lit(p);
    t.eq([f.shake, f.blocker, f.arrows > 0, f.hint, f.xray], [[0], [1], true, [1, 2, 3], []], 'the other key on the tapped key: arrow and glow, not see-through', f);
    t.ok(await p.evaluate(() => +getComputedStyle(G.tiles[1].el).opacity > .9), 'the other key is fully there');
    // the tapped key lies on a lock and under another tile: the key itself stays solid while it shakes
    await board(p, [[0, 0, 0], [1, 0, 1], [2, 0, 2], [6, 0, 0], [10, 0, 0], [0, 4, 0], [6, 4, 0], [10, 4, 0]], { locks: [0, 4], keys: [1, 3] });
    await sleep(900);
    await p.evaluate(() => onTap(1)); await sleep(250);
    const g = await lit(p);
    t.eq([g.shake, g.hint, g.xray], [[1], [0, 3, 4], [2]], 'the tapped key on a lock: only the tile on the key is see-through, not the key', g);
    t.eq(p.errors, [], 'no page errors');
  } },
  { name: 'key signs: on real steep levels every lock and key that shows a quarter has its sign on a quarter that shows', async run(t, { startLevel, sleep }) {
    const p = await t.phone({ size: [392, 785], state: { name: 'Daan', pid: 'test-key-signs', level: 420, theme: 'sunflower', bg: 'sunfield', sunSeen: true } });
    for (const lv of [81, 112, 116, 135]) {   // (each hides one or more signs in the old place)
      await startLevel(p, lv); await sleep(600);
      const r = await p.evaluate(() => [...G.ob.keys, ...G.ob.locks].map(i => {
        const c = G.tiles[i], o = c.el.querySelector('.ob'), q = k => { const qx = c.x + (k[1] === 'r'), qy = c.y + (k[0] === 'b'); return !G.tiles.some((u, j) => G.alive[j] && u.z > c.z && qx >= u.x && qx < u.x + 2 && qy >= u.y && qy < u.y + 2); };
        const vis = ['tl', 'tr', 'bl', 'br'].filter(q);
        const old = frozen(i) || G.ob.keys.includes(i) ? 'tl' : 'br';   // (the fixed place it had before)
        return { i, c: o && o.dataset.c, vis, ok: !vis.length || vis.includes(o.dataset.c), was: vis.length > 0 && !vis.includes(old) };
      }));
      t.ok(r.length >= 4 && r.every(x => x.ok), 'level ' + lv + ': every sign on a quarter that shows', r.filter(x => !x.ok));
      t.ok(r.some(x => x.was), 'level ' + lv + ': it has a sign that was hidden in its old place');
    }
    // nor under the clock's number (112: the house's lock; 89: the second key; 141: the parrot's lock)
    for (const lv of [112, 89, 141]) {
      await startLevel(p, lv); await sleep(600);
      const under = await p.evaluate(() => { const B = document.querySelector('#clockBadge').getBoundingClientRect(), n = parseFloat;
        return [...G.ob.keys, ...G.ob.locks].filter(i => { const el = G.tiles[i].el, o = el.querySelector('.ob'), cs = getComputedStyle(o, o.dataset.marker ? '::before' : '::after'), r = el.getBoundingClientRect(), at = o.dataset.c;
          const w = n(cs.width), h = n(cs.height), x = r.left + (at[1] === 'l' ? n(cs.left) : r.width - n(cs.right) - w) + w / 2, y = r.top + (at[0] === 't' ? n(cs.top) : r.height - n(cs.bottom) - h) + h / 2;
          return x > B.left && x < B.right && y > B.top && y < B.bottom; }); });
      t.eq(under, [], 'level ' + lv + ': no lock or key sign has its middle under the clock\'s number');
    }
  } },
];
