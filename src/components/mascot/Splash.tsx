import { useEffect, useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { fit, rect, type G } from '@/lib/gfx'
import { useSettings } from '@/store/settings'
import { isFlat, paintMascot, pixelMascot } from './mascots'
import { ACTS, type Hero } from './splashActs'
import { track } from '@/lib/keyframes'
import { useClock } from '@/lib/useClock'

/** Frames (60 fps): the last one, and where reduce motion holds the mascot, arrived, while it fades. */
const END = 108, STILL = 80, STILL_FADE = 0.45

/** Where the top bar's Baobao sits (the visible `[data-brand]`), to fly into. */
function brandSpot(): { x: number; y: number; size: number } {
  for (const el of document.querySelectorAll('[data-brand]')) {
    const r = el.getBoundingClientRect()
    if (r.width > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width }
  }
  return { x: innerWidth / 2, y: 30, size: 44 }
}

/** Screenshot hook, as iOS's `-splashAt`: `?splashAt=0.8` holds the opening at that second (dev builds only). */
const FROZEN = import.meta.env.DEV ? new URLSearchParams(location.search).get('splashAt') : null

/** Closes the splash when its time is up, or on any key. */
function useEnd(done: () => void, reduce: boolean) {
  useEffect(() => {
    if (FROZEN) return
    const id = setTimeout(done, (reduce ? STILL_FADE : END / 60) * 1000)
    addEventListener('keydown', done)
    return () => { clearTimeout(id); removeEventListener('keydown', done) }
  }, [done, reduce])
}

/**
 * The opening, as on iOS (SplashView.swift): the mascot's act (splashActs.ts) on a canvas over the paper, then it flies up
 * to its spot in the top bar while the app fades in under it. About 1.8 s; tap or any key skips.
 */
export function Splash({ done }: { done: () => void }) {
  const look = useSettings((s) => s.mascot)
  const reduce = !!useReducedMotion()
  const clock = useClock(), t = FROZEN ? Number(FROZEN) : clock
  useEnd(done, reduce)
  const ref = useRef<HTMLCanvasElement>(null)
  const f = reduce ? STILL : t * 60
  const fade = reduce ? Math.min(1, Math.max(0, (t - 0.15) / 0.3)) : null
  const dark = document.documentElement.classList.contains('dark')
  useLayoutEffect(() => {
    if (!ref.current) return
    const w = innerWidth, h = innerHeight, g = fit(ref.current, w, h)
    const flat = isFlat(look), box = flat ? 150 : 190, c = { x: w / 2, y: h / 2 }, rest = { x: c.x, y: c.y - (look === 'baobao' ? 55 : 20) }
    const fly = track(f, [[86, 0, [0.5, 0, 0.2, 1]], [106, 1, 'linear']]), bar = fly > 0 ? brandSpot() : null
    // Baobao sits up in his steamer; the others stand on the ground.
    const feet = box * (look === 'baobao' ? 0.5 : flat ? 0.34 : 0.3)
    const hero = (o: Hero) => {
      const small = bar ? 1 - (1 - bar.size / box) * fly : 1, from = o.from ?? { x: 0, y: 0 }
      const x = rest.x + from.x + (bar ? (bar.x - rest.x) * fly : 0), y = rest.y + from.y + (bar ? (bar.y - rest.y) * fly : 0)
      const alpha = (o.alpha ?? 1) * track(f, [[102, 1, 'linear'], [108, 0, 'linear']])
      if (alpha <= 0) return
      const m: G = g.copy().translate(x, y).scale(small).translate(0, feet).scale(o.sx ?? 1, o.sy ?? 1).translate(0, -feet).rotate(o.turn ?? 0).opacity(alpha)
      if (o.paint) return o.paint(m)
      const b = m.translate(-box / 2, -box / 2).scale(box / 200)
      if (flat) paintMascot(b, look, o.mood ?? 'happy', o.blink, o.pose)
      // Pixel ones without the shadow at their feet: they turn in the air.
      else pixelMascot(b.clip(rect(0, 0, 200, 160.5)), look, { eyes: o.eyes ?? { k: 'happy' }, waving: o.waving, tails: o.tails })
    }
    ACTS[look]({ g, f, c, rest, box, dark, hero })
  }, [look, f, dark])
  const paper = fade !== null ? 1 - fade : track(f, [[90, 1, 'linear'], [108, 0, 'linear']])
  return <div aria-hidden="true" onPointerDown={done} className="fixed inset-0 z-[100] cursor-pointer overflow-hidden" style={{ opacity: fade !== null ? 1 - fade : 1 }}>
    <div className="absolute inset-0 bg-paper" style={{ opacity: paper }} />
    <canvas ref={ref} className="absolute inset-0 size-full" />
  </div>
}
