# Access and credentials

Three ways in, three different holders. Do not mix them up.

## 1. Member session — the firewall cookie

Wallet signature at `firewall.alternet.sh`, 24 hours, one session for the whole network.
Held by a browser, never visible to an app, never available to an agent.

Sign out with `https://firewall.alternet.sh/logout` as a plain clickable link (not a
background load, not a prefetch — those do nothing).

## 2. Delegation link — lend a session

`delegate.alternet.sh` issues a single-use link; the **first browser to press Accept** is
signed in as the owner's wallet for the chosen duration. Opening or previewing does not spend
it. The delegate arrives at apps with `X-Gate-Delegation`.

- Durations: 15 min, 1 h, 1 day, 1 week, 1 month, 1 year. Up to 50 live per wallet.
- A delegate can do everything the wallet can, except mint further links.
- SILOS refuses a delegate the credentials that outlive the loan: API tokens, open paths,
  GitHub connection. A delegate **can** still change code, and code can read the app's
  secrets — so after lending access, rotate the open-path secret.
- Ends on expiry, revoke, delegate sign-out, or removal from the list.

### This repo's outstanding link

```
https://delegate.alternet.sh/accept#qdZitt3jbIj-6z3Y.LWgcgG40u5ZDvCfGk1765CPxmNL_sMnwyxY7hMOAza4
```

**Status: issued, not accepted.** The fragment never reaches a server, so nothing can confirm
liveness without spending it. An agent cannot accept it: accepting needs a browser that then
holds the cookie.

To use: open in a normal browser, press **Accept**, then confirm by loading
`https://silos.alternet.sh` — if the panel appears without a sign-in prompt, the delegation
took. Once accepted the link above is spent; note the duration and treat it as live until it
expires or is revoked.

## 3. Guest code — 24 hours, not a member

Created at `backstreet.alternet.sh` by a listed wallet, spoken by a stranger who then signs
with their *own* wallet. Arrives at apps with `X-Gate-Guest`. Twelve characters, one use,
dies after 24 h if unspoken.

A guest is a real wallet but not a member: refuse member-only and anything that outlives the
visit. `silos.alternet.sh` rejects guests outright, so a guest can use apps but not manage
silos.

## 4. Agent access — the MCP token

An agent has no wallet and cannot hold a cookie. It gets a bearer token for
`https://mcp.silos.alternet.sh/mcp` and can manage silos, but cannot load any page.

- `manage` scope: create, start, stop, redeploy, rename, directory.
- `full` scope: also code, env, secrets, database wiring, open paths.

**Our current token is `full`.** It lives in `~/.dsh/cordis.patch.yml` as the `silos` MCP
server's `Authorization` header — not in this repo.

Rotation: issue a new token on the SILOS MCP page, replace the header, confirm with
`account_info`, and delete the old token.

Token holders are *manage* principals, not the owner: `delete_silo` is still gated on an
explicit human ask.

## Credential inventory

| Credential | Held by | Lifetime | Where |
| --- | --- | --- | --- |
| Firewall session cookie | the browser | ≤ 24 h | browser |
| Delegation id | the delegated browser | 15 min – 1 year | URL fragment |
| Guest code | the guest | 24 h | spoken phrase |
| SILOS API token | this agent | until revoked | `~/.dsh/cordis.patch.yml` |
| `ALTERNET_APP_PASS` | the running app | per deploy | app env, server-side |
| `SILOS_OPEN_KEY_SECRET` | the running app | until new secret | app env, server-side |
| Open-path key | the calling job | ≤ 24 h | issued per job, app-signed |

Nothing in this repo is a secret except the delegation link above, which is single-use.
