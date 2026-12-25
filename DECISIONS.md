# Decisions
- **A video is data** (`video.json`), drawn by one shared engine. A new channel needs no code; a video can still add its own scene file.
- **The folder list is `channels/*/channel.json`.** Workflows take the folder as an input.
- **Parts of about 45 s, up to 14 jobs at once.** The first full video (10:25, 78 scenes) took about 5 minutes to draw instead of an hour. A failed part is drawn again alone.
- **24 frames a second**, 1080p. Lighter than 30 and normal for this style.
- **Default schedule: one video a week (Saturday).** One 9-minute Hindi video is about 7,000 to 9,000 letters, about 4,000 ElevenLabs credits with the Flash model. The reels already use about 60,000 a month, so 4 to 5 videos fit a 100,000 plan. The Limits page shows the real sum.
- **Free voice as a fallback** (Kokoro, Apache licence, runs on GitHub) when credits run out. It can be switched off per folder.
- **Not more than needed.** YouTube's spam policy names mass-produced, repetitive videos, so quality checks, varied scenes and a weekly pace are the default.
- **AI label:** off by default, because YouTube asks for it when realistic pictures or voices could be mistaken for real; drawn animation doesn't need it. Switch in folder settings.
- **Pictures** are drawn by code or come from Wikimedia Commons with a free licence, and the credit goes in the description. If no fitting free photo is found, the scene becomes a text card.
- **Facts:** each claim names a source and the exact words on its page. A script looks for those words. Pages that block machines are counted openly in the report.
- **Clean-up:** posted files go after 21 days, work files after 10. Unposted, rejected and failed videos are never removed.
- **Archive, never delete** a folder.
- **Claude runs without the hub's keys**, and changes outside the folder it works on are undone.
- **Click-through rate** comes from YouTube's Reporting API, which starts 1 to 2 days after connecting. Everything else comes from the Analytics API.

Official pages used (read 24 Dec 2026): developers.google.com/youtube/v3 (`determine_quota_cost`, `revision_history`, `docs/videos/insert`, `docs/thumbnails/set`, `docs/captions/insert`), support.google.com/youtube/answer/171664, 71673, 14328491, 1311392, 2801973, support.google.com/cloud/answer/15549945, docs.github.com/en/actions/reference/limits.
