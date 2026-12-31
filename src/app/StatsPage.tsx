import { useMediaQuery } from '@/lib/useMediaQuery'
import { useMemo, useState, type ReactNode } from 'react'
import { LargeTitle } from '@/components/ui/PageHeader'
import { Segmented } from '@/components/ui/Segmented'
import { StatsSkeleton } from '@/components/stats/StatsSkeleton'
import { useCourse } from '@/lib/courseModel'
import { dateKey, studyDay } from '@/lib/progress'
import { getScheduler } from '@/lib/srs'
import { useReviewQueue } from '@/lib/useReviewQueue'
import { useStudyData } from '@/lib/useStudyData'
import { useSettings } from '@/store/settings'

const BLUE = '#1cb0f6'
const RANGES = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }] as const
const DAY = 86_400_000
const fmt = (n: number, digits = 0) => n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })
const short = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** A titled card, as iOS StatSection: the name in small capitals above, the content in a raised card. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-2.5">
    <h2 className="pl-1 font-display text-[0.9375rem] font-black tracking-[0.04em] text-secondary-label uppercase">{title}</h2>
    <div className="glass space-y-4 rounded-[1.625rem]! p-[1.125rem]">{children}</div>
  </section>
}

/** What a line on the chart above is, and its figure (iOS StatRow). */
function Row({ dot, label, value }: { dot?: string; label: string; value: string }) {
  return <div className="flex items-center gap-3 text-[1.0625rem] font-bold">
    {dot && <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: dot }} />}
    <span className="min-w-0 flex-1">{label}</span>
    <span className="tabular-nums text-secondary-label">{value}</span>
  </div>
}

const Bar = ({ value }: { value: number }) => <div className="bar-track h-3.5">
  <div className="bar-fill" data-empty={value > 0 ? undefined : ''} style={{ width: `${Math.min(1, value) * 100}%`, background: BLUE }} />
</div>

/** Round tick step for a 0…max axis with about three lines. */
function ticks(max: number) {
  const raw = Math.max(1, max) / 3, mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!
  return Array.from({ length: Math.ceil(Math.max(1, max) / step) + 1 }, (_, i) => i * step)
}

/** Line chart over days (Swift Charts look): grid lines with figures on the left, dates below, one line per series. */
function LineChart({ days, lines, label }: { days: Date[]; lines: { values: number[]; color: string; dot?: boolean }[]; label: string }) {
  const wide = useMediaQuery('(min-width: 640px)')
  const W = wide ? 600 : 340, H = 180, L = 34, B = 20
  const ys = ticks(Math.max(...lines.flatMap((l) => l.values)))
  const top = ys[ys.length - 1]
  const x = (i: number) => L + 6 + (i / Math.max(1, days.length - 1)) * (W - L - 12)
  const y = (v: number) => 6 + (1 - v / top) * (H - B - 12)
  const every = days.length <= 7 ? 1 : days.length <= 30 ? 7 : 21
  return <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible">
    {ys.map((v) => <g key={v}>
      <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--color-fill)" strokeWidth="1.5" />
      <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-secondary-label text-[11px] font-bold">{v}</text>
    </g>)}
    {days.map((d, i) => i % every === 0 && <text key={i} x={x(i)} y={H - 4} textAnchor="start" className="fill-secondary-label text-[11px] font-bold">{short(d)}</text>)}
    {lines.map((l, k) => <g key={k}>
      <polyline fill="none" stroke={l.color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={l.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
      {l.dot && <circle cx={x(l.values.length - 1)} cy={y(l.values[l.values.length - 1])} r="4.5" fill={l.color} />}
    </g>)}
  </svg>
}

const BUCKETS = [{ name: 'under a day', short: '<1d', upTo: 1 }, { name: '1–7 days', short: '1w', upTo: 7 }, { name: '1–3 weeks', short: '3w', upTo: 21 },
  { name: '1–3 months', short: '3m', upTo: 90 }, { name: '3+ months', short: '3m+', upTo: Infinity }]

/** The iOS Stats page: today, overview figures, study time and words over time, levels, the week ahead, memory. */
export function StatsPage() {
  const course = useCourse()
  const { days, cards, lessonState } = useStudyData()
  const { fresh } = useReviewQueue().counts
  const goal = useSettings((s) => s.dailyMinutes)
  const retention = useSettings((s) => s.desiredRetention)
  const [range, setRange] = useState<'7' | '30' | '90'>('30')
  const [picked, setPicked] = useState<number | null>(null)
  const n = Number(range)

  const data = useMemo(() => {
    const secs = new Map(days.map((d) => [d.date, d.seconds]))
    const noon = studyDay()
    const at = (i: number) => new Date(noon.getTime() - i * DAY)
    const dates = Array.from({ length: n }, (_, k) => at(n - 1 - k))
    const now = dates.map((d) => Math.round((secs.get(dateKey(d)) ?? 0) / 60))
    const before = dates.map((d) => Math.round((secs.get(dateKey(new Date(d.getTime() - n * DAY))) ?? 0) / 60))
    // A word counts from when it was learned, answered since or not (as on iOS).
    const born = course.reviewDeck.map((w) => lessonState.get(w.id)?.done.vocab ?? Infinity)
    const learned = dates.map((d) => born.filter((t) => t < d.getTime() + DAY / 2).length)
    // Due in each of the next seven days, overdue cards and today's new words counted today (as on iOS).
    const end = (i: number) => new Date(noon.getTime() + (i + 1) * DAY - 8 * 3_600_000) // 4 am the next study day
    const week = Array.from({ length: 7 }, (_, i) => ({
      day: new Date(noon.getTime() + i * DAY),
      count: new Set(cards.filter((c) => c.due.getTime() < end(i).getTime() && (i === 0 || c.due.getTime() >= end(i - 1).getTime())).map((c) => c.ref)).size + (i === 0 ? fresh : 0),
    }))
    const studied = cards.filter((c) => c.last_review && c.stability > 0)
    const f = getScheduler()
    const recall = (d: number) => studied.reduce((a, c) => a + f.forgetting_curve(Math.max(0, (Date.now() - new Date(c.last_review).getTime()) / DAY) + d, c.stability), 0) / Math.max(1, studied.length)
    const counts = BUCKETS.map((b, i) => studied.filter((c) => c.stability >= (i ? BUCKETS[i - 1].upTo : 0) && c.stability < b.upTo).length)
    return { dates, now, before, learned, added: learned[n - 1] - (learned[0] ?? 0), week, studied, ahead: studied.length ? Array.from({ length: 31 }, (_, d) => recall(d)) : [], counts }
  }, [days, cards, n, course.reviewDeck, lessonState, fresh])

  if (!course.loaded) return <StatsSkeleton />
  const { summary, levels, streak, minutesToday } = course
  const total = Math.round(days.reduce((a, d) => a + d.seconds, 0) / 60)
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
  const pct = (x: number) => `${Math.round(x * 100)}%`
  const top = Math.max(1, ...data.week.map((w) => w.count)), topBucket = Math.max(1, ...data.counts)
  const big = picked === null ? data.studied.filter((c) => c.stability >= 7).length : data.counts[picked]

  return <div className="mx-auto w-full min-w-0 space-y-7 pt-3 pb-10 sm:pt-4 md:pt-0">
    <LargeTitle eyebrow="Your progress" title="Stats" pose="stats" />
    <Section title="Today">
      <Bar value={minutesToday / Math.max(1, goal)} />
      <Row label={minutesToday >= goal ? 'Goal reached' : `${goal - minutesToday} min to your goal`} value={`${minutesToday} / ${goal} min`} />
    </Section>

    <Section title="Overview">
      <div className="grid grid-cols-2 gap-x-3 gap-y-[1.125rem] md:grid-cols-4">
        {[[`${streak}`, 'Day streak'], [fmt(summary.wordsLearned), 'Words learned'], [`${summary.lessonsDone}/${summary.lessonsTotal}`, 'Lessons done'],
          [total >= 60 ? `${fmt(total / 60, 1)} h` : `${total} min`, 'Total study time']].map(([v, l]) => <div key={l} className="min-w-0">
          <p className="truncate font-display text-[1.625rem] leading-[1.364] font-black tabular-nums">{v}</p>
          <p className="truncate text-subhead font-semibold text-secondary-label">{l}</p>
        </div>)}
      </div>
    </Section>

    <Section title="Study time">
      <Segmented label="Time range" fill options={RANGES} value={range} onChange={setRange} />
      <LineChart label="Minutes studied each day" days={data.dates} lines={[{ values: data.before, color: '#afafaf' }, { values: data.now, color: BLUE }]} />
      <Row dot={BLUE} label={`Last ${n} days`} value={`${sum(data.now)} min`} />
      <Row dot="#afafaf" label={`The ${n} days before`} value={`${sum(data.before)} min`} />
    </Section>

    {data.learned[n - 1] > 0 && <Section title="Words learned">
      <LineChart label="Words learned over time" days={data.dates} lines={[{ values: data.learned, color: BLUE, dot: true }]} />
      <Row dot={BLUE} label="All words" value={`${data.learned[n - 1]} words`} />
      <Row label={`Added in ${n} days`} value={`+${data.added}`} />
    </Section>}

    <Section title="Levels">
      {levels.map((l) => <div key={l.id} className="space-y-2">
        <Row label={l.shortTitle} value={`${l.wordsLearned}/${l.words}`} />
        <Bar value={l.words ? l.wordsLearned / l.words : 0} />
      </div>)}
    </Section>

    <Section title="Coming up">
      <div className="flex h-32 items-end gap-2.5">
        {data.week.map((w, i) => <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          {w.count > 0 && <span className="text-caption font-extrabold text-secondary-label">{w.count}</span>}
          <span className="w-full rounded-md" style={{ height: w.count ? `${Math.max(12, 80 * w.count / top)}px` : 6, background: w.count ? BLUE : 'var(--color-fill)' }} />
          <span className="text-caption font-bold text-secondary-label">{i === 0 ? 'Today' : w.day.toLocaleDateString('en-US', { weekday: 'short' })}</span>
        </div>)}
      </div>
      <Row label="To review this week" value={`${sum(data.week.map((w) => w.count))} cards`} />
    </Section>

    {data.ahead.length > 0 && <Section title="Memory">
      <LineChart label="Memory over the next 30 days without review" days={data.ahead.map((_, d) => new Date(studyDay().getTime() + d * DAY))}
        lines={[{ values: data.ahead.map((r) => Math.round(r * 100)), color: BLUE }]} />
      <Row dot={BLUE} label="Remembered now" value={pct(data.ahead[0])} />
      <Row dot={`${BLUE}66`} label="In 30 days without review" value={pct(data.ahead[30])} />
      <Row dot="#afafaf" label="Your target" value={pct(retention)} />
    </Section>}

    {data.studied.length > 0 && <Section title="Memory strength">
      <div className="flex h-[10.5rem] items-end gap-2.5">
        {BUCKETS.map((b, i) => <button key={b.short} type="button" onClick={() => setPicked(picked === i ? null : i)} aria-label={`${b.name}: ${data.counts[i]} words`}
          className={`flex h-full flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 transition-opacity ${picked === null || picked === i ? '' : 'opacity-30'}`}>
          <span className="text-caption font-extrabold text-secondary-label">{data.counts[i]}</span>
          <span className="w-full rounded-lg" style={{ height: data.counts[i] ? `${Math.max(12, 110 * data.counts[i] / topBucket)}px` : 6, background: data.counts[i] ? BLUE : 'var(--color-fill)' }} />
          <span className={`text-caption ${picked === i ? 'font-black text-label' : 'font-bold text-tertiary-label'}`}>{b.short}</span>
        </button>)}
      </div>
      <Row label={picked === null ? 'Safe for a week or more' : `Remembered for ${BUCKETS[picked].name}`} value={big === 1 ? '1 word' : `${big} words`} />
    </Section>}
  </div>
}
