import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight } from 'lucide-react'
import { AppIcon, type IconName as AppIconName } from '@/components/ui/AppIcon'
import { PracticeGame } from '@/components/practice/PracticeGame'
import { ButtonLink } from '@/components/ui/Button'
import { Glass } from '@/components/ui/Glass'
import { LargeTitle } from '@/components/ui/PageHeader'
import { PageSkeleton } from './skeletons'
import { WORDS } from '@/data/course'
import { useCourse } from '@/lib/courseModel'
import { db } from '@/lib/db'
import { GAME_LENGTH, type Game } from '@/lib/practice'

// As iOS Game: the app's own icons, no coloured squares.
const GAMES: { game: Game; title: string; about: string; icon: AppIconName }[] = [
  { game: 'match', title: 'Match pairs', about: 'Join each word to its meaning', icon: 'cards' },
  { game: 'listen', title: 'Listen', about: 'Hear a word, pick its hanzi', icon: 'ear' },
  { game: 'tones', title: 'Tones', about: 'Which tone does it take?', icon: 'note' },
  { game: 'tricky', title: 'Often forgotten', about: 'See them all, then practice them', icon: 'brain' },
]

/** Short games with learned words. Nothing here touches the review schedule, and no score is kept. */
export function PracticePage() {
  const { loaded, reviewDeck } = useCourse()
  const again = useLiveQuery(() => db.reviews.filter((r) => r.rating === 1).toArray(), [])
  const archive = useLiveQuery(() => db.archive.toArray(), [])
  const [playing, setPlaying] = useState<Game | null>(null)
  if (!loaded || !again || !archive) return <PageSkeleton />

  const words = reviewDeck.flatMap((w) => WORDS.get(w.id)?.word ?? [])
  const misses = new Map<string, number>()
  for (const { cardId } of again) misses.set(cardId, (misses.get(cardId) ?? 0) + 1)
  for (const a of archive) misses.set(a.cardId, (misses.get(a.cardId) ?? 0) + a.again)
  const missed = (id: string) => misses.get(`flash:${id}`) ?? 0
  const tricky = words.filter((w) => missed(w.id)).sort((a, b) => missed(b.id) - missed(a.id) || a.id.localeCompare(b.id)).slice(0, 30)

  return <div className="w-full min-w-0 space-y-5 pt-3 pb-10 sm:pt-4 md:pt-0">
    <LargeTitle eyebrow="Play with words you know" title="Practice" pose="play" />
    {words.length < GAME_LENGTH ? <Glass className="flex flex-col items-center gap-3 p-6 text-center">
      <p className="text-body font-semibold text-secondary-label">Learn a lesson first, then come back to play with its words.</p>
      <ButtonLink to="/lesson" className="hat-room"><ArrowRight aria-hidden="true" className="size-4" strokeWidth={3} />Go to Lessons</ButtonLink>
    </Glass> : <>
      <ul className="grid grid-cols-2 gap-x-3.5 gap-y-[1.125rem] md:grid-cols-4">
        {GAMES.map(({ game, title, about, icon }) => {
          const empty = game === 'tricky' && !tricky.length
          return <li key={game} className="min-w-0">
            <button type="button" disabled={empty} onClick={() => setPlaying(game)}
              className="glass flex size-full cursor-pointer flex-col items-start gap-1 rounded-[1.625rem] p-4 text-left transition-transform duration-200 active:scale-[0.98] disabled:cursor-default disabled:opacity-55">
              <AppIcon name={icon} className="mb-2 size-[3.25rem]" />
              <span className="font-display text-[1.1875rem] font-black">{title}</span>
              <span className="line-clamp-2 min-h-[2lh] text-footnote font-semibold text-secondary-label">{empty ? 'None right now' : about}</span>
            </button>
          </li>
        })}
      </ul>
      <p className="px-1 text-footnote text-secondary-label">Just for fun: scores aren't kept, and your review schedule stays as it is.</p>
    </>}
    {playing && <PracticeGame game={playing} words={playing === 'tricky' ? tricky : words} close={() => setPlaying(null)} />}
  </div>
}
