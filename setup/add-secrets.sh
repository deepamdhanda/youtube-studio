#!/usr/bin/env bash
# Puts the keys the Reels Hub already uses into this repo's one shared secret (STUDIO_KEYS).
# Nothing is printed, nothing is written to a file. Run it again any time a key changes.
set -euo pipefail
OLD="${REELS_DIR:-$HOME/Desktop/Claude}"; REPO="${REPO:-deepamdhanda/youtube-studio}"
ENVF="$OLD/geeta-reel-studio/.env"; CRED="$OLD/reels-hub/data/credentials.json"
for f in "$ENVF" "$CRED"; do [ -f "$f" ] || { echo "Can't find $f"; exit 1; }; done
gh auth status >/dev/null 2>&1 || { echo "Run 'gh auth login' first."; exit 1; }
ENVF="$ENVF" CRED="$CRED" python3 - <<'P' | gh secret set STUDIO_KEYS -R "$REPO"
import json, os, re, sys
c = json.load(open(os.environ["CRED"])); y, m = c.get("youtube", {}), c.get("instagram", {})
e = re.search(r"^\s*ELEVENLABS_API_KEY\s*=\s*[\"']?([^\"'\s#]+)", open(os.environ["ENVF"]).read(), re.M)
keys = {"ELEVENLABS_API_KEY": e and e.group(1), "GOOGLE_CLIENT_ID": y.get("clientId"), "GOOGLE_CLIENT_SECRET": y.get("clientSecret"), "META_APP_ID": m.get("clientId"), "META_APP_SECRET": m.get("clientSecret")}
missing = [k for k, v in keys.items() if not v]
print("Found: " + ", ".join(k for k in keys if k not in missing) + (("\nMISSING: " + ", ".join(missing)) if missing else ""), file=sys.stderr)
print("\n".join(f"{k}={v}" for k, v in keys.items() if v))
P
echo "✓ STUDIO_KEYS saved to $REPO."
