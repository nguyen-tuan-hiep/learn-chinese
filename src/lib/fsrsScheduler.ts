import { createEmptyCard, fsrs, generatorParameters, GenSeedStrategyWithCardId, StrategyMode, type Card, type Grade } from 'ts-fsrs'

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
 * A card's schedule rebuilt from all its reviews, oldest first, from a new card. Sync uses it to merge answers given on
 * different devices: newer-wins alone would drop one side's answers when both reviewed the same word between syncs.
 * `base` keeps the card's identity (its id also seeds the fuzz, as when answering).
 */
export function replayCard<T extends { createdAt: Date }>(
  scheduler: ReturnType<typeof createFsrs6Scheduler>, base: T, reviews: readonly { review: Date | string | number; rating: number }[],
): T & Card {
  const ordered = [...reviews].sort((a, b) => new Date(a.review).getTime() - new Date(b.review).getTime())
  let card = { ...base, ...createEmptyCard(base.createdAt) }
  for (const r of ordered) card = { ...card, ...scheduler.next(card, new Date(r.review), r.rating as Grade).card }
  return card
}
