import { playSfx } from '@/lib/sfx'
import { useState } from 'react'
import { Corner } from '@/components/ui/Corner'
import { useSearchParams } from 'react-router-dom'
import { AlignLeft, BookX, Route } from 'lucide-react'
import { useCourse } from '@/lib/courseModel'
import { markLearned, setSkipped } from '@/lib/lessonState'
import { ButtonLink, Card } from '@/components/ui/Button'
import { LargeTitle } from '@/components/ui/PageHeader'
import { Rise, Stagger } from '@/components/ui/motion'
import { LevelPanel } from '@/components/course/LevelPanel'
import { LessonHero } from '@/components/home/LessonHero'
import { Segmented } from '@/components/ui/Segmented'
import { PrintMenu } from '@/components/course/PrintMenu'
import { useSettings } from '@/store/settings'
import { CourseSkeleton } from '@/components/course/CourseSkeleton'

/**
 * Lesson list for both HSK versions, driven by useCourse(): progress panel (sticky on wide screens) and one panel per level.
 * Deep links: `?stage=<level id>` or `?level=<n>` open only that level and scroll to it.
 */
export function CoursePage() {
  const course = useCourse()
  const [params] = useSearchParams()
  const [error, setError] = useState('')
  const focus = params.get('stage') ?? params.get('level')
  const { levels, loaded } = course
  const layout = useSettings((st) => st.lessonLayout)
  const setSettings = useSettings((st) => st.set)
  const skip = async (ids: string[], skipped: boolean) => {
    setError('')
    try { await setSkipped(ids, skipped) } catch { setError('Could not save the change. Please try again.') }
  }
  const learn = async (wordIds: string[], learned: boolean) => {
    setError('')
    try { await markLearned(wordIds, learned); if (learned) void playSfx('learned') } catch { setError('Could not save the change. Please try again.') }
  }
  if (!loaded) return <CourseSkeleton />
  const skippedCount = levels.reduce((n, l) => n + l.lessons.filter((x) => x.status === 'skipped').length, 0)
  const lessons = levels.flatMap((l) => l.lessons)
  return <div className="relative mx-auto w-full min-w-0 space-y-5 pt-3 pb-12 sm:pt-4 md:pt-0">
    {/* The printer at the top right, as the iOS top bar has it; on phones it sits in the app's own top bar. */}
    <Corner><PrintMenu /></Corner>
    {/* As iOS: the header, the lesson to continue, then the levels, each a path of stops or a list. */}
    <LargeTitle eyebrow={`New HSK 3.0 · ${lessons.filter((l) => l.status === 'done').length}/${lessons.length} lessons`} title="Lessons" pose="graduate" />
    {levels.length === 0 ? <Card className="p-6 text-center">
      <BookX aria-hidden="true" className="mx-auto size-8 text-secondary-label" />
      <p className="mt-3 text-headline">No lessons yet</p>
      <p className="mt-1 text-subhead text-secondary-label">The content is still being written.</p>
      <ButtonLink to="/" variant="secondary" className="mt-4">Back to home</ButtonLink>
    </Card> : <>
      <Rise><LessonHero current={course.current} next={course.next} /></Rise>
      {error && <p role="alert" className="text-center text-footnote text-danger">{error}</p>}
      {skippedCount > 0 && <p className="text-footnote text-secondary-label">{skippedCount} skipped lesson{skippedCount === 1 ? '' : 's'}: open the list to bring {skippedCount === 1 ? 'it' : 'them'} back.</p>}
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-title3 font-black">Levels</h2>
        <span className="flex items-center gap-2">
          <Segmented label="Lesson layout" value={layout} onChange={(v) => setSettings({ lessonLayout: v })}
            options={[{ value: 'path', label: <><Route aria-hidden="true" className="size-5" /><span className="sr-only">Path</span></> },
              { value: 'list', label: <><AlignLeft aria-hidden="true" className="size-5" /><span className="sr-only">List</span></> }]} />
        </span>
      </div>
      <Stagger gap={0.05} delay={0.1} aria-label="Levels" className="space-y-5">
        {levels.map((level) => <Rise key={level.id}><LevelPanel level={level} focus={focus} onSkip={skip} onLearn={learn} /></Rise>)}
      </Stagger>
    </>}
  </div>
}

/** Writing practice for a whole level, as the iOS top bar's printer menu. */
