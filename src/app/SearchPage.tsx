import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { LESSONS } from '@/data/course'
import { fold } from '@/lib/searchIndex'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import { Sheet } from '@/components/ui/Sheet'
import { StrokeOrderGuide } from '@/components/hanzi/StrokeOrder'

type CourseLesson = (typeof LESSONS)[number]
type Word = CourseLesson['words'][number]
interface Hit { word: Word; lesson: CourseLesson; pinyin: string; meaning: string; order: number }

/** Pinyin by its letters alone, so "nu er", "nuer" and "nv'er" all find nǚ'ér (iOS SearchView.fold). */
const letters = (s: string) => fold(s).replace(/\p{Script=Han}/gu, '').replaceAll('v', 'u')
/** Without case or diacritics, so "may tinh" finds "máy tính"; spaces kept. */
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()

let index: Hit[] | null = null
const entries = () => index ??= LESSONS.flatMap((lesson) => lesson.words.map((word) => ({ word, lesson, pinyin: letters(word.pinyin), meaning: plain(word.meaning), order: 0 })))
  .map((h, i) => ({ ...h, order: i }))

/** Words of the course by hanzi, pinyin or meaning: exact hits first, then shorter words, then course order; at most 80. */
export function searchWords(query: string): Hit[] {
  const q = query.trim()
  if (!q) return []
  const fq = letters(q), mq = plain(q)
  const exact = (h: Hit) => h.word.hanzi === q || h.pinyin === fq
  return entries().filter((h) => h.word.hanzi.includes(q) || (fq && h.pinyin.includes(fq)) || h.meaning.includes(mq))
    .sort((a, b) => Number(exact(b)) - Number(exact(a)) || [...a.word.hanzi].length - [...b.word.hanzi].length || a.order - b.order)
    .slice(0, 80)
}
if (import.meta.env.DEV) for (const q of ['nu er', 'nuer', "nǚ'ér", 'nv er', '女儿', 'con gái']) console.assert(searchWords(q).some((h) => h.word.hanzi === '女儿'), `search: ${q}`)

/** The Search tab, as iOS SearchView: a field on top, a mascot and samples before typing, then the words in one card. */
export function SearchPage() {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(true)
  const [open, setOpen] = useState<Word | null>(null)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => { field.current?.focus() }, [])
  const q = query.trim()
  const hits = useMemo(() => searchWords(q), [q])

  return <div className="w-full min-w-0 pt-3 pb-10 sm:pt-4 md:pt-0">
    <div className="pt-1 pb-3">
      <div className="flex items-center gap-3.5">
        <label className={`flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-[18px] border-[2.5px] bg-(--card-fill) px-4 transition-colors ${focused ? 'border-tint' : 'border-(--card-edge)'}`}>
          <span className="sr-only">Search</span>
          <input ref={field} type="search" value={query} onChange={(e) => setQuery(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            placeholder="你好, ni hao, xin chào" enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-[17px] font-medium text-label outline-none! placeholder:text-tertiary-label [&::-webkit-search-cancel-button]:hidden" />
          {query && <button type="button" aria-label="Clear" onClick={() => { setQuery(''); field.current?.focus() }}
            className="grid size-[22px] shrink-0 cursor-pointer place-items-center rounded-full bg-tertiary-label text-(--card-fill)"><X className="size-3.5" strokeWidth={3} /></button>}
        </label>
        {(focused || query) && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQuery(''); field.current?.blur(); setFocused(false) }}
          className="cursor-pointer text-headline font-bold text-tint-text">Cancel</button>}
      </div>
    </div>

    {!q ? <Prompt mood="thinking" title="Find any word" detail={<>Search by hanzi, pinyin or Vietnamese.<br />Tone marks and diacritics are optional.</>}>
      <div className="flex justify-center gap-2">
        {['你好', 'xie xie', 'cam on'].map((s) => <button key={s} type="button" onClick={() => setQuery(s)}
          className="glass cursor-pointer rounded-2xl! px-4 py-2.5 text-headline font-bold text-tint-text active:scale-[0.96]">{s}</button>)}
      </div>
    </Prompt>
      : !hits.length ? <Prompt mood="sad" title={`No match for “${q}”`} detail="Check the spelling, or try the Vietnamese meaning." />
      : <div className="space-y-2.5">
        <p className="pl-1.5 text-footnote font-bold text-tertiary-label">{hits.length === 80 ? 'Top 80 words' : hits.length === 1 ? '1 word' : `${hits.length} words`}</p>
        <ul className="glass rounded-[26px]! py-0.5">
          {hits.map((h, i) => <li key={h.word.id} className={i ? 'bg-[image:linear-gradient(var(--color-separator),var(--color-separator))] bg-[length:calc(100%-88px)_1px] bg-[position:86px_0] bg-no-repeat' : ''}>
            <button type="button" onClick={() => setOpen(h.word)} className="flex w-full cursor-pointer items-center gap-3.5 px-3.5 py-2.5 text-left active:scale-[0.98] transition-transform">
              <span lang="zh-CN" className={`grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-fill font-han leading-none whitespace-nowrap text-label ${[...h.word.hanzi].length > 2 ? 'text-base' : [...h.word.hanzi].length > 1 ? 'text-[22px]' : 'text-[26px]'}`}>{h.word.hanzi}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-pinyin text-headline font-black text-label">{h.word.pinyin}</span>
                <span className="block truncate text-subhead font-semibold text-secondary-label">{h.word.meaning}</span>
              </span>
              <span className="shrink-0 text-right text-caption font-semibold tabular-nums text-tertiary-label">
                <span className="block font-bold">{h.lesson.book}</span>Lesson {h.lesson.number}
              </span>
            </button>
          </li>)}
        </ul>
      </div>}

    <Sheet open={!!open} onClose={() => setOpen(null)} label={open ? `How to write ${open.hanzi}` : 'How to write'} tall>
      {open && <StrokeOrderGuide key={open.hanzi} hanzi={open.hanzi} pinyin={open.pinyin} meaning={open.meaning} wordId={open.id} onClose={() => setOpen(null)} />}
    </Sheet>
  </div>
}

function Prompt({ mood, title, detail, children }: { mood: 'thinking' | 'sad'; title: string; detail: React.ReactNode; children?: React.ReactNode }) {
  return <div className="flex flex-col items-center gap-4 pt-14 text-center">
    <LiveMascot mood={mood} size={104} />
    <div className="space-y-1.5">
      <h1 className="font-display text-[22px] font-black text-label">{title}</h1>
      <p className="text-callout font-semibold text-secondary-label">{detail}</p>
    </div>
    {children && <div className="pt-1">{children}</div>}
  </div>
}
