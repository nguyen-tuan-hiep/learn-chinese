import { useCourse } from '@/lib/courseModel'
import { Corner } from '@/components/ui/Corner'
import { greeting } from '@/lib/home'
import { Rise, Stagger } from '@/components/ui/motion'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import { EventScene, hasScene } from '@/components/events/EventScene'
import { useSettings } from '@/store/settings'
import { JourneyList } from '@/components/home/JourneyList'
import { LessonHero } from '@/components/home/LessonHero'
import { HomeSkeleton } from './skeletons'
import { StreakCount } from '@/components/home/StreakCount'
import { InstallCard } from '@/components/home/InstallCard'
import { WordOfDay } from '@/components/home/WordOfDay'

/** Home: greeting, the lesson to continue, shortcuts, today's progress and the HSK journey, for both curricula. */
export function HomePage() {
  const course = useCourse()
  const event = useSettings((s) => s.event)
  if (!course.loaded) return <HomeSkeleton />
  const { minutesToday, streak, summary, levels, current, next } = course
  const now = new Date()
  const date = now.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })

  return <Stagger className="relative mx-auto w-full min-w-0 space-y-5 pt-3 pb-6 sm:pt-4 md:pt-0">
    {/* The streak at the top right, as in the iOS top bar; on phones it sits in the app's own top bar. */}
    <Corner><StreakCount className="liquid-glass liquid-glass-clear min-h-[3.25rem] px-3" /></Corner>
    {/* As iOS: Baobao waves from the left, saying hello in a speech bubble (a raised card with a tail);
        during an event its scene to play with takes the whole row instead. */}
    {hasScene(event) ? <Rise><h1 className="sr-only">{greeting(now.getHours())}</h1><EventScene key={event} event={event} /></Rise> : <Rise className="flex items-center gap-3.5 sm:gap-4">
      {/* Taller than the bubble on phones: what sticks out does not widen the gap to the next card. */}
      <LiveMascot mood="happy" waves level size={96} className="-my-2.5" />
      <header className="relative min-w-0 flex-1 rounded-[1.25rem] border-2 border-(--card-edge) bg-(--card-fill) px-3.5 py-2.5 shadow-[0_4px_0_var(--card-edge)] sm:px-5 sm:py-4">
        {/* The tail, pointing at Baobao: a square turned on its corner, outlined on its two outer sides. */}
        <span aria-hidden="true" className="absolute top-1/2 -left-[9px] size-4 -translate-y-1/2 rotate-45 border-b-2 border-l-2 border-(--card-edge) bg-(--card-fill)" />
        <p className="text-footnote font-bold capitalize text-secondary-label">{date}</p>
        <h1 className="mt-0.5 font-display text-[1.5625rem] leading-[1.364] font-black text-balance sm:text-[2.25rem]">{greeting(now.getHours())} 👋</h1>
        <p className="sr-only">{streak}-day streak, {summary.wordsLearned} words learned, {minutesToday} minutes today.</p>
      </header>
    </Rise>}
    <InstallCard />
    {/* As iOS: the words of the day, then the lesson to continue, one column on every screen. */}
    {/* Phones: the words of the day, then the lesson. Wide screens (as on iPad): the lesson on the left, the words on the right, half each. */}
    <div className="grid gap-x-4 gap-y-5 md:grid-cols-2">
      <Rise className="min-w-0 md:order-2"><WordOfDay current={current} day={now} className="h-full" /></Rise>
      <Rise className="min-w-0"><LessonHero current={current} next={next} /></Rise>
    </div>
    <Rise><JourneyList levels={levels} done={summary.lessonsDone} total={summary.lessonsTotal} /></Rise>
  </Stagger>
}
