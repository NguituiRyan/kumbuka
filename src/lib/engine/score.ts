/**
 * Scores a run against the answer key. The agents never see the answer key; it is used here, after
 * the run, and by the simulated analyst (whose verdict stands in for a human investigation).
 */
import type { AnswerKey, Dataset } from "../types";
import type { CaseScore, RunBundle, Score } from "./bundle";

export function scoreRun(run: RunBundle, key: AnswerKey, dataset: Dataset): Score {
  const byId = new Map(dataset.events.map((e) => [e.id, e]));
  const outcome = new Map(run.timeline.map((t) => [t.eventId, t.outcome]));
  const processed = new Set(run.timeline.map((t) => t.eventId));
  const cases: CaseScore[] = [];
  const victims = new Set(key.cases.filter((c) => c.kind === "attack").map((c) => c.subscriber));

  for (const c of key.cases) {
    if (!c.eventIds.some((id) => processed.has(id))) continue; // outside this run's window
    const steps = c.eventIds;
    const actions = run.decisions
      .filter((d) => d.subscriber === c.subscriber && d.decision !== "ALLOW")
      .sort((a, b) => (a.ts < b.ts ? -1 : 1));
    const first = actions[0];
    let stepIndex = -1;
    if (first) {
      stepIndex = steps.indexOf(first.eventId);
      if (stepIndex < 0) {
        // decision on an event outside the case: count it at the last case step that came before it
        stepIndex = steps.reduce((acc, id, i) => ((byId.get(id)?.ts ?? "") <= first.ts ? i : acc), -1);
      }
    }
    const cs: CaseScore = { caseId: c.id, kind: c.kind, title: c.title, subscriber: c.subscriber };
    if (first) cs.firstAction = { decisionId: first.id, eventId: first.eventId, decision: first.decision, stepIndex: stepIndex + 1 };

    if (c.kind === "attack") {
      const lossIdx = c.firstLossEventId ? steps.indexOf(c.firstLossEventId) : steps.length - 1;
      cs.firstLossStepIndex = lossIdx + 1;
      const atRisk = c.lossAmount ?? 0;
      const lost = (c.attackerMoneyEventIds ?? [])
        .filter((id) => outcome.get(id) === "executed")
        .reduce((s, id) => s + (byId.get(id)?.amount ?? 0), 0);
      cs.kesAtRisk = atRisk;
      cs.kesLost = lost;
      cs.kesProtected = atRisk - lost;
      cs.stoppedBeforeLoss = !!first && stepIndex >= 0 && stepIndex <= lossIdx && lost === 0;
      if (cs.stoppedBeforeLoss) cs.stepsEarly = lossIdx - stepIndex;
    } else {
      cs.falseBlock = actions.some((a) => a.decision === "BLOCK");
      cs.stepUpFriction = !cs.falseBlock && actions.some((a) => a.decision === "STEP_UP");
    }
    cases.push(cs);
  }

  const attacks = cases.filter((c) => c.kind === "attack");
  const stopped = attacks.filter((c) => c.stoppedBeforeLoss);
  const genuineBlocked = new Set(run.decisions.filter((d) => d.decision === "BLOCK" && !victims.has(d.subscriber)).map((d) => d.subscriber));
  const genuineStepped = new Set(
    run.decisions.filter((d) => d.decision === "STEP_UP" && !victims.has(d.subscriber) && !genuineBlocked.has(d.subscriber)).map((d) => d.subscriber),
  );
  return {
    attacks: attacks.length,
    stoppedBeforeLoss: stopped.length,
    kesAtRisk: attacks.reduce((s, c) => s + (c.kesAtRisk ?? 0), 0),
    kesProtected: attacks.reduce((s, c) => s + (c.kesProtected ?? 0), 0),
    kesLost: attacks.reduce((s, c) => s + (c.kesLost ?? 0), 0),
    avgStepsEarly: stopped.length ? Math.round((stopped.reduce((s, c) => s + (c.stepsEarly ?? 0), 0) / stopped.length) * 10) / 10 : null,
    genuineWalletsBlocked: genuineBlocked.size,
    genuineWalletsSteppedUp: genuineStepped.size,
    cases,
  };
}
