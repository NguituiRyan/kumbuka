# Kumbuka: the HackerEarth submission text

The text of the HackerEarth entry (ContextCon: Remember Everything, Challenge 3). Every number comes from the runs
published in `public/runs/` and matches the live site.

---

## Theme

Challenge 3: Remember the attacker (agentic fraud detection)

## Project name

Kumbuka

## Tagline (one line)

Fraud agents that share one memory in Meko. Every confirmed SIM-swap case teaches the next, so a crew that comes back is
known by the shop, phone or number it used before.

## Description

**The problem.** A SIM-swap takeover of a mobile-money wallet crosses four channels in under an hour: the SIM is swapped
at a dealer shop, the PIN is reset through customer care, the attacker logs in from a new phone, then the wallet is
drained. Each channel's fraud check sees only its own step. About KES 491.6 million was lost to SIM-swap fraud in Kenya
in 2025, up 327% (INTERPOL African Cyberthreat Assessment 2026). Playbooks written for yesterday's attacks still catch the
textbook version: in our first test, agents working alone stopped all ten. The harder problem is crews that learn the
rules, and that is what our second test is about.

**In one minute.** Kumbuka's agents learn from each other's confirmed cases. When the analyst confirms a SIM-swap
takeover, the learning agent writes the lesson to Meko's Collective Memory and the crew's shop, phone and mule numbers to
the ledger. When a crew comes back, the case agent's Meko search can return that lesson: on attack A2 it cited attack
1's confirmed case and blocked at the SIM swap (risk 92), where the agents alone held the wallet for verification (risk
62). Against ten synthetic attacks built to dodge every playbook (Test 2, design committed before any run, three runs
per mode), Kumbuka stopped 27 of 30. The agents alone stopped 0 of 30, a floor by design, so the yardstick is a
hand-kept blocklist of the ids from confirmed cases, which stops 8 of 10 per run: Kumbuka's agents built that list
themselves, and caught one new crew in every run that no blocklist can match. The price: every genuine customer who used
a crew's shop, phone or number was blocked (30 of 30), and an analyst's clearance does not stick yet. On the ten
textbook attacks of Test 1 it was a tie: both modes stopped all ten; shared memory blocked returning crews at once more
often (10 of 18 against 3 of 18) and troubled more genuine customers (2 blocked and 4 asked to verify, against 3
blocked and none asked).

**One decision, traced.** After the analyst confirmed attack A1, the learning agent wrote lesson L1 to Meko and promoted
it to Collective Memory (memory `e1b06592-0881-4af5-b03c-b316cc3f18da`). The next evening the same dealer shop swapped
another wallet's SIM (A2). The SIM sentinel's SQL lookup found the shop in the ledger, where the learning agent had
recorded it, and opened a case; the case agent's Meko search returned L1 (score 1.00), and the agent cited it and
blocked at risk 92, before any money moved. The agents alone held the wallet for verification (risk 62) and blocked it
18 minutes later, when the crew's phone logged in. Meko's own trace for the case shows its search of shared signals;
the search that returned L1 is logged in the learning agent's conversation, so the dashboard joins the two:
https://kumbuka.rytrix.co.ke/cases/A2#memory-chain

**What Kumbuka does.** Six agents. Four sentinels watch the SIM, device, customer-care and money channels. Anything suspicious
is written to a shared Meko datapack and to the Postgres ledger. The money agent reads the SIM agent's signal from the
ledger; the case agent searches Meko for it, together with confirmed cases and playbooks, then allows, asks for step-up,
or blocks, citing its evidence. When an analyst confirms a case, a learning agent writes the lesson, promotes it to
Meko's Collective Memory, and adds the attacker's dealer shop, phone and mule numbers to the ledger, which every sentinel
checks with SQL. When a crew comes back with a shop or phone already confirmed, Kumbuka recognises the shop or phone.

**Use of Meko.** Every part of the context has a job:
- *Conversations*: each case is a Meko conversation; every decision is a turn with its reasoning and plan.
- *Memory*: every sentinel writes its signals to the `kumbuka-signals` datapack; the case agent searches it with a
  query naming the wallet and its signals (the search is not filtered by wallet, so other wallets' signals come back too).
- *Learning*: confirmed cases are promoted to Collective Memory in `kumbuka-patterns`. Open-source Meko returns promoted
  memories through `context_search` as knowledge-base hits, so the case agent sees learned lessons in the same list as
  the playbooks; the dashboard marks which are lessons. Meko's Context Gaps report (searches that found nothing or only
  weak matches) is read back at the end of every run, and the analyst step asks each gap's question again; a gap still
  open about a confirmed wallet gets an answer through Context Gaps → Teach. In the published runs every gap had closed
  by the time it was asked again (answered by a confirmed case, though not always the same wallet's), so nothing was
  taught: the published runs do not exercise Teach.
- *Knowledge*: four fraud playbooks in the patterns knowledge base, retrieved with the same `context_search`.
- *Artifacts*: an incident report for every step-up or block (`artifact_put`).
- *Decision tracing*: every decision is a turn in the wallet's Meko conversation, and Meko's own UI shows it as a
  decision trace: the signals search, the memories it returned, the action and the reasoning. The search of confirmed
  lessons is logged in the learning agent's conversation, so in Meko's view of a case a lesson appears in the reasoning. The dashboard adds the SQL
  facts, the evidence cited, the plan, the report, and the tokens and cost of each model call.
- *Postgres in the context*: events, wallet profiles, open risk signals and confirmed attacker infrastructure live in
  Postgres (PGlite in the published runs). Agents get facts from SQL and meaning from Meko.
- *Sharing*: the four sentinels and the learning agent write to two shared datapacks, and the case agent reads them;
  every later case sees what the learning agent promoted. The isolated baseline is the same agents with none of this.

**What Postgres does and what Meko does.** Exact matches on shops, phones and mule numbers, and the count of open signals
across channels, come from Postgres. Meko supplies the lessons, case notes and playbook text the case agent reads and
cites, and keeps the decision trace. We did not run a Postgres-only ablation, so we cannot say how much Meko recall
changes decisions beyond the lookup.

**How we tested it.** A synthetic M-Pesa-style network: 150 wallets, 1,874 events over 14 days, ten planted attacks by
crews that reuse infrastructure, and eight genuine customers whose activity looks like fraud. We ran the same events
through the same agents and the same model (Claude Haiku 5.5) in two ways, three times each: working alone with the
playbooks in their prompts, and with Kumbuka's shared memory and learning loop. Scored against an answer key the agents
never see. Run 1 of each was fixed as the published pair before any result was seen.

**Test 1 results** (all three runs per mode; the published pair is on the results page):
- Attacks stopped before any money moved: 30 of 30 with shared memory, 30 of 30 alone (KES 304,450 protected every time)
- Returning crews blocked at once rather than held for verification (the six attacks that reuse an earlier attack's
  shop or phone: A2, A5, A6, A7, A8, A10): 10 of 18 with shared memory (mean risk 79), 3 of 18 alone (mean risk 61)
- Genuine customers blocked: 2 with shared memory, 3 alone; asked to verify: 4 against 0
- In the published shared run, decisions whose Meko search returned an earlier confirmed case: 18 of 21; decisions that
  cited one as evidence: 11 of 21

Attack A2, traced above, went the same way in every run, and so did A6. On A8 the order flipped: the agents alone held
the wallet at the swap, and Kumbuka blocked it one step later. The cost is on the other side: shared memory flagged a
genuine customer who really had lost his phone (B1) in every run.

**Test 2: crews that dodge the playbooks.** Before any scored run we committed a second test: its design, data, answer
key and scoring (commit b5eecb6, `TEST-2-DESIGN.md`). It adds two more weeks on the same network with ten attacks that
dodge every playbook trigger (the SIM swapped in the victim's own town with selfie KYC, the PIN reset hours later, every
payment under KES 5,000, a known phone brought back just outside the 14-day window the agents check) and thirteen genuine
customers, ten of whom use a crew's shop, phone or mule number. Same agents, same model, three runs per mode, all
published at `/adaptive`:
- Attacks stopped before money left: 27 of 30 with Kumbuka (9 in every run), 0 of 30 alone
- Money lost over the three runs: KES 43,200 with Kumbuka (all of it to N2), KES 386,400 alone
- Returning crews (eight per run): 24 of 24, all through the shops, phones and numbers the learning agent had recorded
  from confirmed cases; a hand-kept blocklist of those ids stops the same eight
- New crews that reuse nothing (two per run): N1 stopped in every run, from risk signals shared across channels, which
  no blocklist can match (the same signals held two genuine look-alikes in every run); N2 got through every time. Alone:
  0 of 6
- The cost: genuine customers who used a crew's shop, phone or number were blocked 30 of 30 times with Kumbuka and 0
  alone (a blocklist flags all ten too); genuine look-alikes were held 6 of 9 times against 0. After the analyst cleared
  them, 31 of 39 planted genuine wallets were still held on day 28 (none alone)

The agents working alone are a floor by construction (every dodge sits just past a threshold they check; we predicted
0–1 stops), so the real comparison is the blocklist: Kumbuka's agents built it themselves from the cases they handled,
and added one new crew it cannot match. The price is a blocklist's price: it blocks whoever shares a shop or phone with a
crew, and the analyst's "false alarm" reopens the wallet but leaves the shared signals open, so it is held again. A
follow-up, Test 2b (pre-registered in commit 841f7c2), tries to make a clearance stick; its result is published on
`/adaptive` whatever it shows.

**Built with.** Meko over MCP (open-source Meko 1.20261215.0, run locally), Claude Haiku 5.5 through the AI SDK,
Postgres (PGlite), Next.js 16, TypeScript, Tailwind CSS, Vercel. The code is written for Meko Cloud and Meko AMP too
(`KUMBUKA_PG_URL`, `selflearning_shortfalls`, `track_token_usage`), but no published run used them. Cost: a 14-day run
costs USD 0.06 in model calls with shared memory (113 calls, 217 Meko calls, none failed) and USD 0.05 alone; all six
28-day Test 2 runs cost USD 0.65 (1,549 Meko calls, none failed).

**Limits.** Synthetic data, a simulated analyst (it reads the answer key to confirm a case), ten attacks per test: a
demonstration, not a statistically powered evaluation. An earlier pair, run before a fix to how the learning agent words
its lessons, is not counted (there the isolated agents lost KES 31,000 on A6); its files are in `public/runs/earlier/`.
Test 2's crews were designed by us, knowing the playbooks and what the engine looks up; exact reuse is what a hand-kept
blocklist catches too; and Kumbuka learns what to block, not who to let through. In Test 2 the agents alone get no
memory or analyst of their own, so sharing and learning are not separated, and the crews' phones and mule numbers were
seen on wallets already held. `TEST-2-DESIGN.md`, the method and Test 2 pages state all of this plainly.

## Short summary (if the form has a short field; under 300 characters)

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
