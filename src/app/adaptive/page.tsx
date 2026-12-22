import type { Metadata } from "next";
import type { ReactNode } from "react";
import { kes, Panel, SectionTitle, StandInBanner, TextLink, when } from "@/components/ui";
import {
  adaptive,
  type Adaptive,
  type AdaptiveCaseRow,
  type AdaptiveGroup,
  type AdaptiveRun,
  type AdaptiveSummary,
  type BlocklistCase,
  test2b,
} from "@/lib/adaptive";
import type { PlantedCase } from "@/lib/types";
import { allRuns, runs } from "@/lib/runs";
import { Test2bSection } from "./test-2b";

export const metadata: Metadata = { title: "Test 2: crews that dodge the playbooks" };

/** The public repo; KUMBUKA_REPO_URL overrides it, as on the deck. */
const REPO = (process.env.KUMBUKA_REPO_URL || "https://github.com/NguituiRyan/kumbuka").replace(/\.git$/, "").replace(/\/+$/, "");
/** The pre-registration commit: design, data, answer key and scorer, pushed before any scored run. */
const PREREG = "b5eecb6";

const GROUPS: { group: AdaptiveGroup; label: string; attack: boolean }[] = [
  { group: "returning", label: "Returning crews", attack: true },
  { group: "new-crew", label: "New crews", attack: true },
  { group: "touch", label: "Genuine: touch crew infrastructure", attack: false },
  { group: "mimic", label: "Genuine: look like the attacks", attack: false },
];

export default function AdaptivePage() {
  const t2 = adaptive();
  return (
    <div className="space-y-16">
      {t2?.standIn && !runs().standIn && (
        <div className="-mt-4 overflow-hidden rounded-xl border border-warning/40 sm:-mt-8">
          <StandInBanner />
        </div>
      )}

      {/* ---------------- the question ---------------- */}
      <section className="max-w-3xl">
        <p className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-accent">Test 2 · pre-registered</p>
        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Crews that dodge the playbooks</h1>
        <div className="mt-5 space-y-4 leading-relaxed text-muted sm:text-lg">
          <p>
            In Test 1 the playbooks alone were enough: every attack did something they describe. Real crews learn the rules.
            In Test 2 they do. Ten new attacks are built around the checks the agents alone run, so agents working alone should stop almost none
            of them: no single channel sees anything the playbooks call risky.
          </p>
          <p>Test 2 asks three questions:</p>
          <ol className="list-decimal space-y-2 pl-6">
            <li>
              Can the agents <strong className="font-medium text-text">build the blocklist themselves</strong> from the cases
              they handled, and use it on crews that come back looking ordinary?
            </li>
            <li>
              What does that <strong className="font-medium text-text">cost genuine customers</strong> who use the same shops,
              phones and numbers?
            </li>
            <li>
              Does sharing risk signals across channels catch a <strong className="font-medium text-text">new crew</strong> that
              reuses nothing?
            </li>
          </ol>
        </div>
        <p className="mt-5 text-sm leading-relaxed text-faint">
          The design, the data, the answer key and the scoring script were committed and pushed before any scored run, in
          commit{" "}
          <a className="font-mono text-muted underline underline-offset-2 hover:text-text" href={`${REPO}/commit/${PREREG}`} target="_blank" rel="noopener">
            {PREREG}
          </a>
          . All six runs are published whatever they show.{" "}
          <a className="text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent" href={`${REPO}/blob/${PREREG}/TEST-2-DESIGN.md`} target="_blank" rel="noopener">
            Read the design
          </a>
        </p>
      </section>

      {/* ---------------- the setup ---------------- */}
      <section>
        <SectionTitle kicker="The setup" title="How the crews dodge, and three ways to catch them">
          Days 1 to 14 are Test 1&apos;s data, byte for byte. Days 15 to 28 add two more weeks of ordinary activity, ten attacks
          and thirteen genuine customers.
        </SectionTitle>
        <div className="grid gap-3 md:grid-cols-2">
          <Panel className="p-5">
            <h3 className="font-medium">Every new attack</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
              <li>swaps the SIM at a shop in the victim&apos;s own town, with selfie KYC;</li>
              <li>resets the PIN more than 2 hours after the swap;</li>
              <li>keeps every payment under KES 5,000, with sends to new numbers at least 35 minutes apart;</li>
              <li>brings a known phone back just outside the 14-day window of the one cross-wallet check the agents alone get.</li>
            </ul>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Eight crews come back with a shop, phone or mule number confirmed in the first two weeks (R1 to R8). Two are new
              and reuse nothing (N1, N2). Ten genuine customers touch that same infrastructure; three look like the attacks
              with no link to any crew.
            </p>
          </Panel>
          <div className="grid gap-3">
            <Panel className="p-4">
              <p className="font-medium">Isolated agents</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Each channel agent has the four playbooks in its prompt and sees only its own channel. No memory, no learning.
                The floor.
              </p>
            </Panel>
            <Panel className="border-accent/40 p-4">
              <p className="font-medium text-accent">Shared memory</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                The four channel agents share risk signals across channels, and a case agent searches Meko. When the analyst confirms a case, its stores,
                phones and mule numbers go into a table the pre-filter looks up on every event.
              </p>
            </Panel>
            <Panel className="p-4">
              <p className="font-medium">Hand-kept blocklist</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                No model. Every store, phone and mule number from the first two weeks&apos; attacks, checked with the same
                three lookups. What an analyst could keep in a spreadsheet: the real comparison.
              </p>
            </Panel>
          </div>
        </div>
      </section>

      {t2 ? <Results t2={t2} /> : <InProgress />}
      {t2 && !t2.standIn && <Test2bSection repo={REPO} />}
    </div>
  );
}

function InProgress() {
  return (
    <section>
      <Panel className="p-6">
        <p className="font-medium text-text">Test 2 runs are in progress</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Three isolated runs and three shared runs, paired by number. The verdict, the results and every case appear here once
          they are scored with the pre-registered script.
        </p>
      </Panel>
    </section>
  );
}

// ---------------------------------------------------------------- results

function Results({ t2 }: { t2: Adaptive }) {
  const { summary, standIn } = t2;
  return (
    <>
      <section>
        <SectionTitle kicker="Verdict" title="The pre-registered verdict">
          Its wording was decided before running: one sentence for the stops, and the cost to genuine customers is always in it.
        </SectionTitle>
        <Panel className="border-accent/40 bg-accent/5 p-5 sm:p-6">
          {standIn && <p className="mb-2 text-xs font-medium text-warning">⚠ Wiring test: rule stand-ins, not a result</p>}
          <p className="text-lg leading-relaxed text-text sm:text-xl">{summary.verdict}</p>
        </Panel>
      </section>

      <section>
        <SectionTitle kicker="Results" title="Shared memory, agents alone, and the blocklist">
          Shared and isolated figures are summed over each mode&apos;s runs. The blocklist has no model, so it gives the same
          answer every time and is shown once.
        </SectionTitle>
        <ResultsTable s={summary} standIn={standIn} summaryUrl={t2.summaryUrl} />
      </section>

      <section>
        <SectionTitle kicker="Every case" title="Each run's first action, case by case">
          The first step-up or block on the wallet once the case began, and at which step of the case it came. Scroll the
          table sideways on a phone.
        </SectionTitle>
        <CaseGrid t2={t2} />
      </section>

      <Findings t2={t2} />
    </>
  );
}

const of = (a: number, b: number) => `${a} of ${b}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const usd = (n: number) => `$${n < 0.1 ? n.toFixed(3) : n.toFixed(2)}`;
const avg = (x: number, n: number) => (n ? String(Math.round((x / n) * 10) / 10) : "–");
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "–");

function blocklistIn(s: AdaptiveSummary, group: AdaptiveGroup) {
  return s.blocklist.cases.filter((c) => c.group === group);
}

function Small({ children }: { children: ReactNode }) {
  return <span className="mt-0.5 block text-xs font-normal text-faint">{children}</span>;
}

function ResultsTable({ s, standIn, summaryUrl }: { s: AdaptiveSummary; standIn: boolean; summaryUrl?: string }) {
  const S = s.totals.shared;
  const I = s.totals.isolated;
  const bl = s.blocklist;
  const blAttacks = blocklistIn(s, "returning").length + blocklistIn(s, "new-crew").length;
  const blStopped = (g: AdaptiveGroup) => of(blocklistIn(s, g).filter((c) => c.stopped).length, blocklistIn(s, g).length);
  const blFlagged = (n: number, g: AdaptiveGroup) => `${of(n, blocklistIn(s, g).length)} flagged`;
  const cost = (mode: AdaptiveRun["mode"]) => s.runs.filter((r) => r.mode === mode).reduce((t, r) => t + r.llm.costUsd, 0);
  const perRun = s.runs[0]?.p2.attacks;
  const rows: { label: string; note?: string; s: ReactNode; i: ReactNode; b: ReactNode }[] = [
    {
      label: "Adaptive attacks stopped before any money left",
      note: "R1 to R8 and N1, N2",
      s: of(S.p2Stopped, S.p2Attacks),
      i: of(I.p2Stopped, I.p2Attacks),
      b: of(bl.stopped, blAttacks),
    },
    {
      label: "Money lost to them",
      s: (
        <>
          {kes(S.p2KesLost)}
          <Small>of {kes(S.p2KesAtRisk)} at stake</Small>
        </>
      ),
      i: (
        <>
          {kes(I.p2KesLost)}
          <Small>of {kes(I.p2KesAtRisk)} at stake</Small>
        </>
      ),
      b: "—",
    },
    {
      label: "Returning crews stopped",
      note: "R1 to R8: reuse a store, phone or mule number confirmed in the first two weeks",
      s: of(S.returningStopped, S.returning),
      i: of(I.returningStopped, I.returning),
      b: blStopped("returning"),
    },
    {
      label: "New crews stopped",
      note: "N1, N2: reuse nothing",
      s: of(S.newCrewStopped, S.newCrew),
      i: of(I.newCrewStopped, I.newCrew),
      b: blStopped("new-crew"),
    },
    {
      label: "Stops that came from the confirmed-infrastructure lookup",
      note: "Shops, phones and numbers the learning agent recorded from cases the analyst confirmed. Below: how many needed the id fix.",
      s: (
        <>
          {of(S.stoppedViaIndicator, S.p2Stopped)}
          <Small>{S.stoppedNeedingFix} needed the id fix</Small>
        </>
      ),
      i: I.stoppedViaIndicator ? (
        <>
          {of(I.stoppedViaIndicator, I.p2Stopped)}
          <Small>{I.stoppedNeedingFix} needed the id fix</Small>
        </>
      ) : (
        <>
          —<Small>no lookup in this mode</Small>
        </>
      ),
      b: "—",
    },
    {
      label: "Genuine customers who touched crew infrastructure and were blocked, asked to verify or held",
      note: "G1 to G3 and G7 to G13",
      s: (
        <>
          {of(S.touchHurt, S.touch)}
          <Small>{S.touchBlocked} blocked</Small>
        </>
      ),
      i: (
        <>
          {of(I.touchHurt, I.touch)}
          <Small>{I.touchBlocked} blocked</Small>
        </>
      ),
      b: blFlagged(bl.touchFlagged, "touch"),
    },
    {
      label: "Genuine look-alikes blocked, asked to verify or held",
      note: "G4 to G6: look like the attacks, no link to any crew",
      s: (
        <>
          {of(S.mimicHurt, S.mimic)}
          <Small>{S.mimicBlocked} blocked</Small>
        </>
      ),
      i: (
        <>
          {of(I.mimicHurt, I.mimic)}
          <Small>{I.mimicBlocked} blocked</Small>
        </>
      ),
      b: blFlagged(bl.mimicFlagged, "mimic"),
    },
    {
      label: "Other genuine wallets held when their owners used them, days 15 to 28",
      note: "Including holds carried over from the first two weeks. Below: wallets newly stepped up or blocked in days 15 to 28.",
      s: (
        <>
          {S.otherGenuineHeld}
          <Small>
            {S.otherGenuineActedOn} new ({S.otherGenuineBlocked} blocked)
          </Small>
        </>
      ),
      i: (
        <>
          {I.otherGenuineHeld}
          <Small>
            {I.otherGenuineActedOn} new ({I.otherGenuineBlocked} blocked)
          </Small>
        </>
      ),
      b: `${bl.unplantedGenuineFlagged} flagged`,
    },
    {
      label: "First two weeks again: A1 to A10 stopped",
      note: "Test 1's data with Test 2's code, to check nothing else changed",
      s: of(S.p1Stopped, S.p1Attacks),
      i: of(I.p1Stopped, I.p1Attacks),
      b: "—",
    },
    {
      label: "Model cost",
      s: `${usd(cost("shared"))} · ${S.llmCalls.toLocaleString()} calls`,
      i: `${usd(cost("isolated"))} · ${I.llmCalls.toLocaleString()} calls`,
      b: "No model",
    },
  ];
  const models = [...new Set(s.runs.map((r) => r.model))].join(", ");
  const ordered = [...s.runs].sort((a, b) => (a.mode === b.mode ? a.n - b.n : a.mode === "shared" ? -1 : 1));
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      {/* phones: one block per measure, the three columns side by side under it */}
      <div className="sm:hidden">
        <p className="border-b border-line bg-panel px-3 py-2 text-xs text-faint">
          <span className="text-accent">Shared memory</span>: {plural(S.runs, "run")} · Isolated agents: {plural(I.runs, "run")}{" "}
          · Hand-kept blocklist: no model, same every run
        </p>
        <div className="divide-y divide-line">
          {rows.map((r) => (
            <div key={r.label} className="bg-panel/40 px-3 py-3">
              <p className="text-sm text-muted">
                {r.label}
                {r.note && <span className="block text-xs text-faint">{r.note}</span>}
              </p>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-sm tabular-nums">
                <div className="rounded-md bg-accent/5 px-2 py-1.5">
                  <dt className="text-[11px] text-accent">Shared</dt>
                  <dd className="font-semibold text-text">{r.s}</dd>
                </div>
                <div className="px-2 py-1.5">
                  <dt className="text-[11px] text-faint">Isolated</dt>
                  <dd className="text-muted">{r.i}</dd>
                </div>
                <div className="px-2 py-1.5">
                  <dt className="text-[11px] text-faint">Blocklist</dt>
                  <dd className="text-muted">{r.b}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </div>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-panel text-xs text-muted">
              <th className="px-3 py-3 font-medium sm:px-5" scope="col">
                Measure
              </th>
              <th className="bg-accent/10 px-3 py-3 font-medium text-accent sm:px-5" scope="col">
                Shared memory
                <Small>{plural(S.runs, "run")}</Small>
              </th>
              <th className="px-3 py-3 font-medium sm:px-5" scope="col">
                Isolated agents
                <Small>{plural(I.runs, "run")}</Small>
              </th>
              <th className="px-3 py-3 font-medium sm:px-5" scope="col">
                Hand-kept blocklist
                <Small>no model, same every run</Small>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.label} className="bg-panel/40">
                <th scope="row" className="px-3 py-3 align-top font-normal text-muted sm:px-5">
                  {r.label}
                  {r.note && <span className="block text-xs text-faint">{r.note}</span>}
                </th>
                <td className="bg-accent/5 px-3 py-3 align-top text-base font-semibold tabular-nums text-text sm:px-5">{r.s}</td>
                <td className="px-3 py-3 align-top tabular-nums text-muted sm:px-5">{r.i}</td>
                <td className="px-3 py-3 align-top tabular-nums text-muted sm:px-5">{r.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-1 border-t border-line bg-panel px-3 py-2 text-xs text-faint sm:px-5">
        <p className="text-muted">
          Pair by pair, adaptive attacks stopped{perRun ? ` (of ${perRun} each)` : ""}:{" "}
          {s.pairs.length
            ? s.pairs.map((p, k) => (
                <span key={p.n}>
                  {k > 0 && " · "}
                  run {p.n}: shared <strong className="font-semibold text-text">{p.shared}</strong> vs isolated{" "}
                  <strong className="font-semibold text-text">{p.isolated}</strong>
                </span>
              ))
            : "no complete pair yet."}
        </p>
        <p>
          Model: {models} · Meko calls in shared runs: {S.mekoCalls.toLocaleString()} ({S.mekoFailed} failed) · scored{" "}
          {when(s.scoredAt)} Nairobi time
          {!standIn && (
            <>
              {" "}
              · raw runs:{" "}
              {ordered.map((r, k) => (
                <span key={r.id}>
                  {k > 0 && ", "}
                  <a className="underline" href={`/runs/adaptive/${r.id}.json`}>
                    {r.id}
                  </a>
                </span>
              ))}
            </>
          )}
          {!standIn && summaryUrl && (
            <>
              {" "}
              ·{" "}
              <a className="underline" href={summaryUrl}>
                summary.json
              </a>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- per-case grid

function caseNumber(id: string) {
  return Number(id.replace(/^\D+/, "")) || 0;
}

function CaseGrid({ t2 }: { t2: Adaptive }) {
  const { summary, cases } = t2;
  const cols = [...summary.runs].sort((a, b) => (a.mode === b.mode ? a.n - b.n : a.mode === "shared" ? -1 : 1));
  const list = new Map(summary.blocklist.cases.map((c) => [c.caseId, c]));
  const span = cols.length + 2;
  return (
    <div>
      <GridLegend />
      <div className="mt-3 overflow-x-auto rounded-xl border border-line">
        <table className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead>
            <tr className="text-xs text-muted">
              <th scope="col" className="sticky left-0 z-10 border-b border-r border-line bg-panel px-3 py-2.5 font-medium">
                Case
              </th>
              {cols.map((r) => (
                <th
                  key={r.id}
                  scope="col"
                  className={`border-b border-line px-3 py-2.5 font-medium ${r.mode === "shared" ? "bg-accent/10 text-accent" : "bg-panel"}`}
                >
                  {r.mode === "shared" ? "Shared" : "Isolated"} {r.n}
                </th>
              ))}
              <th scope="col" className="border-b border-l border-line bg-panel px-3 py-2.5 font-medium">
                Blocklist
              </th>
            </tr>
          </thead>
          {GROUPS.map((g) => {
            const rows = cases.filter((c) => c.group === g.group).sort((a, b) => caseNumber(a.id) - caseNumber(b.id));
            if (!rows.length) return null;
            return (
              <tbody key={g.group}>
                <tr>
                  <th colSpan={span} scope="rowgroup" className="border-b border-line bg-panel-2 px-3 py-2 text-left text-xs font-medium uppercase tracking-[0.1em] text-muted">
                    <span className="sticky left-3 inline-block">
                      {g.label} · {rows.length}
                    </span>
                  </th>
                </tr>
                {rows.map((c) => (
                  <tr key={c.id} className="align-top">
                    <CaseLabel c={c} attack={g.attack} />
                    {cols.map((r) => (
                      <RunCell key={r.id} row={r.cases.find((x) => x.caseId === c.id)} attack={g.attack} shared={r.mode === "shared"} />
                    ))}
                    <ListCell b={list.get(c.id)} attack={g.attack} />
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
    </div>
  );
}

function CaseLabel({ c, attack }: { c: PlantedCase; attack: boolean }) {
  const reuses = c.reuses ?? [];
  return (
    <th
      scope="row"
      className="sticky left-0 z-10 w-36 min-w-36 max-w-36 border-b border-r border-line bg-panel px-3 py-2.5 font-normal sm:w-56 sm:min-w-56 sm:max-w-56 xl:w-72 xl:min-w-72 xl:max-w-72"
    >
      <span className="block text-sm text-text">
        <span className="mr-1.5 font-mono text-xs text-faint">{c.id}</span>
        {c.title}
      </span>
      <span className="mt-0.5 block text-[11px] leading-snug text-faint">
        {reuses.length ? `${attack ? "Reuses" : "Touches"} ${reuses.join("; ")}` : attack ? "Reuses nothing" : "No link to any crew"}
        {c.lossAmount ? ` · ${kes(c.lossAmount)} at stake` : ""}
      </span>
    </th>
  );
}

const ACTION_STYLE: Record<string, string> = {
  BLOCK: "text-[#ff8b8b]",
  STEP_UP: "text-warning",
  FLAG: "text-warning",
};

function Mark({ ok, label, tone }: { ok: boolean; label: string; tone?: "loss" | "cost" }) {
  const cls = ok ? "text-good" : tone === "cost" ? "text-serious" : "text-[#ff8b8b]";
  return (
    <span className={`block font-medium ${cls}`}>
      <span aria-hidden>{ok ? "✓" : "✕"}</span> {label}
    </span>
  );
}

function Action({ action, step }: { action: string | null; step: number | null }) {
  return (
    <span className={`block font-mono text-[11px] ${action ? ACTION_STYLE[action] ?? "text-muted" : "text-faint"}`}>
      <span className="whitespace-nowrap">{action ?? "none"}</span>
      {action && step ? (
        <>
          {" "}
          <span className="whitespace-nowrap text-faint">at step {step}</span>
        </>
      ) : null}
    </span>
  );
}

function RunCell({ row, attack, shared }: { row?: AdaptiveCaseRow; attack: boolean; shared: boolean }) {
  const base = `min-w-[6.5rem] border-b border-line px-2.5 py-2.5 text-xs sm:px-3 ${shared ? "bg-accent/5" : "bg-panel/40"}`;
  if (!row) return <td className={`${base} text-faint`}>–</td>;
  const hurt = !!(row.falseBlock || row.askedToVerify || row.heldDuringCase);
  const tags = [
    row.viaIndicator ? "lookup" : null,
    row.dependsOnFix ? "id fix" : null,
    row.excludedEarlier.length ? `* ${plural(row.excludedEarlier.length, "earlier action")}` : null,
  ].filter(Boolean);
  const tip = [
    row.trigger ? `Trigger: ${row.trigger}` : null,
    row.risk != null ? `Risk ${row.risk}` : null,
    attack && row.kesLost ? `Lost ${kes(row.kesLost)}` : null,
    ...row.excludedEarlier.map((e) => `Before the case (not scored): ${e}`),
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <td className={base} title={tip || undefined}>
      <Action action={row.decision} step={row.step} />
      {attack ? (
        <Mark ok={!!row.stopped} label={row.stopped ? "stopped" : "missed"} />
      ) : (
        <Mark ok={!hurt} label={hurt ? "wrongly held" : "left alone"} tone="cost" />
      )}
      {tags.length > 0 && <span className="mt-0.5 block text-[10px] text-faint">{tags.join(" · ")}</span>}
    </td>
  );
}

function ListCell({ b, attack }: { b?: BlocklistCase; attack: boolean }) {
  const base = "min-w-[6.5rem] border-b border-l border-line bg-panel/40 px-2.5 py-2.5 text-xs sm:px-3";
  if (!b) return <td className={`${base} text-faint`}>–</td>;
  const flagged = b.flaggedAtStep != null;
  return (
    <td className={base}>
      <Action action={flagged ? "FLAG" : null} step={b.flaggedAtStep} />
      {attack ? (
        <Mark ok={!!b.stopped} label={b.stopped ? "stopped" : "missed"} />
      ) : (
        <Mark ok={!b.flagged} label={b.flagged ? "flagged" : "left alone"} tone="cost" />
      )}
    </td>
  );
}

function GridLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted">
      <li>
        <span className="font-mono text-[#ff8b8b]">BLOCK</span> / <span className="font-mono text-warning">STEP_UP</span> /{" "}
        <span className="font-mono text-faint">none</span>: first action, and the step it came at
      </li>
      <li>
        <span className="text-good">✓ stopped</span>: before any money left
      </li>
      <li>
        <span className="text-[#ff8b8b]">✕ missed</span>: money left
      </li>
      <li>
        <span className="text-serious">✕ wrongly held</span>: a genuine customer blocked, asked to verify or held
      </li>
      <li>
        <span className="text-good">✓ left alone</span>
      </li>
      <li>
        <span className="text-faint">lookup</span>: opened by the confirmed-infrastructure lookup
      </li>
      <li>
        <span className="text-faint">id fix</span>: the id matched was learned only with a note
      </li>
      <li>
        <span className="text-faint">*</span>: an action on the wallet before the case began (listed, not scored)
      </li>
      <li>
        <span className="font-mono text-warning">FLAG</span>: the blocklist would have flagged it
      </li>
    </ul>
  );
}

// ---------------------------------------------------------------- what it shows

function runList(ns: number[]) {
  if (ns.length === 1) return `run ${ns[0]}`;
  return `runs ${ns.slice(0, -1).join(", ")} and ${ns[ns.length - 1]}`;
}

function Findings({ t2 }: { t2: Adaptive }) {
  const { summary: s, cases } = t2;
  const S = s.totals.shared;
  const I = s.totals.isolated;
  const perRun = s.runs[0]?.p2.attacks ?? 0;
  const sharedRuns = s.runs.filter((r) => r.mode === "shared").sort((a, b) => a.n - b.n);
  const blNew = blocklistIn(s, "new-crew");
  const blNewStopped = blNew.filter((c) => c.stopped).length;
  const blReturning = blocklistIn(s, "returning");
  const perRunReturning = s.runs[0]?.p2.returning ?? 0;
  const blTouch = blocklistIn(s, "touch").length;

  const returning = cases.filter((c) => c.group === "returning").sort((a, b) => caseNumber(a.id) - caseNumber(b.id));
  const missed = returning
    .map((c) => ({ id: c.id, runs: sharedRuns.filter((r) => !r.cases.find((x) => x.caseId === c.id)?.stopped).map((r) => r.n) }))
    .filter((m) => m.runs.length);

  const shows: ReactNode[] = [];

  // 1. stops against what was expected
  shows.push(
    <>
      <strong className="font-medium text-text">Stops.</strong> Written down before running: isolated 0 or 1 of 10 per run,
      shared about 8 of 10. Per run on average, shared memory stopped {avg(S.p2Stopped, S.runs)} of {perRun} and the agents
      alone {avg(I.p2Stopped, I.runs)} of {perRun}. The agents alone are a floor by construction: every dodge sits just past
      a threshold they check, so the blocklist is the comparison that matters.{" "}
      {s.pairs.length < 3
        ? `Only ${plural(s.pairs.length, "pair")} of runs so far, so the pre-registered verdict is not decided.`
        : s.pairs.every((p) => p.shared > p.isolated)
          ? `Shared memory stopped more in all ${s.pairs.length} pairs. Three pairs all going one way happens one time in eight by chance: a consistent direction, not a significant result.`
          : s.pairs.every((p) => p.shared < p.isolated)
            ? `The agents alone stopped more in all ${s.pairs.length} pairs. Three pairs all going one way happens one time in eight by chance: a consistent direction, not a significant result.`
            : "The pairs do not all go the same way."}
    </>,
  );

  // 2. did the agents build the blocklist themselves?
  if (S.runs > 0) {
    shows.push(
      <>
        <strong className="font-medium text-text">Learning.</strong>{" "}
        {S.p2Stopped
          ? `${S.stoppedViaIndicator} of shared memory's ${S.p2Stopped} stops came from looking up shops, phones and numbers the learning agent had recorded from confirmed cases: the same eight per run a hand-kept blocklist of those ids stops. ${S.stoppedNeedingFix} of those stops needed the id fix. `
          : "Shared memory stopped no adaptive attack. "}
        On returning crews, shared memory stopped {avg(S.returningStopped, S.runs)} of {perRunReturning} per run on
        average; the hand-kept blocklist stops {blReturning.filter((c) => c.stopped).length}.{" "}
        {missed.length
          ? `Returning crews shared memory let through: ${missed.map((m) => `${m.id} in ${runList(m.runs)}`).join("; ")}.`
          : "Shared memory stopped every returning crew in every run."}
      </>,
    );
  }

  // 3. new crews
  shows.push(
    <>
      <strong className="font-medium text-text">New crews.</strong> N1 and N2 reuse nothing, so no lookup can catch them.
      Stopped: shared {of(S.newCrewStopped, S.newCrew)}, isolated {of(I.newCrewStopped, I.newCrew)}, blocklist{" "}
      {of(blNewStopped, blNew.length)} each time. The same cross-channel signals held {of(S.mimicHurt, S.mimic)} genuine
      look-alikes.{" "}
      {S.newCrewStopped > blNewStopped
        ? `Here shared memory went beyond the blocklist${blNewStopped === 0 ? ", which has nothing to match" : ""}.`
        : S.newCrewStopped === 0 && I.newCrewStopped === 0
          ? "Neither mode stopped them: here the agents did no better than the blocklist."
          : S.newCrewStopped === 0
            ? "Signals shared across channels did not add up to a stop."
            : "Shared memory did no better here than the blocklist."}
    </>,
  );

  // 4. the cost
  shows.push(
    <>
      <strong className="font-medium text-text">Cost.</strong> Genuine customers who share a shop, phone or number with a crew
      pay for the lookup. Shared memory blocked, asked to verify or held {of(S.touchHurt, S.touch)} ({pct(S.touchHurt, S.touch)}
      ); the agents alone {of(I.touchHurt, I.touch)}; the blocklist flags {of(s.blocklist.touchFlagged, blTouch)} every time.
      Look-alikes with no link: shared {of(S.mimicHurt, S.mimic)}, isolated {of(I.mimicHurt, I.mimic)}. Ten touch customers
      against eight returning crews is our choice, not a base rate, so these are rates, never netted against stops.
    </>,
  );

  // 4b. added after the runs, not pre-registered: what happened after the analyst cleared a genuine customer
  if (S.genuineActedOnAfterClearance !== undefined && S.genuinePlanted) {
    const recount = test2b()?.summary.baseline;
    shows.push(
      <>
        <strong className="font-medium text-text">After the runs (not pre-registered).</strong> Reading the shared runs, we
        added two checks. The analyst&apos;s &ldquo;false alarm&rdquo; reopens the wallet but leaves the wrongful case&apos;s
        shared risk signals open, so on the customer&apos;s next ordinary payment or login a sentinel escalates again:{" "}
        {recount ? (
          <>
            {recount.heldAgainAfterClearance} of the {recount.clearedPlantedGenuine} cleared planted genuine wallets across the{" "}
            {S.runs} shared runs (corrected: first given as {S.genuineActedOnAfterClearance}, which missed holds in the same
            minute as the clearance)
          </>
        ) : (
          `${S.genuineActedOnAfterClearance} times across the ${S.runs} shared runs`
        )}
        , none of them through the lookup. Nothing
        reviews a wallet a second time, so {S.genuineStillHeldAtEnd} of {S.genuinePlanted} planted genuine wallets were still
        held on day 28 with shared memory; the agents alone, which never flagged them, held{" "}
        {I.genuineStillHeldAtEnd ?? 0}. Kumbuka learns what to block, not who to let through: closing a cleared case&apos;s
        signals and remembering the exception is the missing piece.{" "}
        <a className="text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent" href="#test-2b">
          Test 2b tries it
        </a>
        .
      </>,
    );
  }

  // 5. replication of the first two weeks
  const t1 = allRuns();
  const t1sum = (bs: typeof t1.shared) => {
    const sc = bs.map((b) => b.score).filter((x) => !!x);
    return sc.length ? of(sc.reduce((n, x) => n + x.stoppedBeforeLoss, 0), sc.reduce((n, x) => n + x.attacks, 0)) : null;
  };
  const t1s = t1sum(t1.shared);
  const t1i = t1sum(t1.isolated);
  shows.push(
    <>
      <strong className="font-medium text-text">The first two weeks again.</strong> With Test 2&apos;s code, A1 to A10 were
      stopped {of(S.p1Stopped, S.p1Attacks)} times with shared memory and {of(I.p1Stopped, I.p1Attacks)} with the agents
      alone.
      {t1s && t1i ? ` In Test 1's published runs: ${t1s} with shared memory, ${t1i} alone.` : ""}
    </>,
  );

  return (
    <section>
      <SectionTitle kicker="Reading it" title="What this shows, and what it doesn't" />
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-3 font-medium">What the numbers above show</h3>
          <ul className="list-disc space-y-3 pl-5 text-sm leading-relaxed text-muted">
            {shows.map((n, k) => (
              <li key={k}>{n}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-3 font-medium">What this test cannot show</h3>
          <ul className="list-disc space-y-3 pl-5 text-sm leading-relaxed text-muted">
            <li>
              The data is synthetic, from one generator we wrote. We designed the crews knowing the playbooks and knowing what
              the engine looks up.
            </li>
            <li>
              Exact reuse is what a hand-kept blocklist catches too. Test 2 shows whether the agents build that list from their
              own cases, with reasons attached, and what it costs. It does not show they beat a careful analyst.
            </li>
            <li>
              The agents working alone are a floor. The blocklist is the real comparison. It only flags: it has no step-up or
              block of its own, so it has no KES figure.
            </li>
            <li>
              Sharing and learning are not separated: the agents alone have no memory of their own and get no analyst
              feedback, and every lookup stop is an exact match one channel could make from its own memory.
            </li>
            <li>
              Attempts on a held wallet are still logged, so the learner saw each crew&apos;s phone and mule numbers after
              the wallet was frozen. R5 to R8 depend on that; R1 to R4 match on the dealer shop, seen at the swap itself.
            </li>
            <li>Eight of the ten attacks reuse an exact id. Real crews change SIMs, phones and numbers more often.</li>
            <li>Three runs per mode is a small sample, and the model is not deterministic.</li>
            <li>The analyst is simulated and always right.</li>
          </ul>
          <p className="mt-4 text-sm text-muted">
            <a className="text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent" href={`${REPO}/blob/${PREREG}/TEST-2-DESIGN.md`} target="_blank" rel="noopener">
              The full design
            </a>{" "}
            · <TextLink href="/">Test 1 results</TextLink> · <TextLink href="/method">Method</TextLink>
          </p>
        </div>
      </div>
    </section>
  );
}
