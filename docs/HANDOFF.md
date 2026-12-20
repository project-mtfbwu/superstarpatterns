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

## Step 2: v2, the Call sheet inside seouk26

Work in `project-mtfbwu/seouk26`, following its loop: write `docs/plan/phase-N.md` with numbered acceptance checks, pure logic in `src/lib/*` with Vitest tests, UI in `src/components/*`, then `tsc -b`, `npm test`, `npm run test:features`, `npm run test:a11y`, screenshot review, `wrangler deploy`, smoke test.

Reuse rather than rebuild:

| Need | seouk26 piece |
|---|---|
| Sign-in on every device | Cloudflare Access + sealed recovery phrase (`worker/account.ts`) |
| Sync | Encrypted rows in D1; keep everything inside the ciphertext, so no server schema change |
| Block-start notifications ("1:30 · Sales Awakening") | Web Push with the every-minute cron; `src/lib/pushSchedule.ts` `scheduleFor()` → `push_times` (opaque id, minute, weekdays, time zone) |
| Minimum version that still counts | HabitStack semantics (bad days counted, Skip with reason) |
| Day rollover | HabitStack's *My day ends at* |
| End of day | Save End Credits answers as a journal entry tagged `#endcredits` (optional; Jay removed the Wrap tab, so keep it light) |
| Weekly view | Ask → Overview can read block outcomes, plays and "Did it help?" |
| Share | seouk26 share links (encrypted copy, key after `#`) and share card styles, replacing v1's `?s=` snapshot |

Proposed work:

1. New row kind `callsheet` (inside the ciphertext): pins, marks, if-then edits, block times, per-day outcomes, plays and cue results. Import from a v1 backup (`ssp.v1` JSON from Settings → Download backup).
2. `src/lib/callsheet.ts` (pure, tested): current block, time left, queue order, plays by period, streaks.
3. `src/components/CallSheet.tsx`: v1's layout in seouk26's shell. Light+ theme only for this screen if Jay wants it, and keep Fraunces headings.
4. Ship `data/library.json` and `data/activate.json` as static assets; R2 `brainstorm/` stays their source.
5. Block-start reminders through `scheduleFor()`, one opaque id per scheduled block, on by default for work blocks, off for life blocks (Jay decides).
6. Friday close: a task-list template (close deals, invoice/collect, review finances, schedule next week, plan Sunday).

Open questions for Jay before v2:

- Should the Call sheet replace HabitStack's Today list, or sit beside it as its own tab?
- Which blocks should notify?
- Keep superstarpatterns as a separate public site after v2, or retire it?

## Prompt to paste into Claude Code

```
Read CLAUDE.md, README.md, docs/PLAN.md and docs/HANDOFF.md in project-mtfbwu/superstarpatterns.
Do Step 1 of the handoff: check v1 on https://project-mtfbwu.github.io/superstarpatterns/,
fix what fails, and add Playwright tests for the checks in docs/PLAN.md.
Then, in project-mtfbwu/seouk26, write docs/plan/phase-callsheet.md for Step 2 using
seouk26's loop and the reuse table, list the open questions for me, and stop for my answers
before writing code.
```
