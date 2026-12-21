/**
 * Run Kumbuka over the synthetic event stream and write a run bundle for the dashboard.
 *
 *   npx tsx scripts/run.mts --mode shared   [--from 1 --to 14] [--label "..."]
 *   npx tsx scripts/run.mts --mode isolated
 *   npx tsx scripts/run.mts --mode shared --dev     # wiring test: no keys, rule stand-ins (never published)
 *
 * Needs (shared mode): MEKO_API_KEY, KUMBUKA_SIGNALS_DATAPACK, KUMBUKA_PATTERNS_DATAPACK (see scripts/setup-meko.mts)
 * Needs (both, unless --dev): ANTHROPIC_API_KEY or AI Gateway credentials.
 * Optional: KUMBUKA_PG_URL (the datapack's AMP Postgres); without it the ledger runs on PGlite.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { AnswerKey, Dataset } from "../src/lib/types";
import { MekoClient, type MekoCall } from "../src/lib/meko/client";
import { DevStore, MekoStore, type ContextStore } from "../src/lib/engine/context";
import { openLedger } from "../src/lib/engine/ledger";
import { askClaude } from "../src/lib/engine/llm";
import { devAsk } from "../src/lib/engine/dev-ask";
import { runDetection } from "../src/lib/engine/run";

if (existsSync(".env")) process.loadEnvFile(".env");

const { values } = parseArgs({
  options: {
    mode: { type: "string", default: "shared" },
    from: { type: "string", default: "1" },
    to: { type: "string", default: "14" },
    label: { type: "string" },
    dev: { type: "boolean", default: false },
    id: { type: "string" },
  },
});
const mode = values.mode === "isolated" ? "isolated" : "shared";
const dev = values.dev;
const root = process.cwd();
const dataset: Dataset = JSON.parse(readFileSync(join(root, "data/dataset.json"), "utf8"));
const answerKey: AnswerKey = JSON.parse(readFileSync(join(root, "data/answer-key.json"), "utf8"));
const playbooks = readdirSync(join(root, "knowledge"))
  .filter((f) => f.endsWith(".md"))
  .sort()
  .map((f) => ({ filename: f, content: readFileSync(join(root, "knowledge", f), "utf8") }));

const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 13);
const runId = values.id ?? `${dev ? "dev-" : ""}${mode}-${stamp}`;
const mekoCalls: MekoCall[] = [];

let store: ContextStore | undefined;
if (mode === "shared") {
  if (dev) store = new DevStore(playbooks);
  else {
    const meko = new MekoClient({
      apiKey: process.env.MEKO_API_KEY ?? "",
      url: process.env.MEKO_MCP_URL,
      onCall: (c) => mekoCalls.push(c),
    });
    const signals = process.env.KUMBUKA_SIGNALS_DATAPACK;
    const patterns = process.env.KUMBUKA_PATTERNS_DATAPACK;
    if (!signals || !patterns) throw new Error("Set KUMBUKA_SIGNALS_DATAPACK and KUMBUKA_PATTERNS_DATAPACK (run scripts/setup-meko.mts first)");
    store = new MekoStore(meko, { signals, patterns }, runId);
  }
}

const ledger = await openLedger();
console.log(`run ${runId}: mode=${mode} store=${store?.kind ?? "none"} ledger=${ledger.kind} model=${dev ? "dev-rules" : "claude"}`);
const t0 = Date.now();
const bundle = await runDetection({
  runId,
  label: values.label ?? (mode === "shared" ? "Kumbuka: shared memory" : "Isolated agents (no shared memory)"),
  mode,
  dataset,
  answerKey,
  ledger,
  store,
  ask: dev ? devAsk : askClaude,
  playbooks,
  fromDay: Number(values.from),
  toDay: Number(values.to),
  mekoCalls,
  log: (l) => console.log(l),
});
if (dev) bundle.model = "dev-rules";
await ledger.close();

const outDir = join(root, dev ? "runs-dev" : "public/runs");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, `${runId}.json`), JSON.stringify(bundle));
const s = bundle.score!;
console.log(`\nDone in ${Math.round((Date.now() - t0) / 1000)} s → ${join(outDir, runId)}.json`);
console.log(
  `attacks stopped before loss: ${s.stoppedBeforeLoss}/${s.attacks} · KES protected ${s.kesProtected.toLocaleString()} of ${s.kesAtRisk.toLocaleString()} · lost ${s.kesLost.toLocaleString()} · avg steps early ${s.avgStepsEarly}`,
);
console.log(`genuine wallets blocked: ${s.genuineWalletsBlocked} · stepped up: ${s.genuineWalletsSteppedUp}`);
console.log(`LLM: ${bundle.llm.calls} calls, ${bundle.llm.inputTokens} in / ${bundle.llm.outputTokens} out tokens, $${bundle.llm.costUsd.toFixed(4)}`);
console.log(`Meko calls: ${mekoCalls.length} (${mekoCalls.filter((c) => !c.ok).length} failed)`);
for (const c of s.cases) {
  console.log(
    `  ${c.caseId.padEnd(4)} ${c.kind.padEnd(7)} ${c.subscriber} ${c.firstAction ? `${c.firstAction.decision}@step${c.firstAction.stepIndex}` : "no action"}${
      c.kind === "attack" ? ` lossStep=${c.firstLossStepIndex} lost=${c.kesLost} ${c.stoppedBeforeLoss ? `✓ ${c.stepsEarly} early` : "✗"}` : c.falseBlock ? " FALSE BLOCK" : c.stepUpFriction ? " step-up" : " ok"
    }`,
  );
}
