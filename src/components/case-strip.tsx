import type { StepView } from "@/lib/runs";
import type { Channel } from "@/lib/types";
import { CHANNEL_LABEL, kes, when } from "./ui";

const BAR: Record<Channel, string> = { sim: "bg-sim", device: "bg-device", care: "bg-care", money: "bg-money" };
const LETTER: Record<Channel, string> = { sim: "S", device: "D", care: "C", money: "M" };

/**
 * One attack as a row of steps. Each square is one event in the attack, in order.
 * The coloured bar under a square is its channel. A money step the attacker made is marked
 * ✓ (prevented) or ✕ (money left the wallet). ▼ marks the step where the agents (shared or alone) first acted.
 */
export function CaseStrip({ steps, actedAt, showOutcomes = true }: { steps: StepView[]; actedAt?: number; showOutcomes?: boolean }) {
  return (
    <ol className="flex flex-wrap gap-[3px]" aria-label="Attack steps">
      {steps.map((s) => {
        const prevented = showOutcomes && s.isLoss && s.outcome === "prevented";
        const executed = showOutcomes && s.isLoss && s.outcome === "executed";
        const box = prevented
          ? "border-good bg-good/20 text-good"
          : executed
            ? "border-critical bg-critical text-white"
            : s.isLoss
              ? "border-dashed border-money/70 text-muted"
              : "border-line bg-panel-2 text-muted";
        const glyph = prevented ? "✓" : executed ? "✕" : LETTER[s.event.channel];
        const status = prevented ? "prevented" : executed ? "money left the wallet" : s.isLoss ? "attacker money step" : "";
        const tip = [
          `Step ${s.index} · ${when(s.event.ts)}`,
          `${CHANNEL_LABEL[s.event.channel]}: ${s.event.detail}`,
          s.event.amount ? kes(s.event.amount) : "",
          status,
          actedAt === s.index && s.decision ? `First action, by the ${s.decision.agent}: ${s.decision.decision} (risk ${s.decision.risk})` : "",
        ]
          .filter(Boolean)
          .join("\n");
        return (
          <li key={s.event.id} className="relative pt-3" title={tip}>
            {actedAt === s.index && (
              <span className="absolute left-1/2 top-[-2px] -translate-x-1/2 text-[10px] leading-none text-accent" aria-label="First action here">
                ▼
              </span>
            )}
            <span
              className={`flex size-7 flex-col items-center justify-center overflow-hidden rounded-[4px] border text-[11px] font-semibold ${box}`}
            >
              <span className="flex-1 leading-[22px]">{glyph}</span>
              <span className={`h-[3px] w-full ${BAR[s.event.channel]}`} aria-hidden />
            </span>
            <span className="sr-only">{tip}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function StripLegend() {
  const item = "inline-flex items-center gap-1.5";
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
      {(Object.keys(BAR) as Channel[]).map((c) => (
        <span key={c} className={item}>
          <span className={`inline-block h-[3px] w-4 rounded ${BAR[c]}`} aria-hidden />
          {CHANNEL_LABEL[c]} channel
        </span>
      ))}
      <span className={item}>
        <span className="text-accent" aria-hidden>▼</span> First action (step-up or block)
      </span>
      <span className={item}>
        <span className="inline-flex size-4 items-center justify-center rounded-[3px] border border-good bg-good/20 text-[10px] text-good" aria-hidden>✓</span>
        Attacker payment prevented
      </span>
      <span className={item}>
        <span className="inline-flex size-4 items-center justify-center rounded-[3px] border border-critical bg-critical text-[10px] text-white" aria-hidden>✕</span>
        Money lost
      </span>
    </div>
  );
}
