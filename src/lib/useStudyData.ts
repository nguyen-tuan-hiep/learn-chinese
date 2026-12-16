import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type LessonState } from './db'
import { dateKey, streakFrom } from './progress'
import { computeStats, State, type SrsStats } from './srs'

function useSharedStudyData() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = setInterval(update, 15000)
    window.addEventListener('focus', update)
    return () => { clearInterval(timer); window.removeEventListener('focus', update) }
  }, [])
  const since = dateKey(new Date(now.getTime() - 30 * 86_400_000))
  const data = useLiveQuery(async () => {
    const [cards, reviews, local, remote, lessons, studyPlan, planDays, planWeeks] = await Promise.all([
      db.cards.toArray(), db.reviews.where('date').aboveOrEqual(since).toArray(), db.days.toArray(), db.remoteDays.toArray(), db.lessonState.toArray(),
      db.studyPlans.get('main'), db.planDays.toArray(), db.planWeeks.toArray(),
    ])
    // Study time from every synced device counts, added up per day.
    const total = new Map<string, number>()
    for (const d of [...local, ...remote]) total.set(d.date, (total.get(d.date) ?? 0) + d.seconds)
    const days = [...total].map(([date, seconds]) => ({ date, seconds })).sort((a, b) => a.date.localeCompare(b.date))
    // The iOS app also sends a card for each word learned but not answered yet. Here such a word has none: it is new, and
    // waits for the day's limit on new words instead of counting as due.
    return { cards: cards.filter((c) => c.state !== State.New), reviews, days, lessons, studyPlan, planDays, planWeeks }
  }, [since])

  return useMemo(() => {
    const today = dateKey(now)
    const stats: SrsStats | null = data ? computeStats(data.cards, data.reviews, now) : null
    const lessonState = new Map<string, LessonState>((data?.lessons ?? []).map((l) => [l.lessonId, l]))
    return {
      loaded: !!data, now, cards: data?.cards ?? [], reviews: data?.reviews ?? [], days: data?.days ?? [], stats, lessonState,
      studyPlan: data?.studyPlan ?? null, planDays: data?.planDays ?? [], planWeeks: data?.planWeeks ?? [],
      minutesToday: Math.round((data?.days.find((d) => d.date === today)?.seconds ?? 0) / 60),
      streak: streakFrom(data?.days ?? []),
    }
  }, [data, now])
}

const StudyContext = createContext<ReturnType<typeof useSharedStudyData> | null>(null)

/** One live subscription shared by the layout and pages. */
export function StudyDataProvider({ children }: { children: ReactNode }) {
  return createElement(StudyContext.Provider, { value: useSharedStudyData() }, children)
}

export function useStudyData() {
  const data = useContext(StudyContext)
  if (!data) throw new Error('useStudyData needs StudyDataProvider')
  return data
}
