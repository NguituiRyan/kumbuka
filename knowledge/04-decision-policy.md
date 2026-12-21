# Decision policy: ALLOW, STEP_UP, BLOCK

*Synthetic policy written for the Kumbuka demo.*

Every decision must name the evidence it used (signals, learned patterns, playbook rules) so an analyst can read it back in two minutes.

| Decision | Effect on the customer | Use when |
|---|---|---|
| **ALLOW** | Nothing changes | No more than one weak indicator, or activity matches the subscriber's own history |
| **STEP_UP** | Money-out and credit draws are held until the subscriber verifies in person (ID + selfie at an agent). Incoming money still works | Two indicators from different channels, but no confirmed attacker infrastructure |
| **BLOCK** | Money-out and credit draws are frozen and a fraud case is opened for an analyst | Three or more indicators across channels, or any store, device or pattern already confirmed as fraud |

## Cost of mistakes
- A missed takeover costs the subscriber their balance plus any overdraft or loan drawn in their name (often KES 20,000–50,000), and the operator its trust.
- A wrong BLOCK on a genuine customer stops them paying for food, fares and school fees. False blocks must stay rare: prefer STEP_UP when the evidence comes from a single channel.

## Learning
When an analyst confirms a case, record:
1. the attacker infrastructure (store ids, device fingerprints, mule numbers),
2. the modus operandi as a short sequence,
3. which step the system could have stopped it at.
These confirmed patterns are shared with every agent and should be checked first on every new signal.
