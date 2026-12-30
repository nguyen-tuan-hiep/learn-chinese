import { useAnimate, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { fit } from '@/lib/gfx'
import { useSettings } from '@/store/settings'
import type { Mood } from './Baobao'
import { levelOf, paintMascot } from './mascots'
import { FRAME, HEADROOM, paintPose, type PoseName } from './poses'

/** Steps of a loop, as the iOS films: some eleven pictures a second. */
const STEPS = 20

/**
 * The picked mascot alive (iOS LiveMascot): it breathes, blinks and moves, busy with `pose`, or itself in a `mood`, one arm
 * waving with `waves`. `size` is its body; the props of a pose reach outside it. `header`
 * starts the box at its head, as a page's header has it: the props reach up over what is above. `level` puts its middle on the
 * middle of the text beside it. Tapped, it jumps; again,
 * it spins; once more, it dances.
 */
export function LiveMascot({ pose, mood = 'idle', waves = false, header = false, level = false, size, className = '' }: { pose?: PoseName; mood?: Mood; waves?: boolean; header?: boolean; level?: boolean; size: number; className?: string }) {
  const look = useSettings((s) => s.mascot), reduce = useReducedMotion()
  const canvas = useRef<HTMLCanvasElement>(null), taps = useRef(0)
  const [body, animate] = useAnimate<HTMLSpanElement>()

  useEffect(() => {
    const el = canvas.current!, seconds = pose === 'asleep' ? 3 : pose ? 1.8 : 1.6
    let timer = 0, drawn = -1
    const draw = (step: number) => {
      // It blinks in every other loop.
      const t = (step % STEPS) / STEPS, at = step % (STEPS * 2), blink = at === STEPS * 1.5 || at === STEPS * 1.5 + 1
      if (pose) return paintPose(fit(el, FRAME.w, FRAME.h), look, pose, t, blink)
      const w = Math.sin(2 * Math.PI * t)
      paintMascot(fit(el, 240, 240).translate(20, 20), look, mood, blink, { armL: 0.15 + 0.15 * w, armR: waves ? 1.9 + 0.4 * w : 0.15 - 0.15 * w, top: 1 + 0.07 * w })
    }
    // Woken once a step, not at every frame of the screen (up to 120 a second); a hidden tab stands still.
    const each = (seconds * 1000) / STEPS
    const loop = () => {
      const now = performance.now()
      if (!document.hidden) { drawn = Math.floor(now / each); draw(drawn) }
      timer = window.setTimeout(loop, each - (now % each))
    }
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(timer)
      if (e.isIntersecting && !reduce) loop()
    })
    io.observe(el)
    const redraw = () => draw(Math.max(0, drawn)), ro = new ResizeObserver(redraw)
    ro.observe(el)
    // A still one is not drawn again: the hanzi in its bubble may still be on their way.
    if (reduce) void document.fonts.ready.then(redraw)
    return () => { clearTimeout(timer); io.disconnect(); ro.disconnect() }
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

  const w = pose ? size * 1.3 : size, h = pose ? (size * (FRAME.h - (header ? HEADROOM : 0))) / 200 : size
  return <span aria-hidden="true" onClick={play} className={`${/(^|\s)absolute(\s|$)/.test(className) ? '' : 'relative'} inline-block shrink-0 select-none [-webkit-tap-highlight-color:transparent] ${className}`} style={{ width: w, height: h, translate: level ? `0 ${size * levelOf(look)}px` : undefined }}>
    <span ref={body} className="absolute inset-0" style={{ transformOrigin: '50% 100%' }}>
      <canvas ref={canvas} className="mascot-breathe pointer-events-none absolute" style={pose ? { left: 0, bottom: 0, width: w, height: (size * FRAME.h) / 200 } : { inset: '-10%', width: '120%', height: '120%' }} />
    </span>
  </span>
}
