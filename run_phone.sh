#!/usr/bin/env bash
# Runs in the PUBLIC checks repo, inside the emulator step: the phone check itself, with its lines also kept in a
# file, so the last job can name what failed.
#   bash run_phone.sh <api level>
set -o pipefail
bash phone_check.sh apk/OmasMahjong-debug.apk "$1" 2>&1 | tee "phone-log-api$1.txt"
