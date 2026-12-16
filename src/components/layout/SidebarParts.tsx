import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { RangeBar } from '@/components/ui/RangeBar'
import { StreakFlame } from '@/components/ui/StreakFlame'
import { WordsIcon } from '@/components/ui/GlyphIcons'

/** A row on the ink sidebar (desktop) and the phone menu: a light pill when open, a faint wash on hover. */
/** Short windows get closer rows, so the whole sidebar fits a small laptop. */
export const sideItem = (isActive: boolean, collapsed = false) =>
  `group relative flex min-h-12 items-center gap-3 rounded-full py-1.5 text-callout font-semibold transition-colors [@media(max-height:54rem)]:min-h-10 [@media(max-height:54rem)]:py-0 ${collapsed ? 'justify-center px-1.5' : 'pr-4 pl-1.5'} ${isActive ? 'bg-(--pill-on-ink) shadow-(--pill-on-ink-shadow) text-white' : 'text-white/70 hover:bg-(--hover-on-ink) hover:text-white'}`

/** Today's streak and minutes: on the ink sidebar (`ink`), or as a page card in the phone menu (`card`). */
export function TodayCard({ streak, minutes, goal, tone = 'ink' }: { streak: number; minutes: number; goal: number; tone?: 'ink' | 'card' }) {
  const ink = tone === 'ink'
  return <section aria-label="Today" className={`rounded-[1.75rem] p-4 ${ink ? 'bg-(--card-on-ink) text-white shadow-(--card-on-ink-shadow)' : 'glass-card text-label'}`}>
    <p className="flex items-center gap-1.5 font-display text-callout font-extrabold"><StreakFlame className="size-6" lit={minutes > 0} />{streak}-day streak</p>
    <p className="mt-2 text-title2 tabular-nums leading-none"><AnimatedNumber value={minutes} /><span className={`text-subhead font-semibold ${ink ? 'opacity-60' : 'text-secondary-label'}`}> / {goal} min today</span></p>
    <RangeBar value={minutes / goal} fill="var(--streak-gradient)" className={`mt-3 h-2 ${ink ? 'bg-(--track-on-ink)! shadow-(--track-on-ink-shadow)' : ''}`} />
  </section>
}

/** Words learned in the chosen course, out of all its words (the iOS menu's LearnedCard). */
export function LearnedCard({ learned, total }: { learned: number; total: number }) {
  return <section aria-label="Words learned" className="glass-card rounded-[1.75rem] p-4 text-label">
    <p className="flex items-center gap-1.5 font-display text-callout font-extrabold"><WordsIcon />Words learned</p>
    <p className="mt-2 text-title2 tabular-nums leading-none"><AnimatedNumber value={learned} /><span className="text-subhead font-semibold text-secondary-label"> / {total.toLocaleString('en-US')} words</span></p>
    <RangeBar value={total ? learned / total : 0} className="mt-3 h-2" />
  </section>
}
