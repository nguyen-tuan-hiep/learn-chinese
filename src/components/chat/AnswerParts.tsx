import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, Eye, Plus, Square, Play, Volume2, X } from 'lucide-react'
import { AppIcon, OnOffIcon, type IconName } from '@/components/ui/AppIcon'
import { Unfold } from '@/components/ui/Disclosure'
import { WORDS } from '@/data/course'
import type { Word } from '@/data/types'
import { hanCount, hasHan, pair, type BlockKind, type Example, type Pair, type Part, type WordCard } from '@/lib/chatParts'
import { getTone, splitSyllables } from '@/lib/pinyin'
import { shuffle } from '@/lib/shuffle'
import { useKept } from '@/lib/useKept'
import { speak } from '@/lib/speech'
import { useSettings } from '@/store/settings'

/*
 * The pieces of an AI answer (chatParts), each kind drawn its own way, in Chat and in the word sheet (iOS AnswerBlocks.swift).
 * They lie straight in one text with the sentences around them. Only what must stand out is tinted, in the four colours of
 * the review's answers: blue for Chinese and practice, green for right, yellow for tips, red for wrong.
 */

type Tint = 'red' | 'yellow' | 'green' | 'blue'
const HEX: Record<Tint, string> = { red: '#ff4b4b', yellow: '#ff9600', green: '#58cc02', blue: '#1cb0f6' }
/** A colour deep enough to draw a speaker on a card of that tint. */
const DEEP: Record<Tint, string> = { red: 'text-tone1', yellow: 'text-tint-text', green: 'text-tone3', blue: 'text-tint-text' }
/** Raised on its edge, as the review's answer buttons are. */
const raised = (tint?: Tint) => ({
  className: tint ? 'glass glass-tint' : 'glass',
  style: tint ? { '--tint': HEX[tint], '--tint-mix': '16%' } as CSSProperties : undefined,
})
/** The colour of rules and branches: half blue, as a card's edge. */
const BLUE_LINE = 'bg-[color-mix(in_srgb,#1cb0f6_50%,var(--card-fill))]'

function Panel({ tint, className = '', children }: { tint: Tint; className?: string; children: ReactNode }) {
  const r = raised(tint)
  return <div style={r.style} className={`${r.className} rounded-2xl p-3 ${className}`}>{children}</div>
}

/** **bold** in the accent, *italic*. */
export const rich = (t: string) => t.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/).map((s, i) => s.startsWith('**') && s.length > 4 ? <b key={i} className="font-extrabold text-tint-text">{s.slice(2, -2)}</b>
  : /^\*[^*]+\*$/.test(s) ? <em key={i}>{s.slice(1, -1)}</em> : s)

const useSay = () => { const rate = useSettings((s) => s.speechRate); return (text: string) => speak(text, rate) }

/** The plain blue speaker beside a sentence. */
export function Listen({ text, size = 'size-9', className = 'text-[#1cb0f6]' }: { text: string; size?: string; className?: string }) {
  const say = useSay()
  return <button type="button" onClick={(e) => { e.stopPropagation(); void say(text) }} aria-label={`Listen to ${text}`} className={`grid shrink-0 cursor-pointer place-items-center rounded-full active:scale-90 ${size} ${className}`}>
    <Volume2 aria-hidden="true" className="size-[62%]" strokeWidth={2.6} /></button>
}

const byHanzi = new Map<string, Word>()
for (const { word } of WORDS.values()) if (!byHanzi.has(word.hanzi)) byHanzi.set(word.hanzi, word)
const cutter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'word' }) : null

/**
 * A sentence cut into the course's words, longest first, so they can be tapped; other characters one by one. A character
 * inside a word the course doesn't have isn't one of the course's: 缘分 is not 缘 and 分 (phút). Browsers also take 很有
 * for a word: one made of course words only is cut into them.
 */
export function courseWords(hanzi: string): string[] {
  const c = [...hanzi], whole = new Map<number, number>(), out: string[] = []
  let at = 0
  for (const s of cutter?.segment(hanzi) ?? []) { const w = [...s.segment]; whole.set(at, w.every((x) => byHanzi.has(x)) ? 1 : w.length); at += w.length }
  for (let i = 0; i < c.length;) {
    const own = whole.get(i) ?? 1
    let n = own
    for (let k = Math.min(4, c.length - i); k >= 1; k--) if (byHanzi.has(c.slice(i, i + k).join('')) && (k > 1 || own === 1)) { n = k; break }
    out.push(c.slice(i, i + n).join('')); i += n
  }
  return out
}
if (import.meta.env.DEV) {
  console.assert(courseWords('我们很有缘分。').join('|') === '我们|很|有|缘分|。', 'courseWords', courseWords('我们很有缘分。'))
}

type Open = (word: Word) => void
const STOP = /^[，。？！、；：”’）》]$/
/** Chinese whose course words open their sheet; underlined in short sentences, not in a reading, where nearly every word is one. */
function Hanzi({ text, onWord, underline = false }: { text: string; onWord?: Open; underline?: boolean }) {
  const words = useMemo(() => courseWords(text), [text])
  return <span lang="zh-CN">{words.map((w, i) => {
    const word = onWord && byHanzi.get(w), stop = STOP.test(words[i + 1] ?? '') ? words[i + 1] : ''
    if (i && STOP.test(w) && onWord && byHanzi.has(words[i - 1])) return null // drawn with the word before it
    // A line may break after a button, even before a full stop: the two are kept together.
    return word ? <span key={i} className="whitespace-nowrap"><button type="button" onClick={(e) => { e.stopPropagation(); onWord(word) }} aria-label={`${w}, open this word`}
      className={`cursor-pointer select-text ${underline ? 'underline decoration-[#1cb0f6] decoration-1 underline-offset-4' : ''}`}>{w}</button>{stop}</span> : w
  })}</span>
}

/** "想 (xiǎng)": the word large, how it is read small beneath. Mixed with other words it stays one line of text. */
function Headword({ text }: { text: string }) {
  const m = /^([\p{Script=Han}…，]+)\s*(?:[(（](.+)[)）])?$/u.exec(text.replaceAll('**', '').trim())
  if (!m) return <span className="text-subhead font-bold">{rich(text)}</span>
  return <span className="inline-block text-left leading-tight"><span lang="zh-CN" className="block font-han text-xl">{m[1]}</span>{m[2] && <span className="block font-pinyin text-footnote font-bold">{m[2]}</span>}</span>
}

/** An example: set in from the text by a bar, as a quotation. */
export function Sentence({ ex, onWord }: { ex: Example; onWord?: Open }) {
  return <div className="flex items-start gap-2">
    <span aria-hidden="true" className={`mr-0.5 w-[3px] shrink-0 self-stretch rounded-full ${BLUE_LINE}`} />
    <div className="min-w-0 flex-1 space-y-0.5">
      <p className="font-han text-[1.375rem] leading-snug"><Hanzi text={ex.hanzi} onWord={onWord} underline /></p>
      <p className="font-pinyin text-subhead font-bold text-tint-text">{ex.pinyin}</p>
      {ex.vi && <p className="text-subhead font-semibold text-secondary-label">{ex.vi}</p>}
    </div>
    <Listen text={ex.hanzi} />
  </div>
}

/** Words as a dictionary lists them: one alone is large. */
function Words({ words, onWord }: { words: WordCard[]; onWord?: Open }) {
  const big = words.length === 1
  return <div className="space-y-2.5">{words.map((w, i) => <div key={i} className="flex items-center gap-3">
    <p className={`shrink-0 font-han leading-tight ${big ? 'text-[2.75rem]' : 'text-[1.75rem]'}`}><Hanzi text={w.hanzi} onWord={onWord} /></p>
    <div className="min-w-0 flex-1">
      <p className="flex flex-wrap items-baseline gap-x-1.5"><span className={`font-pinyin font-bold text-tint-text ${big ? 'text-headline' : 'text-subhead'}`}>{w.pinyin}</span>
        {w.hanviet && <span className="text-caption font-bold text-secondary-label">Hán Việt: {w.hanviet}</span>}</p>
      <p className={`font-bold ${big ? 'text-body' : 'text-subhead'}`}>{rich(w.vi)}</p>
    </div>
    <Listen text={w.hanzi} />
  </div>)}</div>
}

function Table({ rows }: { rows: string[][] }) {
  // A short row (still being written, or a cell forgotten) is filled up.
  const width = Math.max(...rows.map((r) => r.length)), cells = (r: string[]) => Array.from({ length: width }, (_, c) => r[c] ?? '')
  return <div className="glass overflow-x-auto rounded-[14px]">
    <table className="w-full table-fixed border-collapse text-left text-footnote">
      <thead><tr className="bg-[color-mix(in_srgb,#1cb0f6_16%,var(--card-fill))] text-tint-text">{cells(rows[0]).map((c, i) => <th key={i} scope="col" className="px-2.5 py-2 align-top font-extrabold">{hasHan(c) ? <Headword text={c} /> : rich(c)}</th>)}</tr></thead>
      <tbody>{rows.slice(1).map((r, i) => <tr key={i} className="border-t border-separator">{cells(r).map((c, k) => k === 0
        ? <th key={k} scope="row" className="px-2.5 py-2 align-top font-extrabold text-secondary-label">{rich(c)}</th>
        : <td key={k} className="px-2.5 py-2 align-top font-semibold">{rich(c)}</td>)}</tr>)}</tbody>
    </table>
  </div>
}

/** 因为 + lý do + 所以 + kết quả: the Chinese on solid keys, what the learner fills in on outlined ones. */
function Formula({ parts }: { parts: string[] }) {
  const blue = raised('blue'), key = 'inline-flex min-h-9 items-center rounded-xl px-2.5 py-1'
  return <div className="flex flex-wrap items-center gap-x-1.5 gap-y-3">{parts.map((p, i) => <span key={i} className="inline-flex max-w-full items-center gap-1.5">
    {i > 0 && <Plus aria-label="+" className="size-3 shrink-0 text-tertiary-label" strokeWidth={4} />}
    {hasHan(p) ? <span style={blue.style} className={`${blue.className} ${key}`}><Headword text={p} /></span>
      : <span className={`${key} border-[1.5px] border-dashed border-tertiary-label text-subhead font-bold`}>{rich(p)}</span>}
  </span>)}</div>
}

function Checks({ checks }: { checks: Extract<Part, { kind: 'checks' }>['checks'] }) {
  return <div className="space-y-3">{checks.map((c, i) => <Panel key={i} tint={c.right ? 'green' : 'red'} className="flex items-start gap-2.5">
    <AppIcon name={c.right ? 'noteRight' : 'noteWrong'} className="size-[1.875rem]" />
    <div className="min-w-0 flex-1">
      <span className="sr-only">{c.right ? 'Right: ' : 'Wrong: '}</span>
      <p className={hasHan(c.text) ? 'font-han text-xl leading-snug' : 'text-body font-bold'}>{rich(c.text)}</p>
      {c.note && <p className="text-footnote font-semibold text-secondary-label">{rich(c.note)}</p>}
    </div>
    {/* Only the right one is worth hearing. */}
    {c.right && hasHan(c.text) && <Listen text={c.text} size="size-8" className={DEEP.green} />}
  </Panel>)}</div>
}

/** A tip, a warning, a bit of culture: its emoji picks the colour and the icon drawn in its place. */
const NOTES: Record<string, [Tint, IconName]> = {
  '⚠': ['red', 'noteAlert'], '🚫': ['red', 'noteAlert'], '❗': ['red', 'noteAlert'], '💡': ['yellow', 'noteTip'], '🧠': ['yellow', 'noteBrain'], '🏮': ['blue', 'noteLantern'], '🎭': ['blue', 'noteMask'],
}
function Callout({ icon, text }: { icon: string; text: string }) {
  const [tint, mark] = NOTES[[...icon][0]] ?? ['blue', 'noteSparkle']
  return <Panel tint={tint} className="flex items-start gap-2.5">
    {icon && <AppIcon name={mark} className="size-[1.875rem]" />}
    <p className="min-w-0 flex-1 self-center text-callout font-semibold whitespace-pre-wrap">{rich(text)}</p>
  </Panel>
}

function Quiz({ question, answer }: { question: string; answer: string }) {
  const [shown, setShown] = useState(false)
  return <Panel tint="blue" className="space-y-2.5">
    <div className="flex items-start gap-2.5"><AppIcon name="noteQuiz" className="size-[1.875rem]" /><p className="min-w-0 flex-1 self-center text-body font-bold">{rich(question)}</p></div>
    <div aria-live="polite">{shown ? <Panel tint="green" className="mb-1 text-callout font-semibold">{rich(answer)}</Panel>
      : <button type="button" onClick={() => setShown(true)} style={{ '--face': '#1cb0f6', '--edge': '#1899d6' } as CSSProperties}
        className="chunky mb-1 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-subhead font-extrabold text-white"><Eye aria-hidden="true" className="size-4" strokeWidth={2.8} />Xem đáp án</button>}</div>
  </Panel>
}

const Label = ({ children }: { children: string }) => <p className="text-caption font-bold text-secondary-label">{children}</p>

/** 女 + 子 = 好, and the story that ties them. */
function CharacterParts({ cells }: { cells: string[] }) {
  const pairs = cells.map(pair), all = pairs.filter((p) => hasHan(p.zh) && p.vi)
  // Two only: the model gave a word's characters and left the word out, so there is no sum to show (年 = 过).
  const whole = all.length > 2 ? all[0] : null, pieces = whole ? all.slice(1) : all, note = pairs.at(-1)!.vi ? '' : cells.at(-1)!
  const tile = (p: Pair, tint?: Tint) => { const r = raised(tint); return <span style={r.style} className={`${r.className} inline-block min-w-[52px] rounded-xl px-2.5 py-1.5 text-center`}>
    <span lang="zh-CN" className="block font-han text-3xl leading-tight">{p.zh}</span>
    {p.pinyin && <span className="block font-pinyin text-caption font-bold opacity-85">{p.pinyin}</span>}
    {p.vi && <span className="block max-w-24 text-caption font-bold">{p.vi}</span>}
  </span> }
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
      {pieces.map((p, i) => <span key={i} className="inline-flex items-center gap-2">{i > 0 && <Plus aria-label="+" className="size-3.5 text-tertiary-label" strokeWidth={4} />}{tile(p)}</span>)}
      {whole && <span className="inline-flex items-center gap-2"><b className="text-title3 text-tertiary-label">=</b>{tile(whole, 'blue')}</span>}
    </div>
    {note && <p className="text-callout font-semibold">{rich(note)}</p>}
  </div>
}

/** A sentence word by word: how each is read above it, what it means below. */
function Gloss({ words, onWord }: { words: Pair[]; onWord?: Open }) {
  return <div className="flex items-start gap-1.5">
    <div className="flex min-w-0 flex-1 flex-wrap items-start gap-3">{words.map((w, i) => <span key={i} className="text-center">
      {w.pinyin && <span className="block font-pinyin text-caption font-bold text-tint-text">{w.pinyin}</span>}
      <span className="block font-han text-2xl leading-tight"><Hanzi text={w.zh} onWord={onWord} /></span>
      <span className="block max-w-28 text-caption font-bold text-secondary-label">{w.vi}</span>
    </span>)}</div>
    <Listen text={words.map((w) => w.zh).join('')} size="size-8" />
  </div>
}

/** A word and those made with it, on branches from it. A tap reads one aloud. */
function Family({ root, members }: { root: Pair; members: Pair[] }) {
  const say = useSay(), blue = raised('blue')
  return <div>
    <div className="flex items-center gap-2.5">
      <span lang="zh-CN" style={blue.style} className={`${blue.className} rounded-xl px-3 py-1 font-han text-[1.625rem] leading-tight`}>{root.zh}</span>
      <span className="min-w-0 text-footnote font-bold">{root.pinyin && <span className="block font-pinyin text-tint-text">{root.pinyin}</span>}{root.vi && <span className="block text-secondary-label">{root.vi}</span>}</span>
    </div>
    {members.map((m, i) => <button key={i} type="button" onClick={() => void say(m.zh)} aria-label={`${m.zh}, ${m.pinyin}, ${m.vi}. Listen`} className="ml-[1.125rem] flex min-h-13 cursor-pointer items-center gap-2.5 text-left active:opacity-70">
      {/* The trunk, ending at the last branch. */}
      <span aria-hidden="true" className="relative w-[1.125rem] shrink-0 self-stretch"><span className={`absolute top-0 left-0 w-[3px] ${BLUE_LINE} ${i === members.length - 1 ? 'h-1/2' : 'h-full'}`} /><span className={`absolute top-1/2 left-0 h-[3px] w-full -translate-y-1/2 ${BLUE_LINE}`} /></span>
      <span lang="zh-CN" className="shrink-0 font-han text-[1.3125rem]">{m.zh}</span>
      <span className="min-w-0"><span className="block font-pinyin text-caption font-bold text-tint-text">{m.pinyin}</span><span className="block text-footnote font-bold text-secondary-label">{m.vi}</span></span>
    </button>)}
  </div>
}

/** Words from weakest to strongest, on rising steps, from calm blue up to red. */
function Scale({ steps }: { steps: Pair[] }) {
  return <div className="flex items-start gap-1.5">{steps.map((s, i) => {
    const r = raised((['blue', 'green', 'yellow', 'red'] as const)[Math.round((i * 3) / Math.max(1, steps.length - 1))])
    return <div key={i} className="min-w-0 flex-1 text-center">
      <span aria-hidden="true" className="mb-2 flex h-15 items-end"><span style={{ ...r.style, height: 14 + 46 * (i + 1) / steps.length }} className={`${r.className} w-full rounded-[9px]`} /></span>
      <span lang="zh-CN" className={hasHan(s.zh) ? 'block font-han text-xl leading-tight' : 'block text-footnote font-extrabold'}>{s.zh}</span>
      <span className="block font-pinyin text-[0.6875rem] font-bold text-tint-text">{s.pinyin}</span>
      <span className="block text-caption font-bold text-secondary-label">{s.vi}</span>
    </div>
  })}</div>
}

function Timeline({ steps }: { steps: Pair[] }) {
  return <ol>{steps.map((s, i) => <li key={i} className={`relative pl-[1.5625rem] ${i < steps.length - 1 ? 'pb-3' : ''}`}>
    {i < steps.length - 1 && <span aria-hidden="true" className={`absolute top-3 -bottom-1 left-[5px] w-[3px] ${BLUE_LINE}`} />}
    <span aria-hidden="true" className="absolute top-1 left-0 size-[13px] rounded-full bg-[#1cb0f6]" />
    {/* Its Chinese may stand either side of the "=". */}
    <p className="text-subhead font-extrabold text-tint-text">{rich(s.pinyin ? `${s.zh} (${s.pinyin})` : s.zh)}</p>
    {s.vi && <p className="text-callout font-semibold">{rich(s.vi)}</p>}
  </li>)}</ol>
}

const TONE = ['', 'text-tone1', 'text-tone2', 'text-tone3', 'text-tone4', 'text-tone5']
/** Words that sound alike, each character in its tone's colour, to be heard one after the other. */
function Sounds({ words }: { words: Pair[] }) {
  const say = useSay()
  return <div className="flex flex-wrap gap-x-2 gap-y-3">{words.map((w, i) => {
    const said = w.pinyin.split(/[\s'’]+/).flatMap(splitSyllables)
    return <button key={i} type="button" onClick={() => void say(w.zh)} aria-label={`${w.zh}, ${w.pinyin}, ${w.vi}. Listen`} className="glass flex cursor-pointer items-center gap-2 rounded-[14px] px-3 py-2">
      <span className="text-center"><span lang="zh-CN" className="block font-han text-[1.75rem] leading-tight">{[...w.zh].map((c, k) => <span key={k} className={TONE[said[k] ? getTone(said[k]) : 5]}>{c}</span>)}</span>
        <span className="block font-pinyin text-footnote font-bold">{w.pinyin}</span><span className="block text-caption font-bold text-secondary-label">{w.vi}</span></span>
      <Volume2 aria-hidden="true" className="size-[1.125rem] text-tint-text" strokeWidth={2.6} />
    </button>
  })}</div>
}

/** Words of the same meaning, or the opposite one, and how each differs. A tap says the word. */
function Related({ title, words, tint }: { title: string; words: Pair[]; tint: Tint }) {
  const say = useSay(), r = raised(tint)
  return <div className="space-y-2"><Label>{title}</Label>
    <div className="space-y-3">{words.map((w, i) => <button key={i} type="button" onClick={() => void say(w.zh)} aria-label={`${w.zh}, ${w.pinyin}, ${w.vi}. Listen`} style={r.style} className={`${r.className} flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 text-left`}>
      <span lang="zh-CN" className="shrink-0 font-han text-[1.625rem]">{w.zh}</span>
      <span className="min-w-0 flex-1"><span className="block font-pinyin text-footnote font-bold text-tint-text">{w.pinyin}</span><span className="block text-subhead font-semibold">{w.vi.replaceAll('**', '')}</span></span>
      <Volume2 aria-hidden="true" className={`size-[1.125rem] shrink-0 ${DEEP[tint]}`} strokeWidth={2.6} />
    </button>)}</div>
  </div>
}

/** Small flashcards: the character, turned over to how it's read and what it means. */
function FlipCards({ cards }: { cards: Pair[] }) {
  const [turned, setTurned] = useState<ReadonlySet<number>>(new Set())
  const face = 'col-start-1 row-start-1 grid min-h-20 place-content-center rounded-[14px] p-1.5 text-center [backface-visibility:hidden]'
  return <div className="space-y-2"><Label>Chạm để lật thẻ</Label>
    {/* Four as two and two, not three and one. */}
    <div className={`grid gap-x-2 gap-y-3 ${cards.length % 3 === 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>{cards.map((c, i) => {
      const back = turned.has(i), r = raised((['red', 'yellow', 'green', 'blue'] as const)[i % 4])
      return <button key={i} type="button" onClick={() => setTurned((t) => { const n = new Set(t); if (!n.delete(i)) n.add(i); return n })} aria-label={back ? `${c.zh}, ${c.pinyin}, ${c.vi}` : c.zh}
        className={`grid cursor-pointer transition-transform duration-500 [transform-style:preserve-3d] ${back ? '[transform:perspective(600px)_rotateY(180deg)]' : '[transform:perspective(600px)_rotateY(0deg)]'}`}>
        <span lang="zh-CN" style={r.style} className={`${r.className} ${face} font-han text-[1.75rem]`}>{c.zh}</span>
        <span className={`glass ${face} [transform:rotateY(180deg)]`}><span className="font-pinyin text-footnote font-bold text-tint-text">{c.pinyin}</span><span className="text-caption font-bold">{c.vi}</span></span>
      </button>
    })}</div>
  </div>
}

/** A question with answers to choose from; the right one is starred. What was picked shows right or wrong, then why. */
function Choice({ cells }: { cells: string[] }) {
  const [picked, setPicked] = useState<number | null>(null)
  return <Panel tint="blue" className="space-y-3">
    <p className="text-body font-bold">{rich(cells[0])}</p>
    {cells.slice(1, -1).map((o, i) => {
      const right = o.includes('*'), text = o.replaceAll('*', '').trim()
      const r = raised(picked === null ? undefined : right ? 'green' : picked === i ? 'red' : undefined), marked = picked !== null && (right || picked === i)
      return <button key={i} type="button" disabled={picked !== null} onClick={() => setPicked(i)} style={r.style}
        className={`${r.className} flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[14px] px-3.5 py-2 text-left disabled:cursor-default`}>
        <span lang={hasHan(text) ? 'zh-CN' : undefined} className={`min-w-0 flex-1 ${hasHan(text) ? 'font-han text-xl' : 'text-callout font-bold'}`}>{text}</span>
        {marked && (right ? <Check aria-label="Right" className="size-5 text-success" strokeWidth={4} /> : <X aria-label="Wrong" className="size-5 text-danger" strokeWidth={4} />)}
      </button>
    })}
    <div aria-live="polite" className="empty:-mt-3">{picked !== null && <p className="text-callout font-semibold">{rich(cells.at(-1)!)}</p>}</div>
  </Panel>
}

/**
 * A sentence to put together from its words, shuffled.
 * shortcut: one order counts (昨天我… for 我昨天… doesn't), so another is called different, not wrong; take several from the model if that bothers.
 */
function PutInOrder({ meaning, words }: { meaning: string; words: string[] }) {
  // Never handed over already in order.
  const [shuffled] = useState(() => { const s = shuffle(words.map((_, i) => i)); return s.every((k, i) => words[k] === words[i]) ? s.reverse() : s })
  const [placed, setPlaced] = useState<number[]>([])
  const full = placed.length === words.length, right = full && placed.every((k, i) => words[k] === words[i])
  const key = (i: number, tint: Tint | undefined, tap: () => void) => { const r = raised(tint); return <button key={i} type="button" disabled={right} onClick={tap} style={r.style} lang="zh-CN" className={`${r.className} min-h-10 cursor-pointer rounded-xl px-3 font-han text-xl disabled:cursor-default`}>{words[i]}</button> }
  return <Panel tint="blue" className="space-y-3">
    <div><Label>Xếp thành câu</Label><p className="text-body font-bold">{rich(meaning)}</p></div>
    <div className="flex min-h-[3.25rem] flex-wrap content-start gap-x-1.5 gap-y-2.5 border-b-2 border-separator pb-2.5">
      {placed.length ? placed.map((i) => key(i, full ? (right ? 'green' : 'red') : 'blue', () => setPlaced((p) => p.filter((x) => x !== i)))) : <span aria-hidden="true" className="pt-1.5 font-han text-xl text-tertiary-label">…</span>}
    </div>
    <div aria-live="polite">{!full ? <div className="flex flex-wrap gap-x-1.5 gap-y-2.5 pb-1">{shuffled.filter((i) => !placed.includes(i)).map((i) => key(i, undefined, () => setPlaced((p) => [...p, i])))}</div>
      : right ? <div className="flex items-center justify-between"><p className="text-callout font-extrabold text-success-text">Chính xác!</p><Listen text={words.join('')} size="size-8" /></div>
      : <p className="text-callout font-bold text-secondary-label">Chưa giống câu mẫu. Chạm vào một từ để lấy ra.</p>}</div>
  </Panel>
}

function AnswerBlock({ block, cells, onWord }: { block: BlockKind; cells: string[]; onWord?: Open }) {
  const pairs = cells.map(pair)
  switch (block) {
    case 'key': return <Panel tint="green" className="flex items-start gap-2.5"><AppIcon name="noteKey" className="size-[1.875rem]" /><div className="min-w-0 flex-1"><Label>Điểm cần nhớ</Label><p className="text-body font-extrabold">{cells.join(' ').replaceAll('**', '')}</p></div></Panel>
    case 'parts': return <CharacterParts cells={cells} />
    case 'gloss': return <Gloss words={pairs} onWord={onWord} />
    case 'family': return <Family root={pairs[0]} members={pairs.slice(1)} />
    case 'same': return <Related title="Đồng nghĩa" words={pairs} tint="green" />
    case 'opposite': return <Related title="Trái nghĩa" words={pairs} tint="red" />
    case 'scale': return <Scale steps={pairs} />
    case 'time': return <Timeline steps={pairs} />
    case 'sound': return <Sounds words={pairs} />
    case 'cards': return <FlipCards cards={pairs} />
    case 'pick': return <Choice cells={cells} />
    case 'order': return <PutInOrder meaning={cells[0]} words={cells.slice(1)} />
  }
}

const SPEAKERS: { tint: Tint; name: string }[] = [{ tint: 'blue', name: 'text-tone4' }, { tint: 'green', name: 'text-tone3' }, { tint: 'yellow', name: 'text-tone2' }, { tint: 'red', name: 'text-tone1' }]
/**
 * A passage to read, a sentence a row, or a dialogue, each speaker in a colour. Pinyin and the translation show or hide
 * (kept), so the learner can read the characters first; a sentence is heard on a tap, the whole text from the top button.
 */
function Reading({ lines, onWord }: { lines: Example[]; onWord?: Open }) {
  const say = useSay()
  const [pinyin, setPinyin] = useKept('reading-pinyin', true), [vi, setVi] = useKept('reading-vi', false)
  const [heard, setHeard] = useState<number | null>(null), [all, setAll] = useState(false)
  const run = useRef(0)
  const stop = () => { run.current++; speechSynthesis?.cancel(); setHeard(null); setAll(false) }
  const play = async (from: number, to: number) => {
    const mine = ++run.current
    setAll(to > from + 1)
    for (let i = from; i < to; i++) { if (run.current !== mine) return; setHeard(i); await say(lines[i].hanzi) }
    if (run.current === mine) { setHeard(null); setAll(false) }
  }
  const speakers = [...new Set(lines.flatMap((l) => l.speaker ?? []))]
  const toggle = (name: string, on: boolean, flip: () => void, icons: [IconName, IconName]) => <button type="button" onClick={flip} aria-pressed={on}
    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] px-2.5 text-footnote font-extrabold ${on ? 'border-transparent bg-[color-mix(in_srgb,#1cb0f6_18%,transparent)] text-tint-text' : 'border-separator text-secondary-label'}`}><OnOffIcon icons={icons} on={on} className="size-[1.125rem]" />{name}</button>
  return <div>
    <div className="flex flex-wrap items-center gap-2 pb-2">
      {toggle('Pinyin', pinyin, () => setPinyin(!pinyin), ['eye', 'eyeOff'])}{toggle('Dịch', vi, () => setVi(!vi), ['translate', 'translateOff'])}
      <button type="button" onClick={() => (all ? stop() : void play(0, lines.length))} className="ml-auto inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#1cb0f6] px-3 text-subhead font-extrabold text-white active:scale-95">
        {all ? <Square aria-hidden="true" className="size-3 fill-current" /> : <Play aria-hidden="true" className="size-3.5 fill-current" />}{all ? 'Stop' : 'Listen'}</button>
    </div>
    {/* Its length, characters only: with pinyin and meaning between the lines, it can't be judged by eye. */}
    {lines.length > 1 && <p className="px-2 pb-1 text-caption font-bold text-secondary-label">{hanCount(lines.map((l) => l.hanzi).join(''))} chữ Hán</p>}
    {lines.map((l, i) => {
      const who = l.speaker ? speakers.indexOf(l.speaker) : -1, s = SPEAKERS[who % 4], r = who < 0 ? null : raised(s.tint), lit = heard === i
      // Not a button: the course words inside are. The speaker beside it is the keyboard's way in.
      return <div key={i} className={`flex ${who % 2 === 1 ? 'justify-end' : ''} ${who < 0 ? '' : 'pb-3'}`}>
        <div onClick={() => (lit ? stop() : void play(i, i + 1))} style={r?.style}
          className={`flex max-w-full cursor-pointer items-start gap-1 ${r ? `${r.className} rounded-[14px] px-2.5 py-1.5` : 'w-full rounded-xl px-2 py-1.5'} ${lit ? 'bg-[color-mix(in_srgb,#1cb0f6_18%,var(--card-fill))]!' : ''}`}>
          <div className="min-w-0 flex-1">
            {l.speaker && <p lang="zh-CN" className={`text-caption font-extrabold ${s.name}`}>{l.speaker}</p>}
            <p className="font-han text-[1.3125rem] leading-snug"><Hanzi text={l.hanzi} onWord={onWord} /></p>
            <Unfold show={pinyin} className="font-pinyin font-bold text-tint-text">{l.pinyin}</Unfold>
            {l.vi && <Unfold show={vi} className="font-semibold text-secondary-label">{l.vi}</Unfold>}
          </div>
          <Listen text={l.hanzi} size="size-7" className={r ? DEEP[s.tint] : 'text-[#1cb0f6]'} />
        </div>
      </div>
    })}
  </div>
}

/** What a sentence leads to follows it closely; the next sentence starts a new paragraph. */
function gap(before: Part, part: Part): string {
  if (part.kind === 'title') return 'mt-6'
  if (before.kind === 'title' || before.kind === 'text' || (before.kind === 'card' && part.kind === 'card') || (before.kind === 'formula' && (part.kind === 'formula' || part.kind === 'card'))
    || (before.kind === 'block' && before.block === 'same' && part.kind === 'block' && part.block === 'opposite')) return 'mt-3'
  return 'mt-5'
}

export function AnswerParts({ parts, onWord }: { parts: Part[]; onWord?: Open }) {
  return <div className="min-w-0 text-body font-medium text-label [overflow-wrap:anywhere]">{parts.map((p, i) => <div key={i} className={i ? gap(parts[i - 1], p) : ''}>{
    p.kind === 'text' ? <p className="leading-relaxed whitespace-pre-wrap">{rich(p.text)}</p>
    : p.kind === 'title' ? <h3 className="font-display text-[1.1875rem] font-black">{p.text}</h3>
    : p.kind === 'card' ? <Sentence ex={p.ex} onWord={onWord} />
    : p.kind === 'reading' ? <Reading lines={p.lines} onWord={onWord} />
    : p.kind === 'words' ? <Words words={p.words} onWord={onWord} />
    : p.kind === 'list' ? <ul className="space-y-2">{p.items.map((it, k) => <li key={k} className="flex items-start gap-2.5">
      {it.number !== undefined ? <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#1cb0f6] text-footnote font-extrabold tabular-nums text-white">{it.number}</span> : <span aria-hidden="true" className="mt-2 size-[7px] shrink-0 rounded-full bg-[#1cb0f6]" />}
      <span className="min-w-0 flex-1">{rich(it.text)}</span></li>)}</ul>
    : p.kind === 'table' ? <Table rows={p.rows} />
    : p.kind === 'formula' ? <Formula parts={p.parts} />
    : p.kind === 'checks' ? <Checks checks={p.checks} />
    : p.kind === 'callout' ? <Callout icon={p.icon} text={p.text} />
    : p.kind === 'quiz' ? <Quiz question={p.question} answer={p.answer} />
    : p.kind === 'block' ? <AnswerBlock block={p.block} cells={p.cells} onWord={onWord} />
    // A piece still being written: it shows once whole.
    : <p aria-label="Writing" className="animate-pulse text-secondary-label">…</p>
  }</div>)}</div>
}
