# Plan

Follows seouk26's loop: **plan → code → verify → fix → ship**. A phase doesn't start until the previous one passes its checks.

## v1: standalone call sheet (this branch)

Static site on GitHub Pages, data on the device.

Acceptance checks (headless browser at 1440 px and 390 px, no page errors):

1. At 2:05 PM the timetable sits in the centre with a Now card for 08 Sales Awakening, 115 min left.
2. Opening a block shows timetable left, block middle, now playing right, player bottom; on a phone the block fills the screen with a Today button and the panel slides over.
3. Done / Minimum / Rested each log once and update the streak and counts; tapping again clears.
4. Pins cap at 2 per block; pinned cues lead the playlist and the player queue.
5. A cue's plays count once per play (on YouTube's playing event, or on Open on YouTube when the preview can't load) and show by day, week, month and all time.
6. Search finds cues across all blocks and songs; Escape returns to the block.
7. Share draws the day card in two styles and builds a link that opens a read-only snapshot.
8. Settings saves start times, restores V6 times, backs up and restores.

## v2: its own synced app

Superstar Patterns stays a standalone app. It copies seouk26's patterns (loop, Cloudflare Worker + D1, encrypted rows, Web Push cron, encrypted share links) without changing seouk26. Plan, acceptance checks and open questions: [docs/plan/v2.md](plan/v2.md).
