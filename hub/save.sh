#!/usr/bin/env bash
# Commits the given paths (after the secret check) and pushes, retrying if another run pushed first.
set -u
msg="$1"; shift
git config user.name "studio-bot"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
for x in "$@"; do git add -A -- "$x" 2>/dev/null || true; done
if git diff --cached --quiet; then echo "Nothing to save."; exit 0; fi
node hub/guard.mjs || { git reset -q; exit 1; }
git commit -q -m "$msg"
for i in 1 2 3 4 5 6 7 8; do
  git push -q origin HEAD:main 2>/dev/null && { echo "Saved."; exit 0; }
  git stash -q -u 2>/dev/null || true
  git pull -q --rebase -X theirs origin main || git rebase --abort 2>/dev/null
  sleep $((i + RANDOM % 5))
done
echo "::error::Could not save the changes to GitHub."; exit 1
