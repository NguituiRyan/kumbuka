# Kumbuka: fraud agents that remember the attacker

An entry to **ContextCon: Remember Everything** (YugabyteDB, on HackerEarth), Challenge 3: *Remember the attacker*.

A SIM-swap takeover of a mobile-money wallet crosses four channels in under an hour: a SIM swap at a dealer shop, a PIN
reset through customer care, a login from a new phone, then the money goes. Each channel's fraud check sees one
harmless-looking step. **Kumbuka** (Swahili for "remember") gives four fraud agents one shared memory in
[Meko](https://mekodata.ai), so the step that looks harmless alone is recognised as the second step of an attack, and every
confirmed case becomes a pattern the next agent recalls.

The repo includes a synthetic M-Pesa-style event stream with an answer key, the agents, a Meko MCP client, a Postgres
ledger, a scorer that compares shared memory against agents working alone, and a dashboard that replays every decision.

---

## For judges: what to look at (5 minutes, no keys needed)

1. **Results page** (`/`): the shared-memory run against the isolated agents on the same 1,874 events. The attack strips
   show, for each of the ten attacks, the step where Kumbuka acted (▼) and whether the attacker's payments were stopped
   (✓) or went through (✕).
2. **A case page**, for example `/cases/A6`, the attack where memory made the difference: every step of the attack, both
   runs side by side, and the full decision trace.
   The trace shows the SQL facts from the ledger, the Meko searches with their hits, the evidence the case agent cited,
   its plan, and the incident report it saved to Meko. *What Kumbuka remembered* shows the earlier case it recalled.
3. **Memory** (`/memory`): the lessons the learning agent promoted to Meko's Collective Memory, the attacker
   infrastructure it wrote back to Postgres, Meko's Context Gaps report, and every Meko call with its latency.
4. **Method** (`/method`): how the test works, which part of Meko does what, and the limits.

**The published runs** (`public/runs/`, Claude Haiku 5.5 against open-source Meko 1.20261215.0, 21 Dec 2026): with shared
memory, Kumbuka stopped all 10 attacks before any money moved (KES 304,450 protected) and blocked no genuine customer,
though it asked two to verify themselves. The same agents working alone stopped 9, lost KES 31,000 on A6 and blocked
one genuine customer. Both acted 3.6 to 3.7 steps ahead of the first loss on average. Synthetic data, a simulated analyst
and ten attacks: a demonstration, not a powered evaluation.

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

### Against real Meko, without an account (open-source Meko)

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
`runs-dev/` and never count as results. Drop the flag and add a model key for a real run. What differs from Meko Cloud:
open-source Meko keeps its data in SQLite with sqlite-vec and embeds with all-MiniLM-L6-v2. It has no
`track_token_usage`, so Kumbuka skips it. It serves Context Gaps over REST (`GET /api/v1/datapacks/:id/questions`)
instead of `selflearning_shortfalls`, and Kumbuka reads whichever one is there.

---

## Reproduce the real runs (keys needed)

1. **Keys.** Copy `.env.example` to `.env` and fill in:
   - `MEKO_API_KEY`: a free Meko Cloud account at <https://cloud.mekodata.ai>, then Settings → API Keys.
   - `ANTHROPIC_API_KEY` for Claude Haiku 5.5, or leave it empty and set `AI_GATEWAY_API_KEY` to go through Vercel AI Gateway.
   - Optional `KUMBUKA_PG_URL`: the datapack's own Postgres (Meko AMP). Without it the ledger runs on PGlite, the same
     SQL in-process.
2. **Meko setup, once:** creates the two datapacks and uploads the four playbooks to the knowledge base.
   ```bash
   npm run setup:meko          # prints KUMBUKA_SIGNALS_DATAPACK / KUMBUKA_PATTERNS_DATAPACK for .env
   ```
   Every scored run needs empty datapacks: an earlier run's signals and promoted lessons would help it and inflate its
   score. `run.mts` checks with `datapack_describe` and refuses datapacks that already hold memory.
   `npm run setup:meko -- --fresh` makes a new empty pair.
3. **The two runs:**
   ```bash
   npm run run:isolated        # agents alone: no Meko, playbooks pasted into prompts
   npm run run:shared          # Kumbuka: shared memory, case agent, learning loop
   ```
   Each writes `public/runs/<id>.json` and prints the score per case. The dashboard picks the newest run of each mode.
   The published shared run made 222 Meko calls (89 memory writes, 44 searches, 34 conversation turns,
   17 conversations, 12 promotions, 22 artifacts, 2 datapack checks and 2 Context Gaps reads) and 116 model calls, cost
   USD 0.06 and took about 9 minutes against open-source Meko. The isolated run made 79 model calls (USD 0.05, about
   5 minutes). The counts move with Claude's decisions. Memory writes take about 10 seconds each on Meko Cloud, so
   expect a Cloud run to take longer.
4. **Regenerate the data (optional):** `npm run data` rebuilds `data/dataset.json` and `data/answer-key.json` from seed
   20261221. Same seed, same events.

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
4. When signals add up, the case agent searches Meko for the wallet's open signals, confirmed patterns and playbook
   rules, then allows, asks for step-up, or blocks, citing its evidence by reference. The decision, reasoning and plan
   are logged to the case's Meko conversation; non-allow decisions save an incident report as a Meko artifact.
5. 90 minutes after a step-up or block, a simulated analyst confirms or clears it from the answer key. A victim whose money
   left reports it after two hours.
6. The learning agent writes the pattern, promotes it to Collective Memory, and adds the attacker's store, device and
   mule numbers to the ledger's `indicators` table, which every sentinel checks with SQL.

The **isolated baseline** is the same four sentinels, the same model and the same pre-filter, but each sentinel decides
alone from its own channel, with the playbooks pasted into its prompt, no shared memory and no learning.

### Every part of Meko's context

| Part | In Kumbuka | Meko tools |
|------|------------|-----------|
| Conversations | each case is a conversation; each decision a turn | `conversation_create`, `conversation_add_message` |
| Memory | sentinels share signals; the case agent recalls them | `memory_add`, `context_search` |
| Learning | confirmed patterns promoted; Context Gaps read back | `memory_promote`, `selflearning_shortfalls` (open-source Meko: REST `/datapacks/:id/questions`) |
| Knowledge | four fraud playbooks in the patterns knowledge base | `knowledgebase_upload_document`, `context_search` |
| Artifacts | incident report per step-up or block | `artifact_put` |
| Decision tracing | reasoning, plan, evidence; token cost per call | `conversation_add_message`, `track_token_usage` |
| Postgres in the context | ledger facts by SQL next to Meko recall | AMP via `KUMBUKA_PG_URL`, else PGlite |
| Sharing | six agents, two datapacks | `kumbuka-signals`, `kumbuka-patterns` |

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
- A real deployment needs live feeds from the operator's SIM, device, care and payment systems, and the right to act on them.

---

Built by [Rytrix](https://rytrix.co.ke) (Ryan Nguitui), Nairobi.
