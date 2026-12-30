'use strict';
/* After Versturen the sheet says it was sent. The owner, 21 Dec 2026: "When I send a challenge to someone and press send and
   go back to the app after sending it I still see the send button as if I didnt press it". The same button is on the
   invite sheet (circles/share.js), so both are checked. A share the person cancelled (the browser says AbortError) leaves
   the button as it was; the Android app's share sheet cannot tell a cancel apart, so there it counts as sent. Names are
   invented. */
const T = '2026-10-07', WK = '2026-10-05', NOW = Date.parse(T + 'T15:00:00');
const init = () => { window.__familyLaunch = true; };
const line = (name, more = {}) => ({ name, avatar: '🌷', frame: 'none', points: 900, level: 40, wk: WK, wkPts: 100, wkV: 2, t: NOW - 7200e3, ...more });
const DAAN = 'test-daan', IC = 'FAM2CDE3';
function famDB() {
  const others = { p1: line('Oma'), p2: line('Henk') };
  const members = Object.fromEntries(Object.entries({ ...others, [DAAN]: line('Daan') }).map(([pid, m], i) => [pid, { ...m, j: 1, t: NOW - 864e6 + i * 1000 }]));
  return { scores: { ...others, [DAAN]: line('Daan', { level: 61 }) }, circles: { c1: { name: 'Familie Jansen', owner: DAAN, kind: 'founder', cap: 8, n: 3, t: NOW - 864e6, members } },
    myCircles: { [DAAN]: { c1: NOW - 864e6 } }, founders: { count: 14, of: { [DAAN]: 9 }, free: { [DAAN]: 'c1' } }, invites: { [IC]: { cid: 'c1', by: DAAN, bn: 'Daan', t: NOW } } };
}
const STATE = { name: 'Daan', pid: DAAN, level: 61, theme: 'sunflower', bg: 'sunfield', seen: { all: 1 }, circleCur: 'c1', econV: 2, circleCodes: { c1: IC } };

// the phone's share sheet: 'cancel' (the person closes it), 'ok' (an app was picked), 'android' (the app's bridge, no answer)
const sharer = (p, how) => p.evaluate(how => {
  delete window.Android;
  if (how === 'android') {
    window.Android = { caps: () => JSON.stringify({ code: 9, caps: ['share', 'shareImage'] }), share() { }, shareImage() { } };
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  } else Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { await new Promise(r => setTimeout(r, 50)); if (how === 'cancel') throw new DOMException('closed', 'AbortError'); } });
  Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
}, how);
// the name of the picture file the phone gets (28 Dec 2026: the brand is Oma's Mahjong, the files still said "omajong")
const picName = async (p, sel, sleep) => {
  await p.evaluate(() => {
    window.__file = null;
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', { value: async d => { window.__file = d.files ? d.files[0].name : 'no file'; }, configurable: true });
  });
  if (sel) await press(p, sel, sleep); else await p.evaluate(() => shareOut({ png: 'data:image/png;base64,QUJD', text: 'x' }));
  return p.evaluate(() => window.__file);
};
const look = (p, send, close) => p.evaluate(([send, close]) => {
  const b = document.querySelector(send), c = document.querySelector(close);
  return { send: b ? b.querySelector('b').innerText.trim() : '', sent: !!b?.classList.contains('sent') && !b.classList.contains('want'), close: c ? c.innerText.trim() : '', btn: !!c?.classList.contains('btn2'), again: b?.querySelector('small').innerText.trim() };
}, [send, close]);
const press = async (p, sel, sleep) => { await p.evaluate(s => document.querySelector(s).click(), sel); await sleep(300); };

module.exports = [
  {
    name: 'send: the challenge sheet shows "Verstuurd" after the share, and stays "Versturen" after a cancelled share',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: STATE, size: [360, 640] });
      await p.waitForFunction(() => typeof circleData !== 'undefined' && circleData.at > 0, null, { timeout: 10000 });
      await p.evaluate(() => { try { closeModal(); } catch (e) { } localStorage.removeItem('omamj.cur'); __mj.startLevel(40); });
      await p.waitForFunction(() => __mj.G && __mj.G.key === 'L40' && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
      await p.evaluate(() => chalSend({ lv: 40, z: 0, b: G.b0, s: 120 }));
      await p.waitForSelector('#chSend', { timeout: 10000 });
      t.eq(await look(p, '#chSend', '#chClose'), { send: '📨 Versturen', sent: false, close: 'Niet nu', btn: false, again: '' }, 'the sheet opens with Versturen');
      t.ok(await p.evaluate(() => document.querySelector('#chCopy').className === 'btn2 paper'), 'Link kopiëren is a real button, not a yellow one (owner, 21 Dec 2026)');
      await sharer(p, 'cancel'); await press(p, '#chSend', sleep);
      t.eq(await look(p, '#chSend', '#chClose'), { send: '📨 Versturen', sent: false, close: 'Niet nu', btn: false, again: '' }, 'a cancelled share is not counted as sent');
      await sharer(p, 'ok'); await press(p, '#chSend', sleep);
      t.eq(await look(p, '#chSend', '#chClose'), { send: 'Verstuurd', sent: true, close: 'Klaar', btn: true, again: 'Naar nog iemand sturen' }, 'back from the share: the sheet says it was sent');
      t.eq(await p.evaluate(() => document.querySelector('#chSend').disabled), false, 'and it can be sent to one more person');
      t.eq(await picName(p, '#chSend', sleep), 'omasmahjong-uitdaging.png', 'the picture of a challenge carries the name of the game');
      t.eq(await picName(p), 'omasmahjong.png', 'and so does a picture without a name of its own');
      await press(p, '#chClose', sleep);
      t.eq(await p.evaluate(() => curScreen), 'home', 'Klaar goes home');
      // the Android app: its share sheet gives no answer, so the hand-off counts
      await p.evaluate(() => { startLevel(40); });
      await p.waitForFunction(() => __mj.G && __mj.G.key === 'L40' && !document.querySelector('#buildMsg'), null, { timeout: 30000 });
      await p.evaluate(() => chalSend({ lv: 40, z: 0, b: G.b0, s: 120 }));
      await p.waitForSelector('#chSend', { timeout: 10000 });
      await sharer(p, 'android'); await press(p, '#chSend', sleep);
      t.eq(await look(p, '#chSend', '#chClose'), { send: 'Verstuurd', sent: true, close: 'Klaar', btn: true, again: 'Naar nog iemand sturen' }, 'in the Android app too');
      t.eq(p.errors, [], 'no page errors');
    },
  },
  {
    name: 'send: the invite sheet shows "Verstuurd" after the share, not after a cancel, and Versturen again for another person',
    async run(t, { FakeDB, sleep }) {
      const p = await t.phone({ db: new FakeDB(famDB()), init, day: T, state: STATE, size: [393, 780] });
      await p.waitForFunction(() => typeof circleData !== 'undefined' && circleData.at > 0, null, { timeout: 10000 });
      await p.evaluate(() => { try { closeModal(); } catch (e) { } show('home'); renderHome(); }); await sleep(300);
      await p.click('#btnHomeInvite');
      await p.waitForSelector('#ivSend', { timeout: 10000 });
      t.eq(await look(p, '#ivSend', '#ivClose'), { send: '📨 Versturen', sent: false, close: 'Sluiten', btn: false, again: '' }, 'the sheet opens with Versturen');
      t.ok(await p.evaluate(() => document.querySelector('#ivCopy').className === 'btn2 paper'), 'Link kopiëren is a real button');
      await sharer(p, 'cancel'); await press(p, '#ivSend', sleep);
      t.eq(await look(p, '#ivSend', '#ivClose'), { send: '📨 Versturen', sent: false, close: 'Sluiten', btn: false, again: '' }, 'a cancelled share is not counted as sent');
      await sharer(p, 'ok'); await press(p, '#ivSend', sleep);
      t.eq(await look(p, '#ivSend', '#ivClose'), { send: 'Verstuurd', sent: true, close: 'Klaar', btn: true, again: 'Naar nog iemand sturen' }, 'back from the share: the sheet says it was sent');
      await p.waitForFunction(() => $('#ivPic')?.classList.contains('on'), null, { timeout: 15000 });
      t.eq(await picName(p, '#ivSend', sleep), 'omasmahjong-familie.png', 'the picture of an invite carries the name of the game');
      await p.evaluate(() => document.querySelector('.pick-row button[data-who="club"]').click()); await sleep(200);
      t.eq(await look(p, '#ivSend', '#ivClose'), { send: '📨 Versturen', sent: false, close: 'Sluiten', btn: false, again: '' }, 'another person picked: Versturen again');
      t.eq(p.errors, [], 'no page errors');
    },
  },
];
