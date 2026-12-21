# Review: Kumbuka demo film (21 Dec 2026)

**What it is.** A 2:48 walkthrough of the dashboard, narrated with the local Kokoro voice `af_heart` (11 lines,
`video/narration`). It has six scenes, each a full-page screenshot of one page (`/cases/A1`, `/`, `/cases/A6`, `/memory`,
`/method`, `/`). A camera pans and zooms to sections measured in the real page (`video/screens/anchors.json`), and a
highlight box lands on the row the narration names. No music: the brief asked for narration only. `node build.mjs`
regenerates every scene from `beats.json`.

**Creative calls.**
- The story follows A6 rather than the A1 → A2 arc in the first script. In the real runs, both modes stopped A1 and A2;
  A6 is the one attack the isolated agents lost money on (KES 31,000) and the shared run blocked at step one, so it's
  the honest proof of the memory.
- Scenes that stay on one page carry several narration lines under one continuous camera, instead of cutting between
  near-identical frames.
- Transitions are one kind, a short blur swap between pages. That fits a product walkthrough; a launch film would want more.

**Measured.** `hyperframes check`: 0 errors, 0 warnings. Snapshot review: the beat sheet, all five seams, the phone
sheet, and the seven highlight moments at their narration times. Highlights land on the right rows.
**Not checked.** I measured the sound, but I didn't listen to it.

**Weakest shot.** The decision-trace stretch of scene 3 (about 1:36 to 1:57): dense UI at 1.75× zoom. It reads on a
desktop screen, but on a phone it is texture; the narration carries it.

**With more time:** speed ramps on the two long pans in scene 3, a click-through into the case page from the home
strips, and per-cell highlights on the results table instead of whole rows.

**Warnings kept.** None.
