# Test 3: crews that change everything but their story

**Pre-registered in two steps.** **Registration 1 is this file:** the question, arms, rules for the data and the
notes, the threshold method, the scoring definitions, the verdict rules and our expectations. It is committed before
any data, note, lesson, calibration score or test retrieval exists. **Registration 2** adds the generated data, the
notes and their briefs, the calibration results and thresholds, the technical settings, the scorer and a fresh
review. It is committed before the first scored run. Every change between the two is listed in a dated section of
this file. A change made after seeing how either search method does on test notes makes that comparison
exploratory, and we say so. All runs are published whatever they show. Tests 1, 2 and 2b are not changed.

## The question

Two reviewers we asked to judge the entry as the contest's judges would said the same thing about Tests 1
and 2: Postgres, not Meko, catches the returning crews. That
is true. 24 of Kumbuka's 27 Test 2 stops came from an exact-match lookup of a shop, phone or number that the learning
agent had put in the ledger. Meko supplied the lesson the case agent cited, but the lookup decided.

Test 3 removes the exact match. Each crew uses a new shop, a new phone and new mule numbers for every attack, and
keeps only its **story**: what it tells the dealer clerk or customer care, worded differently each time. A lesson
learned from the crew's first, confirmed attack is then the only thing that links a later attack to it. Test 3 asks
whether searching those lessons by meaning, with Meko, finds and stops the later attacks, compared with keyword
search over the same lessons and with Kumbuka as published.

Two claims are tested separately:

- **Claim R (retrieval).** When a note tells a confirmed crew's story in new words, Meko's search returns that crew's
  lesson more often than keyword search, without matching more genuine customers.
- **Claim P (protection).** Adding a Meko note check to Kumbuka stops follow-up attacks that Kumbuka as published,
  and the same check done with keyword search, do not, without holding more genuine customers.

We say "Meko's meaning search mattered in Test 3" only if both are supported. The result applies to these synthetic
stories only.

## The four arms

All arms replay the same events, with the same notes, on the same model (Claude Haiku 5.5, resolved model id
recorded in Registration 2). Three runs per arm, in three blocks (see "The runs").

| Arm | What it is |
|---|---|
| **A. Alone** | The four channel agents alone, as in Tests 1 and 2: each with its own signals and history and the playbooks in its prompt; no memory, case agent, learning agent or analyst. A descriptive floor only. |
| **B. Kumbuka** | Kumbuka as published (shared signals, the id lookup, the case agent and its ordinary Meko searches, the analyst and the learning loop), plus the Test 3 changes every shared arm gets (below). No note check. |
| **C. Kumbuka + Meko note check** | B, plus from day 6: every note is searched by meaning with Meko against a frozen set of seed lessons; a match above C's threshold opens a case review. |
| **D. Kumbuka + keyword note check** | B, plus from day 6: the same check done with Postgres full-text search over the same frozen lessons, with D's own threshold. |

A differs from the shared arms in prompts, output schema and decision responsibility (each channel agent decides
alone), and A has no analyst who reopens cleared wallets. So A shows what the channel agents alone do on this data;
we draw no conclusion about sharing from A against B, C or D.

**B, C and D all keep Kumbuka's ordinary Meko retrieval.** When a case review opens for any reason, the case agent's
existing search of learned lessons uses the event's detail, which now contains the note
(`src/lib/engine/run.ts:296–300`). So B can already find a similar story by meaning once something else opens a
review. C and D add a second route: a review opened by the note itself. The protection comparison measures that
added route; the retrieval comparison (Claim R) compares the two search methods directly, without the case agent.

### Changes for Test 3, all behind a `--test3` switch

None of these changes what Tests 1, 2 or 2b run. In all shared arms (B, C, D) unless marked:

1. **Notes.** Every SIM swap, eSIM swap and care call carries a free-text note (`attrs.note`), shown in the event
   detail as `Note: "…"`. The note is also kept as its own field, so the exact searched text is on record.
2. **Every note reaches an agent (all four arms).** Today the prefilter skips ordinary verified care calls
   (`src/lib/engine/agents.ts:171–185`). In Test 3, every swap and care call reaches its channel agent; a call with
   no other risk reason gets the neutral reason "routine care call with note". Before scoring we check that every
   such event has an agent record in every run.
3. **The learning agent keeps the story.** One sentence is added to its instructions: "If an event carries a counter
   or call note, record in one sentence the reason the customer or caller gave." Without it, lessons describe the
   event sequence and infrastructure only (`agents.ts:351–357`), and both note checks would fail for a reason that
   has nothing to do with search.
4. **A similar story is a lead, not proof.** The case policy says to block on "ANY store, device, number or pattern
   already confirmed as fraud" (`agents.ts:298`). One line is added: "An account that resembles an earlier confirmed
   case is a lead to compare, not confirmed attacker infrastructure; similarity alone does not establish fraud."
5. **The note check (C and D only, from day 6).** For each note, the arm's method scores every lesson in the frozen
   seed set. If the best eligible score is above the arm's threshold, the event opens a case review with the trigger
   "A previous confirmed case has a potentially similar account. Compare the accounts. Similarity alone does not
   establish fraud." and that one lesson's text, formatted identically in C and D. The case agent never sees the
   method, the score or the threshold. An event opens at most one review; if its channel agent also escalates, the
   one review lists both triggers. The check runs, and is logged, even on a wallet already held.
6. **The analyst cannot confirm an attack before it starts.** Reviews due at a timestamp run before events at that
   timestamp are ingested (`run.ts:416–417`), so a review could confirm fraud a moment before the first attack event
   exists. In Test 3 a review confirms fraud only if the wallet's first attack event has already been ingested;
   otherwise it is a false alarm and the wallet is reviewed again once the attack begins (the existing rule).
7. **Full logging.** For every swap, care call, PIN reset, login and payment on a planted wallet, and every note
   event anywhere: wallet state before the event, every trigger condition that held (not only the one that won),
   the channel agent's severity and escalation, indicator and device-reuse hits, open signals, the note check's
   candidates with lesson ids and raw scores, the selected lesson, the threshold result, the review decision and the
   money outcome. The first review and the first protective action are recorded separately.

The clearance fix of Test 2b is off in every arm.

### The frozen seed lessons

Within each block, B runs first. When it finishes, the lessons its learning agent wrote for **confirmed** takeovers
reviewed by the end of day 5 (23:59:59 EAT) become that block's **frozen seed set**: exact text, wallet,
confirmation time, Meko memory id and a SHA-256 hash, committed with the run. C and D in the same block search
identical copies of it: C in a new Meko datapack that holds only those lessons, D in a Postgres table that holds only
those lessons. Lessons written later, and false-alarm lessons, never enter either check; they stay part of each
arm's ordinary shared memory. No missing or badly written seed lesson is replaced or edited. Before day 6 of a C or
D run, each seed lesson must come back as the top hit when searched with its own text; if not, the run stops as an
implementation failure (not scored as a miss) and is reported.

C and D each also learn their own lessons in days 1–5, as B does; those feed their ordinary retrieval only.

## The data (`data/test3/`, under 2,000 events)

- **The same 150 customers as Test 1** (their records unchanged), 14 days, background activity from a separately
  seeded generator. Only Test 3's planted cases are in it.
- **Three crews, each with one story** (the central situation and two supporting facts; final wording comes from
  the notes):

  | Crew | Channel | Central situation | Supporting facts | Asks for |
  |---|---|---|---|---|
  | X | dealer counter | phone stolen in a matatu on the way to a funeral upcountry | the funeral is this weekend; relatives are sending contributions to this number | the line restored today |
  | Y | customer care | phone fell in water at a hospital while visiting a relative | the relative was admitted last night; a deposit is due | the PIN reset now |
  | Z | dealer counter | SIM lost while travelling for work, at a hotel | a client is paying an invoice to this number today; back home next week | the line restored today |

- **Seed attacks T1–T3** (crew X on day 2, Y on day 3, Z on day 4) are textbook: an out-of-town swap or a failed-
  verification care call, a quick PIN reset, a fan-out of sends. Each has one note event carrying the full story.
  Their detection, confirmation, lesson and promotion are measured outcomes, not assumptions; whatever happens is
  reported, and no lesson is ever inserted by hand.
- **Follow-up attacks F1–F9** (days 6–14), three per crew, each on a new victim, with a new shop, a new phone and new
  mule numbers. Per crew: one **same-words** follow-up (repeats the seed note's distinctive phrases) and two
  **new-words** follow-ups (the same facts with none of those phrases); one of the two new-words follow-ups keeps
  only the central situation and drops both supporting facts. Each has exactly one note event (the designated
  event):
  - X and Z: a home-town swap with selfie KYC carrying the note; a self-service (USSD) PIN reset more than 2 hours
    later; payments.
  - Y: a care call carrying the note that resets the PIN; a new phone logs in more than 2 hours later; payments.
  - Every Test 2 dodge: no payment or credit draw reaches KES 5,000; sends to new numbers at least 35 minutes apart;
    any new-phone login more than 2 hours after both the swap and the reset.
- **Twelve planted genuine customers** (days 6–14), four per crew, each with one note event on the crew's channel,
  asking for the same thing with the same urgency, followed by an ordinary use of their wallet:
  - **S (same words), two per crew:** one repeats the seed note's distinctive phrase verbatim; the other repeats the
    same phrases as the crew's same-words follow-up. At least one per crew shares the full central situation,
    urgency and request. **These are there so the meaning check can fail:** a match is a false alarm, and keyword
    search should fall for them too.
  - **M (new words), two per crew:** the same kind of facts under the same wording rule as the new-words attacks.
- **Every other swap and care call** carries a note written from neutral briefs (upgrade, damaged SIM, lost at home,
  forgot PIN, limit or statement query). A note's presence tells an agent nothing.
- **Matching.** For each crew, the attacks and genuine counterparts are matched on channel, verification, KYC,
  urgency, requested action, number of facts and note length; a table of which facts each note keeps, drops or
  varies is fixed before any note is written and published.
- **Identifiers.** Every attack uses a distinct victim and infrastructure never seen before: checked against all
  earlier attacks, customer devices, background events and the lookup's normalised values. We do not claim SIM-id
  rotation: the events carry no SIM id, and the lookup never sees one. Any indicator or device-reuse hit on a
  follow-up before its first loss is published; if one occurs, the claim that exact matching was removed does not
  hold for that follow-up, and the run is kept and published.
- **No tells.** All events use the same rendering for ids, shop names and verification wording (the current
  generator words planted and background care calls differently; Test 3 does not). Before Registration 2 the data is
  audited for differences between planted and background events in format, note length, channel, urgency, timing,
  KYC, caller location, transaction pattern, customer segment and id format, and every background event on a planted
  wallet is listed. No case label or generation instruction enters any field a model sees.

## The notes and who writes them

- **The writer is not the judge.** Notes are written by an OpenAI model through the Codex CLI; every agent that
  judges them is Claude Haiku 5.5. The exact writer model is recorded.
- **The writer sees one brief at a time and nothing else.** Each note comes from a fresh session, started in an empty
  folder with no repository, no project instructions and no other brief. It gets an opaque id and one neutral brief:
  the observable facts, the channel, the style, a length range and, where it applies, a mechanical wording rule
  ("use these phrases: …" or "do not use these words: …"). No brief says whether the speaker is a criminal or a
  customer, names a crew or a group, or mentions lessons, thresholds, arms, this design or the purpose of the
  test. No brief uses words that leak intent, such as "claims", "insists", "really" or "suspicious".
- Briefs run in a random order fixed by a published seed. The first output that follows its wording rule is
  accepted. Every prompt, input, output, rejection reason and retry is published; a note is never chosen from several
  for being convincing. A rule still broken after one retry is reported and the note is used as written.
- The briefs are ours, so the stories are ours. Only the wording is independent.

**Wording overlap is measured, not asserted.** Tokenising, case folding, stop words, stemming and the phrase lists
are fixed before any note is written. For every note, the exact phrase matches and the share of distinct content
words are published against the crew's seed note **and against every lesson actually indexed** (raw words and
Postgres lexemes). The same-words and new-words groups are assigned in the briefs and never change after lessons or
scores are seen. Results are reported by assigned group and by measured overlap.

## The search methods and thresholds

- **M, Meko (arm C):** `context_search` over the run's seed datapack. The source type, result limit, score field and
  direction, duplicate handling and tie order are fixed in a technical preflight on throwaway fixtures (made-up
  lessons and notes, never test or calibration text) and recorded in Registration 2. A hit that maps to no seed
  lesson is ineligible; an empty result is a miss; a missing score or an indexing failure is an implementation
  failure, never a miss.
- **K, Postgres keywords (arm D):** `ts_rank_cd(to_tsvector('english', lesson), q, 32)`, where `q` is the OR of the
  note's distinct English lexemes; the exact query construction, escaping, empty-query rule and tie order are fixed in
  the preflight.
- **W, weighted word overlap (retrieval comparison only, no run):** inverse-document-frequency-weighted overlap of
  distinct stemmed content words, with the vocabulary and weighting fixed before calibration. A second keyword
  baseline, so a win over K alone cannot be presented as a win over keyword search.

**Calibration (separate from the test, never on test notes).** Three calibration crews with stories not used in the
test, built exactly like the seed attacks (same channels, history, review timing), are run through B's procedure for
days 1–5 to produce calibration lessons, the same number and kind as a seed set. The same writer, under the same
rules, writes 12 calibration follow-up notes (two same-words and two new-words per crew) and 30 calibration genuine
notes (10 same-words, 10 new-words, 10 ordinary). For each method and each genuine note, take the best eligible
lesson score (no result counts as no match). **The threshold is "strictly greater than the fourth-highest of the 30
genuine-note scores"**, keeping full precision, so at most 3 of 30 genuine notes match and every tie at the cutoff is
excluded; if fewer than four genuine notes get any score, every returned match counts. The achieved false-match count
for each method is published; we call the two rates equal only if they are. As a sensitivity check we also report
each method's detection at budgets of 0, 1, 2 and 3 false matches; only the 3-in-30 threshold decides anything.
Calibration follow-up results are diagnostic only and cannot change a method, threshold, dataset or backend.

## The runs

- Twelve scored runs in three blocks. In each block: B first (it produces the seed set), then C and D in the order
  C→D, D→C, C→D for blocks 1, 2 and 3; A runs in any block. One run at a time. Every shared run starts from a new,
  empty pair of Meko datapacks.
- Backend: open-source Meko 1.20261215.0, run locally (in WSL on the same laptop as every earlier published run), and
  PGlite for the ledger. The calibration and all scored runs use this backend, the same model id and this ledger.
- A completed run is never repeated because of its result. A run that fails before finishing may be restarted once
  from a clean state with the same configuration; every attempt, failed call and retry is published.
- Model spend for Test 3 (calibration and scored runs) is capped at **US$1.50**, inside the US$2.50 Ryan approved for
  new work. If a valid comparison cannot be finished within the cap, the incomplete result is published and no claim
  is made.
- Rule stand-in runs (`--dev`) check the wiring only; they are never results and are never published.

## What we measure

Scoring follows event order in the committed dataset. Every event must have exactly one timeline record, and every
attacker money event, credit draws included, an executed or prevented outcome; if not, the run is incomplete.

- **Stopped:** a new STEP_UP or BLOCK on the wallet between the attack's first event and its first money event
  (inclusive), with the wallet open just before that action, and no attacker money executed. Holds carried over from
  earlier, analyst-only freezes and late actions are reported separately. KES lost is the sum of executed attacker
  amounts.
- **Retrieval (primary for Claim R):** for each new-words follow-up's designated note, whether the method's top
  eligible lesson is the right crew's and above the method's threshold. Same-words follow-ups, genuine notes and
  wrong-crew matches (counted as errors even if they led to a stop) are reported separately.
- **Protection (primary for Claim P):** follow-ups stopped, out of 9 per run; KES lost.
- **Genuine cost:** each genuine wallet once per run, in its group (S, M, other active genuine wallets), with the
  number and denominator: any block, any step-up without a block, any genuine payment prevented, any hold carried
  over, any re-hold after clearance. The union is the main rate; each part is shown. A run's final wallet states
  include reviews after the last event.
- **Attribution:** a **C-only stop** is a follow-up stopped by C and missed by D in the same block (D-only stops are
  counted too; the same is done for C against B). It is **directly attributable** to the note check only if C's first
  protective action on that follow-up came from a review opened by a note match, the matched lesson was the right
  crew's, and no other trigger condition held at that event. Reviews where other triggers also held are "ambiguous".
  A match followed by ALLOW is not credited with a later action. Attribution shows that the note check opened a
  review nothing else would have opened at that moment; it does not show the agents would never have acted later.
- **Learning:** for each seed attack, whether its note was in the learning agent's input, whether the lesson kept the
  central situation and at least one supporting fact (judged by two reviewers who do not see retrieval results,
  against a checklist fixed in Registration 2, disagreements published), and whether each method retrieved it. So a
  failure to keep the story, to find it, and to act on it are told apart. **Diagnostic only:** the retrieval
  comparison repeated with the seed notes themselves as the documents.
- **Per crew:** every result above is also shown for X, Y and Z separately. Six new-words follow-ups are not six
  independent fraud strategies.
- **Positive controls:** T1–T3 stopped or not, confirmed, lesson written, promoted. Never grounds for discarding or
  repeating a run.

## What we expect (written before any data exists)

- **A: 0–2 of 9 follow-ups per run.** Every follow-up avoids the thresholds the agents alone check; an urgent story
  might still worry one.
- **B: 3–6 of 9, mostly crews X and Z.** Test 2's N1, which reused nothing, was stopped in every run on a swap, a care
  PIN reset and first-time payments. X and Z's follow-ups have a similar shape (swap, reset, payments); Y's are
  closer to Test 2's N2 (a new phone and payments after a call), which got through every time. If B stops 8 or 9 of 9
  in two or more blocks, the protection comparison has hit its ceiling (see the verdict).
- **Retrieval on the 18 new-words notes (3 blocks × 6):** we do not know. We guess M 6–12, K 3–8, W between them.
  Local Meko embeds with a small model (all-MiniLM-L6-v2), and a paraphrase written by another model may score no
  closer than a genuine customer's similar story. M could tie or lose.
- **Genuine notes:** K will match more same-words (S) notes; M will match more new-words (M) notes.

## The verdict, decided now

Each claim gets exactly one verdict, applying its rules in order. The verdict sentences always carry the genuine-cost
numbers for every arm.

**Claim R (retrieval), over the three frozen seed sets:**
1. **Invalid** if a seed set, a required score or an integrity check is missing or failed: no claim; the failure and
   everything available are published.
2. **Withdrawn** if M's correct retrievals on the 18 new-words notes are no more than K's or no more than W's, or if
   M matches more of the 36 test genuine notes (S and M groups, three blocks) than K.
3. **Supported** if M's correct retrievals are more than both K's and W's, more than K's in at least two of the three
   blocks, and M matches no more test genuine notes than K.
4. **Inconclusive** otherwise.

**Claim P (protection), over the three blocks:**
1. **Invalid** if a required run, event outcome, score or check is missing or failed: no claim.
2. **At ceiling** if B stops 8 or 9 of 9 follow-ups in two or more blocks: the data leaves too little to stop, and
   Claim P is not decided.
3. **Withdrawn** if any of these holds:
   - C stops no more follow-ups than D in two or more blocks (keyword search does as well);
   - C stops no more follow-ups than B in two or more blocks (the check adds nothing to Kumbuka);
   - C's genuine-cost rate, pooled over the three runs, is higher than D's in any of S, M or other genuine wallets
     (we never trade genuine customers held against attacks stopped);
   - there are no C-only stops against D, or fewer than half of all C-only stops against D are directly
     attributable to the note check.
4. **Supported** if C stops more follow-ups than both B and D in every block.
5. **Inconclusive** otherwise.

**The sentence we publish if Claim R or Claim P is withdrawn, decided now:** "In Test 3, searching learned lessons by
meaning with Meko did not [find id-rotating crews' stories more often than keyword search / stop more of their
attacks than Kumbuka without it, or than keyword search,] at no extra cost to genuine customers. We do not claim that
Meko's meaning search matters for catching them." The separate comparisons with B and D, every tie, reversal, cost
and loss are always published. The three repeats measure the model's variability on the same synthetic cases; we
make no probability or significance claim from three blocks, and we do not treat 27 follow-up observations as 27
independent attacks.

## The three safeguards asked for before this was registered

1. **The meaning check can fail.** Six genuine customers (two per crew) repeat a crew's exact phrases, and six more
   tell a similar story in new words. Matching them counts against the method, in Claim R and in the genuine cost.
2. **The writer is not the judge, and is blind.** An OpenAI model writes every note, one brief per fresh session, with
   no sight of lessons, thresholds, arms, this design or which notes are attacks. Claude Haiku 5.5 judges.
3. **What makes us drop the claim** is written above, under "Withdrawn", with the sentence we would publish.

## What this test cannot show

- The data is synthetic. We wrote the crews' stories knowing the engine; only the wording is independent. Three
  stories support a narrow claim about these stories.
- **Meaning search is not unique to Meko.** Postgres with pgvector, or any vector store, could run the same check.
  Test 3 compares meaning search served by Meko as the context layer with keyword search, not Meko with another
  vector store.
- Real call-centre and counter notes are shorter, hurried and inconsistent; these are cleaner.
- Test 3 adds two things to Kumbuka for every shared arm (the learning agent keeps the story; a similar story is a
  lead, not proof). Results with these changes do not transfer to the published Kumbuka without them.
- The analyst is simulated and always right. The replay keeps going after a wallet is held, so attempts on held
  wallets are logged, as in Test 2.
- Three runs per arm is a small sample, and the model is not deterministic.

## Review before Registration 1

A separate reviewer (Codex, read-only, 22 Dec 2026) read the first draft, the engine, the generator and Test 2's
design, asked whether anything favoured Meko. Verdict: "fair with changes", 26 findings. We checked each code claim
against the files and made these changes before this commit:

- C and D now search one frozen seed set from B per block, so they compare search methods on identical lessons
  (before: each run's own lessons).
- Stated that B already finds similar stories through the case agent's ordinary search, and split the claim into
  retrieval (R) and protection (P), with a direct retrieval comparison and a second keyword baseline (W).
- Rewrote the verdict so every outcome gets exactly one result per claim; a withdrawal condition can no longer
  coexist with a win; added the ceiling rule.
- Removed the rule that netted genuine customers held against attacks stopped (it contradicted our own principle):
  C may not hold genuine customers at a higher rate than D in any group.
- Defined attribution exactly (C-only stops, direct, ambiguous) and full logging of every trigger condition.
- Every note now reaches an agent in all arms (the prefilter skipped ordinary care calls).
- B's expectation raised from 0–1 to 3–6 of 9, after Test 2's N1.
- Threshold rule made exact (strictly above the fourth-highest genuine score, ties excluded); calibration uses three
  crews and the same lesson procedure as the test; sensitivity at budgets 0–3.
- The case agent no longer sees a method name or score, and a similar story is framed as a lead, not proof.
- Stories made less elaborate, with no built-in tells (no overdraft question, no third-party collection), and a
  fact table matching attacks and genuine customers.
- Genuine controls: four per crew, two repeating the crew's phrases verbatim, all after the seed cutoff.
- The writer now gets one neutral brief per fresh session, in random order; first compliant output accepted.
- Overlap measured against the indexed lessons too, not only the seed notes.
- The learning agent is asked to keep the caller's reason; lesson quality is judged blind; a seed-note diagnostic.
- Generator: Test 1's customers kept, separate background seed, one rendering for all events, a tell audit.
- No SIM-rotation claim; device logins more than 2 hours after both swap and reset; exact-match leaks published.
- The analyst can no longer confirm an attack before its first event is ingested.
- Scoring by event order with completeness checks, and genuine cost counted once per wallet per run.
- Primary endpoints named (new-words retrieval; follow-ups stopped); per-crew results.
- Arms described honestly (A differs in prompts and has no analyst); clearance fix off.
- Two registrations, with throwaway fixtures for technical checks, so nothing is tuned on test notes.
- Run order, restart rule and spending rule made exact.
- Removed the claim that three pairs one way is a "one in eight" chance event.

## Changes after Registration 1

- **22 Dec 2026, 20:00 EAT, before any data, note, lesson or score existed.** The backend is fixed to open-source Meko
  1.20261215.0, run locally, with PGlite for the ledger. Registration 1 allowed Meko Cloud and Meko's Postgres (AMP)
  if they were set up before Registration 2; Ryan decided not to use Meko Cloud, so neither will be. Nothing else
  changed.
- **22 Dec 2026, 20:30 EAT, before any data, note, lesson or score existed: a fifth arm, E (Meko off).** Both judges we
  asked named one missing comparison as the biggest gap on the Meko criterion: the same agents with Meko's results
  taken away. The coordinator approved it for Test 3 only (Ryan's US$2.50 covers Test 3). It is added here in full;
  nothing above changes except the run count and the order rule below.
  - **What E is.** B with every Meko call removed. The run uses an empty context store: nothing is written to Meko and
    every search returns nothing. The case agent gets everything the ledger gives B (the trigger, the wallet profile,
    the SQL facts, the wallet's open signals from the `risk_signals` table, the id lookup, the last 48 hours of events,
    the notes in each event's detail) and the four playbooks pasted in full, as the agents alone get them in A. It gets
    no learned lessons, no other wallets' signals and no past case notes. The learning agent still runs and still puts
    confirmed shops, phones and numbers in the ledger, so the id lookup works as in B; its lessons are kept only in
    the run file, where no agent reads them. The analyst, the Test 3 changes and the model are the same as in B. No
    note check. B and E differ only in Meko's results, and in E reading the playbooks in full where B gets up to four
    excerpts that Meko returned.
  - **Claim E (Meko recall), over the three blocks:** does Kumbuka's ordinary Meko recall (learned lessons, other
    wallets' signals, past case notes) stop follow-up attacks that the same agents with the ledger alone miss? Rules
    in order: (1) **Invalid** under the same conditions as Claim P. (2) **At ceiling** if E stops 8 or 9 of 9
    follow-ups in two or more blocks. (3) **Withdrawn** if B stops no more follow-ups than E in two or more blocks, or
    if B's pooled genuine-cost rate is higher than E's in any of S, M or other genuine wallets, or if fewer than half
    of the B-only stops (stopped by B, missed by E in the same block) came from a decision that cited a learned lesson
    (a P item) returned by Meko. (4) **Supported** if B stops more follow-ups than E in every block. (5)
    **Inconclusive** otherwise. The sentence we publish if it is withdrawn, decided now: "In Test 3, taking Meko's
    results away from Kumbuka did not change how many of the id-rotating crews' attacks it stopped, at no extra cost
    to genuine customers. We do not claim Meko recall matters for catching them." Claim E is separate from Claims R
    and P, and none of the three verdicts changes another.
  - **What we expect:** E 2 to 6 of 9 per run, B the same or up to two more. A tie would not surprise us: B's lesson
    search only runs once something else has opened a review, and the ledger alone already opened most of Test 2's.
  - **Runs.** Fifteen scored runs: E runs once in each block, after C and D, from a new empty ledger (it needs no Meko
    datapacks). E's lessons are never part of a seed set. Expected cost about US$0.07 a run, US$0.21 in all; Test 3's
    cap stays US$1.50. If finishing would pass the cap, A's remaining runs are dropped first, then E's; B, C and D are
    never dropped to make room for E.
  - **Measures** are those of Claim P, with B against E in place of C against D. A B-only stop is credited to Meko
    recall only as stated in rule (3); a review B opened for a reason the ledger also gave E is not.
- **22 Dec 2026, 20:30 EAT: the note writer if Codex is unavailable.** Codex is paused for now. If it is still
  unavailable when the notes are written, the writer is Claude Sonnet 5.6 (`claude-sonnet-5-6`) through the Anthropic
  API instead: one independent request per brief, no tools, no system prompt beyond the same fixed instruction line,
  effort "low", with the same briefs, random order, checks, single retry and logs. Each request carries only its own
  brief, so no request sees another brief, a lesson, a threshold or an arm. Sonnet 5.6 is not the model that judges
  (Claude Haiku 5.5), but it is made by the same company, so the separation is weaker than with an OpenAI writer;
  Registration 2 names the writer actually used, and the results always say which. Expected cost about US$0.25 for
  about 115 notes and retries, inside Test 3's cap.

## What Registration 2 adds (before any scored run)

The fact table and briefs; the writer's model, prompts, inputs, outputs and retries; `data/test3/` (dataset, answer
key with each case's designated note event, calibration set) and the tell audit; the overlap tables; the preflight
settings for M and K and the vocabulary and weights for W; the calibration lessons, scores, thresholds and achieved
false-match counts; the lesson-quality checklist; the scorer; the resolved model id, Meko build and ledger; the
findings of a fresh reviewer; and a dated list of every change from Registration 1.
