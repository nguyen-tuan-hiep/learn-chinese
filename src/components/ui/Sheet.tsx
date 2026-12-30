import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion'
import { spring } from './motion'
import { lockScroll } from '@/lib/scrollLock'

/**
 * Modal panel, as iOS: a sheet that rises from the bottom on phones, and a page-sized one in the middle of a wide window.
 * Swipe down, Esc or the backdrop closes it. The swipe works from anywhere on the sheet while its content is scrolled to
 * the top; otherwise the finger scrolls the content as usual. Areas you draw in opt out with `data-sheet-nodrag`.
 * The panel itself never scrolls, only what is in it: its rim and grabber are laid over it and would scroll away.
 * Rendered into <body>, so page transitions (which wrap the page in a layer) can't put it under the tab bar.
 */
/** `tall`: the sheet keeps its full height (`--sheet-h`), whatever is in it, so it doesn't jump as that changes. */
export function Sheet({ open, onClose, label, tall = false, children }: { open: boolean; onClose: () => void; label: string; tall?: boolean; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const unlock = lockScroll()
    document.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => { unlock(); document.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  // Swipe-down to close, by hand rather than framer's `drag`: the sheet is also a scroll container, and `drag` fights
  // native scrolling on touch. Here the swipe only takes over when the content is at the top and the finger moves down.
  const y = useMotionValue<number | string>(0)
  useEffect(() => {
    const el = panel.current
    if (!open || !el) return
    let startY = 0, lastY = 0, lastT = 0, speed = 0
    let state: 'idle' | 'maybe' | 'drag' = 'idle'
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || (e.target as Element).closest('[data-sheet-nodrag]')) { state = 'idle'; return }
      state = 'maybe'; startY = lastY = e.touches[0].clientY; lastT = e.timeStamp; speed = 0
    }
    const onMove = (e: TouchEvent) => {
      if (state === 'idle') return
      const at = e.touches[0].clientY
      const dy = at - startY
      if (state === 'maybe') {
        if ((scroller.current?.scrollTop ?? 0) > 0 || dy < -4) { state = 'idle'; return } // the content scrolls instead
        if (dy > 0) e.preventDefault()
        if (dy < 6) return
        state = 'drag'; startY = at
      }
      e.preventDefault()
      y.set(Math.max(0, at - startY))
      speed = ((at - lastY) / Math.max(1, e.timeStamp - lastT)) * 1000
      lastY = at; lastT = e.timeStamp
    }
    const onEnd = () => {
      if (state === 'drag') {
        const moved = Number(y.get()) || 0
        if (moved > 120 || speed > 600) onClose()
        else animate(y, 0, spring.snappy)
      }
      state = 'idle'
    }
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      el.removeEventListener('touchstart', onStart); el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd); el.removeEventListener('touchcancel', onEnd)
    }
  }, [open, onClose, y])
  // Slide in from a fixed pixel distance (the screen height), not '100%' of the sheet: on first open the content
  // (stroke data, the Chinese font) arrives mid-slide and changes the sheet's height, which moved a '%' target and made
  // the spring overshoot like a bounce. A pixel target stays put however the content grows.
  const offscreen = { y: typeof window === 'undefined' ? 1000 : window.innerHeight }
  return createPortal(<AnimatePresence>
    {open && <div className="fixed inset-0 z-40 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={label}>
      <motion.button type="button" aria-label="Close" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
        className="absolute inset-0 cursor-default bg-(--scrim) backdrop-blur-sm" />
      <motion.div ref={panel} tabIndex={-1} initial={offscreen} animate={{ y: 0 }} exit={offscreen} transition={spring.smooth}
        style={{ y }}
        className={`sheet relative flex max-h-(--sheet-h) w-full flex-col overflow-hidden outline-none! md:w-[44rem] md:max-w-[calc(100vw-3rem)] ${tall ? 'h-(--sheet-h)' : ''}`}>
        <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1/2 z-30 h-[5px] w-9 -translate-x-1/2 rounded-full bg-tertiary-label" />
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          {/* The home indicator's room is in here, not on the scroller: a bar stuck to the bottom counts from the scroller's padding. */}
          <div className="p-4 pt-6 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5 sm:pt-7 sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]">{children}</div>
        </div>
      </motion.div>
    </div>}
  </AnimatePresence>, document.body)
}
