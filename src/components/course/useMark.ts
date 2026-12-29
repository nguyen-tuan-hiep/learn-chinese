import { useRef, type MouseEvent } from 'react'
import { askFirst } from '@/components/ui/Confirm'
import type { CourseLessonItem } from '@/lib/courseModel'

export type OnLearn = (wordIds: string[], learned: boolean) => void

/** Asks, then marks a lesson done, or takes that back; and the handlers that ask when it is held (or right-clicked), as on iOS. */
export function useMark(lesson: CourseLessonItem, onLearn?: OnLearn) {
  const complete = lesson.status === 'done'
  const ask = async () => {
    if (!onLearn) return
    if (await askFirst(complete ? { title: 'Mark this lesson as not done?', text: `Its ${lesson.wordCount} words leave your review schedule.`, yes: 'Not done', danger: true }
      : { title: 'Mark this lesson as done?', text: `Its ${lesson.wordCount} words join your reviews.`, yes: 'Done' })) onLearn(lesson.wordIds, !complete)
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const held = useRef(false)
  const clear = () => clearTimeout(timer.current)
  return { ask, hold: {
    onPointerDown: () => { held.current = false; timer.current = setTimeout(() => { held.current = true; void ask() }, 550) },
    onPointerUp: clear, onPointerLeave: clear, onPointerCancel: clear,
    onContextMenu: (e: MouseEvent) => { e.preventDefault(); clear(); if (!held.current) void ask() },
    onClickCapture: (e: MouseEvent) => { if (held.current) { e.preventDefault(); held.current = false } },
  } }
}
