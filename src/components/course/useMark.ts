import { useRef, type MouseEvent } from 'react'
import type { CourseLessonItem } from '@/lib/courseModel'

export type OnLearn = (wordIds: string[], learned: boolean) => void

/** Asks, then marks a lesson done, or takes that back; and the handlers that ask when it is held (or right-clicked), as on iOS. */
export function useMark(lesson: CourseLessonItem, onLearn?: OnLearn) {
  const complete = lesson.status === 'done'
  const ask = () => {
    if (!onLearn) return
    const text = complete ? `Mark this lesson as not done?\nIts ${lesson.wordCount} words leave your review schedule.` : `Mark this lesson as done?\nIts ${lesson.wordCount} words join your reviews.`
    if (confirm(text)) onLearn(lesson.wordIds, !complete)
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const held = useRef(false)
  const clear = () => clearTimeout(timer.current)
  return { ask, hold: {
    onPointerDown: () => { held.current = false; timer.current = setTimeout(() => { held.current = true; ask() }, 550) },
    onPointerUp: clear, onPointerLeave: clear, onPointerCancel: clear,
    onContextMenu: (e: MouseEvent) => { e.preventDefault(); clear(); if (!held.current) ask() },
    onClickCapture: (e: MouseEvent) => { if (held.current) { e.preventDefault(); held.current = false } },
  } }
}
