import type { ReactNode } from 'react'
import { AppIcon, type IconName } from '@/components/ui/AppIcon'

/* The tab bar and sidebar icons: the iOS app's own drawings (AppIcon). The open tab's is a little larger, as on iOS. */

type DockIcon = (p: { active: boolean; className?: string }) => ReactNode
const dock = (name: IconName): DockIcon => ({ active, className = '' }) =>
  <AppIcon name={name} className={`transition-transform duration-200 ${active ? 'scale-110' : 'scale-95'} ${className}`} />

/** Opens the phone menu. */
export function MenuIcon({ className }: { className?: string }) {
  return <AppIcon name="menu" className={className} />
}

/** By route. */
export const LINE_ICONS: Record<string, DockIcon> = {
  '/': dock('home'), '/review': dock('cards'), '/lesson': dock('lessons'), '/chat': dock('ai'), '/pronunciation': dock('speaker'),
  '/radicals': dock('radicals'), '/saved': dock('bookmark'), '/stats': dock('chart'), '/practice': dock('practice'), '/explore': dock('explore'),
  '/achievements': dock('trophy'), '/settings': dock('gear'), '/search': dock('search'),
}
