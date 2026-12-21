/**
 * Screenshots of Meko's own web UI for the published shared run: what the run left in Meko, seen through Meko.
 *
 *   npx tsx scripts/capture-meko.mts [--bundle public/runs/shared-<id>.json] [--base http://127.0.0.1:7777] [--out public/meko]
 *
 * Open-source Meko serves its web UI on the same port as MCP. Writes <out>/<name>.png and <out>/shots.json (what each
 * shot shows, for the dashboard). The decision trace shown is the story decision: the first block or step-up on the
 * attack where the agents working alone lost the most money, or else the first decision that recalled an earlier case.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import puppeteer, { type Page } from "puppeteer-core";
import type { RunBundle } from "../src/lib/engine/bundle";
import { recalledLearnings } from "../src/lib/runs";

const { values } = parseArgs({
  options: { bundle: { type: "string" }, base: { type: "string", default: "http://127.0.0.1:7777" }, out: { type: "string", default: "public/meko" } },
});
const latest = (mode: string) =>
  readdirSync("public/runs")
    .filter((f) => f.startsWith(mode) && f.endsWith(".json"))
    .sort()
    .pop();
const sharedFile = values.bundle ?? join("public/runs", latest("shared") ?? "");
const shared = JSON.parse(readFileSync(sharedFile, "utf8")) as RunBundle;
const isoFile = latest("isolated");
const isolated = isoFile ? (JSON.parse(readFileSync(join("public/runs", isoFile), "utf8")) as RunBundle) : undefined;
if (!shared.datapacks?.signals || !shared.datapacks.patterns) throw new Error("the bundle has no datapack ids");
const { signals, patterns } = shared.datapacks;

// the story decision, chosen as the deck chooses it: an attack the shared run stopped by recalling an earlier case,
// preferring the one the agents working alone lost the most on; its first step-up or block is the trace shown
const lostAlone = (sub: string) => isolated?.score?.cases.find((c) => c.subscriber === sub && c.kind === "attack")?.kesLost ?? 0;
const recalledStops = (shared.score?.cases ?? [])
  .filter((c) => c.kind === "attack" && c.stoppedBeforeLoss && c.firstAction)
  .map((c) => shared.decisions.find((d) => d.id === c.firstAction!.decisionId))
  .filter((d): d is NonNullable<typeof d> => !!d && recalledLearnings(shared, d).length > 0);
const story =
  [...recalledStops].filter((d) => lostAlone(d.subscriber) > 0).sort((a, b) => lostAlone(b.subscriber) - lostAlone(a.subscriber))[0] ??
  recalledStops.find((d) => d.decision === "BLOCK") ??
  recalledStops[0] ??
  shared.decisions.find((d) => d.decision !== "ALLOW" && d.conversationId);
if (!story?.conversationId) throw new Error("no story decision with a Meko conversation id");

function gapsCaption() {
  const items = shared.gapsTaught?.items ?? [];
  const closed = items.filter((t) => t.state.startsWith("closed")).length;
  const taught = items.filter((t) => t.state === "taught").length;
  if (!items.length) return "The searches Meko could not answer well. This run left none open.";
  const parts = [
    closed ? `${closed} closed when the analyst asked them again (Meko no longer listed them as open)` : "",
    taught ? `${taught} taught by the analyst` : "",
  ].filter(Boolean);
  return `After the analyst's review, nothing is left open. The run raised ${items.length} gap${items.length === 1 ? "" : "s"}: ${parts.join(", ")}.`;
}

const browserPath =
  process.env.BROWSER_PATH ??
  ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => existsSync(p));
if (!browserPath) throw new Error("No Edge or Chrome found: set BROWSER_PATH");

interface Shot {
  name: string;
  path: string;
  title: string;
  caption: string;
  height?: number;
  prepare?: (page: Page) => Promise<void>;
}
const clickText = (text: string) => async (page: Page) => {
  await page.evaluate(`(() => {
    const el = [...document.querySelectorAll("button, a, [role=tab], summary")].find((e) => (e.textContent || "").trim().startsWith(${JSON.stringify(text)}));
    if (el) el.click();
  })()`);
  await new Promise((r) => setTimeout(r, 1200));
};

const SHOTS: Shot[] = [
  {
    name: "trace",
    path: `/datapacks/${signals}/conversations/${story.conversationId}`,
    title: `Meko's decision trace for ${story.id} (${story.subscriber})`,
    caption: `The case agent's ${story.decision} on ${story.subscriber}, as Meko recorded it: the search it made, the memories it saw, the action and the reasoning.`,
    height: 1700,
    prepare: clickText("Decision trace"),
  },
  {
    name: "knowledge",
    path: `/datapacks/${patterns}/knowledge`,
    title: "Knowledge and Collective Memory",
    caption: "The playbooks in the knowledge base, and the learning agent promoting each confirmed lesson to Collective Memory.",
    height: 1300,
  },
  {
    name: "patterns-overview",
    path: `/datapacks/${patterns}/overview`,
    title: "The patterns datapack",
    caption: "Confirmed attacker patterns promoted to Collective Memory, the four playbooks, and Meko's own measure of the context it saved per search.",
  },
  {
    name: "signals-overview",
    path: `/datapacks/${signals}/overview`,
    title: "The signals datapack",
    caption: "The sentinels' shared signals, one conversation per wallet case, the incident reports, and the searches the agents made.",
  },
  {
    name: "artifacts",
    path: `/datapacks/${signals}/artifacts`,
    title: "Incident reports as artifacts",
    caption: "Every step-up or block saved an incident report for the analyst (artifact_put).",
  },
  {
    name: "gaps",
    path: `/datapacks/${signals}/gaps`,
    title: (shared.gapsTaught?.items ?? []).some((t) => t.state === "taught") ? "Context Gaps, taught" : "Context Gaps, reviewed",
    caption: gapsCaption(),
    prepare: clickText("All"),
  },
];

const W = 1440;
const H = 900;
mkdirSync(values.out!, { recursive: true });
const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, defaultViewport: { width: W, height: H, deviceScaleFactor: 1.5 } });
const page = await browser.newPage();
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
const base = values.base!.replace(/\/$/, "");
// dismiss the "Meko isn't extracting memories" tip once; the UI remembers it
await page.goto(`${base}/datapacks/${signals}/overview`, { waitUntil: "networkidle0" });
await page.evaluate(`(() => {
  const tip = [...document.querySelectorAll("div")].find((d) => (d.textContent || "").startsWith("Meko isn't extracting memories"));
  const close = tip?.parentElement?.querySelector("button[aria-label], button:last-of-type");
  if (close) close.click();
})()`);

for (const s of SHOTS) {
  await page.setViewport({ width: W, height: s.height ?? H, deviceScaleFactor: 1.5 });
  await page.goto(`${base}${s.path}`, { waitUntil: "networkidle0" });
  await new Promise((r) => setTimeout(r, 1200));
  if (s.prepare) await s.prepare(page);
  await page.screenshot({ path: join(values.out!, `${s.name}.png`) as `${string}.png` });
  console.log(`  ${s.name}.png  ${s.path}`);
}
await browser.close();
writeFileSync(
  join(values.out!, "shots.json"),
  JSON.stringify({ run: shared.id, story: { decision: story.id, subscriber: story.subscriber }, shots: SHOTS.map(({ name, title, caption, height }) => ({ name, title, caption, width: W * 1.5, height: (height ?? H) * 1.5 })) }, null, 2),
);
console.log(`→ ${values.out}/ (story decision ${story.id} on ${story.subscriber})`);
