import { AnimatePresence, motion, useReducedMotion, type HTMLMotionProps } from 'framer-motion'
import { forwardRef, useEffect, useRef, type RefObject } from 'react'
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
