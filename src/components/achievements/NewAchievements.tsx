import { playSfx } from '@/lib/sfx'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence } from 'framer-motion'
import { badgesOf, checkAchievements, sentence, type Achievement } from '@/lib/achievements'
import { useSync } from '@/lib/sync'
import { useStudyData } from '@/lib/useStudyData'
import { cheer } from '@/store/mascot'
import { FloatingCard } from '@/components/ui/FloatingCard'
import { Medal } from './Medal'

export const tierOf = (badge: Achievement) => badgesOf(badge.kind).findIndex((b) => b.id === badge.id)

/** Writes badges down as progress reaches them, and shows the new ones on a card once nothing else is being celebrated (`wait`). */
export function NewAchievements({ wait }: { wait: boolean }) {
  const { loaded, cards, lessonState, days, reviews } = useStudyData()
  // Not in the middle of a sync: the badges other devices earned may still be on their way.
  const syncing = useSync((s) => s.status === 'syncing')
  const [earned, setEarned] = useState<Achievement[]>([])
  useEffect(() => {
    if (!loaded || syncing) return
    void checkAchievements({ lessons: lessonState.values(), cards, days }).then((fresh) => { if (fresh.length) setEarned((e) => [...e, ...fresh]) })
  }, [loaded, syncing, cards, lessonState, days, reviews])
  const open = earned.length > 0 && !wait
  return createPortal(<AnimatePresence>{open && <EarnedCard badges={earned} close={() => setEarned([])} />}</AnimatePresence>, document.body)
}

/** Several badges at once share one card. */
function EarnedCard({ badges, close }: { badges: Achievement[]; close: () => void }) {
  const one = badges.length === 1
  useEffect(() => { cheer('starry', 2400); void playSfx('goal') }, [])
  return <FloatingCard title={one ? 'Achievement earned!' : `${badges.length} achievements earned!`} close={close}
    text={new Intl.ListFormat('en', { type: 'conjunction' }).format(badges.map(sentence))}>
    <div className="flex justify-center gap-2">{badges.slice(0, 3).map((b) => <Medal key={b.id} badge={b} tier={tierOf(b)} earned className={one ? 'w-40' : 'w-24'} />)}</div>
  </FloatingCard>
}
