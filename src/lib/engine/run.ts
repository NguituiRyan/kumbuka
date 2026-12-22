/**
 * Replays the event stream through Kumbuka's agents and records everything they did.
 *
 *   mode "shared":   the four sentinels write signals to shared memory (Meko + the datapack's Postgres);
 *                    a case agent decides from all of it; analyst-confirmed cases become patterns every
 *                    agent searches (the learning loop).
 *   mode "isolated": the same four sentinels with the same model, but each works alone: it sees only its
 *                    own channel and its own earlier signals, gets the playbooks pasted in full
 *                    (context stuffing), decides by itself, and nothing is learned across agents.
 */
import type { AnswerKey, Dataset, WalletEvent } from "../types";
import type { MekoCall } from "../meko/client";
import type { Ask } from "./llm";
import { costUsd, modelLabel, approxTokens } from "./llm";
import type { ContextStore } from "./context";
import type { Ledger } from "./ledger";
import { ingest, loadSubscribers, openSignals, profile, recentEvents, resetRun, setWalletState, walletState } from "./ledger";
import {
  AGENTS,
  CASE_SYSTEM,
  DecisionSchema,
  IsolatedSignalSchema,
  LEARNING_SYSTEM,
  LearningSchema,
  SignalSchema,
  casePrompt,
  isMoneyOut,
  prefilter,
  sentinelPrompt,
  sentinelSystem,
} from "./agents";
import type { ClearanceFixLog, Decision, DecisionRec, LearningRec, Mode, Retrieval, RunBundle, SignalRec, TimelineItem } from "./bundle";
import { scoreRun } from "./score";

export interface RunOptions {
  runId: string;
  label: string;
  mode: Mode;
  dataset: Dataset;
  answerKey: AnswerKey;
  ledger: Ledger;
  store?: ContextStore; // required for shared mode
  ask: Ask;
  playbooks: { filename: string; content: string }[];
  fromDay?: number;
  toDay?: number;
  analystDelayMin?: number;
  victimReportDelayMin?: number;
  log?: (line: string) => void;
  mekoCalls?: MekoCall[];
  /**
   * Test 2b (TEST-2B-DESIGN.md): when the analyst clears a wallet as a false alarm, close the case's risk signals (in
   * the ledger and, marked closed, in Meko) and record the confirmed ids that turned out to be the customer's own as
   * exceptions for that wallet. Shared mode only. Off for Test 1 and Test 2.
   */
  clearanceFix?: boolean;
}

const SIGNAL_MIN = 30;
const ESCALATE_AT = 60;

export async function runDetection(o: RunOptions): Promise<RunBundle> {
  const log = o.log ?? (() => undefined);
  const startedAt = new Date().toISOString();
  const shared = o.mode === "shared";
  if (shared && !o.store) throw new Error("shared mode needs a context store");
  const store = o.store;
  const { ledger, runId } = o;
  const analystDelay = o.analystDelayMin ?? 90;
  const victimDelay = o.victimReportDelayMin ?? 120;

  await resetRun(ledger, runId);
  await loadSubscribers(ledger, o.dataset.subscribers);

  const day = (iso: string) => Number(iso.slice(8, 10));
  const events = o.dataset.events.filter((e) => day(e.ts) >= (o.fromDay ?? 1) && day(e.ts) <= (o.toDay ?? 31));
  const victims = new Set(o.answerKey.cases.filter((c) => c.kind === "attack").map((c) => c.subscriber));

  const timeline: TimelineItem[] = [];
  const signals: SignalRec[] = [];
  const decisions: DecisionRec[] = [];
  const learnings: LearningRec[] = [];
  const llm = { calls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 };
  const countLlm = (u: { inputTokens: number; outputTokens: number }) => {
    llm.calls++;
    llm.inputTokens += u.inputTokens;
    llm.outputTokens += u.outputTokens;
    llm.costUsd += costUsd(u);
  };

  const playbookText = o.playbooks.map((p) => p.content).join("\n\n---\n\n");
  const reviews: { due: string; subscriber: string; trigger: LearningRec["trigger"] }[] = [];
  // One review per wallet, except that a wallet cleared as a false alarm is reviewed again once its takeover has begun.
  const reviewed = new Map<string, LearningRec["verdict"]>();
  const evTs = new Map(o.dataset.events.map((e) => [e.id, e.ts]));
  const attackStart = new Map(
    o.answerKey.cases.filter((c) => c.kind === "attack").map((c) => [c.subscriber, evTs.get(c.eventIds[0]) ?? ""]),
  );
  // The simulated analyst can confirm only a takeover that has already begun (Test 2's victims are ordinary
  // customers for two weeks before their attack).
  const isFraudAt = (sub: string, at: string) => victims.has(sub) && at >= (attackStart.get(sub) ?? "");
  const needsReview = (sub: string, at: string) => {
    const v = reviewed.get(sub);
    return v === undefined || (v === "false_alarm" && isFraudAt(sub, at));
  };
  const pendingWrites = new Map<string, Promise<unknown>>(); // per-subscriber memory writes
  // Test 2b: the case agent's own decision memories, so a clearance can mark them closed too
  const decisionMemories: { subscriber: string; ts: string; id: string; text: string }[] = [];
  const closedTexts = new Set<string>();
  const fixLog: ClearanceFixLog | undefined = shared && o.clearanceFix ? { name: "clearance", cleared: [], suppressed: [] } : undefined;

  // Shared mode: one learning conversation in the patterns datapack
  let learningConv = "";
  if (shared && store) {
    learningConv = await store.conversation("patterns", "learning", `Kumbuka ${runId}: confirmed patterns`, AGENTS.learning.id);
  }
  const caseConv = async (subscriber: string) =>
    store!.conversation("signals", `case:${subscriber}`, `Kumbuka ${runId}: wallet ${subscriber}`, AGENTS.case.id);

  // What actually happened to each event in this replay. The stream is fixed, so an attacker's later steps still
  // arrive after Kumbuka acts; on a frozen or held wallet their money never leaves. The learning agent must see that,
  // or it reads the attempts as losses.
  const replayNote = (eventId: string) => {
    const t = timeline.find((x) => x.eventId === eventId);
    if (!t) return "";
    if (t.outcome === "prevented") return ` → ATTEMPT HELD: the wallet was ${t.walletState === "blocked" ? "frozen" : "held for step-up"} by Kumbuka, no money left`;
    if (t.outcome === "executed") return " → money left the wallet";
    if (t.walletState && t.walletState !== "open") return ` (wallet already ${t.walletState === "blocked" ? "frozen" : "held for step-up"} by Kumbuka)`;
    return "";
  };

  // ------------------------------------------------------------------ analyst review → learning
  async function review(r: { due: string; subscriber: string; trigger: LearningRec["trigger"] }) {
    if (!needsReview(r.subscriber, r.due)) return;
    const verdict: LearningRec["verdict"] = isFraudAt(r.subscriber, r.due) ? "confirmed_fraud" : "false_alarm";
    reviewed.set(r.subscriber, verdict);
    const p = await profile(ledger, r.subscriber, r.due);
    const hist = await recentEvents(ledger, r.subscriber, r.due, 96);
    const mine = decisions.filter((d) => d.subscriber === r.subscriber);
    const input = `ANALYST VERDICT: ${verdict === "confirmed_fraud" ? "CONFIRMED FRAUD (account takeover)" : "FALSE ALARM (genuine customer)"}
How the case reached the analyst: ${r.trigger === "victim_report" ? "the subscriber reported money missing; Kumbuka did not stop it in time" : "Kumbuka acted on the wallet"}
Wallet ${r.subscriber}: ${p.name}, ${p.segment}, home ${p.homeTown}
The subscriber's own devices before the incident (NOT attacker infrastructure): ${(await profile(ledger, r.subscriber, hist[0]?.ts ?? r.due)).knownDevices.join(", ") || "none"}
Kumbuka's decisions on this wallet: ${mine.map((d) => `${d.decision} at ${d.eventId} (${d.headline})`).join("; ") || "none"}
Events on this wallet (last 96 h):
${hist.map((h) => `${h.id} ${h.ts.slice(5, 16)} [${h.channel}] ${h.detail} (${h.town})${replayNote(h.id)}`).join("\n")}`;
    const res = await o.ask({ agent: AGENTS.learning.id, system: LEARNING_SYSTEM, prompt: input, schema: LearningSchema });
    countLlm(res.usage);
    const indicators = verdict === "confirmed_fraud" ? res.output.indicators : [];
    const text =
      verdict === "confirmed_fraud"
        ? `CONFIRMED TAKEOVER (wallet ${r.subscriber}, ${p.homeTown}): ${res.output.pattern} Attacker infrastructure: ${indicators.map((i) => `${i.kind} ${i.value}`).join(", ") || "none recorded"}. Earliest stop: ${res.output.earliestStop}`
        : `FALSE ALARM (wallet ${r.subscriber}, ${p.homeTown}): ${res.output.pattern}`;
    let memoryIds: string[] = [];
    let promoted = false;
    if (shared && store) {
      memoryIds = await store.remember({
        pack: "patterns",
        conversationId: learningConv,
        agent: AGENTS.learning.id,
        text,
        metadata: { verdict, subscriber: r.subscriber, indicators },
      });
      promoted = await store.promote({ pack: "patterns", conversationId: learningConv, agent: AGENTS.learning.id, memoryIds });
      await store.logTurn({
        pack: "patterns",
        conversationId: learningConv,
        agent: AGENTS.learning.id,
        input: input.slice(0, 4000),
        output: text,
        reasoning: res.output.earliestStop,
        plan: ["store the pattern in the patterns datapack", "promote it to Collective Memory", "add the indicators to the ledger's indicators table"],
        metadata: { verdict, subscriber: r.subscriber },
      });
      await store.trackTokens({ pack: "patterns", conversationId: learningConv, name: "learning-agent", model: res.model, ...res.usage });
      for (const i of indicators) {
        // The lookup is an exact match on the id, so drop any note the model appends ("ST-031 (Kisumu shop)" → "ST-031").
        const value = i.value.match(/^(?:ST|DEV|AG)-\d+/)?.[0] ?? i.value.replace(/\s*\(.*\)\s*$/, "").trim();
        await ledger.query(
          "insert into indicators values ($1,$2,$3,$4,$5,$6) on conflict do nothing",
          [runId, i.kind, value, r.subscriber, `confirmed takeover of ${r.subscriber}`, r.due],
        );
      }
      if (verdict === "false_alarm" && fixLog) await clearWallet(r.subscriber, r.due, `L${learnings.length + 1}`, res.output.pattern);
      // analyst outcome on the wallet itself
      if (verdict === "confirmed_fraud") await setWalletState(ledger, runId, r.subscriber, "blocked", r.due, "analyst");
      else await setWalletState(ledger, runId, r.subscriber, "open", r.due, "analyst");
    }
    const rec: LearningRec = {
      id: `L${learnings.length + 1}`,
      ts: r.due,
      caseRef: r.subscriber,
      subscriber: r.subscriber,
      verdict,
      trigger: r.trigger,
      text,
      indicators,
      memoryIds,
      promoted,
      tokens: { input: res.usage.inputTokens, output: res.usage.outputTokens },
    };
    learnings.push(rec);
    log(`  ✎ learning ${rec.id} ${verdict} ${r.subscriber}: ${indicators.map((i) => i.value).join(", ")}`);
  }

  // ------------------------------------------------------------------ Test 2b: the clearance fix
  async function clearWallet(subscriber: string, at: string, learningId: string, pattern: string) {
    await pendingWrites.get(subscriber); // the case's memory ids must be known before they can be closed
    // every signal on the wallet so far is closed (reviews run before the events at the same minute are processed)
    await ledger.query(
      `insert into clearances values ($1,$2,$3,$4,
         (select coalesce(max(id), 0) from risk_signals where run_id = $1 and subscriber = $2)) on conflict do nothing`,
      [runId, subscriber, at, learningId],
    );
    // the confirmed ids this customer touched before the clearance are their own: exceptions for this wallet only
    const own = await ledger.query<{ kind: string; value: string }>(
      `select distinct i.kind, i.value from indicators i
        join events e on e.subscriber = $2 and e.ts <= $3
         and ((i.kind = 'store' and e.store = i.value) or (i.kind = 'device' and e.device = i.value)
              or (i.kind = 'mule_number' and e.type = 'send_money' and e.counterparty = i.value))
       where i.run_id = $1 and i.learned_at <= $3`,
      [runId, subscriber, at],
    );
    for (const x of own) {
      await ledger.query("insert into indicator_exceptions values ($1,$2,$3,$4,$5) on conflict do nothing", [runId, subscriber, x.kind, x.value, at]);
    }
    // close the case's shared memories: its signals and the case agent's decisions, marked closed in Meko
    const conv = await caseConv(subscriber);
    const tag = `[CLOSED ${at.slice(0, 16)}: the analyst cleared wallet ${subscriber} as a false alarm]`;
    const toClose = [
      ...signals.filter((x) => x.subscriber === subscriber && x.memoryId).map((x) => ({ id: x.memoryId!, agent: x.agent, text: x.summary })),
      ...decisionMemories.filter((x) => x.subscriber === subscriber).map((x) => ({ id: x.id, agent: AGENTS.case.id, text: x.text })),
    ];
    let closed = 0;
    for (const m of toClose) {
      closedTexts.add(m.text);
      try {
        await store!.update({ pack: "signals", conversationId: conv, agent: m.agent, memoryId: m.id, text: `${tag} ${m.text}` });
        closed++;
      } catch (err) {
        log(`  ! memory_update failed: ${String(err).slice(0, 160)}`);
      }
    }
    const signalsClosed = signals.filter((x) => x.subscriber === subscriber).length;
    // and remember the clearance itself where the next case on this wallet will look
    const note = `ANALYST CLEARANCE (wallet ${subscriber}, ${at.slice(0, 16)}): a false alarm, a genuine customer. ${pattern} The ${signalsClosed} earlier risk signal(s) on this wallet are closed.${
      own.length ? ` Ids confirmed as attacker infrastructure elsewhere that are this customer's own: ${own.map((x) => `${x.kind} ${x.value}`).join(", ")}.` : ""
    }`;
    const memoryIds = await store!
      .remember({ pack: "signals", conversationId: conv, agent: AGENTS.learning.id, text: note, metadata: { subscriber, clearance: at } })
      .catch((err) => {
        log(`  ! memory_add failed: ${String(err).slice(0, 160)}`);
        return [] as string[];
      });
    fixLog!.cleared.push({
      subscriber,
      at,
      learningId,
      victim: victims.has(subscriber),
      signalsClosed,
      memoriesClosed: closed,
      memoriesToClose: toClose.length,
      exceptions: own.map((x) => `${x.kind} ${x.value}`),
      memoryId: memoryIds[0],
    });
    log(`  ⊘ cleared ${subscriber}: ${signalsClosed} signal(s) closed, ${closed}/${toClose.length} memories marked closed, exceptions ${own.map((x) => x.value).join(", ") || "none"}`);
  }

  async function runDueReviews(now: string) {
    reviews.sort((a, b) => (a.due < b.due ? -1 : 1));
    while (reviews.length && reviews[0].due <= now) await review(reviews.shift()!);
  }

  // timestamps stay in the dataset's own format (+03:00), so string order is time order
  const addMinutes = (iso: string, m: number) => {
    const d = new Date(new Date(iso).getTime() + m * 60_000 + 3 * 3600_000);
    const p2 = (x: number) => String(x).padStart(2, "0");
    return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}T${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}+03:00`;
  };

  // ------------------------------------------------------------------ the case agent (shared mode)
  async function caseDecision(e: WalletEvent, trigger: string, state: string): Promise<DecisionRec> {
    const conv = await caseConv(e.subscriber);
    await pendingWrites.get(e.subscriber); // make sure the team's latest signals are written first
    const p = await profile(ledger, e.subscriber, e.ts);
    const open = await openSignals(ledger, runId, e.subscriber, e.ts);
    const recent = await recentEvents(ledger, e.subscriber, e.ts, 48);
    const cand = await prefilter(ledger, runId, e, { sharedSignals: true, agentId: AGENTS.case.id });

    const retrievals: Retrieval[] = [];
    const t0 = Date.now();
    const sigQuery = `wallet ${e.subscriber} risk signals: ${open.map((s) => s.kind).join(", ") || e.detail}`;
    const sigRes = await store!.search({ pack: "signals", conversationId: conv, agent: AGENTS.case.id, query: sigQuery, limit: 10 });
    retrievals.push({ datapack: "signals", query: sigQuery, hits: sigRes.hits, matchQuality: sigRes.matchQuality, tokensSaved: sigRes.tokensSaved, ms: Date.now() - t0 });

    const seq = recent.filter((r) => r.channel !== "money" || r.id === e.id).map((r) => r.type.replace(/_/g, " ")).join(" → ");
    const patQuery = `${seq}. ${e.store ? `store ${e.store}. ` : ""}${e.device ? `device ${e.device}. ` : ""}${e.detail}`;
    const t1 = Date.now();
    const patConv = learningConv;
    const patRes = await store!.search({ pack: "patterns", conversationId: patConv, agent: AGENTS.case.id, query: patQuery, limit: 8 });
    retrievals.push({ datapack: "patterns", query: patQuery, hits: patRes.hits, matchQuality: patRes.matchQuality, tokensSaved: patRes.tokensSaved, ms: Date.now() - t1 });

    // label retrieved items with refs the model can cite
    const sigItems = [
      ...open.map((s, i) => ({ ref: `S${i + 1}`, text: `${s.agent} @ ${s.ts.slice(5, 16)} (${s.event_id}, severity ${s.severity}): ${s.summary}` })),
    ];
    const seen = new Set(open.map((s) => s.summary));
    let mi = 0;
    for (const h of sigRes.hits.filter((h) => h.source === "memory")) {
      if (seen.has(h.text)) continue;
      if (h.text.startsWith("[CLOSED ") || closedTexts.has(h.text)) continue; // Test 2b: closed by an analyst clearance
      sigItems.push({ ref: `S${sigItems.length + 1}`, text: `${h.agentId ? h.agentId + ": " : ""}${h.text}` });
      if (++mi >= 6) break;
    }
    const patterns = patRes.hits.filter((h) => h.source === "memory").slice(0, 5).map((h, i) => ({ ref: `P${i + 1}`, text: h.text }));
    const knowledge = patRes.hits.filter((h) => h.source === "knowledge_base").slice(0, 4).map((h, i) => ({ ref: `K${i + 1}`, text: h.text.slice(0, 900) }));
    const conversations = [...sigRes.hits, ...patRes.hits]
      .filter((h) => h.source === "conversation")
      .slice(0, 3)
      .map((h, i) => ({ ref: `C${i + 1}`, text: h.text.slice(0, 500) }));

    const sqlFacts = cand ? cand.facts.filter((f) => !f.startsWith("Open signal from")) : [];
    const prompt = casePrompt({
      e,
      trigger,
      profile: p,
      sqlFacts,
      signals: sigItems,
      patterns,
      knowledge,
      conversations,
      recent: recent.map((r) => `${r.id} ${r.ts.slice(5, 16)} [${r.channel}] ${r.detail} (${r.town})`),
      walletState: state,
    });
    const res = await o.ask({ agent: AGENTS.case.id, system: CASE_SYSTEM, prompt, schema: DecisionSchema });
    countLlm(res.usage);

    const refText = new Map<string, { source: string; text: string }>();
    sigItems.forEach((x) => refText.set(x.ref, { source: "shared signal (Meko memory)", text: x.text }));
    patterns.forEach((x) => refText.set(x.ref, { source: "confirmed pattern (Meko collective memory)", text: x.text }));
    knowledge.forEach((x) => refText.set(x.ref, { source: "playbook (Meko knowledge base)", text: x.text }));
    conversations.forEach((x) => refText.set(x.ref, { source: "past case note (Meko conversation)", text: x.text }));
    recent.forEach((r) => refText.set(r.id, { source: "event (ledger)", text: `${r.ts.slice(5, 16)} ${r.detail}` }));

    const rec: DecisionRec = {
      id: `D${decisions.length + 1}`,
      eventId: e.id,
      ts: e.ts,
      subscriber: e.subscriber,
      agent: AGENTS.case.id,
      trigger,
      decision: res.output.decision,
      risk: res.output.risk,
      headline: res.output.headline,
      reasons: res.output.reasons,
      evidence: res.output.evidence.map((ev) => ({
        ref: ev.ref,
        source: refText.get(ev.ref)?.source ?? "unknown",
        text: `${ev.why}${refText.get(ev.ref) ? ` | ${refText.get(ev.ref)!.text}` : ""}`,
      })),
      plan: res.output.plan,
      sql: cand?.sql ?? [],
      retrievals,
      tokens: { input: res.usage.inputTokens, output: res.usage.outputTokens },
      promptTokens: approxTokens(CASE_SYSTEM + prompt),
      ms: res.ms,
      conversationId: conv,
    };

    // decision trace in Meko: the turn with its reasoning and plan
    await store!.logTurn({
      pack: "signals",
      conversationId: conv,
      agent: AGENTS.case.id,
      input: `${trigger}: ${e.id} ${e.detail}`,
      output: `${rec.decision} (risk ${rec.risk}): ${rec.headline}`,
      reasoning: rec.reasons.join(" ") + " Evidence: " + rec.evidence.map((x) => `${x.ref} ${x.text}`).join(" ; "),
      plan: rec.plan,
      metadata: { decision: rec.decision, risk: rec.risk, event: e.id, subscriber: e.subscriber },
      seed: `${runId}:${rec.id}`,
    });
    await store!.trackTokens({ pack: "signals", conversationId: conv, name: "case-agent", model: res.model, ...res.usage });

    if (rec.decision !== "ALLOW") {
      const md = incidentReport(rec, p.name, p.homeTown);
      const hash = await store!.putArtifact({ pack: "signals", conversationId: conv, agent: AGENTS.case.id, filename: `incident-${runId}-${rec.id}-${e.subscriber}.md`, markdown: md }).catch(() => undefined);
      rec.artifact = { filename: `incident-${rec.id}-${e.subscriber}.md`, contentHash: hash, markdown: md };
      // the decision itself becomes shared memory
      const w = store!
        .remember({
          pack: "signals",
          conversationId: conv,
          agent: AGENTS.case.id,
          text: `Case agent ${rec.decision} on wallet ${e.subscriber} at ${e.ts.slice(0, 16)} (${e.id}): ${rec.headline}`,
          metadata: { subscriber: e.subscriber, decision: rec.decision, event: e.id },
        })
        .then((ids) => {
          if (ids[0])
            decisionMemories.push({
              subscriber: e.subscriber,
              ts: e.ts,
              id: ids[0],
              text: `Case agent ${rec.decision} on wallet ${e.subscriber} at ${e.ts.slice(0, 16)} (${e.id}): ${rec.headline}`,
            });
        })
        .catch(() => undefined);
      pendingWrites.set(e.subscriber, Promise.all([pendingWrites.get(e.subscriber), w]));
    }
    return rec;
  }

  // ------------------------------------------------------------------ main loop
  let n = 0;
  for (const e of events) {
    n++;
    await runDueReviews(e.ts);
    await ingest(ledger, e);
    const item: TimelineItem = { eventId: e.id, ts: e.ts, subscriber: e.subscriber, channel: e.channel, type: e.type, detail: e.detail, amount: e.amount };
    const ws = await walletState(ledger, runId, e.subscriber);
    const state = (ws?.state ?? "open") as "open" | "step_up" | "blocked";
    item.walletState = state;

    // a held or frozen wallet stops money leaving
    if (isMoneyOut(e) && state !== "open") {
      item.outcome = "prevented";
      timeline.push(item);
      continue;
    }

    const agent = AGENTS[e.channel];
    const cand = await prefilter(ledger, runId, e, { sharedSignals: shared, agentId: agent.id });
    if (fixLog && cand?.exceptedHits?.length) {
      fixLog.suppressed.push({ eventId: e.id, ts: e.ts, subscriber: e.subscriber, victim: victims.has(e.subscriber), values: cand.exceptedHits.map((x) => `${x.kind} ${x.value}`) });
    }
    if (!cand) {
      if (isMoneyOut(e)) item.outcome = "executed";
      timeline.push(item);
      maybeVictimReport(e, item);
      continue;
    }

    // --- the channel sentinel looks at it
    item.handledBy = agent.id;
    const system = sentinelSystem(e.channel, o.mode, shared ? undefined : playbookText);
    const prompt = sentinelPrompt(e, cand);
    let decisionFromSentinel: { decision: Decision; reasons: string[] } | null = null;
    let sig: { severity: number; kind: string; summary: string; escalate: boolean };
    let usage;
    if (shared) {
      const r = await o.ask({ agent: agent.id, system, prompt, schema: SignalSchema });
      sig = r.output;
      usage = r.usage;
    } else {
      const r = await o.ask({ agent: agent.id, system, prompt, schema: IsolatedSignalSchema });
      sig = r.output;
      usage = r.usage;
      decisionFromSentinel = { decision: r.output.decision, reasons: r.output.reasons };
    }
    countLlm(usage);

    if (sig.severity >= SIGNAL_MIN) {
      const s: SignalRec = {
        id: `S${signals.length + 1}`,
        eventId: e.id,
        ts: e.ts,
        subscriber: e.subscriber,
        agent: agent.id,
        channel: e.channel,
        kind: sig.kind,
        severity: sig.severity,
        summary: sig.summary,
        tokens: { input: usage.inputTokens, output: usage.outputTokens },
      };
      signals.push(s);
      item.signalId = s.id;
      await ledger.query(
        "insert into risk_signals (run_id, ts, subscriber, agent, channel, event_id, kind, severity, summary) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [runId, e.ts, e.subscriber, agent.id, e.channel, e.id, sig.kind, sig.severity, sig.summary],
      );
      if (shared && store) {
        const conv = await caseConv(e.subscriber);
        const w = store
          .remember({
            pack: "signals",
            conversationId: conv,
            agent: agent.id,
            text: sig.summary,
            metadata: { subscriber: e.subscriber, channel: e.channel, kind: sig.kind, severity: sig.severity, event: e.id },
          })
          .then((ids) => {
            s.memoryId = ids[0];
          })
          .catch((err) => log(`  ! memory_add failed: ${String(err).slice(0, 160)}`));
        pendingWrites.set(e.subscriber, Promise.all([pendingWrites.get(e.subscriber), w]));
      }
    }

    // --- decide
    let rec: DecisionRec | null = null;
    if (shared) {
      const openCross = (await openSignals(ledger, runId, e.subscriber, e.ts)).filter((s) => s.channel !== "money" || s.severity >= ESCALATE_AT);
      const wantsCase =
        state !== "blocked" &&
        (sig.escalate || sig.severity >= ESCALATE_AT || (isMoneyOut(e) && openCross.length > 0 && sig.severity >= SIGNAL_MIN) || cand.indicatorHits.length > 0);
      if (wantsCase) {
        const trigger = cand.indicatorHits.length
          ? "touches confirmed attacker infrastructure"
          : sig.escalate || sig.severity >= ESCALATE_AT
            ? `${agent.name} escalated: ${sig.kind} (severity ${sig.severity})`
            : "money-out on a wallet with open risk signals";
        rec = await caseDecision(e, trigger, state);
      }
    } else if (decisionFromSentinel && (decisionFromSentinel.decision !== "ALLOW" || isMoneyOut(e))) {
      rec = {
        id: `D${decisions.length + 1}`,
        eventId: e.id,
        ts: e.ts,
        subscriber: e.subscriber,
        agent: agent.id,
        trigger: `${agent.name} on its own: ${sig.kind}`,
        decision: decisionFromSentinel.decision,
        risk: sig.severity,
        headline: sig.summary,
        reasons: decisionFromSentinel.reasons,
        evidence: [],
        plan: [],
        sql: cand.sql,
        retrievals: [],
        tokens: { input: usage.inputTokens, output: usage.outputTokens },
        promptTokens: approxTokens(system + prompt),
        ms: 0,
      };
    }

    if (rec) {
      decisions.push(rec);
      item.decisionId = rec.id;
      log(`${e.id} ${e.subscriber} ${e.type} → ${rec.agent} ${rec.decision} (${rec.risk}) ${rec.headline}`);
      if (rec.decision !== "ALLOW") {
        const newState = rec.decision === "BLOCK" ? "blocked" : state === "blocked" ? "blocked" : "step_up";
        await setWalletState(ledger, runId, e.subscriber, newState, e.ts, rec.id);
        item.walletState = newState;
        if (isMoneyOut(e)) item.outcome = "prevented";
        if (shared && needsReview(e.subscriber, e.ts) && !reviews.some((r) => r.subscriber === e.subscriber)) {
          reviews.push({ due: addMinutes(e.ts, analystDelay), subscriber: e.subscriber, trigger: "after_decision" });
        }
      }
    }
    if (isMoneyOut(e) && !item.outcome) item.outcome = "executed";
    timeline.push(item);
    maybeVictimReport(e, item);
    if (n % 100 === 0) log(`… ${n}/${events.length} events`);
  }

  function maybeVictimReport(e: WalletEvent, item: TimelineItem) {
    // A victim whose money left notices and reports it; the analyst confirms, and the team learns afterwards.
    if (!shared || item.outcome !== "executed" || !victims.has(e.subscriber)) return;
    const c = o.answerKey.cases.find((x) => x.subscriber === e.subscriber && x.kind === "attack");
    if (!c?.attackerMoneyEventIds?.includes(e.id)) return;
    if (!needsReview(e.subscriber, e.ts) || reviews.some((r) => r.subscriber === e.subscriber)) return;
    reviews.push({ due: addMinutes(e.ts, victimDelay), subscriber: e.subscriber, trigger: "victim_report" });
  }

  await runDueReviews("9999");
  for (const p of pendingWrites.values()) await p;

  // attach learnings to the timeline for the replay
  for (const l of learnings) {
    const at = timeline.find((t) => t.ts >= l.ts);
    if (at && !at.learningId) at.learningId = l.id;
  }

  const bundle: RunBundle = {
    id: runId,
    mode: o.mode,
    label: o.label,
    startedAt,
    finishedAt: new Date().toISOString(),
    model: modelLabel(),
    contextStore: shared ? store!.kind : "none",
    ledger: ledger.kind,
    datapacks: shared ? store!.datapackIds : undefined,
    window: { from: events[0]?.ts ?? "", to: events[events.length - 1]?.ts ?? "" },
    eventsProcessed: events.length,
    timeline,
    signals,
    decisions,
    learnings,
    mekoCalls: o.mekoCalls ?? [],
    llm,
  };
  if (fixLog) bundle.clearanceFix = fixLog;
  if (shared && store?.gaps) bundle.contextGaps = await store.gaps().catch(() => undefined);
  bundle.score = scoreRun(bundle, o.answerKey, o.dataset);
  return bundle;
}

function incidentReport(d: DecisionRec, name: string, home: string) {
  return `# Incident ${d.id}: ${d.decision} on wallet ${d.subscriber}

*Kumbuka case agent · ${d.ts} · synthetic data*

**Subscriber:** ${name}, home town ${home}
**Triggered by:** ${d.trigger} (${d.eventId})
**Decision:** ${d.decision}, risk ${d.risk}/100

## Why
${d.reasons.map((r) => `- ${r}`).join("\n")}

## Evidence
${d.evidence.map((e) => `- **${e.ref}** (${e.source}): ${e.text}`).join("\n")}

## Next steps
${d.plan.map((p, i) => `${i + 1}. ${p}`).join("\n")}
`;
}
