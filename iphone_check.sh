#!/usr/bin/env bash
# The test app on one simulated iPhone. Starts the game without internet, checks what only a real iPhone browser can tell,
# and makes pictures. Runs in the public checks repo (iphone.yml says on which phones).
#   bash iphone_check.sh <name> <phone> <iOS>     e.g. small 'iPhone SE (3rd generation)' 18
# Needs Omajong.app.tgz beside it; writes iphone-check/<name>/.
set -uo pipefail
cd "$(dirname "$0")"
APP=nl.oma.mahjong.test
tar -xzf Omajong.app.tgz
failed=0
ok() { if [ "$1" = "$2" ]; then echo "ok   $3"; else echo "FAIL $3: expected $2, got $1"; failed=$(( failed + 1 )); fi; }

phone() {   # <name> <phone> <iOS>: the simulator that GitHub's Mac already has
  local name=$1 id
  id=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
found = [d["udid"] for runtime, list in sorted(json.load(sys.stdin)["devices"].items()) if ".iOS-" + sys.argv[2] + "-" in runtime for d in list if d["name"] == sys.argv[1]]
print(found[-1] if found else "")' "$2" "$3")
  [ -n "$id" ] || { echo "FAIL no simulated $2 with iOS $3"; xcrun simctl list devices available; failed=$(( failed + 1 )); return; }
  echo "== $name: $2, iOS $3"
  local out=iphone-check/$name; mkdir -p "$out"
  xcrun simctl boot "$id" && xcrun simctl bootstatus "$id" -b > /dev/null
  xcrun simctl status_bar "$id" override --time 9:41 --batteryLevel 100 --batteryState charged || true
  xcrun simctl install "$id" Omajong.app

  # starts the app fresh with a script, answers what the script returned
  try() { # <script>
    local box; box=$(xcrun simctl get_app_container "$id" $APP data)
    rm -f "$box/Documents/try.txt"
    xcrun simctl terminate "$id" $APP 2>/dev/null
    SIMCTL_CHILD_OMA_TRY="$1" SIMCTL_CHILD_OMA_OFFLINE="${OFFLINE:-}" SIMCTL_CHILD_OMA_LINK="${LINK:-}" xcrun simctl launch "$id" $APP -AppleLanguages "(${LANGUAGE_:-nl})" -AppleLocale nl_NL > /dev/null
    for _ in $(seq ${WAIT:-60}); do [ -f "$box/Documents/try.txt" ] && break; sleep 1; done
    cat "$box/Documents/try.txt" 2>/dev/null || echo "no answer in ${WAIT:-60} s"
  }
  # (the pictures are in the log too, smaller: some machines can read the log but not the files)
  shot() {
    sleep "${2:-2}"; xcrun simctl io "$id" screenshot "$out/$1.png" 2>/dev/null
    sips -Z 1100 -s format jpeg -s formatOptions 70 "$out/$1.png" --out "$out/$1.jpg" > /dev/null 2>&1
    echo "B64 $name-$1"; base64 -i "$out/$1.jpg"; echo "END $name-$1"; rm -f "$out/$1.jpg"
  }
  page() { cat "$(xcrun simctl get_app_container "$id" $APP data)/Documents/page.txt" 2>/dev/null; }
  local pause='const pause = ms => new Promise(r => setTimeout(r, ms));'

  # 1. the very first start, without internet
  local facts
  facts=$(WAIT=240 OFFLINE=1 try "await document.fonts.load('900 20px Nunito'); return JSON.stringify({ at: location.href, app: IPHONE_APP, trusted: isSecureContext, language: navigator.language.slice(0, 2), size: innerWidth + 'x' + innerHeight, top: getComputedStyle(document.documentElement).getPropertyValue('--safe-top'), letters: document.fonts.check('900 20px Nunito'), foreign: performance.getEntriesByType('resource').filter(e => !e.name.startsWith('omagame:')).map(e => e.name) })")
  echo "$facts" | tee "$out/facts.json"
  if [ "${facts#\{}" = "$facts" ]; then
    failed=$(( failed + 1 )); echo "FAIL the game does not start: $facts"; shot 0-does-not-start
    page | tail -60
    return
  fi
  field() { python3 -c 'import json,sys; print(json.loads(sys.argv[1]).get(sys.argv[2]))' "$facts" "$1" 2>/dev/null; }
  ok "$(field at)" 'omagame://localhost/index.html' 'the game starts from its own files without internet'
  ok "$(field app)" True 'it knows that it is the iPhone app'
  ok "$(field trusted)" True 'the page is trusted like an https page'
  ok "$(field letters)" True 'the letters of the game are there'
  ok "$(field language)" nl 'a Dutch iPhone says so'
  shot 1-first-start 3
  ok "$(LANGUAGE_=en try 'return navigator.language.slice(0, 2)')" en 'an English iPhone says so'

  # 2. a player with the sunflower look; the save survives a closed app
  local save="Object.assign(S, { name: 'Riet', avatar: '🌷', level: 33, seenIntro: true, seenTray: true, moveAsked: true, coins: 420, theme: 'sunflower', bg: 'sunfield', giftDay: todayKey(), wbDay: todayKey(), oma70: false, ageFrom: 31, lang: 'nl' }); S.owned.tiles = ['sunflower']; S.owned.bg = ['sunfield']; for (let i = 1; i < 33; i++) S.stars[i] = 3; save();"
  try "$save $pause await pause(800); return S.level" > /dev/null
  ok "$(try "$pause closeModal(); await pause(500); return S.level")" 33 'closed and opened again: the progress is there'
  shot 2-home
  try "$pause closeModal(); startLevel(12); await pause(1500); closeModal(); await pause(1500); return 1" > /dev/null; shot 3-level
  try "$pause closeModal(); show('ranking'); await pause(1500); return 1" > /dev/null; shot 4-ranking
  try "$pause closeModal(); openSettings(); await pause(500); return 1" > /dev/null; shot 5-settings
  try "$pause closeModal(); show('shop'); await pause(500); return 1" > /dev/null; shot 6-shop

  # 3. iOS throws the storage of the page away: the app puts its own copy back
  local box; box=$(xcrun simctl get_app_container "$id" $APP data)
  xcrun simctl terminate "$id" $APP; sleep 1
  ls "$box/Library/Application Support" ; rm -rf "${box:?}/Library/WebKit"
  ok "$(try 'return S.level')" 33 'the storage of the page is gone: the progress comes back from the copy'

  # 4. things of the phone itself
  ok "$(try "return [typeof Ios.remindSet, Ios.remindCanAsk(), Ios.installer(), JSON.parse(Ios.caps()).maker].join()")" 'function,1,xcode,apple' 'the calls of the app'
  ok "$(try "return await new Promise(done => { window.pushEvent = json => done(JSON.parse(json).type); Ios.pushOn(); setTimeout(() => done('nothing'), 20000); })")" token 'iOS answers when the game asks for the address for messages'
  try "$pause closeModal(); await pause(300); Ios.share('Speel mee! https://omasmahjong.nl'); return 1" > /dev/null; shot 7-share 4
  try "$pause const c = await snapElement(document.querySelector('#home'), { top: 0, bottom: 300 }); return c ? c.width > 0 && c.toDataURL().length > 5000 : 'no picture'" > "$out/picture.txt"
  ok "$(cat "$out/picture.txt")" 1 'a picture of the screen can be made (for sharing)'

  # 5. a link opens the app: the game hears it as soon as it runs, and asks our server about the code (this one does not exist)
  LINK='omajong://overzetten?code=ZZZZ2345' try "$pause await pause(4000); return 1" > /dev/null; shot 8-moving-link 1
  LINK='https://omasmahjong.nl/uitnodiging/?c=KX7P2QRM' try "$pause await pause(4000); return 1" > /dev/null; shot 9-invite-link 1

  # 6. a page of the website opens in Safari, the game stays where it is
  try "$pause closeModal(); window.open('https://omasmahjong.nl/privacy/', '_blank'); return 1" > /dev/null; shot 10-website 8

  page > "$out/page.txt"; echo "what went wrong in the page:"; grep -vE "page starts|page loaded|game ready" "$out/page.txt" | tail -40

  # 7. the question for somebody new
  xcrun simctl uninstall "$id" $APP; xcrun simctl install "$id" Omajong.app
  try "$pause await pause(1800); return 1" > /dev/null; shot 11-played-before
  try "$pause askInApp(); return 1" > /dev/null; shot 12-question
  try "$pause closeModal(); await pause(300); askGoOn(); return 1" > /dev/null; shot 12b-go-on

  # (iOS's own question stays on the screen until somebody taps, so it comes last)
  try "$pause closeModal(); await pause(300); Ios.remindAsk(); return 1" > /dev/null; shot 13-may-remind 3
}

phone "$@"
echo "IPHONE: $failed failed"
[ "$failed" = 0 ]
