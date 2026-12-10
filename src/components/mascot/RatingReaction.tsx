import { useReducedMotion } from 'framer-motion'
import { useClock } from '@/lib/useClock'
import { Baobao, type Mood } from './Baobao'
import { SPARKLE } from './Sparkle'

/** Baobao's face for each answer (1 Again, 2 Hard, 3 Good, 4 Easy). */
export const ratingMood: Record<1 | 2 | 3 | 4, Exclude<Mood, 'idle'>> = { 1: 'sad', 2: 'thinking', 3: 'happy', 4: 'starry' }


/**
 * Baobao reacting to an answer, each with its own motion (iOS Mascot.swift): a shiver for Again, a slow puzzled wobble
 * for Hard, a happy bounce for Good, and hops among spinning sparkles for Easy.
 */
export function RatingReaction({ rating, className = '' }: { rating: 1 | 2 | 3 | 4; className?: string }) {
  const reduce = useReducedMotion()
  const t = useClock(!reduce)
  let x = 0, y = 0, tilt = 0, squash = 0
  if (!reduce) {
    if (rating === 1) { x = Math.sin(t * 38) * 2.5; tilt = -5 }
    else if (rating === 2) { tilt = Math.sin(t * 2.6) * 9; squash = 0.02 * Math.sin(t * 5.2) }
    else if (rating === 3) { const hop = Math.abs(Math.sin(t * 6)); y = -hop * 8; squash = 1 - hop > 0.85 ? 0.06 : -0.02 }
    else { const hop = Math.abs(Math.sin(t * 7)); y = -hop * 16; tilt = Math.sin(t * 7) * 7; squash = 1 - hop > 0.85 ? 0.08 : -0.03 }
  }
  return <div aria-hidden="true" className={`relative ${className}`}>
    {rating === 4 && [0, 1, 2].map((i) => {
      const a = t * 2.2 + i * 2.09, size = 14 + i * 3
      return <svg key={i} viewBox="0 0 10 10" width={size} height={size} className="absolute top-1/2 left-1/2"
        style={{ transform: `translate(-50%, -50%) translate(${Math.cos(a) * 52}px, ${Math.sin(a) * 30 - 18}px)`, opacity: 0.6 + 0.4 * Math.sin(t * 6 + i) }}>
        <path d={SPARKLE} fill="var(--color-streak-core)" />
      </svg>
    })}
    <div className="size-full" style={{ transformOrigin: '50% 84%', transform: `translate(${x}px, ${y}px) rotate(${tilt}deg) scale(${1 + squash}, ${1 - squash})` }}>
      <Baobao mood={ratingMood[rating]} className="size-full" />
    </div>
  </div>
}
