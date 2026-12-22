import Link from "next/link";
import type { ReactNode } from "react";
import type { DecisionRec, LearningRec } from "@/lib/engine/bundle";
import { answerKey } from "@/lib/runs";
import { DecisionChip, when } from "./ui";

export interface ChainLink {
  decision: DecisionRec;
  learning: LearningRec;
  ref: string;
  cited: string; // the case agent's own words about the item
  score?: number;
  memoryId?: string;
}

const head = (t: string) => t.slice(0, 60);
const original = (t: string) => (t.includes(" | ") ? t.slice(t.indexOf(" | ") + 3) : t);
const said = (t: string) => (t.includes(" | ") ? t.slice(0, t.indexOf(" | ")) : t);

/** Decisions that cited an earlier lesson as evidence, joined to the lesson and to the Meko hit that returned it. */
export function memoryChains(decisions: DecisionRec[], learnings: LearningRec[]): ChainLink[] {
  const out: ChainLink[] = [];
  for (const d of decisions) {
    for (const e of d.evidence) {
      const text = original(e.text);
      const l = learnings.find((x) => x.ts <= d.ts && x.subscriber !== d.subscriber && text.startsWith(head(x.text)));
      if (!l || out.some((c) => c.decision.id === d.id && c.learning.id === l.id)) continue;
      const hit = d.retrievals.flatMap((r) => r.hits).find((h) => head(h.text) === head(l.text));
      const meta = hit?.metadata as Record<string, unknown> | undefined;
      out.push({
        decision: d,
        learning: l,
        ref: e.ref,
        cited: said(e.text),
        score: hit?.score,
        memoryId: typeof meta?.memory_id === "string" ? meta.memory_id : l.memoryIds[0],
      });
    }
  }
  return out;
}

function CaseOf({ subscriber }: { subscriber: string }) {
  const c = answerKey().cases.find((x) => x.subscriber === subscriber);
  if (!c) return <>wallet {subscriber}</>;
  return (
    <Link href={`/cases/${c.id}`} className="text-accent underline underline-offset-2">
      {c.id}
    </Link>
  );
}

/** One agent's lesson, found by another agent's Meko search, cited, acted on: the chain in order, with the ids. */
export function MemoryChain({ link, isolated, outcome }: { link: ChainLink; isolated: DecisionRec[]; outcome: string }) {
  const { decision: d, learning: l } = link;
  const steps: { at: string; who: string; body: ReactNode }[] = [
    {
      at: when(l.ts),
      who: "learning agent",
      body: (
        <>
          After the analyst confirmed <CaseOf subscriber={l.subscriber} />, wrote lesson <b className="text-text">{l.id}</b> to
          Meko{l.promoted ? " and promoted it to Collective Memory" : ""}.
          {link.memoryId && <span className="block font-mono text-[11px] text-faint">Meko memory {link.memoryId}</span>}
        </>
      ),
    },
    {
      at: when(d.ts),
      who: "case agent",
      body: (
        <>
          Asked to decide ({d.trigger}). Its <code className="text-xs">context_search</code> on kumbuka-patterns
          returned {l.id} (as a knowledge hit{link.score != null ? `, score ${link.score.toFixed(2)}` : ""}).
        </>
      ),
    },
    {
      at: when(d.ts),
      who: "case agent",
      body: (
        <>
          Cited it as evidence <span className="font-mono text-xs text-accent">{link.ref}</span>: &ldquo;{link.cited}&rdquo;
        </>
      ),
    },
    {
      at: when(d.ts),
      who: "case agent",
      body: (
        <span className="inline-flex flex-wrap items-center gap-2">
          <DecisionChip decision={d.decision} /> risk {d.risk}: {d.headline}
        </span>
      ),
    },
    { at: "", who: "outcome", body: outcome },
  ];
  return (
    <div className="rounded-xl border border-accent/40 bg-panel p-4">
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={i} className="grid gap-1 sm:grid-cols-[9.5rem_1fr]">
            <p className="text-xs text-faint">
              <span className="mr-1.5 inline-block w-4 font-mono text-accent">{i + 1}</span>
              {s.at ? `${s.at} · ` : ""}
              {s.who}
            </p>
            <div className="text-sm text-muted">{s.body}</div>
          </li>
        ))}
      </ol>
      <div className="mt-4 border-t border-line pt-3 text-xs text-faint">
        <p>
          <span className="text-muted">Agents working alone, same wallet:</span>{" "}
          {isolated.length
            ? isolated.slice(0, 3).map((x, i) => (
                <span key={x.id}>
                  {i ? "; " : ""}
                  {when(x.ts)} {x.agent} {x.decision.toLowerCase().replace("_", "-")} (risk {x.risk})
                </span>
              ))
            : "no action"}
          .
        </p>
        <p className="mt-1">
          The trace is decision {d.id} below
          {d.conversationId ? (
            <>
              , Meko conversation <span className="font-mono">{d.conversationId}</span>
            </>
          ) : null}
          ; screenshots of Meko&apos;s own UI after this run are under{" "}
          <Link href="/method#inside-meko" className="text-accent underline underline-offset-2">
            Inside Meko
          </Link>
          . Exact matches on shops and phones come from the Postgres ledger; the lesson and the trace come from Meko.
        </p>
      </div>
    </div>
  );
}
