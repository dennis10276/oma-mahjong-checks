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
  # 8. a real game out of the real Safari: a save stands in Safari, the mark is left by a tap there, the card in the app fetches
  #    it. omasmahjong.nl is this Mac here (/etc/hosts, and a certificate of its own that only this simulator trusts), with the
  #    game out of the app itself, so nothing comes from the live site or goes to it. A small UI test taps what a player taps.
  from_safari() {
    local web=$PWD/safari-$name; rm -rf "$web"; mkdir -p "$web/web" "$web/flags"
    cp -R Omajong.app/www "$web/web/play"
    python3 - "$web/web/play" <<'PY'
import json, sys
page = sys.argv[1] + '/index.html'
text = open(page, encoding='utf8').read()
switch = """<head><script>window.__fbKey='';window.__move={on:true,home:'https://omasmahjong.nl/play/',fromBrowser:true};
if (location.search.includes('mark=1')) addEventListener('load', () => {
  const b = document.createElement('button');
  b.textContent = 'MARK'; b.style.cssText = 'position:fixed;left:20%;top:35%;width:60%;height:120px;z-index:2147483647;font-size:40px';
  b.onclick = () => { FromBrowser.leaveMark(); b.textContent = 'MARKED'; };
  document.body.append(b);
});</script>"""
assert text.count('<head>') == 1
open(page, 'w', encoding='utf8').write(text.replace('<head>', switch))
save = {'pid': 'phonecheck1', 'avatar': '🌷', 'level': 40, 'sunSeen': True, 'stars': {'1': 3, '2': 2, '39': 3}, 'lvlPts': {'1': 900, '2': 700, '39': 1200}, 'pad': 'x' * 60000}
open(sys.argv[1] + '/put.html', 'w', encoding='utf8').write('<!DOCTYPE html><meta charset="utf-8"><h1 id="t"></h1><script>localStorage.clear(); localStorage.setItem("oj.own", "1"); localStorage.setItem("omamj.v1", JSON.stringify(' + json.dumps(save) + ')); t.textContent = "SAVED"</script>')
PY
    cat > "$web/serve.py" <<'PY'
import functools, http.server, ssl, sys
where, port = sys.argv[1], int(sys.argv[2])
server = http.server.ThreadingHTTPServer(('', port), functools.partial(http.server.SimpleHTTPRequestHandler, directory=where + '/web'))
way = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); way.load_cert_chain(where + '/site.pem', where + '/site.key')
server.socket = way.wrap_socket(server.socket, server_side=True, do_handshake_on_connect=False)
server.serve_forever()
PY
    ( cd "$web"
      printf '[req]\ndistinguished_name=n\n[n]\n[root]\nbasicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign\nsubjectKeyIdentifier=hash\n[site]\nbasicConstraints=CA:FALSE\nsubjectAltName=DNS:omasmahjong.nl\nextendedKeyUsage=serverAuth\nkeyUsage=digitalSignature,keyEncipherment\n' > ssl.cnf
      openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj '/CN=Check root' -config ssl.cnf -extensions root -keyout root.key -out root.pem
      openssl req -newkey rsa:2048 -nodes -subj '/CN=omasmahjong.nl' -config ssl.cnf -keyout site.key -out site.csr
      openssl x509 -req -in site.csr -CA root.pem -CAkey root.key -CAcreateserial -days 30 -extfile ssl.cnf -extensions site -out site.pem ) > "$web/ssl.log" 2>&1 || cat "$web/ssl.log"
    grep -q 'omasmahjong.nl' /etc/hosts || echo '127.0.0.1 omasmahjong.nl' | sudo tee -a /etc/hosts > /dev/null
    xcrun simctl keychain "$id" add-root-cert "$web/root.pem"
    python3 "$web/serve.py" "$web" 443 > "$web/server.log" 2>&1 &
    local server=$!
    sleep 2
    ok "$(curl -s --noproxy '*' --cacert "$web/root.pem" https://omasmahjong.nl/play/put.html | grep -c SAVED)" 1 "safari: the page is served by this Mac"

    safari_taps "$web" > "$web/taps.log" 2>&1 &
    local taps=$!
    flag "$web/flags/ready" 420
    # (a fresh phone is slow with its first page, so it gets the same address twice)
    for _ in 1 2; do xcrun simctl openurl "$id" https://omasmahjong.nl/play/put.html; sleep 25; done; shot 14-safari-save
    xcrun simctl openurl "$id" 'https://omasmahjong.nl/play/?mark=1'
    flag "$web/flags/MARK" 90; shot 15-safari-mark

    xcrun simctl uninstall "$id" $APP; xcrun simctl install "$id" Omajong.app
    # (the switch is off in the app, so this start puts it on for itself)
    ok "$(OFFLINE=1 try "$pause await pause(1800); RULES.move.fromBrowser = true; const m = FromBrowser.marked(); closeModal(); await pause(300); askGoOn(); await pause(1500); setTimeout(() => \$('#apGo').click(), 2500); return m ? 'seen' : 'not seen'")" seen "safari: the app sees the mark"
    shot 16-safari-card 0
    flag "$web/flags/Open" 90; shot 17-safari-back 6
    touch "$web/flags/stop"
    ok "$(OFFLINE=1 try 'return [S.level, Object.keys(S.stars).length].join()')" 40,3 "safari: the game from Safari goes on in the app"
    shot 18-safari-goes-on
    wait $taps; grep -E 'TRIAL|error:|\*\* ' "$web/taps.log" | head -40
    grep -E 'GET /play/(put|\?)|Error' "$web/server.log" | head -20
    page; kill $server
    sudo sed -i '' '/omasmahjong\.nl/d' /etc/hosts   # the real website again
  }
  flag() { for _ in $(seq "$2"); do [ -e "$1" ] && return; sleep 1; done; echo "no ${1##*/} after $2 s"; }
  safari_taps() { # <folder>: taps in Safari until the file "stop" is there; each tap leaves a file with the name of the button
    mkdir -p "$1/taps"; cd "$1/taps" || return
    cat > App.swift <<'SWIFT'
import UIKit
@main class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(_ a: UIApplication, configurationForConnecting s: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    let c = UISceneConfiguration(name: nil, sessionRole: s.role); c.delegateClass = SceneDelegate.self; return c
  }
}
class SceneDelegate: UIResponder, UIWindowSceneDelegate { var window: UIWindow? }
SWIFT
    cat > Taps.swift <<SWIFT
import XCTest
final class Taps: XCTestCase {
  func testTaps() {
    let flags = "$1/flags/", files = FileManager.default
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"), board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    continueAfterFailure = true
    files.createFile(atPath: flags + "ready", contents: nil); print("TRIAL ready")
    let end = Date().addingTimeInterval(600)
    while Date() < end, !files.fileExists(atPath: flags + "stop") {
      for (place, name) in [(safari, "MARK"), (safari, "Open"), (board, "Open"), (safari, "Continue"), (safari, "Not Now")] {
        if place === safari, safari.state != .runningForeground { continue }
        let b = place.buttons[name].firstMatch
        if b.exists, b.isHittable {
          b.tap(); files.createFile(atPath: flags + name, contents: nil)
          print("TRIAL tapped \\(name) in \\(place === safari ? "Safari" : "the home screen")"); break
        }
      }
      usleep(400_000)
    }
  }
}
SWIFT
    cat > project.rb <<'RUBY'
require 'xcodeproj'
p = Xcodeproj::Project.new('Taps.xcodeproj')
app = p.new_target(:application, 'TapsApp', :ios, '15.5')
ui = p.new_target(:ui_test_bundle, 'TapsUI', :ios, '15.5')
ui.add_dependency(app)
app.add_file_references([p.new_file('App.swift')]); ui.add_file_references([p.new_file('Taps.swift')])
common = { 'SWIFT_VERSION' => '5.0', 'CODE_SIGN_IDENTITY' => '-', 'CODE_SIGNING_REQUIRED' => 'NO', 'TARGETED_DEVICE_FAMILY' => '1', 'GENERATE_INFOPLIST_FILE' => 'YES' }
app.build_configurations.each { |c| c.build_settings.merge!(common, 'PRODUCT_BUNDLE_IDENTIFIER' => 'example.taps.app', 'INFOPLIST_KEY_UIApplicationSceneManifest_Generation' => 'YES', 'INFOPLIST_KEY_UILaunchScreen_Generation' => 'YES') }
ui.build_configurations.each { |c| c.build_settings.merge!(common, 'PRODUCT_BUNDLE_IDENTIFIER' => 'example.taps.ui', 'TEST_TARGET_NAME' => 'TapsApp') }
p.save
s = Xcodeproj::XCScheme.new
s.add_build_target(app); s.add_test_target(ui); s.set_launch_target(app)
s.save_as(p.path, 'Taps', true)
RUBY
    gem list -i '^xcodeproj$' > /dev/null || gem install xcodeproj -v 1.28.1 --no-document || gem install xcodeproj -v 1.28.1 --no-document --user-install
    ruby project.rb && xcodebuild test -project Taps.xcodeproj -scheme Taps -destination "id=$id" -parallel-testing-enabled NO -derivedDataPath build
  }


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

  page > "$out/page.txt"; echo "what went wrong in the page:"; grep -vE "page starts|page loaded|game ready" "$out/page.txt" | tail -40

  # 6. the question for somebody new
  xcrun simctl uninstall "$id" $APP; xcrun simctl install "$id" Omajong.app
  try "$pause await pause(1800); return 1" > /dev/null; shot 11-played-before
  try "$pause askInApp(); return 1" > /dev/null; shot 12-question
  try "$pause closeModal(); await pause(300); askGoOn(); return 1" > /dev/null; shot 12b-go-on

  from_safari

  # 7. a page of the website opens in Safari, the game stays where it is. Only after from_safari: once Safari has been on the real
  #    website, that one's service worker answers every /play/ address with its saved game, and our own pages never load
  try "$pause closeModal(); window.open('https://omasmahjong.nl/privacy/', '_blank'); return 1" > /dev/null; shot 10-website 8

  # (iOS's own question stays on the screen until somebody taps, so it comes last)
  try "$pause closeModal(); await pause(300); Ios.remindAsk(); return 1" > /dev/null; shot 13-may-remind 3
}

phone "$@"
echo "IPHONE: $failed failed"
[ "$failed" = 0 ]
