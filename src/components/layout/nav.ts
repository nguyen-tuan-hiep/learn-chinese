import type { Feature } from '@/lib/palette'
import { HomeIcon, LessonsIcon, PronunciationIcon, ReviewIcon, StatsIcon, type GlassIcon } from './GlassNavIcons'

export interface NavItem { to: string; label: string; icon: GlassIcon; end?: boolean; tab?: boolean; feature: Feature }

/** Primary destinations, shared by the sidebar and the phone tab bar (which has room for those marked `tab`; the rest are in the menu). */
export const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true, tab: true, feature: 'home' },
  { to: '/review', label: 'Review', icon: ReviewIcon, tab: true, feature: 'review' },
  { to: '/lesson', label: 'Lessons', icon: LessonsIcon, tab: true, feature: 'lesson' },
  { to: '/pronunciation', label: 'Pronunciation', icon: PronunciationIcon, tab: true, feature: 'pronunciation' },
  { to: '/practice', label: 'Practice', icon: ReviewIcon, feature: 'review' },
  { to: '/radicals', label: 'Radicals', icon: LessonsIcon, tab: true, feature: 'lesson' },
  { to: '/saved', label: 'Saved', icon: ReviewIcon, feature: 'review' },
  { to: '/stats', label: 'Stats', icon: StatsIcon, feature: 'stats' },
  { to: '/achievements', label: 'Achievements', icon: StatsIcon, feature: 'stats' },
]
