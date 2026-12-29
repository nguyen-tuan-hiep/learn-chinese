import { useEffect } from 'react'
import { G } from '@/lib/gfx'
import { useSettings } from '@/store/settings'
import { PILLS } from './pill'
import { P } from './pixels'

/** How far the dressing reaches past the button (iOS PillDressing). */
const SIDE = 8, TOP = 26, BOTTOM = 12
/** Two frames in turn, slowly, as old games did. */
const BEAT = 600

/**
 * Puts the event's dressing on every main green button (.cta) on the page: a canvas laid over each, taking no clicks.
 * One place for all of them, so no button has to know about events.
 */
export function PillDressings() {
  const event = useSettings((s) => s.event), look = useSettings((s) => s.mascot)
  useEffect(() => {
    const draw = PILLS[event]
    if (!draw) return
    document.documentElement.dataset.event = event
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const laid = new Map<HTMLElement, HTMLCanvasElement>()
    const paint = () => {
      for (const el of document.querySelectorAll<HTMLElement>('.cta')) {
        if (laid.has(el)) continue
        const c = document.createElement('canvas')
        c.className = 'pill-dress'; c.setAttribute('aria-hidden', 'true')
        el.append(c); laid.set(el, c)
      }
      const step = reduce ? 0 : Math.floor(Date.now() / BEAT), dpr = Math.min(3, devicePixelRatio || 1)
      P.look = look
      for (const [el, c] of laid) {
        // Gone, or now another button (Send turned Stop) in the same element.
        if (!el.matches('.cta') || !el.isConnected) { c.remove(); laid.delete(el); continue }
        const w = el.offsetWidth, h = el.offsetHeight
        if (!w) continue
        const cw = Math.round((w + SIDE * 2) * dpr), ch = Math.round((h + TOP + BOTTOM) * dpr)
        if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch }
        const ctx = c.getContext('2d')!
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cw, ch)
        draw(new G(ctx, new DOMMatrix().scale(dpr).translate(SIDE, TOP)), w, h, step)
      }
    }
    let queued = 0
    const soon = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; paint() }) }
    const seen = new MutationObserver(soon)
    seen.observe(document.body, { childList: true, subtree: true })
    const timer = reduce ? 0 : window.setInterval(paint, BEAT)
    paint()
    return () => { seen.disconnect(); clearInterval(timer); cancelAnimationFrame(queued); delete document.documentElement.dataset.event; for (const c of laid.values()) c.remove() }
  }, [event, look])
  return null
}
