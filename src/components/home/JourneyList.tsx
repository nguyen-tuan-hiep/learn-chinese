import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import type { CourseModel } from '@/lib/courseModel'
import { NowBadge } from '@/components/ui/NowBadge'
import { riseIn } from '@/components/ui/motion'
import { artStyle, bookArt } from '@/lib/art'

/** The textbooks of the course as they come out; those without their books/hsk*.json yet show as "Coming soon". */
const PLANNED = ['1', '2', '3', '4A', '4B', '5', '6']

/** The books as their paintings (as on iOS): name and words learned at the top left; "Now" marks the one in progress. */
export function JourneyList({ levels, done, total }: Pick<CourseModel, 'levels'> & { done: number; total: number }) {
  return <section aria-label="HSK journey">
    <div className="mb-3.5 flex items-baseline justify-between gap-2">
      <h2 className="font-display text-title3 font-extrabold">HSK journey</h2>
      <span className="text-footnote tabular-nums text-secondary-label">{done}/{total} lessons</span>
    </div>
    <motion.ul className="grid grid-cols-1 gap-3.5 min-[560px]:grid-cols-2 lg:grid-cols-3" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.2 } } }}>
      {levels.map((level) => {
        const now = level.lessons.some((l) => l.status === 'current')
        return <motion.li key={level.id} variants={riseIn}>
          <Link to={`/lesson?stage=${level.id}`} style={artStyle(bookArt(level.id))}
            aria-label={`${level.shortTitle}: ${level.done} of ${level.total} lessons, ${level.wordsLearned} of ${level.words} words`}
            className={`on-light art-tile relative block aspect-[1.6] rounded-[1.75rem] p-3.5 ${now ? 'ring-2 ring-(--next-ring)' : ''} transition-transform duration-200 ease-[cubic-bezier(0.34,1.4,0.64,1)] hover:-translate-y-0.5 active:scale-[0.97]`}>
            {now && <NowBadge className="absolute top-3 right-3 px-2.5 py-0.5" />}
            {/* Two short lines at the top left: Baobao and the scene fill the rest of every painting. */}
            <span className="block font-display text-title2 font-extrabold">{level.shortTitle}</span>
            <span className="block text-footnote font-semibold tabular-nums text-secondary-label">{level.wordsLearned}/{level.words.toLocaleString('en-US')} words</span>
          </Link>
        </motion.li>
      })}
      {/* Textbooks not out yet: their painting with a white tag, not links. */}
      {PLANNED.filter((n) => !levels.some((l) => l.shortTitle === `HSK ${n}`)).map((n) => (
        <motion.li key={`soon-${n}`} variants={riseIn}>
          <div aria-label={`HSK ${n}, coming soon`} style={artStyle(bookArt(`hsk3-${n.toLowerCase()}`))} className="on-light art-tile relative aspect-[1.6] rounded-[1.75rem] p-3.5">
            <NowBadge className="absolute top-3 right-3 bg-white! px-2.5 py-0.5 text-(--ink)! shadow-(--badge-shadow)">Coming soon</NowBadge>
            <span className="block font-display text-title2 font-extrabold">HSK {n}</span>
            <span className="block text-footnote font-semibold text-secondary-label">Lessons on the way</span>
          </div>
        </motion.li>
      ))}
    </motion.ul>
  </section>
}
