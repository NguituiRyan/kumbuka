// Builds the demo video's scenes from beats.json, the dashboard screenshots and the narration lengths.
//
//   node build.mjs        (after scripts/capture-screens.mts wrote ../screens and the narration WAVs exist)
//
// Each beat is one scene: a full-page screenshot of a dashboard page behind a camera that pans and zooms to named
// sections (anchors.json, measured in the real page), a highlight box that draws in when the narration names
// something, and a page label. Narration plays from the root. Everything is plain HTML written to compositions/.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1920;
const H = 1080;
const LEAD = 0.35; // narration starts this long after its scene
const TAIL = 0.55; // and the scene holds this long after it ends
const COL_LEFT = 408; // the dashboard main column at 1920 px, as anchors.json measures it
const COL_WIDTH = 1104;
const GAP = 0.45; // breath between two narration lines in one scene
const DRIFT = 14; // px per second of slow reading drift between camera moves

const beats = JSON.parse(readFileSync("beats.json", "utf8"));
const anchors = JSON.parse(readFileSync("../screens/anchors.json", "utf8"));
mkdirSync("compositions", { recursive: true });
mkdirSync("assets/screens", { recursive: true });
mkdirSync("assets/vo", { recursive: true });

function wavSeconds(path) {
  const b = readFileSync(path);
  // RIFF/WAVE: find "fmt " and "data" chunks
  let off = 12;
  let byteRate = 0;
  let dataLen = 0;
  while (off + 8 <= b.length) {
    const id = b.toString("ascii", off, off + 4);
    const len = b.readUInt32LE(off + 4);
    if (id === "fmt ") byteRate = b.readUInt32LE(off + 16);
    if (id === "data") {
      dataLen = len;
      break;
    }
    off += 8 + len + (len % 2);
  }
  if (!byteRate || !dataLen) throw new Error(`not a WAV: ${path}`);
  return dataLen / byteRate;
}

const r2 = (n) => Math.round(n * 100) / 100;

function camFor(shot, move) {
  const page = anchors[shot];
  const z = move.zoom ?? 1;
  const pageH = page.height;
  let ax = 0;
  let ay = move.y ?? 0;
  let aw = W;
  if (move.anchor) {
    const a = page.anchors[move.anchor];
    if (!a) throw new Error(`${shot}: anchor ${move.anchor} not found`);
    // centre the page's main column (every dashboard page uses the same max-width column), not the anchor itself
    ax = COL_LEFT;
    ay = a.top + (move.dy ?? 0);
    aw = COL_WIDTH;
  }
  const top = move.offset ?? 150;
  let x = z === 1 ? 0 : (W - z * aw) / 2 - z * ax;
  let y = top - z * ay;
  x = Math.min(0, Math.max(W - z * W, x));
  y = Math.min(0, Math.max(H - z * pageH, y));
  return { x: r2(x), y: r2(y), scale: z };
}

const sceneFiles = [];
let t = 0;
const audio = [];
for (const [i, beat] of beats.entries()) {
  const id = `b${String(i + 1).padStart(2, "0")}`;
  // one scene can carry several narration lines, read back to back with a short breath between them
  const lines = [beat.vo].flat();
  let vo = 0;
  const lineAt = []; // [start, length] of each line, seconds from the scene's narration start
  for (const [k, name] of lines.entries()) {
    const voSrc = join("..", "narration", `${name}.wav`);
    if (!existsSync(voSrc)) throw new Error(`missing narration ${voSrc}`);
    copyFileSync(voSrc, join("assets/vo", `${name}.wav`));
    const len = wavSeconds(voSrc);
    lineAt.push([vo, len]);
    audio.push({ id: `vo-${name}`, src: `assets/vo/${name}.wav`, start: r2(t + LEAD + vo), dur: r2(len) });
    vo += len + (k < lines.length - 1 ? GAP : 0);
  }
  const dur = r2(LEAD + vo + TAIL + (beat.hold ?? 0));
  const shotPng = join("..", "screens", `${beat.shot}.png`);
  copyFileSync(shotPng, join("assets/screens", `${beat.shot}.png`));
  const page = anchors[beat.shot];

  // camera keyframes: times are fractions of the narration (0..1) or seconds with "s"
  // when: "2:0.35" = 35% into the scene's second narration line; "1.5s" = seconds into the scene; 0.4 = 40% of all narration
  const at = (v) => {
    if (typeof v === "string" && v.includes(":")) {
      const [li, f] = v.split(":").map(Number);
      const [start, len] = lineAt[li - 1];
      return LEAD + start + f * len;
    }
    return typeof v === "string" && v.endsWith("s") ? parseFloat(v) : LEAD + Number(v) * vo;
  };
  const moves = beat.moves.map((m) => ({ t: r2(at(m.at ?? 0)), d: m.dur ?? 1.1, ...camFor(beat.shot, m) }));
  const first = moves[0];
  const highlights = (beat.highlights ?? []).map((h, k) => {
    const a = page.anchors[h.anchor];
    if (!a) throw new Error(`${beat.shot}: highlight anchor ${h.anchor} not found`);
    const pad = h.pad ?? 14;
    return {
      id: `${id}-hl${k + 1}`,
      t: r2(at(h.at)),
      end: h.until ? r2(at(h.until)) : dur - 0.3,
      left: a.left - pad + (h.dx ?? 0),
      top: a.top - pad + (h.dy ?? 0),
      width: (h.w ?? a.width) + 2 * pad,
      height: (h.h ?? a.height) + 2 * pad,
    };
  });
  const firstScene = i === 0;
  const lastScene = i === beats.length - 1;
  const card = beat.card
    ? `
    <div id="${id}-dim" class="dim"></div>
    <div id="${id}-card" class="card">
      <p id="${id}-card-kicker" class="kicker">${beat.card.kicker}</p>
      <h1 id="${id}-card-title" class="title">${beat.card.title}</h1>
      <p id="${id}-card-sub" class="sub">${beat.card.sub}</p>
    </div>`
    : "";

  const labelHtml = beat.card
    ? ""
    : `<div id="${id}-labelclip" class="clip" data-start="${firstScene ? 0 : 0.2}" data-duration="${r2(dur - (firstScene ? 0 : 0.2))}" data-track-index="2"><div id="${id}-label" class="label">kumbuka <b>${beat.label}</b></div></div>`;
  const html = `<template>
  <style>
    #root { position: absolute; inset: 0; background: #0f1115; overflow: hidden; }
    #${id}-cam { position: absolute; left: 0; top: 0; width: ${W}px; transform-origin: 0 0; }
    #${id}-img { display: block; width: ${W}px; height: ${page.height}px; }
    .hl { position: absolute; border: 4px solid #c4b5fd; border-radius: 16px; box-shadow: 0 0 0 9999px rgba(15, 17, 21, 0.45); }
    .label { position: absolute; right: 56px; top: 44px; padding: 9px 16px; border-radius: 999px; background: rgba(15, 17, 21, 0.9);
      border: 1px solid #2a2f3a; color: #e8eaef; font: 500 30px/1 Inter, sans-serif; letter-spacing: 0.01em; }
    .label b { color: #c4b5fd; font-weight: 700; }
    .dim { position: absolute; inset: 0; background: rgba(15, 17, 21, 0.82); }
    .card { position: absolute; left: 160px; right: 160px; top: 300px; padding: 56px 64px; border-radius: 28px; background: rgba(15, 17, 21, 0.92);
      border: 1px solid #2a2f3a; }
    .kicker { color: #c4b5fd; font: 700 30px/1.2 Inter, sans-serif; letter-spacing: 0.14em; text-transform: uppercase; }
    .title { margin-top: 20px; color: #e8eaef; font: 700 84px/1.05 Inter, sans-serif; letter-spacing: -0.02em; }
    .sub { margin-top: 24px; color: #9aa3b2; font: 400 38px/1.3 Inter, sans-serif; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}">
    <div id="${id}-shot" class="clip" data-start="0" data-duration="${dur}" data-track-index="1" data-layout-allow-overflow>
      <div id="${id}-cam">
        <img id="${id}-img" src="assets/screens/${beat.shot}.png" alt="" />
${highlights
  .map(
    (h) =>
      `        <div id="${h.id}" class="hl" style="left:${h.left}px;top:${h.top}px;width:${h.width}px;height:${h.height}px;opacity:0" data-layout-ignore></div>`,
  )
  .join("\n")}
      </div>
    </div>
${labelHtml}${
      card ? `\n    <div id="${id}-cardclip" class="clip" data-start="${r2(at(beat.card.at ?? 0))}" data-duration="${r2(dur - at(beat.card.at ?? 0))}" data-track-index="3">${card}\n    </div>` : ""
    }
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.set("#${id}-cam", { x: ${first.x}, y: ${first.y}, scale: ${first.scale} }, 0);
${
  firstScene
    ? ""
    : `    tl.fromTo("#${id}-cam", { opacity: 0.35, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.22, ease: "power2.out" }, 0);\n`
}${moves
    .map((m, k) => {
      const lines = [];
      const arrive = k === 0 ? 0.25 : m.t + m.d;
      if (k > 0) lines.push(`    tl.to("#${id}-cam", { x: ${m.x}, y: ${m.y}, scale: ${m.scale}, duration: ${m.d}, ease: "power2.inOut" }, ${m.t});`);
      // between moves the camera keeps reading down the page, slowly, so the frame never sits dead still
      const until = k + 1 < moves.length ? moves[k + 1].t : dur - 0.2;
      const span = until - arrive;
      const minY = H - m.scale * page.height;
      const want = DRIFT * span;
      const below = Math.max(0, m.y - minY); // room to keep reading down
      const above = Math.max(0, -m.y); // else drift back up
      const dy = below >= Math.min(want, 40) ? -Math.min(want, below) : Math.min(want, above);
      if (span > 1.5 && Math.abs(dy) > 8)
        lines.push(`    tl.to("#${id}-cam", { y: ${r2(m.y + dy)}, duration: ${r2(span)}, ease: "sine.inOut" }, ${r2(arrive)});`);
      return lines.join("\n");
    })
    .filter(Boolean)
    .join("\n")}
${highlights
  .map(
    (h) =>
      `    tl.fromTo("#${h.id}", { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.35, ease: "power3.out" }, ${h.t});\n` +
      (h.end < dur - 0.35 ? `    tl.to("#${h.id}", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${h.end});\n` : ""),
  )
  .join("")}${
      card
        ? `    tl.fromTo("#${id}-card", { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.2, ease: "power3.out" }, ${r2(at(beat.card.at ?? 0))});\n` +
          `    tl.fromTo("#${id}-dim", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.inOut" }, ${r2(Math.max(0, at(beat.card.at ?? 0) - 0.1))});\n`
        : ""
    }${
      lastScene
        ? ""
        : `    tl.to("#${id}-cam", { opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power2.in" }, ${r2(dur - 0.17)});\n`
    }    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
  writeFileSync(join("compositions", `${id}.html`), html);
  sceneFiles.push({ id, start: r2(t), dur });
  t += dur;
}
const total = r2(t);

const index = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #0f1115; }
      #ground { position: absolute; inset: 0; background: #0f1115; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1920" data-height="1080">
      <div id="ground"></div>
${sceneFiles
  .map(
    (s) =>
      `      <div id="${s.id}" data-composition-id="${s.id}" data-composition-src="compositions/${s.id}.html" data-start="${s.start}" data-duration="${s.dur}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>`,
  )
  .join("\n")}
${audio.map((a) => `      <audio id="${a.id}" class="clip" src="${a.src}" data-start="${a.start}" data-duration="${a.dur}" data-track-index="5" data-volume="1"></audio>`).join("\n")}
    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
writeFileSync("index.html", index);
console.log(`${beats.length} scenes, ${total} s`);
for (const s of sceneFiles) console.log(`  ${s.id} ${s.start}s +${s.dur}s`);
