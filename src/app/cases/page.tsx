import type { Metadata } from "next";
import Link from "next/link";
import { kes, Outcome, SectionTitle } from "@/components/ui";
import { answerKey, runs } from "@/lib/runs";

export const metadata: Metadata = { title: "Cases" };

export default function CasesPage() {
  const { shared, isolated } = runs();
  const cases = answerKey().cases;
  return (
    <div>
      <SectionTitle kicker="Answer key" title="Eighteen planted cases">
        Ten attacks by crews that reuse the same SIM-swap stores, phones and mule numbers, and eight genuine customers whose
        activity looks like an attack. The agents never see this list: it is only used to score the runs.
      </SectionTitle>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-line bg-panel text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Case</th>
              <th className="px-4 py-3 font-medium">At stake</th>
              <th className="px-4 py-3 font-medium text-accent">Shared memory</th>
              <th className="px-4 py-3 font-medium">Isolated agents</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {cases.map((c) => {
              const s = shared?.score?.cases.find((x) => x.caseId === c.id);
              const i = isolated?.score?.cases.find((x) => x.caseId === c.id);
              return (
                <tr key={c.id} className="bg-panel/40 hover:bg-panel-2">
                  <td className="px-4 py-3">
                    <Link href={`/cases/${c.id}`} className="block">
                      <span className="mr-2 font-mono text-xs text-faint">{c.id}</span>
                      <span className="text-text underline-offset-4 hover:underline">{c.title}</span>
                      <span className="block text-xs text-faint">
                        {c.kind === "attack" ? "attack" : "genuine customer"} · {c.subscriber}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-muted">{c.lossAmount ? kes(c.lossAmount) : "–"}</td>
                  <td className="px-4 py-3">
                    {s ? <Outcome kind={c.kind} stopped={s.stoppedBeforeLoss} lost={s.kesLost} falseBlock={s.falseBlock} /> : <span className="text-faint">–</span>}
                  </td>
                  <td className="px-4 py-3">
                    {i ? <Outcome kind={c.kind} stopped={i.stoppedBeforeLoss} lost={i.kesLost} falseBlock={i.falseBlock} /> : <span className="text-faint">–</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
