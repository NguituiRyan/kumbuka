/**
 * List the MCP tools a Meko server offers and the arguments each requires.
 *
 *   npx tsx scripts/meko-tools.mts                         # Meko Cloud (MEKO_API_KEY in .env)
 *   npx tsx scripts/meko-tools.mts --env .env.meko-local   # open-source Meko on this machine
 *   npx tsx scripts/meko-tools.mts --json out.json         # also save the full schemas
 */
import { writeFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { MEKO_CLOUD_MCP } from "../src/lib/meko/client";
import { loadEnv } from "./load-env";

loadEnv();
const url = process.env.MEKO_MCP_URL || MEKO_CLOUD_MCP;
const transport = new StreamableHTTPClientTransport(new URL(url), {
  requestInit: { headers: { Authorization: `Bearer ${process.env.MEKO_API_KEY ?? ""}` } },
});
const client = new Client({ name: "kumbuka-tools", version: "0.1.0" });
await client.connect(transport);
const { tools } = await client.listTools();
console.log(`${tools.length} tools at ${url}`);
for (const t of tools.sort((a, b) => a.name.localeCompare(b.name))) {
  const s = t.inputSchema as { required?: string[] };
  console.log(`  ${t.name.padEnd(34)} requires: ${(s.required ?? []).join(", ") || "-"}`);
}
const i = process.argv.indexOf("--json");
if (i >= 0 && process.argv[i + 1]) writeFileSync(process.argv[i + 1], JSON.stringify(tools, null, 1));
await client.close();
