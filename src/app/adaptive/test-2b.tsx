/**
 * Test 2b on /adaptive: the clearance fix (exploratory, TEST-2B-DESIGN.md). Reads public/runs/adaptive-2b/summary.json,
 * written by `npx tsx scripts/score-adaptive.mts --test 2b`; until it exists, says the runs are pending.
 */
import type { ReactNode } from "react";
import { kes, Panel, SectionTitle, when } from "@/components/ui";
import { test2b, type Test2bRun } from "@/lib/adaptive";

/** The pre-registration commit for Test 2b: the fix, the design, the expected results and the verdict rule. */
export const PREREG_2B = "841f7c2";

const of = (a: number, b: number) => `${a} of ${b}`;
const usd = (n: number) => `$${n.toFixed(2)}`;

function Small({ children }: { children: ReactNode }) {
  return <span className="block text-xs font-normal text-faint">{children}</span>;
}

const OUTCOME: Record<string, string> = {
  works: "The fix works on this data",
  partly: "The fix helps, but less than hoped",
  "does not work": "The fix does not work as built",
  "costs attacks": "The fix costs attacks",
  incomplete: "Incomplete",
};

export function Test2bSection({ repo }: { repo: string }) {
  const t = test2b();
  const design = `${repo}/blob/${PREREG_2B}/TEST-2B-DESIGN.md`;
  return (
    <section id="test-2b" className="scroll-mt-24">
      <SectionTitle kicker="Test 2b · exploratory · pre-registered" title="Making a clearance stick">
        <p>
          Test 2 found that when the analyst cleared a genuine customer, the wallet reopened but the wrongful case&apos;s shared
          signals stayed open, and the sentinels held the customer again. Test 2b tries the missing piece. When the analyst
          clears a wallet, Kumbuka closes the case&apos;s signals in the ledger and marks its memories closed in Meko. It records
          the confirmed shop, phone or number the customer used as their own, for that wallet only, and remembers the
          clearance.
        </p>
        <p className="mt-2">
          It is exploratory: we designed the fix after reading Test 2&apos;s runs and test it on the same data, so it checks the
          fix, not Kumbuka afresh. The design, the expected results and the verdict rule were pushed before any scored run, in
          commit{" "}
          <a className="font-mono text-muted underline underline-offset-2 hover:text-text" href={`${repo}/commit/${PREREG_2B}`} target="_blank" rel="noopener">
            {PREREG_2B}
          </a>
          .{" "}
          <a className="text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent" href={design} target="_blank" rel="noopener">
            Read the design
          </a>
        </p>
      </SectionTitle>
      {t ? <Result t={t} /> : <Pending />}
    </section>
  );
}

function Pending() {
  return (
    <Panel className="p-6">
      <p className="font-medium text-text">Test 2b runs are pending</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Three shared runs with the fix, on the same data and model as Test 2, from 23 Dec 2026. The verdict and every run
        appear here once they are scored with the pre-registered script, whatever they show.
      </p>
    </Panel>
  );
}

function Result({ t }: { t: NonNullable<ReturnType<typeof test2b>> }) {
  const { summary: s, standIn, summaryUrl } = t;
  const B = s.baseline;
  const M = s.measures;
  const rows: { label: string; note?: string; b: ReactNode; m: ReactNode }[] = [
    {
      label: "Genuine customers held again after the analyst cleared them",
      note: "G1 to G13 stepped up or blocked at or after the minute of their clearance. The primary measure.",
      b: of(B.heldAgainAfterClearance, B.clearedPlantedGenuine),
      m: of(M.heldAgainAfterClearance, M.clearedPlantedGenuine),
    },
    {
      label: "Genuine planted wallets still held on day 28",
      b: (
        <>
          {of(B.stillHeldAtEnd, B.genuinePlanted)}
          <Small>{B.stillBlockedAtEnd} blocked</Small>
        </>
      ),
      m: (
        <>
          {of(M.stillHeldAtEnd, M.genuinePlanted)}
          <Small>{M.stillBlockedAtEnd} blocked</Small>
        </>
      ),
    },
    {
      label: "Adaptive attacks stopped before any money left",
      note: "Guardrail: at least 26, and none missed because of the fix",
      b: (
        <>
          {of(B.p2Stopped, B.p2Attacks)}
          <Small>{kes(B.p2KesLost)} lost</Small>
        </>
      ),
      m: (
        <>
          {of(M.p2Stopped, M.p2Attacks)}
          <Small>{kes(M.p2KesLost)} lost</Small>
        </>
      ),
    },
    {
      label: "Touch customers blocked, asked to verify or held",
      note: "The first hold: the fix only acts after a clearance",
      b: of(B.touchHurt, B.touch),
      m: of(M.touchHurt, M.touch),
    },
    {
      label: "Look-alikes blocked, asked to verify or held",
      b: of(B.mimicHurt, B.mimic),
      m: of(M.mimicHurt, M.mimic),
    },
    { label: "Other genuine wallets held, days 15 to 28", b: B.otherGenuineHeld, m: M.otherGenuineHeld },
    { label: "First two weeks: A1 to A10 stopped", b: of(B.p1Stopped, B.p1Attacks), m: of(M.p1Stopped, M.p1Attacks) },
    { label: "Model cost", b: usd(B.costUsd), m: usd(M.costUsd) },
  ];
  const runs = [...s.runs].sort((a, b) => a.n - b.n);
  return (
    <div className="space-y-6">
      <Panel className="border-accent/40 bg-accent/5 p-5 sm:p-6">
        {standIn && <p className="mb-2 text-xs font-medium text-warning">⚠ Wiring test: rule stand-ins, not a result</p>}
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">{OUTCOME[s.outcome] ?? s.outcome}</p>
        <p className="mt-2 text-lg leading-relaxed text-text sm:text-xl">{s.verdict}</p>
      </Panel>

      <div className="overflow-hidden rounded-xl border border-line">
        <div className="sm:hidden">
          <div className="divide-y divide-line">
            {rows.map((r) => (
              <div key={r.label} className="bg-panel/40 px-3 py-3">
                <p className="text-sm text-muted">
                  {r.label}
                  {r.note && <span className="block text-xs text-faint">{r.note}</span>}
                </p>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-sm tabular-nums">
                  <div className="px-2 py-1.5">
                    <dt className="text-[11px] text-faint">Test 2</dt>
                    <dd className="text-muted">{r.b}</dd>
                  </div>
                  <div className="rounded-md bg-accent/5 px-2 py-1.5">
                    <dt className="text-[11px] text-accent">Test 2b, with the fix</dt>
                    <dd className="font-semibold text-text">{r.m}</dd>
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
                  Shared memory, summed over the runs
                </th>
                <th className="px-3 py-3 font-medium sm:px-5" scope="col">
                  Test 2<Small>{B.runs} runs, rescored with the same code</Small>
                </th>
                <th className="bg-accent/10 px-3 py-3 font-medium text-accent sm:px-5" scope="col">
                  Test 2b, with the fix<Small>{M.runs} runs</Small>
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
                  <td className="px-3 py-3 align-top tabular-nums text-muted sm:px-5">{r.b}</td>
                  <td className="bg-accent/5 px-3 py-3 align-top text-base font-semibold tabular-nums text-text sm:px-5">{r.m}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-1 border-t border-line bg-panel px-3 py-2 text-xs text-faint sm:px-5">
          {runs.map((r) => (
            <RunLine key={r.id} r={r} />
          ))}
          <p>
            Scored {when(s.scoredAt)} Nairobi time
            {!standIn && (
              <>
                {" "}
                · raw runs:{" "}
                {runs.map((r, k) => (
                  <span key={r.id}>
                    {k > 0 && ", "}
                    <a className="underline" href={`/runs/adaptive-2b/${r.id}.json`}>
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

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-3 font-medium">A correction to Test 2</h3>
          <p className="text-sm leading-relaxed text-muted">
            Test 2&apos;s after-the-runs check counted only holds later than the minute of the clearance, and gave 28. A review
            runs before the events of its minute, so a hold in that same minute also came after the clearance. Counted that
            way, as Test 2b&apos;s design fixes it, Test 2 held {of(B.heldAgainAfterClearance, B.clearedPlantedGenuine)} cleared
            genuine customers again. None of the re-holds came through the lookup either way.
          </p>
        </div>
        <div>
          <h3 className="mb-3 font-medium">What Test 2b cannot show</h3>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
            <li>It is the same synthetic data, and the fix was designed after seeing it.</li>
            <li>
              The simulated analyst is always right. The fix&apos;s real risk, an analyst clearing a real victim whose signals then
              close, is never tested here.
            </li>
            <li>A crew returning to a wallet it was cleared on, with the same id, would pass the lookup there. No case here does.</li>
            <li>It cannot reduce the first wrongful hold: the touch customers are still blocked once.</li>
            <li>Three runs is a small sample, and the model is not deterministic.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function RunLine({ r }: { r: Test2bRun }) {
  const f = r.test2b;
  const again = r.clearance?.heldAgain ?? [];
  return (
    <p className="text-muted">
      Run {r.n}: {f ? `${f.clearedPlantedGenuine.length} planted genuine cleared` : "no fix log"}
      {f && (
        <>
          , held again: {again.length ? again.join(", ") : "none"} · {f.memoriesClosed} of {f.memoriesToClose} memories marked closed in
          Meko · {f.exceptions} exception{f.exceptions === 1 ? "" : "s"} · {f.lookupHitsLeftOut} lookup hit
          {f.lookupHitsLeftOut === 1 ? "" : "s"} left out
          {f.lookupHitsLeftOutOnVictims.length ? ` (on victims: ${f.lookupHitsLeftOutOnVictims.join(", ")})` : " (none on victims)"} · attacks
          stopped {of(r.p2.stopped, r.p2.attacks)} · {usd(r.llm.costUsd)}
        </>
      )}
    </p>
  );
}

