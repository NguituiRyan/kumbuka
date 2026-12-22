import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseStrip, StripLegend } from "@/components/case-strip";
import { MemoryChain, memoryChains } from "@/components/memory-chain";
import { DecisionTrace, LearningCard } from "@/components/trace";
import { ChannelTag, DecisionChip, kes, Outcome, Panel, when } from "@/components/ui";
import type { CaseRunView, StepView } from "@/lib/runs";
import { answerKey, caseById, caseRunView, caseSteps, runs, subscriberName } from "@/lib/runs";

export function generateStaticParams() {
  return answerKey().cases.map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: PageProps<"/cases/[id]">): Promise<Metadata> {
  const { id } = await params;
  const c = caseById(id);
  return { title: c ? `${c.id}: ${c.title}` : "Case" };
}

export default async function CasePage({ params }: PageProps<"/cases/[id]">) {
  const { id } = await params;
  const c = caseById(id);
  if (!c) notFound();
  const { shared, isolated } = runs();
  const sv = shared ? caseRunView(c, shared) : undefined;
  const iv = isolated ? caseRunView(c, isolated) : undefined;
  const sub = subscriberName(c.subscriber);
  const steps = sv?.steps ?? iv?.steps ?? caseSteps(c);
  const all = answerKey().cases;
  const idx = all.findIndex((x) => x.id === c.id);
  const prev = all[idx - 1];
  const next = all[idx + 1];
  const chain = sv && shared ? memoryChains(sv.decisions, shared.learnings)[0] : undefined;
  const outcome =
    c.kind === "attack"
      ? sv?.score?.stoppedBeforeLoss
        ? "No money left the wallet."
        : `${kes(sv?.score?.kesLost ?? 0)} lost.`
      : sv?.score?.falseBlock
        ? "A genuine customer was blocked."
        : "The genuine customer was not blocked.";

  return (
    <div className="space-y-12">
      <div>
        <Link href="/cases" className="text-sm text-muted hover:text-text">
          ← All cases
        </Link>
        <p className="mt-4 text-xs font-medium uppercase tracking-[0.14em] text-accent">
          {c.kind === "attack" ? "Planted attack" : "Genuine customer (look-alike)"} · {c.id}
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{c.title}</h1>
        <p className="mt-3 max-w-3xl text-muted">{c.modusOperandi}</p>
        <p className="mt-2 text-sm text-faint">
          Wallet {c.subscriber}
          {sub ? ` · ${sub.name}, ${sub.segment}, home ${sub.homeTown} (synthetic)` : ""}
          {c.lossAmount ? ` · ${kes(c.lossAmount)} at stake` : ""}
        </p>
      </div>

      {/* ---------- outcome in each mode ---------- */}
      <section className="grid gap-3 md:grid-cols-2">
        {[sv, iv].map((v, k) =>
          v ? (
            <Panel key={v.mode} className={`p-4 ${v.mode === "shared" ? "ring-1 ring-accent/40" : ""}`}>
              <p className={`text-xs font-medium uppercase tracking-[0.12em] ${v.mode === "shared" ? "text-accent" : "text-faint"}`}>
                {v.mode === "shared" ? "Kumbuka (shared memory)" : "Isolated agents"}
              </p>
              <div className="mt-2">
                <Outcome kind={c.kind} stopped={v.score?.stoppedBeforeLoss} lost={v.score?.kesLost} falseBlock={v.score?.falseBlock} />
              </div>
              <p className="mt-1 text-sm text-muted">{actedLine(v)}</p>
              <div className="mt-3">
                <CaseStrip steps={v.steps} actedAt={v.score?.firstAction?.stepIndex} />
              </div>
            </Panel>
          ) : (
            <Panel key={k} className="p-4 text-sm text-faint">
              No {k === 0 ? "shared-memory" : "isolated"} run published yet.
            </Panel>
          ),
        )}
      </section>
      {(sv || iv) && <StripLegend />}

      {/* ---------- steps ---------- */}
      <section>
        <h2 className="mb-3 text-xl font-semibold">Step by step</h2>
        <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
          {steps.map((s, i) => (
            <li key={s.event.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[3rem_1fr_15rem]">
              <p className="font-mono text-xs text-faint">#{s.index}</p>
              <div>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-faint">
                  <ChannelTag channel={s.event.channel} />
                  <span>{when(s.event.ts)}</span>
                  <span>{s.event.town}</span>
                  <span className="font-mono">{s.event.id}</span>
                </p>
                <p className="mt-1 text-sm text-text">
                  {s.event.detail}
                  {s.isLoss && <span className="ml-2 text-xs text-money">attacker money step</span>}
                </p>
              </div>
              <div className="space-y-1 text-xs">
                <StepResult label="Shared" step={sv?.steps[i]} acted={sv?.score?.firstAction?.stepIndex} />
                <StepResult label="Isolated" step={iv?.steps[i]} acted={iv?.score?.firstAction?.stepIndex} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- memory chain ---------- */}
      {chain && (
        <section id="memory-chain">
          <h2 className="mb-1 text-xl font-semibold">Memory chain: one agent&apos;s lesson, another agent&apos;s decision</h2>
          <p className="mb-3 text-sm text-muted">
            In the published shared run. Every id here is in the run file and in Meko.
          </p>
          <MemoryChain link={chain} isolated={iv?.decisions ?? []} outcome={outcome} />
        </section>
      )}

      {/* ---------- memory recalled ---------- */}
      {sv && sv.recalled.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl font-semibold">What Kumbuka remembered</h2>
          <p className="mb-3 text-sm text-muted">
            Lessons from earlier cases that this case&apos;s decisions pulled out of Meko. The isolated agents have no such memory.
          </p>
          <div className="space-y-3">
            {sv.recalled.map((r) => (
              <div key={r.learning.id}>
                <p className="mb-1 text-xs text-faint">
                  Recalled by decision {r.decisionId} · learned from{" "}
                  <CaseLink subscriber={r.learning.subscriber} />
                </p>
                <LearningCard l={r.learning} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---------- decision traces ---------- */}
      {sv && (
        <section>
          <h2 className="mb-1 text-xl font-semibold">Decision traces · shared memory</h2>
          <p className="mb-3 text-sm text-muted">
            Every decision on this wallet, with the ledger facts, the Meko searches, the evidence and the incident report.
          </p>
          {sv.decisions.length ? (
            <div className="space-y-2">
              {sv.decisions.map((d, i) => (
                <DecisionTrace key={d.id} d={d} open={i === 0} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-faint">No decision was made on this wallet.</p>
          )}
        </section>
      )}

      {iv && (
        <section>
          <h2 className="mb-1 text-xl font-semibold">Decisions · isolated agents</h2>
          <p className="mb-3 text-sm text-muted">
            Each sentinel decides alone from its own channel, with the playbooks pasted into its prompt. Shown: every step-up or
            block on this wallet, and any step of this {c.kind === "attack" ? "attack" : "case"} a sentinel looked at and allowed.
          </p>
          {iv.decisions.filter((d) => d.decision !== "ALLOW" || c.eventIds.includes(d.eventId)).length ? (
            <div className="space-y-2">
              {iv.decisions
                .filter((d) => d.decision !== "ALLOW" || c.eventIds.includes(d.eventId))
                .map((d) => (
                  <DecisionTrace key={d.id} d={d} />
                ))}
            </div>
          ) : (
            <p className="text-sm text-faint">No isolated agent stepped in on this wallet.</p>
          )}
        </section>
      )}

      {/* ---------- learnings ---------- */}
      {sv && sv.learnings.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl font-semibold">What Kumbuka learned from this case</h2>
          <p className="mb-3 text-sm text-muted">Written by the learning agent after review and promoted to Meko&apos;s Collective Memory.</p>
          <div className="space-y-3">
            {sv.learnings.map((l) => (
              <LearningCard key={l.id} l={l} />
            ))}
          </div>
        </section>
      )}

      <nav className="flex justify-between border-t border-line pt-6 text-sm">
        {prev ? (
          <Link href={`/cases/${prev.id}`} className="text-muted hover:text-text">
            ← {prev.id} {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/cases/${next.id}`} className="text-right text-muted hover:text-text">
            {next.id} {next.title} →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}

function actedLine(v: CaseRunView) {
  const s = v.score;
  if (!s) return "";
  if (!s.firstAction) return "No action was taken on this wallet.";
  const first = `First action at step ${s.firstAction.stepIndex}: ${s.firstAction.decision === "STEP_UP" ? "step-up" : s.firstAction.decision.toLowerCase()}`;
  if (s.kind === "benign") return first;
  return s.stepsEarly ? `${first}, ${s.stepsEarly} steps before the first loss.` : `${first}.`;
}

function StepResult({ label, step, acted }: { label: string; step?: StepView; acted?: number }) {
  if (!step) return null;
  const bits: React.ReactNode[] = [];
  if (acted === step.index && step.decision) bits.push(<DecisionChip key="d" decision={step.decision.decision} />);
  if (step.isLoss && step.outcome === "prevented") bits.push(<span key="p" className="text-good">✓ prevented</span>);
  if (step.isLoss && step.outcome === "executed") bits.push(<span key="e" className="text-[#ff8b8b]">✕ money left</span>);
  if (!bits.length && step.walletState && step.walletState !== "open")
    bits.push(<span key="w" className="text-faint">wallet {step.walletState === "step_up" ? "on step-up" : "blocked"}</span>);
  return (
    <p className="flex flex-wrap items-center gap-2">
      <span className="w-14 text-faint">{label}</span>
      {bits.length ? bits : <span className="text-faint">–</span>}
    </p>
  );
}

function CaseLink({ subscriber }: { subscriber: string }) {
  const c = answerKey().cases.find((x) => x.subscriber === subscriber);
  if (!c) return <span>wallet {subscriber}</span>;
  return (
    <Link href={`/cases/${c.id}`} className="text-accent underline underline-offset-2">
      {c.id} ({c.title})
    </Link>
  );
}
