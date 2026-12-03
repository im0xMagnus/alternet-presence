# The presence app

Source is `server.mjs` at the repo root; this file explains it. It is a live "who is around"
wall. Small on purpose, but it exercises the parts of Alternet that differ from the open web:

- **No login.** The firewall already signed the visitor in; the app reads `X-Gate-Address` and
  answers `401` if it is missing. There is no auth code, no session, no password.
- **The wallet is the row key.** EVM addresses are lowercased on the way in, because the gate
  delivers them checksummed.
- **Names and avatars come from somewhere else.** They are read from the shared profile API
  with `sdk.js`, so the app never owns a profile form.
- **State lives in Redis**, never on disk — the container is read-only except `/tmp`.
- **Writes check `Origin`**, because any other app here can POST as its visitor.

## How it works

`GET /` and `GET /api/present` record a heartbeat: the address goes into a sorted set scored
by time, and entries older than five minutes are pruned. `POST /api/wave` increments a
per-address counter that expires after a day. The page polls every five seconds.

## Running it

Needs `PORT` and `REDIS_URL`. On SILOS, `REDIS_URL` is a `{{redis-silo.url}}` reference, so the
password never passes through a human.

```
npm install && PORT=3000 REDIS_URL=redis://localhost:6379 npm start
```

## Reading the badges

`delegated` means the session is borrowed, so the address is not the person driving.
`guest` means a 24-hour pass from a backstreet code, not a member. `via app` means another
app is reading with its pass and no wallet is present.

## Deployment

| Field | Value |
| --- | --- |
| Address | `https://presence.silos.alternet.sh` |
| Silo | `presence` (nodejs, 256 MB) |
| Cache | `presence-cache` (redis), wired as `REDIS_URL={{presence-cache.url}}` |
| Source | https://github.com/im0xMagnus/alternet-presence — public, because agents cannot upload archives |
| Deploy on push | off; push then `control_silo redeploy` |
| Directory | listed, titled, described |

The gate answers `401 {"error":"papers required"}` to non-HTML and `302 → firewall` for
navigation, so a plain curl can confirm the app is behind the gate but not that it renders.
