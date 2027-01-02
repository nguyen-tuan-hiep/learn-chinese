import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { db } from '@/lib/db'
import { useStudyData } from '@/lib/useStudyData'
import { useStudyTimer } from '@/lib/useStudyTimer'
import { printWorksheet } from '@/lib/worksheet'
import { speak } from '@/lib/speech'
import { playSfx, prepareSfx } from '@/lib/sfx'
import { AIPicker } from '@/components/chat/AIPicker'
import { keptPassage, passage as writePassage, ready, useGemini, type Line, type Passage } from '@/lib/gemini'
import { ButtonLink, Card } from '@/components/ui/Button'
import { AppIcon, OnOffIcon } from '@/components/ui/AppIcon'
import { Mark } from '@/components/ui/GlyphIcons'
import { Segmented } from '@/components/ui/Segmented'
import { Unfold } from '@/components/ui/Disclosure'
import { EASE, fromSide } from '@/components/ui/motion'
import { askFirst } from '@/components/ui/Confirm'
import { Sheet } from '@/components/ui/Sheet'
import { LearnedCheck } from '@/components/ui/LearnedCheck'
import { BackBar } from '@/components/ui/BackBar'
import { Baobao } from '@/components/mascot/Baobao'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import { cheer } from '@/store/mascot'
import { useSettings } from '@/store/settings'
import { StrokeOrderGuide } from '@/components/hanzi/StrokeOrder'
import { LessonCelebration } from '@/components/mascot/LessonCelebration'
import { LessonSkeleton } from '@/components/lesson/LessonSkeleton'
import { Block } from '@/components/ui/Skeleton'
import { findCourseLesson, followingLesson, LESSONS } from '@/data/course'
import type { CourseLesson, Word } from '@/data/types'

// Apart, so the word list doesn't wait for the grammar's texts.
const LessonGrammar = lazy(() => import('@/components/lesson/LessonGrammar').then((m) => ({ default: m.LessonGrammar })))

type Tab = 'words' | 'grammar'
type Filter = 'all' | 'toLearn' | 'learned'
export const TONE = ['', 'var(--color-tone1)', 'var(--color-tone2)', 'var(--color-tone3)', 'var(--color-tone4)', 'var(--color-tone5)']
const MARKS: Record<string, number> = Object.fromEntries(['āēīōūǖ', 'áéíóúǘ', 'ǎěǐǒǔǚ', 'àèìòùǜ'].flatMap((s, t) => [...s].map((c) => [c, t + 1])))
/** Tones read off the pinyin marks, one per hanzi (iOS Tones.of). shortcut: unmarked syllables count as the last ones. */
const tones = (pinyin: string, n: number) => { const found = [...pinyin].map((c) => MARKS[c]).filter(Boolean); return Array.from({ length: n }, (_, i) => found[i] ?? 5) }

/** The hanzi with each character in its tone's colour. */
export function ToneHanzi({ word }: { word: Pick<Word, 'hanzi' | 'pinyin'> }) {
  const chars = [...word.hanzi], t = tones(word.pinyin, chars.length)
  return <>{chars.map((c, i) => <span key={i} style={{ color: TONE[t[i]] }}>{c}</span>)}</>
}

/** The plain blue speaker of the iOS cards. */
function Speak({ text, className = 'size-[38px]' }: { text: string; className?: string }) {
  const rate = useSettings((s) => s.speechRate)
  return <button type="button" aria-label={`Listen to ${text}`} onClick={(e) => { e.stopPropagation(); void speak(text, rate) }}
    className={`grid shrink-0 cursor-pointer place-items-center rounded-full text-[#1cb0f6] transition-transform active:scale-90 ${className}`}>
    <Mark name="speaker" className="size-[60%]" />
  </button>
}

/** A word as a card: tone-coloured hanzi and speaker on top, emoji and pinyin, meaning, the learned check in the corner. */
function WordCard({ word, learned, showPinyin, showMeaning, onToggle, onOpen, disabled }: { word: Word; learned: boolean; showPinyin: boolean; showMeaning: boolean; onToggle?: () => void; onOpen: () => void; disabled?: boolean }) {
  return <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter') onOpen() }}
    style={{ '--tint': '#58cc02' } as CSSProperties}
    className={`glass flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-[22px]! p-3.5 transition-colors ${learned ? 'glass-tint [--tint-mix:22%]' : ''}`}>
    <div className="flex items-start gap-1.5">
      <span lang="zh-CN" className={`flex h-[46px] min-w-0 flex-1 items-center truncate font-han leading-none ${[...word.hanzi].length > 2 ? 'text-[30px]' : 'text-[38px]'}`}><ToneHanzi word={word} /></span>
      <Speak text={word.hanzi} />
    </div>
    <div className="flex items-end gap-1.5">
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="flex items-center gap-1.5">
          {word.emoji && <span aria-hidden="true" className="text-body">{word.emoji}</span>}
          {/* Hidden pinyin or meaning keeps its line, so hiding it doesn't move the card. */}
          <span className={`truncate font-pinyin text-subhead font-bold text-tint-text transition-opacity ${showPinyin ? '' : 'opacity-0'}`} aria-hidden={!showPinyin}>{word.pinyin}</span>
        </p>
        <p className={`truncate text-subhead font-semibold text-secondary-label transition-opacity ${showMeaning ? '' : 'opacity-0'}`} aria-hidden={!showMeaning}>{word.meaning}</p>
      </div>
      {onToggle && <div className="-mr-[3px] -mb-[3px] shrink-0"><LearnedCheck learned={learned} onToggle={onToggle} disabled={disabled} /></div>}
    </div>
  </div>
}

/** The five tone colours, so the colours on the cards read at a glance. */
function ToneKey() {
  return <p aria-label="Hanzi are coloured by tone: first, second, third, fourth and neutral." className="flex gap-2.5 sm:gap-3.5">
    {['mā', 'má', 'mǎ', 'mà', 'ma'].map((s, i) => <span key={s} aria-hidden="true" className="flex items-center gap-[5px] text-footnote font-bold" style={{ color: TONE[i + 1] }}>
      <span className="size-2 rounded-full max-[389px]:hidden" style={{ background: TONE[i + 1] }} />{s}</span>)}
  </p>
}

/** Every course word by its hanzi, to find them in a dialogue. */
let byHanzi: Map<string, Word> | null = null
const courseWord = (hanzi: string) => (byHanzi ??= new Map(LESSONS.flatMap((l) => l.words).reverse().map((w) => [w.hanzi, w]))).get(hanzi)
const SPEAKERS = [['#ff4b4b', '#ea2b2b'], ['#ff9600', '#e07b00'], ['#58cc02', '#58a700'], ['#1cb0f6', '#1899d6']]

/** The AI dialogue of iOS LessonPassage: written by Gemini on request, line by line, kept until asked again. Only with a key set. */
function LessonPassage({ lesson, showPinyin, open, step }: { lesson: CourseLesson; showPinyin: boolean; open: (w: Word) => void; step: CSSProperties }) {
  useGemini()
  const [text, setText] = useState<Passage | null>(() => keptPassage(lesson.id))
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [showVi, setShowVi] = useState(false)
  // Its lines are being written, or were on this visit: they come in one by one.
  const [live, setLive] = useState(false)
  if (!ready()) return null
  const ask = async () => {
    setAsking(true); setError(''); setLive(false)
    // The dialogue there stays until the new one's first line.
    try { setText(await writePassage(lesson, (p) => { if (p.lines.length) { setLive(true); setText(p) } })) }
    catch (e) { setLive(false); setText(keptPassage(lesson.id)); setError(e instanceof Error ? e.message : String(e)) }
    setAsking(false)
  }
  const speakers = [...new Set(text?.lines.map((l) => l.speaker))]
  const mine = new Set(lesson.words.map((w) => w.hanzi)), names = new Map(lesson.properNouns.map((w) => [w.hanzi, w]))
  const lineText = (line: Line, ink: string) => line.tokens.map((t, i) => {
    const word = courseWord(t) ?? names.get(t)
    if (!word) return <span key={i} className={live ? 'animate-[fade_0.4s_ease-out]' : ''}>{t}</span>
    return <button key={i} type="button" onClick={() => open(word)} className={`cursor-pointer ${live ? 'animate-[fade_0.4s_ease-out]' : ''} ${mine.has(t) ? 'underline decoration-2 underline-offset-4' : ''}`} style={mine.has(t) ? { color: ink } : undefined}>{t}</button>
  })
  return <section aria-labelledby="lesson-read" className="pop-in space-y-2" style={step}>
    <div className="flex min-h-13 items-center justify-between">
      <h2 id="lesson-read" className="text-title3 font-black">Read</h2>
      {text && <div className="glass flex gap-0.5 rounded-full! p-1">
        <button type="button" onClick={() => setShowVi(!showVi)} aria-label={showVi ? 'Hide Vietnamese' : 'Show Vietnamese'} title={showVi ? 'Hide Vietnamese' : 'Show Vietnamese'} className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-fill"><OnOffIcon icons={['translate', 'translateOff']} on={showVi} className="size-6" /></button>
        <button type="button" disabled={asking} onClick={() => void ask()} aria-label="New dialogue" title="New" className="disabled:opacity-40 grid size-10 cursor-pointer place-items-center rounded-full hover:bg-fill"><AppIcon name="sync" className={`size-6 ${asking ? 'animate-spin' : ''}`} /></button>
      </div>}
    </div>
    <div className="flex pb-1"><AIPicker /></div>
    <div className="glass space-y-3.5 rounded-card! p-[18px]">
      {asking && !text && <div className="flex justify-center py-4"><Baobao mood="thinking" className="size-16 animate-pulse" /></div>}
      {text ? <div className={`space-y-3.5 transition-opacity ${asking && !live ? 'opacity-50' : ''}`}>
        <div className="pb-1 text-center">
          <p lang="zh-CN" className="font-han text-[28px] font-bold">{text.title}</p>
          <p className="text-caption font-bold text-secondary-label">AI dialogue · tap a word</p>
        </div>
        {text.lines.map((line, i) => {
          const who = speakers.indexOf(line.speaker) % SPEAKERS.length, [tint, edge] = SPEAKERS[who], right = who % 2 === 1, ink = TONE[who + 1]
          const avatar = <span aria-hidden="true" className="grid size-[38px] shrink-0 place-items-center rounded-full font-han text-lg font-bold text-white" style={{ background: tint, boxShadow: `0 4px 0 ${edge}` }}>{[...line.speaker][0]}</span>
          const bubble = <div style={{ '--tint': tint } as CSSProperties} className="glass glass-tint flex min-w-0 items-start gap-1.5 rounded-[18px]! py-2.5 pr-2.5 pl-3.5 [--tint-mix:22%]">
            <div className="min-w-0 space-y-1">
              <p lang="zh-CN" className="font-han text-[22px] leading-snug">{lineText(line, ink)}</p>
              <Unfold show={showPinyin && !!line.pinyin} className="font-pinyin font-bold text-secondary-label">{line.pinyin}</Unfold>
              <Unfold show={showVi && !!line.vi} className="border-t pt-1 font-semibold text-secondary-label" style={{ borderColor: `color-mix(in srgb, ${tint} 40%, transparent)` }}>{line.vi}</Unfold>
            </div>
            <Speak text={line.tokens.join('')} className="-mt-0.5 -mr-1.5 size-8" />
          </div>
          return <motion.div key={`${live}-${i}`} initial={live ? { height: 0, opacity: 0, y: 12 } : false} animate={{ height: 'auto', opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }} className={`flex ${right ? 'justify-end pl-7' : 'pr-7'}`}>
            <div className={`flex min-w-0 flex-col gap-1 ${right ? 'items-end' : 'items-start'}`}>
              <span lang="zh-CN" className="min-w-[38px] text-center font-han text-[13px] font-bold" style={{ color: ink }}>{line.speaker}</span>
              <div className="flex items-start gap-2">{right ? <>{bubble}{avatar}</> : <>{avatar}{bubble}</>}</div>
            </div>
          </motion.div>
        })}
        {asking && live && <p className="flex justify-center"><Baobao mood="thinking" className="size-10 animate-pulse" /></p>}
        <p className="text-center text-caption font-semibold text-secondary-label">{[text.model, text.date && new Date(text.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join(' · ')}</p>
      </div>
        : !asking && <>
          <p className="text-callout font-semibold text-secondary-label">A short dialogue with this lesson's words, written by AI. Tap a word to see it.</p>
          <button type="button" onClick={() => void ask()} className="chunky cta flex min-h-[58px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl"><AppIcon name="aiGlyph" className="size-6" />Write a Dialogue</button>
        </>}
      {error && <p role="alert" className="text-footnote font-semibold text-danger">{error}</p>}
    </div>
  </section>
}

/** A textbook lesson as iOS LessonDetailView: hero with beads, then its words (filter, tone key, cards, proper nouns, AI dialogue) or its grammar (`?tab=grammar`), next lesson. */
export function LessonPage() {
  useStudyTimer()
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'grammar' ? 'grammar' : 'words'
  const still = useReducedMotion()
  // Once the tabs are used, a part slides in whole: its own parts no longer spring in one by one.
  const [switched, setSwitched] = useState(false)
  const lesson = findCourseLesson(id)
  const { lessonState, loaded } = useStudyData()
  const [busy, setBusy] = useState(false)
  const [party, setParty] = useState(false)
  const endParty = useCallback(() => setParty(false), [])
  const [error, setError] = useState('')
  const [showPinyin, setShowPinyin] = useState(true)
  const [showMeaning, setShowMeaning] = useState(true)
  const [filter, setFilter] = useState<Filter>('all')
  const [open, setOpen] = useState<Word | null>(null)
  const close = useCallback(() => setOpen(null), [])
  useEffect(() => prepareSfx('learned', 'lesson'), [])
  const learnedIds = useMemo(() => new Set(lesson?.words.filter((w) => lessonState.get(w.id)?.done.vocab).map((w) => w.id)), [lesson, lessonState])

  if (!lesson) return <Card className="mx-auto mt-10 max-w-3xl p-6 text-center"><p className="text-headline">Lesson not found</p><ButtonLink to="/lesson" className="mt-4">Back to lessons</ButtonLink></Card>
  if (!loaded) return <LessonSkeleton />

  const total = lesson.words.length, done = learnedIds.size, all = total > 0 && done === total
  const next = followingLesson(lesson)
  const shown = lesson.words.filter((w) => filter === 'all' || (filter === 'learned') === learnedIds.has(w.id))
  const save = async (ids: string[], complete: boolean) => {
    setBusy(true); setError('')
    try {
      await db.lessonState.bulkPut(ids.map((id) => ({ lessonId: id, done: complete ? { vocab: Date.now() } : {} })))
      if (complete && lesson.words.every((w) => learnedIds.has(w.id) || ids.includes(w.id))) { setParty(true); cheer('starry', 2400) }
    }
    catch { setError('Could not save your progress. Please try again.') }
    finally { setBusy(false) }
  }
  // Taking them all back drops their schedules: asked first, as on the lesson path.
  const learnAll = async () => { if (!all || await askFirst({ title: 'Mark this lesson as not done?', text: `Its ${total} words leave your review schedule.`, yes: 'Not done', danger: true })) { if (!all) void playSfx('learned'); void save(lesson.words.map((w) => w.id), !all) } }
  const tools = <div className="glass flex rounded-full p-1">
    <button type="button" onClick={() => printWorksheet([lesson])} aria-label="Writing practice sheet" title="Writing practice sheet" className="grid size-11 cursor-pointer place-items-center rounded-full"><AppIcon name="printer" className="size-[1.6875rem]" /></button>
    <button type="button" onClick={() => setShowMeaning(!showMeaning)} aria-label={showMeaning ? 'Hide meaning' : 'Show meaning'} title={showMeaning ? 'Hide meaning' : 'Show meaning'} className="grid size-11 cursor-pointer place-items-center rounded-full"><AppIcon name={showMeaning ? 'translate' : 'translateOff'} className="size-[1.6875rem]" /></button>
    <button type="button" onClick={() => setShowPinyin(!showPinyin)} aria-label={showPinyin ? 'Hide pinyin' : 'Show pinyin'} title={showPinyin ? 'Hide pinyin' : 'Show pinyin'} className="grid size-11 cursor-pointer place-items-center rounded-full"><AppIcon name={showPinyin ? 'eye' : 'eyeOff'} className="size-[1.6875rem]" /></button>
  </div>

  // What is under the words springs in after the last of them.
  const after = (n: number) => ({ '--i': 4 + Math.min(total, 8) + n }) as CSSProperties

  return <div className="w-full min-w-0 space-y-5 pb-6">
    {party && <LessonCelebration title={lesson.title} words={total} done={endParty} />}
    <BackBar to={`/lesson?stage=${lesson.bookId}`} label={`Back to ${lesson.book} lessons`}>{tools}</BackBar>

    {/* Title, one bead per word, and the mascot, who cheers once the lesson is learned. */}
    <section className="pop-in glass relative overflow-hidden rounded-[34px]! p-[22px]">
      <p className="text-footnote font-bold text-secondary-label">{lesson.book} · Lesson {lesson.number}</p>
      <h1 lang="zh-CN" className="mt-1.5 line-clamp-2 font-han text-[clamp(1.75rem,11.2vw,2.75rem)] leading-[1.19] font-bold">{lesson.title}</h1>
      {lesson.titlePinyin && <p className="mt-0.5 font-pinyin text-subhead font-bold text-tint-text">{lesson.titlePinyin}</p>}
      {lesson.translation && <p className="mt-0.5 text-subhead font-semibold text-secondary-label">{lesson.translation}</p>}
      <div className="mt-[18px] space-y-2 pr-[130px]">
        <div aria-hidden="true" className="flex gap-1">
          {lesson.words.map((w, i) => { const on = learnedIds.has(w.id)
            return <span key={w.id} className={`h-2 max-w-6 flex-1 rounded-full transition-[background-color,scale] duration-300 ${on ? 'bg-[#58cc02]' : 'scale-y-70 bg-fill'}`} style={{ transitionDelay: all ? `${i * 25}ms` : '0ms' }} /> })}
        </div>
        <p className="text-footnote font-bold tabular-nums text-secondary-label">{done} of {total} words learned</p>
      </div>
      {total > 0 && <button type="button" disabled={busy} onClick={() => void learnAll()} className="chunky cta mt-[22px] mb-1 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl px-[1.375rem] text-[1.0625rem]">
        {all ? <Mark name="tick" className="size-5" /> : <Mark name="plus" className="size-5" />}{all ? 'All learned' : 'Learn all'}</button>}
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={String(all)} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 16 }}
          className="absolute right-0.5 bottom-2 origin-bottom-right"><LiveMascot pose={all ? 'cheer' : 'brush'} size={108} /></motion.span>
      </AnimatePresence>
    </section>
    {error && <p role="alert" className="text-subhead text-danger">{error}</p>}

    <Segmented<Tab> label="Lesson content" fill className="pop-in mb-4! [--i:1]" value={tab} onChange={(v) => { setSwitched(true); setParams(v === 'grammar' ? { tab: v } : {}, { replace: true }) }}
      options={[{ value: 'words', label: <span className="flex items-center gap-1.5"><Mark name="stack" className="size-4" />Vocabulary</span> },
        { value: 'grammar', label: <span className="flex items-center gap-1.5"><Mark name="lines" className="size-4" />Grammar</span> }]} />

    {/* The part leaving is placed in here, so the page clips it at its sides. */}
    <div className="relative">
    <AnimatePresence initial={false} mode="popLayout">
    <motion.div key={tab} {...fromSide(tab === 'grammar' ? 1 : -1, still)} className={`space-y-5 ${switched ? '[&_.pop-in]:animate-none!' : ''}`}>
    {tab === 'grammar' ? <Suspense fallback={<Block className="glass h-96 rounded-[26px]" />}><LessonGrammar lesson={lesson} showPinyin={showPinyin} showMeaning={showMeaning} open={setOpen} /></Suspense> : <>
    <div className="pop-in mb-4! flex items-center justify-between gap-3 [--i:2]">
      <div className="min-w-0 space-y-1">
        <h2 aria-live="polite" className="font-display text-title3 font-black">{filter === 'all' ? `${total} words` : filter === 'toLearn' ? `${total - done} to learn` : `${done} learned`}</h2>
        <ToneKey />
      </div>
      <Segmented fill label="Show words" className="w-36 shrink-0" value={filter} onChange={setFilter} options={[
        { value: 'all', label: <span title="All"><Mark name="allWords" className="size-5" /><span className="sr-only">All</span></span> },
        { value: 'toLearn', label: <span title="To learn"><Mark name="toLearn" className="size-5" /><span className="sr-only">To learn</span></span> },
        { value: 'learned', label: <span title="Learned"><Mark name="learned" className="size-5" /><span className="sr-only">Learned</span></span> },
      ]} />
    </div>

    {total === 0 ? <Card className="p-5 text-subhead text-secondary-label">This lesson has no verified words in the app yet.</Card>
      : !shown.length ? <div className="flex flex-col items-center gap-2.5 py-7 text-center">
        <LiveMascot pose={filter === 'toLearn' ? 'cheer' : 'searching'} size={84} />
        <p className="text-callout font-semibold text-secondary-label">{filter === 'learned' ? 'No words learned yet. Tap the circle on a card to learn it.' : 'Every word in this lesson is learned.'}</p>
      </div>
      : <div role="list" className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-2.5 gap-y-3.5">{shown.map((w, i) =>
        <div key={w.id} role="listitem" className="pop-in min-w-0" style={{ '--i': 3 + Math.min(i, 8) } as CSSProperties}><WordCard word={w} learned={learnedIds.has(w.id)} showPinyin={showPinyin} showMeaning={showMeaning} disabled={busy}
          onToggle={() => void save([w.id], !learnedIds.has(w.id))} onOpen={() => setOpen(w)} /></div>)}</div>}

    {lesson.properNouns.length > 0 && <>
      <div className="pop-in mb-4! space-y-1 pt-2" style={after(0)}>
        <h2 className="text-title3 font-black">Proper nouns</h2>
        <p className="text-footnote font-semibold text-secondary-label">Names of people, places and things in this lesson. Not counted as new words or reviewed.</p>
      </div>
      <div role="list" className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-2.5 gap-y-3.5">{lesson.properNouns.map((w) =>
        <div key={w.id} role="listitem" className="pop-in min-w-0" style={after(0)}><WordCard word={w} learned={false} showPinyin={showPinyin} showMeaning={showMeaning} onOpen={() => setOpen(w)} /></div>)}</div>
    </>}

    <LessonPassage key={lesson.id} lesson={lesson} showPinyin={showPinyin} open={setOpen} step={after(1)} />
    </>}
    </motion.div>
    </AnimatePresence>
    </div>

    {next && <Link to={`/lesson/${next.id}${tab === 'grammar' ? '?tab=grammar' : ''}`} state={{ next: true }} style={after(2)} className="pop-in glass flex items-center gap-3.5 rounded-[26px]! p-[18px] transition-transform active:scale-[0.98]">
      <span className="min-w-0 flex-1">
        <span className="block text-footnote font-bold text-secondary-label">Next · {next.book} · Lesson {next.number}</span>
        <span lang="zh-CN" className="mt-[3px] block truncate font-han text-[1.5rem] leading-[1.19] font-bold">{next.title}</span>
        {next.translation && <span className="mt-[3px] block truncate text-subhead font-semibold text-secondary-label">{next.translation}</span>}
      </span>
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#58cc02] text-white"><Mark name="arrow" className="size-[1.375rem]" /></span>
    </Link>}

    <Sheet open={!!open} onClose={close} label={open ? `How to write ${open.hanzi}` : 'How to write'} tall>
      {open && <StrokeOrderGuide key={open.id} hanzi={open.hanzi} pinyin={open.pinyin} meaning={open.meaning} wordId={open.id} onClose={close} />}
    </Sheet>
  </div>
}
