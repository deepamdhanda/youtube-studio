# Plan

**Goal:** from a phone: unlock, get a researched channel idea (or type one), get a full channel kit, create the folder, connect the channel, and get finished long videos queued and posted. Everything runs on GitHub.

## Shape
- `docs/` the phone app (GitHub Pages). It reads `db/state.json` and starts workflows. No server.
- `channels/<id>/` one folder per channel. **The folder list is the list of `channels/*/channel.json` files**: nothing is hardcoded in a workflow.
- `studio/` one shared video engine (Remotion + 3D). A video is data (`video.json`), so a new channel needs no code. A video may add its own scene code.
- `hub/` the scripts the workflows run: research, kit, folders, make, post, connect, stats, limits, clean-up.
- `db/` plain JSON the runs write back. Logins are encrypted (`db/accounts.enc`).

## One video
research + script + storyboard (Claude) -> automatic rule and source check -> voice -> look sheet, Claude fixes -> render in ~12-16 parallel parts, each retried alone -> join + sound mix -> thumbnails -> self-check -> queue -> post.
A failed self-check sends the reasons back to Claude and makes the video again (twice at most). It is never queued while failing.

## Stages
a) dashboard, password, accounts · b) New folder: research + kit · c) one full video · d) schedule + posting · e) analytics + learning. Each is tested before the next.

Choices and reasons: `DECISIONS.md`. What was tested: `TESTING.md`.
