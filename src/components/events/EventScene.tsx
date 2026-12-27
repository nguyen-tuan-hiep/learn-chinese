import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { useReducedMotion } from 'framer-motion'
import { G } from '@/lib/gfx'
import { useSettings, type EventName, type MascotName } from '@/store/settings'
import { isFlat } from '@/components/mascot/mascots'
import { P, type Kit, type Taps } from './pixels'
import { autumn, spring, summer, winter } from './seasons'
import { dragonBoat, halloween, lunarNewYear, midAutumn } from './festivals'
import { christmas } from './christmas'

/*
 * The seasonal events of Settings › Appearance (iOS App/Views/SeasonEvent.swift): a scene to tap on Home in place of the
 * greeting, and something falling over the whole app.
 */

const KITS: Kit[] = [spring, summer, autumn, winter, lunarNewYear, dragonBoat, midAutumn, halloween, christmas]
const kit = (e: EventName) => KITS.find((k) => k.id === e)
export const EVENTS: { id: EventName; name: string; note: string }[] = [
  { id: 'none', name: 'None', note: 'Just the greeting' },
  ...KITS.map((k) => ({ id: k.id as EventName, name: k.name, note: k.note })),
]
export const hasScene = (e: EventName) => !!kit(e)

/** How far above its frame a scene may draw, behind what is over it, and below it, in the gap to the next card. */
const HEADROOM = 110, FOOTROOM = 14

/** Sizes a canvas to its CSS box and the screen's pixels, and gives a G in CSS pixels. */
function surface(canvas: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr) }
  const c = canvas.getContext('2d')!
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height)
  return { g: new G(c, new DOMMatrix().scale(dpr)), w, h }
}

/** An event's scene on Home, for the picked mascot, to play with by tapping. */
export function EventScene({ event, className = '' }: { event: EventName; className?: string }) {
  const k = kit(event)!
  const look = useSettings((s) => s.mascot)
  const reduce = useReducedMotion()
  const ref = useRef<HTMLCanvasElement>(null)
  const taps = useRef<{ count: number; recent: { date: number; at: { x: number; y: number } }[] }>({ count: 0, recent: [] })
  const height = k.height ?? 150

  useEffect(() => {
    const canvas = ref.current!
    let frame = 0, last = 0, seen = true
    const draw = (now: number) => {
      P.look = look
      const { g, w } = surface(canvas), r = taps.current
      const list = reduce ? r.recent.slice(-1) : r.recent
      const t: Taps = { count: r.count, recent: list.map((x) => ({ ago: reduce ? (k.still ?? 99) : Math.max(0, (now - x.date) / 1000), at: x.at })) }
      g.translate(0, HEADROOM)
      k.scene(g, w, height, reduce ? 1 : now / 1000, t)
    }
    const loop = (now: number) => {
      // Pixel art: 30 frames a second is plenty.
      if (now - last > 32) { last = now; draw(now) }
      if (seen && !reduce) frame = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      cancelAnimationFrame(frame)
      if (seen && !reduce) frame = requestAnimationFrame(loop)
    })
    io.observe(canvas)
    const ro = new ResizeObserver(() => draw(performance.now()))
    ro.observe(canvas)
    draw(performance.now())
    // Under Reduce Motion it is drawn again only on a tap.
    ;(canvas as HTMLCanvasElement & { redraw?: () => void }).redraw = () => draw(performance.now())
    return () => { cancelAnimationFrame(frame); io.disconnect(); ro.disconnect() }
  }, [k, look, reduce, height])

  const tap = (e: React.PointerEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), r = taps.current, prev = r.recent.at(-1)
    if (!reduce && prev && (performance.now() - prev.date) / 1000 < k.rest(r.count)) return
    r.count += 1
    r.recent = [...r.recent.slice(-15), { date: performance.now(), at: { x: e.clientX - box.left, y: e.clientY - box.top } }]
    if (reduce) (ref.current as HTMLCanvasElement & { redraw?: () => void }).redraw?.()
  }
  const [scene, does] = k.label(taps.current.count)
  return <button type="button" onPointerDown={tap} aria-label={scene} title={does}
    className={`relative block w-full cursor-pointer touch-manipulation select-none [-webkit-tap-highlight-color:transparent] ${className}`} style={{ height }}>
    <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-x-0 w-full" style={{ top: -HEADROOM, height: height + HEADROOM + FOOTROOM }} />
  </button>
}

/** An event's scene as a still picture, at half size, stood on the bottom of the picture: for the picker. */
export function EventPicture({ event }: { event: EventName }) {
  const k = kit(event)!
  const look = useSettings((s) => s.mascot)
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current!
    const draw = () => {
      P.look = look
      const { g, w, h } = surface(canvas), height = k.height ?? 150
      g.scale(0.5).translate(0, h / 0.5 - height)
      k.scene(g, w / 0.5, height, 1, { count: 0, recent: [] })
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [k, look])
  return <canvas ref={ref} aria-hidden="true" className="size-full" />
}

/** What falls over the whole app during an event; it never takes a tap, and under Reduce Motion there is none. */
export function EventFall() {
  const event = useSettings((s) => s.event), look = useSettings((s) => s.mascot as MascotName)
  const reduce = useReducedMotion()
  const k = kit(event)
  if (!k || reduce) return null
  const { count, size: [w, h], colors, round, up } = k.fall, flat = isFlat(look)
  return <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
    {Array.from({ length: count }, (_, i) => {
      const seed = i * 97.31, speed = 20 + (i % 5) * 8, r = i % 3 === 0 ? w : w - 1
      const pos = { '--x': `${(seed * 7.3) % 100}vw`, '--fall': `${(window.innerHeight + 24) / speed}s`, '--delay': `-${seed.toFixed(1)}s` } as CSSProperties
      const piece = { width: round ? r : w, height: round ? r : h, background: `color-mix(in srgb, #${colors[i % colors.length].toString(16).padStart(6, '0')} 70%, transparent)`,
        borderRadius: round ? '50%' : flat ? `${h / 2}px 0` : 0 }
      return <span key={i} className={`event-fall ${up ? 'event-fall-up' : ''} ${round ? '' : 'event-fall-tumble'}`} style={pos}><span style={piece} /></span>
    })}
    {/* Six-armed snowflakes among it, turning as they fall. */}
    {Array.from({ length: k.fall.flakes ?? 0 }, (_, i) => {
      const seed = i * 53.7 + 11, speed = 18 + (i % 4) * 6
      const pos = { '--x': `${(seed * 5.9) % 100}vw`, '--fall': `${(window.innerHeight + 24) / speed}s`, '--delay': `-${seed.toFixed(1)}s` } as CSSProperties
      return <span key={`f${i}`} className="event-fall event-fall-tumble" style={pos}>
        <svg width={10 + (i % 3) * 3} height={10 + (i % 3) * 3} viewBox="-6 -6 12 12" stroke="#9aa6b8" strokeWidth="1.2" strokeLinecap="round" opacity="0.8">
          <path d="M0-5V5M-4.3-2.5 4.3 2.5M-4.3 2.5 4.3-2.5" />
        </svg>
      </span>
    })}
  </div>
}
