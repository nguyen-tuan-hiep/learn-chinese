import { useEffect, useState, type CSSProperties } from 'react'
import { motion } from 'framer-motion'
import { Mark } from '@/components/ui/GlyphIcons'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import { RADICALS, RADICAL_GROUPS, type Radical, type RadicalGroup } from '@/data/radicals'
import radicalChars from '@/data/radicalChars.json'
import { LESSONS } from '@/data/course'
import { PageHeader } from '@/components/ui/PageHeader'
import { Sheet } from '@/components/ui/Sheet'
import { SpeakButton } from '@/components/hanzi/SpeakButton'
import { charDataOf, type CharData } from '@/components/hanzi/ColoredHanzi'
import { StrokeOrderGuide } from '@/components/hanzi/StrokeOrder'
import { riseIn } from '@/components/ui/motion'
import { levelColor } from '@/lib/palette'
import { useStudyTimer } from '@/lib/useStudyTimer'

/** [character, pinyin, meaning, the part beside the radical or ""] in course order. */
type Example = [string, string, string, string]
const CHARS = radicalChars as unknown as Record<string, Example[]>

// Each theme borrows one of the level pastels, so the page sits in the same palette as the HSK tiles.
const GROUP_TINT: Record<RadicalGroup, number> = { people: 5, body: 6, mind: 4, nature: 1, action: 2, things: 3 }
const tint = (r: Radical) => ({ '--tint': levelColor(GROUP_TINT[r.group]) }) as CSSProperties
// Only characters the course's books use (words and proper nouns): radicalChars.json covers a wider word list,
// so a new book's characters show up here once its JSON is added.
const IN_COURSE = new Set(LESSONS.flatMap((l) => [...l.words, ...l.properNouns]).flatMap((w) => [...w.hanzi]))
const examples = (r: Radical) => (CHARS[r.form] ?? []).filter(([c]) => IN_COURSE.has(c))
const title = (s: string) => s[0].toUpperCase() + s.slice(1)

type Filter = 'all' | RadicalGroup
const FILTERS = [{ value: 'all' as Filter, label: 'All' }, ...RADICAL_GROUPS.map((g) => ({ value: g.id as Filter, label: g.label }))]

/** A character drawn from its strokes, with the radical's strokes in the theme colour. Falls back to plain text. */
function RadicalGlyph({ char, className = '' }: { char: string; className?: string }) {
  const [data, setData] = useState<CharData | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    charDataOf(char).then((d) => { if (live) setData(d) })
    return () => { live = false }
  }, [char])
  if (data === null) return <span lang="zh-CN" className={`font-han grid place-items-center ${className}`}>{char}</span>
  return <svg viewBox="0 0 1024 1024" role="img" aria-label={char} className={className}>
    {data && <g transform="translate(0, 900) scale(1, -1)">
      {data.strokes.map((d, i) => <path key={i} d={d} fill={data.radStrokes.includes(i) ? 'var(--rad-ink)' : 'currentColor'} />)}
    </g>}
  </svg>
}

/** "氵 + 可": the radical in its colour, plus the other part. */
function Formula({ radical, other, className = '' }: { radical: string; other: string; className?: string }) {
  return <span lang="zh-CN" className={`font-han inline-flex items-baseline gap-1.5 ${className}`}>
    <span className="text-(--rad-ink)">{radical}</span>{other && <><span className="font-sans text-[0.7em] text-tertiary-label">+</span><span>{other}</span></>}
  </span>
}

/** A radical as a small raised card (iOS RadicalsView tile): the form at the top left, its name and pinyin at the bottom. */
function RadicalTile({ radical, onOpen }: { radical: Radical; onOpen: () => void }) {
  return <motion.li variants={riseIn}>
    <button type="button" onClick={onOpen} aria-label={`${radical.form}, ${radical.meaning}`}
      className="glass relative flex aspect-[0.86] w-full cursor-pointer flex-col justify-between rounded-[1.375rem]! p-2.5 text-left transition-transform active:scale-[0.97]">
      <span lang="zh-CN" className="font-han text-[1.875rem] leading-[1.19]">{radical.form}</span>
      <span className="min-w-0">
        <span className="block truncate text-caption font-extrabold">{title(radical.meaning)}</span>
        <span className="block text-[0.71875rem] leading-[1.364] font-semibold text-secondary-label">{radical.pinyin}</span>
      </span>
    </button>
  </motion.li>
}

/** Radical of the day (iOS): the radical in a small card, its name and story, a few characters it builds, and the way to all of them. */
function Featured({ radical, onOpen }: { radical: Radical; onOpen: () => void }) {
  const built = examples(radical).filter((e) => e[3]).slice(0, 3)
  return <section aria-label="Radical of the day" className="glass relative rounded-[2rem]! p-5">
    <LiveMascot pose="brush" size={74} className="absolute -top-2 right-1" />
    <div className="flex items-start gap-3.5 pr-16">
      <div className="glass grid mb-1 size-19 shrink-0 place-items-center rounded-[1.375rem]!">
        <span lang="zh-CN" className="font-han text-[3rem] leading-none">{radical.form}</span>
      </div>
      <div className="min-w-0">
        <p className="text-footnote font-bold text-secondary-label">Radical of the day</p>
        <h2 className="mt-0.5 font-display text-[1.625rem] leading-[1.364] font-extrabold">{title(radical.meaning)} <span className="font-pinyin text-subhead font-bold text-secondary-label">{radical.pinyin}</span></h2>
        <p className="mt-0.5 line-clamp-3 text-footnote font-semibold text-secondary-label">{radical.note}</p>
      </div>
    </div>
    {built.length > 0 && <div className="scrollbar-none -mx-5 mt-3.5 flex gap-2 overflow-x-auto px-5">
      {built.map(([c, , meaning, other]) => <span key={c} className="shrink-0 rounded-[0.875rem] bg-fill px-3 py-[7px]">
        <span lang="zh-CN" className="font-han block text-[1.0625rem]">{radical.form}+{other}={c}</span>
        <span className="mt-px block text-[0.71875rem] leading-[1.364] font-bold text-secondary-label">{meaning}</span>
      </span>)}
    </div>}
    <button type="button" onClick={onOpen} className="chunky cta mt-3.5 mb-1 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl px-[1.375rem] text-[1.0625rem]">
      All {examples(radical).length} characters<Mark name="arrow" className="size-4.5" />
    </button>
  </section>
}

/** "All groups ▾": which group of radicals to show (iOS menu). */
function GroupMenu({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  return <label className="relative inline-flex items-center gap-1 text-subhead font-bold">
    <span className="sr-only">Group</span>
    <select value={value} onChange={(e) => onChange(e.target.value as Filter)} className="cursor-pointer appearance-none bg-transparent pr-5 text-right font-bold outline-none">
      {FILTERS.map((f) => <option key={f.value} value={f.value}>{f.value === 'all' ? 'All groups' : f.label}</option>)}
    </select>
    <Mark name="chevronDown" className="pointer-events-none absolute right-0 size-4" />
  </label>
}

const PAGE = 24

/** The radical up close: what it means, then every course character it heads, radical strokes in colour. */
function RadicalSheet({ radical, onClose }: { radical: Radical | null; onClose: () => void }) {
  const [all, setAll] = useState(false)
  // A character (or the radical itself) being written; the stroke guide replaces the list in the same sheet.
  const [writing, setWriting] = useState<{ hanzi: string; pinyin?: string; meaning?: string } | null>(null)
  useEffect(() => { setAll(false); setWriting(null) }, [radical])
  const list = radical ? examples(radical) : []
  return <Sheet open={!!radical} onClose={onClose} label={writing ? `How to write ${writing.hanzi}` : radical ? `${radical.meaning} radical` : 'Radical'} tall>
    {radical && writing && <StrokeOrderGuide key={writing.hanzi} hanzi={writing.hanzi} pinyin={writing.pinyin} meaning={writing.meaning} ai={false} onBack={() => setWriting(null)} onClose={onClose} />}
    {radical && !writing && <div style={tint(radical)} className="rad-tint p-1">
      <div className="flex items-center gap-4">
        <div className="relative grid size-20 shrink-0 place-items-center rounded-3xl bg-[color-mix(in_srgb,var(--tint)_32%,transparent)]">
          <span lang="zh-CN" className="font-han text-[3.25rem] leading-none text-(--rad-ink)">{radical.form}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-title2 font-extrabold">{title(radical.meaning)}</h2>
          <p className="text-subhead text-secondary-label">{radical.pinyin}{radical.full && <> · from <span lang="zh-CN" className="font-han">{radical.full}</span></>}</p>
        </div>
        <SpeakButton text={radical.full ?? radical.form} />
        <button type="button" onClick={() => setWriting({ hanzi: radical.full ?? radical.form, pinyin: radical.pinyin, meaning: radical.meaning })}
          aria-label={`How to write ${radical.full ?? radical.form}`} title="How to write"
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-fill text-label transition-colors hover:bg-separator"><Mark name="pencil" className="size-[1.125rem]" /></button>
      </div>
      <p className="mt-4 text-callout text-pretty">{radical.note}</p>
      <h3 className="mt-6 mb-3 text-footnote font-semibold text-secondary-label">In your course · {list.length} characters · tap one to write it</h3>
      <ul className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
        {(all ? list : list.slice(0, PAGE)).map(([c, pinyin, meaning, other]) => <li key={c}>
          <button type="button" onClick={() => setWriting({ hanzi: c, pinyin, meaning })} aria-label={`How to write ${c}, ${pinyin}, ${meaning}`}
            className="flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-fill p-2 pr-3 text-left transition-colors hover:bg-separator">
            <RadicalGlyph char={c} className="size-14 shrink-0 rounded-xl bg-(--glass-thin) p-1.5 text-label" />
            <span className="min-w-0 flex-1">
              <Formula radical={radical.form} other={other} className="text-headline" />
              <span className="block truncate text-footnote text-secondary-label">{pinyin} · {meaning}</span>
            </span>
            <Mark name="pencil" className="size-4 shrink-0 text-tertiary-label" />
          </button>
        </li>)}
      </ul>
      {!all && list.length > PAGE && <button type="button" onClick={() => setAll(true)}
        className="mx-auto mt-4 flex min-h-11 cursor-pointer items-center rounded-full bg-fill px-5 text-subhead font-semibold hover:bg-separator">Show all {list.length}</button>}
    </div>}
  </Sheet>
}

export function RadicalsPage() {
  useStudyTimer()
  const [filter, setFilter] = useState<Filter>('all')
  const [open, setOpen] = useState<Radical | null>(null)
  // Same radical all day, a new one tomorrow.
  const today = RADICALS[Math.floor(Date.now() / 86_400_000) % RADICALS.length]
  const groups = RADICAL_GROUPS.filter((g) => filter === 'all' || g.id === filter)
  return <div className="mx-auto w-full min-w-0 space-y-5 pt-3 pb-12 sm:pt-4 md:pt-0">
    <PageHeader eyebrow="Building blocks of characters" title="Radicals" pose="brush" />
    <Featured radical={today} onOpen={() => setOpen(today)} />
    <div className="mb-4 flex items-center justify-between gap-3 pt-2">
      <h2 className="section-title">All radicals</h2>
      <GroupMenu value={filter} onChange={setFilter} />
    </div>
    {groups.map((g) => <section key={g.id} aria-labelledby={`rad-${g.id}`} className="pt-2">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <h2 id={`rad-${g.id}`} className="section-title">{g.label}</h2>
        <span className="text-footnote font-semibold text-secondary-label">{RADICALS.filter((r) => r.group === g.id).length} radicals</span>
      </div>
      <motion.ul className="grid grid-cols-4 gap-x-2.5 gap-y-3.5 md:grid-cols-6" initial="hidden" animate="show"
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.03 } } }}>
        {RADICALS.filter((r) => r.group === g.id).map((r) => <RadicalTile key={r.form} radical={r} onOpen={() => setOpen(r)} />)}
      </motion.ul>
    </section>)}
    <RadicalSheet radical={open} onClose={() => setOpen(null)} />
  </div>
}
