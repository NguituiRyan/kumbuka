/**
 * The event ledger: Postgres that sits inside the context.
 *
 * On Meko Cloud this can be the datapack's own serverless Postgres (Meko AMP), reached with
 * KUMBUKA_PG_URL. Without one it falls back to PGlite (real Postgres compiled to WebAssembly, in
 * process), so the code path and the SQL are identical. The published runs used PGlite.
 *
 * Events are inserted as the replay reaches them, so an agent can never see the future.
 */
import type { Subscriber, WalletEvent } from "../types";

export interface Ledger {
  kind: "amp" | "pglite";
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  close(): Promise<void>;
}

const SCHEMA = `
create table if not exists subscribers (
  id text primary key, name text, msisdn text, home_town text, segment text,
  device text, device_model text, typical_send integer
);
create table if not exists events (
  id text primary key, ts timestamptz not null, channel text not null, type text not null,
  subscriber text not null, town text, device text, device_model text, store text,
  amount integer, counterparty text, new_counterparty boolean, detail text, attrs jsonb
);
create index if not exists events_sub_ts on events (subscriber, ts);
create index if not exists events_device on events (device);
create table if not exists risk_signals (
  id serial primary key, run_id text, ts timestamptz, subscriber text, agent text, channel text,
  event_id text, kind text, severity integer, summary text, memory_id text
);
create index if not exists risk_signals_sub on risk_signals (run_id, subscriber, ts);
create table if not exists indicators (
  run_id text, kind text, value text, case_ref text, note text, learned_at timestamptz,
  primary key (run_id, kind, value)
);
create table if not exists wallet_state (
  run_id text, subscriber text, state text, since timestamptz, decision_id text,
  primary key (run_id, subscriber)
);
-- Test 2b's clearance fix (TEST-2B-DESIGN.md). Empty unless a run is made with --fix clearance.
create table if not exists clearances (
  run_id text, subscriber text, cleared_at timestamptz, case_ref text, closed_through integer,
  primary key (run_id, subscriber, cleared_at)
);
create table if not exists indicator_exceptions (
  run_id text, subscriber text, kind text, value text, cleared_at timestamptz,
  primary key (run_id, subscriber, kind, value)
);
`;

export async function openLedger(): Promise<Ledger> {
  const url = process.env.KUMBUKA_PG_URL;
  let ledger: Ledger;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 4 });
    // Agents read times as text: keep them in Nairobi time, like the event details they sit next to.
    pool.on("connect", (client) => void client.query("set time zone 'Africa/Nairobi'"));
    ledger = {
      kind: "amp",
      async query(sql, params) {
        const r = await pool.query(sql, params as unknown[]);
        return r.rows;
      },
      close: () => pool.end(),
    };
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = new PGlite();
    await db.query("set time zone 'Africa/Nairobi'");
    ledger = {
      kind: "pglite",
      async query(sql, params) {
        const r = await db.query(sql, params as unknown[]);
        return r.rows as never[];
      },
      close: () => db.close(),
    };
  }
  for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) await ledger.query(stmt);
  return ledger;
}

export async function resetRun(ledger: Ledger, runId: string) {
  await ledger.query("delete from risk_signals where run_id = $1", [runId]);
  await ledger.query("delete from indicators where run_id = $1", [runId]);
  await ledger.query("delete from wallet_state where run_id = $1", [runId]);
  await ledger.query("delete from clearances where run_id = $1", [runId]);
  await ledger.query("delete from indicator_exceptions where run_id = $1", [runId]);
}

export async function loadSubscribers(ledger: Ledger, subs: Subscriber[]) {
  await ledger.query("delete from events");
  await ledger.query("delete from subscribers");
  for (const s of subs) {
    await ledger.query(
      "insert into subscribers values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (id) do nothing",
      [s.id, s.name, s.msisdn, s.homeTown, s.segment, s.device, s.deviceModel, s.typicalSend],
    );
  }
}

export async function ingest(ledger: Ledger, e: WalletEvent) {
  await ledger.query(
    `insert into events values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) on conflict (id) do nothing`,
    [
      e.id, e.ts, e.channel, e.type, e.subscriber, e.town, e.device ?? null, e.deviceModel ?? null,
      e.store ?? null, e.amount ?? null, e.counterparty ?? null, e.newCounterparty ?? null, e.detail,
      e.attrs ? JSON.stringify(e.attrs) : null,
    ],
  );
}

// ---------------- the questions agents ask the ledger ----------------

export interface Profile {
  homeTown: string;
  segment: string;
  name: string;
  msisdn: string;
  typicalSend: number;
  knownDevices: string[];
  townsSeen: string[];
  last30dMoneyOut: number;
  medianMoneyOut: number;
}

export async function profile(ledger: Ledger, subscriber: string, before: string): Promise<Profile> {
  const [s] = await ledger.query<{ home_town: string; segment: string; name: string; msisdn: string; typical_send: number; device: string }>(
    "select * from subscribers where id = $1",
    [subscriber],
  );
  const devs = await ledger.query<{ device: string }>(
    `select distinct device from events where subscriber = $1 and ts < $2 and device is not null and type in ('app_login','new_device','pin_change')`,
    [subscriber, before],
  );
  const towns = await ledger.query<{ town: string }>(
    "select town, count(*) n from events where subscriber = $1 and ts < $2 group by town order by n desc limit 5",
    [subscriber, before],
  );
  const [m] = await ledger.query<{ total: number | null; median: number | null }>(
    `select sum(amount)::int total, percentile_cont(0.5) within group (order by amount)::int median
       from events where subscriber = $1 and ts < $2 and ts > ($2::timestamptz - interval '30 days')
        and type in ('send_money','paybill','till','agent_withdraw','bank_transfer')`,
    [subscriber, before],
  );
  return {
    homeTown: s?.home_town ?? "unknown",
    segment: s?.segment ?? "unknown",
    name: s?.name ?? "unknown",
    msisdn: s?.msisdn ?? "",
    typicalSend: s?.typical_send ?? 0,
    knownDevices: Array.from(new Set([s?.device, ...devs.map((d) => d.device)].filter(Boolean) as string[])),
    townsSeen: towns.map((t) => t.town),
    last30dMoneyOut: m?.total ?? 0,
    medianMoneyOut: m?.median ?? 0,
  };
}

/** How many other wallets this device has logged into in the last 14 days. */
export async function deviceReuse(ledger: Ledger, device: string, subscriber: string, before: string) {
  const rows = await ledger.query<{ subscriber: string }>(
    `select distinct subscriber from events where device = $1 and subscriber <> $2 and ts <= $3
       and ts > ($3::timestamptz - interval '14 days') and type in ('app_login','new_device','login_failed','pin_change')`,
    [device, subscriber, before],
  );
  return rows.map((r) => r.subscriber);
}

/** Recent events for one subscriber (newest last). */
export async function recentEvents(ledger: Ledger, subscriber: string, before: string, hours: number, channel?: string) {
  return ledger.query<{ id: string; ts: string; channel: string; type: string; detail: string; town: string }>(
    `select id, ts::text ts, channel, type, detail, town from events
      where subscriber = $1 and ts <= $2 and ts > ($2::timestamptz - make_interval(hours => $3::int))
      ${channel ? "and channel = $4" : ""} order by ts asc limit 40`,
    channel ? [subscriber, before, hours, channel] : [subscriber, before, hours],
  );
}

export async function lookupIndicators(ledger: Ledger, runId: string, values: { kind: string; value?: string }[]) {
  const out: { kind: string; value: string; case_ref: string; note: string }[] = [];
  for (const v of values) {
    if (!v.value) continue;
    const rows = await ledger.query<{ kind: string; value: string; case_ref: string; note: string }>(
      "select kind, value, case_ref, note from indicators where run_id = $1 and kind = $2 and value = $3",
      [runId, v.kind, v.value],
    );
    out.push(...rows);
  }
  return out;
}

/**
 * Test 2b: the confirmed ids the analyst found were this customer's own when clearing the wallet. Empty unless the
 * run uses the clearance fix.
 */
export async function indicatorExceptions(ledger: Ledger, runId: string, subscriber: string, before: string) {
  return ledger.query<{ kind: string; value: string; cleared_at: string }>(
    "select kind, value, cleared_at::text cleared_at from indicator_exceptions where run_id = $1 and subscriber = $2 and cleared_at <= $3",
    [runId, subscriber, before],
  );
}

/** Test 2b: when the analyst last cleared this wallet as a false alarm, if ever (only with the clearance fix). */
export async function lastClearance(ledger: Ledger, runId: string, subscriber: string, before: string) {
  const [r] = await ledger.query<{ at: string | null }>(
    "select max(cleared_at)::text at from clearances where run_id = $1 and subscriber = $2 and cleared_at <= $3",
    [runId, subscriber, before],
  );
  return r?.at ?? null;
}

export async function openSignals(ledger: Ledger, runId: string, subscriber: string, before: string, agent?: string) {
  return ledger.query<{ ts: string; agent: string; channel: string; kind: string; severity: number; summary: string; event_id: string; memory_id: string | null }>(
    `select ts::text ts, agent, channel, kind, severity, summary, event_id, memory_id from risk_signals
      where run_id = $1 and subscriber = $2 and ts <= $3 and ts > ($3::timestamptz - interval '72 hours')
        -- Test 2b: a signal that existed when the analyst cleared the wallet is closed (no rows without the fix)
        and id > coalesce((select max(c.closed_through) from clearances c
                            where c.run_id = $1 and c.subscriber = $2 and c.cleared_at <= $3), 0)
      ${agent ? "and agent = $4" : ""} order by ts asc`,
    agent ? [runId, subscriber, before, agent] : [runId, subscriber, before],
  );
}

export async function walletState(ledger: Ledger, runId: string, subscriber: string) {
  const [r] = await ledger.query<{ state: string; since: string; decision_id: string }>(
    "select state, since::text since, decision_id from wallet_state where run_id = $1 and subscriber = $2",
    [runId, subscriber],
  );
  return r ?? null;
}

export async function setWalletState(ledger: Ledger, runId: string, subscriber: string, state: string, since: string, decisionId: string) {
  await ledger.query(
    `insert into wallet_state values ($1,$2,$3,$4,$5)
     on conflict (run_id, subscriber) do update set state = excluded.state, since = excluded.since, decision_id = excluded.decision_id`,
    [runId, subscriber, state, since, decisionId],
  );
}
