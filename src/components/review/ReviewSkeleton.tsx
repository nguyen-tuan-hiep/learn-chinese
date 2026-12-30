import { Block, SkeletonPage } from '@/components/ui/Skeleton'
import { LargeTitle } from '@/components/ui/PageHeader'
import { ReviewMascot } from '@/components/mascot/RatingReaction'

// Whether the deck had cards last time, so the placeholder can take the matching shape.
const DECK_KEY = 'hanyu:review-has-deck'
/** Remember whether the review deck had cards, to pick the matching skeleton next load. */
export function rememberReviewDeck(hasCards: boolean) {
  try { localStorage.setItem(DECK_KEY, hasCards ? '1' : '0') } catch { /* storage unavailable */ }
}
function hadReviewDeck() {
  try { return localStorage.getItem(DECK_KEY) === '1' } catch { return false }
}

/** Placeholder shaped like the review page (deck or empty state). */
export function ReviewSkeleton() {
  return <SkeletonPage label="Loading review cards" className="w-full min-w-0 space-y-5 pt-3 pb-10 sm:pt-4 md:pt-0">
    <LargeTitle eyebrow="Spaced repetition" title="Review" mascot={<ReviewMascot />} />
    {hadReviewDeck() && <><Block className="h-15 rounded-[1.25rem]" /><Block className="h-4 rounded-full" /></>}
    <Block className="h-72 rounded-[2.25rem]" />
  </SkeletonPage>
}
