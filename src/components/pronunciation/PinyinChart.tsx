import { useState } from 'react'
import { Search } from 'lucide-react'
import data from '@/data/syllables.json'
import { Baobao } from '@/components/mascot/Baobao'
import { Sheet } from '@/components/ui/Sheet'
import { numbersToMarks } from '@/lib/pinyin'
import { speak } from '@/lib/speech'
import { useSettings } from '@/store/settings'

/** As iOS Catalog.syllables (syllables.json from the iOS app): up to three characters per tone, then the neutral one. */
interface Syllable { id: string; initial: string; final: string; tones: string[] }
const SYLLABLES = data.syllables as Syllable[]
const ROWS = new Map(data.initials.map((i) => [i, new Map(SYLLABLES.filter((s) => s.initial === i).map((s) => [s.final, s]))]))
// Every other vowel's columns on a faint grey, to keep a place in the table.
const SHADED = (final: string) => 'oiü'.includes(final[0])
const TONE = ['var(--color-tone1)', 'var(--color-tone2)', 'var(--color-tone3)', 'var(--color-tone4)', 'var(--color-tone5)']
const TINT = ['#ff4b4b', '#ff9600', '#58cc02', '#1cb0f6', '#8e9aa0']
const marked = (s: Syllable, tone: number) => tone === 5 ? s.id : numbersToMarks(`${s.id}${tone}`)

/** Whether typed text finds it (iOS Syllable.matches): the start of its letters, a tone digit or mark, or a character. */
function matches(s: Syllable, text: string) {
  const t = text.toLowerCase().replace(/\s/g, '').replace(/v/g, 'ü').normalize('NFC')
  if (s.tones.some((c) => c.includes(t))) return true
  if (/^[a-zü]+$/.test(t)) return s.id.startsWith(t)
  const digit = /\d$/.test(t), q = numbersToMarks(t)
  return [1, 2, 3, 4, 5].some((tone) => s.tones[tone - 1] !== '' && (digit ? t === `${s.id}${tone}` : tone < 5 && marked(s, tone).startsWith(q)))
}

/** A syllable over four dots, each in its tone's colour where a character has that tone. */
function Cell({ s }: { s: Syllable }) {
  return <span className="flex flex-col items-center gap-[5px]">
    <span className="font-pinyin text-body font-extrabold">{s.id}</span>
    <span aria-hidden="true" className="flex gap-[3px]">{[0, 1, 2, 3].map((t) => <span key={t} className="size-1.5 rounded-full" style={{ background: s.tones[t] ? TONE[t] : 'var(--color-separator)' }} />)}</span>
  </span>
}
const label = (s: Syllable) => `${s.id}, tones ${[1, 2, 3, 4].filter((t) => s.tones[t - 1]).join(', ')}`

/** A syllable in each of its tones with the characters read that way; tapping one reads it (iOS SyllableSheet). */
function SyllableSheet({ s, onClose }: { s: Syllable | null; onClose: () => void }) {
  const rate = useSettings((x) => x.speechRate)
  const [heard, setHeard] = useState<number | null>(null)
  const read = async (tones: number[]) => {
    for (const t of tones) { setHeard(t); await speak(s!.tones[t - 1][0], rate) }
    setHeard(null)
  }
  const card = (tone: number) => {
    const chars = s!.tones[tone - 1], on = heard === tone
    return <button key={tone} type="button" disabled={!chars} onClick={() => void read([tone])}
      aria-label={chars ? `${tone === 5 ? 'Neutral tone' : `Tone ${tone}`}, ${chars[0]}` : `Tone ${tone}, no word`}
      style={on ? { background: `color-mix(in srgb, ${TINT[tone - 1]} 18%, var(--card-fill))`, borderColor: TINT[tone - 1] } : undefined}
      className={`glass flex items-center gap-2 rounded-[1.375rem]! px-4 text-left transition-colors disabled:cursor-default ${tone === 5 ? 'col-span-2 min-h-16' : 'min-h-[5.5rem]'} cursor-pointer`}>
      <span className="min-w-0 flex-1">
        <span className="block text-footnote font-extrabold text-secondary-label">{tone === 5 ? 'Neutral' : `Tone ${tone}`}</span>
        <span className="block truncate font-pinyin text-title2 font-black" style={{ color: chars ? TONE[tone - 1] : 'var(--color-tertiary-label)' }}>{marked(s!, tone)}</span>
      </span>
      {chars ? <span lang="zh-CN" className="font-han flex flex-col items-center leading-tight"><span className="text-[2rem]">{chars[0]}</span>{chars.length > 1 && <span className="text-[0.9375rem] text-secondary-label">{chars.slice(1)}</span>}</span>
        : <span className="text-footnote font-bold text-tertiary-label">No word</span>}
    </button>
  }
  return <Sheet open={!!s} onClose={() => { speechSynthesis.cancel(); onClose() }} label={s ? `Syllable ${s.id}` : 'Syllable'}>
    {s && <div className="space-y-4 px-5 pt-6 pb-6">
      <div className="pr-12">
        <p className="font-display text-[3rem] leading-none font-black">{s.id}</p>
        <p className="mt-1 text-subhead font-bold text-secondary-label">{s.initial ? `Initial ${s.initial} · Final ${s.final}` : `Final ${s.final}, no initial`}</p>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">{[1, 2, 3, 4].map(card)}{s.tones[4] && card(5)}</div>
      <button type="button" onClick={() => void read([1, 2, 3, 4, 5].filter((t) => s.tones[t - 1]))}
        className="chunky cta flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl text-callout">Listen to all</button>
    </div>}
  </Sheet>
}

/** Every Mandarin syllable in a table (iOS PinyinChartView): initials down the side and finals along the top, both held as it scrolls. */
export function PinyinChart() {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Syllable | null>(null)
  const hits = query.trim() ? SYLLABLES.filter((s) => matches(s, query)) : null
  const head = 'sticky top-0 z-10 h-10 border-b-2 border-separator bg-paper font-pinyin text-subhead font-extrabold text-[#1899d6] dark:text-[#1cb0f6]'
  const side = 'sticky left-0 z-10 w-[2.875rem] min-w-[2.875rem] border-r-2 border-separator bg-paper font-pinyin text-headline font-extrabold text-[#1899d6] dark:text-[#1cb0f6]'
  return <div className="space-y-3">
    <label className="relative mx-auto block max-w-xl">
      <span className="sr-only">Find a syllable</span>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-secondary-label" />
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="zhang, zhang3, lü"
        className="min-h-12 w-full rounded-2xl border-2 border-separator bg-(--card-fill) pr-4 pl-10 text-body outline-none focus:border-[#1cb0f6]" />
    </label>
    {hits === null
      ? <div className="max-h-[calc(100dvh-13rem)] overflow-auto border-t-2 border-separator [scrollbar-width:none]">
        <table className="border-separate border-spacing-0">
          <thead><tr><th className={`${head} left-0 z-20 w-[2.875rem] border-r-2`} />
            {data.finals.map((f) => <th key={f} scope="col" className={`${head} w-[4.125rem] min-w-[4.125rem]`} style={SHADED(f) ? { background: 'var(--group)' } : undefined}>{f}</th>)}</tr></thead>
          <tbody>{data.initials.map((i) => <tr key={i}>
            <th scope="row" className={`${side} border-b border-b-separator`}>{i || '–'}</th>
            {data.finals.map((f) => {
              const s = ROWS.get(i)?.get(f)
              return <td key={f} className="h-14 border-b border-separator p-0" style={SHADED(f) ? { background: 'var(--group)' } : undefined}>
                {s && <button type="button" onClick={() => setOpen(s)} aria-label={label(s)} className="grid size-full cursor-pointer place-items-center transition-transform active:scale-95"><Cell s={s} /></button>}
              </td>
            })}
          </tr>)}</tbody>
        </table>
      </div>
      : hits.length
        ? <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-x-2.5 gap-y-3.5">
          {hits.map((s) => <li key={s.id}><button type="button" onClick={() => setOpen(s)} aria-label={label(s)}
            className="glass grid min-h-[4.25rem] w-full cursor-pointer place-items-center rounded-[1.25rem]! transition-transform active:scale-[0.97]"><Cell s={s} /></button></li>)}
        </ul>
        : <div className="flex flex-col items-center gap-2.5 px-8 pt-10 text-center">
          <Baobao mood="thinking" className="size-24" />
          <p className="text-headline font-extrabold">No such syllable</p>
          <p className="text-subhead font-semibold text-secondary-label">Type its letters, with a tone number if you like: zhang3.</p>
        </div>}
    <SyllableSheet s={open} onClose={() => setOpen(null)} />
  </div>
}
