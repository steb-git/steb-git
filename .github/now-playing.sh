#!/usr/bin/env bash
# Draws the bar, then keeps refreshing it while music is playing.
set -euo pipefail
every=${EVERY:-60}    # seconds between looks at last.fm
checks=${CHECKS:-54}  # looks per run, about 54 minutes; the timer starts the next run
draw=${DRAW:-node .github/now-playing.mjs out}

export GIT_AUTHOR_NAME="github-actions[bot]" GIT_AUTHOR_EMAIL="41898282+github-actions[bot]@users.noreply.github.com"
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME" GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"

# The images live alone on the now-playing branch, always as one commit, so main stays clean.
publish() {
  [ -f out/dark.svg ] || return 0
  local tree old
  tree=$(printf '100644 blob %s\tdark.svg\n100644 blob %s\tlight.svg\n' \
    "$(git hash-object -w out/dark.svg)" "$(git hash-object -w out/light.svg)" | git mktree)
  old=$(git fetch -q --depth=1 origin now-playing 2>/dev/null && git rev-parse 'FETCH_HEAD^{tree}' || true)
  if [ "$tree" = "$old" ]; then echo "no change"; return 0; fi
  git push -qf origin "$(git commit-tree "$tree" -m "now playing"):refs/heads/now-playing"
  echo "updated"
}

for ((i = 1; i <= checks; i++)); do
  state=0; $draw || state=$?
  publish
  if [ "$state" -ne 0 ]; then echo "quiet, stopping"; break; fi
  if [ "${ONCE:-0}" != 0 ]; then echo "another run is already refreshing"; break; fi
  if [ "$i" -lt "$checks" ]; then sleep "$every"; fi
done
