'use strict';

module.exports = [
  {
    name: 'tapping: tablet touch coordinates follow visible tiles after portrait and landscape resizing',
    async run(t, { startLevel, sleep }) {
      const p = await t.phone({ state: { level: 72 }, size: [768, 1024] });
      await startLevel(p, 72); await sleep(1500);
      for (const size of [[768, 1024], [1024, 768], [820, 1180]]) {
        await p.setViewportSize({ width: size[0], height: size[1] }); await sleep(300);
        const result = await p.evaluate(() => {
          const hits = [];
          for (let i = 0; i < G.tiles.length; i++) {
            if (!G.alive[i]) continue;
            const el = G.tiles[i].el, r = el.getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            if (document.elementFromPoint(x, y)?.closest('.tile') !== el) continue;
            hits.push({ i, picked: pickTile(x, y), x, y });
          }
          return hits;
        });
        t.ok(result.length > 0, 'visible tile centres found ' + size);
        t.ok(result.every(h => h.i === h.picked), 'visible tile centres pick exactly that tile ' + size, result.filter(h => h.i !== h.picked));
        // Exercise the actual touch listener too, without removing any tiles.
        const hit = result[0];
        if (hit) {
          const picked = await p.evaluate(h => {
            const original = onTap; let picked = -1;
            onTap = i => { picked = i; };
            try {
              $('#boardWrap').dispatchEvent(new PointerEvent('pointerdown', { clientX: h.x, clientY: h.y, pointerType: 'touch', button: 0, bubbles: true, cancelable: true }));
            } finally { onTap = original; }
            return picked;
          }, hit);
          t.eq(picked, hit.i, 'touch listener forwards the intended tile ' + size);
        }
      }
    },
  },
];
