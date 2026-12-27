import { useEffect, useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { fit, rect, type G } from '@/lib/gfx'
import { useSettings } from '@/store/settings'
import { isFlat, paintMascot, pixelMascot } from './mascots'
import { ACTS, type Hero } from './splashActs'
import { io, out, track, eased, type Key } from '@/lib/keyframes'
import { useClock } from '@/lib/useClock'
import { Baobao } from './Baobao'

/** Frames (60 fps): the last one, and where reduce motion holds Baobao sitting in the steamer while it fades. */
const END = 108, STILL = 80, STILL_FADE = 0.45

/** Steam puffs: the frame each starts, its x from the steamer's centre, and its size. */
const PUFFS: [number, number, number][] = [
  [10, -50, 22], [16, 45, 26], [20, -15, 20],
  [26, -70, 30], [26, 0, 38], [26, 70, 30], [30, -35, 24], [30, 35, 24],
  [64, -85, 20], [64, 85, 20]]

/** Where the top bar's Baobao sits (the visible `[data-brand]`), to fly into. */
function brandSpot(): { x: number; y: number; size: number } {
  for (const el of document.querySelectorAll('[data-brand]')) {
    const r = el.getBoundingClientRect()
    if (r.width > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width }
  }
  return { x: innerWidth / 2, y: 30, size: 44 }
}

/**
 * The opening, as on iOS (SplashView.swift): the closed steamer sits on the paper, its lid rattles twice with steam,
 * then flies off as Baobao leaps out with a spin, lands back with a squash and cheers; the steamer drops away and
 * Baobao flies up to its spot in the top bar while the app fades in under it. About 1.8 s; tap or any key skips.
 */
export function Splash({ done }: { done: () => void }) {
  const look = useSettings((s) => s.mascot)
  return look === 'baobao' ? <Steamer done={done} /> : <Act look={look} done={done} />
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

/** Every other mascot's opening (splashActs.ts), drawn on a canvas over the paper; the mascot flies to the top bar the same way. */
function Act({ look, done }: { look: Exclude<ReturnType<typeof useSettings.getState>['mascot'], 'baobao'>; done: () => void }) {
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
    const flat = isFlat(look), box = flat ? 150 : 190, c = { x: w / 2, y: h / 2 }, rest = { x: c.x, y: c.y - 20 }
    const fly = track(f, [[86, 0, [0.5, 0, 0.2, 1]], [106, 1, 'linear']]), bar = fly > 0 ? brandSpot() : null
    const feet = box * (flat ? 0.34 : 0.3)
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

/** Baobao's opening: out of the steamer. */
function Steamer({ done }: { done: () => void }) {
  const reduce = !!useReducedMotion()
  const t = useClock()
  useEnd(done, reduce)

  const f = reduce ? STILL : t * 60
  const fade = reduce ? Math.min(1, Math.max(0, (t - 0.15) / 0.3)) : null
  const c = { x: innerWidth / 2, y: innerHeight / 2 }
  const rest = { x: c.x, y: c.y - 55 }
  const k = (keys: Key[]) => track(f, keys)
  const basketY = k([[24, 1, io], [27, 0.9, out], [34, 1.04, io], [40, 1, 'linear']])
  const lidY = k([[12, 0, io], [16, -7, io], [19, 0, io], [22, -9, io], [26, 0, [0.1, 0.7, 0.3, 1]], [48, -260, 'linear']])
  const lidX = k([[26, 0, [0.3, 0, 0.6, 1]], [48, 140, 'linear']])
  const lidTurn = k([[12, 0, io], [16, -0.08, io], [19, 0, io], [22, 0.1, io], [26, 0, [0.2, 0.6, 0.4, 1]], [48, 1.3, 'linear']])
  const lidOpacity = k([[38, 1, 'linear'], [48, 0, 'linear']])
  const leap = k([[26, 87, [0.15, 0.7, 0.35, 1]], [44, -140, io], [50, -146, [0.55, 0, 0.95, 0.5]], [64, 0, 'linear']])
  const sy = k([[26, 1, out], [30, 1.18, io], [44, 1, 'linear'], [50, 1, [0.5, 0, 0.9, 0.6]], [62, 1.08, out], [66, 0.8, io], [73, 1.06, io], [80, 1, 'linear']])
  const sx = k([[26, 1, out], [30, 0.88, io], [44, 1, 'linear'], [50, 1, [0.5, 0, 0.9, 0.6]], [62, 0.94, out], [66, 1.18, io], [73, 0.97, io], [80, 1, 'linear']])
  const spin = k([[30, 0, [0.45, 0, 0.25, 1]], [56, 2 * Math.PI, 'linear']])
  const arm = k([[26, 0, io], [34, 1.4, io], [54, 1, io], [64, -0.2, out], [72, 0.9, io], [80, 0.5, io], [86, 0.9, io], [92, 0.5, 'linear']])
  const top = k([[28, 1, io], [34, 1.25, io], [42, 0.8, io], [50, 1, 'linear'], [64, 1, io], [69, 0.72, io], [76, 1.12, io], [84, 1, 'linear']])
  // Leaving: the steamer drops away, Baobao flies to the top bar, the paper fades off the app.
  const away = k([[86, 0, [0.5, 0, 0.9, 0.5]], [100, 1, 'linear']])
  const fly = k([[86, 0, [0.5, 0, 0.2, 1]], [106, 1, 'linear']])
  // Looked up once flying: the top bar is laid out by then.
  const bar = fly > 0 ? brandSpot() : { x: rest.x, y: rest.y, size: 150 }
  const paper = fade !== null ? 1 - fade : k([[90, 1, 'linear'], [108, 0, 'linear']])
  const bao = { x: rest.x + (bar.x - rest.x) * fly, y: rest.y + leap + (bar.y - rest.y) * fly }
  const steamer = c.y - 6
  const at = (x: number, y: number) => ({ left: x, top: y })

  return <div aria-hidden="true" onPointerDown={done} className="fixed inset-0 z-[100] cursor-pointer overflow-hidden" style={{ opacity: fade !== null ? 1 - fade : 1 }}>
    <div className="absolute inset-0 bg-paper" style={{ opacity: paper }} />
    {PUFFS.map(([from, x, size], i) => {
      const p = (f - from) / 30
      if (p <= 0 || p >= 1) return null
      return <span key={i} className="absolute rounded-full bg-white" style={{
        ...at(c.x + x, steamer - 70 * eased(p, [0, 0, 0.58, 1])), width: size, height: size,
        transform: `translate(-50%, -50%) scale(${0.5 + 0.9 * p})`, opacity: 0.95 * (p < 0.2 ? p / 0.2 : (1 - p) / 0.8),
      }} />
    })}
    <div className="absolute size-[150px]" style={{
      ...at(bao.x, bao.y), transformOrigin: '50% 100%',
      transform: `translate(-50%, -50%) scale(${1 - (1 - bar.size / 150) * fly}) scale(${sx}, ${sy})`,
    }}><Baobao mood="happy" pose={{ armL: arm, armR: arm, top }} className="size-full" style={{ transform: `rotate(${spin}rad)` }} /></div>
    {/* The bamboo steamer's basket: woven bands under a rim. */}
    <div className="absolute h-[92px] w-[208px]" style={{
      ...at(c.x, c.y + 40 + 60 * away), opacity: 1 - away, transformOrigin: '50% 100%', transform: `translate(-50%, -50%) scaleY(${basketY})`,
    }}>
      <div className="absolute inset-x-0 top-1.5 bottom-0 rounded-[22px] bg-[#c99a5b]" />
      <div className="relative flex flex-col gap-[22px]">
        <span className="h-3.5 rounded-full bg-[#a9783f]" /><span className="mx-1 h-[7px] bg-[#b4834a]" /><span className="mx-1 h-[7px] bg-[#b4834a]" />
      </div>
    </div>
    {/* The steamer's domed lid with its knob. */}
    <svg viewBox="0 0 214 50" width="214" height="50" className="absolute overflow-visible" style={{
      ...at(c.x, c.y - 27), opacity: lidOpacity, transform: `translate(-50%, -50%) translate(${lidX}px, ${lidY}px) rotate(${lidTurn}rad)`,
    }}>
      <path d="M0 50Q107 -8 214 50Z" fill="#d8ad6f" />
      <rect x="90" y="6" width="34" height="12" rx="6" fill="#b4834a" />
      <rect x="0" y="42" width="214" height="8" rx="4" fill="#c99a5b" />
    </svg>
  </div>
}
