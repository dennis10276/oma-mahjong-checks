#!/usr/bin/env bash
# Runs only in the public checks report job. The token can write commit statuses on the private game repo.
set -euo pipefail
context=$1
metadata=$(node -e '
  const source = require("./SOURCE.json");
  if (source.status === true && /^[0-9a-f]{40}$/.test(source.sha) && /^\d+-\d+$/.test(source.id)) {
    console.log(source.sha, source.id);
  }
')
[ -n "$metadata" ] || exit 0
: "${GH_TOKEN:?Set the CHECKS_STATUS_TOKEN secret in the checks repo}" "${RUN_URL:?}" "${RESULT:?}"
read -r sha id <<< "$metadata"
repo=${GITHUB_REPOSITORY_OWNER:?}/oma-mahjong   # the same account as this checks repo
pending_url="https://github.com/$repo/actions/runs/${id%-*}/attempts/${id##*-}"
# A retry of the private workflow replaces the pending marker for the same SHA.
current_url=$(gh api --paginate "repos/$repo/commits/$sha/status" --jq ".statuses[] | select(.context == \"$context\") | .target_url")
case "$current_url" in
  "$pending_url" | "${RUN_URL%/attempts/*}"/attempts/*) ;;
  *) echo "Status belongs to another snapshot"; exit 0 ;;
esac
case "$RESULT" in
  success) description='Public checks passed' ;;
  failure) description='Public checks failed' ;;
  *) exit 2 ;;
esac
gh api --method POST "repos/$repo/statuses/$sha" -f "state=$RESULT" \
  -f "context=$context" -f "description=$description" -f "target_url=$RUN_URL" >/dev/null
