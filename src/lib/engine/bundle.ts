/**
 * The run bundle: everything one detection run did, in a form the dashboard can replay.
 * Written by scripts/run.ts to public/runs/<id>.json.
 */
import type { ContextHit, MekoCall } from "../meko/client";
import type { EventType, Channel } from "../types";

export type Decision = "ALLOW" | "STEP_UP" | "BLOCK";
export type Mode = "shared" | "isolated";

export interface SignalRec {
  id: string;
  eventId: string;
  ts: string;
  subscriber: string;
  agent: string;
  channel: Channel;
  kind: string;
  severity: number;
  summary: string;
  memoryId?: string;
  tokens: { input: number; output: number };
}

export interface Retrieval {
  datapack: "signals" | "patterns" | "local";
  query: string;
  hits: ContextHit[];
  matchQuality?: string;
  tokensSaved?: number;
  ms: number;
}

export interface SqlLookup {
  label: string;
  sql: string;
  result: string; // short human-readable result
}

export interface DecisionRec {
  id: string;
  eventId: string;
  ts: string;
  subscriber: string;
  agent: string;
  trigger: string;
  decision: Decision;
  risk: number;
  headline: string;
  reasons: string[];
  evidence: { ref: string; source: string; text: string }[];
  plan: string[];
  sql: SqlLookup[];
  retrievals: Retrieval[];
  tokens: { input: number; output: number };
  promptTokens: number; // size of the prompt we sent
  ms: number;
  conversationId?: string;
  artifact?: { filename: string; contentHash?: string; markdown: string };
}

export interface LearningRec {
  id: string;
  ts: string;
  caseRef: string; // subscriber id; the answer-key case is only used for scoring
  subscriber: string;
  verdict: "confirmed_fraud" | "false_alarm";
  trigger: "after_decision" | "victim_report";
  text: string;
  indicators: { kind: string; value: string }[];
  memoryIds: string[];
  promoted: boolean;
  tokens: { input: number; output: number };
}

export interface TimelineItem {
  eventId: string;
  ts: string;
  subscriber: string;
  channel: Channel;
  type: EventType;
  detail: string;
  amount?: number;
  handledBy?: string;
  signalId?: string;
  decisionId?: string;
  learningId?: string;
  outcome?: "prevented" | "executed";
  walletState?: "open" | "step_up" | "blocked";
}

export interface CaseScore {
  caseId: string;
  kind: "attack" | "benign";
  title: string;
  subscriber: string;
  stoppedBeforeLoss?: boolean;
  firstAction?: { decisionId: string; eventId: string; decision: Decision; stepIndex: number };
  firstLossStepIndex?: number;
  stepsEarly?: number;
  kesAtRisk?: number;
  kesLost?: number;
  kesProtected?: number;
  falseBlock?: boolean;
  stepUpFriction?: boolean;
}

export interface Score {
  attacks: number;
  stoppedBeforeLoss: number;
  kesAtRisk: number;
  kesProtected: number;
  kesLost: number;
  avgStepsEarly: number | null;
  genuineWalletsBlocked: number;
  genuineWalletsSteppedUp: number;
  cases: CaseScore[];
}

export interface RunBundle {
  id: string;
  mode: Mode;
  label: string;
  startedAt: string;
  finishedAt: string;
  model: string;
  contextStore: "meko-cloud" | "meko-local" | "dev-stand-in" | "none";
  ledger: "amp" | "pglite";
  datapacks?: { signals?: string; patterns?: string };
  window: { from: string; to: string };
  eventsProcessed: number;
  timeline: TimelineItem[];
  signals: SignalRec[];
  decisions: DecisionRec[];
  learnings: LearningRec[];
  mekoCalls: MekoCall[];
  llm: { calls: number; inputTokens: number; outputTokens: number; costUsd: number };
  /** Meko self-learning shortfalls (Context Gaps) per datapack, read at the end of a shared run on Cloud. */
  contextGaps?: { pack: string; report: unknown }[];
  /** After the run: the analyst answered Meko's open Context Gaps with what the case turned out to be (Teach). */
  gapsTaught?: { at: string; items: TaughtGap[]; mekoCalls?: number; failedCalls?: number };
  /** Test 2b only: what the clearance fix did (TEST-2B-DESIGN.md). */
  clearanceFix?: ClearanceFixLog;
  score?: Score;
}

/** Test 2b: each analyst clearance, and every lookup hit the fix left out because of an exception. */
export interface ClearanceFixLog {
  name: "clearance";
  cleared: {
    subscriber: string;
    at: string;
    learningId: string;
    victim: boolean; // a wallet whose takeover had not begun yet when it was cleared
    signalsClosed: number;
    memoriesClosed: number;
    memoriesToClose: number;
    exceptions: string[];
    memoryId?: string;
  }[];
  suppressed: { eventId: string; ts: string; subscriber: string; victim: boolean; values: string[] }[];
}

/** One Context Gap the analyst answered, with the best match Meko found for the same question before and after. */
export interface TaughtGap {
  pack: string;
  query: string;
  wallet?: string;
  learningId?: string;
  verdict?: string;
  /** "taught"; "closed when asked again" (after the analyst re-asked it, Meko no longer listed it as open);
   *  or why it was left open */
  state: string;
  /** when the gap closed on being asked again: the top match at that point (start of its text) */
  closedBy?: string;
  memoryId?: string;
  /** the answer taught to Meko */
  answer?: string;
  /** Meko's best match when an agent first asked, during the run */
  whenAsked?: number;
  /** the best match for the same question just before and just after teaching */
  before?: number;
  after?: number;
  /** the best match after teaching is the memory Meko made from the answer */
  afterIsTaught?: boolean;
}
