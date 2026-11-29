import Dexie, { type Table } from 'dexie'
import type { SrsSettings } from '@/store/settings'

/** Review flashcard of a review-deck word (ref = ReviewWord.id). */
export type CardKind = 'flash'

export type StoredCard = any & {
  id: string // `${kind}:${ref}`
  kind: CardKind
  /** Stable word id in the selected HSK course. */
  ref: string
  lessonId: string
  createdAt: Date
}

export type StoredReview = any & {
  id?: number
  cardId: string
  kind: CardKind
  date: string // YYYY-MM-DD local
}

export interface DayLog {
  date: string
  seconds: number
}

/** Study time another device logged on that day, pulled by sync; screens add it to this device's own `days`. */
export interface RemoteDay {
  id: string // `${date}@${device}`
  date: string
  seconds: number
  updatedAt: number
}

/** Sync bookkeeping: `cursor` (last server seq pulled) and `lastPushAt` (ms). */
export interface SyncMeta {
  id: 'main'
  cursor: number
  lastPushAt: number
}

export interface StudyPlan {
  id: 'main'
  /** Local YYYY-MM-DD, so weeks follow the learner's calendar. */
  startDate: string
}

export interface PlanDay {
  date: string
  shadowDone?: boolean
  speakingDone?: boolean
}

export interface PlanWeek {
  week: number
  speakingMinutes?: number
  listeningPercent?: number
  readingPercent?: number
  note?: string
}

/** Crash-safe handoff from an IndexedDB restore transaction to the localStorage settings store. */
export interface RestoreJournal {
  id: 'srs-settings'
  settings: SrsSettings
}

export interface LessonState {
  lessonId: string
  done: { vocab?: number; pronunciation?: number } // completion timestamps
  /** The learner chose to skip this lesson or session; it is not counted as learned. */
  skipped?: boolean
}

/** A word the learner saved to come back to. Unsaving keeps the row without `savedAt`, so sync can pass it on. */
export interface SavedWord {
  wordId: string
  savedAt?: number
}

class HanyuDB extends Dexie {
  cards!: Table<StoredCard, string>
  reviews!: Table<StoredReview, number>
  days!: Table<DayLog, string>
  lessonState!: Table<LessonState, string>
  studyPlans!: Table<StudyPlan, string>
  planDays!: Table<PlanDay, string>
  planWeeks!: Table<PlanWeek, number>
  restoreJournal!: Table<RestoreJournal, string>
  remoteDays!: Table<RemoteDay, string>
  syncMeta!: Table<SyncMeta, string>
  saved!: Table<SavedWord, string>

  constructor() {
    super('learn-chinese')
    this.version(9)
      .stores({
        days: 'date', cards: 'id, due, kind, lessonId', reviews: '++id, cardId, date', lessonState: 'lessonId',
        studyPlans: 'id', planDays: 'date', planWeeks: 'week', restoreJournal: 'id',
      })
    // Sync: `updatedAt` (stamped by hooks in sync.ts) finds what changed since the last push.
    this.version(10)
      .stores({
        days: 'date, updatedAt', cards: 'id, due, kind, lessonId, updatedAt', reviews: '++id, cardId, date, updatedAt',
        lessonState: 'lessonId, updatedAt', remoteDays: 'id, date', syncMeta: 'id',
      })
    this.version(11).stores({ saved: 'wordId, updatedAt' })
  }
}

export const db = new HanyuDB()
