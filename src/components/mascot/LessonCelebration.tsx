import { playSfx } from '@/lib/sfx'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from 'framer-motion'
import { progress, springy } from '@/lib/keyframes'
import { useClock } from '@/lib/useClock'
import { Baobao } from './Baobao'
import { SPARKLE } from './Sparkle'

/** Seconds on the clock; every beat below is placed against these. */
const HOPS: [number, number][] = [[0.45, 1.0], [1.1, 1.6], [1.7, 2.15]]
/** How high each hop goes, in bun heights. */
const HEIGHTS = [0.9, 0.65, 0.4]
const TEXT: [number, number] = [0.75, 1.15], SPARKLE_AT = 0.55
const CANNONS = 0.2, BURST = 0.5, SECOND_BURST = 1.15, END = 3.6, FADE = 0.3
const SPOTS = [[-0.62, -0.3], [0.64, -0.5], [-0.5, 0.25], [0.56, 0.12]]
const COLORS = ['#ff9d35', '#fed756', '#ffbfd6', '#a7daff', '#9ee8b7', '#d5cafe']
const LIFE = 3.2

/** Where Baobao is at time `t`: crouching before each hop, stretched in the air, squashed on landing. */
function pose(t: number) {
  let lift = 0, squash = 0, tilt = 0
  HOPS.forEach(([a, b], i) => {
    if (t >= a - 0.12 && t <= a) squash = 0.14 * Math.sin(Math.PI * progress(t, a - 0.12, a))
    if (t >= a && t <= b) {
      const u = progress(t, a, b)
      lift = HEIGHTS[i] * 4 * u * (1 - u)
      squash = -0.07 * 4 * u * (1 - u)
      tilt = (i % 2 ? -1 : 1) * 7 * Math.sin(Math.PI * u)
    }
    if (t >= b && t <= b + 0.16) { const l = progress(t, b, b + 0.16); squash = 0.2 * (1 - l) * Math.sin(Math.PI * Math.min(1, l * 1.6 + 0.1)) }
  })
  return { lift, squash, tilt }
}

interface Burst { at: number; x: number; y: number; angle: number; spread: number; speed: number; count: number }

/** Paper confetti: plain physics of a fixed set of pieces (bursts slowed by the air, then fluttering down), so every replay looks the same. */
function drawConfetti(ctx: CanvasRenderingContext2D, t: number, bursts: Burst[]) {
  let n = 0
  for (const b of bursts) {
    const tau = t - b.at
    if (tau > 0 && tau < LIFE) for (let j = 0; j < b.count; j++) {
      const i = n + j
      const r = (k: number) => { const x = Math.sin((i * 127 + k * 311) * 12.9898) * 43758.5453; return x - Math.floor(x) }
      const angle = b.angle + (r(1) - 0.5) * Math.PI * b.spread
      const speed = b.speed * (0.45 + 0.55 * r(2))
      const travel = speed * (1 - Math.exp(-3.2 * tau)) / 3.2
      const fall = 230 * (tau - (1 - Math.exp(-2.2 * tau)) / 2.2) * 2.2
      const sway = Math.sin(tau * (3 + 3 * r(3)) + r(4) * 6) * 18 * Math.min(tau, 1)
      const size = 8 + 8 * r(5)
      ctx.save()
      ctx.globalAlpha = Math.min(1, (LIFE - tau) / 0.6)
      ctx.translate(b.x + Math.cos(angle) * travel + sway, b.y + Math.sin(angle) * travel + fall)
      ctx.rotate(r(6) * 6 + (r(7) - 0.5) * 10 * tau)
      // Flipping over: the piece narrows to an edge and widens again.
      ctx.scale(1, Math.max(Math.abs(Math.cos(tau * (5 + 6 * r(8)) + r(9) * 3)), 0.08))
      ctx.fillStyle = COLORS[Math.floor(r(11) * COLORS.length) % COLORS.length]
      ctx.beginPath()
      if (Math.floor(r(10) * 10) < 6) ctx.roundRect(-size / 2, -size * 0.3, size, size * 0.6, 1.5)
      else ctx.ellipse(0, 0, size * 0.35, size * 0.35, 0, 0, 2 * Math.PI)
      ctx.fill()
      ctx.restore()
    }
    n += b.count
  }
}

/**
 * Baobao's party for finishing a lesson (iOS LessonCelebration): it hops three times, each landing lower with a
 * squash, confetti bursts, the sparkles spin in, and the lesson's name rises beneath. Tap, Escape, or it closes itself.
 */
export function LessonCelebration({ title, words, done }: { title: string; words: number; done: () => void }) {
  const reduce = !!useReducedMotion()
  const clock = useClock()
  const t = reduce ? Math.min(1.4, clock) : clock
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => void playSfx('lesson'), [])
  useEffect(() => {
    const id = setTimeout(done, (reduce ? 2 : END) * 1000)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') done() }
    addEventListener('keydown', onKey)
    return () => { clearTimeout(id); removeEventListener('keydown', onKey) }
  }, [done, reduce])

  const w = innerWidth, h = innerHeight
  const bun = Math.min(w * 0.5, 210)
  const mid = { x: w / 2, y: h * 0.4 }
  const shown = progress(t, 0, 0.25) * (1 - progress(t, END - FADE, END))
  const p = reduce ? { lift: 0, squash: 0, tilt: 0 } : pose(t)
  const rise = progress(t, ...TEXT)

  useEffect(() => {
    const c = canvas.current, ctx = c?.getContext('2d')
    if (!c || !ctx || reduce) return
    const dpr = devicePixelRatio || 1
    if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    // Two cannons from the bottom corners, then Baobao's own pop on its first and second hops.
    drawConfetti(ctx, t, [
      { at: CANNONS, x: -10, y: h + 10, angle: -Math.PI * 0.34, spread: 0.32, speed: h * 2.8, count: 70 },
      { at: CANNONS, x: w + 10, y: h + 10, angle: -Math.PI * 0.66, spread: 0.32, speed: h * 2.8, count: 70 },
      { at: BURST, x: mid.x, y: mid.y - bun * 0.1, angle: -Math.PI / 2, spread: 0.84, speed: 900, count: 44 },
      { at: SECOND_BURST, x: mid.x, y: mid.y - bun * 0.1, angle: -Math.PI / 2, spread: 0.84, speed: 900, count: 20 },
    ])
  })

  // Into <body>: the page is a layer of its own, under the sidebar and the corner buttons.
  return createPortal(<div role="dialog" aria-modal="true" aria-label={`Lesson complete. ${title}`} onPointerDown={done}
    className="fixed inset-0 z-[90] cursor-pointer overflow-hidden text-white" style={{ opacity: shown }}>
    <div className="absolute inset-0 bg-black/58" />
    <p role="status" className="sr-only">Lesson complete</p>
    {!reduce && <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />}
    {!reduce && SPOTS.map(([x, y], i) => {
      const from = SPARKLE_AT + i * 0.12, k = progress(t, from, from + 0.5)
      const twinkle = 1 + 0.15 * Math.sin((t - from) * 6 + i * 2)
      return <svg key={i} aria-hidden="true" viewBox="0 0 10 10" width={bun * 0.17} height={bun * 0.17} className="absolute"
        style={{ left: mid.x + x * bun, top: mid.y + y * bun, opacity: Math.min(1, k * 3), transform: `translate(-50%, -50%) rotate(${100 * (1 - k)}deg) scale(${springy(k) * twinkle})` }}>
        <path d={SPARKLE} fill="#fed756" />
      </svg>
    })}
    <div aria-hidden="true" className="absolute" style={{ left: mid.x - bun / 2, top: mid.y - bun / 2, width: bun, height: bun, transform: `scale(${0.5 + 0.5 * springy(progress(t, 0, 0.4))})` }}>
      <div className="size-full" style={{ transformOrigin: '50% 100%', transform: `translateY(${-p.lift * bun}px) rotate(${p.tilt}deg) scale(${1 + p.squash}, ${1 - p.squash})` }}>
        <Baobao mood="happy" className="size-full" />
      </div>
    </div>
    <div className="absolute inset-x-0 flex flex-col items-center gap-1.5 px-6 text-center" style={{ top: mid.y + bun * 0.5 + 60, opacity: rise, transform: `translateY(${16 * (1 - rise)}px)` }}>
      <h2 className="font-display text-[2rem] leading-[1.364] font-black">Lesson complete!</h2>
      <p lang="zh-CN" className="max-w-full truncate font-han text-[1.375rem]">{title}</p>
      <p className="text-subhead font-semibold text-white/75">{words} words learned</p>
    </div>
  </div>, document.body)
}
