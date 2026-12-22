/**
 * Server-side loader for Test 2 (adaptive crews): the scored summary and the phase-2 cases from the answer key.
 *
 * The summary is written by scripts/score-adaptive.mts to public/runs/adaptive/summary.json. Point
 * KUMBUKA_ADAPTIVE_SUMMARY at another file (relative to the project root) to read that instead, for example the
 * wiring-test summary in runs-dev/. A summary made from rule stand-ins (model "dev-rules") is never a result: like the
 * Test 1 stand-ins in src/lib/runs.ts, it only shows in local dev with KUMBUKA_DEV_RUNS=1, under the warning banner,
 * and never in a production build.
 */
import fs from "node:fs";
import path from "node:path";
import type { AnswerKey, PlantedCase } from "./types";
import type { Decision, Mode } from "./engine/bundle";
import { devRunsAllowed } from "./runs";

const ROOT = process.cwd();
const DEFAULT_SUMMARY = "public/runs/adaptive/summary.json";

export type AdaptiveGroup = NonNullable<PlantedCase["group"]>;

/** One planted case in one run, as scored by scripts/score-adaptive.mts. */
export interface AdaptiveCaseRow {
  caseId: string;
  group?: AdaptiveGroup;
  /** Kumbuka's first STEP_UP or BLOCK on the wallet once the case began */
  decision: Decision | null;
  /** 1-based step of the case it came at */
  step: number | null;
  risk: number | null;
  trigger: string | null;
  /** the decision was opened by the confirmed-infrastructure lookup */
  viaIndicator: boolean;
  /** ...and the id it matched was learned only with a note (needs Test 2's id fix) */
  dependsOnFix?: boolean;
  /** STEP_UP/BLOCK on this wallet before the case began (listed, not scored) */
  excludedEarlier: string[];
  stopped?: boolean;
  kesLost?: number;
  kesAtRisk?: number;
  falseBlock?: boolean;
  askedToVerify?: boolean;
  /** genuine: the wallet was held or frozen at any of the case's events (carry-overs too) */
  heldDuringCase?: boolean;
}

export interface AdaptiveRun {
  id: string;
  mode: Mode;
  n: number;
  model: string;
  startedAt: string;
  finishedAt: string;
  llm: { calls: number; inputTokens: number; outputTokens: number; costUsd: number };
  mekoCalls: number;
  mekoFailed: number;
  learnings: number;
  p2: {
    attacks: number;
    stopped: number;
    kesAtRisk: number;
    kesLost: number;
    returning: number;
    returningStopped: number;
    newCrew: number;
    newCrewStopped: number;
    stoppedViaIndicator: number;
    stoppedNeedingFix: number;
    touch: number;
    touchHurt: number;
    touchBlocked: number;
    mimic: number;
    mimicHurt: number;
    mimicBlocked: number;
    otherGenuineActedOn: number;
    otherGenuineBlocked: number;
    otherGenuineHeld: number;
  };
  p1: { attacks: number; stopped: number; kesLost: number; genuineBlocked: number; genuineAsked: number };
  cases: AdaptiveCaseRow[];
}

/** Summed over every run of one mode. */
export interface AdaptiveTotals {
  runs: number;
  p2Stopped: number;
  p2Attacks: number;
  p2KesLost: number;
  p2KesAtRisk: number;
  returningStopped: number;
  returning: number;
  newCrewStopped: number;
  newCrew: number;
  stoppedViaIndicator: number;
  stoppedNeedingFix: number;
  touchHurt: number;
  touchBlocked: number;
  touch: number;
  mimicHurt: number;
  mimicBlocked: number;
  mimic: number;
  otherGenuineActedOn: number;
  otherGenuineBlocked: number;
  otherGenuineHeld: number;
  p1Stopped: number;
  p1Attacks: number;
  costUsd: number;
  llmCalls: number;
  mekoCalls: number;
  mekoFailed: number;
  /** Added after the runs, not pre-registered. Absent in older summaries. */
  genuineStillHeldAtEnd?: number;
  genuineStillBlockedAtEnd?: number;
  genuineActedOnAfterClearance?: number;
  genuineCostNeedingFix?: number;
  genuinePlanted?: number;
}

/** The hand-kept blocklist reference: no model, so the same answer every time. */
export interface BlocklistCase {
  caseId: string;
  group?: AdaptiveGroup;
  flaggedAtStep: number | null;
  /** attacks: flagged at or before the first money step */
  stopped?: boolean;
  /** genuine customers: flagged at all */
  flagged?: boolean;
}

export interface AdaptiveSummary {
  test: string;
  design: string;
  scoredAt: string;
  /** the pre-registered verdict sentence, written by the scorer */
  verdict: string;
  pairs: { n: number; shared: number; isolated: number }[];
  totals: Record<Mode, AdaptiveTotals>;
  blocklist: {
    list: { stores: string[]; devices: string[]; mules: string[] };
    cases: BlocklistCase[];
    stopped: number;
    touchFlagged: number;
    mimicFlagged: number;
    unplantedGenuineFlagged: number;
  };
  runs: AdaptiveRun[];
}

export interface Adaptive {
  summary: AdaptiveSummary;
  /** the phase-2 cases (R1–R8, N1–N2, G1–G13) from data/adaptive/answer-key.json */
  cases: PlantedCase[];
  /** true when the summary came from rule stand-ins, not Claude + Meko: a wiring test, never a result */
  standIn: boolean;
  /** where the summary is served from, when it sits in public/ (else undefined) */
  summaryUrl?: string;
}

let cache: Adaptive | null | undefined;

/** Test 2's summary and cases, or null while there is no summary to show (runs in progress, or stand-ins outside dev). */
export function adaptive(): Adaptive | null {
  if (cache !== undefined) return cache;
  // The path comes from the environment, so keep the bundler from tracing it (both pages that read it are static).
  const file = path.resolve(/* turbopackIgnore: true */ ROOT, process.env.KUMBUKA_ADAPTIVE_SUMMARY ?? DEFAULT_SUMMARY);
  if (!fs.existsSync(file)) return (cache = null);
  const summary = JSON.parse(fs.readFileSync(file, "utf8")) as AdaptiveSummary;
  if (typeof summary?.verdict !== "string" || !Array.isArray(summary.runs) || !summary.totals?.shared || !summary.totals?.isolated) {
    throw new Error(`${path.relative(ROOT, file)} is not a Test 2 summary from scripts/score-adaptive.mts`);
  }
  const standIn = summary.runs.some((r) => r.model === "dev-rules");
  if (standIn && !devRunsAllowed()) return (cache = null);
  const key = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "adaptive", "answer-key.json"), "utf8")) as AnswerKey;
  const pub = path.join(ROOT, "public") + path.sep;
  cache = {
    summary,
    cases: key.cases.filter((c) => c.phase === 2),
    standIn,
    summaryUrl: !standIn && file.startsWith(pub) ? "/" + path.relative(path.join(ROOT, "public"), file).split(path.sep).join("/") : undefined,
  };
  return cache;
}

// ---------------------------------------------------------------------------------------------
// Test 2b: the clearance fix (exploratory, TEST-2B-DESIGN.md)
// ---------------------------------------------------------------------------------------------

/** The measures `score-adaptive.mts --test 2b` sums over the shared runs, for Test 2b and for Test 2 rescored. */
export interface ClearanceMeasures {
  runs: number;
  heldAgainAfterClearance: number;
  clearedPlantedGenuine: number;
  stillHeldAtEnd: number;
  stillBlockedAtEnd: number;
  genuinePlanted: number;
  p2Stopped: number;
  p2Attacks: number;
  p2KesLost: number;
  touchHurt: number;
  touch: number;
  mimicHurt: number;
  mimic: number;
  otherGenuineHeld: number;
  p1Stopped: number;
  p1Attacks: number;
  costUsd: number;
}

export interface Test2bRun extends AdaptiveRun {
  postHoc: { stillHeldAtEnd: string[]; stillBlockedAtEnd: string[]; actedOnAfterClearance: string[]; costNeedingFix: string[] };
  clearance?: { cleared: string[]; heldAgain: string[] };
  test2b?: {
    clearedPlantedGenuine: string[];
    clearances: number;
    clearancesOnLaterVictims: string[];
    signalsClosed: number;
    memoriesClosed: number;
    memoriesToClose: number;
    exceptions: number;
    lookupHitsLeftOut: number;
    lookupHitsLeftOutOnVictims: string[];
    missedAttacksWithFixTrace: string[];
  };
}

export interface Test2bSummary {
  test: string;
  design: string;
  scoredAt: string;
  verdict: string;
  outcome: "works" | "partly" | "does not work" | "costs attacks" | "incomplete";
  comparedWith: string;
  measures: ClearanceMeasures;
  baseline: ClearanceMeasures;
  runs: Test2bRun[];
}

export interface Test2b {
  summary: Test2bSummary;
  standIn: boolean;
  summaryUrl?: string;
}

const DEFAULT_2B = "public/runs/adaptive-2b/summary.json";
let cache2b: Test2b | null | undefined;

/** Test 2b's summary, or null before its runs are scored (stand-in summaries only in local dev, as above). */
export function test2b(): Test2b | null {
  if (cache2b !== undefined) return cache2b;
  const file = path.resolve(/* turbopackIgnore: true */ ROOT, process.env.KUMBUKA_ADAPTIVE_2B_SUMMARY ?? DEFAULT_2B);
  if (!fs.existsSync(file)) return (cache2b = null);
  const summary = JSON.parse(fs.readFileSync(file, "utf8")) as Test2bSummary;
  if (typeof summary?.verdict !== "string" || !summary.measures || !summary.baseline || !Array.isArray(summary.runs)) {
    throw new Error(`${path.relative(ROOT, file)} is not a Test 2b summary from scripts/score-adaptive.mts --test 2b`);
  }
  const standIn = summary.runs.some((r) => r.model === "dev-rules");
  if (standIn && !devRunsAllowed()) return (cache2b = null);
  const pub = path.join(ROOT, "public") + path.sep;
  cache2b = {
    summary,
    standIn,
    summaryUrl: !standIn && file.startsWith(pub) ? "/" + path.relative(path.join(ROOT, "public"), file).split(path.sep).join("/") : undefined,
  };
  return cache2b;
}
