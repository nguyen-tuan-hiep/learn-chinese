import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { spring } from './motion'

export interface SegmentOption<T extends string> { value: T; label: ReactNode }

/**
 * The one horizontal section picker used across pages (Pronunciation tabs and Review order).
 * `fill` stretches options to equal widths; otherwise the bar scrolls sideways and keeps the chosen one in view.
 * The pill is measured and animated with x/width (no shared `layoutId`): a layoutId pill inside a closing
 * Sheet kept AnimatePresence from ever finishing its exit, leaving an invisible overlay over the page.
 */
export function Segmented<T extends string>({ options, value, onChange, label, fill = false, className = '' }: {
  options: readonly SegmentOption<T>[]; value: T; onChange: (value: T) => void; label: string; fill?: boolean; className?: string
}) {
  const bar = useRef<HTMLDivElement>(null)
  const [pill, setPill] = useState<{ x: number; width: number; resized: boolean } | null>(null)
  const first = useRef(true)

  useLayoutEffect(() => {
    const el = bar.current
    if (!el) return
    const measure = (resized: boolean) => {
      const on = el.querySelector<HTMLElement>('[aria-pressed="true"]')
      setPill((was) => (!on ? null : was?.x === on.offsetLeft && was.width === on.offsetWidth ? was : { x: on.offsetLeft, width: on.offsetWidth, resized }))
    }
    measure(false)
    // A bar changing size takes its pill along at once: springing after it, the pill would trail outside the bar.
    const observer = new ResizeObserver(() => measure(true))
    observer.observe(el)
    return () => observer.disconnect()
  }, [value, options.length])
  useEffect(() => { if (pill) first.current = false }, [pill])

  // Fade whichever edge has more options hidden past it, so a cut-off bar reads as scrollable.
  const [more, setMore] = useState({ left: false, right: false })
  useEffect(() => {
    const el = bar.current
    if (fill || !el) return
    const check = () => setMore({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 })
    check()
    el.addEventListener('scroll', check, { passive: true })
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => { el.removeEventListener('scroll', check); observer.disconnect() }
  }, [fill])
  const fade = more.left || more.right
    ? `linear-gradient(to right, ${more.left ? 'transparent, #000 2.5rem' : '#000'}, ${more.right ? '#000 calc(100% - 2.5rem), transparent' : '#000'})`
    : undefined

  useEffect(() => {
    if (fill) return
    // Scroll only the bar itself: scrollIntoView would also move the page (sideways or down).
    const el = bar.current
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!el || !on || el.scrollWidth <= el.clientWidth) return
    el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' })
  }, [value, fill])

  // As iOS Segmented: 4 pt around the pill and 3 more below for its lip, so the lip never reaches the track's border.
  return <div ref={bar} role="group" aria-label={label} style={{ maskImage: fade, WebkitMaskImage: fade }}
    className={`scrollbar-none relative flex gap-0.5 rounded-2xl seg-track p-1 pb-[7px] ${fill ? '' : 'overflow-x-auto'} ${className}`}>
    {pill && <motion.span aria-hidden="true" initial={false} animate={{ x: pill.x, width: pill.width }}
      transition={first.current || pill.resized ? { duration: 0 } : spring.snappy}
      className="pointer-events-none absolute top-1 bottom-[7px] left-0 rounded-xl seg-pill" />}
    {options.map((option) => {
      const on = option.value === value
      return <button key={option.value} type="button" aria-pressed={on} onClick={() => onChange(option.value)}
        className={`relative min-h-9 cursor-pointer whitespace-nowrap rounded-xl text-subhead font-extrabold transition-colors ${fill ? 'flex-1 px-1' : 'shrink-0 px-2.5'} ${on ? 'text-tint-text' : 'text-secondary-label hover:text-label'}`}>
        <span className="relative flex justify-center">{option.label}</span>
      </button>
    })}
  </div>
}
