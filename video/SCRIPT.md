# Demo video script (target 3:30, hard limit under 5:00)

Narrated with the local Kokoro voice `af_heart` (`npx hyperframes tts --text-file <line.txt> --voice af_heart -o <line.wav>`;
set `HYPERFRAMES_PYTHON` to the Python 3.12 install). Write each beat's line to its own file, generate the audio, then time
the screen recording to the audio.

Record after the real runs are published. Lines marked **FILL** take numbers from the results page. The case beats assume
the real shared run misses A1 and stops A2 by recalling it, as the design intends; if the real run tells a different
story, use the case the deck's slide 8 picks (the first attack stopped by recalling an earlier case).

| # | Time | Screen | Narration |
|---|------|--------|-----------|
| 1 | 0:00 | Results page hero | On a Wednesday morning, a dairy farmer in Nyeri loses her phone signal. In Nairobi, someone has just swapped her SIM. Twenty-eight minutes later, customer care resets her M-Pesa PIN. Within the hour, her wallet is empty. |
| 2 | 0:20 | Scroll to the four "How it works" cards | Every step looked harmless to the system that saw it. The SIM desk saw a lost phone. Care saw a customer who passed verification. The fraud only shows when you see all four channels, and remember the last time it happened. |
| 3 | 0:40 | Back to top, then the results table | This is Kumbuka, Swahili for "remember". Four agents watch the SIM, device, care and money channels, and share one memory in Meko. We ran the same fourteen days of synthetic wallet activity through them twice: once with each agent working alone, once with shared memory. |
| 4 | 1:05 | Results table, highlight the shared column | **FILL**: With shared memory, Kumbuka stopped __ of ten attacks before any money moved, and protected KES __, against __ of ten and KES __ for agents working alone. It blocked __ genuine customers. The whole run cost __ in model calls. |
| 5 | 1:30 | Attack strips, A1 row | The first attack got through. Nobody had seen this crew before. When the victim reported it, an analyst confirmed the case, and Kumbuka's learning agent wrote down what it saw: the dealer shop, the phone, the timing. |
| 6 | 1:50 | Open /cases/A1, scroll to "What Kumbuka learned" | That lesson was promoted to Meko's Collective Memory, and the shop and the phone went into the Postgres ledger every agent checks. |
| 7 | 2:05 | Open /cases/A2, the two outcome panels | The next day, the same crew hit a teacher in Eldoret. Same shop. This time Kumbuka acted at the first step, before the attacker ever reached the money. |
| 8 | 2:25 | Expand the first decision trace | Here is why. The ledger said the shop was confirmed attacker infrastructure. Meko search brought back the earlier case and the playbook rule. The case agent cited both, blocked the wallet, and saved an incident report an analyst can read in two minutes. |
| 9 | 2:55 | /memory: Collective Memory list, indicators table | Every confirmed case adds to what all the agents know. This is the memory after fourteen days: each lesson, where it came from, and the attacker infrastructure it put in the ledger. |
| 10 | 3:15 | /memory: Context Gaps panel | Meko also tells us where memory fell short. One attack used an eSIM swap our playbooks never mention, and the gap report shows it. **FILL**: check the report says this before keeping the line. |
| 11 | 3:30 | /method, the Meko table | Conversations, memory, learning, knowledge, artifacts, decision traces and Postgres, each with a job. The data is synthetic and the analyst is simulated, and we say so. |
| 12 | 3:45 | Results page hero | Kumbuka. Fraud agents that remember the attacker. Built by Rytrix, in Nairobi. |
