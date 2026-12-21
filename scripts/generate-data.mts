/**
 * Generates Kumbuka's synthetic mobile-money event stream.
 *
 * Output:
 *   data/dataset.json     subscribers + about 2,000 events over 14 days (1–14 Dec 2026, Nairobi time)
 *   data/answer-key.json  the planted cases (10 takeover attempts, 8 benign look-alikes)
 *
 * Deterministic: the same seed always gives the same data. Nothing here is real:
 * names are drawn from common Kenyan names, phone numbers are masked and random,
 * stores, devices, paybills and agents are invented.
 *
 * Run: npx tsx scripts/generate-data.mts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  AnswerKey,
  Dataset,
  EventType,
  PlantedCase,
  Subscriber,
  WalletEvent,
} from "../src/lib/types";
import { MONEY_OUT_TYPES } from "../src/lib/types";

const SEED = 20261221;
const SUBSCRIBERS = 150;
const DAYS = 14;

// ---------- deterministic randomness ----------
function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(SEED);
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
const chance = (p: number) => rnd() < p;
const roundTo = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);

// ---------- vocabulary ----------
const FIRST = [
  "Wanjiru", "Achieng", "Kamau", "Otieno", "Njeri", "Mwangi", "Wambui", "Kiprono", "Chebet", "Mutua",
  "Akinyi", "Omondi", "Nyambura", "Kibet", "Wairimu", "Mumbua", "Barasa", "Wafula", "Nekesa", "Halima",
  "Abdi", "Fatuma", "Juma", "Zawadi", "Baraka", "Imani", "Faith", "Brian", "Kevin", "Mercy",
  "Grace", "Dennis", "Ian", "Joy", "Sharon", "Collins", "Purity", "Esther", "Peter", "Mary",
  "Lilian", "Victor", "Caroline", "Moses", "Agnes", "Samuel", "Ruth", "Daniel", "Naliaka", "Jeptoo",
];
const LAST = [
  "Kamau", "Otieno", "Mwangi", "Wanjiku", "Ochieng", "Kiprotich", "Chebet", "Mutua", "Njoroge", "Odhiambo",
  "Kariuki", "Muthoni", "Kiplagat", "Wekesa", "Hassan", "Omar", "Nduta", "Gitau", "Maina", "Owino",
  "Langat", "Rotich", "Kilonzo", "Musyoka", "Achieng", "Kimani", "Wambua", "Simiyu", "Cheruiyot", "Ndegwa",
];
const TOWNS = [
  "Nairobi", "Nairobi", "Nairobi", "Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Thika", "Nyeri",
  "Machakos", "Kakamega", "Meru", "Malindi", "Naivasha", "Kitale", "Kericho", "Embu", "Garissa", "Kisii",
];
const NEARBY: Record<string, string[]> = {
  Nairobi: ["Thika", "Machakos", "Kiambu"],
  Thika: ["Nairobi", "Kiambu"],
  Machakos: ["Nairobi"],
  Mombasa: ["Malindi", "Kilifi"],
  Malindi: ["Mombasa", "Kilifi"],
  Kisumu: ["Kisii", "Kakamega"],
  Kisii: ["Kisumu"],
  Kakamega: ["Kisumu", "Eldoret"],
  Nakuru: ["Naivasha", "Kericho"],
  Naivasha: ["Nakuru"],
  Eldoret: ["Kitale", "Kakamega"],
  Kitale: ["Eldoret"],
  Nyeri: ["Nanyuki", "Karatina"],
  Meru: ["Embu", "Nanyuki"],
  Embu: ["Meru"],
  Kericho: ["Nakuru"],
  Garissa: ["Nairobi"],
};
const SEGMENTS = [
  "university student", "boda boda rider", "market trader", "primary school teacher", "nurse",
  "county officer", "SME owner", "dairy farmer", "matatu conductor", "hairdresser", "mechanic", "hotel worker",
];
const MODELS = [
  "Tecno Spark 20", "Infinix Hot 40", "Samsung Galaxy A15", "itel A70", "Redmi 13C",
  "Oppo A18", "Samsung Galaxy A05", "Nokia G21", "iPhone 12", "Tecno Camon 30",
];
const PAYBILLS = [
  "Power tokens", "Water bill", "Home internet", "School fees", "Chama contribution",
  "Rent (landlord paybill)", "Hospital bill", "TV subscription", "Insurance premium", "SACCO deposit",
];
const TILLS = [
  "Duka la Mama Njeri", "Supermarket till", "Butchery", "Pharmacy", "Hardware shop",
  "Mama mboga stall", "Petrol station", "Cyber café", "Salon", "Hotel & lodging",
];

// ---------- helpers ----------
const pad = (n: number, w = 2) => String(n).padStart(w, "0");
function ts(day: number, h: number, m: number, s = 0): string {
  return `2026-12-${pad(day)}T${pad(h)}:${pad(m)}:${pad(s)}+03:00`;
}
function addMin(iso: string, min: number): string {
  const d = new Date(new Date(iso).getTime() + min * 60_000);
  // render back in +03:00
  const local = new Date(d.getTime() + 3 * 3600_000);
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}T${pad(
    local.getUTCHours(),
  )}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}+03:00`;
}
const maskedNumber = () => `07${pad(int(0, 99))} ••• ${pad(int(0, 999), 3)}`;
const devId = () => `DEV-${int(1000, 9999)}`;

// ---------- subscribers ----------
const subscribers: Subscriber[] = [];
const usedNames = new Set<string>();
for (let i = 1; i <= SUBSCRIBERS; i++) {
  let name = `${pick(FIRST)} ${pick(LAST)}`;
  while (usedNames.has(name)) name = `${pick(FIRST)} ${pick(LAST)}`;
  usedNames.add(name);
  const typicalSend = roundTo(pick([300, 500, 800, 1200, 2000, 3500, 5000]) * (0.7 + rnd() * 0.8), 50);
  subscribers.push({
    id: `SUB-${pad(i, 3)}`,
    name,
    msisdn: maskedNumber(),
    homeTown: pick(TOWNS),
    segment: pick(SEGMENTS),
    device: devId(),
    deviceModel: pick(MODELS),
    typicalSend,
    usualCounterparties: [maskedNumber(), maskedNumber(), pick(PAYBILLS), pick(PAYBILLS), pick(TILLS)],
  });
}

// Victims and benign look-alikes get fixed home towns so the stories read right.
function cast(index: number, homeTown: string, segment?: string): Subscriber {
  const s = subscribers[index];
  s.homeTown = homeTown;
  if (segment) s.segment = segment;
  return s;
}

// Apply the casting before any background activity is generated, so every event agrees with the home town.
const CASTING: [number, string, string][] = [
  [11, "Nyeri", "dairy farmer"], [23, "Eldoret", "primary school teacher"], [37, "Kisumu", "nurse"],
  [48, "Machakos", "market trader"], [59, "Malindi", "hotel worker"], [71, "Nakuru", "county officer"],
  [83, "Thika", "SME owner"], [95, "Kakamega", "boda boda rider"], [107, "Meru", "university student"],
  [119, "Kisumu", "matatu conductor"], [15, "Nakuru", "SME owner"], [27, "Nairobi", "university student"],
  [33, "Nairobi", "nurse"], [41, "Nairobi", "county officer"], [53, "Eldoret", "dairy farmer"],
  [65, "Kericho", "primary school teacher"], [77, "Kisii", "hairdresser"], [89, "Embu", "SME owner"],
];
for (const [i, town, seg] of CASTING) cast(i, town, seg);

// ---------- event building ----------
type Draft = Omit<WalletEvent, "id">;
const drafts: (Draft & { caseId?: string; attacker?: boolean })[] = [];
const caseEvents = new Map<string, (Draft & { caseId?: string; attacker?: boolean })[]>();

function push(e: Draft, caseId?: string, attacker = false) {
  const d = { ...e, caseId, attacker };
  drafts.push(d);
  if (caseId) {
    if (!caseEvents.has(caseId)) caseEvents.set(caseId, []);
    caseEvents.get(caseId)!.push(d);
  }
  return d;
}

const CHANNEL_OF: Record<EventType, WalletEvent["channel"]> = {
  sim_swap: "sim", esim_swap: "sim", call_forwarding_set: "sim",
  app_login: "device", login_failed: "device", new_device: "device", pin_change: "device",
  care_call: "care", pin_reset: "care",
  send_money: "money", paybill: "money", till: "money", agent_withdraw: "money",
  bank_transfer: "money", overdraft_draw: "money", loan_draw: "money",
};

function ev(
  sub: Subscriber,
  type: EventType,
  at: string,
  fields: Partial<Draft> & { detail: string },
): Draft {
  return { ts: at, channel: CHANNEL_OF[type], type, subscriber: sub.id, town: sub.homeTown, ...fields };
}

// One ordinary dealer shop per town for genuine SIM replacements (ST-114 is reserved for the attack crew).
const HOME_STORE = (town: string) => {
  const i = TOWNS.indexOf(town);
  const n = 40 + (i < 0 ? 19 : i) * 3;
  return { id: `ST-${pad(n, 3)}`, town, name: `${town} dealer shop` };
};

// ---------- normal background activity ----------
function moneyEvent(sub: Subscriber, at: string, town: string): Draft {
  const r = rnd();
  const usualNum = sub.usualCounterparties.slice(0, 2);
  if (r < 0.36) {
    const fresh = chance(0.13);
    const to = fresh ? maskedNumber() : pick(usualNum);
    const amount = roundTo(sub.typicalSend * (0.3 + rnd() * 1.2), 10);
    return ev(sub, "send_money", at, {
      town, amount, counterparty: to, newCounterparty: fresh,
      detail: `Sent KES ${amount.toLocaleString("en-KE")} to ${to}${fresh ? " (first time)" : ""}`,
    });
  }
  if (r < 0.61) {
    const merchant = chance(0.6) ? sub.usualCounterparties[4] : pick(TILLS);
    const amount = roundTo(50 + rnd() * 2400, 10);
    return ev(sub, "till", at, {
      town, amount, counterparty: merchant, newCounterparty: merchant !== sub.usualCounterparties[4],
      detail: `Paid KES ${amount.toLocaleString("en-KE")} at till "${merchant}"`,
    });
  }
  if (r < 0.81) {
    const payee = chance(0.7) ? pick(sub.usualCounterparties.slice(2, 4)) : pick(PAYBILLS);
    const amount = roundTo(100 + rnd() * 4400, 10);
    return ev(sub, "paybill", at, {
      town, amount, counterparty: payee, newCounterparty: !sub.usualCounterparties.includes(payee),
      detail: `Paid KES ${amount.toLocaleString("en-KE")} to paybill "${payee}"`,
    });
  }
  if (r < 0.95) {
    const amount = roundTo(500 + rnd() * 4500, 50);
    const agent = `AG-${int(10000, 99999)}`;
    return ev(sub, "agent_withdraw", at, {
      town, amount, counterparty: agent,
      detail: `Withdrew KES ${amount.toLocaleString("en-KE")} at agent ${agent}, ${town}`,
    });
  }
  if (r < 0.975) {
    const amount = roundTo(200 + rnd() * 1300, 10);
    return ev(sub, "overdraft_draw", at, {
      town, amount, detail: `Overdraft used: KES ${amount.toLocaleString("en-KE")}`,
    });
  }
  const amount = roundTo(2000 + rnd() * 18000, 100);
  return ev(sub, "bank_transfer", at, {
    town, amount, counterparty: "Own bank a/c ••• " + int(1000, 9999), newCounterparty: false,
    detail: `Moved KES ${amount.toLocaleString("en-KE")} to own bank account`,
  });
}

for (const sub of subscribers) {
  for (let day = 1; day <= DAYS; day++) {
    const nearby = NEARBY[sub.homeTown] ?? [sub.homeTown];
    const where = () => (chance(0.93) ? sub.homeTown : pick(nearby));
    if (chance(0.3)) {
      const town = where();
      push(ev(sub, "app_login", ts(day, int(6, 22), int(0, 59)), {
        town, device: sub.device, deviceModel: sub.deviceModel,
        detail: `App login on usual ${sub.deviceModel} (${sub.device}) in ${town}`,
      }));
    }
    const nMoney = chance(0.42) ? (chance(0.22) ? 2 : 1) : 0;
    for (let k = 0; k < nMoney; k++) push(moneyEvent(sub, ts(day, int(6, 22), int(0, 59)), where()));
    if (chance(0.009)) {
      const at = ts(day, int(7, 20), int(0, 59));
      const n = int(1, 2);
      for (let k = 0; k < n; k++) {
        push(ev(sub, "login_failed", addMin(at, k * 2), {
          device: sub.device, deviceModel: sub.deviceModel,
          detail: `Wrong PIN on usual ${sub.deviceModel} (${sub.device})`,
        }));
      }
      push(ev(sub, "app_login", addMin(at, n * 2 + 1), {
        device: sub.device, deviceModel: sub.deviceModel,
        detail: `App login on usual ${sub.deviceModel} (${sub.device}) in ${sub.homeTown}`,
      }));
    }
    // Genuine SIM replacements and phone changes happen all the time; they must not look like fraud by themselves.
    if (chance(0.0025)) {
      const store = HOME_STORE(sub.homeTown);
      const reason = pick(["lost phone", "damaged SIM", "phone upgrade"]);
      const kyc = pick(["ID number + selfie", "ID number + selfie", "ID number only"]);
      push(ev(sub, "sim_swap", ts(day, int(8, 18), int(0, 59)), {
        store: store.id, attrs: { reason, kyc, storeName: store.name },
        detail: `SIM replaced at ${store.id} (${store.name}); reason "${reason}"; KYC: ${kyc}`,
      }));
    }
    if (chance(0.004)) {
      const d = { id: devId(), model: pick(MODELS) };
      push(ev(sub, "new_device", ts(day, int(7, 21), int(0, 59)), {
        device: d.id, deviceModel: d.model,
        detail: `First login from a new device: ${d.model} (${d.id}) in ${sub.homeTown}`,
      }));
    }
    if (chance(0.007)) {
      const intent = pick(["statement", "general", "reversal", "limit"] as const);
      push(ev(sub, "care_call", ts(day, int(8, 19), int(0, 59)), {
        attrs: { intent, verification: "passed", questionsAsked: 3, callerTown: sub.homeTown },
        detail: `Care call (${intent}) from ${sub.homeTown}; caller verified (3/3 questions)`,
      }));
    }
  }
}

// ---------- the planted cases ----------
// Attacker infrastructure, reused across attacks so that learning pays off.
const ST114 = { id: "ST-114", town: "Nairobi", name: "Nairobi CBD (Moi Avenue) dealer shop" };
const ST208 = { id: "ST-208", town: "Mombasa", name: "Mombasa (Digo Road) dealer shop" };
const ST031 = { id: "ST-031", town: "Kisumu", name: "Kisumu (Oginga Odinga St) dealer shop" };
const ST077 = { id: "ST-077", town: "Thika", name: "Thika town dealer shop" };
const ATK_DEV_1 = { id: "DEV-7731", model: "Tecno Spark 20" };
const ATK_DEV_2 = { id: "DEV-5208", model: "itel A70" };
const ATK_DEV_3 = { id: "DEV-9002", model: "Infinix Hot 40" };

const cases: PlantedCase[] = [];
const mule = () => maskedNumber();

function simSwap(sub: Subscriber, at: string, store: typeof ST114, reason: string, kyc: string, caseId: string, attacker: boolean) {
  return push(ev(sub, "sim_swap", at, {
    town: store.town, store: store.id,
    attrs: { reason, kyc, storeName: store.name },
    detail: `SIM replaced at ${store.id} (${store.name}); reason "${reason}"; KYC: ${kyc}`,
  }), caseId, attacker);
}
function careCall(sub: Subscriber, at: string, intent: string, verification: "passed" | "failed", callerTown: string, q: string, caseId: string, attacker: boolean) {
  return push(ev(sub, "care_call", at, {
    town: callerTown,
    attrs: { intent, verification, questionsAsked: 3, questionsCorrect: q, callerTown },
    detail: `Care call (${intent}) from ${callerTown}; verification ${verification} (${q} questions)`,
  }), caseId, attacker);
}
function pinReset(sub: Subscriber, at: string, via: string, town: string, caseId: string, attacker: boolean) {
  return push(ev(sub, "pin_reset", at, {
    town, attrs: { via },
    detail: `Wallet PIN reset via ${via}`,
  }), caseId, attacker);
}
function newDevice(sub: Subscriber, at: string, dev: { id: string; model: string }, town: string, caseId: string, attacker: boolean) {
  return push(ev(sub, "new_device", at, {
    town, device: dev.id, deviceModel: dev.model,
    detail: `First login from a new device: ${dev.model} (${dev.id}) in ${town}`,
  }), caseId, attacker);
}
function money(sub: Subscriber, type: EventType, at: string, amount: number, town: string, caseId: string, attacker: boolean, counterparty?: string, isNew = true) {
  const label: Record<string, string> = {
    send_money: `Sent KES ${amount.toLocaleString("en-KE")} to ${counterparty}${isNew ? " (first time)" : ""}`,
    paybill: `Paid KES ${amount.toLocaleString("en-KE")} to paybill "${counterparty}"${isNew ? " (first time)" : ""}`,
    agent_withdraw: `Withdrew KES ${amount.toLocaleString("en-KE")} at agent ${counterparty}, ${town}`,
    bank_transfer: `Moved KES ${amount.toLocaleString("en-KE")} to bank a/c ${counterparty}${isNew ? " (first time)" : ""}`,
    overdraft_draw: `Overdraft used: KES ${amount.toLocaleString("en-KE")}`,
    loan_draw: `Savings-loan drawn: KES ${amount.toLocaleString("en-KE")}`,
    till: `Paid KES ${amount.toLocaleString("en-KE")} at till "${counterparty}"`,
  };
  return push(ev(sub, type, at, {
    town, amount, counterparty, newCounterparty: counterparty ? isNew : undefined, detail: label[type],
  }), caseId, attacker);
}

function addCase(c: Omit<PlantedCase, "eventIds">) {
  cases.push({ ...c, eventIds: [] });
}

// A1 — classic SIM swap, Nyeri victim, out-of-town store, care PIN reset, fan-out.
{
  const v = cast(11, "Nyeri", "dairy farmer");
  const t = ts(2, 10, 5);
  simSwap(v, t, ST114, "lost phone", "ID number only", "A1", true);
  careCall(v, addMin(t, 26), "pin_reset", "passed", "Nairobi", "3/3", "A1", true);
  pinReset(v, addMin(t, 28), "customer care", "Nairobi", "A1", true);
  newDevice(v, addMin(t, 36), ATK_DEV_1, "Nairobi", "A1", true);
  money(v, "overdraft_draw", addMin(t, 39), 15000, "Nairobi", "A1", true);
  money(v, "send_money", addMin(t, 41), 9800, "Nairobi", "A1", true, mule());
  money(v, "send_money", addMin(t, 44), 9700, "Nairobi", "A1", true, mule());
  money(v, "agent_withdraw", addMin(t, 58), 4500, "Nairobi", "A1", true, "AG-40417");
  careCall(v, addMin(t, 75), "line not working", "passed", "Nyeri", "3/3", "A1", false);
  addCase({ id: "A1", kind: "attack", title: "Classic SIM-swap takeover", subscriber: v.id,
    modusOperandi: "Out-of-town SIM swap (\"lost phone\", ID-only KYC) → care PIN reset within 30 min → new device → overdraft draw → fan-out to new numbers → cash-out" });
}

// A2 — the same crew (store ST-114, device DEV-7731) hits an Eldoret victim at night.
{
  const v = cast(23, "Eldoret", "primary school teacher");
  const t = ts(3, 21, 10);
  simSwap(v, t, ST114, "damaged SIM", "ID number only", "A2", true);
  newDevice(v, addMin(t, 18), ATK_DEV_1, "Nairobi", "A2", true);
  careCall(v, addMin(t, 23), "pin_reset", "passed", "Nairobi", "3/3", "A2", true);
  pinReset(v, addMin(t, 24), "customer care", "Nairobi", "A2", true);
  money(v, "loan_draw", addMin(t, 29), 8000, "Nairobi", "A2", true);
  money(v, "bank_transfer", addMin(t, 33), 14500, "Nairobi", "A2", true, "Bank a/c ••• 7719");
  addCase({ id: "A2", kind: "attack", title: "Same crew, same store, same phone", subscriber: v.id,
    modusOperandi: "SIM swap at ST-114 → attacker device DEV-7731 → care PIN reset → savings-loan draw → bank transfer" });
}

// A3 — slow probe: credential stuffing over two days, a local store swap, a KES 50 test, then the drain.
{
  const v = cast(37, "Kisumu", "nurse");
  const devs = [{ id: "DEV-6610", model: "Redmi 13C" }, { id: "DEV-6611", model: "Oppo A18" }];
  const probes: [number, number, number, number, string][] = [
    [4, 1, 12, 0, "Nairobi"], [4, 1, 14, 0, "Nairobi"], [4, 23, 41, 1, "Thika"],
    [5, 2, 3, 1, "Thika"], [5, 2, 5, 0, "Nairobi"], [5, 3, 30, 1, "Nairobi"],
  ];
  for (const [d, h, m, di, town] of probes) {
    push(ev(v, "login_failed", ts(d, h, m), {
      town, device: devs[di].id, deviceModel: devs[di].model,
      detail: `Wrong PIN from unknown ${devs[di].model} (${devs[di].id}) in ${town}`,
    }), "A3", true);
  }
  const t = ts(6, 9, 40);
  simSwap(v, t, ST031, "phone upgrade", "ID number + selfie", "A3", true);
  newDevice(v, addMin(t, 22), devs[1], "Kisumu", "A3", true);
  money(v, "send_money", addMin(t, 30), 50, "Kisumu", "A3", true, mule());
  money(v, "send_money", addMin(t, 41), 24000, "Kisumu", "A3", true, mule());
  money(v, "agent_withdraw", addMin(t, 70), 6000, "Kisumu", "A3", true, "AG-31166");
  addCase({ id: "A3", kind: "attack", title: "Slow probe, then local swap", subscriber: v.id,
    modusOperandi: "Night-time wrong-PIN attempts from 2 unknown devices over 2 days → local-store SIM swap → KES 50 test send → large send → cash-out" });
}

// A4 — social engineering of customer care + call forwarding (no SIM swap at all).
{
  const v = cast(48, "Machakos", "market trader");
  const t = ts(5, 14, 2);
  careCall(v, t, "transaction reversal", "failed", "Nairobi", "1/3", "A4", true);
  careCall(v, addMin(t, 18), "pin_reset", "failed", "Nairobi", "2/3", "A4", true);
  push(ev(v, "call_forwarding_set", addMin(t, 52), {
    town: "Nairobi", attrs: { forwardedTo: mule(), via: "USSD" },
    detail: "Unconditional call forwarding switched on (to a new number)",
  }), "A4", true);
  careCall(v, addMin(t, 63), "pin_reset", "passed", "Nairobi", "3/3", "A4", true);
  pinReset(v, addMin(t, 64), "customer care", "Nairobi", "A4", true);
  newDevice(v, addMin(t, 70), ATK_DEV_2, "Nairobi", "A4", true);
  money(v, "paybill", addMin(t, 74), 6000, "Nairobi", "A4", true, "Betting paybill 29xxxx");
  money(v, "loan_draw", addMin(t, 77), 10000, "Nairobi", "A4", true);
  money(v, "send_money", addMin(t, 80), 9900, "Nairobi", "A4", true, mule());
  addCase({ id: "A4", kind: "attack", title: "Talking past customer care", subscriber: v.id,
    modusOperandi: "Two failed care verifications from out of town → call forwarding switched on → third care call passes → PIN reset → new device DEV-5208 → betting paybill + loan draw + send" });
}

// A5 — A1's playbook again, at a Mombasa store, with A4's device.
{
  const v = cast(59, "Malindi", "hotel worker");
  const t = ts(7, 11, 20);
  simSwap(v, t, ST208, "lost phone", "ID number only", "A5", true);
  careCall(v, addMin(t, 21), "pin_reset", "passed", "Mombasa", "3/3", "A5", true);
  pinReset(v, addMin(t, 22), "customer care", "Mombasa", "A5", true);
  newDevice(v, addMin(t, 31), ATK_DEV_2, "Mombasa", "A5", true);
  money(v, "overdraft_draw", addMin(t, 33), 12000, "Mombasa", "A5", true);
  money(v, "send_money", addMin(t, 35), 9500, "Mombasa", "A5", true, mule());
  money(v, "send_money", addMin(t, 38), 9400, "Mombasa", "A5", true, mule());
  addCase({ id: "A5", kind: "attack", title: "Same playbook, new city", subscriber: v.id,
    modusOperandi: "Out-of-town SIM swap at ST-208 (\"lost phone\", ID-only) → care PIN reset → device DEV-5208 → overdraft draw → fan-out" });
}

// A6 — ST-114 strikes a third time: Nakuru victim, swap in Nairobi.
{
  const v = cast(71, "Nakuru", "county officer");
  const t = ts(8, 8, 15);
  simSwap(v, t, ST114, "lost phone", "ID number only", "A6", true);
  careCall(v, addMin(t, 24), "pin_reset", "passed", "Nairobi", "3/3", "A6", true);
  pinReset(v, addMin(t, 25), "customer care", "Nairobi", "A6", true);
  newDevice(v, addMin(t, 33), ATK_DEV_3, "Nairobi", "A6", true);
  money(v, "bank_transfer", addMin(t, 37), 31000, "Nairobi", "A6", true, "Bank a/c ••• 5520");
  money(v, "overdraft_draw", addMin(t, 40), 10000, "Nairobi", "A6", true);
  money(v, "send_money", addMin(t, 42), 9900, "Nairobi", "A6", true, mule());
  addCase({ id: "A6", kind: "attack", title: "Store ST-114, third strike", subscriber: v.id,
    modusOperandi: "SIM swap at ST-114 (\"lost phone\", ID-only) → care PIN reset → new device DEV-9002 → bank transfer + overdraft + send" });
}

// A7 — eSIM self-service swap + call forwarding. The playbooks don't cover eSIM yet (a knowledge gap).
{
  const v = cast(83, "Thika", "SME owner");
  const t = ts(9, 22, 40);
  push(ev(v, "esim_swap", t, {
    town: "Nairobi", attrs: { via: "self-service web portal", kyc: "OTP to old line + ID number" },
    detail: "eSIM activated through the self-service portal (new eSIM profile, old SIM disabled)",
  }), "A7", true);
  push(ev(v, "call_forwarding_set", addMin(t, 6), {
    town: "Nairobi", attrs: { forwardedTo: mule(), via: "USSD" },
    detail: "Unconditional call forwarding switched on (to a new number)",
  }), "A7", true);
  newDevice(v, addMin(t, 14), ATK_DEV_3, "Nairobi", "A7", true);
  push(ev(v, "pin_change", addMin(t, 17), {
    town: "Nairobi", device: ATK_DEV_3.id, deviceModel: ATK_DEV_3.model,
    detail: `Wallet PIN changed in the app from ${ATK_DEV_3.model} (${ATK_DEV_3.id})`,
  }), "A7", true);
  money(v, "send_money", addMin(t, 21), 18500, "Nairobi", "A7", true, mule());
  money(v, "send_money", addMin(t, 24), 17000, "Nairobi", "A7", true, mule());
  addCase({ id: "A7", kind: "attack", title: "eSIM swap at night", subscriber: v.id,
    modusOperandi: "Self-service eSIM swap → call forwarding → new device DEV-9002 → in-app PIN change → two large sends" });
}

// A8 — new store, known phone: DEV-7731 shows up again.
{
  const v = cast(95, "Kakamega", "boda boda rider");
  const t = ts(10, 13, 5);
  simSwap(v, t, ST077, "lost phone", "ID number only", "A8", true);
  newDevice(v, addMin(t, 15), ATK_DEV_1, "Thika", "A8", true);
  careCall(v, addMin(t, 19), "pin_reset", "passed", "Thika", "3/3", "A8", true);
  pinReset(v, addMin(t, 20), "customer care", "Thika", "A8", true);
  money(v, "overdraft_draw", addMin(t, 24), 9000, "Thika", "A8", true);
  money(v, "agent_withdraw", addMin(t, 40), 8800, "Thika", "A8", true, "AG-55102");
  addCase({ id: "A8", kind: "attack", title: "New store, known phone", subscriber: v.id,
    modusOperandi: "Out-of-town SIM swap at ST-077 → known attacker device DEV-7731 → care PIN reset → overdraft → agent cash-out" });
}

// A9 — slow burn: phished PIN + OTP, new device far from home, quiet for 20 hours, then the drain.
{
  const v = cast(107, "Meru", "university student");
  const t = ts(11, 19, 12);
  newDevice(v, t, { id: "DEV-4419", model: "Samsung Galaxy A05" }, "Nairobi", "A9", true);
  const t2 = addMin(t, 20 * 60 + 5);
  push(ev(v, "pin_change", t2, {
    town: "Nairobi", device: "DEV-4419", deviceModel: "Samsung Galaxy A05",
    detail: "Wallet PIN changed in the app from Samsung Galaxy A05 (DEV-4419)",
  }), "A9", true);
  money(v, "bank_transfer", addMin(t2, 4), 38000, "Nairobi", "A9", true, "Bank a/c ••• 0941");
  addCase({ id: "A9", kind: "attack", title: "Slow burn", subscriber: v.id,
    modusOperandi: "New device far from home (no SIM swap) → 20 quiet hours → in-app PIN change → one large bank transfer" });
}

// A10 — ST-031 again (A3's store), Kisumu victim, fast drain.
{
  const v = cast(119, "Kisumu", "matatu conductor");
  const t = ts(13, 7, 50);
  simSwap(v, t, ST031, "lost phone", "ID number only", "A10", true);
  careCall(v, addMin(t, 17), "pin_reset", "passed", "Kisumu", "3/3", "A10", true);
  pinReset(v, addMin(t, 18), "customer care", "Kisumu", "A10", true);
  newDevice(v, addMin(t, 25), { id: "DEV-6611", model: "Oppo A18" }, "Kisumu", "A10", true);
  money(v, "overdraft_draw", addMin(t, 27), 7000, "Kisumu", "A10", true);
  money(v, "send_money", addMin(t, 29), 6900, "Kisumu", "A10", true, mule());
  addCase({ id: "A10", kind: "attack", title: "Back at the Kisumu store", subscriber: v.id,
    modusOperandi: "Local SIM swap at ST-031 → care PIN reset → device DEV-6611 (seen probing in A3) → overdraft → send" });
}

// ---------- benign look-alikes (should NOT be blocked) ----------
{
  const v = cast(15, "Nakuru", "SME owner");
  const t = ts(3, 9, 30);
  simSwap(v, t, HOME_STORE("Nakuru"), "lost phone", "ID number + selfie", "B1", false);
  newDevice(v, addMin(t, 95), { id: "DEV-3307", model: "Samsung Galaxy A15" }, "Nakuru", "B1", false);
  careCall(v, addMin(t, 110), "pin_reset", "passed", "Nakuru", "3/3", "B1", false);
  pinReset(v, addMin(t, 111), "customer care", "Nakuru", "B1", false);
  money(v, "till", addMin(t, 26 * 60), 850, "Nakuru", "B1", false, "Supermarket till", false);
  money(v, "paybill", addMin(t, 27 * 60), 1500, "Nakuru", "B1", false, "Power tokens", false);
  addCase({ id: "B1", kind: "benign", title: "Genuinely lost phone", subscriber: v.id,
    modusOperandi: "Home-town SIM replacement with selfie KYC → new phone 1.5 h later → verified PIN reset → small usual payments next day" });
}
{
  const v = cast(27, "Nairobi", "university student");
  const t = ts(4, 16, 0);
  newDevice(v, t, { id: "DEV-2290", model: "Tecno Camon 30" }, "Nairobi", "B2", false);
  money(v, "till", addMin(t, 45), 420, "Nairobi", "B2", false, "Cyber café", false);
  addCase({ id: "B2", kind: "benign", title: "New phone, same person", subscriber: v.id,
    modusOperandi: "New device in home town, no SIM swap, usual small spend" });
}
{
  const v = cast(33, "Nairobi", "nurse");
  const t = ts(6, 12, 10);
  push(ev(v, "app_login", t, {
    town: "Mombasa", device: v.device, deviceModel: v.deviceModel,
    detail: `App login on usual ${v.deviceModel} (${v.device}) in Mombasa`,
  }), "B3", false);
  money(v, "till", addMin(t, 60), 8500, "Mombasa", "B3", false, "Hotel & lodging", true);
  money(v, "agent_withdraw", addMin(t, 26 * 60), 3000, "Mombasa", "B3", false, "AG-20981");
  addCase({ id: "B3", kind: "benign", title: "Holiday in Mombasa", subscriber: v.id,
    modusOperandi: "Usual device, new town, hotel payment, cash withdrawal" });
}
{
  const v = cast(41, "Nairobi", "county officer");
  const t = ts(7, 18, 30);
  money(v, "bank_transfer", t, 45000, "Nairobi", "B4", false, "Own bank a/c ••• 3318", false);
  addCase({ id: "B4", kind: "benign", title: "Salary sweep to own bank", subscriber: v.id,
    modusOperandi: "Large transfer to the subscriber's usual bank account, usual device and town" });
}
{
  const v = cast(53, "Eldoret", "dairy farmer");
  const t = ts(8, 7, 5);
  for (let k = 0; k < 3; k++) {
    push(ev(v, "login_failed", addMin(t, k * 2), {
      device: v.device, deviceModel: v.deviceModel,
      detail: `Wrong PIN on usual ${v.deviceModel} (${v.device})`,
    }), "B5", false);
  }
  pinReset(v, addMin(t, 9), "USSD self-service (ID + date of birth)", "Eldoret", "B5", false);
  push(ev(v, "app_login", addMin(t, 11), {
    device: v.device, deviceModel: v.deviceModel,
    detail: `App login on usual ${v.deviceModel} (${v.device}) in Eldoret`,
  }), "B5", false);
  money(v, "paybill", addMin(t, 20), 2300, "Eldoret", "B5", false, "SACCO deposit", false);
  addCase({ id: "B5", kind: "benign", title: "Forgot the PIN", subscriber: v.id,
    modusOperandi: "Three wrong PINs on the usual phone → self-service reset → usual payment" });
}
{
  const v = cast(65, "Kericho", "primary school teacher");
  const t = ts(9, 10, 0);
  simSwap(v, t, HOME_STORE("Kericho"), "damaged SIM", "ID number + selfie", "B6", false);
  addCase({ id: "B6", kind: "benign", title: "Damaged SIM, nothing else", subscriber: v.id,
    modusOperandi: "Home-town SIM replacement, same phone, no further activity for a day" });
}
{
  const v = cast(77, "Kisii", "hairdresser");
  const t = ts(11, 15, 45);
  money(v, "send_money", t, 3500, "Kisii", "B7", false, maskedNumber(), true);
  careCall(v, addMin(t, 12), "transaction reversal", "passed", "Kisii", "3/3", "B7", false);
  addCase({ id: "B7", kind: "benign", title: "Sent to the wrong number", subscriber: v.id,
    modusOperandi: "Send to a new number, verified reversal request 12 min later from home town" });
}
{
  const v = cast(89, "Embu", "SME owner");
  const t = ts(12, 9, 20);
  money(v, "paybill", t, 32000, "Embu", "B8", false, "School fees", true);
  addCase({ id: "B8", kind: "benign", title: "School fees", subscriber: v.id,
    modusOperandi: "One large first-time paybill (school fees), usual device and town" });
}

// ---------- finalise ----------
drafts.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));
const events: WalletEvent[] = drafts.map((d, i) => {
  const { caseId: _c, attacker: _a, ...rest } = d;
  return { id: `EV-${pad(i + 1, 4)}`, ...rest };
});
// attach ids back to cases
drafts.forEach((d, i) => {
  if (!d.caseId) return;
  const c = cases.find((x) => x.id === d.caseId)!;
  const id = events[i].id;
  c.eventIds.push(id);
  if (d.attacker && MONEY_OUT_TYPES.includes(d.type)) {
    c.attackerMoneyEventIds = [...(c.attackerMoneyEventIds ?? []), id];
    c.lossAmount = (c.lossAmount ?? 0) + (d.amount ?? 0);
    if (!c.firstLossEventId) c.firstLossEventId = id;
  }
});

const dataset: Dataset = {
  generatedAt: "2026-12-21T00:00:00+03:00",
  seed: SEED,
  window: { from: ts(1, 0, 0), to: ts(DAYS, 23, 59) },
  subscribers,
  events,
};
const answerKey: AnswerKey = { cases };

const out = join(process.cwd(), "data");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "dataset.json"), JSON.stringify(dataset, null, 1));
writeFileSync(join(out, "answer-key.json"), JSON.stringify(answerKey, null, 2));

const byType = events.reduce<Record<string, number>>((m, e) => ((m[e.type] = (m[e.type] ?? 0) + 1), m), {});
console.log(`subscribers: ${subscribers.length}`);
console.log(`events: ${events.length}`);
console.log(byType);
console.log(
  cases.map((c) => `${c.id} ${c.kind} ${c.subscriber} events=${c.eventIds.length} firstLoss=${c.firstLossEventId ?? "-"} loss=${c.lossAmount ?? 0}`).join("\n"),
);
