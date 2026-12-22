import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { LearningCard } from "@/components/trace";
import { NoRuns, Panel, SectionTitle, when } from "@/components/ui";
import { answerKey, runs } from "@/lib/runs";
import type { TaughtGap } from "@/lib/engine/bundle";

export const metadata: Metadata = { title: "Memory" };

const PLAYBOOKS = fs
  .readdirSync(path.join(process.cwd(), "knowledge"))
  .filter((f) => f.endsWith(".md"))
  .map((f) => {
    const text = fs.readFileSync(path.join(process.cwd(), "knowledge", f), "utf8");
    return { file: f, title: (text.match(/^#\s+(.+)$/m)?.[1] ?? f).trim() };
  });

export default function MemoryPage() {
  const { shared } = runs();
  const caseOf = (sub: string) => answerKey().cases.find((c) => c.subscriber === sub);

  const indicators = shared
    ? shared.learnings.flatMap((l) => l.indicators.map((x) => ({ ...x, learning: l })))
    : [];
  const byTool = new Map<string, { n: number; ms: number; failed: number }>();
  for (const c of shared?.mekoCalls ?? []) {
    const t = byTool.get(c.tool) ?? { n: 0, ms: 0, failed: 0 };
    t.n++;
    t.ms += c.ms;
    if (!c.ok) t.failed++;
    byTool.set(c.tool, t);
  }
  const signalsByAgent = new Map<string, number>();
  for (const s of shared?.signals ?? []) signalsByAgent.set(s.agent, (signalsByAgent.get(s.agent) ?? 0) + 1);

  return (
    <div className="space-y-16">
      <SectionTitle kicker="Memory" title="What Kumbuka knows, and where it keeps it">
        Two Meko datapacks. <strong className="font-medium text-text">kumbuka-signals</strong> holds what the agents notice
        while a case is open: signals, case conversations, decision traces and incident reports.{" "}
        <strong className="font-medium text-text">kumbuka-patterns</strong> holds what has been confirmed: patterns promoted
        to Collective Memory, plus the fraud playbooks in its knowledge base. Hard facts (events, known devices, confirmed
        attacker infrastructure) live in Postgres next to the context.
      </SectionTitle>

      {!shared && <NoRuns />}

      {shared && (
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat value={shared.signals.length} label="signals shared between agents" />
          <Stat value={shared.decisions.length} label="case decisions, each with a trace" />
          <Stat value={shared.learnings.length} label="lessons learned and promoted" />
          <Stat value={indicators.length} label="attacker indicators in the ledger" />
        </section>
      )}

      {shared && shared.learnings.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl font-semibold">Collective Memory, in the order it was learned</h2>
          <p className="mb-4 text-sm text-muted">
            Each lesson is written by the learning agent once a case is confirmed, then promoted to Collective Memory, where the case agent's searches find it.
          </p>
          <div className="space-y-3">
            {shared.learnings.map((l) => {
              const c = caseOf(l.subscriber);
              return (
                <div key={l.id}>
                  {c && (
                    <p className="mb-1 text-xs text-faint">
                      From{" "}
                      <Link href={`/cases/${c.id}`} className="text-accent underline underline-offset-2">
                        {c.id} ({c.title})
                      </Link>
                    </p>
                  )}
                  <LearningCard l={l} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {indicators.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl font-semibold">Attacker infrastructure in the ledger</h2>
          <p className="mb-4 text-sm text-muted">
            The <code className="font-mono text-xs">indicators</code> table every sentinel checks with SQL before it calls the model.
          </p>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="border-b border-line bg-panel text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Kind</th>
                  <th className="px-4 py-2.5 font-medium">Value</th>
                  <th className="px-4 py-2.5 font-medium">Learned from</th>
                  <th className="px-4 py-2.5 font-medium">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {indicators.map((x, i) => (
                  <tr key={i} className="bg-panel/40">
                    <td className="px-4 py-2 text-muted">{x.kind}</td>
                    <td className="px-4 py-2 font-mono text-xs">{x.value}</td>
                    <td className="px-4 py-2 text-muted">{caseOf(x.learning.subscriber)?.id ?? x.learning.subscriber}</td>
                    <td className="px-4 py-2 text-faint">{when(x.learning.ts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-xl font-semibold">Playbooks in the knowledge base</h2>
          <Panel className="divide-y divide-line">
            {PLAYBOOKS.map((p) => (
              <p key={p.file} className="px-4 py-3 text-sm">
                {p.title}
                <span className="block font-mono text-[11px] text-faint">{p.file}</span>
              </p>
            ))}
          </Panel>
          <p className="mt-2 text-xs text-faint">
            Synthetic. They deliberately say nothing about eSIM swaps, so one attack has to be learned rather than looked up.
          </p>
        </div>
        {shared && (
          <div>
            <h2 className="mb-3 text-xl font-semibold">Signals by agent</h2>
            <Panel className="divide-y divide-line">
              {[...signalsByAgent.entries()].map(([a, n]) => (
                <p key={a} className="flex justify-between px-4 py-3 text-sm">
                  <span className="text-muted">{a}</span>
                  <span className="tabular-nums">{n}</span>
                </p>
              ))}
            </Panel>
          </div>
        )}
      </section>

      {byTool.size > 0 && (
        <section>
          <h2 className="mb-1 text-xl font-semibold">Meko calls in this run</h2>
          <p className="mb-4 text-sm text-muted">Every MCP tool call the agents made, with its average latency.</p>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[28rem] text-left text-sm">
              <thead className="border-b border-line bg-panel text-xs text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Tool</th>
                  <th className="px-4 py-2.5 font-medium">Calls</th>
                  <th className="px-4 py-2.5 font-medium">Avg ms</th>
                  <th className="px-4 py-2.5 font-medium">Failed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...byTool.entries()]
                  .sort((a, b) => b[1].n - a[1].n)
                  .map(([tool, t]) => (
                    <tr key={tool} className="bg-panel/40">
                      <td className="px-4 py-2 font-mono text-xs">{tool}</td>
                      <td className="px-4 py-2 tabular-nums">{t.n}</td>
                      <td className="px-4 py-2 tabular-nums text-muted">{Math.round(t.ms / t.n).toLocaleString()}</td>
                      <td className="px-4 py-2 tabular-nums text-muted">{t.failed}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {shared?.contextGaps && shared.contextGaps.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl font-semibold">Context gaps Meko found</h2>
          <p className="mb-4 text-sm text-muted">
            Meko&apos;s Context Gaps report (
            {shared.contextStore === "meko-cloud" ? (
              <code className="font-mono text-xs">selflearning_shortfalls</code>
            ) : (
              <code className="font-mono text-xs">GET /api/v1/datapacks/:id/questions</code>
            )}
            ), read at the end of the run: the questions the agents asked that memory and the playbooks could not answer well.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {shared.contextGaps.map((g) => (
              <Panel key={g.pack} className="p-4">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-faint">kumbuka-{g.pack}</p>
                <GapReport report={g.report} />
              </Panel>
            ))}
          </div>
          {shared.gapsTaught && shared.gapsTaught.items.length > 0 && <Taught items={shared.gapsTaught.items} />}
        </section>
      )}
    </div>
  );
}

interface GapQuestion {
  key?: string;
  query?: string;
  quality?: string;
  asks?: number;
  top_score?: number;
}

/** Open-source Meko's report is {searches, open: {empty, weak}, questions}; anything else is shown as it came. */
function GapReport({ report }: { report: unknown }) {
  const r = report as { searches?: number; open?: { empty?: number; weak?: number }; questions?: GapQuestion[] } | null;
  if (!r || !Array.isArray(r.questions)) {
    return (
      <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-muted">
        {JSON.stringify(report, null, 2).slice(0, 4000)}
      </pre>
    );
  }
  return (
    <div className="mt-2 text-sm">
      <p className="text-muted">
        {r.searches ?? "?"} searches · {r.open?.empty ?? 0} found nothing · {r.open?.weak ?? 0} found only weak matches
      </p>
      {r.questions.length === 0 ? (
        <p className="mt-2 text-faint">No gaps: every search returned relevant context.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {r.questions.slice(0, 12).map((q, i) => (
            <li key={q.key ?? i} className="text-muted">
              <span className="font-mono text-[11px] text-faint">{q.quality || "gap"} · asked {q.asks ?? 1}×</span>
              <br />
              {q.query}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Panel className="p-4">
      <p className="text-3xl font-semibold tabular-nums">{value.toLocaleString()}</p>
      <p className="mt-1 text-xs text-muted">{label}</p>
    </Panel>
  );
}

/** After the run the analyst asks each gap again; any still open about a confirmed wallet is taught (Context Gaps → Teach). */
function Taught({ items }: { items: TaughtGap[] }) {
  const f = (n?: number) => (typeof n === "number" ? n.toFixed(2) : "–");
  return (
    <div className="mt-6">
      <h3 className="mb-1 text-lg font-semibold">Then the analyst reviewed the gaps</h3>
      <p className="mb-3 text-sm text-muted">
        After the run, the analyst step asks each gap&apos;s question again. A gap Meko still lists as open, about a wallet the
        analyst has confirmed, gets an answer through Meko&apos;s Teach (
        <code className="font-mono text-xs">POST /api/v1/datapacks/:id/questions/teach</code>), which Meko keeps as a memory;
        the question is then asked once more to check. Scores are Meko&apos;s own best-match scores.
      </p>
      <div className="space-y-3">
        {items.map((t, i) => (
          <Panel key={i} className="p-4 text-sm">
            <p className="text-muted">
              <span className="font-mono text-[11px] text-faint">
                kumbuka-{t.pack} · {t.state}
                {t.learningId ? ` with lesson ${t.learningId}` : ""}
              </span>
              <br />
              {t.query}
            </p>
            {t.state.startsWith("closed") && (
              <>
                <p className="mt-2 tabular-nums">
                  Best match when first asked <span className="text-muted">{f(t.whenAsked)}</span> → asked again after the run{" "}
                  <strong className="text-text">{f(t.before)}</strong>
                  <span className="text-faint"> · Meko no longer listed it as open, so there was nothing to teach</span>
                </p>
                {t.closedBy && (
                  <p className="mt-2 border-l-2 border-accent/50 pl-3 text-xs leading-relaxed text-muted">
                    Top match when asked again: {t.closedBy}
                  </p>
                )}
              </>
            )}
            {t.state === "taught" && (
              <>
                <p className="mt-2 tabular-nums">
                  Best match <span className="text-muted">{f(t.before)}</span> → <strong className="text-text">{f(t.after)}</strong>
                  {t.afterIsTaught ? <span className="text-faint"> · the taught answer is now the top match</span> : null}
                </p>
                {t.answer && <p className="mt-2 border-l-2 border-accent/50 pl-3 text-xs leading-relaxed text-muted">{t.answer}</p>}
              </>
            )}
          </Panel>
        ))}
      </div>
    </div>
  );
}
