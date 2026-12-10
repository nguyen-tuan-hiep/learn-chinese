import { useEffect, useState } from 'react'
import { motion, useReducedMotion, type TargetAndTransition } from 'framer-motion'
import { useMascot, cheer } from '@/store/mascot'
import { Baobao, type Mood } from '@/components/mascot/Baobao'

/** How the whole bun moves for each mood (it squashes from its base). */
const BODY: Record<Mood, TargetAndTransition> = {
  idle: { y: 0, scaleX: 1, scaleY: 1, rotate: 0 },
  happy: { y: [0, -5, 0, -2, 0], scaleX: [1, 0.94, 1.06, 0.98, 1], scaleY: [1, 1.06, 0.94, 1.02, 1], rotate: 0, transition: { duration: 0.7, ease: 'easeOut' } },
  sad: { y: 1, scaleX: 1.04, scaleY: 0.95, rotate: [0, -4, 3, -2, 0], transition: { duration: 0.6, ease: 'easeInOut' } },
  thinking: { y: 0, scaleX: 1, scaleY: 1, rotate: [0, 6, -5, 3, 0], transition: { duration: 1.2, ease: 'easeInOut' } },
  starry: { y: [0, -6, 0, -3, 0], scaleX: [1, 1.1, 0.94, 1.04, 1], scaleY: [1, 0.92, 1.08, 0.97, 1], rotate: [0, -6, 5, 0, 0], transition: { duration: 0.8, ease: 'easeOut' } },
  cool: { y: [0, -3, 0], scaleX: 1, scaleY: 1, rotate: 0, transition: { duration: 0.4, ease: 'easeOut' } },
}

/** Blinks at a random moment every few seconds, like it is alive. */
function useBlink(on: boolean) {
  const [closed, setClosed] = useState(false)
  useEffect(() => {
    if (!on) return
    let t: ReturnType<typeof setTimeout>
    const loop = () => {
      t = setTimeout(() => {
        setClosed(true)
        t = setTimeout(() => { setClosed(false); loop() }, 140)
      }, 2400 + Math.random() * 3600)
    }
    loop()
    return () => clearTimeout(t)
  }, [on])
  return closed
}

/** The top bar's Baobao (and any other `live` one): shares the mascot's mood, blinks, breathes, and moves with each mood. */
export function BrandMark({ className = '', live = false }: { className?: string; live?: boolean }) {
  const shared = useMascot((s) => s.mood)
  const beat = useMascot((s) => s.beat)
  const mood: Mood = live ? shared : 'idle'
  const reduce = useReducedMotion()
  const blink = useBlink(live && !reduce)
  // Squash and stretch from the bottom of the bun (y 168 of its 200 box).
  const origin = { originX: 0.5, originY: 0.84 }
  return <span aria-hidden="true" className={`inline-block ${className}`}
    onPointerEnter={live ? (e) => { if (e.pointerType === 'mouse' && shared === 'idle') cheer('happy', 900) } : undefined}>
    {/* Breathing (idle only) wraps the mood motion. */}
    <motion.span className="block size-full" style={origin}
      animate={live && mood === 'idle' && !reduce ? { scaleY: [1, 1.03, 1], scaleX: [1, 0.99, 1] } : { scaleY: 1, scaleX: 1 }}
      transition={live && mood === 'idle' ? { duration: 3.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}>
      <motion.span key={live ? beat : 0} className="block size-full" style={origin} animate={reduce ? BODY.idle : BODY[mood]} transition={{ duration: 0.3 }}>
        <Baobao mood={mood} blink={blink} pose={mood === 'happy' || mood === 'starry' ? { armL: 0.9, armR: 0.9 } : undefined} className="size-full" />
      </motion.span>
    </motion.span>
  </span>
}
