import { motion } from 'framer-motion'
import { spring } from './motion'

/** Capsule progress bar as on iOS: grey track, glossy fill. `value` is 0–1. */
export function RangeBar({ value, className = '', fill = 'var(--bar-gradient)' }: { value: number; className?: string; fill?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className={`bar-track ${/(^|\s)h-/.test(className) ? '' : 'h-3.5'} ${className}`}>
    <motion.div className="bar-fill" data-empty={value > 0 ? undefined : ''} style={{ background: fill }}
      initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={spring.smooth} />
  </div>
}
