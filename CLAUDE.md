# YouTube Studio Hub
Public repo. Never print, write or commit a key. The hook in `setup/pre-commit` runs `hub/guard.mjs`; never skip it.
- `docs/` the phone app · `hub/` scripts the workflows run · `studio/` the video engine · `channels/<id>/` one folder per channel · `templates/` what a new folder starts with · `db/` data the runs write.
- Never hardcode a folder name in a workflow or script. Never hard-delete a folder or an unposted video.
- `templates/VIDEO.md` is the rule book for `video.json`. If you change a scene type, change `studio/src/scenes.tsx`, `studio/tools/validate.mjs` and that file together.
- After a change run the tests in `TESTING.md` and look at the pictures, not only at PASS lines.
