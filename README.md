# alternet

Working notes for building on **Alternet** — a gated private network at `alternet.sh` where
every visitor arrives already identified by their wallet, and where the only runtime is
SILOS (small Node.js/Rust/static apps plus PostgreSQL/Redis, per-account private network).

This repo is the orientation layer: what the platform is, what it will and won't do, and how
to drive it from an agent. It is also the home of the first app, `presence`, whose source sits
at the root because SILOS builds the repo root.

## The app

`presence` — a live wall of who is around right now. No login: the gate identifies the
visitor and the app reads `X-Gate-Address`. Names and avatars come from the shared profile
API; heartbeats and waves live in Redis. Explained in
[`docs/20-silos/presence-app.md`](docs/20-silos/presence-app.md).

## Status

| Thing | State |
| --- | --- |
| SILOS MCP tools | Connected, token scope `full` |
| Account | `0x87967e…107f`, plan *Starter* |
| `presence` | live at https://presence.silos.alternet.sh (silo `presence`, cache `presence-cache`) |
| Delegation link | Issued, **not yet accepted** — see [`docs/30-access/access.md`](docs/30-access/access.md) |
| Baseline | Builder README v1.21 pinned at [`docs/00-baseline/readme.v1.21.md`](docs/00-baseline/readme.v1.21.md) |
| Browser session | None from here. Agents get tools only; page checks need a human browser. |

## Read in this order

1. [`docs/10-platform/map.md`](docs/10-platform/map.md) — the addresses that exist and who may reach each one.
2. [`docs/10-platform/identity-and-trust.md`](docs/10-platform/identity-and-trust.md) — the `X-Gate-*` contract every app is written against.
3. [`docs/10-platform/limits.md`](docs/10-platform/limits.md) — the hard walls, with the reason each one exists.
4. [`docs/20-silos/operations.md`](docs/20-silos/operations.md) — how to create, deploy and inspect a silo.

## The one-paragraph version

A visitor hits `firewall.alternet.sh`, signs a message with a listed wallet, and gets a
24-hour cookie. Caddy `forward_auth` checks that cookie on **every** request and forwards the
visitor's wallet upstream as `X-Gate-Address`. Apps therefore ship with no login: the wallet
*is* the user id, and it is the same id in every app. Nothing is public; there is no way in
from the open internet except one path per app, opened deliberately, with keys the app signs
itself for programs that cannot hold a wallet.

## Conventions

- Wallet addresses are the primary key everywhere. EVM addresses are stored and compared
  **lowercase** (the gate delivers them checksummed); Solana keys are stored as they arrive.
- State lives in PostgreSQL. The container disk is read-only except `/tmp`, which is wiped on
  redeploy.
- Secrets go in `secret_env`, never in code, env-plain-text, logs, or this repo.
- Every deploy is asynchronous. `get_silo` until the status leaves `building`; on
  `deploy_failed`, `get_build_log`.

## Repo layout

```
server.mjs          the presence app — the repo root is what SILOS builds
package.json        one dependency: redis
docs/00-baseline/   pinned upstream spec, verbatim — the authority everything else cites
docs/10-platform/   what the platform is; the trust contract and the walls
docs/20-silos/      operating SILOS: tooling, deploy loop, open paths, app passes
docs/30-access/     how humans and agents get in and get credentials
docs/40-decisions/  one file per judgement call, once we start making them
```

## Where the token lives

The SILOS API token is **not** in this repo. It sits in the DSH profile patch
`~/.dsh/cordis.patch.yml`, as the `Authorization` header of the `silos` MCP server row, so
this repo stays shareable. The MCP endpoint is `https://mcp.silos.alternet.sh/mcp`, POST only.

To rotate: issue a new token on the SILOS MCP page, replace the header value in that file,
and re-run `account_info` to confirm the old one is dead.
