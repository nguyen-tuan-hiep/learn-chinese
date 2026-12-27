import { AppIcon } from './AppIcon'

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
