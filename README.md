# Superstar Patterns

Jay's daily call sheet for **Future Self OS V6**. The timetable is already decided; this app helps you live it. At any moment it answers four questions:

1. What mode am I in?
2. What's the smallest next action?
3. Which cue starts it, if I want one?
4. Did I do it, do a minimum version, or rest?

## Layout

Like a music player, in light mode.

| Part | What it's for |
|---|---|
| **Timetable** (left) | Today's 16 blocks with what's live now, your streak and today's counts. It starts in the centre of the screen; opening a block moves it to the left. |
| **Block** (middle) | The open block: scene, call time and time left, your editable if-then action, Done / Minimum / Rested, and its cues as a playlist (pin up to 2), plus the soundtrack and the Dharma note. |
| **Now playing** (right) | Video preview of the cue, plays today / this week / this month / all time, this week's days, the cue's streak, the useful moment (start and end), and "Did it help you start?". |
| **Player** (bottom) | Play, previous, next, shuffle, repeat the moment, progress, pin, open on YouTube. When a cue ends it reminds you of the action instead of playing the next one. |
| **Top bar** | Home, search across all 379 cues, Activate (on-demand modes and the navigation loop), Share, Settings. |

**Share** makes a picture of your day (streak, counts, the week; no notes) and a read-only link. Each block also has its own share link with your action and pinned cues. Links carry the snapshot inside the URL, so nothing is stored on a server.

**Settings** has your profile, playlist versions, block start times, backup and restore, and erase.

**Profile and sync:** the person icon in the top bar signs you in with an emailed one-time code (Cloudflare Access, as in seouk26). Signed in, your plays, pins, outcomes, actions and playlist versions sync to your profile in a Cloudflare D1 database; the copy changed last wins. Signed out, everything stays in the browser. Unlike seouk26, this MVP stores your data on the server without end-to-end encryption.

**Playlist versions:** every cue list and soundtrack has a version picker and **↻ New version**, which saves a fresh order as v2, v3… without touching older ones. Rename, switch back or delete versions in Settings → Playlists.

**Live site:** https://superstarpatterns.project-mtfbwu.workers.dev (Cloudflare Worker `superstarpatterns`; `npm run deploy`).

## Design rules carried over from the handoff

- V6 timings are canon (7:30 AM wake, 11:30 PM sleep). "After gym" has no fixed time in V6, so the app uses 8:00 PM as an editable estimate.
- Rest counts. Nothing turns red; a streak counts any day with a block logged or a cue played.
- Cues are optional. The app asks "Did it help?" after each one so you can keep only the cues that work.
- Breakfast, lunch, fuel, after-gym, creative and End Credits are life blocks (shown in italics): no output expected.

## Run it

It's a static site with no build step.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Checks (Playwright, offline, 1440 px and 390 px):

```bash
npm install
npm test
```

**GitHub Pages:** Settings → Pages → Deploy from a branch → pick this branch, folder `/ (root)`. The site will be at `https://project-mtfbwu.github.io/superstarpatterns/`. On iPhone, open it in Safari → Share → Add to Home Screen.

## Data

- `data/library.json` is generated from `2026-12-20_Future_Self_OS_Aura_Library_V6_WORKING.md` (R2 `brainstorm/personal-protocols/`). It holds 16 modes, 258 scene refs and 8 Future Self FM groups with 121 tracks, plus each mode's start time, "what I do", Dharma note and default if-then line.
- `data/genres.json` is hand-written: fast hip hop, pop, rock & metal, deep bass, and Enigma for sleep (End Credits leads with it). Each block and genre has an **Open as YouTube playlist** button.
- `data/activate.json` comes from the V6.2 add-ons (negatives, audacity, presenting) and the Gita/Vishnu/Superstar governing layer.
- Your pins, marks, if-then edits, logs and End Credits are stored in `localStorage` on each device. Use **Settings → Your data → Download backup** to move them.

## Roadmap

- **v1 (this):** player layout, plays and streaks, share card and links; works offline; installable.
- **v1.1:** Verify clip playback and fill in start/end marks for the daily rotation (1–2 per mode).
- **v2:** Its own synced app, copying [seouk26](https://github.com/project-mtfbwu/seouk26)'s patterns (sign-in, encrypted sync, block-start notifications, encrypted share links) without changing seouk26. See [docs/plan/v2.md](docs/plan/v2.md).

Colours follow seouk26's Light+ tokens (white, #F3F3F3, #E7E7E7, accent #007ACC) with JetBrains Mono, so the two apps feel like one family.

## Evidence behind the design

- If-then plans ("If it's 1:30, I open my lead list") improve goal attainment with a medium-to-large effect, d ≈ 0.65, across 94 studies (Gollwitzer & Sheeran, 2006, *Advances in Experimental Social Psychology*, 38, 69–119).
- Automaticity took a median of 66 days (range 18–254), and missing one day didn't materially affect it (Lally et al., 2010, *European Journal of Social Psychology*, 40, 998–1009).
- Habits attach to stable context cues such as time and place (Wood & Neal, 2007, *Psychological Review*, 114, 843–863).
- No peer-reviewed study shows that a particular film clip reliably changes behaviour. That's why cues are optional and you log whether they helped.

## Layout controls

- Drag the thin bars beside the open block to resize the timetable and the now-playing panel (the video grows with it). Arrow keys move a focused bar by 16 px; double-click resets. Sizes are saved on this device only (`localStorage['ssp.ui']`).
- All text is at least 14 px. Soundtrack groups show 6 songs; **Show all** opens the rest.

## Share card

Share today opens a studio with four cards drawn from Jay's own references, plus Minimal:

- **Windows**: a stack of browser windows over the picture, video controls along the bottom.
- **Collage**: an editorial column (paper headline, colour bars, the picture with a play button) on a flat colour, with a footer bar.
- **Stamp**: a perforated postage stamp over the picture, the picture inside it in two colours.
- **Big word**: one big word (yours to change) with floating cards around it, play bar, page dots and a pill.
- **Minimal**: your logged blocks as stacked cards over the cue still (or your photo or clip), numbers on a white panel; or plain grey.

The picture is picked for you (a still from today’s helped or played cue, else the open block’s) and you can choose any still from the Videos (scenes) or Songs (soundtrack) rows, your photo, or a clip of up to 15 s from your own video, which plays inside the card and is recorded on the device (with or without its sound). Formats: Story, Post, Square. Your line is editable, with the ACOS line as the default. Save or share as a picture or video; your photo or video never leaves the device. From seouk26 only the workflow is reused (pick, trim, MediaRecorder, share sheet), not its card designs.

The read-only link shows the same window stack with the day's cue playing inside the front window (YouTube embed, where the video allows embedding; otherwise a link to watch on YouTube).

## Refresh everywhere

Every cue list has **↻ New version**, including the any-time blocks, each Activate add-on, and an Any-time playlist on the Activate screen that holds all any-time cues.

## Block-start notifications

Settings → Block-start notifications (needs sign-in). Work blocks and End Credits are ticked by default; tick any others. On iPhone, add the app to the Home Screen first. The Worker's every-minute cron sends a Web Push (RFC 8291 encryption, VAPID RFC 8292, ported from seouk26) with the block's if-then action; tapping it opens that block.

## New Activate add-ons

- **I know what I want**: soft authority for your own calls (say it, give the reason, stay honest).
- **Talk in a meeting (ACOS)**: Acknowledge → Position → Reason → Nuance → Decide or invite → Land.
