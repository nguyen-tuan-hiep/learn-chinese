import { useEffect } from 'react'
import { useAnimate, useReducedMotion, type AnimationOptions, type DOMKeyframesDefinition } from 'framer-motion'
import { burst } from '@/components/ui/burst'
import { MASCOT } from '@/components/ui/PageHeader'
import { useClock } from '@/lib/useClock'
import { Baobao, type Mood } from './Baobao'
import { LiveMascot } from './LiveMascot'
import { FRAME, HEADROOM, INSET } from './poses'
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

/** What the header's Baobao does at each answer (iOS RatingReaction.intro): shakes his head, cocks it, jumps, jumps with a full turn. */
const MOVES: Record<1 | 2 | 3 | 4, [DOMKeyframesDefinition, AnimationOptions]> = {
  1: [{ x: [0, 4, -4, 3, -2, 1, 0], rotate: [0, 6, -5, 4, -3, 1, 0] }, { duration: 0.55 }],
  2: [{ rotate: [0, 11, 8] }, { duration: 0.4 }],
  3: [{ y: [0, 0, -14, 0, 0], scaleX: [1, 1.08, 0.94, 1.07, 1], scaleY: [1, 0.92, 1.06, 0.93, 1] }, { duration: 0.6, times: [0, 0.17, 0.45, 0.75, 1] }],
  // The turn ends at 0, so coming to rest doesn't unwind it.
  4: [{ y: [0, 0, -19, 0, 0], rotate: [-360, -360, -180, 0, 0], scaleX: [1, 1.08, 0.95, 1.08, 1], scaleY: [1, 0.92, 1.05, 0.92, 1] }, { duration: 0.75, times: [0, 0.13, 0.47, 0.8, 1] }],
}

/**
 * Review's one Baobao, in the page's header (iOS ReviewMascot): calm while he waits, reacting to the answer just given.
 * He stays the same Baobao: his face changes and he moves, never swapped for another. A new `reaction` object plays again.
 */
export function ReviewMascot({ reaction = null }: { reaction?: { rating: 1 | 2 | 3 | 4 } | null }) {
  const reduce = useReducedMotion()
  const [body, animate] = useAnimate<HTMLSpanElement>()
  useEffect(() => {
    if (reduce) return
    if (!reaction) { void animate(body.current, { x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 }, { type: 'spring', duration: 0.35, bounce: 0.2 }); return }
    void animate(body.current, ...MOVES[reaction.rating])
    if (reaction.rating > 2) burst(body.current, reaction.rating === 4 ? 100 : 70)
  }, [reaction, reduce, animate, body])
  // The box of the other pages' posing mascot, so he sits where theirs does.
  const k = MASCOT / 200
  return <span aria-hidden="true" className="relative inline-block shrink-0" style={{ width: FRAME.w * k, height: (FRAME.h - HEADROOM) * k }}>
    {/* Turned about his middle on Easy, about his feet otherwise. */}
    <span ref={body} className="absolute" style={{ width: MASCOT, height: MASCOT, left: INSET.x * k, top: (INSET.y - HEADROOM) * k, transformOrigin: reaction?.rating === 4 ? '50% 55%' : '50% 84%' }}>
      <LiveMascot mood={reaction ? ratingMood[reaction.rating] : 'idle'} size={MASCOT} className="absolute inset-0" />
    </span>
  </span>
}
