import { LiveMascot } from '@/components/mascot/LiveMascot'
import { Link } from 'react-router-dom'
import { Mark } from '@/components/ui/GlyphIcons'
import type { CourseModel } from '@/lib/courseModel'
import { motion, useReducedMotion } from 'framer-motion'
import { spring } from '@/components/ui/motion'
import { ButtonLink } from '@/components/ui/Button'


/** The lesson to continue: eyebrow, the lesson's hanzi and meaning, its progress, and the green "continue" button. */
export function LessonHero({ current, next }: Pick<CourseModel, 'current' | 'next'>) {
  const reduce = useReducedMotion()
  if (!current || !next) {
    return <section className="glass flex h-full items-center gap-3 rounded-[1.625rem] p-4">
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-title2 font-black">Path complete!</h2>
        <p className="mt-1 text-subhead font-semibold text-secondary-label">Review to keep every word fresh.</p>
        <ButtonLink to="/review" size="lg" className="mt-3 mb-1">Review<Mark name="arrow" className="size-4.5" /></ButtonLink>
      </div>
      <LiveMascot pose="cheer" size={96} />
    </section>
  }
  const onLesson = next.to === current.to
  const pct = Math.round(current.progress * 100)
  const label = onLesson ? (current.progress > 0 ? 'Continue' : 'Start') : next.label
  // As iOS LessonHero: a plain raised card, the lesson's name in hanzi, Baobao reading beside it, a green bar and button.
  return <section aria-label="Current lesson" className="glass flex h-full flex-col justify-between gap-3 rounded-[1.625rem] p-4">
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-footnote font-bold text-secondary-label">{onLesson ? `${current.book} · Lesson ${current.number}` : 'Next step'}</p>
        {onLesson
          ? <h2 lang="zh-CN" className="font-han mt-[3px] truncate text-[1.875rem] leading-[1.19] font-bold">{current.title}</h2>
          : <h2 className="mt-1 font-display text-title2 font-black text-balance">{next.detail}</h2>}
        {onLesson && current.subtitle && <p className="mt-[3px] line-clamp-2 text-subhead font-semibold text-secondary-label">{current.subtitle}</p>}
      </div>
      <LiveMascot pose="reading" size={76} />
    </div>
    <div className="flex items-center gap-2.5">
      <span aria-hidden="true" className="bar-track h-3.5 flex-1">
        <motion.span initial={reduce ? false : { width: 0 }} animate={{ width: `${pct}%` }} transition={reduce ? { duration: 0 } : { ...spring.smooth, delay: 0.25 }}
          data-empty={pct ? undefined : ''} className="bar-fill block bg-success" />
      </span>
      <span className="text-footnote font-extrabold tabular-nums text-secondary-label">{pct}%</span>
      <Link to={next.to} aria-label={`${label}, ${pct}% of this lesson done`}
        className="chunky cta mb-1 ml-1.5 inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-2xl px-[1.375rem] text-[1.0625rem] whitespace-nowrap">
        {label}<Mark name="arrow" className="size-4.5" />
      </Link>
    </div>
  </section>
}
