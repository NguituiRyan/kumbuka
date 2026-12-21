# ContextCon submission: draft answers

Drafted for Ryan to review. Nothing has been submitted. HackerEarth's "Submit Now" form asks for the fields below; you can
edit after publishing until the deadline (Sun 17 Jan 2027, 20:30 Nairobi).

Lines marked **FILL AFTER RUN** need the numbers from the real shared and isolated runs (`public/runs/*.json`, also shown
on the results page). Don't submit with those markers in place, and don't use the stand-in wiring-test numbers.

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

**Results.** FILL AFTER RUN:
- Attacks stopped before any money moved: shared __ of 10, isolated __ of 10
- Money protected: shared KES __, isolated KES __ (KES 304,450 at stake)
- Steps ahead of the first loss, on average: shared __, isolated __
- Genuine customers blocked: shared __, isolated __
- Decisions that recalled an earlier case from Meko: __
- Model cost for the whole 14-day run: USD __

**Use of Meko.** Every part of the context has a job:
- *Conversations*: each case is a Meko conversation; every decision is a turn with its reasoning and plan.
- *Memory*: sentinels share signals in the `kumbuka-signals` datapack.
- *Learning*: confirmed patterns are promoted to Collective Memory in `kumbuka-patterns`; Meko's Context Gaps report
  (`selflearning_shortfalls`) is read back at the end of every run and shown on the dashboard.
- *Knowledge*: four fraud playbooks in the patterns knowledge base, retrieved with the same `context_search`.
- *Artifacts*: an incident report for every step-up or block (`artifact_put`).
- *Decision tracing*: the dashboard shows, for every decision, the SQL facts, the Meko searches and hits, the evidence
  cited, the plan and the report; `track_token_usage` records the model cost of each call.
- *Postgres in the context*: events, wallet profiles, open risk signals and confirmed attacker infrastructure live in
  Postgres (Meko AMP, or PGlite locally). Agents get facts from SQL and meaning from Meko.
- *Sharing*: six agents share two datapacks. The isolated baseline is the same agents with none of this.

**Built with.** Meko Cloud (MCP), Claude Haiku 5.5 through the AI SDK, Postgres (AMP or PGlite), Next.js 16, TypeScript,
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

FILL: `https://github.com/NguituiRyan/kumbuka` once it is made public (needs Ryan's yes).

## Documentation (optional)

The README (architecture, how Meko is used, how to reproduce) and the dashboard's Method and Memory pages, which show Meko
call counts, latency, tokens saved per search and the Context Gaps report.

## Team

Ryan Nguitui and Gitahi Githinji, Rytrix (Nairobi).
