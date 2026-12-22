/**
 * A thin client for Meko's MCP server (Streamable HTTP).
 *
 * Meko returns tool results as JSON text in content[].text, sometimes double-encoded, and reports most
 * errors as a normal result shaped {"error": "...", "detail": "..."}. Both are handled here.
 * Patterns follow Yugabyte's own clients (temporal-meko, Kode).
 */
import { createHash } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export const MEKO_CLOUD_MCP = "https://mcp.mekodata.ai/mcp";
const USER_AGENT = "kumbuka/0.1 (+https://github.com/NguituiRyan)";

type Json = Record<string, unknown>;

export class MekoError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** One call to Meko, recorded for the run's "how we used Meko" panel. Never holds the key. */
export interface MekoCall {
  tool: string;
  agent?: string;
  datapack?: string;
  ms: number;
  ok: boolean;
  error?: string;
  at: string;
}

/** Tools that write something new on every call: never retried once a call may have reached Meko. */
const NOT_IDEMPOTENT = new Set([
  "datapack_create",
  "memory_add",
  "artifact_put",
  "conversation_add_message",
  "conversation_create",
]);

function unwrap(text: string): unknown {
  let v: unknown = text;
  for (let i = 0; i < 3 && typeof v === "string"; i++) {
    try {
      v = JSON.parse(v);
    } catch {
      break;
    }
  }
  return v;
}

export interface MekoOptions {
  apiKey: string;
  url?: string;
  /** Called after every tool call (success or failure). */
  onCall?: (c: MekoCall) => void;
}

export class MekoClient {
  private client: Client | null = null;
  private connecting: Promise<Client> | null = null;
  readonly url: string;

  constructor(private readonly opts: MekoOptions) {
    if (!opts.apiKey) {
      throw new MekoError(
        "MEKO_API_KEY is not set. Create a free account at https://cloud.mekodata.ai and make a key under Settings → API Keys.",
        "missing_key",
      );
    }
    this.url = opts.url || MEKO_CLOUD_MCP;
  }

  private async connect(): Promise<Client> {
    if (this.client) return this.client;
    if (!this.connecting) {
      this.connecting = (async () => {
        const transport = new StreamableHTTPClientTransport(new URL(this.url), {
          requestInit: {
            headers: { Authorization: `Bearer ${this.opts.apiKey}`, "User-Agent": USER_AGENT },
          },
        });
        const c = new Client({ name: "kumbuka", version: "0.1.0" });
        await c.connect(transport, { timeout: 20_000 });
        c.onclose = () => {
          if (this.client === c) this.client = null;
        };
        this.client = c;
        return c;
      })().finally(() => {
        this.connecting = null;
      });
    }
    return this.connecting;
  }

  async close() {
    const c = this.client;
    this.client = null;
    await c?.close().catch(() => undefined);
  }

  /** Call one tool. Throws MekoError on a tool error. */
  async call<T = Json>(tool: string, args: Json, opts: { timeoutMs?: number; agent?: string } = {}): Promise<T> {
    const started = Date.now();
    const record = (ok: boolean, error?: string) =>
      this.opts.onCall?.({
        tool,
        agent: opts.agent ?? (typeof args.agent_id === "string" ? args.agent_id : undefined),
        datapack: typeof args.datapack_id === "string" ? args.datapack_id : undefined,
        ms: Date.now() - started,
        ok,
        error,
        at: new Date(started).toISOString(),
      });
    const clean: Json = {};
    for (const [k, v] of Object.entries(args)) if (v !== undefined && v !== null) clean[k] = v;

    for (let attempt = 0; ; attempt++) {
      let c: Client | null = null;
      try {
        c = await this.connect();
        const res = (await c.callTool({ name: tool, arguments: clean }, undefined, {
          timeout: opts.timeoutMs ?? 60_000,
        })) as { content?: { type: string; text?: string }[]; isError?: boolean };
        const text = (res.content ?? []).map((x) => (typeof x.text === "string" ? x.text : "")).join("");
        const parsed = unwrap(text);
        if (res.isError) throw new MekoError(`${tool}: ${typeof parsed === "string" ? parsed : JSON.stringify(parsed)}`);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && "error" in (parsed as Json)) {
          const p = parsed as { error: unknown; detail?: unknown; metric_name?: unknown };
          throw new MekoError(
            `${tool}: ${String(p.error)}${p.detail ? ` (${String(p.detail)})` : ""}${p.metric_name ? ` [${String(p.metric_name)}]` : ""}`,
            String(p.error),
          );
        }
        record(true);
        return parsed as T;
      } catch (e) {
        const err = e instanceof Error ? e : new Error(String(e));
        if (e instanceof MekoError || attempt > 0 || (c !== null && NOT_IDEMPOTENT.has(tool))) {
          record(false, err.message.slice(0, 300));
          throw e instanceof MekoError ? e : new MekoError(`${tool}: ${err.message}`);
        }
        // a dropped session: reconnect once for idempotent calls
        this.client = null;
      }
    }
  }

  // ---------------- conversations & traces ----------------

  /** `datapackId` left out means the account's default datapack (used to get a conversation id for admin calls). */
  async createConversation(a: { datapackId?: string; agentId: string; sessionKey: string; title: string; metadata?: Json }) {
    const r = await this.call<Json>("conversation_create", {
      datapack_id: a.datapackId,
      agent_id: a.agentId,
      session_id: a.sessionKey,
      title: a.title,
      metadata: a.metadata ? JSON.stringify(a.metadata) : undefined,
    });
    const id = String(r.id ?? r.conversation_id ?? "");
    if (!id) throw new MekoError("conversation_create returned no id");
    return id;
  }

  /** Log one agent turn. `reasoning` and `plan` become the decision-trace card in Meko's portal. */
  async addTurn(a: {
    datapackId: string;
    conversationId: string;
    agentId: string;
    input: string;
    output: string;
    reasoning?: string;
    plan?: string[];
    metadata?: Json;
    seed?: string;
  }) {
    return this.call<Json>("conversation_add_message", {
      datapack_id: a.datapackId,
      conversation_id: a.conversationId,
      agent_id: a.agentId,
      input: a.input,
      output: a.output,
      reasoning: a.reasoning,
      plan: a.plan,
      metadata: a.metadata ? JSON.stringify(a.metadata) : undefined,
      seed: a.seed,
    });
  }

  /** Cloud only: attribute our own LLM tokens to the conversation's trace. */
  async trackTokens(a: {
    datapackId: string;
    conversationId: string;
    name: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
  }) {
    return this.call<Json>("track_token_usage", {
      datapack_id: a.datapackId,
      conversation_id: a.conversationId,
      name: a.name,
      model: a.model,
      input_tokens: a.inputTokens,
      output_tokens: a.outputTokens,
      total_tokens: a.inputTokens + a.outputTokens,
    });
  }

  // ---------------- search ----------------

  /** One call across memory, knowledge base and past conversations. */
  async contextSearch(a: {
    datapackId: string;
    conversationId: string;
    agentId: string;
    query: string;
    limit?: number;
    source?: "auto" | "memory" | "knowledge_base" | "conversation";
  }): Promise<ContextResult> {
    const r = await this.call<Json>("context_search", {
      datapack_id: a.datapackId,
      conversation_id: a.conversationId,
      agent_id: a.agentId,
      query: a.query,
      limit: a.limit ?? 8,
      force_source: a.source && a.source !== "auto" ? a.source : undefined,
    });
    return normaliseContext(r);
  }

  async memorySearch(a: { datapackId: string; conversationId: string; agentId: string; query: string; limit?: number }) {
    const r = await this.call<Json>("memory_search", {
      datapack_id: a.datapackId,
      conversation_id: a.conversationId,
      agent_id: a.agentId,
      query: a.query,
      limit: a.limit ?? 8,
    });
    const items = Array.isArray(r.results) ? (r.results as Json[]) : [];
    return items.map((it) => toHit("memory", it)).filter((h): h is ContextHit => h !== null);
  }

  // ---------------- memory ----------------

  async addMemory(a: { datapackId: string; conversationId: string; agentId: string; text: string; metadata?: Json; runId?: string }) {
    const r = await this.call<Json>("memory_add", {
      datapack_id: a.datapackId,
      conversation_id: a.conversationId,
      agent_id: a.agentId,
      text: a.text,
      run_id: a.runId,
      metadata: a.metadata ? JSON.stringify(a.metadata) : undefined,
    });
    const results = Array.isArray(r.results) ? (r.results as Json[]) : [];
    return results.map((x) => String(x.id ?? "")).filter(Boolean);
  }

  /** Replace a memory's text (only the agent that wrote it may). Test 2b marks a cleared case's signals closed. */
  async updateMemory(a: { datapackId: string; conversationId: string; agentId: string; memoryId: string; text: string }) {
    return this.call<Json>("memory_update", {
      datapack_id: a.datapackId,
      conversation_id: a.conversationId,
      agent_id: a.agentId,
      memory_id: a.memoryId,
      text: a.text,
    });
  }

  /** Move memories into Collective Memory (owner/maintainer only, one-way). */
  async promote(a: { datapackId: string; conversationId: string; agentId: string; memoryIds: string[] }) {
    return this.call<Json>("memory_promote", {
      datapack_id: a.datapackId,
      conversation_id: a.conversationId,
      agent_id: a.agentId,
      memory_ids: a.memoryIds,
    });
  }

  // ---------------- artifacts ----------------

  async putArtifact(a: { datapackId: string; conversationId: string; agentId: string; filename: string; content: string; contentType: string }) {
    const r = await this.call<Json>("artifact_put", {
      datapack_id: a.datapackId,
      conversation_id: a.conversationId,
      agent_id: a.agentId,
      filename: a.filename,
      content_type: a.contentType,
      content_base64: Buffer.from(a.content, "utf8").toString("base64"),
    });
    return { artifactId: String(r.artifact_id ?? ""), contentHash: String(r.content_hash ?? "") };
  }

  // ---------------- datapacks ----------------

  async listDatapacks(conversationId?: string) {
    const r = await this.call<unknown>("datapack_list", { conversation_id: conversationId });
    const arr = Array.isArray(r) ? r : Array.isArray((r as Json)?.datapacks) ? ((r as Json).datapacks as Json[]) : [];
    return (arr as Json[]).map((d) => ({ id: String(d.datapack_id ?? d.id ?? ""), name: String(d.datapack_name ?? d.name ?? "") }));
  }

  async createDatapack(name: string, conversationId?: string) {
    const r = await this.call<Json>("datapack_create", { name, conversation_id: conversationId }, { timeoutMs: 120_000 });
    const d = (r.datapack as Json | undefined) ?? r;
    const id = String(d.datapack_id ?? d.id ?? "");
    if (!id) throw new MekoError(`datapack_create returned no id: ${JSON.stringify(r).slice(0, 200)}`);
    return id;
  }

  async describeDatapack(datapackId: string, conversationId?: string) {
    return this.call<Json>("datapack_describe", { datapack_id: datapackId, conversation_id: conversationId });
  }

  async updateDatapack(datapackId: string, fields: { name?: string; description?: string }, conversationId?: string) {
    return this.call<Json>("datapack_update", { datapack_id: datapackId, conversation_id: conversationId, ...fields });
  }

  // ---------------- knowledge base ----------------

  /** Upload one text file to a datapack's knowledge base (Cloud's presigned flow). Returns the document key. */
  async uploadKnowledge(a: { datapackId: string; conversationId: string; filename: string; content: string }) {
    const bytes = Buffer.from(a.content, "utf8");
    const r = await this.call<Json>("knowledgebase_upload_document", {
      datapack_id: a.datapackId,
      conversation_id: a.conversationId,
      filename: a.filename,
      size: bytes.length,
      content_hash: createHash("sha256").update(bytes).digest("hex"),
      content_head_base64: bytes.subarray(0, 3072).toString("base64"),
    });
    if (r.already_uploaded) return { key: String(r.key ?? ""), alreadyUploaded: true };
    const url = String(r.url ?? "");
    if (!url) throw new MekoError(`knowledgebase_upload_document returned no url: ${JSON.stringify(r).slice(0, 200)}`);
    const form = new FormData();
    const fields = (r.fields ?? {}) as Record<string, string>;
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    form.append("file", new Blob([bytes], { type: a.filename.endsWith(".md") ? "text/markdown" : "text/plain" }), a.filename);
    const up = await fetch(url, { method: "POST", body: form });
    if (!up.ok) throw new MekoError(`knowledge upload to storage failed: HTTP ${up.status} ${await up.text().catch(() => "")}`);
    return { key: String(r.key ?? ""), alreadyUploaded: false };
  }

  async knowledgeStatus(documentKey: string, datapackId?: string, conversationId?: string) {
    const r = await this.call<Json>("knowledgebase_document_status", {
      document_key: documentKey,
      datapack_id: datapackId,
      conversation_id: conversationId,
    });
    return String(r.state ?? r.status ?? "unknown");
  }

  // ---------------- self-learning ----------------

  /** Meko Cloud's Context Gaps over MCP. */
  async shortfalls(datapackId: string, conversationId?: string) {
    return this.call<Json>("selflearning_shortfalls", { datapack_id: datapackId, conversation_id: conversationId });
  }

  /** Open-source Meko's Context Gaps, which it serves over REST rather than MCP: searches that came back empty or weak. */
  async localQuestions(datapackId: string) {
    const started = Date.now();
    const base = this.url.replace(/\/mcp\/?$/, "");
    const record = (ok: boolean, error?: string) =>
      this.opts.onCall?.({ tool: "context_gaps (REST)", datapack: datapackId, ms: Date.now() - started, ok, error, at: new Date(started).toISOString() });
    try {
      const res = await fetch(`${base}/api/v1/datapacks/${encodeURIComponent(datapackId)}/questions?state=all`, {
        headers: { Authorization: `Bearer ${this.opts.apiKey}`, "User-Agent": USER_AGENT },
      });
      if (!res.ok) throw new MekoError(`context gaps: HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`);
      const body = (await res.json()) as Json;
      record(true);
      return ((body.data as Json | undefined) ?? body) as Json; // REST replies are wrapped in {data}
    } catch (e) {
      record(false, e instanceof Error ? e.message.slice(0, 300) : String(e));
      throw e;
    }
  }

  /**
   * Context Gaps' "Teach": answer an open question. Meko stores the answer as a memory in the datapack and marks the
   * question taught, so the next agent that asks it finds the answer. Open-source Meko serves this over REST.
   */
  async teachQuestion(datapackId: string, key: string, text: string) {
    const started = Date.now();
    const base = this.url.replace(/\/mcp\/?$/, "");
    const record = (ok: boolean, error?: string) =>
      this.opts.onCall?.({ tool: "context_gaps teach (REST)", datapack: datapackId, ms: Date.now() - started, ok, error, at: new Date(started).toISOString() });
    try {
      const res = await fetch(`${base}/api/v1/datapacks/${encodeURIComponent(datapackId)}/questions/teach`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.opts.apiKey}`, "User-Agent": USER_AGENT, "Content-Type": "application/json" },
        body: JSON.stringify({ key, text }),
      });
      if (!res.ok) throw new MekoError(`teach: HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`);
      const body = (await res.json()) as Json;
      record(true);
      const q = ((body.data as Json | undefined) ?? body) as Json;
      const taught = (q.taught ?? {}) as Json;
      return { state: String(q.state ?? ""), memoryId: taught.memory_id ? String(taught.memory_id) : undefined };
    } catch (e) {
      record(false, e instanceof Error ? e.message.slice(0, 300) : String(e));
      throw e;
    }
  }
}

// ---------------- result shapes ----------------

export interface ContextHit {
  source: "memory" | "knowledge_base" | "conversation";
  id?: string;
  text: string;
  score?: number;
  agentId?: string;
  metadata?: Json;
}

export interface ContextResult {
  hits: ContextHit[];
  matchQuality?: string;
  tokensSaved?: number;
  raw?: Json;
}

function pickText(it: Json): string {
  for (const k of ["memory", "text", "chunk_text", "content", "summary", "output"]) {
    const v = it[k];
    if (typeof v === "string" && v.trim()) return v;
  }
  if (typeof it.input === "string" || typeof it.output === "string") return `${it.input ?? ""} → ${it.output ?? ""}`;
  return "";
}

function pickScore(it: Json): number | undefined {
  for (const k of ["score", "rerank_score", "relevance", "similarity"]) {
    const v = it[k];
    if (typeof v === "number") return v;
  }
  if (typeof it.distance === "number") return 1 - (it.distance as number);
  return undefined;
}

function toHit(source: ContextHit["source"], it: Json): ContextHit | null {
  const text = pickText(it);
  if (!text) return null;
  // `metadata_filters` is where a knowledge-base hit that was a promoted memory keeps that memory's id.
  let metadata: Json | undefined;
  for (const key of ["metadata", "metadata_filters"]) {
    const v = it[key];
    const m = typeof v === "string" ? unwrap(v) : v;
    if (m && typeof m === "object" && !Array.isArray(m) && Object.keys(m).length) metadata = { ...metadata, ...(m as Json) };
  }
  return {
    source,
    id: typeof it.id === "string" ? it.id : undefined,
    text,
    score: pickScore(it),
    agentId: typeof it.agent_id === "string" ? it.agent_id : undefined,
    metadata,
  };
}

export function normaliseContext(r: Json): ContextResult {
  const results = (r.results ?? {}) as Json;
  const hits: ContextHit[] = [];
  const add = (source: ContextHit["source"], items: unknown) => {
    if (!Array.isArray(items)) return;
    for (const it of items as Json[]) {
      const h = toHit(source, it);
      if (h) hits.push(h);
    }
  };
  add("memory", results.memory);
  add("knowledge_base", results.knowledge_base);
  const conv = results.conversation as Json | Json[] | undefined;
  add("conversation", Array.isArray(conv) ? conv : conv?.hits);
  const ts = r.token_savings as Json | number | undefined;
  const tokensSaved =
    typeof ts === "number" ? ts : typeof ts === "object" && ts ? Number(ts.tokens_saved ?? ts.saved ?? NaN) : undefined;
  return {
    hits,
    matchQuality: typeof r.match_quality === "string" ? r.match_quality : undefined,
    tokensSaved: Number.isFinite(tokensSaved) ? tokensSaved : undefined,
    raw: r,
  };
}
