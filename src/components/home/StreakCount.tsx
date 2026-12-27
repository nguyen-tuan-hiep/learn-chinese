import { Link } from 'react-router-dom'
import { useStudyData } from '@/lib/useStudyData'
import { dateKey } from '@/lib/progress'
import { StreakFlame } from '@/components/ui/StreakFlame'

/** The streak in Home's top bar, as on iOS (StreakCount): the flame, lit once today is studied, and the days. Opens Stats. */
export function StreakCount({ className = '' }: { className?: string }) {
  const { days, now, streak } = useStudyData()
  const today = dateKey(now)
  const lit = days.some((d) => d.date === today && d.seconds >= 60)
  return <Link to="/stats" aria-label={`${streak}-day streak${lit ? '' : ', not studied yet today'}`} title="Streak"
    className={`inline-flex min-h-11 items-center gap-0.5 rounded-full px-2 transition-transform active:scale-90 ${className}`}>
    <StreakFlame lit={lit} className="size-[1.625rem]" />
    <b className="font-display text-[1.25rem] font-black tabular-nums text-label">{streak}</b>
  </Link>
}
