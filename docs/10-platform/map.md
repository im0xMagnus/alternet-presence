# The map

Alternet is not a TLD with DNS on top. It is a fixed set of names under `alternet.sh`, each
wired to a different backend. A name that is not in this table resolves, then leads nowhere.

| Address | Backend | Who gets in |
| --- | --- | --- |
| `firewall.alternet.sh` | Gate + sign-in UI | Everyone |
| `readme.alternet.sh` | Builder README | Listed wallets |
| `alternet.sh`, `gm-world.alternet.sh` | GM World guestbook demo | Listed wallets |
| `delegate.alternet.sh` | Power of Attorney | Listed wallets; `/accept` is open |
| `backstreet.alternet.sh` | Guest-code alley | Everyone (needs a code) |
| `social.alternet.sh` | `social.silos.alternet.sh` profiles | Listed wallets |
| `silos.alternet.sh` | Hosting panel | Listed wallets |
| `silos.alternet.sh/directory` | Public app directory | Listed wallets |
| `<name>.silos.alternet.sh` | Your apps | Listed wallets |
| `mcp.silos.alternet.sh` | MCP door for agents | Bearer token |
| `api.silos.alternet.sh` | Open-path door for programs | `X-Silos-Key` the app signed |
| `hooks.silos.alternet.sh` | GitHub push webhooks | GitHub |
| anything else | — | 404 after the check, or nothing |

## What the gate actually returns to a stranger

Probed 2026-12-03 with curl, no cookie:

| Request | Response |
| --- | --- |
| `GET https://silos.alternet.sh/directory.json` (`Accept: application/json`) | `401 {"error":"papers required"}` |
| `GET https://silos.alternet.sh/directory` (`Accept: text/html`) | `302 → https://firewall.alternet.sh/?rd=https%3A%2F%2Fsilos.alternet.sh%2Fdirectory` |
| `GET https://api.silos.alternet.sh/` | `401` |
| `GET https://delegate.alternet.sh/accept` | `200` — the accept page itself is open, so a link can be opened before sign-in |
| `GET https://firewall.alternet.sh/` | `200` |
| `GET https://mcp.silos.alternet.sh/mcp` | `405` — POST only |
| `POST https://mcp.silos.alternet.sh/mcp` with no or a junk bearer token | `401` |

So the split is by `Accept`: navigations redirect to the firewall with a `?rd=` return
target, everything else gets a bare 401 with `papers required`. `?rd=` is where the visitor
lands after signing in.

## Consequences worth remembering

- **You cannot preview a build with curl.** Any page check needs a browser holding a session.
  An agent can confirm a silo is deployed and healthy; only a human can confirm it *renders*.
- **`directory.json` is not public.** It is gated like everything else, so the directory is a
  members-only listing, not an open index.
- **The MCP door is not the gate.** It authenticates a token, not a wallet, and exposes only
  management verbs. It cannot load a page for you.
- **`alternet.sh` is not a wildcard.** `foo.alternet.sh` is not your app; apps live at
  `*.silos.alternet.sh`.
