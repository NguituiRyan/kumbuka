# Kumbuka: the HackerEarth submission text

The text of the HackerEarth entry (ContextCon: Remember Everything, Challenge 3). Every number comes from the runs
published in `public/runs/` and matches the live site.

---

## Theme

Challenge 3: Remember the attacker (agentic fraud detection)

## Project name

Kumbuka

## Tagline (no field on the HackerEarth form; for the README and posts)

Fraud agents that share one memory in Meko. Every confirmed SIM-swap case teaches the next, so a crew that comes back is
known by the shop, phone or number it used before.

## Description (the HackerEarth form takes at most 10,000 characters of HTML; this is about 9,500)

**The problem.** A SIM-swap takeover of a mobile-money wallet can cross four channels in under an hour: the SIM is
swapped at a dealer shop, the PIN is reset through customer care, the attacker logs in from a new phone, then the wallet
is drained. Each channel's fraud check sees only its own step. About KES 491.6 million was lost to SIM-swap fraud in
Kenya in 2025, up 327% (INTERPOL African Cyberthreat Assessment 2026). Playbooks still catch the textbook version; the
harder problem is crews that learn the rules.

**In one minute.** Kumbuka's agents learn from each other's confirmed cases. When the analyst confirms a SIM-swap
takeover, the learning agent writes the lesson to Meko's Collective Memory and the crew's shop, phone and mule numbers to
the ledger. When a crew comes back, the case agent's Meko search can return that lesson: on attack A2 it cited attack
1's confirmed case and blocked at the SIM swap (risk 92), where the channel agents working alone held the wallet for
verification (risk 62). Against ten synthetic attacks built to slip past the playbooks' checks (Test 2, design committed
before any scored run, three runs per mode), Kumbuka stopped 27 of 30. The agents alone stopped 0 of 30, a floor by
design, so the yardstick is a hand-kept blocklist of the ids from confirmed cases, which stops 8 of 10 per run:
Kumbuka's agents learned enough of those ids to stop the same eight, and stopped one new crew in every run that the
blocklist misses. The price: every genuine customer who used a crew's shop, phone or number was blocked (30 of 30), and
an analyst's clearance does not stick yet. On the ten textbook attacks of Test 1 it was a tie: both modes stopped all
ten; Kumbuka's first action on a returning crew was more often a block than a hold (10 of 18 against 3 of 18), and it
troubled more genuine customers (over three runs, 2 blocked and 4 asked to verify, against 3 blocked and none asked).

**One decision, traced.** After the analyst confirmed attack A1, the learning agent wrote lesson L1 to Meko and promoted
it to Collective Memory (memory `e1b06592-0881-4af5-b03c-b316cc3f18da`). The next evening the same dealer shop swapped
another wallet's SIM (A2). The SIM sentinel's SQL lookup found the shop in the ledger, where the learning agent had
recorded it, and escalated to the case agent; its Meko search returned L1 (score 0.999), and the agent cited it and
blocked at risk 92, before any money moved. The agents alone held the wallet for verification (risk 62) and blocked it
18 minutes later, when the crew's phone logged in. Meko's trace for the case shows the signals search; the search that
returned L1 is logged in the learning agent's conversation, so the dashboard joins the two:
https://kumbuka.rytrix.co.ke/cases/A2#memory-chain

**What Kumbuka does.** Six agents. Four sentinels watch the SIM, device, customer-care and money channels; each writes its
risk signals (severity 30 and up) to a shared Meko datapack and to the Postgres ledger, and reads the others' signals
from the ledger. On an escalation or a match on confirmed infrastructure, the case agent searches Meko for signals,
confirmed cases and playbooks, then allows, asks for step-up, or blocks, citing its evidence. When an analyst confirms a
case, a learning agent writes the lesson, promotes it to Collective Memory, and adds the crew's shop, phone and mule
numbers to the ledger, which every sentinel checks with SQL. The baseline is the four sentinels alone, each deciding from
its own signals and history with the playbooks in its prompt.

**Use of Meko.**
- *Conversations*: each case is a Meko conversation; every decision is a turn with its reasoning and plan.
- *Memory*: sentinels write their signals to the `kumbuka-signals` datapack; the case agent searches it with a query
  naming the wallet (not filtered by wallet).
- *Learning*: confirmed cases are promoted to Collective Memory in `kumbuka-patterns`; open-source Meko returns them
  through `context_search` as knowledge-base hits beside the playbooks. Context Gaps is re-asked after every shared run; in
  the published runs every gap had closed by then (not always with the same
  wallet's case), so nothing was taught.
- *Knowledge and artifacts*: four fraud playbooks in the knowledge base; an incident report for every step-up or block
  (`artifact_put`).
- *Decision tracing*: Meko's UI shows each decision as a trace: the signals search, the memories it returned, the action
  and the reasoning.
- *Postgres in the context*: events, profiles, open signals and confirmed attacker infrastructure live in Postgres
  (PGlite in the published runs). Exact matches on shops, phones and numbers, and the count of open signals across
  channels, come from Postgres; Meko supplies the lessons, case notes and playbook text the case agent reads and cites.
  We did not run a Postgres-only ablation, so we cannot say how much Meko recall changes decisions beyond the lookup.
- *Sharing*: the sentinels and the learning agent write to two shared datapacks; the case agent reads both and records
  its decisions there.

**How we tested it.** A synthetic M-Pesa-style network: 150 wallets, 1,874 events over 14 days, ten planted attacks by
crews that reuse infrastructure, and eight genuine look-alikes. The same events and model (Claude Haiku 5.5) ran both
ways, three times each, scored against an answer key the agents never see. Every run is published.

**Test 1 results** (three runs per mode):
- Attacks stopped before any money moved: 30 of 30 with Kumbuka, 30 of 30 alone (KES 304,450 protected every time)
- Returning crews (A2, A5, A6, A7, A8, A10) whose first action was a block, not a hold: 10 of 18 with Kumbuka, 3 of 18
  alone (mean first-action risk 79 against 61)
- Genuine customers blocked: 2 with Kumbuka, 3 alone; asked to verify: 4 against 0
- Published shared run: Meko's search returned an earlier confirmed case to 18 of 21 decisions; 11 cited a learned
  lesson (10 a confirmed takeover, 1 a false alarm)

A2 and A6 got a block first with Kumbuka and a hold first alone in every run; on A8 the agents alone held the wallet at
the swap and Kumbuka blocked it one step later. Kumbuka also flagged a genuine customer who really had lost his phone
(B1) in every run.

**Test 2: crews that slip past the playbooks.** Committed before any scored run: design, data, answer key and scoring
(commit b5eecb6, `TEST-2-DESIGN.md`). Two more weeks on the same network, with ten attacks designed around the checks
the agents alone run (home-town swaps with selfie KYC, late PIN resets, payments under KES 5,000, known phones just
outside the agents' 14-day window) and thirteen genuine customers, ten of whom use a
crew's shop, phone or mule number. Three runs per mode, all on `/adaptive`:
- Attacks stopped before money left: 27 of 30 with Kumbuka (9 in every run), 0 of 30 alone
- Money lost to these ten attacks over the three runs: KES 43,200 with Kumbuka (all of it to N2), KES 386,400 alone
- Returning crews (eight per run): 24 of 24, through the shops, phones and numbers the learning agent recorded; the
  hand-kept blocklist stops the same eight
- New crews that reuse nothing (two per run): N1 stopped in every run on its SIM swap, care PIN reset and first-time
  payment, which the blocklist misses (its reasoning counted the care call and the reset as two resets in all three
  runs, and similar signals held two genuine look-alikes every run); N2 got through every time. Alone: 0 of 6
- The cost: genuine customers who used a crew's shop, phone or number were blocked 30 of 30 times with Kumbuka and 0
  alone (the blocklist flags all ten too); genuine look-alikes were held 6 of 9 times against 0; other genuine wallets
  held: 3 in each mode. The analyst cleared 36 of the 39 planted genuine wallets; 31 were still held on day 28 (none
  alone)

The agents alone are a floor by design (we built the attacks around their checks and predicted 0–1 stops). A clearance
does not stick: the analyst's "false alarm" reopens the wallet but leaves the shared signals open, so it is often held
again. Test 2b (pre-registered in commit 841f7c2) tries to fix that; its runs are pending, and the result goes on
`/adaptive` whatever it shows.

**Built with.** Open-source Meko 1.20261215.0 over MCP (run locally), Claude Haiku 5.5, Postgres (PGlite), Next.js,
Vercel. The code supports Meko Cloud and AMP, but no published run used them. The published shared run cost an
estimated USD 0.06 in model calls (217 Meko calls, none failed); all six Test 2 runs, USD 0.65.

**Limits.** Synthetic data, a simulated analyst that reads the answer key to confirm a case, ten attacks per test: a
demonstration, not a statistically powered evaluation. We designed Test 2's crews ourselves, knowing the playbooks and
what the engine looks up. Only Kumbuka has shared memory and analyst feedback, so sharing and learning are not
separated, and the phones and numbers that caught four returning crews (R5–R8) were first seen in attempts on wallets
already held. An earlier pair, run before a fix to how the learning agent words its lessons, is not counted (there the
agents alone lost KES 31,000 on A6); its files are in `public/runs/earlier/`.

## Short summary (no field on the HackerEarth form; under 300 characters, for posts)

Kumbuka: AI fraud agents for four mobile-money channels share one memory in Meko to catch SIM-swap takeovers. Against
crews built to dodge the playbooks it stopped 9 of 10 attacks per run (alone: 0; a hand-kept blocklist: 8), but blocked
every genuine customer who used a crew's shop or phone.

## Technologies (if asked)

Meko (open-source 1.20261215.0, MCP + REST), Claude Haiku 5.5, Vercel AI SDK 7, Postgres (PGlite), Next.js 16,
TypeScript, Tailwind CSS 4, Vercel, HyperFrames with Kokoro TTS (video).

## Video URL (under 5 minutes)

https://youtu.be/LU_bhoJ4lb4 (3:42)

## Presentation

The deck at https://kumbuka.rytrix.co.ke/deck (12 slides; the uploaded PDF is an export of it).

## Demo link

https://kumbuka.rytrix.co.ke (the same deployment also answers at https://kumbuka-kappa.vercel.app).

## Repository URL

https://github.com/NguituiRyan/kumbuka

## Documentation (optional)

The README (architecture, how Meko is used, how to reproduce) and the dashboard's Method and Memory pages. They show
every Meko tool call with its count and latency, Collective Memory in the order it was learned, the attacker
infrastructure in the ledger, the Context Gaps report and the analyst's review of it, and screenshots of Meko's own web UI
after the run (datapacks, a decision trace, Collective Memory, incident reports, Context Gaps). Each decision trace shows
its Meko searches with their hits, latency and the tokens Meko reports the search saved. The home page shows every run of
the test, not just the published pair.

## Entrant

Solo entry: Ryan Nguitui, Rytrix (Nairobi).
