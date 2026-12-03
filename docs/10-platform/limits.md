# Limits

The walls are the design. Most of them exist because the only ingress is an HTTP gateway and
the only egress is a proxy — there is no raw socket layer anywhere.

## Runtime

| Limit | Value |
| --- | --- |
| Languages | Node.js, Rust, static. No Python, Go, PHP, Docker. |
| Memory per silo | 256 MB app / 128 MB rust / 64 MB static / 256 MB postgres / 128 MB redis — fixed |
| Plan | 10 apps, 10 databases |
| CPU, bandwidth | 1 CPU, 20 Mbit/s per silo |
| Connections | 200 per app |
| Disk | 30 MB/s, 1,000 IOPS; read-only except `/tmp`, wiped on redeploy |
| Database size | 1 GB |

## Network

| Direction | Allowed |
| --- | --- |
| Inbound | HTTPS through the gateway. WebSockets fine. No UDP, SSH, SMTP, MQTT, IRC, raw TCP. |
| Outbound | HTTPS (and wss) to port 443; plain HTTP to any port except mail ports. No raw TCP. |
| Private/loopback/internal hosts, the host itself, other accounts' silos | refused |

Consequences: no outside databases, no direct mail (use an email API), no long-lived TCP
sessions to anything but an HTTP server.

## Builds

| Limit | Value |
| --- | --- |
| Build time | 15 minutes |
| Build resources | 2 GB memory, 2 GB disk |
| Repository | ≤ 200 MB, ≤ 50,000 files |
| Archive uploads | ≤ 50 MB — **people only, agents cannot upload** |
| Deploy rate | 30 per hour per account |
| Address changes | 5 per day per account |
| Own certificates | 12 per week per account |

## Public surface

Nothing is public. A stranger with no wallet reaches the firewall's own pages, `backstreet`
(if they have a code), and `delegate.alternet.sh/accept` — that is all.

That also means:

- **No public API.** Programs get in only on one open path per app, with a fresh key.
- **No third-party webhooks** where the URL is configured once and can't carry a fresh header.
- **No calls from other websites' pages.** They can't pass the wallet check; there is no CORS
  for that. Open-path calls are server-to-server only.
- **No shared sessions between apps.** `Domain` cookies are dropped; the wallet header is the
  only shared identity.

## Where requests actually break

These are the ones that bite in practice, in rough order:

1. **Uploads.** An agent cannot push a zip. Source must be a git repo the build can clone.
2. **A fixed webhook URL.** If the third party only lets you paste a URL, it will fail the key.
3. **`localhost` or a private IP as a dependency.** Refused; it is not routable from a silo.
4. **Persisting to `./data`.** Gone on the next deploy.
5. **A public demo link.** Anyone outside the list sees the firewall, not the app.

## Checking before building

Run the plan against this table first. If a step needs an upload, a fixed URL, a raw port or
local disk, say so *before* writing code rather than discovering it at deploy time.
