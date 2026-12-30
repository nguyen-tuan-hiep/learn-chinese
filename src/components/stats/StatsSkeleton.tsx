import { LargeTitle } from '@/components/ui/PageHeader'
import { Block, SkeletonPage } from '@/components/ui/Skeleton'

/** Placeholder with the outline of the Stats page: a header, then cards under small headings. */
export function StatsSkeleton() {
  return <SkeletonPage label="Loading stats" className="w-full min-w-0 pt-3 pb-10 sm:pt-4 md:pt-0">
    <LargeTitle eyebrow="Your progress" title="Stats" pose="stats" />
    {['h-24', 'h-40', 'h-88', 'h-80'].map((h, i) => <Block key={i} className={`mt-14 rounded-[1.625rem] ${h}`} />)}
  </SkeletonPage>
}
