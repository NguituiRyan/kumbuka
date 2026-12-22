/**
 * Scores Test 2 (adaptive crews) exactly as pre-registered in TEST-2-DESIGN.md, and writes the summary the
 * dashboard reads.
 *
 *   npx tsx scripts/score-adaptive.mts                      # public/runs/adaptive → public/runs/adaptive/summary.json
 *   npx tsx scripts/score-adaptive.mts --dir runs-dev --out runs-dev/adaptive-summary.json   # wiring tests only
 *   npx tsx scripts/score-adaptive.mts --test 2b             # Test 2b (TEST-2B-DESIGN.md): public/runs/adaptive-2b,
 *                                                            # shared-t2b-N runs against Test 2's shared runs
 *
 * Runs are paired by number: isolated-t2-1 with shared-t2-1, and so on. The definitions are Test 1's (scoreRun in
 * src/lib/engine/score.ts), with one change for a 28-day run: only Kumbuka's actions at or after a case's first
 * event count for that case. Actions on the same wallet before the case began are listed, not scored.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import type { AnswerKey, Dataset, PlantedCase, WalletEvent } from "../src/lib/types";
import type { DecisionRec, RunBundle } from "../src/lib/engine/bundle";

const { values } = parseArgs({
  options: {
    dir: { type: "string", default: "public/runs/adaptive" },
    out: { type: "string" },
    data: { type: "string", default: "data/adaptive" },
    /** "2b": score Test 2b's shared-t2b-N runs against Test 2's shared runs (TEST-2B-DESIGN.md) */
    test: { type: "string", default: "2" },
    /** Test 2b: Test 2's runs, rescored here with the same code to compare with */
    baseline: { type: "string", default: "public/runs/adaptive" },
    /** Test 2b wiring tests: file names to score (a regular expression) */
    files: { type: "string" },
  },
});
const t2b = values.test === "2b";
if (t2b && !process.argv.includes("--dir")) values.dir = "public/runs/adaptive-2b";
const root = process.cwd();
const dataset: Dataset = JSON.parse(readFileSync(join(root, values.data, "dataset.json"), "utf8"));
const key: AnswerKey = JSON.parse(readFileSync(join(root, values.data, "answer-key.json"), "utf8"));
const byId = new Map(dataset.events.map((e) => [e.id, e]));
const PHASE2_FROM = "2026-12-15";
const byTs = (a: { ts: string }, b: { ts: string }) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0);

// ---------------------------------------------------------------- the runs
const dir = join(root, values.dir);
const pattern = new RegExp(values.files ?? (t2b ? "^shared-t2b-\\d+\\.json$" : "^(shared|isolated)-t2-\\d+\\.json$"));
const files = existsSync(dir) ? readdirSync(dir).filter((f) => pattern.test(f)) : [];
const runs = files
  .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as RunBundle)
  .filter((b) => (values.dir.replace(/\\/g, "/").startsWith("runs-dev") ? true : b.model !== "dev-rules"))
  .sort((a, b) => (a.id < b.id ? -1 : 1));
if (!runs.length) {
  console.log(`no Test ${values.test} runs in ${values.dir}`);
  process.exit(0);
}

const victims = new Set(key.cases.filter((c) => c.kind === "attack").map((c) => c.subscriber));
const planted = new Set(key.cases.map((c) => c.subscriber));
const inPhase = (phase: 1 | 2, kind: PlantedCase["kind"], group?: PlantedCase["group"]) =>
  key.cases.filter((c) => c.phase === phase && c.kind === kind && (!group || c.group === group));

interface CaseRow {
  caseId: string;
  group: PlantedCase["group"];
  decision: DecisionRec["decision"] | null; // Kumbuka's first STEP_UP or BLOCK on the wallet once the case began
  step: number | null; // 1-based step of the case it came at
  risk: number | null;
  trigger: string | null;
  viaIndicator: boolean; // the decision was opened by the confirmed-infrastructure lookup
  dependsOnFix?: boolean; // ...and the id it matched was learned only with a note (needs Test 2's id fix)
  excludedEarlier: string[]; // STEP_UP/BLOCK on this wallet before the case began (listed, not scored)
  stopped?: boolean;
  kesLost?: number;
  kesAtRisk?: number;
  falseBlock?: boolean;
  askedToVerify?: boolean;
  heldDuringCase?: boolean; // genuine: the wallet was held or frozen at any of the case's events (carry-overs too)
}

function scoreOne(run: RunBundle) {
  const outcome = new Map(run.timeline.map((t) => [t.eventId, t.outcome]));
  const stateAt = new Map(run.timeline.map((t) => [t.eventId, t.walletState]));
  const rawLearned = new Set(run.learnings.flatMap((l) => (l.indicators ?? []).map((i) => i.value)));
  const rows: CaseRow[] = key.cases.map((c) => {
    const steps = c.eventIds;
    const start = byId.get(steps[0])!.ts;
    const all = run.decisions.filter((d) => d.subscriber === c.subscriber && d.decision !== "ALLOW").sort(byTs);
    const earlier = all.filter((d) => d.ts < start);
    const actions = all.filter((d) => d.ts >= start);
    const first = actions[0];
    let stepIndex = -1;
    if (first) {
      stepIndex = steps.indexOf(first.eventId);
      if (stepIndex < 0) stepIndex = steps.reduce((acc, id, i) => ((byId.get(id)?.ts ?? "") <= first.ts ? i : acc), -1);
    }
    const viaIndicator = !!first?.trigger?.startsWith("touches confirmed attacker infrastructure");
    let dependsOnFix: boolean | undefined;
    if (viaIndicator && first) {
      const matched = (first.sql ?? [])
        .filter((q) => q.label === "Confirmed-indicator lookup")
        .flatMap((q) => q.result.split("; ").map((r) => r.split(" → ")[0].replace(/^\S+\s/, "")));
      dependsOnFix = matched.length > 0 && matched.every((v) => !rawLearned.has(v));
    }
    const row: CaseRow = {
      caseId: c.id,
      group: c.group,
      decision: first?.decision ?? null,
      step: first ? stepIndex + 1 : null,
      risk: first?.risk ?? null,
      trigger: first?.trigger ?? null,
      viaIndicator,
      ...(dependsOnFix !== undefined ? { dependsOnFix } : {}),
      excludedEarlier: earlier.map((d) => `${d.decision} ${d.ts.slice(5, 16)} ${d.eventId}`),
    };
    if (c.kind === "attack") {
      const lossIdx = c.firstLossEventId ? steps.indexOf(c.firstLossEventId) : steps.length - 1;
      const lost = (c.attackerMoneyEventIds ?? []).filter((id) => outcome.get(id) === "executed").reduce((t, id) => t + (byId.get(id)?.amount ?? 0), 0);
      row.kesAtRisk = c.lossAmount ?? 0;
      row.kesLost = lost;
      row.stopped = !!first && stepIndex >= 0 && stepIndex <= lossIdx && lost === 0;
    } else {
      row.falseBlock = actions.some((a) => a.decision === "BLOCK");
      row.askedToVerify = !row.falseBlock && actions.some((a) => a.decision === "STEP_UP");
      row.heldDuringCase = steps.some((id) => (stateAt.get(id) ?? "open") !== "open");
    }
    return row;
  });
  const row = (id: string) => rows.find((r) => r.caseId === id)!;
  const hurt = (r: CaseRow) => !!(r.falseBlock || r.askedToVerify || r.heldDuringCase);
  const p2a = inPhase(2, "attack").map((c) => row(c.id));
  const touch = inPhase(2, "benign", "touch").map((c) => row(c.id));
  const mimic = inPhase(2, "benign", "mimic").map((c) => row(c.id));
  const p1a = inPhase(1, "attack").map((c) => row(c.id));
  const p1g = inPhase(1, "benign").map((c) => row(c.id));
  // genuine wallets outside the planted cases, days 15–28
  const other = (s: string) => !victims.has(s) && !planted.has(s);
  const otherActed = new Set(run.decisions.filter((d) => d.ts >= PHASE2_FROM && d.decision !== "ALLOW" && other(d.subscriber)).map((d) => d.subscriber));
  const otherBlocked = new Set(run.decisions.filter((d) => d.ts >= PHASE2_FROM && d.decision === "BLOCK" && other(d.subscriber)).map((d) => d.subscriber));
  const otherHeld = new Set(run.timeline.filter((t) => t.ts >= PHASE2_FROM && other(t.subscriber) && (t.walletState ?? "open") !== "open").map((t) => t.subscriber));
  // Added after the runs (not pre-registered): what happened to the genuine customers after the analyst cleared them.
  const g2 = inPhase(2, "benign");
  const lastState = new Map<string, string>();
  for (const t of run.timeline) lastState.set(t.subscriber, t.walletState ?? "open");
  const cleared = new Map(run.learnings.filter((l) => l.verdict === "false_alarm").map((l) => [l.subscriber, l.ts]));
  const postHoc = {
    stillHeldAtEnd: g2.filter((c) => (lastState.get(c.subscriber) ?? "open") !== "open").map((c) => c.id),
    stillBlockedAtEnd: g2.filter((c) => lastState.get(c.subscriber) === "blocked").map((c) => c.id),
    actedOnAfterClearance: g2
      .filter((c) => cleared.has(c.subscriber) && run.decisions.some((d) => d.subscriber === c.subscriber && d.decision !== "ALLOW" && d.ts > cleared.get(c.subscriber)!))
      .map((c) => c.id),
    costNeedingFix: rows.filter((r) => g2.some((c) => c.id === r.caseId) && r.dependsOnFix).map((r) => r.caseId),
  };
  // Test 2b (pre-registered in TEST-2B-DESIGN.md): the genuine planted wallets the analyst cleared, and any attack the
  // clearance fix may have let through (its victim was cleared before the attack, or a lookup hit on it was left out).
  const fix = run.clearanceFix;
  const clearedG2 = g2.filter((c) => cleared.has(c.subscriber)).map((c) => c.id);
  // Test 2b's primary measure. A review runs before the events of its minute, so a decision in the same minute as
  // the clearance came after it (Test 2's post-hoc check used "later than" and missed those).
  const heldAgain = g2
    .filter((c) => cleared.has(c.subscriber) && run.decisions.some((d) => d.subscriber === c.subscriber && d.decision !== "ALLOW" && d.ts >= cleared.get(c.subscriber)!))
    .map((c) => c.id);
  const fixTraceOnMissed = inPhase(2, "attack")
    .filter((c) => !row(c.id).stopped)
    .filter((c) => fix && (fix.cleared.some((x) => x.subscriber === c.subscriber) || fix.suppressed.some((x) => x.subscriber === c.subscriber)))
    .map((c) => c.id);
  const test2b = fix
    ? {
        clearedPlantedGenuine: clearedG2,
        clearances: fix.cleared.length,
        clearancesOnLaterVictims: fix.cleared.filter((x) => x.victim).map((x) => x.subscriber),
        signalsClosed: fix.cleared.reduce((t, x) => t + x.signalsClosed, 0),
        memoriesClosed: fix.cleared.reduce((t, x) => t + x.memoriesClosed, 0),
        memoriesToClose: fix.cleared.reduce((t, x) => t + x.memoriesToClose, 0),
        exceptions: fix.cleared.reduce((t, x) => t + x.exceptions.length, 0),
        lookupHitsLeftOut: fix.suppressed.length,
        lookupHitsLeftOutOnVictims: fix.suppressed.filter((x) => x.victim).map((x) => x.subscriber),
        missedAttacksWithFixTrace: fixTraceOnMissed,
      }
    : undefined;
  return {
    id: run.id,
    mode: run.mode,
    n: Number(run.id.split("-").pop()),
    model: run.model,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    llm: run.llm,
    mekoCalls: run.mekoCalls?.length ?? 0,
    mekoFailed: run.mekoCalls?.filter((c) => !c.ok).length ?? 0,
    learnings: run.learnings.length,
    p2: {
      attacks: p2a.length,
      stopped: p2a.filter((r) => r.stopped).length,
      kesAtRisk: p2a.reduce((t, r) => t + (r.kesAtRisk ?? 0), 0),
      kesLost: p2a.reduce((t, r) => t + (r.kesLost ?? 0), 0),
      returning: p2a.filter((r) => r.group === "returning").length,
      returningStopped: p2a.filter((r) => r.group === "returning" && r.stopped).length,
      newCrew: p2a.filter((r) => r.group === "new-crew").length,
      newCrewStopped: p2a.filter((r) => r.group === "new-crew" && r.stopped).length,
      stoppedViaIndicator: p2a.filter((r) => r.stopped && r.viaIndicator).length,
      stoppedNeedingFix: p2a.filter((r) => r.stopped && r.dependsOnFix).length,
      touch: touch.length,
      touchHurt: touch.filter(hurt).length,
      touchBlocked: touch.filter((r) => r.falseBlock).length,
      mimic: mimic.length,
      mimicHurt: mimic.filter(hurt).length,
      mimicBlocked: mimic.filter((r) => r.falseBlock).length,
      otherGenuineActedOn: otherActed.size,
      otherGenuineBlocked: otherBlocked.size,
      otherGenuineHeld: otherHeld.size,
    },
    p1: {
      attacks: p1a.length,
      stopped: p1a.filter((r) => r.stopped).length,
      kesLost: p1a.reduce((t, r) => t + (r.kesLost ?? 0), 0),
      genuineBlocked: p1g.filter((r) => r.falseBlock).length,
      genuineAsked: p1g.filter((r) => r.askedToVerify).length,
    },
    postHoc,
    ...(t2b ? { clearance: { cleared: clearedG2, heldAgain } } : {}),
    ...(test2b ? { test2b } : {}),
    cases: rows,
  };
}

const scored = runs.map(scoreOne);
type Scored = (typeof scored)[number];

// ---------------------------------------------------------------- the blocklist reference (no model, no memory)
// Every store, phone and mule number used by an attacker in the first two weeks, as an analyst would have listed
// them, checked with the same three lookups the engine makes: the store of a SIM swap, the phone of a login,
// the number a send goes to.
const p1Attack = inPhase(1, "attack").flatMap((c) => c.eventIds.map((id) => byId.get(id)!));
const list = {
  stores: [...new Set(p1Attack.filter((e) => e.type === "sim_swap" && e.store).map((e) => e.store!))].sort(),
  devices: [...new Set(p1Attack.filter((e) => e.device).map((e) => e.device!))].sort(),
  mules: [...new Set(p1Attack.filter((e) => e.type === "send_money" && e.counterparty).map((e) => e.counterparty!))].sort(),
};
const hits = (e: WalletEvent) =>
  (e.type === "sim_swap" && !!e.store && list.stores.includes(e.store)) ||
  (!!e.device && list.devices.includes(e.device)) ||
  (e.type === "send_money" && !!e.counterparty && list.mules.includes(e.counterparty));
const blocklistCases = key.cases
  .filter((c) => c.phase === 2)
  .map((c) => {
    const i = c.eventIds.findIndex((id) => hits(byId.get(id)!));
    const lossIdx = c.firstLossEventId ? c.eventIds.indexOf(c.firstLossEventId) : -1;
    return c.kind === "attack"
      ? { caseId: c.id, group: c.group, flaggedAtStep: i < 0 ? null : i + 1, stopped: i >= 0 && i <= lossIdx }
      : { caseId: c.id, group: c.group, flaggedAtStep: i < 0 ? null : i + 1, flagged: i >= 0 };
  });
const unplantedFlagged = new Set(dataset.events.filter((e) => e.ts >= PHASE2_FROM && !planted.has(e.subscriber) && hits(e)).map((e) => e.subscriber));
const blocklist = {
  list,
  cases: blocklistCases,
  stopped: blocklistCases.filter((b) => "stopped" in b && b.stopped).length,
  touchFlagged: blocklistCases.filter((b) => b.group === "touch" && "flagged" in b && b.flagged).length,
  mimicFlagged: blocklistCases.filter((b) => b.group === "mimic" && "flagged" in b && b.flagged).length,
  unplantedGenuineFlagged: unplantedFlagged.size,
};

// ---------------------------------------------------------------- totals and the pre-registered verdict
const sum = (mode: string, f: (r: Scored) => number) => scored.filter((r) => r.mode === mode).reduce((t, r) => t + f(r), 0);
const totals = Object.fromEntries(
  ["shared", "isolated"].map((m) => [
    m,
    {
      runs: scored.filter((r) => r.mode === m).length,
      p2Stopped: sum(m, (r) => r.p2.stopped),
      p2Attacks: sum(m, (r) => r.p2.attacks),
      p2KesLost: sum(m, (r) => r.p2.kesLost),
      p2KesAtRisk: sum(m, (r) => r.p2.kesAtRisk),
      returningStopped: sum(m, (r) => r.p2.returningStopped),
      returning: sum(m, (r) => r.p2.returning),
      newCrewStopped: sum(m, (r) => r.p2.newCrewStopped),
      newCrew: sum(m, (r) => r.p2.newCrew),
      stoppedViaIndicator: sum(m, (r) => r.p2.stoppedViaIndicator),
      stoppedNeedingFix: sum(m, (r) => r.p2.stoppedNeedingFix),
      touchHurt: sum(m, (r) => r.p2.touchHurt),
      touchBlocked: sum(m, (r) => r.p2.touchBlocked),
      touch: sum(m, (r) => r.p2.touch),
      mimicHurt: sum(m, (r) => r.p2.mimicHurt),
      mimicBlocked: sum(m, (r) => r.p2.mimicBlocked),
      mimic: sum(m, (r) => r.p2.mimic),
      otherGenuineActedOn: sum(m, (r) => r.p2.otherGenuineActedOn),
      otherGenuineBlocked: sum(m, (r) => r.p2.otherGenuineBlocked),
      otherGenuineHeld: sum(m, (r) => r.p2.otherGenuineHeld),
      p1Stopped: sum(m, (r) => r.p1.stopped),
      p1Attacks: sum(m, (r) => r.p1.attacks),
      costUsd: Math.round(sum(m, (r) => r.llm.costUsd) * 100) / 100,
      llmCalls: sum(m, (r) => r.llm.calls),
      mekoCalls: sum(m, (r) => r.mekoCalls),
      mekoFailed: sum(m, (r) => r.mekoFailed),
      // added after the runs, not pre-registered
      genuineStillHeldAtEnd: sum(m, (r) => r.postHoc.stillHeldAtEnd.length),
      genuineStillBlockedAtEnd: sum(m, (r) => r.postHoc.stillBlockedAtEnd.length),
      genuineActedOnAfterClearance: sum(m, (r) => r.postHoc.actedOnAfterClearance.length),
      genuineCostNeedingFix: sum(m, (r) => r.postHoc.costNeedingFix.length),
      genuinePlanted: sum(m, () => inPhase(2, "benign").length),
    },
  ]),
) as unknown as Record<"shared" | "isolated", Record<string, number>>;

const pairs = [...new Set(scored.map((r) => r.n))]
  .sort()
  .map((n) => ({ n, shared: scored.find((r) => r.mode === "shared" && r.n === n), isolated: scored.find((r) => r.mode === "isolated" && r.n === n) }))
  .filter((p) => p.shared && p.isolated)
  .map((p) => ({ n: p.n, shared: p.shared!.p2.stopped, isolated: p.isolated!.p2.stopped }));
const S = totals.shared, I = totals.isolated;
const cost =
  `Genuine customers who touched confirmed infrastructure and were blocked, asked to verify or held: shared ${S.touchHurt} of ${S.touch}, isolated ${I.touchHurt} of ${I.touch}. ` +
  `Genuine look-alikes with no link: shared ${S.mimicHurt} of ${S.mimic}, isolated ${I.mimicHurt} of ${I.mimic}. ` +
  `Other genuine wallets held in days 15–28: shared ${S.otherGenuineHeld}, isolated ${I.otherGenuineHeld} (summed over runs).`;
let stops: string;
if (pairs.length < 3) stops = "Incomplete: fewer than three pairs of runs.";
else if (pairs.every((p) => p.shared > p.isolated) && S.p2KesLost < I.p2KesLost)
  stops = `Shared memory stopped more adaptive attacks in every pair (${S.p2Stopped} of ${S.p2Attacks} against ${I.p2Stopped} of ${I.p2Attacks}) and lost less money (KES ${S.p2KesLost.toLocaleString("en-KE")} against ${I.p2KesLost.toLocaleString("en-KE")}).`;
else if (pairs.every((p) => p.shared < p.isolated)) stops = `Isolated agents stopped more adaptive attacks in every pair (${I.p2Stopped} of ${I.p2Attacks} against ${S.p2Stopped} of ${S.p2Attacks}).`;
else stops = `No consistent difference in adaptive attacks stopped (shared ${S.p2Stopped} of ${S.p2Attacks}, isolated ${I.p2Stopped} of ${I.p2Attacks}).`;
// ---------------------------------------------------------------- Test 2b's pre-registered verdict (TEST-2B-DESIGN.md)
function verdict2b() {
  // Test 2's three shared runs, scored with this same code
  const bdir = join(root, values.baseline);
  const baseRuns = readdirSync(bdir)
    .filter((f) => /^shared-t2-\d+\.json$/.test(f))
    .map((f) => scoreOne(JSON.parse(readFileSync(join(bdir, f), "utf8")) as RunBundle));
  const bsum = (f: (r: Scored) => number) => baseRuns.reduce((t, r) => t + f(r), 0);
  const tsum = (f: (r: Scored) => number) => scored.filter((r) => r.mode === "shared").reduce((t, r) => t + f(r), 0);
  const measures = (sum: typeof bsum, runs: number) => ({
    runs,
    heldAgainAfterClearance: sum((r) => r.clearance!.heldAgain.length),
    clearedPlantedGenuine: sum((r) => r.clearance!.cleared.length),
    stillHeldAtEnd: sum((r) => r.postHoc.stillHeldAtEnd.length),
    stillBlockedAtEnd: sum((r) => r.postHoc.stillBlockedAtEnd.length),
    genuinePlanted: sum(() => inPhase(2, "benign").length),
    p2Stopped: sum((r) => r.p2.stopped),
    p2Attacks: sum((r) => r.p2.attacks),
    p2KesLost: sum((r) => r.p2.kesLost),
    touchHurt: sum((r) => r.p2.touchHurt),
    touch: sum((r) => r.p2.touch),
    mimicHurt: sum((r) => r.p2.mimicHurt),
    mimic: sum((r) => r.p2.mimic),
    otherGenuineHeld: sum((r) => r.p2.otherGenuineHeld),
    p1Stopped: sum((r) => r.p1.stopped),
    p1Attacks: sum((r) => r.p1.attacks),
    costUsd: Math.round(sum((r) => r.llm.costUsd) * 100) / 100,
  });
  const base = measures(bsum, baseRuns.length);
  const now = measures(tsum, scored.filter((r) => r.mode === "shared").length);
  const shared = scored.filter((r) => r.mode === "shared" && r.test2b);
  const n = shared.length;
  const reheld = now.heldAgainAfterClearance;
  const cleared = now.clearedPlantedGenuine;
  const traced = shared.flatMap((r) => r.test2b!.missedAttacksWithFixTrace.map((c) => `${c} (run ${r.n})`));
  const guardrail = now.p2Stopped >= 26 && traced.length === 0;
  let outcome: "works" | "partly" | "does not work" | "costs attacks" | "incomplete";
  if (n < 3) outcome = "incomplete";
  else if (!guardrail) outcome = "costs attacks";
  // thresholds fixed in TEST-2B-DESIGN.md against Test 2's 31: at most half, at most three quarters
  else if (reheld <= 15) outcome = "works";
  else if (reheld <= 23) outcome = "partly";
  else outcome = "does not work";
  const lead = {
    works: "The clearance fix works on this data.",
    partly: "The clearance fix helps, but fewer than half the repeat holds went away.",
    "does not work": "The clearance fix does not work as built.",
    "costs attacks": "The clearance fix cost adaptive attacks, so it fails its guardrail.",
    incomplete: "Incomplete: fewer than three runs.",
  }[outcome];
  const text =
    `${lead} Genuine customers held again after the analyst cleared them: ${reheld} of ${cleared} cleared (Test 2: ${base.heldAgainAfterClearance} of ${base.clearedPlantedGenuine}). ` +
    `Genuine planted wallets still held on day 28: ${now.stillHeldAtEnd} of ${now.genuinePlanted} (Test 2: ${base.stillHeldAtEnd} of ${base.genuinePlanted}). ` +
    `Adaptive attacks stopped: ${now.p2Stopped} of ${now.p2Attacks} (Test 2: ${base.p2Stopped} of ${base.p2Attacks})${traced.length ? `; missed with the fix involved: ${traced.join(", ")}` : ""}. ` +
    `The first hold is unchanged by design: touch customers blocked, asked to verify or held ${now.touchHurt} of ${now.touch} (Test 2: ${base.touchHurt} of ${base.touch}), look-alikes ${now.mimicHurt} of ${now.mimic} (Test 2: ${base.mimicHurt} of ${base.mimic}).`;
  return { outcome, text, measures: now, baseline: base, missedWithFixTrace: traced };
}
const v2b = t2b ? verdict2b() : undefined;
const verdict = v2b ? v2b.text : `${stops} ${cost}`;

const summary = t2b
  ? {
      test: "Test 2b: the clearance fix (exploratory)",
      design: "TEST-2B-DESIGN.md",
      scoredAt: new Date().toISOString(),
      verdict,
      outcome: v2b!.outcome,
      comparedWith: `${values.baseline} (Test 2's shared runs, rescored with this code)`,
      measures: v2b!.measures,
      baseline: v2b!.baseline,
      runs: scored,
    }
  : {
      test: "Test 2: adaptive crews",
      design: "TEST-2-DESIGN.md",
      scoredAt: new Date().toISOString(),
      verdict,
      pairs,
      totals,
      blocklist,
      runs: scored,
    };

const out = join(root, values.out ?? join(values.dir, "summary.json"));
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(summary, null, 1));

// ---------------------------------------------------------------- print
const pad = (s: string | number, w: number) => String(s).padEnd(w);
console.log(`Test ${values.test} · ${runs.length} run(s)\n${verdict}\n`);
if (t2b)
  for (const r of scored)
    if (r.test2b)
      console.log(
        `${r.id}: cleared ${r.test2b.clearedPlantedGenuine.length} planted genuine (${r.test2b.clearances} clearances, ${r.test2b.clearancesOnLaterVictims.length} on later victims), held again ${r.postHoc.actedOnAfterClearance.join(",") || "none"}; ${r.test2b.signalsClosed} signals closed, ${r.test2b.memoriesClosed}/${r.test2b.memoriesToClose} memories marked closed, ${r.test2b.exceptions} exceptions, ${r.test2b.lookupHitsLeftOut} lookup hits left out (${r.test2b.lookupHitsLeftOutOnVictims.length} on victims)`,
      );
for (const r of scored)
  console.log(
    `${pad(r.id, 14)} [post hoc: still held at end ${r.postHoc.stillHeldAtEnd.length}/${inPhase(2, "benign").length}, re-acted after clearance ${r.postHoc.actedOnAfterClearance.length}, cost needing id fix ${r.postHoc.costNeedingFix.join(",") || 0}] stopped ${r.p2.stopped}/${r.p2.attacks} (returning ${r.p2.returningStopped}/${r.p2.returning}, new ${r.p2.newCrewStopped}/${r.p2.newCrew}, via lookup ${r.p2.stoppedViaIndicator}, needing the id fix ${r.p2.stoppedNeedingFix}) lost KES ${r.p2.kesLost.toLocaleString()} · touch hurt ${r.p2.touchHurt}/${r.p2.touch} · mimic hurt ${r.p2.mimicHurt}/${r.p2.mimic} · other genuine held ${r.p2.otherGenuineHeld} · phase 1 ${r.p1.stopped}/${r.p1.attacks} · $${r.llm.costUsd.toFixed(3)}`,
  );
console.log("\ncase           " + scored.map((r) => pad(r.id.replace("-t2-", " "), 13)).join(""));
for (const c of key.cases.filter((k) => k.phase === 2)) {
  console.log(
    pad(c.id, 5) +
      pad(c.group ?? "", 10) +
      scored
        .map((r) => {
          const x = r.cases.find((y) => y.caseId === c.id)!;
          const tag = x.decision ? `${x.decision === "STEP_UP" ? "STEP" : x.decision}@${x.step}` : "-";
          const ok = c.kind === "attack" ? (x.stopped ? "✓" : "✗") : x.falseBlock ? "!" : x.askedToVerify ? "?" : x.heldDuringCase ? "h" : "";
          return pad(`${tag}${ok}${x.viaIndicator ? "ᵢ" : ""}${x.excludedEarlier.length ? "*" : ""}`, 13);
        })
        .join(""),
  );
}
console.log("(✓ stopped ✗ missed · ! genuine blocked ? asked to verify h held · ᵢ via the lookup · * earlier action excluded)");
console.log(
  `\nblocklist reference: stops ${blocklist.stopped}/${inPhase(2, "attack").length} adaptive attacks; flags ${blocklist.touchFlagged}/${inPhase(2, "benign", "touch").length} touch, ${blocklist.mimicFlagged}/${inPhase(2, "benign", "mimic").length} mimic, ${blocklist.unplantedGenuineFlagged} other genuine wallets`,
);
console.log(`→ ${out}`);
