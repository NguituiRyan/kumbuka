/**
 * Prints the /deck page to a PDF, one 16:9 slide per page, with headless Microsoft Edge (or Chrome).
 *   npm run build && npm run start      (or npm run dev)
 *   npm run deck:pdf -- http://localhost:3000/deck
 * Writes deck/kumbuka-deck.pdf.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const url = process.argv[2] ?? "http://localhost:3000/deck";
const out = path.resolve("deck", "kumbuka-deck.pdf");
fs.mkdirSync(path.dirname(out), { recursive: true });

const candidates = [
  process.env.BROWSER_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean) as string[];
const browser = candidates.find((p) => fs.existsSync(p));
if (!browser) throw new Error("No Edge or Chrome found; set BROWSER_PATH");

execFileSync(browser, [
  "--headless=new",
  "--disable-gpu",
  "--no-pdf-header-footer",
  "--virtual-time-budget=8000",
  `--print-to-pdf=${out}`,
  url,
], { stdio: "inherit" });
console.log(`Deck written to ${out}`);
