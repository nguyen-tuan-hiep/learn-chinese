import { useReducedMotion } from 'framer-motion'
import { FLAME_LAYERS, FLAME_SECONDS } from '@/lib/flame'
import { AppIcon } from './AppIcon'

/** One loop of each layer as the shapes the browser moves between by itself, so a page with a flame on it stays quiet. */
const LOOPS = FLAME_LAYERS.map(({ draw, late }) => Array.from({ length: 25 }, (_, i) => draw(i / 24 - late)).join(';'))

/** The streak flame (iOS Icon.flame), burning; `lit={false}` is the grey one (no study yet today). */
export function StreakFlame({ className = 'size-5', lit = true }: { className?: string; lit?: boolean }) {
  const reduce = useReducedMotion()
  if (!lit || reduce) return <AppIcon name={lit ? 'flame' : 'flameOff'} className={className} />
  return <svg aria-hidden="true" viewBox="0 0 48 48" className={`shrink-0 overflow-visible ${className}`}>
    {FLAME_LAYERS.map(({ draw, lit, width, move }, i) => <path key={i} d={draw(null)} fill={`#${lit.toString(16)}`} stroke={`#${lit.toString(16)}`} strokeWidth={width} strokeLinejoin="round" transform={move}>
      <animate attributeName="d" values={LOOPS[i]} dur={`${FLAME_SECONDS}s`} repeatCount="indefinite" />
    </path>)}
  </svg>
}
