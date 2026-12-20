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

## v2: move into seouk26

seouk26 already has everything v2 needs, so Superstar Patterns becomes a **Call sheet** screen inside it rather than a second backend:

| v2 need | Already in seouk26 |
|---|---|
| Sign-in on every device | Cloudflare Access, sealed recovery phrase (`worker/account.ts`) |
| Sync phone ↔ laptop | Encrypted rows in D1 (`items`), ciphertext only |
| "It's 1:30, Sales Awakening" notification | Web Push with an every-minute cron; `push_times` stores only an opaque id, minute, weekdays and time zone (`worker/push.ts`, `src/lib/pushSchedule.ts`) |
| Minimum version that still counts | HabitStack already treats it as done and counts bad days |
| End Credits as a record | Save the three answers as a journal entry tagged `#endcredits`, so they show in the timeline, Calendar and Ask overview |
| Weekly review | Ask → Overview can read block outcomes and cue results |
| Design | Light+ tokens, JetBrains Mono (v1 already uses the same colours) |

Proposed changes in seouk26:

1. New row kind `callsheet` inside the ciphertext: pins, marks, if-then edits, block times, per-day outcomes, cue results. No server schema change.
2. `src/lib/callsheet.ts` (pure logic, unit tested): current block, time left, rollover using HabitStack's *My day ends at*.
3. `src/components/CallSheet.tsx`: the slate, outcome buttons and cue player from v1.
4. Block-start reminders reuse `scheduleFor()`: each scheduled block becomes a push item with its own opaque id.
5. Library JSON is shipped as a static asset; R2 `brainstorm/` remains its source.
6. Friday close: a task list template (close deals, invoice/collect, review finances, schedule next week, plan Sunday).

This work belongs in Claude Code on the seouk26 repo: it needs `npm test`, the Playwright suites, `wrangler deploy`, and the D1/Access secrets.
