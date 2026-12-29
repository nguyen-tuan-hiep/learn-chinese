import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { create } from 'zustand'
import { lockScroll } from '@/lib/scrollLock'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import type { PoseName } from '@/components/mascot/poses'
import { Button } from './Button'
import { spring } from './motion'

/** The app's own dialog, in the middle of the page: a mascot, a title, a line of text, and what `children` ask for. */
export function Dialog({ open, onClose, title, text, pose = 'searching', alert = false, children }: { open: boolean; onClose: () => void; title: string; text?: string; pose?: PoseName; /** A question to answer, not a form. */ alert?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    if (!open) return
    const from = document.activeElement as HTMLElement | null, unlock = lockScroll()
    const all = () => [...box.current!.querySelectorAll<HTMLElement>('input, button:not(:disabled)')]
    all()[0]?.focus()
    // Before a sheet's own listener: Esc closes the question, not what is under it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); close.current() }
      if (e.key === 'Tab') { e.preventDefault(); const list = all(), at = list.indexOf(document.activeElement as HTMLElement); list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus() }
    }
    document.addEventListener('keydown', onKey, true)
    return () => { unlock(); document.removeEventListener('keydown', onKey, true); from?.focus({ preventScroll: true }) }
  }, [open])
  return createPortal(<AnimatePresence>
    {open && <div key="dialog" role={alert ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="confirm-title" aria-describedby={text ? 'confirm-text' : undefined} className="fixed inset-0 z-50 grid place-items-center p-5">
      <motion.div aria-hidden="true" onClick={() => close.current()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="absolute inset-0 bg-(--scrim) backdrop-blur-sm" />
      <motion.div ref={box} initial={{ opacity: 0, scale: 0.86, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94 }} transition={spring.snappy}
        className="glass relative w-full max-w-lg rounded-[26px]! p-5 text-center">
        <LiveMascot pose={pose} size={84} className="mx-auto" />
        <h2 id="confirm-title" className="mt-3 font-display text-title3 font-black">{title}</h2>
        {text && <p id="confirm-text" className="mt-1.5 text-balance text-callout font-semibold text-secondary-label">{text}</p>}
        {children}
      </motion.div>
    </div>}
  </AnimatePresence>, document.body)
}

interface Question { title: string; text?: string; /** What the button that goes ahead says. */ yes: string; danger?: boolean }
const useQuestion = create<{ asked: (Question & { answer: (yes: boolean) => void }) | null }>(() => ({ asked: null }))

/** Asks before something is done, in the app's own dialog instead of the browser's `confirm`. */
export const askFirst = (question: Question) => new Promise<boolean>((resolve) => {
  useQuestion.getState().asked?.answer(false)
  useQuestion.setState({ asked: { ...question, answer: (yes) => { useQuestion.setState({ asked: null }); resolve(yes) } } })
})

/** Where the questions of `askFirst` are shown: once, around the whole app. */
export function ConfirmDialog() {
  const asked = useQuestion((s) => s.asked)
  return <Dialog alert open={!!asked} onClose={() => asked?.answer(false)} title={asked?.title ?? ''} text={asked?.text}>
    <div className="mt-5 grid grid-cols-2 gap-3">
      <Button variant="secondary" size="lg" onClick={() => asked?.answer(false)}>Cancel</Button>
      <Button variant={asked?.danger ? 'danger' : 'primary'} size="lg" onClick={() => asked?.answer(true)}>{asked?.yes}</Button>
    </div>
  </Dialog>
}
