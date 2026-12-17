import { State } from 'ts-fsrs'
import { db, type ReviewArchive, type StoredCard, type StoredReview } from './db'
import { replayCard } from './fsrsScheduler'
import { getScheduler } from './srs'

/**
 * A word's answers older than 90 days, folded into one row: how many there were, and the card as the last of them left it.
 * Schedules are replayed from here on (replayCard), so they come out as if every old answer were still kept.
 * The iOS app folds the same answers the same way (its ReviewArchive); of two rows, the one reaching furthest wins.
 * shortcut: an answer first synced after another device folded past its time isn't counted; matters only for a device
 * that studied the same words for over 90 days without syncing.
 */

/** Answers from before this are folded. The start of a day, so the work comes once a day, not with every sync. */
export function cutoff(now = new Date()) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - 90)
  return d
}

const time = (v: unknown) => new Date(v as string | Date).getTime()

/** Folds one card's answers from before `before`, oldest first; null when it has none. */
export function fold(card: StoredCard | undefined, reviews: StoredReview[], have: ReviewArchive | undefined, before: Date): { row: ReviewArchive; old: StoredReview[] } | null {
  const sorted = [...reviews].sort((a, b) => time(a.review) - time(b.review))
  const n = sorted.filter((r) => time(r.review) < before.getTime()).length
  if (!n) return null
  const old = sorted.slice(0, n), next = sorted[n], last = new Date(old[n - 1].review)
  // The card right after the last of them, as the next answer found it (a review's `due` is the card's last review then), or
  // as it is now, with none since. When that was some other answer's doing (two devices' answers merged later), worked out
  // from the answers instead.
  const left = next ? { ...next, last_review: next.due } : card
  const m = left && left.state !== State.New && left.last_review && time(left.last_review) === last.getTime() ? left
    : replayCard(getScheduler(), card ?? { id: old[0].cardId, createdAt: new Date(old[0].review) }, old, have)
  const again = old.filter((r) => r.rating === 1)
  return {
    old,
    row: {
      cardId: old[0].cardId, reps: (have?.reps ?? 0) + n, again: (have?.again ?? 0) + again.length,
      lapses: (have?.lapses ?? 0) + again.filter((r) => r.state === State.Review).length,
      state: m.state, learning_steps: m.learning_steps ?? 0, stability: m.stability, difficulty: m.difficulty, last_review: last,
    },
  }
}

/** The rows to replace every answer older than 90 days, and those answers. Changes nothing yet: see `take`. */
export async function oldAnswers(now = new Date()) {
  const before = cutoff(now), rows: ReviewArchive[] = [], old: StoredReview[] = []
  // `date` is the local day; a day later than the cutoff's catches answers logged in another time zone.
  const day = new Date(before.getTime() + 2 * 86_400_000).toISOString().slice(0, 10)
  const ids = new Set((await db.reviews.where('date').below(day).toArray()).filter((r) => time(r.review) < before.getTime()).map((r) => r.cardId as string))
  for (const id of ids) {
    const f = fold(await db.cards.get(id), await db.reviews.where('cardId').equals(id).toArray(), await db.archive.get(id), before)
    if (f) { rows.push(f.row); old.push(...f.old) }
  }
  return { rows, old }
}

/** Keeps these rows where they reach further than what is here, and deletes the answers they count. */
export async function take(rows: ReviewArchive[]) {
  if (!rows.length) return
  await db.transaction('rw', [db.archive, db.reviews], async () => {
    for (const row of rows) {
      const have = await db.archive.get(row.cardId)
      if (have && have.last_review >= row.last_review) continue
      await db.archive.put(row)
      await db.reviews.where('cardId').equals(row.cardId).filter((r) => time(r.review) <= row.last_review.getTime()).delete()
    }
  })
}

/** Every answer ever given, those folded away included. */
export async function answerCount() {
  let n = await db.reviews.count()
  await db.archive.each((a) => { n += a.reps })
  return n
}

/** A row from a backup or another device, or null when it is malformed. */
export function parseArchive(v: any): ReviewArchive | null {
  const int = (x: unknown, min = 0, max = Infinity): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max
  const pos = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0
  if (!v || typeof v.cardId !== 'string' || !v.cardId.startsWith('flash:') || !int(v.reps, 1) || !int(v.again, 0, v.reps) || !int(v.lapses, 0, v.again)
    || !int(v.state, 1, 3) || !int(v.learning_steps) || !pos(v.stability) || !pos(v.difficulty)
    || typeof v.last_review !== 'string' || !Number.isFinite(Date.parse(v.last_review))) return null
  const { cardId, reps, again, lapses, state, learning_steps, stability, difficulty } = v
  return { cardId, reps, again, lapses, state, learning_steps, stability, difficulty, last_review: new Date(v.last_review) }
}

if (import.meta.env.DEV) {
  // Folding changes no number and no schedule: checked on a made-up history, answered one by one.
  const now = new Date('2027-01-15T10:00:00Z'), start = now.getTime() - 200 * 86_400_000, s = getScheduler()
  const base = { id: 'flash:w', createdAt: new Date(start) } as StoredCard
  let card = replayCard(s, base, [])
  const all = [3, 3, 3, 1, 3, 4, 1, 3, 3, 2].map((g, i) => {
    const at = new Date(start + i * 20 * 86_400_000 + 60_000), { card: next, log } = s.next(card, at, g as 1 | 2 | 3 | 4)
    card = { ...card, ...next }
    return { ...log, cardId: 'flash:w' }
  })
  const { row, old } = fold(card, all, undefined, cutoff(now))!
  const kept = all.filter((r) => !old.includes(r)), again = replayCard(s, base, kept, parseArchive(JSON.parse(JSON.stringify(row)))!)
  const same = (['due', 'stability', 'difficulty', 'state', 'reps', 'lapses', 'last_review'] as const).every((k) => String(again[k]) === String(card[k]))
  console.assert(old.length === 6 && kept.length === 4 && row.reps === 6 && row.again === 1 && same, 'a schedule replayed from the fold is the same', again, card)
}
