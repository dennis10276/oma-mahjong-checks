/* core/app.js: the one place that knows which app the game runs in. Until 30 Dec 2026 about 20 files asked it themselves. The
   table below puts those old lines, word for word, beside the question that took their place, in every kind of app there is:
   old ones that lack calls, ones whose call fails, a browser. The same answer everywhere, or a player would notice.
   Two lines are not word for word: "the test app" had no try (a failing call threw, now it means no), and "its maker" looked at the
   Android app only (an iPhone is sent back before it gets there). */
'use strict';

// the apps: [name, what stands on window]. (caps as text, as the real ones give it)
const caps = (list, maker) => () => JSON.stringify({ code: 123, caps: list, maker });
const APPS = `(() => { const caps = ${caps}, no = () => { throw new Error('the app fails'); }, yes = () => true;
  const all = { vibrate() { }, wholeScreen() { }, share() { }, shareImage() { }, googleSignIn() { }, browserLook() { }, browserAnswer: () => '', remindSupported: yes, remindAllowed: () => false,
    remindCanAsk: () => 0, remindLook: yes, autostart: () => 0, autostartOpen() { }, adShow() { }, adTest: yes, passBuy() { }, passBuyPlus() { }, passBuySolo() { }, passOwned() { }, reviewAsk() { }, pushOn() { }, shellCode: () => 130, installer: () => '' };
  return {
    'a browser': {},
    'an Android app from before 2.01': { Android: { vibrate() { } } },
    'a 2.01 app, without its own number': { Android: { vibrate() { }, installer: () => '' } },
    'the app from the site': { Android: { ...all, caps: caps(['share', 'shareImage'], 'Xiaomi') } },
    'the app from Google Play': { Android: { ...all, installer: () => 'com.android.vending', autostart: () => -1, caps: caps(['share'], 'oppo') } },
    'an app that has the call, but says it cannot do it': { Android: { ...all, autostart: () => 1, remindCanAsk: () => 1, caps: caps([], '') } },
    'an app that tells nothing about itself': { Android: { ...all, autostart: () => -1, remindSupported: () => 0, shellCode: () => 'x', caps: () => 'null' } },
    'an app that gives half an answer': { Android: { ...all, autostart: () => -1, caps: () => '{' } },
    'an app in which every call fails': { Android: Object.fromEntries([...Object.keys(all), 'caps'].map(k => [k, no])) },
    'the iPhone app': { Ios: { ...all, appleSignIn() { }, installer: () => 'com.apple.AppStore', caps: caps(['share', 'shareImage', 'remind'], 'apple') } },
    'an iPhone app in which every call fails': { Ios: Object.fromEntries([...Object.keys(all), 'caps', 'appleSignIn'].map(k => [k, no])) },
  }; })()`;

// [where it stood, the old line, the new question]
const SHELL = `const appShell = () => typeof window.Android === 'object' && window.Android ? window.Android : (typeof window.Ios === 'object' && !!window.Ios) ? window.Ios : null;`;
const OLD = [
  ['is this the Android app (5 places)', `typeof window.Android === 'object' && !!window.Android`, `InApp.android()`],
  ['is this the iPhone app (core/util)', `typeof window.Ios === 'object' && !!window.Ios`, `InApp.iphone()`],
  ['an app from before 2.01 (core/update)', `typeof window.Android === 'object' && !!window.Android && typeof window.Android.installer !== 'function'`, `InApp.android() && !InApp.androidCan('installer')`],
  ['its number (core/update)', `(() => { try { return typeof window.Android.shellCode === 'function' ? Number(window.Android.shellCode()) || 0 : 0; } catch (e) { return 0; } })()`, `InApp.number()`],
  ['from Google Play (core/update)', `(() => { try { return typeof window.Android.installer === 'function' && window.Android.installer() === 'com.android.vending'; } catch (e) { return false; } })()`, `InApp.fromPlay()`],
  ['the whole screen (core/screens)', `!(!window.Android || typeof window.Android.wholeScreen !== 'function')`, `InApp.androidCan('wholeScreen')`],
  ['its maker (looks)', `(() => { try { return appShell() && appShell().caps ? String(JSON.parse(appShell().caps()).maker || '') : ''; } catch (e) { return ''; } })()`, `InApp.maker()`],
  ...['share', 'shareImage'].map(c => [`${c} (circles/share)`, `(() => { const app = appShell(), appCan = what => { try { return !!(app && app.caps && (JSON.parse(app.caps()).caps || []).includes(what)); } catch (e) { return false; } }; return !!(app && typeof app.${c} === 'function' && appCan('${c}')); })()`,
    `InApp.can('${c}') && InApp.lists('${c}')`]),
  ['buzz (core/util)', `!!(appShell() && appShell().vibrate)`, `InApp.can('vibrate')`],
  ['a look in the browser (player/from_browser)', `!(!window.Android || typeof window.Android.browserLook !== 'function')`, `InApp.androidCan('browserLook')`],
  ['Google in the Android app (player/account)', `typeof window.Android === 'object' && !!window.Android && typeof window.Android.googleSignIn === 'function'`, `InApp.androidCan('googleSignIn')`],
  ['Apple (player/account)', `!!(window.Ios && typeof window.Ios.appleSignIn === 'function')`, `InApp.iphoneCan('appleSignIn')`],
  ['from the home screen (player/move)', `!!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches))`, `InApp.standalone()`],
  ['reminders (remind)', `(() => { try { return !!(appShell() && typeof appShell().remindSupported === 'function' && !!appShell().remindSupported()); } catch (e) { return false; } })()`, `remindBridge()`],
  ['may it remind (remind)', `(() => { try { return typeof appShell().remindAllowed === 'function' ? !!appShell().remindAllowed() : true; } catch (e) { return true; } })()`, `remindAllowed()`],
  ['does the phone still ask (remind)', `(() => { try { return typeof appShell().remindCanAsk === 'function' ? appShell().remindCanAsk() === 1 : true; } catch (e) { return true; } })()`, `remindCanAsk()`],
  ['does a closed app wake (remind)', `(() => { try { const A = appShell(); if (typeof A.autostart !== 'function' || typeof A.autostartOpen !== 'function') return false; const st = A.autostart(); if (st === 1) return false; if (st === 0) return true;
    return !remState().auto && REMIND_AUTO_MAKERS.includes(String(JSON.parse(A.caps()).maker || '')); } catch (e) { return false; } })()`, `remindAutoNeed()`],
  ['a review in the store (remind)', `(() => { if (remState().rev) return false; try { return typeof appShell().reviewAsk === 'function' && ['com.android.vending', 'com.apple.AppStore'].includes(appShell().installer()); } catch (e) { return false; } })()`, `reviewDue()`],
  ['a message from the server (remind)', `(() => { try { return PUSH.on && remindBridge() && typeof appShell().pushOn === 'function' && !!S.pid && !!S.name; } catch (e) { return false; } })()`, `pushCan()`],
  ['the passes of Google Play (circles/pass)', `(() => { const passInApp = () => typeof window.Android === 'object' && !!window.Android; return passInApp() && typeof window.Android.passBuy === 'function'; })()`, `passBridge()`],
  ['from Google Play, so sold through Play (circles/pass)', `(() => { try { return typeof window.Android === 'object' && !!window.Android && typeof window.Android.installer === 'function' && window.Android.installer() === 'com.android.vending'; } catch (e) { return false; } })()`, `passFromPlay()`],
  ['the Familiepas+ of Google Play (circles/pass)', `typeof window.Android === 'object' && !!window.Android && typeof window.Android.passBuy === 'function' && typeof window.Android.passBuyPlus === 'function'`, `plusBridge()`],
  ['the App Store (circles/pass_apple)', `!!(window.Ios && typeof window.Ios.passBuy === 'function' && typeof window.Ios.passOwned === 'function')`, `InApp.iphoneCan('passBuy') && InApp.iphoneCan('passOwned')`],
  ['ads of the Android app (ads/screen)', `typeof window.Android === 'object' && !!window.Android && typeof window.Android.adShow === 'function'`, `adsNative()`],
  ['the test app (ads/screen)', `(() => { try { return typeof window.Android === 'object' && !!window.Android && typeof window.Android.adShow === 'function' && typeof window.Android.adTest === 'function' && window.Android.adTest() === true; } catch (e) { return false; } })()`, `adTestApp()`],
];

module.exports = [
  {
    name: 'which app: the one place gives the answer that each old line gave, in every kind of app',
    async run(t) {
      const p = await t.phone({ state: { pid: 'test-app', name: 'Riet', level: 30 } });
      const got = await p.evaluate(([apps, shell, old]) => {
        const out = [], had = [window.Android, window.Ios], seen = {};
        for (const [app, on] of Object.entries((0, eval)(apps))) {
          delete window.Android; delete window.Ios; Object.assign(window, on);
          for (const [what, was, now] of old) {
            const a = (0, eval)(`(() => { ${shell} return ${was}; })()`), b = (0, eval)(`(${now})`);
            (seen[what] = seen[what] || new Set()).add(String(a));
            if (a !== b) out.push(`${what}, in ${app}: was ${a}, is ${b}`);
          }
        }
        [window.Android, window.Ios] = had; if (!had[0]) delete window.Android; if (!had[1]) delete window.Ios;
        return { out, dull: Object.keys(seen).filter(k => seen[k].size < 2) };
      }, [APPS, SHELL, OLD]);
      t.eq(got.out, [], 'no answer changed');
      t.eq(got.dull, ['from the home screen (player/move)'], 'every question has a yes and a no in this table (the home screen: t_move.js)');
    },
  },
  {
    name: 'which app: a call gets exactly its values, gives the answer back, and fails aloud when the app lacks it',
    async run(t) {
      const p = await t.phone({ state: { level: 5 } });
      const got = await p.evaluate(() => {
        const log = [], fails = f => { try { f(); return false; } catch (e) { return true; } };
        const none = fails(() => InApp.call('share', 'x'));
        window.Android = { me: 7, share(...v) { log.push([this.me, ...v]); return 'ok'; }, bad() { throw new Error('no'); } };
        const back = [InApp.call('share', 'a', 2), InApp.call('share')], lacks = fails(() => InApp.call('remindAsk')), bad = fails(() => InApp.call('bad'));
        const asked = [InApp.ask('bad', 'none'), InApp.ask('remindCanAsk', 1)];
        // asked for a reminder permission it does not know: "no" at once, not after half a minute
        let said = null; remindAskAndroid(ok => { said = ok; });
        delete window.Android;
        return { none, back, lacks, bad, asked, said, log };
      });
      t.eq(got, { none: true, back: ['ok', 'ok'], lacks: true, bad: true, asked: ['none', 1], said: false, log: [[7, 'a', 2], [7]] }, 'on the app itself, with nothing added');
    },
  },
  {
    name: 'which app: the names that installed apps call are all there after the start',
    async run(t) {
      // (the list at the top of core/app.js; browserAnswered, which only an empty app has, is pressed in t_move.js)
      const list = ['passEvent', 'adEvent', 'googleEvent', 'appleEvent', 'remindEvent', 'pushEvent', 'handleBack', '__camera', '__line', '__mjReady', 'remindOpen', 'joinInvite', 'familyDoor', 'takeOver'];
      const p = await t.phone({ state: { level: 5 }, init: () => { window.Android = { vibrate() { }, browserLook() { }, browserAnswer: () => '' }; } });
      t.eq(await p.evaluate(l => l.filter(n => typeof window[n] !== 'function' && window[n] !== true), list), [], 'none is missing');
    },
  },
];
