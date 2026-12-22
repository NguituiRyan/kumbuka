/**
 * The agents: four channel sentinels, the case agent and the learning agent.
 * Prompts and output schemas live here; orchestration lives in run.ts.
 */
import { z } from "zod";
import { distanceNote, km } from "../geo";
import type { Channel, WalletEvent } from "../types";
import { MONEY_OUT_TYPES } from "../types";
import type { Ledger, Profile } from "./ledger";
import { deviceReuse, indicatorExceptions, lastClearance, lookupIndicators, openSignals, profile, recentEvents } from "./ledger";
import type { SqlLookup } from "./bundle";

export const AGENTS: Record<Channel | "case" | "learning", { id: string; name: string; role: string }> = {
  sim: { id: "sim-sentinel", name: "SIM sentinel", role: "watches SIM swaps, eSIM activations and call forwarding" },
  device: { id: "device-sentinel", name: "Device sentinel", role: "watches app logins, new devices, wrong-PIN bursts and PIN changes" },
  care: { id: "care-sentinel", name: "Care sentinel", role: "watches customer-care calls and PIN resets" },
  money: { id: "money-sentinel", name: "Money sentinel", role: "watches sends, paybills, withdrawals, bank transfers, overdraft and loan draws" },
  case: { id: "case-agent", name: "Case agent", role: "decides ALLOW / STEP_UP / BLOCK for a wallet from everything the team knows" },
  learning: { id: "learning-agent", name: "Learning agent", role: "turns analyst-confirmed cases into patterns every agent can use" },
};

export const isMoneyOut = (e: WalletEvent) => MONEY_OUT_TYPES.includes(e.type);

const kes = (n?: number) => (n === undefined ? "" : `KES ${n.toLocaleString("en-KE")}`);

// ---------------------------------------------------------------------------------------------
// Pre-filter: cheap SQL checks decide which events are worth an agent's attention at all.
// ---------------------------------------------------------------------------------------------
export interface Candidate {
  reason: string;
  facts: string[];
  sql: SqlLookup[];
  profile: Profile;
  indicatorHits: { kind: string; value: string; case_ref: string; note: string }[];
  /** Test 2b: lookup hits left out because the analyst cleared this customer's own use of the id. */
  exceptedHits?: { kind: string; value: string; cleared_at: string }[];
}

export async function prefilter(
  ledger: Ledger,
  runId: string,
  e: WalletEvent,
  opts: { sharedSignals: boolean; agentId: string },
): Promise<Candidate | null> {
  const p = await profile(ledger, e.subscriber, e.ts);
  const facts: string[] = [];
  const sql: SqlLookup[] = [];
  const far = (town: string) => {
    const d = km(p.homeTown, town);
    return d !== null && d > 100;
  };
  sql.push({
    label: "Subscriber profile",
    sql: `select distinct device from events
 where subscriber = $1 and ts < $2 and type in ('app_login','new_device','pin_change');
select percentile_cont(0.5) within group (order by amount), sum(amount) from events
 where subscriber = $1 and ts < $2 and ts > $2 - interval '30 days' and type in (money out)`,
    result: `${p.name} (${p.segment}), home ${p.homeTown}; known devices ${p.knownDevices.join(", ") || "none"}; ${
      p.last30dMoneyOut ? `median payment ${kes(p.medianMoneyOut)}, ${kes(p.last30dMoneyOut)} out in 30 days` : "no payments in the last 30 days"
    }`,
  });

  // learned indicators (confirmed stores / devices / mule numbers)
  const allHits = await lookupIndicators(ledger, runId, [
    { kind: "store", value: e.store },
    { kind: "device", value: e.device },
    { kind: "mule_number", value: e.type === "send_money" ? e.counterparty : undefined },
  ]);
  // Test 2b: an id the analyst found to be this customer's own, when clearing the wallet, no longer counts as a hit
  // on this wallet (it still does on every other wallet). Without the clearance fix there are no exceptions.
  const exceptions = await indicatorExceptions(ledger, runId, e.subscriber, e.ts);
  const excepted = exceptions.filter((x) => allHits.some((h) => h.kind === x.kind && h.value === x.value));
  const indicatorHits = allHits.filter((h) => !excepted.some((x) => x.kind === h.kind && x.value === h.value));
  if (excepted.length) {
    sql.push({
      label: "Analyst exceptions on this wallet",
      sql: "select kind, value, cleared_at from indicator_exceptions\n where run_id = $1 and subscriber = $2 and cleared_at <= $3",
      result: excepted.map((x) => `${x.kind} ${x.value} (cleared ${x.cleared_at.slice(5, 16)})`).join("; "),
    });
    facts.push(
      ...excepted.map(
        (x) =>
          `${x.kind} ${x.value} is confirmed attacker infrastructure elsewhere, but the analyst found it is this customer's own (cleared ${x.cleared_at.slice(5, 16)})`,
      ),
    );
  }
  const cleared = await lastClearance(ledger, runId, e.subscriber, e.ts);
  if (cleared) {
    sql.push({
      label: "Analyst clearance",
      sql: "select max(cleared_at) from clearances where run_id = $1 and subscriber = $2 and cleared_at <= $3",
      result: `cleared as a false alarm at ${cleared.slice(5, 16)}`,
    });
    facts.push(`The analyst reviewed this wallet at ${cleared.slice(5, 16)} and cleared it as a false alarm (a genuine customer); risk signals raised before then are closed`);
  }
  if (indicatorHits.length) {
    sql.push({
      label: "Confirmed-indicator lookup",
      sql: "select kind, value, case_ref, note from indicators\n where run_id = $1 and kind = $2 and value = $3  -- store, device, number",
      result: indicatorHits.map((h) => `${h.kind} ${h.value} → confirmed in ${h.case_ref}`).join("; "),
    });
    facts.push(...indicatorHits.map((h) => `${h.kind} ${h.value} was confirmed as attacker infrastructure (${h.note})`));
  }

  // open signals on this wallet (shared: every agent's; isolated: only this agent's own)
  const open = await openSignals(ledger, runId, e.subscriber, e.ts, opts.sharedSignals ? undefined : opts.agentId);
  if (open.length) {
    sql.push({
      label: opts.sharedSignals ? "Open risk signals on this wallet (all agents, 72 h)" : "My own open signals on this wallet (72 h)",
      sql: `select agent, kind, severity, summary from risk_signals
 where run_id = $1 and subscriber = $2 and ts > $3 - interval '72 hours'${opts.sharedSignals ? "" : " and agent = $4"}`,
      result: open.map((s) => `${s.agent}: ${s.kind} (${s.severity})`).join("; "),
    });
  }

  let reason: string | null = null;
  switch (e.type) {
    case "sim_swap":
      reason = "SIM replacement";
      facts.push(`Swap ${distanceNote(p.homeTown, e.town)}`, `KYC used: ${e.attrs?.kyc}`, `Stated reason: ${e.attrs?.reason}`);
      break;
    case "esim_swap":
      reason = "eSIM activation";
      facts.push(`Activated ${distanceNote(p.homeTown, e.town)}`, `Via: ${e.attrs?.via}; KYC: ${e.attrs?.kyc}`);
      break;
    case "call_forwarding_set":
      reason = "call forwarding switched on";
      facts.push(`Set ${distanceNote(p.homeTown, e.town)}`);
      break;
    case "new_device": {
      reason = "first login from a new device";
      facts.push(`Login ${distanceNote(p.homeTown, e.town)}`);
      const reuse = e.device ? await deviceReuse(ledger, e.device, e.subscriber, e.ts) : [];
      sql.push({
        label: "Device reuse across wallets (14 days)",
        sql: "select distinct subscriber from events\n where device = $1 and subscriber <> $2 and ts > $3 - interval '14 days'",
        result: reuse.length ? `${e.device} also used on ${reuse.join(", ")}` : `${e.device} seen on no other wallet`,
      });
      if (reuse.length) facts.push(`Device ${e.device} has also been used on ${reuse.length} other wallet(s): ${reuse.join(", ")}`);
      const priorFails = await ledger.query<{ n: number }>(
        "select count(*)::int n from events where subscriber = $1 and device = $2 and type = 'login_failed' and ts < $3",
        [e.subscriber, e.device, e.ts],
      );
      if (priorFails[0]?.n) facts.push(`This same device failed the PIN on this wallet ${priorFails[0].n} time(s) before`);
      break;
    }
    case "login_failed": {
      const known = e.device ? p.knownDevices.includes(e.device) : true;
      const burst = await ledger.query<{ n: number }>(
        "select count(*)::int n from events where subscriber = $1 and type = 'login_failed' and ts <= $2 and ts > ($2::timestamptz - interval '48 hours')",
        [e.subscriber, e.ts],
      );
      if (!known || (burst[0]?.n ?? 0) >= 4) {
        reason = known ? "wrong-PIN burst" : "wrong PIN from an unknown device";
        facts.push(`${burst[0]?.n ?? 1} wrong-PIN attempts in 48 h`, `Device ${e.device} ${known ? "is known" : "is NOT one of the subscriber's devices"}`, `Attempt ${distanceNote(p.homeTown, e.town)}`);
        const hour = new Date(e.ts).getUTCHours() + 3;
        if (hour % 24 < 5) facts.push("Attempt made between midnight and 5 am");
      }
      break;
    }
    case "pin_change": {
      reason = "in-app PIN change";
      const firstSeen = await ledger.query<{ ts: string }>(
        "select min(ts)::text ts from events where subscriber = $1 and device = $2",
        [e.subscriber, e.device],
      );
      const ageH = firstSeen[0]?.ts ? Math.round((new Date(e.ts).getTime() - new Date(firstSeen[0].ts).getTime()) / 3600_000) : 0;
      facts.push(`Changed from device ${e.device}, first seen on this wallet ${ageH} h ago`, `Change ${distanceNote(p.homeTown, e.town)}`);
      break;
    }
    case "care_call": {
      const v = e.attrs ?? {};
      const intent = String(v.intent);
      const caller = String(v.callerTown ?? e.town);
      if (v.verification === "failed" || intent === "pin_reset" || intent === "line not working" || far(caller)) {
        reason = `care call: ${intent}`;
        facts.push(`Verification ${v.verification} (${v.questionsCorrect ?? "3/3"} questions)`, `Caller ${distanceNote(p.homeTown, caller)}`);
        const fails = await ledger.query<{ n: number }>(
          "select count(*)::int n from events where subscriber = $1 and type = 'care_call' and attrs->>'verification' = 'failed' and ts <= $2 and ts > ($2::timestamptz - interval '24 hours')",
          [e.subscriber, e.ts],
        );
        if ((fails[0]?.n ?? 0) > 0) facts.push(`${fails[0].n} failed care verification(s) on this wallet in the last 24 h`);
      }
      break;
    }
    case "pin_reset":
      reason = "PIN reset";
      facts.push(`Reset via ${e.attrs?.via}`, `Reset ${distanceNote(p.homeTown, e.town)}`);
      break;
    default:
      if (isMoneyOut(e)) {
        const amount = e.amount ?? 0;
        const big = amount >= Math.max(5000, 3 * (p.medianMoneyOut || 0));
        const credit = (e.type === "overdraft_draw" || e.type === "loan_draw") && amount >= 5000;
        const betting = e.type === "paybill" && /betting/i.test(e.counterparty ?? "") && e.newCounterparty;
        const fan = await ledger.query<{ n: number }>(
          "select count(*)::int n from events where subscriber = $1 and type = 'send_money' and new_counterparty and ts <= $2 and ts > ($2::timestamptz - interval '20 minutes')",
          [e.subscriber, e.ts],
        );
        const fanOut = e.type === "send_money" && e.newCounterparty && (fan[0]?.n ?? 0) >= 2;
        const newBig = e.newCounterparty && big;
        // a money alert on its own must not make every later payment suspicious: count only signals
        // from other channels, or strong ones
        const openCross = open.filter((s) => s.channel !== "money" || s.severity >= 60);
        if (openCross.length || indicatorHits.length || credit || betting || fanOut || newBig) {
          reason = openCross.length ? "money-out on a wallet with open risk signals" : "unusual money-out";
          facts.push(
            `${e.type.replace("_", " ")} of ${kes(amount)}${e.counterparty ? ` to ${e.counterparty}` : ""}${e.newCounterparty ? " (first time)" : ""}`,
            p.last30dMoneyOut
              ? `Subscriber's median payment: ${kes(p.medianMoneyOut)}; typical send ${kes(p.typicalSend)}`
              : `No earlier payments from this wallet in the ledger window; typical send ${kes(p.typicalSend)}`,
            `Made ${distanceNote(p.homeTown, e.town)}`,
          );
          if (fanOut) facts.push(`${fan[0].n} sends to first-time numbers in 20 minutes`);
          if (betting) facts.push("First-ever betting paybill");
        }
      }
  }
  if (!reason && indicatorHits.length) reason = "touches confirmed attacker infrastructure";
  if (!reason) return null;

  // a little recent history on this channel, as context
  const recent = await recentEvents(ledger, e.subscriber, e.ts, 48, e.channel);
  const prior = recent.filter((r) => r.id !== e.id).slice(-5);
  if (prior.length) facts.push(`Earlier on this channel (48 h): ${prior.map((r) => `${r.ts.slice(5, 16)} ${r.detail}`).join(" | ")}`);
  if (open.length) {
    facts.push(
      ...open.map((s) => `Open signal from ${s.agent} at ${s.ts.slice(5, 16)}: ${s.summary}`),
    );
  }
  return { reason, facts, sql, profile: p, indicatorHits, ...(excepted.length ? { exceptedHits: excepted } : {}) };
}

// ---------------------------------------------------------------------------------------------
// Channel sentinels
// ---------------------------------------------------------------------------------------------
export const SignalSchema = z.object({
  severity: z.number().int().min(0).max(100).describe("0 = harmless, 30 = worth remembering, 60 = likely part of a takeover, 85+ = takeover in progress"),
  kind: z.string().describe("short label, e.g. 'out-of-town SIM swap', 'device reuse', 'fan-out to new numbers'"),
  summary: z.string().describe("ONE sentence other agents will read later. Include the subscriber id, what happened, where, and why it matters."),
  escalate: z.boolean().describe("true if the case agent should review this wallet now"),
});

export const IsolatedSignalSchema = SignalSchema.extend({
  decision: z.enum(["ALLOW", "STEP_UP", "BLOCK"]).describe("your decision for the wallet, from your channel's evidence alone"),
  reasons: z.array(z.string()).max(4),
});

export function sentinelSystem(channel: Channel, mode: "shared" | "isolated", playbooks?: string) {
  const a = AGENTS[channel];
  const base = `You are the ${a.name} in Kumbuka, the fraud-defence team of a mobile-money operator in Kenya. You ${a.role}.
Your job: judge whether ONE event is a risk signal for an account takeover (SIM-swap fraud, social engineering of customer care, device takeover).
Be calibrated. Genuine customers lose phones, replace SIMs, change phones, travel and make large payments every day; one weak indicator alone is not fraud.
All data is synthetic. Never invent facts that are not in the input.`;
  if (mode === "shared") {
    return `${base}
You are part of a team. Your signals go into Kumbuka's shared memory (Meko), where the SIM, device, care and money sentinels read each other's findings and a case agent makes the wallet decision.
Set escalate=true when this event, together with the open signals from other agents, could be part of a takeover in progress.`;
  }
  return `${base}
You work ALONE. You cannot see other channels, other agents or any shared memory: only your own channel's events and your own earlier signals.
You must also decide what to do with the wallet right now, from your evidence alone: ALLOW, STEP_UP (hold money-out until in-person verification) or BLOCK (freeze money-out).

The operator's playbooks (all of them, pasted in full):
${playbooks ?? ""}`;
}

export function sentinelPrompt(e: WalletEvent, c: Candidate) {
  return `EVENT ${e.id} at ${e.ts} (${e.channel} channel)
Subscriber ${e.subscriber}, ${c.profile.name}, ${c.profile.segment}, home town ${c.profile.homeTown}
What happened: ${e.detail}
Why it was flagged for you: ${c.reason}

FACTS FROM THE LEDGER
${c.facts.map((f) => `- ${f}`).join("\n")}

Return your assessment.`;
}

// ---------------------------------------------------------------------------------------------
// Case agent
// ---------------------------------------------------------------------------------------------
export const DecisionSchema = z.object({
  decision: z.enum(["ALLOW", "STEP_UP", "BLOCK"]),
  risk: z.number().int().min(0).max(100),
  headline: z.string().describe("one line, at most 14 words, a non-engineer can read"),
  reasons: z.array(z.string()).min(1).max(5).describe("plain-language reasons, most important first"),
  evidence: z
    .array(z.object({ ref: z.string().describe("an id from the input, e.g. S3, P1, K2, C1, EV-0181"), why: z.string() }))
    .max(8),
  plan: z.array(z.string()).max(5).describe("next steps for the operator, in order"),
});

export const CASE_SYSTEM = `You are the case agent in Kumbuka, the fraud-defence team of a mobile-money operator in Kenya.
Four sentinels (SIM, device, care, money) write risk signals into shared memory. You read everything the team knows about one wallet and decide:
- ALLOW: activity is explained by the subscriber's own history or there is at most one weak indicator.
- STEP_UP: hold money-out and credit draws until the subscriber verifies in person (ID + selfie at an agent). Use for two indicators from different channels without confirmed attacker infrastructure.
- BLOCK: freeze money-out and credit draws and open a case. Use for three or more indicators across channels, or ANY store, device, number or pattern already confirmed as fraud.
False blocks hurt genuine customers (food, fares, school fees), so prefer STEP_UP when evidence is from one channel. A missed takeover costs the subscriber everything plus loans drawn in their name.
Cite your evidence by the ids given in the input (S = shared signals, P = confirmed patterns, K = playbook, C = past case notes, EV = events). Never cite anything not in the input. All data is synthetic.`;

export function casePrompt(a: {
  e: WalletEvent;
  trigger: string;
  profile: Profile;
  sqlFacts: string[];
  signals: { ref: string; text: string }[];
  patterns: { ref: string; text: string }[];
  knowledge: { ref: string; text: string }[];
  conversations: { ref: string; text: string }[];
  recent: string[];
  walletState: string;
}) {
  const list = (xs: { ref: string; text: string }[]) => (xs.length ? xs.map((x) => `[${x.ref}] ${x.text}`).join("\n") : "(none)");
  return `WALLET ${a.e.subscriber}: ${a.profile.name}, ${a.profile.segment}, home town ${a.profile.homeTown}. Current wallet state: ${a.walletState}.
TRIGGER: ${a.trigger}
NOW: ${a.e.id} at ${a.e.ts}: ${a.e.detail} (${a.e.town})

LEDGER FACTS (Postgres in the datapack)
${a.sqlFacts.map((f) => `- ${f}`).join("\n")}

RECENT EVENTS ON THIS WALLET, ALL CHANNELS (48 h)
${a.recent.join("\n") || "(none)"}

SHARED SIGNALS FROM THE TEAM (Meko memory, signals datapack)
${list(a.signals)}

CONFIRMED ATTACKER PATTERNS (Meko collective memory, patterns datapack)
${list(a.patterns)}

PLAYBOOK EXCERPTS (Meko knowledge base)
${list(a.knowledge)}

PAST CASE NOTES (Meko conversations)
${list(a.conversations)}

Decide now.`;
}

// ---------------------------------------------------------------------------------------------
// Learning agent
// ---------------------------------------------------------------------------------------------
export const LearningSchema = z.object({
  pattern: z.string().describe("2–4 sentences, written as a memory every agent will search later"),
  indicators: z
    .array(z.object({ kind: z.enum(["store", "device", "mule_number", "paybill"]), value: z.string() }))
    .max(8)
    .describe("exact attacker infrastructure seen in this case; empty for a false alarm"),
  earliestStop: z.string().describe("the earliest event at which this could have been stopped, and why"),
});

export const LEARNING_SYSTEM = `You are the learning agent in Kumbuka, the fraud-defence team of a mobile-money operator in Kenya.
A human analyst has just reviewed a wallet and given a verdict. Turn the case into a durable lesson that every agent will search before deciding:
- For CONFIRMED FRAUD: describe the modus operandi as a short sequence, list the exact attacker infrastructure (store ids, device fingerprints, mule numbers, paybills) and say where it could have been stopped first.
- For a FALSE ALARM: describe what made the genuine activity look risky and what distinguishes it from fraud, so the team does not block this kind of customer again. Indicators must be empty.
- Events marked "ATTEMPT HELD" were the attacker's tries after Kumbuka froze or held the wallet: no money left. Never describe them as losses. Money only left where an event says "money left the wallet".
Only use facts in the input. All data is synthetic.`;
