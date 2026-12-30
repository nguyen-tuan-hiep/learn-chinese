import { useId, type CSSProperties, type ReactNode } from 'react'
import { AppIcon } from './AppIcon'
import { MARKS, type MarkName } from './marks'

/* Small icons beside counts, the iOS app's drawings. */

export function LessonsIcon({ className = 'size-6' }: { className?: string }) {
  return <AppIcon name="book" className={`glyph-bob ${className}`} />
}

export function TodayIcon({ className = 'size-6' }: { className?: string }) {
  return <AppIcon name="clock" className={className} />
}

export function WordsIcon({ className = 'size-6' }: { className?: string }) {
  return <AppIcon name="words" className={`glyph-tilt ${className}`} />
}

/** One of the iOS app's one-colour marks, in the colour of the text around it. With a `label` it is read out; else it is decoration. */
export function Mark({ name, className = 'size-5', style, label }: { name: MarkName; className?: string; style?: CSSProperties; label?: string }) {
  const id = useId(), masks: ReactNode[] = []
  let drawn: ReactNode = null
  MARKS[name].forEach(([kind, d, w], i) => {
    const cut = kind.startsWith('cut'), ink = cut ? '#000' : 'currentColor'
    const part = <path d={d} fill={kind.endsWith('ine') ? 'none' : ink} opacity={kind === 'dim' ? 0.6 : undefined} stroke={w ? ink : undefined} strokeWidth={w || undefined} />
    if (!cut) drawn = <>{drawn}{part}</>
    else {
      masks.push(<mask key={i} id={id + i} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><rect width="48" height="48" fill="#fff" />{part}</mask>)
      drawn = <g mask={`url(#${id}${i})`}>{drawn}</g>
    }
  })
  return <svg viewBox="0 0 48 48" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} strokeLinecap="round" strokeLinejoin="round" style={style} className={`shrink-0 ${className}`}>
    {masks}{drawn}
  </svg>
}
