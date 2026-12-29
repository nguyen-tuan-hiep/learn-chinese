import { playSfx } from '@/lib/sfx'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { ChevronRight, X } from 'lucide-react'
import type { Word } from '@/data/types'
import { makePairs, makeQuestions, type Game, type Question } from '@/lib/practice'
import { lockScroll } from '@/lib/scrollLock'
import { shuffle } from '@/lib/shuffle'
import { speak } from '@/lib/speech'
import { useStudyTimer } from '@/lib/useStudyTimer'
import { cheerAnswer } from '@/store/mascot'
import { useSettings } from '@/store/settings'
import { Pinyin } from '@/components/hanzi/Pinyin'
import { SpeakButton } from '@/components/hanzi/SpeakButton'
import { StrokeOrderGuide } from '@/components/hanzi/StrokeOrder'
import { RatingReaction } from '@/components/mascot/RatingReaction'
import { Button } from '@/components/ui/Button'
import { spring } from '@/components/ui/motion'
import { ProgressBar } from '@/components/ui/Progress'
import { Sheet } from '@/components/ui/Sheet'

interface Result { total: number; missed: Word[]; seconds: number }
interface GameProps { words: Word[]; progress: (value: number) => void; finish: (total: number, missed: Word[]) => void }

/** An answer tile's look: plain, chosen, right or wrong. */
const TILE = {
  plain: 'glass text-label enabled:hover:brightness-[0.97]',
  picked: 'glass text-label ring-3 ring-blue ring-inset',
  right: 'border border-transparent bg-success-soft text-label ring-3 ring-success ring-inset',
  wrong: 'border border-transparent bg-danger-soft text-label ring-3 ring-danger ring-inset',
}
const tileClass = (look: keyof typeof TILE, className = '') => `grid min-w-0 cursor-pointer place-items-center rounded-3xl px-3 py-2.5 text-center transition-[opacity,transform,background-color] duration-200 active:scale-[0.97] disabled:cursor-default disabled:active:scale-100 ${TILE[look]} ${className}`

const TONES = ['text-tone1', 'text-tone2', 'text-tone3', 'text-tone4']
const ASK = { listen: 'Which word do you hear?', meaning: 'What does it mean?', tone: 'Which tone is the blue one?' }

/** One game over the whole page, from the first question to the score. */
export function PracticeGame({ game, words, close }: { game: Game; words: Word[]; close: () => void }) {
  useStudyTimer()
  const [round, setRound] = useState(0)
  const [done, setDone] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const start = useRef(Date.now())
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    closeButton.current?.focus()
    const unlock = lockScroll()
    return () => { unlock(); before?.focus?.(); if ('speechSynthesis' in window) speechSynthesis.cancel() }
  }, [])
  useEffect(() => {
    // A sheet or celebration on top takes Escape first.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && document.querySelectorAll('[aria-modal="true"]').length === 1) close() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [close])
  const props: GameProps = { words, progress: setDone, finish: (total, missed) => { void playSfx(missed.length ? 'caughtup' : 'lesson'); setResult({ total, missed, seconds: Math.round((Date.now() - start.current) / 1000) }) } }

  return createPortal(<motion.div role="dialog" aria-modal="true" aria-label="Practice" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}
    className="fixed inset-0 z-[35] flex flex-col bg-paper px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] text-label">
    <div className="mx-auto flex w-full max-w-2xl items-center gap-3">
      <button ref={closeButton} type="button" onClick={close} aria-label="Close" className="glass-thin grid size-11 shrink-0 cursor-pointer place-items-center rounded-full"><X aria-hidden="true" className="size-5" /></button>
      <ProgressBar value={result ? 1 : done} className="flex-1" />
    </div>
    <div key={`${round}-${!!result}`} className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col">
      {result ? <Score result={result} close={close} again={() => { start.current = Date.now(); setDone(0); setResult(null); setRound(round + 1) }} />
        : game === 'match' ? <Match {...props} /> : <Quiz game={game} {...props} />}
    </div>
  </motion.div>, document.body)
}

function Title({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-title2 font-black text-balance">{children}</h2>
}

function Quiz({ game, words, progress, finish }: GameProps & { game: Exclude<Game, 'match'> }) {
  // Kept, so a redraw doesn't draw new questions.
  const [questions] = useState(() => makeQuestions(game, words))
  const [at, setAt] = useState(0)
  const [chosen, setChosen] = useState<number | null>(null)
  const [missed, setMissed] = useState<Word[]>([])
  const next = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLDivElement>(null)
  const rate = useSettings((s) => s.speechRate)
  const q = questions[at], right = chosen === q.answer

  // A Listen question is heard as it opens; the others would give their answer away.
  useEffect(() => { if (q.kind === 'listen') void speak(q.word.hanzi, rate) }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { (chosen === null ? title.current : next.current?.querySelector('button'))?.focus() }, [chosen])

  const choose = (i: number) => {
    if (chosen !== null) return
    setChosen(i)
    progress((at + 1) / questions.length)
    cheerAnswer(i === q.answer)
    if (i !== q.answer) setMissed([...missed, q.word])
  }
  const go = () => {
    if (at + 1 === questions.length) return finish(questions.length, missed)
    setChosen(null); setAt(at + 1)
  }

  return <>
    <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 py-5">
      <div ref={title} tabIndex={-1} className="outline-none"><Title>{ASK[q.kind]}</Title></div>
      <div className="grid min-h-44 place-items-center py-6"><Prompt q={q} /></div>
      <div className={`grid gap-3 ${q.kind === 'meaning' ? '' : 'grid-cols-2'}`}>
        {q.options.map((option, i) => {
          const look = chosen === null ? 'plain' : i === q.answer ? 'right' : i === chosen ? 'wrong' : 'plain'
          return <button key={`${at}-${i}`} type="button" disabled={chosen !== null} onClick={() => choose(i)}
            className={tileClass(look, `${q.kind === 'meaning' ? 'min-h-15' : 'min-h-24'} ${chosen !== null && look === 'plain' ? 'opacity-50' : ''}`)}>
            {q.kind === 'listen' && <span lang="zh-CN" className="font-han text-4xl leading-tight">{option}</span>}
            {q.kind === 'meaning' && <span className="text-headline font-semibold text-balance">{option}</span>}
            {q.kind === 'tone' && <span><span aria-hidden="true" className={`block text-4xl leading-tight font-semibold ${TONES[i]}`}>{option}</span><span className="text-footnote font-semibold">Tone {i + 1}</span></span>}
          </button>
        })}
      </div>
    </div>
    <div aria-live="polite">
      {chosen !== null && <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={spring.smooth} className="space-y-3">
        <div className={`flex items-center gap-3 rounded-3xl p-3.5 ${right ? 'bg-success-soft' : 'bg-danger-soft'}`}>
          <RatingReaction rating={right ? 3 : 1} className="size-16 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className={`font-display text-title3 font-black ${right ? 'text-success-text' : 'text-danger-text'}`}>{right ? 'Correct!' : 'Not quite'}</p>
            <p><span lang="zh-CN" className="font-han text-title3">{q.word.hanzi}</span> <Pinyin plain text={q.word.pinyin} className="text-subhead font-semibold" /></p>
            <p className="line-clamp-2 text-subhead">{q.word.meaning}</p>
          </div>
          <SpeakButton text={q.word.hanzi} />
        </div>
        <div ref={next}><Button size="lg" className="w-full" onClick={go}>Continue</Button></div>
      </motion.div>}
    </div>
  </>
}

function Prompt({ q }: { q: Question }) {
  if (q.kind === 'listen') return <SpeakButton text={q.word.hanzi} size="lg" className="scale-150" />
  const chars = [...q.word.hanzi]
  // Long words shrink to stay on one line.
  const size = { fontSize: `min(4.5rem, ${Math.floor(80 / chars.length)}vw)` }
  if (q.kind === 'meaning') return <p lang="zh-CN" className="font-han leading-tight whitespace-nowrap" style={size}>{q.word.hanzi}</p>
  return <p role="img" aria-label={`${q.word.hanzi}, the tone of ${chars[q.spot!]}`} lang="zh-CN" className="font-han flex gap-1.5 leading-tight" style={size}>
    {chars.map((c, i) => <span key={i} className={`border-b-6 pb-1 ${i === q.spot ? 'border-blue text-blue' : 'border-transparent'}`}>{c}</span>)}
  </p>
}

interface Pick { id: string; hanzi: boolean }
const same = (a: Pick | null, b: Pick) => a?.id === b.id && a.hanzi === b.hanzi

function Match({ words, progress, finish }: GameProps) {
  const [rounds] = useState(() => makePairs(words).map((left) => ({ left, right: shuffle(left) })))
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<Pick | null>(null)
  const [wrong, setWrong] = useState<Pick[]>([])
  const [joined, setJoined] = useState<string[]>([])
  const [missed, setMissed] = useState<Word[]>([])
  const rate = useSettings((s) => s.speechRate)
  const { left, right } = rounds[at]
  const total = rounds.reduce((n, r) => n + r.left.length, 0)

  // The pair tapped wrongly stays red for a moment.
  useEffect(() => {
    if (!wrong.length) return
    const id = setTimeout(() => setWrong([]), 600)
    return () => clearTimeout(id)
  }, [wrong])
  // A finished round is seen for a moment before the next one.
  const over = left.every((w) => joined.includes(w.id))
  useEffect(() => {
    if (!over) return
    const id = setTimeout(() => { if (at + 1 < rounds.length) setAt(at + 1); else finish(total, missed) }, 600)
    return () => clearTimeout(id)
  }, [over, at]) // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (me: Pick, word: Word) => {
    setWrong([])
    if (!picked || picked.hanzi === me.hanzi) {
      if (me.hanzi) void speak(word.hanzi, rate)
      return setPicked(same(picked, me) ? null : me)
    }
    setPicked(null)
    const ok = picked.id === me.id
    cheerAnswer(ok)
    if (ok) { setJoined([...joined, me.id]); return progress((joined.length + 1) / total) }
    setWrong([picked, me])
    // The word they were asked about is the hanzi's.
    const asked = left.find((w) => w.id === (me.hanzi ? me.id : picked.id))!
    if (!missed.includes(asked)) setMissed([...missed, asked])
  }
  const column = (list: Word[], hanzi: boolean) => <div className="grid min-w-0 flex-1 auto-rows-fr gap-3">
    {list.map((w) => {
      const me = { id: w.id, hanzi }, out = joined.includes(w.id)
      return <button key={w.id} type="button" disabled={out} aria-pressed={same(picked, me)} onClick={() => tap(me, w)}
        className={tileClass(out ? 'right' : wrong.some((p) => same(p, me)) ? 'wrong' : same(picked, me) ? 'picked' : 'plain', `min-h-18 ${out ? 'opacity-35' : ''}`)}>
        {hanzi ? <span lang="zh-CN" className="font-han text-3xl leading-tight">{w.hanzi}</span> : <span className="line-clamp-3 text-subhead font-semibold text-balance">{w.meaning}</span>}
      </button>
    })}
  </div>

  return <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 py-5">
    <Title>Tap the pairs</Title>
    <div key={at} className="mt-5 flex gap-3">{column(left, true)}{column(right, false)}</div>
  </div>
}

function Score({ result: { total, missed, seconds }, again, close }: { result: Result; again: () => void; close: () => void }) {
  const [word, setWord] = useState<Word | null>(null)
  const right = total - missed.length, good = right * 2 >= total
  return <>
    <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 py-6">
      <div className="text-center">
        <RatingReaction rating={!missed.length ? 4 : good ? 3 : 2} className="mx-auto mt-4 size-40" />
        <h2 className="mt-3 font-display text-large-title font-black">{!missed.length ? 'Perfect!' : good ? 'Well done!' : 'Keep going!'}</h2>
        <p className="mt-1 text-headline font-semibold tabular-nums text-secondary-label">{right} of {total} right · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
      </div>
      {missed.length > 0 && <>
        <h3 className="mt-8 mb-3 font-display text-title3 font-black">Look again</h3>
        <ul className="glass-card overflow-hidden rounded-3xl">
          {missed.map((w, i) => <li key={w.id} className={i ? 'border-t border-separator' : ''}>
            <button type="button" onClick={() => setWord(w)} className="flex w-full cursor-pointer items-center gap-4 px-4 py-3 text-left hover:bg-fill">
              <span lang="zh-CN" className="font-han shrink-0 text-2xl">{w.hanzi}</span>
              <span className="min-w-0 flex-1"><Pinyin text={w.pinyin} className="block text-subhead font-semibold" /><span className="block truncate text-footnote text-secondary-label">{w.meaning}</span></span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-secondary-label" />
            </button>
          </li>)}
        </ul>
      </>}
    </div>
    <div className="grid gap-2">
      <Button size="lg" autoFocus onClick={again}>Play again</Button>
      <Button size="lg" variant="ghost" onClick={close}>Done</Button>
    </div>
    <Sheet open={!!word} onClose={() => setWord(null)} label={word ? `How to write ${word.hanzi}` : 'How to write'} tall>
      {word && <StrokeOrderGuide key={word.id} hanzi={word.hanzi} pinyin={word.pinyin} meaning={word.meaning} onClose={() => setWord(null)} />}
    </Sheet>
  </>
}
