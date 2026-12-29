import { useMascotName } from '@/components/mascot/mascots'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { BrandMark } from './BrandMark'
import { LINE_ICONS } from './DockIcons'
import { LearnedCard, TodayCard } from './SidebarParts'
import { useCourse } from '@/lib/courseModel'

const LINKS = [
  { to: '/practice', label: 'Practice', sub: 'Games with your words' },
  { to: '/radicals', label: 'Radicals', sub: 'Parts of characters' },
  { to: '/pronunciation', label: 'Pronunciation', sub: 'Tones and pinyin' },
  { to: '/saved', label: 'Saved', sub: 'Words you saved' },
  { to: '/stats', label: 'Stats', sub: 'Study time and progress' },
  { to: '/achievements', label: 'Achievements', sub: 'Badges you have earned' },
  { to: '/settings', label: 'Settings', sub: 'Goal, reviews, speech' },
]

/**
 * The phone menu, lying behind the page: it shows when the page slides aside (Layout drives both, and swipes).
 * Today's streak and words learned in it, then what the five-tab bar has no room for.
 */
export function MobileMenu({ width, onClose, today }: { width: number; onClose: () => void; today: { streak: number; minutes: number; goal: number } }) {
  const { summary } = useCourse()
  const name = useMascotName()
  return <nav id="mobile-menu" aria-label="Menu" style={{ width }}
    className="h-full overflow-y-auto px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-label">
    <div className="flex items-center gap-3 px-1">
      <BrandMark live className="size-12 shrink-0" />
      <p className="font-display text-title1 font-black leading-none tracking-tight">{name}</p>
    </div>

    <div className="mt-5"><TodayCard {...today} tone="card" /></div>
    <div className="mt-5"><LearnedCard learned={summary.wordsLearned} total={summary.wordsTotal} /></div>

    <div className="glass-card mt-5 overflow-hidden rounded-3xl">
      {LINKS.map(({ to, label, sub }, i) => {
        const Icon = LINE_ICONS[to]
        return <Link key={to} to={to} onClick={onClose} className="flex min-h-16 items-center gap-3 pl-4 transition-colors active:bg-fill">
          <Icon active={false} className="size-6 shrink-0" />
          {/* The divider starts after the icon, as in iOS grouped lists. */}
          <span className={`flex min-h-16 min-w-0 flex-1 items-center gap-2 self-stretch pr-4 ${i ? 'border-t border-separator' : ''}`}>
            <span className="min-w-0 flex-1">
              <span className="block text-headline font-semibold">{label}</span>
              <span className="block truncate text-caption text-secondary-label">{sub}</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-tertiary-label" />
          </span>
        </Link>
      })}
    </div>
  </nav>
}
