import { useEffect, useRef, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { lockScroll } from '@/lib/scrollLock'
import { Button } from './Button'
import { spring } from './motion'

/** A card over the page for good news: its picture, a line or two, and one button. Keep it in an AnimatePresence, in a portal. */
export function FloatingCard({ title, text, close, children }: { title: string; text: string; close: () => void; children: ReactNode }) {
  const button = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    button.current?.querySelector('button')?.focus()
    const unlock = lockScroll()
    return () => { unlock(); before?.focus?.() }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'Tab') e.preventDefault() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [close])
  return <motion.div role="dialog" aria-modal="true" aria-labelledby="floating-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    className="fixed inset-0 z-[80] grid place-items-center bg-(--scrim) px-5 backdrop-blur-sm" onClick={close}>
    <motion.div initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }} transition={spring.bouncy} onClick={(e) => e.stopPropagation()}
      className="glass-thick w-full max-w-sm rounded-panel p-6 text-center text-label shadow-lift">
      {children}
      <h2 id="floating-title" className="mt-5 font-display text-title1 font-black">{title}</h2>
      <p className="mt-1.5 text-callout text-secondary-label">{text}</p>
      <div ref={button} className="mt-5"><Button size="lg" className="w-full" onClick={close}>Nice</Button></div>
    </motion.div>
  </motion.div>
}
