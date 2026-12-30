import { Mark } from '@/components/ui/GlyphIcons'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { CourseLessonItem } from '@/lib/courseModel'
import { ProgressBar } from '@/components/ui/Progress'
import { burst } from '@/components/ui/burst'
import { levelColor } from '@/lib/palette'
import { useMark, type OnLearn } from './useMark'

const plainTitle = (vi: string) => vi.replace(/ · \d+ new words?$/, '')

/**
 * One lesson in a level's list (iOS LessonStop): its number on a raised tile, with a green tick once learned; its name and
 * meaning; a bar of the words learned once it is started. The tile marks the lesson done; holding the row asks the same, or
 * takes it back.
 */
export function LessonRow({ lesson, current, onSkip, onLearn }: { lesson: CourseLessonItem; /** The next to do on its level. */ current: boolean; onSkip?: (ids: string[], skipped: boolean) => void; onLearn?: OnLearn }) {
  const { ask, hold } = useMark(lesson, onLearn)
  const complete = lesson.status === 'done', skipped = lesson.status === 'skipped', lit = complete || current
  const learned = Math.round(lesson.progress * lesson.wordCount), color = levelColor(lesson.level)
  const name = `Lesson ${lesson.number}, ${lesson.title}`
  return <div className={`relative flex items-center gap-3.5 py-3 pr-4 pl-3.5 transition-opacity has-[>a:active]:opacity-60 ${skipped ? 'opacity-55' : ''}`}>
    {/* The whole row is the link; only the tile and "Undo skip" are over it. */}
    <Link to={lesson.to} {...hold} aria-current={current ? 'step' : undefined} aria-label={`${name}, ${complete ? 'learned' : `${learned} of ${lesson.wordCount} words learned`}`}
      className="absolute inset-0 rounded-2xl select-none [-webkit-touch-callout:none]" />
    {/* As wide as the level's picture, so the tile hangs under its middle. */}
    <span className="relative grid w-12 shrink-0 place-items-center">
      <button type="button" aria-label={`Mark ${name} as ${complete ? 'not done' : 'done'}`} title={complete ? 'Mark as not done' : 'Mark as done'} disabled={!onLearn}
        onClick={(e) => { if (complete) ask(); else { burst(e.currentTarget); onLearn?.(lesson.wordIds, true) } }}
        className={`chunky mb-1 grid h-[38px] w-[42px] cursor-pointer place-items-center rounded-[13px] font-display text-lg font-black tabular-nums ${lit ? 'text-white' : 'text-secondary-label'}`}
        style={{ '--face': lit ? color : 'var(--grey-face)', '--edge': lit ? `color-mix(in oklab, ${color} 78%, black)` : 'var(--grey-edge)' } as CSSProperties}>{lesson.number}</button>
      {complete && <span aria-hidden="true" className="pointer-events-none absolute -top-[7px] -right-1 grid size-[22px] place-items-center rounded-full bg-success text-white ring-[2.5px] ring-(--card-fill)"><Mark name="tick" className="size-3" /></span>}
    </span>
    <span aria-hidden="true" className="pointer-events-none relative min-w-0 flex-1">
      <span lang="zh-CN" className="block truncate font-han text-[1.3125rem] leading-[1.19]">{lesson.title}</span>
      {lesson.subtitle && <span className="mt-0.5 line-clamp-2 text-footnote font-semibold text-secondary-label">{plainTitle(lesson.subtitle)}</span>}
      {(current || (learned > 0 && !complete)) && <span className="mt-[7px] flex items-center gap-2">
        <ProgressBar color={color} value={lesson.progress} className="h-2.5 flex-1" />
        <span className="text-caption font-extrabold tabular-nums text-secondary-label">{learned}/{lesson.wordCount}</span>
      </span>}
    </span>
    {/* Skipping is no longer offered; lessons skipped earlier can still be brought back. */}
    {skipped && onSkip ? <button type="button" onClick={() => onSkip([lesson.id], false)} aria-label={`Undo skip ${name}`} className="relative min-h-11 shrink-0 cursor-pointer text-caption font-bold text-tint-text">Undo skip</button>
      : !current && <span aria-hidden="true" className="pointer-events-none relative shrink-0 text-caption font-bold tabular-nums text-secondary-label">{lesson.wordCount} words</span>}
  </div>
}
