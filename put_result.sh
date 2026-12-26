#!/usr/bin/env bash
# Runs in the PUBLIC checks repo (sent along with every snapshot): puts one outcome file on the branch `results`,
# where the game repo's workflow waits for it (tools/checks/wait.sh). Outcomes older than 30 days are removed, so the
# branch stays small. Another run may write at the same moment: then it takes that commit and tries again.
#   bash put_result.sh <file> <name on the results branch>      PUSH_URL  the repo's address with the job's token
set -euo pipefail
file=$1; name=$2; : "${PUSH_URL:?}"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
for try in 1 2 3 4 5; do
  rm -rf "$work/r"; mkdir "$work/r"; cd "$work/r"; git init -q -b results
  if git ls-remote --exit-code "$PUSH_URL" refs/heads/results >/dev/null 2>&1; then git fetch -q --depth 1 "$PUSH_URL" results && git reset -q --hard FETCH_HEAD; fi
  node -e "const fs=require('fs');for(const f of fs.readdirSync('.').filter(f=>/\.json$/.test(f))){let t=0;try{t=Date.parse(JSON.parse(fs.readFileSync(f,'utf8')).t)}catch(e){};if(!(Date.now()-t<30*864e5))fs.unlinkSync(f)}"
  cp "$file" "$name"
  git add -A
  git -c user.name=checks -c user.email=checks@users.noreply.github.com commit -q -m "result ${name%.json}" || true
  if git push -q "$PUSH_URL" HEAD:results; then echo "outcome written: $name"; exit 0; fi
  echo "another outcome came in meanwhile, try $try"; sleep $(( try * 3 ))
done
echo "::error::could not write the outcome"; exit 1
