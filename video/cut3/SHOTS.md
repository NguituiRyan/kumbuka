# Cut 3: production breakdown (within the 22 Dec cloud limits)

## Limits

These come from SESSION-RULES.md, as of 22 Dec 12:27.

- **GitHub:** at most 5 jobs at a time, 10 runner-hours per film including retries, and one film at a time across
  the account (Kumbuka is 8th in the queue).
- **What runs there:** final frames only, and short 3D shots.
- **Laptop:** no local Blender or browser renders outside a laptop night. Narration (Kokoro) runs on the laptop as one
  job, outside Night Shift's run.
- **Music:** CC0 only.

So the 3D set is Blender (Cycles in the cloud, 1440 x 810, 24 to 32 samples, denoised, scaled up in HyperFrames), used
in two ways:

- **Plates:** high-resolution stills (2880 x 1620, 48 samples). They cost about 2 minutes each. HyperFrames moves the
  camera over them: pushes, pans, and parallax between layers rendered with alpha.
- **Clips:** short animated shots, only where something must move in 3D. There are 10.5 s of them, 315 frames in all.

The dashboard is never rendered in Blender. The monitor is a Blender plate with an empty screen facing the camera, and
HyperFrames composites the real 2x capture into the screen rectangle. That keeps the text pixel-sharp, cheap and true.

Three.js is not used (it runs in software on the runners). The `vfx-iphone-device` block is not used either, for the
same reason.

## Runner-hour budget (write the actual figures in HOURS.md)

| Item | Estimate |
|---|---|
| Blender stills check (scale 50, 16 samples, about 14 stills) | 0.3 h |
| Plates (about 12 at 2880 x 1620, 48 samples) | 0.5 h |
| Clips (315 frames at about 25 s) | 2.2 h |
| HyperFrames full render, about 4 min, 5 parts | 1.0 to 1.3 h each, 2 full renders = 2.5 h |
| Redo renders of single parts (`only`) after the critic rounds | 1.5 h |
| Retries and spare | 2.5 h |
| **Total** | **about 9.5 h** (the cap is 10) |

## Shots

Times come from STORYBOARD.md. P = plate, C = clip, M = monitor plate with a screenshot composited in.

| Frame | 3D | HyperFrames on top |
|---|---|---|
| 1 No service | P1 farm table, churn, phone (layers: background, table and churn, phone with alpha); the phone screen is a flat emissive black | status bar and bars dropping, drawn in the screen rectangle (Blender writes the screen corners to a track JSON); a 6% push; the place and time line |
| 2 Four booths | P2 wide of the four booths around the well, lamps off; P2b the same with lamps on (one render per lamp state, or one emission pass per lamp) | crane-up as a 2.5D push; each lamp's light crossfades in on its word; time labels |
| 3 Four fragments | P3a SIM desk close, P3b care desk close, P3c money till close; each with its paper fragment blank | the fragment text set in the paper's rectangle (tracked corners); a lateral move between plates via `whip-pan-cut` at most once |
| 4 The walls fall | **C1 (2.5 s):** the walls sink into the floor and four threads run to the well, turning lavender where they meet | "Kumbuka" type lands; "Swahili for remember" |
| 5 The lesson | **C2 (2 s):** the case card slides into the well and sinks; the card face is blank for compositing, or carries the ids as a texture | stamp, ids |
| 6 Same shop | **C3 (1.5 s):** the dive into the well; then M1, the monitor plate | `/cases/A2` capture in the screen, a push, tracked callouts (`yt-feather-highlight` over anchors) |
| 7 Ten of eighteen | P4: two rows of 18 clay tokens, open; P4b: the same with steel clasps on every token (the clasps lock token by token through a per-token mask wipe) | count-up 10/18 against 3/18 at 220 px |
| 8 Inside Meko | M1 | the Meko UI capture from `/method`, with callouts |
| 9 The crews learn | P5: the booths at dusk (2700 K) with wires across the doorways and the thread weaving between them (one plate, plus a thread-only alpha layer for a draw-on reveal) | the wire labels are real playbook thresholds; "pre-registered · b5eecb6" |
| 10 Twenty-seven of thirty | P6: rows of 30 tokens, open and locked versions | count-up, then M1 with the `/adaptive` table and grid |
| 11 Cuts both ways | P7: SIM desk with her card (blank face); P7b the till receipt close-up | BLOCK, CLEARED, the receipt text, the second hold; "Synthetic data · simulated analyst" |
| 12 The fix | **C4 (2 s):** three memory cards rise out of the well; CLOSED stamps land on each | the tag "ST-114 · hers · this wallet only"; "pre-registered · 841f7c2" |
| 13 The result | M1 | the `/adaptive#test-2b` capture (made after the scored runs) |
| 14 Limits | M1, then a pull back to P2 | `/method` limits capture; repo URL |
| 15 End card | **C5 (2.5 s):** the threads lift out of the well into the frame | the Kumbuka wordmark (Geist 600) carried in by the threads, the URL, "Built by Rytrix" |

That makes 12 plates (some with alpha layers), M1, and five clips (C1 to C5, 10.5 s).

## Fonts and audio

- **Fonts:** Geist and Geist Mono woff2 files are copied from `contextcon/.next/static/media` into `film/hf/assets/fonts/`.
  Each file is checked by opening it; the file names are hashed, so they are mapped by their name table.
- **Sound effects:** from `film-studio/kit/sfx` (Pixabay licence, credits in `kit/sfx/CREDITS.md`), copied with their
  credit lines.
- **Music:** a CC0 track. Its source page and licence are kept in `film/audio/LICENSE-music.md`. It must not be a track
  another film uses.
