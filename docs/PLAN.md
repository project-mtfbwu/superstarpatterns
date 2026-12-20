# Plan

Follows seouk26's loop: **plan → code → verify → fix → ship**. A phase doesn't start until the previous one passes its checks.

## v1: standalone call sheet (this branch)

Static site on GitHub Pages, data on the device.

Acceptance checks (verified in a headless browser at 390 px and 1280 px, no console errors):

1. At 2:05 PM, Now opens on 08 Sales Awakening with "115 min left" and Next: Project A Liam at 4:00 PM.
2. Done / Minimum version / Rested each log once; tapping the same button again clears it.
3. Pin is capped at 2 per block; pinned cues replace the suggestions on Now.
4. Start/end marks save; Play loads the clip with those marks; "Did it help?" is logged and shows in Wrap.
5. At 11:50 PM, Now shows Sleep with the time until 7:30 AM.
6. Day lists 14 scheduled blocks, Sleep, and 2 any-time blocks; tapping one opens it on Now with "Back to now".
7. Activate: the negative sorter shows the matching response; Emergency Aura and Calm open as blocks.
8. Backup downloads and restores.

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
