import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Image from "next/image";
import { Panel, SectionTitle, TextLink } from "@/components/ui";
import { answerKey, dataset } from "@/lib/runs";

export const metadata: Metadata = { title: "Method" };

const MEKO_USE: [string, string, string][] = [
  [
    "Conversations",
    "Each open case is a Meko conversation. Every case-agent decision is a turn with its reasoning and plan, so the conversation is the case file.",
    "conversation_create, conversation_add_message",
  ],
  [
    "Memory",
    "Sentinels write what they notice (a SIM swap out of town, a care call that failed verification) to shared memory, so the other channels see it.",
    "memory_add, context_search",
  ],
  [
    "Learning",
    "After review, the learning agent writes the confirmed pattern and promotes it to Collective Memory, where the case agent's searches find it. Meko's Context Gaps lists the searches that came back thin. After the run the analyst asks each one again and teaches Meko the answer to any still open about a wallet it has confirmed.",
    "memory_promote, Context Gaps (selflearning_shortfalls on Cloud; /questions and /questions/teach on open-source Meko)",
  ],
  [
    "Knowledge",
    "Four fraud playbooks sit in the patterns datapack's knowledge base and come back through the same search as the memories.",
    "knowledgebase_upload_document, context_search",
  ],
  [
    "Artifacts",
    "Every step-up or block writes an incident report an analyst can read in two minutes.",
    "artifact_put",
  ],
  [
    "Decision tracing",
    "The decision, its risk score, the evidence it cited and the plan are logged to the conversation, where Meko shows them as a decision trace with the search behind them. The token cost of every model call is kept in the run file (and in Meko on Cloud).",
    "conversation_add_message (reasoning, plan), track_token_usage (Cloud)",
  ],
  [
    "Postgres in the context",
    "Events, wallet profiles, open risk signals and confirmed attacker infrastructure live in Postgres. Agents query it with SQL and get facts, then ask Meko for meaning. On Meko Cloud this is the datapack's own Postgres (AMP); without it, PGlite runs the same SQL in-process.",
    "SQL: subscribers, events, risk_signals, indicators, wallet_state",
  ],
  [
    "Sharing context",
    "The four sentinels and the learning agent write to two shared datapacks (signals while a case is open, patterns once it is confirmed) and the case agent reads them. The isolated baseline is the four sentinels alone, each with its own signals and the playbooks.",
    "kumbuka-signals, kumbuka-patterns",
  ],
];

export default function MethodPage() {
  const ds = dataset();
  const cases = answerKey().cases;
  const attacks = cases.filter((c) => c.kind === "attack").length;
  return (
    <div className="space-y-16">
      <SectionTitle kicker="Method" title="How the test works, and what it doesn't prove">
        One question: when fraud agents share memory and learn from confirmed cases, do they stop cross-channel attacks earlier,
        without blocking more genuine customers?
      </SectionTitle>

      <section className="grid gap-3 md:grid-cols-3">
        <Panel className="p-5">
          <h3 className="font-medium">The data</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            A synthetic mobile-money network: {ds.subscribers.length} wallets, {ds.events.length.toLocaleString()} events over 14
            days in December 2026 (seed {ds.seed}), across SIM, device, customer-care and money channels. Names, numbers, stores
            and paybills are invented; phone numbers are masked.
          </p>
        </Panel>
        <Panel className="p-5">
          <h3 className="font-medium">The answer key</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {attacks} planted attacks by crews that reuse SIM-swap stores, phones and mule numbers, so a lesson from one case
            can stop the next. One uses an eSIM swap the playbooks never mention; one waits 20 hours between steps. Eight genuine
            customers look like attacks. The agents never see the key.
          </p>
        </Panel>
        <Panel className="p-5">
          <h3 className="font-medium">The two runs</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Same events in time order, same model (Claude Haiku 5.5), same four sentinels and the same SQL pre-filter.{" "}
            <em>Isolated</em>: each sentinel decides alone, with the playbooks pasted into its prompt and no memory.{" "}
            <em>Shared</em>: sentinels write their signals to Meko and to the Postgres ledger, a case agent decides with Meko
            search, and confirmed cases are learned.
          </p>
        </Panel>
      </section>

      <section>
        <h2 className="mb-1 text-xl font-semibold">Every part of Meko&apos;s context, used for a reason</h2>
        <p className="mb-4 text-sm text-muted">What each piece does in Kumbuka, and the Meko tools behind it.</p>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b border-line bg-panel text-xs text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Part</th>
                <th className="px-4 py-2.5 font-medium">How Kumbuka uses it</th>
                <th className="px-4 py-2.5 font-medium">Meko tools / tables</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {MEKO_USE.map(([part, how, tools]) => (
                <tr key={part} className="bg-panel/40 align-top">
                  <td className="px-4 py-3 font-medium">{part}</td>
                  <td className="px-4 py-3 text-muted">{how}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-faint">{tools}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <InsideMeko />

      <section className="grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-xl font-semibold">The loop, one event at a time</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted">
            <li>An event enters the Postgres ledger. Nothing later than it exists yet, so no agent can see the future.</li>
            <li>If the wallet is already blocked or on step-up, a money movement is stopped there.</li>
            <li>A cheap SQL pre-filter decides whether the channel&apos;s sentinel needs to look (a new device, a SIM swap away from home, a first payment to a new number after another channel raised a signal).</li>
            <li>The sentinel reads ledger facts, scores the event and, in the shared run, writes a signal to Meko.</li>
            <li>When signals add up, the case agent searches Meko for signals about the wallet (the search is not filtered by wallet), confirmed patterns and playbook rules, then allows, asks for step-up, or blocks, citing its evidence.</li>
            <li>90 minutes after a step-up or block, a simulated analyst confirms or clears it. A victim whose money left reports it after two hours.</li>
            <li>The learning agent writes the pattern, promotes it to Collective Memory and adds the attacker&apos;s store, device and numbers to the ledger.</li>
          </ol>
        </div>
        <div>
          <h2 className="mb-3 text-xl font-semibold">How it is scored</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
            <li>
              <strong className="font-medium text-text">Stopped before loss</strong>: Kumbuka stepped up or blocked the wallet before the
              attacker&apos;s first money movement or credit draw.
            </li>
            <li>
              <strong className="font-medium text-text">Steps ahead</strong>: how many attack steps before that first loss it acted.
            </li>
            <li>
              <strong className="font-medium text-text">Money protected</strong>: attacker payments that were stopped, in KES.
            </li>
            <li>
              <strong className="font-medium text-text">Genuine customers blocked</strong>: wallets that were never attacked but ended up
              blocked. Friction counts against the system.
            </li>
          </ul>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Limits, plainly</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
          <li>The data is synthetic. The attack shapes follow public descriptions of SIM-swap fraud, but no real operator data was used.</li>
          <li>The analyst is simulated from the answer key. In production a person confirms the case; the loop after that is the same.</li>
          <li>
            On this test the playbooks alone are enough: the agents working alone also stopped all ten attacks in every run.
            Shared memory&apos;s gain is in how they act on a returning crew (blocked outright, citing the earlier case), not in
            attacks stopped. <TextLink href="/adaptive">Test 2</TextLink> asks what happens when the crews dodge the playbooks;
            it has its own limits: we designed those crews knowing the playbooks and what the engine looks up, exact reuse is
            what a hand-kept blocklist catches too, and Kumbuka learns what to block, not who to let through.
          </li>
          <li>
            Shared memory troubled more genuine customers: across three runs it blocked 2 and asked 4 to verify, where the
            agents alone blocked 3 and asked none. Shared memory flagged B1, who really had lost his phone, in every run; the
            agents alone never did. Both flagged one ordinary wallet (SUB-091) in every run: alone they blocked it, with shared
            memory they asked it to verify.
          </li>
          <li>Ten attacks is a demonstration, not a statistically powered evaluation. Model output varies from run to run.</li>
          <li>A real deployment needs live feeds from the operator&apos;s SIM, device, care and payment systems, and the right to act on them.</li>
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Run it yourself</h2>
        <Panel className="p-4">
          <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-muted">{`npm install
npx tsx scripts/generate-data.mts        # same seed, same events
cp .env.example .env                       # add MEKO_API_KEY and ANTHROPIC_API_KEY
npx tsx scripts/setup-meko.mts            # two datapacks + playbooks
npx tsx scripts/run.mts --mode isolated
npx tsx scripts/run.mts --mode shared
npm run dev

# no Meko account? run open-source Meko (curl -fsSL https://mekodata.ai/install.sh | sh)
# and pass --env .env.meko-local with MEKO_MCP_URL=http://127.0.0.1:7777/mcp`}</pre>
        </Panel>
        <p className="mt-2 text-sm text-muted">
          Full steps are in the README. <TextLink href="/cases">Browse the cases</TextLink>
        </p>
      </section>
    </div>
  );
}

interface MekoShots {
  run: string;
  story: { decision: string; subscriber: string };
  shots: { name: string; title: string; caption: string; width: number; height: number }[];
}

/** Screenshots of Meko's own web UI after the published shared run (scripts/capture-meko.mts). */
function InsideMeko() {
  const file = path.join(process.cwd(), "public", "meko", "shots.json");
  if (!fs.existsSync(file)) return null;
  const m = JSON.parse(fs.readFileSync(file, "utf8")) as MekoShots;
  return (
    <section id="inside-meko">
      <h2 className="mb-1 text-xl font-semibold">Inside Meko: the run as Meko recorded it</h2>
      <p className="mb-4 text-sm text-muted">
        Screenshots of Meko&apos;s own web UI after the published shared run ({m.run}), taken from the open-source Meko it ran
        on. Nothing here comes from Kumbuka&apos;s dashboard. Select an image to open it full size.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {m.shots.map((s, i) => (
          <figure key={s.name} className={`overflow-hidden rounded-xl border border-line bg-panel ${i === 0 ? "md:col-span-2" : ""}`}>
            <a
              href={`/meko/${s.name}.png`}
              target="_blank"
              rel="noopener"
              className={`block overflow-hidden ${i === 0 ? "max-h-[34rem]" : "max-h-[22rem]"}`}
            >
              <Image
                src={`/meko/${s.name}.png`}
                alt={`Meko web UI: ${s.title}`}
                width={s.width}
                height={s.height}
                sizes={i === 0 ? "(min-width: 768px) 70rem, 100vw" : "(min-width: 768px) 35rem, 100vw"}
                className="h-auto w-full"
              />
            </a>
            <figcaption className="border-t border-line p-3 text-sm">
              <span className="font-medium text-text">{s.title}.</span> <span className="text-muted">{s.caption}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
