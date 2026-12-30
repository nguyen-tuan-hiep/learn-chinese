import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Mark } from '@/components/ui/GlyphIcons'
import { useSettings } from '@/store/settings'
import { Landmark } from '@/components/home/JourneyList'
import { LessonPath } from './LessonPath'
import type { CourseLevel } from '@/lib/courseModel'
import { CollapsiblePanel } from '@/components/ui/Disclosure'
import { levelColor } from '@/lib/palette'
import { LessonRow } from './LessonRow'
import { NowBadge } from '@/components/ui/NowBadge'
import { fromSide } from '@/components/ui/motion'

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
  // The lesson to do next on this level: the first not yet done.
  const current = level.lessons.find((l) => l.status === 'current' || l.status === 'todo')?.id
  const share = level.words ? level.wordsLearned / level.words : 0
  const ring = 2 * Math.PI * 18.5
  // iOS LevelSection: the level as a raised row that opens into its lessons, a path of stops or a list, in the one card.
  const header = <h2><button type="button" id={headingId} aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded((v) => !v)}
    className="relative flex min-h-16 w-full cursor-pointer items-center gap-3.5 px-3.5 py-3 text-left">
    <span aria-hidden="true" className="relative shrink-0">
      <Landmark id={level.id} className="size-12" />
      {finished && <span className="absolute inset-0 grid place-items-center rounded-[27%] bg-[color-mix(in_srgb,var(--deep)_70%,transparent)] text-white"><Mark name="tick" className="size-5" /></span>}
    </span>
    <span className="relative min-w-0 flex-1">
      <span className="flex items-center gap-2"><span className="truncate font-display text-[1.1875rem] font-black">{title}</span>{open && <NowBadge />}</span>
      <span className="mt-[3px] block text-subhead font-bold tabular-nums text-secondary-label">{level.done} of {count} lessons</span>
    </span>
    {/* The share of the level's words learned. */}
    <span className="relative grid size-[42px] shrink-0 place-items-center" aria-label={`${level.wordsLearned} of ${level.words} words learned`}>
      <svg viewBox="0 0 42 42" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle cx="21" cy="21" r="18.5" fill="none" strokeWidth="5" className="stroke-fill" />
        <circle cx="21" cy="21" r="18.5" fill="none" strokeWidth="5" strokeLinecap="round" stroke={levelColor(level.level)} strokeDasharray={`${ring * share} ${ring}`} />
      </svg>
      <span aria-hidden="true" className="text-[0.71875rem] font-extrabold tabular-nums">{Math.round(share * 100)}%</span>
    </span>
    {/* Right when shut, down when open (iOS LevelSection). */}
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`relative size-4 shrink-0 text-tertiary-label transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}><path d="m9 6 6 6-6 6" /></svg>
  </button></h2>
  return <section ref={box} aria-labelledby={headingId} className="relative scroll-mt-20 lg:scroll-mt-6"
    style={{ '--tint': levelColor(level.level), '--deep': 'oklch(from var(--tint) calc(l - 0.12) calc(c + 0.06) h)' } as CSSProperties}>
    <span aria-hidden="true" className="glass absolute inset-0 rounded-[1.375rem]" />
    {header}
    <CollapsiblePanel id={panelId} labelledBy={headingId} expanded={expanded}>
      {/* Clipped at the card's sides, where the layouts slide in and out. */}
      <div className="relative mx-0.5 overflow-x-clip">
      <AnimatePresence initial={false} mode="popLayout">
      <motion.div key={list ? 'list' : 'path'} {...fromSide(list ? 1 : -1, reduce)}>
      {list ? <div className="relative -mx-0.5">
        {/* As in a Threads thread: the numbers hang on a line running down from the first, the titles under its name. */}
        <span aria-hidden="true" className="absolute top-[30px] bottom-[30px] left-[36.5px] w-[3px] rounded-full bg-separator" />
        {level.lessons.map((lesson, i) => <Fragment key={lesson.id}>
          {i > 0 && <span aria-hidden="true" className="ml-[76px] block h-0.5 bg-separator" />}
          <LessonRow lesson={lesson} current={lesson.id === current} onSkip={onSkip} onLearn={onLearn} />
        </Fragment>)}
      </div> : <div className="px-2 pb-2.5"><LessonPath level={level} onLearn={onLearn} /></div>}
      </motion.div>
      </AnimatePresence>
      </div>
    </CollapsiblePanel>
  </section>
}

