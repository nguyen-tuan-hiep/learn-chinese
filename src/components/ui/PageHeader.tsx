import { useRef, type ReactNode } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { Baobao, type Mood } from '@/components/mascot/Baobao'

interface HeaderProps { eyebrow?: string; title: string; aside?: ReactNode; mood?: Mood }

// iOS PageHeader: display 32 black at every size, the eyebrow a bold subheadline, Baobao at 100.
const titleClass = 'text-[2rem] leading-[1.15] font-display font-black tracking-tight text-balance'

/** What every page opens with, as on iOS: its name on the plain page, Baobao beside it; `aside` goes after him. */
export function PageHeader({ eyebrow, title, aside, mood = 'happy' }: HeaderProps) {
  return <header className="flex flex-wrap items-end justify-between gap-4">
    <div className="flex min-w-0 flex-1 items-end gap-3 [&>div]:pb-1.5">
      <div className="min-w-0 flex-1">
        {eyebrow && <p className="text-subhead font-bold text-secondary-label">{eyebrow}</p>}
        <h1 className={titleClass}>{title}</h1>
      </div>
      <Baobao mood={mood} className="size-[6.25rem] shrink-0" />
    </div>
    {aside}
  </header>
}

/**
 * PageHeader whose title shrinks and fades as it scrolls under the sticky header.
 * Only transform and opacity change, so the layout does not move.
 */
export function LargeTitle({ eyebrow, title, aside, mood = 'happy' }: HeaderProps) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 56px', 'end 56px'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.82])
  const opacity = useTransform(scrollYProgress, [0, 0.8, 1], [1, 0.6, 0])
  return <header className="flex flex-wrap items-end justify-between gap-4">
    <div className="flex min-w-0 flex-1 items-end gap-3 [&>div]:pb-1.5">
      <motion.div ref={ref} style={reduce ? undefined : { scale, opacity, transformOrigin: 'left top' }} className="min-w-0 flex-1">
        {eyebrow && <p className="text-subhead font-bold text-secondary-label">{eyebrow}</p>}
        <h1 className={titleClass}>{title}</h1>
      </motion.div>
      <Baobao mood={mood} className="size-[6.25rem] shrink-0" />
    </div>
    {aside}
  </header>
}
