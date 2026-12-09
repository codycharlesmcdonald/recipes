#!/bin/bash
# Daily Mostly Media update from the Mac Studio (Cody's go, Dec 9, Desk chat).
# Substack refuses GitHub's runners, so the feed is read here and the pages pushed.
# Runs in its own clone so it never touches a working checkout.
# launchd: ~/Library/LaunchAgents/com.pantsonmyhead.mostly-media.plist
set -euo pipefail
export PATH=/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin
DIR="$HOME/.local/share/pantsonmyhead-build"
URL=https://github.com/codycharlesmcdonald/recipes.git
CRED=(-c credential.helper= -c 'credential.helper=!gh auth git-credential')
[ -d "$DIR/.git" ] || git "${CRED[@]}" clone -q "$URL" "$DIR"
cd "$DIR"
git "${CRED[@]}" pull -q --ff-only
FEED=$(mktemp -t mostly-media-feed)
trap 'rm -f "$FEED"' EXIT
curl -fsS --retry 3 --retry-delay 20 -A "pantsonmyhead-site-build" -o "$FEED" https://codystacks.substack.com/feed
python3 -I tools/mostly_media.py "$FEED"
if git diff --quiet -- docs/mostlymedia docs/index.html; then echo "$(date '+%F %T') no change"; exit 0; fi
git add docs/mostlymedia docs/index.html
git -c user.name="Cody McDonald" -c user.email="72685065+codycharlesmcdonald@users.noreply.github.com" \
  commit -q -m "Mostly Media: new or changed posts from Substack"
git "${CRED[@]}" push -q origin HEAD
echo "$(date '+%F %T') pushed $(git log --oneline -1)"
