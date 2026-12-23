# Test 2b: the clearance fix (exploratory)

**Pre-registered, and exploratory.** This design, the code change, the scoring and the expected results below are
committed and pushed on 22 Dec 2026, before any scored run. All three runs will be published whatever they show, next to
Test 2's, which stay as they are.

It is exploratory because we designed the fix after reading Test 2's runs, and we test it on the same data with the
same model. It checks whether a fix does what we built it to do. It is not a second, independent test of Kumbuka.

## The question

Test 2 found that clearance does not stick. When the simulated analyst marks a genuine customer a false alarm, the
wallet reopens, but the shared risk signals from the wrongful case stay open for 72 hours. On the customer's next
ordinary payment or login, a sentinel escalates again on those signals. Counted the way this design counts it (below),
31 of the 36 genuine planted wallets the analyst cleared were held again across Test 2's three shared runs, and 31 of
39 were still held on day 28. Kumbuka learned what to block, but not who to let through.

Test 2b asks: if a clearance closes the case's signals and the team remembers the exception, do cleared customers
stay cleared, without letting crews through?

## The change (`--fix clearance`, shared mode only)

When the analyst clears a wallet as a false alarm, Kumbuka now does four things before reopening it
(`clearWallet` in `src/lib/engine/run.ts`):

1. **Closes the case's signals in the ledger.** Every risk signal on the wallet so far stops counting as open. The
   prefilter, the sentinels and the case agent no longer see them. Signals raised after the clearance count as before.
2. **Marks the case's memories closed in Meko.** Each signal memory and each of the case agent's decision memories
   on the wallet is rewritten with `memory_update` (by the agent that wrote it) to start with
   `[CLOSED <time>: the analyst cleared wallet <id> as a false alarm]`. The case agent leaves closed memories out of
   its evidence.
3. **Records the exception.** Any store, phone or mule number confirmed as attacker infrastructure that this customer
   had used before the clearance is recorded as this customer's own. The lookup no longer counts it on this wallet. It
   still counts on every other wallet.
4. **Remembers the clearance.** A clearance note goes into the wallet's case conversation in Meko. Every later
   candidate on the wallet carries the fact that the analyst cleared it, and when.

What does not change: the first hold (the fix only acts after a clearance), the lookup on every other wallet, the
review rule (one analyst review per wallet, plus a second only if a takeover begins later), the prompts, the model,
the data and isolated mode (which has no analyst reviews, so the fix cannot touch it).

Checked before this was written, with the free rule stand-ins (no model, no Meko; `runs-dev/`, not published):

- with the fix, 8 clearances and 17 of 17 memories marked closed;
- without the fix, the engine's output is identical to the code before the change (commit 76c013c), timings aside;
- the scorer still reproduces Test 2's published `summary.json` exactly.

## The runs

Three shared runs, `shared-t2b-1` to `shared-t2b-3`, written to `public/runs/adaptive-2b/`:

- same model (Claude Haiku 5.5), same data (`data/adaptive`, days 1–28) and ledger (PGlite) as Test 2;
- local open-source Meko 1.20261215.0, each run on its own new, empty pair of datapacks;
- compared with Test 2's three shared runs, rescored with the same code.

There are no isolated runs, because the fix cannot change them.

The spending limit is $0.75 for all three. If it is reached, the runs stop, and whatever finished is published,
labelled incomplete. They start no earlier than 01:00 on Wed 23 Dec 2026, with at least 3 GB of memory free on the
shared laptop.

## What is measured

`npx tsx scripts/score-adaptive.mts --test 2b` writes `public/runs/adaptive-2b/summary.json`.

**Primary: genuine customers held again after a clearance.** This counts the genuine planted wallets (G1–G13) that
Kumbuka stepped up or blocked at or after the minute the analyst cleared them, summed over three runs. A review runs
before the events of its minute, so a decision in that minute came after it. Test 2's own post-hoc check used "later
than" and counted 28. Counted this way, Test 2 had 31 of 36 cleared.

**Secondary: genuine planted wallets still held on day 28.** Test 2: 31 of 39.

**Guardrails:**

- adaptive attacks stopped before money left: at least 26 of 30 (Test 2: 27);
- no missed attack whose wallet the analyst had cleared, or on which the fix left out a lookup hit.

**Reported as they come, unchanged by design:**

- first holds of the touch customers (Test 2: 30 of 30) and of the look-alikes (Test 2: 6 of 9);
- other genuine wallets held;
- phase 1 stops;
- cost and Meko calls;
- memories marked closed;
- exceptions and lookup hits left out.

**Verdict, fixed now:**

| Outcome | Held again (Test 2: 31) | Guardrails |
| --- | --- | --- |
| The fix works | 15 or fewer (at most half) | both hold |
| It helps, but fewer than half the repeat holds went away | 16–23 | both hold |
| It does not work as built | 24 or more | both hold |
| It costs attacks | any | either fails |

## What we expect

- Held again after a clearance: **4–12 of about 36**, most likely about 8. Closing the signals removes the main
  trigger. But some genuine customers' next step looks like a takeover's next step even with no old signals. G2, for
  example, logs in on a new phone an hour after a SIM swap. The case agent will see the clearance, but may still act.
- Still held on day 28: 4–12 of 39, close to the number held again, since nothing reviews a wallet twice.
- Adaptive attacks stopped: 27 of 30 (26–28). In Test 2 no victim was cleared before its attack, so the fix should not
  reach any attack.
- First holds unchanged: touch customers 30 of 30; look-alikes 5–7 of 9.
- Cost about $0.40 (each Test 2 shared run cost $0.13). Every `memory_update` call succeeds.

## What this cannot show

- It is the same synthetic data, and the fix was designed after seeing it.
- The simulated analyst is always right, so every clearance is correct. The fix's real risk is that an analyst clears
  a real victim, whose signals then close and whose crew's ids become exceptions. This data never tests it.
- A crew that goes back to a wallet it was cleared on, with the same id, would pass the lookup there. This data has no
  such case.
- It cannot reduce the first wrongful hold. The touch customers are still blocked once.
- Three runs is a small sample, and the model is not deterministic.

## Changes before any scored run

- **23 Dec 2026, 03:05 EAT: new date.** The runs did not start on Wed 23 Dec. Another project was using the shared
  laptop, and free memory moved between about 0.4 and 2.8 GB. A free wiring check ran from 02:47 to 02:54. It used
  the stand-in rules instead of the model, so it is not a result and is not published, and none of its 420 Meko calls
  failed. By the time it finished it was past the 02:50 cutoff and under 1 GB was free. No scored run was started and
  nothing was spent. The three scored runs move to **Thu 24 Dec 2026, 15:00 to 17:30 Nairobi**, with the laptop to
  themselves; the second choice is Sun 27 Dec from 22:00. Nothing else above changes, including the rule of at least
  3 GB free before the runs start.
- **23 Dec 2026, 03:05 EAT: a correction to the run script.** The night script checked for 2 GB free before starting,
  not the 3 GB written above. It never let a scored run start, so no run was made under the lower figure. From now on
  the script checks for 3 GB before the first run, and still for 1.5 GB before each later one.
