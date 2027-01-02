import { AnimatePresence, motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { spring } from './motion'

/** Closes an open menu on a press outside all of `boxes`, or on Escape. */
export function useDismiss(open: boolean, close: () => void, ...boxes: RefObject<HTMLElement | null>[]) {
  const latest = useRef({ close, boxes })
  useEffect(() => { latest.current = { close, boxes } })
  useEffect(() => {
    if (!open) return
    const press = (e: PointerEvent) => { if (!latest.current.boxes.some((b) => b.current?.contains(e.target as Node))) latest.current.close() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') latest.current.close() }
    document.addEventListener('pointerdown', press); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key) }
  }, [open])
}

/** A button's menu: it grows out of the button (from its corner `from`) and shrinks back into it, as on iOS. */
export const PopMenu = forwardRef<HTMLDivElement, Omit<HTMLMotionProps<'div'>, 'ref'> & { open: boolean; from?: string }>(function PopMenu({ open, from = 'top right', className = '', style, ...props }, ref) {
  const small = useReducedMotion() ? 1 : 0.4
  return <AnimatePresence>
    {open && <motion.div ref={ref} role="menu" initial={{ opacity: 0, scale: small }} animate={{ opacity: 1, scale: 1, transition: { ...spring.snappy, damping: 28 } }}
      exit={{ opacity: 0, scale: small, pointerEvents: 'none', transition: { duration: 0.16, ease: 'easeIn' } }}
      className={`p-1.5 ${className}`} style={{ transformOrigin: from, ...style }} {...props} />}
  </AnimatePresence>
})

/** A PopMenu over the page beside `button`, on the side with more room. It sits in <body>, so cards that clip can't cut it. `focus`: what takes the focus as it opens. */
export function FloatingMenu({ open, close, button, width, focus, className = '', ...props }: Omit<HTMLMotionProps<'div'>, 'ref' | 'style'> & {
  open: boolean; close: () => void; button: RefObject<HTMLElement | null>; width: number; focus?: string
}) {
  const menu = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<CSSProperties | null>(null)
  useLayoutEffect(() => {
    if (!open || !button.current) return
    const r = button.current.getBoundingClientRect(), w = Math.min(width, innerWidth - 16), under = innerHeight - r.bottom > r.top
    const left = Math.max(8, Math.min(r.left, innerWidth - w - 8)), x = r.left + r.width / 2 - left
    setAt({ left, width: w, ...(under ? { top: r.bottom + 8, maxHeight: innerHeight - r.bottom - 16, transformOrigin: `${x}px 0` } : { bottom: innerHeight - r.top + 8, maxHeight: r.top - 16, transformOrigin: `${x}px 100%` }) })
  }, [open, button, width])
  useEffect(() => {
    if (!open || !at) return
    if (focus) menu.current?.querySelector<HTMLElement>(focus)?.focus()
    // It is placed on the screen, not on the button: gone once the page under it moves.
    const scrolled = (e: Event) => { if (!menu.current?.contains(e.target as Node)) close() }
    addEventListener('scroll', scrolled, true)
    return () => removeEventListener('scroll', scrolled, true)
  }, [open, at])
  useDismiss(open, close, button, menu)
  // React passes clicks in a portal up to the card around the button: they stop here.
  return createPortal(<PopMenu ref={menu} open={open && !!at} onClick={(e) => e.stopPropagation()} {...props}
    className={`glass-thick fixed z-[60] rounded-2xl shadow-xl ${className}`} style={at ?? undefined} />, document.body)
}
