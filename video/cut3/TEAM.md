# Cut 3: film team, critic loop and cloud renders

This follows "Redo order: film team and cloud renders" in `hackathons-jan/SESSION-RULES.md` (Ryan, 22 Dec 11:45).

**Schedule.** On 22 Dec at 12:27, Ryan said not to hold back on plan limits, so the team started at 12:40 instead of
waiting for 15:00. Delivery is still Tue 5 Jan. Test 2b (Wed 23 Dec, 01:00 to 03:45) comes before everything here: nothing from
this film runs on the laptop in that window.

## The team

Each role owns its own files, and no two roles write the same file.

| Role | Who | Owns | Model |
|---|---|---|---|
| Director | this session | `SCRIPT.md`, `SPEC.md`, `STORYBOARD.md`, `beats.json`, the root `index.html`, every fact on screen | (this session) |
| 3D artist | helper | `compositions/set-*.html` (three.js set: booths, well, tokens, cards, the Nyeri table), `blender/*.py` and `assets/models/*.glb` (churn, phone, headset, till, monitor) | default |
| Motion designer | helper | `compositions/mon-*.html` (staged dashboard shots with tracked callouts), `compositions/type-*.html` (titles, counters), transitions, the end card | default |
| Sound designer | helper | `assets/audio/` (Kokoro narration, CC0 music bed, effects), the mix settings, `captions.srt` | cheaper (sonnet) |
| Capture and render | helper | `screens/` (2x captures and anchors), `.github/workflows/film.yml`, `scripts/film/` (scene split and join) | cheaper (sonnet) |
| Critic | a fresh helper each round, never one that built anything | `critique/round-N.md` | default |

**Laptop rule.** At most two helpers run at once (SESSION-RULES, "The laptop is shared"). The order is:
1. capture and the 3D artist;
2. motion and sound;
3. the critic.

All renders and snapshots run in the cloud.

## Registry blocks to start from

Each item is installed with `npx hyperframes add <name>` and then edited; none is used as it ships.

| Need | Start from | Change |
|---|---|---|
| Dashboard on a device in a lit scene | `vfx-iphone-device` (real GLTF MacBook and phone with HTML screen content) | screen square to camera; the set's key and rim lights; the screen texture is the real capture |
| Studio light on a GLB prop | `product-turntable` | no turntable spin; one slow camera push instead |
| Deterministic three.js wiring | `three-orbiting-cards` | the pattern only: a paused GSAP timeline driving the scene from `hf-seek` |
| Callouts that track the UI | `yt-feather-highlight` | ellipse positions from `screens/anchors.json`; muted dimming of 35% |
| Counts that land (10/18, 27/30, 31/36) | `count-up`, `number-wheel` | Geist 600 at 220 px; the number lands and holds |
| Dive into the well, which opens onto the monitor | `zoom-through-transition`, `parallax-device-dive` | the focal shape is the well's rim |
| Cuts between monitor beats | `whip-pan-cut` | used twice at most |
| End card | `extruded-logo` | the four threads carry the letters in; no glow |
| Finish | `grain-overlay` (2%), `vignette` (6%) | over every 3D shot |

Gaps are reported with `npx hyperframes feedback --search-miss` before anything is hand-built: a stone well, the
threads, and paper cards being stamped.

## The critic loop

- **What the critic sees:** only the contact sheet (one frame every 2.5 s) and the film or stills, plus SPEC.md's GOAL
  line. It sees no script reasoning and no build files.
- **What it scores, from 1 to 10:** hook, composition, 3D and light, motion, type, sound, and clarity. It also names
  the five weakest shots and says why for each.
- **Rounds:**
  - Round 0 is on the posed storyboard stills, before animating.
  - Rounds 1 to 3 are on rendered cuts.
  - After each round, redo the named shots.
- **When to ship:** when every score is 9 or more, or after round 3. The coordinator gets the final scores as they are.
- **Fact check:** separately, the director checks every number on screen against SCRIPT.md's source table before each
  round. A better-looking shot never changes a claim.

## Cloud renders (GitHub Actions, in NguituiRyan/kumbuka)

- **Workflow:** copy it from `hackathons-jan/film-studio/RENDER.md` once that session publishes it (due about 13:00).
  It was not there at 12:05.
- **Split:** one job per scene (about 15). Each job renders its frame range with `npx hyperframes render`. A final job
  joins the parts with ffmpeg (stream copy, same encoder settings) and adds the mixed audio. Snapshots and the contact
  sheet are a job too, so the critic's inputs come from the cloud.
- **What goes into the public repo:** only what may be public:
  - captures of the public site;
  - the narration and music made for this film;
  - models built in Blender here.
  No keys and no `.env` files, and nothing paid is turned on.
- **Blender:** props are modelled by script (`blender/*.py`) and exported in the cloud (`blender -b -P`), so the laptop
  never runs Blender for this film.
- **Audio:** see "Limits from 22 Dec 12:27" below. Kokoro runs on the laptop only, and there is no MusicGen.
- **Locally:** previews only, encoded with `h264_amf`, and only with 1.5 GB or more free and Night Shift not running.

## Delivery (to the coordinator by Tue 5 Jan)

- the film (MP4, 1080p30), plus a copy under 10 MB for HackerEarth's upload cap;
- the 1280 x 720 thumbnail;
- `captions.srt`;
- the HackerEarth text: the video line and any wording that changes;
- the critic's final scores.

## Limits from 22 Dec 12:27 (these override anything above)

- **GitHub:** at most 5 jobs at a time and 10 runner-hours for the whole film, retries included. One film at a time
  across the account; Kumbuka is 8th in the queue, so check `gh run list` on the other repos first. Final frames
  only, short 3D shots. Hours are logged in `film-studio/kumbuka-film/HOURS.md`. If GitHub warns, limits or stops a
  job, stop every cloud render and tell the coordinator.
- **3D:** Blender in the cloud (Cycles), not three.js. It is used as high-resolution plates moved in HyperFrames, plus
  five short clips (10.5 s). The breakdown and budget are in SHOTS.md.
- **Narration:** Kokoro runs on the laptop as one job, never during Night Shift's run, and only with at least 1.5 GB
  free. It does not run on GitHub. On 22 Dec at 12:35, Night Shift was running with 0.89 GB free, so it waits for a
  slot.
- **Music:** CC0 only, with its source page and licence kept in the repo, and not the same track as another film. No
  HeyGen, and no MusicGen: the model's licence is non-commercial, and these films compete for cash. A track is
  downloaded only after Ryan's yes for that named file.
- **Sound effects:** from `film-studio/kit/sfx` (Pixabay licence, credits in `CREDITS.md`).
- **Laptop:** no local browser or Blender renders outside a laptop night, and at most one light preview at a time.
  Helpers write code; the cloud renders.
- **Build location:** the film branch clone at `film-studio/kumbuka-film` (branch `film` of NguituiRyan/kumbuka,
  public). The project is in `film/hf`, Blender scripts in `film/blender`, and audio in `film/audio`.
