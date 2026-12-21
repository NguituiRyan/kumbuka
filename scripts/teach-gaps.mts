/**
 * The analyst's review after a shared run: answer Meko's open Context Gaps with the confirmed outcomes (Teach), then
 * ask the same questions again and record the best match before and after. Writes the result into the run bundle.
 *
 *   npx tsx scripts/teach-gaps.mts --bundle public/runs/shared-<id>.json --env .env.meko-local
 *
 * Open-source Meko only (Teach is a REST route there). A bundle is taught once; pass --force to teach again.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { MekoClient, type MekoCall } from "../src/lib/meko/client";
import type { RunBundle } from "../src/lib/engine/bundle";
import { teachGaps } from "../src/lib/engine/teach";
import { loadEnv } from "./load-env";

const { values } = parseArgs({
  options: { bundle: { type: "string" }, env: { type: "string" }, force: { type: "boolean", default: false } },
});
loadEnv(values.env);
if (!values.bundle) throw new Error("--bundle <file> is required");
const bundle = JSON.parse(readFileSync(values.bundle, "utf8")) as RunBundle;
if (bundle.mode !== "shared" || !bundle.datapacks) throw new Error("not a shared run with datapacks");
if (bundle.gapsTaught && !values.force) {
  console.log(`already taught at ${bundle.gapsTaught.at}; pass --force to teach again`);
  process.exit(0);
}

const calls: MekoCall[] = [];
const meko = new MekoClient({
  apiKey: process.env.MEKO_API_KEY ?? "",
  url: process.env.MEKO_MCP_URL,
  // The review's own calls are kept apart from the run's, so the run's call count stays what the run made.
  onCall: (c) => calls.push(c),
});
console.log(`run ${bundle.id}: the analyst reviews Meko's Context Gaps`);
const items = await teachGaps({ meko, runId: bundle.id, datapacks: bundle.datapacks, learnings: bundle.learnings, known: bundle.contextGaps, log: console.log });
bundle.gapsTaught = { at: new Date().toISOString(), items, mekoCalls: calls.length, failedCalls: calls.filter((c) => !c.ok).length };
await meko.close();
writeFileSync(values.bundle, JSON.stringify(bundle));
const taught = items.filter((i) => i.state === "taught");
console.log(`\n${taught.length} of ${items.length} open gap(s) taught → ${values.bundle}`);
