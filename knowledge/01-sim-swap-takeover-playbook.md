# Playbook: SIM-swap account takeover (mobile money)

*Synthetic playbook written for the Kumbuka demo. It describes a generic mobile-money operator, not any real company.*

## What the attack looks like
A SIM swap moves the subscriber's number to a SIM card the attacker holds. From then on, every OTP, PIN-reset call-back and care verification call reaches the attacker, not the subscriber. The wallet is usually drained within 60 minutes of the swap.

Typical order of events:
1. **SIM replacement** at a dealer shop, often in a different town from the subscriber's home area. Common stated reasons: "lost phone", "damaged SIM". Weak KYC (ID number only, no selfie) is a strong warning.
2. **PIN reset**, through customer care (the attacker answers security questions using leaked ID and transaction data) or self-service.
3. **First login from a new device**, usually in the same town as the swap store.
4. **Credit draw**: overdraft or savings-loan, to maximise what can be taken.
5. **Fan-out**: several sends just under KES 10,000 to new numbers (mule wallets), then agent cash-out or bank transfer.
6. The real subscriber notices only when their line stops working, often 1–2 hours later, and calls care from their home town.

## Indicators (each weak alone, strong together)
| Indicator | Weight |
|---|---|
| SIM swap at a store outside the subscriber's home town and its neighbouring towns | High |
| SIM swap with ID-only KYC (no selfie) | Medium |
| PIN reset within 2 hours of a SIM swap | High |
| New device within 2 hours of a SIM swap or PIN reset | High |
| Store or device previously linked to a confirmed takeover | Critical |
| Overdraft or loan draw immediately after a new-device login | High |
| Several sends to first-time numbers within 15 minutes | High |
| Amounts just under KES 10,000 | Medium |

## Benign look-alikes (do not block)
- A SIM replacement in the subscriber's home town with selfie KYC, followed by a new phone and small, usual payments. This is what genuinely losing a phone looks like.
- A damaged-SIM replacement with no other activity.

## Response
- One weak indicator: **ALLOW** and remember the signal.
- SIM swap plus any second high indicator within 2 hours: **STEP_UP** (hold money-out until in-person ID and selfie verification at an agent).
- SIM swap plus PIN reset plus new device, or any indicator linked to a confirmed takeover: **BLOCK** money-out and credit draws, and open a case.
