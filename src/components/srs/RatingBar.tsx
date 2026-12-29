import { useEffect, type CSSProperties } from 'react'
import { getScheduler, Rating, type Grade } from '@/lib/srs'
import type { StoredCard } from '@/lib/db'

/** Short interval as on iOS, e.g. "10m", "3d", "2mo". */
export function formatInterval(ms: number) {
  const m = ms / 60_000
  if (m < 60) return `${Math.max(1, Math.round(m))}m`
  const h = m / 60
  if (h < 23.5) return `${Math.round(h)}h`
  const d = h / 24
  if (d < 30.5) return `${Math.max(1, Math.round(d))}d`
  const mo = d / 30
  return mo < 12 ? `${Math.round(mo)}mo` : `${(d / 365).toFixed(1)}y`
}

// As iOS: Again, Hard, Good, Easy in red, orange, green, blue (the first four tones), each a raised card washed in its colour.
const LABELS: { grade: Grade; label: string; bg: string; ink: string }[] = [
  { grade: Rating.Again, label: 'Again', bg: '#ff4b4b', ink: 'var(--color-tone1)' },
  { grade: Rating.Hard, label: 'Hard', bg: '#ff9600', ink: 'var(--color-tone2)' },
  { grade: Rating.Good, label: 'Good', bg: '#58cc02', ink: 'var(--color-tone3)' },
  { grade: Rating.Easy, label: 'Easy', bg: '#1cb0f6', ink: 'var(--color-tone4)' },
]

/** Again / Hard / Good / Easy with the interval FSRS would give each. Keys 1–4. */
export function RatingBar({ card, onRate, disabled = false }: { card: StoredCard; onRate: (g: Grade) => void; disabled?: boolean }) {
  const now = new Date()
  const preview = getScheduler().repeat(card, now)

  useEffect(() => {
    if (disabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('[aria-modal=true]')) return
      if (e.target instanceof HTMLElement && e.target.matches('input, textarea, select, [contenteditable="true"]')) return
      const g = Number(e.key)
      if (g >= 1 && g <= 4) { e.preventDefault(); onRate(g as Grade) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onRate, disabled])

  return <div role="group" aria-label="How well did you remember it?" className="hat-room grid grid-cols-4 gap-2">
    {LABELS.map(({ grade, label, bg, ink }) => {
      const wait = formatInterval(preview[grade].card.due.getTime() - now.getTime())
      return <button key={grade} type="button" disabled={disabled} onClick={() => onRate(grade)} aria-label={`${label}, again in ${wait}`}
        style={{ '--tint': bg, '--tint-mix': '16%', color: ink } as CSSProperties}
        className="glass glass-tint flex min-h-[3.625rem] cursor-pointer flex-col items-center justify-center rounded-[1.125rem] px-1 py-2 disabled:cursor-wait disabled:opacity-60">
        <span className="font-display text-headline font-black">{label}</span>
        <span className="text-caption font-bold tabular-nums">{wait}</span>
      </button>
    })}
  </div>
}
