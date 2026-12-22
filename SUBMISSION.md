# ContextCon submission: draft answers

**Submitted 22 Dec 2026** on HackerEarth (Challenge 3: Remember the Attacker) by the coordinator from Ryan's account; editable until the deadline. HackerEarth's "Submit Now" form asks for the fields below; you can
edit after publishing until the deadline (Sun 17 Jan 2027, 20:30 Nairobi).

The results below come from the real runs published in `public/runs/` (`shared-20261221T1827.json` and
`isolated-20261221T1827.json`, plus two repeats of each in `public/runs/repeats/`; Claude Haiku 5.5 against open-source
Meko, 21 Dec 2026) and match the results page. Test 2 (crews that dodge the playbooks) comes from the six runs in
`public/runs/adaptive/` and its `summary.json` (22 Dec 2026), and matches the `/adaptive` page. The YouTube link is filled
in below.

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
checks with SQL. When the same crew comes back with a shop or phone already confirmed, Kumbuka knows who it is.

**How we tested it.** A synthetic M-Pesa-style network: 150 wallets, 1,874 events over 14 days, ten planted attacks by
crews that reuse infrastructure, and eight genuine customers whose activity looks like fraud. We ran the same events
through the same four agents and the same model (Claude Haiku 5.5) in two ways, three times each: working alone with the
playbooks in their prompts, and with Kumbuka's shared memory and learning loop. Scored against an answer key the agents
never see. Run 1 of each was fixed as the published pair before any result was seen.

**Results.** Published pair (run 1), then all three runs:
- Attacks stopped before any money moved: shared 10 of 10, isolated 10 of 10 (all runs: 30 of 30 each)
- Money protected: KES 304,450 of 304,450 in both; nothing lost in any run
- Steps ahead of the first loss, on average: shared 3.7, isolated 3.6
- Returning crews blocked outright (the six attacks that reuse an earlier attack's shop or phone: A2, A5, A6, A7, A8,
  A10): shared 3 of 6 at mean risk 78, isolated 1 of 6 at mean risk 63 (all runs: 10 of 18 against 3 of 18)
- Genuine customers blocked: shared 1, isolated 1 (all runs: 2 against 3)
- Genuine customers asked to verify: shared 1, isolated 0 (all runs: 4 against 0)
- Decisions that recalled an earlier case from Meko: 18 of the shared run's 21
- Model cost for the whole 14-day run: shared USD 0.06 (113 model calls), isolated USD 0.05 (77 calls)
- Meko calls in the shared run: 217, none failed

On this test the playbooks alone are enough to catch all ten attacks, so shared memory does not stop more of them. What
it changes is what the agents know when they act. Attack A2 shows it: the next evening, a teacher from Eldoret has his
SIM replaced at the same Nairobi dealer shop as attack 1. Working alone, the SIM agent sees a risky swap that matches the
playbook and holds money-out for verification (risk 62); it notes that only one channel has reported. With shared
memory, the case agent blocks at once (risk 92): the ledger lists the shop as confirmed attacker infrastructure from
attack 1, Meko returns that confirmed case, and the plan names the crew's mule numbers to watch. Eighteen minutes later
the crew's phone from attack 1 logs in to the wallet. The same happened in every run, on A2, A6 and A8. The cost is on
the other side: shared memory flagged a genuine customer who really had lost his phone (B1) in every run.

**Test 2: crews that dodge the playbooks.** On Test 1 the playbooks alone caught every attack, so we asked what happens
when the crews learn the rules. Before any scored run we committed a second test: its design, data, answer key and
scoring (commit b5eecb6, `TEST-2-DESIGN.md`). It adds two more weeks on the same network with ten attacks that dodge every
playbook trigger (the SIM swapped in the victim's own town with selfie KYC, the PIN reset hours later, every payment
under KES 5,000, a known phone brought back just outside the 14-day window the agents check) and thirteen genuine
customers, ten of whom use a crew's shop, phone or mule number. Same agents, same model, three runs per mode, all
published at `/adaptive`:
- Adaptive attacks stopped before money left: shared 27 of 30, isolated 0 of 30 (9 against 0 in every pair)
- Money lost to them: KES 43,200 with shared memory, KES 386,400 alone
- Returning crews (eight per run): shared 24 of 24, all through the shops, phones and numbers the learning agent had
  recorded from confirmed cases; a hand-kept blocklist of those ids stops the same eight. The agents rebuilt the
  analyst's blocklist themselves
- New crews that reuse nothing (two per run): shared 3 of 6 (N1 in every run, from risk signals shared across channels,
  which no blocklist can match, though the same signals held two genuine look-alikes in every run; N2 got through every
  time); isolated 0 of 6
- The cost: genuine customers who used a crew's shop, phone or number were blocked 30 of 30 times with shared memory and
  0 alone (a blocklist flags all ten too); genuine look-alikes were held 6 of 9 times against 0
- All six 28-day runs: USD 0.65 in model calls; 1,549 Meko calls, none failed

The agents working alone are a floor by construction (every dodge sits just past a threshold they check; we predicted
0–1 stops), so the real comparison is the blocklist: Kumbuka's agents built it themselves from the cases they handled,
and added one new crew it cannot match. The price is a blocklist's price: it blocks whoever shares a shop or phone with a
crew, and the analyst's "false alarm" reopens the wallet but leaves the shared signals open, so it is held again.

**Use of Meko.** Every part of the context has a job:
- *Conversations*: each case is a Meko conversation; every decision is a turn with its reasoning and plan.
- *Memory*: sentinels share signals in the `kumbuka-signals` datapack.
- *Learning*: confirmed patterns are promoted to Collective Memory in `kumbuka-patterns`. Meko's Context Gaps report
  (the searches that found nothing or only weak matches) is read back at the end of every run. Then the analyst step
  closes the loop: it asks each gap's question again, and any gap Meko still lists as open about a wallet the analyst
  has confirmed gets an answer through Context Gaps → Teach, then the question is asked once more to check. In the
  published runs every gap had closed by the time it was asked again, so nothing needed teaching; the Teach path was
  tested on its own (best match 0.21 before, 0.43 after, the taught answer on top). On Meko Cloud the report is
  `selflearning_shortfalls`; open-source Meko serves the report and Teach over its REST API.
- *Knowledge*: four fraud playbooks in the patterns knowledge base, retrieved with the same `context_search`.
- *Artifacts*: an incident report for every step-up or block (`artifact_put`).
- *Decision tracing*: every decision is a turn in the wallet's Meko conversation, and Meko's own UI shows it as a
  decision trace: the search, the memories the agent saw, the action and the reasoning. The dashboard adds the SQL
  facts, the evidence cited, the plan, the report, and the tokens and cost of each model call. On Meko Cloud,
  `track_token_usage` records that cost in Meko too (open-source Meko has no such tool, so the run file keeps it).
- *Postgres in the context*: events, wallet profiles, open risk signals and confirmed attacker infrastructure live in
  Postgres (PGlite in the published runs; Meko AMP on Cloud through `KUMBUKA_PG_URL`). Agents get facts from SQL and
  meaning from Meko.
- *Sharing*: six agents share two datapacks. The isolated baseline is the same agents with none of this.

**Built with.** Meko over MCP (the published runs use open-source Meko 1.20261215.0, run locally; the code also runs
against Meko Cloud), Claude Haiku 5.5 through the AI SDK, Postgres (PGlite, or Meko AMP), Next.js 16, TypeScript,
Tailwind CSS, Vercel.

**Limits.** Synthetic data, a simulated analyst, ten attacks: a demonstration, not a statistically powered evaluation.
On this test the playbooks alone also catch every attack, and shared memory asked more genuine customers to verify. An
earlier pair, run before a fix to how the learning agent words its lessons, is not counted (there the isolated agents
lost KES 31,000 on A6); its files are in `public/runs/earlier/`. Test 2's crews were designed by us, knowing the
playbooks and what the engine looks up; exact reuse is what a hand-kept blocklist catches too; and Kumbuka learns what to
block, not who to let through, so a cleared genuine customer is held again. In Test 2 the agents alone get no memory or
analyst of their own, so sharing and learning are not separated, and the crews' phones and mule numbers were seen on
wallets already held. `TEST-2-DESIGN.md`, the method and Test 2 pages state all of this plainly.

## Short summary (if the form has a short field; under 300 characters)

Kumbuka: four AI fraud agents share one memory in Meko to catch SIM-swap takeovers of mobile-money wallets. Confirmed
cases teach the next: against crews that dodge the playbooks, shared memory stopped 27 of 30 attacks; the same agents
working alone stopped 0.

## Technologies (if asked)

Meko (open-source 1.20261215.0, MCP + REST), Claude Haiku 5.5, Vercel AI SDK 7, Postgres (PGlite; Meko AMP on Cloud),
Next.js 16, TypeScript, Tailwind CSS 4, Vercel, HyperFrames with Kokoro TTS (video).

## Video URL (under 5 minutes)

**Cut 2 (in the entry):** https://youtu.be/LU_bhoJ4lb4 (Public on the Nguitui channel, 22 Dec 2026). File: `video/demo/renders/kumbuka-demo-upload.mp4` (3:42, 1280x720, H.264 + AAC, 9.5 MB,
for HackerEarth's 10 MB cap); full quality `video/demo/renders/kumbuka-demo.mp4` (1920x1080, 30 fps). Both kept out of
the repo. It adds a Test 2 beat (2:15–2:58) and a revised limits line. Script: `video/SCRIPT.md`. Narration: local
Kokoro voice `af_heart`.

Cut 1 (Test 1 only): https://youtu.be/-hgZmXNpRFE (Public on the Nguitui channel, 22 Dec 2026). Its files are kept as
`kumbuka-demo-v1.mp4` and `kumbuka-demo-upload-v1.mp4` (2:59).

Suggested YouTube title: "Kumbuka: fraud agents that remember the attacker (ContextCon, Challenge 3)". Description:
"Four AI fraud agents share one memory in Meko to catch SIM-swap takeovers of mobile-money wallets. Live demo:
https://kumbuka.rytrix.co.ke · Code: https://github.com/NguituiRyan/kumbuka · Synthetic data. Built by Rytrix, Nairobi."

## Presentation

Upload `deck/kumbuka-deck.pdf` from the project folder (12 slides, kept out of the repo), exported from the live `/deck`
page on 22 Dec 2026 (slide 8 is Test 2):
`npm run deck:pdf -- <site>/deck`.

## Demo link

https://kumbuka.rytrix.co.ke (live on Vercel; the same deployment also answers at https://kumbuka-kappa.vercel.app).
The deck is at https://kumbuka.rytrix.co.ke/deck.

## Repository URL

https://github.com/NguituiRyan/kumbuka (public; checked logged out on 21 Dec 2026 after a secret, Gmail-address and
commit-metadata scan of every file and every commit). Re-run the scan before any later push.

## Documentation (optional)

The README (architecture, how Meko is used, how to reproduce) and the dashboard's Method and Memory pages. They show
every Meko tool call with its count and latency, Collective Memory in the order it was learned, the attacker
infrastructure in the ledger, the Context Gaps report and the analyst's review of it, and screenshots of Meko's own web UI
after the run (datapacks, a decision trace, Collective Memory, incident reports, Context Gaps). Each decision trace shows
its Meko searches with their hits, latency and the tokens Meko reports the search saved. The home page shows every run of
the test, not just the published pair.

## Entrant

Solo entry: Ryan Nguitui, Rytrix (Nairobi).
