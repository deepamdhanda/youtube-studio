#!/bin/bash
# Makes a one-minute video on this machine with every step of the real maker (stand-in voice). About a minute.
set -euo pipefail
cd "$(dirname "$0")/.."; R="$PWD/tests/tmp/root"; D="$R/channels/test-channel"; mkdir -p "$D/videos/mini" "$R/hub"; cp hub/config.json "$R/hub/"; ln -sfn "$PWD/studio" "$R/studio"
echo '{"name":"Test","lang":"hi","video":{"minutes":1},"voice":{"provider":"kokoro"}}' > "$D/channel.json"; cp tests/fixtures/mini.json "$D/videos/mini/video.json"
export HUB_ROOT="$R" KOKORO_PYTHON="${KOKORO_PYTHON:-$PWD/tests/fake-voice.mjs}" CONCURRENCY=3; T=studio/tools; A="test-channel mini"
s() { local t=$SECONDS; echo "== $1"; shift; "$@"; echo "   ($((SECONDS-t)) s)"; }
s facts node $T/facts.mjs $A || true; s photos node $T/media.mjs $A; s voice node $T/voice.mjs $A; s compile node $T/compile.mjs $A
s look node $T/look.mjs $A & s sound node $T/sound.mjs $A; wait
s parts node $T/parts.mjs $A; s join node $T/join.mjs $A; s check node $T/check.mjs $A
