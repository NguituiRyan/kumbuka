/**
 * Full-page screenshots of the dashboard for the demo video, plus where each named section sits on the page.
 *
 *   npm run build && npm start                     # the production build, with the published runs
 *   npx tsx scripts/capture-screens.mts [http://localhost:3000] [out-dir]
 *
 * Writes <out-dir>/<page>.png (1920 px wide viewport at 2x) and <out-dir>/anchors.json: for each page its height and, for
 * each anchor, the box (CSS px) of the section that holds the anchor's heading text.
 */
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const out = process.argv[3] ?? "video/screens";
const browserPath =
  process.env.BROWSER_PATH ??
  ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) =>
    existsSync(p),
  );
if (!browserPath) throw new Error("No Edge or Chrome found: set BROWSER_PATH");

interface Shot {
  name: string;
  path: string;
  anchors: Record<string, string>; // anchor name -> visible text of a heading (or cell) inside the section
}

const SHOTS: Shot[] = [
  {
    name: "home",
    path: "/",
    anchors: {
      hero: "Fraud agents that",
      results: "Shared memory against agents",
      table: "css:main table",
      r1: "css:main table tbody tr:nth-child(1)",
      r2: "css:main table tbody tr:nth-child(2)",
      r3: "css:main table tbody tr:nth-child(3)",
      r5: "css:main table tbody tr:nth-child(5)",
      r7: "css:main table tbody tr:nth-child(7)",
      repeats: "css:main table:has(caption)",
      rall: "css:main table:has(caption) tbody tr:last-child",
      strips: "How far ahead of the money",
      lookalikes: "Eight look-alikes",
      how: "Four agents, one memory",
    },
  },
  {
    name: "case-a1",
    path: "/cases/A1",
    anchors: {
      top: "css:main h1",
      steps: "Step by step",
      s1: "css:main ol.divide-y > li:nth-child(1)",
      s2: "css:main ol.divide-y > li:nth-child(2)",
      s3: "css:main ol.divide-y > li:nth-child(3)",
      s5: "css:main ol.divide-y > li:nth-child(5)",
    },
  },
  {
    name: "case-a2",
    path: "/cases/A2",
    anchors: {
      top: "css:main h1",
      outcome: "css:main section.grid",
      shared: "css:main section.grid > :nth-child(1)",
      alone: "css:main section.grid > :nth-child(2)",
      steps: "Step by step",
      s1: "css:main ol.divide-y > li:nth-child(1)",
      s2: "css:main ol.divide-y > li:nth-child(2)",
      s5: "css:main ol.divide-y > li:nth-child(5)",
      trace: "Decision traces",
      trace1: "css:main details[open]",
      ledger: "Facts from the Postgres ledger",
      indicator: "css:main details[open] ul li:nth-child(2)",
      recalled: "What it recalled from Meko",
      evidence: "Evidence it cited",
      report: "Incident report saved",
      isolated: "Decisions · isolated agents",
    },
  },
  {
    name: "memory",
    path: "/memory",
    anchors: {
      collective: "Collective Memory, in the order",
      l1: "css:main div.space-y-3 > div:nth-child(1)",
      l2: "css:main div.space-y-3 > div:nth-child(2)",
      indicators: "Attacker infrastructure in the ledger",
      ind1: "css:main table tbody tr:nth-child(1)",
      calls: "Meko calls in this run",
      gaps: "Context gaps Meko found",
      gap1: "css:main section:last-of-type .grid > :nth-child(1)",
    },
  },
  {
    name: "adaptive",
    path: "/adaptive",
    anchors: {
      top: "css:main h1",
      setup: "How the crews dodge",
      verdict: "The pre-registered verdict",
      results: "Shared memory, agents alone, and the blocklist",
      rstop: "css:main table tbody tr:nth-child(1)",
      rreturn: "css:main table tbody tr:nth-child(3)",
      rnew: "css:main table tbody tr:nth-child(4)",
      rtouch: "css:main table tbody tr:nth-child(6)",
      rmimic: "css:main table tbody tr:nth-child(7)",
      grid: "Each run's first action",
      greturn: "css:main table:has(tbody ~ tbody) > tbody:nth-of-type(1)",
      gnew: "css:main table:has(tbody ~ tbody) > tbody:nth-of-type(2)",
      gtouch: "css:main table:has(tbody ~ tbody) > tbody:nth-of-type(3)",
      gmimic: "css:main table:has(tbody ~ tbody) > tbody:nth-of-type(4)",
    },
  },
  {
    name: "method",
    path: "/method",
    anchors: {
      meko: "Every part of Meko",
      mekotable: "css:main table",
      inside: "Inside Meko: the run",
      mtrace: "css:main figure:nth-of-type(1)",
      mknow: "css:main figure:nth-of-type(2)",
      limits: "Limits, plainly",
    },
  },
];

/** Runs in the page: for each anchor, the box (CSS px, page coordinates) of the section holding its text or selector. */
const MEASURE = `function (map) {
  function box(el) {
    var r = el.getBoundingClientRect();
    return { top: Math.round(r.top + window.scrollY), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
  }
  var out = {};
  var candidates = Array.prototype.slice.call(document.querySelectorAll("main h1, main h2, main h3, main h4, main summary, main th, main td, main p, main span"));
  Object.keys(map).forEach(function (name) {
    var text = map[name];
    if (text.indexOf("css:") === 0) {
      var hit = document.querySelector(text.slice(4));
      out[name] = hit ? box(hit) : null;
      return;
    }
    var t = text.toLowerCase();
    var el = candidates.find(function (c) { return (c.textContent || "").trim().toLowerCase().indexOf(t) === 0; })
      || candidates.find(function (c) { return (c.textContent || "").toLowerCase().indexOf(t) >= 0; });
    if (!el) { out[name] = null; return; }
    out[name] = box(el.closest("section, details, table, article") || el);
  });
  return out;
}`;

mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: browserPath,
  headless: true,
  defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 2 },
  args: ["--hide-scrollbars", "--force-color-profile=srgb"],
});
const result: Record<string, { url: string; height: number; anchors: Record<string, { top: number; left: number; width: number; height: number } | null> }> =
  {};
try {
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  for (const s of SHOTS) {
    const url = base + s.path;
    const res = await page.goto(url, { waitUntil: "networkidle0", timeout: 60_000 });
    if (!res?.ok()) throw new Error(`${url}: HTTP ${res?.status()}`);
    await page.evaluate(() => document.fonts.ready);
    // the header is sticky: make it static so a full-page shot doesn't repeat it
    await page.addStyleTag({ content: "header{position:static!important}" });
    // A string, not a function: tsx would inject helpers (__name) that don't exist in the page.
    const anchors = (await page.evaluate(`(${MEASURE})(${JSON.stringify(s.anchors)})`)) as Record<
      string,
      { top: number; left: number; width: number; height: number } | null
    >;
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.screenshot({ path: join(out, `${s.name}.png`) as `${string}.png`, fullPage: true });
    result[s.name] = { url, height, anchors };
    console.log(`${s.name}: ${height}px`, JSON.stringify(anchors));
  }
} finally {
  await browser.close();
}
writeFileSync(join(out, "anchors.json"), JSON.stringify(result, null, 2));
