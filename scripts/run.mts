/**
 * Run Kumbuka over the synthetic event stream and write a run bundle for the dashboard.
 *
 *   npx tsx scripts/run.mts --mode shared   [--from 1 --to 14] [--label "..."]
 *   npx tsx scripts/run.mts --mode isolated
 *   npx tsx scripts/run.mts --mode shared --data data/adaptive --to 28 --out public/runs/adaptive --id shared-t2-1
 *                                                   # Test 2 (adaptive crews, see TEST-2-DESIGN.md)
 *   npx tsx scripts/run.mts --mode shared --data data/adaptive --to 28 --out public/runs/adaptive-2b --id shared-t2b-1 \
 *     --fix clearance                               # Test 2b (exploratory, see TEST-2B-DESIGN.md)
 *   npx tsx scripts/run.mts --mode shared --dev     # wiring test: no keys, rule stand-ins (never published)
 *   npx tsx scripts/run.mts --mode shared --stand-in-model --env .env.meko-local
 *                                                   # real Meko (here the open-source build), rule stand-ins for the
 *                                                   # model: tests the Meko pipeline without a model key (never published)
 *
 * Needs (shared mode): MEKO_API_KEY, KUMBUKA_SIGNALS_DATAPACK, KUMBUKA_PATTERNS_DATAPACK (see scripts/setup-meko.mts)
 * Needs (both, unless --dev): ANTHROPIC_API_KEY or AI Gateway credentials.
 * Optional: KUMBUKA_PG_URL (the datapack's AMP Postgres); without it the ledger runs on PGlite.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { AnswerKey, Dataset } from "../src/lib/types";
import { MekoClient, type MekoCall } from "../src/lib/meko/client";
import { DevStore, MekoStore, type ContextStore } from "../src/lib/engine/context";
import { openLedger } from "../src/lib/engine/ledger";
import { askClaude } from "../src/lib/engine/llm";
import { devAsk } from "../src/lib/engine/dev-ask";
import { runDetection } from "../src/lib/engine/run";
import { teachGaps } from "../src/lib/engine/teach";
import { loadEnv } from "./load-env";

const { values } = parseArgs({
  options: {
    mode: { type: "string", default: "shared" },
    from: { type: "string", default: "1" },
    to: { type: "string", default: "14" },
    label: { type: "string" },
    dev: { type: "boolean", default: false },
    "stand-in-model": { type: "boolean", default: false },
    "allow-reuse": { type: "boolean", default: false },
    env: { type: "string" },
    id: { type: "string" },
    /** folder holding dataset.json and answer-key.json (default data; Test 2 uses data/adaptive with --to 28) */
    data: { type: "string", default: "data" },
    /** where the bundle goes (default public/runs); repeat runs use public/runs/repeats */
    out: { type: "string" },
    /** datapack ids for this run, over the env file's (each repeat needs its own empty pair) */
    signals: { type: "string" },
    patterns: { type: "string" },
    /** "clearance": Test 2b's fix (shared mode only) */
    fix: { type: "string" },
  },
});
if (values.fix && values.fix !== "clearance") throw new Error(`unknown --fix ${values.fix} (only "clearance")`);
const clearanceFix = values.fix === "clearance";
if (clearanceFix && values.mode === "isolated") throw new Error("--fix clearance needs shared mode (only shared mode has analyst reviews)");
loadEnv(values.env);
const mode = values.mode === "isolated" ? "isolated" : "shared";
const dev = values.dev;
/** Rule stand-ins answer instead of Claude. Such runs are wiring tests: they go to runs-dev/, never public/runs. */
const standInModel = dev || values["stand-in-model"];
const root = process.cwd();
const dataset: Dataset = JSON.parse(readFileSync(join(root, values.data, "dataset.json"), "utf8"));
const answerKey: AnswerKey = JSON.parse(readFileSync(join(root, values.data, "answer-key.json"), "utf8"));
const playbooks = readdirSync(join(root, "knowledge"))
  .filter((f) => f.endsWith(".md"))
  .sort()
  .map((f) => ({ filename: f, content: readFileSync(join(root, "knowledge", f), "utf8") }));

const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 13);
const runId = values.id ?? `${dev ? "dev-" : standInModel ? "wiring-" : ""}${mode}-${stamp}`;
const mekoCalls: MekoCall[] = [];
/** set once the run is over: the analyst review's Meko calls are counted apart from the run's */
let reviewCalls: MekoCall[] | undefined;

let store: ContextStore | undefined;
let meko: MekoClient | undefined;
if (mode === "shared") {
  if (dev) store = new DevStore(playbooks);
  else {
    meko = new MekoClient({
      apiKey: process.env.MEKO_API_KEY ?? "",
      url: process.env.MEKO_MCP_URL,
      onCall: (c) => (reviewCalls ? reviewCalls.push(c) : mekoCalls.push(c)),
    });
    const signals = values.signals ?? process.env.KUMBUKA_SIGNALS_DATAPACK;
    const patterns = values.patterns ?? process.env.KUMBUKA_PATTERNS_DATAPACK;
    if (!signals || !patterns) throw new Error("Set KUMBUKA_SIGNALS_DATAPACK and KUMBUKA_PATTERNS_DATAPACK (run scripts/setup-meko.mts first)");
    // A run must start from empty memory: an earlier run's signals and promoted lessons would help it and inflate its score.
    const admin = await meko.createConversation({ agentId: "kumbuka-setup", sessionKey: "kumbuka-setup-admin", title: "Kumbuka setup" });
    const [s, p] = await Promise.all([meko.describeDatapack(signals, admin), meko.describeDatapack(patterns, admin)]);
    const prior = Number(s.memory_count ?? 0) + Number(p.memory_count ?? 0) + Number(p.collective_memory_count ?? 0);
    if (prior > 0 && !values["allow-reuse"]) {
      console.error(
        `These datapacks already hold ${prior} memories from an earlier run. Create an empty pair with\n` +
          `  npx tsx scripts/setup-meko.mts --fresh${values.env ? ` --env ${values.env}` : ""}\n` +
          `and put the new ids in ${values.env ?? ".env"} (or pass --allow-reuse for a test that does not count).`,
      );
      process.exit(1);
    }
    store = new MekoStore(meko, { signals, patterns }, runId);
  }
}

const ledger = await openLedger();
console.log(`run ${runId}: mode=${mode} store=${store?.kind ?? "none"} ledger=${ledger.kind} model=${standInModel ? "dev-rules" : "claude"}`);
const t0 = Date.now();
const bundle = await runDetection({
  runId,
  label:
    values.label ??
    (mode === "shared" ? (clearanceFix ? "Kumbuka: shared memory + clearance fix (Test 2b, exploratory)" : "Kumbuka: shared memory") : "Isolated agents (no shared memory)"),
  mode,
  dataset,
  answerKey,
  ledger,
  store,
  ask: standInModel ? devAsk : askClaude,
  playbooks,
  fromDay: Number(values.from),
  toDay: Number(values.to),
  mekoCalls,
  log: (l) => console.log(l),
  clearanceFix,
});
if (standInModel) bundle.model = "dev-rules";
await ledger.close();

// After the run: the analyst answers Meko's open Context Gaps with the confirmed outcomes (Teach). Open-source Meko
// serves Teach over REST; on Meko Cloud this step is skipped.
if (meko && store?.kind === "meko-local" && bundle.datapacks && !standInModel) {
  reviewCalls = [];
  console.log("\nanalyst review of Meko's Context Gaps:");
  const items = await teachGaps({ meko, runId, datapacks: bundle.datapacks, learnings: bundle.learnings, known: bundle.contextGaps, log: (l) => console.log(l) }).catch((e) => {
    console.log(`  (skipped: ${e instanceof Error ? e.message : e})`);
    return undefined;
  });
  if (items) bundle.gapsTaught = { at: new Date().toISOString(), items, mekoCalls: reviewCalls.length, failedCalls: reviewCalls.filter((c) => !c.ok).length };
}

const outDir = join(root, standInModel ? "runs-dev" : (values.out ?? "public/runs"));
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
if (bundle.clearanceFix) {
  const f = bundle.clearanceFix;
  console.log(
    `clearance fix: ${f.cleared.length} clearance(s) (${f.cleared.filter((c) => c.victim).length} on a later victim), ${f.cleared.reduce((t, c) => t + c.memoriesClosed, 0)}/${f.cleared.reduce((t, c) => t + c.memoriesToClose, 0)} memories marked closed, ${f.suppressed.length} lookup hit(s) left out (${f.suppressed.filter((x) => x.victim).length} on victims)`,
  );
}
for (const c of s.cases) {
  console.log(
    `  ${c.caseId.padEnd(4)} ${c.kind.padEnd(7)} ${c.subscriber} ${c.firstAction ? `${c.firstAction.decision}@step${c.firstAction.stepIndex}` : "no action"}${
      c.kind === "attack" ? ` lossStep=${c.firstLossStepIndex} lost=${c.kesLost} ${c.stoppedBeforeLoss ? `✓ ${c.stepsEarly} early` : "✗"}` : c.falseBlock ? " FALSE BLOCK" : c.stepUpFriction ? " step-up" : " ok"
    }`,
  );
}
