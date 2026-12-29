import { useAnimate, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { fit } from '@/lib/gfx'
import { useSettings } from '@/store/settings'
import type { Mood } from './Baobao'
import { paintMascot } from './mascots'
import { FRAME, UNDERFOOT, paintPose, type PoseName } from './poses'

/** Steps of a loop, as the iOS films: some eleven pictures a second. */
const STEPS = 20

/**
 * The picked mascot alive (iOS LiveMascot): it breathes, blinks and moves, busy with `pose`, or itself in a `mood`, one arm
 * waving with `waves`. `size` is its body; the props of a pose reach outside it. `grounded`
 * ends the box at its feet, so it stands level with the text beside it. Tapped, it jumps; again,
 * it spins; once more, it dances.
 */
export function LiveMascot({ pose, mood = 'idle', waves = false, grounded = false, size, className = '' }: { pose?: PoseName; mood?: Mood; waves?: boolean; grounded?: boolean; size: number; className?: string }) {
  const look = useSettings((s) => s.mascot), reduce = useReducedMotion()
  const canvas = useRef<HTMLCanvasElement>(null), taps = useRef(0)
  const [body, animate] = useAnimate<HTMLSpanElement>()

  useEffect(() => {
    const el = canvas.current!, seconds = pose === 'asleep' ? 3 : pose ? 1.8 : 1.6
    let frame = 0, drawn = -1
    const draw = (step: number) => {
      // It blinks in every other loop.
      const t = (step % STEPS) / STEPS, at = step % (STEPS * 2), blink = at === STEPS * 1.5 || at === STEPS * 1.5 + 1
      if (pose) return paintPose(fit(el, FRAME.w, FRAME.h), look, pose, t, blink)
      const w = Math.sin(2 * Math.PI * t)
      paintMascot(fit(el, 240, 240).translate(20, 20), look, mood, blink, { armL: 0.15 + 0.15 * w, armR: waves ? 1.9 + 0.4 * w : 0.15 - 0.15 * w, top: 1 + 0.07 * w })
    }
    const loop = (now: number) => {
      const step = Math.floor((now / 1000 / seconds) * STEPS)
      if (step !== drawn) { drawn = step; draw(step) }
      frame = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame)
      if (e.isIntersecting && !reduce) frame = requestAnimationFrame(loop)
    })
    io.observe(el)
    const redraw = () => draw(Math.max(0, drawn)), ro = new ResizeObserver(redraw)
    ro.observe(el)
    // A still one is not drawn again: the hanzi in its bubble may still be on their way.
    if (reduce) void document.fonts.ready.then(redraw)
    return () => { cancelAnimationFrame(frame); io.disconnect(); ro.disconnect() }
  }, [look, pose, mood, waves, reduce])

  const play = () => {
    if (reduce) return
    const trick = taps.current++ % 3, spins = trick === 1, dances = trick === 2
    void animate(body.current, {
      y: [0, 0, spins ? -34 : dances ? -6 : -24, 0, 0], scaleY: [1, 0.86, 1.08, 0.88, 1], scaleX: [1, 1.1, 0.95, 1.1, 1],
      rotate: spins ? [0, 0, 180, 360, 360] : dances ? [0, -13, 13, -8, 0] : 0,
    }, { duration: dances ? 0.9 : 0.75, times: [0, 0.13, 0.37, 0.62, 1], ease: 'easeInOut' })
      // Back to no turn, or the next tap would unwind the spin.
      .then(() => animate(body.current, { rotate: 0 }, { duration: 0 }))
  }

  const w = pose ? size * 1.3 : size, h = pose ? (size * (FRAME.h - (grounded ? UNDERFOOT : 0))) / 200 : size
  return <span aria-hidden="true" onClick={play} className={`${/(^|\s)absolute(\s|$)/.test(className) ? '' : 'relative'} inline-block shrink-0 select-none [-webkit-tap-highlight-color:transparent] ${className}`} style={{ width: w, height: h }}>
    <span ref={body} className="absolute inset-0" style={{ transformOrigin: '50% 100%' }}>
      <canvas ref={canvas} className="mascot-breathe pointer-events-none absolute" style={pose ? { left: 0, top: 0, width: w, height: (size * FRAME.h) / 200 } : { inset: '-10%', width: '120%', height: '120%' }} />
    </span>
  </span>
}
