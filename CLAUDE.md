@AGENTS.md

# Kumbuka (ContextCon entry)

Fraud agents that share memory in Meko to catch SIM-swap takeovers of mobile-money wallets. Entry to ContextCon:
Remember Everything (YugabyteDB, HackerEarth), Challenge 3. Hard deadline Sun 17 Jan 2027, 20:30 Nairobi.
Submission drafts: `SUBMISSION.md`. Rule research, idea notes and Ryan's to-dos live in `notes/` (local only,
git-ignored: `FACTS.md`, `IDEAS.md`, `CHECKLIST.md`).

## Stack
Next.js 16 (App Router, Cache Components) + Tailwind 4 dashboard; engine in TypeScript run with tsx; open-source Meko
1.20261215.0, run locally in WSL, over MCP (`src/lib/meko/client.ts`); Claude Haiku 5.5 via AI SDK 7; Postgres ledger on
PGlite (any Postgres via `KUMBUKA_PG_URL`). Every published run used open-source Meko and PGlite; Ryan decided on
22 Dec not to use Meko Cloud, so nothing may promise or hint at a Cloud run.

## Commands
- `npm run dev` / `npm run build`: the dashboard (static; reads `public/runs`, `data/`, `knowledge/`).
- `npx tsx scripts/run.mts --mode shared|isolated [--dev]`: one detection run. `--dev` = rule stand-ins, writes to
  `runs-dev/` (git-ignored).
- `npm run setup:meko`, `npm run data`, `npm run deck:pdf -- <url>/deck`.

## Rules
- Stand-in (`--dev`) results are wiring tests: never publish them, never quote them as results. They show only in local
  dev with `KUMBUKA_DEV_RUNS=1`, under a warning banner.
- Secrets live in `.env` (git-ignored); `.env.example` has placeholders only.
- Commit author: `NguituiRyan <159756169+NguituiRyan@users.noreply.github.com>`.
- Every page keeps the "Built by Rytrix" footer (`src/components/site.tsx`). Check UI at 375px.
- Times are Nairobi (+03:00); the ledger session runs in Africa/Nairobi.
