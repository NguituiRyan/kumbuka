// Shared types for Kumbuka. Everything here is synthetic: no real people, numbers or accounts.

export type Channel = "sim" | "device" | "care" | "money";

export type EventType =
  // telco / SIM channel
  | "sim_swap"
  | "esim_swap"
  | "call_forwarding_set"
  // device / app channel
  | "app_login"
  | "login_failed"
  | "new_device"
  | "pin_change"
  // customer-care channel
  | "care_call"
  | "pin_reset"
  // money channel
  | "send_money"
  | "paybill"
  | "till"
  | "agent_withdraw"
  | "bank_transfer"
  | "overdraft_draw"
  | "loan_draw";

export interface WalletEvent {
  id: string; // EV-0001, in time order
  ts: string; // ISO 8601 with +03:00 (Nairobi)
  channel: Channel;
  type: EventType;
  subscriber: string; // SUB-001
  town: string; // where the event happened
  device?: string; // device fingerprint, e.g. DEV-7731
  deviceModel?: string;
  store?: string; // SIM-swap store id, e.g. ST-114
  amount?: number; // KES
  counterparty?: string; // masked number, paybill or till name
  newCounterparty?: boolean;
  detail: string; // one human-readable line
  attrs?: Record<string, string | number | boolean>;
}

export interface Subscriber {
  id: string;
  name: string;
  msisdn: string; // always masked, e.g. "0722 ••• 481"
  homeTown: string;
  segment: string;
  device: string;
  deviceModel: string;
  typicalSend: number; // KES
  usualCounterparties: string[];
}

export interface PlantedCase {
  id: string; // A1..A10 attacks, B1..B8 benign look-alikes
  kind: "attack" | "benign";
  title: string;
  subscriber: string;
  modusOperandi: string;
  eventIds: string[]; // the case's events, in order
  firstLossEventId?: string; // attacks: first event that moves money or draws credit
  attackerMoneyEventIds?: string[]; // attacks: every money-out / credit-draw by the attacker
  lossAmount?: number; // attacks: KES the attacker would take if nothing stopped them
  /** Test 2 (adaptive crews) only: 1 = the first two weeks (Test 1's cases), 2 = the crews' return */
  phase?: 1 | 2;
  /** Test 2 only: classic | look-alike | returning (adaptive, reuses known infrastructure) | new-crew (adaptive, no reuse)
   *  | touch (genuine, touches known infrastructure) | mimic (genuine, looks like an adaptive attack) */
  group?: "classic" | "look-alike" | "returning" | "new-crew" | "touch" | "mimic";
  /** Test 2 only: the confirmed phase-1 infrastructure this case touches, e.g. "store ST-114 (A1, A2, A6)" */
  reuses?: string[];
}

export interface Dataset {
  generatedAt: string;
  seed: number;
  window: { from: string; to: string };
  subscribers: Subscriber[];
  events: WalletEvent[];
}

export interface AnswerKey {
  cases: PlantedCase[];
}

export const MONEY_OUT_TYPES: EventType[] = [
  "send_money",
  "paybill",
  "till",
  "agent_withdraw",
  "bank_transfer",
  "overdraft_draw",
  "loan_draw",
];
