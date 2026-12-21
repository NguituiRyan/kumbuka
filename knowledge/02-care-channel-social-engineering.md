# Playbook: social engineering of customer care

*Synthetic playbook written for the Kumbuka demo.*

Attackers who cannot swap the SIM try to talk their way past customer-care verification instead.

## Pattern
1. One or more **failed verification** calls (wrong answers to security questions), often with a story: "I sent money to the wrong number, please reverse it", "my PIN is blocked".
2. The caller is **not in the subscriber's home area**.
3. **Call forwarding** is switched on so that call-backs and voice OTPs reach the attacker. This is a telco-side event that care agents never see.
4. A later call **passes verification** (the attacker has gathered the missing answers, or reaches a different care agent).
5. **PIN reset**, then a **new device** login, then betting paybills, loan draws and sends.

## Indicators
| Indicator | Weight |
|---|---|
| 2 or more failed care verifications in 24 hours | High |
| Care caller location far from the subscriber's home town | Medium |
| Call forwarding switched on shortly before a PIN reset | High |
| PIN reset after earlier failed verifications on the same day | Critical |
| First-time betting paybill straight after a PIN reset | High |

## Response
- Failed verifications alone: **ALLOW**, but write a shared signal so other channels know.
- PIN reset after failed verifications, or call forwarding plus PIN reset: **BLOCK** money-out until the subscriber confirms in person.
