# Superstar Patterns

Jay's daily call sheet for **Future Self OS V6**. The timetable is already decided; this app helps you live it. At any moment it answers four questions:

1. What mode am I in?
2. What's the smallest next action?
3. Which cue starts it, if I want one?
4. Did I do it, do a minimum version, or rest?

## Tabs

| Tab | What it's for |
|---|---|
| **Now** | The current block as a film slate: state, your if-then action (editable), Done / Minimum version / Rested, pinned cues that play only the marked seconds, a soundtrack pick, and the block's Dharma note. |
| **Day** | The 16-mode timeline with today's progress. Tap any block to open it. |
| **Library** | All 258 scenes and 121 tracks from the V6 library. Pin up to 2 cues per block, and mark each cue's useful start and end. |
| **Activate** | On-demand modes: Negative to action (Goggins), I Am The One, Stark Expo, Emergency Aura, Calm & Recharge, plus the navigation loop, Gita anchors and avatar responses. |
| **Wrap** | End Credits (three questions), which cues actually helped, the last 14 days, start-time settings and backup. |

## Design rules carried over from the handoff

- V6 timings are canon (7:30 AM wake, 11:30 PM sleep). "After gym" has no fixed time in V6, so the app uses 8:00 PM as an editable estimate.
- Rest counts. There are no streaks and nothing turns red.
- Cues are optional. The app asks "Did it help?" after each one so you can keep only the cues that work.
- Breakfast, lunch, fuel, after-gym, creative and End Credits are life blocks (shown in italics): no output expected.

## Run it

It's a static site with no build step.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

**GitHub Pages:** Settings → Pages → Deploy from a branch → pick this branch, folder `/ (root)`. The site will be at `https://project-mtfbwu.github.io/superstarpatterns/`. On iPhone, open it in Safari → Share → Add to Home Screen.

## Data

- `data/library.json` is generated from `2026-12-20_Future_Self_OS_Aura_Library_V6_WORKING.md` (R2 `brainstorm/personal-protocols/`). It holds 16 modes, 258 scene refs and 8 Future Self FM groups with 121 tracks, plus each mode's start time, "what I do", Dharma note and default if-then line.
- `data/activate.json` comes from the V6.2 add-ons (negatives, audacity, presenting) and the Gita/Vishnu/Superstar governing layer.
- Your pins, marks, if-then edits, logs and End Credits are stored in `localStorage` on each device. Use **Wrap → Your data → Download backup** to move them.

## Roadmap

- **v1 (this):** Now, Day, Library, Activate, Wrap; works offline; installable.
- **v1.1:** Verify clip playback and fill in start/end marks for the daily rotation (1–2 per mode).
- **v2:** Move into [seouk26](https://github.com/project-mtfbwu/seouk26) as a Call sheet screen, reusing its Access sign-in, encrypted D1 sync, Web Push and HabitStack. Adds block-start notifications, End Credits saved as journal entries, the Friday close, and weekly cue results in Ask. See [docs/PLAN.md](docs/PLAN.md).

Colours follow seouk26's Light+ tokens (white, #F3F3F3, #E7E7E7, accent #007ACC) with JetBrains Mono, so the two apps feel like one family.

## Evidence behind the design

- If-then plans ("If it's 1:30, I open my lead list") improve goal attainment with a medium-to-large effect, d ≈ 0.65, across 94 studies (Gollwitzer & Sheeran, 2006, *Advances in Experimental Social Psychology*, 38, 69–119).
- Automaticity took a median of 66 days (range 18–254), and missing one day didn't materially affect it (Lally et al., 2010, *European Journal of Social Psychology*, 40, 998–1009).
- Habits attach to stable context cues such as time and place (Wood & Neal, 2007, *Psychological Review*, 114, 843–863).
- No peer-reviewed study shows that a particular film clip reliably changes behaviour. That's why cues are optional and you log whether they helped.
