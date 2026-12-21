# Demo video script (about 3:05, hard limit under 5:00)

Narrated with the local Kokoro voice `af_heart` (`npx hyperframes tts --text-file <line.txt> --voice af_heart -o <line.wav>`;
set `HYPERFRAMES_PYTHON` to the Python 3.12 install). Each beat's line is in `video/narration/NN.txt`, its audio in
`NN.wav` (line 12, Inside Meko, plays between 9 and 10). The film itself is the HyperFrames project in `video/demo`
(`node build.mjs` builds the scenes from `beats.json`, the dashboard screenshots in `video/screens` and the narration
lengths).

Every number is from the published runs (`public/runs/shared-20261221T1827.json`, `isolated-20261221T1827.json`) and
their two repeats each (`public/runs/repeats/`): Claude Haiku 5.5 against open-source Meko, 21 Dec 2026. Both modes
stopped all ten attacks in every run, so the case beats follow A2, where the difference is what the agents knew: the
agents alone held it for verification (risk 62), the shared run blocked it at the first step by recalling attack 1
(risk 92). Narration alone runs 3:48.

| # | Screen | Narration |
|---|--------|-----------|
| 1 | /cases/A1, the steps | On a Wednesday morning, a dairy farmer in Nyeri loses her phone signal. In Nairobi, someone has just swapped her SIM. Twenty-eight minutes later, customer care resets her mobile money PIN. Eleven minutes after that, the attacker starts moving her money. |
| 2 | /cases/A1, the steps | Every step looked harmless to the system that saw it. The SIM desk saw a lost phone. Care saw a caller who passed verification. The fraud only shows when you see all four channels together, and remember the last time it happened. |
| 3 | Home hero, then the results | This is Kumbuka, Swahili for remember. Four agents watch the SIM, device, care and money channels, and share one memory in Meko. We ran the same fourteen days of synthetic wallet activity through them in two ways: once with each agent working alone, and once with shared memory. |
| 4 | Results table and the repeats | We ran both versions three times. In every run, both stopped all ten attacks before any money moved: the playbooks alone are enough to catch these ten. What shared memory changes is what the agents know when they act. |
| 5 | /cases/A2, the top and step 1 | Take attack two. The next evening, a primary school teacher from Eldoret has his SIM replaced at the same Nairobi dealer shop, two hundred and sixty-four kilometres from home. |
| 6 | /cases/A2, the two outcome panels | Working alone, the SIM agent sees a risky swap that matches the playbook, and holds money-out until he verifies in person. That is the right call, but the agent has no idea who it is dealing with. |
| 7 | /cases/A2, the ledger facts, what it recalled, then step 2 | With shared memory, the case agent blocks the wallet outright, at risk ninety-two. The ledger lists the shop as attacker infrastructure, learned from attack one, and Meko brings back that confirmed case, with the crew's phone and mule numbers. Eighteen minutes later, that same phone logs in. The money stays put. |
| 8 | /memory, Collective Memory | Every confirmed case adds to what all the agents know. Eighteen of the shared run's twenty-one decisions drew on an earlier case. Across three runs, Kumbuka blocked ten of eighteen returning-crew attacks outright. Working alone, the agents blocked three. |
| 9 | /memory, Context Gaps | Meko also shows where memory fell short: two weak searches, both on the very first attack, when there was nothing yet to remember. |
| 10 | /method, Inside Meko (Meko's own UI) | And none of this lives only in our dashboard. In Meko itself, each wallet is a conversation with a decision trace: the search, the memories the agent saw, and its reasoning. The confirmed lessons sit in Collective Memory, next to the playbooks. |
| 11 | /method, the Meko table and the limits | Conversations, memory, learning, knowledge, artifacts, decision traces and Postgres: each one has a job. The data is synthetic and the analyst is simulated. On this test the playbooks alone also catch every attack, and shared memory asked more genuine customers to verify. We say so. |
| 12 | Home hero, end card | Kumbuka. Fraud agents that remember the attacker. Built by Rytrix, in Nairobi. |
