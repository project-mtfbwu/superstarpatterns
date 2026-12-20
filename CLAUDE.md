# Superstar Patterns: notes for Claude Code

Jay's (Anjay Nilmek) daily call sheet for **Future Self OS V6**: a fixed personal timetable of 16 modes, each with an if-then action and optional film-scene cues. Laid out like a music player, light mode only.

Read first: `README.md` (what it does), `docs/PLAN.md` (v1 checks), `docs/plan/v2.md` (v2 plan), `docs/HANDOFF.md` (what to do next).

This is its own app. seouk26 is only a source of patterns to copy; never change that repo from here.

## Hard rules from Jay

- **Light mode only.** Never ship a dark theme.
- **V6 timetable is canon.** 7:30 AM wake, 11:30 PM sleep, block times in `data/library.json`. Never silently change a time; ask Jay.
- **Not a productivity system.** Rest counts. Nothing turns red. Breakfast, lunch, fuel, after-gym, creative and End Credits are life blocks with no output expected. Calm & Recharge has no target.
- **Cues are optional.** Watch the moment (5–90 s), then do the action. When a cue ends, remind the action; don't autoplay the next one.
- **Borrow behaviours, not identities.** No content that copies fraud, deception, harmful stunts or ego from the characters.
- **No Wrap tab.** Now and Day are one screen. Settings stays.
- Fonts: Fraunces (headings, narrative) and JetBrains Mono (times, ids, technical). Colours follow seouk26 Light+: white, #F3F3F3, #E7E7E7, accent #007ACC, plus slate ink #15171C, highlighter #FFE55A, tally red #E0302B.
- Answers about behaviour science must be peer reviewed (cite the paper).

## Layout

`index.html` + `styles.css` + `app.js`, plain JS, no build step for the page. `worker/index.js` serves it (files embedded by `scripts/build-worker.mjs`) plus `/api/*` (profile and sync, D1 `profiles` table in `migrations/`) and `/api/push/*` (block-start Web Push, `worker/push.js`, cron every minute, `push_subs`/`push_times` tables; `VAPID_PRIVATE` is a Worker secret). Cloudflare Access app "superstarpatterns sign-in" guards `/api/*` only, with seouk26's "me" rule; the Worker also checks Access's JWT. Live: https://superstarpatterns.project-mtfbwu.workers.dev, deploy with `npm run deploy`.

- Left `#left`: timetable (centred when no block is open; `#app[data-open]`).
- Middle `#mid`: the open block, Library search results, or Activate.
- Right `#right`: now playing (YouTube IFrame API in `#yt`, plays, streaks, marks, "Did it help?").
- Bottom `#player`: transport.
- `#rz-left` / `#rz-right`: drag handles setting `--lw` / `--rw` on `#app` (device-local `localStorage['ssp.ui']`, desktop and tablet only).
- Minimum font size 14 px (tested).
- Share: `share.js` studio. Card designs come from Jay's own references (Windows, Collage, Stamp, Big word, Minimal), never seouk26's card styles; only seouk26's workflow is reused (formats, pick/trim, MediaRecorder video, share sheet). Cue stills from i.ytimg.com (CORS). Read-only `?s=<base64url JSON>` links show the window stack with the cue playing in a YouTube embed. Settings: `<dialog>`.

## Data

- `data/library.json` is generated: `python3 scripts/parse.py <V6 .md> raw.json && python3 scripts/enrich.py raw.json data/library.json`. Source of truth: Cloudflare R2 `brainstorm/personal-protocols/2026-12-20_Future_Self_OS_Aura_Library_V6_WORKING.md`. Per-mode actions and Dharma lines live in `scripts/enrich.py`.
- `data/genres.json`: hand-written genre add-ons merged at load (`mergeGenres` in `app.js`): `add` appends groups to a block, `lead` puts them first. Not in the V6 file, so `enrich.py` never overwrites them. Use official artist, label or VEVO uploads; mark others "Likely official upload".
- `data/activate.json`: hand-written from the V6.2 add-ons (Goggins, I Am The One, Stark Expo), Jay's own add-ons (I know what I want; Talk in a meeting, from his ACOS voice OS) and the Gita/Vishnu/Superstar layer.
- Share line and add-on wording follow ACOS (Notice → Explore → Land; A–P–R–N–D in meetings): specific, honest, no hype or motivational endings.
- Device state: `localStorage['ssp.v1']` = `{ at, pins, marks, ifthen, times, lists, notify: { blocks }, days: { 'YYYY-MM-DD': { blocks, cues, plays } } }`. `lists['cues:m08' | 'fm:11'] = { cur, versions: [{ n, name, ids, at }] }` are playlist versions. Signed in, the whole object syncs to `/api/state` (last `at` wins).

## Checks

Serve with `python3 -m http.server 8000`. Run `npm install` once, then `npm test`: `tests/v1.spec.js` covers the eight checks in `docs/PLAN.md` at 1440 px and 390 px, offline. Fonts and thumbnails are blocked and the YouTube IFrame API is replaced by a fake in `tests/helpers.js`, so real playback still needs a check on the live site. Add a test with every fix.
