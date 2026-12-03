# Identity and trust

The gate authenticates every request before the app sees it, then tells the app who the
request is for. There is one user id — the wallet — and it is shared across every app on the
network.

## The headers an app receives

| Header | Present when |
| --- | --- |
| `X-Gate-Address` | A signed-in member or guest. EVM checksummed, Solana case-sensitive. |
| `X-Gate-Chain` | Alongside `X-Gate-Address`. `evm` or `solana`. |
| `X-Gate-Delegation` | The session is lent access. Carries the delegation id. |
| `X-Gate-Guest` | The session is a 24-hour guest pass. Carries the pass id. |
| `X-Gate-App` | Another app is reading with its app pass. **No `X-Gate-Address`.** |
| `X-Gate-App-Owner` | Alongside `X-Gate-App`. The wallet owning that app. |
| `X-Forwarded-Host` | Always. The name the visitor typed. |

`X-Silos-Key-Id` replaces all of the above on an open-path call: that request is a program,
not a person.

## Why the headers can be trusted

The firewall deletes client-sent `X-Gate-*` and `X_Gate_*` before it checks the wallet; a
look-alike spelling such as `X!Gate!Address` is rejected with a `400` rather than guessed at.
Trailers are dropped. `X-Forwarded-Host` is overwritten. Only `websocket` upgrades pass.

That protection is scoped to **traffic through the gate**. Two paths skip it:

- **Silo-to-silo** calls on the same account, over the private network. `X-Gate-*` there is
  whatever the calling code set.
- **Open-path** calls, where SILOS strips `X-Gate-*` entirely and substitutes
  `X-Silos-Key-Id`.

## Rules that follow

1. Read identity from headers only — never the body, query string, or your own cookies.
2. Missing or malformed `X-Gate-Address` → 401. No default user.
3. Compare EVM addresses lowercase; store Solana keys verbatim.
4. `X-Gate-Delegation` present → treat as the wallet for reads, refuse ownership actions.
5. `X-Gate-Guest` present → treat as a visitor, refuse member-only actions.
6. Check `Origin` on anything state-changing; other apps can POST as your visitor.
7. Cookies, if any, are `__Host-` prefixed: `Secure`, `Path=/`, no `Domain`.

## What is delegated to the app

The gate proves *who*, not *what they may do*. Authorisation is entirely app-side, which is
why rules 4 and 5 are load-bearing: a delegation and a guest pass are both valid sessions,
and both are the same wallet the owner uses.

## App passes

`ALTERNET_APP_PASS` exists so a server can read other Alternet sites without a wallet. It is
injected into the **running** app only, never a build, and is reissued on every deploy and on
address change.

- Header `Alternet-Pass`, GET and HEAD only, hosts under `alternet.sh` only.
- Always `redirect: 'manual'`; follow a `Location` only if it stays under `alternet.sh`.
- The receiver sees `X-Gate-App` + `X-Gate-App-Owner` and should serve member-level,
  visitor-less content. Match the *pair*, not the address: addresses are reusable.
- Format: `alternet-app.<app host>.<owner wallet>.<HMAC>`. Not withdrawable one by one.

## Open paths

One path per app, for programs that cannot hold a wallet:

- Keys are HMACs the app signs itself from `SILOS_OPEN_KEY_SECRET`, valid ≤ 24 hours, keyed
  by an app-chosen id that arrives as `X-Silos-Key-Id`.
- SILOS validates signature, expiry, path and method before the request lands.
- Refusals come from the infrastructure, never the app: 401 key, 404 path, 405 method, 429 rate.
- `Set-Cookie` in the response is dropped, and cookies in the request never arrive.
- Leak response: **close the path first** (immediate), then reopen. `New Secret` leaves old
  keys live until the redeploy succeeds.
