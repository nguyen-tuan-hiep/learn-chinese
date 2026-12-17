import { startAchievementsOver } from './achievements'
import { inLists } from './saved'
import { db, type DayLog, type LessonState, type PlanDay, type PlanWeek, type ReviewArchive, type SavedWord, type StoredCard, type StoredReview, type StudyPlan } from './db'
import { useSettings, type SrsSettings } from '@/store/settings'
import { checkParameters } from 'ts-fsrs'
import { createFsrs6Scheduler, FSRS_MODEL_VERSION } from './fsrsScheduler'
import { recoverPendingRestoreSettings } from './restoreJournal'
import { parseArchive } from './reviewArchive'

export interface StudyBackup {
  format: 'learn-chinese'
  version: 0
  exportedAt: string
  cards: StoredCard[]
  reviews: StoredReview[]
  /** Answers over 90 days old, folded per word (older backups have none). */
  archive?: ReviewArchive[]
  days: DayLog[]
  lessons: LessonState[]
  studyPlan: StudyPlan | null
  planDays: PlanDay[]
  planWeeks: PlanWeek[]
  srsSettings: SrsSettings
  /** Saved words (added later in v5; older backups have none), with the collections each is in (later still). */
  saved: (Required<Pick<SavedWord, 'wordId' | 'savedAt'>> & { lists?: string[] })[]
  /** The learner's collections (the iOS app's addition; older backups have none). */
  collections?: { id: string; name: string; icon?: string; color?: string }[]
  /** Badges and when each was earned (older backups have none). */
  achievements?: { id: string; at: string }[]
}

export async function exportBackup(): Promise<StudyBackup> {
  const { fsrsModel, fsrsWeights, desiredRetention, newCardsPerDay, maximumInterval, learnAheadMinutes } = useSettings.getState()
  const srsSettings: SrsSettings = { fsrsModel, fsrsWeights: [...fsrsWeights], desiredRetention, newCardsPerDay, maximumInterval, learnAheadMinutes }
  return db.transaction('r', [db.cards, db.reviews, db.archive, db.days, db.lessonState, db.studyPlans, db.planDays, db.planWeeks, db.saved, db.lists, db.earned], async () => ({
    format: 'learn-chinese' as const, version: 0 as const, exportedAt: new Date().toISOString(),
    cards: await db.cards.toArray(), reviews: await db.reviews.toArray(), archive: await db.archive.toArray(), days: await db.days.toArray(), lessons: await db.lessonState.toArray(),
    studyPlan: await db.studyPlans.get('main') ?? null, planDays: await db.planDays.toArray(), planWeeks: await db.planWeeks.toArray(),
    srsSettings,
    saved: (await db.saved.toArray()).filter((w) => w.savedAt).map((w) => ({ wordId: w.wordId, savedAt: w.savedAt!, lists: inLists(w) })),
    collections: (await db.lists.toArray()).filter((l) => !l.removed).sort((a, b) => a.created - b.created)
      .map(({ id, name, icon, color }) => ({ id, name, icon, color })),
    achievements: (await db.earned.toArray()).map(({ id, at }) => ({ id, at: new Date(at).toISOString() })),
  }))
}

type Row = Record<string, unknown>
const invalid = (): never => { throw new Error('The backup file has the wrong format or contains invalid data.') }
function row(value: unknown): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid()
  return value as Row
}
function str(value: unknown): string {
  if (typeof value !== 'string' || !value.length || value.length > 10000) return invalid()
  return value
}
function num(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return invalid()
  return value
}
function finite(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return invalid()
  return value
}
function integer(value: unknown): number {
  const n = num(value)
  if (!Number.isSafeInteger(n)) return invalid()
  return n
}
function date(value: unknown): Date {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return invalid()
  return new Date(value)
}
function day(value: unknown): string {
  const s = str(value)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s) return invalid()
  return s
}
function kind(value: unknown): StoredCard['kind'] {
  if (value !== 'flash') return invalid()
  return value as StoredCard['kind']
}
function state(value: unknown): StoredCard['state'] {
  const n = integer(value)
  if (n > 3) return invalid()
  return n as StoredCard['state']
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length > 200000) return invalid()
  return value
}
function unique<T>(values: T[], key: (v: T) => string | number): T[] {
  if (new Set(values.map(key)).size !== values.length) return invalid()
  return values
}

function validated<T>(parse: () => T): T {
  try { return parse() } catch { return invalid() }
}

/** Validate before changing any data, and revive dates used by FSRS and IndexedDB. */
export function parseBackup(source: string): StudyBackup {
  if (source.length > 200 * 1024 * 1024) throw new Error('The file is larger than 200 MB.')
  const data = row(JSON.parse(source))
  if (data.format !== 'learn-chinese' || data.version !== 0) return invalid()
  const cards = unique(list(data.cards).map((value): StoredCard => {
    const c = row(value)
    const k = kind(c.kind), ref = str(c.ref), id = str(c.id)
    if (id !== `${k}:${ref}`) return invalid()
    const last_review = c.last_review == null ? undefined : date(c.last_review)
    const parsed = { due: date(c.due), last_review, stability: num(c.stability), difficulty: num(c.difficulty),
      elapsed_days: num(c.elapsed_days), scheduled_days: num(c.scheduled_days), reps: integer(c.reps),
      lapses: integer(c.lapses), learning_steps: integer(c.learning_steps), state: state(c.state) }
    if (parsed.state !== 0 && !last_review) return invalid()
    return { ...parsed, id, kind: k, ref, lessonId: str(c.lessonId), createdAt: date(c.createdAt) }
  }), (c) => c.id)
  const ids = new Set(cards.map((c) => c.id))
  const reviews = list(data.reviews).map((value): StoredReview => {
    const r = row(value), k = kind(r.kind), cardId = str(r.cardId), rating = integer(r.rating)
    if (rating < 1 || rating > 4 || !ids.has(cardId) || !cardId.startsWith(`${k}:`)) return invalid()
    const parsed = { rating, due: date(r.due), review: date(r.review), state: state(r.state),
      stability: num(r.stability), difficulty: num(r.difficulty), elapsed_days: num(r.elapsed_days),
      last_elapsed_days: num(r.last_elapsed_days), scheduled_days: num(r.scheduled_days), learning_steps: integer(r.learning_steps) }
    return { ...parsed, ...(r.id == null ? {} : { id: integer(r.id) }), cardId, kind: k, date: day(r.date) }
  })
  const archive = unique(list(data.archive ?? []).map((value) => parseArchive(value) ?? invalid()), (a) => a.cardId)
  const days = unique(list(data.days).map((value): DayLog => { const d = row(value); return { date: day(d.date), seconds: num(d.seconds) } }), (d) => d.date)
  const lessons = unique(list(data.lessons).map((value): LessonState => {
    const l = row(value), done = row(l.done)
    const allowed = ['vocab', 'pronunciation']
    if (Object.keys(done).some((key) => !allowed.includes(key))) return invalid()
    const cleanDone: LessonState['done'] = {}
    for (const key of allowed as (keyof LessonState['done'])[]) if (done[key] !== undefined) cleanDone[key] = num(done[key])
    if (l.skipped != null && typeof l.skipped !== 'boolean') return invalid()
    return { lessonId: str(l.lessonId), done: cleanDone, ...(l.skipped ? { skipped: true } : {}) }
  }), (l) => l.lessonId)
  const studyPlan = data.studyPlan != null ? (() => {
    const plan = row(data.studyPlan)
    if (plan.id !== 'main') return invalid()
    return { id: 'main' as const, startDate: day(plan.startDate) }
  })() : null
  const planDays = unique(list(data.planDays).map((value): PlanDay => {
    const entry = row(value)
    if (entry.shadowDone != null && typeof entry.shadowDone !== 'boolean') return invalid()
    if (entry.speakingDone != null && typeof entry.speakingDone !== 'boolean') return invalid()
    return { date: day(entry.date), shadowDone: entry.shadowDone === true, speakingDone: entry.speakingDone === true }
  }), (entry) => entry.date)
  const planWeeks = unique(list(data.planWeeks).map((value): PlanWeek => {
    const entry = row(value), week = integer(entry.week)
    if (week < 1 || week > 26) return invalid()
    const percent = (value: unknown) => value == null ? undefined : integer(value)
    const listeningPercent = percent(entry.listeningPercent), readingPercent = percent(entry.readingPercent)
    if ((listeningPercent ?? 0) > 100 || (readingPercent ?? 0) > 100) return invalid()
    const speakingMinutes = entry.speakingMinutes == null ? undefined : num(entry.speakingMinutes)
    if (speakingMinutes !== undefined && speakingMinutes > 60) return invalid()
    if (entry.note != null && (typeof entry.note !== 'string' || entry.note.length > 500)) return invalid()
    return { week, listeningPercent, readingPercent, speakingMinutes, note: entry.note as string | undefined }
  }), (entry) => entry.week)
  const srsSettings = (() => {
    const value = row(data.srsSettings)
    const fsrsModel = value.fsrsModel
    const fsrsWeights = list(value.fsrsWeights).map(finite)
    const desiredRetention = num(value.desiredRetention)
    const newCardsPerDay = integer(value.newCardsPerDay)
    const maximumInterval = integer(value.maximumInterval)
    const learnAheadMinutes = integer(value.learnAheadMinutes)
    if (fsrsModel !== FSRS_MODEL_VERSION || ![17, 19, 21].includes(fsrsWeights.length) || desiredRetention < 0.7 || desiredRetention > 0.99 || newCardsPerDay > 999 || maximumInterval < 1 || maximumInterval > 36500 || learnAheadMinutes > 1440) return invalid()
    validated(() => checkParameters(fsrsWeights))
    validated(() => createFsrs6Scheduler({ desiredRetention, maximumInterval, weights: fsrsWeights }))
    return { fsrsModel, fsrsWeights, desiredRetention, newCardsPerDay, maximumInterval, learnAheadMinutes }
  })()
  const strings = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined
  const saved = unique(list(data.saved ?? []).map((value) => {
    const w = row(value), lists = strings(w.lists)
    return { wordId: str(w.wordId), savedAt: num(w.savedAt), ...(lists ? { lists } : {}) }
  }), (w) => w.wordId)
  const key = (v: unknown) => (typeof v === 'string' ? v : undefined)
  const collections = unique(list(data.collections ?? []).flatMap((value) => {
    const c = row(value)
    return typeof c.id === 'string' && c.id && c.id !== 'default' && typeof c.name === 'string' && c.name ? [{ id: c.id, name: c.name, icon: key(c.icon), color: key(c.color) }] : []
  }), (c) => c.id)
  const achievements = unique(list(data.achievements ?? []).map((value) => {
    const a = row(value)
    return { id: str(a.id), at: date(a.at).toISOString() }
  }), (a) => a.id)
  return { format: 'learn-chinese', version: 0, exportedAt: date(data.exportedAt).toISOString(), cards, reviews, archive, days, lessons, studyPlan, planDays, planWeeks, srsSettings, saved, collections, achievements }
}

/** Replace atomically after the user reviews and confirms the backup. */
export async function restoreBackup(backup: StudyBackup) {
  startAchievementsOver()
  await db.transaction('rw', [db.cards, db.reviews, db.archive, db.days, db.lessonState, db.studyPlans, db.planDays, db.planWeeks, db.restoreJournal, db.saved, db.lists, db.earned], async () => {
    await db.cards.clear(); await db.reviews.clear(); await db.archive.clear(); await db.days.clear(); await db.lessonState.clear()
    await db.studyPlans.clear(); await db.planDays.clear(); await db.planWeeks.clear()
    await db.restoreJournal.clear()
    await db.cards.bulkAdd(backup.cards); await db.reviews.bulkAdd(backup.reviews); await db.archive.bulkAdd(backup.archive ?? [])
    await db.days.bulkAdd(backup.days); await db.lessonState.bulkAdd(backup.lessons)
    if (backup.studyPlan) await db.studyPlans.add(backup.studyPlan)
    await db.planDays.bulkAdd(backup.planDays); await db.planWeeks.bulkAdd(backup.planWeeks)
    await db.saved.clear(); await db.saved.bulkAdd(backup.saved)
    await db.lists.clear(); await db.lists.bulkAdd((backup.collections ?? []).map((c, i) => ({ ...c, created: Date.now() + i })))
    await db.earned.clear(); await db.earned.bulkAdd((backup.achievements ?? []).map((a) => ({ id: a.id, at: Date.parse(a.at) })))
    await db.restoreJournal.put({
      id: 'srs-settings', settings: { ...backup.srsSettings, fsrsWeights: [...backup.srsSettings.fsrsWeights] },
    })
  })
  await recoverPendingRestoreSettings()
}
