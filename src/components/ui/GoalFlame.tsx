import { useId, useRef, useState, type ReactNode } from 'react'
import { FLAME_LAYERS, FLAME_SECONDS } from '@/lib/flame'
import { useAnimationFrame, useReducedMotion } from 'framer-motion'

/**
 * The fire of the daily goal's card (iOS GoalFlame, the same numbers): a spark at the bottom swells into a flame, throws
 * embers out as it catches, then burns on, its tongues licking up.
 */
export function GoalFlame() {
  const reduce = !!useReducedMotion()
  const start = useRef<number | null>(null)
  const [clock, setClock] = useState(0)
  useAnimationFrame((ms) => { if (reduce) return; start.current ??= ms; setClock((ms - start.current) / 1000) })
  const t = reduce ? 3 : clock, loops = t / FLAME_SECONDS
  // Its own, as two on a page would share the first one's.
  const id = useId()
  // A spring let go at 0.15 s: past its height, back, and still.
  const s = Math.max(0, t - 0.15), up = 1 - Math.exp(-6 * s) * Math.cos(8 * s), wide = 1 - Math.exp(-6.5 * s) * Math.cos(7 * s)
  const embers: ReactNode[] = []
  const ember = (key: string, x: number, y: number, r: number, fill: string, opacity = 1) => { if (r > 0 && opacity > 0) embers.push(<circle key={key} cx={x} cy={y} r={r} fill={fill} opacity={opacity} />) }
  // A ring of them as it catches, then one after another off the top.
  const b = (t - 0.3) / 0.9
  if (b > 0 && b < 1) for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * 2 * Math.PI, far = (62 + ((i * 7) % 5) * 6) * (1 - (1 - b) ** 3)
    ember(`b${i}`, 100 + Math.cos(a) * far, 100 + Math.sin(a) * far * 0.85 + 14 * b * b, (i % 2 ? 3 : 4.5) * (1 - b), i % 3 ? '#ff9600' : '#ffdc3d')
  }
  for (let i = 0; i < 7; i++) {
    const age = (t - 0.8) / (1.5 + (i % 3) * 0.3) - i / 7
    if (age <= 0) continue
    const p = age % 1
    ember(`r${i}`, 100 + (i - 3) * 11 + 7 * Math.sin(p * 6 + i * 2), 96 - 88 * p, (2.4 + (i % 3)) * (1 - p), i % 2 ? '#ff8a00' : '#ffb800', Math.min(1, p * 6))
  }
  return <svg aria-hidden="true" viewBox="0 0 200 170" width={200} height={170} className="mx-auto block overflow-visible">
    <defs>
      <radialGradient id={id + 'glow'} gradientUnits="userSpaceOnUse" cx={100} cy={95} r={80}><stop offset="0.1" stopColor="#ffc24d" /><stop offset="1" stopColor="#ffc24d" stopOpacity={0} /></radialGradient>
    </defs>
    <circle cx={100} cy={95} r={80} fill={`url(#${id}glow)`} opacity={0.4 * Math.min(1, s * 2) * (0.9 + 0.1 * Math.sin(t * 5))} />
    {embers}
    <g transform={`translate(100 160) scale(${2.9 * Math.max(0.01, wide)} ${2.9 * Math.max(0.01, up)}) translate(-24 -48)`}>
      {FLAME_LAYERS.map(({ draw, late, lit, width, move }, i) => <path key={i} d={draw(loops - late)} fill={`#${lit.toString(16)}`} stroke={`#${lit.toString(16)}`} strokeWidth={width} strokeLinejoin="round" transform={move} />)}
    </g>
  </svg>
}
