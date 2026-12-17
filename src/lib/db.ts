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

/** A word's answers older than 90 days, folded into one row (lib/reviewArchive): counts, and the card as the last of them left it. */
export interface ReviewArchive {
  cardId: string
  reps: number
  again: number
  lapses: number
  state: number
  learning_steps: number
  stability: number
  difficulty: number
  /** When the last answer folded in was given. */
  last_review: Date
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

/** A word the learner saved to come back to. Unsaving keeps the row without `savedAt` until sync has pushed the delete. */
export interface SavedWord {
  wordId: string
  savedAt?: number
  /** The collections it's in (WordList ids, or Default's). None on a saved row means Default. */
  lists?: string[]
}

/**
 * A collection of saved words the learner named (iOS: WordList). Default has no row: it can't be renamed or deleted.
 * Deleting keeps the row with `removed` until sync has pushed the delete, then it goes.
 */
export interface WordList {
  id: string
  name: string
  /** An icon key from COLLECTION_ICONS (the iOS app's SF Symbol names); none shows a folder. */
  icon?: string
  /** A colour key from COLLECTION_COLORS; none is plain ink. */
  color?: string
  created: number
  removed?: boolean
}

/** A badge the learner has earned (lib/achievements). Kept once earned, even if a word is later taken back. */
export interface Earned {
  id: string
  /** When it was reached, in ms. */
  at: number
}

class HanyuDB extends Dexie {
  cards!: Table<StoredCard, string>
  reviews!: Table<StoredReview, number>
  archive!: Table<ReviewArchive, string>
  days!: Table<DayLog, string>
  lessonState!: Table<LessonState, string>
  studyPlans!: Table<StudyPlan, string>
  planDays!: Table<PlanDay, string>
  planWeeks!: Table<PlanWeek, number>
  restoreJournal!: Table<RestoreJournal, string>
  remoteDays!: Table<RemoteDay, string>
  syncMeta!: Table<SyncMeta, string>
  saved!: Table<SavedWord, string>
  lists!: Table<WordList, string>
  earned!: Table<Earned, string>

  constructor() {
    // Version numbers start over in a new database; the old one ("learn-chinese", up to version 12) is copied in once.
    super('hanyu')
    this.version(1).stores({
      days: 'date, updatedAt', cards: 'id, due, kind, lessonId, updatedAt', reviews: '++id, cardId, date, updatedAt',
      lessonState: 'lessonId, updatedAt', studyPlans: 'id', planDays: 'date', planWeeks: 'week', restoreJournal: 'id',
      remoteDays: 'id, date', syncMeta: 'id', saved: 'wordId, updatedAt',
    })
    this.version(2).stores({ lists: 'id, updatedAt' })
    // Earlier builds skipped the badges the iOS app synced: pull everything once more to get them.
    this.version(3).stores({ earned: 'id, updatedAt' }).upgrade((tx) => tx.table('syncMeta').toCollection().modify({ cursor: 0 }))
    // Earlier builds worked out other devices' due dates anew, some days off: pull everything once more to get the real ones.
    this.version(4).stores({}).upgrade((tx) => tx.table('syncMeta').toCollection().modify({ cursor: 0 }))
    this.version(5).stores({ archive: 'cardId' })
    this.on('ready', (db) => copyOld(db as HanyuDB))
  }
}

/** Rows of the removed HSK 2.0 course ("hsk2-…"), left behind when the old database is copied. */
export const isOldCourse = (row: any) => /^(flash:)?hsk2-/.test(String(row.cardId ?? row.id ?? row.lessonId ?? row.wordId ?? ''))

/** Copies every row of the old database as it is (stamps and all; sync's hooks skip it), then deletes the old one. */
async function copyOld(db: HanyuDB) {
  if (!(await Dexie.exists('learn-chinese'))) return
  const old = new Dexie('learn-chinese')
  await old.open()
  // Read first: waiting on the old database inside the new one's transaction would let that transaction close.
  const rows = new Map<string, any[]>()
  for (const t of old.tables) rows.set(t.name, (await t.toArray()).filter((r) => !isOldCourse(r)))
  old.close()
  await db.transaction('rw', db.tables, async (tx) => {
    (tx as any).__remote = true
    for (const t of db.tables) if (rows.has(t.name)) await t.bulkPut(rows.get(t.name)!)
  })
  await Dexie.delete('learn-chinese')
}

export const db = new HanyuDB()
