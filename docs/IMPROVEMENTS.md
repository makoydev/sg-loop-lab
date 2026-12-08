# Improvement log

One improvement per entry, newest first. Whoever (or whatever) makes the next
change reads this first, picks from **Next candidates** or proposes something
better, and adds an entry when done.

## Rules for a change

- One focused improvement per run. Small and finished beats big and half done.
- Format with Prettier using `.prettierrc.json` (no semicolons, single quotes).
- `npm run check` must pass (type-check, oxlint with zero warnings, all tests, build).
- Logic gets unit tests (`*.test.ts` next to it). UI must work at 390px wide
  with no sideways page scroll, by keyboard, and with `prefers-reduced-motion`.
- Keep the voice: plain British-leaning English, short sentences, no hype.
  Facts about Singapore employers or regulators need a source in
  `src/lib/facts.ts` and the Sources page, or must be worded as the app's own reading.
- Hint-ladder text (headline, traps, say-it line) lives in `src/lib/review.ts`.
- Never add a backend, account, analytics or tracking. Progress stays in
  `localStorage` under the `loop-lab:` prefix.
- Commit to `main` with a descriptive message. CI deploys to GitHub Pages.

## Next candidates

1. **Firefox and Safari pass**: check `mask-image` fades in `HScroll`, the
   print layout, and `Reorder` drag on touch.
2. **Link the review page to the out-loud drills.** On `#/review`, the
   opening and mixer entries could link straight to their rehearsal panels.
3. **A streak on the review page**: how many days in a row every unfolded
   line was said, kept in `localStorage` next to the daily marks.
4. **Calendar reminders**: an optional alarm (say 10 minutes before) on the
   exported week's sessions.

## Done

- 2026-12-09: Week planner "Put it in your calendar": pick a first day, a
  start time and every day or weekdays, preview the sessions, download an
  `.ics` built in the browser (`src/modules/calibrator/calendar.ts`). Added
  `.prettierrc.json` after a default-config run reformatted files.
- 2026-12-08: Keys 1 to 4 switch hint-ladder rungs, ignored in fields,
  sliders and with modifiers; key hints on the rail for mouse users on wider
  screens; locked rungs are announced (`src/lib/shortcuts.ts`).
- 2026-12-07: "I said it" marks on `#/review` that clear at local midnight,
  with a "said today" count (`src/modules/review/said.ts`).
- 2026-12-07: Answer mixer "Now say it out loud" panel: time your own
  answer, tick the five parts you said, get the level and the most important
  missing part (`SpokenCheck.tsx`, `readSpoken`).
- 2026-12-06: Timed out-loud rehearsal in the opening lab's Takeaway
  (`Rehearsal.tsx`, `summariseRehearsal`).
- 2026-12-03: Print layout for the review page; longer timeout on the
  exhaustive opening-order test for slow CI runners.
- 2026-12-02: `#/review`, every lab's say-it line and traps on one page, with
  folding for unreached labs and a "Test me" mode.
- Earlier: sequence diagrams follow the current step on phones; `HScroll` for
  wide content; accessibility pass (contrast, keyboard scrolling, headings);
  phone layout fixes; CI, Pages and MIT licence; IMDA wording.
