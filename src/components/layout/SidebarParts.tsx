import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { ProgressBar } from '@/components/ui/Progress'
import { StreakFlame } from '@/components/ui/StreakFlame'
import { WordsIcon } from '@/components/ui/GlyphIcons'
import { useCourse } from '@/lib/courseModel'

/** A row on the ink sidebar (desktop) and the phone menu: a light pill when open, a faint wash on hover. */
/** Short windows get closer rows, so the whole sidebar fits a small laptop. */
export const sideItem = (isActive: boolean, collapsed = false) =>
  `group relative flex min-h-12 items-center gap-3 rounded-2xl py-1.5 text-callout font-extrabold transition-colors [@media(max-height:70rem)]:min-h-10 [@media(max-height:70rem)]:py-0 ${collapsed ? 'justify-center px-1.5' : 'pr-4 pl-1.5'} ${isActive ? 'bg-(--sidebar-active) text-label' : 'text-secondary-label hover:bg-(--hover-on-ink) hover:text-label'}`

/** Today's streak and minutes: on the ink sidebar (`ink`), or as a page card in the phone menu (`card`). */
export function TodayCard({ streak, minutes, goal, tone = 'ink' }: { streak: number; minutes: number; goal: number; tone?: 'ink' | 'card' }) {
  const ink = tone === 'ink'
  return <section aria-label="Today" className={`rounded-[1.75rem] ${ink ? 'p-4 bg-(--card-on-ink) text-label shadow-(--card-on-ink-shadow)' : 'glass-card p-[1.125rem] text-label'}`}>
    <p className={`flex items-center gap-1.5 font-display font-extrabold ${ink ? 'text-callout' : 'text-[1.0625rem]'}`}><StreakFlame className="size-6" lit={minutes > 0} />{streak}-day streak</p>
    <p className={`mt-2 tabular-nums ${ink ? 'text-title2 leading-none' : 'font-display text-[1.75rem] leading-[1.364] font-bold'}`}><AnimatedNumber value={minutes} /><span className={`font-sans text-subhead font-bold text-secondary-label`}> / {goal} min today</span></p>
    <ProgressBar value={minutes / goal} color="#ff9600" className={`mt-3 ${ink ? 'h-3 bg-(--track-on-ink)! shadow-(--track-on-ink-shadow)' : 'h-3.5'}`} />
  </section>
}

/** A card of the sidebar once collapsed: its icon and number, with the rest in the title. */
export function MiniStat({ title, icon, value }: { title: string; icon: ReactNode; value: number }) {
  return <Link to="/stats" title={title} aria-label={title} className="grid place-items-center gap-0.5 rounded-3xl bg-(--card-on-ink) py-3 text-label shadow-(--card-on-ink-shadow)">
    {icon}<b className="text-footnote font-extrabold tabular-nums">{value}</b>
  </Link>
}

/** Words learned in the chosen course, out of all its words (the iOS menu's LearnedCard); `tone` as TodayCard, `mini` on the collapsed sidebar. */
export function LearnedCard({ tone = 'ink', mini = false }: { tone?: 'ink' | 'card'; mini?: boolean }) {
  const { wordsLearned: learned, wordsTotal: total } = useCourse().summary
  if (mini) return <MiniStat title={`${learned} of ${total.toLocaleString('en-US')} words learned`} icon={<WordsIcon />} value={learned} />
  const ink = tone === 'ink'
  return <section aria-label="Words learned" className={`rounded-[1.75rem] text-label ${ink ? 'p-4 bg-(--card-on-ink) shadow-(--card-on-ink-shadow)' : 'glass-card p-[1.125rem]'}`}>
    <p className={`flex items-center gap-1.5 font-display font-extrabold ${ink ? 'text-callout' : 'text-[1.0625rem]'}`}><WordsIcon className={ink ? undefined : 'size-6.5'} />Words learned</p>
    <p className={`mt-2 tabular-nums ${ink ? 'text-title2 leading-none' : 'font-display text-[1.75rem] leading-[1.364] font-bold'}`}><AnimatedNumber value={learned} /><span className="font-sans text-subhead font-bold text-secondary-label"> / {total.toLocaleString('en-US')} words</span></p>
    <ProgressBar value={total ? learned / total : 0} color="#1cb0f6" className={`mt-3 ${ink ? 'h-3 bg-(--track-on-ink)! shadow-(--track-on-ink-shadow)' : 'h-3.5'}`} />
  </section>
}
