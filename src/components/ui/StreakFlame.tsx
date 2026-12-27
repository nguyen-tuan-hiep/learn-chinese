import { AppIcon } from './AppIcon'

/** The streak flame (iOS Icon.flame); `lit={false}` is the grey one (no study yet today). */
export function StreakFlame({ className = 'size-5', lit = true }: { className?: string; lit?: boolean }) {
  return <AppIcon name={lit ? 'flame' : 'flameOff'} className={`flame ${className}`} />
}
