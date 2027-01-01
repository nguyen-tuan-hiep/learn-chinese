import { playSfx, prepareSfx } from '@/lib/sfx'
import { cheer } from '@/store/mascot'
import { Corner } from '@/components/ui/Corner'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Mark } from '@/components/ui/GlyphIcons'
import { AppIcon } from '@/components/ui/AppIcon'
import { CardOptions } from '@/components/review/CardOptions'
import { LiveMascot } from '@/components/mascot/LiveMascot'
import type { PoseName } from '@/components/mascot/poses'
import { dateKey } from '@/lib/progress'
import { Button, ButtonLink, Kbd } from '@/components/ui/Button'
import { LargeTitle } from '@/components/ui/PageHeader'
import { Segmented } from '@/components/ui/Segmented'
import { ProgressBar } from '@/components/ui/Progress'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { FlashCard } from '@/components/review/FlashCard'
import { ReviewControls } from '@/components/review/ReviewControls'
import { CustomStudySheet } from '@/components/review/CustomStudy'
import { ReviewSkeleton, rememberReviewDeck } from '@/components/review/ReviewSkeleton'
import { RatingBar, formatInterval } from '@/components/srs/RatingBar'
import { useCourse, type ReviewWord } from '@/lib/courseModel'
import { useStudyData } from '@/lib/useStudyData'
import { buildQueue } from '@/lib/reviewQueue'
import { grade, ungrade, type Grade } from '@/lib/srs'
import { listen, undone, useSync } from '@/lib/sync'
import type { StoredCard } from '@/lib/db'
import { speak } from '@/lib/speech'
import { useStudyTimer } from '@/lib/useStudyTimer'
import { useSettings } from '@/store/settings'
import { shuffle } from '@/lib/shuffle'
import { ReviewMascot, ratingMood } from '@/components/mascot/RatingReaction'

type Mode = 'due' | 'all'

/** Space flips, Enter reads the word aloud, ← → move (browse mode only). Ignored while typing, on a focused button or under a sheet. */
function useCardKeys({ hanzi, onFlip, onMove }: { hanzi: string; onFlip: () => void; onMove?: (offset: number) => void }) {
  const rate = useSettings((state) => state.speechRate)
  useEffect(() => {
    if (!hanzi) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('[aria-modal=true]')) return
      const target = event.target
      if (target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable="true"]')) return
      if (target instanceof HTMLElement && target.matches('button, a, [role="button"]') && (event.code === 'Space' || event.key === ' ' || event.key === 'Enter')) return
      if (event.code === 'Space' || event.key === ' ') { event.preventDefault(); onFlip() }
      else if (event.key === 'Enter') { event.preventDefault(); void speak(hanzi, rate) }
      else if (onMove && event.key === 'ArrowRight') { event.preventDefault(); onMove(1) }
      else if (onMove && event.key === 'ArrowLeft') { event.preventDefault(); onMove(-1) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hanzi, onFlip, onMove, rate])
}

/** A small raised card, its number in the count's colour (iOS SessionProgress). */
function CountPill({ label, value, dot }: { label: string; value: number; dot: string }) {
  return <span className="glass flex min-h-[3.5rem] min-w-0 flex-1 flex-col items-center justify-center rounded-2xl! px-1">
    <b className="font-display text-[1.25rem] leading-[1.364] font-black tabular-nums" style={{ color: dot }}>{value}</b>
    <span className="-mt-0.5 truncate text-caption font-extrabold text-secondary-label">{label}</span>
  </span>
}

/** When the next card comes in, for the header (iOS: "Next card tomorrow at 08:45"). */
export function nextCard(cards: StoredCard[], now: Date) {
  const later = cards.map((c) => new Date(c.due)).filter((d) => d > now).sort((a, b) => +a - +b)[0]
  if (!later) return null
  const time = later.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const days = Math.round((new Date(later).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5)
  return `Next card ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : later.toLocaleDateString('en-US', { weekday: 'long' })} at ${time}`
}

/** A full-size card standing in for the flashcard when there is none (iOS empty). */
function Empty({ pose, title, children, action }: { pose: PoseName; title: string; children: React.ReactNode; action: React.ReactNode }) {
  return <section className="glass flex min-h-[280px] flex-col items-center justify-center gap-2.5 rounded-[2.25rem]! p-6 text-center md:min-h-[clamp(280px,calc(100dvh-var(--around)),520px)]">
    <LiveMascot pose={pose} size={112} />
    <h2 className="font-display text-title2 font-black">{title}</h2>
    <p className="max-w-md text-callout font-semibold text-secondary-label text-pretty">{children}</p>
    <div className="mt-1 flex flex-wrap justify-center gap-3">{action}</div>
  </section>
}

const GRADE_SOUND: Record<Grade, string> = { 1: 'again', 2: 'hard', 3: 'good', 4: 'easy' }

/**
 * Spaced repetition (FSRS, like Anki): one card at a time from today's queue.
 * Look at the word, recall its reading and meaning, flip, then grade how well you remembered;
 * FSRS sets when the card comes back.
 */
function ScheduledReview({ deck, onBrowse, onRated }: { deck: ReviewWord[]; onBrowse: () => void; onRated: (g: Grade) => void }) {
  const { cards, reviews, now: dataNow } = useStudyData()
  const newCardsPerDay = useSettings((state) => state.newCardsPerDay)
  const typing = useSettings((state) => state.typePinyin)
  const learnAheadMinutes = useSettings((state) => state.learnAheadMinutes)
  const syncKey = useSync((s) => s.key)
  useEffect(() => syncKey ? listen(syncKey) : undefined, [syncKey])
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { setNow(new Date()) }, [dataNow])
  const [graded, setGraded] = useState<Map<string, StoredCard>>(() => new Map())
  const [extraNew, setExtraNew] = useState(0)
  // The word whose answer is showing, not just that one is: when another device answers it, the next word must not come in with its answer up.
  const [shown, setShown] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [answersThisSession, setAnswersThisSession] = useState(0)
  // Answers that can be taken back, newest last (as iOS keeps up to 50).
  const [undo, setUndo] = useState<{ before: StoredCard; at: Date; wordId: string }[]>([])
  const queue = useMemo(() => buildQueue(deck, cards, reviews, now, { extraNew, graded, newCardsPerDay, learnAheadMinutes }), [deck, cards, reviews, now, extraNew, graded, newCardsPerDay, learnAheadMinutes])

  // Keep the card on screen until it is graded, even if the queue reorders underneath (new data, clock tick).
  const held = useRef<string | null>(null)
  const last = useRef<string | null>(null)
  // A word just taken back: the database rows still have it answered for a moment, so it is waited for.
  const returning = useRef<string | null>(null)
  if (returning.current && queue.items.some((i) => i.word.id === returning.current)) {
    held.current = returning.current
    returning.current = null
  }
  let item = queue.items.find((i) => i.word.id === held.current)
  if (!item) {
    item = queue.items.find((i) => i.word.id !== last.current) ?? queue.items[0]
    held.current = item?.word.id ?? null
  }

  const wordId = item?.word.id ?? null
  const revealed = wordId !== null && shown === wordId
  const flip = useCallback(() => setShown((v) => v === wordId ? null : wordId), [wordId])
  useCardKeys({ hanzi: item?.word.hanzi ?? '', onFlip: flip })

  const rate = useCallback(async (g: Grade) => {
    if (!item || busy) return
    setBusy(true)
    setError('')
    try {
      const at = new Date()
      const next = await grade(item.card, g, at)
      setUndo((u) => [...u.slice(-49), { before: item.card, at: next.reviewAt, wordId: item.word.id }])
      cheer(ratingMood[g])
      onRated(g)
      const after = new Map(graded).set(next.id, next), now = new Date()
      setGraded(after)
      // An Again or Hard can bring the card straight back; only an emptied queue gets the arpeggio.
      const empty = queue.items.length === 1 && !buildQueue(deck, cards, reviews, now, { extraNew, graded: after, newCardsPerDay, learnAheadMinutes }).items.length
      void playSfx(empty ? 'caughtup' : GRADE_SOUND[g])
      last.current = item.word.id
      held.current = null
      returning.current = null
      setShown(null)
      setAnswersThisSession((n) => n + 1)
      setNow(now)
    } catch {
      setError('Could not save your answer. Please try again.')
    } finally {
      setBusy(false)
    }
  }, [item, busy, queue, graded, deck, cards, reviews, extraNew, newCardsPerDay, learnAheadMinutes, onRated])
  useEffect(() => prepareSfx(...Object.values(GRADE_SOUND), 'caughtup'), [])

  /** Takes back the last answer: the card returns, answer up, to be rated again. */
  const undoLast = useCallback(async () => {
    if (!undo.length || busy) return
    setBusy(true)
    try {
      // One answered again on another device since can't be taken back: the one before it is.
      const left = [...undo]
      let prev = left.pop(), card = prev && await ungrade(prev.before, prev.at)
      while (prev && !card) { prev = left.pop(); card = prev && await ungrade(prev.before, prev.at) }
      setUndo(left)
      if (!prev || !card) return
      undone(card.id, prev.at)
      const back = card
      setGraded((m) => new Map(m).set(back.id, back))
      returning.current = prev.wordId
      last.current = null
      setShown(prev.wordId)
      setAnswersThisSession((n) => Math.max(0, n - 1))
      setNow(new Date())
    } catch {
      setError('Could not take that answer back.')
    } finally {
      setBusy(false)
    }
  }, [undo, busy])

  const { counts } = queue
  const left = counts.fresh + counts.learning + counts.review
  const today = dateKey(now)
  const doneToday = reviews.filter((r) => r.date === today).length

  if (!item) return <Empty pose={answersThisSession > 0 ? 'cheer' : 'asleep'} title={answersThisSession > 0 ? 'All caught up!' : 'No cards due'} action={<>
      {queue.moreNew > 0 && <Button size="lg" onClick={() => setExtraNew((n) => n + 10)}>Learn {Math.min(10, queue.moreNew)} more</Button>}
      <Button size="lg" variant="secondary" onClick={onBrowse}><AppIcon name="study" className="size-6" />Custom study</Button>
    </>}>
    {queue.nextDue ? `The next card is due in ${formatInterval(queue.nextDue.getTime() - now.getTime())}.` : 'More new words tomorrow.'}
  </Empty>

  return <>
    {/* As iOS SessionProgress: learning, due and done today as small cards, custom study at the end; a green bar under them. */}
    <div className="flex gap-2">
      {/* Always there, dim until there is an answer to take back, so the counts never move. */}
      <button type="button" onClick={() => void undoLast()} disabled={!undo.length || busy} aria-label="Undo last answer" title="Undo last answer"
        className="glass grid min-h-[3.5rem] w-12 shrink-0 cursor-pointer place-items-center rounded-2xl! text-label disabled:cursor-default [&:disabled>svg]:opacity-25">
        <svg viewBox="0 0 48 48" aria-hidden="true" className="size-6 transition-opacity"><path d="M14 16H28Q41 16 41 28Q41 40 28 40H17" fill="none" stroke="currentColor" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M18 4V28L3 16Z" fill="currentColor" /></svg>
      </button>
      <CountPill label="Learning" value={counts.learning} dot="var(--color-tone1)" />
      <CountPill label="Due" value={counts.fresh + counts.review} dot="var(--color-tint-text)" />
      <CountPill label="Done" value={doneToday} dot="var(--color-success-text)" />
      <button type="button" onClick={onBrowse} aria-label="Custom study" title="Custom study" className="glass grid min-h-[3.5rem] w-12 shrink-0 cursor-pointer place-items-center rounded-2xl!"><AppIcon name="study" className="size-[1.875rem]" /></button>
    </div>
    <span role="progressbar" aria-label="Today's cards done" aria-valuenow={doneToday} aria-valuemax={doneToday + left} className="bar-track mb-4! block h-4">
      <span data-empty={doneToday ? undefined : ''} className="bar-fill block bg-success transition-[width] duration-500" style={{ width: `${Math.round(100 * doneToday / Math.max(1, doneToday + left))}%` }} />
    </span>
    <FlashCard card={item.word} revealed={revealed} direction={1} isNew={item.isNew} onFlip={flip} />
    <p role="status" aria-live="polite" className="sr-only">{revealed ? `Back: ${item.word.pinyin}, ${item.word.meaning}. Rate how well you remembered.` : `Front: ${item.word.hanzi}`}</p>
    {/* Phones: the controls ride just above the tab bar, so a tall card never pushes them under it. */}
    {/* A grid, so an event's room for a hat (hat-room) counts the same over "Show answer" and the ratings. */}
    <div className="relative grid max-md:sticky max-md:bottom-[calc(5rem+var(--dock-gap))] max-md:z-10">
      {revealed
        ? <RatingBar card={item.card} onRate={(g) => void rate(g)} disabled={busy} />
        : <Button size="lg" onClick={flip} className="min-h-[3.625rem] w-full"><Mark name="eye" className="size-[1.375rem]" />Show answer</Button>}
    </div>
    {/* The keys, where there is a keyboard. While the pinyin is typed they belong to the field, so the line steps aside. */}
    <p className={`-mb-4 hidden text-center text-caption text-secondary-label md:block ${typing && !revealed ? 'invisible' : ''}`}>
      <Kbd>Space</Kbd> flip <span className="mx-1">·</span> <Kbd>1</Kbd> <Kbd>2</Kbd> <Kbd>3</Kbd> <Kbd>4</Kbd> rate <span className="mx-1">·</span> <Kbd>Enter</Kbd> listen
    </p>
    {error && <p role="alert" className="text-center text-footnote text-danger">{error}</p>}
  </>
}

/** Free browsing of every card, in lesson or shuffled order; nothing is graded. */
function BrowseDeck({ words }: { words: ReviewWord[] }) {
  // Shuffled order as indices into `words`; null keeps lesson order.
  const [order, setOrder] = useState<number[] | null>(null)
  const deck = useMemo(() => order && order.length === words.length ? order.map((i) => words[i]) : words, [order, words])
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    setIndex((current) => Math.min(current, Math.max(0, words.length - 1)))
    setOrder((current) => (current && current.length !== words.length ? shuffle(words.map((_, i) => i)) : current))
    setRevealed(false)
  }, [words.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const reshuffle = () => { setOrder(shuffle(words.map((_, i) => i))); setIndex(0); setRevealed(false) }
  const inOrder = () => { setOrder(null); setIndex(0); setRevealed(false) }

  // Which way the last move went, so the next card slides in from that side.
  const [direction, setDirection] = useState(1)
  const move = useCallback((offset: number) => {
    if (!deck.length) return
    setDirection(offset)
    setIndex((current) => (current + offset + deck.length) % deck.length)
    setRevealed(false)
  }, [deck.length])
  const flip = useCallback(() => setRevealed((value) => !value), [])
  const current = deck[Math.min(index, deck.length - 1)]
  useCardKeys({ hanzi: current?.hanzi ?? '', onFlip: flip, onMove: move })
  if (!current) return null

  return <>
    <div className="flex flex-wrap items-center gap-2">
      <Segmented label="Card order" value={order ? 'shuffle' : 'lesson'} onChange={(v) => (v === 'lesson' ? inOrder() : reshuffle())}
        options={[{ value: 'lesson', label: 'By lesson' }, { value: 'shuffle', label: 'Shuffled' }]} />
      {order && <Button variant="ghost" size="sm" onClick={reshuffle}>Shuffle again</Button>}
    </div>
    <div className="flex items-center gap-3">
      <ProgressBar tone="gradient" value={(index + 1) / deck.length} className="flex-1" />
      <span className="shrink-0 text-subhead text-secondary-label tabular-nums"><AnimatedNumber value={index + 1} />/{deck.length}</span>
    </div>
    <FlashCard card={current} revealed={revealed} direction={direction} onFlip={flip} />
    <p role="status" aria-live="polite" className="sr-only">{revealed ? `Back: ${current.pinyin}, ${current.meaning}` : `Front: ${current.hanzi}`}</p>
    <ReviewControls revealed={revealed} canMove={deck.length > 1} onPrev={() => move(-1)} onNext={() => move(1)} onFlip={flip} />
  </>
}

/** Flashcard review: today's FSRS queue; "Custom study" flips through one lesson's remembered words, or all of them, off the schedule. */
export function ReviewPage() {
  useStudyTimer()
  const { loaded, reviewDeck: allWords, levels } = useCourse()
  const { cards, now } = useStudyData()
  const [params, setParams] = useSearchParams()
  // `?mode=all` is custom study, `&lesson=<id>` narrows it to one lesson (ignored when that lesson has no remembered words).
  const mode: Mode = params.get('mode') === 'all' ? 'all' : 'due'
  const lessonParam = params.get('lesson')
  const lesson = lessonParam && allWords.some((w) => w.lessonId === lessonParam) ? lessonParam : null
  const words = useMemo(() => (mode === 'all' && lesson ? allWords.filter((w) => w.lessonId === lesson) : allWords), [allWords, lesson, mode])
  const [picking, setPicking] = useState(false)
  // The header's Baobao reacts to the last answer for a moment.
  const [reaction, setReaction] = useState<{ rating: Grade } | null>(null)
  const onRated = useCallback((rating: Grade) => setReaction({ rating }), [])
  useEffect(() => {
    if (!reaction) return
    const id = setTimeout(() => setReaction(null), 900)
    return () => clearTimeout(id)
  }, [reaction])
  const closePicker = useCallback(() => setPicking(false), [])
  const startCustom = (lessonId: string | null) => { setParams({ mode: 'all', ...(lessonId ? { lesson: lessonId } : {}) }, { replace: true }); setPicking(false) }
  const endCustom = () => setParams({}, { replace: true })
  useEffect(() => { if (loaded) rememberReviewDeck(allWords.length > 0) }, [loaded, allWords.length])

  if (!loaded) return <ReviewSkeleton />
  const lessonName = lesson ? allWords.find((w) => w.lessonId === lesson)?.lessonLabel : null

  return (
    <div className={`relative mx-auto w-full space-y-5 pt-3 pb-10 sm:pt-4 md:-mb-6 md:py-0 ${mode === 'all' ? '[--around:33rem]' : '[--around:28rem]'}`}>
      {/* Card options at the top right, as the iOS top bar has them; on phones they sit in the app's own top bar. */}
      <Corner><CardOptions /></Corner>
      <LargeTitle eyebrow={mode === 'all' ? 'Custom study' : nextCard(cards, now) ?? 'Spaced repetition'} title="Review" mascot={<ReviewMascot reaction={reaction} />} />
      {mode === 'all' && allWords.length > 0
        ? <div className="glass flex items-center gap-3 rounded-[1.75rem]! py-2.5 pr-2.5 pl-4 [corner-shape:round]!">
          <span style={{ '--tint': 'var(--pastel-lilac)' } as CSSProperties} className="glass glass-tint on-pastel grid size-9 shrink-0 place-items-center rounded-full text-label"><Mark name="stack" className="size-4.5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-caption font-semibold text-secondary-label">Custom study · {words.length} words</span>
            <span className="block truncate text-callout font-semibold">{lessonName ?? 'All known words'}</span>
          </span>
          <Button variant="secondary" size="sm" onClick={() => setPicking(true)}>Change</Button>
          <Button variant="ghost" size="sm" onClick={endCustom} aria-label="End custom study"><Mark name="cross" className="size-4" /></Button>
        </div>
        : null}

      {words.length === 0 ? (
        <Empty pose="searching" title="No words yet" action={<ButtonLink to="/lesson" size="lg">Open Lessons</ButtonLink>}>
          Learn words in a lesson and they come here for review at the right time.
        </Empty>
      ) : mode === 'due' ? <ScheduledReview deck={words} onBrowse={() => setPicking(true)} onRated={onRated} /> : <BrowseDeck key={lesson ?? 'all'} words={words} />}
      <CustomStudySheet open={picking} onClose={closePicker} levels={levels} words={allWords} value={mode === 'all' ? lesson : undefined} onPick={startCustom} />
    </div>
  )
}
