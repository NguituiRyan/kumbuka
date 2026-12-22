import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import { CaseStrip } from "@/components/case-strip";
import { kes, Outcome } from "@/components/ui";
import { adaptive } from "@/lib/adaptive";
import { allRuns, answerKey, caseRunView, dataset, recalledLearnings, returningCrewBlocks, runs } from "@/lib/runs";

export const metadata: Metadata = { title: "Deck" };

const SITE = process.env.KUMBUKA_SITE_URL;
const REPO = process.env.KUMBUKA_REPO_URL;
const TOTAL = 12;

/** Meko's own web UI after the published run (scripts/capture-meko.mts), if captured. */
function mekoShots(): { name: string; title: string; caption: string; width: number; height: number }[] {
  const file = path.join(process.cwd(), "public", "meko", "shots.json");
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).shots : [];
}

/**
 * The submission deck. Twelve 16:9 slides; the results slides read the published runs, so the deck can never
 * disagree with the site. Export to PDF with `npm run deck:pdf` (headless Edge prints one slide per page).
 */
export default function Deck() {
  const { shared, isolated } = runs();
  const ds = dataset();
  const cases = answerKey().cases;
  const attacks = cases.filter((c) => c.kind === "attack");
  const atRisk = attacks.reduce((n, c) => n + (c.lossAmount ?? 0), 0);

  // The memory story: an attack the shared run stopped by recalling an earlier case. Prefer the one the isolated agents
  // lost the most money on (where memory made the difference); else the first one stopped by recall.
  const recalledStops = shared
    ? attacks
        .map((c) => ({ c, v: caseRunView(c, shared), alone: isolated?.score?.cases.find((s) => s.caseId === c.id) }))
        .filter(({ v }) => v.score?.stoppedBeforeLoss && v.recalled.length > 0)
    : [];
  const story =
    [...recalledStops].filter((x) => (x.alone?.kesLost ?? 0) > 0).sort((a, b) => (b.alone?.kesLost ?? 0) - (a.alone?.kesLost ?? 0))[0] ??
    recalledStops[0];
  const recalledFrom = story ? cases.find((c) => c.subscriber === story.v.recalled[0].learning.subscriber) : undefined;
  const storyDecision = story && shared ? shared.decisions.find((d) => d.id === story.v.score?.firstAction?.decisionId) : undefined;
  const aloneDecision = story && isolated ? isolated.decisions.find((d) => d.id === story.alone?.firstAction?.decisionId) : undefined;
  const recalls = shared ? shared.decisions.filter((d) => recalledLearnings(shared, d).length > 0).length : 0;
  const every = allRuns();
  const total = (bs: typeof every.shared) => ({
    stopped: bs.reduce((n, b) => n + (b.score?.stoppedBeforeLoss ?? 0), 0),
    attacks: bs.reduce((n, b) => n + (b.score?.attacks ?? 0), 0),
    lost: bs.reduce((n, b) => n + (b.score?.kesLost ?? 0), 0),
    blocked: bs.reduce((n, b) => n + (b.score?.genuineWalletsBlocked ?? 0), 0),
    asked: bs.reduce((n, b) => n + (b.score?.genuineWalletsSteppedUp ?? 0), 0),
    crews: bs.filter((b) => b.score).reduce((n, b) => n + returningCrewBlocks(b).blocked, 0),
    crewsOf: bs.filter((b) => b.score).reduce((n, b) => n + returningCrewBlocks(b).of, 0),
  });
  const shots = mekoShots();
  const pick = (name: string) => shots.find((s) => s.name === name);

  return (
    <div className="space-y-6 pb-10 print:space-y-0 print:pb-0">
      <p className="text-sm text-muted print:hidden">
        Submission deck · {shared || isolated ? "results from the published runs" : "no run published yet, so the results slides say so"} ·
        export with <code className="font-mono text-xs">npm run deck:pdf</code>
      </p>

      <Slide n={1}>
        <div className="flex h-full flex-col justify-between">
          <p className="text-sm font-medium uppercase tracking-[0.16em] text-accent">ContextCon · Challenge 3: Remember the attacker</p>
          <div>
            <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight wide:text-7xl">Kumbuka</h1>
            <p className="mt-4 max-w-3xl text-2xl text-muted wide:text-3xl">
              Fraud agents that <span className="text-accent">remember</span> the attacker.
            </p>
          </div>
          <p className="text-sm text-faint">
            Ryan Nguitui · Rytrix, Nairobi · built on Meko and Claude
            {SITE ? ` · ${SITE.replace(/^https?:\/\//, "")}` : ""}
          </p>
        </div>
      </Slide>

      <Slide n={2} kicker="The problem" title="A SIM-swap takeover crosses four channels in under an hour">
        <div className="grid gap-4 wide:grid-cols-4">
          {[
            ["SIM", "#338ced", "SIM replaced at a Nairobi dealer shop; the customer lives in Nyeri. “Lost phone.” ID number only."],
            ["Care", "#00a888", "Under 30 minutes later: PIN reset through customer care. Verification passed."],
            ["Device", "#e76624", "First login from a phone this wallet has never used."],
            ["Money", "#d28e05", "Overdraft drawn, fanned out to new numbers, cashed out at an agent."],
          ].map(([c, color, t]) => (
            <div key={c} className="rounded-xl border border-line bg-panel-2 p-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <span className="inline-block size-2.5 rounded-full" style={{ background: color }} />
                {c}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-4xl text-lg text-muted">
          Each channel&apos;s fraud check sees one harmless-looking step. About <strong className="text-text">KES 491.6 million</strong>{" "}
          was lost to SIM-swap fraud in Kenya in 2025, up 327% (INTERPOL African Cyberthreat Assessment 2026).
        </p>
      </Slide>

      <Slide n={3} kicker="The insight" title="The attack is only visible across channels, and across cases">
        <div className="grid gap-6 wide:grid-cols-2">
          <Point title="Across channels">
            The care agent should know the SIM was swapped half an hour ago. The money agent should know both. That needs a memory
            the agents share while a case is open.
          </Point>
          <Point title="Across cases">
            Crews reuse the same dealer shop, the same phone and the same mule numbers. Once one case is confirmed, the next case
            should recognise that store and that phone. That needs memory that learns.
          </Point>
        </div>
      </Slide>

      <Slide n={4} kicker="What we built" title="Four sentinels, a case agent and a learning agent, sharing one memory">
        <Flow />
      </Slide>

      <Slide n={5} kicker="Use of Meko" title="Every part of the context, used for a reason">
        <div className="grid gap-x-8 gap-y-3 text-sm wide:grid-cols-2">
          {[
            ["Conversations", "each case is a conversation; each decision a turn"],
            ["Memory", "sentinels write signals to kumbuka-signals; the case agent searches it"],
            ["Learning", "confirmed patterns promoted to Collective Memory; Context Gaps reviewed by the analyst after each run"],
            ["Knowledge", "fraud playbooks in the patterns knowledge base"],
            ["Artifacts", "an incident report for every step-up or block"],
            ["Decision tracing", "each decision a trace in Meko: search, memories seen, action, reasoning"],
            ["Postgres in the context", "ledger facts by SQL: devices, home town, indicators"],
            ["Sharing", "the four sentinels and the learning agent write to two datapacks, the case agent reads them; the baseline gets none of it"],
          ].map(([a, b]) => (
            <p key={a} className="border-l-2 border-accent/50 pl-3">
              <span className="font-medium text-text">{a}</span>
              <span className="block text-muted">{b}</span>
            </p>
          ))}
        </div>
      </Slide>

      <Slide n={6} kicker="Test 1" title="Same events, same model, same channel agents. Kumbuka adds the memory.">
        <div className="grid gap-4 wide:grid-cols-3">
          <Fact big={ds.events.length.toLocaleString()} label={`events from ${ds.subscribers.length} synthetic wallets over 14 days`} />
          <Fact big={`${attacks.length} attacks`} label={`${kes(atRisk)} at stake; crews reuse stores, phones and numbers`} />
          <Fact big={`${cases.length - attacks.length} look-alikes`} label="genuine customers whose activity looks like fraud" />
        </div>
        <p className="mt-6 max-w-4xl text-muted">
          <span className="text-text">Isolated:</span> each sentinel decides alone, with the playbooks in its prompt.{" "}
          <span className="text-text">Shared:</span> sentinels write signals to Meko and the Postgres ledger, a case agent
          decides from Meko search, and confirmed cases are learned. Scored against an answer key the agents never see.
        </p>
      </Slide>

      <Slide n={7} kicker="Test 1 results" title={shared || isolated ? "Shared memory against agents working alone" : "Results"}>
        {shared || isolated ? (
          <div className="grid gap-4 wide:grid-cols-2">
            {[shared, isolated].map((r, i) =>
              r?.score ? (
                <div key={r.id} className={`rounded-xl border p-5 ${i === 0 ? "border-accent/50 bg-accent/5" : "border-line bg-panel-2"}`}>
                  <p className={`text-sm font-medium ${i === 0 ? "text-accent" : "text-muted"}`}>{i === 0 ? "Kumbuka (shared memory)" : "Isolated agents"}</p>
                  <p className="mt-3 text-4xl font-semibold tabular-nums">
                    {r.score.stoppedBeforeLoss} <span className="text-xl text-muted">of {r.score.attacks} attacks stopped before any loss</span>
                  </p>
                  <ul className="mt-4 space-y-1.5 text-sm text-muted">
                    <li>{kes(r.score.kesProtected)} protected · {kes(r.score.kesLost)} lost</li>
                    <li>{r.score.avgStepsEarly != null ? `${r.score.avgStepsEarly.toFixed(1)} steps ahead of the first loss on average` : "no attack stopped early"}</li>
                    <li>
                      {returningCrewBlocks(r).blocked} of {returningCrewBlocks(r).of} returning crews blocked outright
                      {returningCrewBlocks(r).meanRisk != null ? ` (mean risk ${returningCrewBlocks(r).meanRisk})` : ""}
                    </li>
                    <li>
                      {r.score.genuineWalletsBlocked} genuine {r.score.genuineWalletsBlocked === 1 ? "customer" : "customers"} blocked,{" "}
                      {r.score.genuineWalletsSteppedUp} asked to verify
                    </li>
                    <li>
                      ${r.llm.costUsd.toFixed(r.llm.costUsd < 0.1 ? 3 : 2)} of model calls for the whole run
                      {i === 0 ? ` · Meko returned an earlier case to ${recalls} decisions` : ""}
                    </li>
                  </ul>
                </div>
              ) : (
                <div key={i} className="rounded-xl border border-line p-5 text-muted">Run not published.</div>
              ),
            )}
            {every.shared.length > 1 && every.isolated.length > 1 && (
              <p className="text-sm text-muted wide:col-span-2">
                Run {every.shared.length} times each, both stopped every attack ({total(every.shared).stopped} of{" "}
                {total(every.shared).attacks}, {total(every.shared).lost + total(every.isolated).lost === 0 ? "nothing lost" : `${kes(total(every.shared).lost)} lost with shared memory, ${kes(total(every.isolated).lost)} alone`}). Returning crews blocked outright:{" "}
                <span className="text-text">
                  {total(every.shared).crews} of {total(every.shared).crewsOf}
                </span>{" "}
                with shared memory, {total(every.isolated).crews} of {total(every.isolated).crewsOf} alone. Genuine customers blocked{" "}
                {total(every.shared).blocked} against {total(every.isolated).blocked}; asked to verify {total(every.shared).asked} against{" "}
                {total(every.isolated).asked}.
              </p>
            )}
          </div>
        ) : (
          <p className="max-w-3xl text-xl text-muted">
            The comparison runs need a Claude key and Meko (open source, run locally). This slide fills itself from the published run bundles.
          </p>
        )}
      </Slide>

      <Test2Slide />

      <Slide n={9} kicker="Memory at work" title={story ? `${story.c.id}: ${story.c.title}` : "How one case teaches the next"}>
        {story && recalledFrom ? (
          <div className="space-y-5">
            <p className="max-w-4xl text-lg text-muted">
              Earlier, <span className="text-text">{recalledFrom.id}</span> ({recalledFrom.title}) was confirmed. The learning agent
              promoted what it saw to Collective Memory:
            </p>
            <blockquote className="max-w-4xl border-l-2 border-accent pl-4 text-sm text-muted">
              {story.v.recalled[0].learning.text.slice(0, 320)}
              {story.v.recalled[0].learning.text.length > 320 ? "…" : ""}
            </blockquote>
            <div className="flex flex-wrap items-center gap-6">
              <CaseStrip steps={story.v.steps} actedAt={story.v.score?.firstAction?.stepIndex} />
              <div>
                <Outcome kind="attack" stopped={story.v.score?.stoppedBeforeLoss} lost={story.v.score?.kesLost} />
                <p className="text-sm text-muted">
                  Kumbuka:{" "}
                  <span className="text-text">
                    {storyDecision ? `${storyDecision.decision} (risk ${storyDecision.risk})` : "acted"}
                  </span>{" "}
                  at step {story.v.score?.firstAction?.stepIndex}, {story.v.score?.stepsEarly} steps before the first loss
                </p>
                {story.alone ? (
                  <p className="mt-2 text-sm text-muted">
                    Agents working alone:{" "}
                    <span className="text-text">
                      {aloneDecision ? `${aloneDecision.decision} (risk ${aloneDecision.risk})` : "no action"}
                    </span>
                    {story.alone.firstAction ? ` at step ${story.alone.firstAction.stepIndex}` : ""}
                    {story.alone.stoppedBeforeLoss ? ", nothing lost" : `, ${kes(story.alone.kesLost)} lost`}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <p className="max-w-4xl text-xl text-muted">
            A1 is a classic SIM-swap takeover. A2 to A10 reuse its store, its phone or its timing. The case pages show, for each
            attack, which earlier case Kumbuka recalled and the decision it made.
          </p>
        )}
      </Slide>

      <Slide n={10} kicker="Inside Meko" title="The same run, as Meko recorded it">
        {pick("trace") && pick("gaps") ? (
          <div className="grid gap-4 wide:grid-cols-2">
            {[pick("trace")!, pick("gaps")!].map((s) => (
              <figure key={s.name} className="overflow-hidden rounded-xl border border-line bg-panel-2">
                <div className="max-h-[17rem] overflow-hidden">
                  <Image src={`/meko/${s.name}.png`} alt={`Meko web UI: ${s.title}`} width={s.width} height={s.height} sizes="50vw" className="h-auto w-full" />
                </div>
                <figcaption className="border-t border-line p-3 text-sm">
                  <span className="font-medium text-text">{s.title}.</span> <span className="text-muted">{s.caption}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <p className="max-w-4xl text-xl text-muted">
            Every case is a Meko conversation with a decision trace; lessons sit in Collective Memory; incident reports are artifacts;
            the analyst reviews Meko&apos;s Context Gaps after each run.
          </p>
        )}
      </Slide>

      <Slide n={11} kicker="Impact" title="Who uses this, and what it costs">
        <div className="grid gap-6 wide:grid-cols-3">
          <Point title="Mobile-money fraud teams">
            Mobile-money operators already see all four channels. Kumbuka is the shared memory between their existing checks, not
            a replacement for them.
          </Point>
          <Point title="Analysts">
            Every step-up or block comes with an incident report and a trace of what was recalled and why, so a case can be
            reviewed in two minutes.
          </Point>
          <Point title="Cheap enough to run on every event">
            A SQL pre-filter keeps most events away from the model; the rest go to Claude Haiku 5.5.
            {shared ? ` The whole 14-day run cost $${shared.llm.costUsd.toFixed(2)} in model calls.` : ""}
          </Point>
        </div>
      </Slide>

      <Slide n={12} kicker="Thank you" title="Kumbuka: remember the attacker">
        <div className="space-y-3 text-lg text-muted">
          {SITE && <p>Live demo: <span className="text-text">{SITE}</span></p>}
          {REPO && <p>Code: <span className="text-text">{REPO}</span></p>}
          <p>
            Limits, stated plainly: synthetic data, a simulated analyst, crews we designed, three runs per mode. The method and
            Test 2 pages say what this does not prove.
          </p>
          <p className="pt-6 text-sm text-faint">
            Ryan Nguitui · Built by Rytrix (rytrix.co.ke) · ContextCon: Remember Everything, YugabyteDB
          </p>
        </div>
      </Slide>
    </div>
  );
}

/** Test 2 (pre-registered): crews that dodge the playbooks. Reads public/runs/adaptive/summary.json like /adaptive does. */
function Test2Slide() {
  const t2 = adaptive();
  if (!t2) {
    return (
      <Slide n={8} kicker="Test 2" title="Crews that dodge the playbooks">
        <p className="max-w-3xl text-xl text-muted">Test 2 runs are in progress. This slide fills itself from their summary.</p>
      </Slide>
    );
  }
  const s = t2.summary;
  const S = s.totals.shared;
  const I = s.totals.isolated;
  const bl = s.blocklist;
  const blAttacks = bl.cases.filter((c) => c.group === "returning" || c.group === "new-crew");
  const blTouch = bl.cases.filter((c) => c.group === "touch");
  return (
    <Slide n={8} kicker="Test 2 · pre-registered" title="When the crews dodge the playbooks, the agents rebuild the blocklist themselves">
      <div className="grid gap-4 wide:grid-cols-3">
        <div className="rounded-xl border border-accent/50 bg-accent/5 p-5">
          <p className="text-sm font-medium text-accent">Kumbuka (shared memory) · {S.runs} runs</p>
          <p className="mt-3 text-4xl font-semibold tabular-nums">
            {S.p2Stopped} <span className="text-xl text-muted">of {S.p2Attacks} stopped</span>
          </p>
          <ul className="mt-4 space-y-1.5 text-sm text-muted">
            <li>{kes(S.p2KesLost)} lost of {kes(S.p2KesAtRisk)}</li>
            <li>
              Returning crews {S.returningStopped} of {S.returning}, all via shops, phones and numbers learned from confirmed
              cases
            </li>
            <li>
              New crews that reuse nothing: {S.newCrewStopped} of {S.newCrew}, from signals shared across channels (which also
              held {S.mimicHurt} of {S.mimic} look-alikes)
            </li>
          </ul>
        </div>
        <div className="rounded-xl border border-line bg-panel-2 p-5">
          <p className="text-sm font-medium text-muted">Isolated agents · {I.runs} runs</p>
          <p className="mt-3 text-4xl font-semibold tabular-nums">
            {I.p2Stopped} <span className="text-xl text-muted">of {I.p2Attacks} stopped</span>
          </p>
          <ul className="mt-4 space-y-1.5 text-sm text-muted">
            <li>{kes(I.p2KesLost)} lost of {kes(I.p2KesAtRisk)}</li>
            <li>A floor by construction: every dodge sits just past a threshold they check (we predicted 0–1)</li>
          </ul>
        </div>
        <div className="rounded-xl border border-line bg-panel-2 p-5">
          <p className="text-sm font-medium text-muted">Hand-kept blocklist · no model, same every run</p>
          <p className="mt-3 text-4xl font-semibold tabular-nums">
            {bl.stopped} <span className="text-xl text-muted">of {blAttacks.length} flagged in time</span>
          </p>
          <ul className="mt-4 space-y-1.5 text-sm text-muted">
            <li>Every shop, phone and mule number from the first two weeks&apos; attacks</li>
            <li>Catches the returning crews; nothing to match on a new crew</li>
          </ul>
        </div>
      </div>
      <p className="mt-6 max-w-5xl text-sm leading-relaxed text-muted">
        <span className="text-text">The cost is a blocklist&apos;s cost:</span> genuine customers who used a crew&apos;s shop,
        phone or number were blocked {S.touchBlocked} of {S.touch} times with shared memory, {I.touchBlocked} alone (the
        blocklist flags {bl.touchFlagged} of {blTouch.length}); look-alikes held {S.mimicHurt} of {S.mimic} against{" "}
        {I.mimicHurt}. Design, data and scoring committed before any scored run (b5eecb6). Synthetic crews we designed
        knowing the playbooks; the agents alone get no memory of their own, so this shows learning, not sharing alone.
      </p>
    </Slide>
  );
}

function Slide({ n, kicker, title, children }: { n: number; kicker?: string; title?: string; children: ReactNode }) {
  return (
    <section className="slide relative flex flex-col overflow-hidden rounded-2xl border border-line bg-panel p-6 wide:aspect-video wide:p-12">
      {kicker && <p className="text-xs font-medium uppercase tracking-[0.16em] text-accent">{kicker}</p>}
      {title && <h2 className="mb-6 mt-2 max-w-5xl text-2xl font-semibold leading-tight tracking-tight wide:mb-8 wide:text-4xl">{title}</h2>}
      <div className="flex-1">{children}</div>
      <span className="absolute bottom-4 right-6 font-mono text-xs text-faint">
        {n}/{TOTAL}
      </span>
      {/* A deck built from stand-in runs says so on every slide, on screen and in the PDF. */}
      {runs().standIn && (
        <span className="absolute right-6 top-4 rounded border border-warning/60 px-2 py-0.5 text-xs font-medium text-warning">
          ⚠ WIRING TEST, NOT RESULTS
        </span>
      )}
    </section>
  );
}

function Point({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-lg font-medium text-text">{title}</p>
      <p className="mt-2 leading-relaxed text-muted">{children}</p>
    </div>
  );
}

function Fact({ big, label }: { big: string; label: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel-2 p-5">
      <p className="text-3xl font-semibold tabular-nums wide:text-4xl">{big}</p>
      <p className="mt-2 text-sm text-muted">{label}</p>
    </div>
  );
}

/** The architecture as boxes and arrows, in plain HTML so it prints crisply. */
function Flow() {
  const box = "rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm";
  return (
    <div className="grid items-center gap-3 text-center wide:grid-cols-[1fr_auto_1.1fr_auto_1fr]">
      <div className="space-y-2">
        {[
          ["SIM sentinel", "#338ced"],
          ["Device sentinel", "#e76624"],
          ["Care sentinel", "#00a888"],
          ["Money sentinel", "#d28e05"],
        ].map(([t, c]) => (
          <p key={t} className={box} style={{ borderLeft: `3px solid ${c}` }}>
            {t}
          </p>
        ))}
        <p className="text-xs text-faint">SQL facts from the Postgres ledger</p>
      </div>
      <p className="text-2xl text-faint">→</p>
      <div className="space-y-2">
        <p className="rounded-lg border border-accent/60 bg-accent/10 px-3 py-3 text-sm">
          <span className="font-medium text-accent">Meko</span>
          <span className="mt-1 block text-xs text-muted">kumbuka-signals: shared signals, case conversations, traces, reports</span>
          <span className="mt-1 block text-xs text-muted">kumbuka-patterns: Collective Memory, playbooks</span>
        </p>
        <p className="text-xs text-faint">↑ learning agent promotes confirmed patterns, writes indicators to SQL</p>
      </div>
      <p className="text-2xl text-faint">→</p>
      <div className="space-y-2">
        <p className={box}>Case agent</p>
        <p className="text-sm">
          <span className="text-muted">Allow · </span>
          <span className="text-warning">Step-up</span>
          <span className="text-muted"> · </span>
          <span className="text-[#ff8b8b]">Block</span>
        </p>
        <p className={box}>Analyst confirms → learning agent</p>
      </div>
    </div>
  );
}
