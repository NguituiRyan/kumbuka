# Cut 3: spec

```text
GOAL:    A judge finishes knowing three things and can say them back:
         - four agents that share one memory catch a crew coming back to the same shop;
         - the same memory blocked a genuine customer twice;
         - here is what the fix did, measured.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps, H.264 for the upload, plus a 1280 x 720 thumbnail and an .srt.
TIME:    about 231 s x 30 = 6,930 frames, with 4:15 at most. The voice is the clock: each beat starts on its narration
         line (SCRIPT.md) and each reveal lands on its anchor word. The music bed is about 96 bpm, so a beat is
         18.75 frames; the music follows the voice, not the reverse.
LOOK:    The medium is a lit tabletop set in matte clay and brushed steel, shot like a product.
         Set:
         - floor: matte clay #1a1d23 at roughness 0.9, with 3% value noise;
         - booth walls: clay #23272f;
         - behind the set: a curved sweep in the same clay, never black.
         Light:
         - key from the upper left, warm #ffd9a8 at intensity 2.2, with soft shadows (radius 4, map 2048);
         - rim from behind on the right, cool #9fb7ff at 0.5;
         - fill: a three.js RoomEnvironment at 0.35;
         - contact shadow under every object at 0.55 opacity;
         - ACES tone mapping, exposure 1.0, 2% grain, 6% vignette.
         Colour, with each colour kept to one job:
         - each booth has a practical lamp in its channel's dashboard colour (SIM #338ced, device #e76624,
           care #00a888, money #d28e05);
         - the lavender #c4b5fd is used only for memory (the well, threads written into it, the CLOSED stamp);
         - critical red #dc3c3d is used only on a BLOCK;
         - ink is #e8eaef, muted text #9aa3b2.
         Type:
         - Geist 600 for display (the dashboard's own face, woff2 copied from .next/static/media into assets/fonts):
           titles 104 px at -2% tracking, numbers 220 px at -3%;
         - Geist 400 for body at 40 px;
         - Geist Mono 500 only for the data's own ids (ST-114, DEV-7731) at 36 px, in normal case.
         - No text under 28 px.
         Product shots: real 2x captures of the live pages (kumbuka.rytrix.co.ke), shown on a 27-inch monitor in
         the set. The screen always faces the camera square-on and is never tilted; the camera pushes straight in.
OBJECTS: Each must read without a label:
         - Nyeri hook: a bare wood table (grain visible), a steel milk churn with a domed lid and side handles, and
           a budget Android phone (generic, no brand) face-up, its status bar showing signal bars and then
           "No service".
         - The booths: four open-front clay booths about 1.2 m apart, arranged in an arc around a round well in the
           floor.
           - SIM desk: a counter with a SIM tray and a card punched out of its holder.
           - Device: a phone on a charging stand.
           - Care: a headset on a desk with a call light.
           - Money: a till with a paper receipt.
         - The memory well: a round stone-lipped well. Cards (case files) sink into it and come back up; it is not a
           glowing orb.
         - The case card: a paper index card with the dashboard's case layout, the ids printed in Geist Mono and a
           punched corner.
         - Tokens for counts: clay discs the size of a coin, one per wallet. A lock is a steel clasp closing over a
           disc.
         - The monitor: a matte black 27-inch display on a steel stand, with a 1% screen reflection.
MOTION:  Eases:
         - enter: power3.out over 18 f;
         - move: power2.inOut over 24 to 36 f;
         - exit: power2.in over 12 f;
         - camera: sine.inOut, with a push of 60 to 120 f, never faster than 8% of the frame per second;
         - no springs, because the tone is serious.
         Staggers are 4 f. One hero move per shot; secondary moves travel 60% as far and start 4 to 6 f later.
         Titles land and hold still; nothing drifts while it is read.
         Transitions take their meaning from the story:
         - a dive into the well opens onto the monitor;
         - a booth's lamp becomes the dashboard's channel colour;
         - a token becomes a table cell;
         - between monitor shots: hard cuts on the narration's phrase breaks.
SHOTS:   See STORYBOARD.md: one frame per shot, with frame ranges, reads and sound.
BANNED:  the defaults in spec.md, by name:
         - a dark void with small things floating in it;
         - glow, bloom, flares or particles (the well has a lit stone rim, with no bloom);
         - purple gradients, glass cards;
         - cream paper with serif and mono caps labels;
         - everything centred, everything fading and sliding up;
         - text that moves while it is read;
         - corner brackets, HUD readouts, three cards in a row, KPI grids, a title over a dimmed screenshot;
         - the logo docked in a corner.
         Also banned for this film:
         - tilted product UI;
         - any number not in SCRIPT.md's source table;
         - the street name;
         - "AI-powered", "revolutionize", "seamless";
         - stand-in (--dev) output anywhere;
         - a drawn map of Kenya (the places are named in words and distance, not drawn).
QA:      Frames to check, and what each must show:
         - 0.5 s (the thumbnail frame): phone and churn legible, "No service" readable at phone size.
         - 36 s: walls down, four coloured threads meeting the well, "Kumbuka" readable.
         - 52 s: the ST-114 case card legible as it sinks.
         - 66 s and 74 s: A2 outcome panels readable at 375 px wide (the screen fills at least 70% of the frame).
         - 92 s: 10 / 18 against 3 / 18 readable.
         - 138 s: 27 / 30 and the /adaptive table.
         - 165 s: the trader's second hold, with the "Synthetic data · simulated analyst" line present.
         - 200 s: the Test 2b verdict sentence readable in full.
         - 228 s: the end card, with "Built by Rytrix".
         Make a contact sheet every 2.5 s; redo any frame that would look plain as a poster (SESSION-RULES "Films").
         Read the audio with `npx hyperframes audio --json`: voice present, bed at about 0.14 under the voice,
         -1 dBTP, about -15 LUFS.
```

## Build plan (from 22 Dec after 15:00; renders in the cloud)

Who does what, the registry blocks to start from, the critic loop and the GitHub Actions render split are in
`TEAM.md`. The steps below are the order of work.

1. **Captures.** Make 2x captures of `/cases/A2`, `/`, `/memory`, `/method`, `/adaptive` and `/adaptive#test-2b`,
   after Test 2b is published. Write the anchors JSON the way cut 2 did (`video/screens/anchors.json`).
2. **Narration.** Run Kokoro on 01–13 now that the text is fixed, then 12b and 14 once the outcome is known. Measure
   each wav, then set the beat times in `beats.json`.
3. **The 3D set.** Build it as one three.js scene (`compositions/set.html`), drawn from timeline time in an `hf-seek`
   listener. Hero props are modelled in Blender 5.0 and exported as GLB into `assets/models/` (milk churn, phone,
   headset, till, monitor). Booth walls, the well and the tokens are built in code. Snapshot each pose before
   animating.
4. **Monitor shots.** One sub-composition per product beat (A2, Meko, /adaptive, Test 2b, limits): the screenshot is
   a texture on the monitor plane, with callouts that track the anchors.
5. **Music.** The bed is local MusicGen (`facebook/musicgen-small`, already in the Hugging Face cache), prompt "sparse
   warm pulse, soft kalimba motif, low strings, 96 bpm, tense then resolving". It is ducked to 0.14 under the voice
   and opens at the walls' fall (36 s).
6. **Effects.** They are still open: no local sound-effect files are licensed for this film. Either use foley from
   Ryan's earlier projects whose licence is known, or get a yes to download CC0 effects from Openverse (each file
   named, with its source and size, before downloading). Without either, there are no effects; the bed and the
   voice carry it.
7. **Checks and review.** Run `hyperframes check`, then the critic loop in TEAM.md (round 0 on stills, up to three
   on cuts), then REVIEW.md. Check the frames at 375 px, then do the delivery render, the .srt and the thumbnail.
8. **Laptop.** Renders, snapshots and Blender run on GitHub Actions, not the laptop. Local previews only, with
   `h264_amf`, at least 1.5 GB free and Night Shift not running. Nothing runs during Test 2b (Wed 01:00 to 03:45).
