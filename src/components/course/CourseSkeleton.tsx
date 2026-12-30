import { LargeTitle } from '@/components/ui/PageHeader'
import { Block, SkeletonPage } from '@/components/ui/Skeleton'

/** Placeholder with the real page's shape: header, the lesson to continue, and a card per level. */
export function CourseSkeleton() {
  return <SkeletonPage label="Loading lessons" className="w-full min-w-0 space-y-5 pt-3 pb-12 sm:pt-4 md:pt-0">
    <LargeTitle eyebrow="New HSK 3.0" title="Lessons" pose="graduate" />
    <Block className="h-48 rounded-[1.625rem]" />
    <h2 className="section-title pt-2">Levels</h2>
    {[0, 1, 2].map((i) => <Block key={i} className="h-18 rounded-[1.625rem]" />)}
  </SkeletonPage>
}
