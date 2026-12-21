# ContextCon submission: draft answers

Drafted for Ryan to review. Nothing has been submitted. HackerEarth's "Submit Now" form asks for the fields below; you can
edit after publishing until the deadline (Sun 17 Jan 2027, 20:30 Nairobi).

The results below come from the real runs published in `public/runs/` (`shared-20261221T1736.json` and
`isolated-20261221T1734.json`, Claude Haiku 5.5 against open-source Meko, 21 Dec 2026) and match the results page. The
remaining **FILL** markers are links that only Ryan can supply.

---

## Theme

Challenge 3: Remember the attacker (agentic fraud detection)

## Project name

Kumbuka

## Tagline (one line)

Fraud agents that remember the attacker: four channel agents share one memory in Meko, so a SIM-swap takeover is caught
before the money moves, and every confirmed case teaches the next.

## Description

**The problem.** A SIM-swap takeover of a mobile-money wallet crosses four channels in under an hour: the SIM is swapped
at a dealer shop, the PIN is reset through customer care, the attacker logs in from a new phone, then the wallet is
drained. Each channel's fraud check sees one harmless-looking step. About KES 491.6 million was lost to SIM-swap fraud in
Kenya in 2025, up 327% (INTERPOL African Cyberthreat Assessment 2026).

**What Kumbuka does.** Four sentinel agents watch the SIM, device, customer-care and money channels. Anything suspicious
goes into a shared Meko datapack, so the money agent knows what the SIM agent saw an hour ago. A case agent searches
Meko for the wallet's open signals, confirmed patterns and playbook rules, then allows, asks for step-up, or blocks,
citing its evidence. When an analyst confirms a case, a learning agent writes the pattern, promotes it to Meko's
Collective Memory and adds the attacker's dealer shop, phone and mule numbers to a Postgres ledger that every sentinel
checks with SQL. The next attack from the same crew is recognised at its first step.

**How we tested it.** A synthetic M-Pesa-style network: 150 wallets, 1,874 events over 14 days, ten planted attacks by
crews that reuse infrastructure, and eight genuine customers whose activity looks like fraud. We ran the same events
through the same four agents and the same model (Claude Haiku 5.5) twice: once working alone with the playbooks in their
prompts, once with Kumbuka's shared memory and learning loop. Scored against an answer key the agents never see.

**Results.**
- Attacks stopped before any money moved: shared 10 of 10, isolated 9 of 10
- Money protected: shared KES 304,450 (nothing lost), isolated KES 273,450 (KES 31,000 lost); KES 304,450 at stake
- Steps ahead of the first loss, on average: shared 3.7, isolated 3.6
- Genuine customers blocked: shared 0 (2 asked to verify themselves), isolated 1
- Decisions that recalled an earlier case from Meko: 19 of the shared run's 22
- Model cost for the whole 14-day run: shared USD 0.06 (116 model calls), isolated USD 0.05 (79 calls)
- Meko calls in the shared run: 222, none failed

The difference is attack A6: the same crew's third SIM swap at dealer shop ST-114. Working alone, the money agent allowed
a KES 31,000 bank transfer because nothing in its own channel looked wrong. With shared memory, the case agent blocked the
wallet at the SIM swap, 37 minutes before that transfer, citing the shop's place in the ledger as confirmed attacker
infrastructure and the earlier cases Meko returned. Both runs stopped the other nine attacks, and on average about as
early, so the memory's gain here is the one attack and the one genuine customer, not a broad lead.

**Use of Meko.** Every part of the context has a job:
- *Conversations*: each case is a Meko conversation; every decision is a turn with its reasoning and plan.
- *Memory*: sentinels share signals in the `kumbuka-signals` datapack.
- *Learning*: confirmed patterns are promoted to Collective Memory in `kumbuka-patterns`; Meko's Context Gaps report
  (the searches that found nothing or only weak matches) is read back at the end of every run and shown on the
  dashboard. On Meko Cloud that is `selflearning_shortfalls`; open-source Meko serves the same report over its REST API.
- *Knowledge*: four fraud playbooks in the patterns knowledge base, retrieved with the same `context_search`.
- *Artifacts*: an incident report for every step-up or block (`artifact_put`).
- *Decision tracing*: the dashboard shows, for every decision, the SQL facts, the Meko searches and hits, the evidence
  cited, the plan and the report, with the tokens and cost of each model call. On Meko Cloud, `track_token_usage` records
  that cost in Meko too (open-source Meko has no such tool, so the published runs keep it in the run file).
- *Postgres in the context*: events, wallet profiles, open risk signals and confirmed attacker infrastructure live in
  Postgres (PGlite in the published runs; Meko AMP on Cloud through `KUMBUKA_PG_URL`). Agents get facts from SQL and
  meaning from Meko.
- *Sharing*: six agents share two datapacks. The isolated baseline is the same agents with none of this.

**Built with.** Meko over MCP (the published runs use open-source Meko 1.20261215.0, run locally; the code also runs
against Meko Cloud), Claude Haiku 5.5 through the AI SDK, Postgres (PGlite, or Meko AMP), Next.js 16, TypeScript,
Tailwind CSS, Vercel.

**Limits.** Synthetic data, a simulated analyst, ten attacks: a demonstration, not a statistically powered evaluation.
The method page states this plainly.

## Video URL (under 5 minutes)

FILL: YouTube link (unlisted is fine). Script: `video/SCRIPT.md`. Narration: local Kokoro voice `af_heart`.

## Presentation

Upload `deck/kumbuka-deck.pdf` (10 slides), exported from the live `/deck` page after the real runs:
`npm run deck:pdf -- <site>/deck`.

## Demo link

FILL: the deployed dashboard URL (planned `https://kumbuka.rytrix.co.ke`, or the `*.vercel.app` URL).

## Repository URL

`https://github.com/NguituiRyan/kumbuka` (going public is approved; the repo is not created yet). **CHECK** before
submitting: rerun the secret and commit-metadata scan, push, then open the link in a private window.

## Documentation (optional)

The README (architecture, how Meko is used, how to reproduce) and the dashboard's Method and Memory pages, which show
every Meko tool call with its count and latency, Collective Memory in the order it was learned, the attacker
infrastructure in the ledger and the Context Gaps report. Each decision trace shows its Meko searches with their hits,
latency and the tokens Meko reports the search saved.

## Entrant

Solo entry: Ryan Nguitui, Rytrix (Nairobi).
