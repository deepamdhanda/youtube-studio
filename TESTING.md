# Tests
| Command | What it proves |
|---|---|
| `cd tests && npm ci && node ui.mjs light` and `node ui.mjs dark` | Presses every button on a 390x844 touch screen. The real hub scripts run behind stand-in GitHub, Google, YouTube, Meta, ElevenLabs and Claude services. Pictures land in `tests/shots/`. |
| `node tests/post.mjs` | Automatic posting: due time, approval switch, pause, broken upload, no double posting, Private, clips |
| `node tests/schedule.mjs` | What the clock starts and when |
| `node tests/clean.mjs` | Clean-up never removes an unposted video |
| `bash tests/mini.sh` | A 44-second video through every step of the maker |

## Results, 24-25 December 2026
- Buttons: 91 of 91 in light, 91 of 91 in dark, 103 different buttons.
- Posting 11 of 11, schedule 12 of 12, clean-up 2 of 2.
- **Full video on GitHub:** 10:25, 1080p, 78 scenes, free Hindi voice, 12 parts. About 20 minutes in all. All 12 self-checks passed, then looked at by eye. 3 clips made.
- Real web research for channel ideas: 5 ideas with sources.
- One real channel kit written by Claude (Kaise Bana?): 5 names, 20 titles, a full sample script, profile picture and banners. Handles could not be confirmed yet.

## Not tested, because they need the owner's logins or keys
Real YouTube, Instagram and Facebook login and upload · ElevenLabs voice inside this repo · Claude runs on GitHub (research, kit, script, chat) · real numbers from a real channel.
