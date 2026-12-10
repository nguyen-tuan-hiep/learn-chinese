import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, Printer } from 'lucide-react'
import { BOOKS } from '@/data/course'
import { bookArt } from '@/lib/art'
import { printWorksheet } from '@/lib/worksheet'
import type { CourseLevel } from '@/lib/courseModel'
import { Chevron, CollapsiblePanel } from '@/components/ui/Disclosure'
import { ListGroup } from '@/components/ui/ListGroup'
import { ProgressBar } from '@/components/ui/Progress'
import { levelColor, tintBar } from '@/lib/palette'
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
  const [ring, setRing] = useState(false)
  useEffect(() => { if (open && !focus) setExpanded(true) }, [open, focus])
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!focused) return
    setExpanded(true)
    setRing(true)
    // Wait for the panels to finish rising in, so the scroll lands on the final position.
    const scroll = setTimeout(() => box.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), 350)
    const fade = setTimeout(() => setRing(false), 2200)
    return () => { clearTimeout(scroll); clearTimeout(fade) }
  }, [focused, reduce])
  const headingId = `level-heading-${level.id}`
  const panelId = `level-panel-${level.id}`
  const title = level.shortTitle
  return <section ref={box} aria-labelledby={headingId} className={`on-pastel glass-card relative rounded-[2rem] scroll-mt-20 transition-shadow duration-700 lg:scroll-mt-6 ${ring ? 'ring-2 ring-(--deep)' : ''}`}
    style={{ '--tint': levelColor(level.level), '--deep': 'oklch(from var(--tint) calc(l - 0.12) calc(c + 0.06) h)' } as CSSProperties}>
    <h2><button type="button" id={headingId} aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded((v) => !v)}
      className="flex min-h-18 w-full cursor-pointer items-center gap-4 rounded-[2rem] px-4 py-3 text-left sm:px-5">
      <span aria-hidden="true" className="relative size-12 shrink-0 overflow-hidden rounded-[0.8rem] border border-separator">
        <img src={bookArt(level.id)} alt="" className="size-full object-cover object-right" />
        {finished && <span className="absolute inset-0 grid place-items-center bg-[color-mix(in_srgb,var(--deep)_70%,transparent)] text-white"><Check className="size-5" strokeWidth={3} /></span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2"><span className="block min-w-0 truncate font-display text-title3 font-extrabold">{title}</span>{open && <NowBadge />}</span>
        <span className="mt-1.5 flex items-center gap-3">
          <ProgressBar color={tintBar} value={count ? level.done / count : 0} className="h-1.5 max-w-36 flex-1 bg-[color-mix(in_srgb,var(--tint)_35%,transparent)]!" />
          <span className="text-footnote text-secondary-label tabular-nums">{level.done}/{count} lessons · {level.wordsLearned}/{level.words.toLocaleString('en-US')} words</span>
        </span>
      </span>
      <span aria-hidden="true" className="size-11 shrink-0" />
      <Chevron open={expanded} />
    </button></h2>
    {/* Sits over the spacer above: a button can't live inside the heading's toggle button. */}
    {level.lessons[0] && <button type="button" onClick={() => printWorksheet(BOOKS.find((b) => b.id === level.id)?.lessons ?? [])}
      aria-label={`Print writing practice for all of ${title}`} title={`Print writing practice for all of ${title}`}
      className="absolute top-3.5 right-13 grid size-11 cursor-pointer place-items-center rounded-full text-secondary-label transition-colors hover:bg-fill hover:text-label sm:right-14">
      <Printer aria-hidden="true" className="size-5" />
    </button>}
    <CollapsiblePanel id={panelId} labelledBy={headingId} expanded={expanded}>
      <div className="px-2 pb-3 sm:px-3">
        <ListGroup clip={false} className="rounded-3xl! border-0! bg-transparent! shadow-none!">
          <motion.div className="flex flex-col [&>:first-child_.rail-top]:hidden [&>:last-child_.rail-bot]:hidden" initial="hidden" animate={expanded ? 'show' : 'hidden'}
            variants={{ hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.03, delayChildren: 0.05 } } }}>
            {level.lessons.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} onSkip={onSkip} onLearn={onLearn} />)}
          </motion.div>
        </ListGroup>
      </div>
    </CollapsiblePanel>
  </section>
}
