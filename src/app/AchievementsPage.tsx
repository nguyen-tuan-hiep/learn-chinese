import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { KIND_COLOR, Medal } from '@/components/achievements/Medal'
import { Glass } from '@/components/ui/Glass'
import { AppIcon, type IconName } from '@/components/ui/AppIcon'
import { LargeTitle } from '@/components/ui/PageHeader'
import { RangeBar } from '@/components/ui/RangeBar'
import { PageSkeleton } from './skeletons'
import { ACHIEVEMENTS, badgesOf, KINDS, sentence, tally, type Kind } from '@/lib/achievements'
import { db } from '@/lib/db'
import { useStudyData } from '@/lib/useStudyData'
import { answerCount } from '@/lib/reviewArchive'

const TITLES: Record<Kind, string> = { streak: 'Streak', words: 'Words learned', levels: 'Levels', known: 'Words remembered', reviews: 'Reviews', time: 'Study time' }
const ICONS: Record<Kind, IconName> = { streak: 'flame', words: 'words', levels: 'lessons', known: 'brain', reviews: 'cards', time: 'clock' }
const UNITS: Record<Kind, string> = { streak: 'days in a row', words: 'words', levels: 'words', known: 'words', reviews: 'reviews', time: 'hours' }
const num = (n: number) => n.toLocaleString('en-US')
const day = (at: number, month: 'short' | 'long' = 'short') => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month, year: 'numeric' })

/** Every badge by kind, as in the iOS app: the next one's progress, and the day each was earned. */
export function AchievementsPage() {
  const { loaded, cards, lessonState, days } = useStudyData()
  const rows = useLiveQuery(async () => ({ earned: await db.earned.toArray(), reviews: await answerCount() }), [])
  const reached = useMemo(() => tally({ lessons: lessonState.values(), cards, days, reviews: rows?.reviews ?? 0 }), [lessonState, cards, days, rows?.reviews])
  if (!loaded || !rows) return <PageSkeleton />
  const earned = new Map(rows.earned.map((e) => [e.id, e.at]))

  return <div className="mx-auto w-full min-w-0 space-y-5 pt-3 pb-10 sm:pt-4 md:pt-0">
    <LargeTitle eyebrow={`${ACHIEVEMENTS.filter((a) => earned.has(a.id)).length} of ${ACHIEVEMENTS.length} earned`} title="Achievements" pose="cheer" />
    <div className="grid gap-5">
      {KINDS.map((kind) => {
        const badges = badgesOf(kind), next = badges.find((b) => !earned.has(b.id))
        const have = next ? Math.min(reached.get(next.id)!.have, next.goal) : 0
        return <Glass key={kind} as="section" aria-labelledby={`badges-${kind}`} className="rounded-[1.625rem]! p-4 sm:p-[1.125rem]">
          <div className="flex items-center justify-between gap-3">
            <h2 id={`badges-${kind}`} className="flex items-center gap-2.5 font-display text-title3 font-black"><AppIcon name={ICONS[kind]} className="size-7" />{TITLES[kind]}</h2>
            {!next && <span className="inline-flex items-center gap-1 text-footnote font-semibold text-success-text"><Check aria-hidden="true" className="size-4" strokeWidth={3} />All earned</span>}
          </div>
          {kind === 'known' && <p className="mt-1 text-footnote text-secondary-label">Words you'd still remember after three weeks.</p>}
          {next && kind !== 'levels' && <div className="mt-3">
            <RangeBar value={have / next.goal} fill={KIND_COLOR[kind]} className="h-3" />
            <p className="mt-1.5 text-footnote font-semibold tabular-nums text-secondary-label">{num(have)} of {num(next.goal)} {UNITS[kind]}</p>
          </div>}
          <ul className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5 md:grid-cols-6">
            {badges.map((b, tier) => {
              const at = earned.get(b.id)
              return <li key={b.id} className="flex flex-col items-center text-center">
                <Medal badge={b} tier={tier} earned={at !== undefined} className="w-full max-w-24" />
                <span className="sr-only">{sentence(b)}, {at === undefined ? 'not earned yet' : `earned ${day(at, 'long')}`}</span>
                <span aria-hidden="true" className="mt-2.5 text-caption font-semibold tabular-nums text-secondary-label">
                  {b.book && <b className="block font-display text-subhead font-black text-label">{b.book.name}</b>}
                  {at !== undefined ? day(at) : b.book ? `${num(reached.get(b.id)!.have)}/${num(b.goal)}` : null}
                </span>
              </li>
            })}
          </ul>
        </Glass>
      })}
    </div>
  </div>
}
