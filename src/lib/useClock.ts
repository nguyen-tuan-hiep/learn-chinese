import { useState } from 'react'
import { useAnimationFrame } from 'framer-motion'

/** Seconds since mount, ticking every frame while `running`. */
export function useClock(running = true) {
  const [t, setT] = useState(0)
  useAnimationFrame((ms) => { if (running) setT(ms / 1000) })
  return t
}
