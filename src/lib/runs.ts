/**
 * Server-side loader for the dashboard: the dataset, the answer key and the run bundles.
 *
 * Published results live in public/runs/*.json (written by scripts/run.mts).
 * Wiring-test bundles made with `--dev` (rule stand-ins, no Claude, no Meko) live in runs-dev/,
 * which is git-ignored. They are only shown when KUMBUKA_DEV_RUNS=1, and never in a production build,
 * so stand-in numbers can't end up on the published site.
 */
import fs from "node:fs";
import path from "node:path";
import type { AnswerKey, Dataset, PlantedCase, WalletEvent } from "./types";
import type { CaseScore, DecisionRec, LearningRec, Mode, RunBundle, TimelineItem } from "./engine/bundle";

const ROOT = process.cwd();

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

let datasetCache: Dataset | undefined;
let keyCache: AnswerKey | undefined;

export function dataset(): Dataset {
  datasetCache ??= readJson<Dataset>(path.join(ROOT, "data", "dataset.json"));
  return datasetCache;
}

export function answerKey(): AnswerKey {
  keyCache ??= readJson<AnswerKey>(path.join(ROOT, "data", "answer-key.json"));
  return keyCache;
}

export function eventsById(): Map<string, WalletEvent> {
  return new Map(dataset().events.map((e) => [e.id, e]));
}

export function devRunsAllowed() {
  return process.env.KUMBUKA_DEV_RUNS === "1" && process.env.NODE_ENV !== "production";
}

function listBundles(dir: string): RunBundle[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => readJson<RunBundle>(path.join(dir, f)))
    .filter((b) => b && b.id && b.mode && b.timeline);
}

export interface Runs {
  shared?: RunBundle;
  isolated?: RunBundle;
  /** true when what is shown came from rule stand-ins, not Claude + Meko */
  standIn: boolean;
}

let runsCache: Runs | undefined;

export function runs(): Runs {
  if (runsCache) return runsCache;
  // A bundle whose store or model was a rule stand-in is a wiring test, never a result, wherever it was saved.
  const isWiringTest = (b: RunBundle) => b.contextStore === "dev-stand-in" || b.model === "dev-rules";
  let all = listBundles(path.join(ROOT, "public", "runs")).filter((b) => !isWiringTest(b));
  let standIn = false;
  if (!all.length && devRunsAllowed()) {
    all = listBundles(path.join(ROOT, "runs-dev"));
    standIn = all.length > 0;
  }
  const latest = (mode: Mode) =>
    all.filter((b) => b.mode === mode).sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))[0];
  runsCache = { shared: latest("shared"), isolated: latest("isolated"), standIn };
  return runsCache;
}

/**
 * Every real run of each mode, oldest first: the published pair (public/runs) and the repeats made after it with the
 * same code and data (public/runs/repeats). The published pair is always run 1; the repeats are never picked over it.
 */
export function allRuns(): { shared: RunBundle[]; isolated: RunBundle[] } {
  const { shared, isolated } = runs();
  const isWiringTest = (b: RunBundle) => b.contextStore === "dev-stand-in" || b.model === "dev-rules";
  const repeats = listBundles(path.join(ROOT, "public", "runs", "repeats")).filter((b) => !isWiringTest(b));
  const of = (mode: Mode, headline?: RunBundle) => [
    ...(headline ? [headline] : []),
    ...repeats.filter((b) => b.mode === mode).sort((a, b) => a.finishedAt.localeCompare(b.finishedAt)),
  ];
  return { shared: of("shared", shared), isolated: of("isolated", isolated) };
}

// ---------------- per-case views ----------------

export interface StepView {
  index: number; // 1-based step in the attack
  event: WalletEvent;
  isLoss: boolean; // an attacker money movement (answer key)
  outcome?: "prevented" | "executed";
  walletState?: TimelineItem["walletState"];
  decision?: DecisionRec;
}

export interface CaseRunView {
  mode: Mode;
  score?: CaseScore;
  steps: StepView[];
  decisions: DecisionRec[]; // every decision on this wallet during the case window
  learnings: LearningRec[]; // learnings written about this wallet
  recalled: { learning: LearningRec; decisionId: string }[]; // earlier cases this run's decisions drew on
}

export function caseById(id: string): PlantedCase | undefined {
  return answerKey().cases.find((c) => c.id === id);
}

export function caseWindow(c: PlantedCase) {
  const ev = eventsById();
  const ts = c.eventIds.map((id) => ev.get(id)!.ts).sort();
  return { from: ts[0], to: ts[ts.length - 1] };
}

function hoursBetween(a: string, b: string) {
  return (Date.parse(b) - Date.parse(a)) / 3_600_000;
}

/** Which earlier learnings did a decision draw on? A pattern hit that names the learning's memory id or wallet. */
/** Decisions that cited an earlier confirmed case (or false alarm) as evidence, not just got one back from search. */
export function citedLearningCount(run: RunBundle | undefined): number {
  if (!run) return 0;
  const lesson = /(CONFIRMED TAKEOVER|FALSE ALARM) \(wallet /;
  return run.decisions.filter((d) => d.evidence.some((e) => lesson.test(e.text))).length;
}

export function recalledLearnings(run: RunBundle, d: DecisionRec): LearningRec[] {
  const before = run.learnings.filter((l) => l.ts <= d.ts && l.subscriber !== d.subscriber);
  if (!before.length) return [];
  const texts: string[] = [];
  const ids = new Set<string>();
  for (const r of d.retrievals) {
    if (r.datapack !== "patterns") continue;
    for (const h of r.hits) {
      if (h.id) ids.add(h.id);
      if (typeof h.metadata?.memory_id === "string") ids.add(h.metadata.memory_id); // a promoted memory, found as knowledge
      texts.push(h.text);
    }
  }
  for (const e of d.evidence) if (/collective memory|past case/i.test(e.source)) texts.push(e.text);
  const blob = texts.join("\n");
  return before.filter((l) => l.memoryIds.some((m) => ids.has(m)) || blob.includes(l.subscriber));
}

export function caseRunView(c: PlantedCase, run: RunBundle): CaseRunView {
  const ev = eventsById();
  const tl = new Map(run.timeline.map((t) => [t.eventId, t]));
  const decisionsById = new Map(run.decisions.map((d) => [d.id, d]));
  const loss = new Set(c.attackerMoneyEventIds ?? []);
  const steps: StepView[] = c.eventIds.map((id, i) => {
    const t = tl.get(id);
    return {
      index: i + 1,
      event: ev.get(id)!,
      isLoss: loss.has(id),
      outcome: t?.outcome,
      walletState: t?.walletState,
      decision: t?.decisionId ? decisionsById.get(t.decisionId) : undefined,
    };
  });
  const w = caseWindow(c);
  const decisions = run.decisions.filter(
    (d) => d.subscriber === c.subscriber && hoursBetween(w.from, d.ts) >= -48 && hoursBetween(d.ts, w.to) >= -48,
  );
  const learnings = run.learnings.filter((l) => l.subscriber === c.subscriber && hoursBetween(w.from, l.ts) >= -48);
  const recalled: CaseRunView["recalled"] = [];
  for (const d of decisions)
    for (const l of recalledLearnings(run, d))
      if (!recalled.some((r) => r.learning.id === l.id)) recalled.push({ learning: l, decisionId: d.id });
  return {
    mode: run.mode,
    score: run.score?.cases.find((s) => s.caseId === c.id),
    steps,
    decisions,
    learnings,
    recalled,
  };
}

/** Steps of a case straight from the dataset, for when no run exists yet. */
export function caseSteps(c: PlantedCase): StepView[] {
  const ev = eventsById();
  const loss = new Set(c.attackerMoneyEventIds ?? []);
  return c.eventIds.map((id, i) => ({ index: i + 1, event: ev.get(id)!, isLoss: loss.has(id) }));
}

export function subscriberName(id: string) {
  return dataset().subscribers.find((s) => s.id === id);
}

/**
 * The attacks where a crew comes back: they reuse a dealer shop or a phone from an earlier attack. Found from the
 * answer key and the events, not chosen by hand.
 */
export function returningCrewCases(): PlantedCase[] {
  const ev = eventsById();
  const seen = new Set<string>();
  const out: PlantedCase[] = [];
  for (const c of answerKey().cases.filter((x) => x.kind === "attack")) {
    const ids = new Set<string>();
    for (const id of [...c.eventIds, ...(c.attackerMoneyEventIds ?? [])]) {
      for (const m of ev.get(id)?.detail.match(/\b(?:ST|DEV)-\d+\b/g) ?? []) ids.add(m);
    }
    if ([...ids].some((x) => seen.has(x))) out.push(c);
    ids.forEach((x) => seen.add(x));
  }
  return out;
}

/** How a run first acted on the returning crews: how many it blocked outright (not held for verification). */
export function returningCrewBlocks(run: RunBundle) {
  const crews = returningCrewCases();
  const firsts = crews.map((c) => {
    const sc = run.score?.cases.find((x) => x.caseId === c.id);
    return sc?.firstAction ? run.decisions.find((d) => d.id === sc.firstAction!.decisionId) : undefined;
  });
  const acted = firsts.filter((d) => !!d);
  return {
    cases: crews.map((c) => c.id),
    blocked: acted.filter((d) => d!.decision === "BLOCK").length,
    of: crews.length,
    meanRisk: acted.length ? Math.round(acted.reduce((n, d) => n + d!.risk, 0) / acted.length) : undefined,
  };
}
