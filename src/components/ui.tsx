import Link from "next/link";
import type { ReactNode } from "react";
import type { Channel } from "@/lib/types";
import type { Decision } from "@/lib/engine/bundle";

export const CHANNEL_LABEL: Record<Channel, string> = {
  sim: "SIM",
  device: "Device",
  care: "Care",
  money: "Money",
};

export const CHANNEL_AGENT: Record<Channel, string> = {
  sim: "sim-sentinel",
  device: "device-sentinel",
  care: "care-sentinel",
  money: "money-sentinel",
};

const CHANNEL_BG: Record<Channel, string> = {
  sim: "bg-sim",
  device: "bg-device",
  care: "bg-care",
  money: "bg-money",
};

export function kes(n: number | undefined | null) {
  if (n == null) return "–";
  return `KES ${Math.round(n).toLocaleString("en-KE")}`;
}

/** "Wed 3 Dec, 21:10" in Nairobi time. */
export function when(ts: string, withDay = true) {
  const d = new Date(ts);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });
  if (!withDay) return time;
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Nairobi" });
  return `${day}, ${time}`;
}

export function ChannelTag({ channel }: { channel: Channel }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className={`inline-block size-2 rounded-full ${CHANNEL_BG[channel]}`} aria-hidden />
      {CHANNEL_LABEL[channel]}
    </span>
  );
}

export function DecisionChip({ decision }: { decision: Decision }) {
  const style =
    decision === "BLOCK"
      ? "border-critical/60 text-[#ff8b8b]"
      : decision === "STEP_UP"
        ? "border-warning/60 text-warning"
        : "border-line text-muted";
  const glyph = decision === "BLOCK" ? "⛔" : decision === "STEP_UP" ? "⚠" : "○";
  const label = decision === "STEP_UP" ? "Step-up" : decision === "BLOCK" ? "Block" : "Allow";
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium ${style}`}>
      <span aria-hidden>{glyph}</span>
      {label}
    </span>
  );
}

/** Outcome of a planted case. Status colour plus glyph plus words, never colour alone. */
export function Outcome({ stopped, lost, kind, falseBlock }: { stopped?: boolean; lost?: number; kind: "attack" | "benign"; falseBlock?: boolean }) {
  if (kind === "benign") {
    return falseBlock ? (
      <span className="inline-flex items-center gap-1 text-sm text-serious">
        <span aria-hidden>✕</span> Genuine customer blocked
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-sm text-good">
        <span aria-hidden>✓</span> Left alone
      </span>
    );
  }
  return stopped ? (
    <span className="inline-flex items-center gap-1 text-sm text-good">
      <span aria-hidden>✓</span> Stopped before any loss
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-sm text-[#ff8b8b]">
      <span aria-hidden>✕</span> {kes(lost)} lost
    </span>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-panel ${className}`}>{children}</div>;
}

export function SectionTitle({ kicker, title, children }: { kicker?: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 max-w-3xl">
      {kicker && <p className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-accent">{kicker}</p>}
      <h2 className="text-2xl font-semibold tracking-tight text-text sm:text-3xl">{title}</h2>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </div>
  );
}

export function StandInBanner() {
  return (
    <div className="border-b border-warning/40 bg-warning/10 print:hidden px-4 py-2 text-center text-sm text-warning">
      ⚠ Wiring test: rule stand-ins made these decisions instead of Claude (and, in --dev runs, stood in for Meko too). They are not results and are never published.
    </div>
  );
}

export function NoRuns() {
  return (
    <Panel className="p-6">
      <p className="font-medium text-text">No published run yet</p>
      <p className="mt-2 text-sm text-muted">
        Results appear here once a detection run has been made with Claude and Meko Cloud, using{" "}
        <code className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-xs">npx tsx scripts/run.mts --mode shared</code> and{" "}
        <code className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-xs">--mode isolated</code>. Until then, this page shows
        the dataset and the answer key only.
      </p>
    </Panel>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
      {children}
    </Link>
  );
}
