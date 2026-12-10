import { art, artStyle } from '@/lib/art'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { CourseModel } from '@/lib/courseModel'
import { motion, useReducedMotion } from 'framer-motion'
import { spring } from '@/components/ui/motion'
import { ButtonLink } from '@/components/ui/Button'
import type { CSSProperties } from 'react'

// The home painting (Baobao reading in the bottom right), as on iOS; sun yellow for the dots and bar, a colour no HSK
// level uses, so "what to do now" never reads as one of the level tiles below. Day ink in both themes.
const HERO_TINT = '#ffd27a'
const card = 'on-light relative overflow-hidden rounded-[2.25rem] p-6 sm:rounded-[2.75rem] sm:px-8 sm:py-5'

/** The lesson to continue: eyebrow, the lesson's hanzi and meaning, its progress, and one black "continue" pill. */
export function LessonHero({ current, next }: Pick<CourseModel, 'current' | 'next'>) {
  const reduce = useReducedMotion()
  if (!current || !next) {
    return <section className={`${card} glass-card glow-tiles`} style={{ '--tint': 'var(--pastel-yellow)' } as CSSProperties}>
      <img src={art('baobao-cheer')} alt="" className="w-28" />
      <h2 className="mt-3 text-title1">You have finished the whole path</h2>
      <p className="mt-1 text-callout opacity-70">Keep reviewing your word cards so they stay fresh.</p>
      <ButtonLink to="/review" size="lg" className="mt-5">Review<ArrowRight aria-hidden="true" className="size-4" /></ButtonLink>
    </section>
  }
  const onLesson = next.to === current.to
  const pct = Math.round(current.progress * 100)
  // Fit the title on one line: its width in ems (Latin letters and digits are about half a Han character),
  // and the font shrinks with the text column (container units) down to a floor, below which it may wrap.
  const ems = [...current.title].reduce((w, ch) => w + (/[\x00-\x7f]/.test(ch) ? 0.62 : 1), 0)
  const titleSize = `max(2rem, min(3.5rem, calc(100cqi / ${(ems * 1.3).toFixed(2)})))`
  return <section aria-label="Current lesson" style={{ ...artStyle(art('home-hero')!), '--tint': HERO_TINT, '--deep': 'oklch(from var(--tint) calc(l - 0.08) calc(c + 0.06) h)', '--tile-track': 'color-mix(in srgb, var(--tint) 55%, white)' } as CSSProperties} className={`${card} art-tile flex min-h-[14.5rem] flex-col justify-between gap-4`}>
    {/* Clear of Baobao, who reads on the right half of the painting. */}
    <div className="relative max-w-[62%] @container">
      <p className="flex items-center gap-2 text-footnote font-semibold text-secondary-label">
        <span aria-hidden="true" className="size-2 rounded-full bg-(--deep)" />{onLesson ? `${current.book} · Lesson ${current.number}` : 'Next step'}
      </p>
      {onLesson
        ? <h2 lang="zh-CN" style={{ fontSize: titleSize }} className="font-han mt-2 leading-tight font-bold break-words">{current.title}</h2>
        : <h2 className="mt-3 text-title1 leading-snug text-balance">{next.detail}</h2>}
      {onLesson && current.subtitle && <p className="mt-1 text-callout font-medium text-secondary-label sm:text-title3 sm:font-medium text-balance">{current.subtitle}</p>}
    </div>
    <div className="relative flex flex-col items-start gap-3">
      {/* Progress: a slim bar in the level colour with the percentage beside it. */}
      <div aria-hidden="true" className="flex w-full max-w-56 items-center gap-3">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-(--tile-track)">
          <motion.span initial={reduce ? false : { width: 0 }} animate={{ width: `${pct}%` }} transition={reduce ? { duration: 0 } : { ...spring.smooth, delay: 0.25 }}
            className="block h-full rounded-full bg-(--deep)" />
        </span>
        <span className="text-footnote font-semibold tabular-nums text-secondary-label">{pct}%</span>
      </div>
      <Link to={next.to} aria-label={`${next.label}, ${pct}% of this lesson done`}
        className="ink-pill inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full pr-5 pl-6 text-callout font-bold whitespace-nowrap shadow-(--cta-shadow) transition-transform duration-200 ease-[cubic-bezier(0.34,1.4,0.64,1)] hover:brightness-125 active:scale-[0.97]">
        {next.label}<ArrowRight aria-hidden="true" className="size-4" strokeWidth={2.4} />
      </Link>
    </div>
  </section>
}
