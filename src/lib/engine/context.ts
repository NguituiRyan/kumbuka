/**
 * Where agents keep and find shared context.
 *
 * MekoStore is the real one: two Meko datapacks, kept apart as the fraud brief asks
 *   - "signals":  raw risk signals, case conversations, decision traces, incident reports
 *   - "patterns": confirmed attacker patterns (promoted to Collective Memory) + the fraud playbooks
 *
 * DevStore is an in-memory stand-in used only to test the wiring without a Meko key. Runs made with
 * it are labelled "dev-stand-in" and are never published.
 */
import { createHash } from "node:crypto";
import type { ContextHit, ContextResult, MekoClient } from "../meko/client";

export type Pack = "signals" | "patterns";

export interface ContextStore {
  kind: "meko-cloud" | "meko-local" | "dev-stand-in";
  datapackIds: Record<Pack, string>;
  conversation(pack: Pack, key: string, title: string, agent: string): Promise<string>;
  remember(a: { pack: Pack; conversationId: string; agent: string; text: string; metadata?: Record<string, unknown> }): Promise<string[]>;
  search(a: { pack: Pack; conversationId: string; agent: string; query: string; limit?: number }): Promise<ContextResult>;
  logTurn(a: {
    pack: Pack;
    conversationId: string;
    agent: string;
    input: string;
    output: string;
    reasoning?: string;
    plan?: string[];
    metadata?: Record<string, unknown>;
    seed?: string;
  }): Promise<void>;
  trackTokens(a: { pack: Pack; conversationId: string; name: string; model: string; inputTokens: number; outputTokens: number }): Promise<void>;
  putArtifact(a: { pack: Pack; conversationId: string; agent: string; filename: string; markdown: string }): Promise<string | undefined>;
  promote(a: { pack: Pack; conversationId: string; agent: string; memoryIds: string[] }): Promise<boolean>;
  /** Replace a memory's text; only the agent that wrote it may (Test 2b's clearance fix). */
  update(a: { pack: Pack; conversationId: string; agent: string; memoryId: string; text: string }): Promise<void>;
  /** Meko's Context Gaps report: searches that came back empty or weak (Cloud over MCP, open source over REST). */
  gaps?(): Promise<{ pack: Pack; report: unknown }[]>;
}

export class MekoStore implements ContextStore {
  kind: ContextStore["kind"];
  private convs = new Map<string, string>();
  constructor(
    private readonly meko: MekoClient,
    readonly datapackIds: Record<Pack, string>,
    private readonly runId: string,
  ) {
    this.kind = meko.url.includes("127.0.0.1") || meko.url.includes("localhost") ? "meko-local" : "meko-cloud";
  }

  async gaps() {
    const out: { pack: Pack; report: unknown }[] = [];
    for (const pack of Object.keys(this.datapackIds) as Pack[]) {
      const id = this.datapackIds[pack];
      const report = await (this.kind === "meko-cloud" ? this.meko.shortfalls(id) : this.meko.localQuestions(id)).catch(
        (e: Error) => ({ error: e.message }),
      );
      out.push({ pack, report });
    }
    return out;
  }

  async conversation(pack: Pack, key: string, title: string, agent: string) {
    const k = `${pack}:${key}`;
    const hit = this.convs.get(k);
    if (hit) return hit;
    const id = await this.meko.createConversation({
      datapackId: this.datapackIds[pack],
      agentId: agent,
      sessionKey: `${this.runId}:${k}`,
      title,
      metadata: { run: this.runId },
    });
    this.convs.set(k, id);
    return id;
  }

  remember(a: Parameters<ContextStore["remember"]>[0]) {
    return this.meko.addMemory({
      datapackId: this.datapackIds[a.pack],
      conversationId: a.conversationId,
      agentId: a.agent,
      text: a.text,
      runId: this.runId,
      metadata: { ...a.metadata, run: this.runId },
    });
  }

  search(a: Parameters<ContextStore["search"]>[0]) {
    return this.meko.contextSearch({
      datapackId: this.datapackIds[a.pack],
      conversationId: a.conversationId,
      agentId: a.agent,
      query: a.query,
      limit: a.limit,
    });
  }

  async logTurn(a: Parameters<ContextStore["logTurn"]>[0]) {
    await this.meko.addTurn({
      datapackId: this.datapackIds[a.pack],
      conversationId: a.conversationId,
      agentId: a.agent,
      input: a.input,
      output: a.output,
      reasoning: a.reasoning,
      plan: a.plan,
      metadata: { ...a.metadata, run: this.runId },
      seed: a.seed,
    });
  }

  async trackTokens(a: Parameters<ContextStore["trackTokens"]>[0]) {
    if (this.kind !== "meko-cloud") return; // Cloud-only tool
    await this.meko
      .trackTokens({ datapackId: this.datapackIds[a.pack], ...a })
      .catch(() => undefined); // best-effort: never fail a decision over accounting
  }

  async putArtifact(a: Parameters<ContextStore["putArtifact"]>[0]) {
    const r = await this.meko.putArtifact({
      datapackId: this.datapackIds[a.pack],
      conversationId: a.conversationId,
      agentId: a.agent,
      filename: a.filename,
      content: a.markdown,
      contentType: "text/markdown",
    });
    return r.contentHash || r.artifactId || undefined;
  }

  async update(a: Parameters<ContextStore["update"]>[0]) {
    await this.meko.updateMemory({
      datapackId: this.datapackIds[a.pack],
      conversationId: a.conversationId,
      agentId: a.agent,
      memoryId: a.memoryId,
      text: a.text,
    });
  }

  async promote(a: Parameters<ContextStore["promote"]>[0]) {
    if (!a.memoryIds.length) return false;
    try {
      await this.meko.promote({ datapackId: this.datapackIds[a.pack], conversationId: a.conversationId, agentId: a.agent, memoryIds: a.memoryIds });
      return true;
    } catch {
      return false;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Dev stand-in: keyword overlap search over an in-memory list. Wiring tests only.
// ---------------------------------------------------------------------------------------------
interface DevItem {
  id: string;
  pack: Pack;
  source: ContextHit["source"];
  text: string;
  agent: string;
}

const words = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9-]{3,}/g) ?? []);

export class DevStore implements ContextStore {
  kind = "dev-stand-in" as const;
  datapackIds: Record<Pack, string> = { signals: "dev-signals", patterns: "dev-patterns" };
  private items: DevItem[] = [];
  private n = 0;

  constructor(knowledge: { filename: string; content: string }[] = []) {
    for (const k of knowledge) {
      for (const chunk of k.content.split(/\n(?=#+ )/)) {
        this.items.push({ id: `kb-${this.n++}`, pack: "patterns", source: "knowledge_base", text: chunk.trim(), agent: "kb" });
      }
    }
  }

  async conversation(pack: Pack, key: string) {
    return createHash("sha256").update(`${pack}:${key}`).digest("hex").slice(0, 32);
  }
  async remember(a: Parameters<ContextStore["remember"]>[0]) {
    const id = `mem-${this.n++}`;
    this.items.push({ id, pack: a.pack, source: "memory", text: a.text, agent: a.agent });
    return [id];
  }
  async search(a: Parameters<ContextStore["search"]>[0]): Promise<ContextResult> {
    const q = words(a.query);
    const scored = this.items
      .filter((i) => i.pack === a.pack)
      .map((i) => {
        const w = words(i.text);
        let hit = 0;
        q.forEach((x) => w.has(x) && hit++);
        return { i, score: q.size ? hit / q.size : 0 };
      })
      .filter((x) => x.score > 0.15)
      .sort((x, y) => y.score - x.score)
      .slice(0, a.limit ?? 8);
    return { hits: scored.map(({ i, score }) => ({ source: i.source, id: i.id, text: i.text, score, agentId: i.agent })) };
  }
  async logTurn(a: Parameters<ContextStore["logTurn"]>[0]) {
    this.items.push({ id: `turn-${this.n++}`, pack: a.pack, source: "conversation", text: `${a.input} → ${a.output}`, agent: a.agent });
  }
  async trackTokens() {}
  async putArtifact() {
    return undefined;
  }
  async update(a: Parameters<ContextStore["update"]>[0]) {
    const it = this.items.find((i) => i.id === a.memoryId && i.pack === a.pack);
    if (!it) throw new Error(`no memory ${a.memoryId}`);
    if (it.agent !== a.agent) throw new Error("only the agent that wrote a memory may update it");
    it.text = a.text;
  }
  async promote() {
    return true;
  }
}
