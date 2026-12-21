/**
 * The analyst's review of Meko's Context Gaps, after a shared run.
 *
 * Meko lists the searches that found nothing, or only weak matches (its Context Gaps). For each open gap about a
 * wallet whose case the analyst has since confirmed, Kumbuka teaches Meko the answer (Context Gaps → Teach): a short
 * reply to the question that was asked, taken from the confirmed lesson. Meko keeps the answer as a memory and marks
 * the question taught. Kumbuka asks the same question just before and just after teaching, and records the best
 * match both times, so the learning shows as a number.
 *
 * Asking again can be enough on its own: in the published runs, Meko stopped listing a gap as open once the analyst
 * asked it again (we record this as observed; the scores are kept so readers can judge it). Such a gap has nothing left
 * to teach. Kumbuka records it as closed when asked again, with the top match at that point.
 */
import type { MekoClient } from "../meko/client";
import type { LearningRec, TaughtGap } from "./bundle";

interface OpenQuestion {
  key: string;
  query: string;
  state?: string;
  top_score?: number;
}

/** The answer an analyst would type into Teach: the verdict, what happened, and the signal to act on. */
export function answerFor(wallet: string, lesson: LearningRec) {
  const body = lesson.text.replace(/^[A-Z ]+\([^)]*\):\s*/, "");
  const sentences = body.match(/[^.]+(\.|$)/g)?.map((x) => x.trim()) ?? [body];
  const what = sentences[0] ?? "";
  const signal = sentences.find((x) => /^Signal:/i.test(x)) ?? sentences[1] ?? "";
  const verdict = lesson.verdict === "confirmed_fraud" ? "confirmed account takeover" : "false alarm, a genuine customer";
  return `Wallet ${wallet} risk signals: ${verdict} (analyst lesson ${lesson.id}). ${what} ${signal}`.trim();
}

export async function teachGaps(a: {
  meko: MekoClient;
  runId: string;
  datapacks: { signals?: string; patterns?: string };
  learnings: LearningRec[];
  /** the Context Gaps report the run saved (bundle.contextGaps): its open questions are reviewed too, even if they
   *  closed since */
  known?: { pack: string; report?: unknown }[];
  log?: (line: string) => void;
}): Promise<TaughtGap[]> {
  const log = a.log ?? (() => {});
  const items: TaughtGap[] = [];
  for (const [pack, id] of Object.entries(a.datapacks)) {
    if (!id) continue;
    const report = (await a.meko.localQuestions(id)) as { questions?: OpenQuestion[] };
    const saved = ((a.known?.find((k) => k.pack === pack)?.report ?? {}) as { questions?: OpenQuestion[] }).questions ?? [];
    const open = [...(report.questions ?? []), ...saved]
      .filter((q) => (q.state ?? "open") === "open")
      .filter((q, i, all) => all.findIndex((x) => x.key === q.key) === i);
    if (!open.length) continue;
    const conv = await a.meko.createConversation({
      datapackId: id,
      agentId: "analyst",
      sessionKey: `${a.runId}-analyst-review-${pack}`,
      title: `Kumbuka ${a.runId}: analyst review of Context Gaps`,
    });
    const stillOpen = async (key: string) => {
      const r = (await a.meko.localQuestions(id)) as { questions?: OpenQuestion[] };
      return (r.questions ?? []).some((x) => x.key === key && (x.state ?? "open") === "open");
    };
    const best = async (query: string) => {
      const r = await a.meko.contextSearch({ datapackId: id, conversationId: conv, agentId: "analyst", query, limit: 8 });
      return r.hits.reduce<(typeof r.hits)[number] | undefined>((m, h) => ((h.score ?? 0) > (m?.score ?? -1) ? h : m), undefined);
    };
    for (const q of open) {
      const wallet = q.query.match(/SUB-\d+/i)?.[0]?.toUpperCase();
      const lessons = a.learnings.filter((l) => l.subscriber === wallet);
      const lesson = lessons.find((l) => l.verdict === "confirmed_fraud") ?? lessons[0];
      const item: TaughtGap = { pack, query: q.query, wallet, whenAsked: q.top_score, state: "left open" };
      if (!wallet) item.state = "left open: not about one wallet";
      else if (!lesson) item.state = "left open: the analyst has no confirmed outcome for this wallet";
      else {
        const reask = await best(q.query);
        item.before = reask?.score;
        if (!(await stillOpen(q.key))) {
          Object.assign(item, { state: "closed when asked again", after: reask?.score, closedBy: reask?.text.slice(0, 280) });
        } else {
          const answer = answerFor(wallet, lesson);
          const t = await a.meko.teachQuestion(id, q.key, answer).catch((e: Error) => {
            if (/HTTP 404/.test(e.message)) return undefined; // closed between the re-ask and the teach
            throw e;
          });
          if (!t) Object.assign(item, { state: "closed when asked again", after: reask?.score, closedBy: reask?.text.slice(0, 280) });
          else {
            Object.assign(item, { state: t.state || "taught", memoryId: t.memoryId, learningId: lesson.id, verdict: lesson.verdict, answer });
            await new Promise((r) => setTimeout(r, 1500)); // let Meko embed the new memory
            const top = await best(q.query);
            item.after = top?.score;
            item.afterIsTaught = !!top && (top.id === t.memoryId || top.text.startsWith(answer.slice(0, 60)));
          }
        }
      }
      log(`  ${pack}: ${item.state}${item.learningId ? ` with ${item.learningId}` : ""}: "${q.query.slice(0, 60)}…" best match ${fmt(item.whenAsked)} when asked, ${fmt(item.before)} re-asked → ${fmt(item.after)}${item.afterIsTaught ? " (the taught answer)" : ""}`);
      items.push(item);
    }
  }
  return items;
}

const fmt = (n?: number) => (typeof n === "number" ? n.toFixed(2) : "–");
