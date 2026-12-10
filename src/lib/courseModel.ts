/**
 * Course model of the New HSK (HSK 3.0) textbooks: lists of word lessons. Pure builders plus one hook; no React components.
 */
import { useMemo } from 'react'
import { useStudyData } from './useStudyData'
import type { LessonState } from './db'
import { BOOKS, lessonName } from '@/data/course'
import { homeAction } from './home'

/** One lesson row/card. */
export interface CourseLessonItem {
  id: string
  /** "HSK 4A". */
  book: string
  /** HSK level / band. */
  level: number
  /** Lesson number within the level. */
  number: number
  /** Chinese title. */
  title: string
  /** Vietnamese title when available. */
  subtitle?: string
  /** Route that opens the lesson. */
  to: string
  wordCount: number
  /** Word ids, for marking the whole lesson learned. */
  wordIds: string[]
  /** 0..1: words remembered / words (1 once the lesson is marked learned). */
  progress: number
  status: 'done' | 'current' | 'todo' | 'skipped'
}

/** A level (book) and its lessons. */
export interface CourseLevel {
  id: string
  level: number
  /** The book, e.g. "HSK 1", "HSK 4A". */
  title: string
  /** Short title, e.g. "HSK 1". */
  shortTitle: string
  lessons: CourseLessonItem[]
  /** Lessons done. */
  done: number
  /** Lessons available (lessons.length). */
  total: number
  /** Words in the level's lessons, and how many of them are remembered. */
  words: number
  wordsLearned: number
}

/** A flashcard-ready word in the review deck. */
export interface ReviewWord {
  /** Word id, e.g. `hsk3-1-03-0`; also the flashcard ref. */
  id: string
  /** Lesson the word was learned in. */
  lessonId: string
  hanzi: string
  pinyin: string
  meaning: string
  pos?: string
  emoji?: string
  /** e.g. "HSK 1 · Lesson 3". */
  lessonLabel: string
  lessonTitle: string
}

export interface CourseModel {
  /** False until the study database has loaded; data is empty-progress before that. */
  loaded: boolean
  levels: CourseLevel[]
  /** Lesson to continue, or null when everything is done/skipped. */
  current: CourseLessonItem | null
  /** Home call to action. */
  next: { label: string; detail: string; to: string } | null
  summary: { lessonsDone: number; lessonsTotal: number; wordsLearned: number; wordsTotal: number }
  /** Words available for review. */
  reviewDeck: ReviewWord[]
  minutesToday: number
  streak: number
}

export type CourseBuild = Omit<CourseModel, 'loaded' | 'minutesToday' | 'streak'>

function build(state: Map<string, LessonState>): CourseBuild {
  const remembered = (id: string) => !!state.get(id)?.done.vocab
  let currentFound = false
  let started = false
  const reviewDeck: ReviewWord[] = []
  let wordsTotal = 0
  const levels: CourseLevel[] = BOOKS.map((book) => {
    const lessons: CourseLessonItem[] = book.lessons.map((lesson) => {
      const progress = state.get(lesson.id)
      const known = lesson.words.filter((w) => remembered(w.id))
      if (known.length || progress) started = true
      for (const w of known) reviewDeck.push({
        id: w.id, lessonId: lesson.id, hanzi: w.hanzi, pinyin: w.pinyin, meaning: w.meaning, pos: w.pos || undefined, emoji: w.emoji,
        lessonLabel: lessonName(lesson), lessonTitle: lesson.title,
      })
      wordsTotal += lesson.words.length
      const done = lesson.words.length > 0 && known.length === lesson.words.length
      const status: CourseLessonItem['status'] = done ? 'done' : progress?.skipped ? 'skipped' : !currentFound ? 'current' : 'todo'
      if (status === 'current') currentFound = true
      return {
        id: lesson.id, book: book.name, level: book.level, number: lesson.number, title: lesson.title, subtitle: lesson.translation,
        to: `/lesson/${lesson.id}`, wordCount: lesson.words.length, wordIds: lesson.words.map((w) => w.id),
        progress: done ? 1 : lesson.words.length ? known.length / lesson.words.length : 0, status,
      }
    })
    return {
      id: book.id, level: book.level,
      title: book.name, shortTitle: book.name,
      lessons, done: lessons.filter((l) => l.status === 'done').length, total: lessons.length,
      words: book.lessons.reduce((n, l) => n + l.words.length, 0),
      wordsLearned: book.lessons.reduce((n, l) => n + l.words.filter((w) => remembered(w.id)).length, 0),
    }
  })
  const all = levels.flatMap((l) => l.lessons)
  const current = all.find((l) => l.status === 'current') ?? null
  const action = current && homeAction(state, { to: current.to, detail: `${current.book} · Lesson ${current.number} · ${current.title}` }, started)
  return {
    levels, current, next: action,
    summary: {
      lessonsDone: all.filter((l) => l.status === 'done').length, lessonsTotal: all.length, wordsLearned: reviewDeck.length, wordsTotal,
    },
    reviewDeck,
  }
}

/** Pure builder: the course model from persisted lesson state. */
export function buildCourse(lessonState: Map<string, LessonState>): CourseBuild {
  return build(lessonState)
}

/** The course model; memoized on lessonState. */
export function useCourse(): CourseModel {
  const { loaded, lessonState, minutesToday, streak } = useStudyData()
  const built = useMemo(() => buildCourse(lessonState), [lessonState])
  return { ...built, loaded, minutesToday, streak }
}
