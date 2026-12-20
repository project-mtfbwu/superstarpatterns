# Handoff to Claude Code: 20 December 2026

## Where things stand

- **Repo:** `project-mtfbwu/superstarpatterns`, branch `v1` (the only branch).
- **v1 is done:** player layout (timetable, block, now playing, player bar), 16 modes, 258 scenes, 121 songs, on-demand Activate modes, plays by day, week, month and all time, day and cue streaks, share card and read-only links, Settings (times, backup, erase). Works offline as an installable PWA.
- **Not yet verified:** YouTube playback, play counting on the IFrame API's PLAYING event, the progress bar and "Set start here". The build machine couldn't reach YouTube, so this needs testing on the live site.
- **GitHub Pages:** Jay turns it on in Settings → Pages → Deploy from a branch → `v1` / root. Then the URL is `https://project-mtfbwu.github.io/superstarpatterns/`.

## Step 1: verify v1 on the live site (this repo)

1. Open the Pages URL on desktop and iPhone (Safari → Share → Add to Home Screen).
2. Play a cue: the video shows in the right panel, the play count goes up once, the progress bar moves, and marks start and stop it.
3. Share: Save picture downloads a PNG, Share picture opens the share sheet on iPhone, and the link opens the read-only snapshot.
4. Fix anything found. Add `tests/` with Playwright covering the checks in `docs/PLAN.md`.

**Status (20 Dec 2026):** `tests/v1.spec.js` covers checks 1–8 at 1440 px and 390 px and passes (20 tests). Fixed: a YouTube API that loads after the 6 s fallback no longer counts a play twice when Open on YouTube is also tapped (test 5c); the service worker no longer caches every share link or error responses. Still to check by hand on the live site, because the test machine can't reach YouTube or github.io: real playback, the ENDED event at an end mark, the progress bar, Set start here, and the iPhone share sheet.

## Step 2: v2, its own synced app

Superstar Patterns stays its own app; seouk26 is only a source of patterns to copy and is not changed. The plan is in [docs/plan/v2.md](plan/v2.md): patterns to copy with file pointers, data model, build steps, acceptance checks and the open questions for Jay. No code until he answers them.

## Prompt to paste into Claude Code

```
Read CLAUDE.md, README.md, docs/PLAN.md and docs/HANDOFF.md in project-mtfbwu/superstarpatterns.
Do Step 1 of the handoff: check v1 on https://project-mtfbwu.github.io/superstarpatterns/,
fix what fails, and add Playwright tests for the checks in docs/PLAN.md.
Then build Step 2 from docs/plan/v2.md once I've answered its open questions.
Don't change project-mtfbwu/seouk26; only read it for patterns.
```
