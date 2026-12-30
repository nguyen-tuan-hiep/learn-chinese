import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { LESSONS } from '@/data/course'
import type { Word } from '@/data/types'
import type { CourseLessonItem } from '@/lib/courseModel'
import { dateKey } from '@/lib/progress'
import { Pinyin } from '@/components/hanzi/Pinyin'
import { SpeakButton } from '@/components/hanzi/SpeakButton'
import { Segmented } from '@/components/ui/Segmented'
import { spring } from '@/components/ui/motion'
import { Sheet } from '@/components/ui/Sheet'

// Opened by a tap: the stroke drawing and the AI's answers stay out of what Home loads.
const StrokeOrderGuide = lazy(() => import('@/components/hanzi/StrokeOrder').then((m) => ({ default: m.StrokeOrderGuide })))

const HAN = /^\p{Script=Han}$/u

/** Small stable hash, so the same day always gives the same character. */
function hash(text: string) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619)
  return h >>> 0
}

/**
 * Three characters a day from what the learner has met so far: the single-character words of every lesson
 * up to the current one in their course (the first lesson's words before they start). Same day, same three.
 * Desktop: the chosen word large (hanzi, pinyin, meaning) with Listen and Write; the day's three characters sit as small
 * tiles at the top right, the chosen one inked, and picking another swaps the big word.
 * Phones (`compact`): a small labelled card beside the greeting, filling the space next to it: the chosen word with its
 * pinyin, meaning and memory emoji (tap it to see how to write it) over the day's three characters, the chosen one inked.
 */
export function WordOfDay({ current, day, compact = false, className = '' }: { current: CourseLessonItem | null; day: Date; compact?: boolean; className?: string }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const [order, setOrder] = useState([0, 1, 2]) // order[0] is the chosen word
  const today = dateKey(day)
  const words = useMemo(() => {
    const lessons = LESSONS
    const upTo = current ? lessons.findIndex((l) => l.id === current.id) : lessons.length - 1
    const seen = lessons.slice(0, Math.max(0, upTo) + 1).flatMap((l) => l.words)
    const singles = seen.filter((w) => HAN.test(w.hanzi))
    const pool = [...new Map((singles.length >= 3 ? singles : seen).map((w) => [w.hanzi, w])).values()]
    // A stable daily shuffle: order the pool by a hash of (day, word) and take the first three.
    return pool.map((w) => ({ w, k: hash(`${today}|3.0|${w.hanzi}`) })).sort((x, y) => x.k - y.k).slice(0, 3).map(({ w }) => w as Word)
  }, [current, today])
  if (!words.length) return null
  const front = order.find((i) => i < words.length) ?? 0
  const word = words[front]
  const sheet = <Sheet open={open} onClose={close} label={`How to write ${word.hanzi}`} tall>
    {open && <Suspense><StrokeOrderGuide hanzi={word.hanzi} pinyin={word.pinyin} meaning={word.meaning} onClose={close} /></Suspense>}
  </Sheet>

  const choose = (i: number) => setOrder([i, ...order.filter((o) => o !== i)])

  // Phones: a small card tucked in the top right corner next to the greeting.
  if (compact) return <>
    <section aria-labelledby="wod-label" className={`glass-card max-w-[13rem] min-w-[8.75rem] flex-1 rounded-[1.5rem] p-1.5 ${className}`}>
      <h2 id="wod-label" className="px-1.5 pt-0.5 pb-1 text-[11px] font-semibold text-secondary-label">Words of the day</h2>
      <button type="button" lang="zh-CN" onClick={() => setOpen(true)} aria-label={`${word.hanzi}, ${word.pinyin}, ${word.meaning}. See how to write it`}
        className="relative block min-h-12 w-full cursor-pointer overflow-hidden rounded-[1.125rem] bg-fill text-left transition-transform active:scale-[0.97]">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={word.hanzi} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={spring.snappy}
            className="flex min-h-12 items-center gap-2 px-2.5 py-1.5">
            {/* Longer words step the hanzi down so pinyin and meaning keep their room. */}
            <span className={`font-han shrink-0 leading-none ${[...word.hanzi].length > 2 ? 'text-[1.25rem]' : [...word.hanzi].length > 1 ? 'text-[1.5rem]' : 'text-[1.75rem]'}`}>{word.hanzi}</span>
            <span lang="en" className="flex min-w-0 flex-1 flex-col leading-[1.364]">
              <span className="truncate text-caption font-semibold"><Pinyin text={word.pinyin} /></span>
              <span className="truncate text-[11px] text-secondary-label">{word.meaning}</span>
            </span>
            {word.emoji && <span aria-hidden="true" className="shrink-0 text-[1.375rem] leading-none">{word.emoji}</span>}
          </motion.span>
        </AnimatePresence>
      </button>
      <div role="group" aria-label="Today's three words" className="mt-1 grid grid-cols-3 gap-0.5 rounded-full bg-fill p-0.5">
        {words.map((w, i) => {
          const on = i === front
          return <button key={w.hanzi} type="button" lang="zh-CN" aria-pressed={on} aria-label={`${w.hanzi}, ${w.pinyin}`} onClick={() => { if (!on) choose(i) }}
            className={`grid h-7 w-full cursor-pointer place-items-center overflow-hidden rounded-full font-han text-sm whitespace-nowrap transition-[transform,background-color,color] duration-200 active:scale-90 ${on ? 'ink-pill' : 'text-secondary-label'}`}>{w.hanzi}</button>
        })}
      </div>
    </section>
    {sheet}
  </>

  // As iOS WordsOfDay: the title and the day's three as a small switch, then the chosen word large with its reading,
  // meaning, emoji and the speaker key; tapping the word opens how to write it.
  return <section aria-label="Words of the day" className={`glass flex flex-col gap-3 rounded-[1.625rem]! p-4 ${className}`}>
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="font-display text-[1.0625rem] font-black whitespace-nowrap">Words of the day</h2>
      <Segmented label="Today's three words" value={String(front)} onChange={(v) => choose(Number(v))}
        options={words.map((w, i) => ({ value: String(i), label: <span lang="zh-CN" className="text-callout font-bold">{w.hanzi}</span> }))} />
    </div>
    <div className="flex items-center gap-3">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.button key={word.hanzi} type="button" onClick={() => setOpen(true)} aria-label={`${word.hanzi}, ${word.pinyin}, ${word.meaning}. Shows how to write it`}
          initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={spring.snappy}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
          <span lang="zh-CN" className="font-han shrink-0 text-[2.75rem] leading-[1.19]">{word.hanzi}</span>
          <span className="min-w-0 flex-1">
            <Pinyin text={word.pinyin} plain className="block truncate font-pinyin text-headline font-bold text-tint-text" />
            <span className="mt-0.5 line-clamp-2 text-subhead font-semibold text-secondary-label">{word.meaning}</span>
          </span>
          {word.emoji && <span aria-hidden="true" className="shrink-0 text-[2.125rem] leading-[1.19]">{word.emoji}</span>}
        </motion.button>
      </AnimatePresence>
      <SpeakButton text={word.hanzi} size="md" />
    </div>
    {sheet}
  </section>
}
