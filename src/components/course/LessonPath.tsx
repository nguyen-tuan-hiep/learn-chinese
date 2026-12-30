import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Mark } from '@/components/ui/GlyphIcons'
import type { CourseLevel } from '@/lib/courseModel'
import { bookArt } from '@/lib/art'
import { levelColor } from '@/lib/palette'
import { useMark, type OnLearn } from './useMark'
import { LiveMascot } from '@/components/mascot/LiveMascot'

/*
 * A level's lessons along a road that runs to and fro like a board game's (iOS LessonPath): three to a row on a phone,
 * five where there is room, with the level's landmark at its end. Rows have fixed heights, so the road is drawn through
 * the stops without measuring them.
 */

const BOX = 80, TITLE = 46, ROW = BOX + TITLE
/** Room over the current lesson's row for its Start bubble, and at each side for the road to turn in. */
const HEADROOM = 38, MARGIN = 22

/** Straight along a row; from its last stop out to the edge, down, and back in to the stop beneath. */
function road(points: { x: number; y: number }[], width: number) {
  const r = 24
  let d = `M${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    if (a.y !== b.y) {
      const right = a.x >= width / 2, edge = right ? width - 10 : 10, s = right ? 1 : -1
      d += `L${edge - s * r} ${a.y}Q${edge} ${a.y} ${edge} ${a.y + r}L${edge} ${b.y - r}Q${edge} ${b.y} ${edge - s * r} ${b.y}`
    }
    d += `L${b.x} ${b.y}`
  }
  return d
}

function Stop({ lesson, current, onLearn }: { lesson: CourseLevel['lessons'][number]; current: boolean; onLearn?: OnLearn }) {
  const complete = lesson.status === 'done'
  const lit = complete || current
  const started = !complete && lesson.progress > 0
  const { hold } = useMark(lesson, onLearn)
  const ring = 2 * Math.PI * 38
  return <Link to={lesson.to} {...hold} aria-current={current ? 'step' : undefined}
    aria-label={`Lesson ${lesson.number}, ${lesson.title}, ${complete ? 'learned' : `${Math.round(lesson.progress * 100)}% of words learned`}`}
    className="group flex flex-col items-center gap-0.5 select-none [-webkit-touch-callout:none]">
    <span className="relative grid size-[76px] place-items-center" style={{ height: BOX }}>
      {/* A 76 circle with a 6 line along its edge, as iOS strokes it: half of the line is outside. */}
      {(current || started) && <span aria-hidden="true" className="absolute inset-x-0 inset-y-0.5">
        <span className="absolute inset-0 rounded-full bg-(--card-fill)" />
        {current && <span className="path-pulse absolute inset-0 rounded-full" />}
        <svg viewBox="0 0 76 76" className="absolute inset-0 -rotate-90 overflow-visible">
          <circle cx="38" cy="38" r="38" fill="none" strokeWidth="6" className="stroke-(--grey-face)" />
          {/* Nothing learned draws nothing: a round cap would leave a dot. */}
          {lesson.progress > 0 && <circle cx="38" cy="38" r="38" fill="none" strokeWidth="6" stroke="var(--face)" strokeLinecap="round" strokeDasharray={`${ring * lesson.progress} ${ring}`} />}
        </svg>
      </span>}
      {/* The raised stop: a face on a darker edge it presses into. */}
      <span className={`relative -top-[3px] grid h-[54px] w-[60px] place-items-center rounded-[50%] font-display text-[1.5rem] font-black tabular-nums transition-transform group-active:translate-y-[4px] group-active:shadow-[0_2px_0_var(--e)] ${lit ? 'text-white' : 'text-secondary-label'}`}
        style={{ background: lit ? 'var(--face)' : 'var(--grey-face)', '--e': lit ? 'var(--edge)' : 'var(--grey-edge)', boxShadow: '0 6px 0 var(--e)' } as CSSProperties}>
        {lesson.number}
        {complete && <span className="absolute -top-[3px] -right-[5px] grid size-[22px] place-items-center rounded-full bg-success text-white ring-[2.5px] ring-(--card-fill)"><Mark name="tick" className="size-3" /></span>}
      </span>
      {current && <span aria-hidden="true" className="path-bob absolute -top-[38px] left-1/2 rounded-xl border-2 border-(--card-edge) bg-(--card-fill) px-3.5 py-1 font-display text-callout font-black tracking-wide uppercase shadow-[0_3px_0_var(--card-edge)]" style={{ color: 'var(--face)' }}>
        {lesson.progress > 0 ? 'Continue' : 'Start'}
        {/* Its tail, pointing at the lesson. */}
        <span className="absolute -bottom-[7px] left-1/2 size-2.5 -translate-x-1/2 rotate-45 rounded-[2px] border-r-[3px] border-b-[3px] border-(--card-edge) bg-(--card-fill)" />
      </span>}
    </span>
    <span lang="zh-CN" className={`font-han line-clamp-2 px-0.5 text-center text-[0.9375rem] leading-[1.19] ${lit ? 'text-label' : 'text-secondary-label'}`}>{lesson.title}</span>
  </Link>
}

export function LessonPath({ level, onLearn }: { level: CourseLevel; onLearn?: OnLearn }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const o = new ResizeObserver(() => setWidth(el.clientWidth))
    o.observe(el)
    setWidth(el.clientWidth)
    return () => o.disconnect()
  }, [])
  const lessons = level.lessons
  const at = (() => { const i = lessons.findIndex((l) => l.status === 'current'); return i < 0 ? lessons.findIndex((l) => l.status !== 'done' && l.status !== 'skipped') : i })()
  const cur = at < 0 ? lessons.length : at
  const perRow = width >= 560 ? 5 : 3
  const rows = Math.floor(lessons.length / perRow) + 1
  const cell = (width - 2 * MARGIN) / perRow
  const curRow = cur < lessons.length ? Math.floor(cur / perRow) : rows
  const spot = (i: number) => {
    const r = Math.floor(i / perRow), c = r % 2 === 0 ? i % perRow : perRow - 1 - (i % perRow)
    return { x: MARGIN + cell * (c + 0.5), y: r * ROW + (r >= curRow ? HEADROOM : 0) }
  }
  // The mascot stands on the stop beside the current one: the one before it, or after it at the start of a row.
  const perch = cur === lessons.length ? -1 : cur % perRow > 0 ? cur - 1 : cur + 1
  const reached = cur === lessons.length
  const points = Array.from({ length: lessons.length + 1 }, (_, i) => { const p = spot(i); return { x: p.x, y: p.y + BOX / 2 } })
  const height = rows * ROW + (curRow < rows ? HEADROOM : 0)
  return <div ref={box} className="relative mt-3.5" style={{ height, '--face': levelColor(level.level), '--edge': `color-mix(in oklab, ${levelColor(level.level)} 78%, black)` } as CSSProperties}>
    {width > 0 && <>
      <svg aria-hidden="true" className="absolute inset-0 overflow-visible" width={width} height={height}>
        <path d={road(points, width)} fill="none" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" className="stroke-(--path-road)" />
        <path d={road(points, width)} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray="5 11" className="stroke-(--card-fill)" />
      </svg>
      {lessons.map((lesson, i) => {
        const p = spot(i)
        return <div key={lesson.id} className="absolute -translate-x-1/2" style={{ left: p.x, top: p.y, width: cell }}>
          {i === perch && <LiveMascot pose="hello" size={52} className="pointer-events-none absolute -top-[35px] left-1/2 z-10 -translate-x-1/2" />}
          <Stop lesson={lesson} current={i === cur} onLearn={onLearn} />
        </div>
      })}
      {/* The end of the road: the level's landmark, grey until every lesson is done. */}
      <div className="absolute flex -translate-x-1/2 flex-col items-center gap-0.5" style={{ left: spot(lessons.length).x, top: spot(lessons.length).y, width: cell }}>
        <span className="grid place-items-center" style={{ height: BOX }}>
          <img src={bookArt(level.id)} alt="" className={`size-[72px] rounded-full border-[3px] border-white bg-(--card-fill) object-cover ${reached ? '' : 'grayscale'}`}
            style={{ boxShadow: `0 0 0 3px var(--face), 0 7px 0 var(--edge)`, filter: reached ? undefined : 'grayscale(1)' }} />
        </span>
        <span className={`text-footnote font-black ${reached ? 'text-success-text' : 'text-secondary-label'}`}>{reached ? 'Complete!' : 'Finish'}</span>
      </div>
    </>}
  </div>
}
