import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronLeft, Printer } from 'lucide-react'
import { printWorksheet } from '@/lib/worksheet'
import type { CourseLesson } from '@/data/types'
import { spring } from '@/components/ui/motion'
import { AnimatePresence } from 'framer-motion'
import { art } from '@/lib/art'
import { Pinyin } from '@/components/hanzi/Pinyin'
import { levelColor } from '@/lib/palette'

/**
 * Back button and title of a lesson, shared by the lesson page and its loading placeholder.
 * The Chinese title carries `layoutId="lesson-title-<id>"` for the list-to-lesson morph.
 */
/** `aside` sits beside the title card on wide screens and below it on phones. */
export function LessonHeader({ lesson, aside, done = false }: { lesson: CourseLesson; aside?: ReactNode; done?: boolean }) {
  const { id, level, number, title, book, bookId } = lesson
  return <header className="flex flex-col items-start gap-3">
    <div className="flex w-full items-center justify-between">
    <Link to={`/lesson?stage=${bookId}`} aria-label={`Back to ${book} lessons`}
      className="glass grid size-11 shrink-0 place-items-center rounded-full! text-label transition-transform duration-200 active:scale-[0.92]">
      <ChevronLeft aria-hidden="true" className="size-6" />
    </Link>
    <button type="button" onClick={() => printWorksheet([lesson])} aria-label="Print writing practice sheet" title="Print writing practice sheet"
      className="glass grid size-11 shrink-0 place-items-center rounded-full! text-label transition-transform duration-200 active:scale-[0.92]">
      <Printer aria-hidden="true" className="size-5" />
    </button>
    </div>
    <div style={{ '--tint': levelColor(level) } as CSSProperties} className="flex w-full flex-col gap-4 lg:flex-row lg:items-stretch">
    <div style={{ '--sun': '80% 160% at 100% 125%' } as CSSProperties} className="on-light glass-card glow-tiles relative w-full min-w-0 overflow-hidden rounded-[2rem] p-5 pr-28 sm:rounded-[2.5rem] sm:p-8 sm:pr-48 lg:flex-1 lg:pr-8 lg:pb-48">
      {/* Baobao studies with the brush, then cheers once the lesson is learned through. */}
      <AnimatePresence initial={false} mode="popLayout">
        <motion.img key={done ? 'cheer' : 'brush'} src={art(done ? 'baobao-cheer' : 'baobao-brush')} alt=""
          initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={spring.bouncy}
          className="pointer-events-none absolute right-2 bottom-2 w-24 origin-bottom-right sm:right-3 sm:bottom-3 sm:w-40" />
      </AnimatePresence>
      <p className="relative flex max-w-full items-center gap-2 text-footnote font-semibold text-secondary-label"><span className="ink-pill shrink-0 rounded-full px-3 py-1">{book}</span><span className="truncate">Lesson {number}</span></p>
      <motion.h1 layoutId={`lesson-title-${id}`} transition={spring.smooth} lang="zh-CN" className="relative mt-3 font-han text-4xl font-bold leading-tight text-balance break-words sm:text-6xl">{title}</motion.h1>
      {(lesson.titlePinyin || lesson.translation) && <p className="relative mt-1.5 text-callout text-secondary-label sm:text-title3 sm:font-medium">{lesson.titlePinyin && <><Pinyin text={lesson.titlePinyin} />{lesson.translation && ' · '}</>}{lesson.translation}</p>}
    </div>
    {aside}
    </div>
  </header>
}
