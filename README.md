# Kumbuka: fraud agents that remember the attacker

An entry to **ContextCon: Remember Everything** (YugabyteDB, on HackerEarth), Challenge 3: *Remember the attacker*.

**Live demo: [kumbuka.rytrix.co.ke](https://kumbuka.rytrix.co.ke)** · deck: [/deck](https://kumbuka.rytrix.co.ke/deck)

A SIM-swap takeover of a mobile-money wallet crosses four channels in under an hour: a SIM swap at a dealer shop, a PIN
reset through customer care, a login from a new phone, then the money goes. Each channel's fraud check sees one
harmless-looking step. **Kumbuka** (Swahili for "remember") gives six fraud agents (four channel sentinels, a case agent and a learning agent) one shared memory in
[Meko](https://mekodata.ai), so the step that looks harmless alone is recognised as the second step of an attack, and every
confirmed case becomes a lesson the next case can find.

**Result in one line:** against synthetic crews that dodge the playbooks (Test 2), the agents built their own blocklist
from confirmed cases and stopped 9 of 10 per run (alone: 0; a hand-kept blocklist: 8), at the cost of blocking every
genuine customer who used a crew's shop or phone. On textbook attacks (Test 1) it is a tie: the playbooks alone catch
them. One decision traced end to end, Meko memory id and all: [`/cases/A2`](https://kumbuka.rytrix.co.ke/cases/A2#memory-chain).

The repo includes a synthetic M-Pesa-style event stream with an answer key, the agents, a Meko MCP client, a Postgres
ledger, a scorer that compares shared memory against agents working alone, and a dashboard that replays every decision.

---

## For judges: what to look at (5 minutes, no keys needed)

1. **Results page** (`/`): the shared-memory run against the isolated agents on the same 1,874 events. The attack strips
   show, for each of the ten attacks, the step where the agents first acted (▼) and whether the attacker's payments were
   stopped (✓) or went through (✕).
2. **Test 2** (`/adaptive`): ten more attacks by crews built to slip past the playbooks' checks, pre-registered before
   any scored run. The verdict, every case in all six runs, and a hand-kept blocklist to compare against.
3. **A case page**, for example `/cases/A2`, where the crew from attack 1 comes back to the same dealer shop: every step
   of the attack, both runs side by side (a block citing attack 1 against a hold for verification), and the full
   decision trace.
   The trace shows the SQL facts from the ledger, the Meko searches with their hits, the evidence the case agent cited,
   its plan, and the incident report it saved to Meko. *What Kumbuka remembered* shows the earlier case it recalled.
4. **Memory** (`/memory`): the lessons the learning agent promoted to Meko's Collective Memory, the attacker
   infrastructure it wrote back to Postgres, Meko's Context Gaps report and the analyst's review of it (each gap asked
   again, with the search score before and after), and every Meko call with its latency.
5. **Method** (`/method`): how the test works, which part of Meko does what, the limits, and **Inside Meko**: screenshots
   of Meko's own web UI after the published run (the datapacks, a decision trace, Collective Memory, the incident reports,
   the Context Gaps after the analyst's review), so nothing rests on Kumbuka's dashboard alone.
6. **Every run** (`/`, under the results): the test was run three times per mode with the same code, data and model, and every
   run is published.

**The published runs** (`public/runs/`, Claude Haiku 5.5 against open-source Meko 1.20261215.0, 21 Dec 2026, each mode
run three times): with and without shared memory, every run stopped all 10 attacks before any money moved (KES 304,450
protected). The playbooks in the isolated agents' prompts are enough to catch these ten. What shared memory changed is
how the agents acted when a crew came back with a dealer shop or phone from an earlier attack (A2, A5, A6, A7, A8, A10):
across the three runs Kumbuka blocked 10 of those 18 outright, citing the earlier confirmed case (mean risk 79), where
the agents working alone blocked 3 and held the rest for verification (mean risk 61). The cost: shared memory troubled a
genuine customer who really had lost his phone (B1) in every run; in all it blocked 2 genuine customers and asked 4 to
verify, where the agents alone blocked 3 and asked none. Synthetic data, a simulated analyst and ten attacks: a
demonstration, not a powered evaluation.

**Test 2: crews that dodge the playbooks** (`/adaptive`; design, data and scoring committed in
[`b5eecb6`](https://github.com/NguituiRyan/kumbuka/commit/b5eecb6) before any scored run, see
[`TEST-2-DESIGN.md`](TEST-2-DESIGN.md)). Test 1 left an obvious question: what if the crews learn the rules? Test 2 adds
two more weeks to the same data with ten attacks designed around the checks the agents alone run (where used, a SIM
swap in the victim's own town with selfie KYC, the PIN reset hours later; every payment under KES 5,000; a known phone
brought back just outside the 14-day window) and thirteen genuine customers, ten of whom use a crew's shop, phone or mule number. Same model, three
runs per mode, all published. **The agents learned the ids a hand-kept blocklist uses:** every returning
crew in every run (24 of 24) was stopped by looking up the shops, phones and mule numbers the learning agent had recorded
from the first two weeks' confirmed cases, the same eight per run a hand-kept blocklist of those ids stops. Kumbuka
stopped 27 of 30 in all (KES 43,200 lost); the agents working alone stopped 0 of 30 (KES 386,400 lost), which is a floor
by construction: we built the attacks around their checks, and we predicted 0–1. The other three stops were a
new crew that reused nothing (N1), caught in every run from its SIM swap, care PIN reset and first-time payment, which the
blocklist misses (its reasoning counted the care call and the reset as two resets in all three runs); similar signals held two of three genuine look-alikes (G4, G6) in every run, and the second new crew (N2) got
through every time. The cost is the blocklist's cost: every genuine customer who touched crew infrastructure was blocked
in every run (30 of 30; the agents alone blocked none). As we found after the runs, the analyst's "false alarm" reopens
the wallet but leaves the shared signals open, so the sentinels hold it again. We designed the crews knowing the
playbooks, the agents alone get no memory or analyst of their own (so sharing and learning are not separated), and the
crews' phones and mule numbers were seen on wallets already held: this shows the agents build and use the blocklist
themselves, not that they beat a careful analyst. `TEST-2-DESIGN.md` lists every caveat.

### Run the dashboard locally (no keys)

Needs Node.js 22 or later.

```bash
npm install
npm run build
npm start            # http://localhost:3000
```

The dashboard is static: it reads the published run bundles in `public/runs/`, the dataset in `data/` and the playbooks in
`knowledge/`. Nothing is called at page load.

### See the pipeline run end to end (no keys)

`--dev` swaps Claude for simple rules and Meko for an in-memory stand-in, so you can watch the whole loop (ingest →
sentinels → case agent → analyst review → learning) in about five seconds:

```bash
npx tsx scripts/run.mts --mode shared --dev
npx tsx scripts/run.mts --mode isolated --dev
```

Stand-in bundles go to `runs-dev/` (git-ignored). They only appear in the dashboard in local dev with
`KUMBUKA_DEV_RUNS=1` in `.env.development.local`, under a warning banner, and never in a production build. They are a
wiring test, not results.

### Against real Meko (open-source Meko, as in every published run)

Meko is also open source (Apache 2.0, [github.com/yugabyte/meko](https://github.com/yugabyte/meko)) and runs on Linux,
macOS or WSL with no account. Kumbuka's whole Meko pipeline runs against it unchanged:

```bash
curl -fsSL https://mekodata.ai/install.sh | sh        # in Linux / macOS / WSL; serves http://127.0.0.1:7777/mcp
meko token                                            # the client token
```

Put the address and the token in `.env.meko-local` (git-ignored):

```bash
MEKO_MCP_URL=http://127.0.0.1:7777/mcp
MEKO_API_KEY=<the output of meko token>
```

Then pass `--env .env.meko-local` to any script:

```bash
npx tsx scripts/setup-meko.mts --env .env.meko-local                       # datapacks + playbooks; add the ids it prints
npx tsx scripts/run.mts --mode shared --stand-in-model --env .env.meko-local   # real Meko, rule stand-ins for Claude
npx tsx scripts/meko-tools.mts --env .env.meko-local                        # the tools this Meko offers
```

`--stand-in-model` keeps the rule stand-ins in place of Claude, so this needs no model key either. Its bundles still go to
`runs-dev/` and never count as results. Drop the flag and add a model key for a real run. Notes on
open-source Meko: it keeps its data in SQLite with sqlite-vec and embeds with all-MiniLM-L6-v2. It has no
`track_token_usage`, so Kumbuka skips it. It serves Context Gaps over REST (`GET /api/v1/datapacks/:id/questions`)
instead of `selflearning_shortfalls`, and Kumbuka reads whichever one is there.

---

## Reproduce the real runs (keys needed)

Every published run used open-source Meko 1.20261215.0, run locally in WSL, set up as in the section above, with
every script given `--env .env.meko-local`.

1. **Keys.** Copy `.env.example` to `.env` and fill in:
   - `ANTHROPIC_API_KEY` for Claude Haiku 5.5, or leave it empty and set `AI_GATEWAY_API_KEY` to go through Vercel AI Gateway.
   - `MEKO_MCP_URL` and `MEKO_API_KEY` from your local Meko, in `.env.meko-local` as above.
   - Optional `KUMBUKA_PG_URL`: a Postgres connection string for the ledger. Without it, as in every published run, the
     ledger runs on PGlite (Postgres compiled to WebAssembly), the same SQL in-process.
2. **Meko setup, once:** creates the two datapacks and uploads the four playbooks to the knowledge base.
   ```bash
   npm run setup:meko -- --env .env.meko-local   # prints KUMBUKA_SIGNALS_DATAPACK / KUMBUKA_PATTERNS_DATAPACK
   ```
   Every scored run needs empty datapacks: an earlier run's signals and promoted lessons would help it and inflate its
   score. `run.mts` checks with `datapack_describe` and refuses datapacks that already hold memory.
   `npm run setup:meko -- --fresh` makes a new empty pair.
3. **The two runs:**
   ```bash
   npm run run:isolated                             # agents alone: no Meko, playbooks pasted into prompts
   npm run run:shared -- --env .env.meko-local      # Kumbuka: shared memory, case agent, learning loop
   ```
   Each writes `public/runs/<id>.json` and prints the score per case. The dashboard picks the newest run of each mode.
   A shared run against open-source Meko ends with the analyst's Context Gaps review (step 7 above);
   `npx tsx scripts/teach-gaps.mts --bundle <file>` runs it again on its own. Repeat runs go to
   `public/runs/repeats/` with `--out public/runs/repeats --id <name>` (a shared repeat also needs a fresh datapack pair:
   `--signals <id> --patterns <id>`), and the home page totals them.
   `npx tsx scripts/capture-meko.mts` screenshots Meko's own web UI for the published shared run into `public/meko/`.
   The published shared run made 217 Meko calls, none failed (88 memory writes, 42 searches, 33 conversation turns,
   17 conversations, 12 promotions, 21 artifacts, 2 datapack checks and 2 Context Gaps reads) and 113 model calls, cost
   USD 0.06 and took about 7.5 minutes against open-source Meko. The isolated run made 77 model calls (USD 0.05, about
   4.5 minutes). The counts move with Claude's decisions.
4. **Regenerate the data (optional):** `npm run data` rebuilds `data/dataset.json` and `data/answer-key.json` from seed
   20261221. Same seed, same events.
5. **Test 2** (crews that dodge the playbooks, 28 days; see `TEST-2-DESIGN.md`):
   ```bash
   npm run data -- --adaptive  # data/adaptive: days 1-14 are Test 1's events, byte for byte
   npx tsx scripts/run.mts --mode isolated --data data/adaptive --to 28 --out public/runs/adaptive --id isolated-t2-1
   npx tsx scripts/run.mts --mode shared --data data/adaptive --to 28 --out public/runs/adaptive --id shared-t2-1 \
     --signals <empty datapack> --patterns <empty datapack>
   npx tsx scripts/score-adaptive.mts   # all runs in public/runs/adaptive → summary.json, verdict, blocklist reference
   ```
   The published runs (three per mode) made 1,549 Meko calls, none failed, and cost USD 0.65 in model calls in all:
   about 7.5 minutes per isolated run and 21–25 minutes per shared run against open-source Meko.
6. **Test 2b** (the clearance fix, exploratory; see `TEST-2B-DESIGN.md`): the same shared run with `--fix clearance`,
   `--out public/runs/adaptive-2b --id shared-t2b-1`, then `npx tsx scripts/score-adaptive.mts --test 2b`.

### Demo video

`video/SCRIPT.md` is the narration (local Kokoro TTS, voice `af_heart`); `video/demo` is the HyperFrames project that
turns real dashboard screenshots and the narration into the film:

```bash
npm run build && npm start                                       # the dashboard, on :3000
npx tsx scripts/capture-screens.mts http://localhost:3000        # full-page screenshots + section anchors → video/screens
cd video/demo && node build.mjs && npx hyperframes render -o renders/kumbuka-demo.mp4
```

### Deploy

The dashboard is a static Next.js build, so it deploys to Vercel with no environment variables:

```bash
vercel                       # preview
vercel --prod
```

Set `KUMBUKA_SITE_URL` and `KUMBUKA_REPO_URL` at build time to print the links on the deck's first and last slides.
`npm run deck:pdf -- http://localhost:3000/deck` prints the deck (`/deck`) to `deck/kumbuka-deck.pdf` with headless Edge
or Chrome.

---

## How it works

```mermaid
flowchart LR
  subgraph Channels
    S[SIM events] --> SS[SIM sentinel]
    D[Device events] --> DS[Device sentinel]
    C[Care events] --> CS[Care sentinel]
    M[Money events] --> MS[Money sentinel]
  end
  PG[(Postgres ledger<br/>events, profiles,<br/>risk_signals, indicators)]
  SS & DS & CS & MS -- SQL facts --- PG
  SS & DS & CS & MS -- memory_add --> SIG[Meko datapack<br/>kumbuka-signals]
  SIG -- context_search --> CA[Case agent]
  PAT[Meko datapack<br/>kumbuka-patterns<br/>Collective Memory + playbooks] -- context_search --> CA
  CA -- decision trace, incident report --> SIG
  CA --> DEC{Allow / Step-up / Block}
  DEC --> AN[Analyst review]
  AN --> LA[Learning agent]
  LA -- memory_add + memory_promote --> PAT
  LA -- indicators --> PG
```

1. Events enter the Postgres ledger in time order, so no agent can see the future.
2. A SQL pre-filter decides whether a channel's sentinel needs to look. Most events never reach the model.
3. The sentinel reads ledger facts (known devices, home town, usual payments, devices seen on other wallets), scores the
   event with Claude, and in the shared run writes a signal to Meko.
4. When signals add up, the case agent searches Meko for signals about the wallet (the search is not filtered by
   wallet, so other wallets' signals come back too), confirmed patterns and playbook rules, then allows, asks for step-up, or blocks, citing its evidence by reference. The decision, reasoning and plan
   are logged to the case's Meko conversation, which Meko's UI shows as a decision trace; non-allow decisions save an
   incident report as a Meko artifact.
5. 90 minutes after a step-up or block, a simulated analyst confirms or clears it from the answer key. A victim whose money
   left reports it after two hours.
6. The learning agent writes the pattern, promotes it to Collective Memory, and adds the attacker's store, device and
   mule numbers to the ledger's `indicators` table, which every sentinel checks with SQL.
7. After the run, the analyst reviews Meko's Context Gaps (the searches Meko judged empty or weak). It asks each one
   again first. For a gap Meko still lists as open, about a wallet it has confirmed, it teaches Meko a short answer
   (Context Gaps → Teach), then asks again to check that the taught answer now comes back first
   (`src/lib/engine/teach.ts`). In the published runs every gap was closed by the time it was asked again (answered by a
   confirmed case, though not always the same wallet's), so nothing was taught. The Teach call itself was tried once outside the published runs; that test's output is not published.

The **isolated baseline** is the same four sentinels, the same model and the same pre-filter, but each sentinel decides
alone from its own channel, with the playbooks pasted into its prompt, no shared memory and no learning.

### Every part of Meko's context

| Part | In Kumbuka | Meko tools |
|------|------------|-----------|
| Conversations | each case is a conversation; each decision a turn | `conversation_create`, `conversation_add_message` |
| Memory | every sentinel writes its signals to Meko (and to the Postgres ledger, which the other sentinels read); the case agent searches Meko for them | `memory_add`, `context_search` |
| Learning | confirmed patterns promoted; Context Gaps read back and reviewed (Teach for any still open) | `memory_promote`; Context Gaps over open-source Meko's REST API (`/datapacks/:id/questions`, `/questions/teach`) |
| Knowledge | four fraud playbooks in the patterns knowledge base | `knowledgebase_upload_document`, `context_search` |
| Artifacts | incident report per step-up or block | `artifact_put` |
| Decision tracing | reasoning, plan, evidence, shown by Meko as a decision trace; token cost per call in the run file | `conversation_add_message` |
| Postgres in the context | ledger facts by SQL next to Meko recall | PGlite (Postgres in WebAssembly) in every published run |
| Sharing | the four sentinels and the learning agent write to two shared datapacks; the case agent reads them | `kumbuka-signals`, `kumbuka-patterns` |

**What Postgres does and what Meko does.** Exact matches on shops, phones and mule numbers, and the count of open signals
across channels, come from Postgres. Meko supplies the lessons, case notes and playbook text the case agent reads and
cites, and keeps the decision trace. We did not run a Postgres-only ablation, so we cannot say how much Meko recall
changes decisions beyond the lookup. Open-source Meko returns promoted Collective Memory through `context_search` as
knowledge-base hits, so in the published runs the case agent saw learned lessons in the same list as the playbooks; the
dashboard marks which items are learned lessons. Every published run used open-source Meko 1.20261215.0, run locally,
and PGlite.

### The data

`scripts/generate-data.mts` builds 150 synthetic wallets and 1,874 events over 1–14 December 2026 across SIM, device,
customer-care and money channels. Ten attacks are planted by crews that reuse dealer shops, phones and mule numbers, so a
lesson from one case can stop the next. One attack uses an eSIM swap the playbooks never mention; one waits 20 hours
between steps. Eight genuine customers look like attacks (a traveller's SIM swap, a forgotten PIN, a first payment to a
new number). Names, numbers, stores and paybills are invented and phone numbers are masked.

### Code map

| Path | What it is |
|------|-----------|
| `scripts/generate-data.mts` | the synthetic event stream and answer key (seeded) |
| `scripts/setup-meko.mts` | creates the datapacks, uploads the playbooks |
| `scripts/run.mts` | runs one detection pass and writes a run bundle |
| `scripts/score-adaptive.mts` | scores Test 2: the pre-registered verdict, per-case table and blocklist reference |
| `src/lib/meko/client.ts` | Meko MCP client (Streamable HTTP, retries, error and double-encoding handling) |
| `src/lib/engine/ledger.ts` | Postgres ledger: schema and the questions agents ask it |
| `src/lib/engine/agents.ts` | SQL pre-filter, prompts and output schemas for the sentinels, case agent and learning agent |
| `src/lib/engine/run.ts` | the event loop, case decisions, analyst review and learning |
| `src/lib/engine/context.ts` | the context store: Meko, or the in-memory dev stand-in |
| `src/lib/engine/score.ts` | scoring against the answer key |
| `src/app/` | the dashboard (Next.js 16, Tailwind 4) |
| `knowledge/` | the four synthetic playbooks |

### Limits

- The data is synthetic; no real operator data was used.
- The analyst is simulated from the answer key. In production a person confirms the case; the loop after that is the same.
- Ten attacks is a demonstration, not a statistically powered evaluation. Model output varies from run to run.
- Test 2's crews were designed by us, knowing the playbooks and what the engine looks up. Exact reuse is what a hand-kept
  blocklist catches too.
- Kumbuka learns what to block, not who to let through: when the analyst clears a genuine customer the wallet reopens,
  but the case's shared signals stay open and the sentinels hold it again. Closing a cleared case's signals and
  remembering the exception is the missing piece. Test 2b (pre-registered in `TEST-2B-DESIGN.md`, runs from 23 Dec)
  tries that fix.
- In Test 2 the agents alone are a floor by construction, they get no memory or analyst of their own (so sharing and
  learning are not separated), and the crews' phones and mule numbers were seen on wallets already held.
- A real deployment needs live feeds from the operator's SIM, device, care and payment systems, and the right to act on them.

---

Built by [Rytrix](https://rytrix.co.ke) (Ryan Nguitui), Nairobi.
