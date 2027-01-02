import { useMediaQuery } from '@/lib/useMediaQuery'
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Mark } from '@/components/ui/GlyphIcons'
import { speak } from '@/lib/speech'
import { db } from '@/lib/db'
import { getScheduler } from '@/lib/srs'
import { explain, getLimit, getModel, keptAnswer, ready, usage, useGemini, type Answer, type Compare } from '@/lib/gemini'
import { chatParts } from '@/lib/chatParts'
import { AnswerParts, Listen } from '@/components/chat/AnswerParts'
import { AIPicker } from '@/components/chat/AIPicker'
import { useWordPopup } from '@/components/chat/WordPopup'
import { Sheet } from '@/components/ui/Sheet'
import { Baobao } from '@/components/mascot/Baobao'
import { useStudyData } from '@/lib/useStudyData'
import { WORDS } from '@/data/course'
import { useSettings } from '@/store/settings'
import { Segmented } from '@/components/ui/Segmented'
import { LearnedCheck } from '@/components/ui/LearnedCheck'
import { AppIcon } from '@/components/ui/AppIcon'
import { SaveMenu } from '@/components/saved/Collections'
import { strokesOf } from './ColoredHanzi'
import { StrokeWriter } from './StrokeWriter'
import { WritingPad } from './WritingPad'
import { useKept } from '@/lib/useKept'

const HAN = /\p{Script=Han}/u
const DAY = 86_400_000

const Heading = ({ children }: { children: string }) => <h4 className="pt-1 text-footnote font-black tracking-wide text-secondary-label uppercase">{children}</h4>

interface Asked { id: string; hanzi: string; pinyin: string; meaning: string }

/** The word's AI explanation, as iOS WordAI: asked for on request, kept per word. `auto` asks at once when nothing is kept. */
function WordAI({ word, auto = false }: { word: Asked; auto?: boolean }) {
  useGemini()
  const [answer, setAnswer] = useState<Answer | null>(() => keptAnswer(word.id))
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const { show, popup } = useWordPopup()
  const ask = async () => {
    const before = answer
    setAsking(true); setError('')
    try { setAnswer(await explain(word, WORDS.get(word.id)?.lesson.book, setAnswer)) } catch (e) { setAnswer(before); setError(e instanceof Error ? e.message : String(e)) }
    setAsking(false)
  }
  const begun = useRef(false)
  useEffect(() => {
    if (!auto || begun.current || answer || !ready()) return
    begun.current = true
    void ask()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const limit = ready() ? getLimit(getModel()) : undefined, used = limit ? usage(1)[getModel()]?.requests ?? 0 : 0
  const compare = (title: string, items: Compare[]) => <div className="space-y-2.5"><Heading>{title}</Heading>
    {items.map((c, i) => <div key={i} className="space-y-1 rounded-[14px] bg-fill p-3">
      <div className="flex items-center gap-2">
        <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
          <span lang="zh-CN" className="font-han text-[22px]">{c.hanzi}</span>
          <span className="font-pinyin text-subhead font-bold text-tint-text">{c.pinyin}</span>
          <span className="text-subhead font-semibold text-secondary-label">{c.vi}</span>
        </p>
        <Listen text={c.hanzi} size="size-[34px]" />
      </div>
      <p className="text-subhead font-semibold">{c.difference}</p>
    </div>)}
  </div>
  return <section className="space-y-3">
    <div className="flex h-6 items-center justify-between">
      <h3 className="flex items-center gap-1.5 text-headline font-black"><AppIcon name="ai" className="size-6" />Ask AI</h3>
      {answer && !asking && ready() && <button type="button" onClick={() => void ask()} aria-label="Ask Again" title="Ask Again" className="glass relative -top-1 grid h-9 w-14 cursor-pointer place-items-center rounded-full!"><AppIcon name="sync" className="size-6" /></button>}
    </div>
    {ready() && <div className="flex"><AIPicker /></div>}
    <div className="glass mb-1 space-y-3.5 rounded-card! p-[18px]">
      {asking && <div className="flex justify-center"><Baobao mood="thinking" className="size-10 animate-pulse" /></div>}
      {answer ? <div className={`space-y-3.5 transition-opacity ${asking && !answer.text ? 'opacity-50' : ''}`}>
        {answer.text ? <AnswerParts parts={chatParts(answer.text, asking)} onWord={show} />
        // One kept from before answers were written in blocks.
        : <>
        <p className="text-body font-semibold">{answer.meaning}</p>
        {answer.hanviet && <p className="flex items-baseline gap-2"><span className="text-footnote font-bold text-secondary-label">Hán Việt</span><span className="text-body font-black">{answer.hanviet}</span></p>}
        {answer.examples?.map((e, i) => <div key={i} className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-0.5">
            <p lang="zh-CN" className="font-han text-[22px]">{e.hanzi}</p>
            <p className="font-pinyin text-subhead font-bold text-tint-text">{e.pinyin}</p>
            <p className="text-subhead font-semibold text-secondary-label">{e.vi}</p>
          </div>
          <Listen text={e.hanzi} size="size-10" />
        </div>)}
        {!!answer.similar?.length && compare('Similar Words', answer.similar)}
        {!!answer.lookalike?.length && compare('Look-Alikes', answer.lookalike)}
        {answer.tip && <div className="space-y-1"><Heading>Memory Trick</Heading><p className="text-callout font-semibold">💡 {answer.tip}</p></div>}
        {!asking && ready() && <p className="text-caption font-semibold text-secondary-label">Ask again for a fuller answer, with more examples and exercises.</p>}
        </>}
        <p className="text-caption font-semibold text-secondary-label">{[answer.model, answer.date && new Date(answer.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join(' · ')}</p>
      </div>
        : !ready() ? <p className="text-callout font-semibold text-secondary-label">Add a free Gemini key in Settings › AI to get an explanation, example sentences and a memory tip for this word.</p>
        : !asking && <button type="button" onClick={() => void ask()} className="chunky cta flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl"><AppIcon name="aiGlyph" className="size-6" />Explain This Word</button>}
      {error && <p role="alert" className="text-footnote font-semibold text-danger">{error}</p>}
      {limit && <p className={`text-caption font-semibold tabular-nums ${used >= limit.perDay ? 'text-danger-text' : 'text-secondary-label'}`}>{used} / {limit.perDay.toLocaleString()} free requests today</p>}
    </div>
    {popup}
  </section>
}

/** The word explained by AI in its own sheet, from Review's card (iOS AISheet). */
export function WordAISheet({ word, open, onClose }: { word: Asked; open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} label={`${word.hanzi}, explained by AI`} tall>
    <div className="space-y-5">
      <div className="sticky top-0 z-20 -mx-4 -mt-6 -mb-2 grid grid-cols-[2.75rem_1fr_2.75rem] items-center bg-linear-to-b from-paper from-65% to-transparent px-4 pt-5 pb-4 sm:-mx-5 sm:-mt-7 sm:px-5">
        <p className="col-start-2 text-center text-headline font-black">AI</p>
        <button type="button" onClick={onClose} aria-label="Close" className="glass relative grid size-11 cursor-pointer place-items-center rounded-full transition-transform active:scale-90"><AppIcon name="close" className="size-6" /></button>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span lang="zh-CN" className="font-han text-5xl leading-none">{word.hanzi}</span>
        <span className="min-w-0 space-y-0.5">
          <span className="block font-pinyin text-title3 font-black text-tint-text">{word.pinyin}</span>
          <span className="block text-subhead font-semibold text-secondary-label">{word.meaning}</span>
        </span>
      </div>
      <WordAI word={word} auto />
    </div>
  </Sheet>
}

const pct = (x: number) => `${Math.round(x * 100)}%`
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const time = (d: unknown) => new Date(d as string).getTime()

/**
 * Recall over time, as iOS WordMemory: from the first kept review to now (each review lifts it back to 100%), then on
 * as if never reviewed again. A log keeps the stability the card had before it, so the next log (or the card) has the one after.
 */
export function memoryLine(reviews: { at: number; before: number }[], after: number, start: { at: number; stability: number } | null, now: number) {
  const f = getScheduler()
  const segs = [...(start ? [start] : []), ...reviews.map((r, i) => ({ at: r.at, stability: i + 1 < reviews.length ? reviews[i + 1].before : after }))]
  if (!segs.length || segs[0].at >= now) return []
  const from = segs[0].at
  const times = [...Array.from({ length: 61 }, (_, i) => from + ((now - from) * i) / 60), ...reviews.flatMap((r) => [r.at - 1, r.at])].filter((t) => t >= from && t <= now).sort((a, b) => a - b)
  return times.map((t) => { const s = segs.filter((g) => g.at <= t).at(-1)!; return { t, r: f.forgetting_curve(Math.max(0, (t - s.at) / DAY), s.stability) } })
}

if (import.meta.env.DEV) {
  const now = 10 * DAY, line = memoryLine([{ at: 0, before: 0 }, { at: 5 * DAY, before: 3 }], 9, null, now)
  const i = line.findIndex((p) => p.t === 5 * DAY)
  console.assert(line[i - 1].r < 0.97 && line[i].r === 1 && line.at(-1)!.t === now, 'memoryLine: a review lifts recall back to 100%', line)
}

/** One word's memory, as iOS WordMemory. Hidden for words not being learned. */
function WordMemory({ wordId }: { wordId: string }) {
  const id = `flash:${wordId}`, wide = useMediaQuery('(min-width: 640px)')
  const data = useLiveQuery(async () => ({ card: await db.cards.get(id), logs: await db.reviews.where('cardId').equals(id).toArray(), archive: await db.archive.get(id) }), [id])
  if (!data?.card) return null
  const { card, archive } = data
  const logs = data.logs.map((l) => ({ at: time(l.review), before: Number(l.stability) || 0, rating: l.rating })).sort((a, b) => a.at - b.at)
  const note = (t: string) => <p className="text-callout font-semibold text-secondary-label">{t}</p>
  let body
  if (card.state === 0) body = note('Not reviewed yet. Its memory curve starts with the first review.')
  else if (card.state === 1) body = note('Still learning. Its memory curve shows once the first short steps are done.')
  else {
    const now = Date.now(), last = time(card.last_review), due = time(card.due), f = getScheduler()
    const past = memoryLine(logs, card.stability, archive ? { at: time(archive.last_review), stability: archive.stability } : null, now)
    const start = past[0]?.t ?? now, span = Math.max(14 * DAY, 2 * (due - now), now - start)
    const ahead = Array.from({ length: 61 }, (_, i) => { const t = now + (span * i) / 60; return { t, r: f.forgetting_curve(Math.max(0, (t - last) / DAY), card.stability) } })
    const end = ahead.at(-1)!.t, low = Math.min(...[...past, ...ahead].map((p) => p.r)) - 0.03
    const W = wide ? 600 : 340, H = 180, L = 44, B = 22
    const x = (t: number) => L + 6 + ((t - start) / (end - start)) * (W - L - 12), y = (r: number) => 6 + ((1 - r) / (1 - low)) * (H - B - 12)
    const ys = [0, 1, 2, 3].map((k) => 1 - ((1 - low) * k) / 3)
    const days = now - start > 0.25 * (end - start) ? [start, now, end] : [now, end]
    const nextIn = due <= now ? 'Now' : Math.round((due - now) / DAY) < 1 ? new Date(due).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : Math.round((due - now) / DAY) === 1 ? 'Tomorrow' : `In ${Math.round((due - now) / DAY)} days`
    const Row = ({ dot, label, value }: { dot: string; label: string; value: string }) => <div className="flex items-center gap-2.5 text-callout font-semibold">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: dot }} /><span className="min-w-0 flex-1">{label}</span><span className="tabular-nums text-secondary-label">{value}</span></div>
    body = <>
      <svg role="img" aria-label={`Memory of this word: ${pct(ahead[0].r)} now, ${pct(ahead.at(-1)!.r)} by ${day(end)} without review`} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible">
        {ys.map((v) => <g key={v}><line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--color-fill)" strokeWidth="1.5" />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-secondary-label text-[11px] font-bold">{pct(v)}</text></g>)}
        {days.map((t) => <text key={t} x={x(t)} y={H - 4} textAnchor={t === end ? 'end' : t === start || days.length === 2 ? 'start' : 'middle'} className="fill-secondary-label text-[11px] font-bold">{t === now ? 'Now' : day(t)}</text>)}
        {due > now && <line x1={x(due)} x2={x(due)} y1={6} y2={H - B} stroke="var(--color-tertiary-label)" strokeWidth="2" strokeDasharray="4 5" />}
        <line x1={x(now)} x2={x(now)} y1={6} y2={H - B} stroke="var(--color-fill)" strokeWidth="1.5" />
        <polyline fill="none" stroke="#1cb0f6" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={past.map((p) => `${x(p.t)},${y(p.r)}`).join(' ')} />
        <polyline fill="none" stroke="#1cb0f6" strokeOpacity="0.6" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 5" points={ahead.map((p) => `${x(p.t)},${y(p.r)}`).join(' ')} />
        {logs.filter((l) => l.at >= start).map((l) => <circle key={l.at} cx={x(l.at)} cy={y(1)} r="3.5" fill="#1cb0f6" />)}
        <circle cx={x(now)} cy={y(ahead[0].r)} r="5" fill="#1cb0f6" />
      </svg>
      <div className="space-y-2.5">
        <Row dot="#1cb0f6" label="Remembered now" value={pct(ahead[0].r)} />
        <Row dot="rgb(28 176 246 / 0.4)" label={`By ${day(end)} without review`} value={pct(ahead.at(-1)!.r)} />
        <Row dot="var(--color-tertiary-label)" label="Next review" value={nextIn} />
      </div>
    </>
  }
  return <section className="space-y-3">
    <h3 className="flex items-center gap-1.5 text-headline font-black"><AppIcon name="brain" className="size-6" />Memory</h3>
    <div className="glass mb-1 space-y-4 rounded-card! p-[18px]">{body}</div>
  </section>
}

/** One small frame of the stroke sequence: strokes written so far in the label colour, the current one orange, the rest faint. */
function StrokeFrame({ strokes, step }: { strokes: string[]; step: number }) {
  return <li>
    <svg viewBox="0 0 1024 1024" className="glass block aspect-square w-full rounded-2xl! p-1 sm:w-[54px]" role="img" aria-label={`Stroke ${step + 1}`}>
      <g stroke="var(--color-separator)" strokeWidth="6" strokeDasharray="28 24" aria-hidden="true">
        <line x1="512" y1="0" x2="512" y2="1024" /><line x1="0" y1="512" x2="1024" y2="512" />
      </g>
      <g transform="translate(0, 900) scale(1, -1)">
        {strokes.map((d, i) => <path key={i} d={d} fill={i < step ? 'var(--color-label)' : i === step ? '#ff9600' : 'var(--color-separator)'} />)}
      </g>
    </svg>
  </li>
}

/** Stroke-by-stroke frames for one character. */
function StrokeSequence({ char, hidden, onHide }: { char: string; /** Given while writing: whether the frames are hidden. */ hidden?: boolean; onHide: (hidden: boolean) => void }) {
  const [strokes, setStrokes] = useState<string[] | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    setStrokes(undefined)
    strokesOf(char).then((s) => { if (live) setStrokes(s) })
    return () => { live = false }
  }, [char])
  if (strokes === null) return <p className="text-sm text-secondary-label">No stroke order data for this character yet.</p>
  return <section aria-label={`Stroke order of ${char}`}>
    <h3 className="flex items-center gap-1.5 text-headline font-black"><AppIcon name="brush" className="size-6" />Stroke order{strokes ? <span className="text-subhead font-semibold text-secondary-label"> · {strokes.length} stroke{strokes.length === 1 ? '' : 's'}</span> : null}
      {hidden !== undefined && <button type="button" aria-pressed={!hidden} aria-label="Show stroke order" title={hidden ? 'Show' : 'Hide'} onClick={() => onHide(!hidden)} className="-my-1.5 ml-auto grid size-9 cursor-pointer place-items-center active:scale-90"><AppIcon name={hidden ? 'eyeOff' : 'eye'} className="size-6" /></button>}</h3>
    {/* Six to a row on a phone, as iOS. Same height before and after the data arrives, so nothing below moves. */}
    <ol className={`mt-3 grid-cols-6 gap-x-2 gap-y-3 pb-1 sm:flex-wrap sm:gap-x-2.5 sm:gap-y-3.5 ${hidden ? 'hidden' : 'grid sm:flex'}`}>
      {strokes ? strokes.map((_, i) => <StrokeFrame key={i} strokes={strokes} step={i} />)
        : Array.from({ length: 6 }, (_, i) => <li key={i} className="skeleton aspect-square w-full rounded-2xl sm:w-[54px]" />)}
    </ol>
  </section>
}

/** A course word's learned circle, on its own: it reads and changes the word's progress (iOS WordLearned). */
function WordLearned({ wordId }: { wordId: string }) {
  const { lessonState } = useStudyData()
  const learned = !!lessonState.get(wordId)?.done.vocab
  return <LearnedCheck learned={learned} onToggle={() => void db.lessonState.put({ lessonId: wordId, done: learned ? {} : { vocab: Date.now() } })} />
}

/**
 * How to write a word, as iOS WordSheet: the word with its reading (and, for a course word, save and the learned circle),
 * its strokes drawn in order, listen and copy, the stroke sequence, and the word's characters to pick along the bottom.
 */
export function StrokeOrderGuide({ hanzi, pinyin, meaning, wordId, ai = true, onBack, onClose }: { hanzi: string; pinyin?: string; meaning?: string; wordId?: string; ai?: boolean; /** Opened from a page of the same sheet. */ onBack?: () => void; onClose?: () => void }) {
  const head = hanzi.split(/[（(]/)[0]
  const chars = [...head].filter((c) => HAN.test(c))
  const rate = useSettings((s) => s.speechRate)
  const [index, setIndex] = useState(0)
  // Watch the strokes drawn, or write the character in the same square. Every word opens on Watch.
  const [writing, setWriting] = useState(false), [trace, setTrace] = useKept('traceHanzi', true)
  // While writing, the frames below can be hidden so they don't give the strokes away. For this sheet only.
  const [orderHidden, setOrderHidden] = useState(false)
  const [copied, setCopied] = useState(false)
  const char = chars[Math.min(index, chars.length - 1)]
  // Radicals and proper nouns aren't words in the course, so they can't be saved or learned.
  const course = !!wordId && WORDS.has(wordId)
  const round = 'glass grid size-11 cursor-pointer place-items-center rounded-full transition-transform active:scale-90'
  // Gaps: 20 between parts, 12 under a heading, 14 around the square; `mb-1` counts a card's lower edge, which takes no room of its own.
  // The sheet's full height, so the character picker along the bottom stays put whatever is above it.
  return <div className={`flex flex-col gap-5 ${chars.length > 1 ? 'min-h-[calc(var(--sheet-h)-2.5rem-env(safe-area-inset-bottom))] sm:min-h-[calc(var(--sheet-h)-3rem-env(safe-area-inset-bottom))]' : ''}`}>
    {/* The bar stays while the rest scrolls under it and fades out, as iOS's. */}
    <div className="sticky top-0 z-20 -mx-4 -mt-6 -mb-2 grid grid-cols-[2.75rem_1fr_2.75rem] items-center bg-linear-to-b from-paper from-65% to-transparent px-4 pt-5 pb-4 sm:-mx-5 sm:-mt-7 sm:px-5">
      <span>{onBack ? <button type="button" onClick={onBack} aria-label="Back" className={round}><AppIcon name="back" className="size-6" /></button> : course && <SaveMenu wordId={wordId!} hanzi={hanzi} glass />}</span>
      <p className="text-center text-headline font-black">How to write</p>
      {onClose && <button type="button" onClick={onClose} aria-label="Close" className={round}><AppIcon name="close" className="size-6" /></button>}
    </div>
    <div className="flex items-center gap-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
        <span lang="zh-CN" className={`font-han leading-none ${chars.length > 2 ? 'text-5xl' : 'text-[64px]'}`}>{hanzi}</span>
        <span className="min-w-0 space-y-0.5">
          {pinyin && <span className="block font-pinyin text-title2 font-black text-tint-text">{pinyin}</span>}
          {meaning && <span className="block text-subhead font-semibold text-secondary-label">{meaning}</span>}
        </span>
      </div>
      {course && <WordLearned wordId={wordId!} />}
    </div>

    {!char ? <p className="text-sm text-secondary-label">This word has no Chinese characters to practise writing.</p> : <>
      <div className="flex flex-col items-center gap-3.5">
        <Segmented label="Watch or write" fill value={writing ? 'write' : 'watch'} onChange={(v) => setWriting(v === 'write')} className="w-[220px]" options={[
          { value: 'watch', label: <span className="flex items-center justify-center gap-1.5"><Mark name="eye" className="size-4.5" />Watch</span> },
          { value: 'write', label: <span className="flex items-center justify-center gap-1.5"><Mark name="pencil" className="size-4.5" />Write</span> },
        ]} />
        <div className="glass mb-1 w-full max-w-[162px] rounded-[28px]! p-1.5 md:max-w-[252px]">
          {writing ? <WritingPad key={char} char={char} trace={trace} onTrace={setTrace} /> : <StrokeWriter key={char} char={char} />}</div>
        <div className="mb-1 flex gap-3">
          <button type="button" onClick={() => void speak(hanzi, rate)} aria-label={`Listen to ${hanzi}`} style={{ '--face': '#1cb0f6', '--edge': '#1899d6' } as React.CSSProperties}
            className="chunky grid size-12 cursor-pointer place-items-center rounded-2xl text-white"><Mark name="speaker" className="size-[1.6875rem]" /></button>
          <button type="button" onClick={() => { void navigator.clipboard?.writeText(hanzi); setCopied(true); setTimeout(() => setCopied(false), 1200) }} aria-label={copied ? 'Copied' : `Copy ${hanzi}`}
            style={{ '--face': '#ce82ff', '--edge': '#a568cc' } as React.CSSProperties} className="chunky grid size-12 cursor-pointer place-items-center rounded-2xl text-white">
            {copied ? <Mark name="tick" className="size-6" /> : <Mark name="copy" className="size-[1.6875rem]" />}</button>
        </div>
      </div>
      <StrokeSequence char={char} hidden={writing ? orderHidden : undefined} onHide={setOrderHidden} />
    </>}
    {ai && <WordAI word={{ id: wordId ?? hanzi, hanzi, pinyin: pinyin ?? '', meaning: meaning ?? '' }} />}
    {course && <WordMemory wordId={wordId!} />}
    {/* The word's characters along the bottom, as iOS. */}
    {char && chars.length > 1 && <div className="pointer-events-none sticky bottom-0 z-10 -mx-4 mt-auto -mb-[calc(1rem+env(safe-area-inset-bottom))] flex justify-center pt-6 pb-[max(1rem,calc(env(safe-area-inset-bottom)-0.75rem))] *:last:pointer-events-auto sm:-mx-5 sm:-mb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        {/* What scrolls behind blurs a little and stays in sight, as iOS's scroll edge. */}
        <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-paper/80 to-paper/40 backdrop-blur-[2px] [mask-image:linear-gradient(transparent,#000_45%)]" />
        <Segmented label="Pick a character" value={String(index)} onChange={(v) => setIndex(Number(v))} className="relative bg-paper!"
          options={chars.map((c, i) => ({ value: String(i), label: <span lang="zh-CN" className="px-3 font-han text-2xl">{c}</span> }))} />
      </div>}
  </div>
}
