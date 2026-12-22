import Link from "next/link";
import { CaseStrip, StripLegend } from "@/components/case-strip";
import { kes, NoRuns, Outcome, Panel, SectionTitle, TextLink } from "@/components/ui";
import type { RunBundle } from "@/lib/engine/bundle";
import { adaptive } from "@/lib/adaptive";
import { allRuns, answerKey, caseRunView, caseSteps, citedLearningCount, dataset, recalledLearnings, returningCrewBlocks, runs } from "@/lib/runs";

function recallCount(run?: RunBundle) {
  if (!run) return 0;
  return run.decisions.filter((d) => recalledLearnings(run, d).length > 0).length;
}

export default function Home() {
  const { shared, isolated, standIn } = runs();
  const ds = dataset();
  const cases = answerKey().cases;
  const attacks = cases.filter((c) => c.kind === "attack");
  const benign = cases.filter((c) => c.kind === "benign");
  const atRisk = attacks.reduce((n, c) => n + (c.lossAmount ?? 0), 0);

  return (
    <div className="space-y-20">
      {/* ---------------- hero ---------------- */}
      <section className="max-w-3xl">
        <p className="mb-3 text-xs font-medium uppercase tracking-[0.14em] text-accent">ContextCon · Challenge 3: Remember the attacker</p>
        <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">
          Fraud agents that <span className="text-accent">remember</span> the attacker.
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-muted">
          A SIM-swap takeover of a mobile-money wallet crosses four channels in under an hour: a SIM swap at a dealer shop, a
          PIN reset through customer care, a login from a new phone, then the money goes. Each channel&apos;s fraud check
          sees one harmless-looking step. <strong className="font-medium text-text">Kumbuka</strong> (Swahili for
          &ldquo;remember&rdquo;) gives its fraud agents (four channel sentinels, a case agent and a learning agent) one shared memory in Meko, so the step that looks harmless alone is
          recognised as the second step of an attack, and every confirmed case becomes a lesson the next case can find.
        </p>
        <p className="mt-4 text-sm text-faint">
          Why it matters: about KES 491.6 million was lost to SIM-swap fraud in Kenya in 2025, up 327% (INTERPOL African
          Cyberthreat Assessment 2026,{" "}
          <a
            className="underline underline-offset-2 hover:text-muted"
            href="https://www.businessdailyafrica.com/bd/corporate/technology/how-kenyans-lost-sh491m-cryptos-via-sim-hijack-5547058"
            target="_blank"
            rel="noopener"
          >
            Business Daily
          </a>
          ).
        </p>
      </section>

      {/* ---------------- results ---------------- */}
      <section>
        <SectionTitle kicker="Results" title="Shared memory against agents working alone">
          Two tests on synthetic wallets, each designed before it was run, three runs per mode. Both modes use the same model
          and the same four channel agents; Kumbuka adds shared memory, a case agent and the learning loop. <TextLink href="/method">How the tests work</TextLink>
        </SectionTitle>
        <AdaptiveCallout />
        <p className="mt-8 text-xs font-medium uppercase tracking-[0.14em] text-faint">
          Test 1 · ten attacks the playbooks describe: a tie on attacks stopped
        </p>
        <p className="mb-4 mt-2 max-w-3xl text-sm leading-relaxed text-muted">
          The same {ds.events.length.toLocaleString()} events from {ds.subscribers.length} synthetic wallets over 14 days, with{" "}
          {attacks.length} planted attacks ({kes(atRisk)} at stake) and {benign.length} genuine customers whose activity looks
          like an attack.
        </p>
        {shared || isolated ? <Comparison shared={shared} isolated={isolated} recalls={recallCount(shared)} standIn={standIn} /> : <NoRuns />}
        {!standIn && <Repeats />}
      </section>

      {/* ---------------- attacks ---------------- */}
      <section>
        <SectionTitle kicker="The ten attacks" title="How far ahead of the money did the agents act?">
          Each square is one step of an attack, in order. Hover or tap a square for the event. Open a case for every decision,
          the memory it recalled and the incident report.
        </SectionTitle>
        <div className="mb-4">
          <StripLegend />
        </div>
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
          {attacks.map((c) => {
            const s = shared ? caseRunView(c, shared) : undefined;
            const i = isolated ? caseRunView(c, isolated) : undefined;
            return (
              <Link key={c.id} href={`/cases/${c.id}`} className="block px-4 py-4 hover:bg-panel-2 sm:px-5">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-medium">
                    <span className="mr-2 font-mono text-sm text-faint">{c.id}</span>
                    {c.title}
                  </p>
                  <p className="text-xs text-faint">{kes(c.lossAmount)} at stake</p>
                </div>
                {s || i ? (
                  <div className="space-y-2">
                    {[s, i].map((v) =>
                      v ? (
                        <div key={v.mode} className="grid gap-x-4 gap-y-1 sm:grid-cols-[7.5rem_1fr_14rem] sm:items-center">
                          <p className="text-xs text-muted">{v.mode === "shared" ? "Shared memory" : "Isolated agents"}</p>
                          <CaseStrip steps={v.steps} actedAt={v.score?.firstAction?.stepIndex} />
                          <div className="sm:text-right">
                            <Outcome kind="attack" stopped={v.score?.stoppedBeforeLoss} lost={v.score?.kesLost} />
                            {v.score?.stepsEarly ? (
                              <p className="text-xs text-faint">acted {v.score.stepsEarly} steps before the first loss</p>
                            ) : null}
                          </div>
                        </div>
                      ) : null,
                    )}
                  </div>
                ) : (
                  <CaseStrip steps={caseSteps(c)} showOutcomes={false} />
                )}
                <p className="mt-2 text-xs text-faint">{c.modusOperandi}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ---------------- look-alikes ---------------- */}
      <section>
        <SectionTitle kicker="Genuine customers" title="Eight look-alikes that should be left alone">
          A traveller who swaps a SIM out of town, a customer who forgets a PIN, a family that sends money to a new number. A
          fraud system that blocks these is a system people switch off.
        </SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          {benign.map((c) => {
            const s = shared?.score?.cases.find((x) => x.caseId === c.id);
            const i = isolated?.score?.cases.find((x) => x.caseId === c.id);
            return (
              <Link key={c.id} href={`/cases/${c.id}`}>
                <Panel className="h-full p-4 hover:bg-panel-2">
                  <p className="font-medium">
                    <span className="mr-2 font-mono text-sm text-faint">{c.id}</span>
                    {c.title}
                  </p>
                  <p className="mt-1 text-xs text-faint">{c.modusOperandi}</p>
                  {(s || i) && (
                    <div className="mt-3 space-y-1 text-xs text-muted">
                      {s && (
                        <p className="flex flex-wrap items-center gap-2">
                          Shared memory: <Outcome kind="benign" falseBlock={s.falseBlock} />
                        </p>
                      )}
                      {i && (
                        <p className="flex flex-wrap items-center gap-2">
                          Isolated agents: <Outcome kind="benign" falseBlock={i.falseBlock} />
                        </p>
                      )}
                    </div>
                  )}
                </Panel>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ---------------- how ---------------- */}
      <section>
        <SectionTitle kicker="How it works" title="Four channels, one memory, a loop that learns" />
        <div className="grid gap-3 md:grid-cols-4">
          {[
            ["1 · Watch", "Four sentinels each watch one channel (SIM, device, care, money) and query the Postgres ledger for facts: known devices, home town, usual payments, devices seen on other wallets."],
            ["2 · Share", "Anything suspicious is written to a shared Meko datapack and to the Postgres ledger, so the money agent sees (from the ledger) what the SIM agent saw an hour ago, and the case agent finds it in Meko."],
            ["3 · Decide", "The case agent searches the shared signals, the confirmed patterns and the playbooks in Meko, then allows, asks for step-up, or blocks. Its reasoning is saved as a decision trace and an incident report."],
            ["4 · Learn", "When an analyst confirms a case (or a victim reports a loss), the learning agent writes the pattern, promotes it to Meko's Collective Memory and adds the attacker's store, device and numbers to the ledger."],
          ].map(([t, d]) => (
            <Panel key={t} className="p-4">
              <p className="font-medium text-text">{t}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
            </Panel>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted">
          <TextLink href="/memory">See what Kumbuka learned</TextLink> · <TextLink href="/method">Method and limits</TextLink>
        </p>
      </section>
    </div>
  );
}

function usd(n: number) {
  return `$${n < 0.1 ? n.toFixed(3) : n.toFixed(2)}`;
}

function Comparison({ shared, isolated, recalls, standIn }: { shared?: RunBundle; isolated?: RunBundle; recalls: number; standIn: boolean }) {
  const crew = (b?: RunBundle) => {
    if (!b?.score) return undefined;
    const r = returningCrewBlocks(b);
    return `${r.blocked} of ${r.of}${r.meanRisk != null ? ` · risk ${r.meanRisk}` : ""}`;
  };
  const crewIds = shared ? returningCrewBlocks(shared).cases.join(", ") : "";
  const rows: { label: string; note?: string; s?: string; i?: string }[] = [
    {
      label: "Attacks stopped before any money moved",
      s: shared?.score ? `${shared.score.stoppedBeforeLoss} of ${shared.score.attacks}` : undefined,
      i: isolated?.score ? `${isolated.score.stoppedBeforeLoss} of ${isolated.score.attacks}` : undefined,
    },
    {
      label: "Money protected",
      s: shared?.score ? kes(shared.score.kesProtected) : undefined,
      i: isolated?.score ? kes(isolated.score.kesProtected) : undefined,
    },
    {
      label: "Money lost",
      s: shared?.score ? kes(shared.score.kesLost) : undefined,
      i: isolated?.score ? kes(isolated.score.kesLost) : undefined,
    },
    {
      label: "Steps ahead of the first loss (average)",
      note: "Across the attacks it stopped",
      s: shared?.score?.avgStepsEarly != null ? shared.score.avgStepsEarly.toFixed(1) : undefined,
      i: isolated?.score?.avgStepsEarly != null ? isolated.score.avgStepsEarly.toFixed(1) : undefined,
    },
    {
      label: "Returning crews blocked outright",
      note: `The attacks that reuse an earlier attack's shop or phone (${crewIds}): first action a block, not a hold for verification. Mean risk score at that action.`,
      s: crew(shared),
      i: crew(isolated),
    },
    {
      label: "Genuine customers blocked",
      note: "Wallets that were not attacked",
      s: shared?.score ? String(shared.score.genuineWalletsBlocked) : undefined,
      i: isolated?.score ? String(isolated.score.genuineWalletsBlocked) : undefined,
    },
    {
      label: "Genuine customers asked to verify",
      note: "Step-ups on wallets that were not attacked",
      s: shared?.score ? String(shared.score.genuineWalletsSteppedUp) : undefined,
      i: isolated?.score ? String(isolated.score.genuineWalletsSteppedUp) : undefined,
    },
    {
      label: "Decisions whose Meko search returned an earlier case",
      note: "Returned by search · cited as evidence",
      s: shared ? `${recalls} returned · ${citedLearningCount(shared)} cited` : undefined,
      i: isolated ? "0 (no shared memory)" : undefined,
    },
    {
      label: "Model cost for the whole run",
      s: shared ? `${usd(shared.llm.costUsd)} · ${shared.llm.calls} calls` : undefined,
      i: isolated ? `${usd(isolated.llm.costUsd)} · ${isolated.llm.calls} calls` : undefined,
    },
  ];
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-panel text-xs text-muted">
            <th className="px-3 py-3 font-medium sm:px-5" scope="col">
              Measure
            </th>
            <th className="bg-accent/10 px-3 py-3 font-medium text-accent sm:px-5" scope="col">
              Kumbuka (shared memory)
            </th>
            <th className="px-3 py-3 font-medium sm:px-5" scope="col">
              Isolated agents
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
              <td className="bg-accent/5 px-3 py-3 align-top text-base font-semibold tabular-nums text-text sm:px-5 sm:text-lg">
                {r.s ?? "–"}
              </td>
              <td className="px-3 py-3 align-top tabular-nums text-muted sm:px-5 sm:text-base">{r.i ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-line bg-panel px-3 py-2 text-xs text-faint sm:px-5">
        Model: {shared?.model ?? isolated?.model} · context: {shared?.contextStore ?? "–"} · ledger: {shared?.ledger ?? isolated?.ledger}
        {!standIn && shared && (
          <>
            {" "}
            · raw run: <a className="underline" href={`/runs/${shared.id}.json`}>{shared.id}.json</a>
          </>
        )}
        {!standIn && isolated && (
          <>
            {" "}
            · <a className="underline" href={`/runs/${isolated.id}.json`}>{isolated.id}.json</a>
          </>
        )}
      </p>
    </div>
  );
}

/** Test 2's pre-registered verdict, linking to /adaptive. Nothing until the runs are scored (or stand-ins outside dev). */
function AdaptiveCallout() {
  const t2 = adaptive();
  if (!t2) return null;
  const s = t2.summary.totals.shared;
  const i = t2.summary.totals.isolated;
  const attacks = t2.summary.blocklist.cases.filter((c) => c.group === "returning" || c.group === "new-crew");
  const perRun = t2.summary.blocklist.stopped;
  const planted = attacks.length;
  return (
    <div className="mb-2 rounded-xl border border-accent/30 bg-accent/5 px-4 py-4 sm:px-5">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">Test 2 · crews that dodge the playbooks</p>
      {t2.standIn && <p className="mt-1 text-xs font-medium text-warning">⚠ Wiring test: rule stand-ins, not a result</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {[
          ["Kumbuka", `${s.p2Stopped} of ${s.p2Attacks}`, `${s.p2Stopped / s.runs} of ${s.p2Attacks / s.runs} in every run`],
          ["A hand-kept blocklist", `${perRun} of ${planted} per run`, "the ids from confirmed cases; the yardstick"],
          ["The channel agents alone", `${i.p2Stopped} of ${i.p2Attacks}`, "a floor by construction"],
        ].map(([who, n, note]) => (
          <div key={who}>
            <p className="text-xs text-faint">{who}</p>
            <p className="text-2xl font-semibold tracking-tight text-text">{n}</p>
            <p className="text-xs text-muted">{note}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Kumbuka&apos;s agents learned enough of those ids from the cases they handled to stop the same eight, and stopped
        one new crew in every run that the blocklist misses. The cost: genuine customers who used a crew&apos;s shop, phone or number were blocked{" "}
        {s.touchBlocked} of {s.touch} times (alone: {i.touchBlocked}).
      </p>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link href="/adaptive" className="text-accent hover:underline">
          Every case and the blocklist →
        </Link>
        <Link href="/cases/A2#memory-chain" className="text-accent hover:underline">
          One decision traced, memory id and all →
        </Link>
      </p>
    </div>
  );
}

/** The published pair and the repeats made after it: the same code and data, run again, so one lucky run can't carry the result. */
function Repeats() {
  const all = allRuns();
  const n = Math.max(all.shared.length, all.isolated.length);
  if (n < 2) return null;
  const cell = (b?: RunBundle) =>
    b?.score ? (
      <>
        {b.score.stoppedBeforeLoss}/{b.score.attacks} stopped · {kes(b.score.kesLost)} lost · {returningCrewBlocks(b).blocked}/
        {returningCrewBlocks(b).of} returning crews blocked outright · {b.score.genuineWalletsBlocked} genuine blocked ·{" "}
        {b.score.genuineWalletsSteppedUp} asked to verify
      </>
    ) : (
      "–"
    );
  const sum = (bs: RunBundle[]) => {
    const sc = bs.map((b) => b.score).filter((x) => !!x);
    if (!sc.length) return "–";
    const t = (f: (x: NonNullable<RunBundle["score"]>) => number) => sc.reduce((a, x) => a + f(x), 0);
    const crews = bs.filter((b) => b.score).map((b) => returningCrewBlocks(b));
    return `${t((x) => x.stoppedBeforeLoss)}/${t((x) => x.attacks)} stopped · ${kes(t((x) => x.kesLost))} lost · ${crews.reduce((a, c) => a + c.blocked, 0)}/${crews.reduce((a, c) => a + c.of, 0)} returning crews blocked outright · ${t((x) => x.genuineWalletsBlocked)} genuine blocked · ${t((x) => x.genuineWalletsSteppedUp)} asked to verify`;
  };
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <caption className="border-b border-line bg-panel px-3 py-2 text-left text-xs text-muted sm:px-5">
          The same test, run {n} times. Run 1 is the pair above; the others are repeats with the same code, data and model, each
          shared run on new, empty datapacks. The model is not deterministic, so the runs differ.
        </caption>
        <thead>
          <tr className="border-b border-line bg-panel text-xs text-muted">
            <th className="px-3 py-2 font-medium sm:px-5">Run</th>
            <th className="bg-accent/10 px-3 py-2 font-medium text-accent sm:px-5">Shared memory</th>
            <th className="px-3 py-2 font-medium sm:px-5">Isolated agents</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {Array.from({ length: n }, (_, k) => (
            <tr key={k} className="bg-panel/40">
              <th scope="row" className="px-3 py-2 font-normal text-muted sm:px-5">
                {k === 0 ? "1 (above)" : k + 1}
              </th>
              <td className="bg-accent/5 px-3 py-2 tabular-nums sm:px-5">{cell(all.shared[k])}</td>
              <td className="px-3 py-2 tabular-nums text-muted sm:px-5">{cell(all.isolated[k])}</td>
            </tr>
          ))}
          <tr className="bg-panel">
            <th scope="row" className="px-3 py-2 font-medium sm:px-5">
              All runs
            </th>
            <td className="bg-accent/10 px-3 py-2 font-semibold tabular-nums sm:px-5">{sum(all.shared)}</td>
            <td className="px-3 py-2 font-medium tabular-nums text-muted sm:px-5">{sum(all.isolated)}</td>
          </tr>
        </tbody>
      </table>
      <p className="border-t border-line bg-panel px-3 py-2 text-xs text-faint sm:px-5">
        Not counted: the first pair (21 Dec, 17:34), run before a fix to how the learning agent words its lessons. There shared
        memory stopped 10 of 10 and the agents working alone stopped 9, losing KES 31,000 on A6. The isolated agents&apos; code
        has not changed since, so that loss is part of the baseline&apos;s normal spread. Both files are in{" "}
        <code className="font-mono">public/runs/earlier/</code>.
      </p>
    </div>
  );
}
