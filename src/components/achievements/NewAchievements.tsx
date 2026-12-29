import { playSfx } from '@/lib/sfx'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { badgesOf, checkAchievements, sentence, type Achievement } from '@/lib/achievements'
import { lockScroll } from '@/lib/scrollLock'
import { useSync } from '@/lib/sync'
import { useStudyData } from '@/lib/useStudyData'
import { cheer } from '@/store/mascot'
import { Button } from '@/components/ui/Button'
import { spring } from '@/components/ui/motion'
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
  const button = useRef<HTMLDivElement>(null)
  const one = badges.length === 1
  useEffect(() => {
    cheer('starry', 2400)
    void playSfx('goal')
    const before = document.activeElement as HTMLElement | null
    button.current?.querySelector('button')?.focus()
    const unlock = lockScroll()
    return () => { unlock(); before?.focus?.() }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'Tab') e.preventDefault() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [close])
  return <motion.div role="dialog" aria-modal="true" aria-labelledby="earned-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    className="fixed inset-0 z-[80] grid place-items-center bg-(--scrim) px-5 backdrop-blur-sm" onClick={close}>
    <motion.div initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }} transition={spring.bouncy} onClick={(e) => e.stopPropagation()}
      className="glass-thick w-full max-w-sm rounded-panel p-6 text-center text-label shadow-lift">
      <div className="flex justify-center gap-2">{badges.slice(0, 3).map((b) => <Medal key={b.id} badge={b} tier={tierOf(b)} earned className={one ? 'w-40' : 'w-24'} />)}</div>
      <h2 id="earned-title" className="mt-5 font-display text-title1 font-black">{one ? 'Achievement earned!' : `${badges.length} achievements earned!`}</h2>
      <p className="mt-1.5 text-callout text-secondary-label">{new Intl.ListFormat('en', { type: 'conjunction' }).format(badges.map(sentence))}</p>
      <div ref={button} className="mt-5"><Button size="lg" className="w-full" onClick={close}>Nice</Button></div>
    </motion.div>
  </motion.div>
}
