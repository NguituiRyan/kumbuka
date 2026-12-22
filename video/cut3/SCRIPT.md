# Cut 3: script (storyline A, "One shop, four windows")

- **Length:** target 3:55 to 4:15. The hard limit is under 5:00.
- **Narration:** the local Kokoro voice `af_heart` (`npx hyperframes tts --text-file NN.txt --voice af_heart -o NN.wav`,
  with `HYPERFRAMES_PYTHON` set to Python 3.12). Each line is in `narration/NN.txt` and is spoken exactly as written,
  numbers in words.
- **Pace:** cut 2's lines ran at 2.69 words a second (566 words in 210.5 s, measured from its wav files). The script
  below is about 560 words, so about 3:30 of voice plus about 35 s of picture without voice.
- **Not done yet:** line 12b and the end line wait for the Test 2b result (runs from Wed 23 Dec 01:00). Their variants
  are written below, so whatever the result is, the line only needs its numbers filled in.

## Sources (every number in the film)

| Fact | Source |
|---|---|
| A1: SIM swapped at ST-114 (Nairobi dealer shop) Wed 2 Dec 10:05; PIN reset 10:33 (28 min); overdraft 10:44 (11 min later) | `data/dataset.json`, events of A1 |
| A2: same shop, Thu 3 Dec 21:10; the crew's phone DEV-7731 logs in 21:28 (18 min later); 264 km from Eldoret | `data/dataset.json`; `/cases/A2` |
| A2: agents alone hold for verification at risk 62; shared memory blocks at risk 92, recalling A1 | `public/runs/isolated-20261221T1827.json`, `shared-20261221T1827.json` |
| Test 1: both modes stopped 10 of 10 in all three runs each; returning crews blocked outright 10 of 18 (shared) vs 3 of 18 (alone) | the same runs plus `public/runs/repeats/` (cut 2 line 8) |
| Test 2: 10 adaptive attacks; alone 0 of 30, shared 27 of 30 over 3 runs; returning crews 24 of 24, all through the lookup; new crew N1 stopped in all 3 runs, N2 in none | `public/runs/adaptive/summary.json` |
| R1: back at ST-114 Tue 15 Dec 10:20, blocked at the swap (risk 90, 80, 88) | `shared-t2-1..3.json` |
| Touch customers blocked 30 of 30 (shared) | `summary.json` totals |
| G1: a Nairobi market trader; SIM replaced at ST-114 Fri 18 Dec 11:30 ("damaged SIM", ID and selfie); blocked (88, 90, 92); cleared 13:00; Sat 19 Dec 11:50 she pays KES 620 at a cyber café till and is held again (step-up 48; block 80; block 90) | `data/adaptive/dataset.json`; `shared-t2-1..3.json` |
| 31 of 36 cleared genuine customers held again (the corrected count; first published as 28) | `TEST-2B-DESIGN.md`; `/adaptive` |
| Test 2b: the fix, pre-registered in 841f7c2 | `TEST-2B-DESIGN.md`, `public/runs/adaptive-2b/summary.json` (after scoring) |

The film never says "Moi Avenue": the shop is synthetic, and the street is real. On screen it is "ST-114, dealer shop,
Nairobi".

## The lines

| # | Picture (detail in STORYBOARD.md) | Narration |
|---|---|---|
| 01 | 3D: a phone on a farm table at first light; its signal bars fall to "No service" (3 s of picture before the voice) | On a Wednesday morning in Nyeri, a dairy farmer's phone loses its signal. In Nairobi, at a dealer shop, someone has just swapped her SIM. |
| 02 | 3D: the camera rises over four booths, each lighting one step as it is named | Twenty-eight minutes later, customer care resets her mobile money PIN. Eleven minutes after that, the money starts to move. |
| 03 | 3D: inside each booth, one harmless fragment; the walls between them | Each system saw one harmless step. The SIM desk saw a lost phone. Care saw a caller who passed verification. The fraud only shows when you see every channel together, and remember the last time it happened. |
| 04 | 3D: the walls drop, four threads meet in the memory well; the title "Kumbuka" lands | This is Kumbuka, Swahili for remember. Four agents watch the SIM, device, care and money channels, and share one memory in Meko. |
| 05 | 3D: the case card with ST-114, the phone and the mule numbers sinks into the well | When the analyst confirms the case, a learning agent records the lesson: the shop, the crew's phone and its mule numbers go into shared memory. |
| 06 | Real `/cases/A2` on a lit monitor: the top, the two outcome panels, what it recalled, step 2 | The next evening, a teacher from Eldoret has his SIM replaced at the same shop, two hundred and sixty-four kilometres from home. Working alone, the agents hold his money until he verifies. With shared memory, Kumbuka recalls the confirmed case and blocks the wallet at once, at risk ninety-two. Eighteen minutes later, the crew's phone logs in. The money stays put. |
| 07 | 3D, a number lands: 18 returning-crew wallets as tokens, 10 lock against 3 | We ran the same fourteen days of synthetic activity three times each way. Both versions stopped all ten attacks every time: the playbooks alone are enough for these. What memory changed was how: ten of eighteen returning-crew attacks blocked outright, against three working alone. |
| 08 | Real Meko UI (`/method`, Inside Meko) on the monitor: a conversation, its decision trace, Collective Memory | And it all lives in Meko. Each wallet is a conversation with a decision trace: the search, the memories the agent saw, and its reasoning. Confirmed lessons sit in Collective Memory, beside the playbooks. |
| 09 | 3D: the booths again; the attack path now weaves between the playbook tripwires without touching one | Then we asked what happens when crews learn the rules. Before running anything, we committed a second test: ten new attacks, each built to slip past every playbook trigger. |
| 10 | 3D tally, then the real `/adaptive` results table and the returning-crews grid; R1 at ST-114 | Working alone, the agents stopped none of them. With shared memory, Kumbuka stopped twenty-seven of thirty across three runs. Every returning crew was caught by a shop, phone or number learned from earlier cases. One came back to the very same shop, and was blocked at the swap. Of two crews that reused nothing, one was caught every run; the other got through. |
| 11 | 3D: a genuine customer at ST-114; the lookup fires on her too; the analyst's clear; the next-day till payment and the second hold | But a blocklist cuts both ways: every genuine customer who used a crew's shop or phone was blocked, thirty of thirty. One is a market trader who replaced a damaged SIM at that same shop. The analyst cleared her. The next morning she paid six hundred and twenty shillings at a cyber café, and was held again. Across three runs, thirty-one of thirty-six customers the analyst cleared were held again. |
| 12 | 3D: in the well, her case's memories are stamped CLOSED, and the shop is tagged hers, for her wallet only | So we wrote a fix, and committed its test before running it. When the analyst clears a wallet, Kumbuka now closes that case's signals, marks its memories closed in Meko, and records the shop as hers, for her wallet only. |
| 12b | Real `/adaptive#test-2b`: the verdict and Test 2 against Test 2b; the trader's next payment | One variant below, chosen by the pre-registered outcome. |
| 13 | Real `/method` limits on the monitor, the camera pulling back to the whole set | The data is synthetic, the analyst is simulated and always right, and we designed the crews ourselves, knowing the playbooks. Every run, every pre-registration and the code are public. |
| 14 | End card: the four threads tie into the Kumbuka mark | One variant below. |

### 12b, by the pre-registered outcome (`summary.json` → `outcome`)

The outcome thresholds come from `TEST-2B-DESIGN.md`:

| Outcome | Re-holds after a clearance | Guardrail |
|---|---|---|
| works | ≤15 | met: at least 26 of 30 attacks stopped, and no missed attack traced to the fix |
| partly | 16 to 23 | met |
| does not work | ≥24 | met |
| costs attacks | any | failed |

Fill `{N} of {M}` (re-holds of cleared customers) and `{S}` (attacks stopped). `{trader}` is G1's next payment over the
three runs.

- **works:** Three runs later, cleared customers held again fell from thirty-one of thirty-six to {N} of {M}, and Kumbuka
  still stopped {S} of thirty attacks. {trader} It is exploratory: we designed it after seeing Test 2, on the same data.
- **partly:** Three runs later, cleared customers held again fell from thirty-one of thirty-six to {N} of {M}. Better, not
  fixed: {the main remaining cause, from the runs}. It is exploratory, on the same data.
- **does not work:** Three runs later, {N} of {M} cleared customers were still held again. As built, the fix does not
  work: {the main cause, from the runs}. We publish it anyway.
- **costs attacks:** It cut repeat holds to {N} of {M}, but {X} more attacks got through, so by our own rule it fails. We
  publish it anyway.
- **{trader}**, by how many of the three runs let G1's KES 620 payment through:
  - all three: "The trader's next payment went through."
  - one or two: "The trader's next payment went through in {k} of three runs."
  - none: "The trader was still held."

### 14, end line

- **If 12b is "works":** Kumbuka. Fraud agents that remember the attacker, and the customer they cleared. Built by
  Rytrix, in Nairobi.
- **Any other outcome:** Kumbuka. Fraud agents that remember the attacker. Built by Rytrix, in Nairobi.

## On-screen text (never the spoken sentence word for word)

| # | Text |
|---|---|
| 01 | Nyeri · Wed 2 Dec · 10:05 |
| 02 | 10:05 SIM swap · 10:33 PIN reset · 10:44 overdraft drawn |
| 03 | Each booth's fragment, in the dashboard's own wording: "lost phone", "verification passed 3/3", "overdraft KES 15,000" |
| 05 | ST-114 · dealer shop, Nairobi · DEV-7731 · mule numbers |
| 07 | 10 / 18 against 3 / 18 |
| 10 | 0 / 30 against 27 / 30 |
| 11 | 30 / 30; 31 / 36 |
| 12b | The real verdict sentence |

A small "Synthetic data · simulated analyst" line sits in the lower third of every 3D scene that shows a customer.

## Captions

`.srt` from the final narration's word timings, with lines of at most 42 characters and two lines per caption. On-screen
numbers are spelled the way the screen shows them (27 of 30), not the way the voice says them.
