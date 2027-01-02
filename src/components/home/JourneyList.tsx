import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import type { CourseModel } from '@/lib/courseModel'
import { NowBadge } from '@/components/ui/NowBadge'
import { ProgressBar } from '@/components/ui/Progress'
import { AppIcon } from '@/components/ui/AppIcon'
import { riseIn } from '@/components/ui/motion'
import { bookArt } from '@/lib/art'
import { levelColor } from '@/lib/palette'

/** The textbooks of the course as they come out; those without their books/hsk*.json yet show as "Coming soon". */
const PLANNED = ['1', '2', '3', '4A', '4B', '5A', '5B', '6A', '6B']

/** A level's landmark as a small rounded picture (iOS Landmark). */
export const Landmark = ({ id, className = 'size-15' }: { id: string; className?: string }) =>
  <img src={bookArt(id)} alt="" loading="lazy" className={`shrink-0 rounded-[27%] object-cover ${className}`} />

/** The books as raised rows (iOS LevelRow): landmark, name, "Up next", words learned and a bar in the level's colour. */
export function JourneyList({ levels, done, total }: Pick<CourseModel, 'levels'> & { done: number; total: number }) {
  const soon = PLANNED.filter((n) => !levels.some((l) => l.shortTitle === `HSK ${n}`))
  return <section aria-label="HSK journey" className="space-y-5">
    <div>
      <div className="mb-4 flex items-baseline pt-2 justify-between gap-2">
        <h2 className="section-title">HSK journey</h2>
        <span className="text-footnote font-bold tabular-nums text-secondary-label">{done}/{total} lessons</span>
      </div>
      <motion.ul className="grid grid-cols-1 gap-x-4 gap-y-5 lg:grid-cols-2" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.2 } } }}>
        {levels.map((level) => {
          const now = level.lessons.some((l) => l.status === 'current')
          return <motion.li key={level.id} variants={riseIn}>
            <Link to={`/lesson?stage=${level.id}`} aria-label={`${level.shortTitle}: ${level.done} of ${level.total} lessons, ${level.wordsLearned} of ${level.words} words`}
              className="glass flex items-center gap-3.5 rounded-[1.625rem] p-3.5">
              <Landmark id={level.id} />
              <span className="min-w-0 flex-1 space-y-2">
                <span className="flex items-center gap-2">
                  <span className="font-display text-title3 leading-[1.364] font-black">{level.shortTitle}</span>
                  {now && <NowBadge />}
                  <span className="ml-auto text-footnote font-bold tabular-nums text-secondary-label">{level.wordsLearned}/{level.words.toLocaleString('en-US')} words</span>
                  {level.words > 0 && level.wordsLearned === level.words && <AppIcon name="star" className="size-5.5" />}
                </span>
                <ProgressBar value={level.words ? level.wordsLearned / level.words : 0} color={levelColor(level.level)} className="h-3" />
              </span>
            </Link>
          </motion.li>
        })}
      </motion.ul>
    </div>
    {/* Textbooks not out yet, side by side; not links. */}
    {soon.length > 0 && <div>
      <h2 className="section-title mb-3 pt-2">Coming soon</h2>
      {/* One card, the books spread across it (iOS ComingSoon). */}
      <ul className="glass flex justify-around gap-2 rounded-[1.625rem]! p-3.5">
        {soon.map((n) => <li key={n} className="flex flex-col items-center gap-1.5">
          <Landmark id={`hsk3-${n.toLowerCase()}`} className="size-15" />
          <span className="font-display text-callout font-black text-secondary-label">HSK {n}</span>
        </li>)}
      </ul>
    </div>}
  </section>
}
