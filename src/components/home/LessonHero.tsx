import { Baobao } from '@/components/mascot/Baobao'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { CourseModel } from '@/lib/courseModel'
import { motion, useReducedMotion } from 'framer-motion'
import { spring } from '@/components/ui/motion'
import { ButtonLink } from '@/components/ui/Button'


/** The lesson to continue: eyebrow, the lesson's hanzi and meaning, its progress, and the green "continue" button. */
export function LessonHero({ current, next }: Pick<CourseModel, 'current' | 'next'>) {
  const reduce = useReducedMotion()
  if (!current || !next) {
    return <section className="glass flex h-full flex-col items-start rounded-[1.625rem] p-5">
      <Baobao mood="starry" className="size-24" />
      <h2 className="mt-3 text-title1">You have finished the whole path</h2>
      <p className="mt-1 text-callout opacity-70">Keep reviewing your word cards so they stay fresh.</p>
      <ButtonLink to="/review" size="lg" className="mt-5">Review<ArrowRight aria-hidden="true" className="size-4" /></ButtonLink>
    </section>
  }
  const onLesson = next.to === current.to
  const pct = Math.round(current.progress * 100)
  // As iOS LessonHero: a plain raised card, the lesson's name in hanzi, Baobao reading beside it, a green bar and button.
  return <section aria-label="Current lesson" className="glass flex h-full flex-col justify-between gap-3 rounded-[1.625rem] p-4">
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-footnote font-bold text-secondary-label">{onLesson ? `${current.book} · Lesson ${current.number}` : 'Next step'}</p>
        {onLesson
          ? <h2 lang="zh-CN" className="font-han mt-0.5 truncate text-[1.875rem] leading-tight font-bold">{current.title}</h2>
          : <h2 className="mt-1 font-display text-title2 font-black text-balance">{next.detail}</h2>}
        {onLesson && current.subtitle && <p className="mt-0.5 line-clamp-2 text-subhead font-semibold text-secondary-label">{current.subtitle}</p>}
      </div>
      <Baobao mood="happy" className="size-[4.75rem] shrink-0" />
    </div>
    <div className="flex items-center gap-2.5">
      <span aria-hidden="true" className="bar-track h-3.5 flex-1">
        <motion.span initial={reduce ? false : { width: 0 }} animate={{ width: `${pct}%` }} transition={reduce ? { duration: 0 } : { ...spring.smooth, delay: 0.25 }}
          data-empty={pct ? undefined : ''} className="bar-fill block bg-success" />
      </span>
      <span className="text-footnote font-extrabold tabular-nums text-secondary-label">{pct}%</span>
      <Link to={next.to} aria-label={`${next.label}, ${pct}% of this lesson done`}
        className="chunky cta ml-1.5 inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-2xl px-5 text-callout whitespace-nowrap">
        {next.label}<ArrowRight aria-hidden="true" className="size-4" strokeWidth={3} />
      </Link>
    </div>
  </section>
}
