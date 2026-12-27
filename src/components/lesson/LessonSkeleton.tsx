import { Block, SkeletonPage } from '@/components/ui/Skeleton'

/** Loading placeholder shaped like the lesson page: back button, hero, filter, grid of word cards. */
export function LessonSkeleton() {
  return <SkeletonPage label="Loading lesson" className="w-full min-w-0 space-y-[18px] pt-5 pb-6 md:pt-0">
    <Block className="size-[3.25rem] rounded-full" />
    <Block className="glass h-64 rounded-[34px]" />
    <Block className="h-12 rounded-2xl" />
    <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3.5">{Array.from({ length: 6 }, (_, i) => <Block key={i} className="h-[8.5rem] rounded-[22px]" />)}</div>
  </SkeletonPage>
}
