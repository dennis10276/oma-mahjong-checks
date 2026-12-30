#!/bin/bash
# Phone check on an emulator (workflow "Phone check", .github/workflows/phone-check.yml): installs the test APK
# (nl.oma.mahjong.test), switches to gesture navigation, opens the game, presses back a few times and
# takes a screenshot after every step. Screenshots go to phone-check/api<N>/ (an artifact) and, as
# base64 between "B64 <name>" and "END <name>" lines, into the log, so an agent without artifact access
# can read them too.
#   bash source/tools/phone_check.sh <apk> <api level>
set -u
APK=$1; API=$2; PKG=nl.oma.mahjong.test; OUT=phone-check/api$API
mkdir -p "$OUT"
# the marker that the check itself started (the emulator is up): phone-check.yml retries a failed run only without it
date -u +%FT%TZ > "$OUT/started"
shot() {
  timeout 60 adb exec-out screencap -p > "$OUT/$1.png" || echo "SHOT TIMEOUT api$API $1"
  echo "B64 api$API-$1"; base64 -w 76 "$OUT/$1.png"; echo "END api$API-$1"
}
top() { echo "TOP api$API $1: $(adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | tr -s ' ')"; }

adb install -r -g "$APK"
# A slow emulator's own launcher often stops answering ("Pixel Launcher isn't responding"); that system pop-up takes
# the focus from the app and made the clipboard checks fail (17 Dec 2026, API 35). Error pop-ups off, as test labs do;
# anr_closed (below) closes one that shows anyway.
adb shell settings put global hide_error_dialogs 1 >/dev/null 2>&1 || true
# A launcher can keep hanging (20 Dec 2026, API 35: the same pop-up 1,450 times in a row): after 3 closes in a row the
# hanging app itself is stopped (Android starts its launcher again by itself).
ANR_ROW=0
anr_closed() {
  local f; f=$(adb shell dumpsys window 2>/dev/null | grep -m1 -E "mCurrentFocus=.*(Not Responding|isn't responding)" | tr -s ' ')
  [ -n "$f" ] || { ANR_ROW=0; return 1; }
  echo "SYSTEM POP-UP api$API (not the app; closed):$f"; adb shell input keyevent KEYCODE_BACK; sleep 1
  ANR_ROW=$((ANR_ROW + 1))
  local app; app=$(echo "$f" | grep -oE 'Not Responding: [A-Za-z0-9_.]+' | sed 's/.*: //')
  if [ "$ANR_ROW" -ge 3 ] && [ -n "$app" ] && [ "$app" != "$PKG" ]; then
    echo "SYSTEM POP-UP api$API: $app keeps hanging, stopped"; adb shell am force-stop "$app"; ANR_ROW=0
  fi
}
adb shell cmd overlay enable com.android.internal.systemui.navbar.gestural >/dev/null 2>&1 || true
adb shell settings put secure navigation_mode 2 >/dev/null 2>&1 || true
sleep 3
adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity
sleep 25                                   # the WebView loads the game and its first pop-up
shot 1-start; top 1-start
# back must close a pop-up first: open Instellingen (the gear, top right on a 1080 x 2400 screen)
adb shell input tap 966 234; sleep 3
shot 1b-settings; top 1b-settings
adb shell input keyevent KEYCODE_BACK; sleep 3
shot 1c-back-closes-settings; top 1c-back-closes-settings
for i in 2 3 4; do
  adb shell input keyevent KEYCODE_BACK; sleep 3
  shot $i-back; top $i-back
done
echo "RUNNING api$API: $(adb shell pidof $PKG || echo no)"
adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity; sleep 5
shot 5-reopen; top 5-reopen
echo "CRASHES api$API:"; adb logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime: |Uncaught" | tail -20

# ---- invites (2.01): an invite survives the install, and a link opens the app with its code ----
# The website's invite page copies omajong.nl/uitnodiging/?c=CODE (also on omasmahjong.nl, for older apps) in the tap that downloads the APK; the
# app's very first start reads it once (MainActivity.firstLoad). ClipSet (test app only) plays the page.
FAILS=0
ok() { if eval "$2"; then echo "INVITE OK   api$API: $1"; else echo "INVITE FAIL api$API: $1"; FAILS=$((FAILS+1)); fi; }
# wait_ok "what" "condition" <seconds>: like ok, but tries the condition every second until it holds or the time is up
# (a slow emulator gets the time it needs, a fast one goes on at once; a fixed sleep did either too little or too much)
wait_ok() {
  # a closed system pop-up gives the check 5 s more, at most a minute in all (more kept it waiting for ever)
  local end=$((SECONDS + $3)) extra=0
  until eval "$2"; do
    if anr_closed && [ $extra -lt 60 ]; then end=$((end + 5)); extra=$((extra + 5)); fi
    if [ $SECONDS -ge $end ]; then echo "INVITE FAIL api$API: $1 (waited $3 s)"; FAILS=$((FAILS+1)); return; fi
    sleep 1
  done
  echo "INVITE OK   api$API: $1 ($((SECONDS + $3 + extra - end)) s)"
}
store() { adb exec-out run-as $PKG sh -c "find app_webview -path '*Local Storage*' -type f -exec cat {} +" 2>/dev/null > "$OUT/ls.bin"; }
has() { python3 -c "import sys; d=open(sys.argv[1],'rb').read(); c=sys.argv[2]; sys.exit(0 if c.encode() in d or c.encode('utf-16-le') in d else 1)" "$OUT/ls.bin" "$1"; }
log() { adb logcat -d -s OmajongInvite:I; }
clip() { timeout 30 adb shell am start -W -n $PKG/nl.oma.mahjong.ClipSet --es text "'$1'" >/dev/null; sleep 2; }
# The game itself needs a current WebView. Real phones get WebView updates from Play; an emulator image keeps
# the one it shipped with (Android 10's is too old: "Script error"), so there only the app's own part is checked.
WV=$(adb shell dumpsys package com.google.android.webview | grep -m1 versionName | sed 's/.*=//;s/\..*//' | tr -dc 0-9)
echo "WEBVIEW api$API: ${WV:-unknown}"
game() { if [ "${WV:-0}" -ge 90 ]; then wait_ok "$1" "$2" "${3:-30}"; else echo "INVITE SKIP api$API: $1 (WebView ${WV:-unknown} too old for the game)"; fi; }
# ---- the whole screen (26 Dec 2026): no clock and no phone buttons, from the start and on every screen ----
bars() { adb shell dumpsys window 2>/dev/null | grep -E "type=(ITYPE_STATUS_BAR|statusBars)( |,)"; }
hidden() { bars | grep -q "visible=false"; }
# only when the game in this app has its switch on (rules.js wholeScreen); off = the clock must still be there, as in every app before it
WHOLE=0; unzip -p "$APK" | grep -aqE 'wholeScreen: ?Object\.assign\(\{ ?on: ?(true|!0)' && WHOLE=1
echo "WHOLE SCREEN api$API: switch $WHOLE"
[ "$API" -ge 30 ] && [ $WHOLE = 0 ] && wait_ok "whole screen off: the clock stays" "bars | grep -q visible=true" 30
if [ "$API" -ge 30 ] && [ $WHOLE = 1 ]; then
  wait_ok "whole screen: the home screen hides the clock" "hidden" 30
  calm() { for _ in 1 2 3 4; do anr_closed || break; sleep 2; done; }   # (a pop-up of the emulator's own launcher took the taps, 26 Dec 2026)
  # tap_text "Skip|Overslaan" <x> <y>: taps the button with that text (the WebView tells Android its texts); not found: taps x y
  tap_text() {
    local b=""; for _ in 1 2 3 4 5 6; do
      adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
      b=$(adb exec-out cat /sdcard/ui.xml 2>/dev/null | tr '>' '\n' | grep -E "(text|content-desc)=\"[^\"]*($1)" | tail -1 | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | tr -c '0-9\n' ' ')
      [ -n "$b" ] && break; sleep 2
    done
    if [ -n "$b" ]; then set -- $b; echo "TAP api$API: $(( ($1+$3)/2 )) $(( ($2+$4)/2 ))"; adb shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 ))
    else echo "TAP api$API: '$1' not found, $2 $3"; adb shell input tap "$2" "$3"; fi
  }
  # the game itself starts at the very top, beside the camera: no green band above it (Android 14 with three buttons, 26 Dec 2026)
  top_edge() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml 2>/dev/null | tr '>' '\n' | grep 'class="android.webkit.WebView"' | head -1 | grep -q 'bounds="\[0,0\]'; }
  note() { adb shell dumpsys window windows | grep -q ImmersiveModeConfirmation; }
  calm; adb shell input tap 540 1610; sleep 8      # Play: the first lesson, whole as well
  ok "whole screen: the first lesson hides the clock" "hidden"; shot 5a-lesson
  ok "whole screen: no note of Android over the first lesson" "! note"
  calm; tap_text "Skip|Overslaan" 243 2300; sleep 6      # Skip the lesson: level 1
  shot 5a2-level-1; adb shell input keyevent KEYCODE_BACK; sleep 3; shot 5a3-back; calm; adb shell input tap 540 1610; sleep 8   # home, and level 1 again
  wait_ok "whole screen: a level hides the clock" "hidden" 20
  ok "whole screen: no note of Android over the level" "! adb shell dumpsys window windows | grep -q ImmersiveModeConfirmation"
  shot 5b-level-whole-screen; bars | sort | uniq -c | head -4
  adb shell input swipe 540 5 540 500 200; sleep 1; shot 5c-level-swiped
  sleep 5; adb shell input keyevent KEYCODE_BACK; sleep 3; shot 5d-level-back
  wait_ok "whole screen: the clock stays away outside a level" "hidden" 20
  ok "whole screen: no note of Android on the home screen" "! note"
  shot 5e-home-again
  wait_ok "whole screen: the game starts at the top edge" "top_edge" 30
  # a phone with three buttons: Android's own note once on the home screen at the first start (not ours, Android gives no way to leave it out), never over a level
  adb shell am force-stop $PKG; adb shell pm clear $PKG >/dev/null
  adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton; sleep 8; calm   # (exclusive, as the phone's own settings do: with both on, Android 13 and 14 drew buttons in the line's 24 dp)
  timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null; sleep 25; shot 5f-buttons-first-start
  ok "three buttons: the phone really has them (48 dp)" "adb logcat -d -s OmajongScreen:I | grep -q 'dp 48'"
  wait_ok "three buttons: the first start hides the clock on the home screen" "hidden" 15
  if note; then echo "NOTE api$API: Android's note is on the home screen"; tap_text "Got it" 540 700; sleep 3; shot 5g-buttons-got-it
    ok "three buttons: Got it takes the note away" "! note"
  else echo "NOTE api$API: no note"; fi
  calm; adb shell input tap 540 1610; sleep 8; shot 5h-buttons-level
  wait_ok "three buttons: a level hides the clock" "hidden" 20
  ok "three buttons: the buttons are away in a level" "adb shell dumpsys window | grep -E 'type=(ITYPE_NAVIGATION_BAR|navigationBars)( |,)' | grep -q visible=false"
  ok "three buttons: no note of Android over the level" "! note"
  adb shell am force-stop $PKG; timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null; sleep 20; shot 5i-buttons-second-start
  wait_ok "three buttons: the game starts at the top edge" "top_edge" 30
  ok "three buttons: the second start is whole too, without the note" "hidden && ! note"
  echo "BAR api$API:"; adb logcat -d -s OmajongScreen:I | grep -o "bar .*" | sort | uniq -c
  adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural; sleep 5
fi
adb shell am force-stop $PKG; adb shell pm clear $PKG >/dev/null; adb logcat -c
clip 'Doe mee: https://omajong.nl/uitnodiging/?c=ABCD2345&van=Ria'
timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null
wait_ok "first start reads the invite from the clipboard" "log | grep -q 'clipboard invite: ABCD2345'" 60
game "the game keeps the code" "store; has ABCD2345" 60
shot 6-invite-first-start
wait_ok "checked once (prefs)" "adb exec-out run-as $PKG cat shared_prefs/omajong.xml | grep -q 'clipChecked\" value=\"true'" 20
timeout 30 adb shell am start -W -n $PKG/nl.oma.mahjong.ClipSet --ez read true >/dev/null
wait_ok "the clipboard is cleared after use" "log | grep -q 'clip now: \[\]'" 20
# the same from the new address (omasmahjong.nl since 19 Dec 2026; the site still copies the omajong.nl form for older apps)
adb shell am force-stop $PKG; adb shell pm clear $PKG >/dev/null; adb logcat -c
clip 'Doe mee: https://omasmahjong.nl/uitnodiging/?c=WXYZ2345&van=Ria'
timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null
wait_ok "an omasmahjong.nl invite on the clipboard is read too" "log | grep -q 'clipboard invite: WXYZ2345'" 60
# a later start never reads the clipboard again
clip 'https://omajong.nl/en/invite/?c=PQRS2345'
adb shell am force-stop $PKG; timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null; sleep 15
store
ok "a later start leaves the clipboard alone" "! has PQRS2345 && ! log | grep -q PQRS2345"
# the invite page's button when the app is installed: omajong://join?kring=CODE, while open and from cold
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "'omajong://join?kring=jklm2345'" >/dev/null
wait_ok "a link while the app is open reaches the app" "log | grep -q 'link while open: JKLM2345'" 30
game "and the game keeps that code" "store; has JKLM2345" 30
adb shell am force-stop $PKG
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "'omajong://join?kring=NPQR2345'" >/dev/null
game "a link from cold opens the game with the code" "store; has NPQR2345" 60
shot 7-invite-cold-link
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "'omajong://join?kring=<script>'" >/dev/null
wait_ok "a bad code is dropped" "log | grep -q 'link while open: none'" 20
# the website's family buttons when the app is installed: omajong://family?do=nieuw, while open and from cold
adb logcat -c
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "'omajong://family?do=nieuw'" >/dev/null
wait_ok "a family link while the app is open is passed on" "log | grep -q 'family link while open: nieuw'" 30
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "'omajong://family?do=<script>'" >/dev/null; sleep 4
ok "a bad family link is dropped" "! log | grep -q 'family link while open: <'"
adb shell am force-stop $PKG
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "'omajong://family?do=nieuw'" >/dev/null
wait_ok "a family link from cold opens the game" "log | grep -q 'family link from cold: nieuw'" 60
shot 8-family-link-cold
# the whole screen and the keyboard (26 Dec 2026): the box you type in stays above it
if [ "$API" -ge 30 ] && [ $WHOLE = 1 ] && [ "${WV:-0}" -ge 90 ]; then
  box() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml 2>/dev/null | tr '>' '\n' | grep 'class="android.widget.EditText"' | head -1 | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | tr -c '0-9\n' ' '; }
  adb shell settings put secure show_ime_with_hard_keyboard 1; b=""; for _ in 1 2 3 4 5; do b=$(box); [ -n "$b" ] && break; sleep 3; done
  if [ -n "$b" ]; then
    set -- $b; adb shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 )); sleep 5; shot 8b-keyboard
    keys=$(adb shell dumpsys window 2>/dev/null | grep -E "type=(ITYPE_IME|ime)( |,)" | grep "visible=true" | grep -oE 'frame=\[[0-9]+,[0-9]+\]' | tr -c '0-9\n' ' ' | awk '$2>0{print $2}' | sort -n | head -1)
    b=$(box); shot 8c-keyboard-later; set -- $b; echo "KEYBOARD api$API: box ends at ${4:-?}, keyboard starts at ${keys:-?}"
    if [ -n "$keys" ] && [ -n "$b" ]; then ok "whole screen: the box you type in is above the keyboard" "[ $4 -le $keys ]"; fi
    adb shell input keyevent KEYCODE_BACK; sleep 2
  else echo "KEYBOARD api$API: no box to type in on this screen"; fi
fi
# stopped in the background: Android ended the app to free memory while it still stands among the recent apps (am kill
# does the same), and the tap starts it again. The page is then still loading; the link must wait for it (PageCalls.java)
adb shell input keyevent KEYCODE_HOME; sleep 3
# (am kill leaves an app alone that still has work to do; then the test app ends its own process, the same to Android)
stopped() { adb shell am kill $PKG; sleep 1; [ -z "$(adb shell pidof $PKG)" ] || { adb shell "run-as $PKG kill -9 \$(pidof $PKG)" >/dev/null 2>&1; sleep 1; [ -z "$(adb shell pidof $PKG)" ]; }; }
wait_ok "the app was really stopped in the background" "stopped" 30
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "'omajong://join?kring=RSTU2345'" >/dev/null
game "a link to an app that was stopped in the background keeps its code" "store; has RSTU2345" 60
# every other game button on the website: omajong://play brings the installed app up, nothing else
adb logcat -c
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "'omajong://play'" >/dev/null
wait_ok "a plain game link from the website opens the app" "log | grep -q 'link while open: none'" 20
echo "INVITE api$API: $FAILS failed"
echo "CRASHES api$API (invites):"; adb logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime: " | tail -20

# ---- reminders (2.02, Reminders.java): a planned reminder shows at its time, a tap opens the game, it is not shown
# while the game is on screen, and nothing shows (and nothing crashes) without the permission (Android 13+).
# RemindTest (test app only) plans one reminder through the same path the game uses (Reminders.set). WorkManager may
# run it a little late, so the waits are generous. Same counter as the invites (FAILS).
rlog() { adb logcat -d -s OmajongRemind:I; }
# our reminder in the shade now (only the live list: dumpsys also keeps an archive of removed ones)
notes() { adb shell dumpsys notification --noredact 2>/dev/null | awk '/[Aa]rchive|Snoozed|Enqueued/{f=0;next} /Notification List:/{f=1;next} f' | grep -cE "pkg=$PKG .*id=700[1-6]"; }
note() { adb shell dumpsys notification --noredact 2>/dev/null | awk '/[Aa]rchive|Snoozed|Enqueued/{f=0;next} /Notification List:/{f=1;next} f' | grep -E "pkg=$PKG .*id=700[1-6]" | head -1; }
# remind_in <seconds> <id>: one reminder planned that far ahead. A broadcast, so the game is not paused and resumed:
# the game plans afresh whenever it comes back (opening the game cancels what was planned), which would drop it.
# (flags: include a stopped app, deliver at once)
remind_in() { timeout 30 adb shell am broadcast -f 0x01000020 -n $PKG/nl.oma.mahjong.RemindTest --ei in "$1" --ei id "$2" >/dev/null; }
# where the reminder's text is on the screen (the notification shade open): "x y" for adb input tap
remind_xy() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb exec-out cat /sdcard/ui.xml > "$OUT/ui.xml" 2>/dev/null
  python3 - "$OUT/ui.xml" <<'PY'
import re, sys
d = open(sys.argv[1], encoding='utf-8', errors='ignore').read()
for m in re.finditer(r'<node [^>]*?text="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', d):
    if 'Nieuwe dagpuzzel' in m.group(1) or 'Verlies je reeks' in m.group(1):   # (title or line: the card draws its title)
        print((int(m.group(2)) + int(m.group(4))) // 2, (int(m.group(3)) + int(m.group(5))) // 2); break
PY
}
adb shell am force-stop $PKG; adb logcat -c
# the invite checks wiped the app's data (pm clear), which also takes back its runtime permissions: on Android 13+
# give the notification permission again, as the player's "Ja, graag" would
[ "$API" -ge 33 ] && adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS
timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null
game "reminder: the game talks to the reminder bridge at start" "rlog | grep -qE 'plan (cleared|set)'" 60
adb shell input keyevent KEYCODE_HOME; sleep 2
remind_in 30 1
wait_ok "reminder: one planned (the plan path)" "rlog | grep -q 'test plan 1 in 30 s: 1'" 20
wait_ok "reminder: it shows at its time (dumpsys notification)" "rlog | grep -q 'OmajongRemind: shown daily 1' && [ -n \"\$(note)\" ]" 240
echo "REMIND api$API: $(note)"
if ! rlog | grep -q 'OmajongRemind: shown daily 1'; then   # what JobScheduler says about the waiting job (why it did not run)
  echo "REMIND JOBS api$API:"; adb shell dumpsys jobscheduler 2>/dev/null | grep -B2 -A14 "$PKG" | grep -A16 -i "systemjob\|androidx.work" | head -60
  echo "REMIND STANDBY api$API: $(adb shell am get-standby-bucket $PKG 2>/dev/null)"
fi
adb shell cmd statusbar expand-notifications >/dev/null 2>&1; sleep 3
shot 9-reminder-shade
# the game itself handed the app its look at start (REMIND_RULES.look: the chat style, the app logo top left, the
# tiles and the button as a picture in the message); the old emulator's WebView cannot run the game and a chat needs
# Android 11, so there the app shows its plain look
[ "$API" -ge 30 ] && ok "reminder: it wears the look the game handed over (chat style with the picture)" "rlog | grep -q 'shown daily 1 (own look) chat pic'"
# ... and the picture in it shows the player's own tiles: the game drew it and handed it over (Android 12 and up use it)
[ "$API" -ge 30 ] && ok "reminder: the game drew the picture with the player's own tiles for it" "adb shell run-as $PKG ls files/remind-look/ 2>/dev/null | tr -d '\r' | grep -c -x -e pic -e chat | grep -qx 2"
XY=$(remind_xy); echo "REMIND api$API: text at ${XY:-not found}"
adb logcat -c
[ -n "$XY" ] && adb shell input tap $XY
wait_ok "reminder: a tap opens the game" "rlog | grep -q 'opened from reminder: daily'" 30
wait_ok "reminder: the game is in front" "adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | grep -q $PKG/nl.oma.mahjong.MainActivity" 20
wait_ok "reminder: gone from the shade once the game is open" "[ -z \"\$(note)\" ]" 20
sleep 3; shot 10-reminder-opened
game "reminder: the game counted the tap (remind open in its log queue)" "store; has '\"a\":\"open\",\"rk\":\"daily\"'" 30
# (the game went to the front for the tap; these need it away again)
adb shell input keyevent KEYCODE_HOME; sleep 2
# another look handed over from outside, as a later game update could (Reminders.look): the next reminder wears it,
# without a new app; then back to the built-in look
remind_look() { timeout 30 adb shell am broadcast -f 0x01000020 -n $PKG/nl.oma.mahjong.RemindTest --es look "$1" >/dev/null; }
# the chat style (Android 11 and up): a picture in colour in the top left corner (here my avatar, which the game
# handed over; the test helper keeps it)
if [ "$API" -ge 30 ]; then
  remind_look chat
  wait_ok "reminder look: chat style asked for" "rlog | grep -q 'test look chat: true'" 20
  remind_in 15 6
  wait_ok "reminder look: the next reminder is a chat line from the game" "rlog | grep -q 'shown daily 6 (own look) chat pic'" 240
  adb shell cmd statusbar expand-notifications >/dev/null 2>&1; sleep 3
  shot 9d-reminder-chat
  # the same with the reminder's own pictures: "chat" in place of the look's picture (the game's button with the
  # calendar leaf of that day) and "fold", a small one last, which a folded reminder shows beside its words
  timeout 30 adb shell am broadcast -f 0x01000020 -n $PKG/nl.oma.mahjong.RemindTest --ei in 15 --ei id 5 --ez fold true --ez own true >/dev/null
  wait_ok "reminder look: the chat line brings the reminder's own picture, and its small one last" "rlog | grep -q 'shown daily 5 (own look) chat pic own fold'" 240
  adb shell cmd statusbar expand-notifications >/dev/null 2>&1; sleep 3
  shot 9i-reminder-chat-fold
  # (No look at it folded: a tap on the arrow found in the screen's layout opened the game on Android 15 and 16,
  # and with the game on screen every later reminder is skipped, so the rest of the check failed. The folded row
  # is the phone's own layout; the owner's phone showed it.)
  echo "REMIND CHAT api$API: $(adb shell dumpsys notification --noredact 2>/dev/null | grep -m3 -iE 'id=7006|isConversation|shortcut=remind')"
fi
remind_look own
wait_ok "reminder look: the app took another look (a colour, an icon, a picture)" "rlog | grep -q 'look set: 3'" 20
remind_in 15 4
wait_ok "reminder look: the next reminder wears it" "rlog | grep -q 'shown daily 4 (own look)'" 240
[ "$API" -ge 31 ] && ok "reminder look: it is an Oma's Mahjong card too (Android 12 and up)" "rlog | grep -q 'shown daily 4 (own look) card'"
ok "reminder look: its colour is on the notification" "adb shell dumpsys notification --noredact | grep -qi 'id=7004 .*color=0xff14804b'"
adb shell cmd statusbar expand-notifications >/dev/null 2>&1; sleep 3
shot 9b-reminder-own-look
# the way out, should the card ever misbehave on some phone: the plain look, asked for from outside
remind_look plain
wait_ok "reminder look: plain asked for" "rlog | grep -q 'look set: 1'" 20
remind_in 15 5
wait_ok "reminder look: the next reminder is plain" "rlog | grep -q 'shown daily 5 (own look) plain'" 240
ok "reminder: one at a time (the older one made room)" "[ \"\$(notes)\" = 1 ]"
adb shell cmd statusbar expand-notifications >/dev/null 2>&1; sleep 3
shot 9c-reminder-plain
# the plain look without the logo on the right ("bare"): for phones that put the app's own icon top left themselves
remind_look bare
wait_ok "reminder look: bare asked for" "rlog | grep -q 'test look bare: true'" 20
remind_in 15 3
wait_ok "reminder look: the next reminder is bare" "rlog | grep -q 'shown daily 3 (own look) bare'" 240
adb shell cmd statusbar expand-notifications >/dev/null 2>&1; sleep 3
shot 9e-reminder-bare
# the message with the picture, without a chat picture of its own ("chat-bare", Android 11 and up)
if [ "$API" -ge 30 ]; then
  remind_look chat-bare
  wait_ok "reminder look: chat-bare asked for" "rlog | grep -q 'test look chat-bare: true'" 20
  remind_in 15 2
  wait_ok "reminder look: the next reminder is a message without a chat picture" "rlog | grep -q 'shown daily 2 (own look) chat bare pic'" 240
  adb shell cmd statusbar expand-notifications >/dev/null 2>&1; sleep 3
  shot 9f-reminder-chat-bare
  # the same message with the player's own picture as the sender (the phone's app icon stays on top, apart from it)
  remind_look chat-bare-me
  wait_ok "reminder look: chat-bare with my picture asked for" "rlog | grep -q 'test look chat-bare-me: true'" 20
  remind_in 15 4
  wait_ok "reminder look: the message shows my picture as the sender" "rlog | grep -q 'shown daily 4 (own look) chat bare me pic'" 240
  adb shell cmd statusbar expand-notifications >/dev/null 2>&1; sleep 3
  shot 9h-reminder-chat-bare-me
fi
# a reminder that brings its own pictures ("art"): any look a later game update draws, without a new app
timeout 30 adb shell am broadcast -f 0x01000020 -n $PKG/nl.oma.mahjong.RemindTest --ei in 15 --ei id 1 --ez art true >/dev/null
wait_ok "reminder look: a reminder with its own pictures is shown as those pictures" "rlog | grep -q 'shown daily 1.* art'" 240
adb shell cmd statusbar expand-notifications >/dev/null 2>&1; sleep 3
shot 9g-reminder-art
remind_look off
wait_ok "reminder look: back to the built-in look" "rlog | grep -q 'look set: 0'" 20
adb shell cmd statusbar collapse >/dev/null 2>&1
# The game plans afresh when it comes back to the front, which clears what was planned. Wait for that before planning
# the next reminder: planned a moment too early it is wiped and never comes (Android 16, 2026-12-20: "plan cleared"
# 60 ms after the test's plan, and the step below waited 200 s for nothing).
PLANS=$(rlog | grep -cE 'plan (cleared|set)')
timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null
wait_ok "reminder look: the game is in front again" "adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | grep -q $PKG/nl.oma.mahjong.MainActivity" 20
game "reminder: the game planned afresh on coming back" "[ \"\$(rlog | grep -cE 'plan (cleared|set)')\" -gt $PLANS ]" 30
# due while the game is on screen: not shown
remind_in 15 2
wait_ok "reminder: not shown while the game is on screen" "rlog | grep -q 'skipped daily 2: the game is on screen'" 200
ok "reminder: and nothing in the shade" "[ -z \"\$(note)\" ]"
# switched off (Android 13+: the permission taken away): nothing shows, nothing crashes
if [ "$API" -ge 33 ]; then
  adb shell input keyevent KEYCODE_HOME; sleep 1
  adb shell pm revoke $PKG android.permission.POST_NOTIFICATIONS; sleep 2
  remind_in 15 3
  wait_ok "reminder: without the permission nothing is shown" "rlog | grep -q 'not shown daily 3: notifications are off'" 200
  ok "reminder: and nothing in the shade" "[ -z \"\$(note)\" ]"
  shot 11-reminder-denied
  adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS
else
  echo "REMIND SKIP api$API: no notification permission below Android 13"
fi
ok "reminder: no crash" "! adb logcat -d | grep -qE 'FATAL EXCEPTION'"
echo "REMIND LOG api$API:"; rlog | tail -25

# ---- other screen sizes and big text (19 Dec 2026), on one emulator only (keeps the runner PC light) ----
# Many older players set "display size: large" or big text. The layout itself is checked size by size in the test
# suite (tests/t_phone_sizes.js); here the real app on the real Android: it starts, stays in front, does not crash,
# with a screenshot per size for a look. The phone is put back to normal afterwards.
if [ "$API" = 35 ]; then
  size_shot() {   # size_shot <name>: restart the game and wait until it is in front, then a screenshot
    adb shell am force-stop $PKG; sleep 1
    timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null
    wait_ok "sizes: the game is in front ($1)" "adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | grep -q $PKG/nl.oma.mahjong.MainActivity" 30
    sleep 15; shot "12-size-$1"
  }
  adb logcat -c
  adb shell wm density 560; size_shot display-large            # Pixel 6 with the largest display size: about 308 px wide
  adb shell wm density reset
  adb shell wm size 720x1280; adb shell wm density 320; size_shot small-phone   # a small phone: 360 x 640
  adb shell wm size reset; adb shell wm density reset
  adb shell settings put system font_scale 1.3; size_shot big-text            # the game keeps its own text size (setTextZoom)
  adb shell settings put system font_scale 1.0
  ok "sizes: no crash on other sizes or with big text" "! adb logcat -d | grep -qE 'FATAL EXCEPTION'"
fi

# ---- the test app installs its own next version (26 Dec 2026) ----
# The "newer" build is this same APK, put in the app's own folder test-feed with a higher number (TestChannel.feed).
# Android 12+: asks for the switch "install unknown apps" while that is off (Android installs nothing quietly then); with it
# on: loaded while the app is open, installed without a question once it is out of view. Older: it asks.
mine() { adb shell "run-as $PKG $1" 2>/dev/null | tr -d '\r'; }
installed_at() { adb shell dumpsys package $PKG | grep -m1 lastUpdateTime | tr -d '\r'; }
mine "mkdir -p files/test-feed"
adb shell "cat \$(pm path $PKG | head -1 | cut -d: -f2) | run-as $PKG sh -c 'cat > files/test-feed/new.apk'"
echo '{"code":999999,"apk":"new.apk","branch":"phone-check","msg":"","shell":"other"}' | adb shell "run-as $PKG sh -c 'cat > files/test-feed/test.json'"
adb logcat -c
adb shell am force-stop $PKG; sleep 1
BEFORE=$(installed_at)
timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null
if [ "$API" -ge 31 ]; then
  wait_ok "self-update: asks for the switch while installing is not allowed" "adb shell uiautomator dump /sdcard/ask.xml >/dev/null 2>&1; adb shell cat /sdcard/ask.xml | grep -q 'Toestaan'" 60
  shot 13-self-update-switch
  adb shell am force-stop $PKG; adb shell appops set $PKG REQUEST_INSTALL_PACKAGES allow; sleep 1
  timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null
  wait_ok "self-update: the new app is loaded while the game is open" "mine 'ls cache/test-builds' | grep -q '999999.apk'" 60
  sleep 3; ok "self-update: nothing is installed while the game is in view" "[ \"\$(installed_at)\" = \"$BEFORE\" ]"
  shot 13-self-update-open
  adb shell input keyevent KEYCODE_HOME
  wait_ok "self-update: planned once the app is out of view" "adb shell dumpsys jobscheduler $PKG | grep -q '/4712'" 20
  adb shell cmd jobscheduler run -f $PKG 4712            # not wait the minute
  wait_ok "self-update: installed without a question" "[ \"\$(installed_at)\" != \"$BEFORE\" ]" 90
  # why not, in one line of the result (the logs can't be read from every place)
  [ "$(installed_at)" != "$BEFORE" ] || echo "INVITE FAIL api$API: notes: $(mine "cat shared_prefs/oma-test-install.xml" | tr -d '\n' | cut -c1-300) $(adb logcat -d | grep -E 'PackageInstallerSession|TestUpdate|INSTALL_' | tail -3 | tr '\n\r' '  ' | cut -c1-400)"
  sleep 2; shot 13-self-update-done; top 13-self-update-done
  mine "cat shared_prefs/oma-test-install.xml"
else
  wait_ok "self-update: this older Android asks" "adb shell uiautomator dump /sdcard/ask.xml >/dev/null 2>&1; adb shell cat /sdcard/ask.xml | grep -q 'Nieuwe testversie'" 60
  shot 13-self-update-asks
fi
mine "rm -r files/test-feed"
adb shell am force-stop $PKG; sleep 1
timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null
wait_ok "self-update: the game opens again" "adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | grep -q $PKG/nl.oma.mahjong.MainActivity" 30
ok "self-update: no crash" "! adb logcat -d | grep -qE 'FATAL EXCEPTION'"

# ---- a game from the phone's own browser (27 Dec 2026, BrowserLook.java and www/js/features/player/from_browser.js) ----
# The game out of this APK is served to the emulator's Chrome as localhost:8000; there it gets a made-up save. The app gets the
# same game as an update (test-feed), with the switch RULES.move.fromBrowser on and localhost as the home of the game.
# The first part, only the app and the link, also runs where WebView and Chrome are too old for the game (Android 10).
WEB=$(mktemp -d)
python3 - "$APK" "$WEB" <<'PY'
import json, re, sys, zipfile
apk, web = sys.argv[1:3]
with zipfile.ZipFile(apk) as z:
    for n in z.namelist():
        if n.startswith('assets/www/'): z.extract(n, web)
www = web + '/assets/www/'
read = lambda f: open(www + f, encoding='utf-8').read()
MOVE = "window.__move={on:true,home:'http://localhost:8000/assets/www/index.html',fromBrowser:true};"
html = read('index.html')
files = re.findall(r"'([^']+)'", re.search(r'FILES = \[([^\]]*)\]', html).group(1))
SAY = "setInterval(()=>{const s=JSON.parse(localStorage.getItem('omamj.v1')||'{}');console.log('BROWSERGAME level '+s.level+' stars '+Object.keys(s.stars||{}).length)},2000);"
# the form of bundle.json: tools/test_bundle.py
json.dump({'v': '99.0.0', 'css': read('style.css'), 'body': html.split('<body>', 1)[1].split('<script id="boot">', 1)[0],
           'js': [MOVE] + [read(f) + f'\n//# sourceURL={f}' for f in files] + [SAY]}, open(web + '/bundle.json', 'w'))
json.dump({'v': '99.0.0'}, open(web + '/version.json', 'w'))
json.dump({'code': 1, 'apk': 'none.apk', 'branch': 'phone-check', 'msg': ''}, open(web + '/test.json', 'w'))
# in the browser: no sign-in and no counting
open(www + 'index.html', 'w', encoding='utf-8').write(html.replace('<head>', f"<head><script>window.__fbKey='';{MOVE}</script>", 1))
# 60,000 characters: more than a player of a thousand levels has
save = {'pid': 'phonecheck1', 'avatar': '🌷', 'level': 40, 'sunSeen': True, 'stars': {'1': 3, '2': 2, '39': 3},
        'lvlPts': {'1': 900, '2': 700, '39': 1200}, 'pad': 'x' * 60000}
open(web + '/put.html', 'w', encoding='utf-8').write('<meta charset="utf-8"><h1>put</h1><script>localStorage.clear();'
    f"localStorage.setItem('oj.own','1');localStorage.setItem('omamj.v1',JSON.stringify({json.dumps(save)}))</script>")
link = lambda text: f'intent://overzetten?save={text}#Intent;scheme=omajong;package=nl.oma.mahjong.test;end'
for name, size in (('link', 60000), ('late', 10)):
    open(f'{web}/{name}.html', 'w').write(f"<h1>{name}</h1><script>window.onload=function(){{location.href='{link('A' * size)}'}}</script>")
PY
python3 -m http.server 8000 --directory "$WEB" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; rm -rf "$WEB"' EXIT
adb root >/dev/null; adb wait-for-device; sleep 2      # (Chrome without its welcome screens)
adb reverse tcp:8000 tcp:8000 >/dev/null
echo 'chrome --disable-fre --no-default-browser-check --no-first-run' | adb shell "cat > /data/local/tmp/chrome-command-line; chmod 644 /data/local/tmp/chrome-command-line"
adb shell am set-debug-app --persistent com.android.chrome
blog() { adb logcat -d -s OmajongBrowser:I; }
page() { adb shell am start -a android.intent.action.VIEW -d "http://localhost:8000/$1" com.android.chrome >/dev/null; }
open_app() { timeout 60 adb shell am start -W -n $PKG/nl.oma.mahjong.MainActivity >/dev/null; }
why() { echo "INVITE FAIL api$API: notes: $(adb logcat -d | grep -E 'OmajongBrowser|TransactionTooLarge|FAILED BINDER|BROWSERGAME|chromium.*(ntent|avigation|rror)' | tail -4 | tr '\n\r' '  ' | cut -c1-600)"; }
in_front() { adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity' | grep -q "$1"; }

# 1. the app and the link: an answer is only taken when the app asked for one
adb shell am force-stop $PKG; adb shell pm clear $PKG >/dev/null
open_app; sleep 5; adb shell am force-stop $PKG
page put.html; sleep 20; shot 14-browser-chrome
adb logcat -c
page late.html
wait_ok "browser game: the link opens the app" "in_front $PKG/nl.oma.mahjong.MainActivity" 40
sleep 3; ok "browser game: a link nobody asked for is dropped" "! blog | grep -q 'answer:'"
adb shell am force-stop $PKG; sleep 1
mine "cat shared_prefs/omajong.xml" | sed 's#</map>#<boolean name="browserAsked" value="true" /></map>#' > "$WEB/prefs.xml"
adb shell "run-as $PKG sh -c 'cat > shared_prefs/omajong.xml'" < "$WEB/prefs.xml"
page link.html
wait_ok "browser game: a save of 60,000 characters comes in through the link" "blog | grep -q 'answer: save 60005'" 40
blog | grep -q 'answer: save 60005' || why

# 2. the whole way with the game itself
first_start() {      # a new phone; the app has the newest game, with the switch on
  adb shell am force-stop $PKG; adb shell pm clear $PKG >/dev/null; adb logcat -c
  mine "mkdir -p files/test-feed"
  for f in bundle.json version.json test.json; do adb shell "run-as $PKG sh -c 'cat > files/test-feed/$f'" < "$WEB/$f"; done
  open_app
  for i in $(seq 40); do blog | grep -q looking && return; sleep 1; done
  adb shell am force-stop $PKG; sleep 1; open_app      # (a new version waits for the next start)
}
if [ "${WV:-0}" -ge 90 ]; then
  first_start
  wait_ok "browser game: the first start looks in the browser" "blog | grep -q looking" 40
  wait_ok "browser game: the game played there comes back by itself" "blog | grep -q 'answer: save'" 40
  wait_ok "browser game: the app plays on at its level" "adb logcat -d | grep -q 'BROWSERGAME level 40 stars 3'" 40
  adb logcat -d | grep -q 'BROWSERGAME level 40 stars 3' || why
  in_front $PKG || why
  sleep 3; shot 14-browser-back; top 14-browser-back
  adb logcat -c; adb shell am force-stop $PKG; sleep 1; open_app; sleep 12
  ok "browser game: an app with a game never looks" "! blog | grep -q looking"

  adb shell pm clear com.android.chrome >/dev/null      # nothing played in this browser
  first_start
  wait_ok "browser game: nothing played there gives nothing" "blog | grep -q 'answer: none'" 60
  blog | grep -q 'answer: none' || why
  sleep 4; shot 14-browser-none; top 14-browser-none
  adb logcat -c; adb shell am force-stop $PKG; sleep 1; open_app; sleep 12
  ok "browser game: it does not look a second time" "! blog | grep -q looking"
fi
ok "browser game: no crash" "! adb logcat -d | grep -qE 'FATAL EXCEPTION'"
adb shell pm clear $PKG >/dev/null
echo "REMIND api$API: $FAILS failed (invites, reminders, self-update and browser game together)"
[ "$FAILS" = 0 ]
