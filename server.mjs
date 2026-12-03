import { createServer } from 'node:http'
import { createClient } from 'redis'

const PORT = Number(process.env.PORT || 3000)
const WINDOW = 300 // seconds a heartbeat counts as "here"
const ZSET = 'presence'
const WAVES = 'waves'

if (!process.env.REDIS_URL) {
  console.error('REDIS_URL is not set')
  process.exit(1)
}

const redis = createClient({ url: process.env.REDIS_URL })
redis.on('error', (err) => console.error('redis:', err.message))
await redis.connect()

const now = () => Math.floor(Date.now() / 1000)

function identify(req) {
  const raw = req.headers['x-gate-address']
  const viaApp = Boolean(req.headers['x-gate-app'])
  if (typeof raw !== 'string' || raw.length === 0) {
    // Another app reading with its pass: real request, no wallet, read-only, never
    // counted as a person here.
    return viaApp ? { address: null, chain: null, delegated: false, guest: false, viaApp: true } : null
  }
  return {
    address: raw.startsWith('0x') ? raw.toLowerCase() : raw,
    chain: String(req.headers['x-gate-chain'] || 'evm'),
    delegated: Boolean(req.headers['x-gate-delegation']),
    guest: Boolean(req.headers['x-gate-guest']),
    viaApp,
  }
}

// A write from another Alternet app carries that app's page Origin, so the
// Origin must match the host the visitor typed. Non-browser callers send none.
function originOk(req) {
  const origin = req.headers.origin
  if (!origin) return true
  const host = req.headers['x-forwarded-host']
  return Boolean(host) && origin === `https://${host}`
}

function short(address) {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
))

async function touch(address) {
  const t = now()
  await redis.zAdd(ZSET, { score: t, value: address })
  await redis.zRemRangeByScore(ZSET, '-inf', `(${t - WINDOW}`)
}

async function present() {
  const t = now()
  await redis.zRemRangeByScore(ZSET, '-inf', `(${t - WINDOW}`)
  const rows = await redis.zRangeWithScores(ZSET, 0, -1)
  const waves = await redis.hGetAll(WAVES)
  return rows
    .map(({ value, score }) => ({ address: value, seen: t - score, waves: Number(waves[value] || 0) }))
    .sort((a, b) => b.waves - a.waves || a.seen - b.seen)
}

function badges(who) {
  if (!who) return ''
  if (who.viaApp) return '<span class="chip">via app</span>'
  const parts = ['<span class="chip you">you</span>']
  if (who.delegated) parts.push('<span class="chip warn">delegated</span>')
  if (who.guest) parts.push('<span class="chip warn">guest</span>')
  return parts.join('')
}

function page(who) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>presence</title>
<style>
  :root { --bg:#0b0d10; --fg:#d7dde5; --dim:#7d8794; --line:#1e242c; --accent:#54e6c1; --warn:#e6b354; }
  * { box-sizing:border-box }
  body { margin:0; background:var(--bg); color:var(--fg); font:14px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace; }
  main { max-width:640px; margin:0 auto; padding:48px 20px 80px; }
  h1 { font-size:13px; letter-spacing:.18em; text-transform:uppercase; color:var(--dim); font-weight:400; margin:0 0 4px; }
  .lede { color:var(--dim); margin:0 0 28px; font-size:13px; }
  .you { border:1px solid var(--line); border-radius:8px; padding:12px 14px; display:flex; gap:10px; align-items:center; justify-content:space-between; }
  .addr { color:var(--accent); }
  .chip { font-size:10px; letter-spacing:.1em; text-transform:uppercase; border:1px solid var(--line); color:var(--dim); border-radius:999px; padding:2px 8px; }
  .chip.you { color:var(--accent); border-color:#1d4f43; }
  .chip.warn { color:var(--warn); border-color:#4f3f1d; }
  h2 { font-size:11px; letter-spacing:.16em; text-transform:uppercase; color:var(--dim); font-weight:400; margin:36px 0 10px; border-bottom:1px solid var(--line); padding-bottom:8px; }
  ul { list-style:none; margin:0; padding:0; }
  li { display:flex; align-items:center; gap:10px; padding:9px 0; border-bottom:1px solid #14191f; }
  img { width:26px; height:26px; border-radius:6px; object-fit:cover; background:#151a20; flex:none; }
  .name { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .sub { color:var(--dim); font-size:11px; }
  .n { color:var(--accent); font-size:12px; min-width:2ch; text-align:right; }
  button { background:transparent; border:1px solid var(--line); color:var(--dim); border-radius:6px; padding:3px 9px; font:inherit; font-size:11px; cursor:pointer; }
  button:hover:not(:disabled) { border-color:var(--accent); color:var(--accent); }
  button:disabled { opacity:.4; cursor:default; }
  footer { margin-top:40px; color:var(--dim); font-size:12px; display:flex; gap:16px; }
  a { color:var(--dim); }
  a:hover { color:var(--accent); }
  .empty { color:var(--dim); padding:14px 0; }
</style></head>
<body><main>
  <h1>presence</h1>
  <p class="lede">Who is around right now. No sign-up: the gate already told us who you are.</p>
  <div class="you">
    <span class="addr">${esc(short(who?.address || ''))}</span>
    <span>${badges(who)}</span>
  </div>
  <h2>around now</h2>
  <ul id="list"><li class="empty">looking…</li></ul>
  <footer>
    <a href="https://firewall.alternet.sh/logout">sign out</a>
    <a href="https://silos.alternet.sh/directory">directory</a>
  </footer>
</main>
<script src="https://social.alternet.sh/sdk.js"></script>
<script>
  const list = document.getElementById('list')
  const me = ${JSON.stringify(who?.address || null)}
  let busy = false

  function row(p) {
    const li = document.createElement('li')
    const img = document.createElement('img')
    img.setAttribute('data-alternet-avatar', p.address)
    img.alt = ''
    const name = document.createElement('span')
    name.className = 'name'
    name.setAttribute('data-alternet-name', p.address)
    name.textContent = p.address.slice(0, 6) + '…' + p.address.slice(-4)
    const w = document.createElement('span')
    w.className = 'n'
    w.textContent = p.waves || ''
    const b = document.createElement('button')
    b.textContent = 'wave'
    b.onclick = () => wave(p.address, b)
    li.append(img, name, w, b)
    return li
  }

  async function wave(address, btn) {
    if (busy) return
    busy = true; btn.disabled = true
    try {
      const r = await fetch('/api/wave', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address }) })
      if (!r.ok) btn.textContent = r.status === 401 ? 'sign in' : 'nope'
      else await tick()
    } finally { busy = false; btn.disabled = false }
  }

  async function tick() {
    try {
      const r = await fetch('/api/present', { headers: { accept: 'application/json' } })
      if (!r.ok) { list.innerHTML = '<li class="empty">session ended — reload</li>'; return }
      const { people } = await r.json()
      list.replaceChildren(...(people.length ? people.map(row) : [Object.assign(document.createElement('li'), { className: 'empty', textContent: 'only you so far' })]))
      if (window.AlternetSocial) AlternetSocial.hydrate()
    } catch { list.innerHTML = '<li class="empty">connection lost</li>' }
  }

  tick()
  setInterval(tick, 5000)
</script>
</body></html>`
}

function json(res, code, body) {
  const payload = JSON.stringify(body)
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(payload)
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x')
    const who = identify(req)

    if (url.pathname === '/api/present') {
      if (!who) return json(res, 401, { error: 'not signed in' })
      if (!who.viaApp) await touch(who.address)
      return json(res, 200, { people: await present() })
    }

    if (url.pathname === '/api/wave') {
      if (!who) return json(res, 401, { error: 'not signed in' })
      if (!originOk(req)) return json(res, 403, { error: 'bad origin' })
      // An app pass has no wallet to wave with; it may still name a target.
      let target = who.address
      if (req.method === 'POST') {
        const chunks = []
        for await (const c of req) chunks.push(c)
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
          if (typeof body.address === 'string' && body.address) {
            target = body.address.startsWith('0x') ? body.address.toLowerCase() : body.address
          }
        } catch { /* empty body */ }
      }
      if (!target) return json(res, 400, { error: 'no wave target' })
      await redis.hIncrBy(WAVES, target, 1)
      await redis.expire(WAVES, 86400)
      return json(res, 200, { ok: true })
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (!who) {
        res.writeHead(401, { 'content-type': 'text/html; charset=utf-8' })
        return res.end('<!doctype html><meta charset="utf-8"><body style="font:14px ui-monospace;background:#0b0d10;color:#d7dde5;padding:48px">Not signed in. Reload to pass the gate.</body>')
      }
      if (!who.viaApp) await touch(who.address)
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      return res.end(page(who))
    }

    json(res, 404, { error: 'not found' })
  } catch (err) {
    console.error(err)
    json(res, 500, { error: 'boom' })
  }
})

server.listen(PORT, () => console.log(`presence on ${PORT}`))
