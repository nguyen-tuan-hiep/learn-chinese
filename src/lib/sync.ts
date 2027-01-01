import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Transaction } from 'dexie'
import { db, type DayLog, type Earned, type LessonState, type SavedWord, type StoredCard, type StoredReview, type WordList } from './db'
import { DEFAULT_LIST, inLists } from './saved'
import { useSettings } from '@/store/settings'
import { FSRS_WEIGHTS } from '@/lib/fsrsScheduler'
import { base32, deriveKeys, hideId, open, seal, type SyncKeys } from './syncCrypto'
import { replayCard } from './fsrsScheduler'
import { getScheduler } from './srs'
import { cutoff, oldAnswers, parseArchive, take } from './reviewArchive'

/**
 * Local-first sync with the Worker in /worker. Every device keeps its own data and pushes the records it changed;
 * a Sync Key (no account) names the shared space. Records are end-to-end encrypted (see syncCrypto). Records use the backup v5 row shapes, so iOS reads them as-is.
 *   card    `flash:<ref>`         newer `updatedAt` wins
 *   lesson  lessonId / word id    newer wins (a word is learned when `done.vocab` is set)
 *   review  `<cardId>@<reviewISO>` append-only; `{cardId, review, undone: true}` takes one back (iOS undo)
 *   day     `<date>@<device>`     each device writes its own; screens add them up
 *   setting `desiredRetention`, … `{value}`; newer wins
 *   setting `achievement:<id>`   a badge earned: `{value: ms}`; the earliest date wins
 *   setting `archive:<cardId>`   a word's answers over 90 days old, folded into one row (lib/reviewArchive), which deletes
 *                                their review records; the one reaching furthest wins
 *   saved   word id               `{wordId, savedAt, lists}` (collection ids); newer wins; unsaved: deleted
 *   saved   `list:<id>`           a collection: `{wordId: id, savedAt: null, list: {name, icon, color, created}}`; newer wins; deleted: deleted
 * A deleted record has no data on the server, only its hidden id: the row here stays until its delete is pushed, then goes.
 * (Older builds sent `savedAt: null` and `removed: true` instead; both are still read as deletes.)
 */

/** The deployed Worker; `npm run dev` in /worker serves it at localhost for development. */
export const SYNC_URL = (import.meta.env.VITE_SYNC_URL as string | undefined)
  ?? (import.meta.env.DEV ? 'http://localhost:8787' : 'https://hanyu-sync.hanyu-sync.workers.dev')

interface Change { kind: 'card' | 'lesson' | 'review' | 'day' | 'setting' | 'saved'; id: string; data: any; updatedAt: number; deleted?: boolean }

interface SyncState {
  key: string | null
  /** The key last turned off here, offered back so turning sync on again doesn't make a new space. */
  previous: string | null
  device: string
  lastSync: number | null
  status: 'idle' | 'syncing' | 'error'
  error: string | null
}

/** 20 random bytes as 32 base32 characters, grouped for reading: `K7QD-…`. */
export function newSyncKey() {
  return base32(crypto.getRandomValues(new Uint8Array(20))).match(/.{4}/g)!.join('-')
}

/** Accepts the key typed or pasted in any case, with or without dashes; null when it isn't one. */
export function normalizeKey(input: string): string | null {
  const k = input.replace(/[\s-]/g, '').toUpperCase()
  return /^[A-Z2-7]{32}$/.test(k) ? k.match(/.{4}/g)!.join('-') : null
}

const newDevice = () => base32(crypto.getRandomValues(new Uint8Array(5)))

export const useSync = create<SyncState>()(persist(
  (): SyncState => ({ key: null, previous: null, device: newDevice(), lastSync: null, status: 'idle', error: null }),
  { name: 'hanyu-sync', partialize: ({ key, previous, device, lastSync }) => ({ key, previous, device, lastSync }) },
))

/** Moves on with every change of key: a sync begun before it must not write its marks over the fresh start. */
let epoch = 0

/** Turns sync on with this key (new or pasted) and starts over: push everything, pull everything. Null turns it off. */
export async function setSyncKey(key: string | null) {
  const old = useSync.getState().key
  epoch++
  useSync.setState({ key, lastSync: null, status: 'idle', error: null, ...(key ? {} : { previous: old }) })
  localStorage.removeItem(PURGED)
  localStorage.removeItem(DELETES_PUSHED)
  await db.syncMeta.put({ id: 'main', cursor: 0, lastPushAt: 0 })
  if (key) void sync()
}

/** Drops the key kept for Reconnect from this browser. Progress, and the copy on the server, stay. */
export const forgetSyncKey = () => useSync.setState({ previous: null })

/** After an erase: the server never sends a device its own records back, so under the old id they would stay missing here. */
export const renewDevice = () => useSync.setState({ device: newDevice() })

// ---- Change tracking: every local write is stamped; writes that sync itself applies are marked remote. ----

const isRemote = (tx: Transaction) => (tx as any).__remote === true
let timer: ReturnType<typeof setTimeout> | undefined
/** Syncs at once: the moment's wait lets the rows one answer writes go up together. */
function soon() {
  clearTimeout(timer)
  timer = setTimeout(() => void sync(), 50)
}
for (const table of [db.cards, db.reviews, db.days, db.lessonState, db.saved, db.lists, db.earned]) {
  table.hook('creating', (_key, obj: any, tx) => {
    if (isRemote(tx)) return
    obj.updatedAt = Date.now(); delete obj.remote
    soon()
  })
  table.hook('updating', (_mods, _key, _obj, tx) => {
    if (isRemote(tx)) return
    soon()
    return { updatedAt: Date.now(), remote: undefined }
  })
}

// Synced settings, with the range each may take (iOS uses the same names).
const SETTINGS = { desiredRetention: [0.7, 0.99], newCardsPerDay: [0, 999], maximumInterval: [1, 36500], learnAheadMinutes: [0, 1440], dailyMinutes: [1, 600] } as const
type SettingKey = keyof typeof SETTINGS
/** FSRS weights fitted on iOS (which keeps every answer) travel as one more setting, `{value: number[]}`. */
const WEIGHTS = 'fsrsWeights'
// What ts-fsrs clamps each weight to; weights outside are refused whole.
const BOUNDS = [...Array(4).fill([0.001, 100]), [1, 10], [0.001, 4], [0.001, 4], [0.001, 0.75], [0, 4.5], [0, 0.8], [0.001, 3.5], [0.001, 5], [0.001, 0.25], [0.001, 0.9], [0, 4], [0, 1], [1, 6], [0, 2], [0, 2], [0.01, 0.8], [0.1, 0.8]] as [number, number][]
const isWeights = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length === BOUNDS.length && v.every((x, i) => typeof x === 'number' && x >= BOUNDS[i][0] && x <= BOUNDS[i][1])
/** When the weights in use were set (ms), and what they were; none until some other than the defaults have been here. */
const WEIGHTS_SEEN = 'hanyu-sync-weights'
const readWeightsSeen = (): { value: string; at: number } | null => { try { return JSON.parse(localStorage.getItem(WEIGHTS_SEEN) ?? 'null') } catch { return null } }
/** Each synced setting's value and stamp (ms) as last pushed or pulled. */
const SEEN = 'hanyu-sync-settings'
const readSeen = (): Record<string, [number, number]> => { try { return JSON.parse(localStorage.getItem(SEEN) ?? '{}') } catch { return {} } }
useSettings.subscribe((now, before) => { if ((Object.keys(SETTINGS) as SettingKey[]).some((k) => now[k] !== before[k])) soon() })

function collectSettings(since: number): Change[] {
  const seen = readSeen(), state = useSettings.getState(), out: Change[] = []
  for (const k of Object.keys(SETTINGS) as SettingKey[]) {
    const v = state[k]
    let at = seen[k]?.[1] ?? 1 // set before sync existed: oldest possible, so any real change wins
    if (seen[k]?.[0] !== v) { if (seen[k]) at = Date.now(); seen[k] = [v, at] }
    if (since === 0 || at > since) out.push({ kind: 'setting', id: k, data: { value: v }, updatedAt: at })
  }
  localStorage.setItem(SEEN, JSON.stringify(seen))
  const w = state[WEIGHTS], value = JSON.stringify(w), had = readWeightsSeen()
  if (isWeights(w) && (had || value !== JSON.stringify(FSRS_WEIGHTS))) {
    const at = had?.value === value ? had.at : since === 0 && !had ? 1 : Date.now()
    localStorage.setItem(WEIGHTS_SEEN, JSON.stringify({ value, at }))
    if (since === 0 || at > since) out.push({ kind: 'setting', id: WEIGHTS, data: { value: w }, updatedAt: at })
  }
  return out
}

function applySettings(changes: Change[]) {
  const w = changes.find((c) => c.kind === 'setting' && !c.deleted && c.id === WEIGHTS)
  if (w && isWeights(w.data?.value) && (readWeightsSeen()?.at ?? 0) < w.updatedAt) {
    localStorage.setItem(WEIGHTS_SEEN, JSON.stringify({ value: JSON.stringify(w.data.value), at: w.updatedAt }))
    useSettings.getState().set({ fsrsWeights: w.data.value })
  }
  const seen = readSeen(), patch: Partial<Record<SettingKey, number>> = {}
  for (const c of changes) {
    if (c.kind !== 'setting' || c.deleted || !(c.id in SETTINGS)) continue
    const k = c.id as SettingKey, v = c.data?.value, [lo, hi] = SETTINGS[k]
    if (typeof v !== 'number' || !(v >= lo && v <= hi) || (seen[k]?.[1] ?? 0) >= c.updatedAt) continue
    patch[k] = k === 'desiredRetention' ? v : Math.round(v)
    seen[k] = [patch[k]!, c.updatedAt]
  }
  localStorage.setItem(SEEN, JSON.stringify(seen))
  if (Object.keys(patch).length) useSettings.getState().set(patch)
}

// ---- Rows to records and back. ----

const plain = (row: object) => {
  const { updatedAt: _u, remote: _r, id: _i, ...rest } = JSON.parse(JSON.stringify(row))
  return rest
}
const ms = (d: unknown) => (d instanceof Date ? d.getTime() : typeof d === 'string' ? Date.parse(d) : 0) || 0
/** Rows written before sync existed have no stamp; their own dates are the next best thing. */
const cardStamp = (c: any) => c.updatedAt ?? (Math.max(ms(c.last_review), ms(c.createdAt)) || 1)
const lessonStamp = (l: any) => l.updatedAt ?? (Math.max(l.done?.vocab ?? 0, l.done?.pronunciation ?? 0) || 1)

/** Reviews taken back, as [cardId, review ms, undone ms], until the next push carries them (as iOS). */
const UNDONE = 'syncUndone'
const undoneQueue = (): [string, number, number][] => { try { return JSON.parse(localStorage.getItem(UNDONE) ?? '[]') } catch { return [] } }
/**
 * An answer was taken back: the next push marks it undone on the server, so other devices drop it too. Always, as its review may
 * be there already without this browser knowing: a push under way, or one that failed halfway (as iOS).
 */
export function undone(cardId: string, review: Date, at = new Date()) {
  if (!useSync.getState().key) return
  localStorage.setItem(UNDONE, JSON.stringify([...undoneQueue(), [cardId, review.getTime(), at.getTime()]]))
  soon()
}

async function collect(since: number, device: string, old: Awaited<ReturnType<typeof oldAnswers>>): Promise<Change[]> {
  const pick = <T,>(t: { toArray(): Promise<T[]>; where(i: string): any }): Promise<T[]> =>
    since === 0 ? t.toArray() : t.where('updatedAt').above(since).toArray()
  const own = (r: any) => since === 0 || !r.remote
  type Stamped<T> = T & { updatedAt?: number; remote?: number }
  // Deletes kept from older builds (unsaved rows) go once, whenever they were made.
  const unsent = !localStorage.getItem(DELETES_PUSHED)
  const [cards, reviews, days, lessons, savedNew, listRows, earned, savedOld] = await Promise.all([
    pick<StoredCard>(db.cards), pick<StoredReview>(db.reviews), pick<DayLog & { updatedAt?: number }>(db.days), pick<LessonState>(db.lessonState),
    pick<Stamped<SavedWord>>(db.saved), pick<Stamped<WordList>>(db.lists), pick<Stamped<Earned>>(db.earned),
    unsent ? db.saved.filter((w) => !w.savedAt).toArray() as Promise<Stamped<SavedWord>[]> : [],
  ])
  const saved = [...new Map([...savedOld, ...savedNew].map((w) => [w.wordId, w])).values()]
  const gone = (id: string, at: number): Change => ({ kind: 'saved', id, data: null, updatedAt: at, deleted: true })
  return [
    ...cards.filter(own).map((c): Change => ({ kind: 'card', id: c.id, data: { ...plain(c), id: c.id }, updatedAt: cardStamp(c) })),
    ...lessons.filter(own).map((l): Change => ({ kind: 'lesson', id: l.lessonId, data: plain(l), updatedAt: lessonStamp(l) })),
    ...reviews.filter(own).map((r): Change => ({ kind: 'review', id: `${r.cardId}@${new Date(r.review).toISOString()}`, data: plain(r), updatedAt: r.updatedAt ?? (ms(r.review) || 1) })),
    ...days.map((d): Change => ({ kind: 'day', id: `${d.date}@${device}`, data: { date: d.date, seconds: d.seconds }, updatedAt: d.updatedAt ?? 1 })),
    ...saved.filter(own).map((w): Change => w.savedAt
      ? { kind: 'saved', id: w.wordId, data: { wordId: w.wordId, savedAt: w.savedAt, lists: inLists(w) }, updatedAt: w.updatedAt ?? w.savedAt }
      : gone(w.wordId, w.updatedAt ?? 1)),
    // shortcut: collections ride on the "saved" kind, as older Workers accept no new kinds; give them a kind of their
    // own once no device runs a build from before collections.
    ...listRows.filter(own).map((l): Change => l.removed ? gone(`list:${l.id}`, l.updatedAt ?? 1) : {
      kind: 'saved', id: `list:${l.id}`, updatedAt: l.updatedAt ?? l.created,
      data: { wordId: `list:${l.id}`, savedAt: null, list: { name: l.name, icon: l.icon ?? null, color: l.color ?? null, created: l.created } },
    }),
    // shortcut: badges ride on the "setting" kind, as older Workers accept no new kinds (see collections above).
    ...earned.filter(own).map((e): Change => ({ kind: 'setting', id: `achievement:${e.id}`, data: { value: e.at }, updatedAt: e.updatedAt ?? e.at })),
    ...collectSettings(since),
    // Before the deletes: no device may miss the answers without having the row that counts them.
    ...(since === 0 ? await db.archive.toArray() : old.rows).map((a): Change => ({ kind: 'setting', id: `archive:${a.cardId}`, data: plain(a), updatedAt: ms(a.last_review) })),
    ...old.old.map((r): Change => ({ kind: 'review', id: `${r.cardId}@${new Date(r.review).toISOString()}`, data: null, updatedAt: Date.now(), deleted: true })),
    ...undoneQueue().map(([cardId, review, at]): Change => {
      const when = new Date(review).toISOString()
      return { kind: 'review', id: `${cardId}@${when}`, data: { cardId, review: when, undone: true }, updatedAt: at }
    }),
  ]
}

const date = (v: unknown) => { const d = new Date(v as string); if (typeof v !== 'string' || !Number.isFinite(d.getTime())) throw 0; return d }
const num = (v: unknown) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw 0; return v }
const dayKey = (v: unknown) => { if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw 0; return v }

/** Turns a pulled record back into a row, or throws when it is malformed (it is then skipped). */
function revive(c: Change): any {
  const d = c.data ?? {}
  switch (c.kind) {
    case 'card': {
      if (d.kind !== 'flash' || typeof d.ref !== 'string' || c.id !== `flash:${d.ref}` || typeof d.lessonId !== 'string') throw 0
      const state = num(d.state); if (state > 3) throw 0
      return { ...d, id: c.id, due: date(d.due), last_review: d.last_review == null ? undefined : date(d.last_review), createdAt: date(d.createdAt),
        stability: num(d.stability), difficulty: num(d.difficulty), elapsed_days: num(d.elapsed_days ?? 0), scheduled_days: num(d.scheduled_days ?? 0),
        reps: num(d.reps ?? 0), lapses: num(d.lapses ?? 0), learning_steps: num(d.learning_steps ?? 0), state }
    }
    case 'review': {
      const rating = num(d.rating); if (rating < 1 || rating > 4 || typeof d.cardId !== 'string') throw 0
      return { ...d, rating, due: date(d.due), review: date(d.review), date: dayKey(d.date), state: num(d.state) }
    }
    case 'lesson': {
      if (d.lessonId !== c.id || typeof d.done !== 'object' || !d.done) throw 0
      const done: LessonState['done'] = {}
      if (d.done.vocab != null) done.vocab = num(d.done.vocab)
      if (d.done.pronunciation != null) done.pronunciation = num(d.done.pronunciation)
      return { lessonId: c.id, done, ...(d.skipped ? { skipped: true } : {}) }
    }
    case 'day': return { date: dayKey(d.date), seconds: num(d.seconds) }
    case 'saved': {
      if (d.wordId !== c.id) throw 0
      if (c.id.startsWith('list:')) {
        const l = d.list ?? {}, id = c.id.slice(5)
        if (!id || id === DEFAULT_LIST) throw 0
        if (l.removed === true) return { id, removed: true }
        if (typeof l.name !== 'string' || !l.name) throw 0
        const key = (v: unknown) => (typeof v === 'string' ? v : undefined)
        return { id, name: l.name, icon: key(l.icon), color: key(l.color), created: typeof l.created === 'number' ? l.created : c.updatedAt }
      }
      const lists = Array.isArray(d.lists) ? d.lists.filter((x: unknown) => typeof x === 'string') : undefined
      return d.savedAt == null ? { wordId: c.id } : { wordId: c.id, savedAt: num(d.savedAt), ...(lists ? { lists } : {}) }
    }
  }
}

/**
 * Whether a card's schedule already counts every one of its reviews. It is then kept: each app spreads its due dates in its
 * own way, so replaying it here would move the word to another day than on the device that answered it.
 */
const covers = (card: StoredCard, reviews: StoredReview[], folded = 0) =>
  card.reps === reviews.length + folded && ms(card.last_review) === Math.max(...reviews.map((r) => ms(r.review)))

async function apply(changes: Change[], device: string) {
  // First: the answers these count are neither kept nor taken in again.
  await take(changes.flatMap((c) => (c.kind === 'setting' && c.id.startsWith('archive:') && parseArchive(c.data)) || []))
  await db.transaction('rw', [db.cards, db.reviews, db.archive, db.lessonState, db.remoteDays, db.saved, db.lists, db.earned], async (tx) => {
    (tx as any).__remote = true
    // Cards whose card row or reviews changed here: rebuilt from the merged review log at the end.
    const touched = new Set<string>()
    for (const c of changes) {
      if (isOldRecord(c)) continue
      // An answer taken back on the device that gave it. No rating, so revive would skip it.
      if (c.kind === 'review' && !c.deleted && c.data?.undone === true) {
        const at = new Date(c.data.review).getTime()
        if (typeof c.data.cardId !== 'string' || !Number.isFinite(at)) continue
        const gone = await db.reviews.where('cardId').equals(c.data.cardId).filter((r) => new Date(r.review).getTime() === at).primaryKeys()
        if (gone.length) { await db.reviews.bulkDelete(gone); touched.add(c.data.cardId) }
        continue
      }
      if (c.kind === 'setting') {
        const id = /^achievement:(.+)$/.exec(c.id)?.[1], at = c.data?.value
        if (!id || typeof at !== 'number' || !(at > 0)) continue
        const local = await db.earned.get(id)
        if (!local) await db.earned.add({ id, at, updatedAt: c.updatedAt, remote: 1 } as Earned)
        else if (at < local.at) await db.earned.update(id, { at })
        continue
      }
      let row: any
      try { row = c.deleted ? null : revive(c) } catch { continue }
      const stamp = { updatedAt: c.updatedAt, remote: 1 }
      if (c.kind === 'card') {
        const local = await db.cards.get(c.id)
        // As new as the one here: the same answer, with the schedule the device that gave it showed (see `covers`).
        if (local && cardStamp(local) > c.updatedAt) continue
        if (row) { await db.cards.put({ ...row, ...stamp }); touched.add(c.id) } else if (local) await db.cards.delete(c.id)
      } else if (c.kind === 'lesson') {
        const local = await db.lessonState.get(c.id)
        if (local && lessonStamp(local) >= c.updatedAt) continue
        if (row) await db.lessonState.put({ ...row, ...stamp }); else if (local) await db.lessonState.delete(c.id)
      } else if (c.kind === 'saved' && row && c.id.startsWith('list:')) {
        const local = await db.lists.get(row.id) as (WordList & { updatedAt?: number }) | undefined
        if (local && (local.updatedAt ?? local.created) >= c.updatedAt) continue
        if (row.removed) { if (local) await db.lists.delete(row.id) } else await db.lists.put({ ...row, ...stamp })
      } else if (c.kind === 'saved' && row) {
        const local = await db.saved.get(c.id) as (SavedWord & { updatedAt?: number }) | undefined
        if (local && (local.updatedAt ?? local.savedAt ?? 0) >= c.updatedAt) continue
        // Unsaved elsewhere (an older build's way of deleting): the row goes. An older app sends no collections: keep these.
        if (!row.savedAt) { if (local) await db.saved.delete(c.id) }
        else await db.saved.put({ ...row, lists: row.lists ?? local?.lists, ...stamp })
      } else if (c.kind === 'review' && row) {
        const at = row.review.getTime()
        if (at <= ((await db.archive.get(row.cardId))?.last_review.getTime() ?? 0)) continue
        const dup = await db.reviews.where('cardId').equals(row.cardId).filter((r) => new Date(r.review).getTime() === at).count()
        if (!dup) { await db.reviews.add({ ...row, ...stamp }); touched.add(row.cardId) }
      } else if (c.kind === 'day' && row && !c.id.endsWith(`@${device}`)) {
        const local = await db.remoteDays.get(c.id)
        if (!local || local.updatedAt < c.updatedAt) await db.remoteDays.put({ id: c.id, ...row, updatedAt: c.updatedAt })
      }
    }
    // The review log holds every answer from every device, so a touched card missing some is replayed from it. Its stamps are
    // kept: every device merges the same log itself, so there is nothing new to push.
    // shortcut: replays with today's retention, so a card whose history spans a retention change gets today's schedule.
    const scheduler = getScheduler()
    for (const id of touched) {
      const local = await db.cards.get(id)
      const reviews = await db.reviews.where('cardId').equals(id).toArray()
      const archive = await db.archive.get(id)
      if (!local || !reviews.length || covers(local, reviews, archive?.reps)) continue
      await db.cards.put({ ...replayCard(scheduler, local, reviews, archive), updatedAt: local.updatedAt, remote: local.remote })
    }
  })
}

// ---- The round trip. ----

/** What the server stores: the id hidden, `{id, data}` sealed. */
async function lock(keys: SyncKeys, c: Change) {
  const hid = await hideId(keys, c.kind, c.id)
  if (c.deleted) return { kind: c.kind, id: hid, data: null, updatedAt: c.updatedAt, deleted: true }
  return { kind: c.kind, id: hid, data: await seal(keys, c.kind, hid, { id: c.id, data: c.data }), updatedAt: c.updatedAt }
}

/** Null for a record this key can't open (another key's, or tampered with). */
async function unlock(keys: SyncKeys, c: Change): Promise<Change | null> {
  if (c.deleted || typeof c.data !== 'string') return null
  try {
    const { id, data } = await open(keys, c.kind, c.id, c.data)
    return typeof id === 'string' && (await hideId(keys, c.kind, id)) === c.id ? { kind: c.kind, id, data, updatedAt: c.updatedAt } : null
  } catch { return null }
}

/** A record of the removed HSK 2.0 course (`hsk2-…` word or lesson, or an answer to one). */
const isOldRecord = (c: Change) => c.id.includes('hsk2-') || String(c.data?.cardId ?? '').includes('hsk2-')

type Reply = { changes: Change[]; cursor: number; more: boolean; empty?: boolean }
async function post(keys: SyncKeys, body: { since: number; device: string; changes: unknown[] }): Promise<Reply> {
  const res = await fetch(`${SYNC_URL}/sync`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${keys.auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (res.status === 401) throw new Error('This Sync Key is not valid.')
  if (!res.ok) throw new Error(`Sync failed (${res.status}).`)
  return res.json()
}

/**
 * Saved words and collections deleted on another device. Their ids are hidden and their data is gone, so each is matched
 * against the hidden ids of the rows here. A word's own record says which collections it is still in.
 */
async function forget(keys: SyncKeys, gone: Change[]) {
  if (!gone.length) return
  const [words, lists] = await Promise.all([db.saved.toArray(), db.lists.toArray()])
  const rows = new Map<string, { table: 'saved' | 'lists'; key: string; at: number }>()
  for (const w of words as (SavedWord & { updatedAt?: number })[]) rows.set(await hideId(keys, 'saved', w.wordId), { table: 'saved', key: w.wordId, at: w.updatedAt ?? w.savedAt ?? 0 })
  for (const l of lists as (WordList & { updatedAt?: number })[]) rows.set(await hideId(keys, 'saved', `list:${l.id}`), { table: 'lists', key: l.id, at: l.updatedAt ?? l.created })
  await db.transaction('rw', [db.saved, db.lists], async () => {
    for (const c of gone) {
      const r = rows.get(c.id)
      if (r && r.at < c.updatedAt) await db[r.table].delete(r.key)
    }
  })
}

/** Set once the unsaved rows kept from older builds have been pushed as deletes; cleared with the key. */
const DELETES_PUSHED = 'hanyu-sync-deletes-pushed'

/** Set once this key's HSK 2.0 records on the server are emptied; cleared with the key. */
const PURGED = 'hanyu-sync-hsk2-purged'

/**
 * Once per key: reads every record on the server (as another device, so this device's own come back too) and
 * replaces each HSK 2.0 one with an empty tombstone, which every device skips.
 */
async function purgeOldCourse(keys: SyncKeys, device: string) {
  const reader = `${device.slice(0, 50)}-purge`
  const dead: Change[] = []
  let since = 0
  for (let more = true; more;) {
    const body = await post(keys, { since, device: reader, changes: [] })
    for (const c of body.changes) {
      const open = await unlock(keys, c)
      if (open && isOldRecord(open)) dead.push({ kind: c.kind, id: c.id, data: null, updatedAt: Date.now(), deleted: true })
    }
    since = body.cursor; more = body.more
  }
  for (let i = 0; i < dead.length; i += 500) await post(keys, { since, device: reader, changes: dead.slice(i, i + 500) })
  localStorage.setItem(PURGED, '1')
}

let running: Promise<void> | null = null
let again = false

/** Pushes local changes and pulls the rest; safe to call any time (calls during a sync queue one more run). */
export function sync(): Promise<void> {
  if (running) { again = true; return running }
  running = run().finally(() => {
    running = null
    if (again) { again = false; void sync() }
  })
  return running
}

async function run() {
  const { key, device } = useSync.getState(), began = epoch
  if (!key) return take((await oldAnswers()).rows)
  if (!navigator.onLine) return
  useSync.setState({ status: 'syncing', error: null })
  try {
    const keys = await deriveKeys(key)
    const meta = (await db.syncMeta.get('main')) ?? { id: 'main' as const, cursor: 0, lastPushAt: 0 }
    const started = Date.now()
    // Old answers are folded only by a device that synced since they were given: it has the others' old answers too.
    const old = meta.lastPushAt > cutoff().getTime() ? await oldAnswers() : { rows: [], old: [] }
    const pending = await collect(meta.lastPushAt, device, old)
    let cursor = meta.cursor
    const pulled: Change[] = []
    for (let i = 0, more = true; i < pending.length || more; i += 500) {
      const body = await post(keys, { since: cursor, device, changes: await Promise.all(pending.slice(i, i + 500).map((c) => lock(keys, c))) })
      if (epoch !== began) return
      // The server holds nothing for this key (dropped after 15 idle days): start over, sending everything this device has.
      if (body.empty && meta.lastPushAt > 0) {
        await db.syncMeta.put({ id: 'main', cursor: 0, lastPushAt: 0 })
        again = true
        useSync.setState({ status: 'idle' })
        return
      }
      await forget(keys, body.changes.filter((c) => c.deleted && c.kind === 'saved'))
      pulled.push(...(await Promise.all(body.changes.map((c) => unlock(keys, c)))).filter((c): c is Change => c !== null))
      cursor = body.cursor; more = body.more
    }
    // All pages at once: a card's reviews can come a page after it.
    applySettings(pulled)
    await apply(pulled, device)
    // Only now that the server has the folded rows: until then the answers stay, and a failed sync loses nothing.
    await take(old.rows)
    if (epoch !== began) return
    await db.syncMeta.put({ id: 'main', cursor, lastPushAt: started })
    // Pushed: drop the undone reviews this run carried, keeping any taken back while it ran.
    localStorage.setItem(UNDONE, JSON.stringify(undoneQueue().filter((u) => u[2] >= started)))
    // Their deletes are on the server now: the rows go here too.
    await db.saved.filter((w: any) => !w.savedAt && (w.updatedAt ?? 0) < started).delete()
    await db.lists.filter((l: any) => !!l.removed && (l.updatedAt ?? 0) < started).delete()
    localStorage.setItem(DELETES_PUSHED, '1')
    if (!localStorage.getItem(PURGED)) await purgeOldCourse(keys, device)
    useSync.setState({ status: 'idle', lastSync: Date.now() })
  } catch (e) {
    if (epoch !== began) return
    useSync.setState({ status: 'error', error: e instanceof Error && e.message ? e.message : 'Could not reach the sync server.' })
  }
}

/**
 * Syncs the moment another device of this key pushes (the server's /live), so a card answered there leaves the queue here.
 * For while the review is open; returns what stops it. A server without /live only means the usual syncs.
 */
export function listen(key: string): () => void {
  let stopped = false, socket: WebSocket | undefined, retry: ReturnType<typeof setTimeout> | undefined, wait = 2000
  const connect = async () => {
    const { auth } = await deriveKeys(key)
    if (stopped) return
    const ws = socket = new WebSocket(`${SYNC_URL.replace(/^http/, 'ws')}/live?device=${useSync.getState().device}`, ['baobao', auth])
    let beat: ReturnType<typeof setInterval> | undefined, answered = true
    ws.onopen = () => {
      wait = 2000
      // What was pushed while nobody listened.
      void sync()
      // A connection lost without a word (Wi-Fi gone, laptop slept) is only noticed by asking.
      beat = setInterval(() => { if (answered) { answered = false; ws.send('ping') } else ws.close() }, 30_000)
    }
    ws.onmessage = (e) => { answered = true; if (e.data === 'new') void sync() }
    ws.onclose = () => {
      clearInterval(beat)
      if (stopped) return
      retry = setTimeout(() => void connect(), wait * (0.5 + Math.random() / 2))
      wait = Math.min(wait * 2, 60_000)
    }
  }
  void connect()
  return () => { stopped = true; clearTimeout(retry); socket?.close() }
}

/** Reads a key from a pairing link (`#sync=KEY`), then syncs on open, focus, reconnect and when the tab hides. */
export function startSync() {
  const m = location.hash.match(/^#sync=([A-Za-z2-7-]+)$/)
  if (m) {
    history.replaceState(null, '', location.pathname + location.search)
    const key = normalizeKey(m[1])
    if (key && key !== useSync.getState().key) void setSyncKey(key)
  }
  void sync()
  window.addEventListener('focus', () => void sync())
  window.addEventListener('online', () => void sync())
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void sync() })
}
