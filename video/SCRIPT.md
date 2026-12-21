# Demo video script (about 3:30, hard limit under 5:00)

Narrated with the local Kokoro voice `af_heart` (`npx hyperframes tts --text-file <line.txt> --voice af_heart -o <line.wav>`;
set `HYPERFRAMES_PYTHON` to the Python 3.12 install). Each beat's line is in `video/narration/NN.txt`, its audio in
`NN.wav`. The film itself is the HyperFrames project in `video/demo` (`node build.mjs` builds the scenes from
`beats.json`, the dashboard screenshots in `video/screens` and the narration lengths).

Every number is from the published runs (`public/runs/shared-20261221T1736.json`, `isolated-20261221T1734.json`):
Claude Haiku 5.5 against open-source Meko, 21 Dec 2026. The case beats follow A6, the attack where shared memory made the
difference: the isolated agents lost KES 31,000 on it; the shared run blocked it at the first step by recalling A1 and A2.

| # | Screen | Narration |
|---|--------|-----------|
| 1 | /cases/A1, the steps | On a Wednesday morning, a dairy farmer in Nyeri loses her phone signal. In Nairobi, someone has just swapped her SIM. Twenty-eight minutes later, customer care resets her mobile money PIN. Eleven minutes after that, the attacker starts moving her money. |
| 2 | Home, "How it works" cards | Every step looked harmless to the system that saw it. The SIM desk saw a lost phone. Care saw a caller who passed verification. The fraud only shows when you see all four channels together, and remember the last time it happened. |
| 3 | Home hero, then the results | This is Kumbuka, Swahili for remember. Four agents watch the SIM, device, care and money channels, and share one memory in Meko. We ran the same fourteen days of synthetic wallet activity through them twice: once with each agent working alone, and once with shared memory. |
| 4 | Results table | With shared memory, Kumbuka stopped all ten attacks before any money moved, and blocked no genuine customers. Working alone, the same agents stopped nine, lost thirty-one thousand shillings, and blocked one genuine customer. The whole shared run cost six US cents in model calls. |
| 5 | /cases/A6, the two outcome panels | The difference is attack six. On the eighth of December, the same crew came back to the same Nairobi dealer shop for a third time, to take over the wallet of a county officer from Nakuru. |
| 6 | /cases/A6, the isolated column | Working alone, each agent saw one harmless step. The SIM agent let the swap through. The money agent allowed a thirty-one thousand shilling bank transfer, because nothing in its own channel looked wrong. By the time it acted, the money was gone. |
| 7 | /cases/A6, the decision trace | With shared memory, Kumbuka blocked the wallet at the SIM swap, thirty-seven minutes before that transfer. Here is why. The ledger already listed the shop as attacker infrastructure, learned from attack one. Meko search brought back the earlier cases and the playbook rule. The case agent cited both, and saved an incident report for the analyst. |
| 8 | /memory, Collective Memory | Every confirmed case adds to what all the agents know. After fourteen days, Collective Memory holds ten confirmed attacks and two false alarms, and the ledger holds the shops, phones and numbers the crews used. Nineteen of the shared run's twenty-two decisions drew on an earlier case. |
| 9 | /memory, Context Gaps | Meko also reports where memory fell short. Two of its forty-four searches found only weak matches, both on the very first attack, when there was nothing yet to remember. |
| 10 | /method, the Meko table | Conversations, memory, learning, knowledge, artifacts, decision traces and Postgres: each one has a job. The data is synthetic and the analyst is simulated, and we say so. |
| 11 | Home hero, end card | Kumbuka. Fraud agents that remember the attacker. Built by Rytrix, in Nairobi. |
