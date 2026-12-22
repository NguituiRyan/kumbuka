import type { DecisionRec, LearningRec } from "@/lib/engine/bundle";
import { DecisionChip, when } from "./ui";

const PACK_LABEL: Record<string, string> = {
  signals: "Meko · kumbuka-signals (shared signals, case notes)",
  patterns: "Meko · kumbuka-patterns (confirmed patterns, playbooks)",
  local: "Local stand-in",
};

const LESSON = /^(CONFIRMED TAKEOVER|FALSE ALARM|ANALYST CLEARANCE)/;
const LEDGER_SIGNAL = /^\S+ @ \d\d-\d\d \d\d:\d\d \(EV-/;

/** Where a cited item really came from. The run files keep the labels the engine wrote; two of them were too coarse:
 * open-source Meko returns promoted Collective Memory as knowledge-base hits, so learned lessons were labelled
 * "playbook", and the wallet's open signals are read from the Postgres ledger (the same text is also in Meko). */
export function evidenceSource(source: string, text: string): string {
  const original = text.includes(" | ") ? text.slice(text.indexOf(" | ") + 3) : text;
  if (source.startsWith("playbook") && LESSON.test(original)) return "learned lesson (Meko Collective Memory, returned as a knowledge hit)";
  if (source.startsWith("shared signal") && LEDGER_SIGNAL.test(original)) return "shared signal (Postgres ledger; also written to Meko)";
  return source;
}

/** The full "why" behind one decision: what it looked up, what it recalled, what it decided, what it wrote down. */
export function DecisionTrace({ d, open = false }: { d: DecisionRec; open?: boolean }) {
  return (
    <details open={open} className="group rounded-xl border border-line bg-panel">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-panel-2">
        <span className="font-mono text-xs text-faint">{d.id}</span>
        <DecisionChip decision={d.decision} />
        <span className="text-xs text-muted">risk {d.risk}</span>
        <span className="min-w-0 flex-1 basis-60 text-sm text-text">{d.headline}</span>
        <span className="text-xs text-faint">
          {when(d.ts)} · {d.agent}
        </span>
        <span className="text-xs text-accent group-open:hidden">Show trace ▾</span>
      </summary>
      <div className="space-y-5 border-t border-line px-4 py-4 text-sm">
        <Block title="Why it was asked">
          <p className="text-muted">
            Event <span className="font-mono">{d.eventId}</span>: {d.trigger}
          </p>
        </Block>

        {d.sql.length > 0 && (
          <Block title="Facts from the Postgres ledger">
            <ul className="space-y-2">
              {d.sql.map((q, i) => (
                <li key={i} className="rounded-lg bg-panel-2 p-3">
                  <p className="text-xs font-medium text-muted">{q.label}</p>
                  <code className="mt-1 block overflow-x-auto whitespace-pre font-mono text-[11px] text-faint">{q.sql}</code>
                  <p className="mt-1 text-text">{q.result}</p>
                </li>
              ))}
            </ul>
          </Block>
        )}

        {d.retrievals.length > 0 && (
          <Block title="What it recalled from Meko">
            <ul className="space-y-2">
              {d.retrievals.map((r, i) => (
                <li key={i} className="rounded-lg bg-panel-2 p-3">
                  <p className="text-xs font-medium text-muted">
                    {PACK_LABEL[r.datapack] ?? r.datapack} · {r.hits.length} hits · {r.ms} ms
                    {r.matchQuality ? ` · match ${r.matchQuality}` : ""}
                    {r.tokensSaved ? ` · ${r.tokensSaved.toLocaleString()} tokens saved` : ""}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-faint">context_search: &ldquo;{r.query}&rdquo;</p>
                  {r.hits.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {r.hits.slice(0, 6).map((h, j) => (
                        <li key={j} className="border-l-2 border-accent/40 pl-2 text-xs text-muted">
                          <span className="text-faint">
                            {h.source}
                            {LESSON.test(h.text) ? " · learned lesson" : ""}
                            {h.score != null ? ` · ${h.score.toFixed(2)}` : ""}
                            {h.agentId ? ` · ${h.agentId}` : ""}:{" "}
                          </span>
                          {clip(h.text, 320)}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </Block>
        )}

        {d.evidence.length > 0 && (
          <Block title="Evidence it cited">
            <ul className="space-y-1.5">
              {d.evidence.map((e, i) => (
                <li key={i} className="text-muted">
                  <span className="mr-1 rounded bg-panel-2 px-1.5 py-0.5 font-mono text-[11px] text-accent">{e.ref}</span>
                  <span className="text-xs text-faint">{evidenceSource(e.source, e.text)}: </span>
                  {clip(e.text, 260)}
                </li>
              ))}
            </ul>
          </Block>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          {d.reasons.length > 0 && (
            <Block title="Reasons">
              <ul className="list-disc space-y-1 pl-5 text-muted">
                {d.reasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </Block>
          )}
          {d.plan.length > 0 && (
            <Block title="Plan">
              <ol className="list-decimal space-y-1 pl-5 text-muted">
                {d.plan.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ol>
            </Block>
          )}
        </div>

        {d.artifact && (
          <Block title={`Incident report saved to Meko as an artifact · ${d.artifact.filename}`}>
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-panel-2 p-3 font-mono text-[11px] leading-relaxed text-muted">
              {d.artifact.markdown}
            </pre>
          </Block>
        )}

        <p className="text-xs text-faint">
          Prompt ≈{d.promptTokens.toLocaleString()} tokens · model {d.tokens.input.toLocaleString()} in / {d.tokens.output.toLocaleString()} out · {d.ms} ms
          {d.conversationId ? ` · decision trace in Meko conversation ${d.conversationId}` : ""}
        </p>
      </div>
    </details>
  );
}

export function LearningCard({ l }: { l: LearningRec }) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono text-xs text-faint">{l.id}</span>
        <span className={`text-xs font-medium ${l.verdict === "confirmed_fraud" ? "text-[#ff8b8b]" : "text-good"}`}>
          {l.verdict === "confirmed_fraud" ? "✕ Confirmed fraud" : "✓ False alarm"}
        </span>
        <span className="text-xs text-faint">
          {when(l.ts)} · wallet {l.subscriber} · {l.trigger === "victim_report" ? "victim reported a loss" : "analyst reviewed Kumbuka's decision"}
        </span>
        {l.promoted && <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[11px] text-accent">Promoted to Collective Memory</span>}
      </div>
      <p className="mt-2 whitespace-pre-line text-muted">{l.text}</p>
      {l.indicators.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {l.indicators.map((x, i) => (
            <span key={i} className="rounded border border-line bg-panel-2 px-1.5 py-0.5 font-mono text-[11px] text-text">
              {x.kind}: {x.value}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="mb-2 text-xs font-medium uppercase tracking-[0.12em] text-faint">{title}</h4>
      {children}
    </section>
  );
}

function clip(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
