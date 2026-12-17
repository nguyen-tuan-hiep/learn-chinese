import { BOOKS, WORDS, type Book } from '@/data/course'
import { db, type DayLog, type LessonState, type StoredCard } from './db'
import { dateKey } from './progress'
import { MATURE_DAYS } from './srs'
import { answerCount } from './reviewArchive'

/** Badges, with the same ids, goals and rules as the iOS app (Model/Achievements.swift): both sync the same rows. */
export const KINDS = ['streak', 'words', 'levels', 'known', 'reviews', 'time'] as const
export type Kind = (typeof KINDS)[number]

export interface Achievement {
  /** Stored and synced: never change it. */
  id: string
  kind: Kind
  /** Days, words, reviews or hours; for a level, its words. */
  goal: number
  book?: Book
}

const GOALS: Record<Exclude<Kind, 'levels'>, number[]> = {
  streak: [3, 7, 14, 30, 100, 365],
  words: [10, 50, 200, 500, 1000, 1500],
  known: [10, 50, 100, 300, 700, 1500],
  reviews: [50, 250, 1000, 3000, 7000, 15000],
  time: [1, 5, 10, 30, 60, 100],
}

export const badgesOf = (kind: Kind): Achievement[] => kind === 'levels'
  ? BOOKS.map((book) => ({ id: `level-${book.name.replace('HSK ', '')}`, kind, goal: book.lessons.reduce((n, l) => n + l.words.length, 0), book }))
  : GOALS[kind].map((goal) => ({ id: `${kind}-${goal}`, kind, goal }))

export const ACHIEVEMENTS: Achievement[] = KINDS.flatMap(badgesOf)

/** "1,000 words learned", for the card and screen readers. */
export function sentence({ kind, goal, book }: Achievement): string {
  const n = goal.toLocaleString('en-US')
  switch (kind) {
    case 'streak': return `${n}-day streak`
    case 'words': return `${n} words learned`
    case 'levels': return `All of ${book!.name} learned`
    case 'known': return `${n} words remembered`
    case 'reviews': return `${n} reviews`
    case 'time': return goal === 1 ? '1 hour of study' : `${n} hours of study`
  }
}

const noon = (day: string) => new Date(`${day}T12:00:00`)

interface Progress { lessons: Iterable<LessonState>; cards: StoredCard[]; /** In order of date. */ days: DayLog[]; reviews: number }

/** How far each badge is, and when it was reached (ms), worked out from the progress itself. */
export function tally({ lessons, cards, days, reviews }: Progress): Map<string, { have: number; at?: number }> {
  const learned = new Map([...lessons].flatMap((l) => (l.done.vocab && WORDS.has(l.lessonId) ? [[l.lessonId, l.done.vocab] as const] : [])))
  const made = [...learned.values()].sort((a, b) => a - b)
  const known = cards.filter((c) => c.state === 2 && c.stability >= MATURE_DAYS && learned.has(c.ref)).length
  // How long the streak was on each study day.
  const runs: { date: string; length: number }[] = []
  for (const { date } of days.filter((d) => d.seconds >= 60)) {
    const last = runs.at(-1), next = last && noon(last.date)
    next?.setDate(next.getDate() + 1)
    runs.push({ date, length: last && next && dateKey(next) === date ? last.length + 1 : 1 })
  }
  let sum = 0
  const hours = days.map((d) => ({ date: d.date, hours: Math.floor((sum += d.seconds) / 3600) }))
  const on = (day?: { date: string }) => day && noon(day.date).getTime()

  return new Map(ACHIEVEMENTS.map(({ id, kind, goal, book }) => {
    switch (kind) {
      case 'streak': return [id, { have: Math.max(0, ...runs.map((r) => r.length)), at: on(runs.find((r) => r.length >= goal)) }]
      case 'words': return [id, { have: made.length, at: made[goal - 1] }]
      case 'levels': {
        const dates = book!.lessons.flatMap((l) => l.words.flatMap((w) => learned.get(w.id) ?? []))
        return [id, { have: dates.length, at: dates.length === goal ? Math.max(...dates) : undefined }]
      }
      case 'known': return [id, { have: known, at: known >= goal ? Date.now() : undefined }]
      case 'reviews': return [id, { have: reviews, at: reviews >= goal ? Date.now() : undefined }]
      case 'time': return [id, { have: Math.floor(sum / 3600), at: on(hours.find((h) => h.hours >= goal)) }]
    }
  }))
}

const BEGUN = 'hanyu-achievements-begun'

/**
 * Writes down the badges reached since last time and returns them. The first time, progress from before badges existed
 * earns its own quietly: nothing is returned.
 */
export async function checkAchievements(progress: Omit<Progress, 'reviews'>): Promise<Achievement[]> {
  const fresh = await db.transaction('rw', [db.earned, db.reviews, db.archive], async () => {
    const had = new Set(await db.earned.toCollection().primaryKeys())
    const missing = ACHIEVEMENTS.filter((a) => !had.has(a.id))
    if (!missing.length) return []
    const reviews = await answerCount(), folded = reviews - await db.reviews.count()
    const reached = tally({ ...progress, reviews })
    const out = missing.filter((a) => reached.get(a.id)!.at)
    for (const a of out) {
      // The answer that reached it gives the day, unless it is so old that it was folded away.
      const nth = a.kind === 'reviews' && a.goal > folded ? await db.reviews.orderBy('date').offset(a.goal - 1 - folded).first() : null
      await db.earned.add({ id: a.id, at: nth ? new Date(nth.review).getTime() : reached.get(a.id)!.at! })
    }
    return out
  })
  const first = !localStorage.getItem(BEGUN)
  localStorage.setItem(BEGUN, '1')
  return first ? [] : fresh
}

/** After erasing or restoring: what the new progress already has is earned quietly again. */
export const startAchievementsOver = () => localStorage.removeItem(BEGUN)

if (import.meta.env.DEV) {
  const ids = [...WORDS.keys()].slice(0, 12)
  const t = tally({
    lessons: ids.map((lessonId, i) => ({ lessonId, done: { vocab: i + 1 } })), cards: [], reviews: 50,
    days: ['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-03'].map((date) => ({ date, seconds: 1300 })),
  })
  console.assert(t.get('words-10')!.at === 10 && !t.get('words-50')!.at && t.get('words-50')!.have === 12, 'words badges')
  console.assert(t.get('streak-3')!.at === noon('2026-03-01').getTime() && !t.get('streak-7')!.at && t.get('time-1')!.at === noon('2026-03-01').getTime(), 'day badges')
  console.assert(!!t.get('reviews-50')!.at && !t.get('reviews-250')!.at && new Set(ACHIEVEMENTS.map((a) => a.id)).size === ACHIEVEMENTS.length, 'review badges and ids')
}
