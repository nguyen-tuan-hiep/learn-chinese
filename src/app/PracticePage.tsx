import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AudioLines, Ear, Link2, Target, type LucideIcon } from 'lucide-react'
import { PracticeGame } from '@/components/practice/PracticeGame'
import { ButtonLink } from '@/components/ui/Button'
import { Glass } from '@/components/ui/Glass'
import { LargeTitle } from '@/components/ui/PageHeader'
import { Baobao } from '@/components/mascot/Baobao'
import { PageSkeleton } from './skeletons'
import { WORDS } from '@/data/course'
import { useCourse } from '@/lib/courseModel'
import { db } from '@/lib/db'
import { GAME_LENGTH, type Game } from '@/lib/practice'

const GAMES: { game: Game; title: string; about: string; icon: LucideIcon; color: string }[] = [
  { game: 'match', title: 'Match pairs', about: 'Join each word to its meaning', icon: Link2, color: 'var(--pastel-green)' },
  { game: 'listen', title: 'Listen', about: 'Hear a word, pick its hanzi', icon: Ear, color: 'var(--pastel-peach)' },
  { game: 'tones', title: 'Tones', about: 'Which tone does it take?', icon: AudioLines, color: 'var(--pastel-lilac)' },
  { game: 'tricky', title: 'Tricky words', about: 'The ones you press Again on most', icon: Target, color: 'var(--pastel-pink)' },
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

  return <div className="w-full min-w-0 space-y-6 pt-6 pb-10 sm:pt-8">
    <LargeTitle eyebrow="Play with words you know" title="Practice" />
    {words.length < GAME_LENGTH ? <Glass className="flex flex-col items-center gap-4 px-6 py-10 text-center">
      <Baobao mood="happy" className="size-36" />
      <p className="max-w-sm text-callout">Learn a lesson first, then come back to play with its words.</p>
      <ButtonLink to="/lesson">Go to Lessons</ButtonLink>
    </Glass> : <>
      <ul className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {GAMES.map(({ game, title, about, icon: Icon, color }) => {
          const empty = game === 'tricky' && !tricky.length
          return <li key={game} className="min-w-0">
            <button type="button" disabled={empty} onClick={() => setPlaying(game)}
              className="glass flex size-full cursor-pointer flex-col items-start rounded-[1.75rem] p-4 text-left transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98] disabled:cursor-default disabled:opacity-55 disabled:hover:translate-y-0 sm:p-5">
              <span className="grid size-13 place-items-center rounded-2xl text-[#15120f]" style={{ background: color }}><Icon aria-hidden="true" className="size-6" /></span>
              <span className="mt-4 font-display text-title3 font-black">{title}</span>
              <span className="mt-1 text-footnote text-secondary-label">{empty ? 'None yet: press Again in Review' : about}</span>
            </button>
          </li>
        })}
      </ul>
      <p className="px-1 text-footnote text-secondary-label">Just for fun: scores aren't kept, and your review schedule stays as it is.</p>
    </>}
    {playing && <PracticeGame game={playing} words={playing === 'tricky' ? tricky : words} close={() => setPlaying(null)} />}
  </div>
}
