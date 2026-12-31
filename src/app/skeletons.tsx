import { matchPath } from 'react-router-dom'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import { PageHeader } from '@/components/ui/PageHeader'
import { Block, Line, SkeletonPage } from '@/components/ui/Skeleton'
import { CourseSkeleton } from '@/components/course/CourseSkeleton'
import { LessonSkeleton } from '@/components/lesson/LessonSkeleton'
import { ReviewSkeleton } from '@/components/review/ReviewSkeleton'
import { StatsSkeleton } from '@/components/stats/StatsSkeleton'
import { SettingsSkeleton } from '@/components/settings/SettingsSkeleton'

/*
 * Loading placeholders, one per page. Each one reuses the page's own wrappers, spacing and fixed text,
 * and only replaces what depends on saved progress, so the real page lands in the same place.
 */

export function HomeSkeleton() {
  return <SkeletonPage label="Loading home" className="w-full min-w-0 space-y-5 pt-3 pb-6 sm:pt-4 md:pt-0">
    <div className="flex items-center gap-3"><LiveMascot mood="happy" waves level size={96} className="-my-2.5" /><Block className="h-19 flex-1 rounded-[1.25rem]" /></div>
    <div className="grid gap-x-4 gap-y-5 md:grid-cols-2"><Block className="h-36 rounded-[1.625rem] md:order-2 md:h-48" /><Block className="h-48 rounded-[1.625rem]" /></div>
    <div><h2 className="section-title mb-4 pt-2">HSK journey</h2><Block className="h-22 rounded-[1.625rem]" /></div>
  </SkeletonPage>
}

export function PronunciationSkeleton() {
  return <SkeletonPage label="Loading pronunciation" className="w-full min-w-0 space-y-5 pt-3 pb-10 sm:pt-4 md:pt-0">
    <PageHeader eyebrow="Tones and pinyin" title="Pronunciation" pose="tones" />
    <h2 className="section-title mb-4 pt-2">The tones</h2>
    <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3">
      {[0, 1, 2, 3, 4].map((i) => <Block key={i} className={`h-52 rounded-[1.625rem] ${i === 4 ? 'max-md:col-span-2' : ''}`} />)}
    </div>
  </SkeletonPage>
}

/** Generic placeholder for pages without their own. */
export function PageSkeleton() {
  return <SkeletonPage label="Loading" className="w-full min-w-0 space-y-6 pt-3 pb-10 sm:pt-4 md:pt-0">
    <div><Line className="text-xs" w="6rem" /><Line className="mt-2 text-3xl sm:text-4xl" w="12rem" /><Line className="mt-2" w="min(100%, 24rem)" /></div>
    <Block className="h-40 rounded-[var(--radius-card)]" />
    <Block className="h-64 rounded-[var(--radius-card)]" />
  </SkeletonPage>
}

/** The placeholder for whichever page is loading, used while a page's code is still downloading. */
export function RouteSkeleton({ pathname }: { pathname: string }) {
  if (pathname === '/') return <HomeSkeleton />
  if (pathname === '/lesson') return <CourseSkeleton />
  if (matchPath('/lesson/:id', pathname)) return <LessonSkeleton />
  if (pathname === '/review') return <ReviewSkeleton />
  if (pathname === '/stats') return <StatsSkeleton />
  if (pathname === '/pronunciation') return <PronunciationSkeleton />
  if (pathname === '/settings') return <SettingsSkeleton />
  if (pathname === '/explore') return <div role="status" aria-label="Loading" className="h-dvh bg-[#ddf4ff] md:h-[calc(100dvh-1.5rem)] md:rounded-[2.5rem] dark:bg-[#17303f]" />
  return <PageSkeleton />
}
