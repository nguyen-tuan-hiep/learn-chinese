import { createEmptyCard, fsrs, generatorParameters, GenSeedStrategyWithCardId, State, StrategyMode, type Card, type Grade, type ReviewLog } from 'ts-fsrs'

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
  })).useStrategy(StrategyMode.SEED, GenSeedStrategyWithCardId('id'))
}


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
