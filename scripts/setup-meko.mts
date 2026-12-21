/**
 * One-time Meko setup for Kumbuka.
 *
 *   npx tsx scripts/setup-meko.mts            # create (or reuse) both datapacks, upload the playbooks
 *   npx tsx scripts/setup-meko.mts --check    # just list datapacks and test the key
 *
 * Creates two datapacks, kept apart as the fraud brief asks:
 *   kumbuka-signals   raw risk signals, case conversations, decision traces, incident reports
 *   kumbuka-patterns  confirmed attacker patterns (Collective Memory) + the fraud playbooks (knowledge base)
 * Prints the ids to put in .env as KUMBUKA_SIGNALS_DATAPACK and KUMBUKA_PATTERNS_DATAPACK.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { MekoClient } from "../src/lib/meko/client";

if (existsSync(".env")) process.loadEnvFile(".env");
const check = process.argv.includes("--check");

const meko = new MekoClient({ apiKey: process.env.MEKO_API_KEY ?? "", url: process.env.MEKO_MCP_URL });
const packs = await meko.listDatapacks();
console.log(`Meko at ${meko.url}: ${packs.length} datapack(s)`);
for (const p of packs) console.log(`  ${p.id}  ${p.name}`);
if (check) {
  await meko.close();
  process.exit(0);
}

async function ensure(name: string, description: string) {
  const hit = packs.find((p) => p.name === name);
  if (hit) {
    console.log(`reusing ${name} (${hit.id})`);
    return hit.id;
  }
  const id = await meko.createDatapack(name);
  await meko.updateDatapack(id, { description }).catch(() => undefined);
  console.log(`created ${name} (${id})`);
  return id;
}

const signals = await ensure(
  "kumbuka-signals",
  "Kumbuka: raw risk signals from the SIM, device, care and money sentinels, per-wallet case conversations, decision traces and incident reports. Synthetic data.",
);
const patterns = await ensure(
  "kumbuka-patterns",
  "Kumbuka: analyst-confirmed attacker patterns and infrastructure (promoted to Collective Memory) plus the fraud playbooks. Synthetic data.",
);

// knowledge base: the playbooks go into the patterns datapack
const conv = await meko.createConversation({ datapackId: patterns, agentId: "kumbuka-setup", sessionKey: "kumbuka-setup", title: "Kumbuka setup" });
const files = readdirSync("knowledge").filter((f) => f.endsWith(".md")).sort();
for (const f of files) {
  const content = readFileSync(join("knowledge", f), "utf8");
  const r = await meko.uploadKnowledge({ datapackId: patterns, conversationId: conv, filename: f, content });
  console.log(`  ${r.alreadyUploaded ? "already uploaded" : "uploaded"} ${f} (${r.key})`);
  if (!r.alreadyUploaded && r.key) {
    for (let i = 0; i < 30; i++) {
      const state = await meko.knowledgeStatus(r.key, patterns, conv).catch((e) => `error: ${e}`);
      if (state === "completed" || state.startsWith("error") || state === "failed") {
        console.log(`    indexing: ${state}`);
        break;
      }
      await new Promise((res) => setTimeout(res, 3000));
    }
  }
}

console.log(`\nAdd to .env:\nKUMBUKA_SIGNALS_DATAPACK=${signals}\nKUMBUKA_PATTERNS_DATAPACK=${patterns}`);
await meko.close();
