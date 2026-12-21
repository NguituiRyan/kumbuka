/**
 * A rule-based stand-in for the model, used ONLY to test the pipeline's wiring without an API key.
 * Runs made with it are labelled "dev" and are never published or scored for judging.
 */
import type { Ask } from "./llm";
import { DecisionSchema, IsolatedSignalSchema, LearningSchema, SignalSchema } from "./agents";

export const devAsk: Ask = async ({ schema, prompt }) => {
  const has = (re: RegExp) => re.test(prompt);
  const kmMatch = [...prompt.matchAll(/(\d+) km from home/g)].map((m) => Number(m[1]));
  const far = kmMatch.some((k) => k > 100);
  let out: unknown;
  if (schema === (SignalSchema as unknown) || schema === (IsolatedSignalSchema as unknown)) {
    let sev = 20;
    if (far) sev = Math.max(sev, 55);
    if (has(/NOT one of|failed|forwarding|eSIM/i)) sev = Math.max(sev, 50);
    if (has(/Open signal from/)) sev = Math.max(sev, 65);
    if (has(/confirmed as attacker infrastructure|also been used on/)) sev = 92;
    const sub = prompt.match(/Subscriber (SUB-\d+)/)?.[1] ?? "?";
    const what = prompt.match(/What happened: (.*)/)?.[1] ?? "";
    const base = { severity: sev, kind: sev >= 60 ? "possible takeover step" : "weak indicator", summary: `${sub}: ${what}`, escalate: sev >= 60 };
    out = schema === (IsolatedSignalSchema as unknown) ? { ...base, decision: sev >= 85 ? "BLOCK" : sev >= 65 ? "STEP_UP" : "ALLOW", reasons: ["dev rule"] } : base;
  } else if (schema === (DecisionSchema as unknown)) {
    const s = (prompt.match(/\n\[S\d+\]/g) ?? []).length;
    const confirmed = has(/confirmed as attacker infrastructure|touches confirmed/);
    const decision = confirmed || s >= 3 ? "BLOCK" : s >= 2 ? "STEP_UP" : "ALLOW";
    out = {
      decision,
      risk: decision === "BLOCK" ? 90 : decision === "STEP_UP" ? 65 : 25,
      headline: `dev rule: ${s} shared signals${confirmed ? ", confirmed infrastructure" : ""}`,
      reasons: ["dev rule"],
      evidence: [{ ref: "S1", why: "dev" }],
      plan: ["dev"],
    };
  } else if (schema === (LearningSchema as unknown)) {
    const stores = [...new Set(prompt.match(/ST-\d+/g) ?? [])];
    const devices = [...new Set(prompt.match(/DEV-\d+/g) ?? [])];
    out = {
      pattern: "dev rule learning",
      indicators: [...stores.map((v) => ({ kind: "store", value: v })), ...devices.map((v) => ({ kind: "device", value: v }))].slice(0, 8),
      earliestStop: "dev",
    };
  } else throw new Error("devAsk: unknown schema");
  return { output: schema.parse(out), usage: { inputTokens: Math.ceil(prompt.length / 4), outputTokens: 60 }, ms: 0, model: "dev-rules" };
};
