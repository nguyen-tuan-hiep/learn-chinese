import type { Feature } from '@/lib/palette'
import { HomeIcon, LessonsIcon, PronunciationIcon, ReviewIcon, StatsIcon, type GlassIcon } from './GlassNavIcons'

export interface NavItem { to: string; label: string; icon: GlassIcon; end?: boolean; tab?: boolean; feature: Feature }

/** Primary destinations in the iPad sidebar's order (tabs, then the Library), shared by the sidebar and the phone tab bar (which has room for those marked `tab`; the rest are in the menu). */
export const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true, tab: true, feature: 'home' },
  { to: '/review', label: 'Review', icon: ReviewIcon, tab: true, feature: 'review' },
  { to: '/lesson', label: 'Lessons', icon: LessonsIcon, tab: true, feature: 'lesson' },
  { to: '/chat', label: 'Chat', icon: StatsIcon, tab: true, feature: 'review' },
  { to: '/explore', label: 'Explore', icon: LessonsIcon, feature: 'lesson' },
  { to: '/practice', label: 'Practice', icon: ReviewIcon, feature: 'review' },
  { to: '/radicals', label: 'Radicals', icon: LessonsIcon, feature: 'lesson' },
  { to: '/pronunciation', label: 'Pronunciation', icon: PronunciationIcon, feature: 'pronunciation' },
  { to: '/saved', label: 'Saved', icon: ReviewIcon, feature: 'review' },
  { to: '/stats', label: 'Stats', icon: StatsIcon, feature: 'stats' },
  { to: '/achievements', label: 'Achievements', icon: StatsIcon, feature: 'stats' },
]
