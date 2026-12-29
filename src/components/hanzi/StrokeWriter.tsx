import HanziWriter from 'hanzi-writer'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'

/** Resolves a CSS colour variable to an rgb()/rgba() string hanzi-writer can parse (it does not understand the space syntax). */
function cssColor(name: string, fallback: string) {
  const probe = document.createElement('span')
  probe.style.color = `var(${name})`
  probe.style.display = 'none'
  document.body.appendChild(probe)
  const value = getComputedStyle(probe).color
  probe.remove()
  return value || fallback
}

/** A character's strokes drawn in order over the 米 guide lines; a tap draws them again (iOS StrokeOrderView). */
export function StrokeWriter({ char }: { char: string }) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const writer = useRef<HanziWriter | null>(null)
  const [error, setError] = useState(false)
  const [available, setAvailable] = useState(0)
  const [retry, setRetry] = useState(0)
  const [theme, setTheme] = useState(0)

  useEffect(() => {
    if (!canvas.current) return
    const observer = new ResizeObserver(([entry]) => setAvailable(Math.floor(entry.contentRect.width)))
    observer.observe(canvas.current)
    return () => observer.disconnect()
  }, [])

  // Redraw with fresh colours when the light/dark theme flips.
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme((n) => n + 1))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!host.current || !available) return
    host.current.innerHTML = ''
    setError(false)
    const w = HanziWriter.create(host.current, char, {
      width: available,
      height: available,
      padding: 18,
      strokeColor: cssColor('--color-label', '#000000'),
      outlineColor: cssColor('--color-fill', '#c6c6c8'),
      drawingColor: cssColor('--color-tint', '#007aff'),
      highlightColor: cssColor('--color-success', '#34c759'),
      showOutline: true,
      showCharacter: true,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 250,
      drawingWidth: 22,
      onLoadCharDataError: () => setError(true),
    })
    writer.current = w
    w.animateCharacter()
  }, [char, available, retry, theme])

  return <div ref={canvas} role="button" tabIndex={0} aria-label={`Stroke order of ${char}. Replay`} onClick={() => writer.current?.animateCharacter()}
    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); writer.current?.animateCharacter() } }} className="relative aspect-square w-full cursor-pointer overflow-hidden rounded-[22px]">
    <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 260 260" aria-hidden="true">
      <path d="M130 0V260M0 130H260M0 0L260 260M260 0L0 260" stroke="var(--color-separator)" strokeDasharray="4 4" />
    </svg>
    <div ref={host} className="relative" />
    {error && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center text-subhead text-secondary-label"><p>Could not load the stroke data. Check your connection.</p><Button variant="secondary" onClick={(e) => { e.stopPropagation(); setRetry((n) => n + 1) }}>Try again</Button></div>}
  </div>
}
