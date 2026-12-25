#!/usr/bin/env bash
# Stores a Claude login token in this repo's GitHub Secrets. It is never shown or written to a file.
set -euo pipefail
REPO="${REPO:-deepamdhanda/youtube-studio}"
CLAUDE="${CLAUDE_BIN:-$(command -v claude || true)}"
[ -n "$CLAUDE" ] || CLAUDE=$(ls -td "$HOME/Library/Application Support/Claude/claude-code"/*/*/claude.app/Contents/MacOS/claude 2>/dev/null | head -1 || true)
[ -x "$CLAUDE" ] || { echo "Can't find Claude Code on this Mac."; exit 1; }
echo "Step 1 of 2: sign in. At the end a token is shown (it starts with sk-ant-oat). Copy it."
"$CLAUDE" setup-token
echo; echo "Step 2 of 2: paste the token and press Enter (nothing shows while you paste)."
read -r -s TOKEN; echo
case "$TOKEN" in sk-ant-*) ;; *) echo "That doesn't look like a Claude token. Run this again."; exit 1 ;; esac
printf '%s' "$TOKEN" | gh secret set CLAUDE_CODE_OAUTH_TOKEN -R "$REPO"
unset TOKEN; clear; echo "✓ Claude token saved to GitHub. You can close this tab."
