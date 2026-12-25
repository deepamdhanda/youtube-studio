# Setup: the steps only you can do

## 1. Keys (once, on the Mac)
Copies the keys the Reels Hub already uses into one secret. Nothing is printed.
```bash
/Users/apple/Desktop/youtube-studio/setup/add-secrets.sh
```
Claude login for the runs (opens the browser, then asks you to paste the token):
```bash
/Users/apple/Desktop/youtube-studio/setup/set-claude-token.sh
```
`ACCOUNTS_KEY` (it locks the saved logins) is already set. If it is ever lost, press Reconnect on every account.

| Secret | What is in it |
|---|---|
| `STUDIO_KEYS` | `ELEVENLABS_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `META_APP_ID`, `META_APP_SECRET`, one `NAME=value` per line. New folders need no new secret. |
| `CLAUDE_CODE_OAUTH_TOKEN` | Claude login for research, scripts and chat |
| `ACCOUNTS_KEY` | Already set |

## 2. The app password (phone or Mac)
1. github.com → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
2. Repository access: **Only select repositories** → `youtube-studio`.
3. Permissions → Repositories: **Actions** Read and write, **Contents** Read and write. Pick the longest expiry you are happy with. Generate, copy.
4. Open the app, paste the token, choose a password of 10 or more characters. Pick a strong one: the locked file is public.

## 3. Google (console.cloud.google.com, the project the Reels Hub uses)
1. **Google Auth Platform → Clients →** your web client → Authorised redirect URIs → add `https://deepamdhanda.github.io/youtube-studio/` (with the last slash) → Save.
2. **Google Auth Platform → Audience → Publish app → Confirm**, so it says **In production**. In Testing, every login dies after 7 days. You will see "Google hasn't verified this app" when you log in: Advanced → continue. Up to 100 people can use it like that.
3. **APIs & Services → Library:** check that *YouTube Data API v3*, *YouTube Analytics API* and *YouTube Reporting API* are enabled.

## 4. Meta (only for vertical clips; skip it if you don't want them)
developers.facebook.com → your app → Facebook Login → Settings → Valid OAuth Redirect URIs → add `https://deepamdhanda.github.io/youtube-studio/` → Save. The login asks only for permissions the app already uses.

## 5. Each new channel
1. App → **+ New folder** → pick an idea or type your own → **Make the channel kit** → edit → **Create folder**.
2. Create the YouTube channel with the kit's checklist.
3. Verify a phone number at youtube.com/verify. Without it: no custom thumbnails and nothing longer than 15 minutes. One number works for 2 channels a year.
4. Folder → **Connect a YouTube channel**. From here it posts by itself.

## First real upload
Before trusting the schedule, upload one video as Private: GitHub → Actions → **Post** → Run workflow → fill in folder and video, and type `true` in the Private box. Then look at it in YouTube Studio. If a normal upload later stays Private although it was sent as Public, the Google project needs YouTube's API audit: https://support.google.com/youtube/contact/yt_api_form
