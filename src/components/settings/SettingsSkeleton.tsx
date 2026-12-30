import { LargeTitle } from '@/components/ui/PageHeader'
import { Block, SkeletonPage } from '@/components/ui/Skeleton'

/** Placeholder with the same outline as SettingsPage: a header and three groups of rows. */
export function SettingsSkeleton() {
  return <SkeletonPage label="Loading settings" className="w-full min-w-0 pt-3 pb-10 sm:pt-4 md:pt-0">
    <LargeTitle eyebrow="Make it yours" title="Settings" pose="settings" />
    {['h-26', 'h-52', 'h-26'].map((h, i) => <Block key={i} className={`mt-12 rounded-[1.625rem] ${h}`} />)}
  </SkeletonPage>
}
