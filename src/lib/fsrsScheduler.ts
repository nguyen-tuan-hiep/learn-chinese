import { createEmptyCard, fsrs, generatorParameters, GenSeedStrategyWithCardId, State, StrategyMode, type Card, type Grade, type ReviewLog } from 'ts-fsrs'
import { studyDay } from './progress'

export const FSRS_MODEL_VERSION = 'FSRS-6' as const
export const FSRS_WEIGHTS = [...generatorParameters().w]

export interface FsrsSchedulerOptions {
  desiredRetention: number
  maximumInterval: number
  weights?: readonly number[]
}
export function createFsrs6Scheduler(options: FsrsSchedulerOptions) {
  const weights = options.weights && [17, 19, 21].includes(options.weights.length)
    ? options.weights
    : FSRS_WEIGHTS
  return fsrs(generatorParameters({
    w: weights,
    request_retention: Math.min(0.99, Math.max(0.7, options.desiredRetention)),
    maximum_interval: Math.min(36500, Math.max(1, Math.round(options.maximumInterval))),
    enable_fuzz: true,
  })).useStrategy(StrategyMode.SEED, function () {
    // ts-fsrs counts the days since the last review by UTC date. Count study days (from 4 a.m. local), as on iOS: this runs
    // right after it has counted them, and before it uses them.
    const s = this as unknown as { last: Card; current: Card; review_time: Date; elapsed_days: number }
    if (s.last.state !== State.New && s.last.last_review) s.elapsed_days = s.current.elapsed_days = daysBetween(s.last.last_review, s.review_time)
    return seed.call(this)
  })
}

const seed = GenSeedStrategyWithCardId('id')

/** Study days from one time to another: 1 means "tomorrow". Rounded, as a day the clocks change isn't 24 hours. */
export const daysBetween = (a: Date, b: Date) => Math.max(0, Math.round((studyDay(b).getTime() - studyDay(a).getTime()) / 86_400_000))


/**
 * A card's schedule rebuilt from its reviews, oldest first, starting `from` what its older, folded ones left (see
 * lib/reviewArchive), else from the card as the oldest review found it (each review records it, `due` being its last review
 * then). Sync uses it to merge answers given on different devices: newer-wins alone would drop one side's answers when both reviewed the same word between syncs.
 * `base` keeps the card's identity (its id also seeds the fuzz, as when answering).
 */
export function replayCard<T extends { createdAt: Date }>(
  scheduler: ReturnType<typeof createFsrs6Scheduler>, base: T,
  reviews: readonly (Pick<ReviewLog, 'state' | 'stability' | 'difficulty' | 'learning_steps'> & { review: Date | string | number; due: Date | string | number; rating: number })[],
  from?: { state: number; stability: number; difficulty: number; learning_steps: number; reps: number; lapses: number; last_review: Date },
): T & Card {
  const ordered = [...reviews].sort((a, b) => new Date(a.review).getTime() - new Date(b.review).getTime())
  const first = ordered[0]
  let card = { ...base, ...createEmptyCard(base.createdAt) }
  if (from) {
    const { state, stability, difficulty, learning_steps, reps, lapses, last_review } = from
    card = { ...card, state, stability, difficulty, learning_steps, reps, lapses, last_review, due: last_review }
  } else if (first && first.state !== State.New) {
    const last = new Date(first.due)
    card = { ...card, state: first.state, stability: first.stability, difficulty: first.difficulty, learning_steps: first.learning_steps, last_review: last, due: last }
  }
  for (const r of ordered) card = { ...card, ...scheduler.next(card, new Date(r.review), r.rating as Grade).card }
  return card
}

if (import.meta.env.DEV) {
  // Also fails if a ts-fsrs update stops taking the count from the seed step above.
  const last = new Date(2026, 11, 16, 23), f = createFsrs6Scheduler({ desiredRetention: 0.9, maximumInterval: 36500 })
  const card = { ...createEmptyCard(last), state: State.Review, stability: 5, difficulty: 5, last_review: last, reps: 3 }
  const days = [[17, 3], [17, 4], [18, 3], [18, 4]].map(([d, h]) => f.next(card, new Date(2026, 11, d, h), 3))
  console.assert(days.map((r) => r.log.elapsed_days).join() === '0,1,1,2' && days[0].card.stability < days[1].card.stability, 'a study day starts at 4 a.m.', days)
}
