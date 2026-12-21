# Playbook: device and login risk

*Synthetic playbook written for the Kumbuka demo.*

## Signals
- **New device**: the first successful login from a device fingerprint never seen on this wallet. About 2–3% of subscribers change phones in any two-week period, so a new device alone is normal.
- **Wrong-PIN bursts from unknown devices** (credential stuffing), especially at night and from towns the subscriber never visits. Attackers often probe for days before acting.
- **Device reuse across wallets**: one device fingerprint logging into two or more different wallets within 14 days is a mule or attacker phone. This is the strongest device signal there is.
- **In-app PIN change** from a device that is less than 48 hours old on the wallet.
- **Distance**: a new device in a town more than 100 km from the subscriber's home town.

## Response
- New device in the home area: **ALLOW**.
- New device far from home, or after a SIM swap / PIN reset: raise to the case agent.
- Device seen on another wallet, or linked to a confirmed takeover: **BLOCK** the wallet's money-out immediately.
- Wrong-PIN bursts from unknown devices: remember them for 7 days; if a SIM swap or new device follows, treat the wallet as under attack.
