import { useRef, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import type { PoseName } from '@/components/mascot/poses'

interface HeaderProps { eyebrow?: string; title: string; aside?: ReactNode; pose?: PoseName; /** In place of the posing one. */ mascot?: ReactNode }

// iOS PageHeader: display 32 black at every size, the eyebrow a bold subheadline, the mascot at 100, its feet on the title's line.
export const MASCOT = 100
const titleClass = 'text-[2rem] leading-[1.36] font-display font-black tracking-tight text-balance'
// What follows starts 16 under it, as on iOS: there is no card's shadow to clear, so less than between two cards.
const row = 'mb-4 flex flex-wrap items-end justify-between gap-4 md:-mt-4'

/** What every page opens with, as on iOS: its name on the plain page, the mascot beside it, busy with the page's own `pose`; `aside` goes after it. */
export function PageHeader({ eyebrow, title, aside, pose, mascot = <LiveMascot pose={pose} size={MASCOT} header /> }: HeaderProps) {
  return <header className={row}>
    <div className="flex min-w-0 flex-1 items-end gap-3 [&>div]:pb-1.5">
      <div className="min-w-0 flex-1">
        {eyebrow && <p className="text-subhead font-bold text-secondary-label">{eyebrow}</p>}
        <h1 className={titleClass}>{title}</h1>
      </div>
      {mascot}
    </div>
    {aside}
  </header>
}

/**
 * PageHeader whose title shrinks and fades as it scrolls under the sticky header.
 * Only transform and opacity change, so the layout does not move.
 */
export function LargeTitle({ eyebrow, title, aside, pose, mascot = <LiveMascot pose={pose} size={MASCOT} header /> }: HeaderProps) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 56px', 'end 56px'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.82])
  const opacity = useTransform(scrollYProgress, [0, 0.8, 1], [1, 0.6, 0])
  return <header className={row}>
    <div className="flex min-w-0 flex-1 items-end gap-3 [&>div]:pb-1.5">
      <motion.div ref={ref} style={reduce ? undefined : { scale, opacity, transformOrigin: 'left top' }} className="min-w-0 flex-1">
        {eyebrow && <p className="text-subhead font-bold text-secondary-label">{eyebrow}</p>}
        <h1 className={`${titleClass} ${title.length > 14 ? 'max-md:text-[1.625rem]' : ''}`}>{title}</h1>
      </motion.div>
      {mascot}
    </div>
    {aside}
  </header>
}
