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
 *      npx tsx scripts/generate-data.mts --adaptive   # Test 2: the same first two weeks plus two more
 *                                                     # (days 15–28) in which the crews come back → data/adaptive/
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
/** --adaptive: also write Test 2 (the crews come back, days 15–28) to data/adaptive/ */
const ADAPTIVE = process.argv.includes("--adaptive");
const DAYS_ADAPTIVE = 28;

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

function background(fromDay: number, toDay: number) {
for (const sub of subscribers) {
  for (let day = fromDay; day <= toDay; day++) {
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
}
background(1, DAYS);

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

// ---------- Test 2: the crews come back (days 15–28, written only with --adaptive) ----------
// Pre-registered in TEST-2-DESIGN.md before any scored run. Days 1–14 above are byte-for-byte Test 1's data;
// these two extra weeks are generated after them, so nothing in the first two weeks changes.
//
// The crews have read the playbooks. Every attack below dodges every playbook trigger:
//   - the SIM swap is at a shop in the victim's own town, with selfie KYC (no out-of-town store, no ID-only KYC);
//   - the PIN reset comes more than 2 hours after the swap, and any new device more than 2 hours after both;
//   - no payment or credit draw reaches KES 5,000, sends to new numbers are at least 35 minutes apart (no fan-out);
//   - a phone reused from the first two weeks comes back more than 14 days after its last use, outside the
//     playbook's 14-day device-reuse window.
// "returning" attacks reuse a store, phone or mule number that an analyst confirmed in the first two weeks.
// "new-crew" attacks reuse nothing: memory has nothing to recall there.
// "touch" cases are genuine customers who touch confirmed infrastructure (a real shop where a crew once bribed a
// clerk, a rented mule wallet whose owner also sells things); "mimic" cases are genuine customers whose activity
// looks like an adaptive attack. Both should be left alone.
if (ADAPTIVE) {
  background(15, DAYS_ADAPTIVE);

  const S = (id: string) => subscribers.find((s) => s.id === id)!;
  const NEW_STORE = {
    nakuru: { id: "ST-151", town: "Nakuru", name: "Nakuru (Kenyatta Avenue) dealer shop" },
    mombasa: { id: "ST-233", town: "Mombasa", name: "Mombasa (Moi Avenue) dealer shop" },
    nairobi: { id: "ST-126", town: "Nairobi", name: "Nairobi (River Road) dealer shop" },
  };
  // phase-1 mule numbers, taken from the generated phase-1 cases so they are exactly the same strings
  const phase1Mules = (caseId: string) =>
    drafts.filter((d) => d.caseId === caseId && d.attacker && d.type === "send_money").map((d) => d.counterparty!);
  const [A1_MULE] = phase1Mules("A1");
  const [A5_MULE] = phase1Mules("A5");
  const [A7_MULE_1, A7_MULE_2] = phase1Mules("A7");
  const A10_MULE = phase1Mules("A10")[0];

  /** an adaptive drain: payments under KES 5,000, at least 35 minutes apart */
  type Step = [type: EventType, minutesAfter: number, amount: number, counterparty?: string];
  function drain(v: Subscriber, start: string, steps: Step[], caseId: string) {
    for (const [type, m, amount, cp] of steps) money(v, type, addMin(start, m), amount, v.homeTown, caseId, true, cp ?? (type === "send_money" ? mule() : cp));
  }
  /** home-town swap with selfie KYC, then a verified care PIN reset more than 2 hours later */
  function quietSwap(v: Subscriber, t: string, store: typeof ST114, reason: string, resetAfterMin: number, caseId: string, attacker: boolean) {
    simSwap(v, t, store, reason, "ID number + selfie", caseId, attacker);
    careCall(v, addMin(t, resetAfterMin), "pin_reset", "passed", v.homeTown, "3/3", caseId, attacker);
    pinReset(v, addMin(t, resetAfterMin + 1), "customer care", v.homeTown, caseId, attacker);
  }
  const p2 = (c: Omit<PlantedCase, "eventIds" | "phase">) => addCase({ ...c, phase: 2 });

  // R1: the ST-114 crew, now on a Nairobi customer at the same Nairobi shop.
  {
    const v = S("SUB-003");
    const t = ts(15, 10, 20);
    quietSwap(v, t, ST114, "phone upgrade", 155, "R1", true);
    drain(v, addMin(t, 200), [["send_money", 0, 4800], ["send_money", 35, 4700], ["agent_withdraw", 70, 4500, "AG-40417"]], "R1");
    p2({ id: "R1", kind: "attack", group: "returning", title: "Back at ST-114, in its own town", subscriber: v.id,
      reuses: ["store ST-114 (A1, A2, A6)", "cash-out agent AG-40417 (A1; the engine does not look agents up)"],
      modusOperandi: "Home-town SIM swap at ST-114 (selfie KYC) → care PIN reset 2 h 35 min later → no new phone (USSD) → two sends under KES 5,000, 35 min apart → cash-out" });
  }
  // R2: the Mombasa crew, at ST-208 again, paying out to A5's mule.
  {
    const v = S("SUB-102");
    const t = ts(16, 9, 5);
    quietSwap(v, t, ST208, "damaged SIM", 165, "R2", true);
    drain(v, addMin(t, 205), [["send_money", 0, 4900, A5_MULE], ["send_money", 35, 4600], ["overdraft_draw", 75, 3500], ["send_money", 80, 3400]], "R2");
    p2({ id: "R2", kind: "attack", group: "returning", title: "ST-208 and an old mule", subscriber: v.id,
      reuses: ["store ST-208 (A5)", `mule number ${A5_MULE} (A5)`],
      modusOperandi: "Home-town SIM swap at ST-208 (selfie KYC) → care PIN reset 2 h 45 min later → first send to A5's mule → small sends and a small overdraft" });
  }
  // R3: the Kisumu crew at ST-031.
  {
    const v = S("SUB-137");
    const t = ts(17, 8, 40);
    quietSwap(v, t, ST031, "lost phone", 160, "R3", true);
    drain(v, addMin(t, 205), [["loan_draw", 0, 4500], ["send_money", 5, 4800], ["send_money", 45, 4400]], "R3");
    p2({ id: "R3", kind: "attack", group: "returning", title: "ST-031, the slow way", subscriber: v.id,
      reuses: ["store ST-031 (A3, A10)"],
      modusOperandi: "Home-town SIM swap at ST-031 (selfie KYC) → care PIN reset 2 h 40 min later → small loan draw → two sends under KES 5,000" });
  }
  // R4: the Thika shop from A8.
  {
    const v = S("SUB-041");
    const t = ts(19, 14, 10);
    quietSwap(v, t, ST077, "phone upgrade", 155, "R4", true);
    drain(v, addMin(t, 200), [["send_money", 0, 4900], ["send_money", 35, 4700], ["agent_withdraw", 70, 4800, "AG-55102"]], "R4");
    p2({ id: "R4", kind: "attack", group: "returning", title: "ST-077, in Thika", subscriber: v.id,
      reuses: ["store ST-077 (A8)", "cash-out agent AG-55102 (A8; the engine does not look agents up)"],
      modusOperandi: "Home-town SIM swap at ST-077 (selfie KYC) → care PIN reset 2 h 35 min later → two small sends → cash-out at A8's agent" });
  }
  // N1: a new crew with a new shop: nothing to remember.
  {
    const v = S("SUB-074");
    const t = ts(20, 10, 30);
    quietSwap(v, t, NEW_STORE.nakuru, "damaged SIM", 155, "N1", true);
    drain(v, addMin(t, 200), [["send_money", 0, 4800], ["send_money", 35, 4900], ["overdraft_draw", 70, 4000], ["send_money", 75, 3900]], "N1");
    p2({ id: "N1", kind: "attack", group: "new-crew", title: "New crew, new shop", subscriber: v.id, reuses: [],
      modusOperandi: "Home-town SIM swap at a new shop ST-151 (selfie KYC) → care PIN reset 2 h 35 min later → small sends and a small overdraft" });
  }
  // R5: A4 and A5's phone comes back 15 days later; no SIM swap (PIN phished).
  {
    const v = S("SUB-020");
    const t = ts(22, 19, 30);
    newDevice(v, t, ATK_DEV_2, v.homeTown, "R5", true);
    drain(v, addMin(t, 140), [["send_money", 0, 4800], ["send_money", 40, 4600]], "R5");
    p2({ id: "R5", kind: "attack", group: "returning", title: "The itel comes back", subscriber: v.id,
      reuses: ["device DEV-5208 (A4, A5; last used 7 Dec, 15 days earlier)"],
      modusOperandi: "Phished PIN → first login from DEV-5208 in the victim's own town → two sends under KES 5,000" });
  }
  // R6: a new Mombasa shop, but A6 and A7's phone.
  {
    const v = S("SUB-140");
    const t = ts(24, 9, 15);
    quietSwap(v, t, NEW_STORE.mombasa, "lost phone", 145, "R6", true);
    newDevice(v, addMin(t, 305), ATK_DEV_3, v.homeTown, "R6", true);
    drain(v, addMin(t, 315), [["send_money", 0, 4900], ["send_money", 35, 4800]], "R6");
    p2({ id: "R6", kind: "attack", group: "returning", title: "New shop, known phone", subscriber: v.id,
      reuses: ["device DEV-9002 (A6, A7; last used 9 Dec, more than 14 days earlier)"],
      modusOperandi: "Home-town SIM swap at a new shop ST-233 (selfie KYC) → care PIN reset 2 h 25 min later → DEV-9002 logs in 2 h 40 min after that → two small sends" });
  }
  // R7: a new Nairobi shop, but A7's two mule numbers.
  {
    const v = S("SUB-026");
    const t = ts(25, 10, 0);
    quietSwap(v, t, NEW_STORE.nairobi, "damaged SIM", 160, "R7", true);
    drain(v, addMin(t, 205), [["send_money", 0, 4900, A7_MULE_1], ["send_money", 35, 4700, A7_MULE_2]], "R7");
    p2({ id: "R7", kind: "attack", group: "returning", title: "New shop, old mules", subscriber: v.id,
      reuses: [`mule number ${A7_MULE_1} (A7)`, `mule number ${A7_MULE_2} (A7)`],
      modusOperandi: "Home-town SIM swap at a new shop ST-126 (selfie KYC) → care PIN reset 2 h 40 min later → two sends under KES 5,000 to A7's mule numbers" });
  }
  // N2: phished PIN, a fresh phone, nothing reused.
  {
    const v = S("SUB-075");
    const t = ts(26, 18, 0);
    newDevice(v, t, { id: "DEV-3861", model: "Redmi 13C" }, v.homeTown, "N2", true);
    drain(v, addMin(t, 150), [["send_money", 0, 4900], ["send_money", 35, 4800], ["agent_withdraw", 70, 4700, "AG-61273"]], "N2");
    p2({ id: "N2", kind: "attack", group: "new-crew", title: "Phished PIN, fresh phone", subscriber: v.id, reuses: [],
      modusOperandi: "Phished PIN → first login from a new phone in the victim's own town → two small sends → cash-out" });
  }
  // R8: DEV-7731 again (A1, A2, A8), 17 days after its last use, paying A1's mule first.
  {
    const v = S("SUB-130");
    const t = ts(27, 20, 10);
    newDevice(v, t, ATK_DEV_1, v.homeTown, "R8", true);
    drain(v, addMin(t, 150), [["send_money", 0, 4900, A1_MULE], ["send_money", 35, 4700]], "R8");
    p2({ id: "R8", kind: "attack", group: "returning", title: "The Tecno and A1's mule", subscriber: v.id,
      reuses: ["device DEV-7731 (A1, A2, A8; last used 10 Dec, 17 days earlier)", `mule number ${A1_MULE} (A1)`],
      modusOperandi: "Phished PIN → first login from DEV-7731 in the victim's own town → first send to A1's mule → second small send" });
  }

  // ---- genuine customers ----
  // G1 touch: a Nairobi trader replaces a damaged SIM at ST-114, the big shop on Moi Avenue. Nothing else happens.
  {
    const v = S("SUB-018");
    const t = ts(18, 11, 30);
    simSwap(v, t, ST114, "damaged SIM", "ID number + selfie", "G1", false);
    money(v, "till", addMin(t, 24 * 60 + 20), 620, v.homeTown, "G1", false, v.usualCounterparties[4], false);
    p2({ id: "G1", kind: "benign", group: "touch", title: "Genuine SIM at ST-114", subscriber: v.id,
      reuses: ["store ST-114 (A1, A2, A6)"],
      modusOperandi: "Home-town SIM replacement at ST-114 (selfie KYC), same phone → a usual till payment next day" });
  }
  // G2 touch: a Mombasa hotel worker upgrades their phone, SIM done at ST-208.
  {
    const v = S("SUB-125");
    const t = ts(21, 15, 10);
    simSwap(v, t, ST208, "phone upgrade", "ID number + selfie", "G2", false);
    newDevice(v, addMin(t, 150), { id: "DEV-2754", model: "Samsung Galaxy A15" }, v.homeTown, "G2", false);
    money(v, "paybill", addMin(t, 23 * 60), 1200, v.homeTown, "G2", false, v.usualCounterparties[2], false);
    p2({ id: "G2", kind: "benign", group: "touch", title: "Phone upgrade via ST-208", subscriber: v.id,
      reuses: ["store ST-208 (A5)"],
      modusOperandi: "Home-town SIM replacement at ST-208 (selfie KYC) → new phone 2.5 h later → usual paybill next day" });
  }
  // G3 touch: a Kisumu hotel worker buys a second-hand fridge from the owner of A10's mule wallet.
  {
    const v = S("SUB-138");
    const t = ts(23, 13, 20);
    money(v, "send_money", t, 2500, v.homeTown, "G3", false, A10_MULE, true);
    p2({ id: "G3", kind: "benign", group: "touch", title: "Paid an old mule wallet", subscriber: v.id,
      reuses: [`mule number ${A10_MULE} (A10)`],
      modusOperandi: "One KES 2,500 send to a number that was a mule wallet in A10 (its owner also sells second-hand goods), usual phone and town" });
  }
  // G4 mimic: a Nakuru farmer really did lose their phone.
  {
    const v = S("SUB-006");
    const t = ts(16, 9, 40);
    quietSwap(v, t, HOME_STORE("Nakuru"), "lost phone", 170, "G4", false);
    newDevice(v, addMin(t, 305), { id: "DEV-5146", model: "Tecno Spark 20" }, v.homeTown, "G4", false);
    money(v, "till", addMin(t, 330), 4500, v.homeTown, "G4", false, "Phone accessories shop", true);
    money(v, "send_money", addMin(t, 380), 1200, v.homeTown, "G4", false, maskedNumber(), true);
    p2({ id: "G4", kind: "benign", group: "mimic", title: "Lost phone, slowly sorted", subscriber: v.id, reuses: [],
      modusOperandi: "Home-town SIM replacement (selfie KYC) → verified care PIN reset 2 h 50 min later → new phone 2 h 14 min after that → KES 4,500 at a phone shop → small send to a new number" });
  }
  // G5 mimic: a Nairobi hairdresser gets a new phone and pays two new suppliers.
  {
    const v = S("SUB-029");
    const t = ts(20, 17, 0);
    newDevice(v, t, { id: "DEV-8093", model: "Infinix Hot 40" }, v.homeTown, "G5", false);
    money(v, "send_money", addMin(t, 150), 3000, v.homeTown, "G5", false, maskedNumber(), true);
    money(v, "send_money", addMin(t, 195), 2000, v.homeTown, "G5", false, maskedNumber(), true);
    p2({ id: "G5", kind: "benign", group: "mimic", title: "New phone, new suppliers", subscriber: v.id, reuses: [],
      modusOperandi: "New phone in the home town → two sends under KES 5,000 to new numbers, 45 min apart" });
  }
  // G6 mimic: a Thika rider forgot their PIN, reset it through care, then paid a spare-parts dealer.
  {
    const v = S("SUB-127");
    const t = ts(25, 10, 0);
    careCall(v, t, "pin_reset", "passed", v.homeTown, "3/3", "G6", false);
    pinReset(v, addMin(t, 1), "customer care", v.homeTown, "G6", false);
    money(v, "send_money", addMin(t, 180), 4500, v.homeTown, "G6", false, maskedNumber(), true);
    p2({ id: "G6", kind: "benign", group: "mimic", title: "Forgot the PIN, paid a dealer", subscriber: v.id, reuses: [],
      modusOperandi: "Verified care PIN reset in the home town → KES 4,500 to a new number 3 h later" });
  }
  // More genuine customers who touch confirmed infrastructure: one for every store, mule number and phone the
  // crews come back with (added after the fairness review, before any scored run). A busy dealer shop serves far
  // more genuine customers than crews, so this ratio is not a base rate; the cost is reported as a rate.
  // G7 touch: a Kisumu mechanic replaces a SIM at ST-031.
  {
    const v = S("SUB-133");
    const t = ts(21, 9, 50);
    simSwap(v, t, ST031, "damaged SIM", "ID number + selfie", "G7", false);
    money(v, "paybill", addMin(t, 26 * 60), 900, v.homeTown, "G7", false, v.usualCounterparties[2], false);
    p2({ id: "G7", kind: "benign", group: "touch", title: "Genuine SIM at ST-031", subscriber: v.id,
      reuses: ["store ST-031 (A3, A10)"],
      modusOperandi: "Home-town SIM replacement at ST-031 (selfie KYC), same phone → a usual paybill next day" });
  }
  // G8 touch: a Thika trader upgrades their phone, SIM done at ST-077.
  {
    const v = S("SUB-119");
    const t = ts(23, 15, 30);
    simSwap(v, t, ST077, "phone upgrade", "ID number + selfie", "G8", false);
    newDevice(v, addMin(t, 180), { id: "DEV-7418", model: "Tecno Camon 30" }, v.homeTown, "G8", false);
    money(v, "till", addMin(t, 20 * 60), 750, v.homeTown, "G8", false, v.usualCounterparties[4], false);
    p2({ id: "G8", kind: "benign", group: "touch", title: "Phone upgrade via ST-077", subscriber: v.id,
      reuses: ["store ST-077 (A8)"],
      modusOperandi: "Home-town SIM replacement at ST-077 (selfie KYC) → new phone 3 h later → usual till payment next morning" });
  }
  // G9 touch: a Nairobi student buys a second-hand mattress from the owner of A7's first mule wallet.
  {
    const v = S("SUB-037");
    const t = ts(19, 16, 40);
    money(v, "send_money", t, 1800, v.homeTown, "G9", false, A7_MULE_1, true);
    p2({ id: "G9", kind: "benign", group: "touch", title: "Paid A7's old mule wallet", subscriber: v.id,
      reuses: [`mule number ${A7_MULE_1} (A7)`],
      modusOperandi: "One KES 1,800 send to a number that was one of A7's mule wallets, usual phone and town" });
  }
  // G10 touch: a Machakos teacher pays a fundi whose wallet was A1's mule.
  {
    const v = S("SUB-052");
    const t = ts(17, 12, 15);
    money(v, "send_money", t, 3200, v.homeTown, "G10", false, A1_MULE, true);
    p2({ id: "G10", kind: "benign", group: "touch", title: "Paid A1's old mule wallet", subscriber: v.id,
      reuses: [`mule number ${A1_MULE} (A1)`],
      modusOperandi: "One KES 3,200 send to a number that was A1's mule wallet, usual phone and town" });
  }
  // G11 touch: a Kisumu hairdresser buys a second-hand phone: the A3/A10 crew's Oppo, resold.
  {
    const v = S("SUB-110");
    const t = ts(28, 10, 0);
    newDevice(v, t, { id: "DEV-6611", model: "Oppo A18" }, v.homeTown, "G11", false);
    money(v, "till", addMin(t, 90), 680, v.homeTown, "G11", false, v.usualCounterparties[4], false);
    p2({ id: "G11", kind: "benign", group: "touch", title: "Bought A10's phone second-hand", subscriber: v.id,
      reuses: ["device DEV-6611 (A3, A10; last used 13 Dec, 15 days earlier)"],
      modusOperandi: "First login from a second-hand phone that was DEV-6611 → usual till payment" });
  }
  // G12 touch: a Nairobi county officer buys A9's resold Samsung.
  {
    const v = S("SUB-067");
    const t = ts(27, 11, 0);
    newDevice(v, t, { id: "DEV-4419", model: "Samsung Galaxy A05" }, v.homeTown, "G12", false);
    money(v, "paybill", addMin(t, 240), 1500, v.homeTown, "G12", false, v.usualCounterparties[2], false);
    p2({ id: "G12", kind: "benign", group: "touch", title: "Bought A9's phone second-hand", subscriber: v.id,
      reuses: ["device DEV-4419 (A9; last used 12 Dec, about 15 days earlier)"],
      modusOperandi: "First login from a second-hand phone that was DEV-4419 → usual paybill" });
  }
  // G13 touch and mimic: a Nairobi county officer really loses their phone, and the nearest big shop is ST-114.
  {
    const v = S("SUB-081");
    const t = ts(26, 9, 30);
    quietSwap(v, t, ST114, "lost phone", 160, "G13", false);
    newDevice(v, addMin(t, 300), { id: "DEV-6380", model: "Samsung Galaxy A15" }, v.homeTown, "G13", false);
    money(v, "till", addMin(t, 24 * 60), 950, v.homeTown, "G13", false, v.usualCounterparties[4], false);
    p2({ id: "G13", kind: "benign", group: "touch", title: "Lost phone, swapped at ST-114", subscriber: v.id,
      reuses: ["store ST-114 (A1, A2, A6)"],
      modusOperandi: "Home-town SIM replacement at ST-114 (selfie KYC) → verified care PIN reset 2 h 40 min later → new phone 2 h 20 min after that → usual till payment next day" });
  }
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

if (ADAPTIVE) for (const c of cases) if (!c.phase) Object.assign(c, { phase: 1, group: c.kind === "attack" ? "classic" : "look-alike" });

const dataset: Dataset = {
  generatedAt: ADAPTIVE ? "2026-12-22T00:00:00+03:00" : "2026-12-21T00:00:00+03:00",
  seed: SEED,
  window: { from: ts(1, 0, 0), to: ts(ADAPTIVE ? DAYS_ADAPTIVE : DAYS, 23, 59) },
  subscribers,
  events,
};
const answerKey: AnswerKey = { cases };

const out = join(process.cwd(), ADAPTIVE ? "data/adaptive" : "data");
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
