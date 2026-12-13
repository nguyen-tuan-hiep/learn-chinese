/**
 * Sync for Hànyǔ (web) and Baobao (iOS). One endpoint, POST /sync:
 * the client pushes its changed records and pulls everything newer than its cursor.
 * Authorization is a token derived from the Sync Key (Bearer); only its SHA-256 is stored.
 * Records arrive end-to-end encrypted: ids are HMACs and `data` is ciphertext, so the server never reads progress.
 * A space no device has synced for IDLE_DAYS is dropped daily; the next device to sync is told (`empty`) and pushes all it has.
 * A deleted record keeps no data, only its hidden id and stamp, so other devices learn of the delete; it goes for good after
 * TOMBSTONE_DAYS. A device that hasn't synced in that time keeps what it had.
 */

interface Env { DB: D1Database }

interface Change { kind: string; id: string; data: unknown; updatedAt: number; deleted?: boolean }

const KINDS = new Set(['card', 'lesson', 'review', 'day', 'setting', 'saved'])
const MAX_BODY = 1_000_000
const MAX_PUSH = 500
const MAX_DATA = 8_000 // sealed records: base64 of the JSON plus nonce and tag
const PAGE = 1000
const IDLE_DAYS = 15
const TOMBSTONE_DAYS = 30
/** The next seq: past every seq ever handed out, dropped spaces' included. */
const NEXT_SEQ = `(SELECT max(coalesce((SELECT max(seq) FROM records), 0), coalesce((SELECT v FROM meta WHERE k = 'seq'), 0)) + 1)`

const cors = {
  // Bearer auth, no cookies: any origin may call, the key is what matters.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function sha256(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Rejects anything that is not a well-formed change, so bad clients can't store junk. */
function valid(c: any): c is Change {
  return c && typeof c === 'object'
    && KINDS.has(c.kind)
    && typeof c.id === 'string' && c.id.length > 0 && c.id.length <= 200
    && Number.isFinite(c.updatedAt) && c.updatedAt > 0
    && (c.deleted === undefined || typeof c.deleted === 'boolean')
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const url = new URL(req.url)
    if (url.pathname !== '/sync') return json({ error: 'not found' }, 404)
    if (req.method !== 'POST') return json({ error: 'method' }, 405)

    // 20 random bytes in base32 = 32 characters; dashes and case are the client's display only.
    const key = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').replace(/-/g, '').toUpperCase()
    if (!/^[A-Z2-7]{32}$/.test(key)) return json({ error: 'key' }, 401)

    if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BODY) return json({ error: 'too large' }, 413)
    const text = await req.text()
    if (text.length > MAX_BODY) return json({ error: 'too large' }, 413)

    let body: any
    try { body = JSON.parse(text) } catch { return json({ error: 'json' }, 400) }
    const since = Number(body?.since ?? 0)
    const device = String(body?.device ?? '')
    const changes: unknown[] = Array.isArray(body?.changes) ? body.changes : []
    if (!Number.isInteger(since) || since < 0 || !device || device.length > 64) return json({ error: 'body' }, 400)
    if (changes.length > MAX_PUSH) return json({ error: 'too many changes' }, 413)

    const rows: { c: Change; data: string | null }[] = []
    for (const c of changes) {
      if (!valid(c)) return json({ error: 'change' }, 400)
      const data = c.deleted ? null : JSON.stringify(c.data ?? null)
      if (data && data.length > MAX_DATA) return json({ error: 'record too large' }, 413)
      rows.push({ c, data })
    }

    const space = await sha256(key)
    const now = Date.now()
    // Nothing stored yet: a new key, or one dropped for being idle. A device that pushed before then sends everything again.
    const [seen] = await env.DB.batch([
      env.DB.prepare('SELECT EXISTS(SELECT 1 FROM records WHERE space = ?1) AS has').bind(space),
      env.DB.prepare('INSERT INTO spaces (space, seen_at) VALUES (?1, ?2) ON CONFLICT (space) DO UPDATE SET seen_at = excluded.seen_at').bind(space, now),
    ])
    const empty = (seen.results[0] as any)?.has === 0

    if (rows.length) {
      // Newer write wins (LWW); a winning write takes a fresh seq so other devices pull it.
      // D1 runs a batch as one transaction, so the seqs it hands out never collide.
      const upsert = env.DB.prepare(
        `INSERT INTO records (space, kind, id, data, updated_at, deleted, device, seq)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ${NEXT_SEQ})
         ON CONFLICT (space, kind, id) DO UPDATE SET
           data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted,
           device = excluded.device, seq = excluded.seq
         WHERE excluded.updated_at > records.updated_at`)
      await env.DB.batch(rows.map(({ c, data }) =>
        upsert.bind(space, c.kind, c.id, data, Math.round(c.updatedAt), c.deleted ? 1 : 0, device)))
    }

    const { results } = await env.DB.prepare(
      `SELECT kind, id, data, updated_at, deleted, device, seq FROM records
       WHERE space = ?1 AND seq > ?2 ORDER BY seq LIMIT ?3`)
      .bind(space, since, PAGE + 1).all<any>()

    const more = results.length > PAGE
    const page = results.slice(0, PAGE)
    return json({
      // The device's own writes come back only to move the cursor past them.
      changes: page.filter((r) => r.device !== device).map((r) => ({
        kind: r.kind, id: r.id, data: r.data === null ? null : JSON.parse(r.data),
        updatedAt: r.updated_at, deleted: r.deleted === 1,
      })),
      cursor: page.length ? page[page.length - 1].seq : since,
      more,
      empty,
    })
  },

  /** Daily (wrangler.toml cron): drops every space no device has synced for IDLE_DAYS, and deletes older than TOMBSTONE_DAYS. */
  async scheduled(_: ScheduledController, env: Env): Promise<void> {
    const cutoff = Date.now() - IDLE_DAYS * 86_400_000
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO meta (k, v) VALUES ('seq', ${NEXT_SEQ} - 1) ON CONFLICT (k) DO UPDATE SET v = excluded.v`),
      env.DB.prepare('DELETE FROM records WHERE space IN (SELECT space FROM spaces WHERE seen_at < ?1)').bind(cutoff),
      env.DB.prepare('DELETE FROM spaces WHERE seen_at < ?1').bind(cutoff),
      env.DB.prepare('DELETE FROM records WHERE deleted = 1 AND updated_at < ?1').bind(Date.now() - TOMBSTONE_DAYS * 86_400_000),
    ])
  },
}
