/**
 * Loads `.env`, then `.env.local` (Next.js's convention, where the model key lives), then an optional profile file over it (`--env <file>`), e.g. `.env.meko-local` for the
 * open-source Meko running on this machine. Both are git-ignored. Values in the profile win.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

export function envFileArg(argv = process.argv): string | undefined {
  const i = argv.indexOf("--env");
  if (i >= 0) return argv[i + 1];
  const eq = argv.find((a) => a.startsWith("--env="));
  return eq?.slice("--env=".length);
}

export function loadEnv(profile = envFileArg()) {
  if (existsSync(".env")) process.loadEnvFile(".env");
  if (existsSync(".env.local")) Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8")));
  if (!profile) return;
  if (!existsSync(profile)) throw new Error(`env file not found: ${profile}`);
  Object.assign(process.env, parseEnv(readFileSync(profile, "utf8")));
}
