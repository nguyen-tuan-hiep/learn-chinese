import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Check } from 'lucide-react'
import { useSettings } from '@/store/settings'
import { Landmark } from '@/components/home/JourneyList'
import { LessonPath } from './LessonPath'
import type { CourseLevel } from '@/lib/courseModel'
import { CollapsiblePanel } from '@/components/ui/Disclosure'
import { ListGroup } from '@/components/ui/ListGroup'
import { levelColor } from '@/lib/palette'
import { LessonRow } from './LessonRow'
import { NowBadge } from '@/components/ui/NowBadge'

/**
 * One level (textbook) as a collapsible glass panel.
 * `focus` (from ?stage= / ?level=) opens only the matching level and scrolls to it; otherwise the level holding the current lesson is open.
 */
export function LevelPanel({ level, focus, onSkip, onLearn }: {
  level: CourseLevel; focus: string | null
  onSkip?: (ids: string[], skipped: boolean) => void
  onLearn?: (wordIds: string[], learned: boolean) => void
}) {
  const reduce = useReducedMotion()
  const count = level.total
  const finished = level.total > 0 && level.lessons.every((l) => l.status === 'done' || l.status === 'skipped')
  const open = level.lessons.some((l) => l.status === 'current')
  const focused = !!focus && (focus === level.id || focus === String(level.level))
  const [expanded, setExpanded] = useState(focus ? focused : open)
  useEffect(() => { if (open && !focus) setExpanded(true) }, [open, focus])
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!focused) return
    setExpanded(true)
    // Wait for the panels to finish rising in, so the scroll lands on the final position.
    const scroll = setTimeout(() => box.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 350)
    return () => clearTimeout(scroll)
  }, [focused, reduce])
  const headingId = `level-heading-${level.id}`
  const panelId = `level-panel-${level.id}`
  const title = level.shortTitle
  const list = useSettings((st) => st.lessonLayout) === 'list'
  const share = level.words ? level.wordsLearned / level.words : 0
  const ring = 2 * Math.PI * 18.5
  // iOS LevelSection: the level as a raised row that opens into its lessons, a path of stops under its card, or a list inside it.
  const header = <h2><button type="button" id={headingId} aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded((v) => !v)}
    className={`flex min-h-16 w-full cursor-pointer items-center gap-3.5 px-3.5 py-3 text-left ${list ? '' : 'glass rounded-[1.375rem]'}`}>
    <span aria-hidden="true" className="relative shrink-0">
      <Landmark id={level.id} className="size-12" />
      {finished && <span className="absolute inset-0 grid place-items-center rounded-[27%] bg-[color-mix(in_srgb,var(--deep)_70%,transparent)] text-white"><Check className="size-5" strokeWidth={3} /></span>}
    </span>
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-2"><span className="truncate font-display text-[1.1875rem] font-black">{title}</span>{open && <NowBadge />}</span>
      <span className="mt-0.5 block text-subhead font-bold tabular-nums text-secondary-label">{level.done} of {count} lessons</span>
    </span>
    {/* The share of the level's words learned. */}
    <span className="relative grid size-[42px] shrink-0 place-items-center" aria-label={`${level.wordsLearned} of ${level.words} words learned`}>
      <svg viewBox="0 0 42 42" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx="21" cy="21" r="18.5" fill="none" strokeWidth="5" className="stroke-fill" />
        <circle cx="21" cy="21" r="18.5" fill="none" strokeWidth="5" strokeLinecap="round" stroke={levelColor(level.level)} strokeDasharray={`${ring * share} ${ring}`} />
      </svg>
      <span aria-hidden="true" className="text-[0.6875rem] font-black tabular-nums">{Math.round(share * 100)}%</span>
    </span>
    {/* Right when shut, down when open (iOS LevelSection). */}
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`size-5 shrink-0 text-tertiary-label transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}><path d="m9 6 6 6-6 6" /></svg>
  </button></h2>
  return <section ref={box} aria-labelledby={headingId} className={`relative scroll-mt-20 lg:scroll-mt-6 ${list ? 'glass overflow-hidden rounded-[1.375rem]' : ''}`}
    style={{ '--tint': levelColor(level.level), '--deep': 'oklch(from var(--tint) calc(l - 0.12) calc(c + 0.06) h)' } as CSSProperties}>
    {header}
    <CollapsiblePanel id={panelId} labelledBy={headingId} expanded={expanded}>
      {list ? <div className="px-2 pb-3 sm:px-3">
        <ListGroup clip={false} className="rounded-3xl! border-0! bg-transparent! shadow-none!">
          <motion.div className="flex flex-col [&>:first-child_.rail-top]:hidden [&>:last-child_.rail-bot]:hidden" initial="hidden" animate={expanded ? 'show' : 'hidden'}
            variants={{ hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.03, delayChildren: 0.05 } } }}>
            {level.lessons.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} onSkip={onSkip} onLearn={onLearn} />)}
          </motion.div>
        </ListGroup>
      </div> : <div className="pt-6 pb-2"><LessonPath level={level} onLearn={onLearn} /></div>}
    </CollapsiblePanel>
  </section>
}

